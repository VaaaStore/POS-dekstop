# UsahaKita Desktop

Aplikasi Point of Sale desktop offline dengan **React 19 + Vite + Tailwind CSS 4 + Tauri 2 + SQLite**.

## Fitur yang tersedia

- Login admin dan kasir.
- Dashboard ringkasan penjualan, tren 7 hari, produk terlaris, dan peringatan stok.
- Transaksi kasir: pencarian produk, filter kategori, keranjang, kuantitas, harga grosir, tunai/QRIS, pembayaran dan kembalian.
- Produk: tambah, edit, hapus, kategori, satuan, harga, stok, harga grosir, penjualan pecahan, dan deskripsi.
- Riwayat transaksi beserta detail item dan ekspor CSV.
- Laporan penjualan dan produk terlaris.
- Pengaturan toko, ambang stok, pengelolaan akun pengguna, dan backup JSON.
- Penyimpanan desktop melalui SQLite di direktori data aplikasi Tauri. Mode browser memakai localStorage untuk preview.
- Animasi transisi halaman, hover/tap tombol, modal, notifikasi, penambahan produk, dan konfirmasi pembayaran menggunakan Framer Motion.

## Akun demo

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `admin123` |
| Kasir | `kasir` | `kasir123` |

Produk dan tiga transaksi contoh di-seed saat database pertama kali dibuat agar layar bisa langsung diuji. Hapus file database hanya jika memang ingin reset seluruh data contoh. Ganti kata sandi demo sebelum aplikasi digunakan pada toko sungguhan. Password untuk mode desktop di-hash menggunakan Argon2 sebelum disimpan ke SQLite. Akun demo browser preview disimpan di localStorage sehingga tidak ditujukan untuk penggunaan produksi.

## Persiapan Windows

Pasang terlebih dahulu:

1. Node.js LTS dan npm.
2. Rust stable melalui rustup.
3. Microsoft C++ Build Tools (workload Desktop development with C++).
4. WebView2 Runtime (biasanya sudah tersedia di Windows 10/11).

Lalu buka PowerShell di folder proyek:

```powershell
npm install
```

### Jalankan preview web

```powershell
npm run dev
```

Buka URL yang ditampilkan Vite. Preview browser memakai localStorage, bukan SQLite.

### Jalankan sebagai aplikasi desktop

```powershell
npm run tauri dev
```

### Build installer Windows

```powershell
npm run tauri build
```

Installer `.msi` / `.exe` akan dibuat oleh Tauri di folder:

```text
src-tauri/target/release/bundle/
```

Target output bergantung pada toolchain Windows yang terpasang.

## Catatan data

Database desktop bernama `usahakita.db` dan dikelola oleh plugin SQL Tauri. Tabel utama: `products`, `users`, `sales`, `sale_items`, dan `settings`. Checkout menggunakan transaksi SQLite `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK` agar pencatatan penjualan dan pengurangan stok dikerjakan sebagai satu unit.

Backup JSON dapat dibuat dari menu **Pengaturan**. File backup dibuat ke lokasi unduhan yang dipilih browser/WebView; fitur restore belum disertakan pada rilis awal ini.

## Batasan rilis awal

- Integrasi printer Bluetooth/USB belum diimplementasikan.
- Pembayaran QRIS saat ini dicatat sebagai metode pembayaran, belum memanggil payment gateway atau membuat QR dinamis.
- Ekspor laporan/produk/riwayat tersedia sebagai CSV dan backup penuh sebagai JSON.
- Foto produk menerima URL/path; pemilih file dan pengelolaan aset gambar lokal belum diimplementasikan.
- Pengelolaan pengguna mendukung penambahan akun; edit/nonaktif/hapus akun belum tersedia.
- Belum ada sinkronisasi cloud atau multi-perangkat.

## Struktur

```text
src/                 React UI dan modul aplikasi
src/lib/store.js     Adapter SQLite Tauri / localStorage preview
src-tauri/           Shell desktop Tauri 2 dan konfigurasi bundle
```
