import { chordTheme } from "../../../../languages/chord-theme";
import {
    chordKeywords,
    chordControlFlow,
    chordBuiltins,
    chordAtoms,
} from "../../../../languages/chord-language";
import { genericKeywords, genericLiterals } from "./CodeMinimap.constants";

const keywordSet = new Set(
    [...genericKeywords, ...chordKeywords, ...chordControlFlow].map((w) => w.toLowerCase())
);
const literalSet = new Set(
    [...genericLiterals, ...chordAtoms].map((w) => w.toLowerCase())
);
const builtinSet = new Set(chordBuiltins.map((w) => w.toLowerCase()));

const tokenRe = /(\/\/.*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(\b\d+(?:\.\d+)?\b)|([\p{L}_$][\p{L}\p{N}_$]*)|([{}[\]().,;:=+\-*/%<>!&|^~?])|(\s+)/gu;

export interface Token {
    start: number;
    text: string;
    color: string;
    isIdentifier?: boolean;
}

/** What a .chord line leaves open for the next one. */
type Open = "string" | "comment" | null;

// DisChord has only "strings", without escapes, and both they and /* comments */ may span lines.
const chordRe = /(\/\/.*|\/\*.*?(?:\*\/|$))|("[^"]*(?:"|$))|(\b\d+(?:\.\d+)?\b)|([\p{L}_@][\p{L}\p{N}_@]*)|([{}[\]().,;:=+\-*/%<>!&|^~?])|(\s+)/gu;

const tokenizeLine = (line: string, re: RegExp, from: number): Token[] => {
    const tokens: Token[] = [];
    re.lastIndex = from;
    let match: RegExpExecArray | null;

    while ((match = re.exec(line)) !== null) {
        const [, comment, string, number, identifier, punct, space] = match;
        const start = match.index;

        if (space) continue;
        if (comment) { tokens.push({ start, text: comment, color: chordTheme.comment }); continue; }
        if (string) { tokens.push({ start, text: string, color: chordTheme.string }); continue; }
        if (number) { tokens.push({ start, text: number, color: chordTheme.number }); continue; }
        if (punct) { tokens.push({ start, text: punct, color: chordTheme.punctuation }); continue; }
        if (identifier) {
            const lower = identifier.toLowerCase();
            let color: string = chordTheme.default;
            let isIdentifier = true;
            if (keywordSet.has(lower)) { color = chordTheme.keyword; isIdentifier = false; }
            else if (literalSet.has(lower)) { color = chordTheme.number; isIdentifier = false; }
            else if (builtinSet.has(lower)) { color = chordTheme.function; isIdentifier = false; }
            tokens.push({ start, text: identifier, color, isIdentifier });
        }
    }

    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        if (!token.isIdentifier) continue;
        const next = tokens[i + 1];
        if (next?.text === "(") token.color = chordTheme.function;
        else if (next?.text === ":") token.color = chordTheme.property;
    }

    return tokens;
};

const openAfter = (token: Token | undefined): Open => {
    if (!token) return null;
    const { text } = token;
    if (text.startsWith('"')) return text.length > 1 && text.endsWith('"') ? null : "string";
    return text.startsWith("/*") && !(text.length > 3 && text.endsWith("*/")) ? "comment" : null;
};

export const tokenizeLines = (lines: string[], isChord: boolean): Token[][] => {
    if (!isChord) return lines.map((line) => tokenizeLine(line, tokenRe, 0));

    let open: Open = null;
    return lines.map((line) => {
        const head: Token[] = [];
        let from = 0;

        if (open) {
            const closing = open === "string" ? '"' : "*/";
            const end = line.indexOf(closing);
            from = end === -1 ? line.length : end + closing.length;
            if (from > 0) head.push({ start: 0, text: line.slice(0, from), color: open === "string" ? chordTheme.string : chordTheme.comment });
            if (end === -1) return head;
        }

        const tokens = tokenizeLine(line, chordRe, from);
        open = openAfter(tokens[tokens.length - 1]);
        return head.concat(tokens);
    });
};
