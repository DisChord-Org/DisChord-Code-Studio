import { useCallback, useEffect, useRef, useState } from "react";
import { filesApi } from "../../api";
import { listen } from "@tauri-apps/api/event";
import type { FileNode } from "./types";

export const useProjectWatcher = (projectName: string, onChange?: () => void) => {
    const [fileTree, setFileTree] = useState<FileNode[]>([]);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;
    const projectNameRef = useRef(projectName);
    projectNameRef.current = projectName;

    const refreshFiles = useCallback(async () => {
        const requested = projectName;
        try {
            const files = await filesApi.readTree(requested);

            if (projectNameRef.current === requested) setFileTree(files);
        } catch (error) {
            console.error("Error al refrescar explorador:", error);
        }
    }, [projectName]);

    useEffect(() => {
        void refreshFiles();
    }, [refreshFiles]);

    useEffect(() => {
        let disposed = false;
        let cleanupListen: (() => void) | undefined;
        let settle: ReturnType<typeof setTimeout> | undefined;

        filesApi.watch(projectName).catch(console.error);

        listen<string>("project-files-changed", (event) => {
            if (disposed || event.payload !== projectName) return;
            refreshFiles();
            clearTimeout(settle);
            settle = setTimeout(() => onChangeRef.current?.(), 300);
        }).then((cleanup) => {
            if (disposed) cleanup();
            else cleanupListen = cleanup;
        });

        return () => {
            disposed = true;
            clearTimeout(settle);
            cleanupListen?.();
            filesApi.unwatch().catch(console.error);
        };
    }, [projectName, refreshFiles]);

    return { fileTree, refreshFiles };
};
