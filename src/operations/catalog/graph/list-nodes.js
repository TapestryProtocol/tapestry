'use strict';
/**
 * graph list-nodes: every node of the graph, a page at a time, filtered by label and by name, sorted by name or by
 * labels, each row with its labels, its kind, its worked-out name, its concepts and its description (story
 * tapestry-explorer-nodes #1; ADR tapestry-explorer-nodes/0001 Decisions 1 to 5, and its Amendment 1). A read: it opens
 * no write transaction and writes nothing. Its point of view and the shape of each row are the read conventions of
 * src/operations/reads.js. Its paging is C1's fourth exception: by `offset` and `limit`, with no cursor, so any page
 * opens in one read, and a change between two reads can shift a row onto two pages or none (ADR
 * graph-operations-first-slice/0011, Amendment 7).
 *
 * One read works through at most BOUND nodes, 50,000, by Neo4j's own counts (Amendment 3, _storedCounts.js). A graph is
 * large when its stored count of TapestryNode is above BOUND. `held` is that count when no labels are asked or the
 * graph is not large, else the sum of the asked labels' stored counts; the read lists its rows only when `held` is at
 * most BOUND (`listed`). On a large graph the total and page statements start from the asked labels, through Neo4j's
 * label index, rather than from every TapestryNode; on a graph that is not large they are Decision 5's.
 *
 * One call sends these statements, and the ones marked "when" only when they have work (Decision 5, Amendment 3):
 *   size         CALL db.labels(), then the stored count of TapestryNode
 *   held         on a large graph with labels: CALL db.labels(), then the stored count of each asked label it lists
 *   total        when listed and some asked label is held: the rows that carry an asked label, judged by the point of
 *                view: one count
 *   word         the concept word's header (firmwareUuid('word')), for `wordKey`, when the instance has that address
 *   labels       when total is above 0: CALL db.labels(), sorted here A to Z without case, then as written: `$order`
 *   page         when total is above 0: the same rows, each with its kind (the first four of Decision 2), its name, its
 *                worked-out name (Decision 3), its labels in `$order`; then the filter, then ORDER BY Decision 4's keys,
 *                then collect, `matched`, the offset clamped and the page sliced, in one statement so the page and
 *                `matched` agree
 *   concepts     when the page holds a row of none of the first four kinds: _walk.js's conceptsOf over those rows, which
 *                tells a word from an outside row; then placementGraph and conceptOrder for a row with two concepts or
 *                more (B11's order, A11.4's)
 *   descriptions when the page holds rows: their description tags, then headersByKey for the header rows with none
 *
 * The worked-out names are built in the page statement from W7's five forms and MONTHS, as src/lib/explorerWords.js
 * holds them, passed as parameters: each form's text between its slots is a parameter, and the slots are filled in one
 * pass, as explorerWords' fill fills them, so a value that holds a slot's name stays as written. A form whose slot the
 * read can't fill throws when the read builds its page statement, so the read fails rather than answer wrong names, and
 * list-nodes' tests fail on such a change of the words file.
 *
 * The limit is written into the statement's text, a checked whole number (C1), and the offset goes through toInteger:
 * the driver sends a JavaScript number as a float, and the clamp and the slice need whole numbers. A value read from a
 * node is tested for text before a function that would throw on anything else reads it.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { conceptsOf, asCount } = require('./_walk');
// B11's order for a word with two concepts or more (ADR tapestry-explorer-read/0005 Decision 1).
const { placementGraph, conceptOrder } = require('./_conceptParts');
const { firmwareUuid, headersByKey } = require('./_concepts');
// R1's placeholder test, so this table and rules check-brain count the same placeholders (Decision 2).
const { PLACEHOLDER } = require('../../brain-rules/r1');
// The worked-out names' words and the month names: one source, the Explorer's words module (Decision 3).
const { WORDS, MONTHS } = require('../../../lib/explorerWords');
// The bound and Neo4j's own counts, shared with graph list-labels (Amendment 3).
const { BOUND, quoteLabel, storedCounts } = require('./_storedCounts');

const { W7 } = WORDS;
const KINDS = ['tag-node', 'change-entry', 'person-node', 'placeholder', 'word', 'outside'];
// The kinds the page statement tells from a node's own facts; the last two need its concepts (Decision 2).
const FROM_FACTS = KINDS.slice(0, 4);
const HEADER_LABELS = ['ConceptHeader', 'ListHeader'];

const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
const byCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Labels A to Z without case, then as written. */
const labelOrder = (a, b) => byCode(a.toLowerCase(), b.toLowerCase()) || byCode(a, b);
/** A Cypher test that expression `x` is text other than ''. Neither side throws on a value of another type. */
const isText = (x) => `(valueType(${x}) STARTS WITH 'STRING' AND ${x} <> '')`;
/** The month names by the two characters an ISO date holds for them, '01' to '12': a map, so any other reads null. */
const MONTH_OF = Object.fromEntries(MONTHS.map((m, i) => [String(i + 1).padStart(2, '0'), m]));

/**
 * W7's form `i` as a Cypher expression: its text between the slots as parameters (added to `params`), each slot the
 * expression `slots` gives for it, joined by +. A slot the read has no expression for throws.
 */
function formOf(i, slots, params) {
  const pieces = String(W7[i]).split(/\{([^{}]+)\}/);
  const terms = [];
  pieces.forEach((piece, j) => {
    if (j % 2 === 1) {
      if (!Object.prototype.hasOwnProperty.call(slots, piece)) throw new Error(`graph list-nodes: W7's form ${i + 1} has the slot {${piece}}, which the read can't fill`);
      terms.push(`(${slots[piece]})`);
    } else if (piece !== '') {
      params[`w${i}_${j}`] = piece;
      terms.push(`$w${i}_${j}`);
    }
  });
  return terms.length ? terms.join(' + ') : "''";
}

/** A change entry's date as the words file writes one, from its ISO `at` by position: 8 Dec 2026, 20:14 UTC. */
const DATE = "toString(toInteger(substring(n.at, 8, 2))) + ' ' + $months[substring(n.at, 5, 2)] + ' ' + substring(n.at, 0, 4) + ', ' + substring(n.at, 11, 5) + ' UTC'";

/** The worked-out name of Decision 3's table and Amendment 1, as a CASE over `kind`, `name`, `owner` and `named`. */
function workedOf(params) {
  const json = formOf(0, { name: 'owner' }, params);
  const tag = formOf(1, { type: 'n.type', name: 'owner' }, params);
  const change = formOf(2, { operation: 'n.operation', date: DATE }, params);
  const person = formOf(3, { '8 characters': 'substring(n.pubkey, 0, 8)' }, params);
  const placeholder = formOf(4, { name: 'named' }, params);
  return `CASE
       WHEN name IS NOT NULL THEN null
       WHEN kind = 'tag-node' AND owner IS NOT NULL THEN CASE WHEN n.type = 'json' THEN ${json} WHEN ${isText('n.type')} THEN ${tag} END
       WHEN kind = 'change-entry' AND valueType(n.operation) STARTS WITH 'STRING' AND valueType(n.at) STARTS WITH 'STRING'
         THEN CASE WHEN size(n.at) >= 16 THEN ${change} END
       WHEN kind = 'person-node' AND valueType(n.pubkey) STARTS WITH 'STRING'
         THEN CASE WHEN size(n.pubkey) >= 8 THEN ${person} END
       WHEN kind = 'placeholder' AND named IS NOT NULL THEN ${placeholder}
     END`;
}

/**
 * The rows of Decision 1 that carry an asked label: the anchor the total and page statements share, so the two count
 * the same rows. With `anchor` null, from every TapestryNode, filtered by $labels (every row when it is empty), as
 * Decision 5 reads them. With `anchor`, the asked labels CALL db.labels() lists, from those labels, through Neo4j's label
 * index (Amendment 3): each label written by quoteLabel, so nothing comes from input unchecked.
 */
function rowsOf(anchor) {
  if (!anchor) {
    return `MATCH (n:TapestryNode)
     WHERE n.tapestryKey > '' AND n.tapestryKey <> '{}'
       AND (size($labels) = 0 OR size([l IN labels(n) WHERE l IN $labels]) > 0)`;
  }
  return `MATCH (n:${anchor.map(quoteLabel).join('|')})
     WHERE n:TapestryNode AND n.tapestryKey > '' AND n.tapestryKey <> '{}'`;
}

/** The point of view's test (C2), or none from everyone's (Decision 1). Its parameters are trustParams. */
const judged = (everyone) => (everyone ? '' : `
     ${R.trust('n')}
     WHERE counts`);

/** The total statement. */
const totalOf = (everyone, anchor) => `${rowsOf(anchor)}${judged(everyone)}
     RETURN count(n) AS total`;

/** Every stored label. */
const LABELS = 'CALL db.labels() YIELD label RETURN label';

/** The concept word's header, by its address ($word), as placementGraph tells it. */
const WORD = `MATCH (h:TapestryNode {uuid: $word})
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
     RETURN h.tapestryKey AS key
     ORDER BY key
     LIMIT 1`;

/** Each description tag of the rows keyed in $keys. */
const DESCRIPTIONS = `MATCH (n:TapestryNode)-[:HAS_TAG]->(t:NostrEventTag)
     WHERE n.tapestryKey IN $keys AND t.type = 'description'
     RETURN n.tapestryKey AS key, t.value AS value`;

/**
 * The page statement (Decision 5, 3), with its parameters: $labels, $text (the filter), $order, $offset, $months, the
 * W7 pieces and trustParams. `limit` is a checked whole number, written into the text. The name order's keys inside a
 * group follow `dir`, the group stays ascending, and the label order's name tie stays ascending (Decision 4).
 */
function pageOf({ everyone, anchor, sort, dir, limit }, params) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-nodes' page: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  const d = dir === 'desc' ? 'DESC' : 'ASC';
  const byName = (x) => `grp ASC, k1 ${x}, k2 ${x}, k3 ${x}, key ${x}`;
  const order = sort === 'labels' ? `lk1 ${d}, lk2 ${d}, ${byName('ASC')}` : byName(d);
  const ownName = 'coalesce(o.tapestryValue, o.name)';
  const refName = 'coalesce(r.tapestryValue, r.name)';
  const cell = "reduce(s = '', l IN [x IN ls WHERE x <> 'TapestryNode'] | s + CASE WHEN s = '' THEN '' ELSE ' ' END + l)";
  return `${rowsOf(anchor)}${judged(everyone)}
     WITH n, coalesce(n.tapestryValue, n.name) AS stored,
       CASE WHEN n:NostrEventTag THEN 'tag-node' WHEN n:GraphChange THEN 'change-entry' WHEN n:NostrUser THEN 'person-node'
            WHEN ${PLACEHOLDER} THEN 'placeholder' END AS kind
     WITH n, kind, CASE WHEN kind = 'person-node' THEN null WHEN ${isText('stored')} THEN stored END AS name
     OPTIONAL MATCH (o)-[:HAS_TAG]->(n)
     WITH n, kind, name, min(CASE WHEN ${isText(ownName)} THEN ${ownName} END) AS owner
     OPTIONAL MATCH (r)-[:REFERENCES]->(n)
     WITH n, kind, name, owner, min(CASE WHEN ${isText(refName)} THEN ${refName} END) AS named
     WITH n, kind, name, ${workedOf(params)} AS worked
     WITH n, kind, name, worked, coalesce(name, worked) AS shown, [l IN $order WHERE l IN labels(n)] AS ls
     WHERE $text = '' OR (shown IS NOT NULL AND toLower(shown) CONTAINS toLower($text))
     WITH n, kind, name, worked, ls,
       CASE WHEN name IS NOT NULL THEN 0 WHEN worked IS NOT NULL THEN 1 ELSE 2 END AS grp,
       CASE WHEN name IS NOT NULL THEN toLower(name) WHEN worked IS NULL THEN '' WHEN kind = 'change-entry' THEN toLower(n.operation) ELSE toLower(worked) END AS k1,
       CASE WHEN name IS NOT NULL THEN name WHEN worked IS NULL THEN '' WHEN kind = 'change-entry' THEN n.operation ELSE worked END AS k2,
       CASE WHEN worked IS NOT NULL AND kind = 'change-entry' THEN n.at ELSE '' END AS k3,
       n.tapestryKey AS key,
       toLower(${cell}) AS lk1,
       ${cell} AS lk2
     ORDER BY ${order}
     WITH collect({ tapestryKey: key, address: n.uuid, author: n.pubkey, kind: kind, name: name, worked: worked, labels: ls }) AS held
     WITH held, size(held) AS matched, toInteger($offset) AS asked
     WITH held, matched, CASE WHEN matched = 0 THEN 0 WHEN asked >= matched THEN ${limit} * ((matched - 1) / ${limit}) ELSE asked END AS pageStart
     RETURN matched, pageStart, held[pageStart..pageStart + ${limit}] AS page`;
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
    kind: { type: 'string', enum: KINDS, description: 'tag-node, change-entry, person-node, placeholder, word or outside: the first that fits' },
    workedOutName: { type: 'string', nullable: true, description: 'The name the Explorer works out for a tag node, a change entry, a person node or a placeholder with no name of its own; null when its parts are missing, and for a word or an outside row' },
    concepts: { type: 'array', items: REF, description: "A word's concepts, most specific first, the concept word included; empty for any other row" },
    description: { type: 'string', nullable: true, description: "Its description tag, else a concept header's description; null when it has none" },
  },
};

module.exports = {
  group: 'graph',
  name: 'list-nodes',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Every node of the graph, a page at a time, filtered by label and by name, sorted by name or by labels, each with its kind, its labels, its worked-out name and its concepts; one call works through at most 50,000 nodes',
  description: [
    "Every node of the graph: each node labelled TapestryNode whose tapestryKey is text other than '' and the placeholder {}, once, whoever wrote it, whatever its labels. A node with no key can't be opened, so it is no row. With `labels` (up to 20), only the nodes that carry any of them. Read from a point of view: the owner's by default, or `pov=everyone`, which counts every author's nodes. From the owner's, a node counts when it has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff; a person node's author is its own pubkey.",
    "`nodes` holds the page, each as { tapestryKey, name, address, author, own, labels, kind, workedOutName, concepts, description }. `labels` lists every label it carries, TapestryNode included, A to Z without case, then as written. `kind` is the first that fits: tag-node (labelled NostrEventTag), change-entry (GraphChange), person-node (NostrUser), placeholder (rules check-brain's R1 test: no created_at, and labelled NostrEvent, or holding an address and no label but TapestryNode), word (some concept's class thread reaches it, the concept word's included) or outside (no concept's reaches it). A person node's `name` is null, whatever it holds.",
    "`workedOutName` is the name the Explorer shows for a node with no name of its own, in the Explorer's words: for a tag node, its type (json for a json tag) and the name of the node that points to it through HAS_TAG; for a change entry, its operation and its date (the day, the month's first three letters, the year, then the hour and minute in UTC); for a person node, the first 8 characters of its pubkey, whatever name it holds; for a placeholder, the name of a node that points to it through REFERENCES. With two such nodes, the name first by code point is taken. It is null when its parts are missing, and for every word and outside row. `concepts` lists a word's concepts as { tapestryKey, name }, most specific first, as graph list-validation-nodes orders them, the concept word included; it is empty for any other row. `wordKey` is the concept word's tapestryKey, null when the graph has none. `description` is the node's description tag, else, for a concept header, its description as graph list-concepts reads it; null when it has none or an empty one.",
    "A row's shown name is its name, else its workedOutName. `filter` keeps the rows whose shown name holds it, without case; a row with neither name matches only an empty filter. `total` counts the rows that carry an asked label, before the filter; `matched` those the filter keeps. By name (`sort=name`, the default): rows with a name of their own first, then rows with only a worked-out name, then rows with neither, in either direction. Inside a group, by the shown name without case, then as written; a change entry by its operation, then by its time, oldest first; the last tie by tapestryKey. `dir=desc` reverses the order inside each group, not the groups. By labels (`sort=labels`): by the labels other than TapestryNode, joined with a space, without case, then as written; `dir=desc` reverses that, and rows that tie keep the name order, A to Z.",
    "Paged by `offset` and `limit`, with no cursor, so any page opens in one call. A node added, removed or renamed between two calls shifts the rows after it, so a row can show on two pages or on none. An offset at or past `matched` answers the last page, and the answer's `offset` says which; with nothing matched it is 0.",
    "One call works through at most 50,000 nodes (`bound`), by Neo4j's own counts: a label's stored count is every node that carries it, with a key or none, by any author. A graph is large when its stored count of TapestryNode is above 50,000. `held` is that count when no labels are asked or the graph is not large; otherwise it is the sum of the asked labels' stored counts, so a node that carries two of them counts twice. When `held` is above 50,000, `listed` is false: `total` and `matched` are null, `offset` is 0 and `nodes` is empty, and no node is read. Then ask for labels that hold no more than 50,000 nodes. A label the graph does not hold counts 0.",
  ].join('\n\n'),
  inputs: {
    labels: { schema: { type: 'array', items: { type: 'string', minLength: 1, maxLength: 100 }, maxItems: 20 }, description: 'Stored labels, one value each, up to 20: list only the nodes that carry any of them; left out, every node' },
    filter: { schema: { type: 'string', maxLength: 200, default: '' }, description: "Keep only the nodes whose shown name (its name, else its worked-out name) holds this text, without case; '' keeps every node" },
    sort: { schema: { type: 'string', enum: ['name', 'labels'], default: 'name' }, description: 'name (the default): by the shown name, in three groups; labels: by the labels other than TapestryNode' },
    dir: { schema: { type: 'string', enum: ['asc', 'desc'], default: 'asc' }, description: 'asc (the default) or desc' },
    offset: { schema: { type: 'integer', minimum: 0, default: 0 }, description: 'How many matched rows come before the page; at or past the last, the last page' },
    limit: R.LIMIT_INPUT,
    pov: R.POV_INPUT,
  },
  result: {
    description: 'A page of the nodes in the order asked, each with its labels, its kind, its worked-out name, its concepts and its description; the point of view, the concept word, how many nodes carry the labels and how many the filter keeps, and the offset of the page answered; the bound of 50,000 nodes, how many the call would work through, and whether it listed them',
    schema: {
      type: 'object',
      required: ['pov', 'wordKey', 'total', 'matched', 'offset', 'nodes', 'bound', 'held', 'listed'],
      properties: {
        pov: R.POV,
        wordKey: { type: 'string', nullable: true, description: "The tapestryKey of the concept word's header; null when the graph has none" },
        total: { type: ['integer', 'null'], minimum: 0, description: 'How many nodes carry an asked label, or every node with no labels; null when listed is false' },
        matched: { type: ['integer', 'null'], minimum: 0, description: 'How many of those the filter keeps; null when listed is false' },
        offset: { type: 'integer', minimum: 0, description: 'The offset of the page answered: the one asked, or the last page when that is at or past the end; 0 with nothing matched, and when listed is false' },
        nodes: { type: 'array', items: ROW, description: 'This page of the nodes, in the order asked; empty when listed is false' },
        bound: { type: 'integer', minimum: 1, description: 'The most nodes one call works through: 50,000' },
        held: { type: 'integer', minimum: 0, description: "The most nodes this call would work through, by Neo4j's own counts: the stored count of TapestryNode when no labels are asked or the graph holds no more than 50,000 of them, else the sum of the asked labels' stored counts" },
        listed: { type: 'boolean', description: 'Whether held is at most bound, so the nodes are listed; when false, total and matched are null and nodes is empty' },
      },
    },
  },
  refusals: [R.UNKNOWN_POV],

  async run(inputs) {
    const limit = inputs.limit;
    const offset = inputs.offset === undefined ? 0 : inputs.offset;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-nodes' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    if (!Number.isInteger(offset) || offset < 0) throw new Error(`graph list-nodes' offset must be a whole number from 0; got ${JSON.stringify(offset)}`);
    const labels = Array.isArray(inputs.labels) ? inputs.labels : [];
    const filter = typeof inputs.filter === 'string' ? inputs.filter : '';
    const sort = inputs.sort === 'labels' ? 'labels' : 'name';
    const dir = inputs.dir === 'desc' ? 'desc' : 'asc';
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    const everyone = pov.name === 'everyone';
    const trust = R.trustParams(pov);

    // The size gate (Amendment 3): Neo4j's own counts, none of which reads a node.
    const size = (await storedCounts(read, ['TapestryNode'])).get('TapestryNode');
    const asked = size > BOUND && labels.length ? await storedCounts(read, labels) : null;
    const held = asked ? [...asked.values()].reduce((sum, c) => sum + c, 0) : size;
    const listed = held <= BOUND;
    // On a large graph, the asked labels the graph holds, in the order asked: the anchor of the total and page statements.
    const anchor = asked ? [...asked.keys()].filter((l) => asked.get(l) > 0) : null;

    let total = null;
    let matched = null;
    if (listed) {
      total = 0;
      if (!anchor || anchor.length) {
        const counted = await read(totalOf(everyone, anchor), { labels, ...trust });
        total = counted.length ? asCount(counted[0].total) : 0;
      }
    }
    const word = firmwareUuid('word');
    const found = word ? await read(WORD, { word }) : [];
    const wordKey = found.length && typeof found[0].key === 'string' ? found[0].key : null;

    let pageStart = 0;
    let items = [];
    if (listed) matched = 0;
    if (total > 0) {
      const order = (await read(LABELS, {})).map((r) => r.label).filter((l) => typeof l === 'string').sort(labelOrder);
      const params = { labels, text: filter, order, offset, months: MONTH_OF, ...trust };
      const rows = await read(pageOf({ everyone, anchor, sort, dir, limit }, params), params);
      if (rows.length) {
        matched = asCount(rows[0].matched);
        pageStart = asCount(rows[0].pageStart);
        items = Array.isArray(rows[0].page) ? rows[0].page : [];
      }
    }

    // Decision 2's last two kinds, for this page's rows of none of the first four: a word or outside every concept.
    const open = items.filter((r) => !FROM_FACTS.includes(r.kind)).map((r) => r.tapestryKey);
    const reached = await conceptsOf(read, open);
    const placed = [...reached.values()].some((list) => list.length > 1) ? await placementGraph(read) : null;
    const conceptsFor = (key) => {
      const list = reached.get(key) || [];
      const byKey = new Map(list.map((c) => [c.tapestryKey, { tapestryKey: c.tapestryKey, name: c.name }]));
      return list.length > 1 ? conceptOrder([...byKey.keys()], placed).map((k) => byKey.get(k)) : [...byKey.values()];
    };

    // The descriptions: each row's description tag, the first by code point, else a header row's from headersByKey.
    const described = new Map();
    const keys = items.map((r) => r.tapestryKey);
    if (keys.length) {
      for (const r of await read(DESCRIPTIONS, { keys })) {
        const v = text(r.value);
        if (v !== null && typeof r.key === 'string' && (!described.has(r.key) || v < described.get(r.key))) described.set(r.key, v);
      }
      const headers = items.filter((r) => !described.has(r.tapestryKey) && (r.labels || []).some((l) => HEADER_LABELS.includes(l))).map((r) => r.tapestryKey);
      for (const h of await headersByKey(read, headers)) {
        const v = text(h.description);
        if (v !== null && typeof h.key === 'string' && !described.has(h.key)) described.set(h.key, v);
      }
    }

    const nodes = items.map((r) => {
      const known = FROM_FACTS.includes(r.kind);
      const concepts = known ? [] : conceptsFor(r.tapestryKey);
      return {
        ...R.nodeOf(r, pov.own),
        labels: (Array.isArray(r.labels) ? r.labels : []).filter((l) => typeof l === 'string'),
        kind: known ? r.kind : concepts.length ? 'word' : 'outside',
        workedOutName: known ? text(r.worked) : null,
        concepts,
        description: described.get(r.tapestryKey) || null,
      };
    });
    return {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      wordKey,
      total,
      matched,
      offset: pageStart,
      nodes,
      bound: BOUND,
      held,
      listed,
    };
  },
};
