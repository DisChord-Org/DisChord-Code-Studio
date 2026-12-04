import type { SlashCommand } from "./AiComposer";

export const slashCommands: Array<{ id: SlashCommand; name: string; description: string; icon: string }> = [
    { id: "compact", name: "/compact", description: "Resume la conversación para liberar contexto", icon: "bi-arrows-collapse" },
    { id: "context", name: "/context", description: "Cuánto contexto usa la conversación", icon: "bi-bar-chart" },
    { id: "usage", name: "/usage", description: "El consumo de tu plan", icon: "bi-speedometer2" },
];
