//! The CDISC Library API key, kept in the keychain of the system: Credential Manager on Windows,
//! the Secret Service (GNOME Keyring, KWallet, KeePassXC) on Linux, the login keychain on macOS.

use keyring_core::{Entry, Error};
use tauri::{AppHandle, Runtime};

const USER: &str = "CDISC Library API key";
/// Credential Manager keeps up to 2560 bytes; keys are much shorter
const MAX_LENGTH: usize = 1024;

#[cfg(target_os = "linux")]
fn entry(service: &str) -> Result<Entry, Error> {
    use keyring_core::api::CredentialStoreApi;
    let modifiers = std::collections::HashMap::from([(
        "label",
        "Visual Define-XML Editor: CDISC Library API key",
    )]);
    dbus_secret_service_keyring_store::Store::new()?.build(service, USER, Some(&modifiers))
}

#[cfg(windows)]
fn entry(service: &str) -> Result<Entry, Error> {
    use keyring_core::api::CredentialStoreApi;
    // Does not roam to other computers
    let modifiers = std::collections::HashMap::from([("persistence", "Local")]);
    windows_native_keyring_store::Store::new()?.build(service, USER, Some(&modifiers))
}

#[cfg(target_os = "macos")]
fn entry(service: &str) -> Result<Entry, Error> {
    use keyring_core::api::CredentialStoreApi;
    apple_native_keyring_store::keychain::Store::new()?.build(service, USER, None)
}

fn load(entry: &Entry) -> Result<Option<String>, Error> {
    match entry.get_password() {
        Ok(key) => Ok(Some(key)),
        Err(Error::NoEntry) => Ok(None),
        Err(error) => Err(error),
    }
}

/// An empty key removes the stored one
fn store(entry: &Entry, key: &str) -> Result<(), Error> {
    if !key.is_empty() {
        return entry.set_password(key);
    }
    match entry.delete_credential() {
        Err(Error::NoEntry) => Ok(()),
        result => result,
    }
}

/// The keychain may wait for the user to unlock it, so it is used on a thread of its own
async fn with_entry<R: Runtime, T: Send + 'static>(
    app: &AppHandle<R>,
    action: impl FnOnce(&Entry) -> Result<T, Error> + Send + 'static,
) -> Result<T, String> {
    let service = app.config().identifier.clone();
    tauri::async_runtime::spawn_blocking(move || entry(&service).and_then(|entry| action(&entry)))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn load_api_key(app: AppHandle) -> Result<Option<String>, String> {
    with_entry(&app, load).await
}

#[tauri::command]
pub async fn store_api_key(app: AppHandle, key: String) -> Result<(), String> {
    if key.len() > MAX_LENGTH {
        return Err("The key is too long".into());
    }
    with_entry(&app, move |entry| store(entry, &key)).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use keyring_core::{api::CredentialStoreApi, mock};

    fn check(entry: &Entry) {
        store(entry, "").unwrap();
        assert_eq!(load(entry).unwrap(), None);
        store(entry, "first").unwrap();
        store(entry, "second").unwrap();
        assert_eq!(load(entry).unwrap().as_deref(), Some("second"));
        store(entry, "").unwrap();
        assert_eq!(load(entry).unwrap(), None);
    }

    /// Run by the CI with "--ignored"
    #[test]
    #[ignore = "uses the keychain of the system"]
    fn uses_the_keychain_of_the_system() {
        check(&entry("org.nogi.defineeditor.test").unwrap());
    }

    #[test]
    fn stores_replaces_and_removes_the_key() {
        let entry = mock::Store::new()
            .unwrap()
            .build("service", USER, None)
            .unwrap();
        check(&entry);
    }
}
