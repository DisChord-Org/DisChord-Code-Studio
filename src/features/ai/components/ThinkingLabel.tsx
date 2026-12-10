import { ThinkingOrb } from "thinking-orbs";

// The lilac of the sky in Amaya's avatar, its most common color.
const amayaLilac = "#8b7ddc";

/** What Amaya shows while she thinks before answering: a thought orb beside the shimmering label. */
export const ThinkingLabel = () => (
    <span className="inline-flex items-center gap-2 text-[13px] leading-relaxed" role="status">
        {/* Pinned to dark: the panel is always dark, whatever the system theme is. The label already names the state. */}
        <ThinkingOrb state="working" size={20} theme="dark" color={amayaLilac} aria-hidden="true" className="shrink-0" />
        <span className="ai-thinking">Pensando…</span>
    </span>
);
