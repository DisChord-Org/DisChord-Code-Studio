# Contribuir a DisChord Code Studio

Este documento recoge las convenciones **reales** que ya sigue el proyecto (o que debería seguir de forma consistente), de cara a la refactorización general del código.

## Stack

- Frontend: Tauri v2 + React 19 + TypeScript + Tailwind 4, gestionado con **pnpm**.
- Backend: Rust, en `src-tauri/`.

## Estructura del proyecto

Frontend organizado por *features*, con esta forma objetivo:

```
src/features/<nombre>/
  components/   (uno o más .tsx)
  index.ts      (barrel: reexporta lo público de la feature)
  types.ts      (tipos propios de la feature)
  use<Algo>.ts  (hooks propios, si aplica)
```

`src/features/settings/` es el ejemplo que más se acerca a esta forma completa; `ai/`, `dashboard/`, `editor/`, `packages/`, `shortcuts/` y `system-monitor/` también la siguen (con hooks propios donde aplica). **Hoy hay excepciones**:
- `search/` y `time-tracking/` no tienen carpeta `components/` (`QuickOpen.tsx` y `ProjectTime.tsx` viven sueltos en la raíz de la feature) ni `types.ts`. `ai/` también tiene `AiPanel.tsx` suelto en la raíz.
- `compiler/` no tiene componentes: es lógica de CodeMirror y del compilador (diagnósticos, declaraciones, *error lens*).

Resto de carpetas:
- `src/components/ui/` — primitivas compartidas, reexportadas desde el barrel `src/components/ui/index.ts` (impórtalas desde ahí): `Button`, `Modal`, `Tooltip`, `Typography`, `WindowControls`, `ListRow`, `TabPage`..., y además:
  - `Switch` — interruptor on/off solo visual; envuélvelo en el elemento que cambia el valor.
  - `SearchField` — campo de búsqueda subrayado con lupa, para la cabecera de las páginas con pestañas.
  - `ProgressStrip` — barra de progreso fina pegada al borde inferior de una fila con posición relativa.
  - `ModalShell` es interno (fondo y tarjeta compartidos por `Modal` y `DialogHost`): no está en el barrel ni se usa fuera de `components/ui/`.
- `src/views/` — pantallas de nivel superior (`Dashboard`, `Editor`, `Settings`, `Update`), más `EditorPane` (panel de editor que usa `Editor`) y `UpdateRow` (fila de progreso que usa `Update`).
- `src/languages/` — integración de CodeMirror y el lenguaje `chord` (parser, tema, autocompletado).
- `src/api/` — envoltorios tipados de todos los comandos de Tauri, uno por dominio del backend (ver «Datos y estado»).
- `src/utils/` — utilidades sueltas sin feature asociada (`Bytes`, `Dialogs`, `Links`, `MiddleClick`, `Platform`, `Time`, `Toasts`...). Reutilízalas en vez de reescribirlas:
  - `Paths.ts` — manejo de rutas del proyecto (`toPosix`, `joinPath`, `parentPath`, `baseName`, `isSameOrInside`, `remapPath`, `canMoveInto`).
  - `Clipboard.ts` — `copyText`, que muestra un toast de error si falla la copia.
  - `WindowActivity.ts` — `isWindowActive` y el hook `useWindowActive` (ventana con foco y visible).
- En `src/features/settings/components/` hay dos piezas internas para las secciones de ajustes: `SettingToggle` (fila completa que alterna un booleano, con título, descripción opcional y `Switch`) y `optionButton(active, className?)` (clases de un botón de opción tipo píldora). Úsalas en vez de repetir ese marcado.
- Backend: `src-tauri/src/commands/` — un fichero por dominio (`config`, `config_sections`, `fonts`, `library_sources`, `packages`, `project`, `search`, `system_stats`, `terminal`, `terminal_background`, `watcher`, `window_size`); los dominios grandes son carpetas con varios ficheros internos (`ai/`, `compiler/`, `file/`, `process/`, `updater/`). Fuera de `commands/` están `platform/`, `log_err.rs`, `logger.rs`, `output.rs`, `paths.rs` y `proc.rs`.

## Componentes

- Un componente por fichero, PascalCase, y el nombre de archivo coincide con el nombre exportado. Excepción: piezas hermanas que siempre van juntas pueden compartirlo (`ListRow`/`ListGroup`, `Title`/`Label`, `ProjectCard`/`CreatingProjectCard`).
- Props: `interface <Nombre>Props { ... }` declarada justo encima del componente; el nombre de la interfaz coincide con el del componente.
- Exports: **named export** (`export const X = (...) => {...}`) en todo excepto las pantallas de `src/views/` (`Dashboard`, `Editor`, `Settings`, `Update`), que además de la declaración con nombre añaden un `export default` al final del fichero (`EditorPane` y `UpdateRow` solo tienen named export). Mantener esta distinción — es limpia y consistente.
- Todo lo público de una feature se reexporta desde su `index.ts`.

## Estilos (Tailwind)

- Solo clases utilitarias inline, en `className`. Nada de CSS modules, `styled-components`, `clsx` ni `cva`.
- Los colores propios de la app están definidos como tokens en el bloque `@theme` de `src/index.css` y se usan por nombre (`bg-accent`, `bg-app-bg`, `border-border`...), no como *arbitrary values* (`bg-[#5865F2]`). Paleta a mantener:
  - `accent` `#5865F2` (`accent-hover` `#4752C4`, `accent-light` `#8992f5`) — acento principal (azul Discord).
  - `app-bg` `#0B0E14` — fondo general de la app.
  - `panel` `#111214` / `panel-alt` `#12151c` — fondos de paneles y tarjetas.
  - `border` `#1e1f22` / `border-strong` `#30363d` / `menu-border` `#2b2d31` — bordes.
  - La paleta de sintaxis estilo One Dark vive **solo** en `src/languages/chord-theme.ts` y `editor-theme.ts` — no mezclarla con los colores de chrome de la interfaz.
- Tamaños de texto muy pequeños y recurrentes (`text-[9px]` a `text-[13px]`): la interfaz es deliberadamente compacta, no usar los tamaños por defecto de Tailwind (`text-sm`, `text-xs`) donde ya hay un arbitrary value establecido para ese contexto.
- Reutiliza los primitivos de `src/components/ui/` (`Button`, `Tooltip`, `Switch`, `SearchField`, `ProgressStrip`...) en vez de elementos nativos a mano.

## Datos y estado

- Llamadas a Tauri: siempre a través de `src/api/` (`import { filesApi } from "../../api"` → `filesApi.readContent(projectName, path)`), nunca con `invoke` suelto fuera de esa carpeta. Hay un módulo por dominio del backend, igual que en `src-tauri/src/commands/` (`aiApi`, `compilerApi`, `configApi`, `filesApi`, `fontsApi`, `packagesApi`, `processApi`, `projectApi`, `systemApi`, `terminalApi`, `updaterApi`). Al añadir o cambiar un comando de Rust, actualiza aquí su envoltorio: nombre, argumentos y tipo de retorno.
- Dentro de `src/api/`, `invoke<T>("nombre_comando", { argCamelCase })`: las claves del objeto de argumentos van en camelCase aunque el comando Rust las reciba en snake_case (Tauri traduce automáticamente). Los tipos de respuesta que no pertenecen a ninguna feature (p. ej. `UpdateProgressPayload`, `LibrarySource`) viven en el propio módulo de `src/api/`.
- Llamadas sin valor de retorno relevante: terminando en `.catch(console.error)`.
- Eventos: `listen` de `@tauri-apps/api/event`.
- Ventana actual: `getCurrentWindow()` de `@tauri-apps/api/window`, izada a una constante de módulo fuera del componente (no dentro del cuerpo del componente).
- Patrón de configuración: el hook `useConfig` (`src/features/settings/useConfig.ts`) es la referencia — un único almacén a nivel de módulo, compartido por todos los componentes mediante `useSyncExternalStore` y sembrado con `defaultConfig`; se carga una sola vez vía `configApi.get()` al montarse el primer consumidor, y `updateConfig` aplica el cambio al momento y después lo guarda, en cola para que dos guardados no se crucen. Si un valor de config necesita reflejarse en una variable CSS (p. ej. la fuente del editor), aplícalo en `applyCss`, dentro del propio módulo, no en cada componente consumidor. Si `config.json` se escribe por otra vía (como el editor JSON de Ajustes), llama a `reloadConfig()` después; si no, el siguiente `updateConfig` guardaría encima los valores viejos.

## Backend (Rust)

- Un fichero por dominio en `src-tauri/src/commands/` (o una carpeta con `mod.rs` cuando el dominio es grande).
- Comandos con `#[tauri::command]`, devolviendo `Result<T, String>` cuando pueden fallar.
- Usa el trait `LogErr` (`log_err.rs`) para convertir errores a `String` con log automático: `.log_err("mensaje de contexto")?`.
- La lógica específica de plataforma compartida vive en el módulo `platform/` (`mod.rs`, `download.rs`, `path_env.rs`, `paths.rs`, `process.rs`), con pares `#[cfg(target_os = "windows")]` / `#[cfg(not(target_os = "windows"))]` para la misma función cuando el comportamiento difiere. Lo que solo usa un comando puede quedarse junto a él.
- Los procesos hijos se lanzan con `silent_command()` (`platform/process.rs`; evita que se abra una ventana de consola en Windows).

## Logs y comentarios

- Los mensajes de log (`info!`/`warn!`/`error!`) van **en español**, como el resto del proyecto — mantener esta convención, no traducirlos al refactorizar.
- Los mensajes de `console.error` en el frontend también van en español, igual que el resto de strings de cara al usuario.
- Comentarios de código: van **en inglés**. El proyecto tenía una mezcla histórica (mayoría en español en el backend y el código más antiguo), pero la convención decidida de cara al refactor es inglés — los comentarios existentes en español se van traduciendo a medida que se toca cada fichero.
- Esto coincide con el idioma de los mensajes de commit (ver abajo) — comentarios de código y commits van en inglés; logs, `console.error` y todo lo de cara al usuario se quedan en español.

## TypeScript

- `strict`, `noUnusedLocals` y `noUnusedParameters` activos en `tsconfig.json` — no dejar imports ni variables sin usar.
- Si un `useEffect`/`useCallback` tiene dependencias incompletas a propósito, añade `// eslint-disable-next-line react-hooks/exhaustive-deps` justo encima de esa línea. No desactivar la regla de forma global.
- **Nada de `SCREAMING_SNAKE_CASE`** para constantes de módulo — van en `camelCase`, igual que cualquier otra variable (`const minFontSize = 8`, no `const MIN_FONT_SIZE = 8`).
- Las constantes que son tablas de mapeo o listas de opciones (objetos `Record<K, V>`, arrays de `{ value, label, ... }` usados para renderizar opciones, diccionarios de etiquetas, etc.) no van inline en el componente — se extraen a un fichero hermano `<Componente>.constants.ts` junto al fichero que las usa (p. ej. `EditorSettings.tsx` + `EditorSettings.constants.ts`). Constantes escalares sueltas (un número de tamaño, un intervalo de polling, una regex) se quedan donde están, solo renombradas.
- Esto no aplica al backend Rust: ahí las constantes van en `SCREAMING_SNAKE_CASE` porque es la convención obligatoria del lenguaje (el compilador avisa si no se sigue).

## Ver la interfaz de otro sistema

Para comprobar desde Linux cómo se ve la interfaz en macOS (controles de ventana a la izquierda, bordes redondeados, atajos con ⌘):

```bash
VITE_FORCE_PLATFORM=macos pnpm tauri dev
```

Solo cambia el aspecto (`isMac`, el atributo `data-platform`); lo que depende del sistema real, como el tamaño de las ventanas o las rutas, sigue siendo el de tu máquina, y se ignora en las versiones de producción. No sustituye a probar en un Mac: el Dock, la barra de menús o el comportamiento de WebKit allí no se ven así.

## Commits

- Mensajes en **inglés**, sin trailer de co-autoría ni crédito a herramientas/IA.
- **Un commit por asunto** — dos cambios sin relación son dos commits.
- Prefijo según el tipo: `add:` / `delete:` / `refactor:` / `modify:` / `fix:`.

## Antes de dar por terminado un cambio

Lo mismo que ejecuta el CI (`.github/workflows/typecheck-lint-build.yml`):

- Frontend: `pnpm exec tsc --noEmit`, `pnpm lint` y `pnpm test` sin errores (no uses `npx tsc`: falla por el `devEngines` de `package.json`).
- Backend (en `src-tauri/`): `cargo check --all-targets`, `cargo clippy --all-targets -- -D warnings` y `cargo test` sin errores ni warnings.
- Al publicar una versión, el tag `vX.Y.Z` debe coincidir con la versión de `package.json`, `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`: el workflow de release falla si alguna no coincide. `pnpm tag:publish` lo hace por ti: comprueba las tres versiones, ofrece subir los commits pendientes, crea el tag y lo sube (`pnpm tag:publish --dry-run` para ver qué haría sin tocar nada).
