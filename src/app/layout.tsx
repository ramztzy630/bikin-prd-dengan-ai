import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = {
  title: 'BIKIN PRD DENGAN AI — Visual AI Project Planning & Documentation',
  description:
    'Transform rough software ideas into structured requirements, visual workflow graphs, and agent-ready Markdown documentation packages.',
  applicationName: 'BIKIN PRD DENGAN AI',
};

export const viewport: Viewport = {
  themeColor: '#080c14',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-canvas-bg text-slate-100 antialiased selection:bg-brand-orange/30 selection:text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
