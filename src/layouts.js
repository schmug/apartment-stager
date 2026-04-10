// Layout management UI: list, switch, new, duplicate, rename, delete.

import { state, newLayoutObj, curLayout } from "./state.js";
import { saveLayouts } from "./persistence.js";
import { redrawAll } from "./canvas.js";
import { renderSelectionPanel } from "./selection.js";
import { $, escapeHtml } from "./ui.js";

export function renderLayoutList() {
  const host = $("#layoutList");
  host.innerHTML = "";
  Object.keys(state.layouts).forEach((name) => {
    const div = document.createElement("div");
    div.className = "layout-item" + (name === state.currentLayout ? " active" : "");
    div.innerHTML = `<span class="name">${escapeHtml(name)}</span><span class="tag">${state.layouts[name].items.length} items</span>`;
    div.querySelector(".name").onclick = () => switchLayout(name);
    host.appendChild(div);
  });
}

export function switchLayout(name) {
  if (!state.layouts[name]) return;
  state.currentLayout = name;
  state.selectedId = null;
  saveLayouts();
  renderLayoutList();
  redrawAll();
  renderSelectionPanel();
}

export function newLayout(name) {
  name = name || prompt("Layout name?", `Layout ${Object.keys(state.layouts).length + 1}`);
  if (!name) return;
  if (state.layouts[name]) { alert("That name exists"); return; }
  state.layouts[name] = newLayoutObj(name);
  state.currentLayout = name;
  saveLayouts();
  renderLayoutList();
  redrawAll();
}

export function dupLayout() {
  const L = curLayout();
  if (!L) return;
  const name = prompt("New layout name?", L.name + " copy");
  if (!name || state.layouts[name]) return;
  state.layouts[name] = JSON.parse(JSON.stringify(L));
  state.layouts[name].name = name;
  state.currentLayout = name;
  saveLayouts();
  renderLayoutList();
  redrawAll();
}

export function renameLayout() {
  const L = curLayout();
  if (!L) return;
  const name = prompt("Rename to?", L.name);
  if (!name || name === L.name || state.layouts[name]) return;
  state.layouts[name] = L;
  state.layouts[name].name = name;
  delete state.layouts[L.name];
  state.currentLayout = name;
  saveLayouts();
  renderLayoutList();
}

export function deleteLayout() {
  const L = curLayout();
  if (!L) return;
  if (!confirm(`Delete layout "${L.name}"?`)) return;
  delete state.layouts[L.name];
  state.currentLayout = Object.keys(state.layouts)[0] || null;
  if (!state.currentLayout) newLayout("Layout 1");
  saveLayouts();
  renderLayoutList();
  redrawAll();
}

export function exportJson() {
  const data = JSON.stringify({
    layouts: state.layouts,
    currentLayout: state.currentLayout,
    apartment: state.apartment?.id,
    version: 1,
  }, null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${state.apartment?.id || "layouts"}-${Date.now()}.json`;
  a.click();
}

export function importJson(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const obj = JSON.parse(r.result);
      if (!obj.layouts) throw new Error("invalid file");
      if (!confirm("Replace current layouts with imported file?")) return;
      state.layouts = obj.layouts;
      state.currentLayout = obj.currentLayout || Object.keys(state.layouts)[0];
      saveLayouts();
      renderLayoutList();
      redrawAll();
    } catch (err) {
      alert("Import failed: " + err.message);
    }
  };
  r.readAsText(file);
}
