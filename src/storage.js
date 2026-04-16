// IndexedDB wrapper for persisting uploaded floorplan images.
// Single-floorplan mode: at most one record in the store at a time.

const DB_NAME = "apartment-stager";
const DB_VERSION = 1;
const STORE = "floorplans";

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Save a floorplan record. Clears the store first (single-floorplan mode).
 * @param {string} id - UUID
 * @param {Blob} blob - image data (JPG or PNG)
 * @param {number} width - natural image width in px
 * @param {number} height - natural image height in px
 * @param {object} metadata - { name, sqft, rooms[], notes }
 */
export async function saveFloorplan(id, blob, width, height, metadata) {
  const db = await openDB();
  const tx = db.transaction(STORE, "readwrite");
  const store = tx.objectStore(STORE);
  store.clear();
  store.put({
    id,
    blob,
    mimeType: blob.type || "image/png",
    width,
    height,
    metadata,
    createdAt: new Date().toISOString(),
  });
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

/** Returns the stored floorplan record, or null. */
export async function getFloorplan() {
  const db = await openDB();
  const tx = db.transaction(STORE, "readonly");
  const store = tx.objectStore(STORE);
  return new Promise((resolve, reject) => {
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      db.close();
      resolve(cursor ? cursor.value : null);
    };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

/** Delete all floorplan records (single-floorplan mode = clear store). */
export async function deleteFloorplan() {
  const db = await openDB();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).clear();
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

/** Update metadata fields on the stored record (partial merge). */
export async function updateMetadata(id, updates) {
  const db = await openDB();
  const tx = db.transaction(STORE, "readwrite");
  const store = tx.objectStore(STORE);
  return new Promise((resolve, reject) => {
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const record = getReq.result;
      if (!record) { db.close(); resolve(); return; }
      record.metadata = { ...record.metadata, ...updates };
      store.put(record);
    };
    getReq.onerror = () => { db.close(); reject(getReq.error); };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
