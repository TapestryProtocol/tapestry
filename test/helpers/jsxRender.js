'use strict';
/**
 * Render a ui/src component in Node, from the outside: what it shows, and what a press does.
 *
 * Written for owner-assistant #5 (Loom G5.9.e, test/owner-assistant-which-screens.test.js). The Node runner has no
 * JSX transpile and no react-dom (they live in the ui/ Vite workspace), so this helper brings the smallest stand-in for
 * both, over the root "typescript" dependency the source suites already parse JSX with. No new framework, no new
 * dependency:
 *
 *   - load(file): the file transpiled by TypeScript (JSX to __h(...), ESM to CommonJS) and evaluated with a require
 *     that hands back a stub for each import the test names, loads any other ui/src import the same way, maps
 *     @tapestry/* to src/lib as the Vite alias does, and requires a bare package from ui/ or the root. react-virtuoso,
 *     which reads document as it loads, has a default stand-in (virtuosoStandIn below), and so has react-dom, which
 *     only ui/ installs (reactDomStandIn); a test that names its own stub for either gets that stub.
 *   - mount(element): a small renderer. Function components are called, hooks keep their state by place in the tree,
 *     effects run after each render, and a state change renders again until the tree is still. The result is a tree
 *     of host elements: { type, props, children }, with children strings or host elements.
 *   - text(node), all(node, pred), byText(node, re), press(node): read the tree and press a button, then settle.
 *
 * It is not React. It renders one root, has no DOM, ignores refs' DOM nodes, and keys hook state by each component's
 * place (its parent's place, its type's name, and its key or index), which is what React does for a tree that keeps
 * its shape. A component that reads window or document needs the test to give them.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const UI_SRC = path.join(ROOT, 'ui/src');
const LIB = path.join(ROOT, 'src/lib');

const FRAGMENT = Symbol.for('jsxRender.fragment');

// Each file's output, kept while its text stays the same: a suite mounts the same page many times in one process.
const transpiled = new Map();
function transpile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const kept = transpiled.get(file);
  if (kept && kept.src === src) return kept.out;
  const ts = require('typescript');
  const out = ts.transpileModule(src, {
    fileName: file,
    compilerOptions: {
      jsx: ts.JsxEmit.React,
      jsxFactory: '__h',
      jsxFragmentFactory: '__Fragment',
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  transpiled.set(file, { src, out });
  return out;
}

function resolveFile(abs) {
  for (const c of [abs, `${abs}.jsx`, `${abs}.js`, path.join(abs, 'index.jsx'), path.join(abs, 'index.js')]) {
    try { if (fs.statSync(c).isFile()) return c; } catch { /* next */ }
  }
  return null;
}

/** A ui/src file's stub key: its path under ui/src without the extension, e.g. 'context/AuthContext'. */
function stubKey(abs) {
  const rel = path.relative(UI_SRC, abs).replace(/\\/g, '/');
  return rel.replace(/\.(jsx|js)$/, '').replace(/\/index$/, '');
}

const sameDeps = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

/**
 * One environment: a fake React, a loader over it, and a renderer. `stubs(h)` answers { key: exports }, where a key is
 * a bare import ('react-router-dom') or a ui/src path without its extension ('context/AuthContext'); `h` is this
 * environment's createElement, for stubs that draw. `onCommit(tree)`, if given, runs after each tree is built and before
 * that render's effects, where React attaches refs.
 */
function jsxEnv({ stubs = () => ({}), onCommit = null } = {}) {
  let current = null;
  const instances = new Map();
  const contexts = new Map();
  const effects = [];
  const errors = [];
  let dirty = false;
  let useIdCount = 0;
  let root = null;
  let tree = null;

  const h = (type, props, ...children) => {
    const p = { ...(props || {}) };
    if (children.length === 1) p.children = children[0];
    else if (children.length > 1) p.children = children;
    return { $el: true, type, key: p.key, props: p };
  };

  function hook() {
    if (!current) throw new Error('a hook was called outside a component render');
    return { inst: current, i: current.index++ };
  }

  const React = {
    __esModule: true,
    createElement: h,
    Fragment: FRAGMENT,
    useState(init) {
      const { inst, i } = hook();
      if (!(i in inst.hooks)) inst.hooks[i] = { value: typeof init === 'function' ? init() : init };
      const cell = inst.hooks[i];
      if (!cell.set) {
        cell.set = (v) => {
          const next = typeof v === 'function' ? v(cell.value) : v;
          if (!Object.is(next, cell.value)) { cell.value = next; dirty = true; }
        };
      }
      return [cell.value, cell.set];
    },
    // As React's: an optional third argument computes the first state from the second, and the dispatch function stays
    // the same across renders, so an effect may list it (tapestry-explorer-read #1, test plan "Harness changes").
    useReducer(reducer, initArg, init) {
      const { inst, i } = hook();
      if (!(i in inst.hooks)) {
        const cell = { value: typeof init === 'function' ? init(initArg) : initArg };
        cell.dispatch = (a) => {
          const next = cell.reducer(cell.value, a);
          if (!Object.is(next, cell.value)) { cell.value = next; dirty = true; }
        };
        inst.hooks[i] = cell;
      }
      const cell = inst.hooks[i];
      cell.reducer = reducer;
      return [cell.value, cell.dispatch];
    },
    useId() {
      const { inst, i } = hook();
      if (!(i in inst.hooks)) inst.hooks[i] = { id: `:r${(useIdCount += 1)}:` };
      return inst.hooks[i].id;
    },
    useEffect(fn, deps) {
      const { inst, i } = hook();
      const prev = inst.hooks[i];
      if (!prev || !deps || !sameDeps(prev.deps, deps)) {
        const cell = { effect: true, deps, cleanup: prev && prev.cleanup };
        inst.hooks[i] = cell;
        effects.push(() => {
          if (typeof cell.cleanup === 'function') { try { cell.cleanup(); } catch (err) { errors.push(err); } }
          const out = fn();
          cell.cleanup = typeof out === 'function' ? out : null;
        });
      }
    },
    useMemo(fn, deps) {
      const { inst, i } = hook();
      const prev = inst.hooks[i];
      if (!prev || !deps || !sameDeps(prev.deps, deps)) inst.hooks[i] = { deps, value: fn() };
      return inst.hooks[i].value;
    },
    useCallback(fn, deps) { return React.useMemo(() => fn, deps); },
    useRef(init) {
      const { inst, i } = hook();
      if (!(i in inst.hooks)) inst.hooks[i] = { current: init };
      return inst.hooks[i];
    },
    createContext(def) {
      const ctx = { $context: true, _default: def };
      ctx.Provider = { $provider: ctx };
      ctx.Consumer = ({ children }) => children(React.useContext(ctx));
      return ctx;
    },
    useContext(ctx) {
      const stack = contexts.get(ctx);
      return stack && stack.length ? stack[stack.length - 1] : ctx._default;
    },
  };
  React.useLayoutEffect = React.useEffect;
  // What a page puts on <html> before anything is laid out (tapestry-explorer-finish #6, ui/src/skins/skin.js).
  React.useInsertionEffect = React.useEffect;
  // As React's, for a component that reads a store outside React: the snapshot is read on every render, and a change
  // the store reports renders again (tapestry-explorer-read #1, test plan "Harness changes").
  React.useSyncExternalStore = (subscribe, getSnapshot) => {
    const snapshot = getSnapshot();
    React.useEffect(() => subscribe(() => { dirty = true; }), [subscribe]);
    return snapshot;
  };
  // forwardRef and memo render their inner component, as React's do; forwardRef's render takes the ref apart from the
  // props. Before, an element of either type rendered nothing, silently.
  React.forwardRef = (render) => ({ $forwardRef: render });
  React.memo = (component) => ({ $memo: component });
  React.default = React;

  const given = stubs(h) || {};

  // react-virtuoso's stand-in, for any test that gives none of its own (ADR concept-sets-workspace/0003, Implementation
  // notes). The real module reads document as it loads, which this helper has none of, and the Explorer's routes reach
  // it through the Sets tab's list card, so every suite that mounts those routes loads it. The stand-in draws every
  // item through itemContent, keyed by computeItemKey, in one div: the rows a test reads are all there.
  const virtuosoStandIn = (which) => function VirtuosoStandIn(props) {
    const data = Array.isArray(props.data) ? props.data : null;
    const count = data ? data.length : (typeof props.totalCount === 'number' ? props.totalCount : 0);
    const items = [];
    for (let i = 0; i < count; i++) {
      const item = data ? data[i] : undefined;
      const key = typeof props.computeItemKey === 'function' ? props.computeItemKey(i, item, props.context) : i;
      const content = typeof props.itemContent === 'function' ? props.itemContent(i, item, props.context) : null;
      items.push(h('div', { key, 'data-index': i }, content));
    }
    return h('div', { 'data-virtuoso-stand-in': which }, items);
  };
  const virtuosoModule = () => {
    const Virtuoso = virtuosoStandIn('Virtuoso');
    return { __esModule: true, Virtuoso, TableVirtuoso: virtuosoStandIn('TableVirtuoso'), default: Virtuoso };
  };
  let virtuoso = null;

  // react-dom's stand-in, for createPortal alone (story concept-graphical-view #2, test plan "Harness changes"). The gate
  // doesn't install ui/'s packages, and every suite that mounts the Explorer's routes loads it. What a portal holds is
  // drawn at the portal's own place in the tree, in a host element whose `into` is the container, so a test can ask which
  // element it was put into. With no container it throws, as React's does.
  const reactDomStandIn = {
    __esModule: true,
    createPortal(children, container, key) {
      if (!container) throw new Error('jsxRender: createPortal was given no container');
      return h('portal-stand-in', { into: container, key }, children);
    },
  };
  reactDomStandIn.default = reactDomStandIn;

  // ── the loader ──────────────────────────────────────────────────────────────────────────────────────────────────
  const cache = new Map();
  function requireFrom(fromFile, spec) {
    if (spec === 'react') return React;
    if (Object.prototype.hasOwnProperty.call(given, spec)) return given[spec];
    if (spec.startsWith('@tapestry/')) {
      const names = { 'broadcast-outcome': 'broadcastOutcome', 'concept-header-edit': 'conceptHeaderEdit', 'concept-header-copy': 'conceptHeaderCopy.js' };
      const name = spec.slice('@tapestry/'.length);
      return require(path.join(LIB, names[name] || name));
    }
    if (spec.startsWith('.') || spec.startsWith('/')) {
      const abs = path.resolve(path.dirname(fromFile), spec);
      const file = resolveFile(abs);
      const key = stubKey(file || abs);
      if (Object.prototype.hasOwnProperty.call(given, key)) return given[key];
      if (!file) throw new Error(`jsxRender: ${spec} (from ${path.relative(ROOT, fromFile)}) does not exist`);
      if (/\.css$/.test(file)) return {};
      return load(file);
    }
    if (/\.css$/.test(spec)) return {};
    if (spec === 'react-virtuoso') return virtuoso || (virtuoso = virtuosoModule());
    if (spec === 'react-dom') return reactDomStandIn;
    return require(require.resolve(spec, { paths: [path.join(ROOT, 'ui'), ROOT] }));
  }
  function load(file) {
    const abs = resolveFile(path.isAbsolute(file) ? file : path.join(ROOT, file));
    if (!abs) throw new Error(`jsxRender: ${file} does not exist`);
    if (cache.has(abs)) return cache.get(abs).exports;
    const module = { exports: {} };
    cache.set(abs, module);
    const code = transpile(abs);
    // eslint-disable-next-line no-new-func
    const fn = new Function('exports', 'require', 'module', '__filename', '__dirname', '__h', '__Fragment', code);
    fn.call(undefined, module.exports, (spec) => requireFrom(abs, spec), module, abs, path.dirname(abs), h, FRAGMENT);
    return module.exports;
  }

  // ── the renderer ────────────────────────────────────────────────────────────────────────────────────────────────
  function expand(node, place) {
    if (node === null || node === undefined || typeof node === 'boolean') return [];
    if (typeof node === 'string' || typeof node === 'number') return [String(node)];
    if (Array.isArray(node)) return node.flatMap((n, i) => expand(n, `${place}[${n && n.$el && n.key != null ? `k${n.key}` : i}]`));
    if (!node.$el) return [];
    const { type, props } = node;
    // A key is part of an element's place outside a list too, so a new one mounts it afresh, as React does
    // (node-reduction-verdict #5, test plan "Harness changes").
    if (node.key !== null && node.key !== undefined) place = `${place}k${node.key}`;
    if (type === FRAGMENT) return expand(props.children, `${place}/~`);
    if (type && type.$provider) {
      const ctx = type.$provider;
      if (!contexts.has(ctx)) contexts.set(ctx, []);
      contexts.get(ctx).push(props.value);
      try { return expand(props.children, `${place}/P`); } finally { contexts.get(ctx).pop(); }
    }
    if (type && type.$memo) return expand({ ...node, type: type.$memo }, place);
    if (type && type.$forwardRef) {
      const render = type.$forwardRef;
      const { ref, ...rest } = props;
      const inner = (p) => render(p, ref === undefined ? null : ref);
      Object.defineProperty(inner, 'name', { value: render.name || 'forwardRef' });
      return expand({ ...node, type: inner, props: rest }, place);
    }
    if (typeof type === 'function') {
      const at = `${place}/${type.name || 'anon'}`;
      if (!instances.has(at)) instances.set(at, { hooks: [] });
      const inst = instances.get(at);
      inst.index = 0;
      inst.seen = true;
      const saved = current;
      current = inst;
      let out;
      try { out = type(props); } finally { current = saved; }
      return expand(out, at);
    }
    if (typeof type === 'string') {
      const { children, ...rest } = props;
      return [{ type, props: rest, children: expand(children, `${place}/${type}`) }];
    }
    return [];
  }
  function renderOnce() {
    for (const inst of instances.values()) inst.seen = false;
    dirty = false;
    tree = { type: '#root', props: {}, children: expand(root, 'r') };
    // onCommit sees each built tree before that render's effects run, so a suite can attach refs where React's commit
    // does (tapestry-explorer-read #1).
    if (onCommit) { try { onCommit(tree); } catch (err) { errors.push(err); } }
    // A component that left the tree runs its effects' cleanups, as React's unmount does (tapestry-explorer-read #1).
    for (const [at, inst] of instances) {
      if (inst.seen) continue;
      instances.delete(at);
      for (const cell of inst.hooks) {
        if (cell && cell.effect && typeof cell.cleanup === 'function') {
          const cleanup = cell.cleanup;
          cell.cleanup = null;
          try { cleanup(); } catch (err) { errors.push(err); }
        }
      }
    }
    while (effects.length) {
      const run = effects.shift();
      try { run(); } catch (err) { errors.push(err); }
    }
  }
  const turn = () => new Promise((resolve) => setImmediate(resolve));
  /** Render again while anything changes; stop after a few quiet turns. */
  async function settle() {
    let quiet = 0;
    for (let k = 0; k < 400 && quiet < 4; k++) {
      await turn();
      if (dirty || effects.length) { quiet = 0; renderOnce(); } else quiet++;
    }
    return tree;
  }
  async function mount(element) {
    root = element;
    renderOnce();
    return settle();
  }

  const view = {
    h,
    React,
    load,
    mount,
    settle,
    errors,
    get tree() { return tree; },
  };
  return view;
}

// ── reading the tree ────────────────────────────────────────────────────────────────────────────────────────────────

function text(node) {
  if (node === null || node === undefined) return '';
  if (typeof node === 'string') return node;
  return (node.children || []).map(text).join('');
}
function all(node, pred, out = []) {
  if (!node || typeof node === 'string') return out;
  if (pred(node)) out.push(node);
  for (const c of node.children || []) all(c, pred, out);
  return out;
}
/** Each block of text a person reads: every host element's own text, joined, with the text attributes. */
function lines(node) {
  const out = [];
  all(node, (n) => n.type !== '#root').forEach((n) => {
    const own = (n.children || []).filter((c) => typeof c === 'string').join('').trim();
    if (own) out.push(own);
    for (const a of ['aria-label', 'title', 'placeholder', 'alt']) if (typeof n.props[a] === 'string' && n.props[a]) out.push(n.props[a]);
  });
  return out;
}
const byText = (node, re) => all(node, (n) => n.type !== '#root' && (typeof re === 'string' ? text(n).trim() === re : re.test(text(n))));
function buttons(node) { return all(node, (n) => n.type === 'button'); }
/** Press a host element's onClick (a click event with preventDefault), then let the environment settle. */
async function press(env, node) {
  if (!node || typeof node.props.onClick !== 'function') throw new Error(`jsxRender.press: ${node ? node.type : 'nothing'} has no onClick`);
  await node.props.onClick({ preventDefault() {}, stopPropagation() {}, target: {} });
  return env.settle();
}

module.exports = { jsxEnv, text, all, lines, byText, buttons, press, transpile };
