import { describe, expect, it } from "vitest";
import { collectDeclarations, collectExports, collectSymbols, isReserved } from "./chord-symbols";

const kinds = (text: string, ignore?: { from: number; to: number }) => Object.fromEntries(collectSymbols(text, ignore).map((s) => [s.name, s.kind]));

describe("collectDeclarations", () => {
    it("finds declared names with their kind and position", () => {
        expect(collectDeclarations("var contador = 0")).toEqual([
            { name: "contador", kind: "variable", from: 4, to: 12, container: undefined },
        ]);
    });

    it("declares function parameters under their function", () => {
        const names = collectDeclarations("funcion sumar(a, b) { }");
        expect(names.map((n) => [n.name, n.kind, n.container])).toEqual([
            ["sumar", "function", undefined],
            ["a", "parameter", "sumar"],
            ["b", "parameter", "sumar"],
        ]);
    });

    it("declares named imports and whole modules", () => {
        expect(collectDeclarations("importar { leer, escribir } desde x").map((n) => [n.name, n.kind])).toEqual([
            ["leer", "import"],
            ["escribir", "import"],
        ]);
        expect(collectDeclarations("importar util").map((n) => [n.name, n.kind])).toEqual([["util", "module"]]);
    });
});

describe("collectSymbols", () => {
    it("records names that are only used, without the reserved words", () => {
        const found = kinds("var total = precio");
        expect(found.total).toBe("variable");
        expect(found.precio).toBe("used");
        expect(found.var).toBeUndefined();
        expect(isReserved("var")).toBe(true);
    });

    it("lets a later declaration win over an earlier use", () => {
        expect(kinds("imprimir(x)\nvar x = 1").x).toBe("variable");
    });

    it("ignores members after a dot", () => {
        expect(kinds("var a = objeto.campo").campo).toBeUndefined();
    });

    it("skips the name being typed", () => {
        expect(kinds("var abc = 1").abc).toBe("variable");
        expect(kinds("var abc = 1", { from: 4, to: 7 }).abc).toBeUndefined();
    });
});

describe("collectExports", () => {
    it("lists exported names with their kind and library", () => {
        expect(collectExports("exportar funcion saludar() {}\nvar edad = 3\nexportar edad", "utiles")).toEqual([
            { name: "saludar", kind: "function", from: "utiles" },
            { name: "edad", kind: "variable", from: "utiles" },
        ]);
    });
});
