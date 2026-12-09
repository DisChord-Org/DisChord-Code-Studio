import { compilerApi } from "../../api";
import { setCorelib } from "../../languages/chord-corelib";
import type { Corelib } from "./types";

export const checkSource = compilerApi.check;

let corelibRequest: Promise<Corelib | null> | null = null;

export const loadCorelib = (): Promise<Corelib | null> => {
    corelibRequest ??= compilerApi.corelib()
        .then((corelib) => {
            const valid = corelib && typeof corelib === "object" && "schema" in corelib ? corelib : null;
            setCorelib(valid);
            return valid;
        })
        .catch((error) => {
            console.error("No se pudo leer el vocabulario del compilador:", error);
            corelibRequest = null;
            return null;
        });

    return corelibRequest;
};
