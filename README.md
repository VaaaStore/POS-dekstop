# UsahaKita

Aplikasi kasir (Point of Sale) offline untuk Windows, dibuat oleh **VaaaStore**.

![Layar kasir UsahaKita (data contoh)](docs/tampilan-kasir.png)

## Unduh dan pasang

1. Buka halaman [**Releases**](https://github.com/VaaaStore/POS-dekstop/releases/latest).
2. Unduh file `.exe` di bagian **Assets**.
3. Jalankan file tersebut. Jika muncul *Windows protected your PC*, klik **More info** lalu **Run anyway** (installer belum bertanda tangan digital). Lakukan hanya untuk file dari halaman di atas.
4. Buka **UsahaKita** dari Start Menu.

Kebutuhan: Windows 10/11 64-bit dan WebView2 Runtime (umumnya sudah ada).

## Pemakaian pertama

| Peran | Username | Kata sandi awal |
|---|---|---|
| Admin | `admin` | `admin123` |
| Kasir | `kasir` | `kasir123` |

1. Masuk sebagai Admin, lalu ganti kata sandi di **Pengaturan**. Akun `kasir` bawaan bisa dihapus dan dibuat ulang.
2. Isi identitas toko.
3. Tambahkan produk di **Produk & Stok**.
4. Buka **Kasir / Transaksi**, pilih produk, terima pembayaran, lalu cetak struk.

## Fitur

- Login Admin dan Kasir; kata sandi disimpan sebagai hash Argon2.
- Transaksi tunai dan QRIS, harga grosir, kembalian, dan struk.
- Pengelolaan produk, stok, dan akun kasir.
- Foto produk, scan barcode (scanner USB atau kamera), kode transaksi `VST-`, dan salin struk.
- Absensi selfie dengan jadwal per kasir; data disimpan 30 hari.
- Pesanan WhatsApp: kartu QRIS dan teks pesanan siap dibagikan, stok dipesankan sampai dibayar.
- Restore backup, pengeluaran kas, harga beli dan laba kotor, pembatalan transaksi, tombol uang cepat.
- Kas harian: modal awal, penjualan tunai dan QRIS, uang akhir, dan selisih.
- Riwayat, laporan, ekspor Excel (A4) dan CSV, serta backup JSON.
- Versi Android (APK): data tersimpan per HP dan belum tersinkron dengan laptop; cetak struk belum didukung.
- Data tersimpan lokal di SQLite (`%APPDATA%\id.ruangkasir.desktop`), tanpa perlu internet.

## Keterbatasan

- Pembayaran QRIS dikonfirmasi manual oleh kasir.
- Backup belum bisa dipulihkan (restore) dari aplikasi.
- Pembatasan peran baru diterapkan di tampilan.

## Teknologi

React 19, Vite, Tailwind CSS 4, Tauri 2 (Rust), SQLite.

```text
src/          Antarmuka React
src-tauri/    Backend Rust dan konfigurasi aplikasi
scripts/      Uji payload QRIS
```

## Untuk pengembang

Perlu Node.js 22, Rust stable, dan Microsoft C++ Build Tools.

```powershell
npm ci
npm run tauri dev     # jalankan aplikasi
npm run tauri build   # buat installer
```

Rilis baru: dorong tag versi, dan GitHub Actions akan menerbitkan installernya.

```powershell
git tag v1.0.0
git push origin v1.0.0
```
