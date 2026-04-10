// Two-click calibration: user clicks two points on the background that span a
// known real-world distance, then enters that distance in feet. We compute
// pixels-per-foot and store it on the current layout.

import { state, curLayout } from "./state.js";
import { saveLayouts } from "./persistence.js";
import { overlayLayer } from "./canvas.js";
import { setStatus } from "./ui.js";

export function drawCalibOverlay() {
  overlayLayer.find(".tempCalib").forEach((n) => n.destroy());
  if (state.calibA) {
    overlayLayer.add(new Konva.Circle({
      name: "tempCalib",
      x: state.calibA.x, y: state.calibA.y,
      radius: 5 / state.zoom,
      fill: "#5b8def",
    }));
  }
  if (state.calibB) {
    overlayLayer.add(new Konva.Circle({
      name: "tempCalib",
      x: state.calibB.x, y: state.calibB.y,
      radius: 5 / state.zoom,
      fill: "#5b8def",
    }));
    overlayLayer.add(new Konva.Line({
      name: "tempCalib",
      points: [state.calibA.x, state.calibA.y, state.calibB.x, state.calibB.y],
      stroke: "#5b8def",
      strokeWidth: 2 / state.zoom,
      dash: [5, 3],
    }));
  }
  overlayLayer.batchDraw();
}

// Returns true if calibration is complete (user can switch back to select).
export function handleCalibClick(worldPt) {
  if (state.calibStep === 0) {
    state.calibA = worldPt;
    state.calibStep = 1;
    setStatus("Click second point");
    drawCalibOverlay();
    return false;
  }
  state.calibB = worldPt;
  state.calibStep = 2;
  drawCalibOverlay();
  const pxDist = Math.hypot(
    state.calibB.x - state.calibA.x,
    state.calibB.y - state.calibA.y
  );
  const realFt = parseFloat(prompt(
    `That distance is ${pxDist.toFixed(1)} pixels. Enter the real-world length in feet (e.g. 16):`,
    "16"
  ));
  if (!isNaN(realFt) && realFt > 0) {
    const newPpf = pxDist / realFt;
    const L = curLayout();
    L.pixelsPerFoot = newPpf;
    L.calibrated = true;
    saveLayouts();
    setStatus(`Calibrated: ${newPpf.toFixed(2)} px/ft`);
  }
  state.calibStep = 0;
  state.calibA = state.calibB = null;
  return true;
}
