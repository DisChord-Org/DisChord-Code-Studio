import { Children, cloneElement, isValidElement, useRef, useState } from "react";
import type { FocusEvent, ReactNode } from "react";
import { createPortal } from "react-dom";
import { placementTransforms, tooltipGapPx, tooltipZIndex } from "./Tooltip.constants";
import type { TooltipAnchor } from "./Tooltip.constants";

export type TooltipPlacement = "top" | "bottom" | "left" | "right";
export type TooltipAlign = "center" | "start" | "end";

interface TooltipProps {
    label: string;
    children: ReactNode;
    placement?: TooltipPlacement;
    align?: TooltipAlign;
    className?: string;
}

const anchorFor = (rect: DOMRect, placement: TooltipPlacement, align: TooltipAlign): TooltipAnchor => {
    if (placement === "left" || placement === "right") {
        return {
            x: placement === "left" ? rect.left - tooltipGapPx : rect.right + tooltipGapPx,
            y: rect.top + rect.height / 2,
        };
    }

    const x = align === "start" ? rect.left : align === "end" ? rect.right : rect.left + rect.width / 2;
    return { x, y: placement === "top" ? rect.top - tooltipGapPx : rect.bottom + tooltipGapPx };
};

type Nameable = { "aria-label"?: string; children?: ReactNode };

const hasVisibleText = (node: ReactNode) =>
    Children.toArray(node).some((child) => (typeof child === "string" || typeof child === "number") && String(child).trim() !== "");

/**
 * The label is usually the only name an icon-only control has, so it doubles as its accessible name. Controls
 * that already show text, or carry their own aria-label, keep theirs: there the tooltip only describes.
 */
const withAccessibleName = (children: ReactNode, label: string): ReactNode =>
    isValidElement<Nameable>(children) && !children.props["aria-label"] && !hasVisibleText(children.props.children)
        ? cloneElement(children, { "aria-label": label })
        : children;

export const Tooltip = ({ label, children, placement = "top", align = "center", className = "" }: TooltipProps) => {
    const triggerRef = useRef<HTMLSpanElement>(null);
    const [anchor, setAnchor] = useState<TooltipAnchor | null>(null);

    const show = () => {
        if (triggerRef.current) setAnchor(anchorFor(triggerRef.current.getBoundingClientRect(), placement, align));
    };
    const hide = () => setAnchor(null);
    // Keyboard focus shows it too; a mouse click (which also focuses) does not.
    const showOnFocus = (event: FocusEvent) => {
        if (event.target instanceof Element && event.target.matches(":focus-visible")) show();
    };

    const named = withAccessibleName(children, label);

    return (
        <span
            ref={triggerRef}
            onMouseEnter={show}
            onMouseLeave={hide}
            onMouseDown={hide}
            onFocus={showOnFocus}
            onBlur={hide}
            className={`relative inline-flex ${className}`.trim()}
        >
            {named}
            {anchor && createPortal(
                <span
                    role="tooltip"
                    style={{
                        left: anchor.x,
                        top: anchor.y,
                        transform: placementTransforms[placement][align],
                        zIndex: tooltipZIndex,
                    }}
                    className="pointer-events-none fixed whitespace-nowrap rounded border border-white/5 bg-border px-2 py-1 text-[10px] text-white shadow-xl"
                >
                    {label}
                </span>,
                document.body,
            )}
        </span>
    );
};
