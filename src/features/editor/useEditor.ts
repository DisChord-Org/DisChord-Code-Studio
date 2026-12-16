import { useEffect, useRef, useState } from "react";
import type { CodeCanvasHandle, MinimapViewport } from "./types";
import { gotoTabId, useShortcuts } from "../shortcuts";
import { useWindowLayout } from "./useWindowLayout";
import { useOpenTabs } from "./useOpenTabs";
import { useRunControl } from "./useRunControl";
import { useProjectWatcher } from "./useProjectWatcher";
import { useProjectLeave } from "./useProjectLeave";
import { defaultConfig, maxEditorFontSize, minEditorFontSize, useConfig } from "../settings";

const maxTabShortcuts = 9;

interface UseEditorArgs {
    projectName: string;
    onBack: () => void;
    onSwitchProject?: (name: string) => void;
}

export const useEditor = ({ projectName, onBack, onSwitchProject }: UseEditorArgs) => {
    const codeCanvasRef = useRef<CodeCanvasHandle>(null);
    const [minimapViewport, setMinimapViewport] = useState<MinimapViewport | undefined>(undefined);

    const { isMaximized } = useWindowLayout(projectName);
    const reloadTabs = useRef<() => void>(() => {});
    const { fileTree, refreshFiles } = useProjectWatcher(projectName, () => reloadTabs.current());
    const tabs = useOpenTabs(projectName);
    reloadTabs.current = tabs.reloadCleanTabs;
    const run = useRunControl(projectName);

    const { handleFileSelect, openTabs, closeActiveTab, activateTabAt, reopenClosedTab, navigate, openShortcutsTab } = tabs;
    const { config, updateConfig } = useConfig();
    const zoomFont = (size: number) =>
        updateConfig({ editor_font_size: Math.min(maxEditorFontSize, Math.max(minEditorFontSize, size)) });

    useEffect(() => {
        const handleOpenHidden = (event: WindowEventMap["open-hidden-file"]) => {
            const { name, relative_path } = event.detail;
            handleFileSelect({ name, relative_path, is_dir: false });
        };

        window.addEventListener("open-hidden-file", handleOpenHidden);
        return () => window.removeEventListener("open-hidden-file", handleOpenHidden);
        // handleFileSelect reads open tabs and the project through refs, so an older copy behaves the same.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [projectName]);

    useShortcuts({
        "file.save": () => window.dispatchEvent(new CustomEvent("dischord-save")),
        "run.toggle": () => run.toggleRun(),
        "help.shortcuts": () => openShortcutsTab(),
        "file.new": () => window.dispatchEvent(new Event("dischord-new-file")),
        "tab.close": closeActiveTab,
        "tab.reopenClosed": () => void reopenClosedTab(),
        "editor.navigateBack": () => navigate(-1),
        "editor.navigateForward": () => navigate(1),
        "editor.fontZoomIn": () => zoomFont(config.editor_font_size + 1),
        "editor.fontZoomOut": () => zoomFont(config.editor_font_size - 1),
        "editor.fontZoomReset": () => zoomFont(defaultConfig.editor_font_size),
        ...Object.fromEntries(
            Array.from({ length: maxTabShortcuts }, (_, i) => [gotoTabId(i + 1), () => activateTabAt(i + 1)]),
        ),
    });

    const { handleBack, handleSwitchProject } = useProjectLeave({
        projectName,
        openTabs,
        isRunning: run.isRunning,
        stopRun: run.stopRun,
        onBack,
        onSwitchProject,
    });

    return {
        fileTree,
        refreshFiles,
        isMaximized,
        tabs,
        run,
        codeCanvasRef,
        minimapViewport,
        setMinimapViewport,
        handleBack,
        handleSwitchProject,
    };
};
