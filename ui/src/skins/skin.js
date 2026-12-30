import { useInsertionEffect } from 'react';
import { keepServedAnswer, readBrainCache } from '@tapestry/brainHome';
import { DEFAULT_CHOICE, normalizeLook, readLook, skinForLook } from '@tapestry/look';

/**
 * Which look a page wears (story tapestry-explorer-finish #6, ADR tapestry-explorer-finish/0004 Decisions 1 and 2; story
 * brain-home #2, ADR brain-home/0001 Decision 3; story brain-home #4, ADR brain-home/0002).
 *
 * A skin is a value of data-skin on <html>, so that a menu, a dialog or a message drawn outside the page's own root wears
 * it as well. '2' is Linen (linen.css); '1' is Kilim (kilim.css). No attribute is the look every other page has.
 *
 * skinFor is the whole choice: the Explorer and the sign-in page wear the chosen look on every install, and a brain's own
 * pages wear it where the install is a brain. This module is the only code that sets or removes data-skin.
 */
export const LINEN = '2';
export const KILIM = '1';

const LINEN_PAGES = /^\/(?:explorer(?:\/|$)|sign-in\/?$)/i; // the router ignores case too

const BRAIN_PAGES = /^\/(?:(?:connect|advanced|settings)\/?)?$/i;

export const skinFor = (pathname, onBrain = false, look = DEFAULT_CHOICE) => (
  LINEN_PAGES.test(pathname) || (onBrain && BRAIN_PAGES.test(pathname)) ? skinForLook(look) : null
);

function browserStorage() {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; }
}

function browserCookie() {
  try { return typeof document !== 'undefined' ? document.cookie : ''; } catch { return ''; }
}

/** Reads the active look from this site's storage, else the tapestry_look cookie, else Linen. Never throws. */
export function readBrowserLook() {
  return readLook(browserStorage(), browserCookie());
}

function wear(skin) {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const root = document.documentElement;
  if (skin === null) root.removeAttribute('data-skin');
  else root.setAttribute('data-skin', skin);
}

let currentLook = DEFAULT_CHOICE;
const activePages = [];

/**
 * Updates the active look and immediately re-wears on whichever skinned page is currently mounted, with no reload.
 * Leaves data-skin untouched when no page wearing a skin is mounted.
 */
export function applyLook(look) {
  currentLook = normalizeLook(look);
  if (typeof window === 'undefined' || !window.location) return;
  if (activePages.length > 0) {
    const top = activePages[activePages.length - 1];
    wear(skinFor(window.location.pathname, top.onBrain, currentLook));
  }
}

/**
 * Keeps <html> in the page's skin while the page stands, and takes it off when the page goes. A page that is a brain's on
 * some installs says whether it is one here, and says so again when that changes.
 */
export function usePageSkin(onBrain = false) {
  // Before the page is painted, and before any layout effect measures it. The address is the new page's by now.
  useInsertionEffect(() => {
    const entry = { onBrain };
    activePages.push(entry);
    wear(skinFor(window.location.pathname, onBrain, currentLook));
    return () => {
      const idx = activePages.indexOf(entry);
      if (idx !== -1) activePages.splice(idx, 1);
      if (activePages.length > 0) {
        const top = activePages[activePages.length - 1];
        wear(skinFor(window.location.pathname, top.onBrain, currentLook));
      } else {
        wear(null);
      }
    };
  }, [onBrain]);
}

/** The answer this browser kept the last time the install said whether it is a brain. Storage throws where it is blocked. */
function keptAnswer() {
  try { return readBrainCache(window.localStorage, window.location.host) === true; } catch { return false; }
}

// The first page: App.jsx imports each page that calls usePageSkin, so this runs before React draws anything. What the
// server said with the page is kept first, so that this module and BrainModeContext both start from it.
if (typeof document !== 'undefined' && typeof window !== 'undefined' && window.location) {
  keepServedAnswer(document, browserStorage(), window.location.host);
  currentLook = readBrowserLook();
  wear(skinFor(window.location.pathname, keptAnswer(), currentLook));
}
