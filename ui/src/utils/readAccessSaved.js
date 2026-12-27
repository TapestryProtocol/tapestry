/**
 * Says to the rest of the page that a choice of who may read this brain was saved (ADR security-auth-exposure/0015).
 * Two components show that setting, the notice of an upgrade and the control in Settings, and they share no parent but
 * the root. A save in one calls sayReadAccessSaved(), and the other hears it. It carries no value: the server has it.
 */
const listeners = new Set();

export function sayReadAccessSaved() {
  for (const listener of [...listeners]) listener();
}

/** Calls `listener` after each save on this page. Answers the function that stops it. */
export function onReadAccessSaved(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
