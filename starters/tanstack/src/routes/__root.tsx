import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import styles from '../styles.css?url';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Catatan' },
    ],
    links: [{ rel: 'stylesheet', href: styles }],
  }),
  notFoundComponent: () => <p>Halaman tidak ditemukan</p>,
  component: () => (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body className="mx-auto min-h-dvh max-w-lg px-4 py-10">
        <Outlet />
        <Scripts />
      </body>
    </html>
  ),
});
