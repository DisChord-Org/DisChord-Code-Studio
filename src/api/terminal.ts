import { invoke } from "@tauri-apps/api/core";

/** Returns the id of the new terminal session. */
export const open = (projectName: string, cols: number, rows: number, rounded: boolean) =>
    invoke<string>("terminal_open", { projectName, cols, rows, rounded });

export const write = (id: string, data: string) => invoke<void>("terminal_write", { id, data });

export const resize = (id: string, cols: number, rows: number) => invoke<void>("terminal_resize", { id, cols, rows });

export const close = (id: string) => invoke<void>("terminal_close", { id });

export const backgroundBytes = (path: string) => invoke<number[]>("get_terminal_background_bytes", { path });
