# CLAUDE.md

This file is project memory for Claude Code working on `apartment-stager`. Read it before making changes.

## What this is

A browser-based floor plan staging tool for anyone. Single-page app, no backend, no framework, no bundler. Plain HTML + ES modules + Konva.js + pdf.js (both loaded from CDN). Deployed as a static site to Cloudflare Pages.

Users upload their own floor plan (JPG/PNG/PDF), calibrate the real-world scale, and drag to-scale furniture placeholders into rooms to compare layouts. See `SPEC.md` for the full product spec.

## Current state

Publicly usable. Users upload a floorplan via drag-and-drop or file picker, fill a minimal metadata form (name, sqft, rooms), and start staging. The uploaded image persists in IndexedDB; layouts and prefs persist in localStorage scoped by UUID. All five primary features work: Select, Wall, Calibrate (with magnifier), Crop (with magnifier), and the furniture library with rotate/resize/label/color. Multiple named layouts persist across reloads. Export/import works. The "AI Suggestions" button copies a structured prompt to clipboard.

Deployed at <https://apartment-stager.pages.dev> via the Cloudflare Pages GitHub integration. Source lives at <https://github.com/schmug/apartment-stager> (private). `git push` to `main` auto-deploys.

## How to run locally

The app requires being served over HTTP (not opened with `file://`) because ES modules and IndexedDB need it. Any static server works:

```bash
# Option 1: Python (no install needed)
python3 -m http.server 8000

# Option 2: Node
npx serve .

# Option 3: Wrangler (also works for deploy preview)
npx wrangler pages dev .
```

Then open `http://localhost:8000` (or whatever port).

## How to deploy

The Pages project (`apartment-stager` → <https://apartment-stager.pages.dev>) is connected to `schmug/apartment-stager` on GitHub. Deploys are automatic — `git push` to `main` triggers a Cloudflare Pages build. The repo root IS the output directory; there is no build command, no `dist/`, nothing to compile.

```bash
# Ship a change
git push

# Watch for the new deployment to appear
npx wrangler pages deployment list --project-name=apartment-stager
```

Deploys typically land within a minute or two of the push.

### Manual / emergency deploy

If the GitHub integration breaks and a hotfix is needed out-of-band:

```bash
npx wrangler pages deploy . --project-name=apartment-stager
```

Don't make this a habit — the next `git push` will overwrite whatever you uploaded this way. If the manual path is being used more than once, fix the Git integration instead.

## Project structure

See `SPEC.md` for the full file map. Quick orientation:

- `index.html` — shell, toolbar, sidebars, modal markup. Loads `src/app.js` as a module.
- `src/app.js` — entry point. Async boot, wires all DOM events, kicks off rendering.
- `src/state.js` — single mutable `state` object. Every other module imports it.
- `src/storage.js` — IndexedDB wrapper for persisting uploaded floorplan images.
- `src/upload.js` — upload flow orchestration: file processing, PDF rendering, metadata form, state bridge.
- `src/canvas.js` — Konva stage + layers + the main `redrawAll()` / `drawX()` functions. **Coordinate transforms live here.**
- `src/tools.js` — tool switching, keyboard shortcuts.
- One file per feature: `calibrate.js`, `walls.js`, `crop.js`, `loupe.js`, `items.js`, `selection.js`, `layouts.js`, `ai.js`.
- `src/library-data.js` — preset furniture list. Edit this to add/remove standard pieces.
- `src/persistence.js` — localStorage I/O, scoped per floorplan UUID.
- `src/ui.js` — `$`, `escapeHtml`, modal helpers, status bar.

## Conventions

- **No bundler. No framework. No TypeScript.** If you find yourself reaching for one, ask Cory first. The whole point is "easy to read, easy to edit, no build step."
- **No external runtime deps** beyond Konva and pdf.js from CDN. Don't add npm runtime deps.
- **ES modules with relative paths and `.js` extensions** (`import { x } from "./state.js"`). This is a hard requirement for native browser ES modules.
- **One mutable `state` object** in `state.js`. Don't introduce a second one. Don't introduce Redux/Zustand/etc.
- **Mutate then redraw.** After mutating state, call `redrawAll()` (full) or a more targeted `drawItems()` / `drawWalls()` / `drawBackground()`. There is no observer pattern.
- **Save after mutating persistent state.** Call `saveLayouts()` or `saveBgPrefs()` immediately after the mutation. Don't batch.
- **2-space indent, double quotes for strings.** Match existing files.
- **Keep comments for the *why*, not the *what*.** The existing modules are sparingly commented but the comments that exist explain coordinate systems and gotchas.
- **Don't add tests yet.** Manual smoke testing only. If you add a test runner, ask first.

## Coordinate system (read this carefully)

There are **three** coordinate systems and confusion between them is the most common source of bugs:

1. **Image-natural pixels** — raw pixels of `floorplan.jpg`. Origin (0, 0) at top-left of the original image.
2. **World coordinates** — same as image-natural pixels for the canvas layers. **Furniture `item.x`/`item.y` are in WORLD pixels.** **Walls are in FEET** (multiplied by `ppf()` at draw time). Yes, this asymmetry is historical and is in the SPEC's "open questions."
3. **Stage / screen coordinates** — what the user sees and clicks. `state.zoom * world + state.pan`.

Conversion helper: `stageToWorld(point)` in `src/canvas.js`. There is no `worldToStage` because Konva's per-layer transform handles it for rendered nodes.

When a crop is applied, the bg image is positioned at `(crop.x, crop.y)` in world coords with `crop()` set so it shows only that region. World coords do NOT shift when you crop — items keep their position relative to the original image origin.

## State and persistence

Two storage layers:

- **IndexedDB** (`apartment-stager` DB, `floorplans` store) — the uploaded image blob + metadata. One record at a time, keyed by UUID (`crypto.randomUUID()`). Managed by `src/storage.js`.
- **localStorage**, scoped per floorplan UUID:
  - `apartment-stager:<uuid>:layouts:v1`
  - `apartment-stager:<uuid>:bg:v1`

The `:v1` suffix is intentional — bump it if you make a backwards-incompatible schema change to layouts or bg prefs, and write a migration.

Boot order (in `src/app.js`):

1. Init modal + late-bound select callbacks.
2. Wire all DOM events + upload buttons + pdf.js worker.
3. `loadOrUploadFloorplan()` — check IndexedDB for a saved floorplan. If found, populate `state.apartment` from the record. If not, show the upload overlay and wait for user to upload + fill metadata form.
4. `postFloorplanLoad()` — `loadBgPrefs()`, `loadLayouts()` (create "Layout 1" if empty), `loadFloorplan()`, render UI.

Order matters. `state.apartment.id` must be set before any persistence call (it scopes the localStorage keys).

## Adding a new feature — checklist

- Does it need new state? Add to `src/state.js`. Don't introduce a second state object.
- Does it need persistence? Add it to `saveBgPrefs` / `loadBgPrefs` (or layouts) in `src/persistence.js`. Bump `:v1` if you break the schema.
- Does it need a new tool mode? Add a button in `index.html`, a case in `setTool()` in `src/tools.js`, a keyboard shortcut, and a click/drag handler in `src/app.js`'s `wireStageEvents()`.
- Does it touch the canvas? Add a draw function in `src/canvas.js` and call it from `redrawAll()` (or call directly).
- Does it need a UI panel? Render it from a function in the relevant feature module, mount on a `#`-id `<div>` in `index.html`.
- Update `SPEC.md` if it changes user-visible behavior or the data model.
- Update this `CLAUDE.md` if it changes a convention or adds a non-obvious gotcha.

## Upload flow

Users upload a floorplan via the landing page overlay (drag-and-drop or file picker). The flow:

1. User drops/selects a JPG, PNG, or PDF file.
2. Images are used directly; PDFs are rendered to PNG via pdf.js (page 1, 2x scale).
3. Image dimensions are read from `Image.onload` (or pdf.js viewport for PDFs).
4. A metadata form collects: name (required), sqft, rooms (comma-separated), notes.
5. The image blob + metadata + a UUID are saved to IndexedDB.
6. `state.apartment` is populated from the record (same shape the rest of the app expects).
7. On subsequent visits, the floorplan auto-loads from IndexedDB — no upload needed.

"New Floor Plan" button replaces the current floorplan (with confirmation). "Edit Info" re-opens the metadata form.

## Things to NOT do

- **Don't add a bundler** without asking first. Ditto frameworks (React/Vue/Svelte/Solid).
- **Don't add npm runtime dependencies.** Konva and pdf.js from CDN are the only third-party runtime code allowed.
- **Don't add a backend.** This is a static site by design. If a feature needs a backend, raise it as an open question, don't sneak one in.
- **Don't store API keys in the repo.** If we add direct Claude API calls in the future, the key goes in a settings panel + localStorage, never in committed code.
- **Don't reformat files you aren't editing.** Cory's diffs should be small.
- **Don't switch the UI to light mode without asking.** The dark theme is intentional for evening tracing work.
- **Don't add `.html` files in `src/`.** All HTML lives in `index.html`. The `src/` folder is JS + CSS only.
- **Don't add tests for the sake of having tests.** If you add a test runner, it should run a real bug-catching scenario, not a smoke test.

## Things to DO

- **Update SPEC.md and this file** when you change user-visible behavior or conventions.
- **Use `setStatus("...")`** for ephemeral feedback in the footer rather than `alert()`.
- **Keep modules under ~300 lines.** If one is growing, split it before it becomes unreadable.
- **Verify in a real browser** after non-trivial changes. The Konva CDN won't load in headless tests easily.
- **Ask before shipping.** `git push` to `main` auto-deploys to production. Don't push speculative or WIP commits without Cory's explicit OK. Same rule for `wrangler pages deploy` (the out-of-band path).

## Known gotchas

- **Items vs walls coordinate mismatch.** Items use pixels, walls use feet. Both render correctly because draw functions multiply walls by `ppf()`. If you change the storage unit for one, change it for both, and write a migration.
- **Calibration changes ppf but not item positions.** If a user calibrates *after* placing items, the items will visually move because their pixel positions are unchanged but `ppf` shifted. Documented in `SPEC.md` open questions.
- **The `applyView()` function applies the same transform to all four layers.** Don't add a layer without including it in `applyView()`.
- **Konva text inside a rotated group rotates with the group.** The label on furniture items rotates with the item, which is what we want.
- **`localStorage.setItem` can throw** in private browsing or when quota is exceeded. We swallow the error, which is fine for now but worth a status message if it becomes an issue.
- **`file://` doesn't work.** The app must be served over HTTP because ES modules and IndexedDB require it.
- **IndexedDB may be unavailable** in some private browsing modes. The boot flow catches the error and falls back to showing the upload overlay every session. Large PDFs rendered at 2x scale can produce 5-10MB PNGs; IndexedDB quota is typically 50MB+ per origin.
- **Blob URLs must be revoked.** `src/upload.js` tracks `_currentBlobUrl` and revokes it before creating a new one to avoid memory leaks on re-upload.
- **pdf.js worker.** The worker source URL is set in `boot()` via `pdfjsLib.GlobalWorkerOptions.workerSrc`. If pdf.js fails to load (CDN down, blocked by CSP), PDF uploads fail gracefully with an error message; JPG/PNG still work.
- **Konva hit detection breaks in Brave with Shields on.** Brave's fingerprinting protection farbles `canvas.getImageData()` results, which silently breaks Konva's hit canvas — shapes render fine but clicks never select anything. `stage.getAllIntersections(point)` called from the console still finds the correct shape, but during a real mouse event `e.target === stage` and `stage.getIntersection(pointer)` returns `null` at the exact same point. Works fine in Chrome. Fix is user-side: click the Brave lion icon on the site and disable Shields, or set "Allow all fingerprinting" for that origin. Any canvas library that uses a pixel-based hit canvas (Fabric.js, PixiJS, etc.) has the same issue. If this ever needs a real code fix, the approach is JS-side geometric hit testing against `L.items` in `wireStageEvents()`, bypassing Konva's event system for selection clicks.

## Common Claude Code commands

```bash
# Smoke test by serving locally
python3 -m http.server 8000

# Install dev deps (just wrangler)
npm install

# Local dev server with wrangler (matches prod runtime)
npx wrangler pages dev .

# Production deploy: just push — auto-deploys via Pages GitHub integration
git push

# Out-of-band production deploy (ask Cory first — overwritten by next git push)
npx wrangler pages deploy . --project-name=apartment-stager

# Lint check (no linter configured by default)
node --check src/app.js  # syntax-check a single file
```

## When in doubt

- Read `SPEC.md` for the user-facing intent.
- Read this file for the conventions.
- Read `src/state.js` for the data model.
- Read `src/canvas.js` for the coordinate transforms and draw pipeline.
- Ask Cory rather than guess.
