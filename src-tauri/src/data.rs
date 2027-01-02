use serde_json::Value;
use sqlx::{sqlite::SqliteConnectOptions, Connection, Row, SqliteConnection};
use tauri::Manager;

fn e(error: sqlx::Error) -> String { format!("Database: {error}") }
fn s(v: &Value, k: &str) -> String { v[k].as_str().unwrap_or("").to_string() }
fn o(v: &Value, k: &str) -> Option<String> { v[k].as_str().map(String::from) }
fn f(v: &Value, k: &str) -> f64 { v[k].as_f64().or_else(|| v[k].as_str().and_then(|x| x.parse().ok())).unwrap_or(0.0) }
fn n(v: &Value, k: &str) -> i64 { f(v, k).round() as i64 }
fn b(v: &Value, k: &str) -> bool { v[k].as_bool().unwrap_or(false) }
fn list<'a>(v: &'a Value, k: &str) -> &'a [Value] { v[k].as_array().map(Vec::as_slice).unwrap_or(&[]) }

async fn connect(app: &tauri::AppHandle) -> Result<SqliteConnection, String> {
    let path = app.path().app_config_dir().map_err(|x| x.to_string())?.join("usahakita.db");
    SqliteConnection::connect_with(&SqliteConnectOptions::new().filename(path).foreign_keys(true)).await.map_err(e)
}

/// Transaksi tidak dihapus: ditandai batal dan stoknya dikembalikan.
#[tauri::command]
pub async fn void_sale(app: tauri::AppHandle, id: String, reason: String, by: String, at: String) -> Result<(), String> {
    let mut conn = connect(&app).await?;
    let mut tx = conn.begin().await.map_err(e)?;
    let done = sqlx::query("UPDATE sales SET voided_at=?, voided_by=?, void_reason=? WHERE id=? AND voided_at IS NULL AND NOT EXISTS (SELECT 1 FROM cash_sessions k WHERE k.closed_at IS NOT NULL AND sales.created_at BETWEEN k.opened_at AND k.closed_at)")
        .bind(&at).bind(&by).bind(&reason).bind(&id).execute(&mut *tx).await.map_err(e)?;
    if done.rows_affected() != 1 { return Err("Sudah dibatalkan atau kasnya sudah ditutup".into()); }
    for row in sqlx::query("SELECT product_id, quantity FROM sale_items WHERE sale_id=?").bind(&id).fetch_all(&mut *tx).await.map_err(e)? {
        sqlx::query("UPDATE products SET stock=stock+? WHERE id=?").bind(row.get::<f64, _>(1)).bind(row.get::<Option<String>, _>(0)).execute(&mut *tx).await.map_err(e)?;
    }
    tx.commit().await.map_err(e)
}

/// Mengganti data toko dengan isi backup. Akun pengguna tidak disentuh. Gagal = tidak ada yang berubah.
#[tauri::command]
pub async fn restore_backup(app: tauri::AppHandle, data: Value) -> Result<(), String> {
    let mut conn = connect(&app).await?;
    let mut tx = conn.begin().await.map_err(e)?;
    for table in ["DELETE FROM sale_items", "DELETE FROM sales", "DELETE FROM products", "DELETE FROM cash_sessions", "DELETE FROM expenses", "DELETE FROM attendance", "DELETE FROM orders"] {
        sqlx::query(table).execute(&mut *tx).await.map_err(e)?;
    }
    for p in list(&data, "products") {
        sqlx::query("INSERT INTO products(id,name,category,unit,price,stock,available,allow_fraction,wholesale_min,wholesale_price,description,photo,barcode,cost) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
            .bind(s(p, "id")).bind(s(p, "name")).bind(s(p, "category")).bind(s(p, "unit")).bind(n(p, "price")).bind(f(p, "stock")).bind(b(p, "available")).bind(b(p, "allowFraction"))
            .bind(f(p, "wholesaleMin")).bind(n(p, "wholesalePrice")).bind(s(p, "description")).bind(s(p, "photo")).bind(s(p, "barcode")).bind(n(p, "cost")).execute(&mut *tx).await.map_err(e)?;
    }
    for x in list(&data, "sales").iter().chain(list(&data, "voided")) {
        sqlx::query("INSERT INTO sales(id,created_at,cashier,payment_method,subtotal,total,paid,change_amount,voided_at,voided_by,void_reason) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
            .bind(s(x, "id")).bind(s(x, "createdAt")).bind(s(x, "cashier")).bind(s(x, "paymentMethod")).bind(n(x, "subtotal")).bind(n(x, "total")).bind(n(x, "paid")).bind(n(x, "change"))
            .bind(o(x, "voidedAt")).bind(o(x, "voidedBy")).bind(o(x, "voidReason")).execute(&mut *tx).await.map_err(e)?;
        for i in list(x, "items") {
            sqlx::query("INSERT INTO sale_items(sale_id,product_id,name,unit,price,quantity,cost) VALUES(?,?,?,?,?,?,?)")
                .bind(s(x, "id")).bind(o(i, "productId")).bind(s(i, "name")).bind(s(i, "unit")).bind(n(i, "price")).bind(f(i, "quantity")).bind(n(i, "cost")).execute(&mut *tx).await.map_err(e)?;
        }
    }
    for x in list(&data, "orders") {
        sqlx::query("INSERT INTO orders(id,created_at,cashier,buyer,note,total,items) VALUES(?,?,?,?,?,?,?)")
            .bind(s(x, "id")).bind(s(x, "createdAt")).bind(s(x, "cashier")).bind(s(x, "buyer")).bind(s(x, "note")).bind(n(x, "total")).bind(x["items"].to_string()).execute(&mut *tx).await.map_err(e)?;
    }
    for k in list(&data, "sessions") {
        sqlx::query("INSERT INTO cash_sessions(id,opened_at,opened_by,opening,closed_at,closed_by,counted) VALUES(?,?,?,?,?,?,?)")
            .bind(s(k, "id")).bind(s(k, "openedAt")).bind(o(k, "openedBy")).bind(n(k, "opening")).bind(o(k, "closedAt")).bind(o(k, "closedBy")).bind(k["counted"].as_i64()).execute(&mut *tx).await.map_err(e)?;
    }
    for x in list(&data, "expenses") {
        sqlx::query("INSERT INTO expenses(id,at,amount,note,by_name) VALUES(?,?,?,?,?)").bind(s(x, "id")).bind(s(x, "at")).bind(n(x, "amount")).bind(s(x, "note")).bind(s(x, "by")).execute(&mut *tx).await.map_err(e)?;
    }
    for a in list(&data, "attendance") {
        sqlx::query("INSERT INTO attendance(id,user_id,user_name,date,type,at,late,status,photo) VALUES(?,?,?,?,?,?,?,?,'')")
            .bind(s(a, "id")).bind(s(a, "userId")).bind(s(a, "userName")).bind(s(a, "date")).bind(s(a, "type")).bind(s(a, "at")).bind(b(a, "late")).bind(s(a, "status")).execute(&mut *tx).await.map_err(e)?;
    }
    if let Some(map) = data["settings"].as_object() {
        for (key, value) in map {
            let text = value.as_str().map(String::from).unwrap_or_else(|| value.to_string());
            sqlx::query("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(key).bind(text).execute(&mut *tx).await.map_err(e)?;
        }
    }
    tx.commit().await.map_err(e)
}

async fn restock(tx: &mut SqliteConnection, items: &Value) -> Result<(), String> {
    for i in items.as_array().map(Vec::as_slice).unwrap_or(&[]) {
        sqlx::query("UPDATE products SET stock=stock+? WHERE id=?").bind(f(i, "quantity")).bind(s(i, "productId")).execute(&mut *tx).await.map_err(e)?;
    }
    Ok(())
}

/// Pesanan WhatsApp: stok dipesankan, omzet belum dicatat.
#[tauri::command]
pub async fn create_order(app: tauri::AppHandle, order: Value) -> Result<(), String> {
    let mut conn = connect(&app).await?;
    let mut tx = conn.begin().await.map_err(e)?;
    let mut sum = 0.0;
    for i in list(&order, "items") {
        let quantity = f(i, "quantity");
        if quantity <= 0.0 { return Err("Jumlah tidak valid".into()); }
        let done = sqlx::query("UPDATE products SET stock=stock-? WHERE id=? AND stock>=? AND available=1")
            .bind(quantity).bind(s(i, "productId")).bind(quantity).execute(&mut *tx).await.map_err(e)?;
        if done.rows_affected() != 1 { return Err(format!("Stok tidak cukup untuk {}", s(i, "name"))); }
        sum += n(i, "price") as f64 * quantity;
    }
    if list(&order, "items").is_empty() || sum.round() as i64 != n(&order, "total") { return Err("Total tidak sesuai".into()); }
    sqlx::query("INSERT INTO orders(id,created_at,cashier,buyer,note,total,items) VALUES(?,?,?,?,?,?,?)")
        .bind(s(&order, "id")).bind(s(&order, "createdAt")).bind(s(&order, "cashier")).bind(s(&order, "buyer")).bind(s(&order, "note")).bind(n(&order, "total")).bind(order["items"].to_string())
        .execute(&mut *tx).await.map_err(e)?;
    tx.commit().await.map_err(e)
}

/// paid=true mencatat penjualan; paid=false membatalkan dan mengembalikan stok.
#[tauri::command]
pub async fn close_order(app: tauri::AppHandle, id: String, paid: bool, at: String) -> Result<(), String> {
    let mut conn = connect(&app).await?;
    let mut tx = conn.begin().await.map_err(e)?;
    let row = sqlx::query("DELETE FROM orders WHERE id=? RETURNING cashier,total,items").bind(&id).fetch_optional(&mut *tx).await.map_err(e)?
        .ok_or("Pesanan sudah diproses")?;
    let (cashier, total): (String, i64) = (row.get(0), row.get(1));
    let items: Value = serde_json::from_str(&row.get::<String, _>(2)).map_err(|x| x.to_string())?;
    if paid {
        sqlx::query("INSERT INTO sales(id,created_at,cashier,payment_method,subtotal,total,paid,change_amount) VALUES(?,?,?,'QRIS',?,?,?,0)")
            .bind(&id).bind(&at).bind(cashier).bind(total).bind(total).bind(total).execute(&mut *tx).await.map_err(e)?;
        for i in items.as_array().map(Vec::as_slice).unwrap_or(&[]) {
            sqlx::query("INSERT INTO sale_items(sale_id,product_id,name,unit,price,quantity,cost) VALUES(?,?,?,?,?,?,?)")
                .bind(&id).bind(s(i, "productId")).bind(s(i, "name")).bind(s(i, "unit")).bind(n(i, "price")).bind(f(i, "quantity")).bind(n(i, "cost")).execute(&mut *tx).await.map_err(e)?;
        }
    } else {
        restock(&mut tx, &items).await?;
    }
    tx.commit().await.map_err(e)
}
