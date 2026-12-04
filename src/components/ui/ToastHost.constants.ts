import type { ToastLevel } from "../../utils/Toasts";

export const looks: Record<ToastLevel, { icon: string; color: string }> = {
    success: { icon: "bi-check-circle-fill", color: "text-emerald-400" },
    info: { icon: "bi-info-circle-fill", color: "text-sky-400" },
    warning: { icon: "bi-exclamation-triangle-fill", color: "text-amber-400" },
    error: { icon: "bi-x-circle-fill", color: "text-red-400" },
};
