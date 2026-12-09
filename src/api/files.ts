import { invoke } from "@tauri-apps/api/core";
import type { FileNode } from "../features/editor/types";

export const readTree = (projectName: string) => invoke<FileNode[]>("read_project_files", { name: projectName });

export const readHidden = (projectName: string) => invoke<FileNode[]>("read_hidden_files", { name: projectName });

export const readContent = (projectName: string, filePath: string) =>
    invoke<string>("read_file_content", { projectName, filePath });

export const saveContent = (projectName: string, filePath: string, content: string) =>
    invoke<string>("save_file_content", { projectName, filePath, content });

export const createFile = (projectName: string, parentPath: string, name: string) =>
    invoke<string>("create_new_file", { projectName, parentPath, name });

export const createFolder = (projectName: string, parentPath: string, name: string) =>
    invoke<string>("create_new_folder", { projectName, parentPath, name });

export const removeItem = (projectName: string, path: string) => invoke<string>("delete_item", { projectName, path });

/** Returns the item's new project-relative path. */
export const rename = (projectName: string, path: string, newName: string) =>
    invoke<string>("rename_item", { projectName, path, newName });

/** Returns the item's new project-relative path. */
export const move = (projectName: string, path: string, targetDir: string) =>
    invoke<string>("move_item", { projectName, path, targetDir });

export const listPaths = (projectName: string) => invoke<string[]>("list_project_paths", { projectName });

export const watch = (projectName: string) => invoke<void>("watch_project", { projectName });

export const unwatch = () => invoke<void>("unwatch_project");
