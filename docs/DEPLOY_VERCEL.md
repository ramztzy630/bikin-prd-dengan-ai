# Deploy ke Vercel + Supabase

Aplikasi di Vercel, database dan login di Supabase. Semua langkah bisa dilakukan dari browser HP.

Per 26 Desember 2026, project Vercel (`bikin-prd-dengan-ai`, deploy otomatis dari `main`) dan project Supabase dengan nama yang sama sudah ada. Langkah di bawah hanya perlu untuk membangun ulang dari nol.

## 1. Supabase

1. Buat project baru di https://supabase.com (pilih region Singapore).
2. Buka **SQL Editor**, jalankan isi setiap file di `supabase/migrations/` satu per satu, urut dari nama file terkecil.
3. **Authentication → Sign In / Providers**: matikan **Allow new users to sign up**. Aplikasi belum punya halaman daftar, dan tanpa ini orang lain bisa mendaftar lewat API lalu memakai kuota AI.
4. **Authentication → Users → Add user**: buat akunmu, centang **Auto Confirm User**.
5. Catat **Project URL** dan **Publishable key** (Project Settings → API Keys).

## 2. CIORA

Buat API key baru di dashboard CIORA dan cabut key lama (lihat `README.md`).

## 3. Vercel

1. Di https://vercel.com pilih **Add New → Project**, lalu import repo ini. Framework terdeteksi otomatis (Next.js).
2. Isi **Environment Variables** sebelum deploy:

| Nama | Isi |
| --- | --- |
| `CIORA_API_KEY` | key CIORA baru |
| `CIORA_BASE_URL` | `https://ciora.id/v1` |
| `CIORA_MODEL` | `go/gemini-3.8-flash` |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key Supabase |

`SUPABASE_SERVICE_ROLE_KEY` tidak perlu diisi.

3. Deploy. Setelah itu, di **Settings → Functions** set region ke Singapore (`sin1`) agar dekat dengan database, lalu redeploy.
4. Pastikan **Fluid Compute** aktif (route AI butuh sampai 90 detik).

Variabel `NEXT_PUBLIC_*` ditanam saat build, jadi setiap kali diubah harus redeploy.

## 4. Cek setelah deploy

Login → buat project → kirim pesan → buat rencana → buat workflow → buat dokumen → unduh ZIP.

## Batasan paket gratis

- Supabase Free mem-pause project yang sepi selama sekitar 1 minggu; bisa di-restore dari dashboard.
- Vercel Hobby hanya untuk pemakaian non-komersial.
