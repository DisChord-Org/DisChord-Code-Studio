import { invoke } from "@tauri-apps/api/core";
import type { ProjectSummary } from "../features/dashboard/types";

export const createProjectsFolder = () => invoke<string>("create_projects_folder");

export const list = () => invoke<ProjectSummary[]>("get_projects");

export const create = (name: string) => invoke<string>("create_new_project", { name });

export const remove = (name: string) => invoke<string>("delete_project", { name });
