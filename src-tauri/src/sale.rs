use serde::Deserialize;
use sqlx::{sqlite::SqliteConnectOptions, Connection, Row, SqliteConnection};
use tauri::Manager;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Item { product_id: String, name: String, unit: String, price: i64, quantity: f64 }

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Sale { id: String, created_at: String, cashier: String, payment_method: String, total: i64, paid: i64, items: Vec<Item> }

fn e(error: sqlx::Error) -> String { format!("Database: {error}") }

/// Semua langkah berjalan dalam satu transaksi; error apa pun membatalkan semuanya.
#[tauri::command]
pub async fn complete_sale(app: tauri::AppHandle, sale: Sale) -> Result<(), String> {
    if sale.items.is_empty() { return Err("Keranjang kosong".into()); }
    let path = app.path().app_config_dir().map_err(|x| x.to_string())?.join("usahakita.db");
    let mut conn = SqliteConnection::connect_with(&SqliteConnectOptions::new().filename(path).foreign_keys(true)).await.map_err(e)?;
    let mut tx = conn.begin().await.map_err(e)?;
    let mut sum = 0.0;
    for i in &sale.items {
        if !i.quantity.is_finite() || i.quantity <= 0.0 { return Err("Jumlah tidak valid".into()); }
        let done = sqlx::query("UPDATE products SET stock=stock-? WHERE id=? AND stock>=? AND available=1")
            .bind(i.quantity).bind(&i.product_id).bind(i.quantity).execute(&mut *tx).await.map_err(e)?;
        if done.rows_affected() != 1 { return Err(format!("Stok tidak cukup untuk {}", i.name)); }
        let row = sqlx::query("SELECT price, wholesale_min, wholesale_price FROM products WHERE id=?")
            .bind(&i.product_id).fetch_one(&mut *tx).await.map_err(e)?;
        let (mut price, min, wholesale): (i64, f64, i64) = (row.get(0), row.get(1), row.get(2));
        if min > 0.0 && i.quantity >= min && wholesale > 0 { price = wholesale; }
        if price != i.price { return Err(format!("Harga {} berubah, masukkan ulang ke keranjang", i.name)); }
        sum += price as f64 * i.quantity;
    }
    let total = sum.round() as i64;
    if total != sale.total || sale.paid < total { return Err("Total atau pembayaran tidak sesuai".into()); }
    sqlx::query("INSERT INTO sales(id,created_at,cashier,payment_method,subtotal,total,paid,change_amount) VALUES(?,?,?,?,?,?,?,?)")
        .bind(&sale.id).bind(&sale.created_at).bind(&sale.cashier).bind(&sale.payment_method)
        .bind(total).bind(total).bind(sale.paid).bind(sale.paid - total).execute(&mut *tx).await.map_err(e)?;
    for i in &sale.items {
        sqlx::query("INSERT INTO sale_items(sale_id,product_id,name,unit,price,quantity,cost) VALUES(?,?,?,?,?,?,COALESCE((SELECT cost FROM products WHERE id=?),0))")
            .bind(&sale.id).bind(&i.product_id).bind(&i.name).bind(&i.unit).bind(i.price).bind(i.quantity).bind(&i.product_id)
            .execute(&mut *tx).await.map_err(e)?;
    }
    tx.commit().await.map_err(e)
}
