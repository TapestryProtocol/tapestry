'use strict';
/**
 * firmware-safety-switch #3 (Loom A12.15.c): the shared account menu's three additions, and the firmware safety switch
 * in the Explorer's account menu (ADR firmware-safety-switch/0003 §§ 1 and 2).
 *
 * Story: engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md
 * ADR:   engineering-team/decisions/firmware-safety-switch/0003-explorer-follows-firmware-safety.md
 * Plan:  engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-menu.test.js's, copied: BrainstormUserMenu and ExplorerFrame render
 * in Node through test/helpers/jsxRender.js, with a fake document and window (the window answers width media queries
 * for its width), a fake DOM over the rendered tree that records focus and attaches every ref in the harness's commit,
 * Esc sent as a browser sends it (to the focused element, up through React's handlers, then the document and the
 * window), a fetch stub that throws on any address it doesn't serve, and stubs for react-router-dom and the contexts.
 *
 * What this suite adds to the copy:
 *   - Two rules of the fake DOM, each what a browser does: focus() on a disabled control does nothing, and a focused
 *     control that turns disabled or leaves the page hands focus to the body (HTML's focus fixup). Its nodes also take
 *     scrollIntoView(), as a browser's do.
 *   - A press is made as Space or Enter makes it: focus on the control first, then its click, and a disabled control
 *     takes neither. The account button is pressed as the menu suite presses it, with no focus.
 *   - The fetch stub also serves GET /api/firmware-safety, from a per-case script of answers (an answer, a thrown
 *     fetch, or a held promise the case releases, so "while reading" can be seen), and PUT /api/firmware-safety,
 *     recording each body and headers and answering from a script, with a held promise for "while out". The answers'
 *     shapes are src/api/firmware-safety/index.js's own.
 *   - For the SG cases: FirmwareSafetyProvider (active true, the role, and an onReadStatus spy) around ExplorerFrame,
 *     with a gate holding owner or admin, inside the Explorer's real ToastProvider (so a toast would show), under a stub
 *     router whose useLocation().pathname a case changes. A probe beside the frame, under the provider, reads
 *     useFirmwareSafety() on every render.
 *   - A rejected promise nothing handles is recorded and fails the case it happens in.
 *
 * Every expected string is read at run time from the words file (product-team/guides/tapestry-explorer-design-words.md):
 * X6, X33, CH320 to CH329, and "Searching as" and "My Profile" from its section 6.3. The words "On" and "Off" are
 * CH320's second and third strings.
 *
 *   SM1..SM4   BrainstormUserMenu, rendered: today's menu with none of the new props; extraSection in a section of its
 *              own; openSignal; an Esc a host's group claims (component; ADR § 2)
 *   SG1..SG12  FirmwareSafetyProvider around ExplorerFrame, rendered: the owner's switch; an admin's; reading and a failed
 *              read; the confirm; turning off; turning on; failures; open on request; the state the pages read; a re-read
 *              per page; a narrow window; a gate answer (component; ADR §§ 1 and 2, AC-1 to AC-5, AC-9, AC-13)
 *   SG13       a confirm open when a click outside closes the menu closes with it, safety kept on: reopened by the
 *              account button or by openSwitch(), the switch shows with no confirm, and openSwitch() focuses the switch;
 *              a change already sending goes on (component; ADR § 2; review round 1, finding 3)
 *   SG14       the PUT's answer stands over a read out before it answered, one out when the PUT went and one sent while
 *              it was out (component; ADR § 1; review round 1, finding 7)
 *
 * Where the plan leaves a look to the build, this suite reads it as follows:
 *   - A half of the switch is drawn pressed when it, or an element inside it, carries the class is-active (the
 *     "Searching as" pair's own pressed class, BrainstormUserMenu.jsx), the class is-pressed, or data-pressed="true".
 *   - The skeleton bar is an element of the group with a class naming a skeleton (a class holding "skeleton"), or the
 *     Explorer's skeleton bar class explorer-bar (Skeleton.jsx).
 *   - "Disabled" is the disabled attribute or aria-disabled="true".
 *
 * EXPECTED NOW (pre-implementation): SM1 PASSES now. It guards today's menu, bare and with the Explorer's note under
 * "Searching as": the links follow "Searching as" directly, and Esc closes the menu. SM2 to SM4 FAIL now on the missing
 * props: SM2 and SM4 on a menu that draws no extraSection, SM3 on a change of openSignal that leaves the menu closed.
 * SG1 to SG12 FAIL now, each on its first check: ui/src/pages/explorer/FirmwareSafetyContext.jsx does not exist (ADR
 * § 1). FirmwareSafetyGroup.jsx (ADR § 2) is checked next. Each SG case loads both inside its own test, so the SM cases
 * keep running.
 *
 * EXPECTED NOW (review round 1's fixes, before them): SG13 FAILS on its first reopen: the confirm a click outside left
 * in the provider's state comes back. SG14 FAILS in its second half: a read sent while the PUT was out answers after it
 * and turns the switch back on. Its first half, a read out when the PUT went, PASSES now and guards that drop.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, text, all, press } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const UI = (p) => path.join(ROOT, 'ui/src', p);
const USER_MENU = UI('components/BrainstormUserMenu.jsx');
const FRAME = UI('pages/explorer/ExplorerFrame.jsx');
const CONTEXT = UI('pages/explorer/FirmwareSafetyContext.jsx');
const GROUP = UI('pages/explorer/FirmwareSafetyGroup.jsx');
const TOAST = UI('pages/explorer/ToastContext.jsx');
const FLOATING = path.join(ROOT, 'src/lib/explorerFloating.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR firmware-safety-switch/0003';

const HOST = 'graph.example.test';
const SAFETY_PATH = '/api/firmware-safety';
const START_PATH = '/explorer/concepts';

// Fixture keys, never a live key.
const OWNER = '1a'.repeat(32);
const ADMIN = '4d'.repeat(32);
const HOUSE = '2c'.repeat(32);
const SBA = '2b'.repeat(32);
const HOUSE_NAME = 'Hearth';
const READER_NAME = 'Ann';

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (p) => path.relative(ROOT, p);
const firstLine = (err) => String((err && err.message) || err).split(NL)[0];
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();
/** A menu line with any leading glyph and space taken off: "<glyph> My Profile" gives "My Profile". */
const label = (s) => norm(s).replace(/^[^\p{L}]+/u, '').trim();

/** Rejections nothing handled while the current case ran. */
let stray = [];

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
  /** A row's quoted strings in "Exact text", exactly n of them. */
  const exact = (id, n) => {
    const r = rows.get(id);
    assert(r, `the words file has no row ${id}`);
    const q = quoted(r['Exact text'] || '');
    assert(q.length === n, `the words file's row ${id} (line ${r.line}) holds ${q.length} quoted strings in "Exact text"; this suite reads ${n}: ${show(q)}`);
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
  const ch320 = exact('CH320', 3);
  const ch328 = exact('CH328', 4);
  for (const s of ch328.slice(2)) assert(s.includes('{state}'), `the words file's CH328 sentence ${show(s)} holds no {state} slot`);
  WORDS = {
    X6: exact('X6', 1)[0],
    tryAgain: exact('X33', 2)[0],
    searchingAs: pov[0],
    myProfile: personal[0],
    head: ch320[0],
    on: ch320[1],
    off: ch320[2],
    CH321: exact('CH321', 2),
    CH322: exact('CH322', 1)[0],
    CH323: exact('CH323', 1)[0],
    CH324: exact('CH324', 1)[0],
    CH325: exact('CH325', 2),
    CH326: exact('CH326', 1)[0],
    CH327: exact('CH327', 1)[0],
    CH328: ch328,
    CH329: exact('CH329', 2),
    CH507: exact('CH507', 1)[0],
    CH508: exact('CH508', 1)[0],
  };
  return WORDS;
}
/** CH328's sentence k (1 to 3) with {state} filled, as the graph holds it. */
const stillSentence = (W, k, state) => W.CH328[k].split('{state}').join(state);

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
  const mql = (q) => ({ matches: mediaHolds(q, width), media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false });
  return Object.assign(win, {
    document: doc,
    innerWidth: width,
    outerWidth: width,
    matchMedia: mql,
    requestAnimationFrame: (cb) => setTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
    location: { host: HOST, hostname: HOST, pathname: START_PATH, search: '', hash: '', origin: `https://${HOST}`, href: `https://${HOST}${START_PATH}` },
  });
}

// ── a fake DOM over the rendered tree ───────────────────────────────────────────────────────────────────────────────
// Copied from test/tapestry-explorer-menu.test.js: one fake node per place in the tree, refs attached in the harness's
// commit before that render's effects (React 19's ref cleanups included), every focus() recorded as
// document.activeElement, and contains, matches, closest and querySelector(All) read against the tree as it stands.
// Added here: focus() on a disabled control does nothing, and nodes take scrollIntoView().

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
  const kidsOf = (n) => (n.children || []).filter((c) => typeof c !== 'string');
  const below = (n) => { const out = []; const go = (x) => kidsOf(x).forEach((c) => { out.push(c); go(c); }); go(n); return out; };
  function index(tree = env && env.tree) {
    if (!tree || tree === indexed) return;
    indexed = tree;
    parents = new Map(); byPlace = new Map(); placeOf = new Map();
    const go = (n, parent, place) => {
      parents.set(n, parent); byPlace.set(place, n); placeOf.set(n, place);
      const rank = new Map();
      kidsOf(n).forEach((c) => {
        const sig = `${c.type}${c.props.key != null ? `:${c.props.key}` : ''}`;
        const k = rank.get(sig) || 0;
        rank.set(sig, k + 1);
        go(c, n, `${place}/${sig}#${k}`);
      });
    };
    go(tree, null, '');
  }
  function setRef(r, el) {
    if (typeof r === 'function') {
      if (el === null && cleanups.has(r)) { const done = cleanups.get(r); cleanups.delete(r); done(); return; }
      const out = r(el);
      if (el !== null && typeof out === 'function') cleanups.set(r, out);
    } else if (r && typeof r === 'object') r.current = el;
  }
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
      get children() { const n = hostOf(el); return n ? kidsOf(n).map(nodeOf) : []; },
      get firstElementChild() { return el.children[0] || null; },
      get disabled() { const n = hostOf(el); return !!n && n.props.disabled === true; },
      getAttribute: (k) => { const n = hostOf(el); return n ? attrOf(n, k) : null; },
      hasAttribute: (k) => { const n = hostOf(el); return !!n && attrOf(n, k) !== null; },
      contains: (o) => { const n = hostOf(el); const m = hostOf(o); return !!(n && m) && (n === m || below(n).includes(m)); },
      matches: (sel) => matches(hostOf(el), sel),
      closest: (sel) => { for (let p = hostOf(el); p && p.type !== '#root'; p = parents.get(p)) if (matches(p, sel)) return nodeOf(p); return null; },
      querySelector: (sel) => { const n = hostOf(el); const hit = n && below(n).find((d) => matches(d, sel)); return hit ? nodeOf(hit) : null; },
      querySelectorAll: (sel) => { const n = hostOf(el); return n ? below(n).filter((d) => matches(d, sel)).map(nodeOf) : []; },
      // A browser ignores focus() on a disabled control. focusedOn keeps the element the node stood for when focus() was
      // called, since a node only knows its place.
      focus: () => { const n = hostOf(el); if (n && n.props.disabled === true) return; doc.activeElement = el; doc.focusedOn = n; },
      blur: () => { if (doc.activeElement === el) doc.activeElement = doc.body; },
      scrollIntoView: () => {},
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
    pathOf(el) { const out = []; for (let p = hostOf(el); p && p.type !== '#root'; p = parents.get(p)) out.push(p); return out; },
    bind(e) { env = e; indexed = null; refs = new Map(); refTypes = new Map(); cleanups = new Map(); },
    boundTo: (e) => env === e,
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
/** HTML's focus fixup, run in each commit after refs are attached: a focused control that turned disabled, or left the
 *  page, hands focus to the body. */
function focusFixup(stage) {
  const a = stage.doc.activeElement;
  if (!a || a === stage.doc.body) return;
  const n = stage.dom.hostOf(a);
  if (!n || n.props.disabled === true) stage.doc.activeElement = stage.doc.body;
}

// ── the fetch stub: the menu's three reads, and the switch's two calls ─────────────────────────────────────────────

const answer = (status, body) => ({ status, body });
const READ_ON = answer(200, { success: true, on: true, source: 'default' });
const READ_OFF = answer(200, { success: true, on: false, source: 'owner' });
const NOW_OFF = answer(200, { success: true, on: false, source: 'owner' });
const NOW_ON = answer(200, { success: true, on: true, source: 'owner' });
const THROWS = { throws: true };
const READ_500 = answer(500, { success: false, error: 'Firmware safety could not be read.' });
const UNREADABLE = answer(500, { success: false, code: 'settings-unreadable', error: "This instance's settings file can't be read, so nothing was changed." });
const BAD_REQUEST = answer(400, { success: false, code: 'bad-request', error: 'Send { "on": true } or { "on": false }.' });
const GATE_ANSWER = (status) => answer(status, { success: false, error: status === 401 ? 'Not signed in' : 'Owner or admin only' });

function respond({ status, body }) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}
/** A held answer: the call waits until the case releases it with an answer (or THROWS). */
function hold() {
  const h = { isHold: true, reached: false };
  h.promise = new Promise((resolve, reject) => { h.resolve = resolve; h.reject = reject; });
  h.promise.catch(() => {});
  h.release = (a) => { if (a.throws) h.reject(new TypeError('Failed to fetch')); else h.resolve(respond(a)); };
  return h;
}
/** A call's headers as a plain object with lower-cased names, whatever form the caller passed. */
function headersOf(h) {
  if (!h) return {};
  if (typeof h.forEach === 'function' && typeof h.get === 'function') { const out = {}; h.forEach((v, k) => { out[String(k).toLowerCase()] = String(v); }); return out; }
  const entries = Array.isArray(h) ? h : Object.entries(h);
  return Object.fromEntries(entries.map(([k, v]) => [String(k).toLowerCase(), String(v)]));
}
/**
 * The account menu's three reads, and the switch's GET and PUT from the case's script (`f.script.get`, `f.script.put`:
 * answers taken in order; a GET past the script takes `getDefault`, and a PUT past it is unknown). Any other address
 * throws and is recorded.
 */
function makeFetch() {
  const calls = [];
  const unknown = [];
  const script = { get: [], put: [], getDefault: READ_ON };
  const menuAnswers = {
    '/api/user-prefs': () => ({ success: true, preferences: {} }),
    '/api/grapevine/preferences': () => ({ success: true, preferences: { povPubkey: HOUSE } }),
    '/api/profiles': () => ({ profiles: { [HOUSE]: { name: HOUSE_NAME } } }),
  };
  const fetch = async (url, init = {}) => {
    const u = new URL(String(url), `https://${HOST}`);
    const method = String(init.method || 'GET').toUpperCase();
    calls.push({ url: String(url), path: u.pathname, method, body: init.body, headers: headersOf(init.headers) });
    const ours = u.origin === `https://${HOST}`;
    if (ours && u.pathname === SAFETY_PATH && (method === 'GET' || method === 'PUT')) {
      const a = method === 'GET' ? (script.get.length ? script.get.shift() : script.getDefault) : script.put.shift();
      if (!a) {
        unknown.push(`${method} ${url} (the case scripted no answer for it)`);
        throw new Error(`the test's fetch stub has no scripted answer for ${method} ${url}`);
      }
      if (a.isHold) { a.reached = true; return a.promise; }
      if (a.throws) throw new TypeError('Failed to fetch');
      return respond(a);
    }
    const menu = ours && method === 'GET' && menuAnswers[u.pathname];
    if (!menu) {
      unknown.push(`${method} ${url}`);
      throw new Error(`the test's fetch stub knows no address ${method} ${url}`);
    }
    return respond({ status: 200, body: menu(u) });
  };
  return { fetch, calls, unknown, script };
}
const getsOf = (f) => f.calls.filter((c) => c.path === SAFETY_PATH && c.method === 'GET');
const putsOf = (f) => f.calls.filter((c) => c.path === SAFETY_PATH && c.method === 'PUT');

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
const onSignedOut = () => {};
const userOf = (classification, pubkey) => ({ pubkey, classification, profile: { name: READER_NAME }, assistantPubkey: null, ownAssistantPubkey: null });

/** The menu suite's stubs. `useLocation`, when given, stands in for the router's own (the SG cases' stub router). */
function stubMap(h, seen, { useLocation } = {}) {
  const navigate = (to) => { seen.navigated.push(to); };
  const location = { pathname: START_PATH, search: '', hash: '', state: null };
  const pov = { selectedPov: 'nosfabrica', setSelectedPov: (v) => { seen.pov.push(v); } };
  const appearance = { choice: 'system', resolved: 'light', setChoice: (v) => { seen.appearance.push(v); } };
  const config = { taPubkey: SBA };
  const auth = () => seen.auth;
  const Link = ({ to, children, replace, state, end, ...p }) => h('a', { ...p, href: typeof to === 'string' ? to : '#' }, children);
  return {
    'react-router-dom': {
      __esModule: true,
      Link,
      NavLink: Link,
      Navigate: ({ to }) => h('x-navigate', { to }),
      Outlet: () => null,
      useNavigate: () => navigate,
      useLocation: useLocation || (() => location),
      useParams: () => ({}),
      useSearchParams: () => [new URLSearchParams(''), () => {}],
    },
    'context/AuthContext': { __esModule: true, useAuth: auth },
    'context/PovContext': { __esModule: true, usePov: () => pov },
    'context/AppearanceContext': { __esModule: true, useAppearance: () => appearance },
    'context/ConfigContext': { __esModule: true, useConfig: () => config },
    'components/SetupAlert': { __esModule: true, default: () => h('span', { 'data-stub': 'setup-alert' }, 'setup alert stub') },
    'components/TopBarAlert': { __esModule: true, default: () => h('span', { 'data-stub': 'top-bar-alert' }, 'top bar alert stub') },
  };
}
const newSeen = (auth = null) => ({ navigated: [], pov: [], appearance: [], auth });

function loadDefault(env, file, id) {
  let mod;
  try { mod = env.load(file); } catch (err) {
    throw new Error(`${rel(file)} did not load in the render harness: ${firstLine(err)}${id ? ` (plan ${id})` : ''}`);
  }
  const d = mod && mod.default;
  assert(typeof d === 'function' || (d !== null && typeof d === 'object'), `${rel(file)} has no default export to render${id ? ` (plan ${id})` : ''}`);
  return d;
}
/** BrainstormUserMenu (or another default export), mounted; `wrap(h, el, env)` may put it inside a host of the case's. */
async function mountIt(file, props, seen, stage, wrap) {
  const env = jsxEnv({ stubs: (h) => stubMap(h, seen), onCommit: (tree) => { if (stage.dom.boundTo(env)) { stage.dom.attach(tree); focusFixup(stage); } } });
  const Component = loadDefault(env, file);
  env.stage = stage;
  stage.dom.bind(env);
  try {
    const el = env.h(Component, props);
    await env.mount(wrap ? wrap(env.h, el, env) : el);
  } catch (err) {
    throw new Error(`${rel(file)} threw while it rendered: ${firstLine(err)}`);
  }
  return env;
}

/**
 * The SG cases' page: FirmwareSafetyProvider (active, the role, an onReadStatus spy) around ExplorerFrame with a gate
 * holding the role, and a probe beside the frame that reads useFirmwareSafety(); inside the Explorer's ToastProvider,
 * under a stub router whose pathname `seen.go(path)` changes. Both new files are loaded here, inside the case.
 */
async function mountSafety(stage, { id, role = 'owner', start = START_PATH } = {}) {
  assert(fs.existsSync(CONTEXT),
    `${rel(CONTEXT)} does not exist yet; ${ADR} § 1 adds it, exporting FirmwareSafetyContext, FirmwareSafetyProvider, useFirmwareSafety, useSafetyFollow and DEFAULT_SAFETY (plan ${id}, "Names this plan fixes")`);
  assert(fs.existsSync(GROUP),
    `${rel(GROUP)} does not exist yet; ${ADR} § 2 adds it, the switch's group that ExplorerFrame hands the account menu as extraSection (plan ${id})`);
  require(FLOATING).resetFloatingListeners();
  const pubkey = role === 'admin' ? ADMIN : OWNER;
  // One auth value for the whole mount: ExplorerFrame's menu user follows its identity.
  const authValue = { user: { pubkey, profile: { name: READER_NAME } }, loading: false, login, logout };
  const seen = { readStatus: [], safety: null, go: null };
  let env = null;
  let LocationContext = null;
  const locationContext = () => LocationContext || (LocationContext = env.React.createContext({ pathname: start, search: '', hash: '', state: null, key: 'start' }));
  env = jsxEnv({
    stubs: (h) => stubMap(h, newSeen(authValue), { useLocation: () => env.React.useContext(locationContext()) }),
    onCommit: (tree) => { if (stage.dom.boundTo(env)) { stage.dom.attach(tree); focusFixup(stage); } },
  });
  let ctxMod;
  try { ctxMod = env.load(CONTEXT); } catch (err) {
    throw new Error(`${rel(CONTEXT)} did not load in the render harness: ${firstLine(err)} (plan ${id})`);
  }
  for (const name of ['FirmwareSafetyProvider', 'useFirmwareSafety']) {
    assert(typeof ctxMod[name] === 'function', `${rel(CONTEXT)} exports no ${name} (${ADR} § 1; plan ${id}, "Names this plan fixes")`);
  }
  loadDefault(env, GROUP, id);
  const Frame = loadDefault(env, FRAME, id);
  const { ToastProvider } = env.load(TOAST);
  const R = env.React;
  const h = env.h;
  function RouterShell({ children }) {
    const [pathname, setPathname] = R.useState(start);
    seen.go = setPathname;
    const value = R.useMemo(() => ({ pathname, search: '', hash: '', state: null, key: pathname }), [pathname]);
    return h(locationContext().Provider, { value }, children);
  }
  function Probe() {
    seen.safety = ctxMod.useFirmwareSafety();
    return null;
  }
  const onReadStatus = (status) => { seen.readStatus.push(status); };
  const gate = { state: role, pubkey, classification: role };
  env.stage = stage;
  stage.dom.bind(env);
  try {
    await env.mount(
      h(RouterShell, null,
        h(ToastProvider, null,
          h(ctxMod.FirmwareSafetyProvider, { active: true, role, onReadStatus },
            h(Frame, { gate, onSignedOut }, h('p', null, 'BODY')),
            h(Probe, null)))));
  } catch (err) {
    throw new Error(`ExplorerFrame inside FirmwareSafetyProvider threw while it rendered: ${firstLine(err)} (plan ${id})`);
  }
  return { env, seen };
}
/** No effect threw, no rejection went unhandled, and nothing fetched an address the stub does not know. */
function cleanRun(env, stage, what) {
  assert(env.errors.length === 0, `${what}: an effect threw: ${env.errors.map(firstLine).join('; ')}`);
  assert(stray.length === 0, `${what}: a rejected promise went unhandled: ${stray.map(firstLine).join('; ')}`);
  assert(stage.f.unknown.length === 0, `${what}: fetched an address the test does not know: ${show(stage.f.unknown)}`);
}

// ── reading the tree ────────────────────────────────────────────────────────────────────────────────────────────────

const hasClass = (n, c) => typeof n === 'object' && String(n.props.className || '').split(/\s+/).includes(c);
const classesOf = (n) => String((n && n.props && n.props.className) || '').split(/\s+/).filter(Boolean);
const kids = (n) => (n.children || []).filter((c) => typeof c !== 'string');
const ownText = (n) => (n.children || []).filter((c) => typeof c === 'string').join('');
const isAccountButton = (n) => !!n && n.type === 'button' && hasClass(n, 'bs-usermenu-avatar-btn');
const accountButtonOf = (tree) => all(tree, (n) => n.type === 'button' && hasClass(n, 'bs-usermenu-avatar-btn'))[0];
const dropdownOf = (tree) => all(tree, (n) => hasClass(n, 'bs-usermenu-dropdown'))[0];
/** Every host element under scope, in reading order. */
const inOrder = (scope) => all(scope, (n) => n.type !== '#root');
/** Does an element read exactly s, in all its text or in its own text? */
const readsAs = (s) => (n) => norm(text(n)) === s || norm(ownText(n)) === s;
/** The first element under scope, in reading order, that reads s; or undefined. */
const lineOf = (scope, s) => inOrder(scope).find(readsAs(s));
const holds = (scope, s) => !!scope && !!lineOf(scope, s);
/** Where an element stands in reading order under scope; -1 when it isn't there. */
const placeIn = (scope, node) => (node ? inOrder(scope).indexOf(node) : -1);
const buttonReading = (scope, s) => all(scope, (n) => n.type === 'button' && norm(text(n)) === s)[0];
const isDisabled = (n) => !!n && (n.props.disabled === true || attrOf(n, 'aria-disabled') === 'true');
const toastsOf = (tree) => all(tree, (n) => hasClass(n, 'explorer-toast-region'));
const alertsOf = (scope) => all(scope, (n) => n.props.role === 'alert');

/** The switch's group in the open menu: the one element with the class explorer-safety. */
function groupIn(env, id) {
  const dd = dropdownOf(env.tree);
  assert(dd, `${id}: the account menu is closed; the case expects it open`);
  const groups = all(dd, (n) => hasClass(n, 'explorer-safety'));
  assert(groups.length === 1,
    `${id}: the open menu holds ${groups.length} element(s) with the class explorer-safety; want one, the switch's group (${ADR} § 2; plan "Names this plan fixes")`);
  return groups[0];
}
/** The one switch in the group: a button with role="switch". */
function switchIn(group, id) {
  const found = all(group, (n) => n.props.role === 'switch');
  assert(found.length === 1, `${id}: the group holds ${found.length} element(s) with role="switch"; want one (${ADR} § 2, decision 51; plan "Names this plan fixes")`);
  assert(found[0].type === 'button', `${id}: the switch is a <${found[0].type}>; want a button with role="switch" (plan "Names this plan fixes")`);
  return found[0];
}
const focusedHost = (stage) => stage.dom.hostOf(stage.doc.activeElement);
const focusIsOnSwitch = (stage) => { const n = focusedHost(stage); return !!n && n.props.role === 'switch'; };
function whereFocus(stage) {
  const el = stage.doc.activeElement;
  if (!el) return 'nothing';
  if (el === stage.doc.body) return 'the page body';
  const n = stage.dom.hostOf(el);
  if (!n) return 'an element no longer in the page';
  if (isAccountButton(n)) return 'the account button';
  return `<${n.type}${n.props.role ? ` role=${n.props.role}` : ''}> ${show(norm(text(n)).slice(0, 50))}`;
}

const PRESSED_CLASSES = ['is-active', 'is-pressed'];
const isPressedMark = (n) => classesOf(n).some((c) => PRESSED_CLASSES.includes(c)) || attrOf(n, 'data-pressed') === 'true';
/**
 * What's wrong with the switch against what it should show: aria-checked, aria-label CH320, the halves "On" and "Off"
 * drawn as elements, and only the half in force drawn pressed.
 */
function switchWrongs(sw, W, checked) {
  const wrong = [];
  if (attrOf(sw, 'aria-checked') !== String(checked)) wrong.push(`aria-checked is ${show(attrOf(sw, 'aria-checked'))}, want "${checked}"`);
  if (sw.props['aria-label'] !== W.head) wrong.push(`aria-label is ${show(sw.props['aria-label'])}, want "${W.head}" (CH320)`);
  const want = checked ? W.on : W.off;
  for (const word of [W.on, W.off]) {
    const half = all(sw, (x) => x !== sw && norm(text(x)) === word)[0];
    if (!half) { wrong.push(`it draws no half reading "${word}" (CH320) as an element of its own; it reads ${show(norm(text(sw)))}`); continue; }
    const pressed = inOrder(half).some(isPressedMark) || isPressedMark(half);
    if (word === want && !pressed) wrong.push(`the half "${word}" is in force and isn't drawn pressed (class ${PRESSED_CLASSES.join(' or ')}, or data-pressed="true")`);
    if (word !== want && pressed) wrong.push(`the half "${word}" isn't in force and is drawn pressed`);
  }
  return wrong;
}

async function openMenu(env, who) {
  const btn = accountButtonOf(env.tree);
  assert(btn, `${who}: no account button (.bs-usermenu-avatar-btn) in the menu`);
  await press(env, btn);
  const dd = dropdownOf(env.tree);
  assert(dd, `${who}: pressing the account button opened no menu (.bs-usermenu-dropdown)`);
  return dd;
}
/**
 * A press as Space or Enter makes it: focus on the control, then its click. A disabled control takes neither. Returns
 * whether a click handler ran.
 */
async function pressAsKey(env, node, what) {
  assert(node, `${what}: there is nothing to press`);
  if (node.props.disabled === true) { await env.settle(); return false; }
  const dn = env.stage.dom.nodeOf(node);
  if (dn) dn.focus();
  if (typeof node.props.onClick !== 'function') { await env.settle(); return false; }
  await node.props.onClick({ preventDefault() {}, stopPropagation() {}, target: dn || {}, currentTarget: dn || {} });
  await env.settle();
  return true;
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
    const route = dom.pathOf(target);
    for (const n of route) {
      if (stopped) break;
      ev.currentTarget = dom.nodeOf(n);
      threw.push(...ev.currentTarget.listeners.dispatch(type, ev));
    }
    for (const n of route) {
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
/** The PUT's body, read as JSON; null when it isn't JSON. */
function bodyOf(call) {
  try { return JSON.parse(String(call.body)); } catch { return null; }
}
/** What's wrong with one PUT against { on }: the method, exactly { on } as JSON, and a JSON content type. */
function putWrongs(call, on) {
  const wrong = [];
  const body = bodyOf(call);
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1 || body.on !== on) {
    wrong.push(`its body is ${show(call.body)}, want exactly ${show(JSON.stringify({ on }))}`);
  }
  if (!/application\/json/i.test(call.headers['content-type'] || '')) wrong.push(`it sends Content-Type ${show(call.headers['content-type'])}, want application/json, which the route's JSON body needs`);
  return wrong;
}

// ── SM: BrainstormUserMenu's three additions (ADR § 2) ──────────────────────────────────────────────────────────────

/** The open menu's sections around "Searching as": the section holding it, and the element right after it. */
function aroundSearchingAs(dd, who) {
  const sections = kids(dd);
  const at = sections.findIndex((n) => all(n, (x) => hasClass(x, 'bs-usermenu-pov-switch')).length > 0);
  assert(at >= 0, `${who}: the open menu holds no section with "Searching as" (.bs-usermenu-pov-switch)`);
  return { pov: sections[at], next: sections[at + 1], after: sections[at + 2] };
}
const firstLinkLabel = (n) => { const a = n && all(n, (x) => x.type === 'a')[0]; return a ? label(text(a)) : null; };

test('SM1: with none of the new props, the account menu renders as today: it opens only when pressed, the links follow the section holding "Searching as" directly, and Esc closes it', async () => {
  const W = words();
  const variants = [
    ['with only user, login and logout', { user: userOf('owner', OWNER), login, logout }],
    ['with the Explorer\'s note under "Searching as" and its other props', { user: userOf('owner', OWNER), login, logout, showAlerts: false, searchingAsNote: W.X6, currentKey: 'explorer', headNote: HOST, showIcons: false }],
  ];
  for (const [what, props] of variants) {
    await onStage({}, async (stage) => {
      const env = await mountIt(USER_MENU, props, newSeen(), stage);
      assert(!dropdownOf(env.tree), `the menu ${what} is closed when it mounts (plan SM1)`);
      const dd = await openMenu(env, `the menu ${what}`);
      const { pov, next } = aroundSearchingAs(dd, `the menu ${what}`);
      if (props.searchingAsNote) {
        assert(holds(pov, W.X6), `the menu ${what}: X6 stands in the section holding "${W.searchingAs}" (plan SM1)`);
      }
      assert(next && hasClass(next, 'bs-usermenu-section') && hasClass(next, 'bs-usermenu-links') && firstLinkLabel(next) === W.myProfile,
        `the menu ${what}: the section after "${W.searchingAs}" is the links, starting with "${W.myProfile}"; it is <${next && next.type}> class ${show(classesOf(next))} reading ${show(next ? norm(text(next)).slice(0, 60) : null)} (today's menu; plan SM1)`);
      const link = all(dd, (n) => n.type === 'a')[0];
      assert(link, `the menu ${what}: the open menu holds no link to put focus on`);
      stage.doc.activeElement = stage.dom.nodeOf(link);
      const threw = await pressKey(env, 'Escape');
      assert(threw.length === 0, `the menu ${what}: a handler threw on Esc: ${threw.map(firstLine).join('; ')}`);
      assert(!dropdownOf(env.tree), `the menu ${what}: Esc from a link inside it left the menu open; want it closed, as today (plan SM1)`);
      cleanRun(env, stage, `the menu ${what}`);
    });
  }
});

test('SM2: extraSection is drawn in a bs-usermenu-section of its own, directly after the section holding "Searching as" and X6, and before the personal links', async () => {
  const W = words();
  await onStage({}, async (stage) => {
    // extraSection is an element of the environment's own, so the wrap draws the menu with it.
    const props = { user: userOf('owner', OWNER), login, logout, searchingAsNote: W.X6, showIcons: false };
    const env = await mountIt(USER_MENU, props, newSeen(), stage, (h, el) => h(el.type, { ...el.props, extraSection: h('div', { className: 'sm-extra' }, h('span', null, 'host group')) }));
    const dd = await openMenu(env, 'the menu with an extraSection');
    const extras = all(env.tree, (n) => hasClass(n, 'sm-extra'));
    assert(extras.length === 1,
      `extraSection is drawn once in the open menu; it is drawn ${extras.length} time(s) (${ADR} § 2, "extraSection (a node, default null): drawn in a bs-usermenu-section of its own"; plan SM2)`);
    const { pov, next, after } = aroundSearchingAs(dd, 'the menu with an extraSection');
    assert(holds(pov, W.X6), `X6 stands in the section holding "${W.searchingAs}" (plan SM2)`);
    const own = next && hasClass(next, 'bs-usermenu-section') && kids(next).length === 1 && kids(next)[0] === extras[0] && norm(ownText(next)) === '';
    assert(own,
      `the element right after the section holding "${W.searchingAs}" and X6 is a bs-usermenu-section holding extraSection alone; it is <${next && next.type}> class ${show(classesOf(next))} holding ${show(next ? kids(next).map((k) => `<${k.type}.${classesOf(k).join('.')}>`) : null)} (${ADR} § 2; plan SM2)`);
    assert(after && firstLinkLabel(after) === W.myProfile,
      `the personal links, starting with "${W.myProfile}", follow extraSection's section; next comes ${show(after ? norm(text(after)).slice(0, 60) : null)} (${ADR} § 2; plan SM2)`);
    cleanRun(env, stage, 'the menu with an extraSection');
  });
});

test('SM3: openSignal opens the closed menu when it changes after mount; mounting with a value of 3 leaves the menu closed', async () => {
  await onStage({}, async (stage) => {
    const host = {};
    const env = await mountIt(USER_MENU, { user: userOf('owner', OWNER), login, logout }, newSeen(), stage, (h, el, e) => {
      function SignalHost({ menu }) {
        const [signal, setSignal] = e.React.useState(3);
        host.setSignal = setSignal;
        return h(menu.type, { ...menu.props, openSignal: signal });
      }
      return h(SignalHost, { menu: el });
    });
    assert(!dropdownOf(env.tree), `mounted with openSignal 3, the menu stays closed (${ADR} § 2, "when it changes after mount, the menu opens"; plan SM3)`);
    host.setSignal(4);
    await env.settle();
    assert(dropdownOf(env.tree), `openSignal changed from 3 to 4 after mount, and the menu stayed closed; want it open (${ADR} § 2, closeSignal's mirror; plan SM3)`);
    await press(env, accountButtonOf(env.tree));
    assert(!dropdownOf(env.tree), 'a press of the account button closes the open menu (plan SM3)');
    host.setSignal(5);
    await env.settle();
    assert(dropdownOf(env.tree), `openSignal changed again, from 4 to 5, and the closed menu stayed closed; want it open again (${ADR} § 2; plan SM3)`);
    cleanRun(env, stage, 'the menu with openSignal');
  });
});

test('SM4: an Esc whose event a handler inside extraSection called preventDefault() on leaves the menu open, and the next Esc closes it', async () => {
  await onStage({}, async (stage) => {
    const claim = { left: 1, ran: 0 };
    const onKeyDown = (e) => {
      claim.ran += 1;
      if (e.key === 'Escape' && claim.left > 0) { claim.left -= 1; e.preventDefault(); }
    };
    const env = await mountIt(USER_MENU, { user: userOf('owner', OWNER), login, logout }, newSeen(), stage,
      (h, el) => h(el.type, { ...el.props, extraSection: h('div', { className: 'sm-extra' }, h('button', { type: 'button', className: 'sm-claim', onKeyDown }, 'host control')) }));
    await openMenu(env, 'the menu with a group that claims Esc');
    const control = all(env.tree, (n) => n.type === 'button' && hasClass(n, 'sm-claim'))[0];
    assert(control, `the open menu draws no extraSection, so the group's Esc handler can't run (${ADR} § 2; plan SM4)`);
    stage.doc.activeElement = stage.dom.nodeOf(control);
    let threw = await pressKey(env, 'Escape');
    assert(threw.length === 0, `a handler threw on the first Esc: ${threw.map(firstLine).join('; ')}`);
    assert(claim.ran >= 1 && claim.left === 0, `the group's keydown handler ran on the first Esc and called preventDefault() (the case's own check; ran ${claim.ran} time(s))`);
    assert(dropdownOf(env.tree),
      `an Esc the group inside extraSection called preventDefault() on closed the menu; want the menu open, its document handler returning at once when e.defaultPrevented (${ADR} § 2, "Esc"; plan SM4)`);
    const still = all(env.tree, (n) => n.type === 'button' && hasClass(n, 'sm-claim'))[0];
    if (still) stage.doc.activeElement = stage.dom.nodeOf(still);
    threw = await pressKey(env, 'Escape');
    assert(threw.length === 0, `a handler threw on the second Esc: ${threw.map(firstLine).join('; ')}`);
    assert(!dropdownOf(env.tree), `the next Esc, which no handler claimed, left the menu open; want it closed (${ADR} § 2; plan SM4)`);
    cleanRun(env, stage, 'the menu with a group that claims Esc');
  });
});

// ── SG: the switch's group in the Explorer's account menu (ADR §§ 1 and 2) ──────────────────────────────────────────

test('SG1 [AC-1, AC-13]: for the owner, the frame sends one GET; the open menu holds the group, head "Firmware safety", after "Searching as" and X6 and before "My Profile"; the switch reads checked, "On" and "Off", "On" pressed, with CH321\'s first form under it and no CH322', async () => {
  const W = words();
  await onStage({}, async (stage) => {
    stage.f.script.get.push(READ_ON);
    const { env } = await mountSafety(stage, { id: 'SG1' });
    assert(getsOf(stage.f).length === 1, `the frame opens with the gate open and sends one GET ${SAFETY_PATH}; it sent ${getsOf(stage.f).length} (${ADR} § 1, "It sends the GET when active turns true"; plan SG1)`);
    const dd = await openMenu(env, 'SG1, the owner\'s menu');
    assert(getsOf(stage.f).length === 1, `opening the menu sends no second GET; ${getsOf(stage.f).length} were sent (${ADR} § 1; plan SG1)`);
    const group = groupIn(env, 'SG1');
    const head = all(group, (n) => readsAs(W.head)(n) && n.props.role !== 'switch')[0];
    assert(head, `the group's head reads "${W.head}" (CH320); the group reads ${show(norm(text(group)).slice(0, 120))} (guide, "The switch in the account menu"; plan SG1)`);
    const iSearching = placeIn(dd, lineOf(dd, W.searchingAs));
    const iNote = placeIn(dd, lineOf(dd, W.X6));
    const iGroup = placeIn(dd, group);
    const iProfile = placeIn(dd, lineOf(dd, W.myProfile));
    assert(iSearching >= 0 && iNote > iSearching && iGroup > iNote && iProfile > iGroup,
      `the group stands after "${W.searchingAs}" and X6, and before "${W.myProfile}"; in reading order they stand at ${show({ searchingAs: iSearching, X6: iNote, group: iGroup, myProfile: iProfile })} (${ADR} § 2; guide decision 50; plan SG1)`);
    const sw = switchIn(group, 'SG1');
    assert(placeIn(group, head) < placeIn(group, sw), `the head "${W.head}" stands over the switch (plan SG1)`);
    const wrong = switchWrongs(sw, W, true);
    assert(wrong.length === 0, `the owner's switch, with safety on: ${wrong.join('; ')} (${ADR} § 2, decision 51; plan SG1)`);
    assert(!isDisabled(sw), `the owner's switch is not disabled; it carries ${show({ disabled: sw.props.disabled, 'aria-disabled': sw.props['aria-disabled'] })} (plan SG1)`);
    const line = lineOf(group, W.CH321[0]);
    assert(line && placeIn(group, line) > placeIn(group, sw), `CH321's first form, "${W.CH321[0]}", stands under the switch (guide; plan SG1)`);
    assert(!holds(group, W.CH321[1]), 'with safety on the group shows no CH321 second form (plan SG1)');
    assert(!holds(env.tree, W.CH322), `the owner sees no CH322, "${W.CH322}" (plan SG1)`);
    cleanRun(env, stage, 'SG1');
  });
});

test('SG2 [AC-1]: an admin\'s switch carries aria-disabled="true", CH322 stands under CH321, and a press sends no PUT and opens no confirm', async () => {
  const W = words();
  await onStage({}, async (stage) => {
    stage.f.script.get.push(READ_ON);
    const { env } = await mountSafety(stage, { id: 'SG2', role: 'admin' });
    await openMenu(env, 'SG2, the admin\'s menu');
    let group = groupIn(env, 'SG2');
    const sw = switchIn(group, 'SG2');
    assert(attrOf(sw, 'aria-disabled') === 'true', `an admin's switch carries aria-disabled="true"; it carries ${show(sw.props['aria-disabled'])} (${ADR} § 2; plan SG2)`);
    assert(attrOf(sw, 'aria-checked') === 'true', `an admin's switch reads safety as on, as the GET answered; aria-checked is ${show(attrOf(sw, 'aria-checked'))} (plan SG2)`);
    const iLine = placeIn(group, lineOf(group, W.CH321[0]));
    const iOnly = placeIn(group, lineOf(group, W.CH322));
    assert(iLine >= 0 && iOnly > iLine, `CH322, "${W.CH322}", stands under CH321's first form; they stand at ${show({ CH321: iLine, CH322: iOnly })} (guide, "Who sees what"; plan SG2)`);
    await pressAsKey(env, sw, 'SG2, the admin\'s switch');
    group = groupIn(env, 'SG2');
    assert(putsOf(stage.f).length === 0, `an admin's press sends no PUT; it sent ${putsOf(stage.f).length} (${ADR} § 2, "For an admin: aria-disabled, and no press"; plan SG2)`);
    assert(!holds(env.tree, W.CH323), `an admin's press opens no confirm; "${W.CH323}" (CH323) shows (plan SG2)`);
    assert(attrOf(switchIn(group, 'SG2'), 'aria-checked') === 'true', 'after an admin\'s press the switch still reads checked (plan SG2)');
    cleanRun(env, stage, 'SG2');
  });
});

test('SG3 [AC-4]: a menu opened before the GET answers shows the head over a skeleton bar, with no switch and no CH321; a failed read (500, or a thrown fetch) shows CH329\'s alert with "Try again" and no CH321, and "Try again" sends a second GET whose success shows the switch', async () => {
  const W = words();
  for (const [failure, answerOf] of [['a 500', READ_500], ['a thrown fetch', THROWS]]) {
    await onStage({}, async (stage) => {
      const first = hold();
      stage.f.script.get.push(first, READ_ON);
      const { env } = await mountSafety(stage, { id: 'SG3' });
      assert(first.reached, `the frame sent its GET ${SAFETY_PATH} as it opened (plan SG3)`);
      await openMenu(env, 'SG3, the menu opened while reading');
      let group = groupIn(env, 'SG3');
      const head = lineOf(group, W.head);
      assert(head, `while reading, the group's head "${W.head}" stands (guide, "While the Explorer reads it"; plan SG3)`);
      const bars = all(group, (n) => classesOf(n).some((c) => /skeleton/.test(c) || c === 'explorer-bar' || c.startsWith('explorer-bar-')));
      assert(bars.length >= 1 && placeIn(group, bars[0]) > placeIn(group, head),
        `while reading, a skeleton bar stands under the head (an element with a class holding "skeleton", or explorer-bar); the group holds ${show(inOrder(group).map((n) => `<${n.type}.${classesOf(n).join('.')}>`))} (guide; plan SG3)`);
      assert(all(group, (n) => n.props.role === 'switch').length === 0, 'while reading, the group draws no switch (plan SG3)');
      assert(!holds(group, W.CH321[0]) && !holds(group, W.CH321[1]), 'while reading, the group shows no CH321 (plan SG3)');
      first.release(answerOf);
      await env.settle();
      group = groupIn(env, 'SG3');
      const panel = alertsOf(group).find((n) => holds(n, W.CH329[0]) && holds(n, W.CH329[1]));
      assert(panel,
        `after ${failure} on the GET, CH329's panel stands in the switch's place with role="alert": "${W.CH329[0]}" and "${W.CH329[1]}"; the group reads ${show(norm(text(group)).slice(0, 160))} (guide, "When the Explorer cannot read it"; plan SG3)`);
      const again = buttonReading(panel, W.tryAgain);
      assert(again, `CH329's panel holds "${W.tryAgain}" (X33) (plan SG3)`);
      assert(!holds(group, W.CH321[0]) && !holds(group, W.CH321[1]), `after ${failure}, CH321 does not show (guide; plan SG3)`);
      assert(all(group, (n) => n.props.role === 'switch').length === 0, `after ${failure}, the group draws no switch (plan SG3)`);
      await pressAsKey(env, again, `SG3, "${W.tryAgain}"`);
      assert(getsOf(stage.f).length === 2, `"${W.tryAgain}" sends a second GET; ${getsOf(stage.f).length} GET(s) went (${ADR} § 1; plan SG3)`);
      group = groupIn(env, 'SG3');
      const sw = switchIn(group, 'SG3');
      assert(attrOf(sw, 'aria-checked') === 'true' && holds(group, W.CH321[0]) && alertsOf(group).length === 0,
        `the second GET's success shows the switch, checked, with CH321's first form and no alert; aria-checked ${show(attrOf(sw, 'aria-checked'))}, alerts ${alertsOf(group).length} (plan SG3)`);
      cleanRun(env, stage, `SG3, ${failure}`);
    });
  }
});

test('SG4 [AC-2, AC-13]: the owner\'s press with safety on opens the confirm under the switch with CH323 focused, CH324, CH325 and CH326, sends nothing and keeps the switch checked; CH326 closes it with focus on the switch; Esc closes the confirm alone, and a second Esc the menu', async () => {
  const W = words();
  await onStage({}, async (stage) => {
    stage.f.script.get.push(READ_ON);
    const { env } = await mountSafety(stage, { id: 'SG4' });
    await openMenu(env, 'SG4, the owner\'s menu');
    await pressAsKey(env, switchIn(groupIn(env, 'SG4'), 'SG4'), 'SG4, the switch');
    let group = groupIn(env, 'SG4');
    const sw = switchIn(group, 'SG4');
    const title = lineOf(group, W.CH323);
    assert(title, `the owner's press with safety on opens the confirm, titled "${W.CH323}" (CH323), in the group; the group reads ${show(norm(text(group)).slice(0, 160))} (${ADR} § 2; guide decision 52; plan SG4)`);
    assert(placeIn(group, sw) < placeIn(group, title), 'the confirm stands under the switch (decision 52; plan SG4)');
    const focused = focusedHost(stage);
    assert(focused && norm(text(focused)) === W.CH323 && Number(focused.props.tabIndex) === -1,
      `on opening, focus goes to the confirm's title, which carries tabIndex -1; focus stands on ${whereFocus(stage)}${focused ? ` with tabIndex ${show(focused.props.tabIndex)}` : ''} (${ADR} § 2; plan SG4)`);
    const missing = [];
    if (!holds(group, W.CH324)) missing.push('CH324');
    if (!buttonReading(group, W.CH325[0])) missing.push(`the button "${W.CH325[0]}" (CH325)`);
    if (!buttonReading(group, W.CH326)) missing.push(`the button "${W.CH326}" (CH326)`);
    assert(missing.length === 0, `the confirm holds CH323, CH324, CH325 and CH326; it lacks ${missing.join(', ')} (plan SG4)`);
    const iKeep = placeIn(group, buttonReading(group, W.CH326));
    const iLine = placeIn(group, lineOf(group, W.CH321[0]));
    assert(iLine > iKeep, `CH321 stays, under the confirm; CH326 stands at ${iKeep} and CH321's first form at ${iLine} (guide, "Off asks once"; plan SG4)`);
    assert(attrOf(sw, 'aria-checked') === 'true', `with the confirm open, the switch still reads checked; aria-checked ${show(attrOf(sw, 'aria-checked'))} (plan SG4)`);
    assert(putsOf(stage.f).length === 0, `opening the confirm sends no PUT; ${putsOf(stage.f).length} went (plan SG4)`);

    await pressAsKey(env, buttonReading(group, W.CH326), `SG4, "${W.CH326}"`);
    group = groupIn(env, 'SG4');
    assert(!holds(group, W.CH323), `"${W.CH326}" closes the confirm (plan SG4)`);
    assert(putsOf(stage.f).length === 0, `"${W.CH326}" sends nothing; ${putsOf(stage.f).length} PUT(s) went (plan SG4)`);
    assert(focusIsOnSwitch(stage), `after "${W.CH326}", focus goes back to the switch; it stands on ${whereFocus(stage)} (${ADR} § 2; plan SG4)`);

    await pressAsKey(env, switchIn(group, 'SG4'), 'SG4, the switch again');
    assert(holds(groupIn(env, 'SG4'), W.CH323), 'a second press opens the confirm again (plan SG4)');
    let threw = await pressKey(env, 'Escape');
    assert(threw.length === 0, `a handler threw on Esc: ${threw.map(firstLine).join('; ')}`);
    assert(dropdownOf(env.tree), `Esc with the confirm open closed the whole menu; want the confirm closed alone and the menu open (${ADR} § 2, "Esc"; guide, "Keyboard, focus"; plan SG4)`);
    group = groupIn(env, 'SG4');
    assert(!holds(group, W.CH323), 'Esc closes the confirm (plan SG4)');
    assert(focusIsOnSwitch(stage), `after Esc closes the confirm, focus is on the switch; it stands on ${whereFocus(stage)} (plan SG4)`);
    assert(putsOf(stage.f).length === 0, 'Esc sends nothing (plan SG4)');
    threw = await pressKey(env, 'Escape');
    assert(threw.length === 0, `a handler threw on the second Esc: ${threw.map(firstLine).join('; ')}`);
    assert(!dropdownOf(env.tree), 'a second Esc closes the menu (plan SG4)');
    cleanRun(env, stage, 'SG4');
  });
});

test('SG5 [AC-2]: CH325 sends one PUT with the body exactly {"on":false}; while it is out CH325 reads "Turning safety off…" and it, CH326 and the switch are disabled; on its 200 the confirm goes, the switch reads off with "Off" pressed and CH321\'s second form, focus is on the switch, the menu stays open, and no toast shows', async () => {
  const W = words();
  await onStage({}, async (stage) => {
    const out = hold();
    stage.f.script.get.push(READ_ON);
    stage.f.script.put.push(out);
    const { env } = await mountSafety(stage, { id: 'SG5' });
    await openMenu(env, 'SG5, the owner\'s menu');
    await pressAsKey(env, switchIn(groupIn(env, 'SG5'), 'SG5'), 'SG5, the switch');
    const send = buttonReading(groupIn(env, 'SG5'), W.CH325[0]);
    assert(send, `the confirm holds "${W.CH325[0]}" (CH325) (plan SG5)`);
    await pressAsKey(env, send, `SG5, "${W.CH325[0]}"`);
    const puts = putsOf(stage.f);
    assert(puts.length === 1, `"${W.CH325[0]}" sends one PUT ${SAFETY_PATH}; ${puts.length} went (${ADR} § 1, confirm(); plan SG5)`);
    const wrongPut = putWrongs(puts[0], false);
    assert(wrongPut.length === 0, `the PUT: ${wrongPut.join('; ')} (ADR firmware-safety-switch/0002 § 1; plan SG5)`);
    let group = groupIn(env, 'SG5');
    const sending = buttonReading(group, W.CH325[1]);
    const wrongOut = [];
    if (!sending) wrongOut.push(`no button reads "${W.CH325[1]}" (CH325's second string)`);
    else if (!isDisabled(sending)) wrongOut.push(`"${W.CH325[1]}" isn't disabled`);
    if (buttonReading(group, W.CH325[0])) wrongOut.push(`"${W.CH325[0]}" still shows`);
    const keep = buttonReading(group, W.CH326);
    if (!keep || !isDisabled(keep)) wrongOut.push(`"${W.CH326}" ${keep ? 'isn\'t disabled' : 'is gone'}`);
    if (!isDisabled(switchIn(group, 'SG5'))) wrongOut.push('the switch isn\'t disabled');
    assert(wrongOut.length === 0, `while the PUT is out: ${wrongOut.join('; ')} (guide, "Sending off"; plan SG5)`);
    out.release(NOW_OFF);
    await env.settle();
    assert(dropdownOf(env.tree), `after safety turned off, the menu stays open (guide, "Off"; plan SG5)`);
    group = groupIn(env, 'SG5');
    assert(!holds(group, W.CH323), 'after safety turned off, the confirm is gone (plan SG5)');
    const wrong = switchWrongs(switchIn(group, 'SG5'), W, false);
    assert(wrong.length === 0, `after safety turned off, the switch: ${wrong.join('; ')} (plan SG5)`);
    assert(holds(group, W.CH321[1]) && !holds(group, W.CH321[0]), `after safety turned off, CH321 takes its second form, "${W.CH321[1]}" (plan SG5)`);
    assert(focusIsOnSwitch(stage), `after safety turned off, focus goes back to the switch; it stands on ${whereFocus(stage)} (${ADR} § 2, "After a change"; plan SG5)`);
    assert(toastsOf(env.tree).length === 0, `no toast shows after safety turned off (decision 53; plan SG5)`);
    assert(putsOf(stage.f).length === 1, 'one PUT, and no other, went (plan SG5)');
    cleanRun(env, stage, 'SG5');
  });
});

test('SG6 [AC-3]: with safety off, a press sends PUT {"on":true} at once with no confirm; while it is out the switch reads CH327 and is disabled; then "On" is pressed, CH321\'s first form shows, and focus is on the switch', async () => {
  const W = words();
  await onStage({}, async (stage) => {
    const out = hold();
    stage.f.script.get.push(READ_OFF);
    stage.f.script.put.push(out);
    const { env } = await mountSafety(stage, { id: 'SG6' });
    await openMenu(env, 'SG6, the owner\'s menu');
    let group = groupIn(env, 'SG6');
    const before = switchWrongs(switchIn(group, 'SG6'), W, false);
    assert(before.length === 0, `with safety off, the switch: ${before.join('; ')} (plan SG6)`);
    await pressAsKey(env, switchIn(group, 'SG6'), 'SG6, the switch');
    const puts = putsOf(stage.f);
    assert(puts.length === 1, `with safety off, a press sends one PUT at once; ${puts.length} went (${ADR} § 1, changeAsked; AC-3; plan SG6)`);
    const wrongPut = putWrongs(puts[0], true);
    assert(wrongPut.length === 0, `the PUT: ${wrongPut.join('; ')} (plan SG6)`);
    assert(!holds(env.tree, W.CH323), `turning safety on asks nothing; "${W.CH323}" (CH323) shows (AC-3; plan SG6)`);
    group = groupIn(env, 'SG6');
    const sending = switchIn(group, 'SG6');
    assert(norm(text(sending)).includes(W.CH327) && isDisabled(sending),
      `while the PUT is out, the switch reads "${W.CH327}" (CH327) and is disabled; it reads ${show(norm(text(sending)))}, disabled ${isDisabled(sending)} (guide, "On asks nothing"; plan SG6)`);
    out.release(NOW_ON);
    await env.settle();
    group = groupIn(env, 'SG6');
    const sw = switchIn(group, 'SG6');
    const wrong = switchWrongs(sw, W, true);
    assert(wrong.length === 0, `after safety turned on, the switch: ${wrong.join('; ')} (plan SG6)`);
    assert(!norm(text(sw)).includes(W.CH327), `after the answer the switch no longer reads "${W.CH327}" (plan SG6)`);
    assert(holds(group, W.CH321[0]) && !holds(group, W.CH321[1]), `after safety turned on, CH321 takes its first form (plan SG6)`);
    assert(focusIsOnSwitch(stage), `after safety turned on, focus is on the switch; it stands on ${whereFocus(stage)} (${ADR} § 2, "Focus stays on the switch when turning on"; plan SG6)`);
    assert(toastsOf(env.tree).length === 0, 'no toast shows after safety turned on (decision 53; plan SG6)');
    cleanRun(env, stage, 'SG6');
  });
});

test('SG7 [AC-4]: a change not made keeps the switch as the graph holds it under CH328\'s alert: settings-unreadable with "Try again", which sends the change again with no confirm; any other refusal with no "Try again"; the next press of the switch clears the panel. With no readable answer the panel stands alone with "Reload", and no switch', async () => {
  const W = words();
  /** CH328's panel in the group, its sentence k with {state}, and whether it carries "Try again". */
  const checkPanel = (env, k, state, withTryAgain, what) => {
    const group = groupIn(env, 'SG7');
    const unreached = k === 1;
    const title = unreached ? W.CH508 : W.CH328[0];
    const sentence = unreached ? W.CH328[1] : stillSentence(W, k, state);
    const panel = alertsOf(group).find((n) => holds(n, title) && holds(n, sentence));
    assert(panel,
      `${what}: CH328's panel stands under the switch with role="alert", "${title}" and "${sentence}"; the group reads ${show(norm(text(group)).slice(0, 200))} (guide, "Not changed"; plan SG7)`);
    const again = unreached ? buttonReading(panel, W.CH507) : buttonReading(panel, W.tryAgain);
    if (unreached) {
      assert(!!again && !buttonReading(group, W.tryAgain), `${what}: the panel holds "${W.CH507}" (CH507) and no "${W.tryAgain}" (X33)`);
    } else {
      assert(withTryAgain ? !!again : !buttonReading(group, W.tryAgain),
        `${what}: the panel ${withTryAgain ? 'holds' : 'holds no'} "${W.tryAgain}" (X33) (guide; plan SG7)`);
    }
    if (unreached) {
      assert(all(group, (n) => n.props && n.props.role === 'switch').length === 0 && !holds(group, W.CH321[0]) && !holds(group, W.CH321[1]),
        `${what}: no switch and no line, since nobody has read whether safety is on (${ADR} Amendment 3); the group reads ${show(norm(text(group)))}`);
      return again;
    }
    const sw = switchIn(group, 'SG7');
    assert(attrOf(sw, 'aria-checked') === String(state === 'on'), `${what}: the switch still reads what the graph holds, safety ${state}; aria-checked ${show(attrOf(sw, 'aria-checked'))} (AC-4; plan SG7)`);
    assert(!holds(group, W.CH323), `${what}: the panel stands in the confirm's place, and the confirm is gone (guide; plan SG7)`);
    const iSwitch = placeIn(group, sw);
    const iPanel = placeIn(group, panel);
    const iLine = placeIn(group, lineOf(group, W.CH321[state === 'on' ? 0 : 1]));
    assert(iSwitch < iPanel && iPanel < iLine, `${what}: the panel stands under the switch, and CH321 stays under it; they stand at ${show({ switch: iSwitch, panel: iPanel, CH321: iLine })} (guide; plan SG7)`);
    return again;
  };

  await onStage({}, async (stage) => {
    let reloads = 0;
    const prevReload = global.window.location.reload;
    global.window.location.reload = () => { reloads += 1; };
    try {
      stage.f.script.get.push(READ_ON);
      stage.f.script.put.push(THROWS);
      const { env } = await mountSafety(stage, { id: 'SG7' });
      await openMenu(env, 'SG7, the owner\'s menu');
      await pressAsKey(env, switchIn(groupIn(env, 'SG7'), 'SG7'), 'SG7, the switch');
      await pressAsKey(env, buttonReading(groupIn(env, 'SG7'), W.CH325[0]), `SG7, "${W.CH325[0]}"`);
      assert(putsOf(stage.f).length === 1, `"${W.CH325[0]}" sent one PUT (plan SG7)`);
      const reloadBtn = checkPanel(env, 1, 'on', false, 'a thrown fetch on turning off');
      assert(whereFocus(stage).includes(W.CH508), `focus is on the panel's title, since the switch it stood on is gone; it stands on ${whereFocus(stage)} (${ADR} Amendment 3)`);
      await pressAsKey(env, reloadBtn, `SG7, "${W.CH507}" after a thrown fetch`);
      assert(reloads === 1 && putsOf(stage.f).length === 1, `"${W.CH507}" reloads without sending a second PUT; reloads=${reloads} puts=${putsOf(stage.f).length}`);
      cleanRun(env, stage, 'SG7, thrown fetch');
    } finally {
      global.window.location.reload = prevReload;
    }
  });

  await onStage({}, async (stage) => {
    stage.f.script.get.push(READ_ON);
    stage.f.script.put.push(UNREADABLE, BAD_REQUEST);
    const { env } = await mountSafety(stage, { id: 'SG7' });
    await openMenu(env, 'SG7, the owner\'s menu');
    await pressAsKey(env, switchIn(groupIn(env, 'SG7'), 'SG7'), 'SG7, the switch');
    await pressAsKey(env, buttonReading(groupIn(env, 'SG7'), W.CH325[0]), `SG7, "${W.CH325[0]}"`);
    assert(putsOf(stage.f).length === 1, `"${W.CH325[0]}" sent one PUT (plan SG7)`);
    const again = checkPanel(env, 2, 'on', true, 'a 500 settings-unreadable');
    await pressAsKey(env, again, `SG7, "${W.tryAgain}" after settings-unreadable`);
    const puts = putsOf(stage.f);
    assert(puts.length === 2 && putWrongs(puts[1], false).length === 0, `"${W.tryAgain}" after settings-unreadable sends {"on":false} again; ${puts.length} PUT(s) went (plan SG7)`);
    checkPanel(env, 3, 'on', false, 'a 400 bad-request');
    await pressAsKey(env, switchIn(groupIn(env, 'SG7'), 'SG7'), 'SG7, the switch after a refusal');
    const group = groupIn(env, 'SG7');
    assert(!holds(group, W.CH328[0]) && alertsOf(group).length === 0, `the next press of the switch clears CH328's panel (guide; plan SG7)`);
    assert(holds(group, W.CH323), `with safety on, that press opens the confirm (plan SG7)`);
    cleanRun(env, stage, 'SG7, turning off');
  });

  await onStage({}, async (stage) => {
    stage.f.script.get.push(READ_OFF);
    stage.f.script.put.push(THROWS, NOW_ON);
    const { env } = await mountSafety(stage, { id: 'SG7' });
    await openMenu(env, 'SG7, the owner\'s menu with safety off');
    await pressAsKey(env, switchIn(groupIn(env, 'SG7'), 'SG7'), 'SG7, the switch with safety off');
    const puts = putsOf(stage.f);
    assert(puts.length === 1 && putWrongs(puts[0], true).length === 0, `with safety off, the press sends {"on":true}; ${show(puts.map((c) => c.body))} (plan SG7)`);
    checkPanel(env, 1, 'off', false, 'a thrown fetch on turning on');
    assert(putsOf(stage.f).length === 1, `nothing sends the change again until the switch is read; ${putsOf(stage.f).length} PUT(s) went (${ADR} Amendment 3)`);
    cleanRun(env, stage, 'SG7, turning on');
  });
});

test('SG8 [AC-9]: a probe beside the frame calls useFirmwareSafety().openSwitch(), as LockLine\'s CH330 does: the closed menu opens with focus on the switch; a menu the account button opens moves no focus to the switch', async () => {
  await onStage({}, async (stage) => {
    stage.f.script.get.push(READ_ON);
    const { env, seen } = await mountSafety(stage, { id: 'SG8' });
    assert(seen.safety && typeof seen.safety.openSwitch === 'function',
      `useFirmwareSafety() gives openSwitch, a function; it gives ${show(seen.safety && Object.keys(seen.safety))} (${ADR} § 1, "What it gives"; plan SG8)`);
    await openMenu(env, 'SG8, the menu opened by its button');
    switchIn(groupIn(env, 'SG8'), 'SG8');
    assert(!focusIsOnSwitch(stage), `a menu the account button opens, with no request, moves no focus to the switch; focus stands on ${whereFocus(stage)} (${ADR} § 2, "Opening on request"; plan SG8)`);
    await press(env, accountButtonOf(env.tree));
    assert(!dropdownOf(env.tree), 'a second press of the account button closes the menu (plan SG8)');
    seen.safety.openSwitch();
    await env.settle();
    assert(dropdownOf(env.tree), `openSwitch() opened no menu; want the closed account menu open (${ADR} § 2, "openSignal={openRequest}"; plan SG8)`);
    switchIn(groupIn(env, 'SG8'), 'SG8');
    assert(focusIsOnSwitch(stage), `after openSwitch(), focus is on the switch; it stands on ${whereFocus(stage)} (${ADR} § 2, "Opening on request"; guide, "With safety on: the lock line"; plan SG8)`);
    const threw = await pressKey(env, 'Escape');
    assert(threw.length === 0 && !dropdownOf(env.tree), `Esc from the switch closes the menu (plan SG8)`);
    stage.doc.activeElement = stage.doc.body;
    await openMenu(env, 'SG8, the menu opened by its button after the request');
    assert(!focusIsOnSwitch(stage), `the request was answered once: a later open by the account button moves no focus to the switch; focus stands on ${whereFocus(stage)} (${ADR} § 2, focusHandled; plan SG8)`);
    cleanRun(env, stage, 'SG8');
  });
});

test('SG9 [AC-5]: a probe under the provider reads locked true and version 0, then after turning off locked false and version 1, then after turning on locked true and version 2', async () => {
  const W = words();
  await onStage({}, async (stage) => {
    stage.f.script.get.push(READ_ON);
    stage.f.script.put.push(NOW_OFF, NOW_ON);
    const { env, seen } = await mountSafety(stage, { id: 'SG9' });
    const reads = () => ({ locked: seen.safety && seen.safety.locked, version: seen.safety && seen.safety.version });
    assert(show(reads()) === show({ locked: true, version: 0 }), `with safety read on, useFirmwareSafety() gives locked true and version 0; it gives ${show(reads())} (${ADR} § 1; plan SG9)`);
    await openMenu(env, 'SG9, the owner\'s menu');
    await pressAsKey(env, switchIn(groupIn(env, 'SG9'), 'SG9'), 'SG9, the switch');
    await pressAsKey(env, buttonReading(groupIn(env, 'SG9'), W.CH325[0]), `SG9, "${W.CH325[0]}"`);
    assert(show(reads()) === show({ locked: false, version: 1 }), `after turning safety off, useFirmwareSafety() gives locked false and version 1; it gives ${show(reads())} (${ADR} § 1, "version rises by one when locked changes"; plan SG9)`);
    await pressAsKey(env, switchIn(groupIn(env, 'SG9'), 'SG9'), 'SG9, the switch with safety off');
    assert(show(reads()) === show({ locked: true, version: 2 }), `after turning safety on, useFirmwareSafety() gives locked true and version 2; it gives ${show(reads())} (${ADR} § 1; plan SG9)`);
    assert(putsOf(stage.f).length === 2, `two PUTs went, one per change; ${putsOf(stage.f).length} went (plan SG9)`);
    cleanRun(env, stage, 'SG9');
  });
});

test('SG10 [AC-5]: a change of the router\'s path sends another GET; one that answers off, after the page read on, raises version; a read keeps the state until it answers, and an answer arriving after a newer read started is dropped', async () => {
  await onStage({}, async (stage) => {
    const late = hold();
    stage.f.script.get.push(READ_ON, READ_OFF, late, READ_OFF);
    const { env, seen } = await mountSafety(stage, { id: 'SG10' });
    const reads = () => ({ locked: seen.safety && seen.safety.locked, version: seen.safety && seen.safety.version });
    assert(getsOf(stage.f).length === 1 && show(reads()) === show({ locked: true, version: 0 }),
      `the first page reads safety on: ${getsOf(stage.f).length} GET(s), and useFirmwareSafety() gives ${show(reads())}; want 1 GET, locked true and version 0 (plan SG10)`);
    assert(typeof seen.go === 'function', 'the stub router takes a path (the case\'s own check)');
    seen.go('/explorer/nodes');
    await env.settle();
    assert(getsOf(stage.f).length === 2, `a change of the path to another Explorer page sends another GET; ${getsOf(stage.f).length} GET(s) went in all (${ADR} § 1, "again as each Explorer page opens (a change of location.pathname)"; plan SG10)`);
    assert(show(reads()) === show({ locked: false, version: 1 }), `that read answered off after the page read on, so version rises: want locked false and version 1, got ${show(reads())} (plan SG10)`);
    seen.go('/explorer/relationships');
    await env.settle();
    assert(getsOf(stage.f).length === 3 && late.reached, `the next page sends its GET; ${getsOf(stage.f).length} GET(s) went (plan SG10)`);
    assert(show(reads()) === show({ locked: false, version: 1 }), `while that read is out, the state drawn stays: want locked false and version 1, got ${show(reads())} (${ADR} § 1, "A re-read keeps the state drawn until it answers"; plan SG10)`);
    seen.go('/explorer/search');
    await env.settle();
    assert(getsOf(stage.f).length === 4, `a page opened while a read is out sends a newer GET; ${getsOf(stage.f).length} GET(s) went (plan SG10)`);
    assert(show(reads()) === show({ locked: false, version: 1 }), `the newer read answered off: want locked false and version 1, got ${show(reads())} (plan SG10)`);
    late.release(READ_ON);
    await env.settle();
    assert(show(reads()) === show({ locked: false, version: 1 }),
      `an answer (on) that arrived after a newer read started is dropped: want locked false and version 1, got ${show(reads())} (${ADR} § 1, "An answer that arrives after a newer read started is dropped"; plan SG10 and its edge case)`);
    cleanRun(env, stage, 'SG10');
  });
});

test('SG11 [AC-13]: in a window under 1024 px the group still follows "Searching as" and X6, and the confirm stands inside the menu', async () => {
  const W = words();
  await onStage({ wide: false }, async (stage) => {
    stage.f.script.get.push(READ_ON);
    const { env } = await mountSafety(stage, { id: 'SG11' });
    const dd = await openMenu(env, 'SG11, the menu in a narrow window');
    const group = groupIn(env, 'SG11');
    const iSearching = placeIn(dd, lineOf(dd, W.searchingAs));
    const iNote = placeIn(dd, lineOf(dd, W.X6));
    const iGroup = placeIn(dd, group);
    const iProfile = placeIn(dd, lineOf(dd, W.myProfile));
    assert(iSearching >= 0 && iNote > iSearching && iGroup > iNote && iProfile > iGroup,
      `under 1024 px the group still follows "${W.searchingAs}" and X6, before "${W.myProfile}"; they stand at ${show({ searchingAs: iSearching, X6: iNote, group: iGroup, myProfile: iProfile })} (guide, "Under 1024 px"; plan SG11)`);
    await pressAsKey(env, switchIn(group, 'SG11'), 'SG11, the switch');
    const menu = dropdownOf(env.tree);
    assert(menu && holds(groupIn(env, 'SG11'), W.CH323) && holds(menu, W.CH323),
      `under 1024 px the confirm, "${W.CH323}", stands inside the menu, in the group (guide, "The confirm takes the menu's width"; plan SG11)`);
    cleanRun(env, stage, 'SG11');
  });
});

test('SG12 [AC-4]: a 401 or a 403 on the GET goes to onReadStatus with its status', async () => {
  for (const status of [401, 403]) {
    await onStage({}, async (stage) => {
      stage.f.script.get.push(GATE_ANSWER(status));
      const { env, seen } = await mountSafety(stage, { id: 'SG12' });
      assert(getsOf(stage.f).length === 1, `the frame sent its GET; ${getsOf(stage.f).length} went (plan SG12)`);
      assert(show(seen.readStatus) === show([status]),
        `a ${status} on the GET goes to onReadStatus(${status}); onReadStatus got ${show(seen.readStatus)} (${ADR} § 1, "A 401 or a 403 goes to onReadStatus"; plan SG12)`);
      cleanRun(env, stage, `SG12, ${status}`);
    });
  }
});

/** A mousedown on the page outside the menu, as a click there makes it: focus goes to the body, and the menu closes. */
async function clickOutside(env, stage, what) {
  stage.doc.activeElement = stage.doc.body;
  const threw = stage.doc.dispatch('mousedown', { type: 'mousedown', target: stage.doc.body });
  await env.settle();
  assert(threw.length === 0, `${what}: a handler threw on the mousedown outside the menu: ${threw.map(firstLine).join('; ')}`);
  assert(!dropdownOf(env.tree), `${what}: a mousedown outside the menu closes it (BrainstormUserMenu's click outside)`);
}

test('SG13 [AC-2, AC-13]: a confirm open when a click outside closes the menu closes with it, safety kept on: reopened by the account button, and again by openSwitch(), the group shows the switch with no confirm, and openSwitch() puts focus on the switch; a change already sending when the menu closes goes on', async () => {
  const W = words();
  await onStage({}, async (stage) => {
    const out = hold();
    stage.f.script.get.push(READ_ON);
    stage.f.script.put.push(out);
    const { env, seen } = await mountSafety(stage, { id: 'SG13' });
    const reads = () => ({ locked: seen.safety && seen.safety.locked, version: seen.safety && seen.safety.version });
    const askThenClickOutside = async (round) => {
      await pressAsKey(env, switchIn(groupIn(env, 'SG13'), 'SG13'), `SG13, ${round}, the switch`);
      assert(holds(groupIn(env, 'SG13'), W.CH323), `${round}: the owner's press with safety on opens the confirm "${W.CH323}" (plan SG4)`);
      await clickOutside(env, stage, `SG13, ${round}`);
    };
    const switchAlone = (round) => {
      const group = groupIn(env, 'SG13');
      const sw = switchIn(group, 'SG13');
      assert(!holds(group, W.CH323),
        `${round}: the confirm "${W.CH323}" that was open when a click outside closed the menu comes back; want the switch alone, the confirm closed with the menu and safety kept on (review round 1, finding 3: "the menu's close takes the confirm with it"; guide, "Keyboard, focus")`);
      assert(attrOf(sw, 'aria-checked') === 'true' && putsOf(stage.f).length === 0,
        `${round}: safety stays on and nothing was sent; aria-checked ${show(attrOf(sw, 'aria-checked'))}, ${putsOf(stage.f).length} PUT(s) (plan SG4)`);
    };

    await openMenu(env, 'SG13, the owner\'s menu');
    await askThenClickOutside('the first confirm');
    await openMenu(env, 'SG13, the menu reopened by its button');
    switchAlone('reopened by the account button');

    await askThenClickOutside('the second confirm');
    seen.safety.openSwitch();
    await env.settle();
    assert(dropdownOf(env.tree), `openSwitch() opened no menu; want the closed account menu open (${ADR} § 2; plan SG8)`);
    switchAlone('reopened by openSwitch()');
    assert(focusIsOnSwitch(stage),
      `after openSwitch(), focus is on the switch; it stands on ${whereFocus(stage)} (review round 1, finding 3; ${ADR} § 2, "Opening on request"; guide, "With safety on": "with the switch in view and focus on it")`);

    // A change already sending when the menu closes is not called back: it goes on, and its answer stands.
    await pressAsKey(env, switchIn(groupIn(env, 'SG13'), 'SG13'), 'SG13, the switch, a third time');
    await pressAsKey(env, buttonReading(groupIn(env, 'SG13'), W.CH325[0]), `SG13, "${W.CH325[0]}"`);
    assert(putsOf(stage.f).length === 1 && out.reached, `"${W.CH325[0]}" sends one PUT; ${putsOf(stage.f).length} went (plan SG5)`);
    await clickOutside(env, stage, 'SG13, while the PUT is out');
    await openMenu(env, 'SG13, the menu reopened while the PUT is out');
    const sending = switchIn(groupIn(env, 'SG13'), 'SG13');
    assert(isDisabled(sending) && seen.safety.change && seen.safety.change.phase === 'sending',
      `a change already sending when the menu closed is still out: want the switch disabled and the change sending; the switch ${isDisabled(sending) ? 'is' : 'is not'} disabled, and the change is ${show(seen.safety.change)} (review round 1, finding 3: "Don't cancel a change that is already sending"; plan SG5)`);
    out.release(NOW_OFF);
    await env.settle();
    assert(show(reads()) === show({ locked: false, version: 1 }) && attrOf(switchIn(groupIn(env, 'SG13'), 'SG13'), 'aria-checked') === 'false',
      `the PUT's 200 turned safety off: want locked false, version 1 and the switch unchecked; got ${show(reads())} (plan SG5)`);
    cleanRun(env, stage, 'SG13');
  });
});

test('SG14 [AC-4]: the PUT\'s answer stands over a read that was out before it answered: a read out when the PUT went, and a read sent while the PUT was out, each answering after the PUT with the switch from before it (on), are dropped', async () => {
  const W = words();
  const reads = (seen) => ({ locked: seen.safety && seen.safety.locked, version: seen.safety && seen.safety.version });
  const turnOff = async (env, what) => {
    await openMenu(env, `${what}, the owner's menu`);
    await pressAsKey(env, switchIn(groupIn(env, 'SG14'), 'SG14'), `${what}, the switch`);
    await pressAsKey(env, buttonReading(groupIn(env, 'SG14'), W.CH325[0]), `${what}, "${W.CH325[0]}"`);
  };

  // A read out when the PUT goes (a page opened just before).
  await onStage({}, async (stage) => {
    const before = hold();
    stage.f.script.get.push(READ_ON, before);
    stage.f.script.put.push(NOW_OFF);
    const { env, seen } = await mountSafety(stage, { id: 'SG14' });
    seen.go('/explorer/nodes');
    await env.settle();
    assert(getsOf(stage.f).length === 2 && before.reached, `the next page sends its GET; ${getsOf(stage.f).length} GET(s) went (plan SG10)`);
    await turnOff(env, 'SG14, a read out when the PUT goes');
    assert(putsOf(stage.f).length === 1 && show(reads(seen)) === show({ locked: false, version: 1 }),
      `the PUT answered off: want one PUT, locked false and version 1; ${putsOf(stage.f).length} PUT(s), ${show(reads(seen))} (plan SG5)`);
    before.release(READ_ON);
    await env.settle();
    assert(show(reads(seen)) === show({ locked: false, version: 1 }) && attrOf(switchIn(groupIn(env, 'SG14'), 'SG14'), 'aria-checked') === 'false',
      `a read out when the PUT went answered after it with the switch from before it (on), and it stood: want it dropped, so the PUT's answer stands (locked false, version 1, the switch unchecked); got ${show(reads(seen))} (review round 1, finding 7; ${ADR} § 1, "An answer that arrives after a newer read started is dropped")`);
    cleanRun(env, stage, 'SG14, a read out when the PUT goes');
  });

  // A read sent while the PUT is out (a recheck()).
  await onStage({}, async (stage) => {
    const out = hold();
    const during = hold();
    stage.f.script.get.push(READ_ON, during);
    stage.f.script.put.push(out);
    const { env, seen } = await mountSafety(stage, { id: 'SG14' });
    await turnOff(env, 'SG14, a read sent while the PUT is out');
    assert(putsOf(stage.f).length === 1 && out.reached, `"${W.CH325[0]}" sends one PUT; ${putsOf(stage.f).length} went (plan SG5)`);
    seen.safety.recheck();
    await env.settle();
    assert(getsOf(stage.f).length === 2 && during.reached, `recheck() while the PUT is out sends a GET; ${getsOf(stage.f).length} GET(s) went (${ADR} § 1, "on recheck()")`);
    out.release(NOW_OFF);
    await env.settle();
    assert(show(reads(seen)) === show({ locked: false, version: 1 }), `the PUT answered off: want locked false and version 1; got ${show(reads(seen))} (plan SG5)`);
    during.release(READ_ON);
    await env.settle();
    assert(show(reads(seen)) === show({ locked: false, version: 1 }) && attrOf(switchIn(groupIn(env, 'SG14'), 'SG14'), 'aria-checked') === 'false',
      `a read sent while the PUT was out answered after it with the switch from before it (on), and it stood: want it dropped, so the PUT's answer stands (locked false, version 1, the switch unchecked); got ${show(reads(seen))} (review round 1, finding 7: "Raise readSeq again when the PUT answers")`);
    cleanRun(env, stage, 'SG14, a read sent while the PUT is out');
  });
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nfirmware-safety-switch #3: the account menu\'s three additions and the firmware safety switch in the Explorer\n');
  const log = console.log;
  const warn = console.warn;
  const error = console.error;
  const onStray = (err) => { stray.push(err); };
  process.on('unhandledRejection', onStray);
  try {
    for (const t of tests) {
      stray = [];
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
  } finally {
    process.off('unhandledRejection', onStray);
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
