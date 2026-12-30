'use strict';
/**
 * A small browser for the launcher's page: the real index.html and page.js over a document that keeps a tree, focus and
 * a clock the test moves. It knows only what the page uses. Two real behaviours matter here: an element that is taken out,
 * or put in again somewhere else, loses the focus and its scroll, and nothing is drawn, so looks are checked in a real browser.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const PUBLIC_DIR = path.join(__dirname, '../public');
const read = (name) => fs.readFileSync(path.join(PUBLIC_DIR, name), 'utf8');
const VOID = new Set(['meta', 'link', 'input', 'wbr', 'br']);
const REFLECTED = {
  id: 'id', className: 'class', href: 'href', type: 'type', role: 'role', htmlFor: 'for', target: 'target', rel: 'rel',
  autocomplete: 'autocomplete', ariaLabel: 'aria-label', ariaDisabled: 'aria-disabled', ariaInvalid: 'aria-invalid',
  ariaChecked: 'aria-checked', ariaLabelledBy: 'aria-labelledby',
};
const toDataAttr = (key) => `data-${String(key).replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
const FLAGS = { hidden: 'hidden', disabled: 'disabled', noValidate: 'novalidate' };

class Node {
  constructor(doc) { this.doc = doc; this.parentNode = null; }
  get parentElement() { return this.parentNode; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === this.doc.root; }
  remove() {
    if (!this.parentNode) return;
    if (this.isConnected && this.contains(this.doc.active)) this.doc.active = null;
    const unscroll = (n) => { if (n.childNodes) { n.scrollTop = 0; n.childNodes.forEach(unscroll); } };
    unscroll(this);
    this.parentNode.childNodes.splice(this.parentNode.childNodes.indexOf(this), 1);
    this.parentNode = null;
  }
  before(...nodes) { nodes.forEach((n) => this.parentNode.insertBefore(n, this)); }
  after(...nodes) {
    let at = this;
    for (const n of nodes) { const next = at.parentNode.childNodes[at.parentNode.childNodes.indexOf(at) + 1] ?? null; if (next !== n) at.parentNode.insertBefore(n, next); at = n; }
  }
  contains(other) { for (let n = other; n; n = n.parentNode) if (n === this) return true; return false; }
}

class Text extends Node {
  constructor(doc, data) { super(doc); this.data = String(data); this.nodeType = 3; }
  get textContent() { return this.data; }
}

class Element extends Node {
  constructor(doc, tag) {
    super(doc);
    const map = new Map();
    const dataset = new Proxy({}, {
      get(_, prop) { return typeof prop === 'string' ? map.get(toDataAttr(prop)) : undefined; },
      set(_, prop, val) { if (typeof prop !== 'string') return false; map.set(toDataAttr(prop), String(val)); return true; },
      deleteProperty(_, prop) { if (typeof prop !== 'string') return false; map.delete(toDataAttr(prop)); return true; },
    });
    Object.assign(this, { nodeType: 1, localName: tag.toLowerCase(), childNodes: [], map, dataset, heard: {}, html: '', scrollTop: 0, checked: false, value: '' });
    const styles = new Map();
    this.style = {
      setProperty(k, v) { styles.set(String(k), String(v)); },
      getPropertyValue(k) { return styles.get(String(k)) ?? ''; },
      removeProperty(k) { styles.delete(String(k)); },
    };
  }
  get tagName() { return this.localName.toUpperCase(); }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstElementChild() { return this.children[0] ?? null; }
  get attributes() { return [...this.map].map(([name, value]) => ({ name, value })); }
  hasAttribute(name) { return this.map.has(name); }
  getAttribute(name) { return this.map.get(name) ?? null; }
  setAttribute(name, value) { this.map.set(name, String(value)); }
  removeAttribute(name) { this.map.delete(name); }
  toggleAttribute(name, on) { if (on) this.map.set(name, ''); else this.map.delete(name); }
  get tabIndex() { return Number(this.map.get('tabindex') ?? -1); }
  set tabIndex(n) { this.map.set('tabindex', String(n)); }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(text) { this.replaceChildren(...(text === '' || text == null ? [] : [String(text)])); }
  get innerHTML() { return this.html; }
  set innerHTML(html) { this.html = html; }
  insertBefore(node, before) {
    const n = typeof node === 'string' ? new Text(this.doc, node) : node;
    n.remove();
    this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, n);
    n.parentNode = this;
    return n;
  }
  append(...nodes) { nodes.forEach((n) => this.insertBefore(n, null)); }
  prepend(...nodes) { const first = this.childNodes[0] ?? null; nodes.forEach((n) => { if (n !== first) this.insertBefore(n, first); }); }
  replaceChildren(...nodes) { [...this.childNodes].forEach((n) => n.remove()); this.append(...nodes); }
  matches(selector) {
    return selector.split(',').some((one) => {
      const parts = one.trim().split(/\s+/);
      const fits = (el, s) => [...s.matchAll(/([.#]?)([\w-]+)|\[([\w-]+)(?:=["']?([^\]"']*)["']?)?\]/g)].every(([, mark, word, attr, want]) => {
        if (attr) return el.hasAttribute(attr) && (want === undefined || el.getAttribute(attr) === want);
        if (mark === '.') return el.className.split(/\s+/).includes(word);
        return mark === '#' ? el.id === word : el.localName === word;
      });
      if (!fits(this, parts.pop())) return false;
      let up = this.parentNode;
      while (parts.length) { while (up && !fits(up, parts[parts.length - 1])) up = up.parentNode; if (!up) return false; parts.pop(); up = up.parentNode; }
      return true;
    });
  }
  closest(selector) { for (let n = this; n; n = n.parentNode) if (n.matches(selector)) return n; return null; }
  querySelectorAll(selector) { const out = []; const walk = (n) => n.children.forEach((c) => { if (c.matches(selector)) out.push(c); walk(c); }); walk(this); return out; }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  addEventListener(type, fn) { (this.heard[type] ??= []).push(fn); }
  fire(type, more = {}) {
    const event = { type, target: this, prevented: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }, ...more };
    for (let n = this; n && !event.stopped; n = n.parentNode) { n[`on${type}`]?.(event); (n.heard[type] || []).forEach((fn) => fn(event)); }
    return event;
  }
  get offsetParent() { return this.isConnected && !this.closest('[hidden]') ? this.parentNode : null; }
  focus(options = {}) { if (this.offsetParent && !this.disabled) { this.doc.active = this; this.focusedWith = options; } }
  blur() { if (this.doc.active === this) this.doc.active = null; }
  scrollIntoView() {}
  requestSubmit() { this.fire('submit'); }
  getBoundingClientRect() {
    if (this.doc.layout) {
      const rect = this.doc.layout(this);
      if (rect) return rect;
    }
    const bars = this.doc.root.querySelectorAll('.brain-bar'); const i = bars.indexOf(this);
    return i < 0 ? { top: 0, bottom: bars.length * 100, width: 1000, height: bars.length * 100 } : { top: i * 100, bottom: i * 100 + 90, width: 1000, height: 90 };
  }
  get offsetWidth() { return 1000; }
}
for (const [prop, attr] of Object.entries(REFLECTED)) {
  Object.defineProperty(Element.prototype, prop, { get() { return this.map.get(attr) ?? (prop.startsWith('aria') ? null : ''); }, set(v) { if (v === null) this.map.delete(attr); else this.map.set(attr, String(v)); } });
}
for (const [prop, attr] of Object.entries(FLAGS)) {
  Object.defineProperty(Element.prototype, prop, { get() { return this.map.has(attr); }, set(v) { this.toggleAttribute(attr, v); if (v && this.contains(this.doc.active)) this.doc.active = null; } });
}

function parse(doc, html) {
  const root = new Element(doc, 'html'); let at = root;
  for (const [, name, value = ''] of html.match(/<html([^>]*)>/)[1].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) root.setAttribute(name, value);
  const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  for (const [, close, tag, attrs, text] of body.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g)) {
    if (text !== undefined) { if (text.trim()) at.append(text); continue; }
    if (close) { at = at.parentNode; continue; }
    const el = new Element(doc, tag);
    for (const [, name, value = ''] of attrs.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) el.setAttribute(name, value);
    at.append(el);
    if (!VOID.has(tag)) at = el;
  }
  return root;
}

const ME = 'c'.repeat(64);
const REAL = { Promise, setImmediate };
/** Lets every promise that can settle, settle. */
const settle = async () => { for (let i = 0; i < 8; i++) await new REAL.Promise((r) => REAL.setImmediate(r)); };

/**
 * launcher(method, path, body) answers { status, body, date }, null when it cannot be reached, or a promise that a test may
 * leave open, as `body` may be too. The launcher also gets the signed event. `sign` may be replaced at any time; it is called for
 * every signature, and what it gives is signed with `key`, unless `raw` is set. `sent` holds each request as it went out, with
 * its signed event read back from the header.
 */
function openPage({ launcher, now = Date.parse('2026-12-28T12:00:00Z'), storage = new Map(), localStorage: local = new Map(), beforePage, innerWidth = 1440, layout, fonts, location: locInput, cookie }) {
  const doc = { active: null, layout: null };
  const html = read('index.html');
  doc.root = parse(doc, html);
  const loc = { origin: 'https://launcher.test', host: 'launcher.test', hostname: 'launcher.test', protocol: 'https:', ...locInput };
  const world = { now, calls: [], sent: [], signatures: 0, launcher, key: ME, raw: false, sign: async (e) => e, storage, localStorage: local, scrollY: 0, scrolls: [], maxScroll: Infinity, innerWidth, cookies: [], cookieReads: 0, cookieValue: '' };
  if (layout) doc.layout = (el) => layout(el, { root: doc.root, world });
  const timers = new Map(); let ids = 0;
  let moved = 0; // how far the device's clock was set by hand, which a monotonic timer does not see
  const later = (fn, ms, every) => { timers.set(++ids, { fn, at: world.now + ms, every }); return ids; };
  class Clock extends Date { constructor(...a) { super(...(a.length ? a : [world.now])); } static now() { return world.now; } }
  const document = {
    createElement: (tag) => new Element(doc, tag),
    getElementById: (id) => doc.root.querySelector(`#${id}`),
    querySelector: (s) => doc.root.querySelector(s),
    querySelectorAll: (s) => doc.root.querySelectorAll(s),
    get activeElement() { return doc.active ?? doc.root; },
    body: doc.root,
    documentElement: doc.root,
    ...(fonts ? { fonts } : {}),
  };
  Object.defineProperty(document, 'cookie', {
    get: cookie?.get ?? (() => { world.cookieReads += 1; return world.cookieValue; }),
    set: cookie?.set ?? ((v) => { world.cookies.push(String(v)); world.cookieValue = String(v); }),
    configurable: true,
  });
  const window = {
    LAUNCHER_HOST: 'launcher.test',
    get innerWidth() { return world.innerWidth; },
    get scrollY() { return world.scrollY; },
    scrollBy(dx, dy) {
      const before = world.scrollY;
      const after = Math.max(0, Math.min(world.maxScroll, before + dy));
      world.scrolls.push({ dx, dy, before, after });
      world.scrollY = after;
    },
    nostr: { getPublicKey: async () => ME, signEvent: async (e) => {
      world.signatures += 1;
      const { key } = world;
      const signed = await world.sign(e);
      return world.raw ? signed : { id: '1'.repeat(64), pubkey: key, sig: '2'.repeat(128), ...signed };
    } },
  };
  const sandbox = {
    window, document, AbortController, URL, TextEncoder, Uint8Array, console, Date: Clock,
    get innerWidth() { return world.innerWidth; },
    location: loc,
    performance: { now: () => world.now - moved },
    crypto: { subtle: { digest: async (_, bytes) => { await world.hash; return new Uint8Array(crypto.createHash('sha256').update(bytes).digest()).buffer; } } },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    getComputedStyle: () => ({ getPropertyValue: () => '13px' }),
    navigator: { clipboard: { writeText: async (t) => { world.copied = t; } } },
    sessionStorage: { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) },
    setTimeout: (fn, ms) => later(fn, ms), clearTimeout: (id) => timers.delete(id),
    setInterval: (fn, ms) => later(fn, ms, ms), clearInterval: (id) => timers.delete(id),
    fetch: async (url, { method = 'GET', body, headers = {}, signal } = {}) => {
      world.calls.push(`${method} ${url}`);
      const auth = headers.authorization?.match(/^Nostr (.+)$/)?.[1];
      const event = auth && JSON.parse(Buffer.from(auth, 'base64').toString('utf8'));
      world.sent.push({ method, path: url, body, type: headers['content-type'], event });
      const cut = new REAL.Promise((_, no) => signal?.addEventListener('abort', () => no(new Error('aborted'))));
      const a = await REAL.Promise.race([world.launcher(method, url, body && JSON.parse(body), event), cut]);
      if (!a) throw new TypeError('Failed to fetch');
      return { status: a.status, ok: a.status < 400, headers: { get: (h) => (h === 'date' ? new Date(a.date ?? world.now).toUTCString() : null) }, json: async () => { if (a.body === undefined) throw new SyntaxError('not JSON'); return structuredClone(await REAL.Promise.race([a.body, cut])); } };
    },
  };
  if (local === 'blocked') {
    const deny = () => { throw new Error('SecurityError'); };
    Object.defineProperty(window, 'localStorage', { get: deny, configurable: true });
    Object.defineProperty(sandbox, 'localStorage', { get: deny, configurable: true });
  } else {
    const ls = local instanceof Map
      ? { getItem: (k) => (local.has(k) ? local.get(k) : null), setItem: (k, v) => { local.set(k, String(v)); }, removeItem: (k) => { local.delete(k); } }
      : local;
    window.localStorage = ls;
    sandbox.localStorage = ls;
  }
  const context = vm.createContext(sandbox);
  const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
  for (const [, code] of head.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    if (code.trim()) vm.runInContext(code, context);
  }
  const bodyHtml = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
  for (const [, attrs, code] of bodyHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\bsrc=/i.test(attrs) && code.trim()) vm.runInContext(code, context);
  }
  if (beforePage) beforePage({ document, window, world });
  vm.runInContext(read('page.js'), context);
  const $ = (id) => document.getElementById(id);
  const page = {
    /** Leaves the page's extension open until the returned function is called. */
    hang() { const open = []; world.sign = (e) => new Promise((ok, no) => open.push({ e, ok: (x) => ok(x ?? e), no })); return open; },
    $, world, document,
    all: (s) => doc.root.querySelectorAll(s),
    one: (s) => doc.root.querySelector(s),
    active: () => document.activeElement,
    seen: (el) => Boolean(el && el.offsetParent),
    /** The button of that name in a brain's row, "Destroy" for "Destroy…". */
    button: (label, within = doc.root) => within.querySelectorAll('button').find((b) => b.textContent.startsWith(label)),
    async press(el) { if (!el.disabled) { el.focus(); el.fire('click'); } await settle(); },
    async submit(form) { form.fire('submit'); await settle(); },
    async pass(ms) {
      const end = world.now + ms;
      for (;;) {
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        const [id, t] = due; world.now = Math.max(world.now, t.at);
        if (t.every) t.at = world.now + t.every; else timers.delete(id);
        t.fn(); await settle();
      }
      world.now = end; await settle();
    },
    /** The time goes on and no timer runs, as when the lid of a laptop is shut. */
    sleep(ms) { world.now += ms; },
    /** Someone sets the clock of the device, this much ahead or back. No time passes. */
    setClock(ms) { world.now += ms; moved += ms; timers.forEach((t) => { t.at += ms; }); },
    /** How many timers the page has set and not cleared. */
    timers: () => timers.size,
    settle,
    async signIn() { await this.press($('sign-in')); },
  };
  return page;
}

module.exports = { openPage, read, ME };
