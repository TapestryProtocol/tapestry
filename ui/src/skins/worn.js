/**
 * Which skin <html> wears, for a drawing that has one shape in each (Loom.jsx). It only reads: skin.js alone puts a skin
 * on or takes it off. It stands apart from skin.js because loading that file dresses the page.
 */
const root = () => (typeof document === 'undefined' ? null : document.documentElement);

/** The skin now, or null. */
export const wornSkin = () => root()?.getAttribute?.('data-skin') ?? null;

/** Calls back each time the skin changes, before the browser paints the change. Returns the way to stop. */
export function onSkinChange(callback) {
  if (!root() || typeof MutationObserver === 'undefined') return () => {};
  const watch = new MutationObserver(callback);
  watch.observe(root(), { attributes: true, attributeFilter: ['data-skin'] });
  return () => watch.disconnect();
}
