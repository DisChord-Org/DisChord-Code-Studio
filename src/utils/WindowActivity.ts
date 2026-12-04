import { useEffect, useState } from "react";

/** Whether the user is looking at the window: focused and not minimized or behind another workspace. */
export const isWindowActive = () => document.hasFocus() && document.visibilityState === "visible";

/** `isWindowActive`, kept up to date as the window gains or loses focus and visibility. */
export const useWindowActive = () => {
    const [active, setActive] = useState(isWindowActive);

    useEffect(() => {
        const update = () => setActive(isWindowActive());
        window.addEventListener("focus", update);
        window.addEventListener("blur", update);
        document.addEventListener("visibilitychange", update);
        return () => {
            window.removeEventListener("focus", update);
            window.removeEventListener("blur", update);
            document.removeEventListener("visibilitychange", update);
        };
    }, []);

    return active;
};
