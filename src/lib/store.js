import { saveFile } from './save';
import Database from '@tauri-apps/plugin-sql';
import { invoke } from '@tauri-apps/api/core';
import { seedProducts, seedSales, seedUsers, defaultSettings } from './data';

const isDesktop = () => Boolean(window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.metadata);
let dbPromise;

const clone = (value) => JSON.parse(JSON.stringify(value));
const browserRead = () => {
  const raw = localStorage.getItem('usahakita-state-v1');
  if (raw) return JSON.parse(raw);
  const initial = { products: clone(seedProducts), sales: clone(seedSales), users: clone(seedUsers), settings: clone(defaultSettings) };
  localStorage.setItem('usahakita-state-v1', JSON.stringify(initial));
  return initial;
};
const browserWrite = (state) => localStorage.setItem('usahakita-state-v1', JSON.stringify(state));

async function desktopDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await Database.load('sqlite:usahakita.db');
      await db.execute('PRAGMA foreign_keys = ON');
      await db.execute(`CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, unit TEXT NOT NULL,
        price INTEGER NOT NULL, stock REAL NOT NULL DEFAULT 0, available INTEGER NOT NULL DEFAULT 1,
        allow_fraction INTEGER NOT NULL DEFAULT 0, wholesale_min REAL NOT NULL DEFAULT 0,
        wholesale_price INTEGER NOT NULL DEFAULT 0, description TEXT DEFAULT '', photo TEXT DEFAULT ''
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
        role TEXT NOT NULL, password_hash TEXT NOT NULL
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS sales (
        id TEXT PRIMARY KEY, created_at TEXT NOT NULL, cashier TEXT NOT NULL,
        payment_method TEXT NOT NULL, subtotal INTEGER NOT NULL, total INTEGER NOT NULL,
        paid INTEGER NOT NULL, change_amount INTEGER NOT NULL
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT, sale_id TEXT NOT NULL, product_id TEXT,
        name TEXT NOT NULL, unit TEXT NOT NULL, price INTEGER NOT NULL, quantity REAL NOT NULL,
        FOREIGN KEY(sale_id) REFERENCES sales(id)
      )`);
      try { await db.execute("ALTER TABLE products ADD COLUMN barcode TEXT DEFAULT ''"); } catch { /* kolom sudah ada */ }
      for (const column of ['products ADD COLUMN cost INTEGER NOT NULL DEFAULT 0', 'sale_items ADD COLUMN cost INTEGER NOT NULL DEFAULT 0', 'sales ADD COLUMN voided_at TEXT', 'sales ADD COLUMN voided_by TEXT', 'sales ADD COLUMN void_reason TEXT']) {
        try { await db.execute(`ALTER TABLE ${column}`); } catch (error) { if (!String(error).includes('duplicate column')) throw error; }
      }
      await db.execute('CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, cashier TEXT, buyer TEXT NOT NULL, note TEXT, total INTEGER NOT NULL, items TEXT NOT NULL)');
      await db.execute('CREATE TABLE IF NOT EXISTS expenses (id TEXT PRIMARY KEY, at TEXT NOT NULL, amount INTEGER NOT NULL, note TEXT NOT NULL, by_name TEXT)');
      await db.execute('CREATE TABLE IF NOT EXISTS attendance (id TEXT PRIMARY KEY, user_id TEXT, user_name TEXT, date TEXT NOT NULL, type TEXT NOT NULL, at TEXT NOT NULL, late INTEGER, status TEXT NOT NULL, photo TEXT, UNIQUE(user_id,date,type))');
      await db.execute('CREATE TABLE IF NOT EXISTS cash_sessions (id TEXT PRIMARY KEY, opened_at TEXT NOT NULL, opened_by TEXT, opening INTEGER NOT NULL, closed_at TEXT, closed_by TEXT, counted INTEGER)');
      await db.execute(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`);
      const users = await db.select('SELECT COUNT(*) AS count FROM users');
      if (!Number(users?.[0]?.count)) {
        for (const u of seedUsers) { const passwordHash = await invoke('hash_password', { password: u.password }); await db.execute('INSERT INTO users(id,username,name,role,password_hash) VALUES(?,?,?,?,?)', [u.id, u.username, u.name, u.role, passwordHash]); }
      }
      const settings = await db.select('SELECT COUNT(*) AS count FROM settings');
      if (!Number(settings?.[0]?.count)) {
        for (const [key, value] of Object.entries(defaultSettings)) await db.execute('INSERT INTO settings(key,value) VALUES(?,?)', [key, String(value)]);
      }
      return db;
    })();
  }
  return dbPromise;
}

async function upsertProductSql(db, p) {
  await db.execute(`INSERT INTO products(id,name,category,unit,price,stock,available,allow_fraction,wholesale_min,wholesale_price,description,photo,barcode,cost)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET cost=excluded.cost,barcode=excluded.barcode,name=excluded.name,category=excluded.category,unit=excluded.unit,price=excluded.price,stock=excluded.stock,available=excluded.available,allow_fraction=excluded.allow_fraction,wholesale_min=excluded.wholesale_min,wholesale_price=excluded.wholesale_price,description=excluded.description,photo=excluded.photo`,
  [p.id, p.name, p.category, p.unit, p.price, p.stock, p.available ? 1 : 0, p.allowFraction ? 1 : 0, p.wholesaleMin || 0, p.wholesalePrice || 0, p.description || '', p.photo || '', p.barcode || '', Number(p.cost) || 0]);
}

export async function loadStore() {
  const limit = (days) => new Date(Date.now() - days * 864e5).toISOString();
  if (!isDesktop()) {
    const state = browserRead();
    state.attendance = (state.attendance || []).filter((a) => a.at >= limit(30)).map((a) => (a.at < limit(7) ? { ...a, photo: '' } : a));
    browserWrite(state);
    const all = state.sales || [];
    return { ...state, sales: all.filter((s) => !s.voidedAt), voided: all.filter((s) => s.voidedAt) };
  }
  const db = await desktopDb();
  await db.execute('DELETE FROM attendance WHERE at < ?', [limit(30)]);
  await db.execute("UPDATE attendance SET photo='' WHERE at < ?", [limit(7)]);
  const attendance = (await db.select('SELECT * FROM attendance ORDER BY at DESC')).map((a) => ({ id: a.id, userId: a.user_id, userName: a.user_name, date: a.date, type: a.type, at: a.at, late: Boolean(a.late), status: a.status, photo: a.photo }));
  const [products, users, sales, settings, items] = await Promise.all([
    db.select('SELECT * FROM products ORDER BY name'), db.select('SELECT * FROM users ORDER BY name'),
    db.select('SELECT * FROM sales ORDER BY created_at DESC'), db.select('SELECT * FROM settings'),
    db.select('SELECT * FROM sale_items ORDER BY id')
  ]);
  const settingsMap = { ...defaultSettings };
  settings.forEach((s) => { settingsMap[s.key] = s.value; });
  const saleList = sales.map((s) => ({
    id: s.id, createdAt: s.created_at, cashier: s.cashier, paymentMethod: s.payment_method,
    voidedAt: s.voided_at, voidedBy: s.voided_by, voidReason: s.void_reason, subtotal: s.subtotal, total: s.total, paid: s.paid, change: s.change_amount,
    items: items.filter((i) => i.sale_id === s.id).map((i) => ({ productId: i.product_id, name: i.name, unit: i.unit, price: i.price, quantity: i.quantity, cost: i.cost }))
  }));
  const sessions = (await db.select('SELECT * FROM cash_sessions ORDER BY opened_at DESC')).map((k) => ({ id: k.id, openedAt: k.opened_at, openedBy: k.opened_by, opening: k.opening, closedAt: k.closed_at, closedBy: k.closed_by, counted: k.counted }));
  const expenses = (await db.select('SELECT * FROM expenses ORDER BY at DESC')).map((x) => ({ id: x.id, at: x.at, amount: x.amount, note: x.note, by: x.by_name }));
  const orders = (await db.select('SELECT * FROM orders ORDER BY created_at DESC')).map((o) => ({ id: o.id, createdAt: o.created_at, cashier: o.cashier, buyer: o.buyer, note: o.note, total: o.total, items: JSON.parse(o.items) }));
  return {
    orders, voided: saleList.filter((s) => s.voidedAt), expenses, attendance, sessions, products: products.map((p) => ({ ...p, available: Boolean(p.available), allowFraction: Boolean(p.allow_fraction), wholesaleMin: p.wholesale_min, wholesalePrice: p.wholesale_price })),
    users: users.map((u) => ({ id: u.id, username: u.username, name: u.name, role: u.role, password_hash: u.password_hash })), sales: saleList.filter((s) => !s.voidedAt), settings: settingsMap
  };
}

export async function authenticate(username, password) {
  const state = await loadStore();
  const user = state.users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase());
  if (!user) return null;
  const valid = isDesktop() ? await invoke('verify_password', { password, hash: user.password_hash }) : user.password === password;
  if (!valid) return null;
  return { id: user.id, username: user.username, name: user.name, role: user.role };
}

export async function saveProduct(product) {
  if (!isDesktop()) {
    const state = browserRead();
    const index = state.products.findIndex((p) => p.id === product.id);
    if (index >= 0) state.products[index] = product; else state.products.unshift(product);
    browserWrite(state);
    return;
  }
  const db = await desktopDb();
  await upsertProductSql(db, product);
}

export async function removeProduct(id) {
  if (!isDesktop()) {
    const state = browserRead(); state.products = state.products.filter((p) => p.id !== id); browserWrite(state); return;
  }
  const db = await desktopDb();
  await db.execute('DELETE FROM products WHERE id=?', [id]);
}

export async function completeSale(sale) {
  if (!isDesktop()) {
    const state = browserRead();
    for (const item of sale.items) {
      const product = state.products.find((p) => p.id === item.productId);
      if (!product) throw new Error(`Produk tidak ditemukan: ${item.name}`);
      if (Number(product.stock) < Number(item.quantity)) throw new Error(`Stok tidak cukup untuk ${item.name}`);
      product.stock = Number(product.stock) - Number(item.quantity);
    }
    state.sales.unshift(sale); browserWrite(state); return;
  }
  await desktopDb();
  await invoke('complete_sale', { sale });
}

export async function saveSettings(settings) {
  if (!isDesktop()) {
    const state = browserRead(); state.settings = settings; browserWrite(state); return;
  }
  const db = await desktopDb();
  for (const [key, value] of Object.entries(settings)) {
    await db.execute('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, String(value)]);
  }
}

export async function saveUser(user) {
  if (!isDesktop()) {
    const state = browserRead();
    const index = state.users.findIndex((u) => u.id === user.id);
    if (index >= 0) state.users[index] = user; else state.users.push(user);
    browserWrite(state); return;
  }
  const db = await desktopDb();
  const passwordHash = await invoke('hash_password', { password: user.password });
  await db.execute('INSERT INTO users(id,username,name,role,password_hash) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET username=excluded.username,name=excluded.name,role=excluded.role,password_hash=excluded.password_hash',
    [user.id, user.username, user.name, user.role, passwordHash]);
}

export async function removeUser(id) {
  if (!isDesktop()) {
    const state = browserRead(); state.users = state.users.filter((u) => u.id !== id); browserWrite(state); return;
  }
  const db = await desktopDb();
  await db.execute("DELETE FROM users WHERE id=? AND role='Kasir'", [id]);
}

export function exportStore(state) {
  const safeState = { ...state, attendance: (state.attendance || []).map(({ photo, ...a }) => a), users: (state.users || []).map(({ password, password_hash, ...user }) => user) };
  return saveFile(`usahakita-backup-${new Date().toLocaleDateString('sv')}.json`, JSON.stringify(safeState, null, 2));
}

export async function openSession(opening, by) {
  const session = { id: `KAS-${Date.now()}`, openedAt: new Date().toISOString(), openedBy: by, opening };
  if (!isDesktop()) {
    const state = browserRead(); state.sessions ||= [];
    if (state.sessions.some((k) => !k.closedAt)) throw new Error('Kas masih terbuka');
    state.sessions.unshift(session); return browserWrite(state);
  }
  const db = await desktopDb();
  const result = await db.execute('INSERT INTO cash_sessions(id,opened_at,opened_by,opening) SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM cash_sessions WHERE closed_at IS NULL)', [session.id, session.openedAt, by, opening]);
  if (!result.rowsAffected) throw new Error('Kas masih terbuka');
}

export async function closeSession(id, counted, by) {
  const closedAt = new Date().toISOString();
  if (!isDesktop()) {
    const state = browserRead();
    state.sessions = (state.sessions || []).map((k) => (k.id === id && !k.closedAt ? { ...k, counted, closedAt, closedBy: by } : k));
    return browserWrite(state);
  }
  const db = await desktopDb();
  await db.execute('UPDATE cash_sessions SET closed_at=?, closed_by=?, counted=? WHERE id=? AND closed_at IS NULL', [closedAt, by, counted, id]);
}

export async function addAttendance(entry) {
  const row = { id: `ABS-${Date.now()}`, at: new Date().toISOString(), status: 'menunggu', ...entry };
  if (!isDesktop()) {
    const state = browserRead(); state.attendance ||= [];
    if (state.attendance.some((a) => a.userId === row.userId && a.date === row.date && a.type === row.type)) throw new Error('Sudah absen');
    state.attendance.unshift(row); return browserWrite(state);
  }
  const db = await desktopDb();
  await db.execute('INSERT INTO attendance(id,user_id,user_name,date,type,at,late,status,photo) VALUES(?,?,?,?,?,?,?,?,?)', [row.id, row.userId, row.userName, row.date, row.type, row.at, row.late ? 1 : 0, row.status, row.photo]);
}

// Foto dihapus setelah ditinjau; data absensinya tetap ada.
export async function reviewAttendance(id, status) {
  if (!isDesktop()) {
    const state = browserRead(); state.attendance = (state.attendance || []).map((a) => (a.id === id ? { ...a, status, photo: '' } : a)); return browserWrite(state);
  }
  const db = await desktopDb();
  await db.execute("UPDATE attendance SET status=?, photo='' WHERE id=?", [status, id]);
}

export async function updateKasir(id, { name, username, password }) {
  if (!isDesktop()) {
    const state = browserRead();
    state.users = state.users.map((u) => (u.id === id && u.role === 'Kasir' ? { ...u, name, username, password: password || u.password } : u));
    return browserWrite(state);
  }
  const db = await desktopDb();
  const hash = password ? await invoke('hash_password', { password }) : null;
  await db.execute("UPDATE users SET name=?, username=?, password_hash=COALESCE(?, password_hash) WHERE id=? AND role='Kasir'", [name, username, hash, id]);
}

export async function addExpense(amount, note, by) {
  const row = { id: `KLR-${Date.now()}`, at: new Date().toISOString(), amount, note, by };
  if (!isDesktop()) { const state = browserRead(); state.expenses = [row, ...(state.expenses || [])]; return browserWrite(state); }
  const db = await desktopDb();
  await db.execute('INSERT INTO expenses(id,at,amount,note,by_name) VALUES(?,?,?,?,?)', [row.id, row.at, amount, note, by]);
}

export async function voidSale(id, reason, by) {
  const at = new Date().toISOString();
  if (isDesktop()) { await desktopDb(); return invoke('void_sale', { id, reason, by, at }); }
  const state = browserRead();
  const sale = state.sales.find((s) => s.id === id);
  const closed = (state.sessions || []).some((k) => k.closedAt && sale.createdAt >= k.openedAt && sale.createdAt <= k.closedAt);
  if (!sale || sale.voidedAt || closed) throw new Error('Sudah dibatalkan atau kasnya sudah ditutup');
  Object.assign(sale, { voidedAt: at, voidedBy: by, voidReason: reason });
  sale.items.forEach((i) => { const p = state.products.find((x) => x.id === i.productId); if (p) p.stock = Number(p.stock) + Number(i.quantity); });
  return browserWrite(state);
}

export async function restoreBackup(data) {
  if (isDesktop()) { await desktopDb(); return invoke('restore_backup', { data }); }
  const state = browserRead();
  return browserWrite({ ...state, products: data.products, sales: [...data.sales, ...(data.voided || [])], sessions: data.sessions || [], orders: data.orders || [], expenses: data.expenses || [], attendance: data.attendance || [], settings: data.settings });
}

export async function createOrder(order) {
  if (isDesktop()) { await desktopDb(); return invoke('create_order', { order }); }
  const state = browserRead();
  order.items.forEach((i) => {
    const p = state.products.find((x) => x.id === i.productId);
    if (!p || Number(p.stock) < i.quantity) throw new Error(`Stok tidak cukup untuk ${i.name}`);
    p.stock = Number(p.stock) - i.quantity;
  });
  state.orders = [order, ...(state.orders || [])];
  return browserWrite(state);
}

async function closeOrder(id, paid) {
  const at = new Date().toISOString();
  if (isDesktop()) { await desktopDb(); return invoke('close_order', { id, paid, at }); }
  const state = browserRead();
  const order = (state.orders || []).find((o) => o.id === id);
  if (!order) throw new Error('Pesanan sudah diproses');
  state.orders = state.orders.filter((o) => o.id !== id);
  if (paid) state.sales = [{ id, createdAt: at, cashier: order.cashier, paymentMethod: 'QRIS', subtotal: order.total, total: order.total, paid: order.total, change: 0, items: order.items }, ...state.sales];
  else order.items.forEach((i) => { const p = state.products.find((x) => x.id === i.productId); if (p) p.stock = Number(p.stock) + i.quantity; });
  return browserWrite(state);
}
export const payOrder = (id) => closeOrder(id, true);
export const cancelOrder = (id) => closeOrder(id, false);
