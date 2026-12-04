export const sourceOptions = [
    { value: "bundled", label: "Incluida" },
    { value: "custom", label: "Propia" },
    { value: "none", label: "Ninguna" },
] as const;

export const fitOptions = [
    { value: "cover", label: "Cubrir todo" },
    { value: "contain", label: "Entera, a la derecha" },
] as const;
