import { describe, expect, it } from "vitest";
import { positionKind, skipString, tokenize } from "./chord-lexer";

const words = (text: string) => tokenize(text).filter((t) => t.type === "word").map((t) => t.text);

describe("tokenize", () => {
    it("splits words and punctuation with their offsets", () => {
        expect(tokenize("var x = 1")).toEqual([
            { text: "var", from: 0, to: 3, type: "word" },
            { text: "x", from: 4, to: 5, type: "word" },
            { text: "=", from: 6, to: 7, type: "punct" },
        ]);
    });

    it("skips comments, strings and numbers", () => {
        expect(words('// var a\nvar b /* var c */ = "var d" 42')).toEqual(["var", "b"]);
    });

    it("keeps accented letters and @ inside words", () => {
        expect(words("función @asincrono año")).toEqual(["función", "@asincrono", "año"]);
    });

    it("stops at an unclosed block comment", () => {
        expect(words("a /* b c")).toEqual(["a"]);
    });
});

describe("skipString", () => {
    it("ends right after the closing quote, which backslashes do not escape", () => {
        expect(skipString('"ab\\"cd"', 0)).toBe(5);
    });

    it("runs to the end when the string is still open", () => {
        expect(skipString('"abc', 0)).toBe(4);
        expect(skipString('"abc" x', 0, 3)).toBe(3);
    });
});

describe("positionKind", () => {
    it("knows when the cursor is in code, a comment or a string", () => {
        const text = 'var a = "hola" // fin';
        expect(positionKind(text, 4)).toEqual({ inComment: false, inString: null, inInterpolation: false });
        expect(positionKind(text, 11).inString).toBe(8);
        expect(positionKind(text, text.length).inComment).toBe(true);
    });

    it("leaves a line comment at the end of its line", () => {
        expect(positionKind("// a\nb", 6).inComment).toBe(false);
    });

    it("treats an open interpolation as code and {{ }} as literal braces", () => {
        expect(positionKind('"hola {nombre', 13)).toEqual({ inComment: false, inString: null, inInterpolation: true });
        expect(positionKind('"hola {{nombre', 14).inString).toBe(0);
        expect(positionKind('"hola {nombre} y', 16).inString).toBe(0);
    });

    it("stays inside an unclosed block comment", () => {
        expect(positionKind("/* abierto", 8).inComment).toBe(true);
        expect(positionKind("/* x */ y", 9).inComment).toBe(false);
    });
});
