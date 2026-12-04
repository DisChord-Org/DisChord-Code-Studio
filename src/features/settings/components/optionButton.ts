/** Classes for a pill-shaped option button; `className` adds classes for a single use. */
export const optionButton = (active: boolean, className?: string) =>
    `px-3 py-1.5 rounded-md border text-[12px] transition-colors ${
        active
            ? "bg-accent/10 border-accent/40 text-white"
            : "bg-white/[0.02] border-white/[0.06] text-gray-400 hover:bg-white/[0.04] hover:text-gray-200"
    }${className ? ` ${className}` : ""}`;
