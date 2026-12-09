use std::path::{Component, Path, PathBuf};

use tauri::Manager;

const WORKFLOWS_DIR_NAME: &str = "DisChord-Workflows";

pub fn workflows_root(app_handle: &tauri::AppHandle) -> PathBuf {
    let mut path = app_handle
        .path()
        .document_dir()
        .or_else(|_| std::env::current_dir())
        .unwrap_or_else(|_| PathBuf::from("."));
    path.push(WORKFLOWS_DIR_NAME);
    path
}

pub fn to_slashes(path: &Path) -> String {
    let text = path.to_string_lossy();
    if cfg!(windows) { text.replace('\\', "/") } else { text.into_owned() }
}

pub fn project_path(app_handle: &tauri::AppHandle, project_name: &str) -> PathBuf {
    let mut path = workflows_root(app_handle);
    path.push(project_name);
    path
}

pub fn is_inside_project(relative: &str) -> bool {
    Path::new(relative)
        .components()
        .all(|c| matches!(c, Component::Normal(_) | Component::CurDir))
}

fn escapes_root(root: &Path, full: &Path) -> bool {
    let Ok(root) = root.canonicalize() else { return false };
    let Some(existing) = full.ancestors().find(|p| p.exists()) else { return false };
    match existing.canonicalize() {
        Ok(resolved) => !resolved.starts_with(&root),
        Err(_) => true,
    }
}

pub fn resolve_in_project(app_handle: &tauri::AppHandle, project_name: &str, relative: &str) -> Result<PathBuf, String> {
    let single_name = Path::new(project_name).components().count() == 1;
    if project_name.is_empty() || !single_name || !is_inside_project(project_name) || !is_inside_project(relative) {
        return Err("Ruta no válida.".into());
    }

    let root = project_path(app_handle, project_name);
    let full = root.join(relative);
    if escapes_root(&root, &full) {
        return Err("Ruta no válida.".into());
    }
    Ok(full)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn relative_paths_must_stay_inside() {
        assert!(is_inside_project("src/main.chord"));
        assert!(is_inside_project("./src"));
        assert!(is_inside_project(""));
        assert!(!is_inside_project("../other"));
        assert!(!is_inside_project("src/../../other"));
        assert!(!is_inside_project("/etc/passwd"));
    }

    #[test]
    fn escapes_root_follows_the_real_location() {
        let root = std::env::temp_dir().join(format!("dischord-paths-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(root.join("src")).unwrap();

        assert!(!escapes_root(&root, &root.join("src/new.chord")));
        assert!(!escapes_root(&root, &root.join("missing/deeper/file")));
        assert!(escapes_root(&root, &std::env::temp_dir().join("outside")));

        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(std::env::temp_dir(), root.join("link")).unwrap();
            assert!(escapes_root(&root, &root.join("link/file")), "a symlink out of the project must not count as inside");
        }

        fs::remove_dir_all(&root).unwrap();
    }
}
