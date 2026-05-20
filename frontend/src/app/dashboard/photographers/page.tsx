'use client';

import { useEffect, useState } from 'react';
import { Plus, UserCheck, UserX, Loader2, Users, Mail, Phone } from 'lucide-react';
import toast from 'react-hot-toast';
import { usersApi } from '@/lib/api';

export default function PhotographersPage() {
  const [photographers, setPhotographers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [creating, setCreating] = useState(false);

  const load = () => {
    usersApi
      .getAll('photographer')
      .then(({ data }) => setPhotographers(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const handleCreate = async () => {
    if (!form.name.trim()) return toast.error('Name is required');
    setCreating(true);
    try {
      await usersApi.createPhotographer(form);
      toast.success('Photographer created!');
      setShowForm(false);
      setForm({ name: '', email: '', phone: '', password: '' });
      load();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Failed to create');
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (id: string) => {
    try {
      await usersApi.toggleActive(id);
      setPhotographers((prev) =>
        prev.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p)),
      );
    } catch {
      toast.error('Failed to update status');
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* ── Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl text-ink-900">Photographers</h1>
          <p className="text-ink-400 text-sm mt-1">
            {photographers.length} {photographers.length === 1 ? 'photographer' : 'photographers'} registered
          </p>
        </div>
        <button
          id="add-photographer-btn"
          onClick={() => setShowForm((v) => !v)}
          className={`btn-brand self-start sm:self-auto transition-all ${showForm ? 'bg-ink-900 hover:bg-ink-700' : ''}`}
        >
          {showForm ? <><span>✕</span> Cancel</> : <><Plus size={16} /> Add Photographer</>}
        </button>
      </div>

      {/* ── Create form ────────────────────────────────── */}
      {showForm && (
        <div className="card animate-slide-down border-brand-100">
          <h2 className="font-display text-xl mb-5 text-ink-900">New Photographer</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div>
              <label htmlFor="pg-name" className="block text-xs font-medium text-ink-500 mb-1.5">
                Name <span className="text-brand-500">*</span>
              </label>
              <input
                id="pg-name"
                className="input"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Jane Smith"
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="pg-email" className="block text-xs font-medium text-ink-500 mb-1.5">
                Email
              </label>
              <input
                id="pg-email"
                className="input"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="jane@example.com"
              />
            </div>
            <div>
              <label htmlFor="pg-phone" className="block text-xs font-medium text-ink-500 mb-1.5">
                Phone
              </label>
              <input
                id="pg-phone"
                className="input"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+91 98765 43210"
              />
            </div>
            <div>
              <label htmlFor="pg-password" className="block text-xs font-medium text-ink-500 mb-1.5">
                Password
              </label>
              <input
                id="pg-password"
                className="input"
                type="password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="Min. 8 characters"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => { setShowForm(false); setForm({ name: '', email: '', phone: '', password: '' }); }}
              className="btn-secondary flex-1"
            >
              Cancel
            </button>
            <button
              id="create-photographer-btn"
              onClick={handleCreate}
              disabled={creating || !form.name.trim()}
              className="btn-brand flex-1"
            >
              {creating ? <Loader2 size={15} className="animate-spin" /> : 'Create'}
            </button>
          </div>
        </div>
      )}

      {/* ── List ───────────────────────────────────────── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <Loader2 className="animate-spin text-brand-500" size={28} />
          <p className="text-ink-400 text-sm">Loading photographers…</p>
        </div>
      ) : photographers.length === 0 ? (
        <div className="card text-center py-16">
          <div className="w-16 h-16 rounded-2xl bg-surface-50 border-2 border-dashed border-surface-200 flex items-center justify-center mx-auto mb-4">
            <Users size={24} className="text-ink-200" />
          </div>
          <p className="text-ink-400 text-sm">
            No photographers yet.{' '}
            <button
              onClick={() => setShowForm(true)}
              className="text-brand-500 hover:text-brand-600 font-medium underline underline-offset-2 transition-colors"
            >
              Add one above.
            </button>
          </p>
        </div>
      ) : (
        <div className="card divide-y divide-surface-100 p-0 overflow-hidden">
          {photographers.map((p, idx) => (
            <div
              key={p.id}
              className={`flex items-center justify-between gap-3 px-5 py-4 hover:bg-surface-50 transition-colors ${
                idx === 0 ? 'pt-5' : ''
              } ${idx === photographers.length - 1 ? 'pb-5' : ''}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* Avatar */}
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-100 to-brand-200 flex items-center justify-center text-brand-700 text-sm font-bold shrink-0">
                  {(p.name?.[0] || p.email?.[0] || '?').toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900 truncate">{p.name || '—'}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    {p.email && (
                      <span className="flex items-center gap-1 text-xs text-ink-400">
                        <Mail size={10} /> {p.email}
                      </span>
                    )}
                    {p.phone && (
                      <span className="flex items-center gap-1 text-xs text-ink-400">
                        <Phone size={10} /> {p.phone}
                      </span>
                    )}
                    {!p.email && !p.phone && (
                      <span className="text-xs text-ink-300">No contact info</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`badge text-xs font-medium ${
                    p.isActive
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-red-50 text-red-500'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${p.isActive ? 'bg-emerald-500' : 'bg-red-400'}`} />
                  {p.isActive ? 'Active' : 'Inactive'}
                </span>
                <button
                  onClick={() => handleToggle(p.id)}
                  className={`p-2 rounded-xl transition-all ${
                    p.isActive
                      ? 'hover:bg-red-50 hover:text-red-500 text-ink-400'
                      : 'hover:bg-emerald-50 hover:text-emerald-600 text-ink-400'
                  }`}
                  title={p.isActive ? 'Deactivate' : 'Activate'}
                  aria-label={p.isActive ? `Deactivate ${p.name}` : `Activate ${p.name}`}
                >
                  {p.isActive ? <UserX size={15} /> : <UserCheck size={15} />}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
