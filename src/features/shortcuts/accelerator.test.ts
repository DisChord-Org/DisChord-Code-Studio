import { describe, expect, it } from "vitest";
import {
    acceleratorFromEvent,
    formatAccelerator,
    isRiskyWithoutModifier,
    keyOfEvent,
    matchesAccelerator,
    normalizeAccelerator,
    parseAccelerator,
    type KeyEventLike,
} from "./accelerator";

const press = (key: string, code: string, mods: Partial<KeyEventLike> = {}): KeyEventLike => ({
    key,
    code,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...mods,
});

describe("parseAccelerator", () => {
    it("orders modifiers canonically and normalizes the key", () => {
        expect(parseAccelerator("shift+mod+s")).toEqual({ modifiers: ["Mod", "Shift"], key: "S" });
        expect(parseAccelerator("Ctrl+esc")).toEqual({ modifiers: ["Ctrl"], key: "Escape" });
    });

    it("understands the plus key itself", () => {
        expect(parseAccelerator("Mod++")).toEqual({ modifiers: ["Mod"], key: "+" });
        expect(parseAccelerator("+")).toEqual({ modifiers: [], key: "+" });
    });

    it("rejects empty, key-less or two-key accelerators", () => {
        expect(parseAccelerator("")).toBeNull();
        expect(parseAccelerator("Mod+Shift")).toBeNull();
        expect(parseAccelerator("A+B")).toBeNull();
    });
});

describe("normalizeAccelerator", () => {
    it("gives one spelling for equivalent accelerators", () => {
        expect(normalizeAccelerator("shift+MOD+p")).toBe("Mod+Shift+P");
        expect(normalizeAccelerator("Mod+Mod+P")).toBe("Mod+P");
    });
});

describe("keyOfEvent", () => {
    it("ignores lone modifiers", () => {
        expect(keyOfEvent(press("Shift", "ShiftLeft", { shiftKey: true }))).toBeNull();
    });

    it("uses the physical key when Shift or Alt change the character", () => {
        expect(keyOfEvent(press("!", "Digit1", { shiftKey: true }))).toBe("1");
        expect(keyOfEvent(press("¡", "Digit1", { altKey: true }))).toBe("1");
        expect(keyOfEvent(press("s", "KeyS"))).toBe("S");
    });
});

describe("matchesAccelerator", () => {
    it("maps Mod to Ctrl off macOS and to Command on macOS", () => {
        expect(matchesAccelerator(press("s", "KeyS", { ctrlKey: true }), "Mod+S", false)).toBe(true);
        expect(matchesAccelerator(press("s", "KeyS", { metaKey: true }), "Mod+S", true)).toBe(true);
        expect(matchesAccelerator(press("s", "KeyS", { ctrlKey: true }), "Mod+S", true)).toBe(false);
    });

    it("fails when an extra modifier is held", () => {
        expect(matchesAccelerator(press("s", "KeyS", { ctrlKey: true, shiftKey: true }), "Mod+S", false)).toBe(false);
    });
});

describe("acceleratorFromEvent", () => {
    it("records portable accelerators for each platform", () => {
        expect(acceleratorFromEvent(press("p", "KeyP", { ctrlKey: true, shiftKey: true }), false)).toBe("Mod+Shift+P");
        expect(acceleratorFromEvent(press("p", "KeyP", { metaKey: true, ctrlKey: true }), true)).toBe("Mod+Ctrl+P");
    });

    it("round-trips through matchesAccelerator", () => {
        const event = press("k", "KeyK", { ctrlKey: true, altKey: true });
        expect(matchesAccelerator(event, acceleratorFromEvent(event, false)!, false)).toBe(true);
    });
});

describe("isRiskyWithoutModifier", () => {
    it("flags keys that would fire while typing", () => {
        expect(isRiskyWithoutModifier("Shift+A", false)).toBe(true);
        expect(isRiskyWithoutModifier("Mod+A", false)).toBe(false);
        expect(isRiskyWithoutModifier("F5", false)).toBe(false);
    });
});

describe("formatAccelerator", () => {
    it("uses names off macOS and symbols in macOS order on macOS", () => {
        expect(formatAccelerator("Mod+Shift+S", false)).toBe("Ctrl+Shift+S");
        expect(formatAccelerator("Mod+Shift+S", true)).toBe("⇧⌘S");
        expect(formatAccelerator("Mod+ArrowUp", false)).toBe("Ctrl+↑");
    });

    it("shows nothing for an invalid accelerator", () => {
        expect(formatAccelerator("", false)).toBe("");
    });
});

describe("VS Code style defaults", () => {
    it("zooms with the plus and minus keys of a Spanish layout", () => {
        expect(matchesAccelerator(press("+", "BracketRight", { ctrlKey: true }), "Mod++", false)).toBe(true);
        expect(matchesAccelerator(press("-", "Slash", { ctrlKey: true }), "Mod+-", false)).toBe(true);
        expect(matchesAccelerator(press("0", "Digit0", { metaKey: true }), "Mod+0", true)).toBe(true);
    });

    it("cycles tabs with Ctrl+Tab and Ctrl+Shift+Tab", () => {
        expect(matchesAccelerator(press("Tab", "Tab", { ctrlKey: true }), "Ctrl+Tab", false)).toBe(true);
        expect(matchesAccelerator(press("Tab", "Tab", { ctrlKey: true, shiftKey: true }), "Ctrl+Shift+Tab", true)).toBe(true);
        expect(matchesAccelerator(press("Tab", "Tab", { ctrlKey: true, shiftKey: true }), "Ctrl+Tab", false)).toBe(false);
    });

    it("reopens a closed tab with Mod+Shift+T whatever the shifted key reads", () => {
        expect(matchesAccelerator(press("T", "KeyT", { ctrlKey: true, shiftKey: true }), "Mod+Shift+T", false)).toBe(true);
        expect(matchesAccelerator(press("t", "KeyT", { metaKey: true, shiftKey: true }), "Mod+Shift+T", true)).toBe(true);
    });
});
