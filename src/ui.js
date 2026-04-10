// Tiny DOM helpers + modal + status bar.
// Kept dependency-free so any module can import it.

export const $ = (sel) => document.querySelector(sel);
export const $$ = (sel) => [...document.querySelectorAll(sel)];

export function escapeHtml(s) {
  return (s || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

export function setStatus(msg, ms = 2200) {
  const el = $("#footStatus");
  if (!el) return;
  el.textContent = msg;
  if (ms) {
    setTimeout(() => {
      if (el.textContent === msg) el.textContent = "Ready";
    }, ms);
  }
}

export function showModal(html) {
  $("#modalContent").innerHTML = html;
  $("#modalBg").classList.add("show");
}

export function hideModal() {
  $("#modalBg").classList.remove("show");
}

// Wire modal close on backdrop click. Called once at boot.
export function initModal() {
  $("#modalBg").addEventListener("click", (e) => {
    if (e.target.id === "modalBg") hideModal();
  });
  // Expose hideModal for inline onclick handlers in modal HTML.
  window.hideModal = hideModal;
}
