# Audit Tauri Development Server EBUSY

Tanggal audit: 2026-12-31

## 1. Root cause

Root cause paling kuat: Vite belum mengecualikan `src-tauri/target` dari file watcher. Cargo membuat dan memodifikasi executable di folder tersebut selama kompilasi; watcher Node/Vite kemudian mencoba memantau artefak build Rust, memicu `EBUSY` pada Windows.

Port 1420 bukan root cause terbaru: port kosong saat audit dan Vite berhasil bind ke alamat tersebut.

## 2. Bukti

- Konfigurasi awal `vite.config.js` hanya memiliki `server.port` dan `strictPort`; tidak ada `server.watch.ignored`.
- Error menunjuk langsung ke `src-tauri/target/debug/build/.../out/build_script_build.exe`.
- Tauri `beforeDevCommand`, `devUrl`, dan `frontendDist` sudah konsisten.
- Setelah exclusion watcher ditambahkan, smoke test Vite menghasilkan HTTP 200 tanpa EBUSY.
- Tidak ada bukti kebutuhan downgrade Node.js, perubahan dependency, atau antivirus disable.
- Tauri build kemudian menemukan error Rust terpisah pada import `OsRng`; `rand_core` tidak memiliki feature `getrandom` aktif.

## 3. File diperiksa

`package.json`, `vite.config.js`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `src-tauri/build.rs`, `.gitignore`, `BUILD-WINDOWS.ps1`, `package-lock.json`, proses Windows, port 1420, dan `npm run tauri info`.

## 4. File diubah

- `D:\kasir-desktop-transform\vite.config.js`
- `D:\kasir-desktop-transform\AUDIT-TAURI-EBUSY.md`
- `D:\kasir-desktop-transform\PROGRES.md`
- `D:\kasir-desktop-transform\src-tauri\Cargo.toml`
- `D:\kasir-desktop-transform\src-tauri\src\lib.rs`

Tidak ada dependency frontend, source UI, database, port, atau arsitektur yang diubah. Dependency Rust `rand_core` ditambahkan untuk memperbaiki compile error yang ditemukan.

## 5. Perubahan konfigurasi

Sebelum:

```js
server: { port: 1420, strictPort: true }
```

Sesudah:

```js
server: {
  host: '127.0.0.1',
  port: 1420,
  strictPort: true,
  watch: {
    ignored: ['**/src-tauri/target/**', '**/target/**', '**/node_modules/**']
  }
}
```

Hot reload frontend tetap aktif karena hanya artefak Rust dan dependency directory yang dikecualikan.

## 6. Dependency

Tidak ada dependency diubah.

Aktual terpasang: Node `v24.19.0`, npm `11.17.0`, Vite `6.4.6`, React `19.3.1`, Tauri CLI `2.13.1`, Rust `1.100.1`.

## 7. Hasil pengujian

| Pengujian | Status | Bukti |
|---|---|---|
| `npm ls --depth=0` | PASS | Semua dependency ter-resolve |
| `npm run dev` | PASS | Vite ready di `http://127.0.0.1:1420/` |
| HTTP frontend probe | PASS | `HTTP=200` |
| `npm run build` | PASS | `2596 modules transformed`, output `dist` |
| Rust compilation | PASS | `Finished release profile [optimized]` |
| `npm run tauri dev` | BELUM PASS | Window/WebView tidak teramati dalam bukti final |
| EBUSY watcher | PASS pada smoke test | Tidak muncul setelah exclusion |
| `npm run tauri build` | PASS | 2 bundle dibuat, exit code 0 |

Perbaikan Rust yang diterapkan:

```toml
rand_core = { version = "0.6", features = ["getrandom"] }
```

`OsRng` sekarang diimpor dari `rand_core` langsung. Rebuild selesai dengan sukses.

## 8. Status desktop

Installer siap dipasang. Pembukaan window dan rendering WebView belum diobservasi interaktif pada sesi audit.

## 9. Status installer Windows

PASS. Artifact tersedia:

- `D:\kasir-desktop-transform\src-tauri\target\release\bundle\nsis\UsahaKita_1.0.0_x64-setup.exe` — 3.17 MiB
- `D:\kasir-desktop-transform\src-tauri\target\release\bundle\msi\UsahaKita_1.0.0_x64_en-US.msi` — 4.47 MiB

## 10. Sisa risiko

- Pembukaan window/WebView perlu observasi langsung.
- Warning bundle frontend besar (`>500 kB`) bukan penyebab EBUSY; code-splitting dapat dipertimbangkan terpisah.