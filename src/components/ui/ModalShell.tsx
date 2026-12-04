import type { KeyboardEventHandler, ReactNode } from "react";

interface ModalShellProps {
    maxWidth: "max-w-sm" | "max-w-md";
    role: "dialog" | "alertdialog";
    label?: string;
    /** Clicking the backdrop. Escape is left to each caller: they handle it differently. */
    onDismiss: () => void;
    onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
    children: ReactNode;
}

/** Dimmed backdrop and centered card shared by `Modal` and `DialogHost`. */
export const ModalShell = ({ maxWidth, role, label, onDismiss, onKeyDown, children }: ModalShellProps) => (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[100]" onMouseDown={onDismiss} onKeyDown={onKeyDown}>
        <div
            role={role}
            aria-modal="true"
            aria-label={label}
            className={`bg-panel border border-border p-6 rounded-xl w-full ${maxWidth} shadow-2xl animate-in fade-in zoom-in duration-200`}
            onMouseDown={(e) => e.stopPropagation()}
        >
            {children}
        </div>
    </div>
);
