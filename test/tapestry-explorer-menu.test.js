'use strict';
/**
 * tapestry-explorer-read #1: the account menus' Explorer entry, and the shared account menu's new props (ADR
 * tapestry-explorer-read/0001 Decisions 5 and 6).
 *
 * Story: engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md
 *
 * Stack-free. ui/src/config/avatarMenuLinks.js is imported as the ES module it is. BrainstormUserMenu,
 * AppearanceControl and Header render in Node through test/helpers/jsxRender.js, with a fake document and window, a
 * fetch stub that answers the account menu's three reads and throws on any other address, and stubs for
 * react-router-dom, the contexts, SetupAlert and TopBarAlert. The fake window answers width media queries for its
 * width, and a fake DOM over the rendered tree records focus and attaches every ref in the harness's commit (jsxEnv's
 * onCommit: after each tree is built and before that render's effects, where React attaches refs, with React 19's ref
 * cleanups), so Esc and the focus return pass by any mechanism a browser would honor, an effect's use of a ref made in
 * the same render included. A fake node keeps its element when an element of another type is drawn or dropped before
 * it, or one of the same type before an element that carries an object ref, as React's slots do. Every expected
 * string is read from the words file
 * (product-team/guides/tapestry-explorer-design-words.md: X5, X6, and the account menu's entries in its section 6.3)
 * at run time; the glyphs are built by code point, or read from AppearanceControl.jsx's OPTIONS. A string holds a
 * glyph when it matches GLYPH, the page suite's own rule, or, where showIcons false is checked, holds an Appearance
 * glyph as OPTIONS spells it; U1 asks each of today's entries for an emoji, as today's are.
 *
 *   M1..M4  the menu module: no imports, EXPLORER_PATH and the Explorer entry, destinationLinksFor, the module's header
 *           comment, and the three menus that render destinationLinksFor (unit and source; Decision 6)
 *   U1..U7  BrainstormUserMenu, rendered: today's default, aria-expanded, Esc, the Explorer's six props, the entry
 *           for the owner and admins, Esc with focus outside the menu, and Esc with focus on the page body or on nothing
 *           (component; Decisions 5 and 6, Amendment 2)
 *   A1      AppearanceControl's showIcons (component; Decision 5)
 *   H1      Header.jsx, the Tapestry menu: the entry for the owner and admins, and where it goes (component; Decision 6)
 *
 * EXPECTED NOW (pre-implementation): U1 PASSES now. It guards today's default menu, which must keep rendering as it
 * does, in a narrow window too: both alerts, the link glyphs, the Appearance glyphs, no current entry, no head line,
 * nothing more under "Searching as", and a button not named X5. Every other test FAILS now: M1 on the missing
 * EXPLORER_PATH, M2 on the missing destinationLinksFor, M3 on a header comment that names no audience, M4 on menus that
 * still render destinationLinks, U2 on a button with no aria-expanded, U3 on an Esc that leaves the menu open, U4 on the
 * alerts that still render with showAlerts false, U5 and H1 on an owner's menu with no Explorer entry, and A1 on the
 * glyphs AppearanceControl still draws with showIcons false. M1, U5, H1 and A1 hold guard halves that pass now and run
 * first: the menu module keeps no imports, a guest sees today's four destinations and no Explorer entry, and the default
 * and compact AppearanceControl keep their glyphs.
 *
 * ADDED AT REVIEW ROUNDS 1 AND 2 (ADR Amendment 2): U6 and U7 pin behavior the build already has, so they PASS on
 * arrival. U6 fails when the menu's Esc handler moves focus back from outside the menu, and U7 fails when it leaves
 * focus on the page body or on nothing, as two scratch edits show: one drops the condition, and one takes out its
 * page-body and nowhere branches.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { jsxEnv, text, all, buttons, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const UI = (p) => path.join(ROOT, 'ui/src', p);
const MENU_MOD = UI('config/avatarMenuLinks.js');
const USER_MENU = UI('components/BrainstormUserMenu.jsx');
const APPEARANCE = UI('components/AppearanceControl.jsx');
const HEADER = UI('components/Header.jsx');
const SEARCH = UI('pages/BrainstormSearch.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');

const HOST = 'graph.example.test';
const EXPLORER_PATH = '/explorer/concepts';
const TELESCOPE = String.fromCodePoint(0x1F52D);
const BAR_CHART = String.fromCodePoint(0x1F4CA);
/** A glyph, as test/tapestry-explorer-page.test.js defines it: a string holds one when it matches this. It takes in
 *  the Appearance glyphs too, since each of them is a \p{So} character. */
const GLYPH = /[\p{So}\p{Extended_Pictographic}]/u;
/** Today's link glyphs are emoji, each an Extended_Pictographic character: U1 asks every default entry for one, so a
 *  plain symbol (a \p{So} such as a triangle) in place of an emoji is not today's menu. */
const PICTOGRAPH = /\p{Extended_Pictographic}/u;

// Fixture keys, never a live key.
const OWNER = '1a'.repeat(32);
const ADMIN = '4d'.repeat(32);
const GUEST = '6f'.repeat(32);
const HOUSE = '2c'.repeat(32);
const SBA = '2b'.repeat(32);
const HOUSE_NAME = 'Hearth';
const READER_NAME = 'Ann';
// The four destination entries' keys today (ui/src/config/avatarMenuLinks.js:183-188).
const TODAY_KEYS = ['brainstorm-landing', 'tapestry-dashboard', 'legacy-dashboard', 'reading-views'];

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);
const firstLine = (err) => String((err && err.message) || err).split(NL)[0];
const canon = (o) => (o && typeof o === 'object' ? JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]])) : show(o));
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
/** A menu line with any leading glyph and space taken off: "<glyph> Tapestry Dashboard" gives "Tapestry Dashboard". */
const label = (s) => norm(s).replace(/^[^\p{L}]+/u, '').trim();

// ── the words file (read at run time; no expected string is retyped) ───────────────────────────────────────────────

/** The id-keyed rows of the words file's tables, each cell by its column's header. */
function wordsRows(md) {
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    if (cells.length !== header.length) throw new Error(`words file line ${i + 1}: ${cells.length} cells under a ${header.length}-column header`);
    if (rows.has(cells[0])) throw new Error(`words file: id ${cells[0]} starts two rows`);
    rows.set(cells[0], Object.assign({ line: i + 1 }, Object.fromEntries(header.map((h, k) => [h, cells[k]]))));
  });
  return rows;
}
const quoted = (s) => (s.match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
/** Where a list item's lead ends: its first full stop outside quotes. */
function leadEnd(item) {
  let inQuote = false;
  for (let i = 0; i < item.length; i++) {
    const c = item[i];
    if (c === '"') inQuote = !inQuote;
    else if (c === '.' && !inQuote && (i + 1 === item.length || item[i + 1] === ' ')) return i;
  }
  return item.length;
}

let WORDS = null;
function words() {
  if (WORDS) return WORDS;
  assert(fs.existsSync(WORDS_MD), `${rel(WORDS_MD)} does not exist; this suite reads every expected string from it`);
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = wordsRows(md);
  const exact = (id) => {
    const r = rows.get(id);
    assert(r, `the words file has no row ${id}`);
    const q = quoted(r['Exact text'] || '');
    assert(q.length >= 1, `the words file's row ${id} (line ${r.line}) holds no quoted string in "Exact text"`);
    return q;
  };
  const start = md.indexOf('### 6.3 The account menu');
  const end = md.indexOf('### 6.4 ', start);
  assert(start >= 0 && end > start, 'the words file has no section "6.3 The account menu" before 6.4');
  const items = new Map();
  for (const line of md.slice(start, end).split(NL)) {
    const m = line.match(/^(\d+)\. (.*)$/);
    if (m) items.set(Number(m[1]), m[2]);
  }
  const item = (k, n) => {
    const s = items.get(k);
    assert(s, `the words file's section 6.3 has no item ${k}`);
    const q = quoted(s.slice(0, leadEnd(s)));
    assert(q.length === n, `the words file's section 6.3 item ${k} leads with ${q.length} quoted strings, want ${n}: ${show(q)}`);
    return q;
  };
  const pov = item(2, 3);
  const personal = item(3, 7);
  const dest = item(4, 5);
  const account = item(5, 2);
  const appearance = item(6, 4);
  const footer = item(7, 3);
  // Item 4 goes on to name the one new entry, then the entry it sits after.
  const item4 = items.get(4);
  const after4 = quoted(item4.slice(leadEnd(item4)));
  const explorer = after4[0];
  const dashboard = after4[1];
  assert(explorer && dashboard && dest.indexOf(explorer) === dest.indexOf(dashboard) + 1,
    `the words file's section 6.3 item 4 names the new entry and the one it follows; got ${show(after4)} over ${show(dest)}`);
  WORDS = {
    X5: exact('X5')[0],
    X6: exact('X6')[0],
    searchingAs: pov[0],
    myWot: pov[2],
    personal,
    dest,
    todayDest: dest.filter((s) => s !== explorer),
    account,
    explorer,
    dashboard,
    appearanceLabels: appearance.slice(1),
    pins: footer[0],
    settings: footer[1],
    signOut: footer[2],
  };
  return WORDS;
}

/** The three Appearance glyphs, from AppearanceControl.jsx's own OPTIONS list. */
function appearanceGlyphs() {
  assert(fs.existsSync(APPEARANCE), `${rel(APPEARANCE)} does not exist`);
  const src = fs.readFileSync(APPEARANCE, 'utf8');
  const at = src.indexOf('const OPTIONS');
  assert(at >= 0, `${rel(APPEARANCE)} declares no OPTIONS list; this suite reads the three Appearance glyphs from it`);
  const block = src.slice(at, src.indexOf('];', at));
  const glyphs = [...block.matchAll(/icon:\s*(['"])(.+?)\1/g)].map((m) => m[2]);
  assert(glyphs.length === 3, `${rel(APPEARANCE)}'s OPTIONS holds ${glyphs.length} icons, want 3: ${show(glyphs)}`);
  return glyphs;
}

/** Every glyph a text holds: each of its characters that GLYPH matches, and each of `also` (the Appearance glyphs as
 *  AppearanceControl.jsx's OPTIONS spells them, so a glyph the story did not change is a glyph whatever its category). */
const glyphsIn = (s, also = []) => [...String(s)].filter((ch) => GLYPH.test(ch) || also.includes(ch));

// ── the menu module, as an ES module ───────────────────────────────────────────────────────────────────────────────

async function menuModule() {
  assert(fs.existsSync(MENU_MOD), `${rel(MENU_MOD)} does not exist`);
  try {
    return await import(`${pathToFileURL(MENU_MOD).href}?t=${Date.now()}-${Math.random()}`);
  } catch (err) {
    throw new Error(`${rel(MENU_MOD)} could not be loaded in Node: ${firstLine(err)}`);
  }
}

// ── source helpers ──────────────────────────────────────────────────────────────────────────────────────────────────

function safeRead(p) { try { return fs.readFileSync(p, 'utf8'); } catch { return ''; } }
/** Source with comments removed, leaving `https://` inside strings intact. */
function codeOnly(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(NL)
    .map((line) => line.replace(/(^|[^:'"`\\])\/\/.*$/, '$1'))
    .join(NL);
}
let tsLib = null;
function ts() {
  if (!tsLib) {
    try { tsLib = require('typescript'); } catch (err) {
      throw new Error(`this suite parses JSX with the root "typescript" dependency and could not load it (${firstLine(err)})`);
    }
  }
  return tsLib;
}
function parse(file) {
  const src = safeRead(file);
  return src ? ts().createSourceFile(file, src, ts().ScriptTarget.Latest, true, ts().ScriptKind.JSX) : null;
}
function walk(node, visit) { visit(node); ts().forEachChild(node, (child) => walk(child, visit)); }
/**
 * Every import a file's code holds, read through the parser, so a comment (or a string) that mentions one does not
 * count: an import statement, an export ... from, an import() and a require() call.
 */
function importsIn(file) {
  const sf = parse(file);
  if (!sf) return [];
  const found = [];
  const say = (n) => norm(n.getText()).slice(0, 80);
  walk(sf, (n) => {
    if (ts().isImportDeclaration(n) || ts().isImportEqualsDeclaration(n)) found.push(say(n));
    else if (ts().isExportDeclaration(n) && n.moduleSpecifier) found.push(say(n));
    else if (ts().isCallExpression(n)) {
      const callee = n.expression;
      const isRequire = (ts().isIdentifier(callee) && callee.text === 'require') || (ts().isPropertyAccessExpression(callee) && callee.name.text === 'require');
      if (callee.kind === ts().SyntaxKind.ImportKeyword || isRequire) found.push(say(n));
    }
  });
  return found;
}
function listSources(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') listSources(p, out); } else if (/\.(js|jsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

// ── the stage: fake document, window and fetch ──────────────────────────────────────────────────────────────────────

function listenerHost() {
  const listeners = {};
  return {
    listeners,
    addEventListener(t, fn) { (listeners[t] || (listeners[t] = new Set())).add(fn); },
    removeEventListener(t, fn) { if (listeners[t]) listeners[t].delete(fn); },
    /** Calls each listener, as a browser does, and returns what any of them threw. */
    dispatch(t, ev) {
      const threw = [];
      for (const fn of [...(listeners[t] || [])]) { try { fn(ev); } catch (err) { threw.push(err); } }
      return threw;
    },
  };
}
function fakeDocument(width) {
  const doc = listenerHost();
  const attrs = {};
  doc.body = { nodeType: 1, tagName: 'BODY', appendChild() {}, removeChild() {}, focus() {}, blur() {}, contains: () => false };
  doc.activeElement = doc.body;
  doc.documentElement = {
    attrs,
    clientWidth: width,
    setAttribute: (k, v) => { attrs[k] = String(v); },
    removeAttribute: (k) => { delete attrs[k]; },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
  };
  return doc;
}
/** Does a media query hold at this width? Width features in px, em or rem, ranges, `not`, `only`, `and` and lists; any
 *  other feature does not hold. */
function mediaHolds(query, width) {
  const px = (v, unit) => Number(v) * (unit === 'px' ? 1 : 16);
  const cmp = (a, op, b) => ({ '<': a < b, '<=': a <= b, '>': a > b, '>=': a >= b }[op]);
  const feature = (f) => {
    let m = f.match(/^\(\s*(min|max)-width\s*:\s*([\d.]+)(px|em|rem)\s*\)$/);
    if (m) return m[1] === 'min' ? width >= px(m[2], m[3]) : width <= px(m[2], m[3]);
    m = f.match(/^\(\s*width\s*(<=|>=|<|>)\s*([\d.]+)(px|em|rem)\s*\)$/);
    if (m) return cmp(width, m[1], px(m[2], m[3]));
    m = f.match(/^\(\s*([\d.]+)(px|em|rem)\s*(<=|>=|<|>)\s*width\s*\)$/);
    if (m) return cmp(px(m[1], m[2]), m[3], width);
    return f === 'all' || f === 'screen';
  };
  return String(query).split(',').some((one) => {
    let q = one.trim().toLowerCase().replace(/^only\s+/, '');
    const negate = /^not\s/.test(q);
    if (negate) q = q.slice(4).trim();
    const holds = q.split(/\s+and\s+/).every((f) => feature(f.trim()));
    return negate ? !holds : holds;
  });
}
function fakeWindow(doc, width) {
  const win = listenerHost();
  // The head line shows below 1024 px only (Decision 5). A JavaScript cut through matchMedia or the width sees this
  // window's width; a CSS cut leaves the line in the tree at any width.
  const mql = (q) => ({ matches: mediaHolds(q, width), media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false });
  return Object.assign(win, {
    document: doc,
    innerWidth: width,
    outerWidth: width,
    matchMedia: mql,
    requestAnimationFrame: (cb) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
    location: { host: HOST, hostname: HOST, pathname: '/', search: '', hash: '', origin: `https://${HOST}`, href: `https://${HOST}/` },
  });
}

// ── a fake DOM over the rendered tree ───────────────────────────────────────────────────────────────────────────────
// The harness has no DOM and never sets a ref. React sets each ref to its node in its commit, before that render's
// effects run, and a menu may read those nodes to close on Esc, to put focus back, or to move focus into a menu it has
// just drawn. So the stage keeps one fake node per place in the tree (a place keeps its node across renders, as the
// browser's does, when an element of another type is drawn or dropped before it; an element carrying an object ref
// keeps its node when one of the same type is) and, in the harness's onCommit, after
// each tree is built and before its effects, detaches a ref once its element left the tree (a callback ref's returned
// cleanup runs in place of a call with null, as in React 19) and sets each new or moved ref to its node. It records
// every focus() as document.activeElement. A node answers contains, matches, closest and querySelector(All) for tag,
// class, id and attribute selectors, read against the tree as it stands when it is asked. A selector part it cannot
// read fails the test with a message saying so.

/** An attribute as a browser reads it off a host element's props. */
function attrOf(n, name) {
  const k = name === 'class' ? 'className' : name === 'for' ? 'htmlFor' : name;
  const v = n.props[k];
  if (v === undefined || v === null || typeof v === 'function' || typeof v === 'object') return null;
  if (typeof v === 'boolean') return /^aria-/.test(k) ? String(v) : (v ? '' : null);
  return String(v);
}
function compoundMatches(n, part) {
  const m = part.match(/^([a-zA-Z][\w-]*|\*)?((?:\.[\w-]+|#[\w-]+|\[[^\]]+\])*)$/);
  if (!m) throw new Error(`the test's fake DOM cannot read the selector part ${show(part)}`);
  if (m[1] && m[1] !== '*' && m[1].toLowerCase() !== String(n.type).toLowerCase()) return false;
  return (m[2].match(/\.[\w-]+|#[\w-]+|\[[^\]]+\]/g) || []).every((s) => {
    if (s[0] === '.') return hasClass(n, s.slice(1));
    if (s[0] === '#') return n.props.id === s.slice(1);
    const a = s.slice(1, -1).match(/^\s*([\w-]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?\s*$/);
    if (!a) throw new Error(`the test's fake DOM cannot read the selector part ${show(s)}`);
    const got = attrOf(n, a[1]);
    const want = a[2] !== undefined ? a[2] : a[3] !== undefined ? a[3] : a[4];
    return got !== null && (want === undefined || got === want);
  });
}
function fakeDom(doc) {
  let env = null;
  let indexed = null;
  let parents = new Map();
  let byPlace = new Map();
  let placeOf = new Map();
  let refs = new Map();
  let refTypes = new Map();
  let cleanups = new Map();
  const nodes = new Map();
  const kids = (n) => (n.children || []).filter((c) => typeof c !== 'string');
  const below = (n) => { const out = []; const go = (x) => kids(x).forEach((c) => { out.push(c); go(c); }); go(n); return out; };
  /**
   * A place is the path of each element's type, key and rank among its siblings of that type and key. The built tree
   * drops a `{cond && <x/>}` that renders nothing, where React keeps its slot, so an element of another type drawn or
   * dropped before a node leaves that node where it was, as React leaves it.
   */
  function index(tree = env && env.tree) {
    if (!tree || tree === indexed) return;
    indexed = tree;
    parents = new Map(); byPlace = new Map(); placeOf = new Map();
    const go = (n, parent, place) => {
      parents.set(n, parent); byPlace.set(place, n); placeOf.set(n, place);
      const rank = new Map();
      kids(n).forEach((c) => {
        const sig = `${c.type}${c.props.key != null ? `:${c.props.key}` : ''}`;
        const k = rank.get(sig) || 0;
        rank.set(sig, k + 1);
        go(c, n, `${place}/${sig}#${k}`);
      });
    };
    go(tree, null, '');
  }
  /**
   * Sets one ref as React 19 does: an object ref's current; a callback ref is called with the node, and on detach its
   * returned cleanup runs in place of a call with null.
   */
  function setRef(r, el) {
    if (typeof r === 'function') {
      if (el === null && cleanups.has(r)) { const done = cleanups.get(r); cleanups.delete(r); done(); return; }
      const out = r(el);
      if (el !== null && typeof out === 'function') cleanups.set(r, out);
    } else if (r && typeof r === 'object') r.current = el;
  }
  /** The host element a fake node stands for in the latest tree, or null once it left the tree. */
  function hostOf(el) {
    if (!el || el.place === undefined) return null;
    index();
    const n = byPlace.get(el.place);
    return n && n.type !== '#root' ? n : null;
  }
  function matches(n, sel) {
    if (!n || n.type === '#root') return false;
    return String(sel).split(',').some((one) => {
      const parts = one.trim().replace(/\s*>\s*/g, ' ').split(/\s+/);
      if (!compoundMatches(n, parts[parts.length - 1])) return false;
      let p = parents.get(n);
      for (let k = parts.length - 2; k >= 0; k--) {
        while (p && p.type !== '#root' && !compoundMatches(p, parts[k])) p = parents.get(p);
        if (!p || p.type === '#root') return false;
        p = parents.get(p);
      }
      return true;
    });
  }
  function nodeOf(n) {
    index();
    const place = n && n.type !== '#root' ? placeOf.get(n) : undefined;
    if (place === undefined) return null;
    if (!nodes.has(place)) nodes.set(place, makeNode(place));
    return nodes.get(place);
  }
  function makeNode(place) {
    const own = listenerHost();
    const el = {
      place,
      nodeType: 1,
      listeners: own,
      get tagName() { const n = hostOf(el); return n ? String(n.type).toUpperCase() : ''; },
      get id() { const n = hostOf(el); return n ? String(n.props.id || '') : ''; },
      get className() { const n = hostOf(el); return n ? String(n.props.className || '') : ''; },
      get classList() { return { contains: (c) => { const n = hostOf(el); return !!n && hasClass(n, c); } }; },
      get isConnected() { return !!hostOf(el); },
      get parentElement() { const n = hostOf(el); return n ? nodeOf(parents.get(n)) : null; },
      get parentNode() { return el.parentElement; },
      get children() { const n = hostOf(el); return n ? kids(n).map(nodeOf) : []; },
      get firstElementChild() { return el.children[0] || null; },
      getAttribute: (k) => { const n = hostOf(el); return n ? attrOf(n, k) : null; },
      hasAttribute: (k) => { const n = hostOf(el); return !!n && attrOf(n, k) !== null; },
      contains: (o) => { const n = hostOf(el); const m = hostOf(o); return !!(n && m) && (n === m || below(n).includes(m)); },
      matches: (sel) => matches(hostOf(el), sel),
      closest: (sel) => { for (let p = hostOf(el); p && p.type !== '#root'; p = parents.get(p)) if (matches(p, sel)) return nodeOf(p); return null; },
      querySelector: (sel) => { const n = hostOf(el); const hit = n && below(n).find((d) => matches(d, sel)); return hit ? nodeOf(hit) : null; },
      querySelectorAll: (sel) => { const n = hostOf(el); return n ? below(n).filter((d) => matches(d, sel)).map(nodeOf) : []; },
      // focusedOn keeps the element the node stood for when focus() was called, since a node only knows its place.
      focus: () => { doc.activeElement = el; doc.focusedOn = hostOf(el); },
      blur: () => { if (doc.activeElement === el) doc.activeElement = doc.body; },
      addEventListener: own.addEventListener,
      removeEventListener: own.removeEventListener,
      getBoundingClientRect: () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }),
    };
    return el;
  }
  const inTree = () => { index(); return indexed ? below(indexed) : []; };
  doc.querySelector = (sel) => { const hit = inTree().find((d) => matches(d, sel)); return hit ? nodeOf(hit) : null; };
  doc.querySelectorAll = (sel) => inTree().filter((d) => matches(d, sel)).map(nodeOf);
  doc.getElementById = (id) => { const hit = inTree().find((d) => d.props.id === id); return hit ? nodeOf(hit) : null; };
  doc.body.contains = (o) => !!hostOf(o);
  return {
    hostOf,
    nodeOf,
    /** The host elements from a fake node up to the root, the node first; none for the body. */
    pathOf(el) { const out = []; for (let p = hostOf(el); p && p.type !== '#root'; p = parents.get(p)) out.push(p); return out; },
    /** Binds the DOM to one mounted environment: from then on its commits alone attach refs. */
    bind(e) { env = e; indexed = null; refs = new Map(); refTypes = new Map(); cleanups = new Map(); },
    boundTo: (e) => env === e,
    /**
     * React's commit, for refs: run from jsxEnv's onCommit with the tree just built, before that render's effects. A
     * ref whose element left the tree (or moved) is detached, and a ref whose element is new (or moved) is set to its
     * node; a ref that stays on the same node is left alone, as React leaves it.
     *
     * An object ref also keeps its element's node when a sibling of the same type was drawn or dropped before it: the
     * place the node stood at is gone, and the same ref sits on an element of the same type at another place. React kept
     * that element in its slot, so its node goes along, and the node that stood at the new place leaves the page.
     */
    attach(tree) {
      index(tree);
      const carriers = new Map();
      all(tree, (n) => n.props.ref != null).forEach((n) => carriers.set(n.props.ref, n));
      for (const [r, el] of refs) {
        const n = carriers.get(r);
        if (typeof r !== 'object' || !n || !el || el.place === undefined) continue;
        if (byPlace.has(el.place) || refTypes.get(r) !== n.type) continue;
        const to = placeOf.get(n);
        const there = nodes.get(to);
        if (there && there !== el) there.place = undefined;
        if (nodes.get(el.place) === el) nodes.delete(el.place);
        el.place = to;
        nodes.set(to, el);
      }
      const now = new Map();
      carriers.forEach((n, r) => now.set(r, nodeOf(n)));
      for (const [r, el] of refs) if (now.get(r) !== el) setRef(r, null);
      for (const [r, el] of now) if (refs.get(r) !== el) setRef(r, el);
      refs = now;
      refTypes = new Map([...carriers].map(([r, n]) => [r, n.type]));
    },
  };
}
/** The account menu's three reads, answered; any other address throws and is recorded. */
function makeFetch() {
  const calls = [];
  const unknown = [];
  const answers = {
    '/api/user-prefs': () => ({ success: true, preferences: {} }),
    '/api/grapevine/preferences': () => ({ success: true, preferences: { povPubkey: HOUSE } }),
    '/api/profiles': () => ({ profiles: { [HOUSE]: { name: HOUSE_NAME } } }),
  };
  const fetch = async (url, init = {}) => {
    const u = new URL(String(url), `https://${HOST}`);
    calls.push({ url: String(url), path: u.pathname, method: String(init.method || 'GET').toUpperCase() });
    const answer = u.origin === `https://${HOST}` && answers[u.pathname];
    if (!answer) {
      unknown.push(String(url));
      throw new Error(`the test's fetch stub knows no address ${url}`);
    }
    const body = answer(u);
    return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) };
  };
  return { fetch, calls, unknown };
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => {
    for (const [k, d] of Object.entries(saved)) {
      if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
    }
  };
}
/** Runs fn with a fake document, window, DOM and fetch in place, and puts the real globals back after. */
async function onStage({ wide = true } = {}, fn) {
  const width = wide ? 1280 : 800;
  const doc = fakeDocument(width);
  const win = fakeWindow(doc, width);
  const dom = fakeDom(doc);
  const f = makeFetch();
  const restore = install({ fetch: f.fetch, document: doc, window: win, requestAnimationFrame: win.requestAnimationFrame, cancelAnimationFrame: win.cancelAnimationFrame });
  try {
    return await fn({ doc, win, dom, f });
  } finally {
    restore();
  }
}

// ── stubs and mounting ──────────────────────────────────────────────────────────────────────────────────────────────

const login = async () => {};
const logout = async () => {};
const refreshUser = async () => {};
const userOf = (classification, pubkey) => ({ pubkey, classification, profile: { name: READER_NAME }, assistantPubkey: null, ownAssistantPubkey: null });

function stubMap(h, seen) {
  const navigate = (to) => { seen.navigated.push(to); };
  const location = { pathname: '/', search: '', hash: '' };
  const pov = { selectedPov: 'nosfabrica', setSelectedPov: (v) => { seen.pov.push(v); } };
  const appearance = { choice: 'system', resolved: 'light', setChoice: (v) => { seen.appearance.push(v); } };
  const config = { taPubkey: SBA };
  const auth = () => seen.auth;
  return {
    'react-router-dom': {
      __esModule: true,
      Link: ({ to, children, ...p }) => h('a', { ...p, href: to }, children),
      NavLink: ({ to, children, ...p }) => h('a', { ...p, href: to }, children),
      Navigate: ({ to }) => h('x-navigate', { to }),
      useNavigate: () => navigate,
      useLocation: () => location,
      useParams: () => ({}),
    },
    'context/AuthContext': { __esModule: true, useAuth: auth },
    'context/PovContext': { __esModule: true, usePov: () => pov },
    'context/AppearanceContext': { __esModule: true, useAppearance: () => appearance },
    'context/ConfigContext': { __esModule: true, useConfig: () => config },
    'components/SetupAlert': { __esModule: true, default: () => h('span', { 'data-stub': 'setup-alert' }, 'setup alert stub') },
    'components/TopBarAlert': { __esModule: true, default: () => h('span', { 'data-stub': 'top-bar-alert' }, 'top bar alert stub') },
  };
}
const newSeen = () => ({ navigated: [], pov: [], appearance: [], auth: null });

function loadDefault(env, file) {
  let mod;
  try { mod = env.load(file); } catch (err) {
    throw new Error(`${rel(file)} did not load in the render harness: ${firstLine(err)}`);
  }
  // A component, or a memo or forwardRef of one: the harness renders both as React does.
  const d = mod && mod.default;
  assert(typeof d === 'function' || (d !== null && typeof d === 'object'), `${rel(file)} has no default export to render`);
  return d;
}
async function mountIt(file, props, seen, stage, wrap) {
  // Refs are attached in the harness's commit, before each render's effects, as React attaches them. An environment
  // mounted earlier on the same stage attaches nothing once a later one is bound.
  const env = jsxEnv({ stubs: (h) => stubMap(h, seen), onCommit: (tree) => { if (stage.dom.boundTo(env)) stage.dom.attach(tree); } });
  const Component = loadDefault(env, file);
  env.stage = stage;
  stage.dom.bind(env);
  try {
    const el = env.h(Component, props);
    await env.mount(wrap ? wrap(env.h, el) : el);
  } catch (err) {
    throw new Error(`${rel(file)} threw while it rendered: ${firstLine(err)}`);
  }
  return env;
}
/** No effect threw, and nothing fetched an address the stub does not know. */
function cleanRun(env, stage, what) {
  assert(env.errors.length === 0, `${what}: an effect threw: ${env.errors.map(firstLine).join('; ')}`);
  assert(stage.f.unknown.length === 0, `${what}: fetched an address the test does not know: ${show(stage.f.unknown)}`);
}

// ── reading the tree ────────────────────────────────────────────────────────────────────────────────────────────────

const hasClass = (n, c) => typeof n === 'object' && String(n.props.className || '').split(/\s+/).includes(c);
const ariaBool = (v) => (v === true || v === 'true' ? true : v === false || v === 'false' ? false : undefined);
const isHidden = (n) => n.props['aria-hidden'] === true || n.props['aria-hidden'] === 'true' || (n.props.hidden !== undefined && n.props.hidden !== false);
function visibleText(n) {
  if (typeof n === 'string') return n;
  if (isHidden(n)) return '';
  if (n.type === 'img') return n.props.alt || '';
  return (n.children || []).map(visibleText).join('');
}
/** The accessible name: aria-labelledby (read in `tree`), then aria-label, then the text outside aria-hidden, then title. */
function accessibleName(n, tree) {
  const by = n.props['aria-labelledby'];
  if (typeof by === 'string' && by.trim() && tree) {
    const named = by.trim().split(/\s+/).map((id) => all(tree, (x) => x.props.id === id)[0]).filter(Boolean);
    if (named.length) return norm(named.map((x) => text(x)).join(' '));
  }
  const al = n.props['aria-label'];
  if (typeof al === 'string' && al.trim()) return al.trim();
  return norm(visibleText(n)) || String(n.props.title || '').trim();
}
const isAccountButton = (n) => !!n && n.type === 'button' && hasClass(n, 'bs-usermenu-avatar-btn');
const roles = (n) => String(n.props.role || '').trim().split(/\s+/);
/** What the current entry may not be, nor hold, nor sit inside while it reads "Explorer" alone: an <a>, with an href or
 *  without, a button, or an element with the role link, button or menuitem. The page suite's P6 holds the current
 *  entry itself to the same rule. */
const isAnchorOrControl = (n) => typeof n === 'object' && (n.type === 'a' || n.type === 'button' || roles(n).some((r) => ['link', 'button', 'menuitem'].includes(r)));
/** Each host element's own text, in document order. */
function ownTexts(node) {
  const out = [];
  all(node, (n) => n.type !== '#root').forEach((n) => {
    const own = (n.children || []).filter((c) => typeof c === 'string').join('').trim();
    if (own) out.push(own);
  });
  return out;
}
const accountButtonOf = (tree) => all(tree, (n) => n.type === 'button' && hasClass(n, 'bs-usermenu-avatar-btn'))[0];
const dropdownOf = (tree) => all(tree, (n) => hasClass(n, 'bs-usermenu-dropdown'))[0];
const alertStubs = (tree) => all(tree, (n) => n.props['data-stub'] === 'setup-alert' || n.props['data-stub'] === 'top-bar-alert');
/** The menu's entries: its links, a current entry, and a disabled entry, in order. */
const entriesOf = (dd) => all(dd, (n) => n.type === 'a' || n.props['aria-current'] === 'page' || n.props['aria-disabled'] === 'true' || n.props['aria-disabled'] === true);

async function openMenu(env, who) {
  const btn = accountButtonOf(env.tree);
  assert(btn, `${who}: no account button (.bs-usermenu-avatar-btn) in the menu`);
  await press(env, btn);
  const dd = dropdownOf(env.tree);
  assert(dd, `${who}: pressing the account button opened no menu (.bs-usermenu-dropdown)`);
  return dd;
}
/**
 * One press of a key, as a browser sends it: keydown to the focused element, up through its ancestors' own listeners,
 * then React's handlers on the way, then the document and the window (a handler that stops it stops the rest); then
 * keyup the same way once the page settled, a frame and a timer included. Returns what any handler threw.
 */
async function pressKey(env, key) {
  const { doc, win, dom } = env.stage;
  const threw = [];
  for (const type of ['keydown', 'keyup']) {
    const prop = type === 'keydown' ? 'onKeyDown' : 'onKeyUp';
    const target = doc.activeElement;
    let stopped = false;
    const ev = {
      type, key, code: key, keyCode: key === 'Escape' ? 27 : 0, which: key === 'Escape' ? 27 : 0, bubbles: true, target, currentTarget: null, defaultPrevented: false,
      preventDefault() { ev.defaultPrevented = true; }, stopPropagation() { stopped = true; }, isPropagationStopped: () => stopped,
    };
    ev.nativeEvent = ev;
    const path = dom.pathOf(target);
    for (const n of path) {
      if (stopped) break;
      ev.currentTarget = dom.nodeOf(n);
      threw.push(...ev.currentTarget.listeners.dispatch(type, ev));
    }
    for (const n of path) {
      if (stopped) break;
      if (typeof n.props[prop] !== 'function') continue;
      ev.currentTarget = dom.nodeOf(n);
      try { n.props[prop](ev); } catch (err) { threw.push(err); }
    }
    if (!stopped) { ev.currentTarget = doc; threw.push(...doc.dispatch(type, ev)); }
    if (!stopped) { ev.currentTarget = win; threw.push(...win.dispatch(type, ev)); }
    await env.settle();
    await new Promise((resolve) => setTimeout(resolve, 25));
    await env.settle();
  }
  return threw;
}

// ── M: the menu module (Decision 6) ─────────────────────────────────────────────────────────────────────────────────

test('M1: the menu module keeps no imports, exports EXPLORER_PATH as /explorer/concepts and lists the Explorer entry, for the owner and admins, right after "Tapestry Dashboard"', async () => {
  const W = words();
  assert(fs.existsSync(MENU_MOD), `${rel(MENU_MOD)} does not exist`);
  const imports = importsIn(MENU_MOD);
  assert(imports.length === 0,
    `${rel(MENU_MOD)} keeps no imports: with its comments stripped it holds no import statement and no require( call; it holds ${show(imports)} (ADR Decision 6, "The module keeps no imports"; plan M1)`);
  const m = await menuModule();
  assert(m.EXPLORER_PATH === EXPLORER_PATH, `avatarMenuLinks.js exports EXPLORER_PATH ${show(m.EXPLORER_PATH)}; want ${show(EXPLORER_PATH)} (ADR Decision 6; plan M1)`);
  const list = m.destinationLinks;
  assert(Array.isArray(list), 'avatarMenuLinks.js exports no destinationLinks array (ADR Decision 6; plan M1)');
  const keys = list.map((l) => l.key);
  const entry = list.find((l) => l.key === 'explorer');
  assert(entry, `destinationLinks holds no entry keyed 'explorer'; keys: ${show(keys)} (ADR Decision 6; plan M1)`);
  const want = { key: 'explorer', icon: TELESCOPE, label: W.explorer, to: EXPLORER_PATH, audience: 'owner-or-admin' };
  assert(canon(entry) === canon(want), `the Explorer entry is ${show(entry)}; want exactly ${show(want)} (ADR Decision 6; plan M1)`);
  assert(keys.indexOf('explorer') === keys.indexOf('tapestry-dashboard') + 1,
    `the Explorer entry stands at ${keys.indexOf('explorer')}; want it right after 'tapestry-dashboard': ${show(keys)} (ADR Decision 6; plan M1)`);
});

test('M2: destinationLinksFor gives the owner and an admin the five entries with the Explorer, and every other reader today\'s four', async () => {
  const W = words();
  const m = await menuModule();
  assert(typeof m.destinationLinksFor === 'function', 'avatarMenuLinks.js exports no destinationLinksFor(classification) (ADR Decision 6; plan M2)');
  const fiveKeys = [...TODAY_KEYS.slice(0, 2), 'explorer', ...TODAY_KEYS.slice(2)];
  const before = show(m.destinationLinks);
  const wrong = [];
  const check = (c, wantKeys, wantLabels) => {
    const got = m.destinationLinksFor(c);
    if (!Array.isArray(got)) { wrong.push(`${show(c)}: gave ${show(got)}, not a list`); return; }
    const keys = got.map((l) => l.key);
    const labels = got.map((l) => l.label);
    if (show(keys) !== show(wantKeys)) wrong.push(`${show(c)}: keys ${show(keys)}, want ${show(wantKeys)}`);
    if (show(labels) !== show(wantLabels)) wrong.push(`${show(c)}: labels ${show(labels)}, want ${show(wantLabels)}`);
    // It drops entries; the ones it keeps read as destinationLinks holds them (an audience marker aside).
    const bare = (o) => { const { audience, ...rest } = o || {}; return canon(rest); };
    for (const l of got) {
      const same = (m.destinationLinks || []).find((d) => d.key === l.key);
      if (!same || bare(same) !== bare(l)) wrong.push(`${show(c)}: entry ${l.key} differs from destinationLinks' own: ${show(l)}`);
    }
  };
  for (const c of ['owner', 'admin']) check(c, fiveKeys, W.dest);
  for (const c of ['guest', 'customer', 'unauthenticated', null, undefined]) check(c, TODAY_KEYS, W.todayDest);
  if (show(m.destinationLinks) !== before) wrong.push('destinationLinksFor changed destinationLinks itself');
  assert(wrong.length === 0, `destinationLinksFor (ADR Decision 6; plan M2): ${wrong.join('; ')}`);
});

test('M3: the menu module\'s header comment states the audience exception to "every link is for every signed-in user"', () => {
  const src = safeRead(MENU_MOD);
  assert(src, `${rel(MENU_MOD)} could not be read`);
  const head = src.match(/^\s*\/\*\*([\s\S]*?)\*\//);
  assert(head, `${rel(MENU_MOD)} opens with no header comment`);
  const c = norm(head[1].split(NL).map((l) => l.replace(/^\s*\*\s?/, '')).join(' '));
  const missing = [];
  if (!/every signed-in user/i.test(c)) missing.push('the rule "every signed-in user"');
  if (!/\baudience\b/i.test(c)) missing.push('the word "audience"');
  // The exception may say the entry is hidden from everyone else, or left out, omitted, dropped or excluded for them.
  const EXCEPTION = /\b(?:hide|hides|hidden|omit|omits|omitted|(?:leave|leaves|left)\s+out|drop|drops|dropped|exclude|excludes|excluded)\b/i;
  if (!EXCEPTION.test(c)) missing.push('that an entry marked with an audience is hidden from everyone else (worded hide, hides, hidden, omit, omits, omitted, leave out, leaves out, left out, drop, drops, dropped, exclude, excludes or excluded)');
  assert(missing.length === 0, `the header comment of ${rel(MENU_MOD)} must state the exception: every link is for every signed-in user, except an entry marked with an audience, which is hidden from everyone else (ADR Decision 6; plan M3). It lacks ${missing.join(', ')}`);
});

test('M4: the three menus render destinationLinksFor with the reader\'s classification, and no other file under ui/src reads destinationLinks', () => {
  const wrong = [];
  // The argument names the classification itself (user.classification, user?.classification), or is a local name
  // declared from it in the same file (const role = user.classification; const { classification: role } = user).
  const fromClassification = (sf, arg) => {
    if (/classification/.test(arg.getText())) return true;
    if (!ts().isIdentifier(arg)) return false;
    let found = false;
    walk(sf, (d) => {
      if (!(ts().isVariableDeclaration(d) || ts().isBindingElement(d)) || !ts().isIdentifier(d.name) || d.name.text !== arg.text) return;
      const source = ts().isBindingElement(d) ? (d.propertyName ? d.propertyName.getText() : '') : (d.initializer ? d.initializer.getText() : '');
      if (/classification/.test(source)) found = true;
    });
    return found;
  };
  for (const file of [USER_MENU, HEADER, SEARCH]) {
    const sf = parse(file);
    if (!sf) { wrong.push(`${rel(file)} could not be read`); continue; }
    const calls = [];
    walk(sf, (n) => { if (ts().isCallExpression(n) && /(^|\.)destinationLinksFor$/.test(n.expression.getText().replace(/\?\./g, '.'))) calls.push(n); });
    if (calls.length === 0) { wrong.push(`${rel(file)} renders no destinationLinksFor(...)`); continue; }
    for (const call of calls) {
      const arg = call.arguments[0];
      if (!arg || !fromClassification(sf, arg)) wrong.push(`${rel(file)}: ${call.getText().replace(/\s+/g, ' ')} passes no classification`);
    }
  }
  const readers = listSources(UI(''))
    .filter((f) => f !== MENU_MOD)
    .filter((f) => /\bdestinationLinks\b/.test(codeOnly(safeRead(f))))
    .map(rel);
  if (readers.length) wrong.push(`still reading destinationLinks: ${readers.join(', ')}`);
  assert(wrong.length === 0, `each menu renders destinationLinksFor(<the reader's classification>) in place of destinationLinks (ADR Decision 6; plan M4): ${wrong.join('; ')}`);
});

// ── U: BrainstormUserMenu (Decisions 5 and 6) ───────────────────────────────────────────────────────────────────────

test('U1: with only user, login and logout, the account menu renders as today', async () => {
  const W = words();
  const appearance = appearanceGlyphs();
  // A narrow window, so a head line or a note that the props' defaults let through by mistake shows here even when
  // JavaScript keeps it to narrow windows.
  await onStage({ wide: false }, async (stage) => {
    const env = await mountIt(USER_MENU, { user: userOf('owner', OWNER), login, logout }, newSeen(), stage);
    const stubs = alertStubs(env.tree).map((n) => n.props['data-stub']);
    assert(stubs.includes('setup-alert') && stubs.includes('top-bar-alert'), `the default menu renders both alerts beside the button; got ${show(stubs)} (plan U1)`);
    const btn = accountButtonOf(env.tree);
    assert(btn, 'no account button (.bs-usermenu-avatar-btn) in the default menu');
    assert(accessibleName(btn, env.tree) !== W.X5, `with no buttonLabel the account button keeps today's name; it is named ${show(W.X5)} (ADR Decision 5, each prop defaults to today; plan U1)`);
    const dd = await openMenu(env, 'the default menu');
    const entries = entriesOf(dd);
    const bare = entries.filter((n) => !PICTOGRAPH.test(text(n))).map((n) => norm(text(n)));
    assert(entries.length > 0 && bare.length === 0, `every entry of the default menu draws its glyph, an emoji as today; without one: ${show(bare)} (plan U1)`);
    const seenLabels = entries.map((n) => label(text(n)));
    const lacking = [...W.personal, ...W.todayDest, ...W.account, W.pins, W.settings].filter((s) => !seenLabels.includes(s));
    assert(lacking.length === 0, `the default menu for an owner lacks ${show(lacking)}; entries: ${show(seenLabels)} (plan U1)`);
    const ddText = text(dd);
    const noAppearanceGlyph = appearance.filter((g) => !ddText.includes(g));
    assert(noAppearanceGlyph.length === 0, `the default menu draws every Appearance glyph; missing ${show(noAppearanceGlyph)} (plan U1)`);
    const current = all(env.tree, (n) => ![undefined, null, false, 'false'].includes(n.props['aria-current']));
    assert(current.length === 0, `the default menu marks no current entry; got ${show(current.map((n) => norm(text(n))))} (plan U1)`);
    const own = ownTexts(dd);
    assert(own[0] === READER_NAME, `the default menu's first line is the reader's name, with no head line; got ${show(own.slice(0, 3))} (plan U1)`);
    const at = own.indexOf(W.searchingAs);
    const want = [W.searchingAs, HOUSE_NAME, W.myWot, W.personal[0]];
    assert(at >= 0 && show(own.slice(at, at + 4)) === show(want),
      `under "${W.searchingAs}" the default menu holds its two choices and then the first link, and no other line; got ${show(own.slice(Math.max(at, 0), Math.max(at, 0) + 4))}, want ${show(want)} (plan U1)`);
    cleanRun(env, stage, 'the default menu');
  });
});

test('U2: the account button carries aria-expanded, false while the menu is closed and true while it is open', async () => {
  await onStage({}, async (stage) => {
    const env = await mountIt(USER_MENU, { user: userOf('owner', OWNER), login, logout }, newSeen(), stage);
    const closed = accountButtonOf(env.tree);
    assert(closed, 'no account button (.bs-usermenu-avatar-btn) in the menu');
    assert(ariaBool(closed.props['aria-expanded']) === false,
      `the closed menu's account button carries aria-expanded ${show(closed.props['aria-expanded'])}; want false (ADR Decision 5, "On every page the account button also gets aria-expanded"; plan U2)`);
    await press(env, closed);
    const open = accountButtonOf(env.tree);
    assert(dropdownOf(env.tree), 'pressing the account button opened no menu');
    assert(ariaBool(open.props['aria-expanded']) === true,
      `the open menu's account button carries aria-expanded ${show(open.props['aria-expanded'])}; want true (ADR Decision 5; plan U2)`);
    await press(env, open);
    const again = accountButtonOf(env.tree);
    assert(!dropdownOf(env.tree) && ariaBool(again.props['aria-expanded']) === false,
      `a second press closes the menu and sets aria-expanded back to false; got ${show(again.props['aria-expanded'])} (ADR Decision 5; plan U2)`);
    cleanRun(env, stage, 'the menu');
  });
});

test('U3: Esc closes the open account menu and puts focus back on the account button', async () => {
  await onStage({}, async (stage) => {
    const env = await mountIt(USER_MENU, { user: userOf('owner', OWNER), login, logout }, newSeen(), stage);
    const where = (el) => {
      const n = stage.dom.hostOf(el);
      if (!n) return el === stage.doc.body ? 'the page' : 'an element no longer in the page';
      return isAccountButton(n) ? 'the account button' : `<${n.type}> ${show(norm(text(n)).slice(0, 40))}`;
    };
    // Esc from the account button just pressed, then from a link inside the open menu (where Tab takes focus). Where
    // the menu itself put focus on opening, Esc starts there instead.
    for (const from of ['the account button', 'a link inside the menu']) {
      stage.doc.activeElement = stage.doc.body;
      const dd = await openMenu(env, `the menu, Esc from ${from}`);
      if (from === 'a link inside the menu') {
        const link = all(dd, (n) => n.type === 'a')[0];
        assert(link, 'the open menu holds no link to put focus on');
        stage.doc.activeElement = stage.dom.nodeOf(link);
      } else if (!stage.dom.hostOf(stage.doc.activeElement)) {
        stage.doc.activeElement = stage.dom.nodeOf(accountButtonOf(env.tree));
      }
      stage.doc.focusedOn = undefined;
      const threw = await pressKey(env, 'Escape');
      assert(threw.length === 0, `Esc from ${from}: a handler threw: ${threw.map(firstLine).join('; ')}`);
      assert(!dropdownOf(env.tree), `Esc from ${from} left the account menu open; want it closed, as AppearanceControl's popover closes (ADR Decision 5; plan U3)`);
      assert(isAccountButton(stage.dom.hostOf(stage.doc.activeElement)),
        `after Esc from ${from}, focus goes back to the account button; it stands on ${where(stage.doc.activeElement)} (ADR Decision 5; plan U3)`);
      // A fake node knows only its place, which a later element may take: the last focus() the Esc made, on an element
      // in the page, went to the account button itself.
      const last = stage.doc.focusedOn;
      assert(!last || isAccountButton(last),
        `after Esc from ${from}, focus goes back to the account button; the last focus() went to <${last && last.type}> ${show(last ? norm(text(last)).slice(0, 40) : '')} (class ${show(last ? String(last.props.className || '') : '')}), and the account button only took that element's place afterwards (ADR Decision 5; plan U3)`);
    }
    cleanRun(env, stage, 'the menu');
  });
});

test('U4: the Explorer\'s six props hide the alerts, name the button, add the note and the head line, mark the current entry and drop every glyph', async () => {
  const W = words();
  // A narrow window, so a head line kept to narrow windows by JavaScript renders too (Decision 5; the CSS cut is a browser check).
  await onStage({ wide: false }, async (stage) => {
    const props = {
      user: userOf('owner', OWNER), login, logout,
      showAlerts: false, buttonLabel: W.X5, searchingAsNote: W.X6, currentKey: 'explorer', headNote: HOST, showIcons: false,
    };
    const env = await mountIt(USER_MENU, props, newSeen(), stage);
    const stubs = alertStubs(env.tree).map((n) => n.props['data-stub']);
    assert(stubs.length === 0, `with showAlerts false the menu renders no alert; got ${show(stubs)} (ADR Decision 5; plan U4)`);
    const btn = accountButtonOf(env.tree);
    assert(btn, 'no account button (.bs-usermenu-avatar-btn) in the menu');
    assert(accessibleName(btn, env.tree) === W.X5, `buttonLabel names the account button "${W.X5}" (X5); its accessible name is ${show(accessibleName(btn, env.tree))} (ADR Decision 5; plan U4)`);
    // The letter is hidden from assistive technology: what the button reads outside aria-hidden is nothing, or X5 itself
    // as visually hidden text.
    const heard = norm(visibleText(btn));
    assert(heard === '' || heard === W.X5, `the account button hides its letter from assistive technology; it reads ${show(heard)} outside aria-hidden (ADR Decision 7, the account button; plan U4)`);
    const dd = await openMenu(env, 'the Explorer\'s menu');
    const own = ownTexts(dd);
    assert(own[0] === HOST, `headNote is the open menu's first line; the first lines are ${show(own.slice(0, 3))}, want ${show(HOST)} first (ADR Decision 5; plan U4)`);
    const note = own.indexOf(W.X6);
    const searching = own.indexOf(W.searchingAs);
    const firstLink = own.indexOf(W.personal[0]);
    assert(note >= 0 && own.filter((s) => s === W.X6).length === 1, `searchingAsNote shows X6 once in the open menu; lines: ${show(own)} (ADR Decision 5; plan U4)`);
    assert(searching >= 0 && note > searching && (firstLink < 0 || note < firstLink),
      `X6 stands under "${W.searchingAs}", before the links; it stands at ${note}, "${W.searchingAs}" at ${searching}, "${W.personal[0]}" at ${firstLink} (ADR Decision 5; plan U4)`);
    const current = all(env.tree, (n) => n.props['aria-current'] === 'page');
    assert(current.length === 1, `currentKey 'explorer' marks exactly one entry aria-current="page"; got ${current.length} (ADR Decision 5; plan U4)`);
    const cur = current[0];
    // Plain text (ADR Decision 5; the design guide): the element carrying aria-current="page" is no <a>, with an href or
    // without, no button, and has no link, button or menuitem role, nor holds one; and no such element reads "Explorer"
    // around it (next check). The page suite's P6 asks the same of the element itself.
    assert(norm(text(cur)) === W.explorer,
      `the current entry reads "${W.explorer}"; it reads ${show(norm(text(cur)))} (ADR Decision 5; plan U4)`);
    const notPlain = all(cur, isAnchorOrControl).map((n) => `<${n.type}>${n.props.href != null ? ` href=${show(n.props.href)}` : ''}${n.props.role ? ` role=${show(n.props.role)}` : ''}`);
    assert(notPlain.length === 0,
      `the current entry is plain text (ADR Decision 5: drawn as plain text with aria-current="page"): the element carrying aria-current="page" is not an <a> (with or without href), not a button, and has no role link, button or menuitem, nor holds such an element; the current entry is <${cur.type}>, and these break the rule: ${notPlain.join(', ')} (plan U4)`);
    const explorerLinks = all(dd, (n) => isAnchorOrControl(n) && label(text(n)) === W.explorer);
    assert(explorerLinks.length === 0, `the current entry sits in no link as well; found ${explorerLinks.length} <a> (with or without href), button or link, button or menuitem role reading "${W.explorer}": ${show(explorerLinks.map((n) => `<${n.type}>`))} (ADR Decision 5; plan U4)`);
    // Every entry is there, so "each reads its label alone" and "no glyph" below cover the whole menu.
    const wantEntries = [...W.personal, ...W.dest, ...W.account, W.pins, W.settings];
    const entryLabels = entriesOf(dd).map((n) => label(text(n)));
    const absent = wantEntries.filter((s) => !entryLabels.includes(s));
    assert(absent.length === 0, `with the Explorer's props the open menu still shows every entry; it lacks ${show(absent)}; entries: ${show(entryLabels)} (ADR Decision 5; plan U4)`);
    const absentChoices = W.appearanceLabels.filter((s) => !own.includes(s));
    assert(absentChoices.length === 0, `with showIcons false the open menu still holds the Appearance choices as words; it lacks ${show(absentChoices)} (ADR Decision 5; plan U4)`);
    const allowed = new Set(wantEntries);
    const notAlone = entriesOf(dd).map((n) => text(n).trim()).filter((s) => !allowed.has(s));
    assert(notAlone.length === 0, `with showIcons false each entry reads its label alone; these do not: ${show(notAlone)} (ADR Decision 5; plan U4)`);
    for (const word of [W.pins, W.settings]) {
      const hits = all(dd, (n) => (n.type === 'a' || n.type === 'button') && label(text(n)) === word);
      assert(hits.length === 1 && text(hits[0]).trim() === word, `"${word}" reads alone with showIcons false; got ${show(hits.map((n) => text(n)))} (ADR Decision 5; plan U4)`);
    }
    const left = glyphsIn(text(dd), appearanceGlyphs());
    assert(left.length === 0, `with showIcons false the open menu holds no glyph; it holds ${show(left)} (ADR Decision 5; plan U4)`);
    cleanRun(env, stage, 'the Explorer\'s menu');
  });
});

test('U5: the open account menu shows "Explorer" right after "Tapestry Dashboard" for an owner and an admin, and not for a guest', async () => {
  const W = words();
  await onStage({}, async (stage) => {
    const guestEnv = await mountIt(USER_MENU, { user: userOf('guest', GUEST), login, logout }, newSeen(), stage);
    const guestDd = await openMenu(guestEnv, 'the guest\'s menu');
    const guestLabels = entriesOf(guestDd).map((n) => label(text(n)));
    const g0 = guestLabels.indexOf(W.todayDest[0]);
    assert(g0 >= 0 && show(guestLabels.slice(g0, g0 + W.todayDest.length)) === show(W.todayDest),
      `a guest's open menu shows today's four destinations, in order; entries: ${show(guestLabels)}, want ${show(W.todayDest)} together (ADR Decision 6; plan U5)`);
    const guestHits = guestLabels.concat(ownTexts(guestDd).map(label)).filter((s) => s === W.explorer);
    assert(guestHits.length === 0, `a guest's open menu shows no "${W.explorer}" entry; it shows it ${guestHits.length} time(s) (ADR Decision 6; plan U5)`);
    cleanRun(guestEnv, stage, 'the guest\'s menu');
    for (const [classification, pubkey] of [['owner', OWNER], ['admin', ADMIN]]) {
      const env = await mountIt(USER_MENU, { user: userOf(classification, pubkey), login, logout }, newSeen(), stage);
      const dd = await openMenu(env, `the ${classification}'s menu`);
      const entries = entriesOf(dd);
      const labels = entries.map((n) => label(text(n)));
      const at = labels.indexOf(W.explorer);
      assert(at >= 0, `the ${classification}'s open menu shows no "${W.explorer}" entry; entries: ${show(labels)} (ADR Decision 6; plan U5)`);
      assert(at === labels.indexOf(W.dashboard) + 1, `in the ${classification}'s menu "${W.explorer}" stands at ${at}; want it right after "${W.dashboard}": ${show(labels)} (ADR Decision 6; plan U5)`);
      const link = entries[at];
      assert(link.type === 'a' && link.props.href === EXPLORER_PATH, `the ${classification}'s "${W.explorer}" entry links to ${EXPLORER_PATH}; got <${link.type}> href=${show(link.props.href)} (ADR Decision 6; plan U5)`);
      assert(text(link).includes(TELESCOPE), `on the product's other pages the "${W.explorer}" entry carries its glyph as its siblings do; it reads ${show(text(link))} (ADR Decision 6; plan U5)`);
      cleanRun(env, stage, `the ${classification}'s menu`);
    }
  });
});

test('U6: Esc with focus outside the open account menu closes the menu and leaves focus where it is', async () => {
  await onStage({}, async (stage) => {
    // A button of the page beside the menu, such as "Try again" in a failure panel, reached by a Tab past "Sign out":
    // no handler closes the menu when focus leaves it, so Tab leaves it open (ADR Amendment 2 item 1).
    const env = await mountIt(USER_MENU, { user: userOf('owner', OWNER), login, logout }, newSeen(), stage,
      (h, menu) => h('div', null, menu, h('button', { type: 'button', className: 'u6-outside' }, 'Try again')));
    const isOutside = (n) => !!n && n.type === 'button' && hasClass(n, 'u6-outside');
    const where = (el) => {
      if (el === stage.doc.body) return 'the page';
      if (!el) return 'nothing';
      const n = stage.dom.hostOf(el);
      if (!n) return 'an element no longer in the page';
      if (isOutside(n)) return 'the button outside the menu';
      return isAccountButton(n) ? 'the account button' : `<${n.type}> ${show(norm(text(n)).slice(0, 40))}`;
    };
    stage.doc.activeElement = stage.doc.body;
    await openMenu(env, 'the menu, Esc with focus outside it');
    const outside = all(env.tree, isOutside)[0];
    assert(outside, 'the test renders a button beside the menu');
    stage.doc.activeElement = stage.dom.nodeOf(outside);
    assert(stage.doc.activeElement && !stage.dom.nodeOf(all(env.tree, (n) => hasClass(n, 'bs-usermenu'))[0]).contains(stage.doc.activeElement),
      'the button beside the menu stands outside the menu');
    stage.doc.focusedOn = undefined;
    const threw = await pressKey(env, 'Escape');
    assert(threw.length === 0, `Esc with focus outside the menu: a handler threw: ${threw.map(firstLine).join('; ')}`);
    assert(!dropdownOf(env.tree), 'Esc with focus outside the open menu left the menu open; want it closed (ADR Amendment 2 item 1; plan U6)');
    const btn = accountButtonOf(env.tree);
    assert(btn && ariaBool(btn.props['aria-expanded']) === false,
      `after Esc with focus outside the menu, the account button carries aria-expanded ${show(btn && btn.props['aria-expanded'])}; want false (ADR Decision 5; plan U6)`);
    assert(isOutside(stage.dom.hostOf(stage.doc.activeElement)),
      `after Esc with focus outside the menu, focus stays on that button; it moved to ${where(stage.doc.activeElement)} (ADR Amendment 2 item 1; plan U6)`);
    assert(stage.doc.focusedOn === undefined,
      `after Esc with focus outside the menu, nothing calls focus(); a focus() went to ${show(stage.doc.focusedOn && stage.doc.focusedOn.type)} (ADR Amendment 2 item 1; plan U6)`);
    cleanRun(env, stage, 'the menu');
  });
});

test('U7: Esc with focus on the page body, or on nothing, closes the open account menu and puts focus on the account button', async () => {
  await onStage({}, async (stage) => {
    const env = await mountIt(USER_MENU, { user: userOf('owner', OWNER), login, logout }, newSeen(), stage);
    const where = (el) => {
      if (el === stage.doc.body) return 'the page body';
      if (!el) return 'nothing';
      const n = stage.dom.hostOf(el);
      if (!n) return 'an element no longer in the page';
      return isAccountButton(n) ? 'the account button' : `<${n.type}> ${show(norm(text(n)).slice(0, 40))}`;
    };
    // A press of the account button in WebKit opens the menu and leaves focus on the page body (AppearanceControl.jsx
    // says so of its own button); the harness's press never moves focus, as WebKit's does not.
    for (const [from, focusOn] of [['the page body', stage.doc.body], ['nothing', null]]) {
      stage.doc.activeElement = stage.doc.body;
      await openMenu(env, `the menu, Esc with focus on ${from}`);
      stage.doc.activeElement = focusOn;
      stage.doc.focusedOn = undefined;
      const threw = await pressKey(env, 'Escape');
      assert(threw.length === 0, `Esc with focus on ${from}: a handler threw: ${threw.map(firstLine).join('; ')}`);
      assert(!dropdownOf(env.tree), `Esc with focus on ${from} left the account menu open; want it closed (ADR Decision 5; plan U7)`);
      const btn = accountButtonOf(env.tree);
      assert(btn && ariaBool(btn.props['aria-expanded']) === false,
        `after Esc with focus on ${from}, the account button carries aria-expanded ${show(btn && btn.props['aria-expanded'])}; want false (ADR Decision 5; plan U7)`);
      assert(isAccountButton(stage.dom.hostOf(stage.doc.activeElement)),
        `after Esc with focus on ${from}, focus goes to the account button; it stands on ${where(stage.doc.activeElement)} (ADR Amendment 2 item 1; plan U7)`);
      const last = stage.doc.focusedOn;
      assert(!last || isAccountButton(last),
        `after Esc with focus on ${from}, the last focus() went to <${last && last.type}>; want the account button (ADR Amendment 2 item 1; plan U7)`);
    }
    cleanRun(env, stage, 'the menu');
  });
});

// ── A: AppearanceControl (Decision 5) ───────────────────────────────────────────────────────────────────────────────

test('A1: AppearanceControl with showIcons false draws its menu and card choices as words alone; by default, and in the compact form, it keeps its glyphs', async () => {
  const W = words();
  const glyphs = appearanceGlyphs();
  const labels = W.appearanceLabels;
  await onStage({}, async (stage) => {
    const render = async (props) => {
      const env = await mountIt(APPEARANCE, props, newSeen(), stage);
      const radios = all(env.tree, (n) => n.props.role === 'radio');
      assert(radios.length === 3, `AppearanceControl ${show(props)} draws ${radios.length} choices, want 3`);
      cleanRun(env, stage, `AppearanceControl ${show(props)}`);
      return { env, radios };
    };
    // Guard halves: today's glyphs stay by default, and the compact form keeps them either way.
    for (const variant of ['menu', 'card']) {
      const { radios } = await render({ variant });
      radios.forEach((r, i) => {
        assert(text(r).includes(glyphs[i]) && label(text(r)) === labels[i],
          `by default the ${variant} form draws "${glyphs[i]}" and "${labels[i]}"; choice ${i} reads ${show(text(r))} (ADR Decision 5; plan A1)`);
      });
    }
    for (const props of [{ variant: 'compact' }, { variant: 'compact', showIcons: false }]) {
      const { radios } = await render(props);
      radios.forEach((r, i) => {
        assert(text(r).includes(glyphs[i]), `the compact form keeps its glyphs (${show(props)}); choice ${i} reads ${show(text(r))} (ADR Decision 5; plan A1)`);
      });
    }
    // The new prop: words alone in the menu and card forms.
    for (const variant of ['menu', 'card']) {
      const { env, radios } = await render({ variant, showIcons: false });
      const left = glyphsIn(text(env.tree), glyphs);
      assert(left.length === 0, `with showIcons false the ${variant} form draws no glyph; it draws ${show(left)} (ADR Decision 5; plan A1)`);
      radios.forEach((r, i) => {
        assert(norm(text(r)) === labels[i], `with showIcons false the ${variant} form keeps the label "${labels[i]}"; choice ${i} reads ${show(text(r))} (ADR Decision 5; plan A1)`);
      });
    }
  });
});

// ── H: the Tapestry menu, Header.jsx (Decision 6) ───────────────────────────────────────────────────────────────────

test('H1: the Tapestry menu shows the Explorer entry after the Tapestry Dashboard entry for an owner and an admin and goes to /explorer/concepts; a guest sees no such entry', async () => {
  const W = words();
  const wantDash = `${BAR_CHART} ${W.dashboard}`;
  const wantExplorer = `${TELESCOPE} ${W.explorer}`;
  await onStage({}, async (stage) => {
    const openHeader = async (classification, pubkey) => {
      const seen = newSeen();
      seen.auth = { user: userOf(classification, pubkey), loading: false, login, logout, refreshUser };
      const env = await mountIt(HEADER, { onToggleSidebar: () => {} }, seen, stage);
      const ub = all(env.tree, (n) => n.type === 'button' && hasClass(n, 'user-button'))[0];
      assert(ub, `the ${classification}'s Tapestry header has no account button (.user-button)`);
      await press(env, ub);
      const dd = all(env.tree, (n) => hasClass(n, 'user-dropdown'))[0];
      assert(dd, `pressing the ${classification}'s account button opened no Tapestry menu (.user-dropdown)`);
      return { env, seen, items: buttons(dd) };
    };
    const guest = await openHeader('guest', GUEST);
    const guestLabels = guest.items.map((b) => label(text(b)));
    const g0 = guestLabels.indexOf(W.todayDest[0]);
    assert(g0 >= 0 && show(guestLabels.slice(g0, g0 + W.todayDest.length)) === show(W.todayDest),
      `a guest's Tapestry menu shows today's four destinations, in order; items: ${show(guestLabels)} (ADR Decision 6; plan H1)`);
    const guestHits = guest.items.filter((b) => label(text(b)) === W.explorer);
    assert(guestHits.length === 0, `a guest's Tapestry menu shows no "${W.explorer}" entry (ADR Decision 6; plan H1)`);
    cleanRun(guest.env, stage, 'the guest\'s Tapestry menu');

    // The owner, then an admin: the entry is for both (ADR Decision 6, "one menu entry for the owner and admins").
    for (const [classification, pubkey] of [['owner', OWNER], ['admin', ADMIN]]) {
      const reader = await openHeader(classification, pubkey);
      const texts = reader.items.map((b) => norm(text(b)));
      const at = texts.indexOf(wantExplorer);
      assert(at >= 0, `the ${classification}'s Tapestry menu shows no "${wantExplorer}"; items: ${show(texts)} (ADR Decision 6; plan H1)`);
      assert(at === texts.indexOf(wantDash) + 1, `in the ${classification}'s Tapestry menu "${wantExplorer}" stands at ${at}; want it right after "${wantDash}": ${show(texts)} (ADR Decision 6; plan H1)`);
      await press(reader.env, reader.items[at]);
      assert(reader.seen.navigated[reader.seen.navigated.length - 1] === EXPLORER_PATH,
        `pressing the ${classification}'s "${wantExplorer}" navigates to ${EXPLORER_PATH}; it navigated to ${show(reader.seen.navigated)} (ADR Decision 6; plan H1)`);
      cleanRun(reader.env, stage, `the ${classification}'s Tapestry menu`);
    }
  });
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\ntapestry-explorer-read #1: the account menus\' Explorer entry and the shared menu\'s new props\n');
  const log = console.log;
  const warn = console.warn;
  const error = console.error;
  for (const t of tests) {
    console.warn = () => {};
    console.error = () => {};
    try {
      await t.fn();
      console.log = log;
      pass++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      console.log = log;
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  ✗ ${t.name}\n      ${err.message}`);
    } finally {
      console.warn = warn;
      console.error = error;
    }
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
