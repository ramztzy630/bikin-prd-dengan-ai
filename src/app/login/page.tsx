'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';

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
        <h1 className="text-center text-xl font-semibold text-white">
          <Link href="/">Bikin PRD</Link>
        </h1>

        {/* Form */}
        <form onSubmit={handleSignIn} className="space-y-4">
          {error && (
            <div className="flex items-start space-x-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-neutral-300">
              Email
            </label>
            <div className="relative">
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-neutral-100 placeholder:text-neutral-500 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[48px]"
                autoComplete="email"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="password" className="block text-sm font-medium text-neutral-300">
              Kata sandi
            </label>
            <div className="relative">
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-canvas-card border border-canvas-border text-neutral-100 placeholder:text-neutral-500 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-accent min-h-[48px]"
                autoComplete="current-password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-full text-sm font-semibold bg-accent text-neutral-950 hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[44px]"
          >
            <span>{loading ? 'Masuk…' : 'Masuk'}</span>
          </button>
        </form>

      </div>
    </div>
  );
}
