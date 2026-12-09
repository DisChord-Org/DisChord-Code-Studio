import { describe, expect, it } from "vitest";
import { filterPaths, fuzzyScore } from "./fuzzy";

describe("fuzzyScore", () => {
    it("matches letters in order, ignoring case", () => {
        expect(fuzzyScore("mc", "src/Main.chord")).not.toBeNull();
        expect(fuzzyScore("cm", "src/main.chord")).not.toBeNull();
        expect(fuzzyScore("xyz", "src/main.chord")).toBeNull();
    });

    it("scores an empty query as a neutral match", () => {
        expect(fuzzyScore("", "anything")).toBe(0);
    });

    it("prefers a match in the file name over one spread through folders", () => {
        const inName = fuzzyScore("main", "src/main.chord")!;
        const spread = fuzzyScore("main", "modules/app/install/nothing.txt")!;
        expect(inName).toBeGreaterThan(spread);
    });
});

describe("filterPaths", () => {
    const paths = ["src/commands/ping.chord", "src/main.chord", "README.md", "lib/maintenance.chord"];

    it("returns the first paths unchanged for a blank query", () => {
        expect(filterPaths(paths, "  ", 2)).toEqual(paths.slice(0, 2));
    });

    it("drops non-matches and ranks the best match first", () => {
        const result = filterPaths(paths, "main");
        expect(result[0]).toBe("src/main.chord");
        expect(result).not.toContain("README.md");
    });

    it("honours the limit", () => {
        expect(filterPaths(paths, "c", 1)).toHaveLength(1);
    });
});
