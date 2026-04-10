// Magnifier loupe. A circular HTML canvas overlay that follows the cursor in
// calibrate / crop modes and re-samples the floor plan image at higher zoom.

import { state } from "./state.js";
import { saveBgPrefs } from "./persistence.js";
import { stageToWorld } from "./canvas.js";
import { $ } from "./ui.js";

const LOUPE_SIZE = 180;
let loupeCanvas, loupeCtx;

export function initLoupe() {
  loupeCanvas = $("#loupe");
  loupeCtx = loupeCanvas.getContext("2d");
  $("#loupeZoom").oninput = (e) => {
    state.loupeMag = +e.target.value;
    $("#loupeZoomLabel").textContent = state.loupeMag + "×";
    saveBgPrefs();
  };
  $("#loupeOff").onclick = () => {
    state.loupeEnabled = !state.loupeEnabled;
    $("#loupeOff").textContent = state.loupeEnabled ? "Hide" : "Show";
    if (!state.loupeEnabled) hideLoupe();
    saveBgPrefs();
  };
  // Sync UI to loaded prefs
  $("#loupeZoom").value = String(state.loupeMag);
  $("#loupeZoomLabel").textContent = state.loupeMag + "×";
  $("#loupeOff").textContent = state.loupeEnabled ? "Hide" : "Show";
}

export function showLoupeAt(stagePoint) {
  if (!state.loupeEnabled || !state.floorplanLoaded) {
    hideLoupe();
    return;
  }
  if (state.tool !== "calibrate" && state.tool !== "crop") {
    hideLoupe();
    return;
  }
  const host = $("#canvasHost").getBoundingClientRect();
  let lx = stagePoint.x + 24;
  let ly = stagePoint.y + 24;
  if (lx + LOUPE_SIZE > host.width) lx = stagePoint.x - LOUPE_SIZE - 24;
  if (ly + LOUPE_SIZE > host.height) ly = stagePoint.y - LOUPE_SIZE - 24;
  loupeCanvas.style.left = lx + "px";
  loupeCanvas.style.top = ly + "px";
  loupeCanvas.style.display = "block";

  const world = stageToWorld(stagePoint);
  const mag = state.loupeMag;
  const srcSize = LOUPE_SIZE / mag;
  const sx = world.x - srcSize / 2;
  const sy = world.y - srcSize / 2;

  loupeCtx.fillStyle = "#0a0e16";
  loupeCtx.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);
  loupeCtx.save();
  loupeCtx.beginPath();
  loupeCtx.arc(LOUPE_SIZE / 2, LOUPE_SIZE / 2, LOUPE_SIZE / 2 - 2, 0, Math.PI * 2);
  loupeCtx.clip();
  loupeCtx.imageSmoothingEnabled = false;
  try {
    loupeCtx.drawImage(state.floorplanImg, sx, sy, srcSize, srcSize, 0, 0, LOUPE_SIZE, LOUPE_SIZE);
  } catch (e) {}
  loupeCtx.restore();

  // Crosshair + ring
  loupeCtx.strokeStyle = "rgba(91,141,239,.85)";
  loupeCtx.lineWidth = 1;
  loupeCtx.beginPath();
  loupeCtx.moveTo(0, LOUPE_SIZE / 2);
  loupeCtx.lineTo(LOUPE_SIZE, LOUPE_SIZE / 2);
  loupeCtx.moveTo(LOUPE_SIZE / 2, 0);
  loupeCtx.lineTo(LOUPE_SIZE / 2, LOUPE_SIZE);
  loupeCtx.stroke();
  loupeCtx.fillStyle = "#5b8def";
  loupeCtx.beginPath();
  loupeCtx.arc(LOUPE_SIZE / 2, LOUPE_SIZE / 2, 2.5, 0, Math.PI * 2);
  loupeCtx.fill();
  loupeCtx.strokeStyle = "#5b8def";
  loupeCtx.lineWidth = 2;
  loupeCtx.beginPath();
  loupeCtx.arc(LOUPE_SIZE / 2, LOUPE_SIZE / 2, LOUPE_SIZE / 2 - 2, 0, Math.PI * 2);
  loupeCtx.stroke();
}

export function hideLoupe() {
  if (loupeCanvas) loupeCanvas.style.display = "none";
}
