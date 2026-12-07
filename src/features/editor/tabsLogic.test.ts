import { describe, expect, it } from "vitest";
import { addFileTab, fallbackAfterClose, remapTabs, removeDeletedTabs, specialTab } from "./tabsLogic";
import { baseName } from "../../utils/Paths";
import type { OpenTab } from "./types";

const tab = (path: string, extra: Partial<OpenTab> = {}): OpenTab => ({
    kind: "file",
    relative_path: path,
    name: baseName(path),
    content: "",
    isDirty: false,
    isPinned: true,
    ...extra,
});

describe("addFileTab", () => {
    it("replaces the unpinned preview tab", () => {
        const preview = tab("a.chord", { isPinned: false });
        const pinned = tab("b.chord");
        const next = addFileTab([preview, pinned], tab("c.chord"));

        expect(next.map((t) => t.relative_path)).toEqual(["c.chord", "b.chord"]);
    });

    it("appends when every tab is pinned", () => {
        const next = addFileTab([tab("a.chord")], tab("b.chord"));
        expect(next.map((t) => t.relative_path)).toEqual(["a.chord", "b.chord"]);
    });

    it("does nothing when the file is already open", () => {
        const tabs = [tab("a.chord")];
        expect(addFileTab(tabs, tab("a.chord"))).toBe(tabs);
    });
});

describe("remapTabs", () => {
    it("follows a moved file and renames it", () => {
        const next = remapTabs([tab("src/a.chord")], "src/a.chord", "lib/a.chord");
        expect(next[0].relative_path).toBe("lib/a.chord");
        expect(next[0].name).toBe("a.chord");
    });

    it("follows a renamed folder without touching unrelated tabs", () => {
        const next = remapTabs([tab("src/a.chord"), tab("docs/b.md")], "src", "app");
        expect(next[0].relative_path).toBe("app/a.chord");
        expect(next[1]).toEqual(tab("docs/b.md"));
    });

    it("leaves special tabs where they are", () => {
        const shortcuts = specialTab("shortcuts");
        expect(remapTabs([shortcuts], "src", "app")[0]).toBe(shortcuts);
    });
});

describe("fallbackAfterClose", () => {
    const tabs = [tab("a"), tab("b"), tab("c")];

    it("focuses the tab that took the closed one's place", () => {
        expect(fallbackAfterClose(tabs.slice(1), 0)).toBe("b");
    });

    it("focuses the previous tab when the last one was closed", () => {
        expect(fallbackAfterClose(tabs.slice(0, 2), 2)).toBe("b");
    });

    it("returns null when no tab is left", () => {
        expect(fallbackAfterClose([], 0)).toBeNull();
    });
});

describe("removeDeletedTabs", () => {
    it("returns null when no open tab is affected", () => {
        expect(removeDeletedTabs([tab("src/a.chord")], "src/a.chord", "docs")).toBeNull();
    });

    it("drops the tabs under a deleted folder", () => {
        const result = removeDeletedTabs([tab("src/a.chord"), tab("src/b.chord"), tab("docs/c.md")], "src/a.chord", "src");

        expect(result?.remaining.map((t) => t.relative_path)).toEqual(["docs/c.md"]);
        expect(result?.activeGone).toBe(true);
        expect(result?.nextActive).toBe("docs/c.md");
    });

    it("keeps the active tab when another one is deleted", () => {
        const result = removeDeletedTabs([tab("src/a.chord"), tab("src/b.chord")], "src/b.chord", "src/a.chord");

        expect(result?.activeGone).toBe(false);
        expect(result?.nextActive).toBeNull();
    });
});

describe("specialTab", () => {
    it("builds the package manager tab", () => {
        expect(specialTab("packages")).toMatchObject({ kind: "packages", name: "Dependencias", isPinned: true });
    });

    it("builds the shortcuts tab", () => {
        expect(specialTab("shortcuts")).toMatchObject({ kind: "shortcuts", name: "Atajos de teclado", isPinned: true });
    });
});
