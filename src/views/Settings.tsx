import { useEffect, useState } from "react";
import { WindowControls, BackButton, Title, controlsOnLeft } from "../components/ui";
import {
    SettingsSidebar,
    DashboardSettings,
    EditorSettings,
    TerminalSettings,
    AdvancedSettings,
    LogsSettings,
    JsonFileEditor,
    ConfigSectionForm,
    useConfig,
    useConfigSections,
    sectionNavKey,
    type SettingsSection,
} from "../features/settings";
import { ShortcutSettings } from "../features/shortcuts";
import { confirmAction } from "../utils/Dialogs";
import { sectionTitles } from "./Settings.constants";

const sectionPrefix = "section:";

interface SettingsProps {
    onBack: () => void;
}

function Settings({ onBack }: SettingsProps) {
    const { config, updateConfig } = useConfig();
    const [section, setSection] = useState<SettingsSection>("dashboard");
    const [editingJson, setEditingJson] = useState(false);
    const [jsonDirty, setJsonDirty] = useState(false);
    const { sections, saveSection } = useConfigSections(config.advanced_mode);

    const loadedSection = section.startsWith(sectionPrefix)
        ? sections.find((s) => sectionNavKey(s.schema.id) === section)
        : undefined;

    useEffect(() => {
        if (section.startsWith(sectionPrefix) && sections.length > 0 && !loadedSection) setSection("advanced");
    }, [section, sections, loadedSection]);

    // While the JSON editor is open, "Volver" goes back to the sections instead of leaving Settings.
    const handleBack = async () => {
        if (!editingJson) return onBack();
        if (jsonDirty && !(await confirmAction("Tienes cambios sin guardar en config.json. ¿Quieres descartarlos?", "Descartar", { title: "Cambios sin guardar" }))) return;
        setJsonDirty(false);
        setEditingJson(false);
    };

    return (
        <div data-tauri-drag-region className="h-screen bg-app-bg flex flex-col text-white overflow-hidden select-none">
            <div data-tauri-drag-region className="h-10 bg-panel-alt shadow-[0_1px_3px_0_rgba(0,0,0,0.35)] flex items-center justify-between shrink-0 relative z-20">
                {controlsOnLeft ? (
                    <>
                        <WindowControls />
                        <BackButton onClick={handleBack} className="mr-4" />
                    </>
                ) : (
                    <>
                        <BackButton onClick={handleBack} className="ml-4" />
                        <WindowControls className="ml-2" />
                    </>
                )}
            </div>

            {editingJson ? (
                <div className="flex-1 overflow-hidden">
                    <JsonFileEditor onDirtyChange={setJsonDirty} />
                </div>
            ) : (
                <div className="flex flex-1 overflow-hidden">
                    <SettingsSidebar
                        activeSection={section}
                        onSelect={setSection}
                        onEditJson={() => setEditingJson(true)}
                        extraItems={sections.map((s) => ({ key: sectionNavKey(s.schema.id), label: s.schema.title, icon: s.schema.icon }))}
                    />

                    <main className="custom-scrollbar flex-1 overflow-y-auto p-10">
                        <Title>{loadedSection ? loadedSection.schema.title : section.startsWith(sectionPrefix) ? "" : sectionTitles[section as keyof typeof sectionTitles]}</Title>

                        {section === "dashboard" ? (
                            <DashboardSettings config={config} updateConfig={updateConfig} />
                        ) : section === "editor" ? (
                            <EditorSettings config={config} updateConfig={updateConfig} />
                        ) : section === "terminal" ? (
                            <TerminalSettings config={config} updateConfig={updateConfig} />
                        ) : section === "shortcuts" ? (
                            <ShortcutSettings onSave={(keybindings) => updateConfig({ keybindings })} />
                        ) : section === "advanced" ? (
                            <AdvancedSettings config={config} updateConfig={updateConfig} />
                        ) : loadedSection ? (
                            <ConfigSectionForm section={loadedSection} onChange={(values) => saveSection(loadedSection.schema.id, values)} />
                        ) : section.startsWith(sectionPrefix) ? null : (
                            <LogsSettings config={config} updateConfig={updateConfig} />
                        )}
                    </main>
                </div>
            )}
        </div>
    );
}

export default Settings;
