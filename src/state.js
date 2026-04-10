// Global mutable state. Imported by every module that needs to read/write it.
// Persistence is handled in persistence.js; UI rendering reads from here.

export const state = {
  // Apartment data (loaded async at boot)
  apartment: null,            // parsed apartment.json
  floorplanImg: null,         // HTMLImageElement, null until loaded
  floorplanLoaded: false,
  floorplanNatural: { w: 0, h: 0 },

  // Layouts
  layouts: {},                // { name: layoutObj }
  currentLayout: null,        // string

  // Defaults / view
  pixelsPerFootBase: 30,
  bgVisible: true,
  bgOpacity: 0.55,
  zoom: 1,
  pan: { x: 80, y: 80 },

  // Tool / interaction
  tool: "select",             // "select" | "wall" | "calibrate" | "crop"
  selectedId: null,

  // Calibration in-progress
  calibStep: 0,
  calibA: null,
  calibB: null,

  // Wall in-progress
  wallStart: null,

  // Crop
  crop: null,                 // { x, y, w, h } in image-natural pixels, or null
  cropDrag: null,             // { start, curr } in stage pixels while dragging

  // Loupe
  loupeEnabled: true,
  loupeMag: 6,
};

export function newLayoutObj(name = "Layout 1") {
  return {
    name,
    walls: [],                // { id, x1, y1, x2, y2 } in feet (world coords)
    items: [],                // { id, name, w, d, x, y, rot, color, label } w/d in feet, x/y in pixels
    pixelsPerFoot: state.pixelsPerFootBase,
    calibrated: false,
    notes: "",
  };
}

export function curLayout() {
  return state.layouts[state.currentLayout];
}

export function ppf() {
  return curLayout()?.pixelsPerFoot || state.pixelsPerFootBase;
}

let _id = 1;
export function uid() {
  return "i" + _id++ + "_" + Math.floor(Math.random() * 9999);
}
