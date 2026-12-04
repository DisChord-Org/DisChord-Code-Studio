import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";

import { Button, ListGroup, ListRow, Title, WindowControls, controlsOnLeft } from "../components/ui";
import { SystemMonitorRings } from "../features/system-monitor";
import { targetMeta, statusText } from "./Update.constants";
import { formatBytes } from "../utils/Bytes";

export type Phase =
    | "idle"
    | "checking"
    | "downloading"
    | "installing"
    | "up_to_date"
    | "done"
    | "error";

export type TargetKey = "ide" | "cli" | "compiler" | "node" | "pnpm";

interface UpdateProgressPayload {
    target: TargetKey;
    phase: Phase;
    percent?: number;
    current_bytes?: number;
    total_bytes?: number;
    version?: string;
    message?: string;
}

interface TargetState {
    phase: Phase;
    percent?: number;
    currentBytes?: number;
    totalBytes?: number;
    version?: string;
    message?: string;
}

interface UpdateRow {
    target: TargetKey;
    state: TargetState;
};

const targetOrder: TargetKey[] = ["ide", "cli", "compiler", "node", "pnpm"];
const settledPhases: Phase[] = ["up_to_date", "done", "error"];
const activePhases: Phase[] = ["checking", "downloading", "installing"];

const spanishTimeZones = ["Europe/Madrid", "Atlantic/Canary", "Africa/Ceuta"];
const networkErrorPattern = /error sending request|connect|timed out|timeout|dns|network|tcp|resolve|conexi|red\b|descarga/i;

type LeagueBlock = "blocked" | "unknown";

const isInSpain = () => {
    try {
        // Works the same in WebView2 (Windows), WebKitGTK (Linux) and WKWebView (macOS): all report IANA names.
        return spanishTimeZones.includes(Intl.DateTimeFormat().resolvedOptions().timeZone);
    } catch {
        return false;
    }
};

const initialState = (): Record<TargetKey, TargetState> => ({
    ide: { phase: "idle" },
    cli: { phase: "idle" },
    compiler: { phase: "idle" },
    node: { phase: "idle" },
    pnpm: { phase: "idle" },
});

function toTargetState(p: UpdateProgressPayload): TargetState {
    return {
        phase: p.phase,
        percent: p.percent,
        currentBytes: p.current_bytes,
        totalBytes: p.total_bytes,
        version: p.version,
        message: p.message,
    };
}

const UpdateRow = ({ target, state }: UpdateRow) => {
    const meta = targetMeta[target];
    const isActive = activePhases.includes(state.phase);
    const isDone = state.phase === "done" || state.phase === "up_to_date";
    const isError = state.phase === "error";

    const barWidth = state.phase === "checking"
        ? 35
        : Math.max(state.percent ?? (state.phase === "installing" ? 100 : 4), 4);

    const statusColor = isError
        ? "text-red-400"
        : isDone
        ? "text-emerald-400"
        : isActive
        ? "text-accent-light"
        : "text-gray-500";

    const progressLabel = state.phase === "downloading" && state.totalBytes
        ? `${formatBytes(state.currentBytes ?? 0)} / ${formatBytes(state.totalBytes)}`
        : state.percent !== undefined
        ? `${Math.round(state.percent)}%`
        : "";

    return (
        <ListRow inset="lg" className="overflow-hidden">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0 ml-1">
                    <i className={`bi ${meta.icon} text-sm shrink-0 transition-colors duration-300 ${statusColor}`}></i>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{meta.label}</p>
                            {state.version && (
                                <span
                                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold leading-none tabular-nums transition-colors ${
                                        isActive ? "bg-accent/15 text-accent-light" : "bg-white/[0.05] text-gray-400"
                                    }`}
                                >
                                    {isActive ? "→ " : ""}v{state.version}
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] text-gray-600 truncate">{meta.desc}</p>
                    </div>
                </div>

                <div className="shrink-0 mr-1 flex flex-col items-end gap-0.5">
                    <div className="flex items-center gap-3.5">
                        <span className={`text-[11px] font-medium ${statusColor}`}>
                            {statusText[state.phase]}
                        </span>
                        {isDone && (
                            <i className="bi bi-check-circle-fill text-emerald-400 text-sm animate-in zoom-in duration-300"></i>
                        )}
                        {isError && (
                            <i className="bi bi-exclamation-circle-fill text-red-400 text-sm animate-in zoom-in duration-300"></i>
                        )}
                    </div>
                    {isActive && progressLabel && (
                        <span className="text-[10px] text-gray-600 font-mono">{progressLabel}</span>
                    )}
                </div>
            </div>

            {isError && state.message && (
                <p className="mt-1.5 text-[11px] text-red-400/80 truncate" title={state.message}>
                    {state.message}
                </p>
            )}

            {isActive && (
                <div className="absolute left-0 right-0 bottom-0 h-[2px] bg-white/5 animate-in fade-in duration-300">
                    <div
                        className={`relative h-full bg-accent overflow-hidden transition-all duration-500 ease-out ${
                            state.phase === "checking" || state.phase === "installing" ? "animate-pulse" : ""
                        }`}
                        style={{ width: `${barWidth}%` }}
                    >
                        <span className="progress-shimmer" />
                    </div>
                </div>
            )}
        </ListRow>
    );
};

function Update() {
    const [states, setStates] = useState<Record<TargetKey, TargetState>>(initialState());
    const receivedLive = useRef<Set<TargetKey>>(new Set());

    useEffect(() => {
        invoke("mark_update_window_ready").catch((e) => console.error(e));
    }, []);

    useEffect(() => {
        let cancelled = false;
        let unlisten: (() => void) | undefined;

        (async () => {
            const stopListening = await listen<UpdateProgressPayload>("update-progress", (event) => {
                const p = event.payload;
                receivedLive.current.add(p.target);
                setStates((prev) => ({ ...prev, [p.target]: toTargetState(p) }));
            });
            if (cancelled) {
                // Unmounted while registering: the cleanup already ran and could not remove it.
                stopListening();
                return;
            }
            unlisten = stopListening;

            try {
                const snapshot = await invoke<UpdateProgressPayload[]>("get_update_state");
                if (cancelled) return;
                setStates((prev) => {
                    const next = { ...prev };
                    for (const p of snapshot) {
                        if (receivedLive.current.has(p.target)) continue;
                        next[p.target] = toTargetState(p);
                    }
                    return next;
                });
            } catch {
                // Progress is best effort: a failed read just keeps the previous state.
            }
        })();

        return () => {
            cancelled = true;
            unlisten?.();
        };
    }, []);

    const allSettled = targetOrder.every((k) => settledPhases.includes(states[k].phase));
    const hasError = targetOrder.some((k) => states[k].phase === "error");
    const ideInstalling = states.ide.phase === "installing";
    const ideNeedsRestart = states.ide.phase === "done";
    const hasNetworkError = targetOrder.some(
        (k) => states[k].phase === "error" && networkErrorPattern.test(states[k].message ?? ""),
    );
    const nothingChanged =
        allSettled && !hasError && targetOrder.every((k) => states[k].phase !== "done");

    useEffect(() => {
        if (!nothingChanged) return;
        const timer = setTimeout(() => {
            getCurrentWindow().close();
        }, 1600);
        return () => clearTimeout(timer);
    }, [nothingChanged]);

    const [leagueBlock, setLeagueBlock] = useState<LeagueBlock | null>(null);

    useEffect(() => {
        if (!allSettled || !hasError || !isInSpain()) {
            setLeagueBlock(null);
            return;
        }

        let cancelled = false;
        invoke<string>("check_league_block")
            .then((result) => {
                if (cancelled) return;

                if (result === "blocked") setLeagueBlock("blocked");
                else if (result === "unknown" && hasNetworkError) setLeagueBlock("unknown");
                else setLeagueBlock(null);
            })
            .catch(() => {
                if (!cancelled) setLeagueBlock(hasNetworkError ? "unknown" : null);
            });

        return () => {
            cancelled = true;
        };
    }, [allSettled, hasError, hasNetworkError]);

    const [autoRestartSeconds, setAutoRestartSeconds] = useState<number | null>(null);

    const handleRelaunch = async () => {
        try {
            const { relaunch } = await import("@tauri-apps/plugin-process");
            await relaunch();
        } catch (e) {
            console.error("No se pudo reiniciar automáticamente:", e);
        }
    };

    useEffect(() => {
        if (ideNeedsRestart) {
            setAutoRestartSeconds(6);
        } else {
            setAutoRestartSeconds(null);
        }
    }, [ideNeedsRestart]);

    useEffect(() => {
        if (autoRestartSeconds === null) return;
        if (autoRestartSeconds <= 0) {
            handleRelaunch();
            return;
        }
        const timer = setTimeout(() => {
            setAutoRestartSeconds((s) => (s === null ? null : s - 1));
        }, 1000);
        return () => clearTimeout(timer);
    }, [autoRestartSeconds]);

    const handleClose = () => {
        getCurrentWindow().close();
    };

    const handleRetry = () => {
        setStates(initialState());
        receivedLive.current.clear();
        invoke("start_full_update").catch((e) => console.error(e));
    };

    const cancelAutoRestart = () => setAutoRestartSeconds(null);

    return (
        <div
            data-tauri-drag-region
            className="relative h-screen bg-app-bg p-10 overflow-hidden select-none flex flex-col"
        >
            <div className={`absolute top-0 ${controlsOnLeft ? "left-0" : "right-0"} flex items-center h-10 z-50`}>
                <WindowControls
                    closeDisabled={ideInstalling}
                    closeTitle={ideInstalling ? "Espera a que termine la instalación del IDE" : "Cerrar"}
                />
            </div>

            <div className="mb-8 max-w-xl mx-auto w-full flex items-end justify-between gap-6">
                <div>
                    <Title>Actualizando DisChord</Title>
                    <p className="text-xs text-gray-500 -mt-4">
                        Comprobando el IDE, la CLI, el compilador y el entorno de ejecución. Esto puede tardar unos segundos.
                    </p>
                </div>

                <div className="shrink-0 pb-1">
                    <SystemMonitorRings size={52} />
                </div>
            </div>

            <ListGroup className="custom-scrollbar max-w-xl mx-auto w-full overflow-y-auto overflow-x-hidden">
                {targetOrder.map((key, i) => (
                    <div
                        key={key}
                        className="animate-in fade-in slide-in-from-bottom-1 duration-300"
                        style={{ animationDelay: `${i * 60}ms`, animationFillMode: "backwards" }}
                    >
                        <UpdateRow target={key} state={states[key]} />
                    </div>
                ))}
            </ListGroup>

            {leagueBlock && (
                <div className="max-w-xl mx-auto w-full mt-4 flex items-start gap-3 rounded-lg border border-amber-400/20 bg-amber-400/5 px-4 py-3 animate-in fade-in duration-300">
                    <i className="bi bi-exclamation-triangle-fill text-amber-400 text-sm mt-0.5 shrink-0"></i>
                    <p className="text-[11px] text-amber-200/90 leading-relaxed">
                        {leagueBlock === "blocked"
                            ? "Actualmente en España hay fútbol y LaLiga ha bloqueado medio internet, nuestros servicios incluidos. No es tu conexión ni un fallo de la app. Los que hacemos software indie nos comemos el apagón por la ignorancia de Tebas, que solo busca llenar más su bolsillo por un servicio deficiente."
                            : "Estás en España y la conexión ha fallado. Si hay partido (no se ha podido comprobar), probablemente sea LaLiga bloqueando IPs de Cloudflare, y con ellas nuestro servicio y medio internet. Espera a que acabe o usa una VPN."}
                    </p>
                </div>
            )}

            <div className="mt-auto pt-8 flex items-center justify-between max-w-xl mx-auto w-full">
                <span className="text-[10px] text-gray-600">
                    {hasError
                        ? "Hubo un problema con alguna actualización."
                        : autoRestartSeconds !== null
                        ? `El IDE se ha actualizado. Reiniciando en ${autoRestartSeconds}s…`
                        : allSettled
                        ? "Comprobación completada."
                        : "No cierres esta ventana todavía…"}
                </span>

                <div className="flex gap-2">
                    {hasError && allSettled && (
                        <Button variant="ghost" className="text-xs" onClick={handleRetry}>
                            Reintentar
                        </Button>
                    )}
                    {ideNeedsRestart ? (
                        <>
                            {autoRestartSeconds !== null && (
                                <Button
                                    variant="ghost"
                                    className="text-xs animate-in fade-in duration-300"
                                    onClick={cancelAutoRestart}
                                >
                                    Más tarde
                                </Button>
                            )}
                            <Button
                                variant="primary"
                                className="text-xs animate-in fade-in duration-300"
                                onClick={handleRelaunch}
                            >
                                {autoRestartSeconds !== null
                                    ? `Reiniciar ahora (${autoRestartSeconds})`
                                    : "Reiniciar ahora"}
                            </Button>
                        </>
                    ) : allSettled ? (
                        <Button variant="secondary" className="text-xs" onClick={handleClose}>
                            Cerrar
                        </Button>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

export default Update;