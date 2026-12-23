'use strict';
/**
 * Whether a concept is put together properly: what graph check-concept judges (story concept-health-audit #1; ADR
 * concept-health-audit/0001 Decisions 1 to 3, Amendment 1).
 *
 *   healthOf(read, key, own) → { concept, answer, coreNodes, orphans, propertyTree } for the concept header keyed `key`,
 *     which the caller has checked is one. `own` is the instance's own keys, for each node's `own`.
 *
 * The roles, the walks and the test of what a concept reaches are the Explorer's own (_conceptParts.js, _walk.js), and
 * the property tree's rows are the Node reduction tab's (_reduction.js), so this read can't disagree with those pages.
 * Whether a change to a property could mend fields that differ is the property operations' own test (_properties.js).
 *
 * Like the other _*.js modules, it opens nothing when it loads, and its name starts with `_`, so the loader skips it.
 */

const R = require('../../reads');
const { types, conceptsOf } = require('./_walk');
const { rel, assistant, firmwareUuid, headersByKey } = require('./_concepts');
const { setsWalk, propertiesWalk, coreRoles, nameOrder } = require('./_conceptParts');
const { schemaNodesOf, storedJsonOf } = require('./_word');
const { readSchema, schemaOf, isWordHeader } = require('./_schemas');
const { schemaProblem, treeOf } = require('./_properties');
const { readJson } = require('./_fields');
const { validatorFor } = require('./_check');
const { treeRows, forestOf, treeRow, matchRow, rollUp } = require('./_reduction');

/** How many nodes one statement of the orphan test takes, and how many orphans the answer lists (Decision 2). */
const BATCH = 500;
const LISTED = 200;

const PASSES = Object.freeze({ outcome: 'passes', cause: null });
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x) => (typeof x === 'string' && x !== '' ? x : null);

// ── Orphans (Decision 2) ────────────────────────────────────────────────────────────────────────────────────────────

/** Each keyed node at the end of `walk`, ending at `v`, once. */
const nodesOf = (walk, v) => `${walk}
     WITH DISTINCT ${v}
     WHERE ${v}.tapestryKey IS NOT NULL AND ${v}.tapestryKey <> '{}'
     RETURN ${R.nodeColumns(v)}`;

/** The concept's core nodes, sets and property nodes, each once, as the first of those three it is: key → its row, with `as`. */
async function structureOf(read, key, core) {
  const nodes = new Map();
  const put = (row, as) => { if (!nodes.has(row.tapestryKey)) nodes.set(row.tapestryKey, { ...row, name: typeof row.name === 'string' ? row.name : null, as }); };
  for (const r of core.rows) put(r, r.role);
  for (const r of await read(nodesOf(setsWalk(types()), 's'), { key })) put(r, 'set');
  for (const r of await read(nodesOf(propertiesWalk(rel()), 'p'), { key })) put(r, 'property');
  return nodes;
}

/** The tapestryKey of the concept word, or null when this instance has no address for it, or no node there. */
async function wordKeyOf(read) {
  const uuid = firmwareUuid('word');
  if (!uuid) return null;
  const rows = await read('MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) RETURN n.tapestryKey AS key', { uuid });
  return rows.length ? text(rows[0].key) : null;
}

async function orphansOf(read, key, core, own) {
  const nodes = await structureOf(read, key, core);
  const word = await wordKeyOf(read);
  const keys = [...nodes.keys()];
  const lost = [];
  let alone = 0;
  for (let i = 0; i < keys.length; i += BATCH) {
    const some = keys.slice(i, i + BATCH);
    const reached = await conceptsOf(read, some);
    for (const k of some) {
      const concepts = reached.get(k) || [];
      if (!concepts.length) lost.push(nodes.get(k));
      else if (concepts.every((c) => c.tapestryKey === word)) alone += 1;
    }
  }
  return {
    ...(lost.length ? { outcome: 'fails', cause: 'no-concept' } : PASSES),
    judged: keys.length,
    count: lost.length,
    nodes: lost.sort(nameOrder).slice(0, LISTED).map((r) => ({ ...R.nodeOf(r, own), as: r.as })),
    wordAlone: word === null ? null : alone,
  };
}

// ── JSON Schema and property tree (Decision 3) ──────────────────────────────────────────────────────────────────────

/** Whether a JSON Schema node's Tapestry JSON holds a JSON Schema that can be used: check-reduction-readiness' row `usable`. */
function usableOf(stored, label) {
  if (!stored.json) return { outcome: 'unchecked', cause: 'blocked', problem: null };
  if (!isObject(stored.json.jsonSchema)) return { outcome: 'fails', cause: 'no-section', problem: null };
  const r = readSchema(JSON.stringify({ jsonSchema: stored.json.jsonSchema }), label);
  const { problem } = r.problem ? r : validatorFor(r.schema);
  return problem ? { outcome: 'fails', cause: 'no-compile', problem } : { ...PASSES, problem: null };
}

/** A JSON Schema as text, its keys in one order and `$schema` left out. */
function canonical(schema) {
  const { $schema, ...rest } = schema;
  void $schema;
  const sorted = (k, v) => (isObject(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v);
  return JSON.stringify(rest, sorted);
}

/** What the json tag node holds beside `schema`, the Tapestry LMDB's: same, differs, none or unreadable (Amendment 1, point 2). */
function jsonTagOf(raw, schema) {
  if (raw === null || raw === undefined) return 'none';
  const { json, problem } = readJson(raw);
  if (problem) return 'unreadable';
  if (!isObject(json) || !isObject(json.jsonSchema)) return 'none';
  return canonical(json.jsonSchema) === canonical(schema) ? 'same' : 'differs';
}

/**
 * Why the property operations would refuse any change to this concept's properties, whatever it is, or null (Amendment 2).
 * It is their own test of the concept, _properties.js's `load`, less the two parts the reader can change or see already:
 * whose concept it is, and firmware's lock. Like them it goes by the json tag node. `primaries` are the concept's own.
 */
async function changeRefused(read, { key, oKey, uuid }, nodes, primaries) {
  if (nodes.length !== 1 || !(await schemaOf(read, key)).node) return 'no-schema';
  if (primaries.length !== 1) return 'no-primary-property';
  const { json } = readJson(nodes[0].json);
  const doc = isObject(json) ? (isObject(json.jsonSchema) ? json.jsonSchema : json) : null;
  if (!oKey || !doc) return 'unreadable-schema';
  if ((await treeOf(read, { pp: primaries[0].tapestryKey, oKey })).tangled.length) return 'tangled-tree';
  const problem = schemaProblem(doc, oKey, { word: isWordHeader(uuid) });
  if (!problem) return null;
  return problem.code === 'not-wrapped' ? 'not-wrapped' : 'unreadable-schema';
}

async function propertyTreeOf(read, concept, header) {
  const { tapestryKey: key } = concept;
  const held = new Map();
  const storedOf = (k) => { if (!held.has(k)) held.set(k, storedJsonOf(k)); return held.get(k); };
  const forest = forestOf(await treeRows(read, key), storedOf);
  const nodes = (await schemaNodesOf(read, [key])).sort(nameOrder);

  const schemas = nodes.map((s) => {
    const stored = storedOf(s.tapestryKey);
    const tapestryJson = stored.json ? PASSES : { outcome: 'fails', cause: stored.missing ? 'missing' : 'unreadable' };
    const usable = usableOf(stored, `${concept.name ? `"${concept.name}"` : key}'s JSON schema node (${s.tapestryKey})`);
    const joined = forest.primariesOf(key).filter((p) => p.joined.has(s.tapestryKey));
    const propertyTree = treeRow(joined);
    const blockedBy = Object.entries({ tapestryJson, usable, propertyTree }).find(([, row]) => row.outcome !== 'passes');
    const propertyTreeMatch = matchRow({
      blockedBy: blockedBy ? blockedBy[0] : null,
      jsonSchema: stored.json && stored.json.jsonSchema,
      key: concept.key,
      tree: () => forest.fieldsUnder(joined.map((p) => p.id)),
    });
    const jsonTag = usable.outcome === 'passes' ? jsonTagOf(s.json, stored.json.jsonSchema) : null;
    return { tapestryKey: s.tapestryKey, name: s.name, tapestryJson, usable, propertyTree, propertyTreeMatch, jsonTag };
  });

  if (!schemas.length) return { outcome: 'unchecked', cause: 'no-schema-node', changeRefused: null, schemas };
  // A match that an earlier row stops could not be checked, so these two rows speak for all four.
  const outcomes = schemas.flatMap((e) => [e.propertyTree.outcome, e.propertyTreeMatch.outcome]);
  const outcome = outcomes.includes('fails') ? 'fails' : outcomes.includes('unchecked') ? 'unchecked' : 'passes';
  const mendable = concept.byAssistant && schemas.some((e) => e.propertyTreeMatch.cause === 'differs');
  return { outcome, cause: outcome === 'passes' ? null : 'schemas', changeRefused: mendable ? await changeRefused(read, header, nodes, forest.primariesOf(key)) : null, schemas };
}

// ── the concept ─────────────────────────────────────────────────────────────────────────────────────────────────────

async function healthOf(read, key, own) {
  const [header] = await headersByKey(read, [key]);
  const core = await coreRoles(read, key);
  const node = core.rows.find((r) => r.role === 'conceptHeader');
  const concept = { tapestryKey: key, name: text(node.name), key: header.oKey, byAssistant: text(node.author) !== null && node.author === assistant() };

  const coreNodes = { ...(core.missing.length ? { outcome: 'fails', cause: 'missing' } : PASSES), missing: core.missing };
  const orphans = await orphansOf(read, key, core, own);
  const propertyTree = await propertyTreeOf(read, concept, header);
  return { concept, answer: rollUp([coreNodes, orphans, propertyTree]), coreNodes, orphans, propertyTree };
}

module.exports = { healthOf };
