'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Calendar, Users, Settings,
  LogOut, Camera, Menu, X,
} from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { authApi } from '@/lib/api';
import Cookies from 'js-cookie';
import toast from 'react-hot-toast';
import clsx from 'clsx';

const photographerNav = [
  { href: '/dashboard',         icon: LayoutDashboard, label: 'Dashboard' },
  { href: '/dashboard/events',  icon: Calendar,        label: 'My Events' },
];

const companyNav = [
  { href: '/dashboard',                icon: LayoutDashboard, label: 'Overview'      },
  { href: '/dashboard/events',         icon: Calendar,        label: 'All Events'    },
  { href: '/dashboard/photographers',  icon: Users,           label: 'Photographers' },
  { href: '/dashboard/jobs',           icon: Settings,        label: 'Job Monitor'   },
];

function SidebarContent({
  nav,
  pathname,
  user,
  onLogout,
  onClose,
}: {
  nav: typeof photographerNav;
  pathname: string;
  user: any;
  onLogout: () => void;
  onClose?: () => void;
}) {
  return (
    <div className="flex flex-col h-full py-6 px-4">
      {/* Logo */}
      <div className="flex items-center justify-between px-2 mb-8">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-brand-500 flex items-center justify-center shrink-0">
            <Camera size={16} className="text-white" />
          </div>
          <span className="font-display text-xl text-ink-900">FaceVault</span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-100 text-ink-400 transition-colors lg:hidden"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1" aria-label="Dashboard navigation">
        {nav.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={clsx(
                'nav-item',
                active ? 'nav-item-active' : 'nav-item-default',
              )}
              aria-current={active ? 'page' : undefined}
            >
              <item.icon size={16} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* User + logout */}
      <div className="border-t border-surface-100 pt-4 mt-4 space-y-2">
        <div className="flex items-center gap-3 px-2 py-1">
          <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 text-sm font-bold overflow-hidden shrink-0">
            {user?.avatar
              ? <img src={user.avatar} alt={user.name || ''} className="w-full h-full object-cover" />
              : (user?.name?.[0] || user?.email?.[0] || '?').toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink-900 truncate">
              {user?.name || user?.email || user?.phone}
            </p>
            <p className="text-xs text-ink-400 capitalize">{user?.role}</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-ink-400 hover:text-red-500 hover:bg-red-50 transition-all w-full"
        >
          <LogOut size={14} />
          Sign out
        </button>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, clearAuth } = useAuthStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) router.replace('/auth');
  }, [isAuthenticated, router]);

  // Close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  // Prevent body scroll when mobile sidebar is open
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [sidebarOpen]);

  const nav = user?.role === 'company' ? companyNav : photographerNav;

  const handleLogout = async () => {
    const refreshToken = Cookies.get('refreshToken');
    if (refreshToken) {
      try { await authApi.logout(refreshToken); } catch {}
    }
    clearAuth();
    toast.success('Signed out');
    router.replace('/auth');
  };

  if (!user) return null;

  return (
    <div className="min-h-screen flex bg-surface-50">
      {/* ── Desktop sidebar ────────────────────────────── */}
      <aside className="hidden lg:flex w-60 bg-white border-r border-surface-100 flex-col fixed h-full z-20">
        <SidebarContent
          nav={nav}
          pathname={pathname}
          user={user}
          onLogout={handleLogout}
        />
      </aside>

      {/* ── Mobile sidebar overlay ─────────────────────── */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ── Mobile sidebar drawer ──────────────────────── */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-40 w-72 bg-white shadow-card-xl flex flex-col transition-transform duration-300 ease-in-out lg:hidden',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
        aria-label="Navigation sidebar"
      >
        <SidebarContent
          nav={nav}
          pathname={pathname}
          user={user}
          onLogout={handleLogout}
          onClose={() => setSidebarOpen(false)}
        />
      </aside>

      {/* ── Main content ───────────────────────────────── */}
      <div className="flex-1 lg:ml-60 flex flex-col min-h-screen">
        {/* Mobile top bar */}
        <header className="lg:hidden sticky top-0 z-10 bg-white/90 backdrop-blur-md border-b border-surface-100 px-4 h-14 flex items-center justify-between">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-xl hover:bg-surface-100 text-ink-600 transition-colors"
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-brand-500 flex items-center justify-center">
              <Camera size={12} className="text-white" />
            </div>
            <span className="font-display text-base text-ink-900">FaceVault</span>
          </div>
          <div className="w-9" /> {/* spacer */}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
