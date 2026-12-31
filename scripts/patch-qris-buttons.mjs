import fs from 'node:fs';
const path = 'src/App.jsx';
let source = fs.readFileSync(path, 'utf8');
const old = '<details><summary>Lihat payload</summary><textarea className="input textarea" readOnly value={qrisPayload} aria-label="Payload QRIS dinamis"/></details>';
const replacement = '<p className="qris-pending">Status: MENUNGGU KONFIRMASI MANUAL</p><Button type="button" onClick={pay} disabled={busy}>Sudah dibayar — Konfirmasi transaksi</Button><Button type="button" variant="danger" onClick={() => { setQrisPayload(\'\'); setQrisImage(\'\'); setQrisError(\'\'); notify(\'Pembayaran QRIS dibatalkan.\', \'error\'); }}>Batalkan QRIS</Button><details><summary>Lihat payload</summary><textarea className="input textarea" readOnly value={qrisPayload} aria-label="Payload QRIS dinamis"/></details>';
if (!source.includes(old)) throw new Error('QRIS payload block not found');
fs.writeFileSync(path, source.replace(old, replacement));