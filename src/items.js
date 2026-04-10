// Furniture item operations: add, delete, duplicate.
// Library list rendering also lives here since it's tightly coupled.

import { state, curLayout, ppf, uid } from "./state.js";
import { saveLayouts } from "./persistence.js";
import { LIBRARY, COLOR_PALETTE } from "./library-data.js";
import { stage, stageToWorld, redrawAll } from "./canvas.js";
import { setStatus, $ } from "./ui.js";

let _selectCallback = null;
export function setSelectCallback(fn) { _selectCallback = fn; }
function selectAfter(id) { if (_selectCallback) _selectCallback(id); }

export function addItemFromLib(libItem) {
  const L = curLayout();
  if (!L) return;
  const center = stageToWorld({ x: stage.width() / 2, y: stage.height() / 2 });
  const item = {
    id: uid(),
    name: libItem.name,
    w: libItem.w,
    d: libItem.d,
    x: center.x - (libItem.w * ppf()) / 2,
    y: center.y - (libItem.d * ppf()) / 2,
    rot: 0,
    color: libItem.color,
    label: "",
  };
  L.items.push(item);
  saveLayouts();
  redrawAll();
  selectAfter(item.id);
  setStatus(`Added: ${libItem.name}`);
}

export function deleteItem(id) {
  const L = curLayout();
  if (!L) return;
  L.items = L.items.filter((i) => i.id !== id);
  if (state.selectedId === id) state.selectedId = null;
  saveLayouts();
  redrawAll();
  selectAfter(null);
}

export function duplicateItem(id) {
  const L = curLayout();
  if (!L) return;
  const it = L.items.find((i) => i.id === id);
  if (!it) return;
  const copy = { ...it, id: uid(), x: it.x + 16, y: it.y + 16 };
  L.items.push(copy);
  saveLayouts();
  redrawAll();
  selectAfter(copy.id);
}

export function renderLibrary() {
  const host = $("#library");
  const groups = {};
  LIBRARY.forEach((item) => {
    (groups[item.cat] ||= []).push(item);
  });
  host.innerHTML = "";
  Object.entries(groups).forEach(([cat, items]) => {
    const det = document.createElement("details");
    det.open = cat === "Living";
    det.innerHTML = `<summary>${cat}</summary>`;
    const wrap = document.createElement("div");
    wrap.className = "lib-group";
    items.forEach((it) => {
      const el = document.createElement("div");
      el.className = "lib-item";
      el.innerHTML = `<span><span class="swatch" style="background:${it.color}"></span>${it.name}</span><span class="dim">${it.w}×${it.d}</span>`;
      el.addEventListener("click", () => addItemFromLib(it));
      wrap.appendChild(el);
    });
    det.appendChild(wrap);
    host.appendChild(det);
  });
}

export function wireCustomFurniture() {
  $("#addCustom").onclick = () => {
    const name = $("#customName").value.trim();
    const w = parseFloat($("#customW").value);
    const d = parseFloat($("#customD").value);
    if (!name || isNaN(w) || isNaN(d) || w <= 0 || d <= 0) {
      alert("Enter name, width, and depth (in feet)");
      return;
    }
    addItemFromLib({
      name, w, d,
      color: COLOR_PALETTE[Math.floor(Math.random() * COLOR_PALETTE.length)],
    });
    $("#customName").value = "";
    $("#customW").value = "";
    $("#customD").value = "";
  };
}
