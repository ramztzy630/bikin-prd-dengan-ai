import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Catatan Pro' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="mx-auto min-h-dvh max-w-lg px-4 py-10">{children}</body>
    </html>
  );
}
