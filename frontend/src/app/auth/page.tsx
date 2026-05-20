'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Phone, Mail, ArrowRight, Loader2, ChevronLeft, Camera, Eye, EyeOff } from 'lucide-react';
import { authApi } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';

type Step = 'choose' | 'phone' | 'otp' | 'company';

export default function AuthPage() {
  const router = useRouter();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [step, setStep] = useState<Step>('choose');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // ─── Google OAuth ──────────────────────────────────────────────
  const handleGoogleLogin = () => {
    window.location.href = `${process.env.NEXT_PUBLIC_API_URL}/auth/google`;
  };

  // ─── Phone: send OTP ──────────────────────────────────────────
  const handleSendOtp = async () => {
    if (!phone.trim()) return toast.error('Enter your phone number');
    setLoading(true);
    try {
      await authApi.sendOtp(phone);
      toast.success('OTP sent!');
      setStep('otp');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  // ─── OTP: verify ──────────────────────────────────────────────
  const handleVerifyOtp = async () => {
    if (otp.length !== 6) return toast.error('Enter 6-digit OTP');
    setLoading(true);
    try {
      const { data } = await authApi.verifyOtp(phone, otp);
      setAuth(data.user, data.accessToken, data.refreshToken);
      toast.success('Welcome to FaceVault!');
      router.push('/dashboard');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  // ─── Company Login ─────────────────────────────────────────────
  const handleCompanyLogin = async () => {
    if (!email || !password) return toast.error('Fill in all fields');
    setLoading(true);
    try {
      const { data } = await authApi.companyLogin(email, password);
      setAuth(data.user, data.accessToken, data.refreshToken);
      toast.success('Welcome back!');
      router.push('/dashboard');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const stepTitle: Record<Step, string> = {
    choose: 'Welcome back',
    phone: 'Enter your number',
    otp: 'Verify OTP',
    company: 'Company login',
  };

  const stepSubtitle: Record<Step, string> = {
    choose: 'Choose how to continue',
    phone: `We'll send a code to ${phone || 'your number'}`,
    otp: `Code sent to ${phone}`,
    company: 'Sign in with your company account',
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-surface-50 via-white to-brand-50/30 flex flex-col items-center justify-center p-4">
      {/* Back link */}
      <Link
        href="/"
        className="flex items-center gap-1.5 text-ink-400 text-sm mb-8 hover:text-ink-900 transition-colors group"
      >
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded-lg bg-brand-500 flex items-center justify-center">
            <Camera size={12} className="text-white" />
          </div>
          <span className="font-display text-base text-ink-700">FaceVault</span>
        </div>
      </Link>

      <div className="w-full max-w-sm animate-slide-up">
        {/* Card */}
        <div className="bg-white rounded-3xl shadow-card-xl border border-surface-100 p-7 sm:p-8">
          {/* Step back button */}
          {step !== 'choose' && (
            <button
              onClick={() => { setStep('choose'); setOtp(''); }}
              className="flex items-center gap-1 text-ink-400 text-xs mb-5 hover:text-ink-700 transition-colors"
            >
              <ChevronLeft size={14} /> Back
            </button>
          )}

          {/* Header */}
          <div className="mb-7">
            <h1 className="font-display text-2xl sm:text-3xl text-ink-900 mb-1">
              {stepTitle[step]}
            </h1>
            <p className="text-ink-400 text-sm">{stepSubtitle[step]}</p>
          </div>

          {/* ── CHOOSE ────────────────────────────────── */}
          {step === 'choose' && (
            <div className="space-y-3">
              <button
                id="google-login-btn"
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 px-4 py-3.5 rounded-2xl border border-surface-200 bg-white hover:bg-surface-50 active:scale-[0.98] transition-all text-sm font-medium text-ink-900 shadow-sm"
              >
                <GoogleIcon />
                Continue with Google
              </button>

              <button
                id="phone-login-btn"
                onClick={() => setStep('phone')}
                className="w-full flex items-center justify-center gap-3 px-4 py-3.5 rounded-2xl border border-surface-200 bg-white hover:bg-surface-50 active:scale-[0.98] transition-all text-sm font-medium text-ink-900"
              >
                <div className="w-5 h-5 rounded-md bg-brand-500 flex items-center justify-center">
                  <Phone size={11} className="text-white" />
                </div>
                Continue with Phone
              </button>

              <div className="flex items-center gap-3 my-1">
                <div className="flex-1 h-px bg-surface-200" />
                <span className="text-xs text-ink-300">or</span>
                <div className="flex-1 h-px bg-surface-200" />
              </div>

              <button
                id="company-login-btn"
                onClick={() => setStep('company')}
                className="w-full flex items-center justify-center gap-3 px-4 py-3.5 rounded-2xl border border-surface-200 bg-white hover:bg-surface-50 active:scale-[0.98] transition-all text-sm font-medium text-ink-400 hover:text-ink-700"
              >
                <Mail size={15} />
                Company admin login
              </button>
            </div>
          )}

          {/* ── PHONE ─────────────────────────────────── */}
          {step === 'phone' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-500 mb-1.5">
                  Phone number
                </label>
                <input
                  id="phone-input"
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendOtp()}
                  className="input"
                  autoFocus
                />
              </div>
              <button
                id="send-otp-btn"
                onClick={handleSendOtp}
                disabled={loading || !phone.trim()}
                className="btn-brand w-full py-3.5"
              >
                {loading
                  ? <Loader2 size={16} className="animate-spin" />
                  : <><span>Send OTP</span><ArrowRight size={15} /></>
                }
              </button>
            </div>
          )}

          {/* ── OTP ───────────────────────────────────── */}
          {step === 'otp' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-500 mb-1.5">
                  6-digit code
                </label>
                <input
                  id="otp-input"
                  type="text"
                  inputMode="numeric"
                  placeholder="000000"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  onKeyDown={(e) => e.key === 'Enter' && handleVerifyOtp()}
                  className="input text-center text-2xl tracking-[0.4em] font-display"
                  autoFocus
                />
              </div>
              <button
                id="verify-otp-btn"
                onClick={handleVerifyOtp}
                disabled={loading || otp.length !== 6}
                className="btn-brand w-full py-3.5"
              >
                {loading
                  ? <Loader2 size={16} className="animate-spin" />
                  : <><span>Verify & continue</span><ArrowRight size={15} /></>
                }
              </button>
              <button
                onClick={() => { setOtp(''); setStep('phone'); }}
                className="w-full text-center text-ink-400 text-xs hover:text-ink-700 transition-colors py-1"
              >
                ← Change number
              </button>
            </div>
          )}

          {/* ── COMPANY ───────────────────────────────── */}
          {step === 'company' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-500 mb-1.5">
                  Email address
                </label>
                <input
                  id="email-input"
                  type="email"
                  placeholder="admin@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-500 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCompanyLogin()}
                    className="input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-300 hover:text-ink-600 transition-colors p-0.5"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <button
                id="company-submit-btn"
                onClick={handleCompanyLogin}
                disabled={loading || !email || !password}
                className="btn-primary w-full py-3.5"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : 'Sign in'}
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-ink-300 mt-5">
          By continuing you agree to our{' '}
          <span className="underline underline-offset-2 cursor-pointer hover:text-ink-500 transition-colors">
            Terms & Privacy Policy
          </span>
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}
