'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Layers, LogIn, Mail, Lock, AlertTriangle } from 'lucide-react';

/**
 * Login page placeholder.
 *
 * Uses Supabase Auth client for sign-in. The actual auth call is
 * wrapped in a try/catch — if Supabase public env vars are missing,
 * the UI shows a configuration notice instead of crashing.
 */
export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { createSupabaseBrowserClient } = await import('@/lib/supabase/client');
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) {
        setError('Email atau kata sandi salah. Periksa lagi lalu coba kembali.');
      } else {
        window.location.href = '/dashboard';
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message.includes('Supabase public configuration')) {
        setError('Autentikasi belum dikonfigurasi. Hubungi pengelola aplikasi.');
      } else {
        setError('Terjadi kesalahan saat masuk. Coba lagi.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex-1 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <Link
            href="/"
            className="inline-flex items-center space-x-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange rounded-lg p-1"
          >
            <div className="w-10 h-10 rounded-lg bg-slate-900 border border-canvas-border flex items-center justify-center">
              <Layers className="w-5 h-5 text-brand-orange" />
            </div>
            <span className="text-lg font-bold text-white">BIKIN PRD DENGAN AI</span>
          </Link>
          <p className="text-sm text-slate-400">
            Masuk untuk melanjutkan ke ruang kerjamu
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSignIn} className="space-y-4">
          {error && (
            <div className="flex items-start space-x-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-slate-300">
              Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-slate-100 placeholder:text-slate-500 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange min-h-[48px]"
                autoComplete="email"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium text-slate-300">
              Kata sandi
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-slate-100 placeholder:text-slate-500 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange min-h-[48px]"
                autoComplete="current-password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-brand-orange text-white hover:bg-brand-orange-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[44px]"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Masuk…' : 'Masuk'}</span>
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          Belum punya akun?{' '}
          <span className="text-slate-400">
            Pendaftaran belum tersedia.
          </span>
        </p>
      </div>
    </div>
  );
}
