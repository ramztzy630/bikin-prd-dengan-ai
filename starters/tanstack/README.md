# Starter Tanstack

Aplikasi web dengan login dan contoh fitur Catatan. Dibuat dengan TanStack Start, Vite, TypeScript, Tailwind, dan PostgreSQL.

## Mencoba

Butuh Node.js 22 atau lebih baru.

```
npm install
npm run dev
```

Buka http://localhost:3000. Tidak perlu memasang database: selama `DATABASE_URL` kosong, data disimpan di folder `.data`.

## Memasang di server

1. Isi `DATABASE_URL` dengan alamat PostgreSQL.
2. Jalankan `npm run build`, lalu `npm start`.

## Isi

- `src/lib/db.ts`: tabel dan koneksi database
- `src/lib/auth.ts`: daftar, masuk, keluar, dan sesi
- `src/lib/notes.ts`: contoh fitur, tiap pengguna hanya melihat miliknya
- `src/server.functions.ts`: fungsi server yang dipanggil halaman
- `src/routes/`: halaman
- `npm test`: menjalankan tes

Belum ada: lupa kata sandi dan verifikasi email.
