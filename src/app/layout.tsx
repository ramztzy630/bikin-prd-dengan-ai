import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = {
  title: 'BIKIN PRD DENGAN AI – Susun PRD dari idemu',
  description:
    'Ubah ide aplikasi menjadi rencana produk, alur kerja visual, dan dokumen siap pakai dalam satu ruang kerja.',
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
    <html lang="id" className="dark">
      <body className="bg-canvas-bg text-slate-100 antialiased font-sans selection:bg-brand-orange/30 selection:text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
