# Saku — Aplikasi Catatan Keuangan Pribadi

Aplikasi pencatatan keuangan pribadi full-stack berbasis **Next.js 16 (App Router)**, **Tailwind CSS v4**, **Prisma ORM**, dan **PostgreSQL**.

## Fitur Utama

- **Autentikasi Pengguna**: Registrasi akun, login, logout, password hashing (`bcryptjs`), dan sesi JWT terenkripsi (`jose`) pada HTTP-only cookie serta proteksi rute melalui `src/proxy.ts`.
- **CRUD Transaksi**: Catat, ubah, hapus, cari, dan filter transaksi pemasukan maupun pengeluaran per bulan, tipe, dan kategori.
- **Kategori Kustom**: Kategori default berbahasa Indonesia dibuat otomatis saat registrasi, dan pengguna dapat menambah kategori baru langsung dari formulir transaksi.
- **Grafik Pengeluaran per Kategori**: Grafik donat SVG interaktif dan rincian proporsi per kategori. Klik kategori pada grafik untuk langsung menyaring daftar transaksi.

## Menjalankan dengan PostgreSQL Lokal (Windows)

### 1. Siapkan PostgreSQL & Buat Database

Pastikan PostgreSQL untuk Windows sudah terpasang dan service-nya berjalan (dapat dicek di aplikasi **Services** Windows dengan nama seperti `postgresql-x64-16` atau `17`).

Buat database kosong bernama `saku_db` menggunakan salah satu cara berikut:
- **Via pgAdmin 4**: Klik kanan **Databases** -> **Create** -> **Database...** -> isi nama `saku_db` -> **Save**.
- **Via SQL Shell (psql)**: Masuk ke `psql` sebagai user `postgres`, lalu jalankan:
  ```sql
  CREATE DATABASE saku_db;
  ```

### 2. Sesuaikan `.env`

Jika file `.env` belum ada, salin dari `.env.example`, lalu sesuaikan `user`, `password`, dan `port` sesuai konfigurasi PostgreSQL Anda:

```env
DATABASE_URL="postgresql://postgres:PASSWORD_ANDA@localhost:5432/saku_db?schema=public"
SESSION_SECRET="ganti-dengan-string-acak-minimal-32-karakter"
```

### 3. Sinkronkan Skema & Seed Data Demo

```bash
npm run db:generate
npm run db:push
npm run db:seed
```

Akun demo hasil seed:
- **Email**: `demo@sakuku.id`
- **Password**: `Demo1234!`

### 4. Jalankan Aplikasi

```bash
npm run dev
```

Buka `http://localhost:3000`.
