# Starter Mobile

Aplikasi Android dan iOS dengan login dan contoh fitur Catatan, beserta API-nya. Dibuat dengan Expo, Express, TypeScript, dan PostgreSQL.

## Mencoba

Butuh Node.js 22 atau lebih baru dan aplikasi Expo Go di HP.

Terminal pertama, untuk API:

```
cd api
npm install
npm run dev
```

Terminal kedua, untuk aplikasi:

```
cd app
npm install
npm start
```

Pindai kode QR dengan Expo Go. HP dan komputer harus memakai Wi-Fi yang sama. Tidak perlu memasang database: selama `DATABASE_URL` kosong, data disimpan di folder `api/.data`.

## Memasang

1. Pasang folder `api` di hosting Node.js dan isi `DATABASE_URL` dengan alamat PostgreSQL.
2. Isi `EXPO_PUBLIC_API_URL` di `app/.env` dengan alamat API, harus `https`.
3. Ganti nama dan `id.contoh.catatan` di `app/app.json`, lalu buat aplikasinya dengan EAS Build.

## Isi

- `api/src/app.ts`: alamat API
- `api/src/auth.ts`: daftar, masuk, keluar, dan sesi
- `api/src/notes.ts`: contoh fitur, tiap pengguna hanya melihat miliknya
- `app/src/`: layar aplikasi
- `npm test` di folder `api`: menjalankan tes

Belum ada: lupa kata sandi, verifikasi email, dan ikon aplikasi.
