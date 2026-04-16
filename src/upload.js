// Upload flow: drag-and-drop / file picker for floorplan images and PDFs.
// Processes the file, collects metadata, saves to IndexedDB, and populates state.

import { state } from "./state.js";
import { saveFloorplan, updateMetadata } from "./storage.js";
import { showModal, hideModal, escapeHtml, setStatus, $ } from "./ui.js";

let _currentBlobUrl = null;

/** Show the upload overlay and dim the rest of the app. */
export function showUploadOverlay() {
  const el = $("#uploadOverlay");
  if (el) el.style.display = "";
  document.querySelector(".app")?.classList.add("no-floorplan");
}

/** Hide the upload overlay and restore the app. */
export function hideUploadOverlay() {
  const el = $("#uploadOverlay");
  if (el) el.style.display = "none";
  document.querySelector(".app")?.classList.remove("no-floorplan");
}

/**
 * Process an uploaded file into an image blob + dimensions.
 * Routes JPG/PNG through processImage, PDF through processPdf.
 * @returns {{ blob: Blob, width: number, height: number }}
 */
export async function processFile(file) {
  if (file.type === "application/pdf") {
    if (typeof pdfjsLib === "undefined") {
      throw new Error("PDF support failed to load. Please upload a JPG or PNG instead.");
    }
    return processPdf(file);
  }
  if (file.type.startsWith("image/")) {
    return processImage(file);
  }
  throw new Error("Unsupported file type. Please upload a JPG, PNG, or PDF.");
}

async function processImage(file) {
  const blob = file;
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ blob, width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image. Is the file a valid JPG or PNG?"));
    };
    img.src = url;
  });
}

async function processPdf(file) {
  const buf = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: buf }).promise;
  const page = await doc.getPage(1);
  const scale = 2;
  const vp = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = vp.width;
  canvas.height = vp.height;
  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
  return { blob, width: vp.width, height: vp.height };
}

/**
 * Show the metadata form modal. Returns a Promise that resolves with the metadata object.
 * All user values are escaped before insertion into the template.
 * @param {{ name?: string, sqft?: number, rooms?: string[], notes?: string }} defaults
 */
export function showMetadataForm(defaults = {}) {
  const roomsStr = (defaults.rooms || []).join(", ");
  return new Promise((resolve) => {
    showModal(`
      <h2>Floor Plan Details</h2>
      <p class="notes">Add some info about this apartment. You can edit this later.</p>
      <div style="display:flex;flex-direction:column;gap:8px;max-width:420px">
        <label>Name <span class="muted">(required)</span>
          <input id="metaName" type="text" value="${escapeHtml(defaults.name || "")}" placeholder="e.g. My Apartment" style="width:100%">
        </label>
        <label>Square footage
          <input id="metaSqft" type="number" value="${defaults.sqft || ""}" placeholder="e.g. 1047" style="width:100%">
        </label>
        <label>Rooms <span class="muted">(comma-separated)</span>
          <input id="metaRooms" type="text" value="${escapeHtml(roomsStr)}" placeholder="e.g. Living room, Primary bedroom, Guest bedroom" style="width:100%">
        </label>
        <label>Notes
          <textarea id="metaNotes" rows="2" placeholder="Any notes about the apartment" style="width:100%">${escapeHtml(defaults.notes || "")}</textarea>
        </label>
      </div>
      <div class="btn-row" style="margin-top:12px">
        <button id="metaSave">Save</button>
      </div>
    `);
    $("#metaSave").onclick = () => {
      const name = $("#metaName").value.trim() || "My Apartment";
      const sqft = parseInt($("#metaSqft").value, 10) || null;
      const roomsRaw = $("#metaRooms").value.trim();
      const rooms = roomsRaw ? roomsRaw.split(",").map((r) => r.trim()).filter(Boolean) : [];
      const notes = $("#metaNotes").value.trim() || "";
      hideModal();
      resolve({ name, sqft, rooms, notes });
    };
  });
}

/**
 * Bridge an IndexedDB record into state.apartment so the rest of the app works unchanged.
 */
export function populateStateFromRecord(record) {
  if (_currentBlobUrl) URL.revokeObjectURL(_currentBlobUrl);
  _currentBlobUrl = URL.createObjectURL(record.blob);
  const m = record.metadata || {};
  state.apartment = {
    id: record.id,
    name: m.name || "My Apartment",
    sqft: m.sqft || null,
    beds: null,
    baths: null,
    building: null,
    address: null,
    floorplan: { src: _currentBlobUrl, width: record.width, height: record.height },
    rooms: (m.rooms || []).map((name) => ({ name })),
    notes: m.notes ? [m.notes] : [],
    __floorplanSrc: _currentBlobUrl,
  };
  document.title = `${state.apartment.name} \u2014 Apartment Stager`;
  updateAptUI();
}

/** Update the left sidebar apartment info from state.apartment. */
export function updateAptUI() {
  const apt = state.apartment;
  if (!apt) return;
  const title = $("#aptTitle");
  if (title) title.textContent = `${apt.name} \u00b7 Stager`;
  const notes = $("#aptNotes");
  if (!notes) return;

  // Build info lines using textContent/DOM methods for safety
  notes.textContent = "";
  const line1 = document.createElement("b");
  line1.textContent = apt.name;
  notes.appendChild(line1);

  if (apt.sqft) {
    notes.appendChild(document.createTextNode(` \u00b7 ${apt.sqft} sq ft`));
  }
  if (apt.beds || apt.baths) {
    notes.appendChild(document.createTextNode(` \u00b7 ${apt.beds || "?"} bed / ${apt.baths || "?"} bath`));
  }

  const rooms = (apt.rooms || []).map((r) => {
    if (r.wFt && r.dFt) return `${r.name} ${r.wFt}'\u00d7${r.dFt}'`;
    return r.name;
  }).join(" \u00b7 ");
  if (rooms) {
    notes.appendChild(document.createElement("br"));
    notes.appendChild(document.createTextNode(rooms));
  }

  const noteStrs = (apt.notes || []).filter(Boolean);
  if (noteStrs.length) {
    notes.appendChild(document.createElement("br"));
    const span = document.createElement("span");
    span.className = "muted";
    span.textContent = noteStrs.join(" \u00b7 ");
    notes.appendChild(span);
  }
}

/**
 * Full upload + metadata + save flow.
 * Returns the saved IndexedDB record's metadata for the caller.
 */
export async function runUploadFlow(file) {
  setStatus("Processing file\u2026");
  const { blob, width, height } = await processFile(file);
  // Default name from filename without extension
  const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " ");
  const metadata = await showMetadataForm({ name: baseName });
  const id = crypto.randomUUID();
  await saveFloorplan(id, blob, width, height, metadata);
  populateStateFromRecord({ id, blob, width, height, metadata });
  setStatus("Floor plan loaded");
  return { id, metadata };
}

/** Handle the "Edit Info" button: re-open form, save updates. */
export async function editMetadata() {
  const apt = state.apartment;
  if (!apt) return;
  const rooms = (apt.rooms || []).map((r) => r.name);
  const notes = (apt.notes || []).join("\n");
  const metadata = await showMetadataForm({
    name: apt.name,
    sqft: apt.sqft,
    rooms,
    notes,
  });
  await updateMetadata(apt.id, metadata);
  apt.name = metadata.name;
  apt.sqft = metadata.sqft;
  apt.rooms = (metadata.rooms || []).map((name) => ({ name }));
  apt.notes = metadata.notes ? [metadata.notes] : [];
  document.title = `${apt.name} \u2014 Apartment Stager`;
  updateAptUI();
  setStatus("Info updated");
}
