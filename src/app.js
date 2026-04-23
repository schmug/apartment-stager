// Entry point. Boots Konva, loads a floorplan from IndexedDB (or prompts upload),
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
import { getFloorplan, deleteFloorplan } from "./storage.js";
import {
  showUploadOverlay, hideUploadOverlay, runUploadFlow,
  populateStateFromRecord, editMetadata,
} from "./upload.js";

/* ---------------- Floorplan loading (IndexedDB or upload) ---------------- */
async function loadOrUploadFloorplan() {
  let record;
  try {
    record = await getFloorplan();
  } catch (e) {
    console.warn("IndexedDB unavailable, falling back to upload", e);
  }

  if (record) {
    populateStateFromRecord(record);
    hideUploadOverlay();
    return;
  }

  // No saved floorplan — show upload UI and wait for user
  showUploadOverlay();
  return new Promise((resolve) => {
    wireUploadHandlers(resolve);
  });
}

function wireUploadHandlers(onComplete) {
  const dropZone = $("#dropZone");
  const browseBtn = $("#browseBtn");
  const fileInput = $("#floorplanInput");

  browseBtn.onclick = () => fileInput.click();

  fileInput.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      await runUploadFlow(file);
      hideUploadOverlay();
      if (onComplete) onComplete();
    } catch (err) {
      setStatus("Upload failed: " + err.message, 5000);
    }
  };

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("drag-over");
  });
  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("drag-over");
  });
  dropZone.addEventListener("drop", async (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag-over");
    const file = e.dataTransfer.files[0];
    if (!file) return;
    try {
      await runUploadFlow(file);
      hideUploadOverlay();
      if (onComplete) onComplete();
    } catch (err) {
      setStatus("Upload failed: " + err.message, 5000);
    }
  });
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

/* ---------------- Upload-related sidebar buttons ---------------- */
function wireUploadButtons() {
  $("#editInfo").onclick = () => editMetadata();
  $("#uploadNew").onclick = async () => {
    if (!confirm("This will replace your current floor plan and start fresh.\nExport your layouts first if you want to keep them.\n\nContinue?")) return;
    try {
      await deleteFloorplan();
    } catch (e) {
      // IndexedDB error — proceed anyway, user can re-upload
    }
    // Clear current state
    state.apartment = null;
    state.floorplanLoaded = false;
    state.layouts = {};
    state.currentLayout = null;
    showUploadOverlay();
    // Re-wire upload handlers; when complete, re-run the post-load sequence
    wireUploadHandlers(() => {
      postFloorplanLoad();
    });
  };
}

/** Shared post-load sequence: hydrate layouts, load floorplan image, render UI. */
function postFloorplanLoad() {
  loadBgPrefs();

  if (!loadLayouts() || Object.keys(state.layouts).length === 0) {
    state.layouts["Layout 1"] = newLayoutObj("Layout 1");
    state.currentLayout = "Layout 1";
    saveLayouts();
  }

  $("#bgOpacity").value = String(Math.round(state.bgOpacity * 100));
  loadFloorplan();
  renderLayoutList();
  fitStage();
  setTimeout(() => $("#zoomFit").click(), 80);
  renderSelectionPanel();
  setStatus("Loaded. Press C to calibrate, X to crop the background.", 5000);
}

/* ---------------- Boot ---------------- */
async function boot() {
  initModal();
  // Selection wiring (late-bound to avoid circular import)
  setItemClickHandler((id) => selectItem(id));
  setSelectCallback((id) => (id ? selectItem(id) : clearSelection()));

  // Wire all UI controls before the floorplan loads (they're inert if no-floorplan class is set)
  renderLibrary();
  wireCustomFurniture();
  wireToolButtons();
  wireZoomControls();
  wireBgControls();
  wireLayoutButtons();
  wireUploadButtons();
  wireKeyboardShortcuts();
  wireStageEvents();
  initLoupe();
  // Set pdf.js worker source
  if (typeof pdfjsLib !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  }

  await loadOrUploadFloorplan();
  postFloorplanLoad();

  window.addEventListener("resize", fitStage);
}

boot().catch((err) => {
  console.error("Boot failed", err);
  setStatus("Boot failed: " + err.message, 0);
});
