use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::process::Stdio;

use log::{error, info, warn};
use serde::{Deserialize, Serialize};
use tauri::Emitter;

use crate::log_err::LogErr;
use crate::paths::resolve_in_project;
use crate::platform::{resolve_chord_command, strip_npm_env};

#[derive(Deserialize)]
struct RawVersionInfo {
    #[serde(rename = "isAudited")]
    is_audited: bool,
    #[serde(rename = "downloadUrl")]
    download_url: String,
    #[serde(rename = "createdAt")]
    created_at: i64,
}

#[derive(Deserialize)]
struct RawPackageEntry {
    name: String,
    description: String,
    #[serde(rename = "trustLevel")]
    trust_level: i32,
    repository: String,
    version: String,
    #[serde(rename = "isAudited")]
    is_audited: bool,
    versions: HashMap<String, RawVersionInfo>,
}

#[derive(Serialize, Clone)]
pub struct PackageVersion {
    pub tag: String,
    pub is_audited: bool,
    pub download_url: String,
    pub created_at: i64,
}

#[derive(Serialize, Clone)]
pub struct PackageEntry {
    pub name: String,
    pub description: String,
    pub trust_level: i32,
    pub repository: String,
    pub latest_version: String,
    pub is_audited: bool,
    pub versions: Vec<PackageVersion>,
}

impl From<RawPackageEntry> for PackageEntry {
    fn from(raw: RawPackageEntry) -> Self {
        let mut versions: Vec<PackageVersion> = raw
            .versions
            .into_iter()
            .map(|(tag, info)| PackageVersion {
                tag,
                is_audited: info.is_audited,
                download_url: info.download_url,
                created_at: info.created_at,
            })
            .collect();
        versions.sort_by_key(|v| std::cmp::Reverse(v.created_at));

        PackageEntry {
            name: raw.name,
            description: raw.description,
            trust_level: raw.trust_level,
            repository: raw.repository,
            latest_version: raw.version,
            is_audited: raw.is_audited,
            versions,
        }
    }
}

#[derive(Serialize, Clone)]
pub struct ProjectLibrary {
    pub name: String,
    pub version: String,
}

fn normalize_version(version: &str) -> String {
    let trimmed = version.trim();
    if trimmed.starts_with('v') {
        trimmed.to_string()
    } else {
        format!("v{}", trimmed)
    }
}

fn pkg_search_blocking(app_handle: &tauri::AppHandle, query: Option<String>, installed_only: bool) -> Result<Vec<PackageEntry>, String> {
    let mut command = resolve_chord_command(app_handle);
    strip_npm_env(&mut command);
    command.arg("pkg").arg("search").arg("--json");

    if installed_only {
        command.arg("-i");
    }
    if let Some(query) = query.filter(|q| !q.trim().is_empty()) {
        command.arg(query);
    }

    let output = command.output().log_err("No se pudo ejecutar 'chord pkg search'")?;
    let stdout = String::from_utf8_lossy(&output.stdout);

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let message = if stderr.trim().is_empty() { stdout.trim() } else { stderr.trim() };
        error!("'chord pkg search' falló: {}", message);
        return Err(message.to_string());
    }

    let trimmed = stdout.trim();
    if trimmed.is_empty() {
        return Ok(vec![]);
    }

    let raw: Vec<RawPackageEntry> = serde_json::from_str(trimmed)
        .map_err(|e| format!("No se pudo interpretar la respuesta de 'chord pkg search': {}", e))?;

    Ok(raw.into_iter().map(PackageEntry::from).collect())
}

#[tauri::command]
pub async fn pkg_search(app_handle: tauri::AppHandle, query: Option<String>, installed_only: bool) -> Result<Vec<PackageEntry>, String> {
    tauri::async_runtime::spawn_blocking(move || pkg_search_blocking(&app_handle, query, installed_only))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn list_project_libraries(app_handle: tauri::AppHandle, project_name: String) -> Result<Vec<ProjectLibrary>, String> {
    let lib_dir = resolve_in_project(&app_handle, &project_name, "lib")?;

    if !lib_dir.exists() {
        return Ok(vec![]);
    }

    let entries = fs::read_dir(&lib_dir).log_err("No se pudo leer la carpeta lib/ del proyecto")?;
    let mut libraries = Vec::new();

    for entry in entries.flatten() {
        let package_json = entry.path().join("package.json");
        if !package_json.exists() {
            continue;
        }

        let Ok(text) = fs::read_to_string(&package_json) else { continue };
        let Ok(json) = serde_json::from_str::<serde_json::Value>(&text) else { continue };

        let fallback_name = entry.file_name().to_string_lossy().to_string();
        let name = json.get("name").and_then(|v| v.as_str()).unwrap_or(&fallback_name).to_string();
        let raw_version = json.get("version").and_then(|v| v.as_str()).unwrap_or("").to_string();

        libraries.push(ProjectLibrary { name, version: normalize_version(&raw_version) });
    }

    Ok(libraries)
}

fn ensure_lib_gitignored(project_dir: &Path) {
    let gitignore_path = project_dir.join(".gitignore");
    let Ok(existing) = fs::read_to_string(&gitignore_path) else { return };

    if existing.lines().any(|line| line.trim() == "lib") {
        return;
    }

    let mut updated = existing;
    if !updated.is_empty() && !updated.ends_with('\n') {
        updated.push('\n');
    }
    updated.push_str("lib\n");

    if let Err(e) = fs::write(&gitignore_path, updated) {
        warn!("No se pudo añadir 'lib' a {:?}: {}", gitignore_path, e);
    }
}

#[derive(Deserialize)]
struct PkgLine {
    package: String,
    #[serde(default)]
    version: Option<String>,
    phase: String,
    #[serde(default)]
    percent: Option<f64>,
    #[serde(default)]
    current_bytes: Option<u64>,
    #[serde(default)]
    total_bytes: Option<u64>,
    #[serde(default)]
    message: Option<String>,
    #[serde(default)]
    path: Option<String>,
}

#[derive(Serialize, Clone)]
struct PkgProgressPayload {
    op: String,
    package: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    version: Option<String>,
    phase: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    percent: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    current_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    total_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    path: Option<String>,
}

#[derive(Serialize, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Debug)]
#[serde(rename_all = "snake_case")]
pub enum Severity {
    Info,
    Success,
    Error,
}

/// Why the CLI will not install a package unless the user accepts it (`--allow-unsigned`).
#[derive(Serialize, Clone, Copy, PartialEq, Eq, Debug)]
#[serde(rename_all = "snake_case")]
pub enum ConsentReason {
    /// The package is not signed.
    Unsigned,
    /// The package is signed, but it comes from a source DisChord has not verified (trust level Unknown).
    Untrusted,
}

/// The CLI reports the reason as a phase of its own, right before going on or giving up.
fn consent_reason(phase: &str) -> Option<ConsentReason> {
    match phase {
        "unsigned" => Some(ConsentReason::Unsigned),
        "untrusted" => Some(ConsentReason::Untrusted),
        _ => None,
    }
}

#[derive(Serialize, Clone)]
pub struct PkgResult {
    pub package: String,
    pub version: Option<String>,
    pub phase: String,
    pub message: Option<String>,
    pub severity: Severity,
    pub warned: bool,
    /// Set when the CLI flagged the package as needing the user's consent.
    pub consent: Option<ConsentReason>,
}

#[derive(Serialize)]
pub struct PkgOpOutcome {
    pub success: bool,
    pub changed: bool,
    /// The operation only failed because a package needs the user's consent: ask, then run it again allowing it.
    pub needs_consent: bool,
    pub output: String,
    pub results: Vec<PkgResult>,
}

fn phase_severity(op: &str, phase: &str) -> Option<Severity> {
    match phase {
        "done" | "linked" | "synced" | "uninstalled" | "unlinked" => Some(Severity::Success),
        "already_installed" | "already_linked" | "not_linked" | "version_not_installed" => Some(Severity::Info),
        "not_installed" if op == "uninstall" => Some(Severity::Info),
        "not_installed" | "not_found" | "invalid_signature" | "error" => Some(Severity::Error),
        _ => None,
    }
}

/// `consent_given` tells whether the operation already ran with `--allow-unsigned`: a failure then is never a request for consent.
fn summarize(op: &str, root: Option<&str>, events: &[PkgLine], exit_ok: bool, consent_given: bool) -> PkgOpOutcome {
    let mut results: Vec<PkgResult> = Vec::new();

    for event in events {
        let severity = phase_severity(op, &event.phase);

        let index = match results.iter().position(|r| r.package == event.package) {
            Some(index) => index,
            None => {
                results.push(PkgResult {
                    package: event.package.clone(),
                    version: None,
                    phase: event.phase.clone(),
                    message: None,
                    severity: Severity::Info,
                    warned: false,
                    consent: None,
                });
                results.len() - 1
            }
        };
        let result = &mut results[index];

        result.phase = event.phase.clone();
        if event.version.is_some() {
            result.version = event.version.clone();
        }
        if let Some(reason) = consent_reason(&event.phase) {
            result.warned = true;
            result.consent = Some(reason);
        }

        if let Some(severity) = severity {
            result.severity = result.severity.max(severity);

            if event.message.is_some() && (severity == Severity::Error || result.severity != Severity::Error) {
                result.message = event.message.clone();
            }
        }
    }

    let reached_outcome = |name: &str| {
        events.iter().any(|e| e.package == name && phase_severity(op, &e.phase).is_some_and(|s| s != Severity::Error))
    };

    let any_error = results.iter().any(|r| r.severity == Severity::Error);
    let root_done = root.is_none_or(reached_outcome);
    let success = exit_ok && !any_error && root_done;

    let changed = results.iter().any(|r| r.severity == Severity::Success);

    // One is enough: a dependency the CLI stopped at also fails the package that needs it, which never asked for anything itself.
    let needs_consent = !success
        && !consent_given
        && results.iter().any(|r| r.severity == Severity::Error && r.consent.is_some());

    let output = results
        .iter()
        .map(|r| match &r.message {
            Some(msg) => format!("{}: {}", r.package, msg),
            None => format!("{}: {}", r.package, r.phase),
        })
        .collect::<Vec<_>>()
        .join("\n");

    PkgOpOutcome { success, changed, needs_consent, output, results }
}

fn run_pkg_json_op(
    app_handle: &tauri::AppHandle,
    op: &str,
    args: &[&str],
    cwd: Option<&Path>,
    root: Option<&str>,
    allow_unsigned: bool,
    context: &str,
) -> Result<PkgOpOutcome, String> {
    let mut command = resolve_chord_command(app_handle);
    strip_npm_env(&mut command);
    command.arg("pkg").args(args).arg("--json");
    // Only once the user accepted it: a CLI that predates the flag never asks, so it never receives it either.
    if allow_unsigned {
        command.arg("--allow-unsigned");
    }
    command.stdout(Stdio::piped());
    command.stderr(Stdio::null());

    if let Some(cwd) = cwd {
        command.current_dir(cwd);
    }

    let mut child = command.spawn().log_err(context)?;
    let stdout = child.stdout.take().expect("Fallo al capturar stdout de chord pkg");
    let mut events: Vec<PkgLine> = Vec::new();

    crate::proc::read_ndjson::<PkgLine>(stdout, |trimmed, parsed| {
        let Ok(evt) = parsed else {
            warn!("{}: línea NDJSON no reconocida: {}", context, trimmed);
            return;
        };

        let _ = app_handle.emit(
            "pkg-progress",
            PkgProgressPayload {
                op: op.to_string(),
                package: evt.package.clone(),
                version: evt.version.clone(),
                phase: evt.phase.clone(),
                percent: evt.percent,
                current_bytes: evt.current_bytes,
                total_bytes: evt.total_bytes,
                message: evt.message.clone(),
                path: evt.path.clone(),
            },
        );

        events.push(evt);
    });

    let exit_ok = matches!(child.wait(), Ok(status) if status.success());
    let outcome = summarize(op, root, &events, exit_ok, allow_unsigned);

    if outcome.success {
        info!("{}: éxito ({})", context, args.join(" "));
    } else {
        warn!("{}: falló ({}) -> {}", context, args.join(" "), outcome.output);
    }

    Ok(outcome)
}

#[tauri::command]
pub async fn pkg_install(app_handle: tauri::AppHandle, name: String, version: String, allow_unsigned: Option<bool>) -> Result<PkgOpOutcome, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let target = format!("{}@{}", name, normalize_version(&version));
        run_pkg_json_op(&app_handle, "install", &["install", &target], None, Some(&name), allow_unsigned.unwrap_or(false), "No se pudo ejecutar 'chord pkg install'")
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn pkg_uninstall(app_handle: tauri::AppHandle, name: String, version: String) -> Result<PkgOpOutcome, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let version = normalize_version(&version);
        run_pkg_json_op(&app_handle, "uninstall", &["uninstall", &name, &version], None, Some(&name), false, "No se pudo ejecutar 'chord pkg uninstall'")
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn pkg_use(app_handle: tauri::AppHandle, project_name: String, name: String, version: String) -> Result<PkgOpOutcome, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let version = normalize_version(&version);
        let project_dir = resolve_in_project(&app_handle, &project_name, "")?;
        let outcome = run_pkg_json_op(&app_handle, "use", &["use", &name, &version], Some(&project_dir), Some(&name), false, "No se pudo ejecutar 'chord pkg use'")?;

        if outcome.success {
            ensure_lib_gitignored(&project_dir);
        }

        Ok(outcome)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn pkg_unuse(app_handle: tauri::AppHandle, project_name: String, name: String) -> Result<PkgOpOutcome, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let project_dir = resolve_in_project(&app_handle, &project_name, "")?;
        run_pkg_json_op(&app_handle, "unuse", &["unuse", &name], Some(&project_dir), Some(&name), false, "No se pudo ejecutar 'chord pkg unuse'")
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn pkg_sync(app_handle: tauri::AppHandle, project_name: String, allow_unsigned: Option<bool>) -> Result<PkgOpOutcome, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let project_dir = resolve_in_project(&app_handle, &project_name, "")?;
        let outcome = run_pkg_json_op(&app_handle, "sync", &["sync"], Some(&project_dir), None, allow_unsigned.unwrap_or(false), "No se pudo ejecutar 'chord pkg sync'")?;

        if outcome.success {
            ensure_lib_gitignored(&project_dir);
        }

        Ok(outcome)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line(package: &str, phase: &str, message: Option<&str>) -> PkgLine {
        PkgLine {
            package: package.into(),
            version: Some("v1.0.0".into()),
            phase: phase.into(),
            percent: None,
            current_bytes: None,
            total_bytes: None,
            message: message.map(Into::into),
            path: None,
        }
    }

    #[test]
    fn versions_always_carry_a_v_prefix() {
        assert_eq!(normalize_version("1.2.3"), "v1.2.3");
        assert_eq!(normalize_version(" v1.2.3 "), "v1.2.3");
    }

    #[test]
    fn not_installed_is_only_an_error_when_it_was_needed() {
        assert_eq!(phase_severity("uninstall", "not_installed"), Some(Severity::Info));
        assert_eq!(phase_severity("install", "not_installed"), Some(Severity::Error));
        assert_eq!(phase_severity("install", "downloading"), None);
    }

    #[test]
    fn a_clean_install_succeeds_and_changes_something() {
        let events = [line("http", "downloading", None), line("json", "done", None), line("http", "done", None)];
        let outcome = summarize("install", Some("http"), &events, true, false);
        assert!(outcome.success);
        assert!(outcome.changed);
        assert_eq!(outcome.results.len(), 2);
        assert_eq!(outcome.output, "http: done\njson: done");
    }

    #[test]
    fn a_failed_dependency_fails_the_operation_and_keeps_its_message() {
        let events = [line("json", "error", Some("checksum mismatch")), line("http", "done", None)];
        let outcome = summarize("install", Some("http"), &events, true, false);
        assert!(!outcome.success);
        let json = outcome.results.iter().find(|r| r.package == "json").unwrap();
        assert_eq!(json.severity, Severity::Error);
        assert_eq!(json.message.as_deref(), Some("checksum mismatch"));
    }

    #[test]
    fn a_later_success_does_not_hide_an_earlier_error() {
        let events = [line("http", "error", Some("boom")), line("http", "done", Some("ok"))];
        let outcome = summarize("install", Some("http"), &events, true, false);
        let http = &outcome.results[0];
        assert_eq!(http.severity, Severity::Error);
        assert_eq!(http.message.as_deref(), Some("boom"));
        assert!(!outcome.success);
    }

    #[test]
    fn the_root_package_must_reach_an_outcome() {
        let outcome = summarize("install", Some("http"), &[line("http", "downloading", None)], true, false);
        assert!(!outcome.success, "an install that never finished the requested package is not a success");
        assert!(summarize("sync", None, &[], true, false).success);
        assert!(!summarize("sync", None, &[], false, false).success);
    }

    #[test]
    fn unsigned_packages_are_flagged() {
        let events = [line("http", "unsigned", None), line("http", "done", None)];
        let outcome = summarize("install", Some("http"), &events, true, false);
        assert!(outcome.results[0].warned);
        assert!(outcome.success);
    }

    #[test]
    fn nothing_to_do_is_not_a_change() {
        let outcome = summarize("install", Some("http"), &[line("http", "already_installed", None)], true, false);
        assert!(outcome.success);
        assert!(!outcome.changed);
    }

    #[test]
    fn lib_is_added_to_an_existing_gitignore_once() {
        let dir = std::env::temp_dir().join(format!("dischord-pkg-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        ensure_lib_gitignored(&dir);
        assert!(!dir.join(".gitignore").exists(), "no .gitignore should be created");

        fs::write(dir.join(".gitignore"), "node_modules").unwrap();
        ensure_lib_gitignored(&dir);
        ensure_lib_gitignored(&dir);
        assert_eq!(fs::read_to_string(dir.join(".gitignore")).unwrap(), "node_modules\nlib\n");

        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn registry_versions_are_sorted_newest_first() {
        let raw: RawPackageEntry = serde_json::from_str(r#"{
            "name": "http", "description": "", "trustLevel": 1, "repository": "", "version": "v2", "isAudited": true,
            "versions": {
                "v1": { "isAudited": true, "downloadUrl": "a", "createdAt": 1 },
                "v2": { "isAudited": false, "downloadUrl": "b", "createdAt": 2 }
            }
        }"#).unwrap();
        let entry = PackageEntry::from(raw);
        assert_eq!(entry.versions.iter().map(|v| v.tag.as_str()).collect::<Vec<_>>(), ["v2", "v1"]);
        assert_eq!(entry.latest_version, "v2");
    }

    #[test]
    fn an_installed_package_is_a_success_that_needs_nothing() {
        let events = [line("ent", "checking", None), line("ent", "done", None)];
        let outcome = summarize("install", Some("ent"), &events, true, false);

        assert!(outcome.success);
        assert!(outcome.changed);
        assert!(!outcome.needs_consent);
        assert_eq!(outcome.results[0].consent, None);
    }

    #[test]
    fn a_package_the_cli_stopped_at_asks_for_consent() {
        for (phase, reason) in [("unsigned", ConsentReason::Unsigned), ("untrusted", ConsentReason::Untrusted)] {
            let events = [line("ent", "checking", None), line("ent", phase, Some("aviso")), line("ent", "error", Some("Instalación abortada"))];
            let outcome = summarize("install", Some("ent"), &events, false, false);

            assert!(!outcome.success);
            assert!(outcome.needs_consent, "{phase}");
            assert_eq!(outcome.results[0].consent, Some(reason));
            assert!(outcome.results[0].warned);
        }
    }

    #[test]
    fn a_failure_after_consent_was_given_does_not_ask_again() {
        let events = [line("ent", "unsigned", Some("aviso")), line("ent", "error", Some("fallo de red"))];
        let outcome = summarize("install", Some("ent"), &events, false, true);

        assert!(!outcome.success);
        assert!(!outcome.needs_consent);
    }

    #[test]
    fn a_plain_error_never_asks_for_consent() {
        let events = [line("ent", "checking", None), line("ent", "error", Some("paquete oficial sin firmar"))];
        let outcome = summarize("install", Some("ent"), &events, false, false);

        assert!(!outcome.success);
        assert!(!outcome.needs_consent);
    }

    #[test]
    fn a_dependency_that_needs_consent_asks_for_the_package_that_depends_on_it() {
        let events = [
            line("app", "checking", None),
            line("ent", "unsigned", Some("aviso")),
            line("ent", "error", Some("Instalación abortada")),
            line("app", "error", Some("No se pudieron restaurar las dependencias de app.")),
        ];
        let outcome = summarize("install", Some("app"), &events, false, false);

        assert!(!outcome.success);
        assert!(outcome.needs_consent);
        assert_eq!(outcome.results.iter().filter(|r| r.consent.is_some()).count(), 1);
    }

    #[test]
    fn an_unsigned_package_installed_by_an_older_cli_is_a_warned_success() {
        let events = [line("ent", "unsigned", Some("aviso")), line("ent", "done", None)];
        let outcome = summarize("install", Some("ent"), &events, true, false);

        assert!(outcome.success);
        assert!(!outcome.needs_consent);
        assert!(outcome.results[0].warned);
    }

    #[test]
    fn nothing_to_undo_is_informative_and_succeeds() {
        let unuse = summarize("unuse", Some("ent"), &[line("ent", "not_linked", Some("no vinculada"))], true, false);
        assert!(unuse.success);
        assert!(!unuse.changed);

        let uninstall = summarize("uninstall", Some("ent"), &[line("ent", "not_installed", Some("no instalada"))], true, false);
        assert!(uninstall.success);
        assert!(!uninstall.changed);
    }
}
