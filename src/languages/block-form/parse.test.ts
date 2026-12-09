import { describe, expect, it } from "vitest";
import { listOf, listToText, literalOf, quote, toExpression } from "./parse";

describe("string helpers", () => {
    it("reads a literal only when it is one whole string", () => {
        expect(literalOf('  "hola"  ')).toBe("hola");
        expect(literalOf('"a" mas "b"')).toBeNull();
        expect(literalOf("nombre")).toBeNull();
    });

    it("reads every string of a list", () => {
        expect(listOf('[ "a", "b" ]')).toEqual(["a", "b"]);
        expect(listOf("[]")).toEqual([]);
    });

    it("quotes values, turning inner quotes into apostrophes because chord cannot escape them", () => {
        expect(quote('dijo "hola"')).toBe(`"dijo 'hola'"`);
        expect(listToText(["a", "b"])).toBe('[ "a", "b" ]');
        expect(listToText([])).toBe("");
    });
});

describe("toExpression", () => {
    it("keeps what already reads as an expression", () => {
        expect(toExpression('"hola"')).toBe('"hola"');
        expect(toExpression("42")).toBe("42");
        expect(toExpression("[1, 2]")).toBe("[1, 2]");
        expect(toExpression("usuario.nombre")).toBe("usuario.nombre");
        expect(toExpression("obtener(1)")).toBe("obtener(1)");
        expect(toExpression('"hola " mas nombre')).toBe('"hola " mas nombre');
    });

    it("quotes plain text so it compiles", () => {
        expect(toExpression("Hola a todos")).toBe('"Hola a todos"');
        expect(toExpression('Dijo "hola"')).toBe(`"Dijo 'hola'"`);
    });

    it("leaves an empty value empty", () => {
        expect(toExpression("   ")).toBe("");
    });
});
