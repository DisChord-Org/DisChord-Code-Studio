import type { EditorView } from "codemirror";
import { invoke } from "@tauri-apps/api/core";
import { baseName, toPosix } from "../../utils/Paths";
import { packagesTabId, shortcutsTabId, type OpenTab } from "./types";

interface SavedTab {
    path: string;
    isPinned: boolean;
}

interface SavedSession {
    tabs: SavedTab[];
    active: string | null;
}

const storageKey = (projectName: string) => `dischord:editor-tabs:${projectName}`;

/** Remembers which tabs are open (not their content: files are read again from disk on restore). */
export const saveTabsSession = (projectName: string, tabs: OpenTab[], active: string | null) => {
    const session: SavedSession = {
        tabs: tabs.map((t) => ({ path: t.relative_path, isPinned: t.isPinned })),
        active,
    };

    try {
        localStorage.setItem(storageKey(projectName), JSON.stringify(session));
    } catch {
        // Best-effort persistence; losing the open tabs isn't worth surfacing an error for.
    }
};

const readSession = (projectName: string): SavedSession | null => {
    try {
        const raw = localStorage.getItem(storageKey(projectName));
        if (!raw) return null;

        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed?.tabs)) return null;

        const tabs = parsed.tabs
            .filter((t: unknown): t is SavedTab => typeof (t as SavedTab)?.path === "string")
            .map((t: SavedTab) => ({ ...t, path: toPosix(t.path) }));
        return { tabs, active: typeof parsed.active === "string" ? toPosix(parsed.active) : null };
    } catch {
        return null;
    }
};

const specialTab = (kind: "packages" | "shortcuts"): OpenTab => ({
    kind,
    relative_path: kind === "packages" ? packagesTabId : shortcutsTabId,
    name: kind === "packages" ? "Dependencias" : "Atajos de teclado",
    content: "",
    isDirty: false,
    isPinned: true,
});

/** Rebuilds the tabs saved for a project, silently skipping files that no longer exist. */
export const restoreTabsSession = async (projectName: string): Promise<{ tabs: OpenTab[]; active: string | null }> => {
    const session = readSession(projectName);
    if (!session) return { tabs: [], active: null };

    const load = async (saved: SavedTab): Promise<OpenTab | null> => {
        if (saved.path === packagesTabId) return specialTab("packages");
        if (saved.path === shortcutsTabId) return specialTab("shortcuts");

        try {
            const content = await invoke<string>("read_file_content", { projectName, filePath: saved.path });
            return { kind: "file", relative_path: saved.path, name: baseName(saved.path), content, isDirty: false, isPinned: saved.isPinned };
        } catch {
            return null;
        }
    };

    // Reading a file also updates the Discord presence, so the active file goes last.
    const others = await Promise.all(session.tabs.filter((t) => t.path !== session.active).map(load));
    const activeSaved = session.tabs.find((t) => t.path === session.active);
    const activeTab = activeSaved ? await load(activeSaved) : null;

    const byPath = new Map<string, OpenTab>();
    [...others, activeTab].forEach((tab) => tab && byPath.set(tab.relative_path, tab));

    const tabs = session.tabs.map((t) => byPath.get(t.path)).filter((t): t is OpenTab => t !== undefined);
    const active = activeTab ? activeTab.relative_path : (tabs[tabs.length - 1]?.relative_path ?? null);

    return { tabs, active };
};

interface SavedView {
    anchor: number;
    scrollTop: number;
}

const viewsKey = (projectName: string) => `dischord:editor-views:${projectName}`;

const readViews = (projectName: string): Record<string, SavedView> => {
    try {
        const parsed = JSON.parse(localStorage.getItem(viewsKey(projectName)) ?? "{}");
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
};

let pendingWrite: ReturnType<typeof setTimeout> | undefined;

/** Remembers the cursor and scroll of a file's editor (debounced: it is called on every cursor move and scroll). */
export const rememberTabView = (projectName: string, path: string, view: EditorView) => {
    const entry: SavedView = { anchor: view.state.selection.main.anchor, scrollTop: view.scrollDOM.scrollTop };

    clearTimeout(pendingWrite);
    pendingWrite = setTimeout(() => {
        try {
            localStorage.setItem(viewsKey(projectName), JSON.stringify({ ...readViews(projectName), [path]: entry }));
        } catch {
            // Best-effort persistence, like the tabs themselves.
        }
    }, 300);
};

/** Puts a freshly created editor back where the file was left (cursor and scroll). */
export const restoreTabView = (projectName: string, path: string, view: EditorView) => {
    const saved = readViews(projectName)[path];
    if (!saved || typeof saved.anchor !== "number") return;

    view.dispatch({ selection: { anchor: Math.min(saved.anchor, view.state.doc.length) } });
    // After layout, or the scroll height is still unknown and the position is clamped to zero.
    requestAnimationFrame(() => {
        if (typeof saved.scrollTop === "number") view.scrollDOM.scrollTop = saved.scrollTop;
    });
};
