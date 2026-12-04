import { Badge } from "../../../components/ui";
import type { AppConfig } from "../types";
import { SettingToggle } from "./SettingToggle";

interface AdvancedSettingsProps {
    config: AppConfig;
    updateConfig: (patch: Partial<AppConfig>) => void;
}

export const AdvancedSettings = ({ config, updateConfig }: AdvancedSettingsProps) => (
    <div className="max-w-xl flex flex-col">
        <div className="py-3 border-b border-white/5">
            <SettingToggle
                checked={config.advanced_mode}
                onToggle={() => updateConfig({ advanced_mode: !config.advanced_mode })}
                title={<>Modo usuario avanzado<Badge>Experimental</Badge></>}
                description="El IDE deja de suponer que prefieres tocar botones antes que comandos. Desactivado, el IDE se comporta como siempre."
            />
        </div>
    </div>
);
