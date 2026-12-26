'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';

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
    <div className="min-h-screen flex flex-col bg-canvas-bg text-neutral-100">
      <header className="sticky top-0 z-50 border-b border-canvas-border bg-canvas-bg/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <Link
              href="/"
              className="flex items-center space-x-3 rounded-lg p-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="text-base font-bold tracking-tight text-white">
                Bikin PRD
              </span>
            </Link>

            {!isLogin && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                aria-label="Keluar"
                title="Keluar"
                className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-neutral-400 hover:text-white hover:bg-canvas-card border border-transparent hover:border-canvas-border disabled:opacity-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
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
