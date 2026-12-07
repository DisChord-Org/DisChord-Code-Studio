import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatRelativeTime } from "./Time";

const now = new Date("2026-12-07T12:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
const second = 1000;
const minute = 60 * second;
const hour = 60 * minute;

describe("formatRelativeTime", () => {
    beforeEach(() => vi.useFakeTimers({ now }));
    afterEach(() => vi.useRealTimers());

    it("says it happened just now within the first two minutes", () => {
        expect(formatRelativeTime(ago(30 * second))).toBe("Ahora mismo");
        expect(formatRelativeTime(ago(119 * second))).toBe("Ahora mismo");
    });

    it("uses vague phrases for the first half hour", () => {
        expect(formatRelativeTime(ago(3 * minute))).toBe("Hace un momento");
        expect(formatRelativeTime(ago(10 * minute))).toBe("Hace cinco minutos");
    });

    it("counts the minutes during the first hour", () => {
        expect(formatRelativeTime(ago(30 * minute))).toBe("Hace 30 minutos");
        expect(formatRelativeTime(ago(59 * minute))).toBe("Hace 59 minutos");
    });

    it("counts the hours up to the same day", () => {
        expect(formatRelativeTime(ago(2 * hour))).toBe("Hace 2 horas");
        expect(formatRelativeTime(ago(5 * hour))).toBe("Hace 5 horas");
        expect(formatRelativeTime(ago(8 * hour))).toBe("Hoy");
    });

    it("marks yesterday and then shows the full date", () => {
        expect(formatRelativeTime(ago(24 * hour))).toBe("Ayer");
        expect(formatRelativeTime(ago(72 * hour))).toBe("04/12/2026");
    });
});
