'use strict';
/**
 * A node's relationships, one hop, as graph list-relationships reads them (ADR graph-operations-first-slice/0013
 * Decision 2), and graph describe-node reads its first page each way (story graph-operations-first-slice #66, ADR
 * graph-operations-first-slice/0066 Decision 5): moved here from list-relationships.js, the statements' text unchanged,
 * so the two reads list the same relationships in the same order. pageStatement's check of its limit is new.
 *
 *   patternOf(direction, type)       the opening MATCH for one direction, the type in backticks when one is given
 *   FILTER                           the other end is keyed and no change entry; $loops false leaves out the node's
 *                                    relationships to itself
 *   countStatement(direction, type)  S2: how many there are each way, tags, seen and kept. Its parameters are $key,
 *                                    $loops, $tags and reads.js's trustParams
 *   pageStatement(direction, type, limit)  S3: the relationships the point of view keeps after a position, by type,
 *                                    then the other end's tapestryKey, then the relationship's elementId, `limit` of
 *                                    them (a checked whole number, written into the text: the driver would send a
 *                                    parameter as a float). Its parameters are countStatement's and $afterType,
 *                                    $afterKey and $afterRid
 *
 * A type reaches Cypher's text only after TYPE_PATTERN, in backticks (ADR graph-operations-foundation/0004 Decision 6);
 * nothing else from input does. Like the other _*.js modules, it opens nothing when it loads, and its name starts with
 * `_`, so the loader skips it.
 */

const R = require('../../reads');
const { TYPE_PATTERN } = require('./_nodes');

const TYPE = new RegExp(TYPE_PATTERN);

/** The opening MATCH for one direction, with the type in backticks when one is given. Nothing else comes from input. */
function patternOf(direction, type) {
  if (type !== null && !TYPE.test(type)) throw new Error(`graph list-relationships: ${JSON.stringify(type)} is not a relationship type`);
  const rel = type === null ? '[r]' : `[r:\`${type}\`]`;
  return direction === 'out'
    ? `MATCH (x:TapestryNode {tapestryKey: $key})-${rel}->(m)`
    : `MATCH (x:TapestryNode {tapestryKey: $key})<-${rel}-(m)`;
}

// F: the node at the other end is keyed, and not a change entry. $loops is false only for the incoming statement under
// both, which leaves out the node's relationships to itself: the outgoing statement has answered them.
const FILTER = `WHERE NOT m:GraphChange AND m.tapestryKey IS NOT NULL AND m.tapestryKey <> '{}'
       AND ($loops OR m.tapestryKey <> $key)`;

/** S2, the counts for one direction across the whole list. */
function countStatement(direction, type) {
  return `${patternOf(direction, type)}
       ${FILTER}
       WITH r, m, (NOT $tags AND m:NostrEventTag) AS hidden
       ${R.trust('m', ['r', 'hidden'])}
       RETURN count(CASE WHEN hidden THEN 1 END) AS tags,
              count(CASE WHEN NOT hidden THEN 1 END) AS seen,
              count(CASE WHEN counts AND NOT hidden THEN 1 END) AS kept`;
}

/** S3, a page for one direction: `limit` relationships the point of view keeps after the position given. */
function pageStatement(direction, type, limit) {
  if (!Number.isInteger(limit) || limit < 1) throw new Error(`a page of relationships is a whole number from 1; got ${JSON.stringify(limit)}`);
  return `${patternOf(direction, type)}
       ${FILTER}
         AND ($tags OR NOT m:NostrEventTag)
         AND ($afterType IS NULL OR type(r) > $afterType
              OR (type(r) = $afterType AND (m.tapestryKey > $afterKey
                  OR (m.tapestryKey = $afterKey AND elementId(r) > $afterRid))))
       ${R.trust('m', ['r'])}
       WHERE counts
       RETURN ${R.relationshipColumns('r', 'm')}
       ORDER BY type, tapestryKey, rid
       LIMIT ${limit}`;
}

module.exports = { patternOf, FILTER, countStatement, pageStatement };
