import { useState } from 'react';
import { summarize } from './lib/kas';
import { openSession, closeSession } from './lib/store';
import { rupiah, dateTime } from './lib/format';

export default function Kas({ state, user, onChange, notify }) {
  const [value, setValue] = useState(''); const [busy, setBusy] = useState(false); const [confirm, setConfirm] = useState(false);
  const sessions = state.sessions || [];
  const open = sessions.find((s) => !s.closedAt);
  const now = open && summarize(open, state.sales);
  const amount = Number(value);
  const valid = value !== '' && Number.isInteger(amount) && amount >= 0;
  async function submit() {
    if (open && !confirm) { setConfirm(true); return; }
    setBusy(true);
    try {
      if (open) await closeSession(open.id, amount, user.name); else await openSession(amount, user.name);
      await onChange(); setValue(''); setConfirm(false); notify(open ? 'Kas ditutup.' : 'Kas dibuka.');
    } catch { notify('Gagal menyimpan kas.', 'error'); } finally { setBusy(false); }
  }
  const row = (label, v, strong) => <div className={`kas-row${strong ? ' kas-strong' : ''}`} key={label}><span>{label}</span><b>{v}</b></div>;
  return <div className="page-stack">
    <div><h2 className="kas-title">Kas harian</h2><p>Isi modal saat toko buka, hitung uang di laci saat tutup.</p></div>
    <section className="panel kas-panel">
      {open && <>{row('Dibuka', dateTime(open.openedAt))}{row('Modal awal', rupiah(open.opening))}{row(`Penjualan tunai`, rupiah(now.cash))}{row('Penjualan QRIS (masuk rekening)', rupiah(now.qris))}{row(`Total penjualan (${now.count} transaksi)`, rupiah(now.total))}{row('Uang di laci seharusnya', rupiah(now.expected), true)}</>}
      <label className="field"><span className="field-label">{open ? 'Uang di laci hasil hitung (Rp)' : 'Modal awal di laci (Rp)'}</span>
        <input className="input kas-input" type="number" inputMode="numeric" min="0" value={value} onChange={(e) => { setValue(e.target.value); setConfirm(false); }} /></label>
      {open && valid && row('Selisih', rupiah(amount - now.expected), true)}
      <button type="button" className="btn btn-primary kas-button" disabled={busy || !valid} onClick={submit}>{!open ? 'Buka kas' : confirm ? 'Ketuk lagi untuk menutup kas' : 'Tutup kas'}</button>
    </section>
    <section className="panel kas-panel"><h3>Riwayat tutup kas</h3>
      {sessions.filter((s) => s.closedAt).map((s) => { const r = summarize(s, state.sales); return <div className="kas-history" key={s.id}>
        <b>{dateTime(s.openedAt)} – {dateTime(s.closedAt)}</b>
        <span>Modal {rupiah(s.opening)} · Tunai {rupiah(r.cash)} · QRIS {rupiah(r.qris)}</span>
        <span>Akhir {rupiah(s.counted)} · {r.diff === 0 ? 'Pas' : r.diff > 0 ? `Lebih ${rupiah(r.diff)}` : `Kurang ${rupiah(-r.diff)}`}</span></div>; })}
      {!sessions.some((s) => s.closedAt) && <p>Belum ada.</p>}
    </section>
  </div>;
}
