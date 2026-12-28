//! The data of the previous (Electron) version of the application, which can be copied into the
//! staging folder of a restore. The old folder is only read, and links in it are not followed.

use std::{
    fs, io,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

use tauri::{AppHandle, Manager};

/// The Electron app's userData folder, below the system's configuration folder
const OLD_FOLDER: &str = "Visual Define-XML Editor";
/// What is copied: these files, and the files with these extensions in these folders
const FILES: [&str; 2] = ["state.json", "stdConstantExtensions.json"];
const FOLDERS: [(&str, &str); 2] = [("defines", "nogz"), ("controlledTerminology", "zip")];

struct Entry {
    /// Relative to the old folder
    name: PathBuf,
    folder: Option<&'static str>,
    size: u64,
    modified: Option<SystemTime>,
}

#[derive(Debug, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summary {
    defines: usize,
    terminology: usize,
    size: u64,
    /// Milliseconds since 1970
    modified: u64,
    started_with_file: bool,
}

/// The metadata of a path itself: None if there is nothing
fn metadata(path: &Path) -> io::Result<Option<fs::Metadata>> {
    match fs::symlink_metadata(path) {
        Ok(metadata) => Ok(Some(metadata)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

/// A link to a folder or to a file is neither a folder nor a file here
fn entry(old: &Path, name: PathBuf, folder: Option<&'static str>) -> io::Result<Option<Entry>> {
    Ok(metadata(&old.join(&name))?
        .filter(fs::Metadata::is_file)
        .map(|m| Entry {
            name,
            folder,
            size: m.len(),
            modified: m.modified().ok(),
        }))
}

/// The files to copy. Empty if there is no old data, which needs a state.json.
fn list(old: &Path) -> io::Result<Vec<Entry>> {
    let mut entries = Vec::new();
    if !metadata(old)?.is_some_and(|m| m.is_dir()) {
        return Ok(entries);
    }
    for name in FILES {
        entries.extend(entry(old, name.into(), None)?);
    }
    if !entries.iter().any(|e| e.name == Path::new("state.json")) {
        return Ok(Vec::new());
    }
    for (folder, extension) in FOLDERS {
        if !metadata(&old.join(folder))?.is_some_and(|m| m.is_dir()) {
            continue;
        }
        for item in fs::read_dir(old.join(folder))? {
            let file_name = item?.file_name();
            let path = Path::new(&file_name);
            let wanted = !file_name.to_string_lossy().starts_with('.')
                && path
                    .extension()
                    .is_some_and(|e| e.eq_ignore_ascii_case(extension));
            if wanted {
                entries.extend(entry(old, Path::new(folder).join(path), Some(folder))?);
            }
        }
    }
    Ok(entries)
}

fn summary(old: &Path) -> io::Result<Option<Summary>> {
    let entries = list(old)?;
    if entries.is_empty() {
        return Ok(None);
    }
    let count = |folder| entries.iter().filter(|e| e.folder == Some(folder)).count();
    Ok(Some(Summary {
        defines: count("defines"),
        terminology: count("controlledTerminology"),
        size: entries.iter().map(|e| e.size).sum(),
        modified: entries
            .iter()
            .filter_map(|e| e.modified?.duration_since(UNIX_EPOCH).ok())
            .max()
            .map_or(0, |d| u64::try_from(d.as_millis()).unwrap_or(0)),
        started_with_file: false,
    }))
}

/// A new file with default permissions, so the copy of a read-only file can be written
fn copy_file(from: &Path, to: &Path) -> io::Result<()> {
    let mut source = fs::File::open(from)?;
    let mut target = fs::File::options().write(true).create_new(true).open(to)?;
    io::copy(&mut source, &mut target)?;
    target.sync_all()
}

/// Copies the old data into the empty staging folder and returns the names created in it
fn copy(old: &Path, staging: &Path) -> Result<Vec<String>, String> {
    let failed = |path: &Path, error: io::Error| match error.kind() {
        io::ErrorKind::StorageFull | io::ErrorKind::QuotaExceeded => {
            "there is not enough free disk space".to_string()
        }
        _ => format!("{}: {error}", path.display()),
    };
    let entries = list(old).map_err(|e| failed(old, e))?;
    if entries.is_empty() {
        return Err("there is no data of the previous version".into());
    }
    if !metadata(staging)
        .map_err(|e| failed(staging, e))?
        .is_some_and(|m| m.is_dir())
    {
        return Err(format!("{}: not a folder", staging.display()));
    }
    // The defines folder is always replaced, the terminology only if there is some
    let mut names = vec!["defines".to_string()];
    for e in &entries {
        let top = e.folder.map_or(e.name.as_path(), Path::new);
        let top = top.to_string_lossy().into_owned();
        if !names.contains(&top) {
            names.push(top);
        }
    }
    for (folder, _) in FOLDERS {
        if names.iter().any(|n| n == folder) {
            let path = staging.join(folder);
            fs::create_dir(&path).map_err(|e| failed(&path, e))?;
        }
    }
    for e in &entries {
        let from = old.join(&e.name);
        copy_file(&from, &staging.join(&e.name)).map_err(|error| failed(&from, error))?;
    }
    Ok(names)
}

fn old_folder(app: &AppHandle) -> Result<PathBuf, String> {
    let config = app.path().config_dir().map_err(|e| e.to_string())?;
    Ok(config.join(OLD_FOLDER))
}

#[tauri::command]
pub async fn find_old_data(app: AppHandle) -> Result<Option<Summary>, String> {
    let old = old_folder(&app)?;
    let found = tauri::async_runtime::spawn_blocking(move || summary(&old))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| format!("the data of the previous version cannot be read: {e}"))?;
    Ok(found.map(|summary| Summary {
        started_with_file: crate::xml_argument(std::env::args_os()).is_some(),
        ..summary
    }))
}

/// The paths are not taken from the webview: the staging folder is the one of platform/restore.js
#[tauri::command]
pub async fn copy_old_data(app: AppHandle) -> Result<Vec<String>, String> {
    let old = old_folder(&app)?;
    let data = app.path().app_data_dir().map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || copy(&old, &data.join("restore-new")))
        .await
        .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Folder(PathBuf);

    impl Folder {
        fn new(name: &str) -> Self {
            let path =
                std::env::temp_dir().join(format!("define-old-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&path);
            fs::create_dir_all(path.join("staging")).unwrap();
            fs::create_dir_all(path.join("Old data ąčę/defines")).unwrap();
            fs::create_dir_all(path.join("Old data ąčę/controlledTerminology")).unwrap();
            Self(path)
        }

        fn old(&self) -> PathBuf {
            self.0.join("Old data ąčę")
        }

        fn staging(&self) -> PathBuf {
            self.0.join("staging")
        }

        fn write(&self, name: &str, content: &str) {
            fs::write(self.old().join(name), content).unwrap();
        }
    }

    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    /// Every path below a folder with its content and time of change
    fn snapshot(folder: &Path) -> Vec<(PathBuf, Option<Vec<u8>>, SystemTime)> {
        let mut result = Vec::new();
        for item in fs::read_dir(folder).unwrap() {
            let path = item.unwrap().path();
            let m = fs::symlink_metadata(&path).unwrap();
            if m.is_dir() {
                result.extend(snapshot(&path));
            }
            let content = m.is_file().then(|| fs::read(&path).unwrap());
            result.push((path, content, m.modified().unwrap()));
        }
        result.sort();
        result
    }

    #[test]
    fn copies_the_listed_files_and_leaves_the_old_folder_as_it_is() {
        let folder = Folder::new("copy");
        for name in [
            "state.json",
            "plugins.json",
            "temp.xml",
            "defines/Ž 1.nogz",
            "defines/a.nogz.x.tmp",
            "defines/.hidden.nogz",
            "controlledTerminology/ct.zip",
            "controlledTerminology/notes.txt",
        ] {
            folder.write(name, name);
        }
        fs::create_dir(folder.old().join("defines/folder.nogz")).unwrap();
        let state = folder.old().join("state.json");
        let mut permissions = fs::metadata(&state).unwrap().permissions();
        permissions.set_readonly(true);
        fs::set_permissions(&state, permissions).unwrap();

        let before = snapshot(&folder.old());
        let found = summary(&folder.old()).unwrap().unwrap();
        assert_eq!((found.defines, found.terminology), (1, 1));
        let names = [
            "state.json",
            "defines/Ž 1.nogz",
            "controlledTerminology/ct.zip",
        ];
        assert_eq!(found.size, names.map(str::len).iter().sum::<usize>() as u64);
        assert!(found.modified > 0);
        let mut names = copy(&folder.old(), &folder.staging()).unwrap();
        names.sort();
        assert_eq!(names, ["controlledTerminology", "defines", "state.json"]);
        assert_eq!(snapshot(&folder.old()), before);
        let copied: Vec<_> = snapshot(&folder.staging())
            .into_iter()
            .filter(|(_, content, _)| content.is_some())
            .map(|(path, ..)| path.strip_prefix(folder.staging()).unwrap().to_path_buf())
            .collect();
        assert_eq!(
            copied,
            [
                Path::new("controlledTerminology/ct.zip"),
                Path::new("defines/Ž 1.nogz"),
                Path::new("state.json")
            ]
        );
        let copy_of_state = fs::metadata(folder.staging().join("state.json")).unwrap();
        assert!(!copy_of_state.permissions().readonly());
    }

    #[test]
    fn needs_a_state_and_an_empty_staging_folder() {
        let folder = Folder::new("state");
        folder.write("defines/a.nogz", "a");
        assert!(summary(&folder.old()).unwrap().is_none());
        assert!(summary(&folder.0.join("missing")).unwrap().is_none());
        assert!(copy(&folder.old(), &folder.staging()).is_err());
        folder.write("state.json", "{}");
        assert!(copy(&folder.old(), &folder.0.join("missing")).is_err());
        fs::write(folder.staging().join("state.json"), "existing").unwrap();
        assert!(copy(&folder.old(), &folder.staging()).is_err());
        assert_eq!(
            fs::read(folder.staging().join("state.json")).unwrap(),
            b"existing"
        );
    }

    #[cfg(unix)]
    #[test]
    fn follows_no_links() {
        use std::os::unix::fs::symlink;

        let folder = Folder::new("links");
        let secret = folder.0.join("secret");
        fs::create_dir(&secret).unwrap();
        fs::write(secret.join("secret.zip"), "secret").unwrap();
        fs::write(secret.join("state.json"), "{}").unwrap();

        symlink(secret.join("state.json"), folder.old().join("state.json")).unwrap();
        assert!(summary(&folder.old()).unwrap().is_none());
        fs::remove_file(folder.old().join("state.json")).unwrap();

        folder.write("state.json", "{}");
        symlink(
            secret.join("secret.zip"),
            folder.old().join("defines/a.nogz"),
        )
        .unwrap();
        fs::remove_dir(folder.old().join("controlledTerminology")).unwrap();
        symlink(&secret, folder.old().join("controlledTerminology")).unwrap();
        assert_eq!(
            copy(&folder.old(), &folder.staging()).unwrap(),
            ["defines", "state.json"]
        );
        assert_eq!(
            fs::read_dir(folder.staging().join("defines"))
                .unwrap()
                .count(),
            0
        );

        let linked = folder.0.join("linked");
        symlink(folder.old(), &linked).unwrap();
        assert!(summary(&linked).unwrap().is_none());
    }
}
