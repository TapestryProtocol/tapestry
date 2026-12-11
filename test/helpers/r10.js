'use strict';
/**
 * The firmware's R10, judged over a fake graph for the nodes a test names (story graph-operations-first-slice #104, ADR
 * graph-operations-first-slice/0104 Decision 17). `rules check-brain` doesn't run R10, and the folder that holds its
 * rules may not change in this epic, so the suites judge the story's graphs with this reading of the firmware
 * specification engine's check (its engine.js:102-107), held to the engine's own answers case by case
 * (test/operations/graph/word-link.test.js, WL0). It goes when R10 is built.
 *
 *   r10Breaks(state, { word, jsonSchema, nodes }) → the tapestryKeys of `nodes` that break R10, in the order given
 *
 * `state` is test/helpers/graphFake.js's shape ({ nodes: [{ eid, labels, props }], rels: [{ type, from, to }] }).
 * `word` and `jsonSchema` are the tapestryKeys of the word concept's header and of the JSON schema concept's header.
 *   - A node is in a concept when a path runs from the concept's header by IS_THE_CONCEPT_FOR, down any number of
 *     IS_A_SUPERSET_OF links, each node once, then by HAS_ELEMENT to it.
 *   - A concept's intension is a JSON schema when a node whose IS_THE_JSON_SCHEMA_FOR link ends at its header is in the
 *     JSON schema concept.
 *   - A node breaks R10 when it is in word and also in a concept other than word whose intension is no JSON schema, or
 *     when it is in neither: R10 says a node is an instance of word exactly when the intension of each other concept it
 *     is an instance of is a JSON schema.
 * With no JSON schema concept in the graph no intension is a JSON schema here, so an element of word that is also in
 * another concept breaks R10, as owedWordLink in src/operations/catalog/graph/_concepts.js owes no concept the link
 * there. The engine reads such a graph the other way: until that concept is in, it takes every intension for a JSON
 * schema (its engine.js:103-106, :138) and names nothing. No install leaves such a graph, and graph create-concept
 * refuses not-installed on one (ADR 0104 Decision 2).
 * With no word header in the graph it answers [], as the engine runs R10 only on a graph that holds word. It judges
 * only the nodes it is given: firmware's own nodes fall short of R10 on firmware 1.0.0 (ADR 0104 Context 10).
 */

const INIT = 'IS_THE_CONCEPT_FOR';
const PROP = 'IS_A_SUPERSET_OF';
const TERM = 'HAS_ELEMENT';
const SCHEMA = 'IS_THE_JSON_SCHEMA_FOR';

function index(state) {
  const byKey = new Map();
  const byEid = new Map();
  for (const n of state.nodes) {
    if (n.labels && n.labels.includes('GraphChange')) continue;
    byEid.set(n.eid, n);
    if (n.props && typeof n.props.tapestryKey === 'string') byKey.set(n.props.tapestryKey, n);
  }
  const out = new Map();
  const into = new Map();
  for (const r of state.rels) {
    if (!byEid.has(r.from) || !byEid.has(r.to)) continue;
    const o = `${r.from}|${r.type}`;
    const i = `${r.to}|${r.type}`;
    if (!out.has(o)) out.set(o, []);
    if (!into.has(i)) into.set(i, []);
    out.get(o).push(r.to);
    into.get(i).push(r.from);
  }
  return { byKey, byEid, outOf: (eid, type) => out.get(`${eid}|${type}`) || [], intoOf: (eid, type) => into.get(`${eid}|${type}`) || [] };
}

/** The eids of the nodes in the concept whose header has eid `h`. */
function membersOf(ix, h) {
  const seen = new Set();
  let frontier = ix.outOf(h, INIT);
  for (const s of frontier) seen.add(s);
  while (frontier.length) {
    const next = [];
    for (const x of frontier) for (const y of ix.outOf(x, PROP)) if (!seen.has(y)) { seen.add(y); next.push(y); }
    frontier = next;
  }
  const members = new Set();
  for (const x of seen) for (const e of ix.outOf(x, TERM)) members.add(e);
  return members;
}

function r10Breaks(state, { word, jsonSchema, nodes }) {
  const ix = index(state);
  const w = ix.byKey.get(word);
  if (!w) return [];
  const js = ix.byKey.get(jsonSchema);
  const schemas = js ? membersOf(ix, js.eid) : new Set();
  const headers = [...new Set(state.rels.filter((r) => r.type === INIT && ix.byEid.has(r.from)).map((r) => r.from))];
  const inWord = membersOf(ix, w.eid);
  const others = headers.filter((h) => h !== w.eid).map((h) => ({
    members: membersOf(ix, h),
    jsonSchema: ix.intoOf(h, SCHEMA).some((j) => schemas.has(j)),
  }));
  const out = [];
  for (const key of nodes) {
    const n = ix.byKey.get(key);
    if (!n) continue;
    const word_ = inWord.has(n.eid);
    const otherNoSchema = others.some((c) => !c.jsonSchema && c.members.has(n.eid));
    if ((word_ && otherNoSchema) || (!word_ && !otherNoSchema)) out.push(key);
  }
  return out;
}

module.exports = { r10Breaks };
