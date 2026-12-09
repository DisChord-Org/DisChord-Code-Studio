import { lazy } from "react";

// Loaded on demand: the panel brings in the Markdown and syntax-highlighting libraries, which the
// rest of the editor does not need to start. Render it inside a <Suspense>.
export const AiPanel = lazy(() => import("./AiPanel").then((m) => ({ default: m.AiPanel })));
export { AmayaIcon } from "./components/AmayaIcon";
export { askAmaya, onAskAmaya } from "./askAmaya";
