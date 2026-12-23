'use strict';
/**
 * What graph list-nodes, graph list-words and graph check-nodes share (story tapestry-explorer-validation #1; ADR
 * tapestry-explorer-validation/0001 Decision 5): moved here from list-nodes.js unchanged, so the Nodes table's rows, the
 * words list-words lists and the words check-nodes checks are told and built one way.
 *
 *   KINDS, ROW           list-nodes' six kinds and the answer schema of one of its rows (ADR tapestry-explorer-nodes/0001
 *                        Decision 1), which check-nodes gives each word too
 *   KIND                 the kind CASE of the first four kinds, as a Cypher fragment over `n`: tag-node, change-entry,
 *                        person-node or placeholder (R1's PLACEHOLDER test), else null
 *   kindsOf(read, keys)  the Atoms and the value nodes among `keys` that are no word, by key, for the lists of elements and
 *                        relationships (ADR node-reduction-verdict/0002 Amendment 1, point 7; Amendment 2, point 6)
 *   labelOrder(a, b)     labels A to Z without case, then as written
 *   threadDown()         the class thread from a keyed concept header `h` down to `n`, through the types
 *                        installedFirmware.rel() names, as a MATCH and its WHERE: the pattern _walk.js's conceptsOf
 *                        walks up, so a walk down from the headers and conceptsOf agree on every node (Decision 1)
 *   notWord(kind)        the test that a row is no word: `kind`, the CASE or a name bound to it, is one of the first
 *                        four, or no concept's class thread reaches `n`: the same pattern, in an EXISTS (Decision 3)
 *   descriptionsOf(read, items)  the descriptions step: each row's description tag (DESCRIPTIONS), the first by code
 *                        point, else a header row's description as headersByKey reads it → Map(key → text)
 *   tagDescriptions(rows), headerKeysWithout(items, described), addHeaderDescriptions(described, headers)
 *                        its three parts, for check-nodes, which reads the tags and the headers in statements it sends
 *                        anyway, so it stays within its six
 *   placementFor(read, reached)  the placement graph, read only when some row has two concepts or more; else null
 *   conceptsFor(reached, placed)  B11's order of a row's concepts, most specific first → (key) → [{ tapestryKey, name }]
 *   wordRows(facts, reached, placed, described, pov)  list-nodes' row for each word of `facts` (each a row of
 *                        R.nodeColumns with its `labels`) → Map(key → row)
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const R = require('../../reads');
const { types, conceptsOf, isReachedWord } = require('./_walk');
// B11's order for a word with two concepts or more (ADR tapestry-explorer-read/0005 Decision 1).
const { placementGraph, conceptOrder } = require('./_conceptParts');
const { headersByKey, atomConcepts } = require('./_concepts');
// R1's placeholder test, so the Nodes table and rules check-brain count the same placeholders (ADR
// tapestry-explorer-nodes/0001 Decision 2).
const { PLACEHOLDER } = require('../../brain-rules/r1');

const KINDS = ['tag-node', 'change-entry', 'person-node', 'placeholder', 'word', 'atom', 'tapestry-value', 'outside'];
const HEADER_LABELS = ['ConceptHeader', 'ListHeader'];

/**
 * The kind of a node of none of the first four kinds, from whether it is a word (_walk.js's isReachedWord) and its labels:
 * a node that is no word is an atom or a tapestry-value by the label graph create-atoms gives it, else outside every
 * concept (ADR node-reduction-verdict/0002 Decision 6).
 */
function openKind(isWord, labels) {
  if (isWord) return 'word';
  const its = Array.isArray(labels) ? labels : [];
  return its.includes('Atom') ? 'atom' : its.includes('TapestryValue') ? 'tapestry-value' : 'outside';
}

/** The Atoms and the value nodes among `keys` that are no word → Map(key → kind) (ADR node-reduction-verdict/0002 Amendment 1, point 7). */
async function kindsOf(read, keys) {
  if (!keys.length) return new Map();
  const rows = await read('MATCH (n:TapestryNode) WHERE n.tapestryKey IN $keys AND (n:Atom OR n:TapestryValue) RETURN n.tapestryKey AS key, labels(n) AS labels', { keys });
  const reached = await conceptsOf(read, rows.map((r) => r.key));
  return new Map(rows.filter((r) => !isReachedWord(reached, r.key)).map((r) => [r.key, openKind(false, r.labels)]));
}

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Labels A to Z without case, then as written. */
const labelOrder = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);

/** The first four kinds of Decision 2, told from a node's own facts, as a CASE over `n`; null for any other node. */
const KIND = `CASE WHEN n:NostrEventTag THEN 'tag-node' WHEN n:GraphChange THEN 'change-entry' WHEN n:NostrUser THEN 'person-node'
            WHEN ${PLACEHOLDER} THEN 'placeholder' END`;

/** The class thread from a keyed concept header `h` down to `n`, and the header's test: written once. */
function thread() {
  const T = types();
  // atom and tapestry value make no node a word (ADR node-reduction-verdict/0002 Decision 6). An address is hex and a slug.
  const { atom, value } = atomConcepts();
  return {
    pattern: `(h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->()-[:${T.TERM}]->(n)`,
    header: `(h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL${atom ? ` AND (h.uuid IS NULL OR NOT h.uuid IN ['${atom}', '${value}'])` : ''}`,
  };
}
/** Every `n` some concept's class thread reaches, walked down from the headers (a node reached twice comes twice). */
const threadDown = () => {
  const t = thread();
  return `MATCH ${t.pattern}
     WHERE ${t.header}`;
};
/** A row that is no word: of one of the first four kinds by `kind`, or reached by no concept's class thread. */
const notWord = (kind) => {
  const t = thread();
  return `(${kind} IS NOT NULL OR NOT EXISTS { MATCH ${t.pattern} WHERE ${t.header} })`;
};

/** Each description tag of the rows keyed in $keys. */
const DESCRIPTIONS = `MATCH (n:TapestryNode)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE n.tapestryKey IN $keys AND t.type = 'description'
     RETURN n.tapestryKey AS key, t.value AS value`;

/** Rows of { key, value }, description tags: each key's first text by code point → Map(key → text). */
function tagDescriptions(rows) {
  const described = new Map();
  for (const r of rows) {
    const v = text(r.value);
    if (v !== null && typeof r.key === 'string' && (!described.has(r.key) || v < described.get(r.key))) described.set(r.key, v);
  }
  return described;
}
/** The keys of the header rows of `items` (each with its `labels`) that `described` has no description for. */
const headerKeysWithout = (items, described) => items
  .filter((r) => !described.has(r.tapestryKey) && (r.labels || []).some((l) => HEADER_LABELS.includes(l)))
  .map((r) => r.tapestryKey);
/** Each header's description, as headersByKey reads it, for a key `described` has none for. → described. */
function addHeaderDescriptions(described, headers) {
  for (const h of headers) {
    const v = text(h.description);
    if (v !== null && typeof h.key === 'string' && !described.has(h.key)) described.set(h.key, v);
  }
  return described;
}
/** The descriptions step: the rows' description tags, then headersByKey for the header rows with none. */
async function descriptionsOf(read, items) {
  const keys = items.map((r) => r.tapestryKey);
  if (!keys.length) return new Map();
  const described = tagDescriptions(await read(DESCRIPTIONS, { keys }));
  return addHeaderDescriptions(described, await headersByKey(read, headerKeysWithout(items, described)));
}

/** The placement graph when some row of `reached` (conceptsOf's answer) has two concepts or more, else null. */
async function placementFor(read, reached) {
  return [...reached.values()].some((list) => list.length > 1) ? placementGraph(read) : null;
}
/** B11's order of a row's concepts, from conceptsOf's answer and the placement graph → (key) → [{ tapestryKey, name }]. */
function conceptsFor(reached, placed) {
  return (key) => {
    const list = reached.get(key) || [];
    const byKey = new Map(list.map((c) => [c.tapestryKey, { tapestryKey: c.tapestryKey, name: c.name }]));
    return list.length > 1 ? conceptOrder([...byKey.keys()], placed).map((k) => byKey.get(k)) : [...byKey.values()];
  };
}

/** list-nodes' row for each word of `facts`, field for field → Map(key → row). */
function wordRows(facts, reached, placed, described, pov) {
  const concepts = conceptsFor(reached, placed);
  return new Map(facts.map((f) => [f.tapestryKey, {
    ...R.nodeOf(f, pov.own),
    labels: (Array.isArray(f.labels) ? f.labels : []).filter((l) => typeof l === 'string').sort(labelOrder),
    kind: 'word',
    workedOutName: null,
    concepts: concepts(f.tapestryKey),
    description: described.get(f.tapestryKey) || null,
  }]));
}

const REF = {
  type: 'object',
  required: ['tapestryKey', 'name'],
  properties: {
    tapestryKey: { type: 'string', description: "The concept header's tapestryKey" },
    name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
  },
};

const ROW = {
  type: 'object',
  required: [...R.NODE.required, 'labels', 'kind', 'workedOutName', 'concepts', 'description'],
  description: 'A node: the node, answered (C3), with its labels, its kind, its worked-out name, its concepts and its description',
  properties: {
    ...R.NODE.properties,
    name: { ...R.NODE.properties.name, description: 'Its name: its tapestryValue, else its name property; null when it has neither, and for a person node, whatever it holds' },
    labels: { type: 'array', items: { type: 'string' }, description: 'Every label it carries, TapestryNode included, A to Z without case, then as written' },
    kind: { type: 'string', enum: KINDS, description: 'tag-node, change-entry, person-node, placeholder, word, atom, tapestry-value or outside: the first that fits' },
    workedOutName: { type: 'string', nullable: true, description: 'The name the Explorer works out for a tag node, a change entry, a person node or a placeholder with no name of its own, and the key of a value node with none, which is the value; null when its parts are missing, and for any other word, Atom or outside row' },
    concepts: { type: 'array', items: REF, description: "A word's concepts, most specific first, the concept word included; empty for any other row" },
    description: { type: 'string', nullable: true, description: "Its description tag, else a concept header's description; null when it has none" },
  },
};

module.exports = {
  KINDS, ROW, KIND, openKind, kindsOf, labelOrder, threadDown, notWord,
  tagDescriptions, headerKeysWithout, addHeaderDescriptions, descriptionsOf,
  placementFor, conceptsFor, wordRows,
};
