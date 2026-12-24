/**
 * The Nodes table's own rules (story tapestry-explorer-nodes/1; ADR tapestry-explorer-nodes/0001 Decision 7 and
 * Implementation notes, "Shared logic"). The table reads one page at a time through graph list-nodes, so these
 * functions build its request, its paged state for ExplorerTable, and the words of its cells.
 *
 *   PAGE                 rows on a page: 25
 *   FILTER_PAUSE         the filter's pause, in milliseconds: a filter takes effect this long after its last keystroke
 *   LABELS               the twelve label buttons, { label, meaning }, in the order of the words file's section 6.1;
 *                        each meaning is the same entry of WORDS.B27, held here since this module requires nothing
 *   SPEC                 the table's spec for explorerTable.js's readView, viewParams and withView
 *   requestOf(view)      graph list-nodes' query for a view, as URLSearchParams, one `labels` value a pressed label
 *   pagedOf(answer, view, reading, last)  ExplorerTable's `paged`, or null with no answer. `answer` is the last answer
 *                        shown and `last` the view it was read for; `view` is the view the address names
 *   labelsTail(labels, WORDS)  the total line's tail with labels pressed, cut from X171's text after "{n}"
 *   kindWords(kind, WORDS)     X169's words for a row's kind
 *   shownName(row)             a row's own name, else its worked-out name, a value node's its value, else null
 *   nameCaption(row, WORDS)    X84 for a row with no name of its own that is no value node, else null
 *   labelTags(labels)          a row's labels without TapestryNode, in the order given
 *   conceptsCell(concepts, wordKey)  a word's concepts without the concept word, unless it is the only one (Q3)
 *   settleLabels(view, counts)       the view with each pressed label whose count is 0 dropped
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerNodes` alias in ui/vite.config.js.
 */

'use strict';

const PAGE = 25;
const FILTER_PAUSE = 300;

const LABELS = [
  { label: 'TapestryNode', meaning: 'every node' },
  { label: 'NostrEventTag', meaning: 'tag nodes' },
  { label: 'GraphChange', meaning: 'change entries' },
  { label: 'ListItem', meaning: 'items and elements' },
  { label: 'NostrUser', meaning: 'person nodes' },
  { label: 'NostrEvent', meaning: 'nodes made from a signed record' },
  { label: 'Property', meaning: 'property nodes' },
  { label: 'Set', meaning: 'sets' },
  { label: 'ListHeader', meaning: 'headers' },
  { label: 'Superset', meaning: 'supersets' },
  { label: 'ConceptHeader', meaning: "this instance's concept headers" },
  { label: 'JSONSchema', meaning: 'JSON Schema nodes' },
];

// The marks' choices and sort (ADR tapestry-explorer-validation/0001 Decision 4, "The view"), so the address carries them.
const SPEC = { choices: ['all', 'passes', 'fails', 'unchecked'], sorts: ['name', 'labels', 'marks'], labels: LABELS.map((l) => l.label) };

// X169's order: the words of each kind stand in the words file in this order.
const KINDS = ['word', 'tag-node', 'change-entry', 'person-node', 'placeholder', 'outside', 'atom', 'tapestry-value'];

const text = (v) => typeof v === 'string' && v !== '';
const labelsOf = (view) => (view && Array.isArray(view.labels) ? view.labels : []);
const sameLabels = (a, b) => a.length === b.length && a.every((l, i) => l === b[i]);

// list-nodes knows no marks (ADR tapestry-explorer-validation/0001 Decision 6): the marks sort asks for the name order,
// a view held while every word is checked asks for name A to Z, and words: false leaves every word out. The choice is
// never sent.
function requestOf(view, opts) {
  const { held = false, words = true } = opts || {};
  const q = new URLSearchParams();
  q.set('pov', 'everyone');
  q.set('limit', String(PAGE));
  q.set('offset', String((view.page - 1) * PAGE));
  q.set('sort', held || view.sort === 'marks' ? 'name' : view.sort);
  q.set('dir', held ? 'asc' : view.dir);
  if (view.filter) q.set('filter', view.filter);
  for (const l of labelsOf(view)) q.append('labels', l);
  if (words === false) q.set('words', 'false');
  return q;
}

// The rows asked for, { a, b }, run to the view's page; b stops at the last answer's matched while the filter and the
// labels are those it was read for, so the last page's line names the rows there are. `filter` is the filter of the
// answer on screen, `last`'s, which the foot names while a newer read waits or after it fails (ADR Amendment 2).
function pagedOf(answer, view, reading, last) {
  if (!answer) return null;
  const { total, matched, offset } = answer;
  const a = (view.page - 1) * PAGE + 1;
  let b = view.page * PAGE;
  if (last && view.filter === last.filter && sameLabels(labelsOf(view), labelsOf(last))) b = Math.min(b, matched);
  return {
    total,
    matched,
    page: offset / PAGE + 1,
    pages: Math.max(1, Math.ceil(matched / PAGE)),
    start: matched ? offset + 1 : 0,
    end: matched ? Math.min(offset + PAGE, matched) : 0,
    reading: Boolean(reading),
    asked: { a, b },
    filter: (last || view).filter || '',
  };
}

// One label: the tail with it. Two: X171's tail. More: every label but the last joined with ", ", then X171's "or".
function labelsTail(labels, WORDS) {
  const list = labels || [];
  if (!list.length) return '';
  const x = WORDS.X171;
  const [lead, or, end] = x.slice(x.indexOf('{n}') + '{n}'.length).split('{label}');
  if (list.length === 1) return `${lead}${list[0]}${end}`;
  return `${lead}${list.slice(0, -1).join(', ')}${or}${list[list.length - 1]}${end}`;
}

function kindWords(kind, WORDS) {
  const at = KINDS.indexOf(kind);
  return at < 0 ? '' : WORDS.X169[at];
}

// A value node has no name: its key, which is the value, stands as one (ADR node-reduction-verdict/0002 Decision 8).
const isValue = (row) => row.kind === 'tapestry-value';

function shownName(row) {
  if (text(row.name)) return row.name;
  return text(row.workedOutName) ? row.workedOutName : isValue(row) ? row.tapestryKey : null;
}

function nameCaption(row, WORDS) {
  return text(row.name) || isValue(row) ? null : WORDS.X84;
}

function labelTags(labels) {
  return (labels || []).filter((l) => l !== 'TapestryNode');
}

function conceptsCell(concepts, wordKey) {
  const list = concepts || [];
  if (wordKey === null || wordKey === undefined) return list.slice();
  const others = list.filter((c) => c.tapestryKey !== wordKey);
  return others.length ? others : list.slice();
}

// A graph too large to list at once (Amendment 3): the title and body that stand in the table's place when the answer
// says listed false. X244 when the view it was read for presses no label, else X245; {n} is held, {bound} the bound.
function overOf(answer, asked, WORDS) {
  if (!answer || answer.listed !== false) return null;
  const words = labelsOf(asked).length ? WORDS.X245 : WORDS.X244;
  const figure = (x) => (typeof x === 'number' ? x.toLocaleString('en-US') : String(x));
  const values = { n: figure(answer.held), bound: figure(answer.bound) };
  return { title: words[0], body: String(words[1]).replace(/\{(n|bound)\}/g, (_, k) => values[k]) };
}

// The label button's disabled rule (Decision 7, Amendment 3). `count` is 'pending' while the counts read, null when they
// failed, else a number; `counted` is list-labels' { bound, stored }, or null. A pressed button can always be released.
function labelOff(count, pressed, counted) {
  if (count === 'pending' || count === 0) return true;
  if (count === null) return !pressed;
  return Boolean(counted && counted.stored && count > counted.bound && !pressed);
}

// `counts` is graph list-labels' `labels`, each { label, count }; a label it lacks counts 0. Null counts, or nothing to
// drop, give the same view back.
function settleLabels(view, counts) {
  if (!Array.isArray(counts)) return view;
  const counted = new Set(counts.filter((c) => c && c.count > 0).map((c) => c.label));
  const pressed = labelsOf(view);
  const kept = pressed.filter((l) => counted.has(l));
  return kept.length === pressed.length ? view : { ...view, labels: kept };
}

module.exports = {
  PAGE, FILTER_PAUSE, LABELS, SPEC, requestOf, pagedOf, labelsTail, kindWords, shownName, nameCaption, labelTags,
  conceptsCell, settleLabels, overOf, labelOff,
};
