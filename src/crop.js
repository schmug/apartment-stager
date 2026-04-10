// Background crop tool. The user drags a rectangle on the stage; we convert
// to image-natural coordinates, store on state, and re-render.

import { state } from "./state.js";
import { saveBgPrefs } from "./persistence.js";
import { stageToWorld, applyBgCrop, drawBackground, redrawAll } from "./canvas.js";
import { $, setStatus } from "./ui.js";

export function showCropOverlay(stageStart, stageCurr) {
  const el = $("#cropOverlay");
  const x = Math.min(stageStart.x, stageCurr.x);
  const y = Math.min(stageStart.y, stageCurr.y);
  const w = Math.abs(stageCurr.x - stageStart.x);
  const h = Math.abs(stageCurr.y - stageStart.y);
  el.style.left = x + "px";
  el.style.top = y + "px";
  el.style.width = w + "px";
  el.style.height = h + "px";
  el.style.display = "block";
}

export function hideCropOverlay() {
  $("#cropOverlay").style.display = "none";
}

export function applyCropFromStageRect(s1, s2) {
  const NAT = state.floorplanNatural;
  const w1 = stageToWorld(s1);
  const w2 = stageToWorld(s2);
  const x = Math.max(0, Math.min(w1.x, w2.x));
  const y = Math.max(0, Math.min(w1.y, w2.y));
  const xr = Math.min(NAT.w, Math.max(w1.x, w2.x));
  const yr = Math.min(NAT.h, Math.max(w1.y, w2.y));
  const cw = xr - x;
  const ch = yr - y;
  if (cw < 30 || ch < 30) {
    setStatus("Crop rectangle too small");
    return false;
  }
  state.crop = {
    x: Math.round(x), y: Math.round(y),
    w: Math.round(cw), h: Math.round(ch),
  };
  saveBgPrefs();
  applyBgCrop();
  drawBackground();
  redrawAll();
  setStatus(`Cropped to ${state.crop.w}×${state.crop.h} px`);
  return true;
}

export function resetCrop() {
  state.crop = null;
  saveBgPrefs();
  applyBgCrop();
  drawBackground();
  redrawAll();
  setStatus("Crop reset to full image");
}
