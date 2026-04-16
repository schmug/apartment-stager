# Apartment Stager — Spec

## TL;DR

A small browser-based tool for visually staging an apartment from a floor plan image or PDF. Any user can upload their own floor plan, calibrate real-world scale by clicking a wall of known length, then drag to-scale furniture placeholders into rooms and save multiple layout variants. There is no backend; everything lives in the browser (IndexedDB for the floorplan image, localStorage for layouts and prefs).

## Problem

Someone moving into a new apartment wants to:

1. Understand the actual proportions of the unit before move-in.
2. Try several furniture arrangements without measuring tape and graph paper.
3. Decide whether existing pieces will fit and what new pieces to buy.
4. Get layout feedback from an LLM with concrete, dimensioned context.

Existing tools either require accounts (Floorplanner, Magicplan), produce drawings that are not measurable to scale, or require a heavy 3D download (Sweet Home 3D).

## User

Any visitor with a floor plan image or PDF. The tool is publicly deployed and requires no signup or login. Technical and non-technical users alike — the interface is simple enough for anyone who can drag and drop a file.

## Goals

- Fast to open and use (no signup, no install, no build step required to run).
- Real-world scale that the user trusts after a 5-second calibration.
- Familiar furniture pieces with sensible default dimensions, plus the ability to add custom pieces by typing W×D in feet.
- Multiple named layouts the user can flip between to compare arrangements.
- Layouts persist between sessions automatically and export/import as JSON for backup.
- Generate a structured prompt the user can paste into Claude/ChatGPT to get layout suggestions.
- Deployable to Cloudflare Pages so the user can use it from any device.

## Non-goals

- User accounts, sharing, real-time collaboration.
- 3D rendering, walkthroughs, lighting simulation.
- Furniture catalogs from real retailers (IKEA, Wayfair, etc.).
- Automatic wall detection from PDFs.
- AI suggestions called from the tool itself (the tool generates a prompt; the user pastes it manually). Future versions may add an API key panel.
- Mobile-first design. Desktop primary; tablet usable; phone is not a target.

## Scope (current)

- User uploads a floor plan image (JPG/PNG) or PDF via drag-and-drop or file picker.
- PDF page 1 is rendered to a bitmap via pdf.js (loaded from CDN).
- Uploaded image is persisted in IndexedDB so it survives page reloads.
- A minimal metadata form collects apartment name, sqft, and optional room names.
- Calibration via two-point-and-prompt.
- A magnifier loupe in calibrate and crop modes for precise clicks.
- A crop tool to remove branding/whitespace around the floor plan.
- A library of ~30 preset furniture pieces, plus an "Add custom" form.
- Drag, rotate, resize, label, and color any placed item via Konva Transformer.
- Multiple named layouts in localStorage; export/import as JSON.
- An "AI Suggestions" button that builds a structured prompt and copies to clipboard.
- Deploys as a static site to Cloudflare Pages.

## Out of scope (current)

- Wall snapping or automatic wall extraction.
- Item-to-item collision detection.
- Doors / windows / openings as first-class objects (the user just looks at the background image).
- Per-room budgets, shopping lists, or vendor links.

## Personas of "later"

- Multi-floorplan manager (save and switch between multiple uploaded floorplans).
- A "shareable read-only link" view (would need a backend or URL state encoder).

---

## Architecture

### Tech stack

- **Plain HTML + ES modules + vanilla JS.** No bundler, no framework.
- **Konva.js** loaded from CDN for canvas rendering and the transformer (drag/resize/rotate handles).
- **Cloudflare Pages** as the static host. Wrangler CLI for deploys.
- No package dependencies for the runtime. `package.json` is for dev tooling only (wrangler).

### Why no bundler

The whole runtime is ~25 KB of JS spread across 15 small files. ES modules are natively supported in every browser the user cares about. A bundler would add a build step, a watcher, and sourcemap config for ~no benefit. If this grows past ~50 KB or starts needing TypeScript, revisit Vite.

### Coordinate system

There are three coordinate systems and confusion between them is the most common bug class:

1. **Image-natural pixels** — the raw pixels of the floor plan JPEG (e.g. 1400 × 1072). The world origin (0, 0) is the top-left of the original image, even when a crop is applied.
2. **World coordinates** — same as image-natural pixels for the bg layer. Furniture `item.x` and `item.y` are stored in WORLD pixels. Walls are stored in **feet** (multiplied by `ppf()` at draw time).
3. **Stage (screen) coordinates** — what the user sees and clicks. Computed from world coords by `state.zoom * world + state.pan`.

`stageToWorld(point)` converts mouse positions to world coords. There is no `worldToStage` because Konva's layer transform handles it for rendered nodes.

### State

`src/state.js` exports a single `state` object with all mutable globals: layouts, current layout name, view (zoom + pan), tool, selection, in-progress action state (calibration step, wall start point, crop drag), and bg/loupe prefs. There is no observer pattern — modules call `redrawAll()` (or a more targeted `drawX()`) after mutating state.

### Persistence

Two storage layers:

- **IndexedDB** (`apartment-stager` database, `floorplans` object store) — stores the uploaded image blob and metadata (name, sqft, rooms, notes). One record at a time (single-floorplan mode). Each record gets a UUID via `crypto.randomUUID()`.
- **localStorage**, scoped per floorplan UUID:
  - `apartment-stager:<uuid>:layouts:v1` — `{ layouts, currentLayout }`
  - `apartment-stager:<uuid>:bg:v1` — `{ crop, bgVisible, bgOpacity, loupeMag, loupeEnabled }`

Layouts are also exportable to a JSON file (`exportJson`) and importable (`importJson`). Imports are destructive to current state by design — we ask `confirm()` first.

### Floorplan upload

Users upload a JPG, PNG, or PDF. Images are stored directly; PDFs are rendered to PNG via pdf.js (page 1 at 2x scale). After processing, a metadata form collects apartment name (required), sqft, room names, and notes. The image blob + metadata are saved to IndexedDB with a UUID. On subsequent visits, the floorplan auto-loads from IndexedDB.

Uploading a new floorplan replaces the current one (with a confirmation dialog). The old UUID's localStorage keys become orphaned but harmless.

### File map

```
apartment-stager/
├── index.html              shell, toolbar, sidebars, upload overlay, modal, footer
├── src/
│   ├── app.js              entry point, async boot, event wiring
│   ├── state.js            single mutable state object + helpers
│   ├── ui.js               $, $$, escapeHtml, modal, status bar
│   ├── storage.js          IndexedDB wrapper for uploaded floorplan images
│   ├── upload.js           upload flow, PDF processing, metadata form, state bridge
│   ├── persistence.js      localStorage I/O (per-floorplan scoped)
│   ├── library-data.js     preset furniture list + color palette
│   ├── canvas.js           Konva stage/layers/draw functions, view transform
│   ├── tools.js            tool switch + keyboard shortcuts
│   ├── calibrate.js        two-click scale calibration
│   ├── walls.js            wall drawing tool
│   ├── crop.js             background crop tool
│   ├── loupe.js            magnifier overlay canvas
│   ├── items.js            add/delete/duplicate furniture, library list rendering
│   ├── selection.js        right-sidebar property panel + select/clear
│   ├── layouts.js          layout list, new/dup/rename/delete, export/import
│   ├── ai.js               build "copy prompt to Claude" modal
│   └── styles.css          all styles
├── docs/                   reserved for screenshots, design notes
├── README.md
├── SPEC.md                 (this file)
├── CLAUDE.md               project memory for Claude Code
├── .gitignore
└── package.json            dev deps only (wrangler)
```

### Tools

| Tool      | Key | What it does                                                       |
|-----------|-----|--------------------------------------------------------------------|
| Select    | V   | Click items, drag, transform via handles, keyboard nudge/rotate    |
| Wall      | W   | Click two points to draw a labeled wall segment                    |
| Calibrate | C   | Click two points + enter real distance to set pixels-per-foot      |
| Crop      | X   | Drag a rectangle to clip the bg image to a region                  |

The loupe magnifier appears automatically in **Calibrate** and **Crop** modes (it would be distracting in Select). Loupe zoom level is user-adjustable from 2× to 20× via the slider in the blue tip-bar.

### Data model

```js
Layout = {
  name: string,
  walls: [{ id, x1, y1, x2, y2 }],   // feet
  items: [Item],
  pixelsPerFoot: number,             // calibration result
  calibrated: boolean,
  notes: string,
}
Item = {
  id: string,
  name: string,
  w: number, d: number,              // feet
  x: number, y: number,              // WORLD pixels (== image-natural pixels)
  rot: number,                       // degrees, 0-360
  color: string,                     // hex
  label: string,                     // optional user note
}
```

---

## Open questions

1. **Coordinate units for items.** Items currently use pixels, walls use feet. This is historical. A future cleanup could store items in feet too, removing one source of bugs.
2. **What happens to existing furniture when calibration changes?** Currently item `x`/`y` stay the same in pixels, so the visual position drifts. Acceptable because users typically calibrate first, before placing furniture, but worth a note in the UI.
3. **Crop coordinate persistence across apartments.** Crop is per-apartment via the bg key, but if a user loads a different apartment with the same id-prefix, they could collide. Low risk.
4. **Print / export to PNG.** Useful for sharing, not implemented.

## Future ideas

- **Door & window markers** — small icons the user can drop on walls.
- **Multiple background layers** — toggle the unit floor plan vs. the building floor plan.
- **Direct API calls to Claude** with a user-supplied API key, for inline suggestions.
- **Snap-to-wall** when dragging items near a traced wall.
- **Multi-floorplan manager** — save and switch between multiple uploaded floorplans (IndexedDB schema already supports this).
- **Print-friendly export** — a clean PNG/PDF of just the floor plan and items.
- **Screenshot in the AI prompt** — render the canvas to a data URL and include it in the modal so the user can paste an image too.

## Acceptance for "shipped"

- [x] Loads in Chrome, Safari, Firefox without errors.
- [x] Calibration produces correct px/ft for a 16' wall.
- [x] At least one of each tool works with both mouse and keyboard.
- [x] Layouts persist after browser reload.
- [x] Export/import round-trips a layout without data loss.
- [x] AI prompt copies to clipboard.
- [ ] Deploys to Cloudflare Pages and the deployed URL works on the user's phone for a quick "is this fitting?" check.
