import { useInsertionEffect } from 'react';
import { readBrainCache } from '@tapestry/brainHome';

/**
 * Which look a page wears (story tapestry-explorer-finish #6, ADR tapestry-explorer-finish/0004 Decisions 1 and 2; story
 * brain-home #2, ADR brain-home/0001 Decision 3).
 *
 * A skin is a value of data-skin on <html>, so that a menu, a dialog or a message drawn outside the page's own root wears
 * it as well. '2' is Linen (linen.css). No attribute is the look every other page has.
 *
 * skinFor is the whole choice: the Explorer and the sign-in page wear Linen on every install, and a brain's own pages
 * wear it where the install is a brain. To let a person choose, give it that answer too and change it here.
 */
export const LINEN = '2';

const LINEN_PAGES = /^\/(?:explorer(?:\/|$)|sign-in\/?$)/i; // the router ignores case too

const BRAIN_PAGES = /^\/(?:(?:connect|advanced|settings)\/?)?$/i;

export const skinFor = (pathname, onBrain = false) => (
  LINEN_PAGES.test(pathname) || (onBrain && BRAIN_PAGES.test(pathname)) ? LINEN : null
);

function wear(skin) {
  const root = document.documentElement;
  if (skin === null) root.removeAttribute('data-skin');
  else root.setAttribute('data-skin', skin);
}

/**
 * Keeps <html> in the page's skin while the page stands, and takes it off when the page goes. A page that is a brain's on
 * some installs says whether it is one here, and says so again when that changes.
 */
export function usePageSkin(onBrain = false) {
  // Before the page is painted, and before any layout effect measures it. The address is the new page's by now.
  useInsertionEffect(() => {
    wear(skinFor(window.location.pathname, onBrain));
    return () => wear(null);
  }, [onBrain]);
}

/** The answer this browser kept the last time the install said whether it is a brain. Storage throws where it is blocked. */
function keptAnswer() {
  try { return readBrainCache(window.localStorage, window.location.host) === true; } catch { return false; }
}

// The first page: App.jsx imports each page that calls usePageSkin, so this runs before React draws anything.
if (typeof document !== 'undefined' && typeof window !== 'undefined' && window.location) wear(skinFor(window.location.pathname, keptAnswer()));
