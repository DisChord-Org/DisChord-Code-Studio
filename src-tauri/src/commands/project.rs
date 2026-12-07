use std::fs;
use std::time::SystemTime;
use std::path::Path;

use serde::Serialize;
use log::{info, error, warn, debug};

use crate::paths::{resolve_in_project, workflows_root};
use crate::platform::resolve_chord_command;
use crate::log_err::LogErr;

#[derive(Serialize)]
pub struct ProjectInfo {
    name: String,
    last_modified: String,
}

#[tauri::command]
pub fn create_projects_folder(app_handle: tauri::AppHandle) -> String {
    let path = workflows_root(&app_handle);

    if !path.exists() {
        info!("Directorio base no encontrado. Creando: {:?}", path);
        if fs::create_dir_all(&path).log_err("No se pudo crear el directorio base").is_err() {
            return "error".into();
        }
    }
    "done".into()
}

fn get_latest_modification(path: &Path) -> SystemTime {
    let mut latest = fs::metadata(path)
        .and_then(|m| m.modified())
        .unwrap_or(SystemTime::UNIX_EPOCH);

    if let Ok(entries) = fs::read_dir(path) {
        for entry in entries.flatten() {
            let entry_path = entry.path();
            // Decide from the entry itself, not from what it points to: a symlink loop must not
            // make this recurse without bound (and a `node_modules` link must stay skipped).
            let is_dir = entry.file_type().is_ok_and(|t| t.is_dir());

            if is_dir && entry_path.ends_with("node_modules") {
                continue;
            }

            let mtime = if is_dir {
                get_latest_modification(&entry_path)
            } else {
                fs::metadata(&entry_path)
                    .and_then(|m| m.modified())
                    .unwrap_or(SystemTime::UNIX_EPOCH)
            };

            if mtime > latest {
                latest = mtime;
            }
        }
    }
    latest
}

#[tauri::command]
pub async fn get_projects(app_handle: tauri::AppHandle) -> Vec<ProjectInfo> {
    tauri::async_runtime::spawn_blocking(move || list_projects(&app_handle)).await.unwrap_or_default()
}

fn list_projects(app_handle: &tauri::AppHandle) -> Vec<ProjectInfo> {
    let root_path = workflows_root(app_handle);
    debug!("Listando proyectos desde: {:?}", root_path);

    let mut projects = Vec::new();

    if let Ok(entries) = fs::read_dir(root_path) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                let name = entry.file_name().to_string_lossy().to_string();
                let last_modified_time = get_latest_modification(&path);
                let datetime: chrono::DateTime<chrono::Local> = last_modified_time.into();
                let formatted_time = datetime.to_rfc3339();

                projects.push(ProjectInfo {
                    name,
                    last_modified: formatted_time,
                });
            }
        }
    } else {
        warn!("No se pudo leer el directorio de proyectos");
    }

    projects.sort_by(|a, b| b.last_modified.cmp(&a.last_modified));
    projects
}

const DEFAULT_SRC_FOLDERS: [&str; 3] = ["comandos", "eventos", "componentes"];

fn scaffold_project_folders(project_dir: &Path) {
    for folder in DEFAULT_SRC_FOLDERS {
        let dir = project_dir.join("src").join(folder);
        if let Err(e) = fs::create_dir_all(&dir) {
            warn!("No se pudo crear la carpeta '{}' del proyecto: {}", folder, e);
        }
    }
}

#[tauri::command]
pub async fn create_new_project(app_handle: tauri::AppHandle, name: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || create_project_blocking(app_handle, name))
        .await
        .map_err(|e| format!("La tarea de creación falló: {}", e))?
}

fn create_project_blocking(app_handle: tauri::AppHandle, name: String) -> Result<String, String> {
    info!("Solicitud de creación de proyecto: {}", name);

    let chord_ready = match resolve_chord_command(&app_handle).arg("-v").output() {
        Ok(output) if output.status.success() => true,
        Ok(output) => {
            error!("'chord -v' terminó con código de error: {}", output.status);
            false
        },
        Err(e) => {
            error!("El comando 'chord' falló o no está en el PATH: {}", e);
            false
        },
    };
    if !chord_ready {
        return Err("El motor 'chord' no está listo. Revisa la configuración.".into());
    }

    let path = resolve_in_project(&app_handle, &name, "")?;

    if path.exists() {
        warn!("El proyecto '{}' ya existe en {:?}", name, path);
        return Err("El proyecto ya existe".into());
    }

    info!("Ejecutando 'chord init' para el proyecto: {}", name);
    let init_status = resolve_chord_command(&app_handle)
        .arg("init")
        .arg(&path)
        .status();

    match init_status {
        Ok(s) if s.success() => {
            info!("Proyecto '{}' creado exitosamente", name);
            scaffold_project_folders(&path);
            Ok(format!("Proyecto '{}' creado", name))
        },
        Ok(s) => {
            error!("'chord init' terminó con código de error: {}", s);
            Err("'chord init' falló. Revisa los permisos.".into())
        },
        Err(e) => {
            error!("Fallo fatal ejecutando 'chord init': {}", e);
            Err(format!("Error de ejecución: {}", e))
        },
    }
}

#[tauri::command]
pub async fn delete_project(app_handle: tauri::AppHandle, name: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || delete_project_blocking(app_handle, name))
        .await
        .map_err(|e| format!("La tarea de borrado falló: {}", e))?
}

fn delete_project_blocking(app_handle: tauri::AppHandle, name: String) -> Result<String, String> {
    let path = resolve_in_project(&app_handle, &name, "")?;

    if path.exists() && path.is_dir() {
        info!("Eliminando proyecto completo: {:?}", path);
        fs::remove_dir_all(&path).log_err(&format!("No se pudo borrar el proyecto {}", name))?;
        info!("Proyecto '{}' eliminado.", name);
        Ok("Proyecto eliminado".into())
    } else {
        error!("Intento de borrar proyecto inexistente: {}", name);
        Err("El proyecto no existe".into())
    }
}
