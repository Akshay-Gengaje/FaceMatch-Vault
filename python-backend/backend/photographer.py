"""
Photographer upload + image processing API routes.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, HTTPException, Query, UploadFile

from .processing_jobs import job_manager

router = APIRouter(prefix="/photographer", tags=["photographer"])

ALLOWED_CONTENT_TYPES = {
    "image/jpeg", "image/jpg", "image/png", "image/webp",
    "image/bmp", "image/tiff",
}
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff", ".JPG", ".JPEG", ".PNG", ".WEBP"}


def _safe_filename(name: str, dest_dir: Path) -> str:
    base = Path(name).name
    base = re.sub(r"[^\w.\-]", "_", base)
    if not base or base in (".", ".."):
        base = "upload.jpg"
    stem, ext = Path(base).stem, Path(base).suffix
    if ext not in ALLOWED_EXTENSIONS:
        ext = ".jpg"
    candidate = f"{stem}{ext}"
    n = 1
    while (dest_dir / candidate).exists():
        candidate = f"{stem}_{n}{ext}"
        n += 1
    return candidate


def configure(
    images_dir: Path,
    data_dir: Path,
    on_processing_complete=None,
):
    """Wire paths and reload callback into the router module."""
    router.images_dir = images_dir  # type: ignore[attr-defined]
    router.data_dir = data_dir  # type: ignore[attr-defined]
    job_manager.on_complete = on_processing_complete


@router.post("/upload")
async def upload_photos(
    files: list[UploadFile] = File(...),
    auto_process: bool = Query(True, description="Start face processing after upload"),
):
    """
    Upload one or more photos into the images folder.
    Optionally queues background processing via process_images.py.
    """
    images_dir: Path = router.images_dir  # type: ignore[attr-defined]
    data_dir: Path = router.data_dir  # type: ignore[attr-defined]
    images_dir.mkdir(parents=True, exist_ok=True)

    if not files:
        raise HTTPException(400, "No files uploaded")

    saved: list[str] = []
    for f in files:
        ct = (f.content_type or "").lower()
        ext = Path(f.filename or "").suffix
        if ct and not ct.startswith("image/") and ct not in ALLOWED_CONTENT_TYPES:
            if ext not in ALLOWED_EXTENSIONS:
                continue
        data = await f.read()
        if not data:
            continue
        filename = _safe_filename(f.filename or "photo.jpg", images_dir)
        (images_dir / filename).write_bytes(data)
        saved.append(filename)

    if not saved:
        raise HTTPException(400, "No valid image files in upload")

    job = None
    job_error = None
    if auto_process:
        try:
            job = job_manager.start(images_dir, data_dir, uploaded_files=saved)
        except RuntimeError as e:
            job_error = str(e)

    return {
        "uploaded": len(saved),
        "files": saved,
        "images_dir": str(images_dir),
        "processing": job.to_dict() if job else None,
        "processing_error": job_error,
    }


@router.post("/process")
async def start_processing():
    """Process only images not yet indexed (skips already-processed files)."""
    images_dir: Path = router.images_dir  # type: ignore[attr-defined]
    data_dir: Path = router.data_dir  # type: ignore[attr-defined]

    has_images = images_dir.exists() and any(
        p.is_file() and p.suffix in ALLOWED_EXTENSIONS for p in images_dir.iterdir()
    )
    if not has_images:
        raise HTTPException(400, "No images to process. Upload photos first.")

    try:
        job = job_manager.start(images_dir, data_dir)
    except RuntimeError as e:
        raise HTTPException(409, str(e))

    return {"job": job.to_dict()}


@router.get("/process/status")
async def processing_status_latest():
    """Return the most recent processing job status."""
    job = job_manager.latest()
    if not job:
        return {"job": None, "message": "No processing jobs yet"}
    return {"job": job.to_dict()}


@router.get("/process/status/{job_id}")
async def processing_status(job_id: str):
    """Return status for a specific processing job."""
    job = job_manager.get(job_id)
    if not job:
        raise HTTPException(404, f"Job '{job_id}' not found")
    return {"job": job.to_dict()}


@router.get("/images")
async def list_uploaded_images():
    """List filenames currently in the images folder."""
    images_dir: Path = router.images_dir  # type: ignore[attr-defined]
    if not images_dir.exists():
        return {"files": [], "count": 0}
    files = sorted(
        p.name for p in images_dir.iterdir()
        if p.is_file() and p.suffix in ALLOWED_EXTENSIONS
    )
    return {"files": files, "count": len(files)}
