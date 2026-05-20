"""
Background image-processing jobs for photographer uploads.
"""
from __future__ import annotations

import logging
import threading
import uuid
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Callable, Optional

log = logging.getLogger("facevault.jobs")

ProgressCallback = Callable[[int, int, str, str], None]


class JobStatus(str, Enum):
    queued = "queued"
    processing = "processing"
    completed = "completed"
    failed = "failed"


@dataclass
class ProcessingJob:
    id: str
    status: JobStatus
    total: int = 0
    processed: int = 0
    current_file: str = ""
    message: str = ""
    uploaded_files: list[str] = field(default_factory=list)
    faces_detected: int = 0
    persons_found: int = 0
    images_skipped: int = 0
    error: Optional[str] = None
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    started_at: Optional[str] = None
    finished_at: Optional[str] = None

    def to_dict(self) -> dict:
        d = asdict(self)
        d["status"] = self.status.value
        d["progress_percent"] = round(self.processed / self.total * 100) if self.total else 0
        return d


class ProcessingJobManager:
    def __init__(self):
        self._jobs: dict[str, ProcessingJob] = {}
        self._lock = threading.Lock()
        self._active_id: Optional[str] = None
        self._thread: Optional[threading.Thread] = None
        self.on_complete: Optional[Callable[[], None]] = None

    def get(self, job_id: str) -> Optional[ProcessingJob]:
        with self._lock:
            return self._jobs.get(job_id)

    def latest(self) -> Optional[ProcessingJob]:
        with self._lock:
            if not self._jobs:
                return None
            return max(self._jobs.values(), key=lambda j: j.created_at)

    def is_running(self) -> bool:
        with self._lock:
            if self._active_id is None:
                return False
            job = self._jobs.get(self._active_id)
            return job is not None and job.status in (JobStatus.queued, JobStatus.processing)

    def start(
        self,
        images_dir: Path,
        data_dir: Path,
        uploaded_files: Optional[list[str]] = None,
        run_fn: Optional[Callable[..., dict]] = None,
    ) -> ProcessingJob:
        with self._lock:
            if self._active_id:
                active = self._jobs.get(self._active_id)
                if active and active.status in (JobStatus.queued, JobStatus.processing):
                    raise RuntimeError("A processing job is already running")

            job_id = str(uuid.uuid4())
            job = ProcessingJob(
                id=job_id,
                status=JobStatus.queued,
                uploaded_files=uploaded_files or [],
                message="Queued for processing",
            )
            self._jobs[job_id] = job
            self._active_id = job_id

        def _run():
            self._execute(job_id, images_dir, data_dir, run_fn)

        self._thread = threading.Thread(target=_run, daemon=True, name=f"fv-process-{job_id[:8]}")
        self._thread.start()
        return job

    def _execute(
        self,
        job_id: str,
        images_dir: Path,
        data_dir: Path,
        run_fn: Optional[Callable[..., dict]],
    ):
        from .scripts.process_images import run_processing

        processor = run_fn or run_processing

        def on_progress(done: int, total: int, filename: str, message: str = ""):
            with self._lock:
                job = self._jobs.get(job_id)
                if not job:
                    return
                job.processed = done
                job.total = total
                job.current_file = filename
                if message:
                    job.message = message

        with self._lock:
            job = self._jobs[job_id]
            job.status = JobStatus.processing
            job.started_at = datetime.now(timezone.utc).isoformat()
            job.message = "Loading models and processing images…"

        only_files: Optional[list[str]] = None
        with self._lock:
            job = self._jobs.get(job_id)
            if job and job.uploaded_files:
                only_files = list(job.uploaded_files)

        try:
            result = processor(
                images_dir=images_dir,
                data_dir=data_dir,
                on_progress=on_progress,
                only_files=only_files,
                reprocess_all=False,
            )
            with self._lock:
                job = self._jobs[job_id]
                job.status = JobStatus.completed
                new_count = result.get("new_images_processed", result.get("total_images", 0))
                job.processed = new_count
                job.total = new_count
                job.faces_detected = result.get("faces_detected", 0)
                job.persons_found = result.get("persons_found", 0)
                job.images_skipped = result.get("images_skipped", 0)
                job.message = result.get("message", "Processing complete")
                job.finished_at = datetime.now(timezone.utc).isoformat()
                self._active_id = None
            log.info(f"Job {job_id} completed: {result}")
            if self.on_complete:
                try:
                    self.on_complete()
                except Exception as cb_err:
                    log.warning(f"on_complete callback failed: {cb_err}")
        except Exception as e:
            log.exception(f"Job {job_id} failed")
            with self._lock:
                job = self._jobs.get(job_id)
                if job:
                    job.status = JobStatus.failed
                    job.error = str(e)
                    job.message = f"Processing failed: {e}"
                    job.finished_at = datetime.now(timezone.utc).isoformat()
                self._active_id = None


job_manager = ProcessingJobManager()
