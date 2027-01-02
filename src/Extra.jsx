import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { rupiah, dateTime } from './lib/format';
import { updateKasir } from './lib/store';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

// Scanner USB bekerja seperti keyboard: ketik sangat cepat lalu Enter.
export function useScanner(onCode) {
  const cb = useRef(onCode); cb.current = onCode;
  useEffect(() => {
    let buf = '', last = 0;
    const key = (e) => {
      const now = performance.now(); if (now - last > 60) buf = ''; last = now;
      if (e.key === 'Enter') { if (buf.length >= 6) { e.preventDefault(); cb.current(buf); } buf = ''; } else if (/^\d$/.test(e.key)) buf += e.key;
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
}

// Kamera langsung (tanpa pilihan berkas). Dimatikan saat ditutup.
function useCamera(video, facingMode, setError, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    let stream, stopped = false;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }).then((s) => {
      if (stopped) return s.getTracks().forEach((t) => t.stop());
      stream = s; s.getVideoTracks()[0].applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); video.current.srcObject = s; video.current.play();
    }).catch(() => setError('Kamera tidak bisa dibuka. Beri izin kamera pada aplikasi.'));
    if (!navigator.mediaDevices) setError('Perangkat ini tidak menyediakan akses kamera.');
    return () => { stopped = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [active]);
}

async function loadReader() {
  const { readBarcodes, prepareZXingModule } = await import('zxing-wasm/reader');
  prepareZXingModule({ overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });
  return (image) => readBarcodes(image, { formats: ['EAN-13', 'EAN-8', 'UPC-A', 'UPC-E', 'Code128', 'Code39', 'ITF'], tryHarder: true, tryRotate: true, maxNumberOfSymbols: 1 });
}

export function Scanner({ onCode, onClose }) {
  const video = useRef(null); const [error, setError] = useState('');
  const [mirror, setMirror] = useState(() => localStorage.getItem('scan-mirror') === '1');
  useCamera(video, 'environment', setError);
  useEffect(() => {
    let timer, done = false, frame = 0, previous = '';
    const canvas = document.createElement('canvas');
    loadReader().then((read) => {
      const tick = async () => {
        const v = video.current;
        if (done || !v) return;
        if (v.videoWidth) {
          // Bergantian: seluruh gambar, lalu bagian tengah yang diperbesar (untuk barcode kecil).
          const zoom = frame++ % 2 ? 2 : 1, w = v.videoWidth / zoom, h = v.videoHeight / zoom;
          canvas.width = v.videoWidth; canvas.height = v.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
          const [hit] = await read(ctx.getImageData(0, 0, canvas.width, canvas.height));
          const code = hit?.text?.trim() || '';
          // EAN/UPC punya digit pengecek; format lain harus terbaca sama dua kali.
          if (!done && /^\d{6,}$/.test(code) && (/^(EAN|UPC)/.test(hit.format) || code === previous)) { done = true; onCode(code); return; }
          if (code) previous = code;
        }
        timer = setTimeout(tick, 80);
      };
      tick();
    }).catch(() => setError('Pembaca barcode gagal dimuat.'));
    return () => { done = true; clearTimeout(timer); };
  }, []);
  const flip = () => { localStorage.setItem('scan-mirror', mirror ? '0' : '1'); setMirror(!mirror); };
  return createPortal(<div className="cam-overlay"><div className="cam-box">
    <div className="cam-view"><video ref={video} muted playsInline style={mirror ? { transform: 'scaleX(-1)' } : undefined} /><span className="cam-guide" /></div>
    <p>{error || 'Posisikan barcode di dalam kotak, jarak 15–30 cm, cahaya terang.'}</p>
    <div className="photo-row"><button type="button" className="btn btn-secondary" onClick={flip}>Balik tampilan</button>
      <button type="button" className="btn btn-secondary" onClick={onClose}>Tutup</button></div></div></div>, document.body);
}

export function EditKasir({ account, users, onSaved, notify }) {
  const [form, setForm] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault(); e.stopPropagation();
    const name = form.name.trim(), username = form.username.trim(), password = form.password;
    if (!name || !username) return notify('Nama dan username wajib diisi.', 'error');
    if (users.some((u) => u.id !== account.id && u.username.toLowerCase() === username.toLowerCase())) return notify('Username sudah dipakai.', 'error');
    if (password && password.length < 6) return notify('Kata sandi minimal 6 karakter.', 'error');
    try { await updateKasir(account.id, { name, username, password }); setForm(null); await onSaved(); notify('Akun kasir diperbarui.'); } catch { notify('Akun gagal diperbarui.', 'error'); }
  }
  return <><button type="button" className="btn btn-secondary" onClick={() => setForm({ name: account.name, username: account.username, password: '' })}>Ubah</button>
    {form && createPortal(<div className="cam-overlay"><form className="cam-box" onSubmit={submit}><b>Ubah akun kasir</b>
      {[['name', 'Nama', 'text'], ['username', 'Username', 'text'], ['password', 'Kata sandi baru (kosongkan jika tetap)', 'password']].map(([k, label, type]) =>
        <label className="field" key={k}><span className="field-label">{label}</span><input className="input barcode-input" type={type} value={form[k]} onChange={set(k)} /></label>)}
      <div className="photo-row"><button type="submit" className="btn btn-primary">Simpan</button><button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>Batal</button></div></form></div>, document.body)}</>;
}

export function snapshot(source, width, height, max = 480, quality = .75) {
  const k = Math.min(1, max / Math.max(width, height)), c = document.createElement('canvas');
  c.width = Math.round(width * k); c.height = Math.round(height * k);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}
export { useCamera };

export function PhotoPicker({ value, onChange }) {
  const pick = async (e) => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try { const img = await createImageBitmap(file); onChange(snapshot(img, img.width, img.height)); } catch { window.dispatchEvent(new CustomEvent('photo-error')); }
  };
  return <div className="field"><span className="field-label">Foto produk</span><div className="photo-row">
    {value && <img src={value} alt="Foto produk" />}
    <label className="btn btn-secondary">Pilih / ambil foto<input type="file" accept="image/*" onChange={pick} hidden /></label>
    {value && <button type="button" className="btn btn-secondary" onClick={() => onChange('')}>Hapus</button>}</div></div>;
}

export function BarcodeField({ value, onChange }) {
  const [scan, setScan] = useState(false);
  return <div className="field"><span className="field-label">Barcode (angka di bawah garis)</span><div className="photo-row">
    <input className="input barcode-input" inputMode="numeric" value={value || ''} placeholder="Ketik atau scan" onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} />
    <button type="button" className="btn btn-secondary" onClick={() => setScan(true)}>Scan kamera</button></div>
    {scan && <Scanner onClose={() => setScan(false)} onCode={(c) => { onChange(c.replace(/\D/g, '')); setScan(false); }} />}</div>;
}

export function newReceiptId(sales) {
  let id;
  do { id = `VST-${String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e8).padStart(8, '0')}`; } while (sales.some((s) => s.id === id));
  return id;
}

export function CopyReceipt({ sale, settings }) {
  const [label, setLabel] = useState('Salin struk');
  async function copy() {
    const text = [settings.storeName, settings.address, settings.phone, '--------------------------------', sale.id, `${dateTime(sale.createdAt)} - ${sale.cashier}`, '--------------------------------',
      ...sale.items.flatMap((i) => [i.name, `  ${i.quantity} x ${rupiah(i.price)} = ${rupiah(Math.round(i.price * i.quantity))}`]),
      '--------------------------------', `TOTAL: ${rupiah(sale.total)}`, `${sale.paymentMethod}: ${rupiah(sale.paid)}`, `Kembali: ${rupiah(sale.change)}`, '', settings.receiptFooter].filter((l) => l !== undefined).join('\n');
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); ok = document.execCommand('copy'); t.remove();
    }
    setLabel(ok ? 'Tersalin ✓' : 'Gagal menyalin');
  }
  return <button type="button" className="btn btn-secondary" onClick={copy}>{label}</button>;
}
