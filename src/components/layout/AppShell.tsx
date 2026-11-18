'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Menu, 
  X, 
  Sparkles, 
  Layers, 
  FileText, 
  ShieldCheck, 
  Workflow, 
  LayoutDashboard,
  LogIn
} from 'lucide-react';

interface AppShellProps {
  children: React.ReactNode;
}

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'AI Planner', href: '/projects/demo/plan', icon: Sparkles },
  { name: 'Workflow Canvas', href: '/projects/demo/workflow', icon: Workflow },
  { name: 'Documents', href: '/projects/demo/documents', icon: FileText },
];

export function AppShell({ children }: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-canvas-bg text-slate-100 canvas-grid-bg">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-50 border-b border-canvas-border bg-canvas-surface/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Brand Logo & Title */}
            <div className="flex items-center space-x-3">
              <Link 
                href="/" 
                className="flex items-center space-x-3 group focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange rounded-lg p-1.5"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-900 border border-canvas-border flex items-center justify-center group-hover:border-brand-orange/60 transition-colors">
                  <Layers className="w-5 h-5 text-brand-orange" />
                </div>
                <div>
                  <span className="text-base font-bold tracking-tight text-white group-hover:text-brand-orange transition-colors">
                    BIKIN PRD DENGAN AI
                  </span>
                  <span className="hidden sm:inline-block ml-2 text-xs font-mono text-slate-400">
                    v0.1.0
                  </span>
                </div>
              </Link>
            </div>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center space-x-1" aria-label="Main Navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className="flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium text-slate-300 hover:text-white hover:bg-canvas-card/80 transition-colors border border-transparent hover:border-canvas-border focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange min-h-[44px]"
                  >
                    <Icon className="w-4 h-4 text-slate-400" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Right Status Badge & Auth Button */}
            <div className="hidden sm:flex items-center space-x-3">
              <div className="flex items-center space-x-2 px-2.5 py-1 rounded-full text-xs font-medium bg-canvas-card border border-canvas-border text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-mono">Phase 1: Shell</span>
              </div>
              <Link
                href="/login"
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-canvas-card border border-canvas-border hover:border-brand-orange/50 text-slate-200 hover:text-white transition-colors min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
              >
                <LogIn className="w-3.5 h-3.5 text-brand-orange" />
                <span>Sign in</span>
              </Link>
            </div>

            {/* Mobile Hamburger Button */}
            <div className="flex md:hidden items-center space-x-2">
              <Link
                href="/login"
                className="p-2 rounded-md text-slate-400 hover:text-white hover:bg-canvas-card min-h-[44px] min-w-[44px] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange"
                aria-label="Sign in"
              >
                <LogIn className="w-5 h-5 text-brand-orange" />
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="inline-flex items-center justify-center p-2.5 rounded-md text-slate-400 hover:text-white hover:bg-canvas-card focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange min-h-[44px] min-w-[44px]"
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle Navigation Menu"
              >
                {mobileMenuOpen ? (
                  <X className="w-6 h-6" />
                ) : (
                  <Menu className="w-6 h-6" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-canvas-border bg-canvas-surface/95 px-4 pt-2 pb-4 space-y-1">
            <div className="py-2 mb-2 flex items-center justify-between border-b border-canvas-border">
              <span className="text-xs font-mono uppercase text-slate-400 tracking-wider">Navigation</span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                Phase 1 Shell
              </span>
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-between px-3 py-3 rounded-lg text-base font-medium text-slate-200 hover:text-white hover:bg-canvas-card border border-transparent hover:border-canvas-border min-h-[48px]"
                >
                  <div className="flex items-center space-x-3">
                    <Icon className="w-5 h-5 text-brand-orange" />
                    <span>{item.name}</span>
                  </div>
                </Link>
              );
            })}
            <div className="pt-2 border-t border-canvas-border">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center space-x-3 px-3 py-3 rounded-lg text-base font-medium text-slate-200 hover:text-white hover:bg-canvas-card border border-canvas-border min-h-[48px]"
              >
                <LogIn className="w-5 h-5 text-brand-orange" />
                <span>Sign in</span>
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-canvas-border bg-canvas-surface/60 py-6 px-4 sm:px-6 lg:px-8 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Server-side CIORA configuration • Security hardened • Zero client secrets</span>
          </div>
          <div className="flex items-center space-x-4 font-mono">
            <span>Next.js App Router</span>
            <span>•</span>
            <span>TypeScript</span>
            <span>•</span>
            <span>Tailwind CSS</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
