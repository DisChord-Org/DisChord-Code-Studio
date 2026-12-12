import { describe, expect, it } from "vitest";
import { describeOutcome, firstLine, friendlyError, plural } from "./PackageManager.utils";
import type { PkgOpOutcome, PkgResult } from "../types";

const result = (pkg: string, overrides: Partial<PkgResult> = {}): PkgResult => ({
    package: pkg,
    version: "1.0.0",
    phase: "done",
    message: null,
    severity: "success",
    warned: false,
    consent: null,
    ...overrides,
});

const outcome = (overrides: Partial<PkgOpOutcome>): PkgOpOutcome => ({
    success: true,
    changed: true,
    needs_consent: false,
    output: "",
    results: [],
    ...overrides,
});

describe("firstLine", () => {
    it("takes the first non-empty line and drops an error prefix", () => {
        expect(firstLine("\n  \nError: algo falló\nmás")).toBe("algo falló");
    });

    it("cuts very long lines", () => {
        expect(firstLine("x".repeat(300))).toHaveLength(201);
    });
});

describe("plural", () => {
    it("picks the form by count", () => {
        expect(plural(1, "librería", "librerías")).toBe("1 librería");
        expect(plural(3, "librería", "librerías")).toBe("3 librerías");
    });
});

describe("friendlyError", () => {
    it("explains known failures in plain words and keeps the raw text", () => {
        const { message, details } = friendlyError("Error: getaddrinfo ENOTFOUND registry\nat x");
        expect(message).toMatch(/conexión/);
        expect(details).toEqual(["Error: getaddrinfo ENOTFOUND registry", "at x"]);
    });

    it("falls back to the first line, or a generic message when there is none", () => {
        expect(friendlyError("algo raro").message).toBe("algo raro");
        expect(friendlyError("").message).toBe("Ocurrió un error inesperado.");
    });
});

describe("describeOutcome", () => {
    it("reports a successful install with its dependencies", () => {
        const described = describeOutcome("install", "http", outcome({ results: [result("http"), result("json")] }));
        expect(described.level).toBe("success");
        expect(described.message).toBe("http instalada. Incluye 1 dependencia.");
        expect(described.details).toHaveLength(2);
    });

    it("says nothing changed as info", () => {
        const described = describeOutcome("install", "http", outcome({ changed: false, results: [result("http", { severity: "info" })] }));
        expect(described).toEqual({ level: "info", message: "http ya estaba instalada.", details: [] });
    });

    it("blames a failed dependency by name", () => {
        const described = describeOutcome("install", "http", outcome({
            success: false,
            results: [result("http"), result("json", { severity: "error", phase: "not_found" })],
        }));
        expect(described.level).toBe("error");
        expect(described.message).toBe("No se pudo instalar http: falló la dependencia json (no se encontró)");
    });

    it("warns about unsigned packages", () => {
        const described = describeOutcome("use", "http", outcome({ results: [result("http", { warned: true })] }));
        expect(described.level).toBe("warning");
        expect(described.message).toMatch(/no está firmado/);
    });

    it("counts synced libraries", () => {
        const described = describeOutcome("sync", "", outcome({ results: [result("a"), result("b")] }));
        expect(described.message).toBe("2 librerías sincronizadas.");
    });
});
