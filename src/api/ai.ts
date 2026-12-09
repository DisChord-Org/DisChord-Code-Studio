import { invoke } from "@tauri-apps/api/core";
import type { AiAccount, AiContextUsage, AiSessionSummary, AiUser } from "../features/ai/types";
import type { StoredMessage } from "../features/ai/sessionItems";

export interface AiStatus {
    signedIn: boolean;
    user: AiUser | null;
}

export interface AiStoredSession {
    id: string;
    messages: StoredMessage[];
    context?: AiContextUsage;
}

export const status = () => invoke<AiStatus>("ai_status");

export const me = () => invoke<AiAccount>("ai_me");

export const sessions = (projectName: string) => invoke<AiSessionSummary[]>("ai_sessions", { projectName });

export const session = (sessionId: string) => invoke<AiStoredSession>("ai_session", { sessionId });

export const compact = (sessionId: string) => invoke<void>("ai_compact", { sessionId });

export const login = () => invoke<void>("ai_login");

export const logout = () => invoke<void>("ai_logout");

export const send = (projectName: string, content: string, sessionId: string | null) =>
    invoke<void>("ai_send", { projectName, content, sessionId });

export const cancel = (sessionId: string) => invoke<void>("ai_cancel", { sessionId });

export const respondToCommand = (commandId: string, approved: boolean) =>
    invoke<void>("ai_command_respond", { commandId, approved });
