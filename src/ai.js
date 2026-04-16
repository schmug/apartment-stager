// "AI Suggestions" feature: build a structured prompt describing the current
// layout and copy it to clipboard for pasting into Claude / ChatGPT.

import { state, curLayout, ppf } from "./state.js";
import { showModal, hideModal, escapeHtml, setStatus, $ } from "./ui.js";

export function openAiPrompt() {
  const L = curLayout();
  if (!L) return;
  const f = ppf();
  const apt = state.apartment;

  const items = L.items.map((it) => {
    return `- ${it.name}${it.label ? ` (${it.label})` : ""}: ${it.w.toFixed(1)}'×${it.d.toFixed(1)}', position (${(it.x / f).toFixed(1)}', ${(it.y / f).toFixed(1)}'), rotation ${it.rot.toFixed(0)}°`;
  }).join("\n");

  const walls = L.walls.map((w) => {
    return `- (${w.x1.toFixed(1)}',${w.y1.toFixed(1)}') → (${w.x2.toFixed(1)}',${w.y2.toFixed(1)}'), length ${Math.hypot(w.x2 - w.x1, w.y2 - w.y1).toFixed(1)}'`;
  }).join("\n");

  const rooms = (apt?.rooms || []).map((r) => {
    if (r.wFt && r.dFt) return `- ${r.name}: ${r.wFt}'×${r.dFt}'`;
    return `- ${r.name}`;
  }).join("\n");

  const notes = (apt?.notes || []).map((n) => `- ${n}`).join("\n");

  // Build apartment header, omitting fields that are null/missing
  let aptLine = `- Unit: ${apt?.name || "(unknown)"}`;
  if (apt?.sqft) aptLine += `, ${apt.sqft} sq ft`;
  if (apt?.beds || apt?.baths) aptLine += `, ${apt?.beds || "?"} bed / ${apt?.baths || "?"} bath`;

  let buildingLine = "";
  if (apt?.building || apt?.address) {
    buildingLine = `\n- Building: ${apt?.building || ""} ${apt?.address ? "(" + apt.address + ")" : ""}`;
  }

  const sparse = !apt?.sqft && !apt?.beds && !apt?.baths && (apt?.rooms || []).length === 0;

  const prompt = `I'm staging my new apartment and I'd like layout suggestions.

# Apartment
${aptLine}${buildingLine}

## Rooms
${rooms || "(none)"}

## Notes
${notes || "(none)"}${sparse ? "\n\n_Note: Limited apartment details provided. Use placed furniture positions and wall measurements as the primary spatial reference._" : ""}

# Current Layout: "${L.name}"
Calibration: ${L.calibrated ? `${f.toFixed(2)} px/ft (calibrated)` : "default 30 px/ft (NOT calibrated)"}

## Walls drawn (in feet, world coords)
${walls || "(none drawn — using only the floor plan background)"}

## Furniture placed
${items || "(none yet)"}

# What I'd like
1. Suggest improvements to flow, function, and visual balance for this layout.
2. Recommend any pieces I'm missing for this size apartment.
3. Suggest 2–3 alternate arrangements I could try.
4. Call out anything that seems too cramped.
5. Recommend rug sizes for living room and bedrooms.

Be concrete with feet/inches. Assume normal clearances (3' walking paths, 30" between dining chair and wall, 24" on each side of bed).`;

  showModal(`
    <h2>AI Suggestions Prompt</h2>
    <p class="notes">Copy this and paste into Claude (claude.ai) or any chatbot. It captures your current layout, dimensions, and apartment notes.</p>
    <textarea id="aiText" style="width:520px;max-width:80vw">${escapeHtml(prompt)}</textarea>
    <div class="btn-row" style="margin-top:10px">
      <button id="aiCopy">Copy to clipboard</button>
      <button id="aiOpen">Open Claude.ai</button>
      <button onclick="hideModal()">Close</button>
    </div>
  `);
  $("#aiCopy").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("#aiText").value);
      setStatus("Copied to clipboard");
    } catch (e) {
      $("#aiText").select();
      document.execCommand("copy");
      setStatus("Copied");
    }
  };
  $("#aiOpen").onclick = () => window.open("https://claude.ai/new", "_blank");
}
