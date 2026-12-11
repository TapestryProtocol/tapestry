'use strict';
/**
 * graph list-misfits' run() for a named concept as it stood before story graph-operations-first-slice #78, kept as a
 * fixture: test/operations/graph/list-misfits-whole-graph.test.js (LW19) runs it beside the declaration over the same
 * graph and holds that a call with a concept answers and refuses byte for byte as it did (ADR
 * graph-operations-first-slice/0078 Decision 5). Only run() and what it reads are kept, unchanged but for the paths of
 * its requires; the declaration's words are left out. Nothing loads it but that suite.
 */

const path = require('path');

const SRC = path.resolve(__dirname, '../../../src/operations');
const graph = require(path.join(SRC, 'graph'));
const R = require(path.join(SRC, 'reads'));
const { refusal } = require(path.join(SRC, 'refusal'));
const { WALK } = require(path.join(SRC, 'catalog/rules/_rules'));
const { types, countElements } = require(path.join(SRC, 'catalog/graph/_walk'));
const W = require(path.join(SRC, 'catalog/graph/_misfits'));

const READ = 'graph list-misfits';
const UNKNOWN_NODE = Object.freeze({ code: 'unknown-node' });
const NOT_A_CONCEPT = Object.freeze({ code: 'not-a-concept' });
const NO_SCHEMA = Object.freeze({ code: 'no-schema' });

module.exports = {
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
    const Sch = require(path.join(SRC, 'catalog/graph/_schemas'));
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
