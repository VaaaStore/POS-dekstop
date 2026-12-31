# PROGRES

## Selesai

- Tombol `Lihat panduan` kini membuka modal panduan UsahaKita yang dapat ditutup.
- `npm run build`: PASS setelah perbaikan tombol panduan.
- Memperbaiki checkout QRIS: angka transaksi dan item dinormalisasi sebelum disimpan; error penyimpanan kini terlihat jelas.
- `npm run test:qris`: PASS.
- `npm run build`: PASS setelah perbaikan checkout QRIS.
- Memperbaiki sumber bug database: konfigurasi preload SQLite disamakan ke `sqlite:usahakita.db`, sesuai adapter store.
- Validasi transaksi browser kini menolak produk hilang atau stok kurang; stok tidak lagi dipaksa menjadi nol.

- Audit konfigurasi Vite, Tauri, Cargo, build script, ignore rules, dependency, port, dan proses Windows.
- Menambahkan `server.watch.ignored` untuk `src-tauri/target`, `target`, dan `node_modules`.
- Mempertahankan port `1420`, `devUrl`, `beforeDevCommand`, dan `frontendDist`.
- `npm ls --depth=0`: PASS.
- Vite dev + HTTP probe: PASS (`HTTP=200`).
- Vite production build: PASS.
- Tidak ada dependency yang diubah.
- Laporan audit dibuat di `AUDIT-TAURI-EBUSY.md`.
- Menemukan dan memperbaiki compile error Rust `argon2`/`OsRng` dengan dependency `rand_core` feature `getrandom`.

## Status final

- Tauri dev window/WebView.
- Rust compilation final: PASS.
- Tauri production installer NSIS/MSI: PASS.
- Rebuild Tauri selesai dengan exit code 0.

## Catatan

`EBUSY` tidak muncul setelah exclusion watcher. Installer siap dipasang. Runtime window/WebView belum diobservasi interaktif.

## Installer siap install

- `D:\kasir-desktop-transform\src-tauri\target\release\bundle\nsis\UsahaKita_1.0.0_x64-setup.exe`
- `D:\kasir-desktop-transform\src-tauri\target\release\bundle\msi\UsahaKita_1.0.0_x64_en-US.msi`