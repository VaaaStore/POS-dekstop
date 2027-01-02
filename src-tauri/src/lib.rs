mod data;
mod sale;
use argon2::password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use rand_core::OsRng;
use argon2::Argon2;

#[tauri::command]
fn hash_password(password: String) -> Result<String, String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|hash| hash.to_string())
        .map_err(|error| format!("Gagal membuat hash kata sandi: {error}"))
}

#[tauri::command]
fn verify_password(password: String, hash: String) -> bool {
    let parsed = match PasswordHash::new(&hash) {
        Ok(value) => value,
        Err(_) => return false,
    };
    Argon2::default()
        .verify_password(password.as_bytes(), &parsed)
        .is_ok()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![hash_password, verify_password, sale::complete_sale, data::void_sale, data::restore_backup, data::create_order, data::close_order])
        .run(tauri::generate_context!())
        .expect("Gagal menjalankan UsahaKita Desktop");
}
