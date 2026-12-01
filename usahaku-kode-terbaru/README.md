# UsahaKu – Arsitektur & Panduan Setup (Tahap 1–2)

Status: **desain + skema SQL, belum diuji dan belum dideploy.**

## Arsitektur
- **Frontend + backend**: Next.js (App Router) + TypeScript + Tailwind. Logika sensitif di Server Actions / Route Handlers.
- **Database & Auth**: Supabase (PostgreSQL, Auth, Storage, RLS).
- **Email**: Resend, dipanggil hanya dari server.
- **Laporan**: `docx`, `exceljs`, dan `pdf-lib` / `@react-pdf/renderer` di server.
- **Deploy**: Vercel.

Keputusan penting:
1. **RBAC di database.** Role ada di `business_members`, dicek oleh fungsi `has_role()` di semua kebijakan RLS. Trigger `guard_member_changes` dan indeks unik `one_owner_per_business` mencegah siapa pun menjadi Owner lewat API.
2. **Transaksi lewat fungsi database** (`create_sale`, `create_purchase`, `record_payment`, `return_sale`, `transfer_balance`, `pay_payroll`). Baris produk dikunci (`FOR UPDATE`), stok dan keuangan berubah dalam satu transaksi. Stok tidak bisa diubah langsung.
3. **Transaksi keuangan tidak bisa dihapus.** Koreksi lewat *void* (Owner saja). Nominal dan akun tidak bisa diedit. Semua perubahan masuk `audit_logs` (append-only).
4. **Gaji dipisah** di `employee_compensation` dan `payroll`, hanya Owner yang dapat membaca. Karyawan hanya melihat slip miliknya yang sudah disetujui. Tidak ada potongan otomatis; potongan wajib punya `approved_by`.
5. **Absensi memakai waktu server** (`check_in`, `check_out`).
6. **Email notifikasi pendaftaran**: trigger mencatat baris di `registrations` (status `pending`). Route Handler Next.js yang dipanggil Supabase Database Webhook mengirim email ke alamat di env `OWNER_NOTIFY_EMAIL` lewat Resend, lalu menandai `sent` atau `failed` (dengan retry). Password tidak pernah dikirim.
7. Tabel tambahan di luar daftar awal: `registrations`, `transaction_categories`, `employee_compensation`, `employee_documents`. Totalnya 25 tabel.

## Cara memakai `supabase/schema.sql`
1. Buat proyek Supabase baru (kosong).
2. Buka **SQL Editor**, tempel isi `schema.sql`, jalankan. Jika ada error, kirim pesannya ke saya.
3. **Authentication → Providers → Email**: aktifkan *Confirm email*. Atur Site URL dan Redirect URL ke domain Vercel Anda.
4. Daftar akun Anda lewat halaman registrasi aplikasi, verifikasi email.
5. Di SQL Editor jalankan sekali:
   `select bootstrap_first_owner('email-anda@contoh.com', 'Nama Usaha Anda');`
   Fungsi ini hanya jalan jika belum ada Owner, dan tidak bisa dipanggil dari API.
6. Akun lain yang mendaftar otomatis berstatus *pending* dan role *karyawan*. Owner mengaktifkan lewat menu Pengguna, lalu menghubungkan akun dengan data karyawan.

## Variabel environment (jangan masuk ke repo)
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=   # hanya server
RESEND_API_KEY=              # hanya server
OWNER_NOTIFY_EMAIL=
EMAIL_FROM=
```

## Belum dikerjakan / keterbatasan skema
- Retur parsial penjualan, retur pembelian, dan pembatalan (void) penjualan/pembelian.
- Void transaksi yang terkait penjualan/pembelian belum menyinkronkan `amount_paid`.
- Pengajuan izin/cuti oleh karyawan (saat ini dicatat oleh Owner/Admin).
- Pengaturan izin Admin untuk absensi per fitur.
- Seluruh frontend, laporan DOCX/XLSX/PDF, dan pengiriman email (Tahap 3–13).
- Backup: gunakan backup harian Supabase (paket Pro) atau `pg_dump` terjadwal; prosedurnya saya tulis di Tahap 13.

Semua poin di atas belum teruji karena belum pernah dijalankan pada database nyata.

---

# Tahap 3–4: Aplikasi Next.js (autentikasi + dashboard dasar)

Status: **kode ditulis tetapi belum pernah dijalankan, di-build, atau diuji.** Kemungkinan ada galat kecil saat `npm run build`.

## Yang sudah ada di kode
- Halaman: Masuk, Daftar, Lupa password, Reset password, Kebijakan (draf), Menunggu persetujuan, Dashboard, Pengguna (Owner).
- Middleware: semua halaman butuh login kecuali halaman autentikasi.
- Registrasi: validasi server (zod), password kuat, honeypot anti-bot, metadata hanya nama dan telepon (role tidak bisa dikirim).
- Email notifikasi pendaftaran ke Owner: webhook + retry harian + status `sent`/`failed` di tabel `registrations`.
- Dashboard: ringkasan angka dari fungsi `dashboard_summary` dengan filter harian/mingguan/bulanan/tahunan.
- Pengguna: Owner mengaktifkan, menolak, menonaktifkan, dan mengatur role Admin/Karyawan.
- Header keamanan HTTP dasar.

## Cara menjalankan lokal
1. Pasang Node.js 20+, lalu di folder proyek: `npm install`
2. Salin `.env.example` menjadi `.env.local`, isi nilainya.
3. `npm run dev`, buka http://localhost:3000

## Pengaturan Supabase tambahan
- **Authentication → URL Configuration**: Site URL = domain Anda; Redirect URLs tambahkan `https://domain-anda/auth/callback` dan `http://localhost:3000/auth/callback`.
- **Authentication → Providers → Email**: aktifkan *Confirm email*; atur panjang minimal password 10.
- **Authentication → Rate Limits** dan **Attack Protection (CAPTCHA)**: aktifkan untuk proteksi spam daftar dan percobaan login berulang. Kode saya baru memakai honeypot dan rate limit bawaan Supabase.
- **Database → Webhooks → Create**: tabel `public.registrations`, event INSERT, tipe HTTP Request, POST ke `https://domain-anda/api/webhooks/registration`, tambah header `x-webhook-secret` berisi nilai `WEBHOOK_SECRET`.

## Resend
Daftar di resend.com, verifikasi domain pengirim, buat API key, isi `RESEND_API_KEY`, `EMAIL_FROM`, `OWNER_NOTIFY_EMAIL`. Email baru dianggap berfungsi setelah Anda mendaftarkan akun uji dan melihat emailnya benar-benar masuk.

## Deploy ke Vercel
Unggah folder ke GitHub, import di Vercel, isi semua variabel di `.env.example` pada Settings → Environment Variables, lalu deploy. `vercel.json` memuat cron harian untuk mengulang email yang gagal.

## Belum dibangun
Pengaturan Profil dan identitas usaha, modul keuangan, stok, penjualan, pembelian, karyawan, absensi, gaji, laporan Word/Excel/PDF, grafik, dan notifikasi di aplikasi. Tidak ada tombol palsu: menu hanya menampilkan halaman yang sudah ada.
