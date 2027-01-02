import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity, ArrowRight, Banknote, BarChart3, Bell, Check, CheckCircle2, ChevronDown,
  ChevronRight, CircleHelp, Clock3, CreditCard, Download, Eye, History as HistoryIcon,
  LayoutDashboard, LockKeyhole, LogOut, Menu, Minus, Package, Pencil, Plus, Printer,
  Search, Settings, ShoppingCart, Sparkles, Store, Trash2, TrendingDown, TrendingUp,
  UserRound, Users, Wallet, X, ReceiptText
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { authenticate, completeSale, exportStore, loadStore, removeProduct, saveProduct, saveSettings, saveUser, removeUser } from './lib/store';
import { rupiah, shortDate, dateTime } from './lib/format';
import { defaultSettings } from './lib/data';
import { generateDynamicQris, validateQris } from './lib/qris';
import QRCode from 'qrcode';
import Kas from './Kas';
import Pesanan from './Pesanan';
import { QuickCash, VoidSale, Restore } from './Toko';
import { profit } from './lib/profit';
import Absensi from './Absensi';
import { useScanner, Scanner, PhotoPicker, BarcodeField, CopyReceipt, newReceiptId, EditKasir } from './Extra';
import LoginFx from './LoginFx';
import { saveFile, isAndroid } from './lib/save';
import { exportExcel } from './lib/excel';

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'MENU UTAMA' },
  { id: 'pos', label: 'Kasir / Transaksi', icon: ShoppingCart },
  { id: 'products', label: 'Produk & Stok', icon: Package },
  { id: 'cash', label: 'Kas Harian', icon: Wallet },
  { id: 'attendance', label: 'Absensi', icon: Clock3 },
  { id: 'history', label: 'Riwayat Transaksi', icon: HistoryIcon, group: 'DATA & LAPORAN' },
  { id: 'reports', label: 'Laporan Penjualan', icon: BarChart3 },
  { id: 'settings', label: 'Pengaturan', icon: Settings, group: 'LAINNYA' }
];

const cx = (...classes) => classes.filter(Boolean).join(' ');
const newId = (prefix = 'ID') => `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

function Button({ children, variant = 'primary', size = 'md', className = '', icon: Icon, ...props }) {
  const styles = {
    primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost', danger: 'btn-danger', soft: 'btn-soft'
  };
  return <motion.button whileTap={{ scale: 0.965 }} whileHover={{ y: -1 }} transition={{ duration: 0.15 }} className={cx('btn', styles[variant], size === 'sm' && 'btn-sm', size === 'lg' && 'btn-lg', className)} {...props}>
    {Icon && <Icon size={size === 'sm' ? 15 : 17} strokeWidth={2.2} />}{children}
  </motion.button>;
}

function IconButton({ icon: Icon, label, className = '', ...props }) {
  return <motion.button whileTap={{ scale: .9 }} whileHover={{ y: -1 }} title={label} aria-label={label} className={cx('icon-btn', className)} {...props}><Icon size={17}/></motion.button>;
}

function Field({ label, children, hint, className = '' }) {
  return <label className={cx('field', className)}><span className="field-label">{label}</span>{children}{hint && <span className="field-hint">{hint}</span>}</label>;
}

function Input({ icon: Icon, className = '', ...props }) {
  return <div className={cx('input-wrap', className)}>{Icon && <Icon className="input-icon" size={17}/>}<input className="input" {...props}/></div>;
}

function Select({ children, ...props }) { return <select className="input select-input" {...props}>{children}</select>; }

function Modal({ title, subtitle, onClose, children, width = '560px' }) {
  return <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <motion.div className="modal-card" style={{ maxWidth: width }} initial={{ opacity: 0, y: 22, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .98 }} transition={{ type: 'spring', damping: 25, stiffness: 320 }}>
      <div className="modal-head"><div><h3>{title}</h3>{subtitle && <p>{subtitle}</p>}</div><IconButton icon={X} label="Tutup" onClick={onClose}/></div>
      {children}
    </motion.div>
  </motion.div>;
}

function Toast({ toast }) {
  return <AnimatePresence>{toast && <motion.div className={cx('toast', toast.type === 'error' && 'toast-error')} initial={{ opacity: 0, y: -12, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }}><CheckCircle2 size={18}/><span>{toast.message}</span></motion.div>}</AnimatePresence>;
}

function Login({ onLogin, busy, error }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  return <div className="login-shell">
    <div className="login-art"><LoginFx /><div className="login-brand"><div className="brand-mark"><Store size={22}/></div><div><strong>UsahaKita</strong><span>POINT OF SALE DESKTOP</span></div></div>
      <div className="login-art-copy"><span className="eyebrow light">OPERASIONAL TOKO, LEBIH RINGKAS</span><h1>Semua transaksi<br/><em>dalam kendali.</em></h1><p>Kelola penjualan, stok, dan laporan toko dari satu ruang kerja yang nyaman.</p>
        <div className="art-stat-row"><div className="art-stat"><strong>01</strong><span>Offline first</span></div><div className="art-stat"><strong>02</strong><span>Data lokal</span></div><div className="art-stat"><strong>03</strong><span>Siap dipakai</span></div></div>
      </div><div className="login-orbit orbit-one"/><div className="login-orbit orbit-two"/><div className="login-art-footer">USAHAKITA DESKTOP <span>•</span> SIMPLE RETAIL MANAGEMENT</div>
    </div>
    <div className="login-form-side"><motion.div className="login-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .45 }}>
      <div className="login-mobile-brand"><div className="brand-mark"><Store size={21}/></div><strong>UsahaKita</strong></div>
      <span className="eyebrow">SELAMAT DATANG KEMBALI</span><h2>Masuk ke akun toko</h2><p className="login-desc">Gunakan akun admin atau kasir untuk melanjutkan.</p>
      <form onSubmit={(e) => { e.preventDefault(); onLogin(username, password); }} className="login-fields">
        <Field label="Nama pengguna"><Input icon={UserRound} value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Contoh: admin" autoComplete="username" required/></Field>
        <Field label="Kata sandi"><div className="password-wrap"><Input icon={LockKeyhole} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Masukkan kata sandi" autoComplete="current-password" required/><button type="button" className="password-toggle" onClick={() => setShow(!show)}><Eye size={16}/></button></div></Field>
        {error && <div className="form-error">{error}</div>}
        <Button type="submit" size="lg" className="w-full login-submit" disabled={busy}>{busy ? <span className="loader"/> : <ArrowRight size={17}/>}Masuk ke Dashboard</Button>
      </form>
      <p className="login-legal">Data tersimpan secara lokal pada perangkat ini.</p>
    </motion.div></div>
  </div>;
}

function Sidebar({ page, setPage, user, onLogout, mobileOpen, setMobileOpen, storeName, onHelp }) {
  return <><AnimatePresence>{mobileOpen && <motion.div className="sidebar-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)}/>}</AnimatePresence>
    <aside className={cx('sidebar', mobileOpen && 'sidebar-open')}>
      <div className="sidebar-brand"><div className="brand-mark"><Store size={21}/></div><div className="brand-word"><strong>usahakita<span>.</span></strong><small>RETAIL WORKSPACE</small></div><button className="mobile-close" onClick={() => setMobileOpen(false)}><X size={18}/></button></div>
      <div className="store-switch"><div className="store-avatar"><Store size={17}/></div><div className="store-switch-copy"><strong>{storeName || 'Nama toko belum diatur'}</strong><span>Desktop Edition</span></div><ChevronDown size={15}/></div>
      <nav className="side-nav">{navItems.filter((item)=>user.role==='Admin'||['pos','history','attendance'].includes(item.id)).map((item) => item.id==='attendance'&&user.role==='Admin'?{...item,label:'Jam Kerja Kasir'}:item).map((item) => <div key={item.id}>{item.group && <div className="nav-group-label">{item.group}</div>}<button onClick={() => { setPage(item.id); setMobileOpen(false); }} className={cx('nav-item', page === item.id && 'nav-active')}><item.icon size={18} strokeWidth={2}/><span>{item.label}</span>{item.id === 'products' && <span className="nav-count">•</span>}</button></div>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><Sparkles size={16}/></div><strong>Butuh bantuan?</strong><p>Pelajari cara menggunakan UsahaKita.</p><button type="button" onClick={onHelp}>Lihat panduan <ArrowRight size={13}/></button></div>
        <div className="user-profile"><div className="user-avatar">{user.name?.slice(0,1).toUpperCase() || 'A'}</div><div className="user-copy"><strong>{user.name}</strong><span>{user.role}</span></div><button className="profile-logout" onClick={onLogout} title="Keluar"><LogOut size={17}/></button></div>
      </div>
    </aside></>;
}

function Topbar({ page, setMobileOpen, user, onExport }) {
  const current = navItems.find((n) => n.id === page);
  const descriptions = { dashboard: 'Ringkasan performa toko hari ini.', pos: 'Catat penjualan dengan cepat dan mudah.', products: 'Kelola katalog dan ketersediaan barang.', history: 'Telusuri transaksi yang sudah tersimpan.', reports: 'Pantau performa penjualan tokomu.', settings: 'Sesuaikan identitas dan operasional toko.' };
  return <header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={() => setMobileOpen(true)}><Menu size={21}/></button><div><div className="breadcrumb">WORKSPACE <ChevronRight size={12}/> <span>{current?.label || 'Dashboard'}</span></div><h1>{current?.label || 'Dashboard'}</h1><p>{descriptions[page]}</p></div></div>
    <div className="topbar-right"><div className="top-date"><span className="online-dot"/> <span>Mode Offline</span></div><button className="top-icon" title="Notifikasi"><Bell size={18}/><i/></button><div className="top-user"><div className="user-avatar small">{user.name?.slice(0,1).toUpperCase() || 'A'}</div><div><strong>{user.name}</strong><span>{user.role}</span></div></div></div>
  </header>;
}

function PageHeading({ eyebrow, title, desc, action }) {
  return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{desc && <p>{desc}</p>}</div>{action}</div>;
}

function StatCard({ title, value, change, icon: Icon, tone = 'green', caption }) {
  return <motion.div className="stat-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .32 }}><div className="stat-top"><span>{title}</span><div className={`stat-icon tone-${tone}`}><Icon size={18}/></div></div><div className="stat-value">{value}</div><div className="stat-foot">{change && <span className={cx('stat-change', change.startsWith('-') && 'negative')}><TrendingUp size={13}/>{change}</span>}<span>{caption}</span></div></motion.div>;
}

function Dashboard({ state, setPage }) {
  const today = new Date().toDateString();
  const todaySales = state.sales.filter((s) => new Date(s.createdAt).toDateString() === today);
  const revenue = todaySales.reduce((sum, s) => sum + Number(s.total), 0);
  const units = state.products.reduce((sum, p) => sum + Number(p.stock), 0);
  const low = state.products.filter((p) => Number(p.stock) <= Number(state.settings.lowStockThreshold || 5));
  const topProducts = useMemo(() => {
    const map = {};
    state.sales.forEach((s) => s.items.forEach((i) => { map[i.productId || i.name] = map[i.productId || i.name] || { name: i.name, quantity: 0, revenue: 0 }; map[i.productId || i.name].quantity += Number(i.quantity); map[i.productId || i.name].revenue += Number(i.price) * Number(i.quantity); }));
    return Object.values(map).sort((a,b) => b.quantity - a.quantity).slice(0,5);
  }, [state.sales]);
  const chart = useMemo(() => weekData(state.sales), [state.sales]);
  return <motion.div className="page-stack" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }}><div className="excel-bar"><Button variant="secondary" icon={Download} onClick={()=>exportExcel(state).catch(()=>window.dispatchEvent(new CustomEvent('export-error')))}>Ekspor Excel</Button></div>
    <div className="welcome-row"><div><h2>Selamat datang, {state.currentUser?.name?.split(' ')[0] || 'Admin'} 👋</h2><p>Berikut ringkasan aktivitas tokomu.</p></div><div className="today-pill"><Clock3 size={15}/>{new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date())}</div></div>
    <div className="stats-grid"><StatCard title="Penjualan hari ini" value={rupiah(revenue)} icon={Wallet} tone="green" change={todaySales.length ? `${todaySales.length} transaksi` : undefined} caption={todaySales.length ? 'Transaksi tersimpan' : 'Belum ada transaksi hari ini'}/><StatCard title="Laba kotor hari ini" value={rupiah(profit(todaySales).value)} icon={Wallet} tone="blue" caption={profit(todaySales).unknown?`${profit(todaySales).unknown} item tanpa harga beli`:'Dari harga beli produk'}/>
<StatCard title="Total transaksi" value={todaySales.length.toString()} icon={ReceiptText} tone="blue" caption="Transaksi hari ini"/><StatCard title="Produk tersedia" value={`${state.products.filter(p => p.available).length} item`} icon={Package} tone="amber" caption={`${units.toLocaleString('id-ID')} total stok`}/><StatCard title="Stok menipis" value={`${low.length} produk`} icon={TrendingDown} tone="rose" caption="Perlu segera dicek"/></div>
    <div className="dashboard-grid"><section className="panel chart-panel"><div className="panel-heading"><div><h3>Tren penjualan</h3><p>Performa pendapatan selama 7 hari terakhir</p></div><span className="period-label">7 hari terakhir <ChevronDown size={13}/></span></div><div className="chart-summary"><strong>{rupiah(chart.reduce((s,d)=>s+d.amount,0))}</strong><span><span className="chart-legend-dot"/> Total penjualan</span></div><div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{ top: 12, right: 4, left: -18, bottom: 0 }}><defs><linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#16a779" stopOpacity={.22}/><stop offset="100%" stopColor="#16a779" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#edf1ef" strokeDasharray="4 5" vertical={false}/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill:'#84918b',fontSize:11 }}/><YAxis axisLine={false} tickLine={false} tick={{ fill:'#84918b',fontSize:10 }} tickFormatter={(v)=>v===0?'0':`${Math.round(v/1000)}k`}/><Tooltip formatter={(v)=>rupiah(v)} contentStyle={{border:'1px solid #e5ece8',borderRadius:12,boxShadow:'0 12px 32px #19372a14'}}/><Area type="monotone" dataKey="amount" stroke="#14966d" strokeWidth={2.6} fill="url(#salesGradient)" activeDot={{r:5,strokeWidth:3,stroke:'#fff'}}/></AreaChart></ResponsiveContainer></div></section>
      <section className="panel top-products-panel"><div className="panel-heading"><div><h3>Produk terlaris</h3><p>Produk dengan jumlah penjualan tertinggi</p></div><button className="text-action" onClick={()=>setPage('reports')}>Lihat laporan <ArrowRight size={14}/></button></div>{topProducts.length ? <div className="top-products-list">{topProducts.map((p,i)=><div className="top-product-row" key={p.name}><div className="product-rank">{String(i+1).padStart(2,'0')}</div><div className="top-product-info"><strong>{p.name}</strong><span>{p.quantity} unit terjual</span></div><strong className="top-product-revenue">{rupiah(p.revenue)}</strong></div>)}</div> : <Empty icon={Package} title="Belum ada penjualan" text="Produk yang terjual akan muncul di sini."/>}</section>
    </div>
    <div className="dashboard-bottom"><section className="panel recent-panel"><div className="panel-heading"><div><h3>Transaksi terbaru</h3><p>Aktivitas penjualan terakhir di toko</p></div><button className="text-action" onClick={()=>setPage('history')}>Semua transaksi <ArrowRight size={14}/></button></div><SalesTable sales={state.sales.slice(0,5)} compact/></section><section className="panel stock-panel"><div className="panel-heading"><div><h3>Perhatian stok</h3><p>Produk yang perlu segera diisi ulang</p></div><button className="text-action" onClick={()=>setPage('products')}>Kelola stok <ArrowRight size={14}/></button></div>{low.length ? low.slice(0,4).map(p=><div className="stock-row" key={p.id}><div className="stock-product-icon"><Package size={17}/></div><div className="stock-info"><strong>{p.name}</strong><span>{p.category}</span></div><span className={cx('stock-number', Number(p.stock)===0 && 'stock-zero')}>{p.stock} {p.unit}</span></div>) : <Empty icon={CheckCircle2} title="Stok aman" text="Tidak ada produk yang menipis."/>}</section></div>
  </motion.div>;
}

function weekData(sales) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(); date.setDate(date.getDate() - (6 - index));
    const amount = sales.filter(s => new Date(s.createdAt).toDateString() === date.toDateString()).reduce((sum,s)=>sum+Number(s.total),0);
    return { label: new Intl.DateTimeFormat('id-ID',{weekday:'short'}).format(date), amount };
  });
}

function Empty({ icon: Icon, title, text, action }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={21}/></div><strong>{title}</strong><p>{text}</p>{action}</div>;
}

function ProductsPage({ state, onSave, onDelete, notify }) {
  const [query,setQuery] = useState(''); const [category,setCategory] = useState('Semua kategori'); const [modal,setModal] = useState(null); const [deleteTarget,setDeleteTarget] = useState(null);
  const categories = ['Semua kategori', ...new Set(state.products.map(p=>p.category))];
  const filtered = state.products.filter(p => (p.name.toLowerCase().includes(query.toLowerCase()) || p.id.toLowerCase().includes(query.toLowerCase())) && (category==='Semua kategori'||p.category===category));
  const blank = { id:'', name:'', category:'Sembako', unit:'Pcs', price:'', stock:'', available:true, allowFraction:false, wholesaleMin:'', wholesalePrice:'', description:'', photo:'', barcode:'' };
  async function submitProduct(product) { if(product.barcode&&state.products.some(x=>x.barcode===product.barcode&&x.id!==product.id)){notify('Barcode sudah dipakai produk lain.','error');return;} await onSave(product); setModal(null); notify(product.__editing ? 'Produk berhasil diperbarui.' : 'Produk berhasil ditambahkan.'); }
  return <motion.div className="page-stack" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}}>
    <PageHeading eyebrow="KATALOG TOKO" title="Produk & persediaan" desc="Atur produk, harga jual, dan ketersediaan stok." action={<Button icon={Plus} onClick={()=>setModal({...blank})}>Tambah produk</Button>}/>
    <div className="product-kpis"><div className="mini-kpi"><span>Total produk</span><strong>{state.products.length}</strong><Package size={18}/></div><div className="mini-kpi"><span>Produk aktif</span><strong>{state.products.filter(p=>p.available).length}</strong><CheckCircle2 size={18}/></div><div className="mini-kpi"><span>Stok menipis</span><strong>{state.products.filter(p=>p.stock<=Number(state.settings.lowStockThreshold||5)).length}</strong><TrendingDown size={18}/></div></div>
    <section className="panel table-panel"><div className="table-toolbar"><div><h3>Daftar produk</h3><p>{filtered.length} produk ditemukan</p></div><div className="toolbar-controls"><Input icon={Search} placeholder="Cari nama atau ID produk..." value={query} onChange={e=>setQuery(e.target.value)}/><Select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</Select><Button variant="secondary" icon={Download} onClick={()=>downloadCsv(state.products,'produk-usahakita.csv')}>Ekspor</Button></div></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>PRODUK</th><th>KATEGORI</th><th>HARGA JUAL</th><th>STOK</th><th>STATUS</th><th className="align-right">AKSI</th></tr></thead><tbody>{filtered.map((p,i)=><tr key={p.id}><td><div className="table-product"><div className="table-product-image">{p.photo ? <img src={p.photo} alt=""/> : <Package size={18}/>}</div><div><strong>{p.name}</strong><span>{p.id} · Satuan {p.unit}</span></div></div></td><td><span className="category-chip">{p.category}</span></td><td className="price-cell">{rupiah(p.price)}</td><td><span className={cx('stock-pill',p.stock<=Number(state.settings.lowStockThreshold||5)&&'stock-pill-low')}>{p.stock} {p.unit}</span></td><td><span className={cx('status-pill',p.available?'status-active':'status-off')}>{p.available?'Aktif':'Nonaktif'}</span></td><td><div className="table-actions"><IconButton icon={Pencil} label="Edit produk" onClick={()=>setModal({...p,__editing:true})}/><IconButton icon={Trash2} label="Hapus produk" className="icon-danger" onClick={()=>setDeleteTarget(p)}/></div></td></tr>)}</tbody></table></div>
      {!filtered.length && <Empty icon={Search} title="Produk tidak ditemukan" text="Coba kata kunci atau kategori yang berbeda."/>}
      <div className="table-footer"><span>Menampilkan {filtered.length} dari {state.products.length} produk</span><span>Data tersimpan lokal <span className="online-dot"/></span></div>
    </section>
    <AnimatePresence>{modal && <ProductModal product={modal} onClose={()=>setModal(null)} onSubmit={submitProduct}/>}</AnimatePresence>
    <AnimatePresence>{deleteTarget && <Modal title="Hapus produk?" subtitle={`Produk ${deleteTarget.name} akan dihapus dari katalog.`} onClose={()=>setDeleteTarget(null)} width="420px"><div className="confirm-body"><div className="confirm-icon danger"><Trash2 size={22}/></div><p>Tindakan ini tidak dapat dibatalkan. Riwayat transaksi lama tetap tersimpan.</p><div className="modal-actions"><Button variant="secondary" onClick={()=>setDeleteTarget(null)}>Batal</Button><Button variant="danger" icon={Trash2} onClick={async()=>{const id=deleteTarget.id;setDeleteTarget(null);try{await onDelete(id);notify('Produk berhasil dihapus.')}catch{notify('Produk gagal dihapus.','error')}}}>Hapus produk</Button></div></div></Modal>}</AnimatePresence>
  </motion.div>;
}

function ProductModal({ product, onClose, onSubmit }) {
  const [form,setForm] = useState({...product}); const [error,setError] = useState('');
  const set=(key,value)=>setForm(prev=>({...prev,[key]:value}));
  const submit=(e)=>{e.preventDefault(); if(!form.name.trim()||Number(form.price)<=0||form.stock===''){setError('Nama, harga, dan stok wajib diisi dengan benar.');return;} onSubmit({...form,id:form.id||newId('PRD'),price:Number(form.price),stock:Number(form.stock),wholesaleMin:Number(form.wholesaleMin||0),wholesalePrice:Number(form.wholesalePrice||0),__editing:product.__editing});};
  return <Modal title={product.__editing?'Edit produk':'Tambah produk baru'} subtitle="Lengkapi informasi agar produk siap dijual." onClose={onClose} width="640px"><form onSubmit={submit} className="modal-form">
    <div className="form-grid"><Field label="Nama produk"><Input value={form.name} onChange={e=>set('name',e.target.value)} placeholder="Contoh: Mi Instan Goreng" required/></Field><Field label="Kategori"><Select value={form.category} onChange={e=>set('category',e.target.value)}>{['Sembako','Makanan Ringan','Minuman','Kebutuhan Rumah','Lainnya'].map(v=><option key={v}>{v}</option>)}</Select></Field><Field label="Satuan"><Input value={form.unit} onChange={e=>set('unit',e.target.value)} placeholder="Pcs / Dus / Renteng" required/></Field><Field label="Harga jual (Rp)"><Input type="number" min="1" value={form.price} onChange={e=>set('price',e.target.value)} placeholder="17500" required/></Field><Field label="Harga beli (Rp, opsional)"><Input type="number" min="0" value={form.cost||''} onChange={e=>set('cost',e.target.value)} placeholder="Untuk hitung laba"/></Field><Field label="Stok awal"><Input type="number" min="0" step="0.01" value={form.stock} onChange={e=>set('stock',e.target.value)} placeholder="0" required/></Field><BarcodeField value={form.barcode} onChange={v=>set('barcode',v)}/></div>
    <div className="form-divider"><span>HARGA GROSIR & OPSI</span></div><div className="form-grid"><Field label="Minimal pembelian grosir"><Input type="number" min="0" value={form.wholesaleMin} onChange={e=>set('wholesaleMin',e.target.value)} placeholder="5"/></Field><Field label="Harga grosir (Rp)"><Input type="number" min="0" value={form.wholesalePrice} onChange={e=>set('wholesalePrice',e.target.value)} placeholder="16000"/></Field></div>
    <PhotoPicker value={form.photo} onChange={v=>set('photo',v)}/>
    <Field label="Deskripsi singkat"><textarea className="input textarea" value={form.description||''} onChange={e=>set('description',e.target.value)} placeholder="Keterangan produk..." rows="2"/></Field>
    <div className="check-row"><label><input type="checkbox" checked={Boolean(form.allowFraction)} onChange={e=>set('allowFraction',e.target.checked)}/> Bisa dijual pecahan</label><label><input type="checkbox" checked={Boolean(form.available)} onChange={e=>set('available',e.target.checked)}/> Produk aktif</label></div>
    {error&&<div className="form-error">{error}</div>}<div className="modal-actions"><Button type="button" variant="secondary" onClick={onClose}>Batal</Button><Button type="submit" icon={Check}>Simpan produk</Button></div>
  </form></Modal>;
}

function POSPage({ state, onCheckout, notify, user, onChange }) {
  const [query,setQuery]=useState(''); const [category,setCategory]=useState('Semua'); const [cart,setCart]=useState([]); const [paid,setPaid]=useState(''); const [method,setMethod]=useState('Tunai'); const [showSuccess,setShowSuccess]=useState(null); const [busy,setBusy]=useState(false); const [qrisPayload,setQrisPayload]=useState(''); const [qrisImage,setQrisImage]=useState(''); const [qrisError,setQrisError]=useState('');
  const categories=['Semua',...new Set(state.products.map(p=>p.category))];
  const filtered=state.products.filter(p=>p.available&&p.stock>0&&(p.name.toLowerCase().includes(query.toLowerCase())||p.id.toLowerCase().includes(query.toLowerCase()))&&(category==='Semua'||p.category===category));
  const count=cart.reduce((s,i)=>s+i.quantity,0);
  const subtotal=Math.round(cart.reduce((s,i)=>s+i.price*i.quantity,0));
  const total=subtotal;
  const change=Math.max(0,Number(paid||0)-total);
  useEffect(()=>{if(method==='QRIS')setPaid(String(total));},[total,method]);
  useEffect(()=>{if(method!=='QRIS')return;setPaid(String(total));if(qrisPayload){setQrisPayload('');setQrisImage('');notify('Total berubah, buat QR lagi.','error');}},[total]);
  async function makeQris(){try{const payload=generateDynamicQris(state.settings.qrisPayload,total);setQrisPayload(payload);setQrisImage(await QRCode.toDataURL(payload,{width:260,margin:2,errorCorrectionLevel:'M'}));setQrisError('');}catch(error){setQrisPayload('');setQrisImage('');setQrisError(error.message);}}
  const [scan,setScan]=useState(false);
  function addByCode(code){const p=state.products.find(x=>x.barcode===code);setQuery('');if(!p)return notify('Barcode '+code+' belum terdaftar.','error');if(!p.available||p.stock<=0)return notify(p.name+' tidak tersedia.','error');add(p);}
  useScanner(addByCode);
  function add(p){setCart(prev=>{const existing=prev.find(i=>i.productId===p.id);const step=p.allowFraction?0.5:1;if(existing){const next=Number((existing.quantity+step).toFixed(2));if(next>p.stock){notify('Jumlah melebihi stok tersedia.','error');return prev;}const unitPrice=p.wholesaleMin>0&&next>=p.wholesaleMin&&p.wholesalePrice>0?p.wholesalePrice:p.price;return prev.map(i=>i.productId===p.id?{...i,quantity:next,price:unitPrice}:i);}const initialQty=step;if(initialQty>p.stock){notify('Stok produk tidak mencukupi.','error');return prev;}const unitPrice=p.wholesaleMin>0&&initialQty>=p.wholesaleMin&&p.wholesalePrice>0?p.wholesalePrice:p.price;return [...prev,{productId:p.id,name:p.name,unit:p.unit,price:unitPrice,quantity:initialQty,stock:p.stock,allowFraction:p.allowFraction,wholesaleMin:p.wholesaleMin,wholesalePrice:p.wholesalePrice}];});}
  function changeQty(id,direction){setCart(prev=>prev.map(i=>{if(i.productId!==id)return i;const product=state.products.find(p=>p.id===id);const step=product?.allowFraction?0.5:1;const next=Math.max(0,Math.min(product?.stock??999,Number((i.quantity+(direction*step)).toFixed(2))));const price=i.wholesaleMin>0&&next>=i.wholesaleMin&&i.wholesalePrice>0?i.wholesalePrice:(product?.price??i.price);return {...i,quantity:next,price};}).filter(i=>i.quantity>0));}
  async function pay(){if(!cart.length)return;if(method==='QRIS'&&!qrisPayload){notify('Buat QRIS terlebih dahulu, lalu konfirmasi setelah pembayaran diterima.','error');return;}if(Number(paid)<total){notify('Uang diterima masih kurang dari total belanja.','error');return;}setBusy(true);try{const sale={id:newReceiptId([...state.sales,...(state.voided||[]),...(state.orders||[])]),createdAt:new Date().toISOString(),cashier:state.currentUser?.name||'Kasir',paymentMethod:method,subtotal:Number(subtotal),total:Number(total),paid:Number(paid),change:Number(change),items:cart.map(({stock,wholesaleMin,wholesalePrice,...i})=>({...i,price:Number(i.price),quantity:Number(i.quantity),cost:Number(i.cost)||0}))};await onCheckout(sale);setShowSuccess(sale);setCart([]);setPaid('');setQrisPayload('');setQrisImage('');}catch(e){console.error('completeSale failed',e);const detail=e?.message||e?.cause?.message||(typeof e==='string'?e:JSON.stringify(e));notify(`Transaksi gagal disimpan: ${detail||'error tidak diketahui'}`,'error');}finally{setBusy(false);}}
  return <motion.div className="page-stack pos-page" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}}>
    <div className="pos-toolbar"><div><span className="eyebrow">POINT OF SALE</span><h2>Mulai transaksi</h2><p>Pilih produk, masukkan ke keranjang, lalu selesaikan pembayaran.</p></div><div className="pos-top-actions"><div className="pos-info"><div className="pos-info-icon"><UserRound size={16}/></div><div><span>Kasir bertugas</span><strong>{state.currentUser?.name||'Admin'}</strong></div></div><div className="pos-info"><div className="pos-info-icon pale"><Clock3 size={16}/></div><div><span>Waktu transaksi</span><strong>{new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit'}).format(new Date())}</strong></div></div></div></div>
    <div className="pos-layout"><section className="panel pos-catalog"><div className="catalog-head"><div><h3>Pilih produk</h3><p>{filtered.length} produk tersedia</p></div><Input icon={Search} placeholder="Cari nama produk..." value={query} onChange={e=>setQuery(e.target.value)}/><Button variant="secondary" onClick={()=>setScan(true)}>Scan</Button>{scan&&<Scanner onClose={()=>setScan(false)} onCode={c=>{setScan(false);addByCode(c);}}/>}</div><div className="category-tabs">{categories.map(c=><button key={c} className={cx('category-tab',category===c&&'category-tab-active')} onClick={()=>setCategory(c)}>{c}</button>)}</div>
      <div className="pos-product-grid">{filtered.map(p=><motion.button key={p.id} className="pos-product-card" whileHover={{y:-3,boxShadow:'0 12px 24px rgba(19,48,38,.08)'}} whileTap={{scale:.98}} onClick={()=>add(p)}><div className="pos-product-visual">{p.photo?<img src={p.photo} alt=""/>:<div className="product-emoji"><Package size={22}/></div>}<span className="add-product"><Plus size={17}/></span></div><div className="pos-product-meta"><strong>{p.name}</strong><span>{p.category} · {p.unit}</span><div><b>{rupiah(p.price)}</b>{p.wholesaleMin>0&&<small>Grosir tersedia</small>}</div></div></motion.button>)}</div>
      {!filtered.length&&<Empty icon={Search} title="Produk tidak tersedia" text="Ubah pencarian atau pilih kategori lain."/>}
    </section>
    <section className="panel cart-panel"><div className="cart-heading"><div><h3>Keranjang belanja</h3><p>{count} item dipilih</p></div><div className="cart-count">{count}</div></div>
      <div className="cart-items">{cart.length?cart.map(item=><motion.div layout key={item.productId} className="cart-item"><div className="cart-item-main"><strong>{item.name}</strong><span>{rupiah(item.price)} / {item.unit}</span><div className="qty-control"><button onClick={()=>changeQty(item.productId,-1)}><Minus size={13}/></button><b>{item.quantity}</b><button onClick={()=>changeQty(item.productId,1)}><Plus size={13}/></button></div></div><div className="cart-item-side"><strong>{rupiah(item.price*item.quantity)}</strong><button className="remove-cart" onClick={()=>setCart(prev=>prev.filter(i=>i.productId!==item.productId))}><Trash2 size={14}/></button></div></motion.div>):<Empty icon={ShoppingCart} title="Keranjang masih kosong" text="Pilih produk di sebelah kiri untuk memulai transaksi."/>}</div>
      <div className="cart-checkout"><div className="cart-subtotal"><span>Subtotal</span><strong>{rupiah(subtotal)}</strong></div><div className="cart-total"><span>Total pembayaran</span><strong>{rupiah(total)}</strong></div><div className="payment-methods"><button className={cx(method==='Tunai'&&'method-active')} onClick={()=>{setMethod('Tunai');setPaid('');setQrisPayload('')}}><Banknote size={16}/>Tunai</button><button className={cx(method==='QRIS'&&'method-active')} onClick={()=>{setMethod('QRIS');setPaid(String(total));setQrisPayload('');setQrisError('')}}><CreditCard size={16}/>QRIS</button></div>{method==='QRIS'&&<div className="qris-box"><strong>QRIS LOCAL MODE</strong><p>Nominal: {rupiah(total)}. Periksa pembayaran secara manual.</p><Button type="button" variant="secondary" onClick={makeQris}>Buat payload nominal</Button>{qrisError&&<p className="form-error">{qrisError}</p>}{qrisPayload&&<><img className="qris-image" src={qrisImage} alt="QRIS pembayaran"/><p className="qris-pending">Status: MENUNGGU KONFIRMASI MANUAL</p><Button type="button" onClick={pay} disabled={busy}>Sudah dibayar — Konfirmasi transaksi</Button><Button type="button" variant="danger" onClick={() => { setQrisPayload(''); setQrisImage(''); setQrisError(''); notify('Pembayaran QRIS dibatalkan.', 'error'); }}>Batalkan QRIS</Button><details><summary>Lihat payload</summary><textarea className="input textarea" readOnly value={qrisPayload} aria-label="Payload QRIS dinamis"/></details></>}</div>}{method==='Tunai'&&<QuickCash total={total} onPick={setPaid} disabled={!cart.length}/>}<Field label="Uang diterima (Rp)"><Input type="number" min="0" value={paid} onChange={e=>setPaid(e.target.value)} placeholder="Masukkan nominal pembayaran" disabled={method==='QRIS'||!cart.length}/></Field><div className="change-row"><span>{Number(paid)<total?'Kurang':'Kembalian'}</span><strong>{rupiah(Math.abs(Number(paid||0)-total))}</strong></div>{method==='Tunai'&&<Button type="button" size="lg" className="w-full" icon={Check} onClick={pay} disabled={busy||!cart.length||Number(paid)<total}>Selesaikan transaksi</Button>}<Pesanan state={state} user={user} cart={cart} total={total} notify={notify} onChange={onChange} onCreated={()=>{setCart([]);setPaid('');setQrisPayload('');setQrisImage('');}}/>
        </div>
    </section></div>
    {showSuccess&&<Receipt sale={showSuccess} settings={state.settings}/>}
    <AnimatePresence>{showSuccess&&<Modal title="Transaksi berhasil!" subtitle="Pembayaran telah tersimpan di riwayat transaksi." onClose={()=>setShowSuccess(null)} width="440px"><div className="success-body"><motion.div className="success-check" initial={{scale:0,rotate:-30}} animate={{scale:1,rotate:0}} transition={{type:'spring',stiffness:240,damping:12}}><Check size={32}/></motion.div><span className="eyebrow">TOTAL PEMBAYARAN</span><h2>{rupiah(showSuccess.total)}</h2><div className="success-detail"><div><span>No. transaksi</span><strong>{showSuccess.id}</strong></div><div><span>Metode pembayaran</span><strong>{showSuccess.paymentMethod}</strong></div><div><span>Uang diterima</span><strong>{rupiah(showSuccess.paid)}</strong></div><div><span>Kembalian</span><strong>{rupiah(showSuccess.change)}</strong></div></div><div className="modal-actions">{!isAndroid&&<Button variant="secondary" icon={Printer} onClick={()=>window.print()}>Cetak struk</Button>}<CopyReceipt sale={showSuccess} settings={state.settings}/><Button onClick={()=>setShowSuccess(null)}>Transaksi baru</Button></div></div></Modal>}</AnimatePresence>
  </motion.div>;
}

function Receipt({ sale, settings }) {
  const row = (a, b) => <div className="r-row"><span>{a}</span><span>{b}</span></div>;
  return createPortal(<div id="receipt">
    <div className="r-head"><b>{settings.storeName}</b><div>{settings.address}</div><div>{settings.phone}</div></div>
    <hr/>{row(sale.id, '')}{row(dateTime(sale.createdAt), sale.cashier)}<hr/>
    {sale.items.map((i, n) => <div key={n}><div>{i.name}</div>{row(`${i.quantity} ${i.unit} x ${rupiah(i.price)}`, rupiah(Math.round(i.price * i.quantity)))}</div>)}
    <hr/><b>{row('TOTAL', rupiah(sale.total))}</b>{row(sale.paymentMethod, rupiah(sale.paid))}{row('Kembali', rupiah(sale.change))}<hr/>
    <div className="r-head">{settings.receiptFooter}</div>
  </div>, document.body);
}

function SalesTable({ sales, compact=false, onSelect }) {
  if (!sales.length) return <Empty icon={ReceiptText} title="Belum ada transaksi" text="Transaksi yang selesai akan muncul di daftar ini."/>;
  return <div className="table-scroll"><table className="data-table sales-table"><thead><tr><th>NO. TRANSAKSI</th><th>WAKTU</th>{!compact&&<th>KASIR</th>}<th>PEMBAYARAN</th><th>TOTAL</th>{!compact&&<th>STATUS</th>}</tr></thead><tbody>{sales.map(s=><tr key={s.id} onClick={()=>onSelect?.(s)} className={onSelect?'clickable-row':''}><td><strong className="invoice-number">{s.id}</strong><span className="sub-cell">{s.items.length} produk</span></td><td>{dateTime(s.createdAt)}</td>{!compact&&<td>{s.cashier}</td>}<td><span className="payment-chip">{s.paymentMethod}</span></td><td className="price-cell">{rupiah(s.total)}</td>{!compact&&<td><span className="status-pill status-active">Selesai</span></td>}</tr>)}</tbody></table></div>;
}

function HistoryPage({ state, user, onChange, notify }) {
  const [query,setQuery]=useState(''); const [method,setMethod]=useState('Semua metode'); const [selected,setSelected]=useState(null);
  const filtered=state.sales.filter(s=>(s.id.toLowerCase().includes(query.toLowerCase())||s.cashier.toLowerCase().includes(query.toLowerCase()))&&(method==='Semua metode'||s.paymentMethod===method));
  return <motion.div className="page-stack" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}}><PageHeading eyebrow="ARSIP PENJUALAN" title="Riwayat transaksi" desc="Semua transaksi yang sudah diselesaikan dan tersimpan." action={<Button variant="secondary" icon={Download} onClick={()=>downloadCsv(state.sales,'riwayat-transaksi.csv')}>Ekspor data</Button>}/><div className="history-stats"><div className="history-stat"><span>Total transaksi</span><strong>{state.sales.length}</strong></div><div className="history-stat"><span>Total pendapatan</span><strong>{rupiah(state.sales.reduce((s,v)=>s+v.total,0))}</strong></div><div className="history-stat"><span>Metode tunai</span><strong>{state.sales.filter(s=>s.paymentMethod==='Tunai').length} transaksi</strong></div></div><section className="panel table-panel"><div className="table-toolbar"><div><h3>Semua transaksi</h3><p>{filtered.length} transaksi ditemukan</p></div><div className="toolbar-controls"><Input icon={Search} placeholder="Cari nomor transaksi / kasir..." value={query} onChange={e=>setQuery(e.target.value)}/><Select value={method} onChange={e=>setMethod(e.target.value)}><option>Semua metode</option><option>Tunai</option><option>QRIS</option></Select></div></div><SalesTable sales={filtered} onSelect={setSelected}/>{user.role==='Admin'&&(state.voided||[]).length>0&&<><h3>Dibatalkan</h3><SalesTable sales={state.voided} onSelect={setSelected}/></>}<div className="table-footer"><span>Menampilkan {filtered.length} transaksi</span><span>Riwayat tersimpan lokal</span></div></section>{selected&&<Receipt sale={selected} settings={state.settings}/>}<AnimatePresence>{selected&&<Modal title="Detail transaksi" subtitle={selected.id} onClose={()=>setSelected(null)} width="500px"><div className="receipt-detail"><div className="receipt-meta"><span>{dateTime(selected.createdAt)}</span><span>Kasir: {selected.cashier}</span></div>{selected.items.map((i,idx)=><div className="receipt-line" key={idx}><div><strong>{i.name}</strong><span>{i.quantity} × {rupiah(i.price)}</span></div><b>{rupiah(i.quantity*i.price)}</b></div>)}<div className="receipt-total"><span>Total</span><strong>{rupiah(selected.total)}</strong></div><div className="receipt-line"><span>Metode pembayaran</span><b>{selected.paymentMethod}</b></div><div className="receipt-line"><span>Uang diterima</span><b>{rupiah(selected.paid)}</b></div><div className="receipt-line"><span>Kembalian</span><b>{rupiah(selected.change)}</b></div>{!isAndroid&&<Button variant="secondary" className="w-full" icon={Printer} onClick={()=>window.print()}>Cetak struk</Button>}<CopyReceipt sale={selected} settings={state.settings}/><VoidSale key={selected.id} sale={selected} user={user} notify={notify} onDone={async()=>{setSelected(null);await onChange();}}/></div></Modal>}</AnimatePresence></motion.div>;
}

function ReportsPage({ state }) {
  const chart=weekData(state.sales); const total=chart.reduce((s,d)=>s+d.amount,0); const units=state.sales.reduce((sum,s)=>sum+s.items.reduce((n,i)=>n+i.quantity,0),0);
  const products={};state.sales.forEach(s=>s.items.forEach(i=>{products[i.name]=products[i.name]||{name:i.name,qty:0,revenue:0};products[i.name].qty+=i.quantity;products[i.name].revenue+=i.price*i.quantity;}));
  const top=Object.values(products).sort((a,b)=>b.qty-a.qty).slice(0,6);
  return <motion.div className="page-stack" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}}><PageHeading eyebrow="ANALITIK TOKO" title="Laporan penjualan" desc="Pantau pendapatan, volume transaksi, dan produk terlaris." action={<Button variant="secondary" icon={Download} onClick={()=>downloadCsv(state.sales,'laporan-penjualan.csv')}>Unduh laporan</Button>}/><div className="stats-grid report-stats"><StatCard title="Pendapatan 7 hari" value={rupiah(total)} icon={Wallet} tone="green" caption="Akumulasi 7 hari terakhir"/><StatCard title="Transaksi tersimpan" value={state.sales.length} icon={ReceiptText} tone="blue" caption="Semua periode"/><StatCard title="Produk terjual" value={`${units} unit`} icon={Package} tone="amber" caption="Akumulasi item"/><StatCard title="Rata-rata transaksi" value={rupiah(state.sales.length?state.sales.reduce((s,v)=>s+v.total,0)/state.sales.length:0)} icon={Activity} tone="rose" caption="Rata-rata nilai belanja"/></div><div className="report-grid"><section className="panel report-chart"><div className="panel-heading"><div><h3>Omzet harian</h3><p>Perbandingan omzet setiap hari selama seminggu</p></div><span className="period-label">7 hari terakhir <ChevronDown size={13}/></span></div><div className="report-chart-area"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} margin={{top:16,right:8,left:-12,bottom:0}}><CartesianGrid stroke="#edf1ef" strokeDasharray="4 5" vertical={false}/><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{fill:'#84918b',fontSize:12}}/><YAxis axisLine={false} tickLine={false} tick={{fill:'#84918b',fontSize:10}} tickFormatter={v=>`${Math.round(v/1000)}k`}/><Tooltip formatter={v=>rupiah(v)} contentStyle={{border:'1px solid #e5ece8',borderRadius:12}}/><Bar dataKey="amount" fill="#14966d" radius={[7,7,0,0]} maxBarSize={48}/></BarChart></ResponsiveContainer></div></section><section className="panel report-top"><div className="panel-heading"><div><h3>Produk terlaris</h3><p>Berdasarkan jumlah unit terjual</p></div></div>{top.length?top.map((p,i)=><div className="report-product-row" key={p.name}><span className="report-rank">{i+1}</span><div className="report-product-copy"><strong>{p.name}</strong><span>{p.qty} unit terjual</span></div><b>{rupiah(p.revenue)}</b></div>):<Empty icon={BarChart3} title="Belum ada data" text="Data produk akan tampil setelah transaksi."/>}</section></div><section className="panel report-note"><div className="note-icon"><CircleHelp size={18}/></div><div><strong>Tentang laporan ini</strong><p>Laporan dihitung dari transaksi yang tersimpan di perangkat ini. Data pada aplikasi demo dapat diekspor sebagai CSV untuk pengolahan lebih lanjut.</p></div></section></motion.div>;
}

function SettingsPage({ state, onSaveSettings, onUserSaved, notify, onExport }) {
  const [form,setForm]=useState({...defaultSettings,...state.settings}); const [saved,setSaved]=useState(false); const [userForm,setUserForm]=useState({username:'',name:'',role:'Kasir',password:''}); const [passwordForm,setPasswordForm]=useState({current:'',next:'',confirm:''});
  useEffect(()=>setForm({...defaultSettings,...state.settings}),[state.settings]);
  async function submit(e){e.preventDefault();try{if(form.qrisPayload)validateQris(form.qrisPayload);await onSaveSettings(form);setSaved(true);notify('Pengaturan toko berhasil disimpan.');setTimeout(()=>setSaved(false),1800);}catch(error){notify('QRIS tidak valid: '+error.message,'error');}} 
  const [userToDelete,setUserToDelete]=useState(null);
  async function deleteUser(){try{await removeUser(userToDelete.id);await onUserSaved();setUserToDelete(null);notify('Akun kasir berhasil dihapus.');}catch(error){console.error(error);notify('Gagal menghapus akun.','error');}}
  async function addUser(e){e.preventDefault();if(!userForm.username||!userForm.name||!userForm.password)return;try{await saveUser({...userForm,id:newId('USR')});await onUserSaved();setUserForm({username:'',name:'',role:'Kasir',password:''});notify('Akun pengguna berhasil ditambahkan.');}catch(error){notify('Username sudah digunakan atau data tidak valid.','error');}}
  async function changePassword(e){e.preventDefault();if(passwordForm.next.length<6){notify('Kata sandi baru minimal 6 karakter.','error');return;}if(passwordForm.next!==passwordForm.confirm){notify('Konfirmasi kata sandi tidak sama.','error');return;}const verified=await authenticate(state.currentUser.username,passwordForm.current);if(!verified){notify('Kata sandi saat ini tidak sesuai.','error');return;}try{await saveUser({...state.currentUser,password:passwordForm.next});await onUserSaved();setPasswordForm({current:'',next:'',confirm:''});notify('Kata sandi berhasil diperbarui.');}catch(error){notify('Gagal memperbarui kata sandi.','error');}}
  return <motion.div className="page-stack" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}}><PageHeading eyebrow="KONFIGURASI" title="Pengaturan toko" desc="Atur informasi toko, ambang stok, dan data pengguna." action={<Button variant="secondary" icon={Download} onClick={onExport}>Cadangkan data</Button>}/><div className="settings-grid"><form className="panel settings-panel" onSubmit={submit}><div className="panel-heading"><div><h3>Informasi toko</h3><p>Informasi yang digunakan pada struk dan laporan.</p></div><div className="settings-heading-icon"><Store size={18}/></div></div><div className="settings-fields"><Field label="Nama toko"><Input value={form.storeName} onChange={e=>setForm({...form,storeName:e.target.value})} required/></Field><Field label="Alamat toko"><Input value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></Field><Field label="Nomor telepon"><Input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></Field><Field label="Pesan footer struk"><textarea className="input textarea" rows="3" value={form.receiptFooter} onChange={e=>setForm({...form,receiptFooter:e.target.value})}/></Field><Field label="Payload QRIS statis"><textarea className="input textarea" rows="4" value={form.qrisPayload||''} onChange={e=>setForm({...form,qrisPayload:e.target.value})} placeholder="Tempel payload QRIS merchant"/><span className="field-hint">Simpan hanya setelah payload valid dan CRC cocok.</span></Field><Field label="Batas peringatan stok menipis"><Input type="number" min="0" value={form.lowStockThreshold} onChange={e=>setForm({...form,lowStockThreshold:e.target.value})} hint="Produk dengan stok sama dengan atau di bawah angka ini akan ditandai."/></Field></div><div className="settings-footer"><span className="saved-state">{saved&&<><CheckCircle2 size={15}/> Tersimpan</>}</span><Button type="submit" icon={Check}>Simpan pengaturan</Button></div></form><div className="settings-side"><section className="panel settings-panel"><div className="panel-heading"><div><h3>Pengguna aplikasi</h3><p>Akun yang bisa masuk ke aplikasi.</p></div><div className="settings-heading-icon"><Users size={18}/></div></div><div className="user-list">{state.users.map(u=><div className="settings-user" key={u.id}><div className="user-avatar">{u.name.slice(0,1).toUpperCase()}</div><div><strong>{u.name}</strong><span>@{u.username} · {u.role}</span></div><span className="status-pill status-active">Aktif</span>{u.role==='Kasir'&&<EditKasir account={u} users={state.users} onSaved={onUserSaved} notify={notify}/>}{u.role==='Kasir'&&u.id!==state.currentUser?.id&&<Button variant="danger" size="sm" type="button" onClick={()=>setUserToDelete(u)}>Hapus</Button>}</div>)}</div><form className="add-user-form" onSubmit={addUser}><div className="form-divider"><span>TAMBAH PENGGUNA</span></div><Field label="Nama lengkap"><Input value={userForm.name} onChange={e=>setUserForm({...userForm,name:e.target.value})} placeholder="Nama kasir" required/></Field><div className="form-grid"><Field label="Username"><Input value={userForm.username} onChange={e=>setUserForm({...userForm,username:e.target.value})} placeholder="kasir02" required/></Field><Field label="Role"><Select value={userForm.role} onChange={e=>setUserForm({...userForm,role:e.target.value})}><option>Kasir</option><option>Admin</option></Select></Field></div><Field label="Kata sandi"><Input type="password" value={userForm.password} onChange={e=>setUserForm({...userForm,password:e.target.value})} placeholder="Minimal 6 karakter" minLength="6" required/></Field><Button type="submit" variant="secondary" icon={Plus} className="w-full">Tambah pengguna</Button></form></section><section className="panel settings-panel"><div className="panel-heading"><div><h3>Keamanan akun aktif</h3><p>Perbarui kata sandi akun yang sedang digunakan.</p></div><div className="settings-heading-icon"><LockKeyhole size={18}/></div></div><form className="add-user-form" onSubmit={changePassword}><Field label="Kata sandi saat ini"><Input type="password" value={passwordForm.current} onChange={e=>setPasswordForm({...passwordForm,current:e.target.value})} required/></Field><Field label="Kata sandi baru"><Input type="password" minLength="6" value={passwordForm.next} onChange={e=>setPasswordForm({...passwordForm,next:e.target.value})} required/></Field><Field label="Ulangi kata sandi baru"><Input type="password" minLength="6" value={passwordForm.confirm} onChange={e=>setPasswordForm({...passwordForm,confirm:e.target.value})} required/></Field><Button type="submit" variant="secondary" icon={LockKeyhole} className="w-full">Perbarui kata sandi</Button></form></section><section className="panel data-backup-card"><div className="backup-icon"><Download size={19}/></div><div><strong>Backup & pemulihan</strong><p>Simpan salinan data produk, transaksi, dan pengaturan ke file JSON.</p></div><Button variant="secondary" size="sm" onClick={onExport}>Ekspor backup</Button></section></div></div><AnimatePresence>{userToDelete&&<Modal title="Hapus akun kasir?" subtitle={`Akun @${userToDelete.username} tidak bisa masuk lagi. Riwayat transaksi tetap ada.`} onClose={()=>setUserToDelete(null)} width="420px"><div className="settings-footer"><Button variant="secondary" type="button" onClick={()=>setUserToDelete(null)}>Batal</Button><Button variant="danger" type="button" onClick={deleteUser}>Ya, hapus</Button></div></Modal>}</AnimatePresence></motion.div>;
}

function downloadCsv(rows, filename) {
  const data = Array.isArray(rows) && rows[0]?.createdAt !== undefined ? rows.map(s=>({id:s.id,tanggal:s.createdAt,kasir:s.cashier,metode:s.paymentMethod,total:s.total,produk:s.items.map(i=>`${i.name} (${i.quantity})`).join('; ')})) : rows.map(p=>({id:p.id,nama:p.name,kategori:p.category,satuan:p.unit,harga:p.price,stok:p.stock,status:p.available?'Aktif':'Nonaktif'}));
  if(!data.length)return;
  const headers=Object.keys(data[0]);const quote=v=>`"${String(v??'').replaceAll('"','""')}"`;
  const csv='\uFEFF'+[headers.map(quote).join(','),...data.map(r=>headers.map(h=>quote(r[h])).join(','))].join('\n');
  saveFile(filename,csv);
}

export default function App() {
  const [state,setState]=useState({products:[],sales:[],users:[],settings:defaultSettings,currentUser:null});
  const [ready,setReady]=useState(false); const [user,setUser]=useState(null); const [page,setPage]=useState('dashboard'); const [mobileOpen,setMobileOpen]=useState(false); const [loginBusy,setLoginBusy]=useState(false); const [loginError,setLoginError]=useState(''); const [toast,setToast]=useState(null); const [showGuide,setShowGuide]=useState(false);
  useEffect(()=>{loadStore().then(data=>{setState({...data,currentUser:null});setReady(true);}).catch(e=>{console.error(e);setReady(true);notify('Database tidak dapat dibuka. Periksa konfigurasi aplikasi.','error');});},[]);
  useEffect(()=>{const f=()=>notify('Ekspor gagal.','error');window.addEventListener('export-error',f);const g=()=>notify('Foto tidak bisa dibaca.','error');window.addEventListener('photo-error',g);return()=>{window.removeEventListener('export-error',f);window.removeEventListener('photo-error',g);}},[]);
  function notify(message,type='success'){setToast({message,type});window.clearTimeout(window.__ruangToast);window.__ruangToast=window.setTimeout(()=>setToast(null),2800);}
  async function handleLogin(username,password){setLoginBusy(true);setLoginError('');try{const found=await authenticate(username,password);if(!found){setLoginError('Nama pengguna atau kata sandi tidak sesuai.');return;}setUser(found);setState(prev=>({...prev,currentUser:found}));setPage(found.role==='Kasir'?'pos':'dashboard');if(['admin123','kasir123'].includes(password))notify('Segera ganti kata sandi bawaan di Pengaturan.','error');}catch(e){setLoginError('Gagal masuk. Pastikan database dapat diakses.');}finally{setLoginBusy(false);}}
  function logout(){setUser(null);setPage('dashboard');notify('Kamu telah keluar dari aplikasi.');}
  async function refresh(){const data=await loadStore();setState(prev=>({...data,currentUser:prev.currentUser}));}
  async function handleSaveProduct(product){await saveProduct(product);await refresh();}
  async function handleDeleteProduct(id){await removeProduct(id);await refresh();}
  async function handleCheckout(sale){await completeSale(sale);await refresh();}
  async function handleSettings(settings){await saveSettings(settings);await refresh();}
  if(!ready)return <div className="app-loading"><div className="loading-brand"><Store size={24}/></div><span>Menyiapkan UsahaKita...</span><div className="loading-line"/></div>;
  if(!user)return <><Login onLogin={handleLogin} busy={loginBusy} error={loginError}/><Toast toast={toast}/></>;
  const pages={dashboard:<Dashboard state={state} setPage={setPage}/>,pos:<POSPage state={state} onCheckout={handleCheckout} notify={notify} user={user} onChange={refresh}/>,products:<ProductsPage state={state} onSave={handleSaveProduct} onDelete={handleDeleteProduct} notify={notify}/>,cash:<Kas state={state} user={user} onChange={refresh} notify={notify}/>,attendance:<Absensi state={state} user={user} onChange={refresh} notify={notify} onSaveSettings={handleSettings}/>,history:<HistoryPage state={state} user={user} onChange={refresh} notify={notify}/>,reports:<ReportsPage state={state}/>,settings:<><SettingsPage state={state} onSaveSettings={handleSettings} onUserSaved={refresh} notify={notify} onExport={()=>exportStore(state)}/><Restore state={state} onDone={refresh} notify={notify}/></>};
  return <div className="app-shell"><Sidebar page={page} setPage={setPage} user={user} onLogout={logout} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} storeName={state.settings.storeName} onHelp={()=>{setShowGuide(true);setMobileOpen(false);}}/><main className="main-shell"><Topbar page={page} setMobileOpen={setMobileOpen} user={user} onExport={()=>exportStore(state)}/><div className="page-content"><AnimatePresence mode="wait">{pages[page]&&<motion.div key={page} className="page-frame" initial={{opacity:0,y:7}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-5}} transition={{duration:.18}}>{pages[page]}</motion.div>}</AnimatePresence></div><footer className="app-footer"><span>© {new Date().getFullYear()} UsahaKita Desktop</span><span><span className="online-dot"/> Database lokal aktif</span></footer></main><Toast toast={toast}/><AnimatePresence>{showGuide&&<Modal title="Panduan UsahaKita" subtitle="Langkah singkat untuk mulai bekerja." onClose={()=>setShowGuide(false)} width="520px"><div className="confirm-body"><div className="confirm-icon"><CircleHelp size={22}/></div><p><strong>1. Dashboard</strong><br/>Pantau ringkasan penjualan dan stok.<br/><strong>2. Kasir / Transaksi</strong><br/>Pilih produk, buat QRIS atau pilih tunai, lalu selesaikan pembayaran.<br/><strong>3. Produk & Stok</strong><br/>Tambah produk, atur harga, dan pantau persediaan.<br/><strong>4. Pengaturan</strong><br/>Atur identitas toko, QRIS, dan cadangan data.</p><div className="modal-actions"><Button onClick={()=>setShowGuide(false)}>Mengerti</Button></div></div></Modal>}</AnimatePresence></div>;
}
