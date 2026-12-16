import { useRef, useEffect, useState, forwardRef, useImperativeHandle } from "react";
import { filesApi } from "../../../../api";

import { EditorView, basicSetup } from "codemirror";
import { Annotation, EditorState, Transaction } from "@codemirror/state";
import { oneDark } from "@codemirror/theme-one-dark";
import { keymap, scrollPastEnd } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { vscodeKeymap } from "./vscodeKeymap";
import type { MinimapViewport, CodeCanvasHandle, GotoTarget } from "../../types";

import { languageFor, loadedLanguageFor } from "../../../../languages/language-for-file";
import { loadLibraryExports } from "../../../../languages/chord-libraries";
import { dischordEditorTheme } from "../../../../languages/editor-theme";
import { completionTheme } from "../../../../languages/completion-theme";
import { searchTheme } from "../../../../languages/search-theme";
import { blockForm } from "../../../../languages/block-form";
import {
    languageConf, wrapConf, indentConf, diagnosticsConf, blockFormConf, indentExtension, isChordFile,
    languageExtensionFor, completionExtensionFor, addFlash, clearFlash, flashField,
} from "./codeMirrorExtensions";
import { rememberTabView, restoreTabView } from "../../tabsSession";
import { navigationHistory } from "../../navigationHistory";
import { clearActiveEditor, isActiveEditor, setActiveEditor } from "./activeEditor";
import { historyField, saveEditorState, takeEditorState } from "./editorStates";
import { copyFlashMs } from "./CodeCanvas.constants";
import { useConfig } from "../../../settings";
import { useShortcut } from "../../../shortcuts";
import { middleClickJustHappened } from "../../../../utils/MiddleClick";
import { forgetDiagnostics, applyRename, goToDefinition, isValidIdentifier, languageIntelligence, liveDiagnostics, renameTargets } from "../../../compiler";
import { Modal } from "../../../../components/ui";
import { showError } from "../../../../utils/Dialogs";
import { notify } from "../../../../utils/Toasts";

interface CodeCanvasProps {
    projectName: string;
    relative_path: string;
    fileName: string;
    setIsDirty: (value: boolean) => void;
    content: string;
    onChange: (value: string) => void;
    beforeSave?: (path: string, content: string) => Promise<"save" | "cancel" | "reloaded">;
    onViewportChange?: (viewport: MinimapViewport) => void;
    goto?: GotoTarget | null;
    requireFocus?: boolean;
}

const changeDebounceMs = 250;

/** Marks a change that came from the file on disk, not from typing: it is not an edit, and cannot be undone. */
const fromDisk = Annotation.define<boolean>();

export const CodeCanvas = forwardRef<CodeCanvasHandle, CodeCanvasProps>(({
    projectName, relative_path, fileName, content, setIsDirty, onChange, beforeSave, onViewportChange, goto, requireFocus = false
}, ref) => {
    const editorRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const lastEmitted = useRef<string | null>(null);
    const { config, updateConfig } = useConfig();

    const onViewportChangeRef = useRef(onViewportChange);
    onViewportChangeRef.current = onViewportChange;

    const wordWrapRef = useRef(config.editor_word_wrap);
    wordWrapRef.current = config.editor_word_wrap;

    const tabSizeRef = useRef(config.editor_tab_size);
    tabSizeRef.current = config.editor_tab_size;

    const useTabsRef = useRef(config.editor_use_tabs);
    useTabsRef.current = config.editor_use_tabs;

    const blockFormOn = config.editor_block_form && isChordFile(fileName);
    const blockFormOnRef = useRef(blockFormOn);
    blockFormOnRef.current = blockFormOn;

    const blockFormExtension = (on: boolean) =>
        on
            ? blockForm(() => {
                updateConfigRef.current({ editor_block_form: false });
                notify("info", "Puedes volver a activar el formulario de bloques en Configuración > Editor.");
            })
            : [];

    const diagnosticsOn = config.editor_live_diagnostics && isChordFile(fileName);
    const diagnosticsOnRef = useRef(diagnosticsOn);
    diagnosticsOnRef.current = diagnosticsOn;

    const finalNewlineRef = useRef(config.editor_final_newline);
    finalNewlineRef.current = config.editor_final_newline;

    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const setIsDirtyRef = useRef(setIsDirty);
    setIsDirtyRef.current = setIsDirty;

    const beforeSaveRef = useRef(beforeSave);
    beforeSaveRef.current = beforeSave;

    const fileNameRef = useRef(fileName);
    fileNameRef.current = fileName;

    const changeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const copyFlashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const changePending = useRef(false);
    const dirtyMarked = useRef(false);

    const flushChange = () => {
        clearTimeout(changeTimer.current);
        const view = viewRef.current;
        if (!changePending.current || !view) return;
        changePending.current = false;
        lastEmitted.current = view.state.doc.toString();
        onChangeRef.current(lastEmitted.current);
    };

    const updateConfigRef = useRef(updateConfig);
    updateConfigRef.current = updateConfig;

    useShortcut("editor.goToDefinition", () => {
        const view = viewRef.current;
        if (view && (view.hasFocus || !requireFocus)) goToDefinition(view, relative_path);
    });

    const [renaming, setRenaming] = useState<{ name: string; ranges: { from: number; to: number }[] } | null>(null);

    useShortcut("editor.renameSymbol", () => {
        const view = viewRef.current;
        if (!view || (requireFocus && !view.hasFocus)) return;
        const targets = renameTargets(view, relative_path);
        if (targets) setRenaming(targets);
    });

    const submitRename = (newName: string) => {
        const view = viewRef.current;
        const name = newName.trim();
        if (!view || !renaming || name === renaming.name) return;
        if (!isValidIdentifier(name)) {
            showError(`"${name}" no es un nombre válido.`);
            return;
        }
        applyRename(view, renaming.ranges, name);
    };

    useShortcut("editor.toggleBlockForm", () => {
        const view = viewRef.current;
        if (view && isChordFile(fileName) && (view.hasFocus || !requireFocus)) updateConfigRef.current({ editor_block_form: !blockFormOnRef.current });
    });

    useShortcut("editor.toggleWordWrap", () => updateConfigRef.current({ editor_word_wrap: !wordWrapRef.current }));

    useImperativeHandle(ref, () => ({
        scrollTo: (scrollTop: number) => {
            const scroller = viewRef.current?.scrollDOM;
            if (scroller) scroller.scrollTop = scrollTop;
        }
    }), []);

    const handleSave = async (view: EditorView) => {
        flushChange();
        const doc = view.state.doc;
        if (finalNewlineRef.current && doc.length > 0 && doc.sliceString(doc.length - 1) !== "\n") {
            view.dispatch({ changes: { from: doc.length, insert: "\n" } });
        }

        const saved = view.state.doc.toString();
        try {
            if (beforeSaveRef.current && (await beforeSaveRef.current(relative_path, saved)) !== "save") return;
            await filesApi.saveContent(projectName, relative_path, saved);
            if (viewRef.current?.state.doc.toString() === saved) {
                dirtyMarked.current = false;
                setIsDirtyRef.current(false);
            }
        } catch (error) {
            console.error(error);
            notify("error", `No se pudo guardar "${fileNameRef.current}".`, [String(error)]);
        }
    };

    useEffect(() => {
        if (!editorRef.current) return;

        loadLibraryExports(projectName);

        const extensions = [
                    basicSetup,
                    oneDark,
                    scrollPastEnd(),
                    flashField,
                    languageConf.of(languageExtensionFor(fileName)),
                    wrapConf.of(wordWrapRef.current ? EditorView.lineWrapping : []),
                    indentConf.of(indentExtension(tabSizeRef.current, useTabsRef.current)),
                    ...(isChordFile(fileName) ? [languageIntelligence(projectName, relative_path)] : []),
                    diagnosticsConf.of(diagnosticsOnRef.current ? liveDiagnostics(projectName, relative_path) : []),
                    completionExtensionFor(fileName),
                    keymap.of([indentWithTab]),
                    vscodeKeymap,
                    EditorView.updateListener.of((update) => {
                        if (update.selectionSet) {
                            rememberTabView(projectName, relative_path, update.view);
                            const head = update.state.selection.main.head;
                            const line = update.state.doc.lineAt(head);
                            navigationHistory.record({ path: relative_path, line: line.number, column: head - line.from + 1 });
                        }
                        if (update.docChanged) {
                            if (!update.transactions.some((tr) => tr.annotation(fromDisk))) {
                                if (!dirtyMarked.current) {
                                    dirtyMarked.current = true;
                                    setIsDirtyRef.current(true);
                                }
                                changePending.current = true;
                                clearTimeout(changeTimer.current);
                                changeTimer.current = setTimeout(() => {
                                    flushChange();
                                    reportViewport();
                                }, changeDebounceMs);
                            } else {
                                reportViewport();
                            }
                        }
                    }),
                    EditorView.domEventHandlers({
                        focus: (_event, focused) => setActiveEditor(focused),
                        paste: () => middleClickJustHappened(),
                        copy: (_event, copyView) => {
                            const { from, to } = copyView.state.selection.main;
                            if (from === to) return;

                            clearTimeout(copyFlashTimer.current);
                            copyView.dispatch({ effects: addFlash.of({ from, to }) });
                            copyFlashTimer.current = setTimeout(() => {
                                if (viewRef.current === copyView) copyView.dispatch({ effects: clearFlash.of(null) });
                            }, copyFlashMs);
                        }
                    }),
                    dischordEditorTheme,
                    completionTheme,
                    searchTheme,
                    blockFormConf.of(blockFormExtension(blockFormOnRef.current))
        ];

        const savedJson = takeEditorState(projectName, relative_path, content);
        let state: EditorState | null = null;
        if (savedJson) {
            try {
                state = EditorState.fromJSON(savedJson, { extensions }, { history: historyField });
            } catch (error) {
                console.error("No se pudo restaurar el historial:", error);
            }
        }

        const view = new EditorView({
            state: state ?? EditorState.create({ doc: content, extensions }),
            parent: editorRef.current
        });

        viewRef.current = view;

        if (!isChordFile(fileName) && !loadedLanguageFor(fileName)) {
            languageFor(fileName)
                .then((support) => {
                    if (support && viewRef.current === view) view.dispatch({ effects: languageConf.reconfigure(support) });
                })
                .catch((error) => console.error(`No se pudo cargar la sintaxis de ${fileName}:`, error));
        }

        restoreTabView(projectName, relative_path, view);
        view.focus();
        setActiveEditor(view);

        const scroller = view.scrollDOM;
        const reportViewport = () => {
            onViewportChangeRef.current?.({
                scrollTop: scroller.scrollTop,
                scrollHeight: scroller.scrollHeight,
                clientHeight: scroller.clientHeight,
            });
        };

        requestAnimationFrame(() => requestAnimationFrame(reportViewport));

        const rememberScroll = () => rememberTabView(projectName, relative_path, view);
        scroller.addEventListener("scroll", rememberScroll, { passive: true });
        scroller.addEventListener("scroll", reportViewport, { passive: true });
        const resizeObserver = new ResizeObserver(reportViewport);
        resizeObserver.observe(scroller);

        return () => {
            clearTimeout(copyFlashTimer.current);
            scroller.removeEventListener("scroll", rememberScroll);
            scroller.removeEventListener("scroll", reportViewport);
            resizeObserver.disconnect();
            flushChange();
            saveEditorState(projectName, relative_path, view.state);
            clearActiveEditor(view);
            view.destroy();
            viewRef.current = null;
            forgetDiagnostics(relative_path);
        }
        // The view is built once per mount (EditorPane keys this component by project and path); settings
        // that change later are applied by the effects below through compartments, read here via refs.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [relative_path]);

    useEffect(() => {
        viewRef.current?.dispatch({
            effects: wrapConf.reconfigure(config.editor_word_wrap ? EditorView.lineWrapping : [])
        });
    }, [config.editor_word_wrap]);

    useEffect(() => {
        viewRef.current?.dispatch({
            effects: diagnosticsConf.reconfigure(diagnosticsOn ? liveDiagnostics(projectName, relative_path) : []),
        });
        if (!diagnosticsOn) forgetDiagnostics(relative_path);
        // projectName and relative_path are fixed for this mount; only the toggle matters.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [diagnosticsOn]);

    useEffect(() => {
        viewRef.current?.dispatch({ effects: blockFormConf.reconfigure(blockFormExtension(blockFormOn)) });
    }, [blockFormOn]);

    useEffect(() => {
        viewRef.current?.dispatch({
            effects: indentConf.reconfigure(indentExtension(config.editor_tab_size, config.editor_use_tabs))
        });
    }, [config.editor_tab_size, config.editor_use_tabs]);

    useEffect(() => {
        const view = viewRef.current;
        if (!view || content === lastEmitted.current || view.state.doc.toString() === content) return;

        dirtyMarked.current = false;
        changePending.current = false;
        clearTimeout(changeTimer.current);
        const caret = Math.min(view.state.selection.main.head, content.length);
        view.dispatch({
            changes: { from: 0, to: view.state.doc.length, insert: content },
            selection: { anchor: caret },
            annotations: [fromDisk.of(true), Transaction.addToHistory.of(false)],
        });
    }, [content]);

    useEffect(() => {
        const view = viewRef.current;
        if (!view || !goto || goto.path !== relative_path) return;

        const line = view.state.doc.line(Math.min(Math.max(goto.line, 1), view.state.doc.lines));
        const pos = line.from + Math.min(Math.max(goto.column - 1, 0), line.length);
        view.dispatch({ selection: { anchor: pos }, effects: EditorView.scrollIntoView(pos, { y: "center" }) });
        view.focus();
    }, [goto, relative_path]);

    useEffect(() => {
        const triggerSave = () => {
            if (viewRef.current && isActiveEditor(viewRef.current)) {
                handleSave(viewRef.current);
            }
        };

        window.addEventListener("dischord-save", triggerSave);
        return () => window.removeEventListener("dischord-save", triggerSave);
        // handleSave reads everything that can change through refs, so the listener only follows the file.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [relative_path, projectName]);

    return (
        <div className="h-full w-full overflow-hidden">
            <div className="editor-zoom-wrapper selection:bg-accent/30" ref={editorRef} />
            <Modal
                isOpen={renaming !== null}
                title={renaming ? `Renombrar "${renaming.name}"` : "Renombrar"}
                placeholder={renaming?.name ?? "Nuevo nombre"}
                detail={renaming ? `Se cambiarán ${renaming.ranges.length} apariciones en este archivo.` : undefined}
                confirmLabel="Renombrar"
                onClose={() => setRenaming(null)}
                onSubmit={submitRename}
            />
        </div>
    );
});

CodeCanvas.displayName = "CodeCanvas";