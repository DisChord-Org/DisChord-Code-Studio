import { lazy, startTransition, Suspense, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import Dashboard from "./views/Dashboard";
import { DialogHost, ToastHost } from "./components/ui";
import { useTimeTracker } from "./features/time-tracking";

// The dashboard is the first screen, so it ships in the main bundle; the rest load when first shown.
const Editor = lazy(() => import("./views/Editor"));
const Settings = lazy(() => import("./views/Settings"));
const Update = lazy(() => import("./views/Update"));

const windowLabel = getCurrentWindow().label;

function AppRoutes() {
    const [currentProject, setCurrentProject] = useState<string | null>(null);
    const [showSettings, setShowSettings] = useState(false);

    useTimeTracker(currentProject, windowLabel !== "update");

    if (windowLabel === "update") {
        return <Update />;
    }

    if (currentProject) {
        return (
            <Editor
                projectName={currentProject}
                onBack={() => setCurrentProject(null)}
                onSwitchProject={(name) => setCurrentProject(name)}
            />
        );
    }

    if (showSettings) {
        return <Settings onBack={() => setShowSettings(false)} />;
    }

    return (
        // Transitions keep the dashboard on screen while the editor or settings chunk loads the first
        // time, instead of falling back to nothing (the window is transparent, so it would vanish).
        <Dashboard
            onSelectProject={(name) => startTransition(() => setCurrentProject(name))}
            onOpenSettings={() => startTransition(() => setShowSettings(true))}
        />
    );
}

function App() {
    return (
        <>
            <Suspense fallback={null}>
                <AppRoutes />
            </Suspense>
            <DialogHost />
            <ToastHost />
        </>
    );
}

export default App;
