/**
 * Single-open floating surface coordinator for the Explorer (story
 * tapestry-explorer-finish/4; ADR tapestry-explorer-finish/0003 Decision 3;
 * design guide B35: "One floating thing is open at a time.").
 *
 * Pure JS pub/sub so Explorer components in the browser and in jsxRender unit
 * tests stay coordinated without touching `document.documentElement`.
 * Pure CJS with zero Node/DOM dependencies at import.
 */

'use strict';

const listeners = new Set();

function announceFloatingOpen(id) {
  const snapshot = [...listeners];
  for (const entry of snapshot) {
    if (entry.id !== id) {
      entry.close(id);
    }
  }
}

function onOtherFloatingOpen(id, close) {
  const entry = { id, close };
  listeners.add(entry);
  return () => {
    listeners.delete(entry);
  };
}

function resetFloatingListeners() {
  listeners.clear();
}

module.exports = {
  announceFloatingOpen,
  onOtherFloatingOpen,
  resetFloatingListeners,
};
