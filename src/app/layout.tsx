import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppShell } from '@/components/layout/AppShell';

export const metadata: Metadata = {
  title: 'Bikin PRD',
  description: 'Susun PRD dari idemu.',
  applicationName: 'Bikin PRD',
};

export const viewport: Viewport = {
  themeColor: '#121211',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className="dark">
      <body className="bg-canvas-bg text-neutral-100 antialiased font-sans selection:bg-accent/30 selection:text-white">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
