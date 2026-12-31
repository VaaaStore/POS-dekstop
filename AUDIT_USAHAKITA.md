# Audit UsahaKita

## Scope
Rebranding RuangKasir menjadi UsahaKita. Stack dipertahankan: React 19, Vite, Tailwind CSS 4, Tauri 2, Rust, SQLite.

## Perubahan
- Branding UI, title, metadata Tauri, dokumentasi, backup filename: UsahaKita.
- Identifier Tauri dan database legacy dipertahankan untuk kompatibilitas data.
- Vite mengabaikan `src-tauri/target`, `target`, `node_modules` untuk mencegah EBUSY.
- `rand_core` ditambahkan untuk memperbaiki compile error `OsRng`.

## Fitur existing
Login Argon2, role Admin/Kasir, dashboard, produk, POS, tunai, QRIS sebagai metode lokal, riwayat, laporan, settings, SQLite, backup JSON.

## Gap jujur
QRIS belum payment gateway/dynamic QR tervalidasi. Printer Bluetooth/USB belum tersedia. Permission masih berbasis role existing dan perlu hardening granular.

## Installer

`D:\kasir-desktop-transform\src-tauri\target\release\bundle\nsis\UsahaKita-Setup-x64.exe` tersedia dan siap digunakan sebagai installer Windows x64.

