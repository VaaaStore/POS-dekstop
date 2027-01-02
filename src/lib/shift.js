const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const dayKey = (d) => d.toLocaleDateString('sv');
export const defaultShift = { inStart: '08:00', inEnd: '08:15', outStart: '17:00', outEnd: '17:15' };
export const shiftOf = (settings, userId) => { try { return JSON.parse(settings[`shift_${userId}`]); } catch { return null; } };

// Dibuka sejak jam mulai s.d. 12 jam sesudahnya (aman untuk sif malam). Lewat jam akhir = terlambat.
export function windowState(start, end, now = new Date()) {
  const since = (now.getHours() * 60 + now.getMinutes() - toMin(start) + 1440) % 1440;
  const length = (toMin(end) - toMin(start) + 1440) % 1440;
  return { open: since < 720, late: since > length, date: dayKey(new Date(now.getTime() - since * 60000)) };
}
