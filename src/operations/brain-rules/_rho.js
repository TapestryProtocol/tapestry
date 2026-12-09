'use strict';
/**
 * ρ and its instances, as R2 and R8 read them (ADR graph-operations-first-slice/0057 Decision 5, ADR
 * graph-operations-first-slice/0058 Decision 1). In today's graph:
 *   ρ   this instance's relationship type concept: the ConceptHeader at firmwareUuid('relationship-type')
 *   an instance of ρ   an element (HAS_ELEMENT) of a set on ρ's class thread: its superset (IS_THE_CONCEPT_FOR) or a
 *       set under it by IS_A_SUPERSET_OF, up to 12 sets down (the firmware's engine reads any depth)
 *   the type it declares   its json tag's relationshipType.alias, as firmware installs each one
 *
 * ρ's address and the relationship types come from the helpers the graph operations use (catalog/graph/_concepts.js:
 * firmwareUuid, rel, readJson), so a change in how firmware's nodes are found carries over here. Opens nothing at load.
 */

const CONCEPT_SLUG = 'relationship-type';
/** How many sets down from ρ's superset the read looks, as the install's pruning does at most (ADR 0057 Decision 5). */
const DEPTH = 12;

/** The graph operations' helpers, required when first called. */
const concepts = () => require('../catalog/graph/_concepts');

/** How a json tag's value starts when the LMDB store holds the json (src/lib/tapestry-resolve.js, LMDB_PREFIX). */
const LMDB_PREFIX = 'lmdb:';

/** What aliasOf gives for an element whose json the LMDB store couldn't give. */
const UNREADABLE = Symbol('unreadable');

/** The address of this instance's relationship type concept, or null, as the graph operations find a firmware concept. */
const handle = () => concepts().firmwareUuid(CONCEPT_SLUG);

/**
 * The relationship type a type node's json names, or null; UNREADABLE when the LMDB store couldn't give the json: a
 * read of it threw, or the reference found no entry there, or none read as json (ADR 0058 Decision 3). The json is
 * text, or an LMDB reference to an object or to text, read as the graph operations read a json tag (readJson).
 */
function aliasOf(raw) {
  let data;
  try {
    data = concepts().readJson(raw);
  } catch {
    return UNREADABLE;
  }
  // A store that lost the entry, or a graph restored without its store, says nothing of what the element declares.
  if (data === null && typeof raw === 'string' && raw.startsWith(LMDB_PREFIX)) return UNREADABLE;
  const rt = data && typeof data.relationshipType === 'object' ? data.relationshipType : null;
  return rt && typeof rt.alias === 'string' && rt.alias ? rt.alias : null;
}

/**
 * What ρ at `at` declares, read through `read` → { found, aliases, unreadable }: whether ρ's header is in the graph, the
 * set of types its instances name, and whether some instance's json couldn't be read.
 */
async function declared(read, at) {
  const { INIT, PROP, TERM } = concepts().rel();
  const header = await read('MATCH (h:TapestryNode {uuid: $handle}) WHERE h:ConceptHeader RETURN h.tapestryKey AS key LIMIT 1', { handle: at });
  if (!header.length) return { found: false, aliases: new Set(), unreadable: false };
  const rows = await read(
    `MATCH (h:TapestryNode {uuid: $handle}) WHERE h:ConceptHeader
     MATCH (h)-[:${INIT}]->(:Superset)-[:${PROP}*0..${DEPTH}]->()-[:${TERM}]->(e)
     WITH DISTINCT e
     OPTIONAL MATCH (e)-[:HAS_TAG]->(t:NostrEventTag {type: 'json'})
     RETURN e.tapestryKey AS key, t.value AS json`,
    { handle: at },
  );
  const aliases = new Set();
  let unreadable = false;
  for (const r of rows) {
    const alias = aliasOf(r.json);
    if (alias === UNREADABLE) unreadable = true;
    else if (alias) aliases.add(alias);
  }
  return { found: true, aliases, unreadable };
}

/** Why a rule that reads ρ can't run over `scope`, or null. */
function cannotRun(scope, at) {
  if (!(scope && scope.kind === 'graph')) return 'it judges the whole graph, so it runs only with scope graph';
  if (!at) return "this instance has no assistant key, or its firmware has no relationship type concept, so that concept has no address to look up";
  return null;
}

module.exports = { CONCEPT_SLUG, DEPTH, handle, declared, cannotRun };
