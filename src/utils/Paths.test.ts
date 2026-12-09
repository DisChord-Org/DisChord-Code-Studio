import { describe, expect, it } from "vitest";
import { baseName, canMoveInto, isSameOrInside, joinPath, parentPath, remapPath } from "./Paths";

describe("path helpers", () => {
    it("joins onto the project root without a leading slash", () => {
        expect(joinPath("", "main.chord")).toBe("main.chord");
        expect(joinPath("src", "main.chord")).toBe("src/main.chord");
    });

    it("splits a path into its folder and its name", () => {
        expect(parentPath("src/bot/main.chord")).toBe("src/bot");
        expect(parentPath("main.chord")).toBe("");
        expect(baseName("src/bot/main.chord")).toBe("main.chord");
        expect(baseName("main.chord")).toBe("main.chord");
    });

    it("treats a folder as containing only what is under a separator", () => {
        expect(isSameOrInside("src", "src")).toBe(true);
        expect(isSameOrInside("src/a.chord", "src")).toBe(true);
        expect(isSameOrInside("src2/a.chord", "src")).toBe(false);
    });
});

describe("remapPath", () => {
    it("follows a moved file or anything inside a moved folder", () => {
        expect(remapPath("a.chord", "a.chord", "b.chord")).toBe("b.chord");
        expect(remapPath("src/a.chord", "src", "lib")).toBe("lib/a.chord");
    });

    it("leaves unrelated paths alone, even when they share a prefix", () => {
        expect(remapPath("src2/a.chord", "src", "lib")).toBe("src2/a.chord");
    });
});

describe("canMoveInto", () => {
    it("allows moving into another folder or the root", () => {
        expect(canMoveInto("src/a.chord", "lib")).toBe(true);
        expect(canMoveInto("src/a.chord", "")).toBe(true);
    });

    it("refuses moves that change nothing or would nest a folder in itself", () => {
        expect(canMoveInto("src/a.chord", "src")).toBe(false);
        expect(canMoveInto("src", "src")).toBe(false);
        expect(canMoveInto("src", "src/inner")).toBe(false);
    });
});
