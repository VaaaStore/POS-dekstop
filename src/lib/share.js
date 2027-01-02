import QRCode from 'qrcode';

const rp = (n) => `Rp${Math.round(n).toLocaleString('id-ID')}`;

export function orderText(order, storeName) {
  const items = order.items.map((i) => `• ${i.name}  ${i.quantity} x ${rp(i.price)} = ${rp(i.price * i.quantity)}`);
  return [`Halo Kak ${order.buyer} 👋`, `Terima kasih sudah pesan di *${storeName}*.`, '', `🧾 Pesanan ${order.id}`, ...items, '', `*Total: ${rp(order.total)}*`, `📝 Catatan: ${order.note}`, '',
    'Silakan scan QRIS pada gambar, lalu kirim bukti bayarnya ya 🙏', '', '_Dibuat dengan UsahaKita by VaaaStore_', 'https://github.com/VaaaStore/POS-dekstop/releases'].join('\n');
}

// Kartu QRIS: atap toko, QR, total, dan promosi.
export async function drawCard(payload, total) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const fill = (color) => { x.fillStyle = color; };
  fill('#FFF6DC'); x.fillRect(0, 0, W, H);
  const wave = (y, amp, color, phase) => { fill(color); x.beginPath(); x.moveTo(0, H); for (let px = 0; px <= W; px += 8) x.lineTo(px, y + amp * Math.sin((px / W) * Math.PI * 2 + phase)); x.lineTo(W, H); x.fill(); };
  wave(830, 70, '#E8F0C4', .6); wave(930, 60, '#CFE6B8', 2.6);
  for (let i = 0; i < 8; i += 1) { fill(i % 2 ? '#FFD02E' : '#0B6B4D'); x.fillRect(i * 135, 0, 135, 116); x.beginPath(); x.ellipse(i * 135 + 67.5, 115, 67.5, 66, 0, 0, Math.PI); x.fill(); }
  x.save(); x.shadowColor = 'rgba(20,36,29,.25)'; x.shadowBlur = 36; x.shadowOffsetY = 16; fill('#fff'); x.beginPath(); x.roundRect(110, 245, 860, 830, 44); x.fill(); x.restore();
  x.strokeStyle = '#0F8A63'; x.lineWidth = 5; x.beginPath(); x.roundRect(110, 245, 860, 830, 44); x.stroke();
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, payload, { width: 560, margin: 2, errorCorrectionLevel: 'M' });
  x.imageSmoothingEnabled = false; x.drawImage(qr, 260, 265, 560, 560);
  const text = (value, y, size, color, weight = 800) => { fill(color); x.font = `${weight} ${size}px system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(value, W / 2, y, W - 80); };
  text('TOTAL BAYAR', 902, 36, '#14241d'); text(rp(total), 988, 92, '#0B6B4D');
  wave(1140, 22, '#0B6B4D', 3.6);
  text('Kasir ini pakai UsahaKita by VaaaStore', 1222, 42, '#fff');
  text('https://github.com/VaaaStore/POS-dekstop', 1284, 33, '#d6f5e7', 500);
  return c;
}
