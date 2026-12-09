import { compilerApi } from "../api";
import { collectExports, type ChordSymbol } from "./chord-symbols";

const exportsByProject = new Map<string, ChordSymbol[]>();
let currentProject: string | null = null;

export const loadLibraryExports = async (projectName: string) => {
    currentProject = projectName;

    try {
        const sources = await compilerApi.librarySources(projectName);
        exportsByProject.set(projectName, sources.flatMap(({ name, source }) => collectExports(source, name)));
    } catch (error) {
        exportsByProject.delete(projectName);
        console.error("No se pudieron leer las librerías del proyecto:", error);
    }
};

export const getLibraryExports = (): ChordSymbol[] => (currentProject && exportsByProject.get(currentProject)) || [];
