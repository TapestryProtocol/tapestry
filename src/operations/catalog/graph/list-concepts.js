'use strict';
/**
 * graph list-concepts: every concept header, in name order, or one on request, with its names and its description,
 * and on request its counts and where it sits under the concept word (catalog §1; stories tapestry-explorer-read #1, #2
 * and #3; ADRs tapestry-explorer-read/0001 Decision 1, tapestry-explorer-read/0002 Decisions 1 and 2 and
 * tapestry-explorer-read/0003 Decision 1). A read: it opens no write transaction and
 * writes nothing. Its paging, its point of view and the shape of each row are the read conventions of
 * src/operations/reads.js, with C1's third exception: it answers concepts by name, so a rename between two pages can
 * move a concept (ADR graph-operations-first-slice/0011, Amendment 6). A cursor's position is [name, tapestryKey], the
 * last row of a page, so the cursor is a keyset over the order.
 *
 * A row is a keyed concept header, with a superset or with none, and the point of view judges it by the header's own
 * author. Its names and its description follow the rule graph describe-concept follows, through _concepts.js's
 * headersByKey. `hasSuperset` is the test placement's no-superset reading follows. With `concept`, the answer holds that
 * header's row alone, refused as graph list-elements refuses the same key (_conceptParts.js's conceptNode). Its
 * counts come from the shared walks: its sets and its properties from _conceptParts.js, and its elements from
 * _walk.js's count, the one graph list-elements gives. Its placement comes from _conceptParts.js's placementGraph and
 * placementOf: structure, whoever wrote it, read once for the page. With `takes`, each row says whether graph
 * add-to-concept and graph create-element take elements into it as the concept, by _elements.js's addRefusalOf, the one
 * definition their theConcept refuses by (story tapestry-explorer-change #19; ADR tapestry-explorer-change/0019 Decision 3).
 *
 * With `identity` (story tapestry-explorer-change #11; ADR tapestry-explorer-change/0011 Decision 1), each row also says
 * whose it is (reads.js's authorAs), whether it is firmware's or kept by the server for its name, its slug and key, and
 * whether each follows its singular name: every fact from what headersByKey already read. And whether it is atom or
 * tapestry value, whose elements graph create-atoms alone makes (ADR node-reduction-verdict/0002 Amendment 2, point 3).
 *
 * Story tapestry-explorer-change #16 (ADR tapestry-explorer-change/0016 Decision 4): `asSource` is the refusal graph
 * enumerate gives the concept as a source, reserved-source or no-superset, or null, by _enumerations.js's
 * sourceRefusal over its key and how many supersets it has, so the Explorer's chooser lists exactly what enumerate takes.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { KEY_PATTERN } = require('./_nodes');
// The walk to a concept's elements and its count, shared with graph list-elements, graph list-misfits and graph
// describe-concept; the walks to its sets and its properties (ADR tapestry-explorer-read/0001 Decision 1).
const { types, countElements, asCount } = require('./_walk');
const { countParts, placementGraph, placementOf, conceptNode, UNKNOWN_NODE, NOT_A_CONCEPT } = require('./_conceptParts');
// Each row's description, by the rule graph describe-concept follows (ADR tapestry-explorer-read/0002 Decision 1).
const { headersByKey, isFirmware, holdsNoWords } = require('./_concepts');
const { nameKeyed } = require('../../../lib/conceptHeaderEdit');
// Whether add-to-concept takes elements into a concept (ADR tapestry-explorer-change/0019 Decision 3).
const { addRefusalOf } = require('./_elements');
const { sourceRefusal } = require('./_enumerations');

const READ = 'graph list-concepts';
const KEY = new RegExp(KEY_PATTERN);

/** A cursor's position: the last row's name (null when it has none) and its tapestryKey. */
const isPosition = (p) => Array.isArray(p) && p.length === 2
  && (p[0] === null || (typeof p[0] === 'string' && p[0].length > 0))
  && typeof p[1] === 'string' && KEY.test(p[1]);

/**
 * The rows: each keyed concept header, once, judged by the point of view (C2); with `one`, the header keyed $concept
 * alone. Nothing comes from input.
 */
function rowsOf(one) {
  return `MATCH (h:TapestryNode${one ? ' {tapestryKey: $concept}' : ''})
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.tapestryKey IS NOT NULL AND h.tapestryKey <> '{}'
     WITH DISTINCT h
     ${R.trust('h')}`;
}

/** The count statement: how many rows there are, and how many the point of view keeps. */
const countOf = (one) => `${rowsOf(one)}
     RETURN count(h) AS seen, count(CASE WHEN counts THEN 1 END) AS kept`;

/**
 * The page statement: up to `limit` of the rows the point of view keeps after the cursor's position ($afterName,
 * $afterKey; both null for the first page), by name without case, then the name as written, then tapestryKey, a row
 * with no name last. The text holds `limit`, a checked whole number. Each row says whether the header points to a node
 * labelled Superset through the class thread's initiation: placement's no-superset test (ADR 0003 Decision 1).
 */
/**
 * How many supersets each of the page's headers has, by distinct tapestryKey, as graph enumerate's sourceOf counts them
 * (ADR tapestry-explorer-change/0016 Decision 4). A header with none has no row.
 */
const SUPERSETS_OF = (T) => `MATCH (h:TapestryNode)-[:${T.INIT}]->(s:Superset)
     WHERE h.tapestryKey IN $keys AND s.tapestryKey IS NOT NULL
     RETURN h.tapestryKey AS key, count(DISTINCT s.tapestryKey) AS supersets`;

function pageOf(T, limit, one) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-concepts' page: the limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
  return `${rowsOf(one)}
     WHERE counts
     WITH h, coalesce(h.tapestryValue, h.name) AS named
     WITH h, CASE WHEN named = '' THEN null ELSE named END AS sortName
     WITH h, sortName, toLower(sortName) AS sortLower
     WHERE $afterKey IS NULL
        OR (sortName IS NULL AND ($afterName IS NOT NULL OR h.tapestryKey > $afterKey))
        OR sortLower > toLower($afterName)
        OR (sortLower = toLower($afterName) AND (sortName > $afterName OR (sortName = $afterName AND h.tapestryKey > $afterKey)))
     RETURN ${R.nodeColumns('h')}, h.retired AS retired, sortName, sortLower, EXISTS { MATCH (h)-[:${T.INIT}]->(:Superset) } AS hasSuperset
     ORDER BY sortLower, sortName, tapestryKey
     LIMIT ${limit}`;
}

/** One concept's counts: its sets and properties, whoever wrote them, and its elements from the point of view. */
async function countsOf(read, T, key, trust) {
  const { sets, properties } = await countParts(read, key);
  const { seen, kept } = await countElements(read, T, { fromConcept: true, direct: false }, { key, ...trust });
  return { sets, properties, elements: kept, leftOut: Math.max(0, seen - kept) };
}

const COUNTS = {
  type: 'object',
  required: ['sets', 'properties', 'elements', 'leftOut'],
  description: "The concept's counts, when counts was asked",
  properties: {
    sets: { type: 'integer', minimum: 0, description: 'Every set its class thread reaches from its superset, to any depth, the superset included' },
    properties: { type: 'integer', minimum: 0, description: 'Every property node that reaches its primary property through property membership, to any depth, the primary property included' },
    elements: { type: 'integer', minimum: 0, description: 'The elements its class thread reaches that the point of view keeps, each once: graph list-elements\' kept' },
    leftOut: { type: 'integer', minimum: 0, description: 'The elements the point of view leaves out: graph list-elements\' leftOut' },
  },
};

const READINGS = ['is-word', 'reaches-word', 'outside', 'under-none', 'no-superset'];
const REF = {
  type: 'object',
  required: ['tapestryKey', 'name'],
  properties: {
    tapestryKey: { type: 'string', nullable: true, description: 'Its tapestryKey; null when it has none or the placeholder {}' },
    name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
  },
};
const PLACEMENT = {
  type: 'object',
  required: ['reading', 'chain', 'steps'],
  description: 'Where the concept sits under the concept word, when placement was asked',
  properties: {
    reading: { type: 'string', enum: READINGS, description: 'is-word, reaches-word, outside, under-none or no-superset' },
    chain: {
      type: 'array',
      description: 'The concepts it sits under, nearest first; empty for is-word, under-none and no-superset',
      items: {
        type: 'object',
        required: ['tapestryKey', 'name'],
        properties: {
          tapestryKey: { type: 'string', description: "The concept header's tapestryKey" },
          name: { type: 'string', nullable: true, description: 'Its name; null when it has none' },
        },
      },
    },
    steps: {
      type: 'array',
      description: "One step for each concept of the chain, in the same order: the superset it climbs from and the node that holds that superset directly on the way up",
      items: {
        type: 'object',
        required: ['superset', 'set'],
        properties: {
          superset: { ...REF, description: 'The superset of the concept below, where the step starts' },
          set: { ...REF, description: 'The node that holds that superset directly through the class thread, on the way up to a superset of the concept above' },
        },
      },
    },
  },
};

const CONCEPT = {
  type: 'object',
  required: [...R.NODE.required, 'description', 'names', 'hasSuperset', 'asSource'],
  description: "A concept: its header as a node, answered (C3), with its names, its description and whether it has a superset, and its counts and its placement when asked",
  properties: {
    ...R.NODE.properties,
    names: {
      type: 'object',
      required: ['singular', 'plural'],
      description: "The concept's names: its names tag, else its json tag's conceptHeader.oNames, else the header's name for the singular",
      properties: {
        singular: { type: 'string', nullable: true, description: 'Its singular name; null when it has none' },
        plural: { type: 'string', nullable: true, description: 'Its plural name; null when it has none' },
      },
    },
    hasSuperset: { type: 'boolean', description: 'Whether the header points to a superset through the class thread\'s initiation; false exactly when placement reads no-superset' },
    asSource: { type: 'string', nullable: true, enum: ['reserved-source', 'no-superset', null], description: 'null when graph enumerate takes this concept as a source; else the refusal it gives: reserved-source or no-superset' },
    description: { type: 'string', nullable: true, description: "The concept's description: its description tag, else its json tag's conceptHeader.description; null when it has none" },
    counts: COUNTS,
    placement: PLACEMENT,
    takes: { type: 'boolean', description: "With takes: whether graph add-to-concept and graph create-element take elements into it as the concept; false for a concept keyed word or graphContext (reserved-key), one with no superset (no-superset), one whose elements another operation makes (made-elsewhere), or one its weft retired (retired-concept)" },
    retired: { type: 'string', description: 'Only on a concept a newer version of its weft retired: the weft and version, such as dogs 2, or the weft alone when an update skipped versions. What is in it stays, and it takes nothing new' },
    authorAs: { type: 'string', enum: ['assistant', 'owner', 'another', 'none'], description: "With identity: whose it is: the instance's assistant's, its owner's own key's, another author's, or no author's on record" },
    firmware: { type: 'boolean', description: 'With identity: whether it comes with the firmware' },
    nameKeyed: { type: 'boolean', description: 'With identity: whether the server finds it by its singular name, so its singular name may not change' },
    key: { type: 'string', nullable: true, description: "With identity: its concept key, what its elements' JSON is filed under" },
    slug: { type: 'string', nullable: true, description: 'With identity: its slug' },
    keyFollowsName: { type: 'boolean', description: "With identity: whether its JSON holds no key, so its key is its singular name's and a rename moves it" },
    slugFollowsName: { type: 'boolean', description: "With identity: whether it has no slug tag and its JSON no slug, so its slug is its singular name's and a rename moves it" },
    atomsOnly: { type: 'boolean', description: 'With identity: whether graph create-atoms alone makes its elements, so it takes no element and no set by hand: true for atom and tapestry value, false for every other concept' },
  },
};

module.exports = {
  group: 'graph',
  name: 'list-concepts',
  kind: 'read',
  access: 'owner-and-admins',
  summary: 'Every concept header, in name order, or one, with its names and its description, and on request its counts and where it sits under the concept word',
  description: [
    'Every concept header of the graph: each node labelled ConceptHeader, or ListHeader for one the nostr import brought in, with a tapestryKey other than the placeholder {}, once, with a superset or with none, whether or not it has a signed record; the point of view (below) decides which count. A header with no superset counts 0 sets and 0 elements.',
    "Read from a point of view: the owner's by default. A concept counts when its header has no author, when its author is the instance's assistant or its owner, or when the owner's web of trust scores its author above the verified cutoff (GrapeRank's influence, above VERIFIED_FOLLOWERS_INFLUENCE_CUTOFF). `pov=everyone` counts every author's claims. The answer says how many concepts the point of view kept and left out, across the whole list.",
    'With `concept`, a concept header\'s tapestryKey, the answer holds that header\'s row alone, judged by the point of view as every row is: a header the point of view leaves out answers no row, with leftOut 1. A key that names no node is refused unknown-node, and a node that is no concept header not-a-concept, as graph list-elements refuses them. The cursor is then null.',
    '`concepts` holds the page, each concept as { tapestryKey, name, address, author, own, names, hasSuperset, asSource, description }. `names` is { singular, plural }: its names tag, else its json tag\'s conceptHeader.oNames, else the header\'s name for the singular, as graph describe-concept reads them; a form it holds nowhere is null. `hasSuperset` says whether the header points to a node labelled Superset through the class thread\'s initiation. `asSource` is null when graph enumerate takes the concept as a source, else the refusal it gives: reserved-source for one keyed word or graphContext, no-superset for one with no superset or more than one. With `identity`, it also carries `authorAs` (assistant, owner, another or none, by who its header records as its author), `firmware` (whether it comes with the firmware), `nameKeyed` (whether the server finds it by its singular name), `key` and `slug` (its concept key and slug), and `keyFollowsName` and `slugFollowsName` (whether its JSON holds no key, and whether it has no slug tag and no slug in its JSON, so a rename moves them), and `atomsOnly` (whether `graph create-atoms` alone makes its elements, as for atom and tapestry value, so it takes no element and no set by hand). Its description is its description tag, else its json tag\'s conceptHeader.description, as graph describe-concept reads it; null when it has none or an empty one. With `counts`, it also carries { sets, properties, elements, leftOut }, and the answer says `counted`. `sets` counts every set the class thread reaches from the superset, to any depth, the superset included. `properties` counts every property node that reaches a primary property of the concept through property membership, to any depth, the primary property included; a field of the JSON schema with no property node counts for nothing. `elements` and `leftOut` are graph list-elements\' kept and leftOut for the concept. Sets and properties count whoever wrote them, and the point of view decides the elements. The counts go through every superset and every primary property a concept has, and take each node once. A node with no tapestryKey, or the placeholder {}, counts in none of the three.',
    "graph describe-concept gives a concept's properties by another rule. Its `properties` lists the nodes below the primary property, is null with two primary properties, leaves out a node under two parents or more than 32 levels down, and keeps a node keyed {}. This read's `properties` counts the primary property, counts through each of two primary properties, counts a node under two parents or more than 32 levels down, and leaves out a node keyed {}. GET /api/concept-graph/summaries counts the primary property alone.",
    "With `placement`, each concept also carries { reading, chain, steps }: where it sits under the concept word. A concept sits under another when its superset sits inside a set of the other, through the class threads. `reading` is is-word for the concept word itself; reaches-word when a chain of concepts above it reaches the word; outside when one stops short of it; under-none when no concept stands above it; no-superset for a header with no superset. `chain` lists the concepts above it, nearest first, each as { tapestryKey, name }: a chain that reaches the word when one does, with the fewest steps; otherwise the fewest steps to the first concept that sits under no other. Between chains of equal length the names decide, from A to Z, compared without case, then as written, then by tapestryKey. A chain names no concept twice, and a loop ends it. Where every concept above sits under another, only loops, the chain goes to the last concept the walk reached. `chain` is empty for is-word, under-none and no-superset. `steps` gives each concept of the chain its step, in the same order, as { superset, set }, each { tapestryKey, name }: the superset of the concept below and the node that holds it directly on a way up to a superset of the concept above that passes no other concept's superset. With several, the superset comes first, then the holder, each by name from A to Z without case, then as written, then by tapestryKey; a key or a name it cannot read is null. With placement, the answer also says `word`, the concept word's tapestryKey, or null when the graph has none. Placement is structure: it reads every author's headers and sets, whatever the point of view, and it reads no element.",
    "With `takes`, each concept also carries `takes`, true or false: whether `graph add-to-concept` and `graph create-element` take elements into it as the concept. It is false for a concept keyed word or graphContext (`reserved-key`), one with no superset (`no-superset`), one whose elements another operation makes (`made-elsewhere`), and one a newer version of its weft retired (`retired-concept`), by the rule those writes refuse by; without `takes`, no row carries it. A retired concept always carries `retired`, the weft and version that retired it.",
    "Up to `limit` concepts a page, by name from A to Z compared without case, then by the name as written, then by tapestryKey; a concept with no name comes last. A concept's name is its tapestryValue, else its name. Pass the answer's `cursor` to get the next page; it is null on the last. A cursor works only with the `concept`, the `counts`, the `placement`, the `identity` and the `pov` that gave it. A concept renamed between two pages can move: to a page already read, so it is missed, or to one still to come, so it shows twice. A concept that stands under the same name through every page is answered exactly once; one added between pages before the cursor is not answered, and one added after it is.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, description: "A concept header's tapestryKey: answer that concept's row alone" },
    counts: { schema: { type: 'boolean', default: false }, description: "Add each concept's counts: its sets, its properties, and its elements from the point of view" },
    placement: { schema: { type: 'boolean', default: false }, description: 'Add where each concept sits under the concept word: its reading, its chain and its steps; the answer then says word' },
    takes: { schema: { type: 'boolean', default: false }, description: 'Add whether graph add-to-concept and graph create-element take elements into each concept as the concept' },
    identity: { schema: { type: 'boolean', default: false }, description: "Add whose each concept is, whether it is firmware's or kept for its name, its slug and concept key, whether each follows its singular name, and whether graph create-atoms alone makes its elements" },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: 'A page of the concepts in name order, each with its names and its description and, when asked, its placement, whether they carry counts, the point of view and what it kept and left out, the concept word with placement, and the cursor for the next page (null on the last)',
    schema: {
      type: 'object',
      required: ['pov', 'kept', 'leftOut', 'counted', 'concepts', 'cursor'],
      properties: {
        pov: R.POV,
        kept: { type: 'integer', minimum: 0, description: 'How many concepts the point of view kept, across the whole list' },
        leftOut: { type: 'integer', minimum: 0, description: 'How many it left out, across the whole list' },
        counted: { type: 'boolean', description: 'Whether each concept carries its counts' },
        concepts: { type: 'array', items: CONCEPT, description: 'This page of the concepts, in name order' },
        word: { type: 'string', nullable: true, description: "With placement: the concept word's tapestryKey; null when the graph has none" },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor for the next page; null on the last' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, NOT_A_CONCEPT, R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const concept = inputs.concept || null;
    const counts = inputs.counts === true;
    const placement = inputs.placement === true;
    const takes = inputs.takes === true;
    const identity = inputs.identity === true;
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-concepts' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const pov = await R.resolvePov(read, inputs.pov);
    // identity joins the scope only when asked, so a cursor without it reads as it always has.
    const scope = R.scopeOf(identity ? [counts, placement, pov.name, concept, 'identity'] : [counts, placement, pov.name, concept]);
    const after = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, isPosition) : null;
    if (concept) await conceptNode(read, concept);

    const T = types();
    const trust = concept ? { ...R.trustParams(pov), concept } : R.trustParams(pov);
    const total = await read(countOf(!!concept), trust);
    const seen = total.length ? asCount(total[0].seen) : 0;
    const kept = total.length ? asCount(total[0].kept) : 0;
    const rows = await read(pageOf(T, limit + 1, !!concept), { ...trust, afterName: after ? after[0] : null, afterKey: after ? after[1] : null });
    const page = R.pageOf(rows, limit, (last) => R.encodeCursor(READ, scope, [typeof last.sortName === 'string' ? last.sortName : null, last.tapestryKey]));

    const described = new Map((await headersByKey(read, page.items.map((row) => row.tapestryKey))).map((h) => [h.key, h]));
    const supersets = new Map(page.items.length ? (await read(SUPERSETS_OF(T), { keys: page.items.map((row) => row.tapestryKey) })).map((r) => [r.key, asCount(r.supersets)]) : []);
    const placed = placement ? await placementGraph(read) : null;
    const text = (x) => (typeof x === 'string' && x !== '' ? x : null);
    const concepts = [];
    for (const row of page.items) {
      const c = R.nodeOf(row, pov.own);
      const h = described.get(row.tapestryKey);
      c.names = { singular: text(h && h.names.singular), plural: text(h && h.names.plural) };
      c.hasSuperset = row.hasSuperset === true;
      c.asSource = sourceRefusal({ oKey: h ? h.oKey : null, supersets: supersets.get(row.tapestryKey) || 0 });
      c.description = text(h && h.description);
      if (text(row.retired)) c.retired = row.retired;
      if (counts) c.counts = await countsOf(read, T, row.tapestryKey, R.trustParams(pov));
      if (placed) c.placement = placementOf(row.tapestryKey, placed);
      if (takes) c.takes = addRefusalOf({ oKey: (h && h.oKey) || null, uuid: (h && h.uuid) || null, hasSuperset: c.hasSuperset, retired: row.retired }) === null;
      if (identity) {
        c.authorAs = R.authorAs(row.author, false).as;
        c.firmware = isFirmware(row.address);
        c.nameKeyed = nameKeyed(c.names.singular);
        c.key = text(h && h.oKey);
        c.slug = text(h && h.slug);
        c.keyFollowsName = !h || h.keyFollowsName;
        c.slugFollowsName = !h || h.slugFollowsName;
        c.atomsOnly = holdsNoWords(row.address);
      }
      concepts.push(c);
    }
    const answer = {
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      kept,
      leftOut: Math.max(0, seen - kept),
      counted: counts,
      concepts,
      cursor: page.cursor,
    };
    if (placed) answer.word = placed.wordKey || null;
    return answer;
  },
};
