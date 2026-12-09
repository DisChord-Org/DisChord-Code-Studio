import { invoke } from "@tauri-apps/api/core";

export type Phase =
    | "idle"
    | "checking"
    | "downloading"
    | "installing"
    | "up_to_date"
    | "done"
    | "error";

export type TargetKey = "ide" | "cli" | "compiler" | "node" | "pnpm";

export interface UpdateProgressPayload {
    target: TargetKey;
    phase: Phase;
    percent?: number;
    current_bytes?: number;
    total_bytes?: number;
    version?: string;
    message?: string;
}

export type LeagueBlock = "blocked" | "clear" | "unknown";

export const startFullUpdate = () => invoke<void>("start_full_update");

export const getState = () => invoke<UpdateProgressPayload[]>("get_update_state");

export const checkLeagueBlock = () => invoke<LeagueBlock>("check_league_block");

export const markWindowReady = () => invoke<void>("mark_update_window_ready");
