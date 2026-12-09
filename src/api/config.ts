import { invoke } from "@tauri-apps/api/core";
import type { AppConfig } from "../features/settings/types";
import type { ConfigFieldValue, ConfigSection } from "../features/settings/configSections";

export const get = () => invoke<AppConfig>("get_config");

export const save = (config: AppConfig) => invoke<void>("save_config", { config });

export const getRaw = () => invoke<string>("get_config_raw");

export const saveRaw = (content: string) => invoke<void>("save_config_raw", { content });

export const getSections = () => invoke<ConfigSection[]>("get_config_sections");

/** Returns the values as stored, after the backend normalizes them. */
export const saveSection = (id: string, values: Record<string, ConfigFieldValue>) =>
    invoke<Record<string, ConfigFieldValue>>("save_config_section", { id, values });
