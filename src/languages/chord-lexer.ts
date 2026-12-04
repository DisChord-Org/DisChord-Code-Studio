export interface Token {
    text: string;
    from: number;
    to: number;
    type: "word" | "punct";
}

/**
 * Skips a whole string from its opening quote, interpolations included, and returns where it ends (`to`
 * if it is still open). As in the compiler, the first quote always closes it: \ escapes nothing.
 */
export const skipString = (text: string, start: number, to = text.length): number => {
    const end = text.indexOf('"', start + 1);
    return end === -1 || end >= to ? to : end + 1;
};

export const tokenize = (text: string): Token[] => {
    const tokens: Token[] = [];
    const length = text.length;
    let i = 0;

    while (i < length) {
        const ch = text[i];

        if (ch === "/" && text[i + 1] === "/") {
            while (i < length && text[i] !== "\n") i++;
        } else if (ch === "/" && text[i + 1] === "*") {
            const end = text.indexOf("*/", i + 2);
            i = end === -1 ? length : end + 2;
        } else if (ch === '"') {
            i = skipString(text, i);
        } else if (/[A-Za-z_@À-ɏ]/.test(ch)) {
            const from = i;
            while (i < length && /[\w@À-ɏ]/.test(text[i])) i++;
            tokens.push({ text: text.slice(from, i), from, to: i, type: "word" });
        } else if (/\s/.test(ch) || /[0-9]/.test(ch)) {
            i++;
        } else {
            tokens.push({ text: ch, from: i, to: i + 1, type: "punct" });
            i++;
        }
    }

    return tokens;
};

export interface Position {
    inComment: boolean;
    inString: number | null;
    /** Inside the { } of a string: it is code there, so inString is null. */
    inInterpolation: boolean;
}

const code: Position = { inComment: false, inString: null, inInterpolation: false };
const comment: Position = { ...code, inComment: true };

/**
 * Walks a string from its opening quote, with the rules of the compiler: it may span lines, the first
 * quote always closes it and {{ }} are literal braces. Returns where it ends, or the position of `pos`.
 * An interpolation still open at `pos` counts: its } has not been typed yet.
 */
const scanString = (text: string, start: number, pos: number): number | Position => {
    let i = start + 1;
    let depth = 0;

    while (i < pos) {
        const ch = text[i];
        if (ch === '"') return i + 1;
        if (depth === 0 && (text.startsWith("{{", i) || text.startsWith("}}", i))) {
            i += 2;
            continue;
        }
        if (ch === "{") depth++;
        else if (ch === "}" && depth > 0) depth--;
        i++;
    }

    return depth > 0 ? { ...code, inInterpolation: true } : { ...code, inString: start };
};

export const positionKind = (text: string, pos: number): Position => {
    let i = 0;

    while (i < pos) {
        const ch = text[i];

        if (ch === "/" && text[i + 1] === "/") {
            const end = text.indexOf("\n", i);
            if (end === -1 || end >= pos) return comment;
            i = end;
        } else if (ch === "/" && text[i + 1] === "*") {
            const end = text.indexOf("*/", i + 2);
            if (end === -1 || end + 2 > pos) return comment;
            i = end + 2;
        } else if (ch === '"') {
            const result = scanString(text, i, pos);
            if (typeof result !== "number") return result;
            i = result;
        } else {
            i++;
        }
    }

    return code;
};
