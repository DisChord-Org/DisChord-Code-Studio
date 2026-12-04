use std::path::Path;
use std::process::{Child, Command};
#[cfg(not(target_os = "windows"))]
use std::time::Duration;

use log::debug;
#[cfg(target_os = "windows")]
use log::error;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

use super::{build_path_env, chord_binary_path, node_binary_path, pnpm_binary_path};

#[cfg(target_os = "windows")]
pub const CREATE_NO_WINDOW: u32 = 0x08000000;

pub fn silent_command(program: impl AsRef<std::ffi::OsStr>) -> Command {
    #[cfg_attr(not(target_os = "windows"), allow(unused_mut))]
    let mut command = Command::new(program);
    #[cfg(target_os = "windows")]
    command.creation_flags(CREATE_NO_WINDOW);
    command
}

#[cfg(not(target_os = "windows"))]
const KILL_GRACE_PERIOD: Duration = Duration::from_secs(2);

pub const NPM_ENV_VARS_TO_STRIP: &[&str] = &[
    "COREPACK_ROOT",
    "COREPACK_ENABLE_STRICT",
    "COREPACK_ENABLE_AUTO_PIN",
    "COREPACK_ENABLE_NETWORK",
    "COREPACK_NPM_REGISTRY",
    "COREPACK_NPM_TOKEN",
    "npm_config_user_agent",
    "npm_execpath",
    "npm_node_execpath",
    "npm_config_prefix",
    "npm_config_global_prefix",
    "npm_package_json",
    "npm_lifecycle_event",
    "npm_lifecycle_script",
    "PNPM_HOME",
    "PNPM_SCRIPT_SRC_DIR",
];

pub fn strip_npm_env(cmd: &mut Command) {
    for var in NPM_ENV_VARS_TO_STRIP {
        cmd.env_remove(var);
    }
}

pub fn resolve_chord_command(app_handle: &tauri::AppHandle) -> Command {
    let mut command = match chord_binary_path(app_handle).filter(|p| p.exists()) {
        Some(path) => silent_command(path),
        None => silent_command("chord"),
    };

    if let Some(path) = build_path_env(app_handle) {
        command.env("PATH", path);
    }
    command
}

/// The standalone pnpm needs no Node.js: it is a native launcher with its `dist/` next to it.
pub fn pnpm_command(app_handle: &tauri::AppHandle) -> Option<Command> {
    let binary = pnpm_binary_path(app_handle)?;
    if !binary.exists() {
        return None;
    }
    let mut cmd = silent_command(&binary);
    strip_npm_env(&mut cmd);
    Some(cmd)
}

pub fn command_works(mut cmd: Command, label: &str) -> bool {
    use std::process::Stdio;
    match cmd.arg("--version").stdout(Stdio::piped()).stderr(Stdio::piped()).output() {
        Ok(output) if output.status.success() => true,
        Ok(output) => {
            debug!(
                "Comprobación de '{}' falló (código {:?}). stdout: {:?} | stderr: {:?}",
                label,
                output.status.code(),
                String::from_utf8_lossy(&output.stdout).trim(),
                String::from_utf8_lossy(&output.stderr).trim()
            );
            false
        }
        Err(e) => {
            debug!("No se pudo lanzar la comprobación de '{}': {}", label, e);
            false
        }
    }
}

pub fn is_node_installed(app_handle: &tauri::AppHandle) -> bool {
    match node_binary_path(app_handle) {
        Some(path) if path.exists() => command_works(silent_command(&path), "node"),
        _ => false,
    }
}

pub fn is_pnpm_installed(app_handle: &tauri::AppHandle) -> bool {
    match pnpm_command(app_handle) {
        Some(cmd) => command_works(cmd, "pnpm"),
        None => false,
    }
}

#[cfg(target_os = "windows")]
pub fn default_shell() -> String {
    "powershell.exe".to_string()
}
#[cfg(not(target_os = "windows"))]
pub fn default_shell() -> String {
    std::env::var("SHELL").unwrap_or_else(|_| "/bin/sh".to_string())
}

#[cfg(target_os = "windows")]
pub fn open_in_file_manager(path: &Path) -> std::io::Result<Child> {
    silent_command("explorer").arg(path).spawn()
}
#[cfg(target_os = "macos")]
pub fn open_in_file_manager(path: &Path) -> std::io::Result<Child> {
    silent_command("open").arg(path).spawn()
}
#[cfg(not(any(target_os = "windows", target_os = "macos")))]
pub fn open_in_file_manager(path: &Path) -> std::io::Result<Child> {
    silent_command("xdg-open").arg(path).spawn()
}

#[cfg(target_os = "windows")]
pub fn isolate_process_group(_command: &mut Command) {}
#[cfg(not(target_os = "windows"))]
pub fn isolate_process_group(command: &mut Command) {
    use std::os::unix::process::CommandExt;
    command.process_group(0);
}

#[cfg(target_os = "windows")]
pub fn terminate_process_tree(child: &mut Child) {
    let pid = child.id();
    let res = silent_command("taskkill").arg("/F").arg("/T").arg("/PID").arg(pid.to_string()).spawn();
    if res.is_err() {
        error!("Fallo al ejecutar taskkill para PID {}", pid);
        let _ = child.kill();
    }
}

#[cfg(not(target_os = "windows"))]
pub fn terminate_process_tree(child: &mut Child) {
    let group = child.id() as libc::pid_t;
    unsafe { libc::killpg(group, libc::SIGTERM) };
    std::thread::spawn(move || {
        std::thread::sleep(KILL_GRACE_PERIOD);
        unsafe { libc::killpg(group, libc::SIGKILL) };
    });
}
