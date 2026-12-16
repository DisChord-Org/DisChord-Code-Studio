import { EditorSelection, Prec } from "@codemirror/state";
import { keymap, type Command } from "@codemirror/view";
import { redo, selectLine } from "@codemirror/commands";
import { gotoLine } from "@codemirror/search";
import { openReplacePanel } from "../../../../languages/search-theme";

/** Opens a new indented line above the cursor's line and moves there (VS Code's Ctrl+Shift+Enter). */
const insertLineAbove: Command = (view) => {
    if (view.state.readOnly) return false;

    const { state } = view;
    const byNumber = new Map(state.selection.ranges.map((range) => {
        const line = state.doc.lineAt(range.from);
        return [line.number, line] as const;
    }));
    const lines = [...byNumber.values()];
    const indentOf = (text: string) => /^[ \t]*/.exec(text)?.[0] ?? "";

    // Each new line goes right before its line; the cursor ends at the end of the new line's indentation.
    let shift = 0;
    const cursors = lines.map((line) => {
        const indent = indentOf(line.text);
        const at = line.from + shift + indent.length;
        shift += indent.length + 1;
        return EditorSelection.cursor(at);
    });

    view.dispatch(state.update({
        changes: lines.map((line) => ({ from: line.from, insert: indentOf(line.text) + "\n" })),
        selection: EditorSelection.create(cursors),
        scrollIntoView: true,
        userEvent: "input",
    }));
    return true;
};

/** Scrolls the view by `lines` lines without moving the cursor (VS Code's Ctrl+Up / Ctrl+Down). */
const scrollLines = (lines: number): Command => (view) => {
    view.scrollDOM.scrollTop += lines * view.defaultLineHeight;
    return true;
};

/**
 * VS Code bindings that CodeMirror's own keymap lacks or puts elsewhere. It wins over basicSetup, so on
 * Windows and Linux Ctrl+G goes to a line (F3 still finds the next match), Ctrl+L selects the line and
 * Ctrl+Shift+Z redoes everywhere (CodeMirror only binds it on macOS and Linux).
 */
export const vscodeKeymap = Prec.high(keymap.of([
    { key: "Mod-Shift-z", run: redo, preventDefault: true },
    { key: "Mod-l", run: selectLine, preventDefault: true },
    { key: "Mod-Shift-Enter", run: insertLineAbove, preventDefault: true },
    { key: "Ctrl-g", run: gotoLine, preventDefault: true },
    // Not on macOS: there Ctrl+Up/Down are the system's (Mission Control) and CodeMirror's page up/down.
    { win: "Ctrl-ArrowUp", linux: "Ctrl-ArrowUp", run: scrollLines(-1), preventDefault: true },
    { win: "Ctrl-ArrowDown", linux: "Ctrl-ArrowDown", run: scrollLines(1), preventDefault: true },
    { key: "Mod-h", mac: "Mod-Alt-f", run: openReplacePanel, preventDefault: true },
]));
