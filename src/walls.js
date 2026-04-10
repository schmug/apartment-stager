// Wall drawing tool. Walls are stored in feet (world coords / ppf).

import { state, curLayout, ppf, uid } from "./state.js";
import { saveLayouts } from "./persistence.js";
import { redrawAll } from "./canvas.js";
import { setStatus } from "./ui.js";

export function handleWallClick(worldPt) {
  const f = ppf();
  const ft = { x: worldPt.x / f, y: worldPt.y / f };
  if (!state.wallStart) {
    state.wallStart = ft;
    setStatus("Click second point of wall (Esc to cancel)");
  } else {
    const L = curLayout();
    L.walls.push({
      id: uid(),
      x1: state.wallStart.x,
      y1: state.wallStart.y,
      x2: ft.x,
      y2: ft.y,
    });
    state.wallStart = null;
    saveLayouts();
    redrawAll();
  }
}
