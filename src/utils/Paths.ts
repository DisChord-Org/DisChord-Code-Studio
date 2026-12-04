import { isWindows } from "./Platform";

/**
 * Project paths use `/` everywhere: the backend hands them out like that and Windows accepts it. Only on
 * Windows is `\` a separator; elsewhere it is part of a file name. Run system paths through this first.
 */
export const toPosix = (path: string) => (isWindows ? path.replace(/\\/g, "/") : path);

export const joinPath = (dir: string, name: string) => (dir ? `${dir}/${name}` : name);

export const parentPath = (path: string) => {
    const cut = path.lastIndexOf("/");
    return cut === -1 ? "" : path.slice(0, cut);
};

export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

const isInside = (path: string, dir: string) => path.startsWith(`${dir}/`);

/** Whether `path` is `dir` itself or lives somewhere under it. */
export const isSameOrInside = (path: string, dir: string) => path === dir || isInside(path, dir);

/** Where `path` ends up after `from` (a file or a folder) has been moved to `to`. */
export const remapPath = (path: string, from: string, to: string) => {
    if (path === from) return to;
    return isInside(path, from) ? to + path.slice(from.length) : path;
};

/** Whether `source` can be dropped into the folder `targetDir` ("" is the project root). */
export const canMoveInto = (source: string, targetDir: string) =>
    source !== targetDir && parentPath(source) !== targetDir && !isSameOrInside(targetDir, source);
