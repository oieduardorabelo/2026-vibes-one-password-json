use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::io::Read;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

const OP_COMMAND_TIMEOUT: Duration = Duration::from_secs(120);
const OP_AUTH_ATTEMPT_TIMEOUT: Duration = Duration::from_secs(15);
const OP_AUTH_TOTAL_TIMEOUT: Duration = Duration::from_secs(120);

fn run_op_once_with_timeout(args: &[&str], timeout: Duration) -> Result<String, String> {
    let command_label = format!("op {}", args.join(" "));
    let mut child = Command::new("op")
        .args(args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| {
            if e.kind() == std::io::ErrorKind::NotFound {
                "1Password CLI (op) not found. Please install it: brew install 1password-cli".to_string()
            } else {
                format!("Failed to run op CLI: {e}")
            }
        })?;

    let mut stdout_pipe = child
        .stdout
        .take()
        .ok_or_else(|| "Failed to capture op stdout".to_string())?;
    let mut stderr_pipe = child
        .stderr
        .take()
        .ok_or_else(|| "Failed to capture op stderr".to_string())?;

    // Drain stdout/stderr concurrently to avoid pipe backpressure deadlocks.
    let stdout_reader = std::thread::spawn(move || -> Result<Vec<u8>, String> {
        let mut stdout = Vec::new();
        stdout_pipe
            .read_to_end(&mut stdout)
            .map_err(|e| format!("Failed reading op stdout: {e}"))?;
        Ok(stdout)
    });
    let stderr_reader = std::thread::spawn(move || -> Result<Vec<u8>, String> {
        let mut stderr = Vec::new();
        stderr_pipe
            .read_to_end(&mut stderr)
            .map_err(|e| format!("Failed reading op stderr: {e}"))?;
        Ok(stderr)
    });

    let started = Instant::now();
    loop {
        match child.try_wait().map_err(|e| format!("Failed waiting for op CLI: {e}"))? {
            Some(status) => {
                let stdout = stdout_reader
                    .join()
                    .map_err(|_| "Failed to join stdout reader thread".to_string())??;
                let stderr = stderr_reader
                    .join()
                    .map_err(|_| "Failed to join stderr reader thread".to_string())??;

                if status.success() {
                    return String::from_utf8(stdout).map_err(|e| format!("Invalid UTF-8 output: {e}"));
                }

                let stderr = String::from_utf8_lossy(&stderr);
                return Err(format!("op CLI error: {}", stderr.trim()));
            }
            None => {
                if started.elapsed() >= timeout {
                    let _ = child.kill();
                    let _ = child.wait();
                    let _ = stdout_reader.join();
                    let stderr = stderr_reader
                        .join()
                        .map_err(|_| "Failed to join stderr reader thread".to_string())?
                        .unwrap_or_default();
                    let stderr = String::from_utf8_lossy(&stderr);
                    return Err(format!(
                        "op CLI timed out after {}s: {}{}",
                        timeout.as_secs(),
                        command_label,
                        if stderr.trim().is_empty() {
                            "".to_string()
                        } else {
                            format!(" | stderr: {}", stderr.trim())
                        }
                    ));
                }
                std::thread::sleep(Duration::from_millis(100));
            }
        }
    }
}

/// Run an op CLI command with retry for transient desktop app connection errors.
fn run_op_with_timeout(args: &[&str], timeout: Duration) -> Result<String, String> {
    let mut last_err = String::new();
    for attempt in 0..3 {
        match run_op_once_with_timeout(args, timeout) {
            Ok(output) => return Ok(output),
            Err(e) => {
                last_err = e.clone();
                // Only retry on transient connection errors
                let lower = e.to_lowercase();
                if lower.contains("connecting to desktop app") || lower.contains("connect to the 1password") {
                    if attempt < 2 {
                        std::thread::sleep(std::time::Duration::from_secs(1));
                        continue;
                    }
                }
                return Err(e);
            }
        }
    }
    Err(last_err)
}

fn run_op(args: &[&str]) -> Result<String, String> {
    run_op_with_timeout(args, OP_COMMAND_TIMEOUT)
}

fn run_op_account(account: &str, args: &[&str]) -> Result<String, String> {
    let mut full_args: Vec<&str> = args.to_vec();
    full_args.push("--account");
    full_args.push(account);
    run_op(&full_args)
}

fn run_op_account_with_timeout(account: &str, args: &[&str], timeout: Duration) -> Result<String, String> {
    let mut full_args: Vec<&str> = args.to_vec();
    full_args.push("--account");
    full_args.push(account);
    run_op_with_timeout(&full_args, timeout)
}

pub fn forget_account(account: &str) -> Result<(), String> {
    run_op(&["account", "forget", account, "--all"])?;
    Ok(())
}

pub fn signout_all() -> Result<(), String> {
    run_op(&["signout", "--all"])?;
    Ok(())
}

pub fn check_connection() -> Result<(), String> {
    run_op(&["whoami", "--format", "json"])?;
    Ok(())
}

pub fn authorize_account(account: &str) -> Result<Value, String> {
    // First, trigger the sign-in prompt via `op signin`.
    // This is what causes 1Password to show the biometric/approval popup.
    // It may succeed immediately if already signed in, or it may trigger
    // the desktop app prompt and wait for user approval.
    match run_op_account_with_timeout(account, &["signin"], OP_AUTH_TOTAL_TIMEOUT) {
        Ok(_) => {}
        Err(e) => {
            let lower = e.to_lowercase();
            // "already signed in" is fine — just means we can skip to whoami
            if !lower.contains("already signed in") && !lower.contains("already authenticated") {
                return Err(e);
            }
        }
    }

    // Now verify the session is active and return account info.
    let started = Instant::now();
    let mut last_err = "Authentication not confirmed yet.".to_string();

    while started.elapsed() < OP_AUTH_ATTEMPT_TIMEOUT {
        match run_op_account_with_timeout(
            account,
            &["whoami", "--format", "json"],
            OP_AUTH_ATTEMPT_TIMEOUT,
        ) {
            Ok(output) => {
                return serde_json::from_str(&output)
                    .map_err(|e| format!("Failed to parse whoami response: {e}"));
            }
            Err(e) => {
                let lower = e.to_lowercase();
                let retryable = lower.contains("not signed in")
                    || lower.contains("not currently signed in")
                    || lower.contains("session")
                    || lower.contains("connecting to desktop app")
                    || lower.contains("connect to the 1password");

                if !retryable {
                    return Err(e);
                }

                last_err = e;
                std::thread::sleep(Duration::from_millis(500));
            }
        }
    }

    Err(format!(
        "Authentication timed out for {}. Last error: {}",
        account, last_err
    ))
}

pub fn list_accounts() -> Result<Value, String> {
    let output = run_op(&["account", "list", "--format", "json"])?;
    serde_json::from_str(&output).map_err(|e| format!("Failed to parse account list: {e}"))
}

pub fn list_vaults(account: &str) -> Result<Value, String> {
    let output = run_op_account(account, &["vault", "list", "--format", "json"])?;
    serde_json::from_str(&output).map_err(|e| format!("Failed to parse vault list: {e}"))
}

pub fn list_items(account: &str, vault_id: &str) -> Result<Value, String> {
    let output = run_op_account(account, &["item", "list", "--vault", vault_id, "--format", "json"])?;
    serde_json::from_str(&output).map_err(|e| format!("Failed to parse item list: {e}"))
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct FieldInfo {
    pub id: String,
    pub label: String,
    pub value: String,
    pub field_type: String,
    pub purpose: String,
    pub section: String,
    pub concealed: bool,
    /// For OTP fields, the current TOTP code
    pub totp: String,
    /// The key used for op CLI edits (e.g. "Section.label")
    pub op_key: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ItemData {
    pub title: String,
    pub category: String,
    pub fields: Vec<FieldInfo>,
    pub urls: Vec<UrlInfo>,
    /// Flat {"label": "value"} for JSON copy
    pub flat_json: BTreeMap<String, String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UrlInfo {
    pub label: String,
    pub href: String,
    pub primary: bool,
}

pub fn get_item(account: &str, vault_id: &str, item_id: &str) -> Result<Value, String> {
    let output = run_op_account(
        account,
        &["item", "get", item_id, "--vault", vault_id, "--format", "json"],
    )?;
    let item: Value = serde_json::from_str(&output)
        .map_err(|e| format!("Failed to parse item: {e}"))?;

    let data = parse_item(&item)?;
    serde_json::to_value(data).map_err(|e| format!("Failed to serialize item: {e}"))
}

fn parse_item(item: &Value) -> Result<ItemData, String> {
    let title = item.get("title").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let category = item.get("category").and_then(|v| v.as_str()).unwrap_or("").to_string();

    let raw_fields = item.get("fields").and_then(|f| f.as_array());
    let mut fields = Vec::new();
    let mut flat_json = BTreeMap::new();
    let mut seen_keys = BTreeMap::<String, usize>::new();

    if let Some(raw_fields) = raw_fields {
        for field in raw_fields {
            let label = field.get("label").and_then(|l| l.as_str()).unwrap_or("").to_string();
            if label.is_empty() {
                continue;
            }

            let id = field.get("id").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let value = field.get("value").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let field_type = field.get("type").and_then(|v| v.as_str()).unwrap_or("STRING").to_string();
            let purpose = field.get("purpose").and_then(|v| v.as_str()).unwrap_or("").to_string();
            let totp = field.get("totp").and_then(|v| v.as_str()).unwrap_or("").to_string();

            let section_label = field
                .get("section")
                .and_then(|s| s.get("label"))
                .and_then(|l| l.as_str())
                .unwrap_or("")
                .to_string();

            let concealed = matches!(field_type.as_str(), "CONCEALED" | "CREDIT_CARD_NUMBER");

            // Build the op CLI key for edits
            let op_key = if !section_label.is_empty() {
                format!("{}.{}", section_label, label)
            } else {
                label.clone()
            };

            // Build flat JSON key with section prefix
            let flat_key_base = if !section_label.is_empty() {
                format!("{}/{}", section_label, label)
            } else {
                label.clone()
            };

            // Handle duplicate keys
            let count = seen_keys.entry(flat_key_base.clone()).or_insert(0);
            *count += 1;
            let flat_key = if *count > 1 {
                format!("{} ({})", flat_key_base, count)
            } else {
                flat_key_base.clone()
            };

            flat_json.insert(flat_key, value.clone());

            fields.push(FieldInfo {
                id,
                label,
                value,
                field_type,
                purpose,
                section: section_label,
                concealed,
                totp,
                op_key,
            });
        }
    }

    // Parse URLs
    let urls = item
        .get("urls")
        .and_then(|u| u.as_array())
        .map(|arr| {
            arr.iter()
                .map(|u| UrlInfo {
                    label: u.get("label").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                    href: u.get("href").and_then(|v| v.as_str()).unwrap_or("").to_string(),
                    primary: u.get("primary").and_then(|v| v.as_bool()).unwrap_or(false),
                })
                .collect()
        })
        .unwrap_or_default();

    Ok(ItemData {
        title,
        category,
        fields,
        urls,
        flat_json,
    })
}

pub fn update_item(
    account: &str,
    vault_id: &str,
    item_id: &str,
    original_json: &str,
    edited_json: &str,
) -> Result<Value, String> {
    let original: BTreeMap<String, String> =
        serde_json::from_str(original_json).map_err(|e| format!("Invalid original JSON: {e}"))?;
    let edited: BTreeMap<String, String> =
        serde_json::from_str(edited_json).map_err(|e| format!("Invalid edited JSON: {e}"))?;

    for key in edited.keys() {
        if !original.contains_key(key) {
            return Err(format!("Unknown field: \"{key}\". Cannot add new fields."));
        }
    }

    let mut assignments: Vec<String> = Vec::new();

    // Detect value changes
    for (key, new_value) in &edited {
        if let Some(old_value) = original.get(key) {
            if old_value != new_value {
                let op_key = if key.contains('/') {
                    key.replacen('/', ".", 1)
                } else {
                    key.clone()
                };
                assignments.push(format!("{op_key}={new_value}"));
            }
        }
    }

    // Detect deletions (keys in original but missing from edited)
    for key in original.keys() {
        if !edited.contains_key(key) {
            let op_key = if key.contains('/') {
                key.replacen('/', ".", 1)
            } else {
                key.clone()
            };
            assignments.push(format!("{op_key}[delete]"));
        }
    }

    if assignments.is_empty() {
        return Err("No changes detected.".to_string());
    }

    let mut args = vec!["item", "edit", item_id, "--vault", vault_id];
    let assignment_refs: Vec<&str> = assignments.iter().map(|s| s.as_str()).collect();
    args.extend(assignment_refs.iter());

    run_op_account(account, &args)?;
    get_item(account, vault_id, item_id)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_item(fields_json: &str) -> Value {
        serde_json::json!({
            "id": "test-id",
            "title": "Test Item",
            "category": "LOGIN",
            "fields": serde_json::from_str::<Value>(fields_json).unwrap()
        })
    }

    #[test]
    fn test_parse_basic_login() {
        let item = make_item(r#"[
            {"id": "username", "type": "STRING", "purpose": "USERNAME", "label": "username", "value": "admin@example.com"},
            {"id": "password", "type": "CONCEALED", "purpose": "PASSWORD", "label": "password", "value": "s3cret"}
        ]"#);
        let data = parse_item(&item).unwrap();
        assert_eq!(data.fields.len(), 2);
        assert_eq!(data.fields[0].label, "username");
        assert_eq!(data.fields[0].field_type, "STRING");
        assert!(!data.fields[0].concealed);
        assert_eq!(data.fields[1].label, "password");
        assert_eq!(data.fields[1].field_type, "CONCEALED");
        assert!(data.fields[1].concealed);
        assert_eq!(data.flat_json["username"], "admin@example.com");
        assert_eq!(data.flat_json["password"], "s3cret");
    }

    #[test]
    fn test_parse_sectioned_fields() {
        let item = make_item(r#"[
            {"id": "f1", "type": "STRING", "label": "username", "value": "admin"},
            {"id": "f2", "type": "STRING", "label": "API_KEY", "value": "key123", "section": {"id": "s1", "label": "API Keys"}}
        ]"#);
        let data = parse_item(&item).unwrap();
        assert_eq!(data.fields[1].section, "API Keys");
        assert_eq!(data.fields[1].op_key, "API Keys.API_KEY");
        assert_eq!(data.flat_json["API Keys/API_KEY"], "key123");
    }

    #[test]
    fn test_parse_skips_empty_labels() {
        let item = make_item(r#"[
            {"id": "f1", "type": "STRING", "label": "", "value": "hidden"},
            {"id": "f2", "type": "STRING", "label": "visible", "value": "shown"}
        ]"#);
        let data = parse_item(&item).unwrap();
        assert_eq!(data.fields.len(), 1);
        assert_eq!(data.fields[0].label, "visible");
    }

    #[test]
    fn test_parse_duplicate_labels() {
        let item = make_item(r#"[
            {"id": "f1", "type": "STRING", "label": "token", "value": "first"},
            {"id": "f2", "type": "STRING", "label": "token", "value": "second"},
            {"id": "f3", "type": "STRING", "label": "token", "value": "third"}
        ]"#);
        let data = parse_item(&item).unwrap();
        assert_eq!(data.flat_json["token"], "first");
        assert_eq!(data.flat_json["token (2)"], "second");
        assert_eq!(data.flat_json["token (3)"], "third");
    }

    #[test]
    fn test_parse_concealed_types() {
        let item = make_item(r#"[
            {"id": "f1", "type": "CONCEALED", "label": "cvv", "value": "123"},
            {"id": "f2", "type": "CREDIT_CARD_NUMBER", "label": "number", "value": "4111111111111111"},
            {"id": "f3", "type": "STRING", "label": "name", "value": "John"}
        ]"#);
        let data = parse_item(&item).unwrap();
        assert!(data.fields[0].concealed);
        assert!(data.fields[1].concealed);
        assert!(!data.fields[2].concealed);
    }

    #[test]
    fn test_parse_otp_field() {
        let item = make_item(r#"[
            {"id": "totp1", "type": "OTP", "label": "one-time password", "value": "otpauth://totp/Test?secret=ABC", "totp": "123456"}
        ]"#);
        let data = parse_item(&item).unwrap();
        assert_eq!(data.fields[0].field_type, "OTP");
        assert_eq!(data.fields[0].totp, "123456");
    }

    #[test]
    fn test_parse_urls() {
        let item: Value = serde_json::json!({
            "id": "test",
            "title": "Test",
            "category": "LOGIN",
            "fields": [],
            "urls": [
                {"label": "website", "href": "https://example.com", "primary": true},
                {"label": "docs", "href": "https://docs.example.com", "primary": false}
            ]
        });
        let data = parse_item(&item).unwrap();
        assert_eq!(data.urls.len(), 2);
        assert_eq!(data.urls[0].href, "https://example.com");
        assert!(data.urls[0].primary);
    }

    #[test]
    fn test_parse_empty_item() {
        let item = serde_json::json!({"id": "test", "title": "Empty"});
        let data = parse_item(&item).unwrap();
        assert_eq!(data.fields.len(), 0);
        assert!(data.flat_json.is_empty());
    }

    #[test]
    fn test_parse_month_year_field() {
        let item = make_item(r#"[
            {"id": "expiry", "type": "MONTH_YEAR", "label": "expiry date", "value": "203007"}
        ]"#);
        let data = parse_item(&item).unwrap();
        assert_eq!(data.fields[0].field_type, "MONTH_YEAR");
        assert_eq!(data.fields[0].value, "203007");
    }

    // --- update/diff tests ---

    #[test]
    fn test_update_detects_no_changes() {
        let json = r#"{"username":"admin","password":"secret"}"#;
        let result = update_item_validate(json, json);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("No changes"));
    }

    #[test]
    fn test_update_rejects_added_keys() {
        let original = r#"{"username":"admin"}"#;
        let edited = r#"{"username":"admin","new_field":"value"}"#;
        let result = update_item_validate(original, edited);
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("Unknown field"));
    }

    #[test]
    fn test_update_detects_deleted_keys() {
        let original = r#"{"username":"admin","password":"secret"}"#;
        let edited = r#"{"username":"admin"}"#;
        let assignments = compute_assignments(original, edited).unwrap();
        assert_eq!(assignments.len(), 1);
        assert_eq!(assignments[0], "password[delete]");
    }

    #[test]
    fn test_update_detects_section_field_deletion() {
        let original = r#"{"API Keys/secret":"val","username":"admin"}"#;
        let edited = r#"{"username":"admin"}"#;
        let assignments = compute_assignments(original, edited).unwrap();
        assert_eq!(assignments.len(), 1);
        assert_eq!(assignments[0], "API Keys.secret[delete]");
    }

    #[test]
    fn test_update_rejects_renamed_keys() {
        let original = r#"{"username":"admin"}"#;
        let edited = r#"{"user":"admin"}"#;
        let result = update_item_validate(original, edited);
        assert!(result.is_err());
    }

    #[test]
    fn test_update_detects_single_change() {
        let original = r#"{"username":"admin","password":"old"}"#;
        let edited = r#"{"username":"admin","password":"new"}"#;
        let assignments = compute_assignments(original, edited).unwrap();
        assert_eq!(assignments.len(), 1);
        assert_eq!(assignments[0], "password=new");
    }

    #[test]
    fn test_update_detects_multiple_changes() {
        let original = r#"{"a":"1","b":"2","c":"3"}"#;
        let edited = r#"{"a":"x","b":"2","c":"y"}"#;
        let assignments = compute_assignments(original, edited).unwrap();
        assert_eq!(assignments.len(), 2);
        assert!(assignments.contains(&"a=x".to_string()));
        assert!(assignments.contains(&"c=y".to_string()));
    }

    #[test]
    fn test_update_section_field_format() {
        let original = r#"{"API Keys/secret":"old_val"}"#;
        let edited = r#"{"API Keys/secret":"new_val"}"#;
        let assignments = compute_assignments(original, edited).unwrap();
        assert_eq!(assignments.len(), 1);
        assert_eq!(assignments[0], "API Keys.secret=new_val");
    }

    #[test]
    fn test_update_value_to_empty() {
        let original = r#"{"field":"has_value"}"#;
        let edited = r#"{"field":""}"#;
        let assignments = compute_assignments(original, edited).unwrap();
        assert_eq!(assignments.len(), 1);
        assert_eq!(assignments[0], "field=");
    }

    fn update_item_validate(original: &str, edited: &str) -> Result<Vec<String>, String> {
        let orig: BTreeMap<String, String> = serde_json::from_str(original).unwrap();
        let edit: BTreeMap<String, String> = serde_json::from_str(edited).unwrap();

        for key in edit.keys() {
            if !orig.contains_key(key) {
                return Err(format!("Unknown field: \"{key}\". Cannot add new fields."));
            }
        }

        let mut assignments = Vec::new();

        for (key, new_value) in &edit {
            if let Some(old_value) = orig.get(key) {
                if old_value != new_value {
                    let op_key = if key.contains('/') {
                        key.replacen('/', ".", 1)
                    } else {
                        key.clone()
                    };
                    assignments.push(format!("{op_key}={new_value}"));
                }
            }
        }

        for key in orig.keys() {
            if !edit.contains_key(key) {
                let op_key = if key.contains('/') {
                    key.replacen('/', ".", 1)
                } else {
                    key.clone()
                };
                assignments.push(format!("{op_key}[delete]"));
            }
        }

        if assignments.is_empty() {
            return Err("No changes detected.".to_string());
        }
        Ok(assignments)
    }

    fn compute_assignments(original: &str, edited: &str) -> Result<Vec<String>, String> {
        update_item_validate(original, edited)
    }
}
