import { invoke } from "@tauri-apps/api/core";
import type { PackageEntry, PkgOpOutcome, ProjectLibrary } from "../features/packages/types";

export const search = (query: string | null, installedOnly: boolean) =>
    invoke<PackageEntry[]>("pkg_search", { query, installedOnly });

export const listProjectLibraries = (projectName: string) =>
    invoke<ProjectLibrary[]>("list_project_libraries", { projectName });

export const install = (name: string, version: string, allowUnsigned = false) =>
    invoke<PkgOpOutcome>("pkg_install", { name, version, allowUnsigned });

export const uninstall = (name: string, version: string) => invoke<PkgOpOutcome>("pkg_uninstall", { name, version });

export const addToProject = (projectName: string, name: string, version: string) =>
    invoke<PkgOpOutcome>("pkg_use", { projectName, name, version });

export const removeFromProject = (projectName: string, name: string) => invoke<PkgOpOutcome>("pkg_unuse", { projectName, name });

export const sync = (projectName: string, allowUnsigned = false) =>
    invoke<PkgOpOutcome>("pkg_sync", { projectName, allowUnsigned });
