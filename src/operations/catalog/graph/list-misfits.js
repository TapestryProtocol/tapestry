'use strict';
/**
 * graph list-misfits — a concept's elements that don't fit it now, by its schema or by the values its enumerated fields
 * allow, each with its problems, from a point of view (story dlist-watchlist #3; ADR dlist-watchlist/0003). A read: it
 * opens no write transaction, writes nothing, records no change entry and signs nothing (Decision 1).
 *
 * It checks its inputs (Decision 5): the concept, a concept header, with a schema rule 7 can judge against; the point of
 * view; the cursor. It counts what the point of view keeps and leaves out, across the whole list, as graph
 * list-elements counts it, and hands the rest to _misfits.js's walk with WALK's bounds (Amendment 1), whose `next` it
 * gives as the cursor.
 *
 * With no concept it judges every concept (story graph-operations-first-slice #78; ADR graph-operations-first-slice/0078):
 * each node some concept's class thread reaches, against every concept that reaches it, firmware's own nodes counted and
 * listed apart. It counts the reached nodes (_walk.js's WG0) and the concepts (WG2), and hands the walk to
 * _allMisfits.js's walkAll, under a cursor scope no single concept can have. A named concept's path is as it was.
 */

const graph = require('../../graph');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const { WALK } = require('../rules/_rules');
const { KEY_PATTERN } = require('./_nodes');
const { types, countElements, reachedCountOf, asCount } = require('./_walk');
const W = require('./_misfits');
const A = require('./_allMisfits');

const READ = 'graph list-misfits';
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A concept that names no node of the graph (a change entry is not one)' });
const NOT_A_CONCEPT = Object.freeze({ code: 'not-a-concept', status: 409, when: "A concept that isn't a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in): this lists a concept's misfits; for a set or a superset, the refusal names its concept" });
const NO_SCHEMA = Object.freeze({ code: 'no-schema', status: 409, when: "The concept's JSON schema is missing, can't be read, or doesn't compile, so no element can be judged against it; the refusal says why" });

const count = (n) => n.toLocaleString('en-US');

/** The counts of nodes that couldn't be judged, by why. */
function notJudgedSchema(description) {
  return {
    type: 'object',
    required: ['noJson', 'unreadable'],
    description,
    properties: {
      noJson: { type: 'integer', minimum: 0, description: 'With no json tag and no section kept beside them (no-json)' },
      unreadable: { type: 'integer', minimum: 0, description: "Whose JSON can't be read (unreadable-json)" },
    },
  };
}

/**
 * The call with no concept (ADR graph-operations-first-slice/0078 Implementation notes): the point of view, the cursor
 * under the whole-graph scope, WG0 and WG2, then walkAll with WALK's bounds, answered as Decision 5's table gives it.
 * The scope's first part, 'every-concept', is never a tapestryKey, so no single concept's cursor is taken here, nor this
 * one there; and the position must hold firmware's counts.
 */
async function everyConcept(read, T, inputs, limit) {
  const pov = await R.resolvePov(read, inputs.pov);
  const scope = R.scopeOf(['every-concept', pov.name]);
  const from = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, A.isWholePosition) : null;
  const params = R.trustParams(pov);
  const counted = await read(reachedCountOf(T), params);
  const seen = counted.length ? asCount(counted[0].seen) : 0;
  const kept = counted.length ? asCount(counted[0].kept) : 0;
  const concepts = await read(A.conceptsCountOf(), {});
  const walked = await A.walkAll(read, { pov, limit, from }, { bounds: WALK });
  return {
    concept: null,
    pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
    kept,
    leftOut: Math.max(0, seen - kept),
    judged: walked.counts.judged,
    misfits: walked.counts.misfits,
    notJudged: walked.counts.notJudged,
    elements: walked.page,
    firmware: { ...walked.firmwareCounts, elements: walked.firmwarePage, problem: walked.firmwareProblem },
    concepts: { seen: concepts.length ? asCount(concepts[0].seen) : 0, withSchema: concepts.length ? asCount(concepts[0].withSchema) : 0 },
    conceptsNotJudged: walked.conceptsNotJudged,
    conceptsNotJudgedMore: walked.conceptsNotJudgedMore,
    stopped: walked.stopped,
    cursor: walked.next === null ? null : R.encodeCursor(READ, scope, walked.next),
  };
}

module.exports = {
  group: 'graph',
  name: 'list-misfits',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "The nodes that don't fit their concepts now, by a concept's schema or by the values its enumerated fields allow, each with its problems, from a point of view: one concept's elements, or with no concept every concept's, firmware's own nodes apart",
  description: [
    "With `concept`, the elements of that concept (its header's tapestryKey) that don't fit it now, judged at the call. Every node its class thread reaches, through its sets, each once, as graph list-elements lists them, is judged as the element writes judge one: its JSON as the graph holds it, the node's json tag, or, for a node kept beside another author's letter or firmware's file, that JSON with this instance's sections from tapestryOwnSections laid over it. Never the derived cache (its tapestryJson), which can lag the graph, since no graph operation rebuilds it. Two rules judge it: element-fits-schema (the JSON fits the concept's schema; problems only about graphContext, which the derive step builds, are set aside, and so are those of word's allowed list of wordTypes, which an install by the old route writes into word's schema and which no concept made after it is on) and enumerated-value-allowed (each enumerated field holds a value its link allows). They are the two that graph add-to-concept and graph update-node let through with tolerate, so whatever tolerate let in can be found again. Only this concept is judged, not the element's other concepts.",
    "What it leaves out: it runs only element-fits-schema and enumerated-value-allowed. `rules check-brain` runs the firmware's rules over the whole graph, enumerated-value-allowed among them, and `rules check` runs the old rulebook's word-types-hold-concept-keys, the one rule of it the check still runs. Neither judges element-fits-schema: with no `concept`, this read is the one operation that judges it over the whole graph.",
    "Each element that doesn't fit is named once, with its tapestryKey, name, address, author and own, where its section for the concept is kept (`keptIn`: json-tag or beside), and its findings: each { rule, code, concept, message, problems } in the words a refusal of that rule uses, as tolerated lists them. Elements that fit aren't named. A fix with graph update-node shows on the next call. Two kinds of element can't be judged, and are named apart, with no findings and a problem saying why: `no-json`, a node with no json tag and no section kept beside it, whose JSON isn't built yet; and `unreadable-json`, JSON that can't be read (json tags that differ, JSON that doesn't parse, a missing LMDB entry, JSON that isn't an object, or tapestryOwnSections that isn't JSON of an object). `notJudged` counts them, never as misfits.",
    "Read from a point of view, as graph list-elements reads: the owner's by default, or every author's with `pov=everyone`. `kept` and `leftOut` count the whole list. A value an enumerated field holds is always judged from the owner's point of view, whatever `pov` is, as enumerated-value-allowed judges it.",
    `It walks the elements in tapestryKey order, ${count(WALK.read)} at a time, and stops when the next element it names doesn't fit the page of \`limit\` (page-full), when it has handled ${count(WALK.items)} elements (item-limit), or after ${WALK.ms / 1000} seconds (time-limit), looked at between reads; \`stopped\` says which. A page may hold fewer than \`limit\`, or none, and still have a cursor: pass it to carry on, with the same concept, or none, and the same pov. \`judged\`, \`misfits\` and \`notJudged\` count from the first page to the end of this one, and are the totals on the last, whose cursor and stopped are null. It changes nothing and records nothing.`,
    "With no `concept`, every concept is judged in one walk. Each node that some concept's class thread reaches is judged against every concept that reaches it and has a schema, each concept reading its own section of the node's JSON, which is read once. The point of view picks the nodes, never the concepts: each concept whose thread reaches a node the point of view keeps judges that node, whoever wrote its header, as a named concept is judged whoever wrote it. A node that fails any of them is named once, with its findings, each naming its concept, and each node's `concepts`: every concept that reaches it, and whether the node fits it, is a misfit of it, can't be judged against for want of a schema (`no-schema`), or would have judged it had its JSON been read (`not-judged`). Firmware's own nodes are counted and listed apart under `firmware`, so a person's misfits aren't lost among them. They are the nodes the installed-firmware list names (its concepts' headers, the nodes its install definition lists, and the nodes it installs for the links between its sets) and the installed-firmware record itself. `firmware.problem` says when firmware's nodes couldn't be told apart. With no concept, `limit` is the size of each of the two lists, so a page holds up to twice `limit` nodes, and the call stops page-full when the next node it names has no room in its own list. `concepts` counts the graph's concepts and how many have a JSON schema; a concept with none is judged against nothing. `conceptsNotJudged` names the concepts this call met whose schema is there and can't be used, at most 50. A cursor works only in the mode that gave it: a call with no concept refuses one from a call with a concept, and the other way round.",
    "This read is where the two rules are run over the graph: rules check has no scan for either. After graph link-set, one call with no concept finds every node the link brought into a concept whose section it lacks, and graph add-to-concept gives a node that section.",
  ].join('\n\n'),
  inputs: {
    concept: { schema: { type: 'string', pattern: KEY_PATTERN }, description: "A concept header's tapestryKey: list that concept's elements that don't fit it now. Leave it out to judge every concept, each node against every concept that reaches it" },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: "A page of the nodes that don't fit now, and of those that can't be judged (`elements`): the concept's elements, or with no concept every node a concept reaches but firmware's own, which come under `firmware`; the point of view, the counts so far, why the call stopped, and the cursor to carry on with (both null on the last page)",
    schema: {
      type: 'object',
      required: ['concept', 'pov', 'kept', 'leftOut', 'judged', 'misfits', 'notJudged', 'elements', 'stopped', 'cursor'],
      properties: {
        concept: {
          type: 'object',
          nullable: true,
          required: ['tapestryKey', 'name'],
          description: 'The concept listed; null when none was named and every concept was judged',
          properties: {
            tapestryKey: { type: 'string', description: "Its header's tapestryKey" },
            name: { type: 'string', nullable: true, description: "Its header's name, or null when it has none" },
          },
        },
        pov: R.POV,
        kept: { type: 'integer', minimum: 0, description: 'How many nodes the point of view kept, across the whole list: with no concept, every node a concept reaches' },
        leftOut: { type: 'integer', minimum: 0, description: 'How many it left out, across the whole list' },
        judged: { type: 'integer', minimum: 0, description: "How many nodes were judged so far, from the first page to the end of this one: the total on the last page. With no concept, those judged against at least one concept, firmware's own aside" },
        misfits: { type: 'integer', minimum: 0, description: "How many of them don't fit, so far" },
        notJudged: notJudgedSchema("How many nodes couldn't be judged so far, by why"),
        elements: { type: 'array', items: A.nodeSchema(), description: "This page of the nodes that don't fit, and of those that can't be judged, in tapestryKey order. With no concept, firmware's own nodes aren't here, and each node also has concepts and conceptsMore" },
        firmware: {
          type: 'object',
          required: ['judged', 'misfits', 'notJudged', 'elements', 'problem'],
          description: "Only with no concept: firmware's own nodes, counted and listed apart. They are the nodes the installed-firmware list names (its concepts' headers, the nodes its install definition lists, and the nodes it installs for the links between its sets) and the installed-firmware record itself",
          properties: {
            judged: { type: 'integer', minimum: 0, description: "How many of firmware's own nodes were judged so far" },
            misfits: { type: 'integer', minimum: 0, description: "How many of them don't fit, so far" },
            notJudged: notJudgedSchema("How many of firmware's own nodes couldn't be judged so far, by why"),
            elements: { type: 'array', items: A.nodeSchema(), description: "This page of firmware's own nodes that don't fit, or can't be judged, in tapestryKey order, at most limit" },
            problem: { type: 'string', nullable: true, description: "Why firmware's own nodes couldn't be told apart, when so. With no assistant key, every node is in elements, firmware's concepts' headers too; when firmware's definition can't be read or installed, all but its concepts' headers are. Null otherwise" },
          },
        },
        concepts: {
          type: 'object',
          required: ['seen', 'withSchema'],
          description: "Only with no concept: the graph's concepts",
          properties: {
            seen: { type: 'integer', minimum: 0, description: 'The concept headers in the graph' },
            withSchema: { type: 'integer', minimum: 0, description: 'How many of them have exactly one JSON schema node; a concept with none is judged against nothing' },
          },
        },
        conceptsNotJudged: {
          type: 'array',
          description: "Only with no concept: the concepts this call met whose schema is there and can't be used (more than one JSON schema node, JSON that can't be read or isn't an object, a schema that doesn't compile), by tapestryKey, at most 50; their pairs weren't judged",
          items: {
            type: 'object',
            required: ['tapestryKey', 'name', 'problem'],
            properties: {
              tapestryKey: { type: 'string', description: "The concept header's tapestryKey" },
              name: { type: 'string', nullable: true, description: "Its header's name, or null when it has none" },
              problem: { type: 'string', description: "Why its schema can't be used" },
            },
          },
        },
        conceptsNotJudgedMore: { type: 'boolean', description: 'Only with no concept: true when this call met more than 50 such concepts' },
        stopped: { type: 'string', nullable: true, enum: [...W.STOPS, null], description: `Why the call stopped before the end: page-full, the next node it names doesn't fit its page; item-limit, it handled ${count(WALK.items)} nodes; time-limit, ${WALK.ms / 1000} seconds passed. Null on the last page` },
        cursor: { type: 'string', nullable: true, description: 'Pass it as cursor to carry on from where this call stopped; null on the last page' },
      },
    },
  },
  refusals: [UNKNOWN_NODE, NOT_A_CONCEPT, NO_SCHEMA, R.UNKNOWN_POV, R.INVALID_CURSOR],

  async run(inputs) {
    const key = inputs.concept;
    const limit = inputs.limit;
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`graph list-misfits' limit must be a whole number from 1; got ${JSON.stringify(limit)}`);
    const read = (cypher, params) => graph.read(cypher, params);
    const T = types();
    // With no concept, every concept is judged (ADR graph-operations-first-slice/0078); a named concept's path below is
    // as it was, answer for answer.
    if (key === undefined) return everyConcept(read, T, inputs, limit);

    // 1. The concept: a node, a concept header (Decision 5).
    const found = await read(
      `MATCH (n:TapestryNode {tapestryKey: $key})
       WHERE NOT n:GraphChange
       RETURN n.tapestryKey AS key, coalesce(n.tapestryValue, n.name) AS name, n:ConceptHeader OR n:ListHeader AS isHeader,
              n:Superset AS isSuperset, n:Set AS isSet, n.uuid IS NOT NULL AS hasAddress`,
      { key },
    );
    if (!found.length) throw refusal(UNKNOWN_NODE.code, `No node of this graph has the tapestryKey ${key}, which concept names.`, { input: 'concept' });
    const node = found[0];
    if (!node.isHeader) {
      const setKind = node.hasAddress ? (node.isSuperset ? 'a superset' : node.isSet ? 'a set' : null) : null;
      if (setKind) {
        // The set's concepts, found walking up its class thread.
        const up = await read(
          `MATCH (h)-[:${T.INIT}]->(:Superset)-[:${T.PROP}*0..]->(s:TapestryNode {tapestryKey: $key})
           WHERE h:ConceptHeader OR h:ListHeader
           RETURN DISTINCT h.tapestryKey AS key
           ORDER BY key`,
          { key },
        );
        const concepts = up.map((r) => r.key).filter((k) => typeof k === 'string' && k);
        throw refusal(NOT_A_CONCEPT.code, `${key} is ${setKind}, not a concept header: graph list-misfits lists a concept's misfits.${concepts.length ? ` Pass its concept, ${concepts.join(' or ')}, as concept.` : ''}`, { input: 'concept' });
      }
      throw refusal(NOT_A_CONCEPT.code, `${key} is not a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in): graph list-misfits lists a concept's misfits, so pass a concept header's tapestryKey as concept.`, { input: 'concept' });
    }

    // 2. Its schema: element-fits-schema itself says whether it can judge against it, in its no-schema words, for a
    // schema that is missing, can't be read or doesn't compile. Its write form, over an empty JSON, finds no-schema only
    // then; whatever else it finds about the empty JSON is no one's. Not Sch.schemaOf alone, as the ADR's Implementation
    // notes put it: schemaOf reads the schema but doesn't compile it, and AC4 refuses one that doesn't compile.
    const Sch = require('./_schemas');
    const probe = await Sch.findingsOf(read, W.RULE7, [{ concept: key, json: {} }]);
    const noSchema = probe.find((f) => f.code === NO_SCHEMA.code);
    if (noSchema) throw refusal(NO_SCHEMA.code, noSchema.message, { input: 'concept' });

    // 3. The point of view and the cursor.
    const pov = await R.resolvePov(read, inputs.pov);
    const scope = R.scopeOf([key, pov.name]);
    const from = inputs.cursor ? R.decodeCursor(READ, scope, inputs.cursor, W.isPosition) : null;

    // 4. What the point of view keeps and leaves out, across the whole list, as graph list-elements counts it.
    const { seen, kept } = await countElements(read, T, { fromConcept: true, direct: false }, { key, ...R.trustParams(pov) });

    // 5. The walk, with WALK's bounds.
    const walked = await W.walk(read, { concept: key, pov, limit, from }, { bounds: WALK });
    return {
      concept: { tapestryKey: key, name: typeof node.name === 'string' && node.name ? node.name : null },
      pov: { name: pov.name, observer: pov.observer, cutoff: pov.cutoff, scored: pov.scored },
      kept,
      leftOut: Math.max(0, seen - kept),
      judged: walked.judged,
      misfits: walked.misfits,
      notJudged: walked.notJudged,
      elements: walked.page,
      stopped: walked.stopped,
      cursor: walked.next === null ? null : R.encodeCursor(READ, scope, walked.next),
    };
  },
};
