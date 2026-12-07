import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { startOutputListener, beginRun, pushLine, endRun } from "./components/terminal/outputStore";

import { notify } from "../../utils/Toasts";

type TerminalTab = "output" | "shell";

const alreadyRunningError = "Ya hay un proceso en ejecución";

const runStartDelayMs = 300;
const restartDelayMs = 400;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const useRunControl = (projectName: string) => {
    const [isRunning, setIsRunning] = useState(false);
    const [showTerminal, setShowTerminal] = useState(false);
    const [terminalStartTab, setTerminalStartTab] = useState<TerminalTab>("shell");
    const [outputSignal, setOutputSignal] = useState(0);
    const startTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const isRunningRef = useRef(isRunning);
    isRunningRef.current = isRunning;
    const projectNameRef = useRef(projectName);
    projectNameRef.current = projectName;

    const cancelStart = () => clearTimeout(startTimer.current);

    useEffect(() => () => clearTimeout(startTimer.current), []);

    useEffect(() => {
        cancelStart();
        setShowTerminal(false);
        if (!isRunningRef.current) return;

        invoke("stop_chord_project").catch(console.error);
        setIsRunning(false);
        endRun("stopped", null);
    }, [projectName]);

    useEffect(() => {
        startOutputListener();
        const unlisten = listen<{ type: string }>("terminal-output", (event) => {
            if (event.payload.type === "run_end") {
                setIsRunning(false);
            }
        });

        return () => {
            unlisten.then((cleanup) => cleanup());
        };
    }, []);

    const toggleShellTerminal = () => {
        setTerminalStartTab("shell");
        setShowTerminal((open) => !open);
    };

    const stopRun = async () => {
        cancelStart();
        try {
            await invoke("stop_chord_project");
            setIsRunning(false);
        } catch (e) { console.error(e); }
    };

    const startRun = () => {
        setTerminalStartTab("output");
        setOutputSignal((n) => n + 1);
        setShowTerminal(true);
        setIsRunning(true);
        beginRun();

        cancelStart();
        startTimer.current = setTimeout(async () => {
            try {
                await invoke("run_chord_project", { projectName: projectNameRef.current });
            } catch (e) {
                if (String(e).includes(alreadyRunningError)) {
                    setIsRunning(true);
                    endRun("stopped", null);
                    notify("warning", "Ya hay un proceso en ejecución. Detenlo antes de iniciar otro.");
                    return;
                }
                setIsRunning(false);
                console.error("Error al ejecutar:", e);
                pushLine("error", `No se pudo ejecutar: ${e}`);
                endRun("failed", null);
            }
        }, runStartDelayMs);
    };

    const toggleRun = async () => {
        if (isRunning) {
            await stopRun();
            return;
        }
        startRun();
    };

    const restartRun = async () => {
        await stopRun();
        await sleep(restartDelayMs);
        startRun();
    };

    return {
        isRunning,
        showTerminal,
        terminalStartTab,
        outputSignal,
        setShowTerminal,
        toggleShellTerminal,
        stopRun,
        toggleRun,
        restartRun,
    };
};
