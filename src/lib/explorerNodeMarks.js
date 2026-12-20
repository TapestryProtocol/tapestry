'use strict';
/**
 * The Nodes table's marks (story tapestry-explorer-validation/1; ADR tapestry-explorer-validation/0001 Decision 6 and
 * Amendment 1). Pure: it turns graph check-nodes entries, { node, word, row, built, builtAt, json, checks } in a Map
 * from tapestryKey, into a word's cell, its mark, the counts by mark, the page of a mark choice and the stitched page of
 * the marks sort. A cell reads word for word as the word page, through explorerWord.js's reasonsOf and linesOf.
 *
 * The name order is graph list-nodes' ORDER BY (src/operations/catalog/graph/list-nodes.js, pageOf): the rows with a
 * name first, then those with only a worked-out name, then those with neither; inside a group by the shown name
 * lowercased, then as written, then tapestryKey, those three reversed by desc and the groups not.
 */

const { reasonsOf, linesOf } = require('./explorerWord');
const { markRank } = require('./explorerConcept');
const { PAGE, shownName } = require('./explorerNodes');

const isWord = (entry) => Boolean(entry && entry.word === true && entry.row);
const checksOf = (entry) => (isWord(entry) && Array.isArray(entry.checks) ? entry.checks : []);

/** The worst mark over the entry's checks, or null for no entry, a non-word or a word with no check. */
function markOfEntry(entry) {
  const checks = checksOf(entry);
  if (!checks.length) return null;
  if (checks.some((c) => c && c.outcome === 'fails')) return 'fails';
  if (checks.some((c) => c && c.outcome === 'unchecked')) return 'unchecked';
  return 'passes';
}

/** A word's cell: { mark, reasons, lines }, or null (Decision 6). */
function nodeCell(entry, WORDS) {
  const mark = markOfEntry(entry);
  if (!mark) return null;
  if (mark === 'passes') return { mark, reasons: [], lines: [] };
  const checks = entry.checks.filter((c) => c && c.outcome === mark);
  const per = (mark === 'fails' ? checks : checks.slice(0, 1)).map((c) => reasonsOf(c, entry, WORDS));
  return { mark, reasons: per.flat(), lines: per.flatMap((reasons) => linesOf(reasons)) };
}

/** How many entries carry each mark. */
function markCountsOf(entries) {
  const out = { passes: 0, fails: 0, unchecked: 0 };
  for (const entry of entries ? entries.values() : []) {
    const mark = markOfEntry(entry);
    if (mark) out[mark] += 1;
  }
  return out;
}

const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const text = (v) => (typeof v === 'string' && v !== '' ? v : null);

/** list-nodes' name keys for a row: the group, the shown name lowercased, then as written, then the key. */
function nameKeys(row) {
  const name = text(row.name);
  const worked = name === null ? text(row.workedOutName) : null;
  const shown = name !== null ? name : worked !== null ? worked : '';
  return { grp: name !== null ? 0 : worked !== null ? 1 : 2, k1: shown.toLowerCase(), k2: shown, key: String(row.tapestryKey || '') };
}
function byName(dir) {
  const d = dir === 'desc' ? -1 : 1;
  return (a, b) => {
    const x = nameKeys(a);
    const y = nameKeys(b);
    return (x.grp - y.grp) || d * (byCode(x.k1, y.k1) || byCode(x.k2, y.k2) || byCode(x.key, y.key));
  };
}
const labelCell = (row) => (row.labels || []).filter((l) => l !== 'TapestryNode').join(' ');
function byLabels(dir) {
  const d = dir === 'desc' ? -1 : 1;
  const names = byName('asc');
  return (a, b) => {
    const x = labelCell(a);
    const y = labelCell(b);
    return d * (byCode(x.toLowerCase(), y.toLowerCase()) || byCode(x, y)) || names(a, b);
  };
}

/** Does the row carry any asked label (none asked: every row)? */
function carries(row, labels) {
  const asked = Array.isArray(labels) ? labels : [];
  return asked.length === 0 || (row.labels || []).some((l) => asked.includes(l));
}
/** Does the row's shown name hold the filter, without case? A row with no shown name matches only ''. */
function holds(row, filter) {
  const f = typeof filter === 'string' ? filter : '';
  if (f === '') return true;
  const shown = shownName(row);
  return shown !== null && shown.toLowerCase().includes(f.toLowerCase());
}

/** The words carrying the view's labels: every word entry, any mark or none. */
const labelledWords = (entries, view) => [...(entries ? entries.values() : [])].filter((e) => isWord(e) && carries(e.row, view.labels));

/** The page start of an offset, the last page when it is at or past matched (offset 0 when matched is 0). */
function pageStart(offset, matched) {
  if (matched === 0) return 0;
  return offset >= matched ? PAGE * Math.floor((matched - 1) / PAGE) : offset;
}
const offsetOf = (view) => (Math.max(1, Number(view.page) || 1) - 1) * PAGE;

/** One page of a mark choice: { rows, total, matched, offset } (Decision 6, Amendment 1 point 6). */
function markPage(entries, view, all) {
  const labelled = labelledWords(entries, view);
  const total = typeof all === 'number' ? all : labelled.length;
  const kept = labelled.filter((e) => markOfEntry(e) === view.choice && holds(e.row, view.filter)).map((e) => e.row);
  const order = view.sort === 'labels' ? byLabels(view.dir) : byName(view.sort === 'marks' ? 'asc' : view.dir);
  kept.sort(order);
  const offset = pageStart(offsetOf(view), kept.length);
  return { rows: kept.slice(offset, offset + PAGE), total, matched: kept.length, offset };
}

/**
 * The marks sort under "All": every word by mark, then the rows of list-nodes' words=false read (Decision 6,
 * Amendment 1 point 3). { words, tail, paged }: tail is the read to send, paged null until the right tail is in.
 */
function stitchPage(view, entries, tailAnswer) {
  const labelled = labelledWords(entries, view);
  const names = byName('asc');
  const d = view.dir === 'desc' ? -1 : 1;
  const rank = (e) => markRank(markOfEntry(e));
  const words = labelled.filter((e) => holds(e.row, view.filter)).sort((a, b) => {
    const x = rank(a);
    const y = rank(b);
    if ((x === null) !== (y === null)) return x === null ? 1 : -1;
    return (x === null ? 0 : d * (x - y)) || names(a.row, b.row);
  }).map((e) => e.row);
  const W = words.length;
  const Wt = labelled.length;
  const counted = Boolean(tailAnswer && tailAnswer.listed !== false && typeof tailAnswer.total === 'number' && typeof tailAnswer.matched === 'number');
  let o = offsetOf(view);
  if (tailAnswer) {
    const T = counted ? tailAnswer.matched : 0;
    if (o >= W + T && o > 0) o = W + T > 0 ? PAGE * Math.floor((W + T - 1) / PAGE) : 0;
  }
  const k = Math.max(0, Math.min(PAGE, W - o));
  const tail = { offset: Math.max(0, o - W), limit: Math.max(1, PAGE - k) };
  let paged = null;
  if (tailAnswer && !(tailAnswer.offset !== tail.offset && counted && tailAnswer.matched > 0)) {
    const rest = counted ? (tailAnswer.nodes || []).slice(0, PAGE - k) : [];
    paged = {
      rows: [...words.slice(o, o + k), ...rest],
      total: Wt + (counted ? tailAnswer.total : 0),
      matched: W + (counted ? tailAnswer.matched : 0),
      offset: o,
    };
  }
  return { words, tail, paged };
}

module.exports = { nodeCell, markOfEntry, markCountsOf, markPage, stitchPage };
