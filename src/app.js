// Entry point. Loads the apartment manifest, boots Konva, wires events,
// hydrates persistent state, and sets up the initial view.

import { state, newLayoutObj } from "./state.js";
import { loadLayouts, saveLayouts, loadBgPrefs, saveBgPrefs } from "./persistence.js";
import {
  stage, bgImage, applyView, applyBgCrop, drawBackground, redrawAll,
  fitStage, stageToWorld, loadFloorplan,
} from "./canvas.js";
import { setTool, wireToolButtons, wireKeyboardShortcuts } from "./tools.js";
import { renderLibrary, wireCustomFurniture } from "./items.js";
import { renderSelectionPanel, selectItem, clearSelection } from "./selection.js";
import { setItemClickHandler } from "./canvas.js";
import { setSelectCallback } from "./items.js";
import { handleCalibClick, drawCalibOverlay } from "./calibrate.js";
import { handleWallClick } from "./walls.js";
import {
  applyCropFromStageRect, showCropOverlay, hideCropOverlay, resetCrop,
} from "./crop.js";
import { showLoupeAt, hideLoupe, initLoupe } from "./loupe.js";
import {
  renderLayoutList, newLayout, dupLayout, renameLayout, deleteLayout,
  exportJson, importJson,
} from "./layouts.js";
import { openAiPrompt } from "./ai.js";
import { initModal, $, setStatus } from "./ui.js";

/* ---------------- Apartment loading ---------------- */
async function loadApartment() {
  // Allow ?apt=elan-344 in URL; default to apartments/index.json's "default".
  const params = new URLSearchParams(location.search);
  const idxRes = await fetch("./apartments/index.json");
  const idx = await idxRes.json();
  const wantedId = params.get("apt") || idx.default;
  const entry = idx.apartments.find((a) => a.id === wantedId) || idx.apartments[0];
  const manifestUrl = new URL(entry.manifest, new URL("./apartments/", location.href)).href;
  const apt = await (await fetch(manifestUrl)).json();
  // Resolve floorplan src to an absolute URL based on the manifest location
  apt.__floorplanSrc = new URL(apt.floorplan.src, manifestUrl).href;
  state.apartment = apt;
  document.title = `${apt.name} — Apartment Stager`;
  $("#aptTitle").textContent = `${apt.name} · Stager`;
  const rooms = apt.rooms.map((r) => `${r.name} ${r.wFt}'×${r.dFt}'`).join(" · ");
  $("#aptNotes").innerHTML =
    `<b>${apt.name}</b> · ${apt.sqft} sq ft · ${apt.beds} bed / ${apt.baths} bath<br/>` +
    `${rooms}<br/>` +
    apt.notes.map((n) => `<span class="muted">${n}</span>`).join(" · ");
}

/* ---------------- Stage event wiring ---------------- */
function wireStageEvents() {
  stage.on("mousemove", (e) => {
    const p = stage.getPointerPosition();
    if (!p) return;
    const w = stageToWorld(p);
    const f = (state.layouts[state.currentLayout]?.pixelsPerFoot) || state.pixelsPerFootBase;
    $("#footCursor").textContent = `${(w.x / f).toFixed(1)}', ${(w.y / f).toFixed(1)}'`;
    showLoupeAt(p);
    if (state.tool === "crop" && state.cropDrag) {
      state.cropDrag.curr = p;
      showCropOverlay(state.cropDrag.start, state.cropDrag.curr);
    }
  });

  stage.on("mouseleave", () => hideLoupe());

  stage.on("click tap", (e) => {
    const p = stage.getPointerPosition();
    const w = stageToWorld(p);
    if (state.tool === "calibrate") {
      const done = handleCalibClick(w);
      if (done) {
        setTool("select");
        redrawAll();
      }
    } else if (state.tool === "wall") {
      handleWallClick(w);
    } else if (state.tool === "crop") {
      // handled via mousedown/up
    } else {
      if (e.target === stage || e.target === bgImage) clearSelection();
    }
  });

  /* Pan + crop drag */
  let isPanning = false;
  let panStart = null;
  let spaceDown = false;
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (e.code === "Space") { spaceDown = true; e.preventDefault(); }
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space") spaceDown = false;
  });

  stage.on("mousedown touchstart", (e) => {
    if (spaceDown || e.evt.button === 1 || e.evt.button === 2) {
      isPanning = true;
      panStart = { x: e.evt.clientX, y: e.evt.clientY, px: state.pan.x, py: state.pan.y };
      e.evt.preventDefault();
      return;
    }
    if (state.tool === "crop" && e.evt.button === 0) {
      const p = stage.getPointerPosition();
      state.cropDrag = { start: p, curr: p };
      showCropOverlay(p, p);
      e.evt.preventDefault();
    }
  });
  window.addEventListener("mousemove", (e) => {
    if (isPanning) {
      state.pan.x = panStart.px + (e.clientX - panStart.x);
      state.pan.y = panStart.py + (e.clientY - panStart.y);
      applyView();
    }
  });
  window.addEventListener("mouseup", () => {
    isPanning = false;
    if (state.tool === "crop" && state.cropDrag) {
      const s = state.cropDrag.start;
      const c = state.cropDrag.curr;
      state.cropDrag = null;
      hideCropOverlay();
      if (Math.abs(c.x - s.x) > 5 && Math.abs(c.y - s.y) > 5) {
        applyCropFromStageRect(s, c);
        setTool("select");
      }
    }
  });
  stage.container().addEventListener("contextmenu", (e) => e.preventDefault());

  /* Wheel zoom */
  stage.on("wheel", (e) => {
    e.evt.preventDefault();
    const oldZoom = state.zoom;
    const dir = e.evt.deltaY > 0 ? -1 : 1;
    const factor = dir > 0 ? 1.1 : 1 / 1.1;
    const newZoom = Math.max(0.2, Math.min(5, oldZoom * factor));
    const pointer = stage.getPointerPosition();
    const before = stageToWorld(pointer);
    state.zoom = newZoom;
    const after = stageToWorld(pointer);
    state.pan.x += (after.x - before.x) * state.zoom;
    state.pan.y += (after.y - before.y) * state.zoom;
    syncZoomPicker();
    applyView();
  });
}

/* ---------------- Zoom controls ---------------- */
function syncZoomPicker() {
  const opts = [...$("#zoomPicker").options].map((o) => parseFloat(o.value));
  let best = opts[0], bestDelta = Infinity;
  for (const v of opts) {
    const d = Math.abs(v - state.zoom);
    if (d < bestDelta) { bestDelta = d; best = v; }
  }
  $("#zoomPicker").value = String(best);
}
function wireZoomControls() {
  $("#zoomIn").onclick = () => { state.zoom = Math.min(5, state.zoom * 1.2); syncZoomPicker(); applyView(); };
  $("#zoomOut").onclick = () => { state.zoom = Math.max(0.2, state.zoom / 1.2); syncZoomPicker(); applyView(); };
  $("#zoomPicker").onchange = (e) => { state.zoom = parseFloat(e.target.value); applyView(); };
  $("#zoomFit").onclick = () => {
    const NAT = state.floorplanNatural;
    const W = state.crop ? state.crop.w : NAT.w;
    const H = state.crop ? state.crop.h : NAT.h;
    const ox = state.crop ? state.crop.x : 0;
    const oy = state.crop ? state.crop.y : 0;
    state.zoom = Math.min(stage.width() / (W + 160), stage.height() / (H + 160));
    state.pan.x = (stage.width() - W * state.zoom) / 2 - ox * state.zoom;
    state.pan.y = (stage.height() - H * state.zoom) / 2 - oy * state.zoom;
    syncZoomPicker();
    applyView();
  };
}

/* ---------------- Background controls ---------------- */
function wireBgControls() {
  $("#bgToggle").onclick = () => { state.bgVisible = !state.bgVisible; drawBackground(); saveBgPrefs(); };
  $("#bgOpacity").oninput = (e) => { state.bgOpacity = (+e.target.value) / 100; drawBackground(); saveBgPrefs(); };
  $("#resetCrop").onclick = () => resetCrop();
}

/* ---------------- Layout buttons ---------------- */
function wireLayoutButtons() {
  $("#newLayout").onclick = () => newLayout();
  $("#dupLayout").onclick = () => dupLayout();
  $("#renameLayout").onclick = () => renameLayout();
  $("#deleteLayout").onclick = () => deleteLayout();
  $("#exportJson").onclick = () => exportJson();
  $("#importJson").onclick = () => $("#fileInput").click();
  $("#fileInput").onchange = (e) => {
    const f = e.target.files[0];
    if (f) importJson(f);
  };
  $("#aiPrompt").onclick = () => openAiPrompt();
}

/* ---------------- Boot ---------------- */
async function boot() {
  initModal();
  // Selection wiring (late-bound to avoid circular import)
  setItemClickHandler((id) => selectItem(id));
  setSelectCallback((id) => (id ? selectItem(id) : clearSelection()));

  await loadApartment();

  loadBgPrefs();
  renderLibrary();
  wireCustomFurniture();
  wireToolButtons();
  wireZoomControls();
  wireBgControls();
  wireLayoutButtons();
  wireKeyboardShortcuts();
  wireStageEvents();
  initLoupe();

  if (!loadLayouts() || Object.keys(state.layouts).length === 0) {
    state.layouts["Layout 1"] = newLayoutObj("Layout 1");
    state.currentLayout = "Layout 1";
    saveLayouts();
  }

  // Sync UI controls to loaded prefs
  $("#bgOpacity").value = String(Math.round(state.bgOpacity * 100));

  loadFloorplan();
  renderLayoutList();
  fitStage();
  setTimeout(() => $("#zoomFit").click(), 80);
  renderSelectionPanel();

  window.addEventListener("resize", fitStage);
  setStatus("Loaded. Press C to calibrate, X to crop the background.", 5000);
}

boot().catch((err) => {
  console.error("Boot failed", err);
  setStatus("Boot failed: " + err.message, 0);
});
