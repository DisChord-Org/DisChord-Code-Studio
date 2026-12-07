import { describe, expect, it } from "vitest";
import { neighbourOnLeft, partitionTabs, pruneRightPane } from "./splitLogic";
import type { OpenTab } from "./types";

const tab = (path: string): OpenTab => ({
    kind: "file",
    relative_path: path,
    name: path,
    content: "",
    isDirty: false,
    isPinned: true,
});

const tabs = [tab("a"), tab("b"), tab("c")];

describe("partitionTabs", () => {
    it("splits the tabs and keeps the right pane in the order they were moved", () => {
        const result = partitionTabs(tabs, ["c", "a"], "c");

        expect(result.leftTabs.map((t) => t.relative_path)).toEqual(["b"]);
        expect(result.rightTabs.map((t) => t.relative_path)).toEqual(["c", "a"]);
        expect(result.rightActiveTab?.relative_path).toBe("c");
    });

    it("has no active right tab when none of the right paths match", () => {
        expect(partitionTabs(tabs, ["c"], "a").rightActiveTab).toBeNull();
    });
});

describe("pruneRightPane", () => {
    it("forgets closed tabs and falls back to the last one", () => {
        expect(pruneRightPane(["a", "b"], "a", [tab("b")])).toEqual({ paths: ["b"], active: "b" });
    });

    it("keeps the active tab while it is still open", () => {
        expect(pruneRightPane(["a", "b"], "b", tabs)).toEqual({ paths: ["a", "b"], active: "b" });
    });

    it("empties the pane when every tab was closed", () => {
        expect(pruneRightPane(["a"], "a", [])).toEqual({ paths: [], active: null });
    });
});

describe("neighbourOnLeft", () => {
    it("prefers the next tab", () => {
        expect(neighbourOnLeft(tabs, "a")).toBe("b");
    });

    it("falls back to the previous tab at the end", () => {
        expect(neighbourOnLeft(tabs, "c")).toBe("b");
    });

    it("returns null for a tab that is not there", () => {
        expect(neighbourOnLeft(tabs, "z")).toBeNull();
    });
});
