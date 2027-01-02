import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { rupiah, dateTime } from './lib/format';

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
    navigator.mediaDevices?.getUserMedia({ video: { facingMode }, audio: false }).then((s) => {
      if (stopped) return s.getTracks().forEach((t) => t.stop());
      stream = s; video.current.srcObject = s; video.current.play();
    }).catch(() => setError('Kamera tidak bisa dibuka. Beri izin kamera pada aplikasi.'));
    if (!navigator.mediaDevices) setError('Perangkat ini tidak menyediakan akses kamera.');
    return () => { stopped = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [active]);
}

export function Scanner({ onCode, onClose }) {
  const video = useRef(null); const [error, setError] = useState('');
  useCamera(video, 'environment', setError);
  useEffect(() => {
    let timer, done = false;
    import('@zxing/browser').then(({ BrowserMultiFormatOneDReader }) => {
      const reader = new BrowserMultiFormatOneDReader(), canvas = document.createElement('canvas');
      const tick = () => {
        const v = video.current;
        if (done || !v) return;
        if (v.videoWidth) {
          canvas.width = v.videoWidth; canvas.height = v.videoHeight; canvas.getContext('2d').drawImage(v, 0, 0);
          try { const code = reader.decodeFromCanvas(canvas).getText(); done = true; onCode(code); return; } catch { /* belum terbaca */ }
        }
        timer = setTimeout(tick, 150);
      };
      tick();
    });
    return () => { done = true; clearTimeout(timer); };
  }, []);
  return createPortal(<div className="cam-overlay"><div className="cam-box">
    <video ref={video} muted playsInline /><p>{error || 'Arahkan garis barcode ke kamera.'}</p>
    <button type="button" className="btn btn-secondary" onClick={onClose}>Tutup</button></div></div>, document.body);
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
