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
 * Pure CJS that touches no DOM. Imported by the browser through the `@tapestry/explorerSetsWorkspace` alias in
 * ui/vite.config.js.
 */

'use strict';

const { byName } = require('./explorerConcept');
const { WORDS, fill, parts } = require('./explorerWords');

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

function matching(elementRows, selection, t) {
  const seen = new Set();
  const rows = (Array.isArray(elementRows) ? elementRows : []).filter((el) => {
    const k = keyOf(el);
    if (k && seen.has(k)) return false;
    if (k) seen.add(k);
    return true;
  });
  const kind = selection ? selection.kind : 'superset';
  if (kind === 'none') return byName(rows.filter((el) => t.isNone(el)));
  if (kind === 'sets') return byName(rows.filter((el) => { const c = t.closureOf(el); return selection.keys.every((k) => c.has(k)); }));
  return byName(rows);
}

function modKey(platform) {
  return /mac|iphone|ipad|ipod/i.test(String(platform || '')) ? '⌘' : 'Ctrl';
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

module.exports = {
  indexSets, outlineRows, outlineSize, tally, settleSelection, selectAlone, toggleSet, matching, modKey,
  alsoInsideLine, countHint, countHintParts, listTitle, listLine, listLineParts, emptyLine, emptyLineParts,
};
