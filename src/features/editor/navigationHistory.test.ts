import { describe, expect, it } from "vitest";
import { landingMs, maxEntries, NavigationHistory } from "./navigationHistory";

const at = (path: string, line: number, column = 1) => ({ path, line, column });

describe("NavigationHistory", () => {
    it("treats nearby moves in the same file as one step", () => {
        const history = new NavigationHistory();
        history.record(at("a.chord", 1), 0);
        history.record(at("a.chord", 8), 0);
        history.record(at("a.chord", 15), 0);

        expect(history.back(0)).toBeNull();
        expect(history.current).toEqual(at("a.chord", 15));
    });

    it("goes back and forward across files and long jumps", () => {
        const history = new NavigationHistory();
        history.record(at("a.chord", 1), 0);
        history.record(at("a.chord", 50), 0);
        history.record(at("b.chord", 3), 0);

        expect(history.back(0)).toEqual(at("a.chord", 50));
        history.record(at("a.chord", 50), 1);
        expect(history.back(2)).toEqual(at("a.chord", 1));
        history.record(at("a.chord", 1), 3);
        expect(history.forward(4)).toEqual(at("a.chord", 50));
        history.record(at("a.chord", 50), 5);
        expect(history.forward(6)).toEqual(at("b.chord", 3));
        expect(history.forward(7)).toBeNull();
    });

    it("ignores the editor's own moves until the jump lands", () => {
        const history = new NavigationHistory();
        history.record(at("a.chord", 1), 0);
        history.record(at("b.chord", 80), 0);

        expect(history.back(0)).toEqual(at("a.chord", 1));
        // Opening a.chord restores its last cursor first; that must not drop b.chord from the steps ahead.
        history.record(at("a.chord", 200), 10);
        history.record(at("a.chord", 1), 20);

        expect(history.forward(30)).toEqual(at("b.chord", 80));
    });

    it("stops waiting for a jump that never lands", () => {
        const history = new NavigationHistory();
        history.record(at("a.chord", 1), 0);
        history.record(at("b.chord", 1), 0);
        history.back(0);

        history.record(at("c.chord", 1), landingMs + 1);
        expect(history.current).toEqual(at("c.chord", 1));
        expect(history.forward(landingMs + 2)).toBeNull();
    });

    it("drops the steps ahead when a new one is made", () => {
        const history = new NavigationHistory();
        history.record(at("a.chord", 1), 0);
        history.record(at("b.chord", 1), 0);
        history.back(0);
        history.record(at("a.chord", 1), 1);

        history.record(at("c.chord", 1), 2);
        expect(history.forward(3)).toBeNull();
        expect(history.back(4)).toEqual(at("a.chord", 1));
    });

    it("forgets deleted files and keeps a bounded list", () => {
        const history = new NavigationHistory();
        history.record(at("a.chord", 1), 0);
        history.record(at("b.chord", 1), 0);
        history.record(at("c.chord", 1), 0);
        history.forget("b.chord");

        expect(history.current).toEqual(at("c.chord", 1));
        expect(history.back(0)).toEqual(at("a.chord", 1));

        const long = new NavigationHistory();
        for (let i = 0; i < maxEntries + 10; i++) long.record(at(`${i}.chord`, 1), 0);
        let steps = 0;
        while (long.back(0)) steps++;
        expect(steps).toBe(maxEntries - 1);
    });
});
