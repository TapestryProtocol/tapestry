'use strict';
/**
 * tapestry-explorer-read #10: a pressed choice's count bar shows while its count reads.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/10-a-pressed-choices-count-bar-shows.test-plan.md (PB1-PB4)
 *
 * A pressed choice fills with --surface-muted, and every skeleton bar was drawn in the same token, so the bar in a
 * pressed choice measured 1.00:1 against its ground. These checks read the Explorer's stylesheets and resolve the
 * colours in Light and in Dark from explorer-tokens.css, as AA1 in tapestry-explorer-appearance-a11y.test.js does.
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
const TABLE_JSX = path.join(EXPLORER, 'ExplorerTable.jsx');
const NODES_JSX = path.join(EXPLORER, 'NodesTable.jsx');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);

const DARK = ':root[data-appearance="dark"] ';
const PRESSED = '.explorer-choice[aria-pressed="true"]';
const BASE_BAR = '.explorer .explorer-bar';
const BASE_PRESSED = `.explorer ${PRESSED}`;
const COLOR_PROPS = ['background', 'background-color'];

/** One selector, its spaces and quotes made regular, so `[aria-pressed='true']` and `[aria-pressed="true"]` compare. */
const sel = (s) => String(s).replace(/\s+/g, ' ').replace(/'/g, '"').trim();

/**
 * A rule that reaches the count bar inside a pressed choice and nothing wider: its last compound names .explorer-bar
 * or .explorer-bar-choice, and a compound before it names a pressed .explorer-choice.
 */
function reachesPressedBar(selector) {
  const parts = sel(selector).split(/\s*[ >]\s*/).filter(Boolean);
  if (parts.length < 2) return false;
  const last = parts[parts.length - 1];
  if (!/\.explorer-bar(-choice)?(?![\w-])/.test(last)) return false;
  return parts.slice(0, -1).some((p) => p.includes(PRESSED));
}

/** The rules a look uses: Light reads plain .explorer rules; Dark reads those and the ones under the Dark prefix. */
function inLook(rule, look) {
  if (rule.context) return false;
  const s = sel(rule.selector);
  return look === 'Dark' ? true : !s.startsWith(DARK.trim());
}

/** The colour the last matching rule of a look gives, the Dark-prefixed rules winning in Dark (they are more specific). */
function colourOf(rules, look, matches) {
  const pick = (dark) => {
    let found = null;
    for (const r of rules) {
      if (!inLook(r, look)) continue;
      const s = sel(r.selector);
      if (dark !== s.startsWith(DARK.trim())) continue;
      if (!matches(dark ? s.slice(DARK.length) : s)) continue;
      for (const [p, v] of r.decls) if (COLOR_PROPS.includes(p)) found = { selector: s, value: v.trim() };
    }
    return found;
  };
  return (look === 'Dark' && pick(true)) || pick(false);
}

function looks() {
  const tokenRules = parseCss(fs.readFileSync(TOKENS_CSS, 'utf8'));
  const light = collectTokenMap(tokenRules, '.explorer');
  const dark = { ...light, ...collectTokenMap(tokenRules, ':root[data-appearance="dark"] .explorer') };
  return [['Light', light], ['Dark', dark]];
}

/** In a look: the card, the pressed choice's ground, and the bar's colour unpressed and inside a pressed choice. */
function figures(rules, look, t) {
  const card = evalColor('var(--surface-card)', t);
  const pressed = colourOf(rules, look, (s) => s === BASE_PRESSED);
  const bar = colourOf(rules, look, (s) => s === BASE_BAR);
  assert(pressed, `${look}: a background stands on ${BASE_PRESSED}`);
  assert(bar, `${look}: a background stands on ${BASE_BAR}`);
  const inPressed = colourOf(rules, look, reachesPressedBar) || bar;
  const pressedRgb = evalColor(pressed.value, t, card);
  return {
    card,
    pressed,
    bar,
    inPressed,
    pressedRgb,
    barRgb: evalColor(bar.value, t, card),
    inPressedRgb: evalColor(inPressed.value, t, pressedRgb),
  };
}

// ── Tests ───────────────────────────────────────────────────────────────────────────────────────────────────────────

test('PB1: in Light and in Dark, the count bar in a pressed choice stands apart from the choice\'s ground at least as far as an unpressed choice\'s bar stands apart from the card (design guide row 60)', () => {
  const rules = parseCss(fs.readFileSync(EXPLORER_CSS, 'utf8'));
  const wrong = [];
  for (const [look, t] of looks()) {
    const f = figures(rules, look, t);
    const reference = contrast(f.barRgb, f.card);
    const inPressed = contrast(f.inPressedRgb, f.pressedRgb);
    // The reference itself is the design guide's row 60, 1.14 in Light and 1.36 in Dark; a reference near 1 would make
    // the comparison below pass for a bar nobody can see.
    if (reference < 1.1) {
      wrong.push(`${look}: an unpressed choice's bar (${f.bar.value}) stands ${reference.toFixed(2)}:1 from the card, under the design guide's row 60 (1.14 in Light, 1.36 in Dark)`);
    }
    if (inPressed < reference - 0.005) {
      wrong.push(`${look}: the bar in a pressed choice (${f.inPressed.value}, from ${show(f.inPressed.selector)}) stands ${inPressed.toFixed(2)}:1 from the pressed choice's ground (${f.pressed.value}); it must stand at least ${reference.toFixed(2)}:1, as an unpressed choice's bar stands from the card`);
    }
  }
  assert(wrong.length === 0, wrong.join('\n        '));
});

test('PB2: the bar\'s colour in a pressed choice is one design-system token from explorer-tokens.css, with no colour literal', () => {
  const rules = parseCss(fs.readFileSync(EXPLORER_CSS, 'utf8'));
  const dsTokens = new Set(parseCss(fs.readFileSync(TOKENS_CSS, 'utf8')).flatMap((r) => r.decls.map(([p]) => p)).filter((p) => p.startsWith('--')));
  const ownTokens = new Set(parseCss(fs.readFileSync(OWN_TOKENS_CSS, 'utf8')).flatMap((r) => r.decls.map(([p]) => p)).filter((p) => p.startsWith('--')));
  for (const [look] of looks()) {
    const bar = colourOf(rules, look, (s) => s === BASE_BAR);
    const used = colourOf(rules, look, reachesPressedBar) || bar;
    const m = norm(used.value).match(/^var\((--[\w-]+)\)$/);
    assert(m, `${look}: the bar's colour in a pressed choice is one var() and nothing else, with no literal; got ${show(used.value)} from ${show(used.selector)}`);
    assert(dsTokens.has(m[1]), `${look}: ${m[1]} is a design-system token declared in explorer-tokens.css`);
    assert(!ownTokens.has(m[1]), `${look}: ${m[1]} is not one of the Explorer's own size tokens`);
  }
});

test('PB3: nothing else changes: an unpressed bar, every other bar, the bar\'s size and the pressed choice keep their rules, and nothing moves', () => {
  const rules = parseCss(fs.readFileSync(EXPLORER_CSS, 'utf8'));
  const decl = (selector, prop) => {
    const r = rules.filter((x) => !x.context && sel(x.selector) === selector);
    let v = null;
    for (const x of r) for (const [p, val] of x.decls) if (p === prop) v = val.trim();
    return v;
  };
  const expect = [
    [BASE_BAR, 'background', 'var(--surface-muted)'],
    [BASE_BAR, 'height', 'var(--skeleton-h)'],
    [BASE_BAR, 'border-radius', 'var(--radius-md)'],
    ['.explorer .explorer-bar-choice', 'width', '24px'],
    ['.explorer .explorer-bar-choice', 'height', 'var(--skeleton-h-sm)'],
    [BASE_PRESSED, 'background', 'var(--surface-muted)'],
    [BASE_PRESSED, 'border-color', 'var(--text-muted)'],
    [BASE_PRESSED, 'color', 'var(--text-body)'],
    [BASE_PRESSED, 'font-weight', 'var(--font-weight-semibold)'],
  ];
  for (const [s, p, v] of expect) {
    assert(decl(s, p) === v, `${s} keeps ${p}: ${v}; got ${show(decl(s, p))}`);
  }

  // A rule that reaches the bar in a pressed choice changes its colour alone: no size, no place, no motion.
  const reaching = rules.filter((r) => reachesPressedBar(r.selector));
  for (const r of reaching) {
    const extra = r.decls.map(([p]) => p).filter((p) => !COLOR_PROPS.includes(p));
    assert(extra.length === 0, `${show(r.selector)} sets only the bar's colour; it also sets ${extra.join(', ')}`);
    assert(!r.context, `${show(r.selector)} stands at every width, under no @media`);
  }

  // No other rule reaches a bar through a choice: the change stays with the pressed choice's count bar.
  const throughChoice = rules.filter((r) => /\.explorer-choice/.test(r.selector) && /\.explorer-bar/.test(r.selector) && !reachesPressedBar(r.selector));
  assert(throughChoice.length === 0, `no rule but the pressed choice's reaches a bar inside a choice; got ${throughChoice.map((r) => show(r.selector)).join(' | ')}`);

  // An unpressed choice's bar keeps the base bar's colour (review round 1, finding 2). The choice's bar carries the
  // classes explorer-bar and explorer-bar-choice, so in either look and at any width, no rule whose last compound names
  // one of them may set a ground, except the base bar's own rule and the pressed choice's. Otherwise a ground set on
  // `.explorer .explorer-bar-choice` alone would move the bug to the unpressed choice.
  const groundsABar = rules.filter((r) => {
    const parts = sel(r.selector).split(/\s*[ >]\s*/).filter(Boolean);
    return /\.explorer-bar(-choice)?(?![\w-])/.test(parts[parts.length - 1]) && r.decls.some(([p]) => COLOR_PROPS.includes(p));
  });
  const stray = groundsABar.filter((r) => !(!r.context && sel(r.selector) === BASE_BAR) && !reachesPressedBar(r.selector));
  assert(stray.length === 0,
    `only ${BASE_BAR} and the pressed choice's rule may set a ground on a selector ending in .explorer-bar or .explorer-bar-choice, the two classes a choice's bar carries, so an unpressed choice's bar keeps var(--surface-muted). A bar outside a choice can be coloured through a class of its own, such as .explorer-picker-count-bar; got ${stray.map((r) => show((r.context ? `${r.context} ` : '') + r.selector)).join(' | ')}`);

  // A choice a reader cannot use now, pressed or not, keeps the ground it had, so the bar's figure holds there too.
  for (const s of ['.explorer .explorer-choice:disabled', '.explorer .explorer-choice[aria-disabled="true"]']) {
    assert(!COLOR_PROPS.some((p) => decl(s, p) !== null), `${s} sets no ground of its own`);
  }

  // The bar stays hidden from assistive technology in both buttons that draw it.
  for (const [file, label] of [[TABLE_JSX, 'ChoiceButton'], [NODES_JSX, 'LabelButton']]) {
    const src = fs.readFileSync(file, 'utf8');
    assert(/count === 'pending' && <span className="explorer-bar explorer-bar-choice" aria-hidden="true" \/>/.test(src),
      `${label} (${path.basename(file)}) still draws the 24 by 12 px bar, hidden from assistive technology, while its count reads`);
  }
});

test('PB4: the pressed choice\'s count bar is the case that was broken: before the fix its colour equalled the pressed ground in both looks', () => {
  // A guard on PB1's reading of the stylesheet. With no rule for the bar in a pressed choice, PB1 must read the base
  // bar's colour there, and that colour is the pressed choice's ground. If this ever stops holding, PB1 is reading
  // the wrong rules.
  const rules = parseCss(fs.readFileSync(EXPLORER_CSS, 'utf8'));
  const without = rules.filter((r) => !reachesPressedBar(r.selector));
  for (const [look, t] of looks()) {
    const f = figures(without, look, t);
    assert(f.inPressed.selector === BASE_BAR, `${look}: with no pressed-bar rule, the bar in a pressed choice takes ${BASE_BAR}; got ${show(f.inPressed.selector)}`);
    const c = contrast(f.inPressedRgb, f.pressedRgb);
    assert(c < 1.01, `${look}: with no pressed-bar rule, the bar stands ${c.toFixed(2)}:1 from the pressed ground, the bug the story names (1.00:1)`);
  }
});

async function run() {
  console.log('\ntapestry-explorer-read #10: a pressed choice\'s count bar shows while its count reads');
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
  console.log(`\ntapestry-explorer-pressed-choice-bar: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

module.exports = { run };
