import { invoke } from "@tauri-apps/api/core";
import type { SystemStats } from "../features/system-monitor/types";

export interface WindowSize {
    width: number;
    height: number;
}

export const getStats = () => invoke<SystemStats>("get_system_stats");

export const getPlatform = () => invoke<string>("get_platform");

export const getHomeWindowSize = () => invoke<WindowSize>("get_home_window_size");
