// Ringkasan satu sesi kas dihitung dari transaksi antara buka dan tutup.
export function summarize(session, sales, expenses = []) {
  const from = new Date(session.openedAt), to = session.closedAt ? new Date(session.closedAt) : new Date();
  const list = sales.filter((s) => { const t = new Date(s.createdAt); return t >= from && t <= to; });
  const sum = (method) => list.filter((s) => s.paymentMethod === method).reduce((a, s) => a + Number(s.total), 0);
  const cash = sum('Tunai'), qris = sum('QRIS');
  const spent = expenses.filter((x) => { const t = new Date(x.at); return t >= from && t <= to; }).reduce((a, x) => a + Number(x.amount), 0);
  const expected = session.opening + cash - spent;
  return { spent, count: list.length, cash, qris, total: cash + qris, expected, diff: session.closedAt ? session.counted - expected : null };
}
