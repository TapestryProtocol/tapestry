'use strict';
/**
 * graph list-node-status: every word and every listed orphan of the graph with its status, and the counts of the whole
 * graph, in one answer (story graph-health-overview #2; ADR graph-health-overview/0002 Decisions 1 to 3). The Explorer's
 * Node Status reads it. A read: it opens no write transaction and writes nothing.
 *
 * A word is graph list-words' (_nodeRows.js's threadDown and KIND), and also a node that would be one but has no usable
 * tapestryKey, or lacks the label TapestryNode; so nodes are told apart by elementId here, which leaves no answer. An orphan is any node that no concept's
 * class thread reaches, atom's and tapestry value's included. Tags, change entries, people and score cards are counted and
 * get no row, unless their tapestryKey is missing or shared.
 *
 * The counts come first, from Neo4j's own counts, its index over tapestryKeys, and walks down from the concept headers.
 * The rows are read only when there are BOUND or fewer.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { types, asCount } = require('./_walk');
const { TYPES } = require('./_atoms');
const { KINDS, KIND, openKind, threadDown, placementFor, conceptsFor } = require('./_nodeRows');
const { workedOutNameFor } = require('./_nonWord');
const { BOUND } = require('./_storedCounts');
const { holdsKeys } = require('../../brain-rules/r0');

/** The most rows of nodes that are neither words nor listed orphans, for each kind of tapestryKey problem. */
const LISTED_PROBLEMS = 200;

const CARD = '(n:NostrUserWotMetricsCard OR n:SetOfNostrUserWotMetricsCards)';
/** The kinds that are counted and get no row, each node in the first it fits. */
const COUNTED = {
  tags: 'n:NostrEventTag',
  changes: 'n:GraphChange AND NOT n:NostrEventTag',
  people: 'n:NostrUser AND NOT n:NostrEventTag AND NOT n:GraphChange',
  cards: `${CARD} AND NOT n:NostrEventTag AND NOT n:GraphChange AND NOT n:NostrUser`,
};
const LISTED = `NOT n:NostrEventTag AND NOT n:GraphChange AND NOT n:NostrUser AND NOT ${CARD}`;
const HAS_KEY = "n.tapestryKey IS NOT NULL AND n.tapestryKey <> '' AND n.tapestryKey <> '{}'";
const NO_KEY = "(n.tapestryKey IS NULL OR n.tapestryKey = '' OR n.tapestryKey = '{}')";

/**
 * What Neo4j counts without reading each node: from its stored counts, or from the index over tapestryKeys. On staging's
 * 3.9 million nodes, one pass that tests each key takes 5 to 6 s, and this 1.5 s.
 */
const COUNTS = `RETURN COUNT { MATCH (n) } AS total, COUNT { MATCH (n:TapestryNode) } AS labelled,
       COUNT { MATCH (n:TapestryNode) WHERE n.tapestryKey IS NOT NULL } AS keyed,
       COUNT { MATCH (n:TapestryNode) WHERE n.tapestryKey IN ['', '{}'] } AS blank,
       COUNT { MATCH (n:NostrEventTag) } AS tags,
       COUNT { MATCH (n:GraphChange) WHERE ${COUNTED.changes} } AS changes,
       COUNT { MATCH (n:NostrUser) WHERE ${COUNTED.people} } AS people,
       COUNT { MATCH (n:NostrUserWotMetricsCard) WHERE ${COUNTED.cards} } + COUNT { MATCH (n:SetOfNostrUserWotMetricsCards) WHERE ${COUNTED.cards} AND NOT n:NostrUserWotMetricsCard } AS cards`;
const MISSING_OUTSIDE = `MATCH (n) WHERE NOT n:TapestryNode AND ${NO_KEY} RETURN count(n) AS n`;
/** Every node a concept reaches, of any concept, by the kind it is counted in. */
const reachedBy = () => {
  const T = types();
  return `MATCH (h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->()-[:${T.TERM}]->(n)
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL`;
};
const REACHED = () => `${reachedBy()}
     WITH DISTINCT n
     RETURN CASE ${Object.entries(COUNTED).map(([k, test]) => `WHEN ${test} THEN '${k}'`).join(' ')} ELSE 'others' END AS kind, count(n) AS n`;
const WORDS = () => `${threadDown()}
     WITH DISTINCT n WHERE ${KIND} IS NULL
     RETURN count(n) AS words, sum(CASE WHEN EXISTS { MATCH (n)-[:${TYPES.INTO}]->() } THEN 1 ELSE 0 END) AS reduced`;

const RULES = 'SHOW CONSTRAINTS YIELD name, type, entityType, labelsOrTypes, properties RETURN name, type, entityType, labelsOrTypes, properties';
/** The keys on more than one node. Under the uniqueness rule, one of them is always a node without the label TapestryNode. */
const SHARED_OUTSIDE = `MATCH (n) WHERE NOT n:TapestryNode AND ${HAS_KEY}
     WITH n.tapestryKey AS key, count(n) AS outside
     OPTIONAL MATCH (t:TapestryNode {tapestryKey: key})
     WITH key, outside, count(t) AS inside WHERE outside + inside > 1
     RETURN key, outside + inside AS holders`;
const SHARED = `MATCH (n) WHERE ${HAS_KEY}
     WITH n.tapestryKey AS key, count(n) AS holders WHERE holders > 1
     RETURN key, holders`;

/** A row's facts: what its kind and its name need. */
const FACTS = `elementId(n) AS id, n.tapestryKey AS tapestryKey, coalesce(n.tapestryValue, n.name) AS name, labels(n) AS labels, ${KIND} AS kind,
       EXISTS { MATCH (n)-[:${TYPES.INTO}]->() } AS atoms, n.type AS tagType, n.operation AS operation, n.at AS at, n.pubkey AS pubkey,
       [(o)-[:HAS_TAG]->(n) | coalesce(o.tapestryValue, o.name)] AS owners, [(r)-[:REFERENCES]->(n) | coalesce(r.tapestryValue, r.name)] AS referrers`;
const WORD_ROWS = () => `${threadDown()} AND ${KIND} IS NULL
     WITH n, collect(DISTINCT [h.tapestryKey, coalesce(h.tapestryValue, h.name)]) AS concepts
     RETURN elementId(n) AS id, n.tapestryKey AS tapestryKey, coalesce(n.tapestryValue, n.name) AS name, EXISTS { MATCH (n)-[:${TYPES.INTO}]->() } AS atoms, concepts`;
const ORPHAN_ROWS = () => `MATCH (n) WHERE ${LISTED} AND NOT EXISTS { ${reachedBy()} }
     RETURN ${FACTS}`;
/** Up to LISTED_PROBLEMS nodes that `test` keeps and that have no row yet. */
const PROBLEM_ROWS = (test) => `MATCH (n) WHERE ${test} AND NOT elementId(n) IN $have
     WITH n LIMIT ${LISTED_PROBLEMS}
     RETURN ${FACTS}, EXISTS { ${reachedBy()} } AS reached`;

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const usable = (k) => (text(k) !== null && k !== '{}' ? k : null);
const least = (list) => (Array.isArray(list) ? list : []).filter((x) => text(x) !== null).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))[0] || null;

const HOW_MANY = (description) => ({ type: 'integer', minimum: 0, description });
const COUNT_OF = (description) => ({ type: 'integer', minimum: 0, nullable: true, description });

module.exports = {
  group: 'graph',
  name: 'list-node-status',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Every word and orphan of the graph with its concepts, its tapestryKey and whether it is reduced, and the counts of the whole graph, in one answer',
  description: [
    'The health of the whole graph\'s nodes. `total` counts every node, `words` the words `graph list-words` lists and the nodes that would be words but have no usable tapestryKey or lack the label TapestryNode, and `reduced` the words that have an Atom. `graph check-validation` checks the words against their JSON Schemas.',
    '`orphans` counts the nodes that no concept\'s class thread reaches, whatever their kind: `tags`, `changes` (change entries), `people`, `cards` (score cards), `others`, and `total` of them all. This is wider than the kind outside of `graph list-nodes`, which leaves the first three and placeholders out.',
    "`keys` says whether every node has a tapestryKey of its own: `missing` counts the nodes with none, an empty one or {}, `shared` the tapestryKeys on more than one node, and `sharers` those nodes. `outcome` is fails with any of them. Where the instance has no uniqueness rule for tapestryKeys and holds more than 50,000 nodes, shared ones are not looked for: `shared` and `sharers` are null, and `outcome` is unchecked unless one is missing.",
    '`rows` has one for each word and for each orphan of the kind others, and up to 200 more for each kind of tapestryKey problem on other nodes: { tapestryKey, name, kind, concepts, orphan, key, holders, reduced }. `concepts` holds places in the list `concepts`, most specific first. With more than 50,000 words and orphans to list, `listed` is false and `rows` and `concepts` are empty; the counts stand.',
    "Read from a point of view, the owner's by default or `pov=everyone`. The point of view decides nothing here, and the answer says which it read from. No paging. It changes nothing.",
  ].join('\n\n'),
  inputs: { pov: R.POV_INPUT },
  result: {
    description: 'The counts of the whole graph, and a row for each word and listed orphan',
    schema: {
      type: 'object',
      required: ['pov', 'total', 'words', 'reduced', 'orphans', 'keys', 'listed', 'concepts', 'rows'],
      properties: {
        pov: R.POV,
        total: HOW_MANY('Every node of the graph'),
        words: HOW_MANY('The words'),
        reduced: HOW_MANY('The words that have an Atom'),
        orphans: {
          type: 'object', required: ['total', 'tags', 'changes', 'people', 'cards', 'others'], description: 'The nodes no concept reaches, by kind',
          properties: { total: HOW_MANY('All of them'), tags: HOW_MANY('Tag nodes'), changes: HOW_MANY('Change entries'), people: HOW_MANY('Person nodes'), cards: HOW_MANY('Score cards'), others: HOW_MANY('Any other node; each has a row') },
        },
        keys: {
          type: 'object', required: ['outcome', 'missing', 'shared', 'sharers'], description: 'Whether each node has a tapestryKey of its own',
          properties: {
            outcome: { type: 'string', enum: ['passes', 'fails', 'unchecked'], description: 'passes, fails, or unchecked when shared ones were not looked for' },
            missing: HOW_MANY('The nodes with no usable tapestryKey'),
            shared: COUNT_OF('The tapestryKeys on more than one node; null when not looked for'),
            sharers: COUNT_OF('The nodes that have those; null when not looked for'),
          },
        },
        listed: { type: 'boolean', description: 'Whether the rows are given: false with more than 50,000' },
        concepts: {
          type: 'array', description: 'The concepts the rows name, each once',
          items: { type: 'object', required: ['tapestryKey', 'name'], properties: { tapestryKey: { type: 'string', description: "The concept header's tapestryKey" }, name: { type: 'string', nullable: true, description: 'Its name; null with none' } } },
        },
        rows: {
          type: 'array', description: 'A row for each word and listed orphan, in no set order',
          items: {
            type: 'object', required: ['tapestryKey', 'name', 'kind', 'concepts', 'orphan', 'key', 'holders', 'reduced'],
            properties: {
              tapestryKey: { type: 'string', nullable: true, description: 'Its tapestryKey; null when it has no usable one' },
              name: { type: 'string', nullable: true, description: 'Its name, else the worked-out name graph list-nodes gives it; null with neither' },
              kind: { type: 'string', enum: [...KINDS, 'score-card'], description: "graph list-nodes' kind, or score-card" },
              concepts: { type: 'array', items: { type: 'integer', minimum: 0 }, description: "A word's concepts, as places in `concepts`, most specific first; empty for any other row" },
              orphan: { type: 'boolean', description: 'Whether no concept reaches it' },
              key: { type: 'string', enum: ['unique', 'missing', 'shared', 'unchecked'], description: 'Its tapestryKey; unchecked when shared ones were not looked for' },
              holders: COUNT_OF('How many nodes have its tapestryKey; null when missing or not looked for'),
              reduced: { type: 'boolean', description: 'Whether it is a word that has an Atom' },
            },
          },
        },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const read = (cypher, params = {}) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);

    const [counted] = await read(COUNTS);
    const total = asCount(counted.total);
    const reached = Object.fromEntries((await read(REACHED())).map((r) => [r.kind, asCount(r.n)]));
    const orphans = { total: 0, tags: 0, changes: 0, people: 0, cards: 0, others: 0 };
    let bulk = 0;
    for (const kind of Object.keys(COUNTED)) {
      bulk += asCount(counted[kind]);
      orphans[kind] = asCount(counted[kind]) - (reached[kind] || 0);
    }
    orphans.others = total - bulk - (reached.others || 0);
    orphans.total = orphans.tags + orphans.changes + orphans.people + orphans.cards + orphans.others;
    const [w] = await read(WORDS());
    const words = asCount(w.words);

    // The tapestryKeys: the nodes with none, then the keys on more than one node.
    const labelled = asCount(counted.labelled);
    const outside = labelled === total ? 0 : asCount((await read(MISSING_OUTSIDE))[0].n);
    const missing = labelled - asCount(counted.keyed) + asCount(counted.blank) + outside;
    const ruled = (await read(RULES)).some(holdsKeys);
    let sharing = null;
    if (ruled) sharing = labelled === total ? [] : await read(SHARED_OUTSIDE);
    else if (total <= BOUND) sharing = await read(SHARED);
    const holders = sharing && new Map(sharing.map((r) => [r.key, asCount(r.holders)]));
    const keys = {
      outcome: missing || (holders && holders.size) ? 'fails' : holders ? 'passes' : 'unchecked',
      missing,
      shared: holders && holders.size,
      sharers: holders && [...holders.values()].reduce((a, b) => a + b, 0),
    };

    const answer = {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      total, words, reduced: asCount(w.reduced), orphans, keys, listed: words + orphans.others <= BOUND, concepts: [], rows: [],
    };
    if (!answer.listed) return answer;

    const found = await read(WORD_ROWS());
    const conceptsById = new Map(found.map((r) => [r.id, r.concepts.map(([tapestryKey, name]) => ({ tapestryKey, name: text(name) }))]));
    const ordered = conceptsFor(conceptsById, await placementFor(read, conceptsById));
    const place = new Map();
    const placeOf = (c) => {
      if (!place.has(c.tapestryKey)) { place.set(c.tapestryKey, answer.concepts.length); answer.concepts.push(c); }
      return place.get(c.tapestryKey);
    };
    const rowOf = (r, { kind, orphan, concepts = [] }) => {
      const tapestryKey = usable(r.tapestryKey);
      const many = tapestryKey === null || !holders ? null : holders.get(tapestryKey) || 1;
      answer.rows.push({
        tapestryKey,
        name: (kind !== 'person-node' && text(r.name)) || (kind === 'word' ? null : workedOutNameFor({ kind, tagType: r.tagType, ownerName: least(r.owners), operation: r.operation, at: r.at, pubkey: r.pubkey, headerName: least(r.referrers) })),
        kind,
        concepts: concepts.map(placeOf),
        orphan,
        key: tapestryKey === null ? 'missing' : !holders ? 'unchecked' : many > 1 ? 'shared' : 'unique',
        holders: many,
        reduced: kind === 'word' && r.atoms === true,
      });
    };
    const kindOf = (r) => r.kind || (r.labels.some((l) => l === 'NostrUserWotMetricsCard' || l === 'SetOfNostrUserWotMetricsCards') ? 'score-card' : openKind(false, r.labels));

    for (const r of found) rowOf(r, { kind: 'word', orphan: false, concepts: ordered(r.id) });
    const others = orphans.others ? await read(ORPHAN_ROWS()) : [];
    for (const r of others) rowOf(r, { kind: kindOf(r), orphan: true });

    // The other nodes with a tapestryKey problem. A row stands for each node once.
    const have = [...found, ...others].filter((r) => usable(r.tapestryKey) === null || (holders && holders.has(r.tapestryKey))).map((r) => r.id);
    const more = [
      ...(missing ? await read(PROBLEM_ROWS(NO_KEY), { have }) : []),
      ...(keys.shared ? await read(PROBLEM_ROWS('n.tapestryKey IN $shared'), { have, shared: [...holders.keys()] }) : []),
    ];
    for (const r of more) rowOf(r, { kind: kindOf(r), orphan: r.reached !== true });
    return answer;
  },
};
