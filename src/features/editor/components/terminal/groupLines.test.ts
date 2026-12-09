import { describe, expect, it } from "vitest";
import { groupLines, isError, isProblem } from "./groupLines";
import type { LineKind, OutputLine } from "./types";

let nextId = 0;
const line = (kind: LineKind, text: string): OutputLine => ({ id: nextId++, kind, text, ts: 0 });
const shape = (lines: OutputLine[]) =>
    groupLines(lines).map((item) => (item.type === "line" ? item.line.text : item.lines.map((l) => l.text)));

describe("line kinds", () => {
    it("counts warnings as problems but not as errors", () => {
        expect(isProblem("warning")).toBe(true);
        expect(isError("warning")).toBe(false);
        expect(isError("stderr")).toBe(true);
        expect(isProblem("stdout")).toBe(false);
    });
});

describe("groupLines", () => {
    it("keeps ordinary output line by line", () => {
        expect(shape([line("stdout", "hola"), line("info", "listo")])).toEqual(["hola", "listo"]);
    });

    it("folds a run of runtime noise into one details item", () => {
        const noisy = [
            line("stderr", "  12 | var x = 1"),
            line("stderr", "      ^^^"),
            line("stderr", "    at main (node:internal/x)"),
        ];
        expect(shape([line("stdout", "antes"), ...noisy, line("stdout", "después")])).toEqual([
            "antes",
            ["  12 | var x = 1", "      ^^^", "    at main (node:internal/x)"],
            "después",
        ]);
    });

    it("leaves a little noise visible instead of hiding it", () => {
        expect(shape([line("stderr", "      ^^^"), line("stdout", "ok")])).toEqual(["      ^^^", "ok"]);
    });

    it("takes a failed command block up to the runtime banner, with the excerpt just before it", () => {
        const items = shape([
            line("stderr", "  3 | enviar()"),
            line("stderr", "error: Command failed: bun run main"),
            line("stderr", "   status: 1"),
            line("stderr", ""),
            line("stderr", "Bun v1.2.0"),
            line("stderr", "real error after"),
        ]);
        expect(items).toEqual([
            ["  3 | enviar()", "error: Command failed: bun run main", "   status: 1", "Bun v1.2.0"],
            "real error after",
        ]);
    });

    it("does not swallow output lines into a block", () => {
        expect(shape([line("stderr", "error: Command failed: x"), line("stdout", "fuera")])).toEqual([
            ["error: Command failed: x"],
            "fuera",
        ]);
    });
});
