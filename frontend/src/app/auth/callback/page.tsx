'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
import { usersApi } from '@/lib/api';
import Cookies from 'js-cookie';

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);

  useEffect(() => {
    const accessToken = searchParams.get('accessToken');
    const refreshToken = searchParams.get('refreshToken');

    if (!accessToken || !refreshToken) {
      router.replace('/auth');
      return;
    }

    Cookies.set('accessToken', accessToken, { expires: 1 / 96 });
    Cookies.set('refreshToken', refreshToken, { expires: 7 });

    // Fetch user profile
    usersApi
      .getMe()
      .then(({ data }) => {
        setAuth(data, accessToken, refreshToken);
        router.replace('/dashboard');
      })
      .catch(() => router.replace('/auth'));
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="animate-spin mx-auto mb-3 text-brand-500" size={32} />
        <p className="text-ink-500 text-sm">Signing you in…</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="animate-spin mx-auto mb-3 text-brand-500" size={32} />
          <p className="text-ink-500 text-sm">Signing you in…</p>
        </div>
      </div>
    }>
      <AuthCallbackContent />
    </Suspense>
  );
}
