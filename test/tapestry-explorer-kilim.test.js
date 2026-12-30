'use strict';
/**
 * tapestry-explorer-finish #7: Kilim (skin 1) stylesheet for the Explorer and the sign-in page, unwired.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.md
 * ADR:   engineering-team/decisions/tapestry-explorer-finish/0005-kilim-stylesheet-and-shared-rules-follow-up.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.test-plan.md (KM1-KM15)
 *
 * Stack-free. Both stylesheets are parsed and compared structurally, fonts are checked against disk and ALWAYS_OPEN,
 * contrast is computed from the token maps, and an unwired guard ensures nothing imports kilim.css yet.
 */

const fs = require('fs');
const path = require('path');
const { parseCss, hexToRgb, contrast } = require('./appearance-setting.test.js').helpers;
const { jsxEnv } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const LINEN_CSS = 'ui/src/skins/linen.css';
const KILIM_CSS = 'ui/src/skins/kilim.css';
const EXPLORER_STYLESHEETS = [
  'ui/src/pages/explorer/explorer.css',
  'ui/src/pages/explorer/explorer-graphical.css',
  'ui/src/pages/explorer/explorer-trust.css',
];
const FONTS = ['commissioner-latin.woff2', 'red-hat-mono-500-latin.woff2'];
const HERE = '[data-skin="1"]';
const DARK = `${HERE}[data-appearance="dark"]`;
const LINEN_HERE = '[data-skin="2"]';
const LINEN_DARK = `${LINEN_HERE}[data-appearance="dark"]`;

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const keyOf = (r) => `${r.context ? `${r.context} :: ` : ''}${r.selector}`;

function filesUnder(rel, keep, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
    const at = `${rel}/${e.name}`;
    if (e.isDirectory()) filesUnder(at, keep, out);
    else if (keep.test(e.name)) out.push(at);
  }
  return out;
}

/** The selectors in `css` that could match on a page whose <html> has no data-skin="1". */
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

/** Selectors from linen.css (with data-skin="2" rewritten to "1") intentionally left out of kilim.css. */
const LEFT_OUT = new Map([
  ['[data-skin="1"] .explorer a:focus-visible', 'Kilim has square corners (0px), so a focused link needs no border-radius'],
  ['[data-skin="1"] .explorer .explorer-input:hover:not(:disabled)', 'Kilim inputs already carry a 3px text-colour edge at rest'],
  ['[data-skin="1"] .explorer :is(.explorer-preview-panel, .explorer-health-audit-tabs) .explorer-tab.explorer-tab-current:is(*, :hover)', 'Health-audit tabs keep the block active tab on a card; preview-panel tabs get inverted block rules of their own'],
  ['[data-skin="1"] .explorer :is(.bs-usermenu-dropdown, .explorer-seen-menu)', 'Kilim has square corners (0px), already set by the shared floating-panel rule'],
  ['[data-skin="1"] .explorer :is(.explorer-picker-kind-active, .explorer-chooser-row-current)', 'replaced by higher-specificity compound classes so active rows beat the rest-state link rule without !important'],
  ['[data-skin="1"] .explorer :is(.explorer-choice[aria-pressed="true"], .explorer-choice[aria-current="page"], .explorer-set-also[aria-pressed="true"], .bs-usermenu-pov-btn.is-active, .bs-appearance-option.is-active):is(*, :hover)', 'replaced by higher-specificity selector with :not(:disabled, [aria-disabled="true"]) so pressed, current, and active choices beat the hover rule without !important'],
]);

/** Selectors unique to kilim.css that linen.css lacks. */
const KILIM_OWN = new Map([
  ['[data-skin="1"] :is(.explorer, .bsp-page, .bs-login-error-modal) :is(strong, b)', 'explicit bold weight capped at 760 so strong/b do not jump to 900'],
  ['[data-skin="1"] .explorer button:is([style*="185, 28, 28"]):not(:disabled)', 'hover fill and ink for destructive button override'],
  ['[data-skin="1"] .explorer button[style*="--font-sans"]:is(:disabled, [aria-disabled="true"]):is(*, :hover)', 'unified Kilim disabled look for every design-system Button variant including outline'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab', 'preview-panel tab rests on inverted block surface'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab:hover', 'preview-panel tab hover on inverted block surface'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab.explorer-tab-current:is(*, :hover)', 'active preview-panel tab inverts to ground fill'],
  ['[data-skin="1"] .explorer .explorer-list-panel', '3px edge frame on list panel'],
  ['[data-skin="1"] .explorer .explorer-preview-panel', 'inverted block surface and role tokens for preview panel'],
  ['[data-skin="1"] .explorer .explorer-preview-panel :focus-visible', 'ground-colour focus ring inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel ::selection', 'selection highlight inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel :is(a:not(.explorer-open-link), .explorer-text-control):is(*, :hover)', 'readable links and text controls inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-preview-label', 'bold label ink inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-bar', 'loading bar colour inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel a.explorer-open-link', 'ground-filled action link in preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel a.explorer-open-link:hover', 'hover fill and ink for preview action link'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected', 'selected table row flips role and tone tokens to block'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected :is(a, .explorer-text-control):is(*, :hover)', 'readable links and text controls on selected row block'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected :focus-visible', 'on-block focus ring on selected row'],
  ['[data-skin="1"] .explorer .explorer-set-row-selected', 'selected set row flips to inverted block'],
  ['[data-skin="1"] .explorer .explorer-set-row-selected :is(a, .explorer-text-control):is(*, :hover)', 'readable links and controls on selected set row'],
  ['[data-skin="1"] .explorer .explorer-set-row-selected :focus-visible', 'on-block focus ring on selected set row'],
  ['[data-skin="1"] .explorer .explorer-set-tag button', 'set-tag button keeps bar ink inside wash'],
  ['[data-skin="1"] .explorer .explorer-list-row-current .explorer-list-here', 'soft on-block label for current list row'],
  ['[data-skin="1"] .explorer .explorer-failure', 'solid filled failure panel with on-fail ink'],
  ['[data-skin="1"] .explorer .explorer-failure :is(.explorer-failure-title, .explorer-problem)', 'readable title and problem text on failure fill'],
  ['[data-skin="1"] .explorer .explorer-failure :is(a, .explorer-text-control):is(*, :hover)', 'links and text controls keep on-fail ink on failure fill'],
  ['[data-skin="1"] .explorer .explorer-failure button[style*="solid rgb(var(--brand-link))"]', 'secondary button outline uses on-fail ink on failure fill'],
  ['[data-skin="1"] .explorer .explorer-failure button[style*="solid rgb(var(--brand-link))"]:hover:not(:disabled)', 'hover styling for secondary button inside failure panel'],
  ['[data-skin="1"] .explorer .explorer-failure :focus-visible', 'on-fail focus ring inside failure panel'],
  ['[data-skin="1"] .explorer .explorer-toast', 'inverted block toast with ground outline'],
  ['[data-skin="1"] .explorer .explorer-top-bar :focus-visible', 'on-block focus ring in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar :is(.bs-usermenu-dropdown, .bs-usermenu-avatar-btn)', 'reset role and tone tokens to bar values inside account button and dropdown'],
  ['[data-skin="1"] .explorer .explorer-top-bar ::selection', 'selection highlight in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar .explorer-role', 'soft on-block role line in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar .explorer-name', 'bold product name in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar .bs-usermenu-dropdown :focus-visible', 'reset focus ring inside account dropdown on bar ground'],
  ['[data-skin="1"] .explorer .explorer-chooser.explorer-chooser-inline', 'inline chooser stays frameless without shadow ring'],
  ['[data-skin="1"] .explorer :is(.bs-usermenu-link:not(.is-disabled), .bs-usermenu-pins-btn, .bs-usermenu-settings-btn, .bs-usermenu-signout, .explorer-seen-item, .explorer-chooser-row, .explorer-picker-kind, a.explorer-picker-item):hover:not(:disabled) :is(.explorer-chooser-key, .explorer-picker-inview, .explorer-picker-count, .caption)', 'secondary labels inherit on-block ink on hover'],
  ['[data-skin="1"] .explorer :is(.explorer-picker-kind.explorer-picker-kind-active, .explorer-chooser-row.explorer-chooser-row-current)', 'higher-specificity active row rule beats rest-state link rule without !important'],
  ['[data-skin="1"] .explorer :is(.explorer-picker-kind.explorer-picker-kind-active, .explorer-chooser-row.explorer-chooser-row-current) :is(.explorer-chooser-key, .explorer-picker-inview, .explorer-picker-count, .caption)', 'secondary labels inherit on-block ink on active row'],
  ['[data-skin="1"] .explorer :is(.explorer-choice[aria-pressed="true"], .explorer-choice[aria-current="page"], .explorer-set-also[aria-pressed="true"], .bs-usermenu-pov-btn.is-active, .bs-appearance-option.is-active):is(*, :hover):not(:disabled, [aria-disabled="true"])', 'higher-specificity pressed, current, and active choice rule that beats the choice hover rule without !important'],
  ['[data-skin="1"] .explorer .explorer-search-row-marked :is(a, .caption, .body-small, p, .mono)', 'search row text inherits on-block ink when marked'],
  ['[data-skin="1"] .explorer .explorer-search-row-marked .explorer-search-hit', 'search hit flips to ground on marked row'],
  ['[data-skin="1"] .explorer :is(.explorer-headers-card.is-tinted, .explorer-list-row-current, .explorer-search-row-marked) :focus-visible', 'on-block focus ring inside tinted headers cards, current list rows, and marked search rows'],
  ['[data-skin="1"][data-appearance="dark"]:root .explorer .explorer-whole-kinds .explorer-choice svg', 'constant box sizing and padding on Dark line-kind samples so chips keep the same width pressed and unpressed'],
  ['[data-skin="1"][data-appearance="dark"]:root .explorer .explorer-whole-kinds .explorer-choice[aria-pressed="true"] svg', 'picture-ground patch behind Dark pressed line-kind samples so native line colours stay readable'],
  ['[data-skin="1"] .explorer .explorer-setup-fill', 'solid block progress fill in place of gradient'],
  ['@media (max-width: 699px) :: [data-skin="1"] h1.bs-login-error-title', '28px page heading on narrow screens per size scale'],
  ['@media (min-width: 601px) :: [data-skin="1"]:has(.bs-login-error-backdrop) .bsp-page > .bs-login-error-modal', 'hide sign-in card behind centred LoginErrorModal above the 600px bottom-sheet width'],
]);

const needKilim = () => {
  assert(exists(KILIM_CSS), `${KILIM_CSS} does not exist yet`);
  return read(KILIM_CSS);
};

// ── Without the attribute ─────────────────────────────────────────────────────────────────────────────────────────

test('KM1: every rule of kilim.css needs data-skin="1" on <html>, and no other at-rule applies by itself', () => {
  const css = needKilim();
  assert(parseCss(css).length > 100, 'the stylesheet was read and has over 100 rules');
  assert(loose(css).length === 0, `each selector starts with ${HERE}; these don't: ${show(loose(css))}`);
  for (const [leak, want] of [['.explorer a { color: red }', '.explorer a'], [`${HERE} a, .explorer b { color: red }`, '.explorer b'], [`@media (max-width: 9px) { :root { color: red } }`, ':root']]) {
    assert(show(loose(`${css}${NL}${leak}`)) === show([want]), `the check names ${want}; got ${show(loose(`${css}${NL}${leak}`))}`);
  }
  const at = [...new Set(bare(css).match(/@[\w-]+/g))].sort();
  assert(at.every((a) => ['@font-face', '@media'].includes(a)), `only @font-face and @media appear; got ${show(at)}`);
});

// ── Coverage against Linen ────────────────────────────────────────────────────────────────────────────────────────

test('KM2: every selector of linen.css has a Kilim counterpart or stands in LEFT_OUT, and extra Kilim selectors stand in KILIM_OWN', () => {
  const linenKeys = new Set(parseCss(read(LINEN_CSS)).map((r) => keyOf(r).replaceAll(LINEN_HERE, HERE)));
  const kilimKeys = new Set(parseCss(needKilim()).map(keyOf));
  const problems = [];

  for (const k of linenKeys) {
    if (!kilimKeys.has(k) && !LEFT_OUT.has(k)) problems.push(`missing from kilim.css and LEFT_OUT: ${k}`);
  }
  for (const [k, reason] of LEFT_OUT) {
    if (!reason || !String(reason).trim()) problems.push(`LEFT_OUT entry lacks a reason: ${k}`);
    if (!linenKeys.has(k)) problems.push(`stale LEFT_OUT entry (not in linen.css): ${k}`);
    if (kilimKeys.has(k)) problems.push(`stale LEFT_OUT entry (present in kilim.css): ${k}`);
  }
  for (const k of kilimKeys) {
    if (!linenKeys.has(k) && !KILIM_OWN.has(k)) problems.push(`extra selector not in KILIM_OWN: ${k}`);
  }
  for (const [k, reason] of KILIM_OWN) {
    if (!reason || !String(reason).trim()) problems.push(`KILIM_OWN entry lacks a reason: ${k}`);
    if (!kilimKeys.has(k)) problems.push(`stale KILIM_OWN entry (not in kilim.css): ${k}`);
    if (linenKeys.has(k)) problems.push(`stale KILIM_OWN entry (also in linen.css): ${k}`);
  }
  assert(problems.length === 0, problems.join('; '));
});

// ── Tokens ────────────────────────────────────────────────────────────────────────────────────────────────────────

const looks = (file, here, dark) => {
  const rules = parseCss(read(file));
  const light = tokensOf(rules, here);
  return { rules, light, darkOverrides: tokensOf(rules, dark), dark: { ...light, ...tokensOf(rules, dark) } };
};

test('KM3: the same --tp-* names are defined for Kilim as for Linen, in Light and in Dark', () => {
  needKilim();
  const linen = looks(LINEN_CSS, LINEN_HERE, LINEN_DARK);
  const kilim = looks(KILIM_CSS, HERE, DARK);
  const tpNames = (obj) => Object.keys(obj).filter((k) => k.startsWith('--tp-')).sort();
  const missing = [];
  for (const [label, want, got] of [
    ['Light', tpNames(linen.light), new Set(tpNames(kilim.light))],
    ['Dark overrides', tpNames(linen.darkOverrides), new Set(tpNames(kilim.darkOverrides))],
    ['Dark merged', tpNames(linen.dark), new Set(tpNames(kilim.dark))],
  ]) {
    for (const name of want) if (!got.has(name)) missing.push(`${label} missing ${name}`);
  }
  assert(missing.length === 0, missing.join('; '));
});

test('KM4: each bare-number Explorer token is the Kilim value it stands for, in Light and in Dark', () => {
  needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const stands = {
    '--background': '--tp-ground', '--foreground': '--tp-text', '--card': '--tp-bar', '--card-foreground': '--tp-text', '--popover': '--tp-bar',
    '--popover-foreground': '--tp-text', '--border': '--tp-line', '--input': '--tp-edge', '--muted': '--tp-wash', '--muted-foreground': '--tp-text-soft',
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

// ── Fonts ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('KM5: each font address in kilim.css is a font the instance serves before sign-in, and Commissioner is used nowhere else', () => {
  const css = bare(needKilim());
  const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]);
  assert(show(urls) === show(FONTS.map((f) => `/fonts/${f}`)), `two addresses, both the instance's own; got ${show(urls)}`);
  assert(!/https?:|\/\/[a-z]/i.test(css), 'no address of another host stands anywhere in it');
  const { ALWAYS_OPEN } = require('../src/lib/readAccess');
  for (const f of FONTS) {
    const file = path.join(ROOT, 'ui/public/fonts', f);
    assert(fs.existsSync(file), `${f} is in ui/public/fonts`);
    const bytes = fs.readFileSync(file);
    assert(bytes.subarray(0, 4).toString('latin1') === 'wOF2' && bytes.readUInt32BE(8) === bytes.length, `${f} is a whole woff2 file`);
    assert(ALWAYS_OPEN.some((r) => r.method === 'GET' && r.pattern && r.pattern.test(`/fonts/${f}`)), `a private brain serves ${f} before a sign-in`);
    assert(read('ui/public/fonts/README.md').includes(`\`${f}\``), `the fonts' README names ${f} and its licence`);
  }
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1].match(/font-family:\s*"([^"]+)"/)[1]);
  assert(show(faces) === show(['Commissioner', 'Red Hat Mono']), `the two families; got ${show(faces)}`);
  const others = filesUnder('ui/src', /\.(css|jsx|js)$/).filter((f) => f !== KILIM_CSS && read(f).includes('Commissioner'));
  assert(others.length === 0, `no other file names Commissioner; got ${show(others)}`);
});

// ── Contrast ──────────────────────────────────────────────────────────────────────────────────────────────────────

test('KM6: words read at 4.5:1 or more on every Kilim ground they stand on, and control edges and focus rings at 3:1, in Light and in Dark', () => {
  needKilim();
  const pairs = [
    // Text on ground, bar, wash (>= 4.5:1)
    ['--tp-text', '--tp-ground', 4.5],
    ['--tp-text', '--tp-ground-top', 4.5],
    ['--tp-text-soft', '--tp-ground', 4.5],
    ['--tp-text', '--tp-bar', 4.5],
    ['--tp-on-bar', '--tp-bar', 4.5],
    ['--tp-text-soft', '--tp-bar', 4.5],
    ['--tp-on-bar-soft', '--tp-bar', 4.5],
    ['--tp-text', '--tp-wash', 4.5],
    ['--tp-on-bar', '--tp-wash', 4.5],
    ['--tp-text-soft', '--tp-wash', 4.5],
    ['--tp-on-bar-soft', '--tp-wash', 4.5],
    // Block surfaces
    ['--tp-on-block', '--tp-block', 4.5],
    ['--tp-on-block-soft', '--tp-block', 4.5],
    ['--tp-on-block', '--tp-block-line', 4.5],
    ['--tp-on-block-soft', '--tp-block-line', 4.5],
    ['--tp-on-solid', '--tp-solid', 4.5],
    // Hover button, links, and selection
    ['--tp-ground', '--tp-thread-1', 4.5],
    ['--tp-thread-1', '--tp-ground', 4.5],
    ['--tp-thread-1', '--tp-bar', 4.5],
    ['--tp-thread-1', '--tp-wash', 4.5],
    ['--tp-thread-1-on-block', '--tp-block', 4.5],
    ['--tp-block', '--tp-thread-1-on-block', 4.5],
    // Failure states
    ['--tp-on-fail', '--tp-fail', 4.5],
    ['--tp-fail', '--tp-ground', 4.5],
    ['--tp-fail', '--tp-bar', 4.5],
    ['--tp-fail', '--tp-fail-wash', 4.5],
    ['--tp-text', '--tp-fail-wash', 4.5],
    ['--tp-fail-on-block', '--tp-block', 4.5],
    // Disabled and search hit
    ['--tp-on-off', '--tp-off', 4.5],
    ['--tp-on-hit', '--tp-hit', 4.5],
    // Control edges, underlines, and focus indicators (>= 3:1)
    ['--tp-edge', '--tp-bar', 3],
    ['--tp-edge', '--tp-ground', 3],
    ['--tp-thread-1', '--tp-bar', 3],
    ['--tp-thread-1', '--tp-ground', 3],
    ['--tp-thread-2', '--tp-ground', 3],
    ['--tp-thread-2', '--tp-bar', 3],
    ['--tp-thread-2-on-block', '--tp-block', 3],
    ['--tp-ground', '--tp-block', 3],
  ];
  const { light, dark } = looks(KILIM_CSS, HERE, DARK);
  const low = [];
  for (const [look, v] of [['light', light], ['dark', dark]]) {
    for (const [ink, on, least] of pairs) {
      const got = contrast(hexToRgb(v[ink]), hexToRgb(v[on]));
      if (!(got >= least)) low.push(`${look}: ${ink} (${v[ink]}) on ${on} (${v[on]}) is ${got.toFixed(2)}, under ${least}`);
    }
  }
  assert(low.length === 0, low.join('; '));
});

// ── Unwired guard ─────────────────────────────────────────────────────────────────────────────────────────────────

test('KM7: nothing imports kilim.css yet, and nothing outside kilim.css sets or mentions data-skin="1"', () => {
  const code = filesUnder('ui/src', /\.(jsx|js|css)$/);
  const imports = code.filter((f) => f !== KILIM_CSS && /kilim\.css/i.test(read(f)));
  assert(imports.length === 0, `nothing imports kilim.css yet; named in ${show(imports)}`);
  const mentions = code.filter((f) => f !== KILIM_CSS && /data-skin=["']?1["']?|kilim/i.test(read(f)));
  assert(mentions.length === 0, `nothing outside kilim.css names data-skin="1" or kilim; named in ${show(mentions)}`);
  const html = read('ui/index.html');
  assert(!/kilim|data-skin=["']?1["']?/i.test(html), 'ui/index.html does not reference kilim or data-skin="1"');
});

// ── Helpers for browser-drawn checks: specificity, colour resolution, and structural selector matching ────────────

function splitTopLevel(str, sep) {
  const out = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (quote) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') depth -= 1;
    else if (depth === 0 && ch === sep) {
      out.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = str.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

function tokenizeParts(sel) {
  const parts = [];
  let i = 0;
  while (i < sel.length) {
    while (i < sel.length && /\s/.test(sel[i])) i += 1;
    if (i >= sel.length) break;
    if (sel[i] === '>' || sel[i] === '+' || sel[i] === '~') {
      parts.push({ combinator: sel[i] });
      i += 1;
      continue;
    }
    let start = i;
    let depth = 0;
    let quote = null;
    while (i < sel.length) {
      const ch = sel[i];
      if (quote) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === quote) quote = null;
        i += 1;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; i += 1; continue; }
      if (ch === '(' || ch === '[') { depth += 1; i += 1; continue; }
      if (ch === ')' || ch === ']') { depth -= 1; i += 1; continue; }
      if (depth === 0 && /[\s>+~]/.test(ch)) break;
      i += 1;
    }
    parts.push({ compound: sel.slice(start, i) });
  }
  return parts;
}

function parseCompound(compound) {
  const tokens = [];
  let i = 0;
  while (i < compound.length) {
    const ch = compound[i];
    if (ch === '#') {
      const m = compound.slice(i).match(/^#([a-zA-Z0-9_-]+)/);
      if (!m) throw new Error(`bad id in ${compound}`);
      tokens.push({ kind: 'id', name: m[1] });
      i += m[0].length;
    } else if (ch === '.') {
      const m = compound.slice(i).match(/^\.([a-zA-Z0-9_-]+)/);
      if (!m) throw new Error(`bad class in ${compound}`);
      tokens.push({ kind: 'class', name: m[1] });
      i += m[0].length;
    } else if (ch === '[') {
      let j = i + 1;
      let quote = null;
      while (j < compound.length) {
        const c = compound[j];
        if (quote) {
          if (c === '\\') { j += 2; continue; }
          if (c === quote) quote = null;
        } else if (c === '"' || c === "'") {
          quote = c;
        } else if (c === ']') {
          break;
        }
        j += 1;
      }
      tokens.push({ kind: 'attr', raw: compound.slice(i + 1, j).trim() });
      i = j + 1;
    } else if (ch === ':') {
      if (compound[i + 1] === ':') {
        const m = compound.slice(i).match(/^::([a-zA-Z0-9_-]+)/);
        if (!m) throw new Error(`bad pseudo-element in ${compound}`);
        tokens.push({ kind: 'pseudo-el', name: m[1] });
        i += m[0].length;
      } else {
        const m = compound.slice(i).match(/^:([a-zA-Z0-9_-]+)/);
        if (!m) throw new Error(`bad pseudo-class in ${compound}`);
        const name = m[1];
        i += m[0].length;
        if (compound[i] === '(') {
          let j = i + 1;
          let depth = 1;
          let quote = null;
          while (j < compound.length && depth > 0) {
            const c = compound[j];
            if (quote) {
              if (c === '\\') { j += 2; continue; }
              if (c === quote) quote = null;
            } else if (c === '"' || c === "'") {
              quote = c;
            } else if (c === '(') depth += 1;
            else if (c === ')') depth -= 1;
            j += 1;
          }
          tokens.push({ kind: 'pseudo-fn', name, arg: compound.slice(i + 1, j - 1) });
          i = j;
        } else {
          tokens.push({ kind: 'pseudo', name });
        }
      }
    } else if (ch === '*') {
      tokens.push({ kind: 'star' });
      i += 1;
    } else {
      const m = compound.slice(i).match(/^([a-zA-Z0-9_-]+)/);
      if (!m) throw new Error(`unexpected token at ${i} in ${compound}`);
      tokens.push({ kind: 'tag', name: m[1].toLowerCase() });
      i += m[0].length;
    }
  }
  return tokens;
}

const addSpec = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cmpSpec = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);

function specificity(selector) {
  let spec = [0, 0, 0];
  for (const part of tokenizeParts(selector)) {
    if (!part.compound) continue;
    for (const tok of parseCompound(part.compound)) {
      if (tok.kind === 'id') spec = addSpec(spec, [1, 0, 0]);
      else if (tok.kind === 'class' || tok.kind === 'attr' || tok.kind === 'pseudo') spec = addSpec(spec, [0, 1, 0]);
      else if (tok.kind === 'pseudo-el' || tok.kind === 'tag') spec = addSpec(spec, [0, 0, 1]);
      else if (tok.kind === 'pseudo-fn') {
        if (tok.name === 'where') continue;
        if (['is', 'not', 'has'].includes(tok.name)) {
          let best = [0, 0, 0];
          for (const a of splitTopLevel(tok.arg, ',')) {
            const s = specificity(a);
            if (cmpSpec(s, best) > 0) best = s;
          }
          spec = addSpec(spec, best);
        } else {
          spec = addSpec(spec, [0, 1, 0]);
        }
      }
    }
  }
  return spec;
}

function matchAttr(raw, el) {
  const m = raw.match(/^([a-zA-Z0-9_-]+)(?:(\*|\^|\$)?=\s*("([^"]*)"|'([^']*)'|([^\s]+)))?$/);
  if (!m) return false;
  const [, name, op, , dq, sq, bareVal] = m;
  const attrs = el.attrs || {};
  if (!(name in attrs)) return false;
  if (!op && dq === undefined && sq === undefined && bareVal === undefined) return attrs[name] !== false && attrs[name] !== undefined;
  const expected = dq ?? sq ?? bareVal ?? '';
  const actual = String(attrs[name]);
  if (op === '*') return actual.includes(expected);
  if (op === '^') return actual.startsWith(expected);
  if (op === '$') return actual.endsWith(expected);
  return actual === expected;
}

function matchCompound(compound, el, chain = null, ci = 0) {
  const classes = el.classes || [];
  const pseudos = el.pseudos || [];
  for (const tok of parseCompound(compound)) {
    if (tok.kind === 'star') continue;
    if (tok.kind === 'tag' && (el.tag || '').toLowerCase() !== tok.name) return false;
    if (tok.kind === 'id' && el.id !== tok.name) return false;
    if (tok.kind === 'class' && !classes.includes(tok.name)) return false;
    if (tok.kind === 'attr' && !matchAttr(tok.raw, el)) return false;
    if (tok.kind === 'pseudo' && !pseudos.includes(tok.name)) return false;
    if (tok.kind === 'pseudo-el') return false;
    if (tok.kind === 'pseudo-fn') {
      const subChain = chain ? chain.slice(0, ci + 1) : [el];
      if (tok.name === 'is' || tok.name === 'where') {
        if (!splitTopLevel(tok.arg, ',').some((a) => matchesChain(a, subChain))) return false;
      } else if (tok.name === 'not') {
        if (splitTopLevel(tok.arg, ',').some((a) => matchesChain(a, subChain))) return false;
      } else {
        return false;
      }
    }
  }
  return true;
}

/** Matches a selector against a chain of elements [root, ..., target]. */
function matchesChain(selector, chain) {
  const raw = tokenizeParts(selector);
  const steps = [];
  for (let i = 0; i < raw.length; i += 1) {
    if (raw[i].compound) {
      const comb = i > 0 && raw[i - 1].combinator ? raw[i - 1].combinator : (steps.length ? ' ' : null);
      steps.push({ comb, compound: raw[i].compound });
    }
  }
  function go(si, ci) {
    if (si < 0) return true;
    if (ci < 0) return false;
    if (!matchCompound(steps[si].compound, chain[ci], chain, ci)) return false;
    if (si === 0) return true;
    if (steps[si].comb === '>') return go(si - 1, ci - 1);
    for (let k = ci - 1; k >= 0; k -= 1) {
      if (go(si - 1, k)) return true;
    }
    return false;
  }
  return go(steps.length - 1, chain.length - 1);
}

/** Resolves CSS colour expressions (var(), #hex, hsl(), rgb()) to [r, g, b]. */
function resolveColor(val, scopeTokens, themeTokens, depth = 0) {
  if (!val || depth > 12) return null;
  let v = val.replace(/\s*!important\s*$/i, '').trim();
  if (v === 'none' || v === 'transparent' || v === 'inherit' || v === 'currentColor') return v;
  const varMatch = v.match(/^var\(\s*(--[a-zA-Z0-9-]+)(?:\s*,\s*([^)]+))?\s*\)$/);
  if (varMatch) {
    const [, name, fallback] = varMatch;
    const next = Object.prototype.hasOwnProperty.call(scopeTokens, name)
      ? scopeTokens[name]
      : Object.prototype.hasOwnProperty.call(themeTokens, name)
        ? themeTokens[name]
        : fallback;
    return resolveColor(next, scopeTokens, themeTokens, depth + 1);
  }
  // Substitute any inline var(...) inside hsl()/rgb()/shorthands.
  v = v.replace(/var\(\s*(--[a-zA-Z0-9-]+)(?:\s*,\s*([^)]+))?\s*\)/g, (_, name, fallback) => {
    if (Object.prototype.hasOwnProperty.call(scopeTokens, name)) return scopeTokens[name];
    if (Object.prototype.hasOwnProperty.call(themeTokens, name)) return themeTokens[name];
    return fallback || '';
  }).trim();
  if (/^#[0-9a-f]{3,8}$/i.test(v)) return hexToRgb(v).slice(0, 3);
  const hsl = v.match(/^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/i);
  if (hsl) return hslToRgb(+hsl[1], +hsl[2] / 100, +hsl[3] / 100);
  const rgb = v.match(/^rgb\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgb) return [+rgb[1], +rgb[2], +rgb[3]];
  if (/^[\d.]+\s+[\d.]+%\s+[\d.]+%$/.test(v)) {
    const [h, s, l] = v.split(/\s+/);
    return hslToRgb(+h, parseFloat(s) / 100, parseFloat(l) / 100);
  }
  return null;
}

const stripImp = (v) => (v || '').replace(/\s*!important\s*$/i, '').trim();
const isImp = (v) => /!important\s*$/i.test(v || '');

function borderColorFromDecls(decls) {
  const map = Object.fromEntries(decls);
  if (map['border-color']) return stripImp(map['border-color']);
  if (map.border) {
    const parts = stripImp(map.border).split(/\s+/);
    const col = parts.find((p) => /^(#|var\(|rgb|hsl)/.test(p));
    if (col) return col;
  }
  return null;
}

function borderWidthFromValue(v) {
  if (!v) return null;
  const s = stripImp(v);
  if (s === '0' || s === 'none') return 0;
  const m = s.match(/([\d.]+)px/);
  return m ? +m[1] : null;
}

function outlineColorFromDecls(decls) {
  const map = Object.fromEntries(decls);
  if (map['outline-color']) return stripImp(map['outline-color']);
  if (map.outline) {
    const s = stripImp(map.outline);
    if (s === '0' || s === 'none') return 'none';
    const col = s.match(/(#[0-9a-f]{3,8}|var\([^)]+\)|rgb\([^)]+\)|hsl\([^)]+\))/i);
    if (col) return col[1];
  }
  return null;
}

/** Collects winning declarations (and resolved custom properties) for an element chain across non-@media rules. */
function cascade(rules, chain, outerTokens) {
  const winners = new Map();
  const vars = { ...outerTokens };
  const matches = [];
  rules.forEach((r, idx) => {
    if (r.context) return;
    if (matchesChain(r.selector, chain)) {
      matches.push({ idx, spec: specificity(r.selector), decls: r.decls, selector: r.selector });
    }
  });
  matches.sort((a, b) => cmpSpec(a.spec, b.spec) || (a.idx - b.idx));
  for (const m of matches) {
    for (const [p, v] of m.decls) {
      if (p.startsWith('--')) vars[p] = stripImp(v);
      const prev = winners.get(p);
      const imp = isImp(v);
      if (!prev || imp || !prev.imp) {
        winners.set(p, { value: stripImp(v), imp, spec: m.spec, idx: m.idx, selector: m.selector });
      }
    }
  }
  return { winners, vars, matches };
}

/** Builds Light and Dark Explorer scope token maps from kilim.css. */
function explorerTokens(rules, theme, dark) {
  const outerSel = dark ? `${DARK}:root .explorer` : `${HERE} .explorer`;
  const baseExplorer = tokensOf(rules, `${HERE} .explorer`);
  const sharedExplorer = Object.fromEntries(
    rules.filter((r) => !r.context && r.selector === `${HERE} .explorer`).flatMap((r) => r.decls).filter(([p]) => p.startsWith('--'))
  );
  const darkExplorer = dark ? tokensOf(rules, outerSel) : {};
  return { ...theme, ...sharedExplorer, ...baseExplorer, ...darkExplorer };
}

// ── Browser-drawn check: tone and role tokens inside blocks ───────────────────────────────────────────────────────

test('KM8: every tone and role token used by Explorer stylesheets reads against every block fill in Light and in Dark', () => {
  const css = needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);

  // Discover every --tone-*, --text-*, and --foreground token used for words, icons, or edges in Explorer CSS.
  const colorProps = new Set(['color', 'fill', 'stroke', 'border-color', 'outline-color', 'border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'outline']);
  const tokenNeed = new Map();
  for (const f of EXPLORER_STYLESHEETS) {
    for (const r of parseCss(read(f))) {
      for (const [p, v] of r.decls) {
        if (!colorProps.has(p)) continue;
        for (const m of v.matchAll(/var\((--(?:tone-[a-z-]+|text-[a-z-]+|foreground))(?:,\s*[^)]+)?\)/gi)) {
          const tok = m[1];
          const min = p === 'color' ? 4.5 : 3;
          tokenNeed.set(tok, Math.max(tokenNeed.get(tok) || 0, min));
        }
      }
    }
  }
  assert(tokenNeed.has('--tone-emerald-text'), 'discovered --tone-emerald-text from Explorer stylesheets');
  assert(tokenNeed.has('--tone-red-text'), 'discovered --tone-red-text from Explorer stylesheets');

  // Collect every block selector in kilim.css that paints a block fill (--tp-block or --tp-fail) or --surface-card: var(--tp-block).
  const bySel = new Map();
  for (const r of rules) {
    if (r.context) continue;
    if (!bySel.has(r.selector)) bySel.set(r.selector, []);
    bySel.get(r.selector).push(...r.decls);
  }
  const blockSels = [];
  for (const [sel, decls] of bySel) {
    if (sel.includes('explorer-setup-fill')) continue; // pure graphic bar, holds no text/icons
    const map = Object.fromEntries(decls);
    const bg = stripImp(map.background || map['background-color'] || '');
    const sc = stripImp(map['--surface-card'] || '');
    if (bg === 'var(--tp-block)' || bg === 'var(--tp-fail)' || sc === 'var(--tp-block)') {
      blockSels.push({ sel, bg: bg || sc, decls });
    }
  }
  assert(blockSels.length >= 6, `found block rules in kilim.css; got ${blockSels.length}`);

  const failures = [];
  for (const [look, theme, isDark] of [['light', light, false], ['dark', dark, true]]) {
    const outer = explorerTokens(rules, theme, isDark);
    for (const { sel, bg, decls } of blockSels) {
      const localVars = Object.fromEntries(decls.filter(([p]) => p.startsWith('--')).map(([p, v]) => [p, stripImp(v)]));
      // Inherit row-level tokens for `tr.explorer-row-selected > :is(th, td)`.
      if (sel.includes('explorer-row-selected > ')) {
        const parentDecls = bySel.get(`${HERE} .explorer .explorer-table tbody tr.explorer-row-selected`) || [];
        const parentVars = Object.fromEntries(parentDecls.filter(([p]) => p.startsWith('--')).map(([p, v]) => [p, stripImp(v)]));
        Object.assign(parentVars, localVars);
        Object.assign(localVars, parentVars);
      }
      const bgRgb = resolveColor(bg, localVars, outer);
      assert(Array.isArray(bgRgb), `${look}: resolved background for ${sel} (${bg})`);
      for (const [tok, min] of tokenNeed) {
        const raw = Object.prototype.hasOwnProperty.call(localVars, tok) ? localVars[tok] : outer[tok];
        if (!raw) continue;
        // Skip pure background tone tokens (*-bg) since they are surfaces, not ink or edges.
        if (tok.endsWith('-bg')) continue;
        const rgb = resolveColor(raw, localVars, outer);
        if (!Array.isArray(rgb)) continue;
        const ratio = contrast(rgb, bgRgb);
        if (ratio < min) failures.push(`${look} ${sel}: ${tok} (${raw}) on ${bg} is ${ratio.toFixed(2)}:1 (< ${min})`);
      }
    }
  }

  // Marks should follow tone/role tokens rather than hardcoding outer colours.
  const markFails = bySel.get(`${HERE} .explorer .explorer-mark-fails`) || [];
  const markUnchecked = bySel.get(`${HERE} .explorer .explorer-mark-unchecked`) || [];
  if (stripImp(Object.fromEntries(markFails).color) !== 'var(--tone-red-text)') {
    failures.push(`.explorer-mark-fails color should be var(--tone-red-text); got ${show(Object.fromEntries(markFails).color)}`);
  }
  if (stripImp(Object.fromEntries(markUnchecked).color) !== 'var(--text-muted)') {
    failures.push(`.explorer-mark-unchecked color should be var(--text-muted); got ${show(Object.fromEntries(markUnchecked).color)}`);
  }
  assert(failures.length === 0, failures.slice(0, 12).join('; ') + (failures.length > 12 ? ` (+${failures.length - 12} more)` : ''));
});

// ── Browser-drawn check: state-vs-rest specificity and contrast ───────────────────────────────────────────────────

test('KM9: every state-filled element beats rest and interactive rules without !important and keeps 4.5:1 contrast in Light and Dark', () => {
  needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const exp = { tag: 'div', classes: ['explorer'] };
  const makeRoot = (isDark) => ({
    tag: 'html',
    attrs: isDark ? { 'data-skin': '1', 'data-appearance': 'dark' } : { 'data-skin': '1' },
    pseudos: ['root'],
  });
  const choiceStateCases = new Set([
    'button.explorer-choice[aria-pressed="true"]',
    'a.explorer-choice[aria-current="page"]',
    'button.explorer-choice[aria-current="page"]',
    'button.explorer-set-also[aria-pressed="true"]',
    'button.bs-usermenu-pov-btn.is-active',
    'button.bs-appearance-option.is-active',
  ]);
  const stateCases = [
    ['button.explorer-choice[aria-pressed="true"]', (r) => [r, exp, { tag: 'button', classes: ['explorer-choice'], attrs: { 'aria-pressed': 'true' } }]],
    ['a.explorer-choice[aria-current="page"]', (r) => [r, exp, { tag: 'a', classes: ['explorer-choice'], attrs: { 'aria-current': 'page' } }]],
    ['button.explorer-choice[aria-current="page"]', (r) => [r, exp, { tag: 'button', classes: ['explorer-choice'], attrs: { 'aria-current': 'page' } }]],
    ['button.explorer-set-also[aria-pressed="true"]', (r) => [r, exp, { tag: 'button', classes: ['explorer-set-also'], attrs: { 'aria-pressed': 'true' } }]],
    ['button.bs-usermenu-pov-btn.is-active', (r) => [r, exp, { tag: 'div', classes: ['bs-usermenu-dropdown'] }, { tag: 'button', classes: ['bs-usermenu-pov-btn', 'is-active'] }]],
    ['button.bs-appearance-option.is-active', (r) => [r, exp, { tag: 'div', classes: ['bs-usermenu-dropdown'] }, { tag: 'button', classes: ['bs-appearance-option', 'is-active'] }]],
    ['button.explorer-picker-kind.explorer-picker-kind-active', (r) => [r, exp, { tag: 'button', classes: ['explorer-picker-kind', 'explorer-picker-kind-active'] }]],
    ['button.explorer-chooser-row.explorer-chooser-row-current', (r) => [r, exp, { tag: 'button', classes: ['explorer-chooser-row', 'explorer-chooser-row-current'] }]],
    ['a.explorer-tab.explorer-tab-current', (r) => [r, exp, { tag: 'a', classes: ['explorer-tab', 'explorer-tab-current'] }]],
    ['button.explorer-tab.explorer-tab-current', (r) => [r, exp, { tag: 'button', classes: ['explorer-tab', 'explorer-tab-current'] }]],
    ['preview-panel a.explorer-tab.explorer-tab-current', (r) => [r, exp, { tag: 'div', classes: ['explorer-preview-panel'] }, { tag: 'a', classes: ['explorer-tab', 'explorer-tab-current'] }]],
    ['preview-panel button.explorer-tab.explorer-tab-current', (r) => [r, exp, { tag: 'div', classes: ['explorer-preview-panel'] }, { tag: 'button', classes: ['explorer-tab', 'explorer-tab-current'] }]],
    ['div.explorer-list-row-current', (r) => [r, exp, { tag: 'div', classes: ['explorer-list-row-current'] }]],
    ['div.explorer-search-row.explorer-search-row-marked', (r) => [r, exp, { tag: 'div', classes: ['explorer-search-row', 'explorer-search-row-marked'] }]],
    ['div.explorer-picture-node.explorer-headers-card.is-tinted', (r) => [r, exp, { tag: 'div', classes: ['explorer-picture-node', 'explorer-headers-card', 'is-tinted'] }]],
    ['button.explorer-whole-node[data-kind="card"][data-counted="true"]', (r) => [r, exp, { tag: 'button', classes: ['explorer-whole-node'], attrs: { 'data-kind': 'card', 'data-counted': 'true' } }]],
    ['button.explorer-whole-node[data-kind="card"][aria-pressed="true"]', (r) => [r, exp, { tag: 'button', classes: ['explorer-whole-node'], attrs: { 'data-kind': 'card', 'aria-pressed': 'true' } }]],
    ['tr.explorer-row-selected > td', (r) => [r, exp, { tag: 'table', classes: ['explorer-table'] }, { tag: 'tbody' }, { tag: 'tr', classes: ['explorer-row-selected'] }, { tag: 'td' }]],
    ['tr.explorer-row-selected > th', (r) => [r, exp, { tag: 'table', classes: ['explorer-table'] }, { tag: 'tbody' }, { tag: 'tr', classes: ['explorer-row-selected'] }, { tag: 'th' }]],
    ['div.explorer-set-row-selected', (r) => [r, exp, { tag: 'div', classes: ['explorer-set-row-selected'] }]],
    ['div.explorer-set-drag-on', (r) => [r, exp, { tag: 'div', classes: ['explorer-set-drag-on'] }]],
    ['explorer-safety-switch > span.is-active', (r) => [r, exp, { tag: 'button', classes: ['explorer-safety-switch'] }, { tag: 'span', classes: ['is-active'] }]],
    ['button.bs-usermenu-avatar-btn[aria-expanded="true"]', (r) => [r, exp, { tag: 'header', classes: ['explorer-top-bar'] }, { tag: 'button', classes: ['bs-usermenu-avatar-btn'], attrs: { 'aria-expanded': 'true' } }]],
  ];
  const interactions = [
    ['rest', []],
    ['hover', ['hover']],
    ['active', ['active']],
    ['focus-visible', ['focus-visible']],
  ];
  const hoverFilledCases = [
    ['a.explorer-picker-item', (r) => [r, exp, { tag: 'a', classes: ['explorer-picker-item'] }]],
  ];
  const hoverFilledInteractions = [
    ['hover', ['hover']],
    ['hover+active', ['hover', 'active']],
    ['hover+focus-visible', ['hover', 'focus-visible']],
  ];

  const failures = [];
  let pairsChecked = 0;

  const checkPair = (label, stName, pseudos, makeChain) => {
    for (const [look, theme, isDark] of [['light', light, false], ['dark', dark, true]]) {
      pairsChecked += 1;
      const root = makeRoot(isDark);
      const chain = makeChain(root).map((el, i, arr) => {
        if (i === arr.length - 1) return { ...el, pseudos: [...(el.pseudos || []), ...pseudos] };
        if (el.tag === 'tr' && pseudos.includes('hover')) return { ...el, pseudos: [...(el.pseudos || []), 'hover'] };
        return el;
      });
      const outer = explorerTokens(rules, theme, isDark);
      const { winners, vars } = cascade(rules, chain, outer);
      const bg = winners.get('background') || winners.get('background-color');
      const col = winners.get('color');
      const bc = winners.get('border-color');
      if (!bg || !col) {
        failures.push(`${look} ${label} (${stName}): missing background (${show(bg)}) or color (${show(col)})`);
        continue;
      }
      if (bg.imp || col.imp || (bc && bc.imp)) {
        failures.push(`${look} ${label} (${stName}): must win without !important`);
      }
      const bgRgb = resolveColor(bg.value, vars, outer);
      const colRgb = resolveColor(col.value, vars, outer);
      if (!Array.isArray(bgRgb) || !Array.isArray(colRgb)) {
        failures.push(`${look} ${label} (${stName}): unresolvable color ${col.value} on ${bg.value}`);
        continue;
      }
      const ratio = contrast(colRgb, bgRgb);
      if (ratio < 4.5) {
        failures.push(`${look} ${label} (${stName}): winning color ${col.value} (${col.selector}) on ${bg.value} (${bg.selector}) is ${ratio.toFixed(2)}:1 (< 4.5)`);
      }
      if (choiceStateCases.has(label) && stName !== 'rest') {
        if (bg.value !== 'var(--tp-block)') {
          failures.push(`${look} ${label} (${stName}): background shifted to ${bg.value} (${bg.selector}), expected var(--tp-block)`);
        }
        if (col.value !== 'var(--tp-on-block)') {
          failures.push(`${look} ${label} (${stName}): color shifted to ${col.value} (${col.selector}), expected var(--tp-on-block)`);
        }
        if (!bc || bc.value !== 'var(--tp-block)') {
          failures.push(`${look} ${label} (${stName}): border-color shifted to ${bc ? `${bc.value} (${bc.selector})` : 'unset'}, expected var(--tp-block)`);
        }
      }
    }
  };

  for (const [label, makeChain] of stateCases) {
    for (const [stName, pseudos] of interactions) {
      checkPair(label, stName, pseudos, makeChain);
    }
  }
  for (const [label, makeChain] of hoverFilledCases) {
    for (const [stName, pseudos] of hoverFilledInteractions) {
      checkPair(label, stName, pseudos, makeChain);
    }
  }
  assert(pairsChecked === 190, `expected 190 pairs checked (184 state-filled + 6 hover-filled); got ${pairsChecked}`);
  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: focus rings against surrounding surface ──────────────────────────────────────────────────

const FOCUS_SURFACES = new Map([
  [`${HERE} .explorer :focus-visible`, ['--tp-ground', '--tp-bar']],
  [`${HERE} .explorer .bs-usermenu :focus-visible`, ['--tp-bar']],
  [`${HERE} .explorer .bs-usermenu-avatar-btn[aria-expanded="true"]`, ['--tp-block']],
  [`${HERE} .explorer .explorer-input:focus-visible`, ['--tp-bar', '--tp-ground']],
  [`${HERE} .explorer :is(.explorer-choice[aria-pressed="true"], .explorer-choice[aria-current="page"], .explorer-set-also[aria-pressed="true"], .bs-usermenu-pov-btn.is-active, .bs-appearance-option.is-active):focus-visible`, ['--tp-bar', '--tp-ground']],
  [`${HERE} .explorer .explorer-tab.explorer-tab-current:focus-visible`, ['--tp-ground', '--tp-bar']],
  [`${HERE} .explorer .explorer-preview-panel .explorer-tab.explorer-tab-current:focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-preview-panel :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-table tbody tr.explorer-row-selected :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-set-row-selected :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer :is(.explorer-headers-card.is-tinted, .explorer-list-row-current, .explorer-search-row-marked) :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-failure :focus-visible`, ['--tp-fail']],
  [`${HERE} .explorer .explorer-toast .explorer-toast-link:focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-top-bar :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-top-bar .bs-usermenu-dropdown :focus-visible`, ['--tp-bar']],
  [`${HERE} .explorer .explorer-whole-node:focus-visible .explorer-whole-shape`, ['--tp-bar']],
  [`${HERE} .explorer .explorer-whole-node[data-kind="card"]:is([aria-pressed="true"], :focus-visible)`, ['--tp-bar']],
  [`${HERE} .bs-login-error-btn:focus-visible`, ['--tp-bar']],
]);

test('KM10: every focus ring has at least 3:1 contrast against the surface it stands on, including all four named controls', () => {
  needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const failures = [];

  for (const r of rules) {
    if (r.context) continue;
    if (!/:focus-visible|aria-expanded="true"/.test(r.selector)) continue;
    if (/:not\(:focus-visible\)/.test(r.selector)) continue;
    const oc = outlineColorFromDecls(r.decls);
    if (oc === 'none' || (oc === null && r.decls.every(([p]) => !p.startsWith('outline')))) continue;
    const surfaces = FOCUS_SURFACES.get(r.selector);
    if (!surfaces) {
      failures.push(`unmapped focus rule (add to FOCUS_SURFACES): ${r.selector}`);
      continue;
    }
    const ringTok = oc || 'var(--tp-thread-1)';
    for (const [look, theme] of [['light', light], ['dark', dark]]) {
      const ringRgb = resolveColor(ringTok, theme, theme);
      for (const surf of surfaces) {
        const surfRgb = resolveColor(theme[surf], theme, theme);
        const ratio = contrast(ringRgb, surfRgb);
        if (ratio < 3) failures.push(`${look} ${r.selector}: ring ${ringTok} on ${surf} (${theme[surf]}) is ${ratio.toFixed(2)}:1 (< 3)`);
      }
    }
  }

  // Explicitly cascade the four named controls from the rendered audit.
  const root = { tag: 'html', attrs: { 'data-skin': '1' } };
  const exp = { tag: 'div', classes: ['explorer'] };
  const named = [
    ['current tab inside preview panel', [root, exp, { tag: 'div', classes: ['explorer-preview-panel'] }, { tag: 'a', classes: ['explorer-tab', 'explorer-tab-current'], pseudos: ['focus-visible'] }], ['--tp-block']],
    ['current page tab', [root, exp, { tag: 'a', classes: ['explorer-tab', 'explorer-tab-current'], pseudos: ['focus-visible'] }], ['--tp-ground', '--tp-bar']],
    ['pressed choice', [root, exp, { tag: 'button', classes: ['explorer-choice'], attrs: { 'aria-pressed': 'true' }, pseudos: ['focus-visible'] }], ['--tp-bar', '--tp-ground']],
    ['account button with menu open', [root, exp, { tag: 'header', classes: ['explorer-top-bar'] }, { tag: 'button', classes: ['bs-usermenu-avatar-btn'], attrs: { 'aria-expanded': 'true' } }], ['--tp-block']],
  ];
  for (const [label, chain, surfaces] of named) {
    for (const [look, theme, isDark] of [['light', light, false], ['dark', dark, true]]) {
      const outer = explorerTokens(rules, theme, isDark);
      const { winners, vars } = cascade(rules, chain, outer);
      const oc = winners.get('outline-color')?.value || outlineColorFromDecls([...winners.entries()].map(([p, w]) => [p, w.value]));
      const ringRgb = resolveColor(oc, vars, outer);
      if (!Array.isArray(ringRgb)) {
        failures.push(`${look} ${label}: unresolvable ring colour ${show(oc)}`);
        continue;
      }
      for (const surf of surfaces) {
        const surfRgb = resolveColor(theme[surf], vars, outer);
        const ratio = contrast(ringRgb, surfRgb);
        if (ratio < 3) failures.push(`${look} ${label}: ring ${oc} on ${surf} is ${ratio.toFixed(2)}:1 (< 3)`);
      }
    }
  }
  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: unified disabled controls and Set up's Install button ────────────────────────────────────

test('KM11: disabled boxed controls share one visible, readable look on ground and card, and match Set up\'s real Install button', async () => {
  needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const failures = [];

  const boxedDisabled = rules.filter((r) => {
    if (r.context) return false;
    if (!/:disabled/.test(r.selector) || /:not\(:disabled|:hover:not\(/.test(r.selector)) return false;
    if (/explorer-text-control/.test(r.selector)) return false;
    return true;
  });
  assert(boxedDisabled.length >= 5, `expected boxed disabled rules; got ${boxedDisabled.length}`);

  const looksSeen = { light: new Set(), dark: new Set() };
  for (const r of boxedDisabled) {
    const map = Object.fromEntries(r.decls);
    const bgRaw = stripImp(map.background || '');
    const colRaw = stripImp(map.color || '');
    const edgeRaw = borderColorFromDecls(r.decls) || '';
    for (const [look, theme] of [['light', light], ['dark', dark]]) {
      const bgRgb = resolveColor(bgRaw, theme, theme);
      const colRgb = resolveColor(colRaw, theme, theme);
      const edgeRgb = resolveColor(edgeRaw, theme, theme);
      if (!Array.isArray(bgRgb) || !Array.isArray(colRgb) || !Array.isArray(edgeRgb)) {
        failures.push(`${look} ${r.selector}: missing fill (${bgRaw}), edge (${edgeRaw}), or ink (${colRaw})`);
        continue;
      }
      looksSeen[look].add(`${bgRgb}|${edgeRgb}|${colRgb}`);
      const textRatio = contrast(colRgb, bgRgb);
      if (textRatio < 4.5) failures.push(`${look} ${r.selector}: words ${colRaw} on ${bgRaw} is ${textRatio.toFixed(2)}:1 (< 4.5)`);
      for (const surf of ['--tp-bar', '--tp-ground']) {
        const surfRgb = resolveColor(theme[surf], theme, theme);
        const boxRatio = Math.max(contrast(bgRgb, surfRgb), contrast(edgeRgb, surfRgb));
        if (boxRatio < 3) failures.push(`${look} ${r.selector}: box on ${surf} is ${boxRatio.toFixed(2)}:1 (< 3)`);
      }
    }
  }
  for (const look of ['light', 'dark']) {
    if (looksSeen[look].size !== 1) failures.push(`${look}: disabled boxed controls have ${looksSeen[look].size} different looks (${[...looksSeen[look]].join(' vs ')})`);
  }

  // Inspect real Set up markup and mount ds/Button with variant="outline" disabled={true}.
  const setupSrc = read('ui/src/pages/explorer/SetupPage.jsx');
  assert(/<Button\s+variant=\{state === 'ready' \? 'primary' : 'outline'\}\s+disabled=\{state === 'waiting'\}/.test(setupSrc), 'SetupPage still renders variant="outline" disabled button');
  const env = jsxEnv();
  const { Button } = env.load('ui/src/pages/explorer/ds/Button.jsx');
  const mounted = await env.mount(env.h(Button, { variant: 'outline', disabled: true }, 'Install'));
  const btn = mounted.children[0];
  assert(btn && btn.type === 'button' && btn.props.disabled === true, 'mounted real disabled outline Button');
  const styleText = Object.entries(btn.props.style || {}).map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${v}`).join('; ');
  const chain = [
    { tag: 'html', attrs: { 'data-skin': '1' } },
    { tag: 'div', classes: ['explorer'] },
    { tag: 'button', classes: (btn.props.className || '').split(/\s+/).filter(Boolean), attrs: { type: 'button', disabled: true, style: styleText }, pseudos: ['disabled'] },
  ];
  const matchedDisabled = boxedDisabled.some((r) => matchesChain(r.selector, chain));
  if (!matchedDisabled) {
    failures.push(`Set up's disabled outline Install button matches NO disabled rule in kilim.css (style="${styleText}")`);
  }
  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: sign-in error shows one frame only ───────────────────────────────────────────────────────

test('KM12: opening LoginErrorModal over the sign-in page hides the sign-in card only above the bottom-sheet width', () => {
  const { rules } = looks(KILIM_CSS, HERE, DARK);
  const styleRules = parseCss(read('ui/src/styles.css'));
  let sheetMax = null;
  for (const r of styleRules) {
    if (!r.context || r.selector !== '.bs-login-error-backdrop') continue;
    if (!r.decls.some(([p, v]) => p === 'align-items' && stripImp(v) === 'flex-end')) continue;
    const m = r.context.match(/max-width:\s*(\d+)px/i);
    if (m) sheetMax = Number(m[1]);
  }
  assert(sheetMax === 600, `expected bottom-sheet max-width 600px in styles.css; got ${show(sheetMax)}`);

  const hideRules = rules.filter((r) =>
    r.selector.includes('.bs-login-error-backdrop')
    && r.selector.includes('.bsp-page')
    && r.selector.includes('.bs-login-error-modal')
    && r.decls.some(([p, v]) => (p === 'visibility' && stripImp(v) === 'hidden') || (p === 'display' && stripImp(v) === 'none'))
  );
  assert(hideRules.length > 0, 'kilim.css has no rule hiding .bsp-page > .bs-login-error-modal when .bs-login-error-backdrop is open');
  const bad = hideRules.filter((r) => {
    const m = (r.context || '').match(/@media\s*\(\s*min-width:\s*(\d+)px\s*\)/i);
    return !m || Number(m[1]) <= sheetMax;
  });
  assert(bad.length === 0, `hiding rule applies at or below ${sheetMax}px bottom-sheet width: ${bad.map(keyOf).join('; ')}`);
});

// ── Browser-drawn check: explicit strong / b weight <= heaviest named weight ──────────────────────────────────────

test('KM13: strong and b set an explicit weight no heavier than the heaviest weight kilim.css sets by name', () => {
  const { rules } = looks(KILIM_CSS, HERE, DARK);
  let maxNamed = 0;
  for (const r of rules) {
    for (const [p, v] of r.decls) {
      if (p === 'font-weight') {
        const n = Number(stripImp(v));
        if (Number.isFinite(n) && n > maxNamed) maxNamed = n;
      }
    }
  }
  assert(maxNamed === 760, `expected heaviest named weight in kilim.css to be 760; got ${maxNamed}`);
  const root = { tag: 'html', attrs: { 'data-skin': '1' } };
  const scopes = [
    ['explorer strong', [root, { tag: 'div', classes: ['explorer'] }, { tag: 'strong' }]],
    ['explorer b', [root, { tag: 'div', classes: ['explorer'] }, { tag: 'b' }]],
    ['sign-in strong', [root, { tag: 'main', classes: ['bsp-page'] }, { tag: 'strong' }]],
    ['sign-in b', [root, { tag: 'main', classes: ['bsp-page'] }, { tag: 'b' }]],
    ['login-error strong', [root, { tag: 'div', classes: ['bs-login-error-modal'] }, { tag: 'strong' }]],
    ['login-error b', [root, { tag: 'div', classes: ['bs-login-error-modal'] }, { tag: 'b' }]],
  ];
  const failures = [];
  for (const [label, chain] of scopes) {
    const { winners } = cascade(rules, chain, {});
    const fw = winners.get('font-weight');
    const n = fw ? Number(fw.value) : NaN;
    if (!Number.isFinite(n) || n <= 600 || n > maxNamed) {
      failures.push(`${label} resolves font-weight to ${show(fw ? fw.value : 'unset')} (expected 601..${maxNamed})`);
    }
  }
  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: sort header baseline, picture card room, and left edge ───────────────────────────────────

function parsePx(tok) {
  if (!tok) return null;
  if (tok === '0') return 0;
  const m = tok.match(/^(-?[\d.]+)px$/i);
  return m ? Number(m[1]) : null;
}

function parseBoxShadowLayers(value) {
  const raw = stripImp(value);
  if (!raw || raw === 'none') return [];
  return splitTopLevel(raw, ',').map((layer) => {
    const parts = splitTopLevel(layer, ' ');
    let inset = false;
    const nums = [];
    let color = null;
    for (const p of parts) {
      if (p === 'inset') { inset = true; continue; }
      const px = parsePx(p);
      if (px !== null) { nums.push(px); continue; }
      color = p;
    }
    return { inset, x: nums[0] ?? 0, y: nums[1] ?? 0, blur: nums[2] ?? 0, spread: nums[3] ?? 0, color };
  });
}

test('KM14: sort header controls keep symmetric top/bottom borders, and picture cards keep their room and left edge clear', () => {
  const { rules } = looks(KILIM_CSS, HERE, DARK);
  const failures = [];

  // Added after the stylesheet was first drawn in a browser: sortable table header controls keep symmetric top & bottom borders.
  const sortRule = rules.find((r) => !r.context && r.selector === `${HERE} .explorer .explorer-table thead th .explorer-text-control`);
  assert(sortRule, 'found sort header rule in kilim.css');
  const sortMap = Object.fromEntries(sortRule.decls);
  const bt = borderWidthFromValue(sortMap['border-top'] || sortMap['border-top-width'] || sortMap.border) ?? 0;
  const bb = borderWidthFromValue(sortMap['border-bottom'] || sortMap['border-bottom-width'] || sortMap.border) ?? 0;
  if (bt !== bb) failures.push(`sort header border-top (${bt}px) !== border-bottom (${bb}px)`);

  // Added after the stylesheet was first drawn in a browser: picture cards keep 70px room inside 72px, a 3px left border when untrusted,
  // and box-shadow layers that never paint left of the border box while covering top, right, bottom, and both right corners to 3px.
  const baseRule = rules.find((r) => !r.context && r.selector === `${HERE} .explorer .explorer-picture-node`);
  const tintRule = rules.find((r) => !r.context && r.selector === `${HERE} .explorer .explorer-picture-node.explorer-headers-card.is-tinted`);
  assert(baseRule, 'found .explorer-picture-node rule in kilim.css');
  assert(tintRule, 'found tinted .explorer-headers-card rule in kilim.css');
  const baseMap = Object.fromEntries(baseRule.decls);
  for (const [label, rule] of [['.explorer-picture-node', baseRule], ['.explorer-headers-card.is-tinted', tintRule]]) {
    const map = { ...baseMap, ...Object.fromEntries(rule.decls) };
    const allB = borderWidthFromValue(map.border);
    const bTop = borderWidthFromValue(map['border-top'] || map['border-top-width'] || map['border-width']) ?? allB ?? 0;
    const bRight = borderWidthFromValue(map['border-right'] || map['border-right-width'] || map['border-width']) ?? allB ?? 0;
    const bBottom = borderWidthFromValue(map['border-bottom'] || map['border-bottom-width'] || map['border-width']) ?? allB ?? 0;
    const bLeft = borderWidthFromValue(map['border-left'] || map['border-left-width'] || map['border-width']) ?? allB ?? 0;
    if (bTop > 1 || bBottom > 1) failures.push(`${label} vertical border (${bTop}px top, ${bBottom}px bottom) exceeds 1px`);
    if (bLeft !== 3) failures.push(`${label} border-left is ${bLeft}px (expected 3px when untrusted)`);
    const layers = parseBoxShadowLayers(map['box-shadow'] || '');
    if (layers.length === 0) {
      failures.push(`${label} must draw its extra frame edge with box-shadow`);
      continue;
    }
    for (const l of layers) {
      if (!l.inset && (l.spread > 0 || l.x < 0)) {
        failures.push(`${label} shadow layer paints left of border box (x=${l.x}, y=${l.y}, spread=${l.spread})`);
      }
      if (l.inset && (l.spread > 0 || l.x > 0)) {
        failures.push(`${label} inset shadow layer paints on left edge (x=${l.x}, y=${l.y}, spread=${l.spread})`);
      }
    }
    const ext = layers.filter((l) => !l.inset);
    const topExtra = Math.max(0, ...ext.filter((l) => l.y < 0 && l.x === 0).map((l) => -l.y + l.spread));
    const rightExtra = Math.max(0, ...ext.filter((l) => l.x > 0 && l.y === 0).map((l) => l.x + l.spread));
    const bottomExtra = Math.max(0, ...ext.filter((l) => l.y > 0 && l.x === 0).map((l) => l.y + l.spread));
    if (bTop + topExtra < 3) failures.push(`${label} top frame coverage is ${bTop + topExtra}px (< 3px)`);
    if (bRight + rightExtra < 3) failures.push(`${label} right frame coverage is ${bRight + rightExtra}px (< 3px)`);
    if (bBottom + bottomExtra < 3) failures.push(`${label} bottom frame coverage is ${bBottom + bottomExtra}px (< 3px)`);
    if (!ext.some((l) => l.x >= 3 - bRight && l.y <= -(3 - bTop))) {
      failures.push(`${label} missing top-right corner shadow layer`);
    }
    if (!ext.some((l) => l.x >= 3 - bRight && l.y >= 3 - bBottom)) {
      failures.push(`${label} missing bottom-right corner shadow layer`);
    }
  }

  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: whole-picture chip samples and full Explorer border-radius audit ─────────────────────────

const RADIUS_LEFT_OUT = new Map([
  ['.explorer .explorer-whole-shape[data-shape-of="header"]', 'semantic diagram shape (concept header), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="concept"]', 'semantic diagram shape (concept), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="superset"]', 'semantic diagram shape (circle), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="set"]', 'semantic diagram shape (circle), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="element"]', 'semantic diagram shape (circle), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="primary"]', 'semantic diagram shape (primary property), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="property"]', 'semantic diagram shape (property), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="schema"]::before', 'semantic diagram shape (diamond), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="empty"]::before', 'semantic diagram shape (diamond), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="atom"]', 'semantic diagram shape (atom), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="value"]', 'semantic diagram shape (circle), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="place"]', 'semantic diagram shape (stored place), kept as-is'],
  ['.explorer .explorer-whole-sample [data-shape-of="header"]', 'semantic diagram shape key sample (concept header), kept as-is'],
]);

test('KM15: kilim.css sets no --line or off-token colours, whole-picture chip samples read at 3:1, and every Explorer border-radius is squared or listed', () => {
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const graphRules = parseCss(read('ui/src/pages/explorer/explorer-graphical.css'));
  const expTokRules = parseCss(read('ui/src/pages/explorer/explorer-tokens.css'));
  const failures = [];

  // Added after the stylesheet was first drawn in a browser: no --line override anywhere in kilim.css, and no literal colour outside the two token rules.
  const literalColorRe = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i;
  for (const r of rules) {
    const isTokenBlock = !r.context && (r.selector === HERE || r.selector === DARK);
    for (const [p, v] of r.decls) {
      if (p === '--line') failures.push(`kilim.css must not set --line (${keyOf(r)} => ${p}: ${v})`);
      if (!isTokenBlock && literalColorRe.test(v)) failures.push(`literal colour outside token lines (${keyOf(r)} => ${p}: ${v})`);
    }
  }

  // Raw explorer-graphical.css line colours measured against the surface the sample actually sits on.
  const expTokLight = Object.fromEntries(expTokRules.filter((r) => !r.context && r.selector === '.explorer').flatMap((r) => r.decls).filter(([p]) => p.startsWith('--')));
  const expTokDark = { ...expTokLight, ...Object.fromEntries(expTokRules.filter((r) => !r.context && r.selector === ':root[data-appearance="dark"] .explorer').flatMap((r) => r.decls).filter(([p]) => p.startsWith('--'))) };
  const wholeLight = Object.fromEntries(graphRules.filter((r) => r.selector === '.explorer .explorer-whole').flatMap((r) => r.decls).filter(([p]) => p.startsWith('--')));
  const wholeDark = { ...wholeLight, ...Object.fromEntries(graphRules.filter((r) => r.selector === ':root[data-appearance="dark"] .explorer .explorer-whole').flatMap((r) => r.decls).filter(([p]) => p.startsWith('--'))) };
  const lineTypes = [
    ['SUBSUMES', '--whole-subsumes'],
    ['HAS_INSTANCE', '--whole-instance'],
    ['PROVIDES_VALUES_FOR', '--whole-supplies'],
  ];
  const exp = { tag: 'div', classes: ['explorer'] };
  for (const [look, theme, isDark, expToks, wholeVars] of [['light', light, false, expTokLight, wholeLight], ['dark', dark, true, expTokDark, wholeDark]]) {
    const baseVars = { ...expToks, ...explorerTokens(rules, theme, isDark), ...wholeVars };
    const rootEl = {
      tag: 'html',
      attrs: isDark ? { 'data-skin': '1', 'data-appearance': 'dark' } : { 'data-skin': '1' },
      pseudos: ['root'],
    };
    const pressedSvgChain = [rootEl, exp, { tag: 'div', classes: ['explorer-whole-kinds'] }, { tag: 'button', classes: ['explorer-choice'], attrs: { 'data-type': 'SUBSUMES', 'aria-pressed': 'true' } }, { tag: 'svg' }];
    const unpressedSvgChain = [rootEl, exp, { tag: 'div', classes: ['explorer-whole-kinds'] }, { tag: 'button', classes: ['explorer-choice'], attrs: { 'data-type': 'SUBSUMES', 'aria-pressed': 'false' } }, { tag: 'svg' }];
    const pressedRes = cascade(rules, pressedSvgChain, baseVars);
    const unpressedRes = cascade(rules, unpressedSvgChain, baseVars);
    const pressedBg = pressedRes.winners.get('background')?.value || '';
    const surfVal = pressedBg && pressedBg !== 'transparent' && pressedBg !== 'none' ? pressedBg : theme['--tp-block'];
    if (isDark) {
      const boxSizing = pressedRes.winners.get('box-sizing')?.value || '';
      const flex = pressedRes.winners.get('flex')?.value || '';
      const pad = pressedRes.winners.get('padding')?.value || '';
      if (boxSizing !== 'content-box') failures.push(`${look} sample patch must set box-sizing: content-box (got ${show(boxSizing)})`);
      if (flex !== 'none') failures.push(`${look} sample patch must set flex: none (got ${show(flex)})`);
      if (!pad || pad === '0' || pad === '0px') failures.push(`${look} sample patch must set non-zero padding (got ${show(pad)})`);
    }
    for (const prop of ['padding', 'box-sizing', 'flex']) {
      const pVal = pressedRes.winners.get(prop)?.value || '';
      const uVal = unpressedRes.winners.get(prop)?.value || '';
      if (pVal !== uVal) {
        failures.push(`${look} whole-picture chip svg ${prop} differs between pressed (${show(pVal)}) and unpressed (${show(uVal)})`);
      }
    }
    const surfRgb = resolveColor(surfVal, baseVars, baseVars);
    assert(Array.isArray(surfRgb), `${look}: resolved sample surface ${surfVal}`);
    for (const [dataType, origTok] of lineTypes) {
      const lineVal = wholeVars[origTok];
      const lineRgb = resolveColor(lineVal, baseVars, baseVars);
      const ratio = contrast(lineRgb, surfRgb);
      if (ratio < 3) failures.push(`${look} whole-picture chip ${dataType}: sample ${origTok} (${lineVal}) on ${surfVal} is ${ratio.toFixed(2)}:1 (< 3)`);
    }
  }

  // Audit every border-radius across all Explorer stylesheets.
  const kilimExplorerTokens = { ...light, ...Object.fromEntries(rules.filter((r) => !r.context && r.selector === `${HERE} .explorer`).flatMap((r) => r.decls).filter(([p]) => p.startsWith('--'))) };
  const foundRadii = new Map();
  for (const f of EXPLORER_STYLESHEETS) {
    for (const r of parseCss(read(f))) {
      for (const [p, v] of r.decls) {
        if (p !== 'border-radius') continue;
        const val = stripImp(v);
        if (val === '0' || val === '0px') continue;
        foundRadii.set(r.selector, val);
      }
    }
  }

  for (const [sel, val] of foundRadii) {
    const varNames = [...val.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)(?:\s*,[^)]+)?\)/g)].map((m) => m[1]);
    const isZeroViaTokens = varNames.length > 0 && varNames.every((name) => {
      const resolved = kilimExplorerTokens[name];
      if (!resolved) return false;
      const expanded = resolved.replace(/var\(\s*(--[a-zA-Z0-9-]+)\s*\)/g, (_, n2) => kilimExplorerTokens[n2] || '');
      return expanded === '0' || expanded === '0px';
    }) && !/[1-9]\d*(px|%)/.test(val.replace(/var\([^)]+\)/g, ''));

    if (isZeroViaTokens) {
      if (RADIUS_LEFT_OUT.has(sel)) failures.push(`stale RADIUS_LEFT_OUT entry (squared via tokens): ${sel}`);
      continue;
    }

    // Otherwise, kilim.css must override it with a strictly higher-specificity rule setting radius to 0.
    const origSpec = specificity(sel);
    const squaredByRule = rules.some((r) => {
      if (r.context) return false;
      const rDecl = r.decls.find(([p]) => p === 'border-radius');
      if (!rDecl) return false;
      const rv = stripImp(rDecl[1]);
      if (!['0', '0px', 'var(--tp-round)', 'var(--tp-round-sheet)'].includes(rv)) return false;
      if (cmpSpec(specificity(r.selector), origSpec) <= 0) return false;
      // Match simple selector equality or data-kind="card" override for counted cards.
      const bareSel = sel.replace(/^\.explorer\s+/, '');
      if (r.selector.includes(bareSel)) return true;
      if (sel === '.explorer .explorer-whole-node[data-kind="card"][data-counted="true"]'
          && r.selector.includes('.explorer-whole-node[data-kind="card"]')
          && r.selector.includes('[data-counted="true"]')) return true;
      return false;
    });

    if (squaredByRule) {
      if (RADIUS_LEFT_OUT.has(sel)) failures.push(`stale RADIUS_LEFT_OUT entry (squared by rule): ${sel}`);
      continue;
    }

    if (!RADIUS_LEFT_OUT.has(sel)) {
      failures.push(`unsquared border-radius (${val}) not in RADIUS_LEFT_OUT: ${sel}`);
    }
  }
  for (const [sel, reason] of RADIUS_LEFT_OUT) {
    if (!reason || !String(reason).trim()) failures.push(`RADIUS_LEFT_OUT entry lacks a reason: ${sel}`);
    if (!foundRadii.has(sel)) failures.push(`stale RADIUS_LEFT_OUT entry (not in Explorer CSS): ${sel}`);
  }
  assert(failures.length === 0, failures.join('; '));
});

async function run() {
  console.log(`${NL}tapestry-explorer-finish #7: Kilim stylesheet for the Explorer and the sign-in page`);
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
  console.log(`${NL}tapestry-explorer-kilim: ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
