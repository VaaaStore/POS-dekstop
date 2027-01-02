import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { drawCard, orderText } from './lib/share';
import { generateDynamicQris } from './lib/qris';
import { createOrder, payOrder, cancelOrder } from './lib/store';
import { saveFile } from './lib/save';
import { newReceiptId } from './Extra';
import { rupiah, dateTime } from './lib/format';

function ShareView({ order, settings, notify, onClose }) {
  const [card, setCard] = useState(null); const [error, setError] = useState('');
  const text = orderText(order, settings.storeName);
  useEffect(() => {
    (async () => {
      try {
        const canvas = await drawCard(generateDynamicQris(settings.qrisPayload, order.total), order.total);
        const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
        setCard({ blob, url: canvas.toDataURL('image/png') });
      } catch (e) { setError(e.message); }
    })();
  }, [order.id]);
  const copy = async (what) => {
    try {
      if (what === 'gambar') await navigator.clipboard.write([new ClipboardItem({ 'image/png': card.blob })]);
      else await navigator.clipboard.writeText(text);
      notify(`${what === 'gambar' ? 'Gambar' : 'Teks'} disalin. Tempel di WhatsApp.`);
    } catch { notify('Tidak bisa menyalin. Pakai Simpan gambar.', 'error'); }
  };
  async function share() {
    if (window.UsahaShare) { if (!window.UsahaShare.share(card.url.split(',')[1], text)) notify('Gagal membagikan.', 'error'); return; }
    const data = { files: [new File([card.blob], `${order.id}.png`, { type: 'image/png' })], text };
    if (!navigator.canShare?.(data)) return notify('Perangkat ini tidak mendukung Bagikan. Pakai Salin gambar dan Salin teks.', 'error');
    try { await navigator.share(data); } catch (e) { if (e.name !== 'AbortError') notify('Gagal membagikan.', 'error'); }
  }
  return createPortal(<div className="cam-overlay"><div className="cam-box order-box"><b>Kirim ke {order.buyer}</b>
    {error && <p className="void-note">{error}</p>}
    {card && <img className="order-card" src={card.url} alt="Kartu QRIS" />}
    <div className="photo-row">
      <button type="button" className="btn btn-primary" disabled={!card} onClick={share}>Bagikan ke WhatsApp</button>
      <button type="button" className="btn btn-secondary" disabled={!card} onClick={() => copy('gambar')}>Salin gambar</button>
      <button type="button" className="btn btn-secondary" onClick={() => copy('teks')}>Salin teks</button>
      <button type="button" className="btn btn-secondary" disabled={!card} onClick={() => saveFile(`${order.id}.png`, card.blob)}>Simpan gambar</button>
      <button type="button" className="btn btn-secondary" onClick={onClose}>Selesai</button></div></div></div>, document.body);
}

export default function Pesanan({ state, user, cart, total, onCreated, onChange, notify }) {
  const [form, setForm] = useState(null); const [shared, setShared] = useState(null);
  const [confirm, setConfirm] = useState(null); const [busy, setBusy] = useState(false);
  const orders = state.orders || [];
  async function run(action, message) {
    setBusy(true);
    try { await action(); await onChange(); setConfirm(null); notify(message); return true; }
    catch (e) { notify(String(e?.message || e), 'error'); return false; } finally { setBusy(false); }
  }
  async function submit(e) {
    e.preventDefault();
    const buyer = form.buyer.trim(), note = form.note.trim();
    if (!buyer || !note) return notify('Isi nama pembeli dan catatan.', 'error');
    try { generateDynamicQris(state.settings.qrisPayload, total); } catch (error) { return notify(error.message, 'error'); }
    const order = { id: newReceiptId([...state.sales, ...(state.voided || []), ...orders]), createdAt: new Date().toISOString(), cashier: user.name, buyer, note, total,
      items: cart.map((i) => ({ productId: i.productId, name: i.name, unit: i.unit, price: Number(i.price), quantity: Number(i.quantity), cost: Number(state.products.find((p) => p.id === i.productId)?.cost) || 0 })) };
    if (await run(() => createOrder(order), 'Pesanan dibuat, stok dipesankan.')) { setForm(null); onCreated(); setShared(order); }
  }
  return <>
    <button type="button" className="btn btn-secondary order-send" disabled={!cart.length || busy} onClick={() => setForm({ buyer: '', note: '' })}>Kirim QRIS ke WhatsApp</button>
    {orders.length > 0 && <div className="order-list"><b>Menunggu bayar ({orders.length})</b>
      {orders.map((o) => <div className="order-item" key={o.id}><span><b>{o.buyer}</b> · {rupiah(o.total)}<br />{o.id} · {dateTime(o.createdAt)}</span>
        {confirm?.id === o.id ? <div className="photo-row"><span>{confirm.type === 'paid' ? 'Uang sudah terlihat di mutasi?' : 'Batalkan dan kembalikan stok?'}</span>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => (confirm.type === 'paid' ? payOrder(o.id) : cancelOrder(o.id)), confirm.type === 'paid' ? 'Transaksi tercatat.' : 'Pesanan dibatalkan.')}>Ya</button>
          <button type="button" className="btn btn-secondary" onClick={() => setConfirm(null)}>Tidak</button></div>
          : <div className="photo-row"><button type="button" className="btn btn-secondary" onClick={() => setShared(o)}>Kirim ulang</button>
            <button type="button" className="btn btn-primary" onClick={() => setConfirm({ id: o.id, type: 'paid' })}>Sudah dibayar</button>
            <button type="button" className="btn btn-danger" onClick={() => setConfirm({ id: o.id, type: 'cancel' })}>Batalkan</button></div>}</div>)}
    </div>}
    {form && createPortal(<div className="cam-overlay"><form className="cam-box" onSubmit={submit}><b>Pesanan WhatsApp · {rupiah(total)}</b>
      <label className="field"><span className="field-label">Nama pembeli</span><input className="input barcode-input" required maxLength="40" value={form.buyer} onChange={(e) => setForm({ ...form, buyer: e.target.value })} /></label>
      <label className="field"><span className="field-label">Catatan</span><input className="input barcode-input" required maxLength="140" placeholder="mis. ambil jam 15.00" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
      <div className="photo-row"><button type="submit" className="btn btn-primary" disabled={busy}>Buat pesanan</button><button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>Batal</button></div></form></div>, document.body)}
    {shared && <ShareView order={shared} settings={state.settings} notify={notify} onClose={() => setShared(null)} />}
  </>;
}
