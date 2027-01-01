// Ringkasan satu sesi kas dihitung dari transaksi antara buka dan tutup.
export function summarize(session, sales) {
  const from = new Date(session.openedAt), to = session.closedAt ? new Date(session.closedAt) : new Date();
  const list = sales.filter((s) => { const t = new Date(s.createdAt); return t >= from && t <= to; });
  const sum = (method) => list.filter((s) => s.paymentMethod === method).reduce((a, s) => a + Number(s.total), 0);
  const cash = sum('Tunai'), qris = sum('QRIS');
  const expected = session.opening + cash;
  return { count: list.length, cash, qris, total: cash + qris, expected, diff: session.closedAt ? session.counted - expected : null };
}
