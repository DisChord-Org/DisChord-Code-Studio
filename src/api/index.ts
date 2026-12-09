// Typed wrappers for every Tauri command, one module per backend domain (see src-tauri/src/commands/).
// Call the backend through these instead of `invoke("command_name")` so a renamed command or argument
// only has to change here.
export * as aiApi from "./ai";
export * as compilerApi from "./compiler";
export * as configApi from "./config";
export * as filesApi from "./files";
export * as fontsApi from "./fonts";
export * as packagesApi from "./packages";
export * as processApi from "./process";
export * as projectApi from "./project";
export * as systemApi from "./system";
export * as terminalApi from "./terminal";
export * as updaterApi from "./updater";
