'use strict';
/**
 * tapestry-explorer-read #11: the graph picker's count bar shows in the row a reader points at.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/11-the-pickers-count-bar-shows-in-the-pointed-row.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/11-the-pickers-count-bar-shows-in-the-pointed-row.test-plan.md (PP1-PP4)
 *
 * While the graph picker reads the list of graphs, each counted kind's row draws a 24 by 12 px skeleton bar in
 * --surface-muted. The row a reader points at takes the selection tint, and against it the bar measured 1.01:1 in
 * Light. These checks build the picker's elements as GraphPicker.jsx nests them, run the Explorer's own rules over
 * them with a small model of the cascade (selector matching and specificity), and resolve the colours in Light and in
 * Dark from explorer-tokens.css, as AA1 in tapestry-explorer-appearance-a11y.test.js does.
 *
 * Stack-free.
 */

const fs = require('fs');
const path = require('path');
const { parseCss, norm, contrast } = require('./appearance-setting.test.js').helpers;
const { evalColor, collectTokenMap } = require('./tapestry-explorer-appearance-a11y.test.js').helpers;

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const TOKENS_CSS = path.join(EXPLORER, 'explorer-tokens.css');
const OWN_TOKENS_CSS = path.join(EXPLORER, 'explorer-own-tokens.css');
const EXPLORER_CSS = path.join(EXPLORER, 'explorer.css');
const PICKER_JSX = path.join(EXPLORER, 'GraphPicker.jsx');
const FRAME_JSX = path.join(EXPLORER, 'ExplorerFrame.jsx');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);

const BASE_BAR = '.explorer .explorer-bar';
const POINTED_ROW = '.explorer .explorer-picker-kind-active';
const COLOR_PROPS = ['background', 'background-color'];
const NO_GROUND = /^(transparent|none)$/;

// ── A small model of the cascade ────────────────────────────────────────────────────────────────────────────────────

/** One selector, its spaces and quotes made regular. */
const sel = (s) => String(s).replace(/\s+/g, ' ').replace(/'/g, '"').trim();

/** A compound selector's parts: its tag, classes, id, attributes and pseudo-classes, and whether it names a pseudo-element. */
function parseCompound(text) {
  const c = { tag: null, ids: [], classes: [], attrs: [], pseudos: [], pseudoElement: false };
  let rest = text;
  const t = rest.match(/^(\*|[a-zA-Z][\w-]*)/);
  if (t) {
    if (t[1] !== '*') c.tag = t[1].toLowerCase();
    rest = rest.slice(t[0].length);
  }
  while (rest) {
    let m;
    if ((m = rest.match(/^\.([\w-]+)/))) c.classes.push(m[1]);
    else if ((m = rest.match(/^#([\w-]+)/))) c.ids.push(m[1]);
    else if ((m = rest.match(/^\[([\w-]+)(?:([~|^$*]?=)(?:"([^"]*)"|([\w-]+)))?\]/))) c.attrs.push({ name: m[1], op: m[2] || null, value: m[3] !== undefined ? m[3] : m[4] });
    else if ((m = rest.match(/^::([\w-]+)(\([^)]*\))?/))) c.pseudoElement = true;
    else if ((m = rest.match(/^:([\w-]+)(\((?:[^()]|\([^()]*\))*\))?/))) c.pseudos.push(m[1] + (m[2] || ''));
    else throw new Error(`could not read ${show(rest)} in the selector part ${show(text)}`);
    rest = rest.slice(m[0].length);
  }
  return c;
}

/** A selector as compounds from left to right, each with the combinator that joins it to the compound before it. */
function parseSelector(selector) {
  const tokens = sel(selector).replace(/\s*([>+~])\s*/g, ' $1 ').split(' ').filter(Boolean);
  const parts = [];
  let comb = ' ';
  for (const tok of tokens) {
    if (tok === '>' || tok === '+' || tok === '~') { comb = tok; continue; }
    parts.push({ comb, c: parseCompound(tok) });
    comb = ' ';
  }
  return parts;
}

/**
 * Whether a compound matches an element. The model knows `:root`; with `loose`, it reads every other pseudo-class as
 * matching (to find rules it cannot read), and without it, as not matching (no hover, focus or disabled state).
 */
function compoundMatches(c, el, loose) {
  if (c.pseudoElement) return false;
  if (c.tag && c.tag !== el.tag) return false;
  if (c.ids.length) return false;
  if (!c.classes.every((k) => el.classes.has(k))) return false;
  for (const a of c.attrs) {
    if (!(a.name in el.attrs)) return false;
    const v = el.attrs[a.name];
    if (a.op === '=' && v !== a.value) return false;
    if (a.op === '~=' && !v.split(/\s+/).includes(a.value)) return false;
    if (a.op === '^=' && !v.startsWith(a.value)) return false;
    if (a.op === '$=' && !v.endsWith(a.value)) return false;
    if (a.op === '*=' && !v.includes(a.value)) return false;
  }
  for (const p of c.pseudos) {
    if (p === 'root') { if (!el.root) return false; } else if (!loose) return false;
  }
  return true;
}

/**
 * Whether a selector matches the last element of a chain of elements, root first. The model has no siblings, so a
 * `+` or `~` compound is taken as present: it can only make a rule reach more, never less.
 */
function matchAt(parts, k, chain, i, loose) {
  if (!compoundMatches(parts[k].c, chain[i], loose)) return false;
  return matchLeft(parts, k, chain, i, loose);
}
/** The compounds left of compound k, which stands at chain[i] or at a sibling of it. */
function matchLeft(parts, k, chain, i, loose) {
  if (k === 0) return true;
  const { comb } = parts[k];
  if (comb === '+' || comb === '~') return matchLeft(parts, k - 1, chain, i, loose);
  if (comb === '>') return i > 0 && matchAt(parts, k - 1, chain, i - 1, loose);
  for (let j = i - 1; j >= 0; j -= 1) if (matchAt(parts, k - 1, chain, j, loose)) return true;
  return false;
}
function matches(selector, chain, loose = false) {
  const parts = parseSelector(selector);
  return matchAt(parts, parts.length - 1, chain, chain.length - 1, loose);
}

/** Specificity as [ids, classes + attributes + pseudo-classes, tags]; `:where()` counts nothing. */
function specificity(selector) {
  const s = [0, 0, 0];
  for (const { c } of parseSelector(selector)) {
    s[0] += c.ids.length;
    s[1] += c.classes.length + c.attrs.length + c.pseudos.filter((p) => !p.startsWith('where(')).length;
    s[2] += (c.tag ? 1 : 0) + (c.pseudoElement ? 1 : 0);
  }
  return s;
}
const outranks = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/**
 * The declaration that wins for a property on the last element of a chain: the most specific rule, then the latest.
 * Rules under @media are left out (PP3 bars them from reaching what this suite reads). `props` lists names that
 * stand for one property, as `background` and `background-color` do here.
 */
function winning(rules, chain, props) {
  let best = null;
  rules.forEach((r, order) => {
    if (r.context) return;
    let value = null;
    for (const [p, v] of r.decls) if (props.includes(p)) value = v.trim();
    if (value === null || !matches(r.selector, chain)) return;
    assert(!/!important/.test(value), `${show(r.selector)}: the model does not read !important`);
    const spec = specificity(r.selector);
    if (!best || outranks(spec, best.spec) >= 0) best = { selector: sel(r.selector), value, spec, order };
  });
  return best;
}

/** The colour the last element of a chain is seen in: its own ground laid over what stands under it. */
function seen(rules, chain, t) {
  if (chain.length === 0) return [255, 255, 255];
  const under = seen(rules, chain.slice(0, -1), t);
  const w = winning(rules, chain, COLOR_PROPS);
  if (!w || NO_GROUND.test(norm(w.value))) return under;
  return evalColor(w.value, t, under);
}

// ── The picker's elements, as ExplorerFrame.jsx and GraphPicker.jsx nest them ───────────────────────────────────────

const el = (tag, classes = [], attrs = {}, extra = {}) => ({ tag, classes: new Set(classes), attrs, ...extra });

function frame(look) {
  return [
    el('html', [], { 'data-appearance': look === 'Dark' ? 'dark' : 'light' }, { root: true }),
    el('body'),
    el('div', [], { id: 'root' }),
    el('div', ['explorer']),
    el('div', ['explorer-context-row']),
    el('div', ['explorer-picker-wrap']),
    el('div', ['explorer-picker-panel'], { role: 'dialog', 'aria-label': 'Choose a graph' }),
  ];
}

/** A kind's row in the left pane, pointed at or not, down to its count bar. */
function kindRow(look, pointed) {
  const row = el('button', ['explorer-picker-kind', 'body-small', ...(pointed ? ['explorer-picker-kind-active'] : [])], { type: 'button' });
  const bar = el('span', ['explorer-bar', 'explorer-bar-choice', 'explorer-picker-count-bar'], { 'aria-hidden': 'true' });
  const chain = [
    ...frame(look),
    el('div', ['explorer-picker-pane', 'explorer-picker-left']),
    el('ul', ['explorer-picker-kinds']),
    el('li'),
    row,
    el('span', ['explorer-picker-kind-meta']),
    bar,
  ];
  return { bar: chain, row: chain.slice(0, -2), card: chain.slice(0, 7) };
}

/** One of the three bars in the right pane while the picker reads. */
function readingBar(look, size) {
  return [
    ...frame(look),
    el('div', ['explorer-picker-pane', 'explorer-picker-right']),
    el('div', ['explorer-picker-reading']),
    el('div', ['explorer-card-bars'], { 'aria-hidden': 'true' }),
    el('span', ['explorer-bar', `explorer-bar-${size}`]),
  ];
}

function looks() {
  const tokenRules = parseCss(fs.readFileSync(TOKENS_CSS, 'utf8'));
  const light = collectTokenMap(tokenRules, '.explorer');
  const dark = { ...light, ...collectTokenMap(tokenRules, ':root[data-appearance="dark"] .explorer') };
  return [['Light', light], ['Dark', dark]];
}

const explorerRules = () => parseCss(fs.readFileSync(EXPLORER_CSS, 'utf8'));

/** A rule that reaches the pointed-at row's bar and not the bar in a row nobody points at, in either look. */
function pointedOnly(rule) {
  return ['Light', 'Dark'].some((look) => matches(rule.selector, kindRow(look, true).bar, true) && !matches(rule.selector, kindRow(look, false).bar, true));
}

/** In a look: the bar in the pointed-at row against its tint, and the bar in a row nobody points at against the card. */
function figures(rules, look, t) {
  const pointed = kindRow(look, true);
  const plain = kindRow(look, false);
  const tint = winning(rules, pointed.row, COLOR_PROPS);
  const pointedBar = winning(rules, pointed.bar, COLOR_PROPS);
  const plainBar = winning(rules, plain.bar, COLOR_PROPS);
  assert(tint && pointedBar && plainBar, `${look}: a ground stands on the pointed-at row and on both bars`);
  const tintRgb = seen(rules, pointed.row, t);
  const cardRgb = seen(rules, plain.card, t);
  return {
    tint,
    pointedBar,
    plainBar,
    tintRgb,
    cardRgb,
    pointed: contrast(seen(rules, pointed.bar, t), tintRgb),
    reference: contrast(seen(rules, plain.bar, t), seen(rules, plain.row, t)),
  };
}

// ── Tests ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('PP1: in Light and in Dark, the count bar in the row a reader points at stands apart from the selection tint at least as far as a bar in a row nobody points at stands apart from the picker\'s card (design guide row 60)', () => {
  const rules = explorerRules();
  const wrong = [];
  for (const [look, t] of looks()) {
    const f = figures(rules, look, t);
    // The reference is the design guide's row 60, 1.14 in Light and 1.36 in Dark; a reference near 1 would make the
    // comparison below pass for a bar nobody can see.
    if (f.reference < 1.1) {
      wrong.push(`${look}: a bar in a row nobody points at (${f.plainBar.value}) stands ${f.reference.toFixed(2)}:1 from the picker's card, under the design guide's row 60 (1.14 in Light, 1.36 in Dark)`);
    }
    if (f.pointed < f.reference - 0.005) {
      wrong.push(`${look}: the count bar in the pointed-at row (${f.pointedBar.value}, from ${show(f.pointedBar.selector)}) stands ${f.pointed.toFixed(2)}:1 from the selection tint (${f.tint.value}); it must stand at least ${f.reference.toFixed(2)}:1, as a bar in a row nobody points at stands from the picker's card`);
    }
  }
  assert(wrong.length === 0, wrong.join('\n        '));
});

test('PP2: the bar\'s colour in the pointed-at row is one design-system token from explorer-tokens.css, with no colour literal', () => {
  const rules = explorerRules();
  const dsTokens = new Set(parseCss(fs.readFileSync(TOKENS_CSS, 'utf8')).flatMap((r) => r.decls.map(([p]) => p)).filter((p) => p.startsWith('--')));
  const ownTokens = new Set(parseCss(fs.readFileSync(OWN_TOKENS_CSS, 'utf8')).flatMap((r) => r.decls.map(([p]) => p)).filter((p) => p.startsWith('--')));
  for (const [look] of looks()) {
    const used = winning(rules, kindRow(look, true).bar, COLOR_PROPS);
    assert(used, `${look}: a ground stands on the pointed-at row's bar`);
    const m = norm(used.value).match(/^var\((--[\w-]+)\)$/);
    assert(m, `${look}: the bar's colour in the pointed-at row is one var() and nothing else, with no literal; got ${show(used.value)} from ${show(used.selector)}`);
    assert(dsTokens.has(m[1]), `${look}: ${m[1]} is a design-system token declared in explorer-tokens.css`);
    assert(!ownTokens.has(m[1]), `${look}: ${m[1]} is not one of the Explorer's own size tokens`);
  }
});

test('PP3: nothing else changes: a bar in a row nobody points at, the right pane\'s bars, the bar\'s size, the pointed-at row and the picker\'s card keep their rules, and nothing moves', () => {
  const rules = explorerRules();
  const value = (chain, props) => {
    const w = winning(rules, chain, Array.isArray(props) ? props : [props]);
    return w && w.value;
  };
  for (const look of ['Light', 'Dark']) {
    const pointed = kindRow(look, true);
    const plain = kindRow(look, false);
    const expect = [
      // (1) A bar in a row nobody points at, and (2) the right pane's three bars, keep the base bar's colour.
      ['a bar in a row nobody points at', plain.bar, COLOR_PROPS, 'var(--surface-muted)'],
      ['a medium bar in the right pane', readingBar(look, 'medium'), COLOR_PROPS, 'var(--surface-muted)'],
      ['a short bar in the right pane', readingBar(look, 'short'), COLOR_PROPS, 'var(--surface-muted)'],
      // (3) The pointed-at row keeps its tint, its edge and its words' colour; a row nobody points at keeps no ground.
      ['the pointed-at row', pointed.row, COLOR_PROPS, 'var(--tone-brand-bg)'],
      ['the pointed-at row', pointed.row, 'border-color', 'var(--tone-brand-border)'],
      ['the pointed-at row', pointed.row, 'color', 'var(--text-body)'],
      ['a row nobody points at', plain.row, COLOR_PROPS, 'transparent'],
      // (4) The picker's card.
      ['the picker', pointed.card, COLOR_PROPS, 'var(--surface-card)'],
      // The elements between the picker and the bar keep no ground of their own, so the bar stands on the row's.
      ['the left pane', pointed.bar.slice(0, 8), COLOR_PROPS, null],
      ['the list of kinds', pointed.bar.slice(0, 9), COLOR_PROPS, null],
      ['a kind\'s list item', pointed.bar.slice(0, 10), COLOR_PROPS, null],
      ['the pointed-at row\'s count holder', pointed.bar.slice(0, 12), COLOR_PROPS, null],
    ];
    // (5) The bar keeps its size, its radius and its display in both rows.
    for (const [which, chain] of [['the pointed-at row\'s bar', pointed.bar], ['a bar in a row nobody points at', plain.bar]]) {
      expect.push([which, chain, 'width', '24px'], [which, chain, 'height', 'var(--skeleton-h-sm)'],
        [which, chain, 'border-radius', 'var(--radius-md)'], [which, chain, 'display', 'block']);
    }
    for (const [which, chain, props, want] of expect) {
      const got = value(chain, props);
      assert(got === want, `${look}: ${which} keeps ${[].concat(props)[0]}: ${want}; got ${show(got)}`);
    }
  }

  // (6) A rule that reaches the pointed-at row's bar alone changes its colour alone: no size, no place, no motion, at
  // every width and in no state the model cannot read.
  for (const r of rules.filter(pointedOnly)) {
    const extra = r.decls.map(([p]) => p).filter((p) => !COLOR_PROPS.includes(p));
    assert(extra.length === 0, `${show(r.selector)} sets only the bar's colour; it also sets ${extra.join(', ')}`);
    assert(!r.context, `${show(r.selector)} stands at every width, under no @media`);
    assert(!parseSelector(r.selector).some(({ c }) => c.pseudos.some((p) => p !== 'root')), `${show(r.selector)} names no hover, focus or other state, so it stands while the row is pointed at`);
  }

  // (7) What the model leaves out cannot colour what this suite reads: no rule under @media, and no rule with a state
  // (hover, focus, disabled), sets a ground on the picker's card, a kind's row or its bar, or a right-pane bar.
  const read = [];
  for (const look of ['Light', 'Dark']) {
    for (const pointed of [true, false]) {
      const k = kindRow(look, pointed);
      read.push(k.card, k.row, k.bar);
    }
    read.push(readingBar(look, 'medium'), readingBar(look, 'short'));
  }
  const unread = rules.filter((r) => r.decls.some(([p]) => COLOR_PROPS.includes(p))
    && (r.context || parseSelector(r.selector).some(({ c }) => c.pseudos.some((p) => p !== 'root')))
    && read.some((chain) => matches(r.selector, chain, true)));
  assert(unread.length === 0, `no rule under @media or with a state sets a ground on the picker's card, a kind's row or bar, or a right-pane bar; got ${unread.map((r) => show((r.context ? `${r.context} ` : '') + r.selector)).join(' | ')}`);

  // (8) The elements this suite builds are the ones the picker draws: the frame's root and context row, the picker's
  // panel, panes and kinds, a row with the pointed-at class, and the bar, hidden from assistive technology.
  const frameSrc = fs.readFileSync(FRAME_JSX, 'utf8');
  assert(/<div className=\{wide \? 'explorer explorer-wide' : 'explorer'\}>/.test(frameSrc) && /<div className="explorer-context-row">/.test(frameSrc),
    'ExplorerFrame.jsx still draws the root .explorer and the context row the picker sits in');
  const src = fs.readFileSync(PICKER_JSX, 'utf8');
  const order = [
    'className="explorer-picker-wrap"',
    'role="dialog"',
    'className="explorer-picker-panel"',
    'className="explorer-picker-pane explorer-picker-left"',
    'className="explorer-picker-kinds"',
    '\'explorer-picker-kind explorer-picker-kind-active body-small\'',
    '\'explorer-picker-kind body-small\'',
    'className="explorer-picker-kind-meta"',
    '<span className="explorer-bar explorer-bar-choice explorer-picker-count-bar" aria-hidden="true" />',
    'className="explorer-picker-pane explorer-picker-right"',
    'className="explorer-picker-reading"',
    'className="explorer-card-bars" aria-hidden="true"',
  ];
  let at = -1;
  for (const s of order) {
    const i = src.indexOf(s, at + 1);
    assert(i > at, `GraphPicker.jsx still draws ${s} where this suite builds it (after ${show(order[order.indexOf(s) - 1] || 'the start')})`);
    at = i;
  }
  assert(/\{kind\.counted && \(\s*reading\s*\?\s*<span className="explorer-bar explorer-bar-choice explorer-picker-count-bar"/.test(src),
    'GraphPicker.jsx draws the count bar in a counted kind\'s row while the picker reads');

  // (9) Nothing hides the bar or paints over a ground (review round 1, finding 2). The model reads ground colours
  // alone, so no rule, in any state and at any width, may hide or paint over anything from the Explorer's root down
  // to a kind's bar or a right-pane bar: no opacity, visibility, filter, blend, mask, clip, background image,
  // gradient or `display: none`.
  const HIDES = ['opacity', 'visibility', 'filter', 'backdrop-filter', 'mix-blend-mode', 'background-image',
    'background-blend-mode', 'mask', 'mask-image', 'clip-path', 'content-visibility'];
  const hidesOrPaints = ([p, v]) => HIDES.includes(p)
    || (p === 'display' && /^none\b/.test(norm(v)))
    || (COLOR_PROPS.includes(p) && /(url|gradient)\(/.test(norm(v)));
  const reached = [];
  for (const look of ['Light', 'Dark']) {
    for (const chain of [kindRow(look, true).bar, kindRow(look, false).bar, readingBar(look, 'medium'), readingBar(look, 'short')]) {
      for (let i = 4; i <= chain.length; i += 1) reached.push(chain.slice(0, i));
    }
  }
  const hiding = rules.filter((r) => r.decls.some(hidesOrPaints) && reached.some((chain) => matches(r.selector, chain, true)));
  assert(hiding.length === 0, `no rule hides or paints over the picker, its rows, their bars or a right-pane bar; got ${hiding.map((r) => `${show((r.context ? `${r.context} ` : '') + r.selector)} (${r.decls.filter(hidesOrPaints).map(([p, v]) => `${p}: ${v}`).join('; ')})`).join(' | ')}`);
});

test('PP4: the pointed-at row\'s count bar is the case that was broken: before the fix it took the base bar\'s colour, at 1.01:1 on the tint in Light and 1.22:1 in Dark', () => {
  // A guard on this suite's model of the cascade. With no rule for the pointed-at row's bar, the model must read the
  // base bar's colour there and give the figures measured for the bug. If this ever stops holding, PP1 is reading the
  // wrong rules.
  const without = explorerRules().filter((r) => !pointedOnly(r));
  const measured = { Light: '1.01', Dark: '1.22' };
  for (const [look, t] of looks()) {
    const f = figures(without, look, t);
    assert(f.pointedBar.selector === BASE_BAR, `${look}: with no rule for the pointed-at row's bar, it takes ${BASE_BAR}; got ${show(f.pointedBar.selector)}`);
    assert(f.tint.selector === POINTED_ROW, `${look}: the tint comes from ${POINTED_ROW}; got ${show(f.tint.selector)}`);
    assert(f.pointed.toFixed(2) === measured[look], `${look}: with no rule for the pointed-at row's bar, it stands ${f.pointed.toFixed(2)}:1 from the tint, where the bug measured ${measured[look]}:1`);
  }
});

async function run() {
  console.log('\ntapestry-explorer-read #11: the graph picker\'s count bar shows in the row a reader points at');
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass += 1;
    } catch (e) {
      console.log(`  FAIL  ${name}\n        ${e.stack || e.message}`);
      failures.push({ name, message: e.message });
      fail += 1;
    }
  }
  console.log(`\ntapestry-explorer-picker-pointed-bar: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

module.exports = { run };
