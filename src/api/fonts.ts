import { invoke } from "@tauri-apps/api/core";

export interface LocalFont {
    name: string;
}

export const download = (name: string) => invoke<string>("download_font", { name });

export const getBytes = (name: string) => invoke<number[]>("get_font_bytes", { name });

export const remove = (name: string) => invoke<void>("delete_font", { name });

export const listDownloaded = () => invoke<LocalFont[]>("list_downloaded_fonts");
