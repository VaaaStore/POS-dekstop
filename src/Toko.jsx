import { useState } from 'react';
import { voidSale, restoreBackup, exportStore } from './lib/store';
import { dateTime, rupiah } from './lib/format';

export function QuickCash({ total, onPick, disabled }) {
  return <div className="quick-cash">{[['Uang pas', total], ['20 rb', 20000], ['50 rb', 50000], ['100 rb', 100000]].map(([label, value]) =>
    <button type="button" key={label} disabled={disabled || value < total} onClick={() => onPick(String(value))}>{label}</button>)}</div>;
}

export function VoidSale({ sale, user, onDone, notify }) {
  const [reason, setReason] = useState(null); const [busy, setBusy] = useState(false);
  if (user.role !== 'Admin') return null;
  if (sale.voidedAt) return <p className="void-note">Dibatalkan {dateTime(sale.voidedAt)} oleh {sale.voidedBy}: {sale.voidReason}</p>;
  if (reason === null) return <button type="button" className="btn btn-danger" onClick={() => setReason('')}>Batalkan transaksi</button>;
  async function submit() {
    setBusy(true);
    try { await voidSale(sale.id, reason.trim(), user.name); await onDone(); notify('Transaksi dibatalkan, stok dikembalikan.'); }
    catch (error) { notify(String(error?.message || error), 'error'); } finally { setBusy(false); }
  }
  return <div className="void-box"><input className="input barcode-input" placeholder="Alasan pembatalan" value={reason} onChange={(e) => setReason(e.target.value)} />
    <button type="button" className="btn btn-danger" disabled={busy || reason.trim().length < 3} onClick={submit}>Ya, batalkan</button>
    <button type="button" className="btn btn-secondary" onClick={() => setReason(null)}>Tidak</button></div>;
}

export function Restore({ state, onDone, notify }) {
  const [data, setData] = useState(null); const [busy, setBusy] = useState(false);
  async function pick(e) {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      if (!Array.isArray(json.products) || !Array.isArray(json.sales) || typeof json.settings !== 'object') throw new Error('format');
      setData(json);
    } catch { setData(null); notify('Berkas ini bukan backup UsahaKita.', 'error'); }
  }
  async function run() {
    setBusy(true);
    try {
      // Simpan data sekarang dulu; kalau dibatalkan, restore tidak dijalankan.
      if (!(await exportStore(state))) return;
      await restoreBackup(data); setData(null); await onDone(); notify('Data berhasil dipulihkan.');
    } catch (error) { console.error(error); notify('Restore gagal. Data lama tidak berubah.', 'error'); } finally { setBusy(false); }
  }
  return <section className="panel kas-panel"><h3>Pulihkan dari backup</h3>
    <p>Mengganti produk, transaksi, kas, dan pengaturan dengan isi berkas. Akun pengguna tidak berubah.</p>
    <label className="btn btn-secondary">Pilih berkas backup (.json)<input type="file" accept=".json,application/json" onChange={pick} hidden /></label>
    {data && <><p><b>{data.products.length} produk, {data.sales.length} transaksi</b>{data.sales[0] && ` (terakhir ${dateTime(data.sales[0].createdAt)}, ${rupiah(data.sales[0].total)})`}</p>
      <p>Data saat ini akan disimpan sebagai cadangan lebih dulu, lalu diganti.</p>
      <div className="photo-row"><button type="button" className="btn btn-danger" disabled={busy} onClick={run}>Ganti data sekarang</button><button type="button" className="btn btn-secondary" onClick={() => setData(null)}>Batal</button></div></>}
  </section>;
}
