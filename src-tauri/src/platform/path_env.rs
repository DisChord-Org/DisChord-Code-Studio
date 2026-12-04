#[cfg(not(target_os = "windows"))]
use std::fs;
use std::path::{Path, PathBuf};

use log::info;

#[cfg(target_os = "windows")]
use winreg::enums::*;
#[cfg(target_os = "windows")]
use winreg::RegKey;
#[cfg(target_os = "windows")]
use windows_sys::Win32::UI::WindowsAndMessaging::{SendMessageTimeoutW, HWND_BROADCAST, WM_SETTINGCHANGE, SMTO_ABORTIFHUNG};

use super::{bin_dir, node_dir, pnpm_dir};

fn node_exec_dir(app_handle: &tauri::AppHandle) -> Option<PathBuf> {
    let dir = node_dir(app_handle)?;
    Some(if cfg!(windows) { dir } else { dir.join("bin") })
}

pub fn build_path_env(app_handle: &tauri::AppHandle) -> Option<std::ffi::OsString> {
    let mut path_entries = Vec::new();
    if let Some(dir) = bin_dir(app_handle) {
        path_entries.push(dir);
    }
    if let Some(dir) = pnpm_dir(app_handle) {
        path_entries.push(dir);
    }
    if let Some(dir) = node_exec_dir(app_handle) {
        path_entries.push(dir);
    }
    if let Some(system_path) = std::env::var_os("PATH") {
        path_entries.extend(std::env::split_paths(&system_path));
    }
    std::env::join_paths(path_entries).ok()
}

#[cfg(target_os = "windows")]
pub fn register_bin_dir_in_path(bin_dir: &Path) -> Result<(), Box<dyn std::error::Error>> {
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (env, _) = hkcu.create_subkey("Environment")?;

    let current_path: String = env.get_value("Path").unwrap_or_default();
    let value_type = env.get_raw_value("Path").map(|v| v.vtype).unwrap_or(REG_EXPAND_SZ);
    let bin_dir_str = bin_dir.to_string_lossy().to_string();

    let already_present = current_path
        .split(';')
        .map(str::trim)
        .any(|entry| entry.eq_ignore_ascii_case(&bin_dir_str));

    if already_present {
        return Ok(());
    }

    info!("Añadiendo {:?} al PATH de Windows", bin_dir);
    let new_path = if current_path.is_empty() {
        bin_dir_str
    } else {
        format!("{};{}", current_path.trim_end_matches(';'), bin_dir_str)
    };

    let bytes: Vec<u8> = new_path
        .encode_utf16()
        .chain(std::iter::once(0))
        .flat_map(|unit| unit.to_le_bytes())
        .collect();
    env.set_raw_value("Path", &winreg::RegValue { bytes, vtype: value_type })?;

    let paths = std::env::var_os("PATH").unwrap_or_default();
    let mut split_paths: Vec<_> = std::env::split_paths(&paths).collect();
    if !split_paths.iter().any(|p| p == bin_dir) {
        split_paths.push(bin_dir.to_path_buf());
        let new_os_path = std::env::join_paths(split_paths)?;
        std::env::set_var("PATH", new_os_path);
    }

    unsafe {
        let env_str: Vec<u16> = "Environment\0".encode_utf16().collect();
        SendMessageTimeoutW(
            HWND_BROADCAST as _,
            WM_SETTINGCHANGE,
            0,
            env_str.as_ptr() as isize,
            SMTO_ABORTIFHUNG,
            5000,
            std::ptr::null_mut(),
        );
    }

    info!("PATH actualizado y notificado al sistema.");
    Ok(())
}

#[cfg(not(target_os = "windows"))]
pub fn register_bin_dir_in_path(bin_dir: &Path) -> Result<(), Box<dyn std::error::Error>> {
    let Some(home) = std::env::var_os("HOME").map(PathBuf::from) else {
        return Ok(());
    };

    const MARKER: &str = "# Añadido por DisChord Code Studio";
    let bin_dir_str = bin_dir.to_string_lossy();
    let export_block = format!("\n{}\nexport PATH=\"{}:$PATH\"\n", MARKER, bin_dir_str);

    let shell = std::env::var("SHELL").unwrap_or_default();
    let profiles: Vec<PathBuf> = if shell.contains("zsh") {
        vec![home.join(".zshrc"), home.join(".zprofile")]
    } else if shell.contains("bash") {
        vec![home.join(".bash_profile"), home.join(".bashrc")]
    } else {
        vec![home.join(".profile")]
    };

    for profile in profiles {
        let existing = fs::read_to_string(&profile).unwrap_or_default();
        if existing.contains(MARKER) {
            continue;
        }

        let mut contents = existing;
        if !contents.is_empty() && !contents.ends_with('\n') {
            contents.push('\n');
        }
        contents.push_str(&export_block);

        fs::write(&profile, contents)?;
        info!("PATH actualizado en {:?}", profile);
    }

    Ok(())
}
