/**
 * Where the cursor has been, for "Ir atrás" / "Ir adelante" (VS Code's Alt+Left / Alt+Right).
 *
 * Like VS Code, small moves do not add a step: a position within `nearLines` lines of the current one in the same
 * file just updates it. A jump to another file, or further away, adds a new step and drops the ones ahead of it.
 */

export interface NavigationEntry {
    path: string;
    /** 1-based, like `GotoTarget`. */
    line: number;
    column: number;
}

export const nearLines = 10;
export const maxEntries = 50;
/** How long a back/forward jump has to land before positions count again (opening a closed file takes a moment). */
export const landingMs = 1500;

export class NavigationHistory {
    private entries: NavigationEntry[] = [];
    private index = -1;
    /** While going back or forward: the step being opened. The editor's own moves until it lands are not steps. */
    private landing: { entry: NavigationEntry; until: number } | null = null;

    get current(): NavigationEntry | null {
        return this.entries[this.index] ?? null;
    }

    record(entry: NavigationEntry, now = Date.now()) {
        if (this.landing && now < this.landing.until) {
            const target = this.landing.entry;
            if (target.path !== entry.path || target.line !== entry.line) return;
        }
        this.landing = null;

        const current = this.current;
        if (current && current.path === entry.path && Math.abs(current.line - entry.line) <= nearLines) {
            this.entries[this.index] = entry;
            return;
        }

        this.entries = [...this.entries.slice(0, this.index + 1), entry].slice(-maxEntries);
        this.index = this.entries.length - 1;
    }

    /** Steps back and returns where to go, or null at the oldest step. */
    back(now = Date.now()): NavigationEntry | null {
        if (this.index <= 0) return null;
        this.index--;
        return this.land(now);
    }

    /** Steps forward and returns where to go, or null at the newest step. */
    forward(now = Date.now()): NavigationEntry | null {
        if (this.index >= this.entries.length - 1) return null;
        this.index++;
        return this.land(now);
    }

    private land(now: number): NavigationEntry | null {
        const entry = this.current;
        this.landing = entry ? { entry, until: now + landingMs } : null;
        return entry;
    }

    /** Forgets a deleted file, or every file under a deleted folder. */
    forget(path: string) {
        const kept = (e: NavigationEntry) => e.path !== path && !e.path.startsWith(`${path}/`);
        const before = this.entries.slice(0, this.index + 1).filter(kept).length;
        this.entries = this.entries.filter(kept);
        this.index = Math.min(before, this.entries.length) - 1;
    }

    clear() {
        this.entries = [];
        this.index = -1;
        this.landing = null;
    }
}

/** One history for the open project; the editor clears it when the project changes. */
export const navigationHistory = new NavigationHistory();
