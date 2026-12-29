import { useInsertionEffect } from 'react';

/**
 * Which look a page wears (story tapestry-explorer-finish #6, ADR tapestry-explorer-finish/0004 Decisions 1 and 2).
 *
 * A skin is a value of data-skin on <html>, so that a menu, a dialog or a message drawn outside the page's own root wears
 * it as well. '2' is Linen (linen.css). No attribute is the look every other page has.
 *
 * skinFor is the whole choice. It takes the address alone today, so every instance shows the Explorer in Linen. To give
 * Linen to some instances, or to let a person choose, give it that answer too and change it here.
 */
export const LINEN = '2';

const LINEN_PAGES = /^\/(?:explorer(?:\/|$)|sign-in\/?$)/i; // the router ignores case too

export const skinFor = (pathname) => (LINEN_PAGES.test(pathname) ? LINEN : null);

function wear(skin) {
  const root = document.documentElement;
  if (skin === null) root.removeAttribute('data-skin');
  else root.setAttribute('data-skin', skin);
}

/** Keeps <html> in the page's skin while the page stands, and takes it off when the page goes. */
export function usePageSkin() {
  // Before the page is painted, and before any layout effect measures it. The address is the new page's by now.
  useInsertionEffect(() => {
    wear(skinFor(window.location.pathname));
    return () => wear(null);
  }, []);
}

// The first page: App.jsx imports both pages that call usePageSkin, so this runs before React draws anything.
if (typeof document !== 'undefined' && typeof window !== 'undefined' && window.location) wear(skinFor(window.location.pathname));
