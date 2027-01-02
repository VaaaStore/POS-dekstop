import { useState } from 'react';
import { summarize } from './lib/kas';
import { openSession, closeSession, addExpense } from './lib/store';
import { rupiah, dateTime } from './lib/format';

export default function Kas({ state, user, onChange, notify }) {
  const [value, setValue] = useState(''); const [busy, setBusy] = useState(false); const [confirm, setConfirm] = useState(false);
  const sessions = state.sessions || [];
  const open = sessions.find((s) => !s.closedAt);
  const now = open && summarize(open, state.sales, state.expenses);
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
      {open && <>{row('Dibuka', dateTime(open.openedAt))}{row('Modal awal', rupiah(open.opening))}{row(`Penjualan tunai`, rupiah(now.cash))}{row('Penjualan QRIS (masuk rekening)', rupiah(now.qris))}{row(`Total penjualan (${now.count} transaksi)`, rupiah(now.total))}{row('Pengeluaran dari laci', `- ${rupiah(now.spent)}`)}{row('Uang di laci seharusnya', rupiah(now.expected), true)}</>}
      <label className="field"><span className="field-label">{open ? 'Uang di laci hasil hitung (Rp)' : 'Modal awal di laci (Rp)'}</span>
        <input className="input kas-input" type="number" inputMode="numeric" min="0" value={value} onChange={(e) => { setValue(e.target.value); setConfirm(false); }} /></label>
      {open && valid && row('Selisih', rupiah(amount - now.expected), true)}
      <button type="button" className="btn btn-primary kas-button" disabled={busy || !valid} onClick={submit}>{!open ? 'Buka kas' : confirm ? 'Ketuk lagi untuk menutup kas' : 'Tutup kas'}</button>
    </section>
    {open && <Expense user={user} onChange={onChange} notify={notify} rows={(state.expenses || []).filter((x) => x.at >= open.openedAt)} />}
    <section className="panel kas-panel"><h3>Riwayat tutup kas</h3>
      {sessions.filter((s) => s.closedAt).map((s) => { const r = summarize(s, state.sales, state.expenses); return <div className="kas-history" key={s.id}>
        <b>{dateTime(s.openedAt)} – {dateTime(s.closedAt)}</b>
        <span>Modal {rupiah(s.opening)} · Tunai {rupiah(r.cash)} · QRIS {rupiah(r.qris)}</span>
        <span>Akhir {rupiah(s.counted)} · {r.diff === 0 ? 'Pas' : r.diff > 0 ? `Lebih ${rupiah(r.diff)}` : `Kurang ${rupiah(-r.diff)}`}</span></div>; })}
      {!sessions.some((s) => s.closedAt) && <p>Belum ada.</p>}
    </section>
  </div>;
}

function Expense({ user, onChange, notify, rows }) {
  const [amount, setAmount] = useState(''); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const valid = Number.isInteger(Number(amount)) && Number(amount) > 0 && note.trim().length >= 3;
  async function save() {
    setBusy(true);
    try { await addExpense(Number(amount), note.trim(), user.name); setAmount(''); setNote(''); await onChange(); notify('Pengeluaran dicatat.'); }
    catch { notify('Gagal mencatat pengeluaran.', 'error'); } finally { setBusy(false); }
  }
  return <section className="panel kas-panel"><h3>Uang keluar dari laci</h3>
    <input className="input kas-input" type="number" inputMode="numeric" min="1" placeholder="Nominal (Rp)" value={amount} onChange={(e) => setAmount(e.target.value)} />
    <input className="input kas-input" placeholder="Untuk apa? mis. beli es batu" value={note} onChange={(e) => setNote(e.target.value)} />
    <button type="button" className="btn btn-primary kas-button" disabled={busy || !valid} onClick={save}>Catat pengeluaran</button>
    {rows.map((x) => <div className="kas-row" key={x.id}><span>{x.note}</span><b>{rupiah(x.amount)}</b></div>)}
  </section>;
}
