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
 */

const graph = require('../../graph');
const R = require('../../reads');
const { refusal } = require('../../refusal');
const { WALK } = require('../rules/_rules');
const { KEY_PATTERN } = require('./_nodes');
const { types, walkOf } = require('./_walk');
const W = require('./_misfits');

const READ = 'graph list-misfits';
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node', status: 404, when: 'A concept that names no node of the graph (a change entry is not one)' });
const NOT_A_CONCEPT = Object.freeze({ code: 'not-a-concept', status: 409, when: "A concept that isn't a concept header (a node labelled ConceptHeader, or ListHeader for one the nostr import brought in): this lists a concept's misfits; for a set or a superset, the refusal names its concept" });
const NO_SCHEMA = Object.freeze({ code: 'no-schema', status: 409, when: "The concept's JSON schema is missing, can't be read, or doesn't compile, so no element can be judged against it; the refusal says why" });

const asCount = (x) => (typeof x === 'number' ? x : x && typeof x.toNumber === 'function' ? x.toNumber() : Number(x) || 0);
const count = (n) => n.toLocaleString('en-US');

module.exports = {
  group: 'graph',
  name: 'list-misfits',
  kind: 'read',
  access: 'owner-and-admins',
  summary: "A concept's elements that don't fit it now, by its schema or by the values its enumerated fields allow, each with its problems, from a point of view",
  description: [
    "The elements of a concept (`concept`, its header's tapestryKey) that don't fit it now, judged at the call. Every node its class thread reaches, through its sets, each once, as graph list-elements lists them, is judged as the element writes judge one: its JSON as the graph holds it, the node's json tag, or, for a node kept beside another author's letter or firmware's file, that JSON with this instance's sections from tapestryOwnSections laid over it. Never the derived cache (its tapestryJson), which lags the graph until cache rebuild (A10.36). Two rules judge it: element-fits-schema (the JSON fits the concept's schema; problems only about graphContext, which the derive step builds, are set aside) and enumerated-value-allowed (each enumerated field holds a value its link allows). They are the two that graph add-to-concept and graph update-node let through with tolerate, so whatever tolerate let in can be found again. Only this concept is judged, not the element's other concepts.",
    "Each element that doesn't fit is named once, with its tapestryKey, name, address, author and own, where its section for the concept is kept (`keptIn`: json-tag or beside), and its findings: each { rule, code, concept, message, problems } in the words a refusal of that rule uses, as tolerated lists them. Elements that fit aren't named. A fix with graph update-node shows on the next call. Two kinds of element can't be judged, and are named apart, with no findings and a problem saying why: `no-json`, a node with no json tag and no section kept beside it, whose JSON isn't built yet; and `unreadable-json`, JSON that can't be read (json tags that differ, JSON that doesn't parse, a missing LMDB entry, JSON that isn't an object, or tapestryOwnSections that isn't JSON of an object). `notJudged` counts them, never as misfits.",
    "Read from a point of view, as graph list-elements reads: the owner's by default, or every author's with `pov=everyone`. `kept` and `leftOut` count the whole list. A value an enumerated field holds is always judged from the owner's point of view, whatever `pov` is, as enumerated-value-allowed judges it.",
    `It walks the elements in tapestryKey order, ${count(WALK.read)} at a time, and stops when the next element it names doesn't fit the page of \`limit\` (page-full), when it has handled ${count(WALK.items)} elements (item-limit), or after ${WALK.ms / 1000} seconds (time-limit), looked at between reads; \`stopped\` says which. A page may hold fewer than \`limit\`, or none, and still have a cursor: pass it to carry on, with the same concept and pov. \`judged\`, \`misfits\` and \`notJudged\` count from the first page to the end of this one, and are the totals on the last, whose cursor and stopped are null. It changes nothing and records nothing.`,
    "One concept at a time: running these two rules over the whole graph is rules check's, still to come (A10.31).",
  ].join('\n\n'),
  inputs: {
    concept: { required: true, schema: { type: 'string', pattern: KEY_PATTERN }, description: "A concept header's tapestryKey: list the concept's elements that don't fit it now" },
    pov: R.POV_INPUT,
    limit: R.LIMIT_INPUT,
    cursor: R.CURSOR_INPUT,
  },
  result: {
    description: "A page of the concept's elements that don't fit it now, and of those that can't be judged, the point of view, the counts so far, why the call stopped, and the cursor to carry on with (both null on the last page)",
    schema: {
      type: 'object',
      required: ['concept', 'pov', 'kept', 'leftOut', 'judged', 'misfits', 'notJudged', 'elements', 'stopped', 'cursor'],
      properties: {
        concept: {
          type: 'object',
          required: ['tapestryKey', 'name'],
          description: 'The concept listed',
          properties: {
            tapestryKey: { type: 'string', description: "Its header's tapestryKey" },
            name: { type: 'string', nullable: true, description: "Its header's name, or null when it has none" },
          },
        },
        pov: R.POV,
        kept: { type: 'integer', minimum: 0, description: 'How many elements the point of view kept, across the whole list' },
        leftOut: { type: 'integer', minimum: 0, description: 'How many it left out, across the whole list' },
        judged: { type: 'integer', minimum: 0, description: 'How many elements were judged so far, from the first page to the end of this one: the total on the last page' },
        misfits: { type: 'integer', minimum: 0, description: "How many of them don't fit, so far" },
        notJudged: {
          type: 'object',
          required: ['noJson', 'unreadable'],
          description: "How many elements couldn't be judged so far, by why",
          properties: {
            noJson: { type: 'integer', minimum: 0, description: 'With no json tag and no section kept beside them (no-json)' },
            unreadable: { type: 'integer', minimum: 0, description: "Whose JSON can't be read (unreadable-json)" },
          },
        },
        elements: { type: 'array', items: W.elementSchema(), description: "This page of the elements that don't fit, and of those that can't be judged, in tapestryKey order" },
        stopped: { type: 'string', nullable: true, enum: [...W.STOPS, null], description: `Why the call stopped before the end: page-full, the next element it names doesn't fit the page; item-limit, it handled ${count(WALK.items)} elements; time-limit, ${WALK.ms / 1000} seconds passed. Null on the last page` },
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
    const counted = await read(
      `${walkOf(T, { fromConcept: true, direct: false })}
       WITH DISTINCT e
       WHERE e.tapestryKey IS NOT NULL AND e.tapestryKey <> '{}'
       ${R.trust('e')}
       RETURN count(e) AS seen, count(CASE WHEN counts THEN 1 END) AS kept`,
      { key, ...R.trustParams(pov) },
    );
    const seen = counted.length ? asCount(counted[0].seen) : 0;
    const kept = counted.length ? asCount(counted[0].kept) : 0;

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
