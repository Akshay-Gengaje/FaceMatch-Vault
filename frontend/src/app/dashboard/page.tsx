'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar, ImageIcon, Loader2, Plus, TrendingUp,
  Clock, CheckCircle, ArrowRight,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { eventsApi, jobsApi } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [events, setEvents] = useState<any[]>([]);
  const [queueStats, setQueueStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await eventsApi.getAll();
        setEvents(data);
        if (user?.role === 'company') {
          const { data: stats } = await jobsApi.getQueueStats();
          setQueueStats(stats);
        }
      } catch {}
      setLoading(false);
    };
    load();
  }, [user]);

  const stats = [
    {
      label: 'Total Events',
      value: events.length,
      icon: Calendar,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
      border: 'border-blue-100',
    },
    {
      label: 'Processing',
      value: events.filter((e) => e.status === 'processing').length,
      icon: Clock,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      border: 'border-amber-100',
    },
    {
      label: 'Completed',
      value: events.filter((e) => e.status === 'completed').length,
      icon: CheckCircle,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
      border: 'border-emerald-100',
    },
    {
      label: 'Total Photos',
      value: events.reduce((s: number, e: any) => s + (e._count?.images || 0), 0),
      icon: ImageIcon,
      color: 'text-brand-600',
      bg: 'bg-brand-50',
      border: 'border-brand-100',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-brand-500" size={32} />
          <p className="text-ink-400 text-sm">Loading dashboard…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* ── Header ───────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl text-ink-900">
            Good {getGreeting()}, {user?.name?.split(' ')[0] || 'there'} 👋
          </h1>
          <p className="text-ink-400 text-sm mt-1">Here&apos;s what&apos;s happening with your events</p>
        </div>
        {user?.role !== 'company' && (
          <Link href="/dashboard/events/new" className="btn-brand self-start sm:self-auto">
            <Plus size={16} /> New Event
          </Link>
        )}
      </div>

      {/* ── Stats ─────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className={`card p-4 sm:p-5 border ${s.border} hover:shadow-card-lg transition-shadow duration-200`}
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${s.bg}`}>
              <s.icon size={17} className={s.color} />
            </div>
            <p className={`text-2xl sm:text-3xl font-display ${s.color}`}>{s.value}</p>
            <p className="text-xs text-ink-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Queue stats (company only) ─────────────────── */}
      {queueStats && (
        <div className="card">
          <h2 className="font-display text-lg mb-4 flex items-center gap-2 text-ink-900">
            <TrendingUp size={18} className="text-brand-500" /> Queue Status
          </h2>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {Object.entries(queueStats).map(([key, val]) => (
              <div key={key} className="text-center bg-surface-50 rounded-2xl py-3 px-2">
                <p className="text-xl font-display text-ink-900">{val as number}</p>
                <p className="text-xs text-ink-400 capitalize mt-0.5">{key}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Recent events ─────────────────────────────── */}
      <div className="card">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-lg sm:text-xl text-ink-900">Recent Events</h2>
          <Link
            href="/dashboard/events"
            className="flex items-center gap-1 text-sm text-brand-500 hover:text-brand-600 font-medium transition-colors"
          >
            View all <ArrowRight size={14} />
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl bg-surface-50 border-2 border-dashed border-surface-200 flex items-center justify-center mx-auto mb-4">
              <Calendar size={24} className="text-ink-200" />
            </div>
            <p className="text-sm text-ink-400 mb-4">No events yet</p>
            {user?.role !== 'company' && (
              <Link href="/dashboard/events/new" className="btn-brand inline-flex text-sm">
                <Plus size={14} /> Create your first event
              </Link>
            )}
          </div>
        ) : (
          <div className="divide-y divide-surface-100">
            {events.slice(0, 5).map((event) => (
              <Link
                key={event.id}
                href={`/dashboard/events/${event.id}`}
                className="flex items-center justify-between gap-3 py-3 hover:bg-surface-50 -mx-2 px-2 rounded-xl transition-colors group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-brand-50 flex items-center justify-center shrink-0">
                    <Calendar size={15} className="text-brand-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-900 truncate group-hover:text-brand-600 transition-colors">
                      {event.name}
                    </p>
                    <p className="text-xs text-ink-400 mt-0.5">
                      {event._count?.images ?? 0} photos ·{' '}
                      {new Date(event.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                </div>
                <StatusBadge status={event.status} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
