import { describe, expect, it } from "vitest";
import { parseAnsi } from "./ansi";
import { basicColors, brightColors } from "./ansi.constants";

describe("parseAnsi", () => {
    it("returns plain text as a single segment", () => {
        expect(parseAnsi("hola")).toEqual([{ text: "hola" }]);
    });

    it("applies basic and bright colours and resets them", () => {
        expect(parseAnsi("\x1b[31mrojo\x1b[0m normal\x1b[92m verde")).toEqual([
            { text: "rojo", color: basicColors[1] },
            { text: " normal" },
            { text: " verde", color: brightColors[2] },
        ]);
    });

    it("treats an empty SGR as a reset", () => {
        expect(parseAnsi("\x1b[1ma\x1b[mb")).toEqual([{ text: "a", bold: true }, { text: "b" }]);
    });

    it("supports 256-colour and true-colour foregrounds", () => {
        expect(parseAnsi("\x1b[38;5;196mx")[0].color).toBe("rgb(255, 0, 0)");
        expect(parseAnsi("\x1b[38;5;232mx")[0].color).toBe("rgb(8, 8, 8)");
        expect(parseAnsi("\x1b[38;2;1;2;3mx")[0].color).toBe("rgb(1, 2, 3)");
    });

    it("skips background colours without misreading their arguments", () => {
        expect(parseAnsi("\x1b[48;5;31;1mx")).toEqual([{ text: "x", bold: true }]);
    });

    it("drops escape sequences that are not styling", () => {
        expect(parseAnsi("a\x1b[2Kb\x1b[?25lc")).toEqual([{ text: "a" }, { text: "b" }, { text: "c" }]);
    });
});
