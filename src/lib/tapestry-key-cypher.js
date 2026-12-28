'use strict';
/**
 * A tapestryKey on every node (story graph-operations-foundation #3, ADR graph-operations-foundation/0003).
 *
 * Every node carries the label TapestryNode and a tapestryKey, set once and never changed (BIBLE §29, design D6). On
 * firmware v1 it is a random v4 UUID. On firmware v2 it is the node's number in fibercode (ADR fibercode-v2/0003). Neo4j 5
 * Community enforces uniqueness only per label, so the rule tapestry_key holds the keys of every TapestryNode node, and
 * tapestry_node_uuid indexes their addresses. `lifecycle migrate --migration tapestry-keys` makes both (ADR Decision 1).
 *
 * keyNode(v) is the Cypher fragment each statement that makes a node puts after the clause that makes it, in the same
 * statement (Decision 8). It gives the node the label and a key only where either is missing, so a statement that
 * touches the same node again writes nothing, and a node that has no key gets one. Shell scripts and APOC command files
 * carry the v1 text written out. test/operations/lifecycle/tapestry-key-paths.test.js checks every path.
 *
 * numberNode(v) is what keyNode gives on v2: the next number of the series the node's label puts it in, taken from that
 * series' counter, (:TapestryCounter {name, first, next}). A counter only goes up, so a deleted node's number is never
 * given again. A counter carries GraphChange too, the label every rule, read and write leaves out already, and no `at`, so
 * history skips it. Its own key is counter#<n>. The series:
 *   local    what can be in the concept graph: this instance's own weft, whose numbers fill one block (LOCAL_FIRST on)
 *   tag, change, person, card   the app's bookkeeping, in no weft: tag nodes, change entries, people, the trust cards
 */

const LABEL = 'TapestryNode';
const KEY_RULE = 'tapestry_key';
const UUID_INDEX = 'tapestry_node_uuid';
const COUNTER = 'TapestryCounter';
const COUNTER_RULE = 'tapestry_counter';
const LOCAL = 'local';
/** Block 100, the first of those fibercode keeps for a tapestry a tool starts. 1 to 99 are for named wefts (SPEC.md). */
const LOCAL_FIRST = 10000000;
/** Each label kept out of `local`, and its series. */
const BOOKKEEPING = Object.freeze({ NostrEventTag: 'tag', GraphChange: 'change', NostrUser: 'person', SetOfNostrUserWotMetricsCards: 'card', NostrUserWotMetricsCard: 'card' });
const SERIES = Object.freeze([LOCAL, ...new Set(Object.values(BOOKKEEPING))]);
const VARIABLE = /^[A-Za-z_][A-Za-z0-9_]*$/;

const named = (v, by) => { if (typeof v !== 'string' || !VARIABLE.test(v)) throw new Error(`${by}: ${JSON.stringify(v)} is not a Cypher variable name`); };

/** The v2 fragment. The first SET takes the counter's lock, so two writes at once can't read the same number. */
function numberNode(v) {
  named(v, 'numberNode');
  const c = `${v}_counter`;
  const series = Object.entries(BOOKKEEPING).map(([label, name]) => `WHEN ${v}:${label} THEN '${name}'`).join(' ');
  return `FOREACH (_ IN CASE WHEN ${v}.tapestryKey IS NULL OR ${v}.tapestryKey = '{}' THEN [1] ELSE [] END |
    MERGE (${c}:${COUNTER} {name: CASE ${series} ELSE '${LOCAL}' END})
      ON CREATE SET ${c}:GraphChange:${LABEL}, ${c}.tapestryKey = 'counter#' + CASE ${c}.name ${SERIES.map((name, i) => `WHEN '${name}' THEN '${i + 1}'`).join(' ')} END
    SET ${c}.locked = true
    SET ${c}.next = coalesce(${c}.next, CASE ${c}.name WHEN '${LOCAL}' THEN ${LOCAL_FIRST} ELSE 1 END)
    SET ${v}.tapestryKey = ${c}.name + '#' + toString(${c}.next)
    SET ${c}.next = ${c}.next + 1)
  FOREACH (_ IN CASE WHEN NOT ${v}:${LABEL} THEN [1] ELSE [] END | SET ${v}:${LABEL})`;
}

/** The fragment that gives node variable `v` the label and a key where either is missing. */
function keyNode(v) {
  named(v, 'keyNode');
  if (process.env.TAPESTRY_FIRMWARE === 'v2') return numberNode(v);
  return `FOREACH (_ IN CASE WHEN NOT ${v}:${LABEL} OR ${v}.tapestryKey IS NULL OR ${v}.tapestryKey = '{}' THEN [1] ELSE [] END |
    SET ${v}:${LABEL},
        ${v}.tapestryKey = CASE WHEN ${v}.tapestryKey IS NULL OR ${v}.tapestryKey = '{}' THEN randomUUID() ELSE ${v}.tapestryKey END)`;
}

module.exports = { keyNode, numberNode, LABEL, KEY_RULE, UUID_INDEX, COUNTER, COUNTER_RULE, LOCAL, LOCAL_FIRST, SERIES };
