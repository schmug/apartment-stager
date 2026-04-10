// Tool switching: select / wall / calibrate / crop. Also wires up the
// global keyboard shortcuts and the toolbar buttons.

import { state, curLayout, ppf } from "./state.js";
import { saveLayouts } from "./persistence.js";
import { drawItems, redrawAll } from "./canvas.js";
import { drawCalibOverlay } from "./calibrate.js";
import { hideCropOverlay } from "./crop.js";
import { hideLoupe } from "./loupe.js";
import { selectItem, clearSelection } from "./selection.js";
import { duplicateItem, deleteItem } from "./items.js";
import { $ } from "./ui.js";

export function setTool(t) {
  state.tool = t;
  ["toolSelect", "toolWall", "toolCalibrate", "toolCrop"].forEach((id) =>
    $("#" + id).classList.remove("active")
  );
  if (t === "select") $("#toolSelect").classList.add("active");
  if (t === "wall") $("#toolWall").classList.add("active");
  if (t === "calibrate") $("#toolCalibrate").classList.add("active");
  if (t === "crop") $("#toolCrop").classList.add("active");

  const showTip = t === "calibrate" || t === "crop";
  $("#scaleTip").classList.toggle("show", showTip);
  $("#scaleTipText").textContent =
    t === "calibrate"
      ? "Click two points on a known wall, then enter its real length. Use the magnifier for precision."
      : t === "crop"
        ? "Drag a rectangle around the area of the floor plan you want to keep. Magnifier helps with edges."
        : "";

  state.calibStep = 0;
  state.calibA = state.calibB = null;
  state.wallStart = null;
  state.cropDrag = null;
  hideCropOverlay();
  hideLoupe();
  drawCalibOverlay();
  drawItems();
}

export function wireToolButtons() {
  $("#toolSelect").onclick = () => setTool("select");
  $("#toolWall").onclick = () => setTool("wall");
  $("#toolCalibrate").onclick = () => setTool("calibrate");
  $("#toolCrop").onclick = () => setTool("crop");
}

export function wireKeyboardShortcuts() {
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;

    if (e.key === "Escape") {
      state.wallStart = null;
      state.calibStep = 0;
      state.calibA = state.calibB = null;
      drawCalibOverlay();
      setTool("select");
    }
    if (e.key === "v" || e.key === "V") setTool("select");
    if (e.key === "w" || e.key === "W") setTool("wall");
    if (e.key === "c" || e.key === "C") setTool("calibrate");
    if (e.key === "x" || e.key === "X") setTool("crop");

    if (state.selectedId) {
      const L = curLayout();
      const it = L?.items.find((i) => i.id === state.selectedId);
      if (!it) return;
      const f = ppf();

      if (e.key === "Delete" || e.key === "Backspace") deleteItem(it.id);
      if (e.key === "d" || e.key === "D") duplicateItem(it.id);
      if (e.key === "r") { it.rot = (it.rot + 15) % 360; saveLayouts(); redrawAll(); selectItem(it.id); }
      if (e.key === "R") { it.rot = (it.rot - 15) % 360; saveLayouts(); redrawAll(); selectItem(it.id); }
      if (e.key === "q" || e.key === "Q") { it.rot = (it.rot + 90) % 360; saveLayouts(); redrawAll(); selectItem(it.id); }

      const step = e.shiftKey ? f : f / 4;
      if (e.key === "ArrowLeft")  { it.x -= step; saveLayouts(); redrawAll(); selectItem(it.id); e.preventDefault(); }
      if (e.key === "ArrowRight") { it.x += step; saveLayouts(); redrawAll(); selectItem(it.id); e.preventDefault(); }
      if (e.key === "ArrowUp")    { it.y -= step; saveLayouts(); redrawAll(); selectItem(it.id); e.preventDefault(); }
      if (e.key === "ArrowDown")  { it.y += step; saveLayouts(); redrawAll(); selectItem(it.id); e.preventDefault(); }
    }
  });
}
