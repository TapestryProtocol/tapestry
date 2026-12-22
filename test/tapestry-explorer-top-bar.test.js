'use strict';
/**
 * tapestry-explorer-read #9 (ADR tapestry-explorer-read/0009): the Explorer's top bar takes the design shell's look,
 * and its wordmark goes home.
 *
 * Stack-free. ExplorerFrame and BrainstormDesignShell are rendered through test/helpers/jsxRender.js with their imports
 * stubbed, and the stylesheets are parsed with appearance-setting's parseCss. The design shell's own values are read
 * from BrainstormDesignShell.jsx and ui/src/styles.css, never copied here, so each check compares the Explorer's bar
 * with /treasure-map's bar as it stands (ADR 0009 Consequences: a change to one bar is made to the other).
 *
 *   TB1 [AC1, AC2, AC4]  in every state of the gate, the bar opens with one home link holding the one wordmark, then
 *                        "Explorer", the web address, the role line and the account button, in that order
 *   TB2 [AC1]            pressing the home link goes to /
 *   TB3 [AC1, AC2]       the home link is the design shell's own: the same name, target and image, and an empty alt
 *   TB4 [AC2]            the wordmark stands at the design shell's height, and no rule hides it in either look
 *   TB5 [AC3]            the bar: sticky, the shell's translucent ground and blur over the Explorer's page colour, no
 *                        line, the shell's z-index, and the height the floating panels already count on
 *   TB6 [AC3]            the inner column: the shell's width and side padding, which is the Explorer's own column
 *   TB7 [AC4]            unchanged: below 1024 px the web address leaves the bar, and the bar shows no alert
 *   TB8 [AC5]            unchanged: the design shell's bar still holds the values the checks above compare with
 *
 * EXPECTED NOW (pre-implementation): TB1 to TB6 fail. The bar holds two design-system Wordmarks and no link, it is a
 * solid card-coloured strip with a hairline under it, and it runs edge to edge. TB7 and TB8 pass now and must keep
 * passing.
 */

const fs = require('fs');
const path = require('path');
const { parseCss } = require('./appearance-setting.test.js').helpers;
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const FRAME = path.join(ROOT, 'ui/src/pages/explorer/ExplorerFrame.jsx');
const SHELL = path.join(ROOT, 'ui/src/components/BrainstormDesignShell.jsx');
const STYLES = path.join(ROOT, 'ui/src/styles.css');
const EXPLORER_CSS = path.join(ROOT, 'ui/src/pages/explorer/explorer.css');
const OWN_TOKENS = path.join(ROOT, 'ui/src/pages/explorer/explorer-own-tokens.css');
const DS_TOKENS = path.join(ROOT, 'ui/src/pages/explorer/explorer-tokens.css');
const ADR = 'ADR tapestry-explorer-read/0009';
const HOST = 'david.tapestry.ninja';
const OWNER = 'aa'.repeat(32);
const WORDS = require(path.join(ROOT, 'src/lib/explorerWords.js')).WORDS;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const isNode = (n) => n !== null && typeof n === 'object' && !Array.isArray(n) && n.type !== undefined;
const classes = (n) => String((n.props && n.props.className) || '').split(/\s+/).filter(Boolean);
const kids = (n) => (n.children || []).filter(isNode);

// ── Rendering ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** Every state the gate can hold, with the pubkey and classification each carries (src/lib/explorerGate.js). */
const GATES = [
  { state: 'checking', pubkey: null, classification: null },
  { state: 'failed', pubkey: null, classification: null },
  { state: 'signed-out', pubkey: null, classification: null },
  { state: 'signed-out-during-visit', pubkey: null, classification: null },
  { state: 'refused', pubkey: OWNER, classification: 'guest' },
  { state: 'owner', pubkey: OWNER, classification: 'owner' },
  { state: 'admin', pubkey: OWNER, classification: 'admin' },
];
const ROLE = { owner: WORDS.X2, admin: WORDS.X3 };

/** A Link that draws an `a` with its target as href, and records where a press goes. */
function routerStub(h, seen) {
  function Link({ to, children, replace, state, end, onClick, ...rest }) {
    const href = typeof to === 'string' ? to : '#';
    return h('a', { ...rest, href, onClick: (e) => { if (onClick) onClick(e); seen.went.push(href); } }, children);
  }
  return { __esModule: true, Link, NavLink: Link };
}

async function withWindow(fn) {
  const had = Object.prototype.hasOwnProperty.call(global, 'window');
  const before = global.window;
  global.window = { location: { host: HOST, pathname: '/explorer/concepts', search: '', hash: '' } };
  try { return await fn(); } finally { if (had) global.window = before; else delete global.window; }
}

/** ExplorerFrame in one gate state, with the account menu stubbed to record its props. */
async function mountFrame(gate) {
  const seen = { went: [], menu: [] };
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': routerStub(h, seen),
      'context/AuthContext': { __esModule: true, useAuth: () => ({ user: gate.pubkey ? { pubkey: gate.pubkey, profile: { name: 'Owner' } } : null, login: async () => {}, logout: async () => {} }) },
      'components/BrainstormUserMenu': {
        __esModule: true,
        default: (props) => { seen.menu.push(props); return h('div', { className: 'bs-usermenu' }, h('button', { type: 'button', 'aria-label': props.buttonLabel })); },
      },
      // The design system's Wordmark, marked, so a bar that still mounts it says so.
      'pages/explorer/ds/Wordmark': { __esModule: true, Wordmark: (p) => h('img', { 'data-ds': 'Wordmark', 'data-variant': p.variant, alt: 'Brainstorm', src: `${p.basePath || ''}assets/logo/wordmark-${p.variant}.svg` }) },
    }),
  });
  return withWindow(async () => {
    const mod = env.load(FRAME);
    const Frame = mod.default;
    await env.mount(env.h(Frame, { gate, onSignedOut: () => {} }, env.h('p', null, 'BODY')));
    assert(env.errors.length === 0, `rendering ExplorerFrame (gate ${gate.state}) raised ${env.errors.map((e) => e.message).join('; ')}`);
    return { env, seen, tree: env.tree };
  });
}

/** BrainstormDesignShell, as /treasure-map mounts it. */
async function mountShell() {
  const seen = { went: [], menu: [] };
  const env = jsxEnv({
    stubs: (h) => ({
      'react-router-dom': routerStub(h, seen),
      'context/AuthContext': { __esModule: true, useAuth: () => ({ user: null, login: async () => {}, logout: async () => {} }) },
      'components/BrainstormUserMenu': { __esModule: true, default: () => h('div', { className: 'bs-usermenu' }) },
    }),
  });
  const mod = env.load(SHELL);
  await env.mount(env.h(mod.default, null, env.h('p', null, 'BODY')));
  assert(env.errors.length === 0, `rendering BrainstormDesignShell raised ${env.errors.map((e) => e.message).join('; ')}`);
  return env.tree;
}

const barOf = (tree) => all(tree, (n) => n.type === 'header' && classes(n).includes('explorer-top-bar'));
const homeLinks = (scope) => all(scope, (n) => n.type === 'a' && n.props.href === '/');
const images = (scope) => all(scope, (n) => n.type === 'img');

/** What `scope` holds in reading order: one entry per link, per image outside a link, per button and per string. */
function readingOrder(scope) {
  const out = [];
  (function go(n) {
    if (n === null || n === undefined || n === false) return;
    if (typeof n === 'string') { if (n.trim()) out.push({ text: n.trim() }); return; }
    if (!isNode(n)) return;
    if (n.type === 'a') { out.push({ link: n.props.href, name: n.props['aria-label'] || text(n).trim() }); return; }
    if (n.type === 'img') { out.push({ image: n.props.src }); return; }
    if (n.type === 'button') { out.push({ button: n.props['aria-label'] || text(n).trim() }); return; }
    for (const c of n.children || []) go(c);
  })(scope);
  return out;
}

// ── Stylesheets ───────────────────────────────────────────────────────────────────────────────────────────────────

const rulesOf = (file) => parseCss(fs.readFileSync(file, 'utf8'));
/** The declarations of every rule outside @media whose selector is exactly `selector`, later ones winning. */
function declsOf(rules, selector) {
  const out = {};
  for (const r of rules) if (!r.context && r.selector === selector) for (const [p, v] of r.decls) out[p] = v;
  return out;
}
/** A length in px: "26px", "1.5rem", "80rem" (16 px to the rem). NaN otherwise. */
function px(v) {
  const m = /^(-?[\d.]+)(px|rem)$/.exec(String(v || '').trim());
  if (!m) return NaN;
  return m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1]);
}
/** A custom property's value on `.explorer`, from the Explorer's own tokens or the design system's. */
function explorerToken(name) {
  const own = declsOf(rulesOf(OWN_TOKENS), '.explorer');
  if (own[name] !== undefined) return own[name];
  return declsOf(rulesOf(DS_TOKENS), '.explorer')[name];
}
/** The design shell's bar, from styles.css: the values every check below compares the Explorer with. */
function shellBar() {
  const rules = rulesOf(STYLES);
  const nav = declsOf(rules, '.bsd-nav');
  const inner = declsOf(rules, '.bsd-nav-inner');
  const logo = declsOf(rules, '.bsd-logo img');
  const glass = [...new Set(rules.filter((r) => !r.context).flatMap((r) => r.decls.filter(([p]) => p === '--bsd-nav-glass').map(([, v]) => v)))];
  const alphas = [...new Set(glass.map((v) => (/rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(v) || [])[1]).filter(Boolean))];
  const blur = (/^blur\(([\d.]+px)\)$/.exec(nav['backdrop-filter'] || '') || [])[1];
  const pad = String(inner.padding || '').split(/\s+/);
  return { nav, inner, logo, glass, alphas, blur, padX: pad[1] === undefined ? pad[0] : pad[1] };
}

// ── TB1 ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('TB1 [AC1, AC2, AC4]: in every state of the gate the bar opens with one link to "/" named "Brainstorm home", holding the one wordmark image and no text; then "Explorer", the web address, the role line (owner and admin only) and the account button (only with a pubkey), in that order, all inside the bar\'s inner column', async () => {
  const wrong = [];
  for (const gate of GATES) {
    const { tree } = await mountFrame(gate);
    const id = `gate ${gate.state}`;
    const bars = barOf(tree);
    if (bars.length !== 1) { wrong.push(`${id}: ${bars.length} top bars (header.explorer-top-bar)`); continue; }
    const bar = bars[0];
    const marks = all(bar, (n) => n.props['data-ds'] === 'Wordmark');
    if (marks.length) wrong.push(`${id}: the bar mounts ${marks.length} design-system Wordmark(s) (${marks.map((m) => m.props['data-variant']).join(', ')}); it mounts none (${ADR} Decision 2)`);
    const inner = kids(bar);
    if (inner.length !== 1 || !classes(inner[0]).includes('explorer-top-bar-inner')) {
      wrong.push(`${id}: the header holds one element, div.explorer-top-bar-inner, around every item (${ADR} Decision 3); it holds ${show(inner.map((n) => `${n.type}.${classes(n).join('.')}`))}`);
    }
    const homes = homeLinks(bar);
    if (homes.length !== 1) { wrong.push(`${id}: the bar holds ${homes.length} link(s) to "/"; it holds one, the wordmark (${ADR} Decision 1)`); continue; }
    const home = homes[0];
    if (home.props['aria-label'] !== 'Brainstorm home') wrong.push(`${id}: the home link is named "Brainstorm home" by its aria-label; got ${show(home.props['aria-label'])}`);
    if (home.props.tabIndex !== undefined && Number(home.props.tabIndex) < 0) wrong.push(`${id}: the home link stays in the Tab order; got tabIndex ${show(home.props.tabIndex)}`);
    if (home.props['aria-hidden'] === true || home.props['aria-hidden'] === 'true') wrong.push(`${id}: the home link is not hidden from assistive technology`);
    const imgs = images(home);
    if (imgs.length !== 1 || imgs[0].props.src !== '/brainstorm-wordmark.svg') wrong.push(`${id}: the home link holds one image, /brainstorm-wordmark.svg; got ${show(imgs.map((i) => i.props.src))}`);
    if (text(home).trim()) wrong.push(`${id}: the home link holds no text, so "Explorer" stays outside it; it reads ${show(text(home).trim())}`);
    const wordmarks = images(bar).filter((i) => /wordmark/i.test(String(i.props.src || '')));
    if (wordmarks.length !== 1) wrong.push(`${id}: the bar holds one wordmark image; got ${show(wordmarks.map((i) => i.props.src))}`);
    const order = readingOrder(bar);
    const want = [{ link: '/', name: 'Brainstorm home' }, { text: WORDS.X1 }, { text: HOST }];
    if (ROLE[gate.state]) want.push({ text: ROLE[gate.state] });
    if (gate.pubkey) want.push({ button: WORDS.X5 });
    if (show(order) !== show(want)) wrong.push(`${id}: the bar reads, left to right, ${show(want)}; it reads ${show(order)} (${ADR} Decision 1; ADR 0001 Decision 4)`);
  }
  assert(wrong.length === 0, `TB1: ${wrong.join('; ')}`);
});

// ── TB2 ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('TB2 [AC1]: pressing the home link goes to "/", the landing page, through the router, in the owner\'s bar and in the bar of a check still running', async () => {
  const wrong = [];
  for (const gate of [GATES[0], GATES[5]]) {
    const { tree, seen } = await mountFrame(gate);
    const home = homeLinks(tree)[0];
    if (!home) { wrong.push(`gate ${gate.state}: the bar holds no link to "/" to press`); continue; }
    await withWindow(async () => home.props.onClick({ preventDefault() {}, defaultPrevented: false }));
    if (show(seen.went) !== show(['/'])) wrong.push(`gate ${gate.state}: one press goes to "/"; it went to ${show(seen.went)}`);
  }
  assert(wrong.length === 0, `TB2: ${wrong.join('; ')} (${ADR} Decision 1)`);
});

// ── TB3 ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('TB3 [AC1, AC2]: the Explorer\'s home link is the design shell\'s own, as /treasure-map draws it: the same target, the same name, the same image, the same empty alt and the same draggable', async () => {
  const shellTree = await mountShell();
  const shellHome = homeLinks(shellTree)[0];
  assert(shellHome, 'TB3: BrainstormDesignShell draws no link to "/" (the reference this story matches)');
  const { tree } = await mountFrame(GATES[5]);
  const home = homeLinks(barOf(tree)[0] || tree)[0];
  assert(home, `TB3: the Explorer's bar holds no link to "/" (${ADR} Decision 1)`);
  const view = (a) => {
    const img = images(a)[0] || { props: {} };
    return { href: a.props.href, name: a.props['aria-label'], src: img.props.src, alt: img.props.alt, draggable: String(img.props.draggable) };
  };
  assert(show(view(home)) === show(view(shellHome)),
    `TB3: the Explorer's home link equals the design shell's (${ADR} Decision 1: "the design shell's own link, the same in its name, its target, its image and its empty alt"); shell ${show(view(shellHome))}, Explorer ${show(view(home))}`);
  const src = fs.readFileSync(FRAME, 'utf8');
  assert(/const HOME_LINK_NAME = 'Brainstorm home';/.test(src),
    `TB3: ExplorerFrame.jsx names the link through one constant, HOME_LINK_NAME, the design shell's string, kept out of explorerWords.js (${ADR} Decision 1)`);
});

// ── TB4 ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('TB4 [AC2]: the wordmark stands at the design shell\'s height (--wordmark-h on .explorer equals .bsd-logo img\'s height), and no rule in explorer.css hides it in Light or in Dark; the black and white swap is gone', () => {
  const rules = rulesOf(EXPLORER_CSS);
  const shell = shellBar();
  const wrong = [];
  const img = declsOf(rules, '.explorer .explorer-home img');
  if (img.height !== 'var(--wordmark-h)') wrong.push(`.explorer .explorer-home img takes height var(--wordmark-h); got ${show(img.height)}`);
  if (img.width !== 'auto') wrong.push(`.explorer .explorer-home img keeps its shape with width auto; got ${show(img.width)}`);
  if (img.display !== 'block') wrong.push(`.explorer .explorer-home img is display block, as .bsd-logo img; got ${show(img.display)}`);
  const h = explorerToken('--wordmark-h');
  if (!(px(h) > 0) || px(h) !== px(shell.logo.height)) wrong.push(`--wordmark-h on .explorer equals the design shell's wordmark height ${show(shell.logo.height)}; got ${show(h)}`);
  const hiders = rules.filter((r) => /explorer-home|explorer-wordmark/.test(r.selector)
    && r.decls.some(([p, v]) => (p === 'display' && /^none\b/.test(v)) || (p === 'visibility' && /^hidden\b/.test(v)) || (p === 'opacity' && /^0(\.0*)?$/.test(v))));
  if (hiders.length) wrong.push(`rules that hide the wordmark: ${hiders.map((r) => `${r.context ? `${r.context} ` : ''}${r.selector}`).join(' | ')}`);
  const swap = [...new Set(rules.filter((r) => /explorer-wordmark-(black|white)/.test(r.selector)).map((r) => r.selector))];
  if (swap.length) wrong.push(`the black and white swap still stands: ${swap.join(' | ')}`);
  assert(wrong.length === 0, `TB4: ${wrong.join('; ')} (${ADR} Decision 2)`);
});

// ── TB5 ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('TB5 [AC3]: .explorer .explorer-top-bar is sticky at the top, at the shell\'s z-index, --top-bar-h tall (64 px), on the Explorer\'s page colour mixed at the shell\'s glass alpha, under the shell\'s backdrop blur, with no line and no padding of its own', () => {
  const rules = rulesOf(EXPLORER_CSS);
  const shell = shellBar();
  const bar = declsOf(rules, '.explorer .explorer-top-bar');
  const wrong = [];
  if (bar.position !== 'sticky') wrong.push(`position sticky; got ${show(bar.position)}`);
  if (px(bar.top) !== 0 && bar.top !== '0') wrong.push(`top 0; got ${show(bar.top)}`);
  if (bar['z-index'] !== 'var(--z-top-bar)') wrong.push(`z-index var(--z-top-bar); got ${show(bar['z-index'])}`);
  if (String(explorerToken('--z-top-bar')) !== String(shell.nav['z-index'])) wrong.push(`--z-top-bar equals the shell's z-index ${show(shell.nav['z-index'])}; got ${show(explorerToken('--z-top-bar'))}`);
  if (bar.height !== 'var(--top-bar-h)') wrong.push(`height var(--top-bar-h); got ${show(bar.height)}`);
  if (px(explorerToken('--top-bar-h')) !== 64) wrong.push(`--top-bar-h stays 64px, /treasure-map's measured bar and the floating panels' bound; got ${show(explorerToken('--top-bar-h'))}`);
  if (shell.alphas.length !== 1) wrong.push(`the shell's --bsd-nav-glass holds one alpha in both looks (the reference); got ${show(shell.glass)}`);
  const pct = shell.alphas.length === 1 ? `${Math.round(Number(shell.alphas[0]) * 100)}%` : '?';
  const wantBg = `color-mix(in srgb, var(--surface-page) ${pct}, transparent)`;
  const bg = bar.background !== undefined ? bar.background : bar['background-color'];
  if (bg !== wantBg) wrong.push(`background ${show(wantBg)}, the Explorer's page colour at the shell's glass alpha; got ${show(bg)}`);
  for (const p of ['backdrop-filter', '-webkit-backdrop-filter']) {
    if (bar[p] !== 'blur(var(--top-bar-blur))') wrong.push(`${p} blur(var(--top-bar-blur)); got ${show(bar[p])}`);
  }
  const blur = explorerToken('--top-bar-blur');
  if (!(px(blur) > 0) || px(blur) !== px(shell.blur)) wrong.push(`--top-bar-blur equals the shell's blur ${show(shell.blur)}; got ${show(blur)}`);
  const lines = rules.filter((r) => /\.explorer-top-bar$/.test(r.selector)).flatMap((r) => r.decls
    .filter(([p, v]) => /^(border(-(top|bottom|left|right|block|block-end|block-start))?|box-shadow|outline)$/.test(p) && !/^(none|0|0px)$/.test(v))
    .map(([p, v]) => `${r.context ? `${r.context} ` : ''}${r.selector} { ${p}: ${v} }`));
  if (lines.length) wrong.push(`the bar draws no line: ${lines.join('; ')}`);
  const pad = bar.padding !== undefined ? bar.padding : bar['padding-inline'];
  if (pad !== undefined && !/^(0|0px)( (0|0px))*$/.test(pad)) wrong.push(`the bar's padding moves to its inner column; the bar has ${show(pad)}`);
  assert(wrong.length === 0, `TB5: .explorer .explorer-top-bar: ${wrong.join('; ')} (${ADR} Decision 3; the shell's .bsd-nav: ${show(shell.nav)})`);
});

// ── TB6 ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('TB6 [AC3]: .explorer .explorer-top-bar-inner is a centred flex row as wide as --container-app (the shell\'s 1280 px) with --space-6 at each side (the shell\'s 24 px), the column the Explorer\'s context row already uses', () => {
  const rules = rulesOf(EXPLORER_CSS);
  const shell = shellBar();
  const inner = declsOf(rules, '.explorer .explorer-top-bar-inner');
  const wrong = [];
  if (inner.display !== 'flex') wrong.push(`display flex; got ${show(inner.display)}`);
  if (inner['align-items'] !== 'center') wrong.push(`align-items center; got ${show(inner['align-items'])}`);
  if (inner.height !== '100%') wrong.push(`height 100%, the bar's own; got ${show(inner.height)}`);
  if (inner['max-width'] !== 'var(--container-app)') wrong.push(`max-width var(--container-app); got ${show(inner['max-width'])}`);
  if (!(inner.margin === '0 auto' || inner['margin-inline'] === 'auto')) wrong.push(`margin 0 auto, centred; got ${show(inner.margin || inner['margin-inline'])}`);
  if (inner.padding !== '0 var(--space-6)') wrong.push(`padding 0 var(--space-6); got ${show(inner.padding)}`);
  if (px(explorerToken('--container-app')) !== px(shell.inner['max-width'])) wrong.push(`--container-app (${show(explorerToken('--container-app'))}) equals the shell's column ${show(shell.inner['max-width'])}`);
  if (px(explorerToken('--space-6')) !== px(shell.padX)) wrong.push(`--space-6 (${show(explorerToken('--space-6'))}) equals the shell's side padding ${show(shell.padX)}`);
  const ctx = declsOf(rules, '.explorer .explorer-context-row');
  if (ctx['max-width'] !== 'var(--container-app)' || !/var\(--space-6\)/.test(String(ctx.padding))) wrong.push(`the context row keeps the same column (max-width var(--container-app), --space-6 at each side), so the wordmark lines up with the content; got ${show({ maxWidth: ctx['max-width'], padding: ctx.padding })}`);
  assert(wrong.length === 0, `TB6: .explorer .explorer-top-bar-inner: ${wrong.join('; ')} (${ADR} Decision 3)`);
});

// ── TB7 ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('TB7 [AC4]: unchanged: below 1024 px the web address leaves a bar that holds the account menu, and stays in a bar that holds none; the account menu is mounted with showAlerts false, so the bar shows no alert', async () => {
  const wrong = [];
  const rules = rulesOf(EXPLORER_CSS);
  const narrow = rules.filter((r) => r.context && /max-width:\s*1023px/.test(r.context) && r.selector === '.explorer .explorer-host-moves' && r.decls.some(([p, v]) => p === 'display' && v === 'none'));
  if (!narrow.length) wrong.push('explorer.css hides .explorer .explorer-host-moves inside @media (max-width: 1023px)');
  const owner = await mountFrame(GATES[5]);
  const hostOwner = all(owner.tree, (n) => text(n).trim() === HOST && classes(n).includes('explorer-host'))[0];
  if (!hostOwner || !classes(hostOwner).includes('explorer-host-moves')) wrong.push(`with the account menu, the web address carries explorer-host-moves; got ${show(hostOwner && classes(hostOwner))}`);
  if (!owner.seen.menu.length || owner.seen.menu.some((p) => p.showAlerts !== false)) wrong.push(`the account menu is mounted with showAlerts false; got ${show(owner.seen.menu.map((p) => p.showAlerts))}`);
  const checking = await mountFrame(GATES[0]);
  const hostChecking = all(checking.tree, (n) => text(n).trim() === HOST && classes(n).includes('explorer-host'))[0];
  if (!hostChecking || classes(hostChecking).includes('explorer-host-moves')) wrong.push(`with no account menu, the web address stays at every width (no explorer-host-moves); got ${show(hostChecking && classes(hostChecking))}`);
  assert(wrong.length === 0, `TB7: ${wrong.join('; ')} (ADR tapestry-explorer-read/0001 Decision 4, kept by ${ADR})`);
});

// ── TB8 ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('TB8 [AC5]: unchanged: the design shell\'s bar, the reference: a link to "/" named "Brainstorm home" holding /brainstorm-wordmark.svg, and in styles.css a sticky .bsd-nav on --bsd-nav-glass under a backdrop blur with no line, a .bsd-nav-inner column with side padding, and a .bsd-logo img height', async () => {
  const wrong = [];
  const tree = await mountShell();
  const home = homeLinks(tree)[0];
  if (!home) wrong.push('BrainstormDesignShell draws a link to "/"');
  else {
    if (home.props['aria-label'] !== 'Brainstorm home') wrong.push(`its name is "Brainstorm home"; got ${show(home.props['aria-label'])}`);
    const img = images(home)[0];
    if (!img || img.props.src !== '/brainstorm-wordmark.svg' || img.props.alt !== '') wrong.push(`it holds /brainstorm-wordmark.svg with an empty alt; got ${show(img && img.props)}`);
  }
  const shell = shellBar();
  if (shell.nav.position !== 'sticky') wrong.push(`.bsd-nav is sticky; got ${show(shell.nav.position)}`);
  if (shell.nav.background !== 'var(--bsd-nav-glass)') wrong.push(`.bsd-nav's ground is var(--bsd-nav-glass); got ${show(shell.nav.background)}`);
  if (!shell.blur) wrong.push(`.bsd-nav has a px backdrop blur; got ${show(shell.nav['backdrop-filter'])}`);
  if (Object.keys(shell.nav).some((p) => /^border|box-shadow/.test(p))) wrong.push(`.bsd-nav draws no line; got ${show(shell.nav)}`);
  if (shell.glass.length !== 2 || shell.alphas.length !== 1) wrong.push(`--bsd-nav-glass holds a Light and a Dark value at one alpha; got ${show(shell.glass)}`);
  if (!(px(shell.inner['max-width']) > 0)) wrong.push(`.bsd-nav-inner has a px max-width; got ${show(shell.inner['max-width'])}`);
  if (!(px(shell.padX) > 0)) wrong.push(`.bsd-nav-inner has side padding; got ${show(shell.inner.padding)}`);
  if (!(px(shell.logo.height) > 0)) wrong.push(`.bsd-logo img has a px height; got ${show(shell.logo.height)}`);
  assert(wrong.length === 0, `TB8: the design shell's bar, which ${ADR} matches and leaves alone: ${wrong.join('; ')}`);
});

async function run() {
  console.log('\ntapestry-explorer-read #9: the Explorer\'s top bar matches the Treasure Map\'s, and its wordmark goes home');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass += 1;
    } catch (e) {
      console.log(`  FAIL  ${name}\n        ${e.message}`);
      failures.push({ name, message: e.message });
      fail += 1;
    }
  }
  console.log(`\ntapestry-explorer-top-bar: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

module.exports = { run };
