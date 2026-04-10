// Right-sidebar selection panel + select/clear helpers.

import { state, curLayout } from "./state.js";
import { saveLayouts } from "./persistence.js";
import { COLOR_PALETTE } from "./library-data.js";
import { drawItems, transformer, itemLayer, overlayLayer } from "./canvas.js";
import { duplicateItem, deleteItem } from "./items.js";
import { $, escapeHtml } from "./ui.js";

export function selectItem(id) {
  state.selectedId = id;
  drawItems();
  renderSelectionPanel();
}

export function clearSelection() {
  state.selectedId = null;
  transformer.nodes([]);
  itemLayer.batchDraw();
  overlayLayer.batchDraw();
  renderSelectionPanel();
}

export function renderSelectionPanel() {
  const host = $("#selPanel");
  const L = curLayout();
  if (!state.selectedId || !L) {
    host.innerHTML = `<div class="muted" style="font-size:11px">Nothing selected. Click an item on the canvas.</div>`;
    return;
  }
  const it = L.items.find((i) => i.id === state.selectedId);
  if (!it) { clearSelection(); return; }

  host.innerHTML = `
    <div class="row"><label>Name</label><input id="selName" value="${escapeHtml(it.name)}"/></div>
    <div class="row"><label>Label</label><input id="selLabel" value="${escapeHtml(it.label || "")}" placeholder="optional note"/></div>
    <div class="row"><label>Width ft</label><input id="selW" type="number" step="0.1" value="${it.w.toFixed(2)}"/></div>
    <div class="row"><label>Depth ft</label><input id="selD" type="number" step="0.1" value="${it.d.toFixed(2)}"/></div>
    <div class="row"><label>Rotation</label><input id="selR" type="number" step="1" value="${it.rot.toFixed(0)}"/></div>
    <div class="row"><label>Color</label>
      <div class="swatches" id="selSwatches">
        ${COLOR_PALETTE.map((c) => `<button data-c="${c}" style="background:${c}" class="${c === it.color ? "sel" : ""}"></button>`).join("")}
      </div>
    </div>
    <div class="btn-row" style="margin-top:6px">
      <button id="rotL">⟲ -15°</button>
      <button id="rot90">↻ 90°</button>
      <button id="rotR">⟳ +15°</button>
    </div>
    <div class="btn-row" style="margin-top:6px">
      <button id="dupSel">Duplicate</button>
      <button id="delSel" class="danger">Delete</button>
    </div>
  `;

  const upd = () => { saveLayouts(); drawItems(); selectItem(it.id); };
  $("#selName").oninput = (e) => { it.name = e.target.value; upd(); };
  $("#selLabel").oninput = (e) => { it.label = e.target.value; upd(); };
  $("#selW").oninput = (e) => { it.w = +e.target.value || it.w; upd(); };
  $("#selD").oninput = (e) => { it.d = +e.target.value || it.d; upd(); };
  $("#selR").oninput = (e) => { it.rot = +e.target.value || 0; upd(); };
  $("#selSwatches").querySelectorAll("button").forEach((b) => {
    b.onclick = () => { it.color = b.dataset.c; upd(); };
  });
  $("#rotL").onclick = () => { it.rot = (it.rot - 15) % 360; upd(); };
  $("#rotR").onclick = () => { it.rot = (it.rot + 15) % 360; upd(); };
  $("#rot90").onclick = () => { it.rot = (it.rot + 90) % 360; upd(); };
  $("#dupSel").onclick = () => duplicateItem(it.id);
  $("#delSel").onclick = () => deleteItem(it.id);
}
