'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useDropzone } from 'react-dropzone';
import { QRCodeSVG } from 'qrcode.react';
import {
  ChevronLeft, Upload, Copy, ExternalLink, ImageIcon,
  Loader2, Check, X, RefreshCw, FileImage,
} from 'lucide-react';
import { eventsApi, uploadsApi, jobsApi } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [event, setEvent] = useState<any>(null);
  const [jobs, setJobs] = useState<any[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const pollRef = useRef<ReturnType<typeof setInterval>>();

  const shareUrl = event ? `${APP_URL}/event/${event.shareToken}` : '';

  const load = useCallback(async () => {
    try {
      const [{ data: ev }, { data: jb }] = await Promise.all([
        eventsApi.getById(id),
        jobsApi.getByEvent(id),
      ]);
      setEvent(ev);
      setJobs(jb);
    } catch {}
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  // Poll while processing
  useEffect(() => {
    if (event?.status === 'processing') {
      pollRef.current = setInterval(load, 4000);
    }
    return () => clearInterval(pollRef.current);
  }, [event?.status, load]);

  const onDrop = useCallback((accepted: File[]) => {
    setFiles((prev) => [...prev, ...accepted]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] },
    maxSize: 20 * 1024 * 1024,
    multiple: true,
  });

  const handleUpload = async () => {
    if (!files.length) return toast.error('Select images first');
    setUploading(true);
    setUploadPct(0);
    try {
      const { data } = await uploadsApi.uploadImages(id, files, setUploadPct);
      toast.success(`${data.uploaded} photos uploaded!`);
      setFiles([]);
      setUploadPct(0);
      await load();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success('Link copied!');
    } catch {
      toast.error('Failed to copy link');
    }
  };

  const removeFile = (i: number) => setFiles((prev) => prev.filter((_, idx) => idx !== i));

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <Loader2 className="animate-spin text-brand-500" size={32} />
        <p className="text-ink-400 text-sm">Loading event…</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="text-center py-20">
        <p className="font-display text-2xl text-ink-900 mb-2">Event not found</p>
        <p className="text-ink-400 text-sm mb-6">This event may have been deleted or you don't have access.</p>
        <Link href="/dashboard/events" className="btn-secondary inline-flex">
          <ChevronLeft size={14} /> Back to Events
        </Link>
      </div>
    );
  }

  const latestJob = jobs[0];
  const processingPct =
    event.totalImages > 0
      ? Math.round((event.processedImages / event.totalImages) * 100)
      : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-5 sm:space-y-6">
      {/* ── Header ──────────────────────────────────────── */}
      <div>
        <Link
          href="/dashboard/events"
          className="inline-flex items-center gap-1 text-ink-400 text-sm mb-4 hover:text-ink-900 transition-colors"
        >
          <ChevronLeft size={16} /> Events
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-3xl text-ink-900 truncate">{event.name}</h1>
            {event.description && (
              <p className="text-ink-400 text-sm mt-1">{event.description}</p>
            )}
            <p className="text-xs text-ink-300 mt-1">
              {new Date(event.createdAt).toLocaleDateString('en-US', { dateStyle: 'long' })}
            </p>
          </div>
          <StatusBadge status={event.status} size="md" />
        </div>
      </div>

      {/* ── Stats row ───────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { label: 'Total Photos',  value: event.totalImages },
          { label: 'Processed',     value: event.processedImages },
          { label: 'Active Jobs',   value: jobs.filter((j) => ['queued', 'processing'].includes(j.status)).length },
        ].map((s) => (
          <div key={s.label} className="card text-center py-4 sm:py-5 p-3">
            <p className="text-2xl sm:text-3xl font-display text-ink-900">{s.value}</p>
            <p className="text-xs text-ink-400 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Processing progress ─────────────────────────── */}
      {(event.status === 'processing' || latestJob?.status === 'processing') && (
        <div className="card border-amber-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-lg flex items-center gap-2 text-ink-900">
              <RefreshCw size={16} className="animate-spin text-amber-500" /> Processing
            </h2>
            <span className="text-sm font-semibold text-amber-600">
              {latestJob?.progress ?? processingPct}%
            </span>
          </div>
          <div className="h-2 bg-surface-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-700"
              style={{ width: `${latestJob?.progress ?? processingPct}%` }}
            />
          </div>
          <p className="text-xs text-ink-400 mt-2">
            {event.processedImages} of {event.totalImages} photos processed
          </p>
        </div>
      )}

      {/* ── Upload + Share grid ─────────────────────────── */}
      <div className="grid sm:grid-cols-2 gap-4 sm:gap-5">
        {/* Upload card */}
        <div className="card space-y-4">
          <h2 className="font-display text-lg sm:text-xl flex items-center gap-2 text-ink-900">
            <Upload size={18} className="text-brand-500" /> Upload Photos
          </h2>

          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all duration-200 ${
              isDragActive
                ? 'border-brand-400 bg-brand-50 scale-[1.01]'
                : 'border-surface-200 hover:border-brand-300 hover:bg-surface-50'
            }`}
          >
            <input {...getInputProps()} />
            <div className="w-12 h-12 rounded-2xl bg-surface-100 flex items-center justify-center mx-auto mb-3">
              <FileImage size={22} className={isDragActive ? 'text-brand-500' : 'text-ink-300'} />
            </div>
            <p className="text-sm font-medium text-ink-700 mb-1">
              {isDragActive ? 'Drop photos here!' : 'Drag & drop photos'}
            </p>
            <p className="text-xs text-ink-400">or click to browse</p>
            <p className="text-xs text-ink-300 mt-2">JPG, PNG, WebP · max 20MB each</p>
          </div>

          {/* File list */}
          {files.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {files.map((f, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-xs bg-surface-50 border border-surface-100 rounded-xl px-3 py-2 gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ImageIcon size={11} className="text-brand-400 shrink-0" />
                    <span className="truncate text-ink-700">{f.name}</span>
                  </div>
                  <button
                    onClick={() => removeFile(i)}
                    className="text-ink-300 hover:text-red-500 transition-colors shrink-0 p-0.5"
                    aria-label={`Remove ${f.name}`}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Upload progress */}
          {uploading && (
            <div>
              <div className="flex items-center justify-between text-xs text-ink-500 mb-1.5">
                <span>Uploading…</span>
                <span className="font-medium">{uploadPct}%</span>
              </div>
              <div className="h-1.5 bg-surface-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-brand-400 to-brand-500 rounded-full transition-all duration-300"
                  style={{ width: `${uploadPct}%` }}
                />
              </div>
            </div>
          )}

          <button
            id="upload-photos-btn"
            onClick={handleUpload}
            disabled={!files.length || uploading}
            className="btn-brand w-full py-3"
          >
            {uploading ? (
              <><Loader2 size={15} className="animate-spin" /> Uploading…</>
            ) : (
              <>
                <Upload size={15} />
                Upload {files.length > 0 ? `${files.length} photo${files.length > 1 ? 's' : ''}` : 'Photos'}
              </>
            )}
          </button>
        </div>

        {/* Share card */}
        <div className="card space-y-4">
          <h2 className="font-display text-lg sm:text-xl text-ink-900">Share Event</h2>

          <div className="flex justify-center p-5 bg-surface-50 rounded-2xl border border-surface-100">
            <QRCodeSVG value={shareUrl || 'https://facevault.app'} size={130} fgColor="#111111" bgColor="transparent" />
          </div>

          <div className="flex items-center gap-2">
            <input
              readOnly
              value={shareUrl}
              className="input flex-1 text-xs bg-surface-50 truncate"
              aria-label="Share URL"
            />
            <button
              id="copy-link-btn"
              onClick={handleCopy}
              className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 ${
                copied
                  ? 'bg-emerald-500 text-white'
                  : 'bg-surface-100 hover:bg-surface-200 text-ink-600'
              }`}
              aria-label="Copy share link"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
          </div>

          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary w-full py-2.5"
          >
            <ExternalLink size={14} /> Open guest page
          </a>
        </div>
      </div>

      {/* ── Job history ──────────────────────────────────── */}
      {jobs.length > 0 && (
        <div className="card">
          <h2 className="font-display text-lg sm:text-xl mb-4 text-ink-900">Processing History</h2>
          <div className="space-y-2">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3 border-b border-surface-100 last:border-0"
              >
                <div>
                  <p className="text-sm font-medium text-ink-700">
                    Job #{job.id.slice(0, 8)}
                  </p>
                  <p className="text-xs text-ink-400">
                    {new Date(job.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-xs text-ink-500">
                      {job.processed}/{job.total} photos
                    </p>
                    {job.status === 'processing' && (
                      <p className="text-xs font-medium text-amber-600">{job.progress}%</p>
                    )}
                  </div>
                  <StatusBadge status={job.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
