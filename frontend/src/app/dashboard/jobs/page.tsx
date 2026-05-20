'use client';

import { useEffect, useState } from 'react';
import { Loader2, Activity, RefreshCw } from 'lucide-react';
import { jobsApi, eventsApi } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

interface StatCard {
  label: string;
  value: number;
  color: string;
  bg: string;
}

export default function JobMonitorPage() {
  const [stats, setStats] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  const load = async () => {
    setRefreshing(true);
    try {
      const [{ data: s }, { data: ev }] = await Promise.all([
        jobsApi.getQueueStats(),
        eventsApi.getAll(),
      ]);
      setStats(s);
      setEvents(ev.filter((e: any) => ['processing', 'pending'].includes(e.status)));
      setLastRefreshed(new Date());
    } catch {}
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  const statCards: StatCard[] = stats
    ? [
        { label: 'Waiting',   value: stats.waiting,   color: 'text-blue-600',   bg: 'bg-blue-50'   },
        { label: 'Active',    value: stats.active,    color: 'text-amber-600',  bg: 'bg-amber-50'  },
        { label: 'Completed', value: stats.completed, color: 'text-emerald-600', bg: 'bg-emerald-50'},
        { label: 'Failed',    value: stats.failed,    color: 'text-red-600',    bg: 'bg-red-50'    },
        { label: 'Delayed',   value: stats.delayed,   color: 'text-purple-600', bg: 'bg-purple-50' },
      ]
    : [];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* ── Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl text-ink-900 flex items-center gap-2">
            <Activity size={22} className="text-brand-500" /> Job Monitor
          </h1>
          <p className="text-ink-400 text-sm mt-1">
            Real-time queue status
            {lastRefreshed && (
              <> · updated {lastRefreshed.toLocaleTimeString()}</>
            )}
          </p>
        </div>
        <button
          id="refresh-jobs-btn"
          onClick={load}
          disabled={refreshing}
          className="btn-secondary self-start sm:self-auto"
          aria-label="Refresh job monitor"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="animate-spin text-brand-500" size={32} />
          <p className="text-ink-400 text-sm">Loading queue stats…</p>
        </div>
      ) : (
        <>
          {/* ── Queue stats grid ──────────────────────── */}
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {statCards.map((s) => (
              <div key={s.label} className={`card text-center py-5 border-0 ${s.bg}`}>
                <p className={`text-2xl sm:text-3xl font-display ${s.color}`}>{s.value}</p>
                <p className="text-xs text-ink-500 mt-1 font-medium">{s.label}</p>
              </div>
            ))}
          </div>

          {/* ── Auto-refresh indicator ────────────────── */}
          <div className="flex items-center gap-2 text-xs text-ink-300">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            Auto-refreshes every 5 seconds
          </div>

          {/* ── Active events ─────────────────────────── */}
          <div className="card">
            <h2 className="font-display text-lg sm:text-xl mb-4 text-ink-900">Active Processing</h2>
            {events.length === 0 ? (
              <div className="text-center py-10">
                <div className="w-14 h-14 rounded-2xl bg-surface-50 flex items-center justify-center mx-auto mb-3">
                  <Activity size={24} className="text-ink-200" />
                </div>
                <p className="text-sm text-ink-400">No events currently processing</p>
              </div>
            ) : (
              <div className="space-y-3">
                {events.map((ev) => {
                  const pct =
                    ev.totalImages > 0
                      ? Math.round((ev.processedImages / ev.totalImages) * 100)
                      : 0;
                  return (
                    <div
                      key={ev.id}
                      className="p-4 bg-surface-50 border border-surface-100 rounded-2xl"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink-900 truncate">{ev.name}</p>
                          <p className="text-xs text-ink-400 mt-0.5">
                            {ev.photographer?.name || ev.photographer?.email || 'Unknown photographer'} ·{' '}
                            {ev.processedImages}/{ev.totalImages} photos
                          </p>
                        </div>
                        <StatusBadge status={ev.status} />
                      </div>
                      <div className="h-2 bg-surface-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-xs text-ink-400 mt-1.5 text-right font-medium">{pct}%</p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
