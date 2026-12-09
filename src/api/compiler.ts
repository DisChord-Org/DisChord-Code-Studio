import { invoke } from "@tauri-apps/api/core";
import type { CheckResult, Corelib, DeclarationsResult } from "../features/compiler/types";

export interface LibrarySource {
    name: string;
    source: string;
}

export const check = (projectName: string, filePath: string, source: string) =>
    invoke<CheckResult>("compiler_check", { projectName, filePath, source });

export const declarations = (projectName: string, filePath: string, source: string) =>
    invoke<DeclarationsResult>("compiler_declarations", { projectName, filePath, source });

export const corelib = () => invoke<Corelib>("compiler_corelib");

export const librarySources = (projectName: string) => invoke<LibrarySource[]>("get_library_sources", { projectName });
