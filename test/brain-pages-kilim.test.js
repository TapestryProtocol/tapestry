'use strict';
/**
 * brain-home #3: Kilim (skin 1) for a brain's top bar and its own four pages, as a stylesheet. The bar brings it in (story 4).
 *
 * Story: engineering-team/stories/brain-home/3-kilim-for-a-brains-pages-the-stylesheet.md
 * ADR:   engineering-team/decisions/brain-home/0001-one-bar-and-linen-on-a-brain.md (Amendment 1)
 * Plan:  engineering-team/stories/brain-home/3-kilim-for-a-brains-pages-the-stylesheet.test-plan.md (KB1-KB11)
 *
 * Stack-free. The stylesheet is parsed, and a small cascade works out what each control wears at rest, under the pointer,
 * with the keyboard on it, and switched off. No browser opens; the test plan says how the look was checked.
 */

const fs = require('fs');
const path = require('path');
const { parseCss, hexToRgb, contrast } = require('./appearance-setting.test.js').helpers;

const ROOT = path.resolve(__dirname, '..');
const SHEET = 'ui/src/skins/kilim-brain.css';
const VALUES = 'ui/src/skins/kilim.css';
const LINEN = 'ui/src/skins/linen-brain.css';
const HERE = '[data-skin="1"]';

/** Kilim's values, Light then Dark. kilim.css declares them; KB3 compares the two as soon as that file is in the tree. */
const TP = {
  'thread-1': ['#5a1fd6', '#b49cff'], 'thread-2': ['#8155ee', '#8257f0'], 'thread-1-on-block': ['#8a5cff', '#5a1fd6'], 'thread-2-on-block': ['#b49cff', '#7a48ec'],
  ground: ['#ffc814', '#0a0e18'], text: ['#0a0e18', '#f3f4f8'], 'text-soft': ['#55491f', '#a9afbf'],
  bar: ['#fffdf6', '#1d2436'], 'on-bar': ['#0a0e18', '#f3f4f8'], 'on-bar-soft': ['#5b543d', '#a9afbf'],
  block: ['#0a0e18', '#ffc814'], 'on-block': ['#f3f4f8', '#0a0e18'], 'on-block-soft': ['#b9bccb', '#453a10'], 'block-line': ['#2a3142', '#d9a500'],
  line: ['#efe6cb', '#323d58'], edge: ['#0a0e18', '#f3f4f8'], solid: ['#0a0e18', '#ffc814'], 'on-solid': ['#f3f4f8', '#0a0e18'],
  fail: ['#9c0f22', '#ff97a0'], off: ['#efe6cb', '#323d58'], 'on-off': ['#5b543d', '#a9afbf'], wash: ['#efe6cb', '#323d58'],
};
const NOT_COLOURS = ['round', 'sans', 'mono', 'lane'];

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const sheet = () => { assert(exists(SHEET), `${SHEET} does not exist yet`); return read(SHEET); };

function filesUnder(rel, keep, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
    const at = `${rel}/${e.name}`;
    if (e.isDirectory()) filesUnder(at, keep, out); else if (keep.test(e.name)) out.push(at);
  }
  return out;
}

// ── What the file may hold ────────────────────────────────────────────────────────────────────────────────────────

test("KB1: every rule needs data-skin=\"1\" and names one of the brain's own parts, and the only at-rule is @media", () => {
  const css = sheet();
  assert(parseCss(css).length > 60, 'the stylesheet was read');
  const loose = (c) => parseCss(c).map((r) => r.selector).filter((s) => !s.startsWith(HERE) || !/\.brain-|\.bss-page/.test(s));
  assert(loose(css).length === 0, `these could reach another page: ${show(loose(css))}`);
  for (const leak of ['.brain-page { color: red }', `${HERE} .bsp-page { color: red }`, '@media (max-width: 9px) { .brain-main { color: red } }']) assert(loose(`${css}\n${leak}`).length === 1, `the check finds ${leak}`);
  assert([...new Set(bare(css).match(/@[\w-]+/g) || [])].every((a) => a === '@media') && !/url\(/.test(bare(css)), 'no @import, no @font-face and no file of its own');
});

test('KB2: no colour, font, shadow, rounded corner or slant of its own, and no --tp value declared', () => {
  const css = bare(sheet()); const own = parseCss(css).flatMap((r) => r.decls.map(([p, v]) => [r.selector, p, v]));
  const wrong = own.filter(([, p, v]) => /^--tp-/.test(p)
    || /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch|color|color-mix)a?\(|\b(?:white|black|red|yellow|gold)\b/i.test(v)
    || (/^(font|font-family)$/.test(p) && !/var\(--tp-(sans|mono)\)/.test(v))
    || (/shadow/.test(p) && !/^none$|^0 0 0 3px var\(--tp-edge\)$/.test(v))
    || (/radius/.test(p) && !/^var\(--tp-round\)$/.test(v))
    || /^(clip-path|transform|background-image|filter)$/.test(p) || /gradient\(/.test(v));
  assert(wrong.length === 0, `these are the file's own: ${show(wrong)}`);
});

test('KB3: each value it asks for is one Kilim has, and the list this suite holds is what kilim.css declares', () => {
  const asked = [...new Set(bare(sheet()).match(/--tp-[\w-]+/g))].map((t) => t.slice(5));
  const unknown = asked.filter((t) => !TP[t] && !NOT_COLOURS.includes(t));
  assert(unknown.length === 0, `Kilim has no ${show(unknown)}`);
  if (!exists(VALUES)) return;
  const rules = parseCss(read(VALUES)); const of = (sel) => Object.fromEntries(rules.filter((r) => r.selector === sel && !r.context).flatMap((r) => r.decls));
  const light = of(HERE); const dark = { ...light, ...of(`${HERE}[data-appearance="dark"]`) };
  const off = Object.entries(TP).filter(([k, v]) => show([light[`--tp-${k}`], dark[`--tp-${k}`]]) !== show(v)).map(([k]) => k);
  assert(off.length === 0 && NOT_COLOURS.every((k) => light[`--tp-${k}`]), `kilim.css says otherwise for ${show(off)}`);
});

/** Parts linen-brain.css dresses that Kilim leaves alone, each with the reason. */
const LEFT_OUT = {};

test('KB4: each part of the bar and the pages that Linen dresses, Kilim dresses too', () => {
  const parts = (css) => new Set(parseCss(css).flatMap((r) => r.selector.match(/\.(?:brain|bss|bs)-[\w-]+/g) || []));
  const kilim = parts(sheet()); const linen = parts(read(LINEN));
  assert(linen.size > 60, `linen-brain.css was read; ${linen.size} parts`);
  const missing = [...linen].filter((p) => !kilim.has(p) && !LEFT_OUT[p]);
  assert(missing.length === 0, `Kilim says nothing of ${show(missing)}`);
  assert(Object.keys(LEFT_OUT).every((p) => linen.has(p) && !kilim.has(p)), 'and the list of parts left out is current');
});

// ── What a control wears ──────────────────────────────────────────────────────────────────────────────────────────

/** An element as the path to it. 'button.bs-x.is-active:disabled[aria-current=page]' is one step. */
const step = (s) => ({ tag: (s.match(/^[a-z][\w-]*/) || [''])[0], cls: (s.match(/\.[\w-]+/g) || []).map((c) => c.slice(1)), st: (s.match(/:[\w-]+/g) || []).map((c) => c.slice(1)), at: Object.fromEntries([...s.matchAll(/\[([\w-]+)=([^\]]*)\]/g)].map((m) => [m[1], m[2]])) });
const topSplit = (s, sep) => { const out = ['']; let d = 0; for (const c of s) { if (c === '(' || c === '[') d += 1; if (c === ')' || c === ']') d -= 1; if (!d && sep.test(c)) out.push(''); else out[out.length - 1] += c; } return out.map((x) => x.trim()).filter(Boolean); };
const add = (a, b) => a.map((x, i) => x + b[i]);
const more = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** The weight with which a compound selector matches the last step of `at`, or null. */
function compound(sel, at) {
  const el = at[at.length - 1]; let rest = sel; let w = [0, 0, 0];
  while (rest) {
    let m;
    if ((m = rest.match(/^\*/))) { /* any */ } else if ((m = rest.match(/^[a-z][\w-]*/i))) { if (el.tag !== m[0]) return null; w = add(w, [0, 0, 1]); } else if ((m = rest.match(/^\.([\w-]+)/))) { if (!el.cls.includes(m[1])) return null; w = add(w, [0, 1, 0]); } else if ((m = rest.match(/^\[([\w-]+)(?:="([^"]*)")?\]/))) { if (!(m[1] in el.at) || (m[2] !== undefined && el.at[m[1]] !== m[2])) return null; w = add(w, [0, 1, 0]); } else if ((m = rest.match(/^::[\w-]+/))) return null; else if ((m = rest.match(/^:(is|not|has)\(/))) {
      let d = 0; let i = m[0].length - 1; for (; i < rest.length; i += 1) { if (rest[i] === '(') d += 1; if (rest[i] === ')') { d -= 1; if (!d) break; } }
      const args = topSplit(rest.slice(m[0].length, i), /,/); if (m[1] === 'has') return null;
      const hit = args.map((a) => matches(a, at)); const top = args.map(weigh).sort(more).pop();
      if (m[1] === 'is' ? !hit.some(Boolean) : hit.some(Boolean)) return null;
      w = add(w, top); m = [rest.slice(0, i + 1)];
    } else if ((m = rest.match(/^:([\w-]+)/))) { if (!el.st.includes(m[1])) return null; w = add(w, [0, 1, 0]); } else throw new Error(`the matcher can't read ${sel}`);
    rest = rest.slice(m[0].length);
  }
  return w;
}
/** A selector's weight, whatever it matches; :is and :not weigh as their heaviest part. */
function weigh(sel) {
  let w = [0, 0, 0]; let s = sel;
  for (let m; (m = s.match(/:(?:is|not|has)\(((?:[^()]|\([^()]*\))*)\)/));) { w = add(w, topSplit(m[1], /,/).map(weigh).sort(more).pop()); s = s.replace(m[0], ''); }
  return add(w, [0, (s.match(/\.[\w-]+|\[[^\]]*\]|(?<!:):[\w-]+/g) || []).length, (s.replace(/\[[^\]]*\]/g, '').match(/(^|\s)[a-z][\w-]*/gi) || []).length]);
}
function matches(sel, at) {
  const steps = topSplit(sel, /\s/); const last = compound(steps.pop(), at); if (!last) return null;
  let w = last; let i = at.length - 1;
  for (const s of steps.reverse()) { let hit = null; while (!hit && i > 0) { i -= 1; hit = compound(s, at.slice(0, i + 1)); } if (!hit) return null; w = add(w, hit); }
  return w;
}

/** What `prop` says on the path's last element, by weight and then by order. */
function wins(rules, at, props) {
  let best = null;
  rules.forEach((r, order) => {
    if (r.context) return; const w = matches(r.selector, at); if (!w) return;
    for (const [p, v] of r.decls) if (props.includes(p) && (!best || (Number(/!important/.test(v)) - Number(/!important/.test(best.v)) || more(w, best.w) || order - best.order) >= 0)) best = { w, order, v };
  });
  return best && best.v;
}
const tokenIn = (v) => { const m = (v || '').match(/var\(--tp-([\w-]+)\)/); return m && TP[m[1]] ? m[1] : null; };
const worn = (rules, at) => {
  const up = (props) => { for (let n = at.length; n > 1; n -= 1) { const t = tokenIn(wins(rules, at.slice(0, n), props)); if (t) return t; } return null; };
  const behind = (from) => { for (let n = from; n > 1; n -= 1) { const t = tokenIn(wins(rules, at.slice(0, n), ['background', 'background-color'])); if (t) return t; } return null; };
  const line = wins(rules, at, ['outline', 'outline-color']); const offset = wins(rules, at, ['outline-offset']) || '0';
  const own = behind(at.length); const round = behind(at.length - 1);
  return { ink: up(['color']), on: own, round, edge: tokenIn(wins(rules, at, ['border', 'border-color'])), ring: tokenIn(line), ringOn: offset.startsWith('-') ? own : round, weight: wins(rules, at, ['font-weight']) || ((wins(rules, at, ['font']) || '').match(/^\d{3}/) || [])[0] };
};

/** The admins part (brain-home #5) in its two places: in the open on Connect, and a card on Settings. */
const ADMINS = [['Connect', ['div.bsp-page.brain-page', 'main.brain-main'], 'section.brain-admins'], ['Settings', ['div.bss-page', 'div.bss-content'], 'section.bss-card.brain-admins']].map(([where, page, part]) => {
  const on = [...page, part]; const row = [...on, 'ul.brain-lately-list', 'li.brain-lately-item.brain-admin-row'];
  return { where, on, row, form: [...(where === 'Connect' ? page : on), 'form.brain-search-form.brain-key-form'], asked: [...row, 'div.brain-admin-ask'] };
});
const html = (look) => ({ ...step('html:root'), at: { 'data-skin': '1', 'data-appearance': look } });
const HOME = ['div.bsp-page.brain-page', 'main.brain-main']; const SET = ['div.bss-page', 'div.bss-content', 'div.bss-card'];
const BAR = ['div.bsp-page.brain-page', 'header.brain-top-bar', 'div.brain-top-bar-inner']; const MENU = [...BAR, 'div.bs-usermenu', 'div.bs-usermenu-dropdown'];
/** Every control, by where it stands. `on` is the current, selected or switched-on form; `off` can't be used. */
const CONTROLS = [
  ['the logo', [...BAR, 'a.brain-top-bar-logo']], ['a link of the bar', [...BAR, 'a.brain-top-bar-link']], ["the current page's link", [...BAR, 'a.brain-top-bar-link.is-current[aria-current=page]'], 'on'],
  ['the account button', [...BAR, 'div.bs-usermenu', 'button.bs-usermenu-avatar-btn']], ['the account button, open', [...BAR, 'div.bs-usermenu', 'button.bs-usermenu-avatar-btn[aria-expanded=true]'], 'on'],
  ['a menu entry', [...MENU, 'a.bs-usermenu-link']], ["the menu's entry for this page", [...MENU, 'span.bs-usermenu-link.is-current[aria-current=page]'], 'current'], ['a menu entry with no page', [...MENU, 'span.bs-usermenu-link.is-disabled'], 'off'],
  ...['a.bs-usermenu-pins-btn', 'a.bs-usermenu-settings-btn', 'button.bs-usermenu-signout'].map((s) => [`the menu's ${s}`, [...MENU, s]]),
  ...[['the menu', MENU], ['Settings', SET], ['Settings before it is ready', [...HOME, 'div.bss-card']]].flatMap(([where, at]) => [[`Appearance in ${where}`, [...at, 'button.bs-appearance-option']], [`the chosen Appearance in ${where}`, [...at, 'button.bs-appearance-option.is-active'], 'on']]),
  ['whose search', [...MENU, 'button.bs-usermenu-pov-btn']], ['whose search, chosen', [...MENU, 'button.bs-usermenu-pov-btn.is-active'], 'on'], ['whose search, not to be had', [...MENU, 'button.bs-usermenu-pov-btn:disabled'], 'off'],
  ['the main button', [...HOME, 'button.brain-action']], ['Search', [...HOME, 'button.brain-search-submit']], ['Copy', [...HOME, 'button.brain-connect-copy']], ['the search field', [...HOME, 'input.brain-search-input']],
  ...['a.brain-check-link', 'a.brain-connect-link', 'a.brain-advanced-link'].map((s) => [s, [...HOME, s]]),
  ['Dashboard', ['div.bss-page', 'div.bss-content', 'a.bss-dashboard-link']],
  ...['a.bss-link-btn', 'a.bss-brainstorm-btn', 'button.bss-action-btn', 'button.bss-save-btn', 'input.bss-filter-input', 'select.bss-select'].map((s) => [s, [...SET, s]]),
  ...['button.bss-brainstorm-btn:disabled', 'button.bss-action-btn:disabled', 'button.bss-save-btn.saved:disabled', 'input.bss-filter-input:disabled', 'button.bss-pov-btn.disabled:disabled', 'button.bss-pov-btn.active.disabled:disabled'].map((s) => [s, [...SET, s], 'off']),
  ['a button on the wash', [...SET, 'div.bss-brainstorm-cta', 'a.bss-brainstorm-btn']],
  ...ADMINS.flatMap(({ where, on, row, form, asked }) => [
    ['the key field', [...form, 'div.brain-search-row', 'input.brain-search-input']], ['the key field, refused', [...form, 'div.brain-search-row', 'input.brain-search-input[aria-invalid=true]']],
    ['Add the key', [...form, 'div.brain-search-row', 'button.brain-action']], ['Look again', [...on, 'div.brain-admins-unread', 'button.brain-connect-copy']],
    ['Remove in a row', [...row, 'button.brain-connect-link.brain-text-button']], ['the question in a row', asked], ['the heading', [...on, where === 'Connect' ? 'h2.brain-lately-heading' : 'h2.bss-card-header']],
    ['Remove under the question', [...asked, 'div.brain-admin-choices', 'button.brain-connect-copy']], ['Keep', [...asked, 'div.brain-admin-choices', 'button.brain-connect-link.brain-text-button']],
    ['Adding…', [...form, 'div.brain-search-row', 'button.brain-action[aria-disabled=true]'], 'off'], ['Look again, waiting', [...on, 'div.brain-admins-unread', 'button.brain-connect-copy[aria-disabled=true]'], 'off'],
    ['Removing…', [...asked, 'div.brain-admin-choices', 'button.brain-connect-copy[aria-disabled=true]'], 'off'], ['Keep, waiting', [...asked, 'div.brain-admin-choices', 'button.brain-connect-link.brain-text-button[aria-disabled=true]'], 'off'],
  ].map(([name, ...rest]) => [`${name}, ${where}`, ...rest])),
  ['a point of view', [...SET, 'button.bss-pov-btn']], ['the point of view in use', [...SET, 'button.bss-pov-btn.active'], 'on'],
];
/** Words that stand on something, and are no control. */
const WORDS = [
  ...['h1.brain-heading', 'p.brain-lead', 'p.brain-status', 'label.brain-search-label', 'p.brain-figure-label', 'p.brain-figure-value', 'h2.brain-lately-heading', 'section.brain-check', 'p.brain-connect-body', 'p.brain-connect-step', 'code.brain-connect-address', 'p.brain-connect-note', 'span.brain-inline-error', 'h2.brain-advanced-group-heading', 'p.brain-advanced-empty', 'label.brain-advanced-tools-label'].map((s) => [...HOME, s]),
  ...['span.brain-lately-name', 'span.brain-lately-who', 'time.brain-lately-when'].map((s) => [...HOME, 'li.brain-lately-item', s]),
  ...['span.brain-top-bar-host', 'span.brain-top-bar-note'].map((s) => [...BAR, s]), ...['div.bs-usermenu-dropdown-name', 'div.bs-usermenu-dropdown-pubkey', 'span.bs-usermenu-role-badge', 'span.bs-usermenu-pov-switch-label'].map((s) => [...MENU, s]),
  ['div.bss-page', 'div.bss-content', 'h1.bss-title'], ['div.bss-page', 'div.bss-content', 'p.bss-subtitle'],
  ...['div.bss-card-header', 'p.bss-card-body', 'p.bss-card-desc', 'div.bss-avatar.bss-avatar-placeholder', 'div.bss-profile-name', 'div.bss-profile-pubkey', 'div.bss-loading', 'div.bss-status-row', 'div.bss-substatus'].map((s) => [...SET, s]),
  ...['label.bss-metric-chip', 'label.bss-metric-chip.active'].flatMap((c) => ['span.bss-metric-name', 'span.bss-metric-field'].map((s) => [...SET, c, s])), ...['div.bss-filter-row', 'div.bss-filter-row.active'].flatMap((c) => ['span.bss-filter-name', 'span.bss-filter-op', 'span.bss-filter-hint'].map((s) => [...SET, c, s])),
  ...['button.bss-pov-btn', 'button.bss-pov-btn.active', 'button.bss-pov-btn.active:hover', 'button.bss-pov-btn.disabled:disabled', 'button.bss-pov-btn.active.disabled:disabled'].flatMap((c) => [['div.bss-pov-btn-title'], ['div.bss-pov-btn-desc'], ['div.bss-pov-btn-desc', 'a.bss-pov-profile-link']].map((s) => [...SET, c, ...s])),
];
WORDS.push([...ADMINS.find((a) => a.where === 'Connect').form, 'div.brain-key-said', 'p.brain-status.brain-key-next']);
for (const { where, on, row, form, asked } of ADMINS) {
  WORDS.push([...form, 'label.brain-search-label'], ...['p.brain-inline-error', 'p.brain-status'].map((s) => [...form, 'div.brain-key-said', s]), [...on, 'div.brain-admins-unread', 'p.brain-inline-error'], [...on, 'p.brain-status']);
  WORDS.push([...on, where === 'Connect' ? 'p.brain-lead.brain-admins-sentence' : 'p.bss-card-body.brain-admins-sentence'], [...row, 'div.brain-admin-who', 'div.brain-lately-name'], [...row, 'div.brain-admin-who', 'div.brain-lately-name', 'span.brain-admin-key'], [...row, 'div.brain-admin-who', 'div.brain-lately-who.brain-admin-key']);
  WORDS.push(...['p.brain-lately-name', 'p.brain-lately-who.brain-admin-key', 'p.brain-lately-who', 'p.brain-inline-error'].map((s) => [...asked, s]));
}
const LOOKS = ['light', 'dark'];
const pathOf = (look, steps, state = '') => [html(look), step('body'), ...steps.map((s, i) => step(i === steps.length - 1 ? s + state : s))];
const ratio = (look, a, b) => contrast(hexToRgb(TP[a][LOOKS.indexOf(look)]), hexToRgb(TP[b][LOOKS.indexOf(look)]));
const STATES = { rest: '', 'under the pointer': ':hover', 'with the keyboard on it': ':focus-visible', 'with both': ':hover:focus-visible' };

test('KB5: words read at 4.5:1 or more wherever they stand, and on every control in every state, in Light and in Dark', () => {
  const rules = parseCss(sheet()); const low = [];
  const look1 = (look, at, name) => { const w = worn(rules, at); if (!w.ink || !w.on) { low.push(`${look}, ${name}: ink ${w.ink} on ${w.on}`); return; } const r = ratio(look, w.ink, w.on); if (r < 4.5) low.push(`${look}, ${name}: ${w.ink} on ${w.on} is ${r.toFixed(2)}`); };
  for (const look of LOOKS) {
    for (const steps of WORDS) look1(look, pathOf(look, steps), steps.slice(-2).join(' '));
    for (const [name, steps] of CONTROLS) for (const [state, s] of Object.entries(STATES)) look1(look, pathOf(look, steps, s), `${name}, ${state}`);
  }
  assert(low.length === 0, low.join('; '));
});

test('KB6: the keyboard is seen on every control at 3:1 or more against what its ring stands on, under the pointer too, and a control that has an edge shows it at 3:1 against what is on one side of it', () => {
  const rules = parseCss(sheet()); const low = [];
  for (const look of LOOKS) for (const [name, steps, kind] of CONTROLS) {
    for (const [state, s] of Object.entries(STATES)) {
      const w = worn(rules, pathOf(look, steps, s));
      if (s.includes('focus')) { const r = w.ring && w.ringOn ? ratio(look, w.ring, w.ringOn) : 0; if (r < 3) low.push(`${look}, ${name}, ${state}: ring ${w.ring} on ${w.ringOn} is ${r.toFixed(2)}`); }
      if (w.edge && kind !== 'on') { const r = Math.max(ratio(look, w.edge, w.on), ratio(look, w.edge, w.round)); if (r < 3) low.push(`${look}, ${name}, ${state}: edge ${w.edge} between ${w.on} and ${w.round} is ${r.toFixed(2)}`); }
    }
  }
  const inner = worn(rules, pathOf('dark', [...SET, 'button.bss-pov-btn.active', 'a.bss-pov-profile-link'], ':focus-visible'));
  for (const look of LOOKS) if (ratio(look, inner.ring, 'block') < 3) low.push(`${look}: a link inside the point of view in use has the ring ${inner.ring}`);
  assert(low.length === 0, low.join('; '));
});

test('KB7: what is on stays on under the pointer, what is on looks unlike what is not, and what cannot be used does not answer the pointer', () => {
  const rules = parseCss(sheet()); const wrong = []; const wears = (look, steps, s = '') => { const { ink, on, edge, weight } = worn(rules, pathOf(look, steps, s)); return show({ ink, on, edge, weight }); };
  let pairs = 0;
  for (const look of LOOKS) {
    for (const [name, steps, kind] of CONTROLS) {
      if ((kind === 'on' || kind === 'off') && wears(look, steps) !== wears(look, steps, ':hover')) wrong.push(`${look}, ${name}: ${wears(look, steps)} becomes ${wears(look, steps, ':hover')} under the pointer`);
      if (!['on', 'current'].includes(kind) || /aria-expanded/.test(steps.at(-1))) continue;
      const plain = [...steps.slice(0, -1), steps.at(-1).replace(/\.(is-current|is-active|active)|\[[^\]]*\]/g, '')]; pairs += 1;
      for (const s of kind === 'on' ? ['', ':hover'] : ['']) if (wears(look, steps, s) === wears(look, plain, s)) wrong.push(`${look}, ${name}${s}: the same as one that is not on`);
    }
  }
  assert(pairs === 14, `the pairs were compared; ${pairs}`);
  assert(wrong.length === 0, wrong.join('; '));
});

// ── The admins of a brain ────────────────────────────────────────────────────────────────────────────────────────

test("KB10: the admins part: a refused key shows on the field, the field and its button are one height, the short key is mono, a waiting button drops its line, Settings has the buttons Connect has, rows on a card are told apart, and brain.css can't overrule any of it", () => {
  const rules = parseCss(sheet()); const wrong = []; const say = (where, x) => wrong.push(`${where}: ${x}`); const by = (list, at, props) => wins(list, at, props);
  // brain.css is the plain layout under every skin, and which of the two loads first is not settled, so try both.
  const plain = parseCss(read('ui/src/pages/brain-home/brain.css')).filter((r) => !/[>+~]/.test(r.selector)); assert(plain.length > 60, 'brain.css was read');
  const PROPS = [['border', 'border-color'], ['outline', 'outline-color'], ['background', 'background-color'], ['color'], ['min-height'], ['font', 'font-size'], ['font', 'font-family'], ['font', 'font-weight'], ['text-decoration']];
  for (const [name, steps, kind] of CONTROLS.filter(([, at]) => at.some((x) => /\.brain-(admins|key-form)/.test(x)))) for (const s of Object.values(STATES)) for (const props of PROPS) {
    const at = pathOf('light', steps, s); const [last, first] = [by([...plain, ...rules], at, props), by([...rules, ...plain], at, props)];
    if (last !== first) say(`${name}${s}`, `${props[0]} is ${first} or ${last}, by which file loads first`);
    if (kind === 'off' && props[0] === 'text-decoration' && /text-button/.test(steps.at(-1)) && last !== 'none') say(`${name}${s}`, `a line under words that can't be pressed: ${last}`);
  }
  for (const [name, steps] of CONTROLS.filter(([n]) => n.endsWith(', Connect'))) {
    const twin = CONTROLS.find(([n]) => n === name.replace(/Connect$/, 'Settings'))[1]; if (/heading/.test(name)) continue;
    for (const s of Object.values(STATES)) for (const props of PROPS) { const [a, b] = [steps, twin].map((x) => by(rules, pathOf('light', x, s), props)); if (a !== b) say(`${name}${s}`, `${props[0]} is ${a} there and ${b} on Settings`); }
  }
  for (const { where, form, row } of ADMINS) {
    const at = (s, st) => pathOf('light', [...form, 'div.brain-search-row', s], st); const tall = (s) => by(rules, at(s), ['min-height']);
    for (const st of Object.values(STATES)) { const edge = tokenIn(by(rules, at('input.brain-search-input[aria-invalid=true]', st), ['border', 'border-color'])); if (edge !== 'fail') say(where, `the refused field${st} has the edge ${edge}`); }
    if (!tall('button.brain-action') || tall('input.brain-search-input') !== tall('button.brain-action')) say(where, `the field is ${tall('input.brain-search-input')} and its button ${tall('button.brain-action')}`);
    for (const s of [['div.brain-admin-who', 'div.brain-lately-who.brain-admin-key'], ['div.brain-admin-who', 'div.brain-lately-name', 'span.brain-admin-key'], ['div.brain-admin-ask', 'p.brain-lately-who.brain-admin-key']]) { const f = by(rules, pathOf('light', [...row, ...s]), ['font', 'font-family']); if (!/--tp-mono/.test(f || '')) say(where, `${s.at(-1)} is set in ${f}`); }
    const w = worn(rules, pathOf('light', row)); if (w.on === w.round && tokenIn(by(rules, pathOf('light', row), ['border', 'border-bottom'])) !== 'line') say(where, `a row is ${w.on} on ${w.round} with no line`);
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── Where it is brought in, and the room in the bar ───────────────────────────────────────────────────────────────────────────────────────────

test("KB8: the brain's bar brings kilim-brain.css in right after linen-brain.css, and a build has its rules", () => {
  sheet();
  const code = filesUnder('ui/src', /\.(jsx?|css)$/);
  const brings = code.filter((f) => /import '[^']*kilim-brain\.css'/.test(read(f)));
  assert(show(brings) === show(['ui/src/components/BrainTopBar.jsx']), `the bar alone brings it; got ${show(brings)}`);
  assert(/import '\.\.\/skins\/linen-brain\.css';\nimport '\.\.\/skins\/kilim-brain\.css';/.test(read(brings[0])), 'on the line after linen-brain.css');
  // A build made on this machine is checked as well.
  const built = exists('dist/assets') ? filesUnder('dist', /\.css$/) : [];
  const has = built.filter((f) => parseCss(read(f)).some((r) => /\[data-skin=["']?1["']?\][^,]*\.(brain-|bss-page)/.test(r.selector)));
  assert(built.length === 0 || has.length > 0, 'the built app has none of its rules');
});

test('KB9: four links, the mark and the account button fit a bar 320 px wide', () => {
  const rules = parseCss(sheet());
  const at = (part, prop) => { // the last rule for that part that holds at 320 px, later and heavier rules last in the file
    let v = null;
    for (const r of rules) {
      const ctx = [].concat(r.context || []).join(' ');
      const max = /max-width:\s*(\d+)px/.exec(ctx);
      if ((ctx && !(max && Number(max[1]) >= 320)) || /min-width/.test(ctx) || !part.test(r.selector)) continue;
      for (const [k, x] of r.decls) if (k === prop) v = x;
    }
    return v;
  };
  const px = (v) => parseFloat(String(v).split(' ').pop());
  const inner = /\.brain-top-bar-inner(:has\(\.brain-top-bar-link:nth-child\(4\)\))?$/;
  const link = /\.brain-top-bar-link(:is\(:nth-child\(4\), :has\(~ :nth-child\(4\)\)\))?$/;
  const WORDS = 212; // Home, Explorer, Settings and Advanced at 14 px, as a browser draws them
  const used = WORDS + 8 * px(at(link, 'padding')) + 2 * px(at(inner, 'padding')) + 2 * px(at(inner, 'gap')) + 32 + px(at(/\.bs-usermenu-avatar-btn$/, 'width'));
  assert(used <= 320, `they take ${used} px`);
});

test("KB11: figures stand in columns on the brain's pages, though kilim.css sets the page's font again and loads later", () => {
  const later = parseCss(read('ui/src/skins/kilim.css')).filter((r) => r.selector === `${HERE} .bsp-page` && r.decls.some(([k]) => k === 'font'));
  assert(later.length === 1, 'kilim.css sets the font of .bsp-page, which puts figures back to their usual widths');
  const heavier = parseCss(sheet()).filter((r) => r.selector === `${HERE} .bsp-page.brain-page` && r.decls.some(([k, v]) => k === 'font-variant-numeric' && /tabular-nums/.test(v)));
  assert(heavier.length === 1, 'a heavier rule asks for them again');
});

async function run() {
  console.log("\nbrain-home #3: Kilim for a brain's bar and pages");
  let pass = 0; let fail = 0; const failures = [];
  for (const { name, fn } of tests) {
    try { await fn(); console.log(`  PASS  ${name}`); pass += 1; } catch (e) { console.log(`  FAIL  ${name}\n        ${e.message}`); failures.push({ name, message: e.message }); fail += 1; }
  }
  console.log(`\nbrain-pages-kilim: ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
