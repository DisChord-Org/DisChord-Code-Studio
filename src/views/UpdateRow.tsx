import { ListRow, ProgressStrip } from "../components/ui";
import { activePhases, statusText, targetMeta } from "./Update.constants";
import type { TargetKey, TargetState } from "./Update";
import { formatBytes } from "../utils/Bytes";

interface UpdateRowProps {
    target: TargetKey;
    state: TargetState;
}

export const UpdateRow = ({ target, state }: UpdateRowProps) => {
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
                <ProgressStrip
                    percent={barWidth}
                    pulse={state.phase === "checking" || state.phase === "installing"}
                    slow
                />
            )}
        </ListRow>
    );
};
