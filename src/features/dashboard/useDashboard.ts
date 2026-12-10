import { useEffect, useState } from "react";
import { projectApi, systemApi, updaterApi } from "../../api";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
import type { ProjectSummary } from "./types";
import { confirmAction, showError } from "../../utils/Dialogs";
import { forgetProjectTime } from "../time-tracking";

const appWindow = getCurrentWindow();

export const useDashboard = () => {
    const [projects, setProjects] = useState<ProjectSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [creatingProjectName, setCreatingProjectName] = useState<string | null>(null);
    const [updating, setUpdating] = useState(false);
    const [appVersion, setAppVersion] = useState<string>("");

    useEffect(() => {
        getVersion().then(setAppVersion);
    }, []);

    useEffect(() => {
        let cancelled = false;

        const resyncWindowSize = async () => {
            try {
                if (cancelled || (await appWindow.isMaximized())) return;

                const { width, height } = await systemApi.getHomeWindowSize();
                const current = await appWindow.innerSize();
                const scale = await appWindow.scaleFactor();
                const currentLogical = current.toLogical(scale);

                if (cancelled) return;

                if (Math.abs(currentLogical.width - width) > 4 || Math.abs(currentLogical.height - height) > 4) {
                    await appWindow.setSize(new LogicalSize(width, height));
                    if (!cancelled) await appWindow.center();
                }
            } catch (error) {
                console.error("No se pudo reajustar el tamaño de la ventana:", error);
            }
        };

        const unlisten = appWindow.onFocusChanged(({ payload: focused }) => {
            if (focused) resyncWindowSize();
        });

        return () => {
            cancelled = true;
            unlisten.then((fn) => fn());
        };
    }, []);

    const loadProjects = async () => {
        try {
            await projectApi.createProjectsFolder();
            const list = await projectApi.list();
            setProjects(list);
            setLoadError(null);
        } catch (error) {
            console.error("Fallo al cargar proyectos:", error);
            setLoadError(String(error));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadProjects();
    }, []);

    const retryLoad = () => {
        setLoading(true);
        loadProjects();
    };

    const handleCreateProject = async (name: string) => {
        if (!name) return;

        setCreatingProjectName(name);
        try {
            await projectApi.create(name);
            await loadProjects();
        } catch (error) {
            showError(error);
        } finally {
            setCreatingProjectName(null);
        }
    };

    const handleDeleteProject = async (name: string) => {
        const confirmed = await confirmAction(`¿Borrar el proyecto "${name}"?`, "Borrar", {
            title: "Borrar proyecto",
            detail: "Se borrarán todos sus archivos. Esta acción no se puede deshacer.",
        });

        if (confirmed) {
            try {
                await projectApi.remove(name);
                forgetProjectTime(name);
                await loadProjects();
            } catch (error) {
                showError("No se pudo borrar el proyecto: " + error);
            }
        }
    };

    const handleUpdate = async () => {
        if (updating) return;
        setUpdating(true);
        try {
            await updaterApi.startFullUpdate();
        } catch (error) {
            showError("Error: " + error);
        } finally {
            setUpdating(false);
        }
    };

    return {
        projects,
        loading,
        loadError,
        retryLoad,
        creatingProjectName,
        updating,
        appVersion,
        handleCreateProject,
        handleDeleteProject,
        handleUpdate,
    };
};
