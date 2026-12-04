interface SwitchProps {
    checked: boolean;
    className?: string;
}

/** Visual on/off switch. It is not interactive by itself: wrap it in the element that toggles the value. */
export const Switch = ({ checked, className }: SwitchProps) => (
    <span className={`shrink-0 w-9 h-5 rounded-full p-0.5 transition-colors ${checked ? "bg-accent" : "bg-white/10"}${className ? ` ${className}` : ""}`}>
        <span className={`block w-4 h-4 rounded-full bg-white transition-transform ${checked ? "translate-x-4" : "translate-x-0"}`} />
    </span>
);
