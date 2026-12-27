# SaaS

Aplikasi berlangganan: paket Gratis dibatasi 5 catatan, paket Pro tanpa batas. Dibuat dengan Next.js, TypeScript, Tailwind, PostgreSQL, dan Midtrans.

## Mencoba

Butuh Node.js 22 atau lebih baru.

```
npm install
npm run dev
```

Buka http://localhost:3000. Tidak perlu memasang database: selama `DATABASE_URL` kosong, data disimpan di folder `.data`.

## Mengaktifkan pembayaran

1. Buat akun Midtrans dan ambil Server Key sandbox.
2. Salin `.env.example` menjadi `.env`, lalu isi `MIDTRANS_SERVER_KEY` dan `APP_URL`.
3. Di dashboard Midtrans, isi Payment Notification URL dengan `https://alamat-aplikasimu/api/midtrans`.
4. Lakukan satu pembayaran percobaan di sandbox dan pastikan paket Pro aktif.
5. Kalau sudah benar, ganti dengan kunci produksi dan isi `MIDTRANS_PRODUCTION=true`.

Tes otomatis memakai jawaban Midtrans tiruan, jadi langkah 4 jangan dilewati.

## Memasang di Vercel

Isi `DATABASE_URL` (PostgreSQL, misalnya dari Supabase atau Neon) dan ketiga variabel di atas, lalu deploy.

## Isi

- `lib/billing.ts`: harga, batas paket, pesanan, dan notifikasi pembayaran
- `lib/auth.ts`: daftar, masuk, keluar, dan sesi
- `lib/notes.ts`: contoh fitur yang dibatasi paket
- `lib/db.ts`: tabel dan koneksi database
- `npm test`: menjalankan tes

Belum ada: perpanjangan otomatis, lupa kata sandi, dan verifikasi email.
