import { useState } from "react";
import { copyText } from "../../utils/Clipboard";

const copiedMs = 1500;

export const useCopy = (getText: () => string) => {
    const [copied, setCopied] = useState(false);

    const copy = () =>
        copyText(getText()).then((ok) => {
            if (!ok) return;
            setCopied(true);
            setTimeout(() => setCopied(false), copiedMs);
        });

    return { copied, copy };
};
