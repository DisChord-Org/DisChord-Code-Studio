use std::fs;
use std::path::{Path, PathBuf};

use tauri::Manager;
#[cfg(not(target_os = "windows"))]
use log::{info, warn};

pub fn bin_dir(app_handle: &tauri::AppHandle) -> Option<PathBuf> {
    let home = app_handle.path().home_dir().ok()?;
    Some(if cfg!(windows) { home.join(".dischord").join("bin") } else { home.join(".local").join("bin") })
}

pub fn chord_binary_path(app_handle: &tauri::AppHandle) -> Option<PathBuf> {
    let dir = bin_dir(app_handle)?;
    let filename = if cfg!(windows) { "chord.exe" } else { "chord" };
    Some(dir.join(filename))
}

pub fn compiler_binary_path(app_handle: &tauri::AppHandle) -> Option<PathBuf> {
    let dir = bin_dir(app_handle)?;
    let filename = if cfg!(windows) { "dischord-compiler.exe" } else { "dischord-compiler" };
    Some(dir.join(filename))
}

pub fn looks_like_valid_binary(path: &Path) -> bool {
    let Ok(metadata) = fs::metadata(path) else { return false };
    if metadata.len() < 1024 {
        return false;
    }

    #[cfg(target_os = "windows")]
    {
        use std::io::Read;
        let Ok(mut file) = fs::File::open(path) else { return false };
        let mut header = [0u8; 2];
        if file.read_exact(&mut header).is_err() {
            return false;
        }
        &header == b"MZ"
    }

    // Mach-O (32/64 bit, big/little endian) or a universal ("fat") binary.
    #[cfg(target_os = "macos")]
    {
        use std::io::Read;
        const MACHO_MAGICS: [[u8; 4]; 6] = [
            [0xFE, 0xED, 0xFA, 0xCE],
            [0xFE, 0xED, 0xFA, 0xCF],
            [0xCE, 0xFA, 0xED, 0xFE],
            [0xCF, 0xFA, 0xED, 0xFE],
            [0xCA, 0xFE, 0xBA, 0xBE],
            [0xBE, 0xBA, 0xFE, 0xCA],
        ];
        let Ok(mut file) = fs::File::open(path) else { return false };
        let mut header = [0u8; 4];

        if file.read_exact(&mut header).is_err() {
            return false;
        }
        
        return MACHO_MAGICS.contains(&header);
    }

    // ELF.
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        use std::io::Read;
        let Ok(mut file) = fs::File::open(path) else { return false };
        let mut header = [0u8; 4];
        if file.read_exact(&mut header).is_err() {
            return false;
        }
        &header == b"\x7FELF"
    }
}

/// Node.js folder. On Windows it stays inside `~/.dischord/bin`; on Unix it has its
/// own folder so it never shares `~/.local/bin` (which also holds the user's binaries).
pub fn node_dir(app_handle: &tauri::AppHandle) -> Option<PathBuf> {
    if cfg!(windows) {
        Some(bin_dir(app_handle)?.join("node"))
    } else {
        let home = app_handle.path().home_dir().ok()?;
        Some(unix_node_dir(&home))
    }
}

pub(super) fn unix_node_dir(home: &Path) -> PathBuf {
    home.join(".local").join("share").join("dischord").join("node")
}

/// folder where Unix versions prior to the move kept Node.js (`~/.local/bin/node`).
#[cfg_attr(windows, allow(dead_code))]
pub(super) fn legacy_node_dir(home: &Path) -> PathBuf {
    home.join(".local").join("bin").join("node")
}

/// One-time migration of Node.js from `~/.local/bin/node` to its own folder (Unix only).
/// Only a *directory* named `node` is touched; a loose `node` binary is never moved.
#[cfg(not(target_os = "windows"))]
pub fn migrate_legacy_node(app_handle: &tauri::AppHandle) {
    let Ok(home) = app_handle.path().home_dir() else { return };
    match migrate_dir(&legacy_node_dir(&home), &unix_node_dir(&home)) {
        Ok(true) => info!("Node.js migrado a {:?}", unix_node_dir(&home)),
        Ok(false) => {}
        Err(e) => warn!("No se pudo migrar la instalación antigua de Node.js: {}", e),
    }
}

/// Moves `old` to `new` if `old` is a directory and `new` does not exist.
/// Returns whether a migration happened.
#[cfg_attr(windows, allow(dead_code))]
pub(super) fn migrate_dir(old: &Path, new: &Path) -> std::io::Result<bool> {
    if !old.is_dir() || fs::symlink_metadata(new).is_ok() {
        return Ok(false);
    }
    if let Some(parent) = new.parent() {
        fs::create_dir_all(parent)?;
    }
    if fs::rename(old, new).is_ok() {
        return Ok(true);
    }
    // rename fails across devices: copy and then remove the original.
    #[cfg(unix)]
    {
        if let Err(e) = copy_dir_recursive(old, new) {
            let _ = fs::remove_dir_all(new);
            return Err(e);
        }
        fs::remove_dir_all(old)?;
        Ok(true)
    }
    #[cfg(not(unix))]
    {
        Err(std::io::Error::other("no se pudo mover la carpeta"))
    }
}

#[cfg(unix)]
fn copy_dir_recursive(from: &Path, to: &Path) -> std::io::Result<()> {
    fs::create_dir_all(to)?;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        let kind = entry.file_type()?;
        if kind.is_symlink() {
            std::os::unix::fs::symlink(fs::read_link(entry.path())?, &target)?;
        } else if kind.is_dir() {
            copy_dir_recursive(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), &target)?;
        }
    }
    Ok(())
}

pub fn node_binary_path(app_handle: &tauri::AppHandle) -> Option<PathBuf> {
    let dir = node_dir(app_handle)?;
    Some(if cfg!(windows) { dir.join("node.exe") } else { dir.join("bin").join("node") })
}

/// Folder of the standalone pnpm. Same layout rule as Node.js: inside `~/.dischord/bin` on
/// Windows, its own folder on Unix so it never mixes with the user's `~/.local/bin`.
pub fn pnpm_dir(app_handle: &tauri::AppHandle) -> Option<PathBuf> {
    if cfg!(windows) {
        Some(bin_dir(app_handle)?.join("pnpm"))
    } else {
        let home = app_handle.path().home_dir().ok()?;
        Some(home.join(".local").join("share").join("dischord").join("pnpm"))
    }
}

pub fn pnpm_binary_path(app_handle: &tauri::AppHandle) -> Option<PathBuf> {
    Some(pnpm_dir(app_handle)?.join(if cfg!(windows) { "pnpm.exe" } else { "pnpm" }))
}

/// Name of the standalone pnpm archive published in the GitHub release for an OS and
/// architecture (`std::env::consts` values). It is a `.zip` on Windows and `.tar.gz` elsewhere.
pub fn pnpm_asset_name(os: &str, arch: &str) -> Result<String, String> {
    let (os_part, ext) = match os {
        "windows" => ("win32", "zip"),
        "macos" => ("darwin", "tar.gz"),
        "linux" => ("linux", "tar.gz"),
        _ => return Err(format!("No hay un pnpm independiente para {}-{}.", os, arch)),
    };
    let arch_part = match arch {
        "x86_64" => "x64",
        "aarch64" => "arm64",
        _ => return Err(format!("No hay un pnpm independiente para {}-{}.", os, arch)),
    };
    Ok(format!("pnpm-{}-{}.{}", os_part, arch_part, ext))
}
