mod op;
use std::time::Instant;

#[tauri::command]
async fn check_auth() -> Result<bool, String> {
    let started = Instant::now();
    eprintln!("[auth-flow] check_auth:start");
    let result = tokio::task::spawn_blocking(|| op::check_connection())
        .await
        .map_err(|e| e.to_string())?;
    eprintln!(
        "[auth-flow] check_auth:done ok={} duration_ms={}",
        result.is_ok(),
        started.elapsed().as_millis()
    );
    Ok(result.is_ok())
}

#[tauri::command]
async fn list_accounts() -> Result<serde_json::Value, String> {
    let started = Instant::now();
    eprintln!("[auth-flow] list_accounts:start");
    let result = tokio::task::spawn_blocking(|| op::list_accounts())
        .await
        .map_err(|e| e.to_string())?;
    eprintln!(
        "[auth-flow] list_accounts:done ok={} duration_ms={}",
        result.is_ok(),
        started.elapsed().as_millis()
    );
    result
}

#[tauri::command]
async fn list_vaults(account: String) -> Result<serde_json::Value, String> {
    let account_log = account.clone();
    let started = Instant::now();
    eprintln!("[auth-flow] list_vaults:start account={account_log}");
    let result = tokio::task::spawn_blocking(move || op::list_vaults(&account))
        .await
        .map_err(|e| e.to_string())?;
    eprintln!(
        "[auth-flow] list_vaults:done account={} ok={} duration_ms={}",
        account_log,
        result.is_ok(),
        started.elapsed().as_millis()
    );
    result
}

#[tauri::command]
async fn authorize_account(account: String) -> Result<serde_json::Value, String> {
    let account_log = account.clone();
    let started = Instant::now();
    eprintln!("[auth-flow] authorize_account:start account={account_log}");
    let result = tokio::task::spawn_blocking(move || op::authorize_account(&account))
        .await
        .map_err(|e| e.to_string())?;
    match &result {
        Ok(_) => eprintln!(
            "[auth-flow] authorize_account:done account={} ok=true duration_ms={}",
            account_log,
            started.elapsed().as_millis()
        ),
        Err(err) => eprintln!(
            "[auth-flow] authorize_account:done account={} ok=false duration_ms={} err={}",
            account_log,
            started.elapsed().as_millis(),
            err
        ),
    }
    result
}

#[tauri::command]
async fn list_items(account: String, vault_id: String) -> Result<serde_json::Value, String> {
    tokio::task::spawn_blocking(move || op::list_items(&account, &vault_id))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn get_item(account: String, vault_id: String, item_id: String) -> Result<serde_json::Value, String> {
    tokio::task::spawn_blocking(move || op::get_item(&account, &vault_id, &item_id))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn update_item(
    account: String,
    vault_id: String,
    item_id: String,
    original_json: String,
    edited_json: String,
) -> Result<serde_json::Value, String> {
    tokio::task::spawn_blocking(move || {
        op::update_item(&account, &vault_id, &item_id, &original_json, &edited_json)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn forget_account(account: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || op::forget_account(&account))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn signout_all() -> Result<(), String> {
    tokio::task::spawn_blocking(|| op::signout_all())
        .await
        .map_err(|e| e.to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            check_auth,
            authorize_account,
            list_accounts,
            list_vaults,
            list_items,
            get_item,
            update_item,
            forget_account,
            signout_all,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
