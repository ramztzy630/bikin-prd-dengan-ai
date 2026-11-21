'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Layers, LogOut } from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);
  const isLogin = pathname === '/login';

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const { createSupabaseBrowserClient } = await import('@/lib/supabase/client');
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      // Tetap arahkan ke halaman masuk meskipun klien gagal.
    } finally {
      window.location.href = '/login';
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas-bg text-slate-100 canvas-grid-bg">
      <header className="sticky top-0 z-50 border-b border-canvas-border bg-canvas-bg/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link
              href="/"
              className="flex items-center space-x-3 rounded-lg p-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
            >
              <div className="w-9 h-9 rounded-lg bg-canvas-card border border-canvas-border flex items-center justify-center">
                <Layers className="w-5 h-5 text-brand-orange" />
              </div>
              <span className="text-base font-bold tracking-tight text-white">
                BIKIN PRD DENGAN AI
              </span>
            </Link>

            {!isLogin && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Keluar"
                title="Keluar"
                className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-slate-400 hover:text-white hover:bg-canvas-card border border-transparent hover:border-canvas-border disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
              >
                <LogOut className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">{children}</main>
    </div>
  );
}
