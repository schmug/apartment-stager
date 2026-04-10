// Konva stage + layers + draw functions.
// Coordinate model:
//   - Image-natural pixels are the world coordinate system.
//   - state.zoom and state.pan transform world -> stage (screen) coordinates.
//   - Furniture positions (item.x, item.y) are stored in WORLD pixels.
//   - Wall endpoints are stored in FEET (multiplied by ppf() at draw time).
//
// We use Konva.Stage assumes the global `Konva` is available (via CDN script tag).

import { state, curLayout, ppf, uid } from "./state.js";
import { saveLayouts } from "./persistence.js";
import { $ } from "./ui.js";

export const stage = new Konva.Stage({
  container: "canvasHost",
  width: window.innerWidth - 240 - 280,
  height: window.innerHeight - 48 - 28,
});

export const bgLayer = new Konva.Layer();
export const wallLayer = new Konva.Layer();
export const itemLayer = new Konva.Layer();
export const overlayLayer = new Konva.Layer();
stage.add(bgLayer, wallLayer, itemLayer, overlayLayer);

export const bgImage = new Konva.Image({
  x: 0, y: 0,
  opacity: state.bgOpacity,
  listening: false,
});
bgLayer.add(bgImage);

export const transformer = new Konva.Transformer({
  rotateEnabled: true,
  enabledAnchors: [
    "top-left", "top-right", "bottom-left", "bottom-right",
    "middle-left", "middle-right", "top-center", "bottom-center",
  ],
  rotationSnaps: Array.from({ length: 24 }, (_, i) => i * 15),
  anchorSize: 9,
  borderDash: [4, 3],
});
overlayLayer.add(transformer);

// Late-bound selection callback to avoid circular import. Set by selection.js at boot.
let onItemClick = null;
export function setItemClickHandler(fn) { onItemClick = fn; }

export function loadFloorplan() {
  if (!state.apartment) return;
  const fp = state.apartment.floorplan;
  state.floorplanNatural = { w: fp.width, h: fp.height };
  const img = new Image();
  state.floorplanImg = img;
  img.onload = () => {
    state.floorplanLoaded = true;
    bgImage.image(img);
    applyBgCrop();
    bgLayer.batchDraw();
    redrawAll();
  };
  // Resolve src relative to the apartment.json directory. The path lives in the app's URL space.
  img.src = state.apartment.__floorplanSrc || fp.src;
}

export function applyBgCrop() {
  const NAT = state.floorplanNatural;
  if (state.crop) {
    bgImage.x(state.crop.x);
    bgImage.y(state.crop.y);
    bgImage.crop({ x: state.crop.x, y: state.crop.y, width: state.crop.w, height: state.crop.h });
    bgImage.width(state.crop.w);
    bgImage.height(state.crop.h);
  } else {
    bgImage.x(0); bgImage.y(0);
    bgImage.crop({ x: 0, y: 0, width: NAT.w, height: NAT.h });
    bgImage.width(NAT.w);
    bgImage.height(NAT.h);
  }
}

export function applyView() {
  [bgLayer, wallLayer, itemLayer, overlayLayer].forEach((L) => {
    L.scale({ x: state.zoom, y: state.zoom });
    L.position({ x: state.pan.x, y: state.pan.y });
  });
  redrawAll();
}

export function stageToWorld(p) {
  return { x: (p.x - state.pan.x) / state.zoom, y: (p.y - state.pan.y) / state.zoom };
}

export function drawBackground() {
  bgImage.opacity(state.bgVisible ? state.bgOpacity : 0);
  bgLayer.batchDraw();
}

export function drawWalls() {
  wallLayer.destroyChildren();
  const L = curLayout();
  if (!L) return;
  const f = ppf();

  // Grid (every 1 ft, accent every 5 ft)
  const grid = new Konva.Group({ listening: false });
  const W = 60, H = 50; // grid extent in feet
  for (let i = 0; i <= W; i++) {
    grid.add(new Konva.Line({
      points: [i * f, 0, i * f, H * f],
      stroke: i % 5 === 0 ? "#1e2638" : "#161c29",
      strokeWidth: 1 / state.zoom,
    }));
  }
  for (let j = 0; j <= H; j++) {
    grid.add(new Konva.Line({
      points: [0, j * f, W * f, j * f],
      stroke: j % 5 === 0 ? "#1e2638" : "#161c29",
      strokeWidth: 1 / state.zoom,
    }));
  }
  wallLayer.add(grid);

  L.walls.forEach((w) => {
    wallLayer.add(new Konva.Line({
      points: [w.x1 * f, w.y1 * f, w.x2 * f, w.y2 * f],
      stroke: "#e6ecf5",
      strokeWidth: 4 / state.zoom,
      lineCap: "round",
      id: w.id,
    }));
    const len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    const mx = (w.x1 + w.x2) / 2 * f;
    const my = (w.y1 + w.y2) / 2 * f;
    wallLayer.add(new Konva.Text({
      x: mx + 4, y: my + 4,
      text: `${len.toFixed(1)}'`,
      fontSize: 11 / state.zoom,
      fill: "#8a96b1",
      listening: false,
    }));
  });
  wallLayer.batchDraw();
}

export function drawItems() {
  itemLayer.destroyChildren();
  const L = curLayout();
  if (!L) return;
  const f = ppf();

  L.items.forEach((it) => {
    const grp = new Konva.Group({
      x: it.x, y: it.y,
      rotation: it.rot,
      draggable: state.tool === "select",
      id: it.id,
      name: "item",
    });
    grp.add(new Konva.Rect({
      width: it.w * f, height: it.d * f,
      fill: it.color, opacity: 0.85,
      stroke: "#0a0e16",
      strokeWidth: 1 / state.zoom,
      cornerRadius: 2 / state.zoom,
    }));
    grp.add(new Konva.Text({
      width: it.w * f, height: it.d * f,
      text: (it.label || it.name) + `\n${it.w.toFixed(1)}×${it.d.toFixed(1)}`,
      fontSize: 11,
      fill: "white",
      align: "center",
      verticalAlign: "middle",
      padding: 2,
      listening: false,
    }));

    grp.on("dragmove", () => {
      it.x = grp.x(); it.y = grp.y();
      $("#footCursor").textContent = `${(grp.x() / f).toFixed(1)}', ${(grp.y() / f).toFixed(1)}'`;
    });
    grp.on("dragend", () => {
      it.x = grp.x(); it.y = grp.y();
      saveLayouts();
      if (onItemClick) onItemClick(it.id, "dragend");
    });
    grp.on("transformend", () => {
      const sx = grp.scaleX(), sy = grp.scaleY();
      it.w = Math.max(0.5, it.w * sx);
      it.d = Math.max(0.5, it.d * sy);
      it.rot = grp.rotation();
      it.x = grp.x(); it.y = grp.y();
      grp.scaleX(1); grp.scaleY(1);
      saveLayouts();
      redrawAll();
      if (onItemClick) onItemClick(it.id, "transformend");
    });
    grp.on("click tap", (e) => {
      if (state.tool !== "select") return;
      e.cancelBubble = true;
      if (onItemClick) onItemClick(it.id, "click");
    });

    itemLayer.add(grp);
  });

  if (state.selectedId) {
    const node = itemLayer.findOne("#" + state.selectedId);
    if (node) transformer.nodes([node]);
    else {
      transformer.nodes([]);
      state.selectedId = null;
    }
  } else {
    transformer.nodes([]);
  }

  itemLayer.batchDraw();
  overlayLayer.batchDraw();
}

export function redrawAll() {
  drawBackground();
  drawWalls();
  drawItems();
  $("#footCount").textContent = (curLayout()?.items?.length || 0);
  $("#footScale").textContent = curLayout()?.calibrated
    ? `${ppf().toFixed(2)} px/ft (calibrated)`
    : `not calibrated (default ${state.pixelsPerFootBase} px/ft)`;
}

export function fitStage() {
  stage.width(window.innerWidth - 240 - 280);
  stage.height(window.innerHeight - 48 - 28);
  applyView();
}
