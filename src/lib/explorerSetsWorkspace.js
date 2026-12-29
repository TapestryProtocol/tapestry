/**
 * The sets workspace's rules (story concept-sets-workspace #3; ADR concept-sets-workspace/0003 Decision 5): a concept's
 * sets as a tree, the counts beside them, the selection the address names, the elements a selection lists, and the
 * words the workspace shows. It works on what the workspace's three reads hold (list-sets, list-elements with sets,
 * list-set-links) and reads nothing itself.
 *
 *   indexSets(setRows, linkRows, conceptKey)  → { superset, byKey, kids, others }: the superset's row; each row by its
 *                        key; each key's child keys, A to Z by name (explorerConcept.byName); and, for each row
 *                        list-set-links calls another concept's superset, that concept's { tapestryKey, name }. With
 *                        linkRows null (still reading, or failed), others is empty
 *   outlineRows(index, open, filterText)  → the rows the tree card draws, top to bottom: the superset's, the no-set row,
 *                        then the sets by a depth-first walk. Each row: { place, key, name, level, kind, hasKids,
 *                        isOpen, alsoInside, loop, other }, and setsBelow on a set's row (it has sets below in the
 *                        graph, even as a loop row, which draws none). A place is the keys from the superset down to the row,
 *                        joined by "/". The superset's own sets always show; a set's show while its place is in
 *                        `open`. A child already on its own path is a loop row, with no children. A set with
 *                        several holders stands under each, and alsoInside names its other holders, A to Z. With
 *                        filter text, the rows whose name holds it (case aside) and every row on their paths, shown
 *                        open; `open` does not change
 *   outlineSize(index, cap)  the rows the outline draws with every set open, stopping at cap
 *   tally(index, elementRows)  → { total, direct, all, none, closureOf, isNone }: total(key) and direct(key) count the
 *                        elements in a set with the sets below it, and directly; all and none count every element and
 *                        those of no set but the superset; closureOf(element) is its direct sets with every set above
 *                        them, cycle-safe, kept per combination of direct sets
 *   settleSelection(tokens, index)  → { kind: superset | none | sets, keys }: unknown keys, the superset's own key and
 *                        repeats drop; none counts only with no set left
 *   selectAlone(key), toggleSet(selection, key)  a press, and a ⌘- or Ctrl-press or "∩"
 *   matching(elementRows, selection, tally)  the elements every selected set holds, directly or below, A to Z; every
 *                        element for the superset; the no-set row's for none
 *   modKey(platform)     "⌘" on a Mac, iPhone or iPad, else "Ctrl", for CH401's {key}
 *   alsoInsideLine(names), countHint(row, tally, conceptName), listTitle(selection, names, conceptName),
 *   listLine(selection, names, conceptName, n), emptyLine(selection, names, conceptName, total)
 *                        CH403, CH405, CH412, CH413 (W6 for a count of one, thousands with a comma) and CH415, filled.
 *                        `names` are the selected sets' names, in the order of the selection. A row's CH405 takes the
 *                        form for a set with sets below whenever the set has any in the graph, a loop row too, since
 *                        its count holds them. emptyLine's `total`, the concept's elements, makes the no-set row of a
 *                        concept with none read X107 and X108
 *   countHintParts, listLineParts, emptyLineParts  the same words as parts, [{ text, bold }], for the page to draw:
 *                        the words' own marks are bold, and a name that holds "**" stays as written
 *
 * Story concept-sets-workspace #4 (ADR concept-sets-workspace/0004, Decisions 1 and 5 to 9): the changes by chooser
 * and menu. setOwner, addChoices, rowControls and tagControls say which control shows (Decision 1); tagHintParts and
 * lockLine the hint and the lock line (Decision 8); moveChoices and takeOutPlan the move card's rows and whether the ×
 * asks first (Decision 5); takeOutRows and valuesLine the card (Decision 6); changeToast the toasts (Decision 6);
 * refusalPanel the panels (Decision 7, Amendment 1); noAddLine CH452; changingLine CH422 (Decision 4); focusAfter where
 * focus goes (Decision 9). runsOf fills a template as runs { text, bold, mono } with every value as written, so the card,
 * the toast, the panel and the choosers' captions show a name that holds "**" or a backtick as it is (review round 1,
 * non-blocking 7). Their arguments and results are pinned in
 * test/tapestry-explorer-sets-workspace-changes-lib.test.js's header.
 *
 * Story concept-sets-workspace #5 (ADR concept-sets-workspace/0005, Decisions 1 to 5): the changes by drag and drop.
 * canDrag says which row drags; dragFacts what one drag can do; dropKind what a drop on a row of the tree does; dragMuted
 * which rows show that they take none; dragLine and dragLines what the drag line reads, and every line it could read;
 * altHeld and altWord {alt}, the key that makes a drop a move; edgeStep the scrolling Safari leaves out. rowControls and
 * dragFacts work out the membership a move leaves in one place (moveSource), so a chooser and a drag can't disagree.
 * Their arguments and results are pinned in test/tapestry-explorer-sets-workspace-drag-lib.test.js's header.
 *
 * Pure CJS that touches no DOM. Imported by the browser through the `@tapestry/explorerSetsWorkspace` alias in
 * ui/vite.config.js.
 */

'use strict';

const { byName } = require('./explorerConcept');
const { valueText } = require('./explorerNonWord');
const { WORDS, fill, parts } = require('./explorerWords');
const { lockFollow } = require('./explorerSafety');

const keyOf = (r) => (r && typeof r === 'object' ? r.tapestryKey : null);
const nameOf = (r) => (r && typeof r.name === 'string' ? r.name : null);
const number = (n) => Number(n).toLocaleString('en-US');

function indexSets(setRows, linkRows, conceptKey) {
  const rows = Array.isArray(setRows) ? setRows : [];
  const byKey = new Map();
  for (const r of rows) if (keyOf(r) && !byKey.has(r.tapestryKey)) byKey.set(r.tapestryKey, r);
  const superset = rows.find((r) => r && r.superset === true) || null;
  const supersetKey = keyOf(superset);
  const children = new Map();
  for (const r of byKey.values()) {
    for (const h of Array.isArray(r.inside) ? r.inside : []) {
      const holder = keyOf(h);
      if (!holder || !byKey.has(holder) || holder === r.tapestryKey) continue;
      if (!children.has(holder)) children.set(holder, []);
      const list = children.get(holder);
      if (!list.includes(r)) list.push(r);
    }
  }
  const kids = new Map([...children].map(([k, list]) => [k, byName(list).map((r) => r.tapestryKey)]));
  const others = new Map();
  for (const l of Array.isArray(linkRows) ? linkRows : []) {
    const key = keyOf(l);
    const of = Array.isArray(l && l.supersetOf) ? l.supersetOf : [];
    if (!key || l.kind !== 'superset' || key === supersetKey || !byKey.has(key) || !of.length) continue;
    if (conceptKey && of.some((h) => keyOf(h) === conceptKey)) continue;
    others.set(key, { tapestryKey: of[0].tapestryKey, name: of[0].name });
  }
  return { superset, byKey, kids, others };
}

const kidsOf = (index, key) => (index.kids.get(key) || []);

/** The names of a set's holders but `parent`, A to Z, holders outside the walk included. */
function alsoInsideOf(index, key, parent) {
  const row = index.byKey.get(key);
  const holders = (row && Array.isArray(row.inside) ? row.inside : []).filter((h) => keyOf(h) !== parent);
  const seen = new Set();
  const unique = holders.filter((h) => (seen.has(keyOf(h)) ? false : seen.add(keyOf(h))));
  return byName(unique).map(nameOf);
}

function setRow(index, key, parent, path, level, isOpen, loop) {
  const setsBelow = kidsOf(index, key).length > 0;
  const hasKids = !loop && setsBelow;
  return {
    place: [...path, key].join('/'),
    key,
    name: nameOf(index.byKey.get(key)),
    level,
    kind: 'set',
    hasKids,
    setsBelow,
    isOpen: hasKids && isOpen,
    alsoInside: alsoInsideOf(index, key, parent),
    loop,
    other: index.others.get(key) || null,
  };
}

function headRows(index) {
  const sk = keyOf(index.superset);
  return [
    { place: sk, key: sk, name: nameOf(index.superset), level: 0, kind: 'superset', hasKids: kidsOf(index, sk).length > 0, isOpen: false, alsoInside: [], loop: false, other: null },
    { place: 'none', key: null, name: null, level: 0, kind: 'none', hasKids: false, isOpen: false, alsoInside: [], loop: false, other: null },
  ];
}

function outlineRows(index, open, filterText) {
  if (!index || !index.superset) return [];
  const sk = keyOf(index.superset);
  const isOpenPlace = (place) => !!open && typeof open.has === 'function' && open.has(place);
  const [top, none] = headRows(index);
  const text = String(filterText || '').toLowerCase();
  if (!text) {
    const out = [{ ...top, isOpen: top.hasKids }, none];
    const walk = (key, path, level) => {
      for (const c of kidsOf(index, key)) {
        if (path.includes(c)) { out.push(setRow(index, c, key, path, level, false, true)); continue; }
        const row = setRow(index, c, key, path, level, isOpenPlace([...path, c].join('/')), false);
        out.push(row);
        if (row.isOpen) walk(c, [...path, c], level + 1);
      }
    };
    if (out[0].isOpen) walk(sk, [sk], 1);
    return out;
  }
  const matches = (key) => { const n = nameOf(index.byKey.get(key)); return n !== null && n.toLowerCase().includes(text); };
  const walk = (key, path, level) => {
    const rows = [];
    let any = false;
    for (const c of kidsOf(index, key)) {
      if (path.includes(c)) {
        if (matches(c)) { rows.push(setRow(index, c, key, path, level, false, true)); any = true; }
        continue;
      }
      const inner = walk(c, [...path, c], level + 1);
      if (matches(c) || inner.any) {
        rows.push(setRow(index, c, key, path, level, inner.any, false), ...inner.rows);
        any = true;
      }
    }
    return { rows, any };
  };
  const below = walk(sk, [sk], 1);
  return [{ ...top, isOpen: top.hasKids && below.any }, none, ...below.rows];
}

function outlineSize(index, cap) {
  if (!index || !index.superset) return 0;
  let n = 2;
  const walk = (key, path) => {
    for (const c of kidsOf(index, key)) {
      if (n >= cap) return;
      n += 1;
      if (!path.includes(c)) walk(c, [...path, c]);
    }
  };
  const sk = keyOf(index.superset);
  if (n < cap) walk(sk, [sk]);
  return Math.min(n, cap);
}

const directKeys = (el) => {
  const seen = [];
  for (const s of el && Array.isArray(el.sets) ? el.sets : []) { const k = keyOf(s); if (k && !seen.includes(k)) seen.push(k); }
  return seen;
};

function tally(index, elementRows) {
  const sk = keyOf(index && index.superset);
  const byKey = (index && index.byKey) || new Map();
  const seenElements = new Set();
  const elements = [];
  for (const el of Array.isArray(elementRows) ? elementRows : []) {
    const k = keyOf(el);
    if (k && seenElements.has(k)) continue;
    if (k) seenElements.add(k);
    elements.push(el);
  }
  const cache = new Map();
  const closureOfKeys = (keys) => {
    const id = [...keys].sort().join(' ');
    if (cache.has(id)) return cache.get(id);
    const out = new Set();
    const queue = keys.filter((k) => byKey.has(k));
    while (queue.length) {
      const k = queue.shift();
      if (out.has(k)) continue;
      out.add(k);
      const row = byKey.get(k);
      for (const h of row && Array.isArray(row.inside) ? row.inside : []) if (byKey.has(keyOf(h)) && !out.has(keyOf(h))) queue.push(keyOf(h));
    }
    cache.set(id, out);
    return out;
  };
  const closureOf = (el) => closureOfKeys(directKeys(el));
  const isNone = (el) => directKeys(el).every((k) => k === sk || !byKey.has(k));
  const totals = new Map();
  const directs = new Map();
  let none = 0;
  for (const el of elements) {
    for (const k of closureOf(el)) totals.set(k, (totals.get(k) || 0) + 1);
    for (const k of directKeys(el)) directs.set(k, (directs.get(k) || 0) + 1);
    if (isNone(el)) none += 1;
  }
  return {
    total: (key) => totals.get(key) || 0,
    direct: (key) => directs.get(key) || 0,
    all: elements.length,
    none,
    closureOf,
    isNone,
  };
}

const SUPERSET = () => ({ kind: 'superset', keys: [] });

function settleSelection(tokens, index) {
  const sk = keyOf(index && index.superset);
  const byKey = (index && index.byKey) || new Map();
  const list = Array.isArray(tokens) ? tokens : [];
  const keys = [];
  for (const t of list) if (t !== 'none' && t !== sk && byKey.has(t) && !keys.includes(t)) keys.push(t);
  if (keys.length) return { kind: 'sets', keys };
  if (list.includes('none')) return { kind: 'none', keys: [] };
  return SUPERSET();
}

function selectAlone(key) {
  return { kind: 'sets', keys: [key] };
}

function toggleSet(selection, key) {
  if (!selection || selection.kind !== 'sets') return selectAlone(key);
  if (selection.keys.includes(key)) {
    const keys = selection.keys.filter((k) => k !== key);
    return keys.length ? { kind: 'sets', keys } : SUPERSET();
  }
  return { kind: 'sets', keys: [...selection.keys, key] };
}

/** Elements A to Z by the name the list shows: a value node's is its value. */
const byShown = (els) => byName(els.map((el) => ({ el, name: el.name || valueText(el), tapestryKey: el.tapestryKey }))).map((r) => r.el);

function matching(elementRows, selection, t) {
  const seen = new Set();
  const rows = (Array.isArray(elementRows) ? elementRows : []).filter((el) => {
    const k = keyOf(el);
    if (k && seen.has(k)) return false;
    if (k) seen.add(k);
    return true;
  });
  const kind = selection ? selection.kind : 'superset';
  if (kind === 'none') return byShown(rows.filter((el) => t.isNone(el)));
  if (kind === 'sets') return byShown(rows.filter((el) => { const c = t.closureOf(el); return selection.keys.every((k) => c.has(k)); }));
  return byShown(rows);
}

function modKey(platform) {
  return /mac|iphone|ipad|ipod/i.test(String(platform || '')) ? '⌘' : 'Ctrl';
}

/** {alt} in CH401 and CH453: "⌥" where modKey is "⌘", else "Alt". */
function altWord(platform) {
  return modKey(platform) === '⌘' ? '⌥' : 'Alt';
}

function alsoInsideLine(names) {
  const list = Array.isArray(names) ? names : [];
  if (!list.length) return null;
  if (list.length === 1) return fill(WORDS.CH403[0], { other: list[0] });
  if (list.length === 2) return fill(WORDS.CH403[1], { other: list[0], second: list[1] });
  return fill(WORDS.CH403[2], { other: list[0], n: list.length - 1 });
}

/** Each builder picks its words and their values once: [template, values], filled as a string or drawn as parts. */
function hintWords(row, t, conceptName) {
  if (row.kind === 'superset') return [WORDS.CH405[2], { t: number(t.all), concept: conceptName }];
  if (row.kind === 'none') return [WORDS.CH405[3], { t: number(t.none) }];
  const d = number(t.direct(row.key));
  const below = row.setsBelow === undefined ? row.hasKids : row.setsBelow;
  return below ? [WORDS.CH405[0], { d, set: row.name, t: number(t.total(row.key)) }] : [WORDS.CH405[1], { d, set: row.name }];
}
const countHint = (row, t, conceptName) => fill(...hintWords(row, t, conceptName));
const countHintParts = (row, t, conceptName) => parts(...hintWords(row, t, conceptName));

/** CH412's third form joins the names with what stands between its first two {set}s. */
const JOIN = () => WORDS.CH412[2].split('{set}')[1];

function listTitle(selection, names, conceptName) {
  if (selection.kind === 'none') return WORDS.CH412[3];
  if (selection.kind !== 'sets') return fill(WORDS.CH412[0], { concept: conceptName });
  return names.length === 1 ? fill(WORDS.CH412[1], { set: names[0] }) : names.join(JOIN());
}

function lineWords(selection, names, conceptName) {
  if (selection.kind === 'none') return [WORDS.CH413[3], { concept: conceptName }];
  if (selection.kind !== 'sets') return null;
  return names.length === 1 ? [WORDS.CH413[1], { set: names[0] }] : [WORDS.CH413[2], {}];
}
const lineCount = (n) => (n === 1 ? WORDS.W6[2] : fill(WORDS.CH413[0], { n: number(n) }));

function listLine(selection, names, conceptName, n) {
  const w = lineWords(selection, names, conceptName);
  return { count: lineCount(n), sentence: w ? fill(...w) : null };
}
function listLineParts(selection, names, conceptName, n) {
  const w = lineWords(selection, names, conceptName);
  return { count: lineCount(n), sentence: w ? parts(...w) : null };
}

/** The superset, and the no-set row of a concept with no elements (total 0), read X107 and X108. */
function emptyWords(selection, names, conceptName, total) {
  if (selection.kind === 'none' && total === 0) return [WORDS.X107, WORDS.X108, { concept: conceptName }];
  if (selection.kind === 'none') return [WORDS.CH415[0], WORDS.CH415[3], { concept: conceptName }];
  if (selection.kind !== 'sets') return [WORDS.X107, WORDS.X108, { concept: conceptName }];
  return names.length === 1 ? [WORDS.CH415[0], WORDS.CH415[1], { set: names[0] }] : [WORDS.CH415[0], WORDS.CH415[2], {}];
}
function emptyLine(selection, names, conceptName, total) {
  const [title, template, values] = emptyWords(selection, names, conceptName, total);
  return { title, sentence: fill(template, values) };
}
function emptyLineParts(selection, names, conceptName, total) {
  const [title, template, values] = emptyWords(selection, names, conceptName, total);
  return { title, sentence: parts(template, values) };
}

// ── Changes by chooser and menu (story concept-sets-workspace #4; ADR concept-sets-workspace/0004) ──────────────────

const own = (o, k) => o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
const mono = (f) => `\`${f}\``;

/**
 * A template filled as runs [{ text, bold, mono }]: its ** and backticks read as marks, then each {slot} filled. A
 * string value goes in as written, bold or mono where its slot is; an array value is runs already and goes in as those
 * runs, each also bold or mono where its slot is. A run joins the one before it when both look the same.
 */
function runsOf(template, values = {}) {
  const runs = [];
  const push = (text, bold, mon) => {
    if (text === '') return;
    const last = runs[runs.length - 1];
    if (last && last.bold === bold && last.mono === mon) last.text += text;
    else runs.push({ text, bold, mono: mon });
  };
  String(template).split('**').forEach((boldPart, bi) => {
    const bold = bi % 2 === 1;
    boldPart.split('`').forEach((codePart, ci) => {
      const code = ci % 2 === 1;
      codePart.split(/(\{[^{}]+\})/).forEach((piece) => {
        const m = /^\{([^{}]+)\}$/.exec(piece);
        if (!m || !own(values, m[1])) { push(piece, bold, code); return; }
        const v = values[m[1]];
        if (Array.isArray(v)) v.forEach((r) => push(String(r.text), bold || !!r.bold, code || !!r.mono));
        else push(String(v), bold, code);
      });
    });
  });
  return runs;
}
/** Fields as runs, each mono, joined as joinAnd joins them: "a", "a and b", "a, b and c". */
function fieldRuns(fields) {
  const out = [];
  fields.forEach((f, i) => {
    if (i) out.push({ text: i === fields.length - 1 ? ' and ' : ', ', bold: false, mono: false });
    out.push({ text: f, bold: false, mono: true });
  });
  return out;
}
/** "a", "a and b", "a, b and c": the words' lists joined by "and". */
const joinAnd = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);
const BARE_FIELDS = ['name', 'slug'];
/** The name the index holds for a set's key, else null. */
const setName = (index, key) => nameOf(index && index.byKey ? index.byKey.get(key) : null);
/** A name as a sentence says it: X84 for none, since explorerWords.fill throws on a null. */
const inWords = (name) => name || WORDS.X84;
/** Decision 7: a membership's key in the workspace's `gone` map, for its take-out or its move. */
const goneKey = (element, setKey, what) => `${keyOf(element)}:${setKey}:${what}`;
const isWriter = (ctx) => !!(ctx && ctx.writes && ctx.places && ctx.addRefused !== 'reserved-key');

/**
 * Decision 1: whose set `key` is. { mine: true } for the superset and the concept's own sets; { other } for a set at or
 * below another concept's superset, the nearest found up its holders (by name at each step, cycle-safe); {} otherwise,
 * and while list-set-links is still reading (no places).
 */
function setOwner(index, places, key) {
  if (!places || !index || !key) return {};
  if (key === keyOf(index.superset)) return { mine: true };
  if (places[key] && places[key].mine) return { mine: true };
  const byKey = index.byKey || new Map();
  const others = index.others || new Map();
  const seen = new Set();
  let level = [key];
  while (level.length) {
    const found = byName(level.filter((k) => others.has(k)).map((k) => ({ tapestryKey: k, name: setName(index, k) })));
    if (found.length) {
      const o = others.get(found[0].tapestryKey);
      return { other: { tapestryKey: o.tapestryKey, name: o.name } };
    }
    for (const k of level) seen.add(k);
    const next = [];
    for (const k of level) {
      const row = byKey.get(k);
      for (const h of row && Array.isArray(row.inside) ? row.inside : []) {
        const hk = keyOf(h);
        if (hk && byKey.has(hk) && !seen.has(hk) && !next.includes(hk)) next.push(hk);
      }
    }
    level = next;
  }
  return {};
}

/** Whether `key` is one of the concept's own sets (not the superset): what a take-out or a move works on. */
const ownSet = (ctx, key) => !!(ctx.places && ctx.places[key] && ctx.places[key].mine);

/** Decision 1: the concept's own sets that don't hold the element directly, A to Z. Never the superset or another concept's. */
function addChoices(element, index, places) {
  if (!places || !index) return [];
  const direct = directKeys(element);
  const rows = [];
  for (const [k, p] of Object.entries(places)) {
    if (!p || !p.mine || direct.includes(k) || !index.byKey.has(k)) continue;
    rows.push({ tapestryKey: k, name: setName(index, k) });
  }
  return byName(rows).map((r) => ({ tapestryKey: r.tapestryKey, name: r.name }));
}

// CH450's forms, by reason (Decision 8).
const TAKE_HINT = { 'firmware-membership': 0, 'author-claim': 1, 'last-concept': 2 };
const MOVE_HINT = { 'firmware-membership': 0, 'author-claim': 1, 'properties-set': 3 };
const OTHER_HINT = 4;
const ANY_TAKE_HINT = 5;
const ANY_MOVE_HINT = 6;

/** The selection holds `key` alone. */
const selectedAlone = (selection, key) => !!(selection && selection.kind === 'sets' && selection.keys.length === 1 && selection.keys[0] === key);

/** Decisions 1, 7 and 8: what a tag shows, and the CH450 templates of its hint with their values. */
function tagFacts(element, set, ctx) {
  const key = keyOf(set);
  if (!isWriter(ctx) || !key) return { takeOut: false, hints: [], values: null };
  const values = { name: inWords(nameOf(element)), set: inWords(nameOf(set) || setName(ctx.index, key)) };
  const owner = setOwner(ctx.index, ctx.places, key);
  if (owner.other) return { takeOut: false, hints: [WORDS.CH450[OTHER_HINT]], values: { ...values, other: inWords(owner.other.name) } };
  if (!ownSet(ctx, key)) return { takeOut: false, hints: [], values };
  const gone = ctx.gone || new Map();
  const takeCode = set.removeRefused || gone.get(goneKey(element, key, 'take-out')) || null;
  const moveCode = set.moveRefused || gone.get(goneKey(element, key, 'move')) || null;
  const hints = [];
  const take = takeCode ? (own(TAKE_HINT, takeCode) ? TAKE_HINT[takeCode] : ANY_TAKE_HINT) : null;
  if (take !== null) hints.push(WORDS.CH450[take]);
  if (moveCode && selectedAlone(ctx.selection, key) && moveCode !== takeCode) {
    const move = own(MOVE_HINT, moveCode) ? MOVE_HINT[moveCode] : ANY_MOVE_HINT;
    if (move !== take) hints.push(WORDS.CH450[move]);
  }
  return { takeOut: !takeCode, hints, values };
}

/**
 * Decisions 1 and 8: a tag's × and its hint. takeOut on the concept's own sets, for a writer, with no take-out lock and
 * no take-out gone; hint CH450's sentences, joined by a space, the words' bold marks as written, or null.
 */
function tagControls(element, set, ctx) {
  const f = tagFacts(element, set, ctx);
  return { takeOut: f.takeOut, hint: f.hints.length ? f.hints.map((t) => fill(t, f.values)).join(' ') : null };
}

/** Decision 8: the same hint as parts, [{ text, bold }], for the page to draw; [] with no hint. */
function tagHintParts(element, set, ctx) {
  const f = tagFacts(element, set, ctx);
  const out = [];
  f.hints.forEach((t, i) => {
    if (i) out.push({ text: ' ', bold: false });
    out.push(...parts(t, f.values));
  });
  return out;
}

/**
 * The membership a move would take the element out of: the one selected set, or the superset for its row and the no-set
 * row, when that set holds the element directly; else null. → { key, name, superset, mine, code }: name as a sentence
 * says it; mine for the superset and the concept's own sets; code, what refuses a move out of it (its moveRefused, or a
 * code in `gone`), or null.
 */
function moveSource(element, selection, ctx) {
  const superset = keyOf(ctx.index && ctx.index.superset);
  let key = null;
  if (selection && selection.kind === 'sets' && selection.keys.length === 1) [key] = selection.keys;
  else if (selection && (selection.kind === 'superset' || selection.kind === 'none')) key = superset;
  const m = key ? (element && Array.isArray(element.sets) ? element.sets : []).find((s) => keyOf(s) === key) : null;
  if (!m) return null;
  const gone = ctx.gone || new Map();
  return {
    key,
    name: inWords(nameOf(m) || setName(ctx.index, key)),
    superset: key === superset,
    mine: key === superset || ownSet(ctx, key),
    code: m.moveRefused || gone.get(goneKey(element, key, 'move')) || null,
  };
}

/**
 * Decision 1: a row's add and move. add while the reader writes, addRefused is null and an own set lacks the element.
 * move out of moveSource's set, while that set is the concept's and nothing refuses the move.
 */
function rowControls(element, selection, ctx) {
  if (!isWriter(ctx)) return { add: false, move: null };
  const add = ctx.addRefused === null && addChoices(element, ctx.index, ctx.places).length > 0;
  const from = moveSource(element, selection, ctx);
  if (!from || !from.mine || from.code) return { add, move: null };
  return { add, move: { from: from.key, label: from.superset ? WORDS.CH421[1] : fill(WORDS.CH421[0], { set: from.name }) } };
}

/**
 * Decision 5: the move card's rows from list-element-moves' answer, for this concept's entry for `from`: the superset
 * first, then A to Z, less `from`. refused: the node's refusal, the entry's, or not-in-from when the answer has no entry
 * for `from` (another change came first).
 */
function moveChoices(data, conceptKey, from) {
  if (!data || typeof data !== 'object') return { refused: 'not-in-from', rows: [] };
  if (data.refused) return { refused: data.refused, rows: [] };
  const entry = (Array.isArray(data.concepts) ? data.concepts : []).find((c) => c && c.concept === conceptKey);
  const move = entry && Array.isArray(entry.moves) ? entry.moves.find((m) => m && m.from === from) : null;
  if (!move) return { refused: 'not-in-from', rows: [] };
  if (move.refused) return { refused: move.refused, rows: [] };
  const to = (Array.isArray(move.to) ? move.to : []).filter((t) => keyOf(t) && t.tapestryKey !== from)
    .map((t) => ({ tapestryKey: t.tapestryKey, name: nameOf(t), superset: t.superset === true }));
  return { refused: null, rows: [...to.filter((t) => t.superset), ...byName(to.filter((t) => !t.superset))] };
}

/**
 * Decision 5: what the × does after its dry run. send: one link, from the tag's set, and no concept left; confirm: the
 * card; already: already-removed. The plan keeps the dry run's links, left and sections, and the tag's set and concept.
 */
function takeOutPlan(data, { set, concept } = {}) {
  const d = data && typeof data === 'object' ? data : {};
  const links = Array.isArray(d.links) ? d.links : [];
  const left = Array.isArray(d.left) ? d.left : [];
  const sections = Array.isArray(d.sections) ? d.sections : [];
  const base = { set, concept, links, left, sections };
  if (d.outcome === 'already-removed') return { step: 'already', ...base };
  const send = links.length === 1 && links[0].from === set && !left.length;
  return { step: send ? 'send' : 'confirm', ...base };
}

/** The other sets a take-out's links come from, by name, A to Z; `isTag` tells the tag's own set. */
function otherSetNames(links, index, isTag) {
  const keys = [];
  for (const l of links) if (l && typeof l.from === 'string' && !isTag(l.from) && !keys.includes(l.from)) keys.push(l.from);
  return byName(keys.map((k) => ({ tapestryKey: k, name: setName(index, k) }))).map((r) => r.name || r.tapestryKey);
}

const CARD_ROWS = 10;

/** Decision 6: the card's list, CH427's rows as runs: the other sets it leaves, A to Z, then the concept; past 10, CH57. */
function takeOutRows(plan, index, conceptName) {
  const rows = [
    ...otherSetNames(plan.links || [], index, (k) => k === plan.set).map((n) => runsOf('{name}', { name: n })),
    ...(plan.left || []).map(() => runsOf(WORDS.CH427[2], { concept: conceptName })),
  ];
  if (rows.length <= CARD_ROWS) return rows;
  return [...rows.slice(0, CARD_ROWS), runsOf(WORDS.CH57, { n: rows.length - CARD_ROWS })];
}

/** The fields of this concept's section besides its name and slug, as written; [] for none. */
function valueFields(sections, conceptKey) {
  const sec = (Array.isArray(sections) ? sections : []).find((s) => s && s.concept === conceptKey);
  return sec && Array.isArray(sec.fields) ? sec.fields.filter((f) => !BARE_FIELDS.includes(f)).map(String) : [];
}

/** Decision 6: CH428 as runs for this concept's section, its one-field form for one field, or null; each field mono. */
function valuesLine(plan, name, conceptName) {
  const fields = valueFields(plan && plan.sections, plan && plan.concept);
  if (!fields.length) return null;
  if (fields.length === 1) return runsOf(WORDS.CH428[1], { name, concept: conceptName, field: fieldRuns(fields) });
  return runsOf(WORDS.CH428[0], { name, concept: conceptName, fields: fieldRuns(fields) });
}

// CH434's note: past three other sets, the first three and "{n} more sets".
const MORE_SETS = '{n} more sets';
const TOAST_SETS = 3;

/**
 * Decision 6: a change's toast. → { template, name, values, runs, see, closeLabel }; the toast reads fill(template,
 * { name, ...values }), and runs are those words with every name as written. see: "See the change" follows;
 * closeLabel: CH240 for an answer that changed nothing, else null. ctx.asked 'move', on an add, says it was a drop that
 * asked for a move with nothing to move out of (CH432).
 */
function changeToast(kind, outcome, ctx) {
  const data = (outcome && outcome.data) || {};
  const name = ctx.name;
  // The fields go in the string as mono marks, and in the runs as runs of their own.
  const said = (template, values, extra) => {
    const runValues = { ...values, name };
    const text = { ...values };
    for (const k of ['field', 'fields']) if (Array.isArray(values[k])) { runValues[k] = fieldRuns(values[k]); text[k] = joinAnd(values[k].map(mono)); }
    return { template, name, values: text, runs: runsOf(template, runValues), ...extra };
  };
  const same = (template, values) => said(template, values, { see: false, closeLabel: fill(WORDS.CH240, { name }) });
  const made = (template, values) => said(template, values, { see: true, closeLabel: null });
  if (kind === 'add') {
    if (data.outcome === 'already-element') return same(WORDS.CH433, { set: ctx.set });
    return made(ctx.asked === 'move' ? WORDS.CH432 : WORDS.CH431, { set: ctx.set });
  }
  if (kind === 'move') return data.outcome === 'already-moved' ? same(WORDS.CH133, { to: ctx.to }) : made(WORDS.CH132, { set: ctx.set, to: ctx.to });
  if (data.outcome === 'already-removed') return same(WORDS.CH435, { set: ctx.set });
  const tagKey = ctx.setKey || data.set || null;
  const isTag = (k) => (tagKey ? k === tagKey : setName(ctx.index, k) === ctx.set);
  const others = otherSetNames(Array.isArray(data.links) ? data.links : [], ctx.index, isTag);
  const values = { set: ctx.set };
  const templates = [];
  if (!others.length) templates.push(WORDS.CH434[0]);
  else {
    const shown = others.length > TOAST_SETS ? [...others.slice(0, TOAST_SETS), fill(MORE_SETS, { n: others.length - TOAST_SETS })] : others;
    templates.push(WORDS.CH434[1]);
    values.sets = joinAnd(shown);
  }
  if (Array.isArray(data.left) && data.left.length) {
    templates.push(WORDS.CH434[2]);
    values.concept = ctx.conceptName;
    const fields = valueFields(data.sections, ctx.conceptKey);
    if (fields.length === 1) { templates.push(WORDS.CH238[1]); values.field = fields; }
    if (fields.length > 1) { templates.push(WORDS.CH238[0]); values.fields = fields; }
  }
  return made(templates.join(' '), values);
}

/** An author's key as CH439 names it: its first 8 characters and "…". */
const authorCut = (a) => (typeof a === 'string' && a ? `${a.slice(0, 8)}…` : null);

/**
 * Decision 7 and Amendment 1: a refused change's panel, by the guide's table "Refused". → { title, titleRuns,
 * sentence, runs, ways, hideControl, reread, lock }; titleRuns and runs are the title and the sentence as runs, every
 * name as written. ways [{ label, way }]: way open (the element's page), other (that concept's Sets tab,
 * with `concept`), add-to (CH446's add), retry or details. lock { cameOn } for firmware's lock, cameOn CH340 when the
 * change went while the page read safety off, else null.
 */
function refusalPanel(kind, outcome, ctx, { dryRun = false } = {}) {
  const name = ctx.name;
  const nv = { name, set: ctx.set };
  const titleWords = kind === 'take-out' ? WORDS.CH436[0] : kind === 'add' ? WORDS.CH436[1] : WORDS.CH134;
  const title = fill(titleWords, nv);
  const titleRuns = runsOf(titleWords, nv);
  // A sentence is its template and values, so the panel has it as a string and as runs with every name as written.
  const panel = ([template, values = {}], ways = [], more = {}) => ({ title, titleRuns, sentence: fill(template, values), runs: runsOf(template, values), ways, hideControl: false, reread: false, lock: null, ...more });
  const open = { label: fill(WORDS.CH36, { name }), way: 'open' };
  const other = () => (outcome.other && typeof outcome.other.name === 'string' ? outcome.other : null);
  const odd = () => panel([WORDS.CH54], [{ label: WORDS.CH53[0], way: 'details' }]);
  const o = outcome || {};
  if (o.kind === 'held') return panel([WORDS.CH47[0], { concept: ctx.conceptName }]);
  if (o.kind === 'unknown') {
    const fallback = 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.';
    return panel([o.message || fallback], [{ label: WORDS.CH53[0], way: 'details' }], { title: 'Outcome unknown', titleRuns: [{ text: 'Outcome unknown', bold: false }], reread: true });
  }
  if (o.kind === 'unreached') {
    if (dryRun) return panel([WORDS.CH509], [{ label: WORDS.X33, way: 'retry' }], { dryRun: true });
    return panel([WORDS.CH52[0]], [{ label: WORDS.CH507, way: 'reload' }], { title: WORDS.CH506, titleRuns: [{ text: WORDS.CH506, bold: false }], dryRun: false });
  }
  if (o.kind === 'fields') {
    const n = Array.isArray(o.problems) ? o.problems.length : 0;
    const sentence = n === 1 ? [WORDS.CH448[1], { ...nv, concept: ctx.conceptName }] : [WORDS.CH448[0], { ...nv, concept: ctx.conceptName, n }];
    return panel(sentence, [open]);
  }
  if (o.kind !== 'refused') return odd();
  switch (o.code) {
    case 'last-concept': return panel([WORDS.CH437, nv], [open]);
    case 'other-concept': {
      const c = other();
      const via = o.via && typeof o.via.name === 'string' ? o.via.name : null;
      if (!c || !via) return odd();
      return panel([WORDS.CH438, { ...nv, other: c.name, start: via }], [{ label: fill(WORDS.CH406[1], { other: c.name }), way: 'other', concept: c }]);
    }
    case 'author-claim': return panel([WORDS.CH439, { ...nv, author: authorCut(o.author) || authorCut(ctx.author) || '' }], [], { hideControl: true });
    case 'firmware-membership': {
      // The safety module owns the lock line's words; its follow-on's first part is the sentence for a change sent while
      // the page read safety off.
      const cameOn = o.lock && o.lock.sentOff ? lockFollow({ sentOff: true }, WORDS)[0].text : null;
      return panel([kind === 'move' ? WORDS.CH441 : WORDS.CH440, nv], [], { hideControl: true, lock: { cameOn } });
    }
    case 'not-in-from': return panel([WORDS.CH442, nv], [], { reread: true });
    case 'same-set': return panel([WORDS.CH443, nv]);
    case 'leaves-concept':
    case 'joins-concept': {
      const c = other();
      if (!c || !ctx.to) return odd();
      const t = o.code === 'leaves-concept' ? WORDS.CH444 : WORDS.CH445;
      return panel([t, { ...nv, to: ctx.to, other: c.name }], [{ label: fill(WORDS.CH446, { name, to: ctx.to }), way: 'add-to' }]);
    }
    case 'properties-set': {
      const c = other();
      const set = o.input === 'to' ? ctx.to : ctx.set;
      if (!c || !set) return odd();
      return panel([WORDS.CH447, { set, concept: c.name }]);
    }
    case 'no-schema': return panel([WORDS.CH449, { name, concept: ctx.conceptName }]);
    default: return odd();
  }
}

/**
 * Decision 8: the lock line's facts over the whole result. firmware: the tags of the concept's own sets whose
 * removeRefused is firmware's; anyLocked: a tag shows no × and says why. Nothing under reserved-key (CH452 says why).
 */
function lockLine(result, ctx) {
  if (!isWriter(ctx)) return { firmware: 0, anyLocked: false };
  let firmware = 0;
  let anyLocked = false;
  for (const el of Array.isArray(result) ? result : []) {
    for (const s of el && Array.isArray(el.sets) ? el.sets : []) {
      const k = keyOf(s);
      if (!k || k === keyOf(ctx.index && ctx.index.superset)) continue;
      if (ownSet(ctx, k) && s.removeRefused === 'firmware-membership') firmware += 1;
      if (!anyLocked) { const t = tagControls(el, s, ctx); if (!t.takeOut && t.hint) anyLocked = true; }
    }
  }
  return { firmware, anyLocked };
}

const NO_ADD = { 'reserved-key': 0, 'made-elsewhere': 1, 'no-superset': 2 };

/** Decision 1: CH452 by the reason every add is refused, or null. */
function noAddLine(addRefused, conceptName) {
  return own(NO_ADD, addRefused) ? fill(WORDS.CH452[NO_ADD[addRefused]], { concept: conceptName }) : null;
}

/** Decision 4: CH422, the line under the row while its change goes. */
function changingLine(kind, { name, set, to } = {}) {
  if (kind === 'add') return fill(WORDS.CH422[0], { name, set });
  if (kind === 'move') return fill(WORDS.CH422[1], { name, to });
  return fill(WORDS.CH422[2], { name, set });
}

/** Decision 9: where focus goes after a change: the control, else the row's name, else the list's title. */
function focusAfter({ control, row } = {}) {
  return control ? 'control' : row ? 'name' : 'title';
}

// ── Changes by drag and drop (story concept-sets-workspace #5; ADR concept-sets-workspace/0005) ─────────────────────

/** Decision 1: whether an element's row can be dragged: where its choosers offer an add or a move. */
function canDrag(element, selection, ctx) {
  const { add, move } = rowControls(element, selection, ctx);
  return add || move !== null;
}

/**
 * Decision 3: what one drag of `element` can do, the selection and the read of where it can move being what they are.
 * → { name, from, mode, reason, adds, moves, read, superset, alt }:
 *   from      the set a move would leave, { key, name }, or null
 *   mode      what {alt} means: add (nothing to move it out of), move, or locked (that membership refuses a move)
 *   reason    for locked, why: CH450's sentence for the lock, as the set's tag says it, as parts
 *   adds      a Set of the keys a drop without {alt} adds to
 *   moves     a Set of the keys a drop with {alt} moves to, while mode is move: the superset and the concept's own sets
 *             but `from`, and once the read is in only those the graph lists
 *   read      for move: reading, in or failed. An answer that no longer has the membership (another change came first)
 *             counts as failed: the drop's own answer says more
 *   superset  the superset's key; alt, {alt}'s word
 */
function dragFacts(element, selection, ctx, read) {
  const name = inWords(nameOf(element));
  const superset = keyOf(ctx.index && ctx.index.superset);
  const from = moveSource(element, selection, ctx);
  const facts = {
    name,
    from: from ? { key: from.key, name: from.name } : null,
    mode: 'add',
    reason: null,
    adds: new Set(ctx.addRefused === null ? addChoices(element, ctx.index, ctx.places).map(keyOf) : []),
    moves: new Set(),
    read: null,
    superset,
    alt: ctx.alt,
  };
  if (!from) return facts;

  let { code } = from;
  let state = read ? read.state : 'reading';
  let listed = null;
  if (from.mine && !code && state === 'in') {
    const { refused, rows } = moveChoices(read.data, ctx.conceptKey, from.key);
    if (refused === 'not-in-from') state = 'failed';
    else if (refused) code = refused;
    else listed = new Set(rows.map(keyOf));
  }
  if (!from.mine || code) {
    const { other } = from.mine ? {} : setOwner(ctx.index, ctx.places, from.key);
    const hint = other ? OTHER_HINT : own(MOVE_HINT, code) ? MOVE_HINT[code] : ANY_MOVE_HINT;
    return { ...facts, mode: 'locked', reason: parts(WORDS.CH450[hint], { name, set: from.name, other: other ? inWords(other.name) : null }) };
  }
  const targets = [superset, ...Object.keys(ctx.places || {}).filter((k) => ownSet(ctx, k))];
  return { ...facts, mode: 'move', moves: new Set(targets.filter((k) => k !== from.key && (!listed || listed.has(k)))), read: state };
}

/**
 * Decision 3: what a drop on a row of the tree does: 'add'; 'move'; 'add-not-moved', an add where {alt} asked for a move
 * and there is nothing to move the element out of; or null, no drop.
 */
function dropKind(facts, row, alt) {
  if (row.kind === 'none') return null;
  if (alt && facts.mode === 'move') return facts.moves.has(row.key) ? 'move' : null;
  if (alt && facts.mode === 'locked') return null;
  if (row.kind !== 'set' || !facts.adds.has(row.key)) return null;
  return alt ? 'add-not-moved' : 'add';
}

/** Decision 3: whether a row shows that it takes no drop. A selected row keeps its text, on its tint. */
function dragMuted(facts, row, alt, selected) {
  return !selected && dropKind(facts, row, alt) === null;
}

// CH453's forms, by what they say.
const DROP_ADDS = 0;
const DROP_MOVES = 1;
const DROP_ADDS_NOT_MOVES = 2;
const HOLD_TO_MOVE_UP = 3;
const MOVE_NOT_CHECKED = 4;
const MUTED_TAKE_NONE = 5;
const SET_AND_MUTED_TAKE_NONE = 6;

/** CH453's forms named, filled for this drag, as parts with a space between two. */
function dragWords(facts, ...forms) {
  const values = { name: facts.name, set: facts.from ? facts.from.name : null, alt: facts.alt };
  return forms.flatMap((form, i) => [...(i ? [{ text: ' ', bold: false }] : []), ...parts(WORDS.CH453[form], values)]);
}
const lockedWords = (facts) => [...facts.reason, { text: ' ', bold: false }, ...dragWords(facts, SET_AND_MUTED_TAKE_NONE)];
const checkingWords = (facts) => parts(WORDS.CH424[0], { name: facts.name });

/** Decision 3: what the drag line reads, as parts, by {alt} and whether the pointer is over the superset's row. */
function dragLine(facts, alt, overSuperset) {
  if (!alt) {
    return overSuperset && facts.mode === 'move' && facts.moves.has(facts.superset) ? dragWords(facts, HOLD_TO_MOVE_UP) : dragWords(facts, DROP_ADDS, MUTED_TAKE_NONE);
  }
  if (facts.mode === 'add') return dragWords(facts, DROP_ADDS_NOT_MOVES, MUTED_TAKE_NONE);
  if (facts.mode === 'locked') return lockedWords(facts);
  if (facts.read === 'reading') return checkingWords(facts);
  return facts.read === 'failed' ? dragWords(facts, MOVE_NOT_CHECKED) : dragWords(facts, DROP_MOVES, SET_AND_MUTED_TAKE_NONE);
}

/**
 * Decision 4: every line this drag can show, so the line's block can be as high as the tallest from the start. A drag
 * that could move has all of its lines before, during and after the read, so none leaves as the read comes in. When
 * facts.mode changes during the drag, the lines change with it, and the block may grow or shrink (Amendment 1).
 */
function dragLines(facts) {
  const adds = dragWords(facts, DROP_ADDS, MUTED_TAKE_NONE);
  if (facts.mode === 'add') return [adds, dragWords(facts, DROP_ADDS_NOT_MOVES, MUTED_TAKE_NONE)];
  if (facts.mode === 'locked') return [adds, lockedWords(facts)];
  return [
    adds,
    ...(facts.from.key === facts.superset ? [] : [dragWords(facts, HOLD_TO_MOVE_UP)]),
    checkingWords(facts),
    dragWords(facts, MOVE_NOT_CHECKED),
    dragWords(facts, DROP_MOVES, SET_AND_MUTED_TAKE_NONE),
  ];
}

/**
 * Decision 2: whether {alt} is held, from a drag event. Safari's altKey keeps the value it had as the drag began (WebKit
 * bug 202418, https://bugs.webkit.org/show_bug.cgi?id=202418), but the key narrows what the drag allows to a copy there.
 */
function altHeld(event, vendor) {
  return /^Apple/.test(String(vendor || '')) ? event.dataTransfer.effectAllowed === 'copy' : event.altKey === true;
}

// Within EDGE px of a box's top or bottom a drag scrolls it, STEP px an event.
const EDGE = 20;
const STEP = 12;
/** Decision 4: how far to scroll a box from `top` to `bottom` with the pointer at y: up under 0, down over 0, else 0. */
function edgeStep(y, top, bottom) {
  if (y < top || y > bottom) return 0;
  if (y - top < EDGE) return -STEP;
  return bottom - y < EDGE ? STEP : 0;
}

module.exports = {
  indexSets, outlineRows, outlineSize, tally, settleSelection, selectAlone, toggleSet, matching, modKey, altWord,
  alsoInsideLine, countHint, countHintParts, listTitle, listLine, listLineParts, emptyLine, emptyLineParts,
  setOwner, tagControls, tagHintParts, rowControls, addChoices, moveChoices, takeOutPlan, takeOutRows, valuesLine, runsOf,
  changeToast, refusalPanel, lockLine, noAddLine, changingLine, focusAfter, goneKey,
  canDrag, dragFacts, dropKind, dragMuted, dragLine, dragLines, altHeld, edgeStep,
};
