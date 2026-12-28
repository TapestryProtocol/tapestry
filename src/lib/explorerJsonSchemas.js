'use strict';
/**
 * The whole graph's Health Audit sub-tab "JSON Schemas and Property Trees" as rows and words (story graph-health-audit #1;
 * ADR graph-health-audit/0001 Decisions 4 to 6, Amendment 1). graph check-json-schemas judges; this module turns the
 * concepts it answers, every page of them, into what the tab draws.
 *
 *   auditOf(concepts, WORDS)  { mark, summary, choices, without, rows }: mark, the graph's, fails when a result fails or a
 *                             concept has more than one, else unchecked when one could not be checked, else passes, null
 *                             with no row (ADR graph-health-overview/0001); summary, how many match, as text; choices, the table's
 *                             choice buttons, each { key, template, count } over every row, a kind of problem with no row
 *                             left out; without, the line that names the concepts with no JSON Schema, or null; rows, one
 *                             for each JSON Schema, by concept name without case, a concept with no name last and a
 *                             concept's rows side by side:
 *     key, concept            the tapestryKeys of the JSON Schema node and of its concept
 *     name, firmware, hasSuperset   its concept's
 *     of                      "1 of 2" when the concept has more than one, else null
 *     problem                 whether one of its four results doesn't pass, or its concept has more than one
 *     kind                    its Match, as the choice that keeps it: match, differs, no-section or unchecked
 *     share                   the share of its fields that have a property node, to sort by; null with none to look for,
 *                             or with a property tree too large to count in
 *     schema, primary, match  a cell each, { mark, words, line }: line, why, on match alone
 *     tree                    { words }, null when the property tree is too large to count in
 *   TABLE                     the table's spec, as explorerTable.js reads one
 *
 * Pure CJS; WORDS comes in. It changes nothing in the concepts. Imported by the browser through the
 * `@tapestry/explorerJsonSchemas` alias in ui/vite.config.js.
 */

const { treeReasons } = require('./explorerReduction');

const RESULTS = ['tapestryJson', 'usable', 'propertyTree', 'propertyTreeMatch'];
/** What a row's Match can be, in HA30's order from "Match" on. */
const KINDS = ['match', 'differs', 'no-section', 'unchecked'];

const number = (n) => Number(n).toLocaleString('en-US');
const fill = (template, values) => String(template).replace(/\{(\w+)\}/g, (_, slot) => values[slot]);
const textOf = (line) => line.map((part) => part.text).join('');
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** By name without case, then as written, then by tapestryKey; a concept with no name last. */
function byName(a, b) {
  if (a.name === null || b.name === null) return (a.name === null) - (b.name === null) || byCode(a.tapestryKey, b.tapestryKey);
  return byCode(a.name.toLowerCase(), b.name.toLowerCase()) || byCode(a.name, b.name) || byCode(a.tapestryKey, b.tapestryKey);
}

function schemaCell({ tapestryJson, usable }, WORDS) {
  const [present, none, unusable] = WORDS.HA30;
  if (tapestryJson.cause === 'missing') return { mark: 'fails', words: none, line: null };
  if (tapestryJson.outcome !== 'passes' || usable.outcome !== 'passes') return { mark: 'fails', words: unusable, line: null };
  return { mark: 'passes', words: present, line: null };
}

function primaryCell({ propertyTree }, WORDS) {
  // A concept from a firmware v2 file passes with none.
  if (propertyTree.outcome === 'passes') return { mark: 'passes', words: WORDS.HA30[propertyTree.primaryProperties.length ? 0 : 9], line: null };
  return { mark: 'fails', words: WORDS.HA30[propertyTree.cause === 'several' ? 4 : 3], line: null };
}

function treeWords({ fields }, WORDS) {
  if (!fields) return WORDS.HA32[3];
  if (fields.named === 0) return WORDS.HA32[2];
  if (fields.held === null) return null;
  return fill(WORDS.HA32[fields.named === 1 ? 1 : 0], { h: number(fields.held), f: number(fields.named) });
}

/** null sorts last: nothing to look for, or a property tree too large to count in. */
function shareOf(fields) {
  if (!fields) return null;
  if (fields.named === 0) return 1;
  return fields.held === null ? null : fields.held / fields.named;
}

function kindOf({ outcome, cause }) {
  if (outcome === 'passes') return 'match';
  return outcome === 'fails' ? cause : 'unchecked';
}

/** Why a row's Match is what it is: the fields that differ counted by kind, else the concept's own tab's reason. */
function whyOf(schema, WORDS) {
  const { outcome, cause, blockedBy, differences: d } = schema.propertyTreeMatch;
  if (outcome === 'passes') return null;
  if (cause === 'differs') {
    return [d.schema, d.tree, d.type].map((n, i) => (n ? fill(WORDS.HA33[2 * i + (n === 1 ? 1 : 0)], { n: number(n) }) : null)).filter(Boolean).join(' ');
  }
  // treeReasons words each difference, and this read only counts them.
  const why = treeReasons({ ...schema, propertyTreeMatch: { ...schema.propertyTreeMatch, differences: [] } }, WORDS);
  return textOf(why[cause === 'blocked' ? blockedBy : 'propertyTreeMatch']);
}

function rowsOf(concept, WORDS) {
  const { schemas } = concept;
  const several = schemas.length > 1;
  return schemas.map((s, i) => {
    const kind = kindOf(s.propertyTreeMatch);
    return {
      key: s.tapestryKey,
      concept: concept.tapestryKey,
      name: concept.name,
      of: several ? fill(WORDS.HA31, { i: i + 1, n: schemas.length }) : null,
      firmware: concept.firmware,
      hasSuperset: concept.hasSuperset,
      problem: several || RESULTS.some((r) => s[r].outcome !== 'passes'),
      kind,
      share: shareOf(s.fields),
      schema: schemaCell(s, WORDS),
      primary: primaryCell(s, WORDS),
      tree: { words: treeWords(s, WORDS) },
      match: { mark: s.propertyTreeMatch.outcome, words: WORDS.HA30[5 + KINDS.indexOf(kind)], line: whyOf(s, WORDS) },
    };
  });
}

function withoutLine(concepts, WORDS) {
  if (!concepts.length) return null;
  const names = concepts.map((c) => c.name || WORDS.X84);
  const last = names.pop();
  return fill(WORDS.HA28[names.length ? 0 : 1], { n: number(names.length + 1), names: names.length ? `${names.join(', ')} and ${last}` : last });
}

const keeps = (row, choice) => (choice === 'several' ? row.of !== null : row.kind === choice);

const problemsFirst = (isFine) => ({ kind: 'number', value: (row) => (isFine(row) ? 1 : 0) });
/** Match, worst first. */
const WORST = ['no-section', 'unchecked', 'differs', 'match'];

const TABLE = {
  choices: ['all', ...KINDS, 'several'],
  sorts: ['problem', 'name', 'schema', 'primary', 'tree', 'match'],
  sizes: [25, 50, 100],
  which: { values: ['all', 'firmware', 'not-firmware'], keeps: (row, value) => row.firmware === (value === 'firmware') },
  keeps,
  name: (row) => row.name,
  choice: (row) => row.kind,
  columns: {
    problem: problemsFirst((row) => !row.problem),
    name: { kind: 'text', value: (row) => row.name },
    schema: problemsFirst((row) => row.schema.mark === 'passes'),
    primary: problemsFirst((row) => row.primary.mark === 'passes'),
    tree: { kind: 'number', value: (row) => row.share },
    match: { kind: 'number', value: (row) => WORST.indexOf(row.kind) },
  },
};

function markOf(rows) {
  if (!rows.length) return null;
  const has = (mark) => rows.some((row) => [row.schema, row.primary, row.match].some((cell) => cell.mark === mark));
  if (has('fails') || rows.some((row) => row.of !== null)) return 'fails';
  return has('unchecked') ? 'unchecked' : 'passes';
}

function auditOf(concepts, WORDS) {
  const named = [...concepts].sort(byName);
  const rows = named.flatMap((c) => rowsOf(c, WORDS));
  const count = (choice) => (choice === 'all' ? rows : rows.filter((row) => keeps(row, choice))).length;
  return {
    mark: markOf(rows),
    summary: fill(WORDS.HA26, { n: number(count('match')), m: number(rows.length) }),
    choices: TABLE.choices
      .map((key, i) => ({ key, template: WORDS.HA27[i], count: count(key) }))
      .filter((c) => c.count > 0 || c.key === 'all' || c.key === 'match'),
    without: withoutLine(named.filter((c) => !c.schemas.length), WORDS),
    rows,
  };
}

module.exports = { auditOf, TABLE };
