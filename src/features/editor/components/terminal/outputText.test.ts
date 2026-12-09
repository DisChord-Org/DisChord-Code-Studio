import { describe, expect, it } from "vitest";
import { formatDuration, stripAnsi } from "./outputText";

describe("formatDuration", () => {
    it("shows seconds, then minutes, then hours", () => {
        expect(formatDuration(0)).toBe("0s");
        expect(formatDuration(59_999)).toBe("59s");
        expect(formatDuration(61_000)).toBe("1m 01s");
        expect(formatDuration(3_660_000)).toBe("1h 01m");
    });

    it("never goes negative", () => {
        expect(formatDuration(-500)).toBe("0s");
    });
});

describe("stripAnsi", () => {
    it("removes colour and control sequences", () => {
        expect(stripAnsi("\x1b[1;31merror\x1b[0m: \x1b[?25lfallo")).toBe("error: fallo");
    });
});
