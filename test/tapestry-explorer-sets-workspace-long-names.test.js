'use strict';
/**
 * A set tag holds a long set name (concept-sets-workspace #6, a bug found at the book's close).
 *   Story: engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.md (AC1 to AC6)
 *   ADR:   none (Standard strictness lets a bug with an obvious cause skip Architecture)
 *   Plan:  engineering-team/stories/concept-sets-workspace/6-set-tags-hold-long-names.test-plan.md
 *
 * Stack-free. It opens the Explorer's own routes on story 4's harness and fake graph (`helpers` of
 * tapestry-explorer-sets-workspace-changes.test.js), with one more set whose name is long.
 *
 * Node has no layout, so no case here measures a drawn page: the plan's browser check does. These cases read the rules
 * explorer.css gives each piece, as the cascade settles them (the more specific rule wins, then the later one), and
 * work out from them how tall a tag's box, its name's target and its ×'s line are when the name takes one, two or more
 * lines. Each case looks at three tags (a row's with its ×, a row's locked one with a hint, and one in the bar of
 * selected sets) and at both widths (over and under 1024 px).
 *
 *   WN0        the harness: the page shows the long name whole, in a row and in the bar, and the reckoning is right on
 *              a box worked out by hand
 *   WN1  (AC1, AC3, AC6) the box is 28 px high for one line and grows with each line after it; the name's lines stand
 *              inside it; its target is at least 44 px high and reaches at most 8 px past the box, and the lines of
 *              tags stand far enough apart that no two targets meet; one line is 28 px high at any font size of the
 *              browser
 *   WN2  (AC1) nothing cuts a name or holds it to one line
 *   WN3  (AC2, AC5) a tag is as wide as its name, up to the width of its row or the bar; the tags' box is no wider
 *              than its row and is never squeezed below its widest tag; a name with no space in it can break
 *   WN4  (AC3) the ×'s line is as tall as its box, at every number of lines
 *   WN5  (AC4) a row's buttons and "Preview" stand in one box at the right end, which wraps whole; "Preview" stands in
 *              it alone for a reader with no change control; it is as wide as what it holds, so it isn't squeezed beside
 *              the tags; it takes no position, so a chooser still opens from the row
 *   WN6  (AC4) under 1024 px that box starts a line of its own at the left edge, "Preview" at the line's right end
 *   WN7  (AC4) with a set of a long name selected, "Move out of {set}…" can fill the row: the buttons then take a line
 *              each, at the right end at 1024 px and over and at the left edge under it, and "Preview" ends its line at
 *              the right at both; a name with no space in it breaks inside the button, or the button leaves its row
 *
 * EXPECTED at Test Design: WN0 and WN2 pass (nothing cuts a name today: it spills). WN1, WN3, WN4, WN5 and WN6 fail.
 * WN7, and more in WN1, WN3 and WN5, came with review round 1, more in WN5 and WN7 with round 2, and the browser's font
 * size in WN1 with round 3. WN7 failed on the fix as it stood at the first two, and WN1 at the third.
 */

const fs = require('fs');
const path = require('path');
const H = require('./tapestry-explorer-sets-workspace-changes.test.js').helpers;
const {
  ADD, CSS, E, MOVE, NL, PETS, S, W, XN, accName, all, assert, cards, caseOf, changeWorld, classesOf, contains, cssRules, declsOf,
  fill, flat, isButton, isNode, listRows, named, needWorkspace, order, pathTo, rowBox, setsHref, show, splitTop, visibleAll, vtext,
  withPage, worded,
} = H;

const LONG = 'physics glossary entries about closed timelike curves and the EKT billiard balls';
const LINE = 20; // body-small's line, checked in WN0
const WIDTHS = [['at 1024 px and over', false], ['under 1024 px', true]];
const LINES = [1, 2, 3, 6];
const FONTS = [12, 16, 24]; // the browser's font size, which a rem follows and a px doesn't: small, as set by default, large

const tests = [];
const test = (name, fn) => { tests.push({ name, fn }); };

// ── the stylesheet, as the cascade settles it ────────────────────────────────────────────────────────────────────

const EXPLORER = path.dirname(CSS);
const TOKEN_FILES = [path.join(EXPLORER, 'explorer-tokens.css'), path.join(EXPLORER, 'explorer-own-tokens.css')];
let sheet = null;
function rules() {
  if (!sheet) sheet = [TOKEN_FILES[0], CSS].flatMap((f) => cssRules(fs.readFileSync(f, 'utf8')));
  return sheet;
}
let toks = null;
function token(name) {
  if (!toks) {
    toks = {};
    for (const f of TOKEN_FILES) for (const m of fs.readFileSync(f, 'utf8').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) toks[m[1]] = m[2].trim();
  }
  return toks[name];
}
let rem = 16;
/** A length in px: a number of px or rem, a token of one, or a calc() of those; NaN for anything else. */
function px(value) {
  let v = String(value === undefined || value === null ? '' : value).trim();
  for (let i = 0; i < 6 && v.includes('var('); i++) v = v.replace(/var\((--[\w-]+)(?:\s*,\s*([^()]+))?\)/g, (m, n, d) => `(${token(n) || d || 'none'})`);
  v = v.replace(/calc\(/g, '(').replace(/(\d*\.?\d+)rem/g, (m, n) => String(Number(n) * rem)).replace(/(\d*\.?\d+)px/g, '$1');
  return v && /^[\d.\s()+\-*/]+$/.test(v) ? Number(Function(`return (${v});`)()) : NaN;
}
/** A selector's compounds, each with the sign that follows it: ' ', '>', '+' or '~', and '' after the last. */
const compounds = (sel) => {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const ch of sel.trim()) {
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth -= 1;
    if (depth || !/[\s>+~]/.test(ch)) { cur += ch; continue; }
    if (cur) { out.push({ part: cur, then: ' ' }); cur = ''; }
    if (/[>+~]/.test(ch)) out[out.length - 1].then = ch;
  }
  if (cur) out.push({ part: cur, then: '' });
  return out;
};
const classNames = (part) => (part.replace(/\[[^\]]*\]|::?[\w-]+(\([^)]*\))?/g, '').match(/\.[\w-]+/g) || []).map((c) => c.slice(1));
/** A selector's weight on an element with these ancestors, or -1. A state (:hover, [draggable]) is not the resting look.
 *  Looser than a browser in one way: which ancestor, or which element beside one, holds each class is not asked. */
function weightOn(sel, el, up) {
  const parts = compounds(sel);
  const subject = parts[parts.length - 1].part;
  if (/[:[]/.test(subject)) return -1;
  const tag = /^[a-z][\w-]*/.exec(subject);
  if (tag && tag[0] !== el.type) return -1;
  const mine = classNames(subject);
  if (!mine.length || !mine.every((c) => classesOf(el).includes(c))) return -1;
  let n = mine.length;
  const beside = up.flatMap((x) => (x.children || []).filter(isNode));
  for (const { part, then } of parts.slice(0, -1)) {
    const theirs = classNames(part);
    const among = /[+~]/.test(then) ? beside : up;
    if (/\[/.test(part) || !theirs.every((c) => c === 'explorer' || among.some((x) => classesOf(x).includes(c)))) return -1;
    n += theirs.length;
  }
  return n;
}
const isNarrow = (m) => /max-width:\s*(\d+)px/.test(m) && Number(/max-width:\s*(\d+)px/.exec(m)[1]) >= 760;
/** A value's parts, split at each space outside parentheses. */
const words = (v) => {
  const out = [''];
  let depth = 0;
  for (const ch of v.trim()) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (!depth && /\s/.test(ch)) { if (out[out.length - 1]) out.push(''); } else out[out.length - 1] += ch;
  }
  return out.filter(Boolean);
};
/** Every longhand this suite reads, out of the shorthand that holds it. */
function longhands([prop, raw]) {
  const v = raw.replace(/\s+/g, ' ').trim();
  if (prop === 'margin' || prop === 'padding') {
    const s = words(v);
    const [t, r = t, b = t, l = r] = s;
    return [[`${prop}-top`, t], [`${prop}-right`, r], [`${prop}-bottom`, b], [`${prop}-left`, l]];
  }
  if (prop === 'margin-inline-start') return [['margin-left', v]];
  if (prop === 'margin-inline-end') return [['margin-right', v]];
  if (prop === 'block-size') return [['height', v]];
  if (prop === 'min-block-size') return [['min-height', v]];
  if (prop === 'inline-size') return [['width', v]];
  if (prop === 'max-inline-size') return [['max-width', v]];
  if (prop === 'flex-flow') return words(v).map((x) => [/wrap/.test(x) ? 'flex-wrap' : 'flex-direction', x]);
  if (prop === 'min-inline-size') return [['min-width', v]];
  if (prop === 'gap') { const s = words(v); return [['row-gap', s[0]], ['column-gap', s[1] || s[0]]]; }
  if (prop === 'overflow') { const s = words(v); return [['overflow-x', s[0]], ['overflow-y', s[1] || s[0]]]; }
  if (prop === 'flex') {
    if (v === 'none') return [['flex-grow', '0'], ['flex-shrink', '0'], ['flex-basis', 'auto']];
    if (v === 'auto') return [['flex-grow', '1'], ['flex-shrink', '1'], ['flex-basis', 'auto']];
    const s = words(v);
    const nums = s.filter((x) => /^[\d.]+$/.test(x));
    return [['flex-grow', nums[0] || '1'], ['flex-shrink', nums[1] || '1'], ['flex-basis', s.find((x) => !/^[\d.]+$/.test(x)) || '0px']];
  }
  return [[prop, v]];
}
/** What the stylesheet gives an element, at rest, at a width. */
function lookOf(tree, el, narrow) {
  const up = (pathTo(tree, el) || []).slice(0, -1);
  const won = {};
  rules().forEach((r, i) => {
    if (r.media && !(narrow && isNarrow(r.media))) return;
    const w = Math.max(-1, ...splitTop(r.sel).map((s) => weightOn(s, el, up)));
    if (w < 0) return;
    for (const d of declsOf(r.body)) for (const [k, v] of longhands(d)) if (!won[k] || w > won[k].w || (w === won[k].w && i >= won[k].i)) won[k] = { w, i, v };
  });
  return Object.fromEntries(Object.entries(won).map(([k, x]) => [k, x.v]));
}
/** Whether nothing but an element's own content sets this size: no rule, or one that names the content. */
const byContent = (v) => !v || /^(auto|content|max-content)$/.test(v);
/** What an element has of a property that passes down to it: its own, or the nearest ancestor's. */
const passedTo = (tree, el, prop, narrow) => (pathTo(tree, el) || []).map((x) => lookOf(tree, x, narrow)[prop]).filter(Boolean).pop();
const at = (look, prop) => { const n = px(look[prop]); return Number.isNaN(n) ? 0 : n; };
const edges = (look, what) => at(look, `${what}-top`) + at(look, `${what}-bottom`);
const borderOf = (look) => (look.border && look.border !== 'none' ? px(words(look.border)[0]) : 0);

/**
 * How tall a tag's pieces are when its name takes n lines. Every box is border-box (styles.css), and the tag and its
 * two buttons are flex rows that center what they hold, so the reckoning is a browser's for this markup:
 * the tag's box; where the name's lines start and end in it, from its top edge; the name's target; the ×'s line.
 */
function reckon(t, n) {
  const { tag, name, x, mark } = t;
  const target = Math.max(at(name, 'min-height'), Number.isNaN(px(name.height)) ? n * LINE + edges(name, 'padding') : px(name.height));
  const outer = target + edges(name, 'margin');
  const frame = 2 * borderOf(tag) + edges(tag, 'padding');
  const xLeast = x ? Math.max(at(x, 'min-height'), at(x, 'height')) + edges(x, 'margin') : 0;
  const fixed = px(tag.height);
  const box = Number.isNaN(fixed) ? Math.max(at(tag, 'min-height'), outer + frame, xLeast + frame) : fixed;
  const room = box - frame;
  const from = borderOf(tag) + at(tag, 'padding-top') + (room - outer) / 2 + at(name, 'margin-top') + at(name, 'padding-top') + (target - edges(name, 'padding') - n * LINE) / 2;
  const out = { box, from, to: from + n * LINE, target };
  if (x) {
    const stretched = (x['align-self'] || tag['align-items']) === 'stretch';
    const xHigh = stretched ? room - edges(x, 'margin') : xLeast - edges(x, 'margin');
    const own = px(mark.height);
    out.line = !Number.isNaN(own) ? own : (mark['align-self'] || x['align-items']) === 'stretch' ? xHigh - edges(x, 'padding') - edges(mark, 'margin') : LINE;
    out.room = room;
  }
  return out;
}

// ── the page ─────────────────────────────────────────────────────────────────────────────────────────────────────

const LONG_KEY = () => S(LONG);
function longWorld() {
  return changeWorld((w) => {
    const key = LONG_KEY();
    w.sets.set(key, { key, name: LONG, parents: [S('Pets')], supersetOf: [] });
    for (const n of ['Rex', 'Coco']) w.elements.get(E(n)).sets.push(key);
    // Coco's membership of the long set is firmware's: its tag has a hint and no ×.
    w.locks.set(`${E('Coco')}:${key}`, ['firmware-membership', 'firmware-membership']);
  });
}
const tagIn = (p, scope, set) => visibleAll(scope, (x) => isButton(x) && accName(p.env.tree, x) === fill(W().CH419[0], { set }))[0] || null;
/** The tag around a name's button: the button's parent, its × and the ×'s mark. */
function tagOf(p, scope, set, xName) {
  const nameEl = tagIn(p, scope, set);
  if (!nameEl) return null;
  const el = (pathTo(p.env.tree, nameEl) || []).slice(-2, -1)[0];
  const xEl = xName ? named(p, xName, el) : null;
  const markEl = xEl ? all(xEl, (y) => isNode(y) && y !== xEl && flat(vtext(y)) === W().CH418[0])[0] || null : null;
  return { el, nameEl, xEl, markEl };
}
function barOf(p) {
  const list = cards(p.env.tree).list;
  const clear = visibleAll(list, (x) => isButton(x) && accName(p.env.tree, x) === W().CH414[3])[0];
  return clear ? (pathTo(p.env.tree, clear) || []).slice(-2, -1)[0] : null;
}
/** The three tags every rule is asked about, each with its looks at a width. */
function tagsOf(p) {
  const bar = barOf(p);
  const out = [
    ['a row\'s tag with its ×', tagOf(p, rowBox(p, 'Rex'), LONG, XN('Rex', LONG)), true],
    ['a row\'s locked tag', tagOf(p, rowBox(p, 'Coco'), LONG, null), false],
    ['the bar\'s tag', bar && tagOf(p, bar, LONG, fill(W().CH414[1], { set: LONG })), true],
  ];
  return out.map(([what, t, wantsX]) => ({ what, t, wantsX }));
}
const looks = (p, t, narrow) => ({
  tag: lookOf(p.env.tree, t.el, narrow), name: lookOf(p.env.tree, t.nameEl, narrow),
  x: t.xEl ? lookOf(p.env.tree, t.xEl, narrow) : null, mark: t.markEl ? lookOf(p.env.tree, t.markEl, narrow) : null,
});
/** What holds a tag: the box of a row's tags, or the bar of selected sets. */
const holderOf = (p, t) => (pathTo(p.env.tree, t.el) || []).slice(-2, -1)[0];
/** Open pets with the long set and Indoor selected, and hand each tag at each width to `each`. */
async function overTags(id, each) {
  const wrong = [];
  await withPage({ world: longWorld(), at: setsHref(PETS(), { select: [LONG_KEY(), S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', id);
    for (const { what, t, wantsX } of tagsOf(p)) {
      if (!t || (wantsX && (!t.xEl || !t.markEl))) { wrong.push(`(sanity) ${what} shows "${LONG}"${wantsX ? ' and its ×' : ''}`); continue; }
      for (const [width, narrow] of WIDTHS) each(`${what}, ${width}`, looks(p, t, narrow), wrong, p, t);
    }
  });
  assert(!wrong.length, `${id}: ${[...new Set(wrong)].join('; ')}`);
}

test('WN0: the harness shows the long name whole in a row and in the bar, and the reckoning is right on a box worked out by hand', caseOf('WN0', async () => {
  const wrong = [];
  // By hand: a 1 px edge, a least height of 28, a name of 12 px above and below and margins of -9: 26 + 2, then 46 - 18 + 2.
  const t = { tag: { border: '1px solid red', 'min-height': '28px' }, name: { 'min-height': '44px', 'padding-top': '12px', 'padding-bottom': '12px', 'margin-top': '-9px', 'margin-bottom': '-9px' }, x: null };
  for (const [n, want] of [[1, { box: 28, from: 4, to: 24, target: 44 }], [2, { box: 48, from: 4, to: 44, target: 64 }]]) if (show(reckon(t, n)) !== show(want)) wrong.push(`${n} line(s) by hand: ${show(want)}; got ${show(reckon(t, n))}`);
  const fixed = { tag: { border: '1px solid red', height: '28px' }, name: { 'min-height': '44px', 'margin-top': '-8px', 'margin-bottom': '-8px' }, x: null };
  const spill = reckon(fixed, 3);
  if (spill.from !== -16 || spill.to !== 44) wrong.push(`a 28 px box round three lines: they run from -16 to 44; got ${show(spill)}`);
  for (const [v, want] of [['calc((28px - var(--control-h)) / 2)', -8], ['var(--space-2)', 8], ['calc(28px - 2 * var(--line-1))', 26], ['0', 0]]) if (px(v) !== want) wrong.push(`${v} is ${want}; got ${px(v)}`);
  const split = longhands(['margin', 'calc((28px - var(--control-h)) / 2 - var(--line-1)) 0']).map(([, v]) => px(v));
  if (show(split) !== show([-9, 0, -9, 0])) wrong.push(`a margin with a calc() in it reads top -9, right 0, bottom -9, left 0; got ${show(split)}`);
  await withPage({ world: longWorld(), at: setsHref(PETS(), { select: [LONG_KEY(), S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WN0');
    for (const { what, t: tag, wantsX } of tagsOf(p)) {
      if (!tag) { wrong.push(`${what} shows "${LONG}"`); continue; }
      if (flat(vtext(tag.nameEl)) !== LONG) wrong.push(`${what} holds the name whole; it reads "${flat(vtext(tag.nameEl))}"`);
      if (wantsX !== !!tag.xEl) wrong.push(`${what} ${wantsX ? 'has' : 'has no'} ×`);
      const line = lookOf(p.env.tree, tag.nameEl, false)['line-height'];
      if (px(line) !== LINE) wrong.push(`${what}'s name has lines of ${LINE} px; got ${line}`);
    }
  });
  assert(!wrong.length, `WN0: ${wrong.join('; ')}`);
}));

test('WN1 (AC1, AC3, AC6): a tag\'s box is 28 px high for one line and grows with each line after it; the name\'s lines stand inside it; its target is at least 44 px high and reaches at most 8 px past the box, and no two lines of targets meet', caseOf('WN1', async () => {
  await overTags('WN1', (what, l, wrong, p, t) => {
    let last = 0;
    for (const n of LINES) {
      const r = reckon(l, n);
      if (n === 1 && r.box !== 28) wrong.push(`${what}: one line's box is 28 px high; got ${r.box}`);
      if (n > 1 && r.from >= 0 && !(r.box > last)) wrong.push(`${what}: ${n} lines take a taller box than ${last} px; got ${r.box}`);
      if (r.from < 1 || r.to > r.box - 1) wrong.push(`${what}: ${n} line(s), ${n * LINE} px, stand inside the box's edge; the box is ${r.box} px high and they run from ${r.from} to ${r.to}`);
      if (r.target < 44) wrong.push(`${what}: the name's target is at least 44 px high; got ${r.target}`);
      if (r.target - r.box > 16) wrong.push(`${what}: with ${n} line(s) the target reaches at most 8 px past the box at each side; it is ${r.target} px on a box of ${r.box}`);
      last = r.box;
    }
    for (const size of FONTS) {
      rem = size;
      let box;
      try { box = reckon(l, 1).box; } finally { rem = 16; }
      if (box !== 28) wrong.push(`${what}: one line's box is 28 px high with the browser's font size at ${size} px too, since the line itself stays ${LINE} px; got ${box}`);
    }
    const one = reckon(l, 1);
    const apart = px(lookOf(p.env.tree, holderOf(p, t), what.includes('under'))['row-gap']);
    if (!(apart >= one.target - one.box)) wrong.push(`${what}: its line of tags stands at least ${one.target - one.box} px from the next, or their targets meet (row-gap); got ${apart}`);
  });
}));

test('WN2 (AC1): nothing cuts a set\'s name or holds it to one line', caseOf('WN2', async () => {
  await overTags('WN2', (what, l, wrong, p, t) => {
    const up = pathTo(p.env.tree, t.nameEl) || [];
    const boxes = [...up.slice(up.findIndex((x) => x === cards(p.env.tree).list) + 1)];
    const scroll = boxes.findIndex((x) => /auto|scroll/.test(lookOf(p.env.tree, x, false)['overflow-y'] || ''));
    for (const x of boxes.slice(scroll + 1)) {
      const look = lookOf(p.env.tree, x, what.includes('under'));
      const by = classesOf(x).join(' ');
      for (const k of ['overflow-x', 'overflow-y']) if (/hidden|clip/.test(look[k] || '')) wrong.push(`${what}: ${by} doesn't cut what it holds (${k}: ${look[k]}); a cut box would cut the hint too`);
      if (look['text-overflow'] && look['text-overflow'] !== 'clip') wrong.push(`${what}: ${by} shows no "…" (text-overflow: ${look['text-overflow']})`);
      if (/nowrap|pre$/.test(look['white-space'] || '')) wrong.push(`${what}: ${by} lets a name wider than its row wrap (white-space: ${look['white-space']})`);
      if (look['line-clamp'] || look['-webkit-line-clamp']) wrong.push(`${what}: ${by} shows every line`);
      if (look['max-height'] && look['max-height'] !== 'none') wrong.push(`${what}: ${by} has no greatest height (${look['max-height']})`);
    }
  });
}));

test('WN3 (AC2, AC5): a tag is as wide as its name and its ×, up to the width of what holds it, so it goes to the next line before its name wraps; a name wider than that wraps, broken in a word if it must', caseOf('WN3', async () => {
  await overTags('WN3', (what, l, wrong, p, t) => {
    const holder = holderOf(p, t);
    const h = lookOf(p.env.tree, holder, what.includes('under'));
    const inRow = what.startsWith('a row');
    // Two ways to keep a name on one line. A width of max-content counts toward the least width of the tags' box. A tag
    // that can't shrink doesn't, so there the tags' box must itself start from the width of what it holds.
    const byWidth = l.tag.width === 'max-content';
    const byFlex = l.tag['flex-shrink'] === '0' && byContent(l.tag.width) && byContent(l.tag['flex-basis']) && (!inRow || byContent(h['flex-basis']));
    if (!byWidth && !byFlex) wrong.push(`${what}: the tag keeps its name's width (width: max-content), or a narrow place beside a long element name squeezes it; got width ${show(l.tag.width || null)} and flex-shrink ${show(l.tag['flex-shrink'] || null)}`);
    if (l.name['max-width'] && !/^(none|100%)$/.test(l.name['max-width'])) wrong.push(`${what}: the name has no greatest width of its own, or it wraps while its row has room; got ${l.name['max-width']}`);
    if (l.name.width !== '100%' && !byContent(l.name.width)) wrong.push(`${what}: the name has no fixed width; got ${l.name.width}`);
    if (l.tag['max-width'] !== '100%') wrong.push(`${what}: the tag is no wider than its row (max-width: 100%); got ${show(l.tag['max-width'] || null)}`);
    if (!/^(anywhere|break-word)$/.test(l.name['overflow-wrap'] || '')) wrong.push(`${what}: a name with no space in it breaks (overflow-wrap: anywhere); got ${show(l.name['overflow-wrap'] || null)}`);
    if (l.name['overflow-wrap'] !== 'anywhere' && px(l.name['min-width']) !== 0) wrong.push(`${what}: the name can be narrower than its longest word (min-width: 0)`);
    if (!/flex/.test(h.display || '') || h['flex-wrap'] !== 'wrap') wrong.push(`${what}: ${classesOf(holder).join(' ')} wraps its tags`);
    // The tags' box is an item of the row: with no cap, its least width would be its widest name's.
    if (inRow && h['max-width'] !== '100%') wrong.push(`${what}: the box of the tags is no wider than the row (max-width: 100%); got ${show(h['max-width'] || null)}`);
    // And with a least width, a width or a basis of its own, it stays beside a long element name and squeezes its tags.
    if (inRow && !byContent(h['min-width'])) wrong.push(`${what}: the box of the tags is never narrower than its widest tag (no min-width); got ${h['min-width']}`);
    if (inRow && !byContent(h.width)) wrong.push(`${what}: the box of the tags has no width of its own; got ${h.width}`);
    if (inRow && !byContent(h['flex-basis']) && px(h['flex-basis']) !== 0) wrong.push(`${what}: the box of the tags starts from 0 or from what it holds (flex-basis); got ${h['flex-basis']}`);
  });
}));

test('WN4 (AC3): the line before the × is as tall as the inside of its box, at every number of lines', caseOf('WN4', async () => {
  await overTags('WN4', (what, l, wrong) => {
    if (!l.x) return;
    if (!l.mark['border-left'] && !l.mark['border-inline-start']) wrong.push(`(sanity) ${what}: the ×'s mark draws the line`);
    for (const n of LINES) {
      const r = reckon(l, n);
      const room = Math.max(26, n * LINE + 2);
      if (r.line < room) wrong.push(`${what}: beside ${n} line(s) the ×'s line is at least ${room} px high; got ${r.line}`);
      if (r.line !== r.room) wrong.push(`${what}: beside ${n} line(s) the ×'s line is as tall as the box inside, ${r.room} px; got ${r.line}`);
    }
  });
}));

/** The box a row's "Preview" shares with its change controls, or stands in alone: the largest one with no name or tag. */
function endOf(p, element) {
  const r = listRows(p.env.tree).find((x) => x.name === element);
  const box = rowBox(p, element);
  const preview = box && worded(p, W().X69[0], box);
  if (!preview) return null;
  const up = pathTo(p.env.tree, preview) || [];
  const end = up.slice(up.indexOf(box)).find((x) => x !== preview && !contains(x, r.link) && !r.tags.some((t) => contains(x, t))) || null;
  const row = end ? up[up.indexOf(end) - 1] : up[up.length - 2];
  return { r, box, preview, end, row };
}

test('WN5 (AC4): a row\'s buttons and "Preview" stand in one box after its tags, which goes to the next line whole and stays at the right end; for a reader with no change control "Preview" stands there alone; a chooser still opens from the row', caseOf('WN5', async () => {
  const wrong = [];
  let owners = null;
  const check = (p, element, who) => {
    const e = endOf(p, element);
    if (!e || !e.end) { wrong.push(`${who}, ${element}: "Preview" stands in a box of its own at the row's end, not straight in the row, so it can't be left alone on a line at the left`); return null; }
    const t = p.env.tree;
    const look = lookOf(t, e.end, false);
    const by = classesOf(e.end).join(' ') || '(no class)';
    if (look['margin-left'] !== 'auto') wrong.push(`${who}, ${element}: ${by} stands at the right end, on its tags' line or on one of its own (margin-left: auto); got ${show(look['margin-left'] || null)}`);
    if (!/flex/.test(look.display || '')) wrong.push(`${who}, ${element}: ${by} lays its controls in a line (display: flex); got ${show(look.display || null)}`);
    if (look.position && look.position !== 'static') wrong.push(`${who}, ${element}: ${by} takes no position, or a chooser would open from it and not from the row; got ${look.position}`);
    for (const [width, narrow] of WIDTHS) for (const k of ['width', 'min-width', 'flex-basis']) {
      const v = lookOf(t, e.end, narrow)[k];
      // Under 1024 px the box may take the whole line; beside short tags on a wide page it must not.
      if (!byContent(v) && !(narrow && v === '100%')) wrong.push(`${who}, ${element}, ${width}: ${by} is as wide as what it holds, or its controls split beside the tags, or leave a line that has room for them (${k}); got ${v}`);
    }
    if (lookOf(t, e.row, false)['flex-wrap'] !== 'wrap') wrong.push(`(sanity) ${who}, ${element}: the row wraps`);
    if (e.r.tags.length && !(order(t, e.end) > order(t, e.r.tags[e.r.tags.length - 1]))) wrong.push(`${who}, ${element}: the box stands after the tags`);
    return e;
  };
  await withPage({ world: longWorld(), at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WN5');
    const e = check(p, 'Rex', 'the owner');
    const add = named(p, ADD('Rex'), rowBox(p, 'Rex'));
    const move = named(p, MOVE('Rex', 'Indoor'), rowBox(p, 'Rex'));
    if (!add || !move) wrong.push('(sanity) Rex\'s row shows "Add to a set…" and "Move out of Indoor…"');
    else if (e) {
      owners = classesOf(e.end).join(' ');
      for (const [what, x] of [['"Add to a set…"', add], ['"Move out of Indoor…"', move]]) if (!contains(e.end, x)) wrong.push(`${what} stands in the same box as "Preview", so they go to the next line together`);
      if (!(order(p.env.tree, e.preview) > order(p.env.tree, move))) wrong.push('"Preview" stays last');
    }
  });
  await withPage({ world: longWorld(), role: 'guest', at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WN5 (a reader)');
    if (named(p, ADD('Rex'), rowBox(p, 'Rex'))) wrong.push('(sanity) a reader has no "Add to a set…"');
    const e = check(p, 'Rex', 'a reader');
    if (e && owners !== null && classesOf(e.end).join(' ') !== owners) wrong.push(`a reader's "Preview" stands in the same box as the owner's; got ${classesOf(e.end).join(' ')} and ${owners}`);
  });
  assert(!wrong.length, `WN5: ${[...new Set(wrong)].join('; ')}`);
}));

test('WN6 (AC4): under 1024 px a row\'s change controls still start a line of their own at its left edge, with "Preview" at that line\'s right end', caseOf('WN6', async () => {
  const wrong = [];
  await withPage({ world: longWorld(), narrow: true, at: setsHref(PETS(), { select: [S('Indoor')] }) }, async (p) => {
    needWorkspace(p, 'pets', 'WN6');
    const t = p.env.tree;
    const e = endOf(p, 'Rex');
    const add = named(p, ADD('Rex'), rowBox(p, 'Rex'));
    if (!e || !e.end || !add) { wrong.push('"Add to a set…" and "Preview" share a box at the row\'s end'); return; }
    if (!contains(e.end, add)) { wrong.push('"Add to a set…" stands in the box of "Preview"'); return; }
    const look = (x) => lookOf(t, x, true);
    // What fills the line before it: an element of the row, between the tags and the box, that takes the whole width.
    const breaks = all(e.row, (x) => isNode(x) && order(t, x) > order(t, e.r.tags[e.r.tags.length - 1]) && order(t, x) < order(t, e.end) && look(x).display === 'block' && look(x)['flex-basis'] === '100%');
    const own = look(e.end)['flex-basis'] === '100%' || look(e.end).width === '100%';
    if (!breaks.length && !own) wrong.push('the controls start a line of their own');
    const grows = (x) => Number(look(x)['flex-grow'] || 0) >= 1;
    if (!own && !grows(e.end)) wrong.push(`${classesOf(e.end).join(' ')} takes the whole line, so its first control is at the left edge (flex-grow: 1); got ${show(look(e.end)['flex-grow'] || null)}`);
    const inEnd = (pathTo(t, add) || []);
    const group = inEnd[inEnd.indexOf(e.end) + 1];
    const apart = grows(group) || look(e.preview)['margin-left'] === 'auto' || look(e.end)['justify-content'] === 'space-between';
    if (!apart) wrong.push('"Preview" stands at the line\'s right end, apart from the controls');
    if (!grows(group) && /end|center/.test(look(e.end)['justify-content'] || '')) wrong.push('the controls stand at the left, not at the end');
  });
  assert(!wrong.length, `WN6: ${wrong.join('; ')}`);
}));

test('WN7 (AC4): with a set of a long name selected, a row\'s buttons take as many lines as they need, each at the right end at 1024 px and over, and at the left edge under it, and none leaves the row', caseOf('WN7', async () => {
  const wrong = [];
  for (const [width, narrow] of WIDTHS) {
    await withPage({ world: longWorld(), narrow, at: setsHref(PETS(), { select: [LONG_KEY()] }) }, async (p) => {
      needWorkspace(p, 'pets', 'WN7');
      const t = p.env.tree;
      const e = endOf(p, 'Rex');
      const add = named(p, ADD('Rex'), rowBox(p, 'Rex'));
      const move = named(p, MOVE('Rex', LONG), rowBox(p, 'Rex'));
      if (!e || !e.end || !add || !move) { wrong.push(`(sanity) ${width}: Rex's row shows "Add to a set…" and "Move out of ${LONG}…", in one box with "Preview"`); return; }
      if (!flat(vtext(move)).includes(LONG)) wrong.push(`(sanity) ${width}: the button shows the set's name whole; it reads "${flat(vtext(move))}"`);
      // The innermost box that lays both buttons out: it settles where a line shorter than the row stands.
      const up = pathTo(t, add) || [];
      const lays = up.filter((x) => x !== add && contains(x, move) && lookOf(t, x, narrow).display !== 'contents').pop();
      const look = lookOf(t, lays, narrow);
      const by = classesOf(lays).join(' ');
      if (!/flex/.test(look.display || '') || look['flex-wrap'] !== 'wrap') wrong.push(`${width}: ${by} puts a button with no room on a line of its own (flex-wrap: wrap); got ${show(look['flex-wrap'] || null)}`);
      const stands = look['justify-content'] || 'normal';
      if (!narrow && !/^(flex-end|end|right)$/.test(stands)) wrong.push(`${width}: each line of ${by} stands at the right end (justify-content: flex-end); got ${stands}`);
      if (narrow && !/^(normal|flex-start|start|left)$/.test(stands)) wrong.push(`${width}: each line of ${by} starts at the left edge, under the tags; got ${stands}`);
      const endStands = lookOf(t, e.end, narrow)['justify-content'] || 'normal';
      if (!/^(flex-end|end|right)$/.test(endStands) && lookOf(t, e.preview, narrow)['margin-left'] !== 'auto') wrong.push(`${width}: "Preview" stands at the right end of a line of its own (justify-content: flex-end on ${classesOf(e.end).join(' ')}); got ${endStands}`);
      // "anywhere" lets the button be narrower than its longest word. "break-word" doesn't, unless every box round the
      // button up to the row's end may be too.
      const breaks = passedTo(t, move, 'overflow-wrap', narrow);
      const loose = pathTo(t, move).slice(pathTo(t, move).indexOf(e.end) + 1).every((x) => px(lookOf(t, x, narrow)['min-width']) === 0);
      if (breaks !== 'anywhere' && !(breaks === 'break-word' && loose)) wrong.push(`${width}: "Move out of {set}…" breaks a name with no space in it, or it is wider than its row and leaves it at the left (overflow-wrap: anywhere); got ${show(breaks || null)}`);
      if (/nowrap|pre$/.test(passedTo(t, move, 'white-space', narrow) || '')) wrong.push(`${width}: "Move out of {set}…" takes more lines when it must (white-space)`);
      const button = lookOf(t, move, narrow);
      for (const k of ['height', 'max-height', 'width', 'min-width']) if (!byContent(button[k]) && button[k] !== 'none' && px(button[k]) !== 0) wrong.push(`${width}: "Move out of {set}…" has no fixed ${k}; got ${button[k]}`);
    });
  }
  assert(!wrong.length, `WN7: ${[...new Set(wrong)].join('; ')}`);
}));

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}concept-sets-workspace #6: a set tag holds a long set name${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
