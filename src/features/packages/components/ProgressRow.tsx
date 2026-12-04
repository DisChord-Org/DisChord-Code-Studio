import { ProgressStrip } from "../../../components/ui";
import type { PkgProgressEvent } from "../types";

interface ProgressRowProps {
    progress: PkgProgressEvent;
}

/** Thin progress bar pinned to a row's bottom edge (same strip as the Update view's rows). */
export const ProgressRow = ({ progress }: ProgressRowProps) => {
    const isDownloading = progress.phase === "downloading" && typeof progress.percent === "number";
    const barWidth = isDownloading ? Math.min(100, Math.max(0, progress.percent ?? 0)) : progress.phase === "checking" ? 35 : 60;

    return (
        <ProgressStrip
            percent={barWidth}
            pulse={progress.phase === "checking" || progress.phase === "installing"}
            clip
        />
    );
};
