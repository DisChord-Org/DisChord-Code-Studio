import { describe, expect, it } from "vitest";
import { consentQuestion, describeOutcome } from "./PackageManager.utils";
import type { PkgOpOutcome, PkgResult } from "../types";

const result = (overrides: Partial<PkgResult> = {}): PkgResult => ({
    package: "ent",
    version: "v1.0.0",
    phase: "done",
    message: null,
    severity: "success",
    warned: false,
    consent: null,
    ...overrides,
});

const outcome = (overrides: Partial<PkgOpOutcome> = {}): PkgOpOutcome => ({
    success: true,
    changed: true,
    needs_consent: false,
    output: "",
    results: [result()],
    ...overrides,
});

/** A package the CLI stopped at: it warned about it and then gave up, waiting for consent. */
const pending = (name: string, consent: PkgResult["consent"]) =>
    result({ package: name, phase: "error", severity: "error", warned: true, consent, message: "Instalación abortada" });

describe("consentQuestion", () => {
    it("names an unsigned package and says what is wrong with it", () => {
        const question = consentQuestion(outcome({ success: false, needs_consent: true, results: [pending("ent", "unsigned")] }));

        expect(question.message).toBe("ent@v1.0.0 no está firmado y podría contener código malicioso. ¿Instalarlo de todos modos?");
        expect(question.confirmLabel).toBe("Instalar de todos modos");
    });

    it("tells an unverified source apart from a missing signature", () => {
        const question = consentQuestion(outcome({ success: false, needs_consent: true, results: [pending("ent", "untrusted")] }));

        expect(question.message).toContain("viene de un origen que DisChord no ha verificado");
    });

    it("only lists the packages that are waiting for consent", () => {
        const question = consentQuestion(outcome({
            success: false,
            needs_consent: true,
            results: [
                pending("ent", "unsigned"),
                pending("sf", "untrusted"),
                result({ package: "app", phase: "error", severity: "error", message: "No se pudieron restaurar las dependencias" }),
            ],
        }));

        expect(question.message).toContain("Hay 2 paquetes");
        expect(question.message).toContain("ent@v1.0.0, sf@v1.0.0");
        expect(question.message).not.toContain("app");
    });
});

describe("describeOutcome", () => {
    it("treats declined consent as information, not as an error", () => {
        const described = describeOutcome("install", "ent", outcome({ success: false, changed: false, needs_consent: true, results: [pending("ent", "unsigned")] }));

        expect(described.level).toBe("info");
        expect(described.message).toBe("No se llegó a instalar ent: no se aceptó instalar ent@v1.0.0.");
    });

    it("warns after installing an unsigned package", () => {
        const described = describeOutcome("install", "ent", outcome({ results: [result({ warned: true, consent: "unsigned" })] }));

        expect(described.level).toBe("warning");
        expect(described.message).toBe("ent instalada. Atención: el paquete no está firmado.");
    });

    it("warns after installing a package of an unverified source", () => {
        const described = describeOutcome("install", "ent", outcome({ results: [result({ warned: true, consent: "untrusted" })] }));

        expect(described.level).toBe("warning");
        expect(described.message).toBe("ent instalada. Atención: se instaló un paquete de un origen no verificado.");
    });

    it("still reports a real failure as an error", () => {
        const described = describeOutcome("install", "ent", outcome({
            success: false,
            changed: false,
            results: [result({ phase: "error", severity: "error", message: "Error: es un paquete oficial y no está firmado" })],
        }));

        expect(described.level).toBe("error");
        expect(described.message).toBe("No se pudo instalar ent: es un paquete oficial y no está firmado");
    });

    it("reports a plain install as a success", () => {
        expect(describeOutcome("install", "ent", outcome())).toEqual({ level: "success", message: "ent instalada.", details: [] });
    });
});
