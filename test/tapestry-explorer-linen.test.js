'use strict';
/**
 * tapestry-explorer-finish #6: the Explorer and the sign-in page in Linen, skin 2.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/6-the-explorer-and-the-sign-in-page-in-linen.md
 * ADR:   engineering-team/decisions/tapestry-explorer-finish/0004-a-skin-on-the-page-and-linen.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/6-the-explorer-and-the-sign-in-page-in-linen.test-plan.md (LN1-LN8)
 *
 * Stack-free. The stylesheet is parsed, the skin's module runs in Node (test/helpers/jsxRender.js) with a stand-in for
 * <html>, and no browser opens. What the pages look like is outside this suite; the test plan says how that was checked.
 */

const fs = require('fs');
const path = require('path');
const { parseCss: parse, hexToRgb, contrast } = require('./appearance-setting.test.js').helpers;
const { jsxEnv } = require('./helpers/jsxRender');

/** A skin's rules inside @container are read too, so that none is outside these checks. */
const parseCss = (css) => parse(css, { containers: true });

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const LINEN_CSS = 'ui/src/skins/linen.css';
const SKIN = 'ui/src/skins/skin.js';
const WORN = 'ui/src/skins/worn.js';
const FONTS = ['instrument-sans-latin.woff2', 'red-hat-mono-500-latin.woff2'];
const HERE = '[data-skin="2"]';
const DARK = `${HERE}[data-appearance="dark"]`;

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

function filesUnder(rel, keep, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
    const at = `${rel}/${e.name}`;
    if (e.isDirectory()) filesUnder(at, keep, out);
    else if (keep.test(e.name)) out.push(at);
  }
  return out;
}

/** The selectors in `css` that could match on a page whose <html> has no data-skin="2". */
const loose = (css) => parseCss(css).map((r) => r.selector).filter((s) => !s.startsWith(HERE));

/** The custom properties the rule or rules on exactly `selector` set. */
function tokensOf(rules, selector) {
  const own = rules.filter((r) => r.selector === selector && !r.context);
  assert(own.length > 0, `there is a rule on ${selector}`);
  return Object.fromEntries(own.flatMap((r) => r.decls).filter(([p]) => p.startsWith('--')));
}

function hslToRgb(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}

// ── Without the attribute ─────────────────────────────────────────────────────────────────────────────────────────

test('LN1: every rule of linen.css needs data-skin="2" on <html>, so without it each page draws from its own styles alone', () => {
  const css = read(LINEN_CSS);
  assert(parseCss(css).length > 100, 'the stylesheet was read');
  assert(loose(css).length === 0, `each selector starts with ${HERE}; these don't: ${show(loose(css))}`);
  // The check finds a rule that would leak: one of its own, one after a comma, and one inside a media query.
  for (const [leak, want] of [['.explorer a { color: red }', '.explorer a'], [`${HERE} a, .explorer b { color: red }`, '.explorer b'], [`@media (max-width: 9px) { :root { color: red } }`, ':root'], [`@container (max-width: 9px) { main { color: red } }`, 'main']]) {
    assert(show(loose(`${css}${NL}${leak}`)) === show([want]), `the check names ${want}; got ${show(loose(`${css}${NL}${leak}`))}`);
  }
  const at = [...new Set(bare(css).match(/@[\w-]+/g))].sort();
  assert(at.every((a) => ['@container', '@font-face', '@media'].includes(a)), `and nothing else applies to a page by itself, such as an @import or an @layer; got ${show(at)}`);
});

test("LN2: Linen's fonts have names of their own, and no other stylesheet asks for them", () => {
  const faces = [...bare(read(LINEN_CSS)).matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1].match(/font-family:\s*"([^"]+)"/)[1]);
  assert(show(faces) === show(['Instrument Sans', 'Red Hat Mono']), `the two families; got ${show(faces)}`);
  const others = filesUnder('ui/src', /\.(css|jsx|js)$/).filter((f) => f !== LINEN_CSS && faces.some((name) => !(f === 'ui/src/skins/kilim.css' && name === 'Red Hat Mono') && read(f).includes(name)));
  assert(others.length === 0, `no other file names them; got ${show(others)}`);
});

// ── The fonts come from the brain ─────────────────────────────────────────────────────────────────────────────────

test('LN3: the page asks no other host: each address in linen.css is a font file the brain serves, to a visitor who has not signed in too', () => {
  const css = bare(read(LINEN_CSS));
  const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]);
  assert(show(urls) === show(FONTS.map((f) => `/fonts/${f}`)), `two addresses, both the brain's own; got ${show(urls)}`);
  assert(!/https?:|\/\/[a-z]/i.test(css), 'and no address of another host stands anywhere in it');
  const { ALWAYS_OPEN } = require('../src/lib/readAccess');
  for (const f of FONTS) {
    const file = path.join(ROOT, 'ui/public/fonts', f);
    assert(fs.existsSync(file), `${f} is in ui/public/fonts`);
    const bytes = fs.readFileSync(file);
    assert(bytes.subarray(0, 4).toString('latin1') === 'wOF2' && bytes.readUInt32BE(8) === bytes.length, `${f} is a whole woff2 file`);
    assert(ALWAYS_OPEN.some((r) => r.method === 'GET' && r.pattern && r.pattern.test(`/fonts/${f}`)), `a private brain serves ${f} before a sign-in`);
    assert(read('ui/public/fonts/README.md').includes(`\`${f}\``), `the fonts' README names ${f} and its licence`);
  }
});

// ── Which page wears it ───────────────────────────────────────────────────────────────────────────────────────────

/** <html>, with every value data-skin takes. */
function withRoot(pathname, fn) {
  const saved = { window: globalThis.window, document: globalThis.document };
  const root = { skin: null, log: [] };
  globalThis.window = { location: { pathname, search: '', origin: 'https://brain.example', replace() {} } };
  globalThis.document = { documentElement: {
    setAttribute(name, value) { root.log.push([name, value]); if (name === 'data-skin') root.skin = value; },
    removeAttribute(name) { root.log.push([name, null]); if (name === 'data-skin') root.skin = null; },
  } };
  const restore = () => { for (const k of ['window', 'document']) { if (saved[k] === undefined) delete globalThis[k]; else globalThis[k] = saved[k]; } };
  return Promise.resolve().then(() => fn(root)).finally(restore);
}

const routesOfApp = () => {
  const app = read('ui/src/App.jsx');
  return [...app.slice(app.indexOf('createBrowserRouter([')).matchAll(/^ {4}path: '([^']+)'/gm)].map((m) => m[1]);
};

test('LN4: the Explorer and the sign-in page wear Linen, and on an install that is not a brain no other page of the app does', async () => {
  const { skinFor, LINEN } = jsxEnv().load(SKIN);
  assert(LINEN === '2', `Linen is skin 2; got ${show(LINEN)}`);
  for (const p of ['/explorer', '/explorer/', '/explorer/setup', '/explorer/concepts', '/explorer/node/local%231', '/Explorer/Setup', '/sign-in', '/sign-in/']) {
    assert(skinFor(p) === '2', `${p} wears Linen; got ${show(skinFor(p))}`);
  }
  const routes = routesOfApp();
  assert(routes.length > 30 && routes.includes('/explorer') && routes.includes('/sign-in') && routes.includes('/tapestry'), `the app's routes were read; got ${routes.length}`);
  const others = [...routes.filter((p) => p !== '/explorer' && p !== '/sign-in'), '/explorers', '/tapestry/explorer', '/sign-in-help', '/a/sign-in', ''];
  const wrong = others.filter((p) => skinFor(p) !== null);
  assert(wrong.length === 0, `every other page has no skin; these do: ${show(wrong)}`);
});

test('LN5: a page wears its skin before the app first draws, keeps it while it stands, and takes it off when it goes', async () => {
  for (const [pathname, want] of [['/explorer/setup', '2'], ['/sign-in', '2'], ['/', null], ['/settings', null]]) {
    await withRoot(pathname, (root) => {
      jsxEnv().load(SKIN);
      assert(root.skin === want, `${pathname}: loading the app is enough; <html> has data-skin ${show(root.skin)}, want ${show(want)}`);
    });
  }
  // A link inside the app: the search home was the first page, then the Explorer opens, then the reader goes back.
  await withRoot('/', async (root) => {
    const env = jsxEnv();
    const { usePageSkin } = env.load(SKIN);
    const Page = () => { usePageSkin(); return null; };
    let go;
    const App = () => { const [open, setOpen] = env.React.useState(false); go = setOpen; return open ? env.h(Page, {}) : null; };
    await env.mount(env.h(App, {}));
    assert(root.skin === null, 'the search home has none');
    globalThis.window.location.pathname = '/explorer/concepts';
    go(true); await env.settle();
    assert(root.skin === '2', `the Explorer wears Linen; got ${show(root.skin)}`);
    globalThis.window.location.pathname = '/';
    go(false); await env.settle();
    assert(root.skin === null, `and the search home has none again; got ${show(root.skin)}`);
    assert(root.log.every(([name]) => name === 'data-skin'), `nothing else on <html> is touched; got ${show(root.log)}`);
  });
});

test("LN6: only the Explorer's page and the sign-in page wear a skin on every install, only a brain's own four pages ask whether to, and nothing else sets data-skin", () => {
  const code = filesUnder('ui/src', /\.(jsx|js|css)$/);
  const having = (re, not) => code.filter((f) => f !== not && re.test(read(f))).sort();
  const wears = having(/usePageSkin\(\);/, SKIN);
  assert(show(wears) === show(['ui/src/pages/SignIn.jsx', 'ui/src/pages/explorer/ExplorerPage.jsx']), `the two pages; got ${show(wears)}`);
  const asks = having(/usePageSkin\([^)]/, SKIN);
  assert(show(asks) === show(['ui/src/pages/BrainstormSettings.jsx', 'ui/src/pages/brain-home/AdvancedPage.jsx', 'ui/src/pages/brain-home/ConnectPage.jsx', 'ui/src/pages/brain-home/HomeRoute.jsx']), `the four that say whether the install is a brain (brain-home #2); got ${show(asks)}`);
  const brings = having(/import '[^']*skins\/linen\.css'/);
  assert(show(brings) === show(['ui/src/pages/SignIn.jsx', 'ui/src/pages/explorer/ExplorerFrame.jsx']), `the two that need it; got ${show(brings)}`);
  const reads = read(WORN);
  assert(!/setAttribute|removeAttribute|dataset/.test(reads), `${WORN} only reads the attribute (brain-home #8)`);
  const sets = code.filter((f) => ![SKIN, WORN, LINEN_CSS, 'ui/src/skins/linen-brain.css', 'ui/src/skins/kilim.css', 'ui/src/skins/kilim-brain.css'].includes(f) && /data-skin|dataset\.skin/.test(read(f)));
  assert(sets.length === 0 && !/data-skin/.test(read('ui/index.html')), `skin.js alone sets the attribute; also named in ${show(sets)}`);
});

// ── Linen's values ────────────────────────────────────────────────────────────────────────────────────────────────

const looks = () => {
  const rules = parseCss(read(LINEN_CSS));
  const light = tokensOf(rules, HERE);
  return { rules, light, dark: { ...light, ...tokensOf(rules, DARK) } };
};

test('LN7: each token the design system keeps as three bare numbers is the Linen value it stands for, in light and in dark', () => {
  const { rules, light, dark } = looks();
  const stands = {
    '--background': '--tp-ground', '--foreground': '--tp-text', '--card': '--tp-bar', '--card-foreground': '--tp-text', '--popover': '--tp-bar',
    '--popover-foreground': '--tp-text', '--border': '--tp-line', '--input': '--tp-edge', '--muted': '--tp-block', '--muted-foreground': '--tp-text-soft',
    '--brand-primary': '--tp-solid', '--brand-primary-hover': '--tp-thread-1', '--brand-link': '--tp-text',
  };
  const wrong = [];
  for (const [look, tokens, values] of [['light', tokensOf(rules, `${HERE} .explorer`), light], ['dark', tokensOf(rules, `${DARK}:root .explorer`), dark]]) {
    for (const [name, value] of Object.entries(stands)) {
      const n = (tokens[name] || '').match(/[\d.]+/g);
      const got = !n || n.length !== 3 ? null : /%/.test(tokens[name]) ? hslToRgb(+n[0], n[1] / 100, n[2] / 100) : n.map(Number);
      const hex = hexToRgb(values[value]);
      const want = Array.isArray(hex) ? hex.slice(0, 3) : [hex.r, hex.g, hex.b];
      if (show(got) !== show(want)) wrong.push(`${look} ${name} is ${show(got)}, and ${value} is ${show(want)}`);
    }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('LN8: words read at 4.5:1 or more on every Linen ground they stand on, and a control\'s edge at 3:1, in light and in dark', () => {
  const pairs = [
    ...['--tp-text', '--tp-text-soft'].flatMap((ink) => ['--tp-bar', '--tp-block', '--tp-ground', '--tp-ground-top'].map((on) => [ink, on, 4.5])),
    ['--tp-thread-1', '--tp-bar', 4.5], ['--tp-fail', '--tp-bar', 4.5], ['--tp-fail', '--tp-fail-wash', 4.5], ['--tp-text', '--tp-fail-wash', 4.5],
    ['--tp-on-solid', '--tp-solid', 4.5], ['--tp-bar', '--tp-fail', 4.5], ['--tp-text', '--tp-hit', 4.5], ['--tp-edge', '--tp-bar', 3],
  ];
  const { light, dark } = looks();
  const low = [];
  for (const [look, v] of [['light', light], ['dark', dark]]) {
    for (const [ink, on, least] of pairs) {
      const got = contrast(hexToRgb(v[ink]), hexToRgb(v[on]));
      if (!(got >= least)) low.push(`${look}: ${ink} on ${on} is ${got.toFixed(2)}, under ${least}`);
    }
  }
  assert(low.length === 0, low.join('; '));
});

async function run() {
  console.log(`${NL}tapestry-explorer-finish #6: the Explorer and the sign-in page in Linen`);
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass += 1;
    } catch (e) {
      console.log(`  FAIL  ${name}${NL}        ${e.message}`);
      failures.push({ name, message: e.message });
      fail += 1;
    }
  }
  console.log(`${NL}tapestry-explorer-linen: ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
