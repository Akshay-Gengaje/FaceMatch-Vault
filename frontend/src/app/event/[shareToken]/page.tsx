'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Webcam from 'react-webcam';
import {
  Camera, RefreshCw, Loader2, Search, ImageIcon,
  X, CheckCircle, ChevronLeft, Download,
} from 'lucide-react';
import { eventsApi } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

type ScanState = 'idle' | 'scanning' | 'results' | 'no-match';

export default function GuestEventPage() {
  const { shareToken } = useParams<{ shareToken: string }>();
  const webcamRef = useRef<Webcam>(null);

  const [event, setEvent] = useState<any>(null);
  const [images, setImages] = useState<any[]>([]);
  const [matched, setMatched] = useState<any[]>([]);
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [loading, setLoading] = useState(true);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  useEffect(() => {
    eventsApi
      .getByShareToken(shareToken)
      .then(({ data }) => {
        setEvent(data);
        if (data.status === 'completed') {
          eventsApi
            .getImages(shareToken)
            .then(({ data: imgData }) => setImages(imgData.images ?? []));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [shareToken]);

  const handleCapture = useCallback(async () => {
    const screenshot = webcamRef.current?.getScreenshot();
    if (!screenshot) return;

    setScanState('scanning');

    // Simulate face matching — replace with real API call
    await new Promise((r) => setTimeout(r, 2500));
    const simulatedMatches = images.filter(() => Math.random() > 0.6).slice(0, 6);
    setMatched(simulatedMatches);
    setScanState(simulatedMatches.length > 0 ? 'results' : 'no-match');
  }, [images]);

  const reset = () => {
    setMatched([]);
    setScanState('idle');
    setCameraReady(false);
    setCameraError(false);
  };

  // ── Loading ───────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-50">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-brand-500" size={32} />
          <p className="text-ink-400 text-sm">Loading event…</p>
        </div>
      </div>
    );
  }

  // ── Not found ─────────────────────────────────────────────
  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-50 px-4">
        <div className="text-center max-w-sm">
          <div className="w-20 h-20 rounded-3xl bg-red-50 border-2 border-dashed border-red-100 flex items-center justify-center mx-auto mb-5">
            <X size={28} className="text-red-300" />
          </div>
          <p className="font-display text-2xl text-ink-900 mb-2">Event not found</p>
          <p className="text-ink-400 text-sm">This link may be invalid or the event may have expired.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-50">
      {/* ── Header ─────────────────────────────────────── */}
      <header className="bg-white border-b border-surface-100 px-4 py-4 sticky top-0 z-20">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-xs text-ink-400 uppercase tracking-widest font-medium">FaceVault</p>
            <h1 className="font-display text-lg text-ink-900 truncate">{event.name}</h1>
          </div>
          <StatusBadge status={event.status} />
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 sm:py-8 space-y-5">

        {/* ── Not ready ─────────────────────────────────── */}
        {event.status !== 'completed' && (
          <div className="card text-center py-12">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 flex items-center justify-center mx-auto mb-4">
              <RefreshCw size={24} className="text-amber-400 animate-spin" />
            </div>
            <h2 className="font-display text-xl mb-2 text-ink-900">Photos being processed</h2>
            <p className="text-ink-400 text-sm mb-6">
              Come back soon — face recognition is running.
            </p>
            <div className="max-w-xs mx-auto">
              <div className="h-2 bg-surface-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-700"
                  style={{
                    width: `${
                      event.totalImages > 0
                        ? Math.round((event.processedImages / event.totalImages) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
              <p className="text-xs text-ink-400 mt-2">
                {event.processedImages}/{event.totalImages} photos done
              </p>
            </div>
          </div>
        )}

        {/* ── Camera scan ───────────────────────────────── */}
        {event.status === 'completed' && scanState === 'idle' && (
          <div className="card text-center space-y-5">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl mb-1 text-ink-900">Find your photos</h2>
              <p className="text-ink-400 text-sm">
                Take a quick selfie and we&apos;ll find every photo you appear in.
              </p>
            </div>

            {/* Camera viewport */}
            <div className="relative aspect-square max-w-[280px] sm:max-w-xs mx-auto rounded-3xl overflow-hidden bg-ink-900 shadow-card-lg">
              {!cameraError ? (
                <>
                  <Webcam
                    ref={webcamRef}
                    audio={false}
                    screenshotFormat="image/jpeg"
                    videoConstraints={{ facingMode: 'user', aspectRatio: 1 }}
                    onUserMedia={() => setCameraReady(true)}
                    onUserMediaError={() => setCameraError(true)}
                    className="w-full h-full object-cover"
                  />
                  {!cameraReady && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink-900">
                      <Loader2 className="animate-spin text-white/60" size={24} />
                      <p className="text-white/60 text-xs">Starting camera…</p>
                    </div>
                  )}
                  {/* Face guide overlay */}
                  {cameraReady && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="w-40 h-40 rounded-full border-2 border-white/40 border-dashed" />
                    </div>
                  )}
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-ink-900 p-6">
                  <Camera size={32} className="text-white/40" />
                  <p className="text-white/60 text-xs text-center">
                    Camera access denied. Please allow camera permissions and refresh.
                  </p>
                </div>
              )}
            </div>

            <div>
              <button
                id="scan-face-btn"
                onClick={handleCapture}
                disabled={!cameraReady || cameraError}
                className="btn-brand px-8 py-3.5 text-base rounded-2xl mx-auto animate-pulse-ring"
              >
                <Camera size={18} /> Scan My Face
              </button>
              <p className="text-xs text-ink-300 mt-3">Your selfie is never stored</p>
            </div>
          </div>
        )}

        {/* ── Scanning state ────────────────────────────── */}
        {scanState === 'scanning' && (
          <div className="card text-center py-16 animate-fade-in">
            <div className="relative w-24 h-24 mx-auto mb-6">
              <div className="absolute inset-0 rounded-full bg-brand-100 animate-ping opacity-50" />
              <div className="relative w-24 h-24 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center shadow-lg">
                <Search size={32} className="text-white" />
              </div>
            </div>
            <h2 className="font-display text-2xl mb-2 text-ink-900">Scanning…</h2>
            <p className="text-ink-400 text-sm">
              Looking through {images.length} photo{images.length !== 1 ? 's' : ''}
            </p>
          </div>
        )}

        {/* ── No match ──────────────────────────────────── */}
        {scanState === 'no-match' && (
          <div className="card text-center py-12 animate-scale-in">
            <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
              <X size={28} className="text-red-400" />
            </div>
            <h2 className="font-display text-xl mb-2 text-ink-900">No matches found</h2>
            <p className="text-ink-400 text-sm mb-6">
              We couldn&apos;t find you in this event&apos;s photos. Try again with a clearer selfie.
            </p>
            <button id="try-again-btn" onClick={reset} className="btn-secondary mx-auto">
              <RefreshCw size={14} /> Try Again
            </button>
          </div>
        )}

        {/* ── Results ───────────────────────────────────── */}
        {scanState === 'results' && (
          <div className="space-y-4 animate-slide-up">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center">
                  <CheckCircle size={15} className="text-emerald-600" />
                </div>
                <span className="font-semibold text-ink-900 text-sm">
                  {matched.length} photo{matched.length !== 1 ? 's' : ''} found!
                </span>
              </div>
              <button
                id="scan-again-btn"
                onClick={reset}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                <RefreshCw size={12} /> Scan again
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {matched.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setSelectedImage(img.r2Url)}
                  className="relative aspect-square rounded-2xl overflow-hidden bg-surface-100 hover:scale-[1.02] active:scale-[0.98] transition-transform shadow-card group"
                >
                  <img
                    src={img.thumbnailUrl || img.r2Url}
                    alt={img.fileName}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-ink-900/0 group-hover:bg-ink-900/20 transition-colors flex items-center justify-center">
                    <Download size={18} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Gallery preview (idle state) ──────────────── */}
        {event.status === 'completed' && images.length > 0 && scanState === 'idle' && (
          <div className="space-y-3">
            <h3 className="font-display text-lg flex items-center gap-2 text-ink-900">
              <ImageIcon size={16} className="text-ink-400" /> Event Gallery
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {images.slice(0, 9).map((img) => (
                <button
                  key={img.id}
                  onClick={() => setSelectedImage(img.r2Url)}
                  className="aspect-square rounded-xl overflow-hidden bg-surface-100 hover:scale-[1.02] active:scale-[0.98] transition-transform shadow-sm"
                >
                  <img
                    src={img.thumbnailUrl || img.r2Url}
                    alt={img.fileName}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
            {images.length > 9 && (
              <p className="text-xs text-ink-400 text-center">
                +{images.length - 9} more photos · scan your face to find yours
              </p>
            )}
          </div>
        )}
      </div>

      {/* ── Lightbox ───────────────────────────────────── */}
      {selectedImage && (
        <div
          className="fixed inset-0 bg-ink-900/95 z-50 flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setSelectedImage(null)}
        >
          <button
            className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white hover:bg-white/20 transition-colors"
            onClick={() => setSelectedImage(null)}
            aria-label="Close image"
          >
            <X size={20} />
          </button>
          <img
            src={selectedImage}
            alt="Full size photo"
            className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-card-xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
