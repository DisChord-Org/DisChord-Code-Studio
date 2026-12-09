import { describe, expect, it } from "vitest";
import { formatBytes } from "./Bytes";

describe("formatBytes", () => {
    it("shows nothing as zero bytes", () => {
        expect(formatBytes(0)).toBe("0 B");
        expect(formatBytes(-5)).toBe("0 B");
    });

    it("keeps whole bytes and one decimal for larger units", () => {
        expect(formatBytes(512)).toBe("512 B");
        expect(formatBytes(1536)).toBe("1.5 KB");
        expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    });

    it("stops at gigabytes", () => {
        expect(formatBytes(2048 * 1024 ** 3)).toBe("2048.0 GB");
    });
});
