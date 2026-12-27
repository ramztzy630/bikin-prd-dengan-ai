# Starter Next JS

Aplikasi web dengan login dan contoh fitur Catatan. Dibuat dengan Next.js, TypeScript, Tailwind, dan PostgreSQL.

## Mencoba

Butuh Node.js 22 atau lebih baru.

```
npm install
npm run dev
```

Buka http://localhost:3000. Tidak perlu memasang database: selama `DATABASE_URL` kosong, data disimpan di folder `.data`.

## Memasang di Vercel

1. Buat database PostgreSQL, misalnya di Supabase atau Neon.
2. Isi `DATABASE_URL` di pengaturan proyek Vercel.
3. Deploy. Tabel dibuat otomatis saat aplikasi pertama kali dibuka.

## Isi

- `lib/db.ts`: tabel dan koneksi database
- `lib/auth.ts`: daftar, masuk, keluar, dan sesi
- `lib/notes.ts`: contoh fitur, tiap pengguna hanya melihat miliknya
- `app/`: halaman dan aksi
- `npm test`: menjalankan tes

Belum ada: lupa kata sandi dan verifikasi email.
