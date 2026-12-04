interface ProgressStripProps {
    /** Fill width, as a percentage of the row. */
    percent: number;
    /** Pulses the fill while the progress is indeterminate. */
    pulse?: boolean;
    /** Clips the fill to the track. */
    clip?: boolean;
    /** Slower width transition, for bars that jump in bigger steps. */
    slow?: boolean;
}

/** Thin progress bar pinned to the bottom edge of a relatively positioned row. */
export const ProgressStrip = ({ percent, pulse = false, clip = false, slow = false }: ProgressStripProps) => (
    <div
        className={
            clip
                ? "absolute left-0 right-0 bottom-0 h-[2px] bg-white/5 overflow-hidden animate-in fade-in duration-300"
                : "absolute left-0 right-0 bottom-0 h-[2px] bg-white/5 animate-in fade-in duration-300"
        }
    >
        <div
            className={`relative h-full bg-accent overflow-hidden transition-all ${slow ? "duration-500" : "duration-300"} ease-out ${
                pulse ? "animate-pulse" : ""
            }`}
            style={{ width: `${percent}%` }}
        >
            <span className="progress-shimmer" />
        </div>
    </div>
);
