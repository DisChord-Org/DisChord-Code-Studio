import { describe, expect, it } from "vitest";
import { findConflicts, problemWith, withBinding } from "./validation";
import { getDefinition } from "./definitions";

// Vitest runs under Node, whose user agent is not a Mac, so `Mod` means Ctrl here.
const definition = (id: string) => {
    const found = getDefinition(id);
    if (!found) throw new Error(`Unknown shortcut ${id}`);
    return found;
};

describe("findConflicts", () => {
    it("finds another app shortcut bound to the same keys, whatever the spelling", () => {
        expect(findConflicts("run.toggle", "mod+s", { "file.save": "Mod+S" }).map((d) => d.id)).toEqual(["file.save"]);
    });

    it("ignores the shortcut itself and unknown ids", () => {
        expect(findConflicts("file.save", "Mod+S", { "file.save": "Mod+S" })).toEqual([]);
        expect(findConflicts("nope", "Mod+S", { "file.save": "Mod+S" })).toEqual([]);
    });

    it("lets app shortcuts reuse terminal keys unless they also fire inside the terminal", () => {
        const bindings = { "terminal.copy": "Ctrl+Shift+C" };
        expect(findConflicts("file.save", "Ctrl+Shift+C", bindings)).toEqual([]);
        expect(findConflicts("terminal.toggle", "Ctrl+Shift+C", bindings).map((d) => d.id)).toEqual(["terminal.copy"]);
    });

    it("never pairs the explorer with the terminal", () => {
        expect(findConflicts("explorer.rename", "Ctrl+Shift+V", { "terminal.paste": "Ctrl+Shift+V" })).toEqual([]);
    });
});

describe("problemWith", () => {
    it("refuses app shortcuts that would fire while typing", () => {
        expect(problemWith(definition("file.save"), "Shift+A")).toMatch(/Ctrl o Alt/);
        expect(problemWith(definition("file.save"), "Mod+A")).toBeNull();
        expect(problemWith(definition("file.save"), "F6")).toBeNull();
    });

    it("allows bare keys where nothing is typed", () => {
        expect(problemWith(definition("explorer.rename"), "A")).toBeNull();
    });
});

describe("withBinding", () => {
    it("stores a custom accelerator", () => {
        expect(withBinding({}, "file.save", "Mod+Shift+S")).toEqual({ "file.save": "Mod+Shift+S" });
    });

    it("drops the override when it goes back to the default", () => {
        expect(withBinding({ "file.save": "Mod+Shift+S", "run.toggle": "F5" }, "file.save", "Mod+S")).toEqual({ "run.toggle": "F5" });
    });
});
