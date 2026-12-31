export const seedProducts = [
  { id: 'P001', name: 'Chitato Lite', category: 'Makanan Ringan', unit: 'Renteng', price: 17500, stock: 42, available: true, allowFraction: false, wholesaleMin: 5, wholesalePrice: 16000, description: 'Keripik kentang rasa original.' },
  { id: 'P002', name: 'ABC Kopi Susu', category: 'Minuman', unit: 'Renteng', price: 17500, stock: 28, available: true, allowFraction: false, wholesaleMin: 5, wholesalePrice: 16000, description: 'Kopi susu siap minum.' },
  { id: 'P003', name: 'Adem Sari Kaleng', category: 'Minuman', unit: 'Kaleng', price: 7000, stock: 36, available: true, allowFraction: false, wholesaleMin: 6, wholesalePrice: 6500, description: 'Minuman penyegar.' },
  { id: 'P004', name: 'Nabati Ahh', category: 'Makanan Ringan', unit: 'Dus', price: 9000, stock: 3, available: true, allowFraction: false, wholesaleMin: 5, wholesalePrice: 8200, description: 'Wafer cokelat.' },
  { id: 'P005', name: 'ABC Gula Aren', category: 'Minuman', unit: 'Renteng', price: 18000, stock: 19, available: true, allowFraction: false, wholesaleMin: 5, wholesalePrice: 16500, description: 'Kopi gula aren.' },
  { id: 'P006', name: 'ABC Klepon', category: 'Minuman', unit: 'Renteng', price: 21000, stock: 16, available: true, allowFraction: false, wholesaleMin: 5, wholesalePrice: 19500, description: 'Minuman rasa klepon.' },
  { id: 'P007', name: 'AMH Jahe Merah', category: 'Minuman', unit: 'Renteng', price: 9000, stock: 24, available: true, allowFraction: false, wholesaleMin: 5, wholesalePrice: 8000, description: 'Minuman jahe merah.' },
  { id: 'P008', name: 'Amex 2000', category: 'Makanan Ringan', unit: 'Renteng', price: 9000, stock: 31, available: true, allowFraction: false, wholesaleMin: 5, wholesalePrice: 8000, description: 'Snack kemasan.' },
  { id: 'P009', name: 'Adem Sari', category: 'Minuman', unit: 'Renteng', price: 53000, stock: 12, available: true, allowFraction: false, wholesaleMin: 3, wholesalePrice: 50000, description: 'Paket minuman Adem Sari.' },
  { id: 'P010', name: 'Air Mineral 600ml', category: 'Minuman', unit: 'Botol', price: 4000, stock: 2, available: true, allowFraction: false, wholesaleMin: 12, wholesalePrice: 3500, description: 'Air mineral botol.' },
  { id: 'P011', name: 'Mi Instan Goreng', category: 'Sembako', unit: 'Pcs', price: 3500, stock: 55, available: true, allowFraction: false, wholesaleMin: 10, wholesalePrice: 3200, description: 'Mi instan goreng.' },
  { id: 'P012', name: 'Gula Pasir 1kg', category: 'Sembako', unit: 'Pcs', price: 17000, stock: 8, available: true, allowFraction: true, wholesaleMin: 5, wholesalePrice: 16000, description: 'Gula pasir kemasan 1 kg.' }
];

export const seedUsers = [
  { id: 'U001', username: 'admin', name: 'Administrator', role: 'Admin', password: 'admin123' },
  { id: 'U002', username: 'kasir', name: 'Kasir Toko', role: 'Kasir', password: 'kasir123' }
];

export const defaultSettings = {
  storeName: 'Toko Sejahtera', address: 'Jl. Melati No. 12, Surakarta', phone: '0812-0000-0000', receiptFooter: 'Terima kasih sudah berbelanja!', lowStockThreshold: 5
};

export const seedSales = [
  { id: 'TRX-0001', createdAt: new Date().toISOString(), cashier: 'Administrator', paymentMethod: 'Tunai', subtotal: 92000, total: 92000, paid: 100000, change: 8000, items: [{ productId: 'P001', name: 'Chitato Lite', unit: 'Renteng', price: 17500, quantity: 2 }, { productId: 'P003', name: 'Adem Sari Kaleng', unit: 'Kaleng', price: 7000, quantity: 3 }, { productId: 'P005', name: 'ABC Gula Aren', unit: 'Renteng', price: 18000, quantity: 2 }] },
  { id: 'TRX-0002', createdAt: new Date(Date.now() - 2 * 86400000).toISOString(), cashier: 'Kasir Toko', paymentMethod: 'QRIS', subtotal: 53000, total: 53000, paid: 54000, change: 1000, items: [{ productId: 'P002', name: 'ABC Kopi Susu', unit: 'Renteng', price: 17500, quantity: 2 }, { productId: 'P004', name: 'Nabati Ahh', unit: 'Dus', price: 9000, quantity: 2 }] },
  { id: 'TRX-0003', createdAt: new Date(Date.now() - 3 * 86400000).toISOString(), cashier: 'Administrator', paymentMethod: 'Tunai', subtotal: 116000, total: 116000, paid: 150000, change: 34000, items: [{ productId: 'P006', name: 'ABC Klepon', unit: 'Renteng', price: 21000, quantity: 3 }, { productId: 'P009', name: 'Adem Sari', unit: 'Renteng', price: 53000, quantity: 1 }] }
];
