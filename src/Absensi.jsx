import { useRef, useState } from 'react';
import { snapshot, useCamera } from './Extra';
import { defaultShift, shiftOf, windowState } from './lib/shift';
import { addAttendance, reviewAttendance } from './lib/store';
import { dateTime } from './lib/format';

const names = { masuk: 'Absen masuk', pulang: 'Absen pulang' };

function Selfie({ state, user, onChange, notify }) {
  const video = useRef(null); const [type, setType] = useState(null); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  useCamera(video, 'user', setError, Boolean(type));
  const shift = shiftOf(state.settings, user.id);
  if (!shift) return <p>Jadwal Anda belum diatur. Minta admin mengatur di menu Jam Kerja Kasir.</p>;
  const info = (t) => {
    const w = t === 'masuk' ? windowState(shift.inStart, shift.inEnd) : windowState(shift.outStart, shift.outEnd);
    return { ...w, done: (state.attendance || []).find((a) => a.userId === user.id && a.type === t && a.date === w.date) };
  };
  async function capture() {
    const v = video.current; if (!v?.videoWidth) return;
    const w = info(type); if (!w.open || w.done) { setType(null); return; }
    setBusy(true);
    try {
      await addAttendance({ userId: user.id, userName: user.name, date: w.date, type, late: w.late, photo: snapshot(v, v.videoWidth, v.videoHeight, 420, .7) });
      await onChange(); setType(null); notify(w.late ? 'Absen tersimpan (terlambat).' : 'Absen tersimpan.');
    } catch { notify('Absen gagal disimpan.', 'error'); } finally { setBusy(false); }
  }
  return <section className="panel kas-panel">
    {Object.keys(names).map((t) => { const w = info(t); const range = t === 'masuk' ? `${shift.inStart}–${shift.inEnd}` : `${shift.outStart}–${shift.outEnd}`; return <div className="kas-row" key={t}>
      <span>{names[t]} ({range}){w.done && ` · tercatat ${dateTime(w.done.at)}`}</span>
      <button type="button" className="btn btn-primary" disabled={!w.open || Boolean(w.done)} onClick={() => { setError(''); setType(t); }}>{w.done ? 'Sudah' : w.open ? 'Selfie' : 'Belum waktunya'}</button></div>; })}
    {type && <div className="selfie"><video ref={video} muted playsInline />{error && <p>{error}</p>}
      <div className="photo-row"><button type="button" className="btn btn-primary" disabled={busy || Boolean(error)} onClick={capture}>Ambil foto {type}</button>
        <button type="button" className="btn btn-secondary" onClick={() => setType(null)}>Batal</button></div></div>}
  </section>;
}

function ShiftForm({ user, state, onSaveSettings, notify }) {
  const [form, setForm] = useState(shiftOf(state.settings, user.id) || defaultShift);
  const fields = { inStart: 'Masuk dari', inEnd: 'Batas masuk', outStart: 'Pulang dari', outEnd: 'Batas pulang' };
  return <div className="kas-history"><b>{user.name} (@{user.username})</b><div className="shift-grid">
    {Object.entries(fields).map(([k, label]) => <label key={k}><span>{label}</span><input type="time" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></label>)}</div>
    <button type="button" className="btn btn-secondary" onClick={async () => { if (Object.values(form).some((v) => !v)) return notify('Lengkapi semua jam.', 'error'); await onSaveSettings({ ...state.settings, [`shift_${user.id}`]: JSON.stringify(form) }); notify('Jadwal disimpan.'); }}>Simpan jadwal</button></div>;
}

export default function Absensi(props) {
  const { state, user, onChange, notify } = props;
  const admin = user.role === 'Admin';
  const records = state.attendance || [];
  const review = async (id, status) => { await reviewAttendance(id, status); await onChange(); };
  return <div className="page-stack">
    <div><h2 className="kas-title">{admin ? 'Jam kerja kasir' : 'Absen'}</h2><p>{admin ? 'Atur jadwal dan setujui foto. Data disimpan 30 hari.' : 'Foto selfie langsung dari kamera.'}</p></div>
    {!admin ? <Selfie {...props} /> : <>
      <section className="panel kas-panel"><h3>Jadwal per kasir</h3>{state.users.filter((u) => u.role === 'Kasir').map((u) => <ShiftForm key={u.id} {...props} user={u} />)}</section>
      <section className="panel kas-panel"><h3>Absensi 30 hari terakhir</h3>
        {records.map((a) => <div className="attend" key={a.id}>
          {a.photo ? <img src={a.photo} alt={`Selfie ${a.userName}`} /> : <span className="attend-none">Foto dihapus</span>}
          <div><b>{a.userName} · {names[a.type]}</b><span>{dateTime(a.at)}{a.late ? ' · Terlambat' : ''}</span><span>Status: {a.status}</span>
            {a.status === 'menunggu' && <div className="photo-row"><button type="button" className="btn btn-primary" onClick={() => review(a.id, 'disetujui')}>Setujui</button><button type="button" className="btn btn-secondary" onClick={() => review(a.id, 'ditolak')}>Tolak</button></div>}</div></div>)}
        {!records.length && <p>Belum ada data.</p>}
      </section></>}
  </div>;
}
