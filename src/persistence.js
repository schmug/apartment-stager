// localStorage I/O for layouts and background prefs.
// Keys are scoped per-apartment so different units can coexist.

import { state } from "./state.js";

function layoutsKey() {
  const id = state.apartment?.id || "default";
  return `apartment-stager:${id}:layouts:v1`;
}
function bgKey() {
  const id = state.apartment?.id || "default";
  return `apartment-stager:${id}:bg:v1`;
}

export function saveLayouts() {
  try {
    localStorage.setItem(
      layoutsKey(),
      JSON.stringify({ layouts: state.layouts, currentLayout: state.currentLayout })
    );
  } catch (e) {
    console.warn("save layouts failed", e);
  }
}

export function loadLayouts() {
  try {
    const raw = localStorage.getItem(layoutsKey());
    if (!raw) return false;
    const obj = JSON.parse(raw);
    state.layouts = obj.layouts || {};
    state.currentLayout = obj.currentLayout || Object.keys(state.layouts)[0] || null;
    return true;
  } catch (e) {
    console.warn("load layouts failed", e);
    return false;
  }
}

export function saveBgPrefs() {
  try {
    localStorage.setItem(bgKey(), JSON.stringify({
      crop: state.crop,
      bgVisible: state.bgVisible,
      bgOpacity: state.bgOpacity,
      loupeMag: state.loupeMag,
      loupeEnabled: state.loupeEnabled,
    }));
  } catch (e) {}
}

export function loadBgPrefs() {
  try {
    const raw = localStorage.getItem(bgKey());
    if (!raw) return;
    const o = JSON.parse(raw);
    if (o.crop) state.crop = o.crop;
    if (typeof o.bgVisible === "boolean") state.bgVisible = o.bgVisible;
    if (typeof o.bgOpacity === "number") state.bgOpacity = o.bgOpacity;
    if (typeof o.loupeMag === "number") state.loupeMag = o.loupeMag;
    if (typeof o.loupeEnabled === "boolean") state.loupeEnabled = o.loupeEnabled;
  } catch (e) {}
}
