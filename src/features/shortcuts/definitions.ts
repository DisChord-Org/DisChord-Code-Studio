import { isMac } from "../../utils/Platform";
import type { FixedShortcut, ShortcutDefinition, ShortcutGroup } from "./types";

export const groupLabels: Record<ShortcutGroup, string> = {
    file: "Archivo",
    run: "Ejecución",
    tabs: "Pestañas",
    editor: "Editor",
    explorer: "Explorador",
    terminal: "Terminal",
    help: "Ayuda",
};

export const groupOrder: ShortcutGroup[] = ["file", "run", "tabs", "editor", "explorer", "terminal", "help"];

export const gotoTabId = (position: number) => `tab.goto.${position}`;

const gotoTabDefinitions: ShortcutDefinition[] = Array.from({ length: 9 }, (_, i) => ({
    id: gotoTabId(i + 1),
    label: `Ir a la pestaña ${i + 1}`,
    group: "tabs",
    scope: "app",
    defaultAccelerator: `Alt+${i + 1}`,
}));

export const shortcutDefinitions: ShortcutDefinition[] = [
    {
        id: "file.save",
        label: "Guardar",
        group: "file",
        scope: "app",
        defaultAccelerator: "Mod+S",
    },
    {
        id: "file.new",
        label: "Nuevo archivo",
        description: "Lo crea en la raíz del proyecto, desde el explorador.",
        group: "file",
        scope: "app",
        defaultAccelerator: "Mod+N",
    },
    {
        id: "file.quickOpen",
        label: "Abrir archivo…",
        description: "Busca un archivo del proyecto por nombre.",
        group: "file",
        scope: "app",
        defaultAccelerator: "Mod+P",
    },
    {
        id: "run.toggle",
        label: "Ejecutar / detener",
        group: "run",
        scope: "app",
        defaultAccelerator: "Mod+R",
    },
    {
        id: "terminal.toggle",
        label: "Mostrar u ocultar la terminal",
        description: "Ctrl en todos los sistemas, para no chocar con los atajos de macOS.",
        group: "run",
        scope: "app",
        defaultAccelerator: "Ctrl+Ñ",
        allowInTerminal: true,
        advancedOnly: true,
    },
    {
        id: "tab.close",
        label: "Cerrar pestaña",
        group: "tabs",
        scope: "app",
        defaultAccelerator: "Mod+W",
    },
    {
        id: "tab.next",
        label: "Pestaña siguiente",
        group: "tabs",
        scope: "app",
        defaultAccelerator: "Ctrl+Tab",
    },
    {
        id: "tab.previous",
        label: "Pestaña anterior",
        group: "tabs",
        scope: "app",
        defaultAccelerator: "Ctrl+Shift+Tab",
    },
    {
        id: "tab.reopenClosed",
        label: "Reabrir pestaña cerrada",
        group: "tabs",
        scope: "app",
        defaultAccelerator: "Mod+Shift+T",
    },
    ...gotoTabDefinitions,
    {
        id: "help.shortcuts",
        label: "Atajos de teclado",
        description: "Abre esta lista en una pestaña.",
        group: "help",
        scope: "app",
        defaultAccelerator: "Mod+Shift+P",
    },
    {
        id: "editor.goToDefinition",
        label: "Ir a la definición",
        description: "Con el cursor sobre un nombre. También Ctrl o Cmd + clic.",
        group: "editor",
        scope: "app",
        defaultAccelerator: "F12",
    },
    {
        id: "editor.renameSymbol",
        label: "Renombrar símbolo",
        description: "Cambia el nombre declarado bajo el cursor en todo el archivo.",
        group: "editor",
        scope: "app",
        defaultAccelerator: "Mod+F2",
    },
    {
        id: "editor.splitView",
        label: "Dividir el editor",
        description: "Envía la pestaña activa a un segundo panel con sus propias pestañas; otra vez lo cierra. También Ctrl o Cmd + clic en una pestaña.",
        group: "editor",
        scope: "app",
        defaultAccelerator: "Mod+Alt+D",
    },
    {
        id: "editor.toggleBlockForm",
        label: "Formulario de bloques",
        description: "Activa o desactiva el formulario que aparece dentro de bloques como enviar mensaje.",
        group: "editor",
        scope: "app",
        defaultAccelerator: "Mod+Alt+B",
    },
    {
        id: "editor.toggleAssistant",
        label: "Amaya",
        description: "Muestra u oculta el panel de Amaya, el asistente de IA.",
        group: "editor",
        scope: "app",
        defaultAccelerator: "Mod+Alt+I",
    },
    {
        id: "editor.toggleWordWrap",
        label: "Ajuste de línea",
        group: "editor",
        scope: "app",
        defaultAccelerator: "Alt+Z",
    },
    {
        id: "editor.navigateBack",
        label: "Ir atrás",
        description: "Vuelve a donde estaba el cursor antes del último salto (otro archivo, o más de 10 líneas).",
        group: "editor",
        scope: "app",
        defaultAccelerator: { mac: "Ctrl+-", other: "Alt+ArrowLeft" },
    },
    {
        id: "editor.navigateForward",
        label: "Ir adelante",
        group: "editor",
        scope: "app",
        defaultAccelerator: { mac: "Ctrl+Shift+_", other: "Alt+ArrowRight" },
    },
    {
        id: "editor.fontZoomIn",
        label: "Agrandar el texto",
        group: "editor",
        scope: "app",
        defaultAccelerator: "Mod++",
    },
    {
        id: "editor.fontZoomOut",
        label: "Achicar el texto",
        group: "editor",
        scope: "app",
        defaultAccelerator: "Mod+-",
    },
    {
        id: "editor.fontZoomReset",
        label: "Tamaño de texto por defecto",
        group: "editor",
        scope: "app",
        defaultAccelerator: "Mod+0",
    },
    {
        id: "explorer.rename",
        label: "Renombrar",
        description: "Con un archivo o carpeta seleccionado en el explorador.",
        group: "explorer",
        scope: "explorer",
        defaultAccelerator: "F2",
    },
    {
        id: "terminal.copy",
        label: "Copiar selección",
        description: "Ctrl+C se queda para interrumpir el proceso.",
        group: "terminal",
        scope: "terminal",
        defaultAccelerator: { mac: "Mod+C", other: "Ctrl+Shift+C" },
    },
    {
        id: "terminal.paste",
        label: "Pegar",
        group: "terminal",
        scope: "terminal",
        defaultAccelerator: { mac: "Mod+V", other: "Ctrl+Shift+V" },
    },
];

export const fixedShortcuts: FixedShortcut[] = [
    { label: "Deshacer", group: "editor", accelerator: "Mod+Z" },
    { label: "Rehacer", group: "editor", accelerator: "Mod+Shift+Z" },
    { label: "Seleccionar todo", group: "editor", accelerator: "Mod+A" },
    { label: "Cortar o copiar la línea (sin selección)", group: "editor", accelerator: "Mod+X" },
    { label: "Buscar", group: "editor", accelerator: "Mod+F" },
    { label: "Buscar y reemplazar", group: "editor", accelerator: isMac ? "Mod+Alt+F" : "Mod+H" },
    { label: "Siguiente coincidencia", group: "editor", accelerator: "F3" },
    { label: "Ir a la línea…", group: "editor", accelerator: "Ctrl+G" },
    { label: "Seleccionar la siguiente coincidencia", group: "editor", accelerator: "Mod+D" },
    { label: "Seleccionar todas las coincidencias", group: "editor", accelerator: "Mod+Shift+L" },
    { label: "Seleccionar línea", group: "editor", accelerator: "Mod+L" },
    ...(isMac ? [] : [
        { label: "Desplazar la vista una línea arriba", group: "editor" as const, accelerator: "Ctrl+ArrowUp" },
        { label: "Desplazar la vista una línea abajo", group: "editor" as const, accelerator: "Ctrl+ArrowDown" },
    ]),
    { label: "Añadir cursor arriba", group: "editor", accelerator: "Mod+Alt+ArrowUp" },
    { label: "Añadir cursor abajo", group: "editor", accelerator: "Mod+Alt+ArrowDown" },
    { label: "Deshacer el último movimiento del cursor", group: "editor", accelerator: "Mod+U" },
    { label: "Comentar línea", group: "editor", accelerator: "Mod+/" },
    { label: "Comentario de bloque", group: "editor", accelerator: "Shift+Alt+A" },
    { label: "Mover línea arriba", group: "editor", accelerator: "Alt+ArrowUp" },
    { label: "Mover línea abajo", group: "editor", accelerator: "Alt+ArrowDown" },
    { label: "Copiar línea arriba", group: "editor", accelerator: "Shift+Alt+ArrowUp" },
    { label: "Copiar línea abajo", group: "editor", accelerator: "Shift+Alt+ArrowDown" },
    { label: "Borrar línea", group: "editor", accelerator: "Mod+Shift+K" },
    { label: "Insertar línea debajo", group: "editor", accelerator: "Mod+Enter" },
    { label: "Insertar línea encima", group: "editor", accelerator: "Mod+Shift+Enter" },
    { label: "Aumentar sangría", group: "editor", accelerator: "Mod+]" },
    { label: "Reducir sangría", group: "editor", accelerator: "Mod+[" },
    { label: "Ir al corchete pareja", group: "editor", accelerator: "Mod+Shift+\\" },
    { label: "Plegar bloque", group: "editor", accelerator: isMac ? "Mod+Alt+[" : "Ctrl+Shift+[" },
    { label: "Desplegar bloque", group: "editor", accelerator: isMac ? "Mod+Alt+]" : "Ctrl+Shift+]" },
    { label: "Siguiente problema", group: "editor", accelerator: "F8" },
    { label: "Autocompletar", group: "editor", accelerator: "Ctrl+Space" },
    { label: "Indentar", group: "editor", accelerator: "Tab" },
];

const byId = new Map(shortcutDefinitions.map((d) => [d.id, d]));

export const getDefinition = (id: string): ShortcutDefinition | undefined => byId.get(id);

export const defaultAcceleratorFor = (definition: ShortcutDefinition, mac: boolean): string =>
    typeof definition.defaultAccelerator === "string"
        ? definition.defaultAccelerator
        : mac ? definition.defaultAccelerator.mac : definition.defaultAccelerator.other;
