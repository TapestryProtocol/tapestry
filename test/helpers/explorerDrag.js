'use strict';
/**
 * A browser's own drag, as a page rendered by test/helpers/jsxRender.js sees it (concept-sets-workspace #5; ADR
 * concept-sets-workspace/0005, Context). The render helper has no DOM, so this file gives the drag its nodes, its events
 * and its rules. The rules are what headless Chromium did on 2026-12-22 and what the browsers' own sources say:
 *   - a press looks for the nearest draggable box from where it landed: a box whose `draggable` is true, or a link
 *     (an <a href>) that doesn't say false. A button or a text box inside a draggable box drags that box;
 *   - `dragstart` goes to that box and bubbles. After it, the drag's types and its effectAllowed are fixed;
 *   - on a Mac, ⌥ narrows effectAllowed to "copy" and ⌘ to "move", in Chrome and in Safari;
 *   - `altKey` follows the key, but in Safari it keeps the value it had when the drag began (WebKit bug 202418);
 *   - a `drop` comes only when the last `dragover` was prevented with a dropEffect the drag allows. With ⌥ held on a
 *     Mac, a dropEffect of "move" therefore gets no drop;
 *   - `dragend` goes to the dragged box. When that box has left the page, only its own listeners hear it.
 *
 * dragsOf(p, h) gives a page opened by tapestry-explorer-sets-workspace-changes.test.js's withPage (p, with its helpers h)
 * its drags:
 *   nodeOf(el)               the element's node: closest, contains, dataset, draggable, listeners, scrollTop and the
 *                            rest. The node of an element with a ref is that ref's node
 *   start(find, opts)        a press on find()'s element and the move that starts a drag; null when nothing there drags.
 *                            opts: alt and meta (keys held as it begins), holdTimers (timers set during dragstart wait
 *                            for d.runTimers()), selection (what is dragged is the text selected there)
 *   foreign(types, effect)   a drag the page did not start: a link, a file, or a row of another window. effect is its
 *                            effectAllowed, "all" when not given; what another app offers may be a copy alone
 *   pressDown(find)          a press alone
 * A drag d has:
 *   source, row              the box dragged, and its element's key when it is an element's row
 *   types, effectAllowed     as dragstart left them
 *   over(find, keys)         the pointer over find()'s element (null: the page's ground), keys { alt, meta, y, on }: keys
 *                            stay as they are until changed. Gives true when a drop there would arrive. on: 'text' has
 *                            the events name a text node in that element as their target, and 'document' the document,
 *                            which the DOM allows (Firefox did the first for dragenter until version 92)
 *   drop(keys)               a drop where the pointer is, then dragend
 *   forceDrop(keys)          the same with `drop` sent whether or not the page took the drag
 *   esc()                    the drag ends with no drop
 *   heard                    the events sent, in order
 * `find` is a function, so the element is found in the tree as it is then.
 */

const attrOf = (el, name) => {
  const props = el.props || {};
  const v = name === 'class' ? props.className : props[name];
  if (v === undefined || v === null || (v === false && !/^(aria-|data-|draggable$)/.test(name))) return null;
  return v === true && !/^(aria-|data-|draggable$)/.test(name) ? '' : String(v);
};
const PART = /\.[\w-]+|#[\w-]+|\[[^\]]+\]/g;
const COMPOUND = /^([a-zA-Z][\w-]*|\*)?((?:\.[\w-]+|#[\w-]+|\[[^\]]+\])*)$/;

/** Whether an element, given with its ancestors (outermost first), matches a selector; null when it can't be read. */
function matches(path, selector, splitTop) {
  let unread = false;
  const one = (el, compound) => {
    const m = COMPOUND.exec(compound);
    if (!m || !compound) { unread = true; return false; }
    if (m[1] && m[1] !== '*' && m[1].toLowerCase() !== el.type) return false;
    return (m[2].match(PART) || []).every((part) => {
      if (part[0] === '.') return String(el.props.className || '').split(/\s+/).includes(part.slice(1));
      if (part[0] === '#') return el.props.id === part.slice(1);
      const a = /^\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]$/.exec(part);
      if (!a) { unread = true; return false; }
      const v = attrOf(el, a[1]);
      return a[2] === undefined ? v !== null : v === a[2];
    });
  };
  const hit = splitTop(selector).some((s) => {
    const steps = s.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/);
    let at = path.length - 1;
    if (at < 0 || !one(path[at], steps[steps.length - 1])) return false;
    let child = false;
    for (let i = steps.length - 2; i >= 0; i--) {
      if (steps[i] === '>') { child = true; continue; }
      at -= 1;
      if (child) { child = false; if (at < 0 || !one(path[at], steps[i])) return false; continue; }
      while (at >= 0 && !one(path[at], steps[i])) at -= 1;
      if (at < 0) return false;
    }
    return true;
  });
  return unread && !hit ? null : hit;
}

const EFFECTS = { copy: ['copy'], move: ['move'], link: ['link'], copyMove: ['copy', 'move'], copyLink: ['copy', 'link'], linkMove: ['link', 'move'], all: ['copy', 'link', 'move'], uninitialized: ['copy', 'link', 'move'], none: [] };
const effectName = (list) => Object.keys(EFFECTS).find((k) => k !== 'uninitialized' && EFFECTS[k].join() === list.join());
const REACT = { pointerdown: 'PointerDown', mousedown: 'MouseDown', dragstart: 'DragStart', dragenter: 'DragEnter', dragover: 'DragOver', drop: 'Drop', dragend: 'DragEnd' };

function dragsOf(p, h) {
  const { pathTo, isNode, all, calm, splitTop } = h;
  const nav = globalThis.navigator;
  const mac = nav.platform === 'MacIntel';
  const safari = String(nav.vendor || '').startsWith('Apple');
  const nodes = new Map();
  const dressed = new WeakSet();
  const pathOf = (el) => (pathTo(p.env.tree, el) || [el]).filter((x) => x.type !== '#root');
  const keyOfRow = (el) => {
    const a = all(el, (x) => isNode(x) && x.type === 'a' && /^\/explorer\/node\//.test(String(x.props.href || '')))[0];
    return a ? a.props.href.split('?')[0].split('/')[3] : null;
  };
  const isRow = (el) => String(el.props.className || '').split(/\s+/).includes('explorer-set-list-row');

  /** Give a node what a drag asks of it. getEl() is the element it stands for now. */
  function dress(node, getEl) {
    if (dressed.has(node)) return node;
    dressed.add(node);
    const listeners = [];
    let own = null;
    const prop = () => { const v = (getEl().props || {}).draggable; return v === undefined || v === null ? null : v === true || v === 'true'; };
    const write = (v) => { own = { over: prop(), value: v === true || v === 'true' }; };
    const define = (name, d) => Object.defineProperty(node, name, { configurable: true, enumerable: true, ...d });
    define('nodeType', { value: 1 });
    define('el', { get: getEl });
    define('tagName', { get: () => String(getEl().type).toUpperCase() });
    define('nodeName', { get: () => String(getEl().type).toUpperCase() });
    define('parentElement', { get: () => { const up = pathOf(getEl()); return up.length > 1 ? nodeOf(up[up.length - 2]) : null; } });
    // React writes the attribute only when its prop changes, so what a handler wrote on the node stands until then.
    define('draggable', { get: () => { const v = prop(); if (own && own.over === v) return own.value; return v === null ? getEl().type === 'a' && typeof getEl().props.href === 'string' : v; }, set: write });
    define('dataset', { get: () => Object.fromEntries(Object.keys(getEl().props || {}).filter((k) => k.startsWith('data-')).map((k) => [k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase()), String(getEl().props[k])])) });
    define('listeners', { value: listeners });
    define('getAttribute', { value: (n) => (n === 'draggable' && own ? String(node.draggable) : attrOf(getEl(), n)) });
    define('hasAttribute', { value: (n) => attrOf(getEl(), n) !== null });
    define('setAttribute', { value: (n, v) => { if (n === 'draggable') write(v); } });
    define('removeAttribute', { value: (n) => { if (n === 'draggable') write(false); } });
    define('matches', { value: (sel) => read(pathOf(getEl()), sel) });
    define('closest', { value: (sel) => { const up = pathOf(getEl()); for (let i = up.length; i > 0; i--) if (read(up.slice(0, i), sel)) return nodeOf(up[i - 1]); return null; } });
    define('contains', { value: (n) => !!n && (n === node || (!!n.el && all(getEl(), (x) => x === n.el).length > 0)) });
    define('querySelectorAll', { value: (sel) => all(getEl(), (x) => isNode(x) && x !== getEl() && read(pathOf(x), sel)).map(nodeOf) });
    define('querySelector', { value: (sel) => node.querySelectorAll(sel)[0] || null });
    define('addEventListener', { value: (type, fn, o) => { listeners.push({ type, fn, once: !!(o && o.once) }); } });
    define('removeEventListener', { value: (type, fn) => { const i = listeners.findIndex((l) => l.type === type && l.fn === fn); if (i >= 0) listeners.splice(i, 1); } });
    define('scrollBy', { value: (x, y) => { node.scrollTop = (node.scrollTop || 0) + (x && typeof x === 'object' ? x.top || 0 : y || 0); } });
    return node;
  }
  function read(path, sel) {
    const hit = matches(path, sel, splitTop);
    if (hit === null) throw new Error(`the test's nodes can't read the selector "${sel}"`);
    return hit;
  }
  function nodeOf(el) {
    for (const [id, x] of p.refElements) if (x === el && p.refLive.has(id)) return dress(p.refNodes.get(id), () => p.refElements.get(id));
    // An element's row is the same node wherever it stands in the list, as React's keys make it.
    const id = isRow(el) && keyOfRow(el) ? `row:${keyOfRow(el)}` : `at:${(h.placeOf(p.env.tree, el) || []).join('.')}:${el.type}`;
    if (!nodes.has(id)) {
      const held = { el };
      const node = { scrollTop: 0, focus() {}, getBoundingClientRect: () => { const b = (p.boxFor && p.boxFor(held.el)) || { top: 160, left: 0, right: 300, bottom: 180, width: 300, height: 20 }; return { ...b, x: b.left, y: b.top }; } };
      nodes.set(id, { node: dress(node, () => held.el), held });
    }
    const n = nodes.get(id);
    n.held.el = el;
    return n.node;
  }
  // A ref's node is dressed as it comes, so a component that keeps its ref can ask it anything.
  const dressRefs = () => { for (const [id, node] of p.refNodes) if (p.refLive.has(id)) dress(node, () => p.refElements.get(id)); };
  p.commitWatchers.push(dressRefs);
  dressRefs();
  const ground = { nodeType: 1, tagName: 'BODY', nodeName: 'BODY', parentElement: null, dataset: {}, listeners: [], closest: () => null, matches: () => false, contains: () => false, getAttribute: () => null, querySelector: () => null };
  p.scrolls = [];
  globalThis.window.scrollBy = (x, y) => { p.scrolls.push(x && typeof x === 'object' ? x.top || 0 : y || 0); };

  /** One event: the nodes' own listeners and React's handlers from the element up, then the document's and the window's. */
  function send(type, el, init, only = null) {
    const chain = el ? pathOf(el).reverse() : [];
    const target = only || (el ? nodeOf(el) : ground);
    let stopped = false;
    const e = {
      type, target, currentTarget: null, defaultPrevented: false, button: 0, detail: 0, clientX: 20, clientY: 170, relatedTarget: null,
      altKey: false, metaKey: false, ctrlKey: false, shiftKey: false,
      preventDefault() { e.defaultPrevented = true; }, isDefaultPrevented: () => e.defaultPrevented,
      stopPropagation() { stopped = true; }, stopImmediatePropagation() { stopped = true; }, isPropagationStopped: () => stopped, persist() {},
      ...init,
    };
    e.nativeEvent = e;
    const call = (fn, on) => { e.currentTarget = on; try { const r = fn(e); if (r && typeof r.catch === 'function') r.catch((err) => p.handlerErrors.push(err)); } catch (err) { p.handlerErrors.push(err); } };
    const native = (node) => { for (const l of node.listeners.filter((x) => x.type === type)) { if (l.once) node.removeEventListener(type, l.fn); call(l.fn, node); } };
    if (only) { native(only); return e; }
    const name = REACT[type];
    for (const x of chain.slice().reverse()) if (typeof x.props[`on${name}Capture`] === 'function') call(x.props[`on${name}Capture`], nodeOf(x));
    for (const x of chain) native(nodeOf(x));
    for (const x of chain) { if (stopped) break; if (typeof x.props[`on${name}`] === 'function') call(x.props[`on${name}`], nodeOf(x)); }
    for (const where of ['document', 'window']) for (const l of p.domListeners.filter((x) => x.where === where && x.type === type)) { if (stopped) break; call(l.fn, globalThis[where]); }
    return e;
  }

  async function pressDown(find, { alt = false, meta = false } = {}) {
    const keys = { altKey: alt, metaKey: meta };
    send('pointerdown', find ? find() : null, keys);
    send('mousedown', find ? find() : null, keys);
    await calm(p);
  }

  function drag(source, keys) {
    const node = source ? nodeOf(source) : null;
    const d = { source, row: source && isRow(source) ? keyOfRow(source) : null, node, alt: !!keys.alt, meta: !!keys.meta, on: null, began: !!keys.alt, types: [], effectAllowed: 'uninitialized', data: {}, at: null, y: 170, taken: false, heard: [], ended: false };
    const allowed = () => {
      const base = EFFECTS[d.effectAllowed] || [];
      if (!mac) return base;
      return base.filter((x) => (d.alt ? x === 'copy' : true) && (d.meta ? x === 'move' : true));
    };
    const keysNow = () => ({ altKey: safari ? d.began : d.alt, metaKey: d.meta, clientY: d.y });
    // Neither a text node nor the document has closest().
    const targetNow = () => {
      if (d.on === 'document') return { target: { nodeType: 9, nodeName: '#document', parentElement: null, parentNode: null } };
      if (d.on !== 'text') return {};
      const up = d.at ? nodeOf(d.at()) : ground;
      return { target: { nodeType: 3, nodeName: '#text', parentElement: up, parentNode: up } };
    };
    const transfer = (readable) => ({
      types: d.types.slice(), files: [], items: [], effectAllowed: mac ? effectName(allowed()) : d.effectAllowed, dropEffect: 'none',
      getData: (t) => (readable ? d.data[String(t).toLowerCase()] || '' : ''), setData() {}, clearData() {}, setDragImage() {},
    });
    const take = (k) => { for (const n of ['alt', 'meta', 'y', 'on']) if (k && k[n] !== undefined) d[n] = k[n]; };
    d.over = async (find, k) => {
      d.at = find || null;
      take(k);
      const el = d.at ? d.at() : null;
      if (d.at && !el) throw new Error('the test\'s drag: the element to drag over is not on the page');
      const view = transfer(false);
      send('dragenter', el, { ...keysNow(), ...targetNow(), dataTransfer: transfer(false) });
      const e = send('dragover', el, { ...keysNow(), ...targetNow(), dataTransfer: view });
      d.heard.push('dragover');
      d.dropEffect = view.dropEffect;
      d.taken = e.defaultPrevented && allowed().includes(view.dropEffect);
      await calm(p);
      return d.taken;
    };
    const finish = async (force, k) => {
      await d.over(d.at, k);
      if (d.taken || force) { d.heard.push('drop'); send('drop', d.at ? d.at() : null, { ...keysNow(), ...targetNow(), dataTransfer: transfer(true) }); }
      d.end();
      await calm(p);
    };
    d.end = () => {
      if (d.ended || !source) return;
      d.ended = true;
      d.heard.push('dragend');
      const here = all(p.env.tree, (x) => isNode(x) && isRow(x)).find((x) => nodeOf(x) === node);
      if (here) send('dragend', here, keysNow()); else send('dragend', null, keysNow(), node);
    };
    d.drop = (k) => finish(false, k);
    d.forceDrop = (k) => finish(true, k);
    d.esc = async () => { d.end(); await calm(p); };
    return d;
  }

  async function start(find, { alt = false, meta = false, holdTimers = false, selection = false } = {}) {
    await pressDown(find, { alt, meta });
    const el = find();
    if (!el) throw new Error('the test\'s drag: the element to press is not on the page');
    const source = selection ? el : pathOf(el).reverse().find((x) => nodeOf(x).draggable);
    if (!source) return null;
    const d = drag(source, { alt, meta });
    if (selection) { d.types.push('text/plain'); d.data['text/plain'] = 'selected'; }
    const view = {
      types: d.types, files: [], items: [], effectAllowed: 'uninitialized', dropEffect: 'none',
      setData: (t, v) => { const k = String(t).toLowerCase() === 'text' ? 'text/plain' : String(t).toLowerCase(); if (!d.types.includes(k)) d.types.push(k); d.data[k] = String(v); },
      getData: (t) => d.data[String(t).toLowerCase()] || '', clearData() { d.types.length = 0; }, setDragImage() { d.image = true; },
    };
    const queue = [];
    const real = globalThis.setTimeout;
    if (holdTimers) { const held = (fn, ms, ...a) => { queue.push(() => fn(...a)); return -queue.length; }; globalThis.setTimeout = held; globalThis.window.setTimeout = held; }
    let e;
    try { e = send('dragstart', source, { altKey: alt, metaKey: meta, dataTransfer: view }); } finally { if (holdTimers) { globalThis.setTimeout = real; globalThis.window.setTimeout = real; } }
    d.heard.push('dragstart');
    d.types = d.types.slice();
    d.effectAllowed = view.effectAllowed;
    d.runTimers = async () => { while (queue.length) queue.shift()(); await calm(p); };
    if (e.defaultPrevented) return null;
    if (holdTimers) await p.env.settle(); else await calm(p);
    return d;
  }
  const foreign = (types, effect = 'all') => { const d = drag(null, {}); d.types = types; d.effectAllowed = effect; return d; };
  return { nodeOf, start, foreign, pressDown };
}

module.exports = { dragsOf, matches };
