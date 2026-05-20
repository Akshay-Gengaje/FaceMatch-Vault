/**
 * FaceVault — Python backend API helpers
 * Calls the FastAPI face-recognition server (port 8000 by default).
 */
import axios from 'axios';
import { PYTHON_API_URL } from './config';

const pythonApi = axios.create({
  baseURL: PYTHON_API_URL,
  timeout: 30_000, // face matching can take a few seconds
});

// ─── Types ────────────────────────────────────────────────────────────────────

export interface MatchedPerson {
  personId: string;
  similarity: number;
  photos: string[];        // filenames served by /images/<filename>
  photoCount: number;
  thumbnail: string | null;
}

export interface FaceSearchResult {
  matched: boolean;
  message: string;
  persons: MatchedPerson[];
  totalPhotos: number;
  searchMs: number;
  faceConfidence?: number;
}

export interface HealthResult {
  status: string;
  embeddings_loaded: number;
  persons_known: number;
  model: string;
  detector: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Build a full URL for a photo filename served by the Python backend.
 * Photos are served at  GET /images/<filename>
 */
export function photoUrl(filename: string): string {
  return `${PYTHON_API_URL}/images/${encodeURIComponent(filename)}`;
}

// ─── API calls ────────────────────────────────────────────────────────────────

/**
 * Upload a selfie URI → get matched photos back.
 * The selfie is NEVER stored on the server.
 */
export async function faceSearch(photoUri: string): Promise<FaceSearchResult> {
  const filename = photoUri.split('/').pop() || 'selfie.jpg';
  const form = new FormData();
  // React Native FormData accepts an object with uri / name / type
  form.append('file', { uri: photoUri, name: filename, type: 'image/jpeg' } as any);

  const { data } = await pythonApi.post<FaceSearchResult>('/face-search', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

/**
 * Quick health-check — use to verify the Python backend is reachable.
 */
export async function pythonHealth(): Promise<HealthResult> {
  const { data } = await pythonApi.get<HealthResult>('/health');
  return data;
}

// ─── Photographer upload & processing ───────────────────────────────────────────

export type ProcessingJobStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface ProcessingJob {
  id: string;
  status: ProcessingJobStatus;
  total: number;
  processed: number;
  progress_percent: number;
  current_file: string;
  message: string;
  uploaded_files: string[];
  faces_detected: number;
  persons_found: number;
  images_skipped: number;
  error?: string | null;
  created_at: string;
  started_at?: string | null;
  finished_at?: string | null;
}

export interface UploadPhotosResult {
  uploaded: number;
  files: string[];
  images_dir: string;
  processing: ProcessingJob | null;
  processing_error?: string | null;
}

export interface ProcessingStatusResult {
  job: ProcessingJob | null;
  message?: string;
}

/**
 * Upload photos from device URIs into the Python backend images folder.
 * Processing starts automatically unless autoProcess is false.
 */
export async function uploadPhotos(
  photoUris: string[],
  autoProcess = true,
): Promise<UploadPhotosResult> {
  const form = new FormData();
  photoUris.forEach((uri, i) => {
    const name = uri.split('/').pop() || `photo_${i}.jpg`;
    form.append('files', { uri, name, type: 'image/jpeg' } as any);
  });

  const { data } = await pythonApi.post<UploadPhotosResult>(
    `/photographer/upload?auto_process=${autoProcess}`,
    form,
    {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120_000,
    },
  );
  return data;
}

export async function startProcessing(): Promise<{ job: ProcessingJob }> {
  const { data } = await pythonApi.post<{ job: ProcessingJob }>('/photographer/process');
  return data;
}

export async function getProcessingStatus(jobId?: string): Promise<ProcessingStatusResult> {
  const url = jobId
    ? `/photographer/process/status/${jobId}`
    : '/photographer/process/status';
  const { data } = await pythonApi.get<ProcessingStatusResult>(url);
  return data;
}

export async function reloadEmbeddings(): Promise<{ status: string; count: number }> {
  const { data } = await pythonApi.post<{ status: string; count: number }>('/reload');
  return data;
}
