# Votify

Aplikasi voting dan nominasi berbahasa Indonesia. Next.js App Router, PostgreSQL, Prisma. Event, peserta, kategori, aturan, dan hasil dikelola dari database. Event awal: Si Paling Technofest 2026.

## Jalankan lokal

Butuh Node.js 24 LTS, npm, dan PostgreSQL. Buat database kosong `votify`, lalu:

```bash
npm ci
cp .env.example .env
# Isi DATABASE_URL dan pengaturan seed di .env
npx prisma migrate deploy
npm run dev
```

Buka `http://localhost:3000`. Gunakan `APP_ORIGIN` yang sama persis dengan origin browser, termasuk port.

## Buat admin tanpa file peserta

Isi `ADMIN_USERNAME` dan berikan `ADMIN_PASSWORD` secara privat saat menjalankan `npm run admin:create`. Akun admin baru wajib mengganti kata sandi saat pertama masuk. Perintah ini tidak mengubah akun admin yang sudah ada. Jika NIM yang sama juga terdaftar sebagai peserta, kedua akun tetap terpisah dan harus memakai kata sandi berbeda.

## Seed event pertama

1. Buat direktori `private/`. Simpan `technofest-members.seed.json` di sana. File asli tidak disertakan. Format: array **43** objek `{ "nim": "00123456", "name": "Nama Peserta" }`. NIM harus string agar nol di depan tidak hilang.
2. Atur `ADMIN_USERNAME` (boleh memakai NIM), `ADMIN_PASSWORD` yang kuat dan unik (minimal 12 karakter), `SEED_GROUP_NAME`, serta `SEED_STUDY_PROGRAM` bila tersedia. Atur path sumber dan keluaran kredensial sesuai `.env.example`.
3. Jalankan `npm run seed`. Seed bisa diulang tanpa menduplikasi data atau mengganti password. Pada Secure Mode, PIN awal ditulis sekali ke file privat baru dengan izin `0600`. Bagikan secara privat kepada pemiliknya; hapus file setelah distribusi. Jika seed gagal setelah file ditulis, jangan bagikan file itu sebelum memverifikasi seed berhasil.
4. Masuk sebagai admin. Event baru berstatus **DRAFT**. Set kandidat kategori **Si Paling Cantik** dan **Si Paling Ganteng** secara manual; nama tidak digunakan untuk menebak kelayakan. Periksa juga kategori, kandidat lain, dan snapshot rombel.
5. Tetapkan waktu tutup, periksa jadwal, lalu buka voting. `SCHEDULED` berarti sudah dijadwalkan, belum menerima suara sampai admin menekan **Buka voting**. Event yang sudah dibuka menolak suara sebelum waktu mulai dan pada atau setelah waktu tutup, sekalipun halaman voting masih terbuka.
6. Admin bisa melihat live count per kategori dan mengekspor CSV sejak event dibuka. Peserta yang sudah mengirim suara final bisa membuka rekap dari bukti suara pribadi. Live count diperbarui setiap 15 detik selama halaman terlihat. Setelah voting berakhir, visibilitas peserta mengikuti pengaturan pemenang saja atau peringkat lengkap. Publikasikan hasil agar peserta yang tidak mengirim suara juga bisa melihat rekap.

`SEED_AUTH_MODE=secure` adalah default dan wajib untuk deployment internet. `bootstrap` (password awal NIM) dan `bootstrap-suffix` (password awal NIM diikuti `.1`) hanya untuk pengembangan atau jaringan internal terbatas. Jangan buka akses umum sebelum kredensial yang mudah ditebak diganti atau direset secara privat. Peserta wajib mengganti kredensial awal sebelum bisa memilih, kecuali akun baru dari mode `bootstrap-suffix`. Admin dapat membuat anggota atau mengimpor batch CSV/JSON, meninjau baris valid/duplikat, dan mereset kredensial. Header impor: `nim,name,studyProgram,cohort,isActive`; tiga kolom terakhir opsional. Hubungkan anggota ke rombel lewat panel admin.

Jangan taruh data mahasiswa atau kredensial di `public/`, kode, atau repo. `private/` dan nama file seed baku diabaikan Git. Pemilihan kandidat hanya memakai nama; foto tidak digunakan. Siapkan kebijakan akses dan retensi database sebelum produksi.

## Verifikasi

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit
```

Gunakan database **khusus tes** untuk pengujian integrasi dan browser. Tes membuat serta menghapus data uji, tidak membutuhkan daftar mahasiswa asli:

```bash
export DATABASE_URL='postgresql://postgres:postgres@localhost:5432/votify_test'
export DIRECT_URL="$DATABASE_URL"
export VOTIFY_TEST_DB=1
npx prisma migrate deploy
npm test
npx playwright install chromium
npm run test:e2e
```

Jika Chromium bawaan Playwright tidak bisa dijalankan, gunakan Chromium sistem: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium npm run test:e2e`.

## Deploy ke Vercel

1. Buat PostgreSQL di Neon atau Supabase. Pakai URL pooled yang mendukung transaksi untuk `DATABASE_URL` web. Pakai URL langsung atau session pool untuk migrasi (`DIRECT_URL`). Gunakan TLS sesuai petunjuk penyedia.
2. Atur proyek Vercel ke Node.js 24, preset Next.js, dan `APP_ORIGIN` ke URL HTTPS resmi. `vercel.json` menempatkan Functions di Singapura (`sin1`) agar dekat dengan Neon `ap-southeast-1`. Jika region database berubah, sesuaikan `regions` dan deploy ulang. Untuk preview, gunakan database terpisah dan origin preview; jika `APP_ORIGIN` tidak disetel, origin fallback memakai `VERCEL_URL`.
3. Jalankan `npx prisma migrate deploy` dari CI atau mesin tepercaya sebelum merilis aplikasi. Jalankan seed privat secara terpisah dari mesin tepercaya. Jangan berikan password admin awal atau file seed ke runtime web.
4. Deploy. Verifikasi login admin dan peserta, draft dari perangkat lain, batas jadwal, pengiriman final, dan publikasi hasil dengan akun uji.

## Integritas dan privasi

- Session opak server-side, bcrypt, cookie HttpOnly dan Secure di production, pemeriksaan origin untuk mutasi API, rate limit di PostgreSQL. Di luar Vercel ada batas login global dan per akun; jangan mempercayai header IP yang dapat dikirim klien. Infrastruktur publik perlu proteksi tambahan untuk trafik besar.
- PostgreSQL mengunci baris event dan pemilih selama mutasi. Foreign key komposit memaksa kategori, pilihan, dan ballot berada di event yang sama. Ballot final tidak dapat diedit melalui aplikasi. Review dari perangkat lama ditolak jika draft sudah berubah.
- Admin hanya melihat status partisipasi dan hasil agregat, bukan jawaban individual. Ballot tetap terkait ID pemilih di database; ini bukan anonimitas kriptografis. QR, PDF, integrasi panitia, dan putaran kedua otomatis tidak termasuk.
- Bersihkan baris `Session` dan `RateLimit` yang kedaluwarsa dengan tugas pemeliharaan DB bila volume tumbuh. Jangan hapus ballot historis tanpa kebijakan retensi.
