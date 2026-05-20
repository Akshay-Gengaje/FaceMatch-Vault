'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Calendar, ImageIcon, Search, Loader2, ArrowRight } from 'lucide-react';
import { eventsApi } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuthStore } from '@/stores/auth.store';

export default function EventsPage() {
  const { user } = useAuthStore();
  const [events, setEvents] = useState<any[]>([]);
  const [filtered, setFiltered] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    eventsApi
      .getAll()
      .then(({ data }) => {
        setEvents(data);
        setFiltered(data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const q = query.toLowerCase();
    setFiltered(events.filter((e) => e.name.toLowerCase().includes(q)));
  }, [query, events]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* ── Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl text-ink-900">Events</h1>
          <p className="text-ink-400 text-sm mt-1">
            {events.length} {events.length === 1 ? 'event' : 'events'} total
          </p>
        </div>
        {user?.role !== 'company' && (
          <Link href="/dashboard/events/new" className="btn-brand self-start sm:self-auto">
            <Plus size={16} /> New Event
          </Link>
        )}
      </div>

      {/* ── Search ─────────────────────────────────────── */}
      <div className="relative">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-300 pointer-events-none" />
        <input
          id="events-search"
          type="text"
          placeholder="Search events…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="input pl-11"
          aria-label="Search events"
        />
      </div>

      {/* ── List ───────────────────────────────────────── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="animate-spin text-brand-500" size={28} />
          <p className="text-ink-400 text-sm">Loading events…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card text-center py-16">
          <div className="w-16 h-16 rounded-2xl bg-surface-50 border-2 border-dashed border-surface-200 flex items-center justify-center mx-auto mb-4">
            <Calendar size={24} className="text-ink-200" />
          </div>
          <p className="text-ink-400 text-sm mb-4">
            {query ? 'No events match your search' : 'No events yet'}
          </p>
          {!query && user?.role !== 'company' && (
            <Link href="/dashboard/events/new" className="btn-brand inline-flex">
              <Plus size={14} /> Create Event
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:gap-4">
          {filtered.map((event) => (
            <Link
              key={event.id}
              href={`/dashboard/events/${event.id}`}
              className="card flex items-center justify-between gap-4 hover:shadow-card-lg transition-all duration-200 hover:-translate-y-0.5 group p-4 sm:p-5"
            >
              <div className="flex items-center gap-4 min-w-0">
                {/* Icon */}
                <div className="w-11 h-11 rounded-2xl bg-brand-50 flex items-center justify-center shrink-0 group-hover:bg-brand-100 transition-colors">
                  <Calendar size={19} className="text-brand-500" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-ink-900 truncate group-hover:text-brand-600 transition-colors">
                    {event.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="flex items-center gap-1 text-xs text-ink-400">
                      <ImageIcon size={11} />
                      {event._count?.images ?? 0} photos
                    </span>
                    <span className="text-ink-200 text-xs">·</span>
                    <span className="text-xs text-ink-400">
                      {new Date(event.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </span>
                    {user?.role === 'company' && event.photographer && (
                      <>
                        <span className="text-ink-200 text-xs">·</span>
                        <span className="text-xs text-ink-400">
                          by {event.photographer.name || event.photographer.email}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <StatusBadge status={event.status} />
                <ArrowRight size={14} className="text-ink-300 group-hover:text-brand-500 transition-colors hidden sm:block" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
