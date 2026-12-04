import type { ReactNode } from "react";
import { Switch } from "../../../components/ui";
import { descriptionClasses, titleClasses } from "./SettingToggle.constants";

interface SettingToggleProps {
    checked: boolean;
    onToggle: () => void;
    title: ReactNode;
    description?: ReactNode;
    /** "sub" is for a sub-option inside a section: smaller text and no bold title. */
    variant?: "main" | "sub";
    className?: string;
    /** Replaces the default switch on the right. */
    control?: ReactNode;
}

/** A whole settings row that flips a boolean: title, optional description and a switch. */
export const SettingToggle = ({ checked, onToggle, title, description, variant = "main", className, control }: SettingToggleProps) => (
    <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between text-left${className ? ` ${className}` : ""}`}
    >
        <div>
            <p className={titleClasses[variant]}>{title}</p>
            {description && <p className={descriptionClasses[variant]}>{description}</p>}
        </div>
        {control ?? <Switch checked={checked} className="ml-3" />}
    </button>
);
