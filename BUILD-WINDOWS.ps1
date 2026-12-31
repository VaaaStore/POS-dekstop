$ErrorActionPreference = 'Stop'

Write-Host '== UsahaKita Desktop: Windows build ==' -ForegroundColor Green

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js belum terpasang.' }
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { throw 'npm belum tersedia.' }
if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) { throw 'Rust/Cargo belum terpasang. Install Rust stable melalui rustup.' }

Write-Host "Node: $(node --version)"
Write-Host "npm : $(npm --version)"
Write-Host "Rust: $(rustc --version)"

npm install
npm run tauri build

$builtExe = Join-Path $PSScriptRoot 'src-tauri\target\release\usahakita-desktop.exe'
if (Test-Path $builtExe) {
    Copy-Item $builtExe (Join-Path $PSScriptRoot 'src-tauri\target\release\UsahaKita.exe') -Force
    Write-Host 'Executable utama disalin sebagai src-tauri\target\release\UsahaKita.exe' -ForegroundColor Green
}

Write-Host ''
Write-Host 'Build selesai. Periksa executable dan installer di src-tauri\target\release\' -ForegroundColor Green
