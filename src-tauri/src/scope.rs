//! Keeps the files and folders which the user has chosen in dialogs accessible after a restart.
//! Replaces tauri-plugin-persisted-scope and reads and writes the same file.

use std::{fs, path::Path, sync::Mutex};

use tauri::{fs::Scope, Manager, Runtime};
use tauri_plugin_fs::FsExt;

const FILE: &str = ".persisted-scope";

/// Two lists of strings; the lengths of the lists and of the strings are 64 bit little endian numbers
fn encode(lists: [&[String]; 2]) -> Vec<u8> {
    let mut data = Vec::new();
    for list in lists {
        data.extend((list.len() as u64).to_le_bytes());
        for text in list {
            data.extend((text.len() as u64).to_le_bytes());
            data.extend(text.as_bytes());
        }
    }
    data
}

fn decode(mut data: &[u8]) -> Option<[Vec<String>; 2]> {
    fn number(data: &mut &[u8]) -> Option<usize> {
        let (number, rest) = data.split_first_chunk::<8>()?;
        *data = rest;
        usize::try_from(u64::from_le_bytes(*number)).ok()
    }
    fn list(data: &mut &[u8]) -> Option<Vec<String>> {
        let mut texts = Vec::new();
        for _ in 0..number(data)? {
            let length = number(data)?;
            let (text, rest) = data.split_at_checked(length)?;
            *data = rest;
            texts.push(String::from_utf8(text.to_vec()).ok()?);
        }
        Some(texts)
    }
    let lists = [list(&mut data)?, list(&mut data)?];
    data.is_empty().then_some(lists)
}

/// The path of a pattern of the scope: its special characters are written as `[*]`
fn unescape(pattern: &str) -> String {
    let mut path = String::with_capacity(pattern.len());
    let mut rest = pattern;
    while let Some(first) = rest.chars().next() {
        let bytes = rest.as_bytes();
        if bytes.len() > 2 && first == '[' && b"[]?*".contains(&bytes[1]) && bytes[2] == b']' {
            path.push(char::from(bytes[1]));
            rest = &rest[3..];
        } else {
            path.push(first);
            rest = &rest[first.len_utf8()..];
        }
    }
    path
}

/// The path, and for a folder whether the pattern includes its subfolders
fn target(pattern: &str) -> (String, Option<bool>) {
    for (suffix, recursive) in [("**", true), ("*", false)] {
        if let Some(folder) = pattern.strip_suffix(suffix) {
            let trimmed = folder.trim_end_matches(std::path::is_separator);
            // The root of a disk needs its separator
            let folder = if trimmed.is_empty() || trimmed.ends_with(':') {
                folder
            } else {
                trimmed
            };
            return (unescape(folder), Some(recursive));
        }
    }
    (unescape(pattern), None)
}

fn restore(scope: &Scope, data: &[u8]) {
    let Some([allowed, forbidden]) = decode(data) else {
        return;
    };
    // A path which cannot be added has to be chosen again
    for pattern in &allowed {
        let _ = match target(pattern) {
            (path, None) => scope.allow_file(path),
            (path, Some(recursive)) => scope.allow_directory(path, recursive),
        };
    }
    for pattern in &forbidden {
        let _ = match target(pattern) {
            (path, None) => scope.forbid_file(path),
            (path, Some(recursive)) => scope.forbid_directory(path, recursive),
        };
    }
}

fn save(scope: &Scope, file: &Path) -> std::io::Result<()> {
    let texts = |patterns: std::collections::HashSet<_>| -> Vec<String> {
        patterns
            .iter()
            .map(|pattern: &tauri::fs::Pattern| pattern.to_string())
            .collect()
    };
    let data = encode([
        &texts(scope.allowed_patterns()),
        &texts(scope.forbidden_patterns()),
    ]);
    if let Some(folder) = file.parent() {
        fs::create_dir_all(folder)?;
    }
    let new = file.with_extension("new");
    fs::write(&new, data)?;
    fs::rename(&new, file)
}

/// Has to be registered after the plugin of the file system
pub fn init<R: Runtime>() -> tauri::plugin::TauriPlugin<R> {
    tauri::plugin::Builder::new("scope")
        .setup(|app, _| {
            let file = app.path().app_data_dir()?.join(FILE);
            let scope = app.fs_scope();
            // The windows must not give themselves access to more
            scope.forbid_file(&file)?;
            scope.forbid_file(file.with_extension("new"))?;
            if let Ok(data) = fs::read(&file) {
                restore(&scope, &data);
            }
            let app = app.clone();
            let writing = Mutex::new(());
            scope.listen(move |_| {
                let _one = writing.lock().unwrap();
                if let Err(error) = save(&app.fs_scope(), &file) {
                    eprintln!("The list of the accessible files was not saved: {error}");
                }
            });
            Ok(())
        })
        .build()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_format_of_the_plugin() {
        // bincode 1 of (vec!["/a"], vec!["é*"])
        let data =
            b"\x01\0\0\0\0\0\0\0\x02\0\0\0\0\0\0\0/a\x01\0\0\0\0\0\0\0\x03\0\0\0\0\0\0\0\xc3\xa9*";
        let lists = [vec!["/a".to_string()], vec!["é*".to_string()]];
        assert_eq!(decode(data), Some(lists.clone()));
        assert_eq!(encode([&lists[0], &lists[1]]), data);
        for end in 0..data.len() {
            assert_eq!(decode(&data[..end]), None);
        }
        assert_eq!(decode(&[0xff; 40]), None);
    }

    #[test]
    fn finds_the_paths_of_patterns() {
        assert_eq!(target("/a/b[[]1[]].xml"), ("/a/b[1].xml".into(), None));
        assert_eq!(target("/a/b[*]"), ("/a/b*".into(), None));
        assert_eq!(target("/é/[?]/*"), ("/é/?".into(), Some(false)));
        assert_eq!(target("/a/b/**"), ("/a/b".into(), Some(true)));
        assert_eq!(target("/**"), ("/".into(), Some(true)));
        #[cfg(windows)]
        {
            assert_eq!(target(r"\\[?]\C:\a\**"), (r"\\?\C:\a".into(), Some(true)));
            assert_eq!(target(r"C:\*"), (r"C:\".into(), Some(false)));
        }
    }

    #[test]
    fn restores_what_was_saved() {
        let folder = std::env::temp_dir().join(format!("define-scope-{}", std::process::id()));
        let study = folder.join("study [1]");
        fs::create_dir_all(study.join("deep")).unwrap();
        for file in [
            "one[1].xml",
            "study [1]/a.xml",
            "study [1]/deep/b.xml",
            "other.xml",
        ] {
            fs::write(folder.join(file), "").unwrap();
        }
        let new_scope = || {
            let app = tauri::test::mock_app();
            Scope::new(&app, &tauri::utils::config::FsScope::default()).unwrap()
        };
        let scope = new_scope();
        scope.allow_file(folder.join("one[1].xml")).unwrap();
        scope.allow_directory(&study, false).unwrap();
        scope.forbid_file(folder.join("secret")).unwrap();
        let file = folder.join("data/.persisted-scope");
        save(&scope, &file).unwrap();

        let restored = new_scope();
        restore(&restored, &fs::read(&file).unwrap());
        // On Windows, restoring adds the paths without \\?\ which are the same files
        assert!(restored
            .allowed_patterns()
            .is_superset(&scope.allowed_patterns()));
        assert!(restored
            .forbidden_patterns()
            .is_superset(&scope.forbidden_patterns()));
        assert!(restored.is_allowed(folder.join("one[1].xml")));
        assert!(restored.is_allowed(study.join("a.xml")));
        assert!(!restored.is_allowed(study.join("deep/b.xml")));
        assert!(!restored.is_allowed(folder.join("other.xml")));
        fs::remove_dir_all(folder).unwrap();
    }
}
