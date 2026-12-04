import { notify } from "./Toasts";

/** Copies `text` to the clipboard; on failure shows an error toast. Resolves with whether it was copied. */
export const copyText = (text: string): Promise<boolean> =>
    navigator.clipboard.writeText(text).then(
        () => true,
        (error) => {
            notify("error", "No se pudo copiar al portapapeles.", [String(error)]);
            return false;
        },
    );
