import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";

/**
 * Publishes the version of the app as a git tag, which starts the release workflow:
 *
 * 1. Stops if the checkout is not on `main`, if `package.json`, `src-tauri/tauri.conf.json` and
 *    `src-tauri/Cargo.toml` do not have the same version, or if the tag already exists.
 * 2. Looks for commits not yet on `origin/main` and asks whether to push them or to stop.
 * 3. Creates the tag `v<version>`.
 * 4. Pushes `main` and the tags with `git push origin main --tags`.
 *
 * `--dry-run` runs the checks and prints what it would do, without tagging or pushing.
 */

const mainBranch = "main";
const remote = "origin";
const root = fileURLToPath(new URL("..", import.meta.url));
const dryRun = process.argv.includes("--dry-run");

/** Runs git in the root of the repository and returns what it prints. */
function git(...args) {
    return execFileSync("git", args, {
        encoding: "utf-8",
        cwd: root,
        stdio: ["ignore", "pipe", "inherit"],
    }).trim();
}

/** Runs a git command that changes something; with `--dry-run` it only prints it. */
function gitDo(...args) {
    console.log(`$ git ${args.join(" ")}`);

    if (!dryRun) git(...args);
}

/** Prints a failure and exits without touching anything else. */
function stop(message) {
    console.error(`\x1b[31m[ERROR]\x1b[0m ${message}`);
    process.exit(1);
}

/** Asks a yes/no question; anything but `s`, `si`, `sí`, `y` or `yes` is a no. */
async function confirm(question) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = (await rl.question(`${question} [s/N] `)).trim().toLowerCase();

    rl.close();

    return ["s", "si", "sí", "y", "yes"].includes(answer);
}

const readFile = (file) => readFileSync(path.join(root, file), "utf-8");

/** The version each file declares. The release workflow fails unless all of them match the tag. */
function readVersions() {
    return {
        "package.json": JSON.parse(readFile("package.json")).version,
        "src-tauri/tauri.conf.json": JSON.parse(readFile("src-tauri/tauri.conf.json")).version,
        "src-tauri/Cargo.toml": readFile("src-tauri/Cargo.toml").match(/^version\s*=\s*"([^"]+)"/m)?.[1],
    };
}

async function main() {
    const branch = git("rev-parse", "--abbrev-ref", "HEAD");

    if (branch !== mainBranch) stop(`Estás en '${branch}': la etiqueta se publica desde '${mainBranch}'.`);

    const versions = readVersions();
    const version = versions["package.json"];

    if (!version) stop("package.json no tiene 'version'.");

    const mismatched = Object.entries(versions).filter(([, v]) => v !== version);

    if (mismatched.length > 0) {
        const list = Object.entries(versions).map(([file, v]) => `  ${file}: ${v ?? "(sin versión)"}`).join("\n");
        stop(`Las versiones no coinciden y el workflow de release fallaría:\n${list}`);
    }

    const tag = `v${version}`;

    git("fetch", remote, "--tags");

    if (git("tag", "--list", tag) !== "") stop(`La etiqueta ${tag} ya existe.`);

    const pending = git("log", "--oneline", `${remote}/${mainBranch}..HEAD`);

    if (pending !== "") {
        console.log(`Commits sin publicar en ${remote}/${mainBranch}:\n${pending}\n`);

        if (!(await confirm(`¿Subirlos con 'git push ${remote} ${mainBranch}'?`))) stop("Detenido: hay commits sin publicar.");

        gitDo("push", remote, mainBranch);
    }

    gitDo("tag", tag);
    gitDo("push", remote, mainBranch, "--tags");

    console.log(`\x1b[32m[OK]\x1b[0m ${dryRun ? "Simulado" : "Publicado"}: ${tag}`);
}

main().catch((error) => stop(error instanceof Error ? error.message : String(error)));
