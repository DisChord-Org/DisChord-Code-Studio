interface SearchFieldProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    autoFocus?: boolean;
    className?: string;
}

/** Underlined search input with a magnifier icon, used in the header of tab pages. */
export const SearchField = ({ value, onChange, placeholder, autoFocus, className }: SearchFieldProps) => (
    <div className={`${className ? `${className} ` : ""}flex items-center gap-2.5 border-b border-white/10 focus-within:border-accent/60 pb-2 transition-colors`}>
        <i className="bi bi-search text-gray-600 text-xs"></i>
        <input
            autoFocus={autoFocus}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-gray-600"
        />
    </div>
);
