# Credit Manager

Aplikasi manajemen pelanggan, kredit, cicilan, dan pembayaran — **100% offline** berbasis
**React + TypeScript + Vite + Capacitor**, dengan penyimpanan lokal **SQLite** di perangkat.

![Android](https://img.shields.io/badge/Android-APK-3DDC84?logo=android&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Offline-003B57?logo=sqlite&logoColor=white)

## Unduh APK

APK siap install ada di folder [`downloads/`](./downloads):

- **Credit Manager v1.0** → [`downloads/credit-manager-v1.0.apk`](./downloads/credit-manager-v1.0.apk)

> Link unduh langsung: `https://github.com/Wynn23/credit/raw/master/downloads/credit-manager-v1.0.apk`
>
> Saat memasang, izinkan **"Install unknown apps"** / **"Sumber tidak dikenal"** untuk aplikasi
> browser atau file manager yang Anda gunakan. APK ini memakai debug signing standar Android.

## Fitur

- **Dashboard keuangan** — total piutang, pendapatan bulan ini, tunggakan, rasio tertagih, grafik arus kredit 6 bulan.
- **Pelanggan** — tambah/edit/hapus, pencarian, filter piutang & tunggakan.
- **Kredit** — harga barang, margin, DP, tenor cicilan tetap atau fleksibel, progress pelunasan.
- **Pembayaran** — catat cicilan/pelunasan, metode Tunai/Transfer/QRIS/E-Wallet, riwayat lengkap.
- **Pengingat lokal Android** — notifikasi otomatis H-N, hari jatuh tempo, dan H+1 keterlambatan.
- **Laporan & backup** — ekspor CSV piutang, backup/restore JSON, donut komposisi status, top debitur.
- **UI premium** — tema gelap glassmorphism, aksen emerald–cyan, animasi halus, aman untuk safe-area.

Semua data tersimpan **di perangkat** (SQLite) dan tidak memerlukan internet.

## Menjalankan untuk pengembangan

```bash
npm install
npm run dev          # jalankan versi web (http://localhost:5173)
npm run build        # build produksi ke folder dist/
```

### Build APK Android

Prasyarat: **JDK 17**, **Android SDK** (platform 35 + build-tools 35), dan variabel
`ANDROID_HOME` mengarah ke SDK.

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

APK debug dihasilkan di:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

## Struktur Singkat

```
src/
  components/   -> bottom sheet, dialog, form kredit/pelanggan/pembayaran
  context/      -> state aplikasi & operasi data
  db/           -> service SQLite (native Capacitor + fallback web)
  pages/        -> Dashboard, Pelanggan, Kredit, Riwayat, Laporan
  services/     -> notifikasi lokal, haptics, backup
  utils/        -> perhitungan kredit, format Rupiah/tanggal
android/        -> proyek Android (Capacitor)
downloads/      -> APK siap install
```

## Lisensi

Proyek pribadi. Silakan gunakan dan modifikasi sesuai kebutuhan.
