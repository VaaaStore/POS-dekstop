import { saveFile } from './save';
import { summarize } from './kas';
import { profit } from './profit';

const money = '"Rp" #,##0;-"Rp" #,##0';
function sheet(book, title, store, columns, rows) {
  const ws = book.addWorksheet(title, { pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '3:3', margins: { left: .4, right: .4, top: .5, bottom: .5, header: .2, footer: .2 } } });
  ws.addRow([`${store} - ${title}`]).font = { bold: true, size: 14 };
  ws.addRow([`Dicetak ${new Date().toLocaleString('id-ID')}`]);
  ws.addRow(columns.map((c) => c[0])).eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B6B4D' } }; });
  rows.forEach((r) => ws.addRow(r).eachCell({ includeEmpty: true }, (c, n) => { c.border = { bottom: { style: 'hair' } }; if (columns[n - 1][2]) c.numFmt = money; }));
  columns.forEach((c, i) => { ws.getColumn(i + 1).width = c[1]; });
}

export async function exportExcel(state) {
  const { default: ExcelJS } = await import('exceljs');
  const book = new ExcelJS.Workbook();
  const store = state.settings.storeName, sales = [...state.sales].reverse();
  const days = {};
  sales.forEach((s) => {
    const key = new Date(s.createdAt).toLocaleDateString('id-ID');
    const d = days[key] ||= [key, 0, 0, 0, 0, 0];
    d[1] += 1; d[s.paymentMethod === 'QRIS' ? 3 : 2] += Number(s.total); d[4] += Number(s.total); d[5] += profit([s]).value;
  });
  sheet(book, 'Ringkasan Harian', store, [['Tanggal', 14], ['Transaksi', 11], ['Tunai', 17, 1], ['QRIS', 17, 1], ['Total', 18, 1], ['Laba kotor', 16, 1]], Object.values(days));
  sheet(book, 'Transaksi', store, [['Waktu', 21], ['No. transaksi', 22], ['Kasir', 15], ['Metode', 9], ['Total', 16, 1]],
    sales.map((s) => [new Date(s.createdAt).toLocaleString('id-ID'), s.id, s.cashier, s.paymentMethod, Number(s.total)]));
  sheet(book, 'Kas Harian', store, [['Buka', 20], ['Tutup', 20], ['Modal awal', 15, 1], ['Tunai', 15, 1], ['QRIS', 15, 1], ['Uang seharusnya', 18, 1], ['Uang dihitung', 16, 1], ['Selisih', 14, 1]],
    (state.sessions || []).map((k) => { const r = summarize(k, state.sales, state.expenses); return [new Date(k.openedAt).toLocaleString('id-ID'), k.closedAt ? new Date(k.closedAt).toLocaleString('id-ID') : 'Masih buka', k.opening, r.cash, r.qris, r.expected, k.closedAt ? k.counted : '', r.diff ?? '']; }));
  sheet(book, 'Absensi', store, [['Waktu', 22], ['Nama', 20], ['Jenis', 10], ['Keterangan', 13], ['Status', 12]],
    (state.attendance || []).map((a) => [new Date(a.at).toLocaleString('id-ID'), a.userName, a.type, a.late ? 'Terlambat' : 'Tepat waktu', a.status]));
  sheet(book, 'Pengeluaran', store, [['Waktu', 22], ['Keterangan', 34], ['Dicatat oleh', 18], ['Nominal', 16, 1]],
    (state.expenses || []).map((x) => [new Date(x.at).toLocaleString('id-ID'), x.note, x.by, x.amount]));
  return saveFile(`usahakita-laporan-${new Date().toLocaleDateString('sv')}.xlsx`, await book.xlsx.writeBuffer());
}
