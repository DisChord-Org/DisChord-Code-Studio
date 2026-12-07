import { useEffect, useRef, useState } from "react";
import { copyText } from "../../utils/Clipboard";

const copiedMs = 1500;

export const useCopy = (getText: () => string) => {
    const [copied, setCopied] = useState(false);
    const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    useEffect(() => () => clearTimeout(resetTimer.current), []);

    const copy = () =>
        copyText(getText()).then((ok) => {
            if (!ok) return;
            setCopied(true);
            clearTimeout(resetTimer.current);
            resetTimer.current = setTimeout(() => setCopied(false), copiedMs);
        });

    return { copied, copy };
};
