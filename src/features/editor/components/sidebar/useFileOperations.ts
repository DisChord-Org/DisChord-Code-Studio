import { useState } from "react";
import { filesApi } from "../../../../api";
import type { FileNode } from "../../types";
import { isSameOrInside, joinPath, remapPath } from "../../../../utils/Paths";
import { confirmAction } from "../../../../utils/Dialogs";

export interface CreatingState {
    type: "file" | "folder";
    parentPath: string;
}

interface UseFileOperationsOptions {
    projectName: string;
    onFileClick: (node: FileNode) => void;
    onRefresh: () => void;
    onPathMoved: (from: string, to: string) => void;
    onPathDeleted: (path: string) => void;
    expand: (path: string) => void;
    setExpandedPaths: React.Dispatch<React.SetStateAction<Set<string>>>;
    setSelectedPath: React.Dispatch<React.SetStateAction<string | null>>;
    setNotice: (message: string) => void;
}

/** Create / rename / move / delete of project items, plus the inline-input state they drive. */
export const useFileOperations = ({
    projectName, onFileClick, onRefresh, onPathMoved, onPathDeleted, expand, setExpandedPaths, setSelectedPath, setNotice,
}: UseFileOperationsOptions) => {
    const [creating, setCreating] = useState<CreatingState | null>(null);
    const [renamingPath, setRenamingPath] = useState<string | null>(null);

    const startCreate = (type: "file" | "folder", parentPath: string) => {
        setRenamingPath(null);
        if (parentPath) expand(parentPath);
        setCreating({ type, parentPath });
    };

    const startRename = (path: string) => {
        setCreating(null);
        setRenamingPath(path);
    };

    const submitCreate = async (name: string): Promise<string | null> => {
        if (!creating) return null;

        try {
            const create = creating.type === "file" ? filesApi.createFile : filesApi.createFolder;
            await create(projectName, creating.parentPath, name);
        } catch (error) {
            return String(error);
        }

        const created = joinPath(creating.parentPath, name);
        const wasFile = creating.type === "file";
        setCreating(null);
        setSelectedPath(created);
        onRefresh();
        if (wasFile) onFileClick({ name, relative_path: created, is_dir: false });
        return null;
    };

    const relocated = (from: string, to: string) => {
        setSelectedPath(prev => (prev ? remapPath(prev, from, to) : prev));
        setExpandedPaths(prev => new Set(Array.from(prev, path => remapPath(path, from, to))));
        onPathMoved(from, to);
        onRefresh();
    };

    const submitRename = async (path: string, name: string): Promise<string | null> => {
        try {
            const moved = await filesApi.rename(projectName, path, name);
            setRenamingPath(null);
            relocated(path, moved);
            return null;
        } catch (error) {
            return String(error);
        }
    };

    const moveInto = async (path: string, targetDir: string) => {
        try {
            const moved = await filesApi.move(projectName, path, targetDir);
            if (targetDir) expand(targetDir);
            relocated(path, moved);
        } catch (error) {
            setNotice(String(error));
        }
    };

    const deleteItem = async (path: string) => {
        if (await confirmAction(`¿Borrar "${path}"?`, "Borrar", {
            title: "Borrar del proyecto",
            detail: "Si es una carpeta se borrará todo su contenido. Esta acción no se puede deshacer.",
        })) {
            try {
                await filesApi.removeItem(projectName, path);
                setSelectedPath(prev => (prev !== null && isSameOrInside(prev, path) ? null : prev));
                onPathDeleted(path);
                onRefresh();
            } catch (e) { setNotice(String(e)); }
        }
    };

    return {
        creating, setCreating, renamingPath, setRenamingPath,
        startCreate, startRename, submitCreate, submitRename, moveInto, deleteItem,
    };
};
