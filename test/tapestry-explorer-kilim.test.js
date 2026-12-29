'use strict';
/**
 * tapestry-explorer-finish #7: Kilim (skin 1) stylesheet for the Explorer and the sign-in page, unwired.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.md
 * ADR:   engineering-team/decisions/tapestry-explorer-finish/0005-kilim-stylesheet-and-shared-rules-follow-up.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.test-plan.md (KM1-KM7)
 *
 * Stack-free. Both stylesheets are parsed and compared structurally, fonts are checked against disk and ALWAYS_OPEN,
 * contrast is computed from the token maps, and an unwired guard ensures nothing imports kilim.css yet.
 */

const fs = require('fs');
const path = require('path');
const { parseCss, hexToRgb, contrast } = require('./appearance-setting.test.js').helpers;

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const LINEN_CSS = 'ui/src/skins/linen.css';
const KILIM_CSS = 'ui/src/skins/kilim.css';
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
]);

/** Selectors unique to kilim.css that linen.css lacks. */
const KILIM_OWN = new Map([
  ['[data-skin="1"] .explorer button:is([style*="185, 28, 28"]):not(:disabled)', 'hover fill and ink for destructive button override'],
  ['[data-skin="1"] .explorer button:is([style*="220, 38, 38"], [style*="185, 28, 28"]):disabled', 'disabled destructive button uses Kilim off fill and ink'],
  ['[data-skin="1"] .explorer :is(.explorer-choice[aria-pressed="true"], .explorer-choice[aria-current="page"], .explorer-set-also[aria-pressed="true"], .bs-usermenu-pov-btn.is-active, .bs-appearance-option.is-active):focus-visible', 'on-block focus ring on active block choices'],
  ['[data-skin="1"] .explorer .explorer-tab.explorer-tab-current:focus-visible', 'on-block focus ring on active block tab'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab', 'preview-panel tab rests on inverted block surface'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab:hover', 'preview-panel tab hover on inverted block surface'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab.explorer-tab-current:is(*, :hover)', 'active preview-panel tab inverts to ground fill'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab.explorer-tab-current:focus-visible', 'text-colour focus ring on ground-filled preview tab'],
  ['[data-skin="1"] .explorer .explorer-list-panel', '3px edge frame on list panel'],
  ['[data-skin="1"] .explorer .explorer-preview-panel', 'inverted block surface and role tokens for preview panel'],
  ['[data-skin="1"] .explorer .explorer-preview-panel :focus-visible', 'ground-colour focus ring inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel ::selection', 'selection highlight inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel :is(a:not(.explorer-open-link), .explorer-text-control):is(*, :hover)', 'readable links and text controls inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-preview-label', 'bold label ink inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-bar', 'loading bar colour inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-mark-fails', 'failure mark ink inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-mark-unchecked', 'unchecked mark ink inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel a.explorer-open-link', 'ground-filled action link in preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel a.explorer-open-link:hover', 'hover fill and ink for preview action link'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected', 'selected table row flips role tokens to block'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected :is(a, .explorer-text-control):is(*, :hover)', 'readable links and text controls on selected row block'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected .explorer-mark-fails', 'failure mark ink on selected row block'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected .explorer-mark-unchecked', 'unchecked mark ink on selected row block'],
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
  ['[data-skin="1"] .explorer .explorer-top-bar ::selection', 'selection highlight in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar .explorer-role', 'soft on-block role line in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar .explorer-name', 'bold product name in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar .bs-usermenu-dropdown :focus-visible', 'reset focus ring inside account dropdown on bar ground'],
  ['[data-skin="1"] .explorer .explorer-chooser.explorer-chooser-inline', 'inline chooser stays frameless without shadow ring'],
  ['[data-skin="1"] .explorer :is(.bs-usermenu-link:not(.is-disabled), .bs-usermenu-pins-btn, .bs-usermenu-settings-btn, .bs-usermenu-signout, .explorer-seen-item, .explorer-chooser-row, .explorer-picker-kind, a.explorer-picker-item):hover:not(:disabled) :is(.explorer-chooser-key, .explorer-picker-inview, .explorer-picker-count, .caption)', 'secondary labels inherit on-block ink on hover'],
  ['[data-skin="1"] .explorer :is(.explorer-picker-kind-active, .explorer-chooser-row-current) :is(.explorer-chooser-key, .explorer-picker-inview, .explorer-picker-count, .caption)', 'secondary labels inherit on-block ink on active row'],
  ['[data-skin="1"] .explorer .explorer-search-row-marked :is(a, .caption, .body-small, p, .mono)', 'search row text inherits on-block ink when marked'],
  ['[data-skin="1"] .explorer .explorer-search-row-marked .explorer-search-hit', 'search hit flips to ground on marked row'],
  ['[data-skin="1"] .explorer .explorer-setup-fill', 'solid block progress fill in place of gradient'],
  ['@media (max-width: 699px) :: [data-skin="1"] h1.bs-login-error-title', '28px page heading on narrow screens per size scale'],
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
