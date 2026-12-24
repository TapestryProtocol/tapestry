'use strict';
/**
 * A concept's tab "Health Audit" as marks, words and links (story concept-health-audit #1; ADR concept-health-audit/0001
 * Decisions 4 to 6, Amendments 1 and 2). graph check-concept answers the checks; this module turns its answer into what the tab
 * draws.
 *
 *   healthOf(answer, WORDS)  { verdict, more, rows }: verdict, the answer at the top, { mark, line }; more, the line under
 *                            it, how many checks aren't built; rows, six, each { id, label, mark, entries }, mark its
 *                            check's outcome or null for a check not built. An entry is { schema, lines, details, links }:
 *     schema                 { tapestryKey, name }, the JSON Schema node the entry is about when the concept has more than
 *                            one, else null. With more than one, an entry that says so stands first, about none of them
 *     lines                  its sentences, in order, each as explorerReduction.js's parts { text, mono }, with bold: true on
 *                            a part in bold
 *     details                what "Show details" lists, each { line, node }: node the tapestryKey it links to, or null
 *     links                  where to go, each { words, tab } for a tab of this concept or { words, stored } for the "Stored
 *                            JSON" of the node keyed `stored`
 *
 * A fault that no page can mend says so (HA21), and links to where it shows (Decision 5's table).
 *
 * Pure CJS; WORDS comes in. It changes nothing in the answer. Imported by the browser through the
 * `@tapestry/explorerConceptHealth` alias in ui/vite.config.js.
 */

const { ROLE_WORDS } = require('./explorerConcept');
const { lineOf, treeReasons } = require('./explorerReduction');

/** The checks that aren't built yet, after the three that are. */
const LATER = ['validation', 'uniqueness', 'reduction'];

const count = (n) => Number(n).toLocaleString('en-US');
const entry = (lines, { schema = null, details = [], links = [] } = {}) => ({ schema, lines, details, links });

/** A template's words as parts, what stands between two ** in bold. */
function boldLineOf(template, fills) {
  return String(template).split('**').flatMap((piece, i) => lineOf(piece, fills).map((part) => (i % 2 ? { ...part, bold: true } : part)));
}

function verdictOf({ outcome, notPassing: n, total: m }, WORDS) {
  if (outcome === 'passes') return { mark: outcome, line: lineOf(WORDS.HA12[0], { m }) };
  return { mark: outcome, line: n === 1 ? lineOf(WORDS.HA12[2], { m }) : lineOf(WORDS.HA12[1], { n, m }) };
}

function coreEntry({ outcome, missing, expected }, WORDS) {
  // `expected` is said for a concept from a firmware v2 file alone, which has fewer.
  if (outcome === 'passes') return entry([expected ? lineOf(WORDS.HA16[3], { m: expected }) : lineOf(WORDS.HA16[0])]);
  const roles = Object.keys(ROLE_WORDS).length;
  return entry([
    lineOf(WORDS.HA16[1], { n: roles - missing.length }),
    ...missing.map((role) => lineOf(WORDS.HA16[2], { role: ROLE_WORDS[role] })),
    lineOf(WORDS.HA21),
  ], { links: [{ words: WORDS.HA23[0], tab: 'core' }] });
}

function orphansEntry({ outcome, judged, count: n, nodes, wordAlone }, WORDS) {
  const m = count(judged);
  const alone = wordAlone ? [boldLineOf(wordAlone === 1 ? WORDS.HA18[1] : WORDS.HA18[0], { n: count(wordAlone) })] : [];
  if (outcome === 'passes') return entry([lineOf(WORDS.HA17[0], { m }), ...alone]);
  return entry([
    n === 1 ? lineOf(WORDS.HA17[2], { m }) : lineOf(WORDS.HA17[1], { n: count(n), m }),
    ...(n > nodes.length ? [lineOf(WORDS.HA24, { m: count(nodes.length) })] : []),
    lineOf(WORDS.HA21),
    ...alone,
  ], { details: nodes.map((node) => ({ line: lineOf('{name}', { name: node.name || WORDS.X84 }), node: node.tapestryKey })) });
}

/** One JSON Schema's faults, each with its reason and its link, or that it matches; then what its json tag node holds. */
function schemaEntry(e, mends, named, WORDS) {
  const core = { words: WORDS.HA23[0], tab: 'core' };
  const properties = { words: WORDS.HA23[1], tab: 'properties' };
  const stored = { words: WORDS.HA23[2], stored: e.tapestryKey };
  const why = treeReasons(e, WORDS);
  const match = e.propertyTreeMatch;
  // A row that an earlier one stops adds nothing: the earlier one's fault is said.
  const own = (row) => row.outcome !== 'passes' && row.cause !== 'blocked';
  const faults = [
    own(e.tapestryJson) && [why.tapestryJson, stored],
    own(e.usable) && [why.usable, stored],
    own(e.propertyTree) && [why.propertyTree, core],
    own(match) && [why.propertyTreeMatch, match.cause === 'no-section' ? stored : properties],
  ].filter(Boolean);
  const lines = faults.length ? faults.map(([line]) => line) : [lineOf(WORDS.HA19[0])];
  // The first change to a property mends fields that differ, where the property operations take one (Amendment 2).
  if (faults.length) lines.push(lineOf(match.cause === 'differs' && mends ? WORDS.HA22 : WORDS.HA21));
  const links = faults.map(([, link]) => link);
  if (e.jsonTag === 'differs') { lines.push(lineOf(WORDS.HA20)); links.push(stored); }
  return entry(lines, {
    schema: named ? { tapestryKey: e.tapestryKey, name: e.name } : null,
    details: why.differences.map((line) => ({ line, node: null })),
    links: [...new Set(links)],
  });
}

function treeEntries({ schemas, changeRefused }, byAssistant, WORDS) {
  if (!schemas.length) return [entry([lineOf(WORDS.HA19[1]), lineOf(WORDS.HA21)], { links: [{ words: WORDS.HA23[0], tab: 'core' }] })];
  const several = schemas.length > 1;
  const each = schemas.map((e) => schemaEntry(e, byAssistant && !changeRefused, several, WORDS));
  // More than one is a fault, whatever each says (ADR graph-health-audit/0001 Decision 3).
  return several ? [entry([lineOf(WORDS.HA25, { n: count(schemas.length) }), lineOf(WORDS.HA21)], { links: [{ words: WORDS.HA23[0], tab: 'core' }] }), ...each] : each;
}

function healthOf(answer, WORDS) {
  const { concept, coreNodes, orphans, propertyTree } = answer;
  const rows = [
    { id: 'coreNodes', mark: coreNodes.outcome, entries: [coreEntry(coreNodes, WORDS)] },
    { id: 'orphans', mark: orphans.outcome, entries: [orphansEntry(orphans, WORDS)] },
    { id: 'propertyTree', mark: propertyTree.outcome, entries: treeEntries(propertyTree, concept.byAssistant, WORDS) },
    ...LATER.map((id) => ({ id, mark: null, entries: [entry([lineOf(WORDS.HA15)])] })),
  ];
  return {
    verdict: verdictOf(answer.answer, WORDS),
    more: lineOf(WORDS.HA13, { k: LATER.length }),
    rows: rows.map((row, i) => ({ ...row, label: WORDS.HA14[i] })),
  };
}

module.exports = { healthOf };
