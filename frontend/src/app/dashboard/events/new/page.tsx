'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, ChevronLeft, Calendar } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { eventsApi } from '@/lib/api';

export default function NewEventPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    if (!name.trim()) return toast.error('Event name is required');
    setLoading(true);
    try {
      const { data } = await eventsApi.create({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      toast.success('Event created!');
      router.push(`/dashboard/events/${data.id}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Failed to create event');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto">
      <Link
        href="/dashboard/events"
        className="inline-flex items-center gap-1 text-ink-400 text-sm mb-6 hover:text-ink-900 transition-colors"
      >
        <ChevronLeft size={16} /> Back to events
      </Link>

      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-brand-500 flex items-center justify-center shadow-lg shadow-brand-500/30">
          <Calendar size={22} className="text-white" />
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl text-ink-900">New Event</h1>
          <p className="text-ink-400 text-sm">Create an event to start uploading photos</p>
        </div>
      </div>

      <div className="card space-y-5">
        <div>
          <label htmlFor="event-name" className="block text-sm font-medium text-ink-700 mb-2">
            Event name <span className="text-brand-500">*</span>
          </label>
          <input
            id="event-name"
            type="text"
            placeholder="e.g. Sarah & John's Wedding"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            className="input"
            autoFocus
            maxLength={200}
          />
          <p className="text-xs text-ink-300 mt-1.5">{name.length}/200 characters</p>
        </div>

        <div>
          <label htmlFor="event-description" className="block text-sm font-medium text-ink-700 mb-2">
            Description{' '}
            <span className="text-ink-300 font-normal">(optional)</span>
          </label>
          <textarea
            id="event-description"
            placeholder="Describe the event…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="input resize-none"
            rows={3}
            maxLength={1000}
          />
          <p className="text-xs text-ink-300 mt-1.5">{description.length}/1000 characters</p>
        </div>

        <div className="flex gap-3 pt-2">
          <Link href="/dashboard/events" className="btn-secondary flex-1">
            Cancel
          </Link>
          <button
            id="create-event-btn"
            onClick={handleCreate}
            disabled={loading || !name.trim()}
            className="btn-brand flex-1"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : 'Create Event'}
          </button>
        </div>
      </div>
    </div>
  );
}
