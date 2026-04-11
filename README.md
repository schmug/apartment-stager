# Apartment Stager

A tiny browser-based floor plan staging tool. Trace over a floor plan image, calibrate the real-world scale by clicking a wall of known length, then drag to-scale furniture placeholders into rooms to compare layouts.

Single-page app. Plain HTML + ES modules + Konva.js from CDN. No bundler, no framework, no backend. Deployed as a static site to Cloudflare Pages.

For the product spec see [`SPEC.md`](./SPEC.md). For project conventions and architecture notes see [`CLAUDE.md`](./CLAUDE.md).

## Quick start

The app must be served over HTTP (not opened with `file://`) because it `fetch()`es the apartment manifests.

```bash
# Option 1: Python (no install)
python3 -m http.server 8000

# Option 2: Wrangler (matches the production runtime)
npx wrangler pages dev .
```

Then open <http://localhost:8000>.

## Features

- Trace over a floor plan PDF/image as a tracing background
- Calibrate real-world scale with two clicks plus a known wall length
- Magnifier loupe in calibrate and crop modes for precise clicks
- Crop the background to remove branding/whitespace
- ~30 preset furniture pieces plus custom W×D entry
- Drag, rotate, resize, label, color any placed item
- Multiple named layouts persisted in `localStorage`
- Export/import layouts as JSON
- "AI Suggestions" button that copies a structured prompt to clipboard for pasting into Claude or ChatGPT

## Tools and shortcuts

| Tool      | Key | What it does                                          |
|-----------|-----|-------------------------------------------------------|
| Select    | V   | Click items, drag, transform, keyboard nudge/rotate   |
| Wall      | W   | Click two points to draw a labeled wall segment       |
| Calibrate | C   | Click two points + enter real distance (px-per-foot)  |
| Crop      | X   | Drag a rectangle to clip the bg image                 |

Hold **Space** + drag to pan. Scroll wheel to zoom around the cursor. Arrow keys nudge the selected item (Shift = full foot, no Shift = quarter foot). **R** / **Shift+R** rotate by 15°, **Q** rotates by 90°, **D** duplicates, **Delete** removes.

## Adding a new apartment

1. `mkdir apartments/<new-id>`
2. Drop in `floorplan.jpg` (any image format Konva can load)
3. Create `apartment.json` matching the schema in `SPEC.md`
4. Add an entry to `apartments/index.json`
5. Open with `?apt=<new-id>` to test

## Deploying to Cloudflare Pages

The Pages project is connected to [`schmug/apartment-stager`](https://github.com/schmug/apartment-stager) on GitHub. `git push` to `main` triggers an automatic Cloudflare Pages build and deploy to <https://apartment-stager.pages.dev>. The whole repo IS the deployable artifact — no build command, no output directory beyond the repo root, no build step.

```bash
git push
```

That's the whole deploy workflow.

### Emergency / manual deploy

If the GitHub integration is unavailable and you need to ship out-of-band:

```bash
npx wrangler pages deploy . --project-name=apartment-stager
```

Use sparingly — the next `git push` to `main` will overwrite this.

## Project structure

```
apartment-stager/
├── index.html              shell, toolbar, sidebars, modal markup
├── src/                    all JS modules + styles
├── apartments/             per-apartment manifests + floor plan images
│   └── elan-344/
├── SPEC.md                 product spec
├── CLAUDE.md               project memory for Claude Code
├── README.md               this file
├── package.json            dev deps only (wrangler)
└── wrangler.toml           Cloudflare Pages config
```

## License

Personal project. No license granted.
