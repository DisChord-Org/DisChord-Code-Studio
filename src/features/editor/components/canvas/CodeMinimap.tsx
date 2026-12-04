import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import { useConfig, buildFontFamilyCss } from "../../../settings";
import type { MinimapViewport } from "../../types";
import { tokenizeLines } from "./minimapTokens";

const fontSize = 4;
const charWidth = 2;
const lineHeight = 4;
const minimapWidth = 80;
const maxLines = 5000;
const tabAsSpaces = " ".repeat(4);
const minRectHeight = 18;

interface CodeMinimapProps {
    text: string;
    /** .chord files have their own string and comment rules. */
    isChord: boolean;
    viewport?: MinimapViewport;
    onScrollTo?: (scrollTop: number) => void;
}

export const CodeMinimap = ({ text, isChord, viewport, onScrollTo }: CodeMinimapProps) => {
    const { config } = useConfig();
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [containerHeight, setContainerHeight] = useState(0);
    const draggingRef = useRef<{ grabOffset: number } | null>(null);

    const lines = useMemo(() => text.split('\n').slice(0, maxLines), [text]);
    const linesTokens = useMemo(
        () => tokenizeLines(lines.map((line) => line.replace(/\t/g, tabAsSpaces)), isChord),
        [lines, isChord]
    );

    const canvasHeight = Math.max(lines.length * lineHeight, 1);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const observer = new ResizeObserver((entries) => {
            setContainerHeight(entries[0].contentRect.height);
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const dpr = window.devicePixelRatio || 1;
        canvas.width = minimapWidth * dpr;
        canvas.height = canvasHeight * dpr;
        canvas.style.width = `${minimapWidth}px`;
        canvas.style.height = `${canvasHeight}px`;

        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, minimapWidth, canvasHeight);
        ctx.textBaseline = "top";
        ctx.font = `${fontSize}px ${buildFontFamilyCss(config.editor_font_family)}`;

        linesTokens.forEach((tokens, i) => {
            const y = i * lineHeight;
            for (const t of tokens) {
                const x = t.start * charWidth;
                if (x > minimapWidth) break;
                ctx.fillStyle = t.color;
                ctx.fillText(t.text, x, y);
            }
        });
    }, [linesTokens, canvasHeight, config.editor_font_family]);

    const scrollableMinimap = Math.max(canvasHeight - containerHeight, 0);
    const scrollableEditor = viewport ? Math.max(viewport.scrollHeight - viewport.clientHeight, 0) : 0;
    const scrollRatio = scrollableEditor > 0 && viewport ? viewport.scrollTop / scrollableEditor : 0;
    const offsetY = -scrollRatio * scrollableMinimap;

    const rectHeight = viewport && viewport.scrollHeight > 0
        ? Math.max((viewport.clientHeight / viewport.scrollHeight) * canvasHeight, minRectHeight)
        : canvasHeight;

    const maxRectTop = Math.max(canvasHeight - rectHeight, 0);
    const rawRectTop = viewport && viewport.scrollHeight > 0
        ? (viewport.scrollTop / viewport.scrollHeight) * canvasHeight
        : 0;
    const rectTop = Math.min(Math.max(rawRectTop, 0), maxRectTop);

    const updateScrollFromCanvasY = useCallback((canvasY: number, grabOffset: number) => {
        if (!viewport || !onScrollTo || scrollableEditor <= 0) return;
        const desiredRectTop = canvasY - grabOffset;
        const draggableRange = Math.max(canvasHeight - rectHeight, 1);
        const fraction = Math.min(Math.max(desiredRectTop / draggableRange, 0), 1);
        onScrollTo(fraction * scrollableEditor);
    }, [viewport, onScrollTo, scrollableEditor, canvasHeight, rectHeight]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0 || !viewport || !onScrollTo) return;
        const bounds = containerRef.current?.getBoundingClientRect();
        if (!bounds) return;

        const pointerY = e.clientY - bounds.top;
        const canvasY = pointerY - offsetY;
        const clickedInsideRect = canvasY >= rectTop && canvasY <= rectTop + rectHeight;

        const grabOffset = clickedInsideRect ? canvasY - rectTop : rectHeight / 2;

        draggingRef.current = { grabOffset };
        e.currentTarget.setPointerCapture(e.pointerId);
        updateScrollFromCanvasY(canvasY, grabOffset);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!draggingRef.current) return;
        const bounds = containerRef.current?.getBoundingClientRect();
        if (!bounds) return;

        const pointerY = e.clientY - bounds.top;
        const canvasY = pointerY - offsetY;
        updateScrollFromCanvasY(canvasY, draggingRef.current.grabOffset);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        draggingRef.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    return (
        <div
            ref={containerRef}
            className={`shadow-[-1px_0_3px_0_rgba(0,0,0,0.25)] bg-app-bg select-none overflow-hidden opacity-60 hover:opacity-100 transition-opacity duration-300 h-full shrink-0 relative ${viewport && onScrollTo ? "cursor-ns-resize" : ""}`}
            style={{ width: minimapWidth }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
        >
            <div style={{ transform: `translateY(${offsetY}px)` }}>
                <canvas ref={canvasRef} className="block" />

                {viewport && (
                    <div
                        className="absolute left-0 right-0 bg-white/10 hover:bg-white/[0.15] border-y border-white/20 pointer-events-none transition-colors"
                        style={{ top: rectTop, height: rectHeight }}
                    />
                )}
            </div>
        </div>
    );
};