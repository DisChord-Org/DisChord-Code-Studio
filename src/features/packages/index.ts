import { lazy } from "react";

// Loaded on demand: only needed once the packages tab is opened. Render it inside a <Suspense>.
export const PackageManager = lazy(() => import("./components/PackageManager").then((m) => ({ default: m.PackageManager })));
export type { PackageEntry, PackageVersion, ProjectLibrary, PkgResult, PkgOpOutcome, PkgProgressEvent } from "./types";
