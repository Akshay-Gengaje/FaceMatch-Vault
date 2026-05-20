import Link from 'next/link';
import { Camera, Zap, Shield, Users, ArrowRight, Star } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white overflow-x-hidden">
      {/* ── Nav ───────────────────────────────────────── */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-surface-100">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-brand-500 flex items-center justify-center">
              <Camera size={16} className="text-white" />
            </div>
            <span className="font-display text-xl text-ink-900">FaceVault</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/auth" className="btn-ghost hidden sm:inline-flex text-sm px-4 py-2">
              Sign in
            </Link>
            <Link href="/auth" className="btn-brand text-sm px-4 py-2">
              Get started <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ──────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-12 sm:pb-20 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-brand-50 text-brand-600 text-xs font-medium mb-8 border border-brand-100">
          <Zap size={12} /> AI-powered face recognition
        </div>

        <h1 className="font-display text-4xl sm:text-6xl md:text-7xl text-ink-900 leading-[1.05] mb-6 tracking-tight">
          Find yourself in<br />
          <span className="text-brand-500">every photo</span>
        </h1>

        <p className="text-ink-500 text-base sm:text-xl max-w-xl mx-auto mb-10 leading-relaxed">
          Upload event photos once. Guests scan their face and instantly discover every image they appear in.
        </p>

        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Link href="/auth" className="btn-brand text-sm sm:text-base px-6 sm:px-8 py-3 sm:py-3.5 rounded-2xl shadow-lg shadow-brand-500/25">
            Start for free <ArrowRight size={16} />
          </Link>
          <Link href="#how-it-works" className="btn-secondary text-sm sm:text-base px-6 sm:px-8 py-3 sm:py-3.5 rounded-2xl">
            See how it works
          </Link>
        </div>

        {/* Social proof */}
        <div className="flex items-center justify-center gap-1.5 mt-10 text-ink-400 text-xs">
          {[...Array(5)].map((_, i) => (
            <Star key={i} size={12} className="fill-amber-400 text-amber-400" />
          ))}
          <span className="ml-1">Trusted by 500+ photographers</span>
        </div>
      </section>

      {/* ── Feature cards ─────────────────────────────── */}
      <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-20">
        <div className="text-center mb-10">
          <h2 className="font-display text-2xl sm:text-4xl text-ink-900 mb-3">How it works</h2>
          <p className="text-ink-400 text-sm sm:text-base max-w-md mx-auto">Three simple steps to transform your event photography</p>
        </div>
        <div className="grid sm:grid-cols-3 gap-4 sm:gap-6">
          {[
            {
              icon: Camera,
              step: '01',
              title: 'Photographer uploads',
              desc: 'Create an event, drag-drop hundreds of photos. We handle the rest.',
              gradient: 'from-blue-500 to-blue-600',
              glow: 'shadow-blue-500/20',
            },
            {
              icon: Zap,
              step: '02',
              title: 'AI processes faces',
              desc: 'Our engine detects and indexes every face in every photo automatically.',
              gradient: 'from-brand-500 to-brand-600',
              glow: 'shadow-brand-500/20',
            },
            {
              icon: Users,
              step: '03',
              title: 'Guests find themselves',
              desc: 'Share a link. Guests scan their selfie and see all photos they appear in.',
              gradient: 'from-emerald-500 to-emerald-600',
              glow: 'shadow-emerald-500/20',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="card hover:shadow-card-lg transition-all duration-300 hover:-translate-y-1 group"
            >
              <div className="flex items-start justify-between mb-5">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${f.gradient} flex items-center justify-center shadow-lg ${f.glow} group-hover:scale-110 transition-transform duration-300`}>
                  <f.icon size={22} className="text-white" />
                </div>
                <span className="text-3xl font-display text-surface-200 font-bold">{f.step}</span>
              </div>
              <h3 className="font-display text-xl mb-2 text-ink-900">{f.title}</h3>
              <p className="text-ink-400 text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="relative bg-ink-900 rounded-3xl sm:rounded-4xl p-8 sm:p-14 text-center overflow-hidden">
          {/* Background decoration */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-brand-500/10 blur-3xl" />
            <div className="absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl" />
          </div>

          <div className="relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-brand-500/20 border border-brand-500/30 flex items-center justify-center mx-auto mb-5">
              <Shield size={24} className="text-brand-400" />
            </div>
            <h2 className="font-display text-3xl sm:text-4xl text-white mb-3">Privacy first</h2>
            <p className="text-surface-300 text-sm sm:text-lg mb-8 max-w-lg mx-auto leading-relaxed">
              Face data is never stored permanently. Images are served directly from CDN.
              Guests remain completely anonymous.
            </p>
            <Link href="/auth" className="btn-brand text-sm sm:text-base px-6 sm:px-8 py-3 sm:py-3.5 rounded-2xl shadow-lg shadow-brand-500/25">
              Get started free <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ────────────────────────────────────── */}
      <footer className="border-t border-surface-100 py-8 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-ink-300">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-lg bg-brand-500 flex items-center justify-center">
              <Camera size={10} className="text-white" />
            </div>
            <span>FaceVault</span>
          </div>
          <p>© {new Date().getFullYear()} FaceVault. Built with care.</p>
          <div className="flex items-center gap-4">
            <Link href="/auth" className="hover:text-ink-700 transition-colors">Sign in</Link>
            <Link href="/auth" className="hover:text-ink-700 transition-colors">Get started</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
