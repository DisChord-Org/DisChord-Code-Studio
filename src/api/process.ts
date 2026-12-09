import { invoke } from "@tauri-apps/api/core";

export const runProject = (projectName: string) => invoke<void>("run_chord_project", { projectName });

export const stopProject = () => invoke<string>("stop_chord_project");

export const openInExplorer = (projectName: string) => invoke<void>("open_in_explorer", { projectName });

export const openLogsFolder = () => invoke<void>("open_logs_folder");

export const openAppDataFolder = () => invoke<void>("open_app_data_folder");

export const openBinariesFolder = () => invoke<void>("open_binaries_folder");
