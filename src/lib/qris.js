// QRIS/EMVCo payload utilities. No network or payment confirmation.
export function parseTlv(payload) {
  if (typeof payload !== 'string' || !payload.trim()) throw new Error('Payload QRIS kosong.');
  const value = payload.trim();
  const fields = [];
  for (let i = 0; i < value.length;) {
    if (i + 4 > value.length) throw new Error(`TLV tidak lengkap pada posisi ${i}.`);
    const tag = value.slice(i, i + 2);
    const lengthText = value.slice(i + 2, i + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) throw new Error(`Tag atau panjang TLV tidak valid pada posisi ${i}.`);
    const length = Number(lengthText);
    const start = i + 4;
    const end = start + length;
    if (end > value.length) throw new Error(`Panjang tag ${tag} melebihi payload.`);
    fields.push({ tag, value: value.slice(start, end) });
    i = end;
  }
  return fields;
}

export function crc16Ccitt(text) {
  let crc = 0xffff;
  for (const char of text) {
    crc ^= char.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i += 1) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function validateQris(payload) {
  const fields = parseTlv(payload);
  const map = Object.fromEntries(fields.map((field) => [field.tag, field.value]));
  for (const tag of ['00', '52', '53', '58', '59', '60', '63']) if (!(tag in map)) throw new Error(`Field wajib ${tag} tidak ditemukan.`);
  if (map['00'] !== '01') throw new Error('Payload format QRIS harus 01.');
  if (map['53'] !== '360') throw new Error('Mata uang QRIS harus IDR (360).');
  if (!/^6304[0-9A-F]{4}$/.test(payload.slice(-8))) throw new Error('Field CRC tidak valid.');
  const expected = crc16Ccitt(payload.slice(0, -4));
  if (payload.slice(-4).toUpperCase() !== expected) throw new Error('CRC QRIS tidak cocok.');
  if (!fields.some(({ tag }) => /^2[6-9]|3[0-9]|4[0-9]|5[01]$/.test(tag))) throw new Error('Merchant Account Information tidak ditemukan.');
  return { valid: true, fields, merchantName: map['59'], merchantCity: map['60'], currency: map['53'], amount: map['54'] ? Number(map['54']) : null };
}

export function generateDynamicQris(staticPayload, amount) {
  const parsed = validateQris(staticPayload);
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Nominal QRIS harus berupa bilangan positif dalam Rupiah.');
  const fields = parsed.fields.filter(({ tag }) => tag !== '54' && tag !== '63').map(({ tag, value }) => ({ tag, value }));
  const set = (tag, value) => { const index = fields.findIndex((field) => field.tag === tag); const field = { tag, value }; if (index >= 0) fields[index] = field; else fields.push(field); };
  set('01', '12');
  set('54', String(amount));
  const body = fields.map(({ tag, value }) => `${tag}${String(value.length).padStart(2, '0')}${value}`).join('');
  const unsigned = `${body}6304`;
  return `${unsigned}${crc16Ccitt(unsigned)}`;
}

export function selfCheck() {
  const fields = [['00', '01'], ['01', '11'], ['26', '0014ID.CO.TEST.WWW01189360000000000000'], ['52', '5215'], ['53', '360'], ['58', 'ID'], ['59', 'TOKOKITA'], ['60', 'JAKARTA']];
  const unsigned = `${fields.map(([tag, value]) => `${tag}${String(value.length).padStart(2, '0')}${value}`).join('')}6304`;
  const payload = `${unsigned}${crc16Ccitt(unsigned)}`;
  const parsed = validateQris(payload);
  const dynamic = generateDynamicQris(payload, 15000);
  const result = validateQris(dynamic);
  console.assert(parsed.valid && result.amount === 15000, 'QRIS self-check failed');
  return true;
}