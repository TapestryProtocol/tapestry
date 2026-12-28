'use strict';
/**
 * What the writes that remove nodes share (story graph-operations-first-slice #17, ADR
 * graph-operations-first-slice/0017): graph delete-concept and delete-set use all of it, and graph delete-node makes its
 * record with recordsOf.
 *
 *   conceptParts(read, header)        a concept's parts (Decision 3) → { roles, header, parts: [{ key, role }], missing,
 *                                     doubled }
 *   sharedPart(read, parts, opts)     the first part that is another concept's too, or isn't what its wiring says, with
 *                                     why; or null
 *   countOf(read, keys)               how many relationships the nodes have, each once
 *   gather(read, keys)                the nodes, their relationships, the tags only they have, and those tags'
 *                                     relationships, each in one statement over all the keys (Decision 4)
 *   recordsOf(gathered, opts)         { changes, removed, seen }: one node-deleted change for each node, each relationship
 *                                     once, and the relationships as an answer gives them
 *   remove(tx, gathered, seen, label) the delete, its counts held to what gather read (Decision 4)
 *   reasonsOf(read, …)                everything in the way, in order (Decisions 5 and 6)
 *   lettersOf(read, …)                the letters that stay (Decision 11)
 *   lockNodes(tx, keys)               a lock on each node, in the order given, and cleared again: two statements in all
 *   the refusals both declare, their inputs, and their answers' schemas
 *
 * carryOut's answer carries a load-bearing delete's case, `loadBearing`, when acceptBreaking accepted it (story
 * firmware-safety-switch #4, ADR firmware-safety-switch/0004 § 1a).
 *
 * Like the other helpers it opens nothing when it loads, and it never signs, publishes or reads a secret key.
 */

const { refusal } = require('../../refusal');
const { CHANGE_ENTRY, ENTRY } = require('../../changes');
const R = require('../../reads');
const K = require('./_concepts');
const F = require('./_fields');
const S = require('./_sets');
const X = require('./_elements');
const N = require('./_nodes');
const E = require('./_enumerations');
const A = require('./_atoms');
const FS = require('./_firmwareSafety');
const { topOf, isTop } = require('./_tops');

const CAP = 10000;
const MAX_NAMED = 20;
const MAX_SAID = 5;
const TAG = 'NostrEventTag';
const count = (n) => Number(n).toLocaleString('en-US');
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (o, k) => isObject(o) && Object.prototype.hasOwnProperty.call(o, k);
const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const uniq = (xs) => [...new Set(xs)];
const text = (x) => typeof x === 'string' && x.length > 0;
const asCount = (x) => (typeof x === 'number' ? x : x && typeof x.toNumber === 'function' ? x.toNumber() : Number(x) || 0);
/** A map with its keys sorted, as an entry and an answer give properties. */
const sortKeys = (o) => (isObject(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]])) : {});
/** A node read whole, without what the driver adds to it (_labels, _id): its properties. */
const propsOf = (n) => sortKeys(Object.fromEntries(Object.entries(isObject(n) ? n : {}).filter(([k]) => k !== '_labels' && k !== '_id')));
const labelsOf = (n) => (isObject(n) && Array.isArray(n._labels) ? [...n._labels].sort() : []);

// ── the refusals both operations declare ──
const D = (code, status, when) => Object.freeze({ code, status, when });
const NOT_INSTALLED = D('not-installed', 409, "The instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own; or the graph has no concept-header concept: the firmware isn't installed");
const SHARED_PART = D('shared-part', 409, "A concept with a part that is another concept's too, or isn't what its wiring says: a core node wired to another header or whose own concepts don't make it that kind of core node, a property with a parent outside the concept, or a node that isn't a property hanging under one; the refusal names the part and why");
const NO_SUPERSET = D('no-superset', 409, "A concept with no superset: its elements are found through it, so whether it has any can't be told (BIBLE §10, rule 1); POST /api/normalize/skeleton, which only the owner can call, makes one");
const NOT_EMPTY = D('not-empty', 409, 'It holds elements, sets or other concepts: a class-thread link runs from one of its nodes to them; the refusal names how many, the first five and the way on');
const IN_USE = D('in-use', 409, "Something else depends on it: a field whose allowed values are its elements, a field elsewhere whose value names one of its nodes, a graph element such as a tapestry that lists one, or another of the instance's concepts wired to it as its shared definition; or that can't be told; the refusal names how many, the first five and the way on");
const CLAIMED = D('claimed', 409, "Another author's letter points at one of its nodes: that is its author's claim (design D4); the refusal names how many, and the first five");
const STILL_LINKED = D('still-linked', 409, 'A plain link, one of any type the class threads, the concept wiring and the import don\'t use, joins one of its nodes to another node, and withLinks is not true; the refusal names how many, and the first five');
const TOO_MANY = D('too-many-relationships', 409, `A delete that would remove more than ${count(CAP)} relationships, its tags' and those to its elements and sets counted: each goes into its change entry; taking its elements, sets or properties out first leaves fewer`);

/** The inputs both take, beside the one that names what to delete. */
const INPUTS = Object.freeze({
  withLinks: { schema: { type: 'boolean' }, description: 'true: take its plain links with it, such as one of a kind-of type; without it they stop the delete (still-linked). It clears no other reason' },
  dryRun: { schema: { type: 'boolean' }, description: 'true: change, lock and record nothing, and answer what the same call would take (would-delete), or everything in its way (blocked)' },
});

/** The refusal not-installed for a missing firmware concept, naming it; the keyless one says its own (story 97). */
const notInstalled = (what) => refusal(NOT_INSTALLED.code, `${what}: the firmware isn't installed. Install it first with lifecycle seed-firmware, then try again. Nothing changed.`);

/** What both need first (Decision 2, step 1). */
async function requireInstalled(read) {
  if (!K.assistant()) throw refusal(NOT_INSTALLED.code, `This instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own. ${K.NO_ASSISTANT_KEY} Nothing changed.`);
  const uuid = K.firmwareUuid('concept-header');
  const rows = uuid ? await read('MATCH (h:TapestryNode {uuid: $uuid}) WHERE h:ConceptHeader OR h:ListHeader RETURN h.tapestryKey AS key LIMIT 1', { uuid }) : [];
  if (!rows.length) throw notInstalled(`This graph has no concept-header concept (${uuid || '39998:<assistant>:concept-header'})`);
}

// ── the locks (Decisions 9 and 12) ──
/** A write lock on each node until the transaction ends, in the order given, as S.lockNode takes one. */
async function lockNodes(tx, keys) {
  if (keys.length) await S.lockNodes(tx, keys);
}

// ── a concept's parts (Decision 3) ──
const ROLE_SLUGS = Object.freeze({
  superset: ['superset'],
  jsonSchema: ['json-schema'],
  // A primary property with no membership of its own reads as a property, by its label.
  primaryProperty: ['primary-property', 'property'],
  properties: ['properties-set'],
  propertyTreeGraph: ['property-tree-graph'],
  conceptGraph: ['concept-graph'],
  coreNodesGraph: ['core-nodes-graph'],
});
const ROLE_WORDS = Object.freeze({
  conceptHeader: 'header', superset: 'superset', jsonSchema: 'JSON schema', primaryProperty: 'primary property', properties: 'properties set',
  propertyTreeGraph: 'property tree graph', conceptGraph: 'concept graph', coreNodesGraph: 'core nodes graph', property: 'property', set: 'set',
});

/** The concept keyed `header`, in parts; null when the key names no concept header. The header comes last. */
async function conceptParts(read, header) {
  const T = K.rel();
  const roleOf = { [T.SCHEMA]: 'jsonSchema', [T.PRIMARY]: 'primaryProperty', [T.PROPERTIES]: 'properties', [T.TREE]: 'propertyTreeGraph', [T.CORE]: 'coreNodesGraph', [T.GRAPH]: 'conceptGraph' };
  const rows = await read(
    `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE h:ConceptHeader OR h:ListHeader
     OPTIONAL MATCH (h)<-[r:${Object.keys(roleOf).join('|')}]-(c)
     RETURN type(r) AS type, c.tapestryKey AS node`,
    { key: header },
  );
  if (!rows.length) return null;
  const supersets = await read(`MATCH (h:TapestryNode {tapestryKey: $key})-[:${T.INIT}]->(s) RETURN DISTINCT s.tapestryKey AS node`, { key: header });
  const roles = Object.fromEntries(Object.keys(ROLE_SLUGS).map((r) => [r, []]));
  const unkeyed = () => new Error(`a core node of ${header} has no tapestryKey, so it can't be deleted with its concept; run lifecycle migrate first. Nothing was deleted`);
  for (const r of supersets) { if (!text(r.node)) throw unkeyed(); roles.superset.push(r.node); }
  for (const r of rows) {
    if (!text(r.type)) continue;
    if (!text(r.node)) throw unkeyed();
    roles[roleOf[r.type]].push(r.node);
  }
  for (const role of Object.keys(roles)) roles[role] = uniq(roles[role]).sort(byKey);

  // The properties, a level at a time, so a loop ends and nothing is too deep to be found.
  const at = new Map([[header, 'conceptHeader']]);
  for (const [role, keys] of Object.entries(roles)) for (const k of keys) if (!at.has(k)) at.set(k, role);
  let level = [...roles.jsonSchema, ...roles.primaryProperty];
  while (level.length) {
    const under = await read(
      `MATCH (c:TapestryNode)-[:${T.MEMBER}]->(p:TapestryNode)
       WHERE p.tapestryKey IN $keys AND NOT c:GraphChange
       RETURN DISTINCT c.tapestryKey AS key, c:Property AS property`,
      { keys: level },
    );
    level = [];
    for (const r of under) {
      if (!text(r.key) || at.has(r.key) || r.property !== true) continue; // what isn't a property is sharedPart's to refuse
      at.set(r.key, 'property');
      level.push(r.key);
    }
  }
  const parts = [...at].map(([key, role]) => ({ key, role }));
  const order = { property: 0, conceptHeader: 2 };
  const rank = (p) => (p.role in order ? order[p.role] : 1);
  parts.sort((a, b) => rank(a) - rank(b) || byKey(a.key, b.key));
  return {
    header,
    roles,
    parts,
    missing: Object.keys(roles).filter((r) => !roles[r].length),
    doubled: Object.keys(roles).filter((r) => roles[r].length > 1),
  };
}

/**
 * Why one of the concept's parts isn't only its own, in words, with the part; or null (Decision 3). `nodes` is each
 * part's facts, Map(key → N.factsOf's), and `conceptsOf` the addresses of the concepts that reach each.
 */
async function sharedPart(read, concept, { nodes, conceptsOf }) {
  const T = K.rel();
  const named = (key) => N.labelOf(nodes.get(key) || { key });
  for (const { key, role } of concept.parts) {
    if (!ROLE_SLUGS[role]) continue;
    const f = nodes.get(key);
    const hit = X.changedElsewhere({ conceptUuids: conceptsOf.get(key) || [], labels: f ? f.labels : [], uuid: f ? f.uuid : null });
    if (!hit || !ROLE_SLUGS[role].includes(hit.slug)) {
      return { part: key, why: `${named(key)} is wired as its ${ROLE_WORDS[role]}, and ${hit ? `is ${hit.what}` : `isn't an element of firmware's concept of those`}` };
    }
  }
  const keys = concept.parts.map((p) => p.key);
  const wiring = [T.INIT, T.SCHEMA, T.PRIMARY, T.PROPERTIES, T.TREE, T.CORE, T.GRAPH, T.MEMBER];
  const out = await read(
    `MATCH (p:TapestryNode)-[r:${wiring.join('|')}]-(o)
     WHERE p.tapestryKey IN $keys AND NOT coalesce(o.tapestryKey, '') IN $keys
     RETURN p.tapestryKey AS part, type(r) AS type, startNode(r) = p AS out, coalesce(o.tapestryValue, o.name) AS name, coalesce(o.uuid, o.tapestryKey) AS at
     ORDER BY part, type, at
     LIMIT 1`,
    { keys },
  );
  if (!out.length) return null;
  const o = out[0];
  return { part: o.part, why: `${named(o.part)} has ${o.type} ${o.out === true ? 'to' : 'from'} ${o.name ? `"${o.name}" (${o.at})` : o.at}, which isn't part of it`, property: o.type === T.MEMBER };
}

// ── reading what goes (Decision 4) ──
/** How many relationships the nodes keyed `keys` have, each once. */
async function countOf(read, keys) {
  const rows = await read('MATCH (x:TapestryNode)-[r]-() WHERE x.tapestryKey IN $keys AND NOT x:GraphChange RETURN count(DISTINCT r) AS n', { keys });
  return asCount((rows[0] || {}).n);
}

/**
 * countOf for each key on its own, in one read → Map(key → count): the count carryOut weighs against CAP first, for a
 * delete of that node alone. graph list-set-links reads it to say which sets delete-set refuses too-many-relationships.
 */
async function countsOf(read, keys) {
  const out = new Map(keys.map((k) => [k, 0]));
  if (!keys.length) return out;
  const rows = await read('MATCH (x:TapestryNode)-[r]-() WHERE x.tapestryKey IN $keys AND NOT x:GraphChange RETURN x.tapestryKey AS key, count(DISTINCT r) AS n', { keys });
  for (const r of rows) if (out.has(r.key)) out.set(r.key, asCount(r.n));
  return out;
}

/** The nodes keyed `keys`, whole → Map(key → node), with `out.tagCounts` holding each node's tag count. */
async function nodesWhole(read, keys) {
  const out = new Map();
  const tagCounts = new Map();
  out.tagCounts = tagCounts;
  if (!keys.length) return out;
  const rows = await read(
    'MATCH (n:TapestryNode) WHERE n.tapestryKey IN $keys AND NOT n:GraphChange RETURN n.tapestryKey AS key, n AS n, COUNT { MATCH (n)-[:HAS_TAG]->(:NostrEventTag) } AS tagCount',
    { keys },
  );
  for (const r of rows) {
    if (text(r.key) && isObject(r.n)) {
      out.set(r.key, r.n);
      tagCounts.set(r.key, asCount(r.tagCount));
    }
  }
  return out;
}

/** Every relationship of the nodes keyed `keys`, one way, each row under its node. */
const RELS = (out) => `MATCH (x:TapestryNode)${out ? '-[r]->' : '<-[r]-'}(m)
  WHERE x.tapestryKey IN $keys AND NOT x:GraphChange
  RETURN x.tapestryKey AS of, elementId(r) AS id, type(r) AS type, properties(r) AS properties, m.tapestryKey AS tapestryKey,
         coalesce(m.tapestryValue, m.name) AS name, m.uuid AS address, m.pubkey AS author, labels(m) AS labels`;
async function relsOf(read, keys) {
  const out = new Map(keys.map((k) => [k, []]));
  if (!keys.length) return out;
  for (const direction of ['out', 'in']) {
    for (const r of await read(RELS(direction === 'out'), { keys })) if (out.has(r.of)) out.get(r.of).push({ ...r, direction });
  }
  return out;
}

/** → { nodes: Map(key → node), rels: Map(key → its relationships), tags: [{ key, of, node, rels }] }, in `keys`' order. */
async function gather(read, keys, { whole = null } = {}) {
  const nodes = whole || await nodesWhole(read, keys);
  const rels = await relsOf(read, keys);
  const mine = new Set(keys);
  const tagOf = new Map();
  for (const key of keys) {
    for (const r of rels.get(key)) {
      if (r.direction !== 'out' || r.type !== 'HAS_TAG' || !Array.isArray(r.labels) || !r.labels.includes(TAG)) continue;
      if (!text(r.tapestryKey)) throw new Error(`a tag of ${key} has no tapestryKey, so it can't be deleted with it; run lifecycle migrate first. Nothing was deleted`);
      if (!tagOf.has(r.tapestryKey)) tagOf.set(r.tapestryKey, key);
    }
  }
  const tagKeys = [...tagOf.keys()];
  const tagRels = await relsOf(read, tagKeys);
  const going = tagKeys.filter((t) => !tagRels.get(t).some((r) => r.direction === 'in' && r.type === 'HAS_TAG' && !mine.has(r.tapestryKey)));
  const tagNodes = await nodesWhole(read, going);
  return { keys: [...keys], nodes, rels, tags: going.map((key) => ({ key, of: tagOf.get(key), node: tagNodes.get(key) || {}, rels: tagRels.get(key) })) };
}

// ── the record (Decisions 4 and 10) ──
/**
 * What went, from what was read. → { changes, removed, seen }: one node-deleted change for each node, in `keys`' order;
 * each relationship as an answer gives it, `inside` when both its ends went; and every relationship's elementId. Each
 * relationship is recorded once: under a tag that goes, when it has one at an end, else under the node it starts at.
 * `conceptsOf` gives each node's concepts, and `labelOf` its name for a failure.
 */
function recordsOf(gathered, { conceptsOf, labelOf }) {
  const { keys, nodes, rels, tags } = gathered;
  const mine = new Set(keys);
  const tagKeys = new Set(tags.map((t) => t.key));
  const ownKeys = R.ownKeys();
  const seen = new Set();
  const removed = [];
  const others = new Map(keys.map((k) => [k, new Set()]));
  // The entry names each other end by its tapestryKey, so a node with none would leave a relationship that couldn't be
  // put back from the entry alone (ADR graph-operations-first-slice/0026 Amendment 3).
  const keyed = (of, r) => {
    if (!text(r.tapestryKey)) throw new Error(`${labelOf(of)} has a ${r.type} relationship with a node that has no tapestryKey, so its change entry couldn't name that node to put the relationship back; run lifecycle migrate first. Nothing was deleted`);
  };
  const answered = (of, r, tag) => removed.push({
    type: r.type,
    direction: r.direction,
    from: r.direction === 'out' ? of : r.tapestryKey,
    to: r.direction === 'out' ? r.tapestryKey : of,
    node: R.nodeOf({ tapestryKey: r.tapestryKey, name: r.name, address: r.address, author: r.author }, ownKeys),
    properties: sortKeys(r.properties),
    tag,
    inside: mine.has(r.tapestryKey) || tagKeys.has(r.tapestryKey),
  });
  const recordOf = (r) => ({ type: r.type, direction: r.direction, other: r.tapestryKey, properties: sortKeys(r.properties) });

  const tagRecords = new Map(keys.map((k) => [k, []]));
  for (const t of tags) {
    const props = propsOf(t.node);
    const mineOf = [];
    for (const r of t.rels) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      if (r.direction === 'in' && r.type === 'HAS_TAG' && mine.has(r.tapestryKey) && r.tapestryKey === t.of) continue; // its HAS_TAG from its node
      keyed(t.of, r);
      answered(t.key, r, { key: t.key, type: props.type });
      mineOf.push(recordOf(r));
      if (r.tapestryKey !== t.of && !tagKeys.has(r.tapestryKey)) others.get(t.of).add(r.tapestryKey);
    }
    const record = { labels: labelsOf(t.node), properties: props };
    // What the store holds, as it holds it, parse or not; null when its entry is missing.
    const stored = N.storedOf(props.value);
    if (stored !== undefined) record.stored = stored;
    record.relationships = mineOf;
    tagRecords.get(t.of).push(record);
  }
  const changes = [];
  for (const key of keys) {
    const recorded = [];
    for (const r of rels.get(key) || []) {
      if (seen.has(r.id)) continue;
      // Between two nodes that both go: recorded where it starts.
      if (r.direction === 'in' && r.tapestryKey !== key && mine.has(r.tapestryKey)) continue;
      seen.add(r.id);
      if (tagKeys.has(r.tapestryKey)) continue; // a relationship with one of the tags that go is the tag's
      keyed(key, r);
      answered(key, r, null);
      recorded.push(recordOf(r));
      if (r.tapestryKey !== key) others.get(key).add(r.tapestryKey);
    }
    const n = nodes.get(key);
    changes.push({
      change: 'node-deleted',
      node: key,
      nodes: [...others.get(key)].filter(text).sort(),
      was: { labels: labelsOf(n), properties: propsOf(n), concepts: conceptsOf(key), relationships: recorded, tags: tagRecords.get(key) },
    });
  }
  return { changes, removed, seen };
}

// ── the delete (Decision 4) ──
const DELETE_TAGS = `UNWIND $keys AS key MATCH (t:${TAG}:TapestryNode {tapestryKey: key}) DETACH DELETE t`;
const DELETE_NODES = 'UNWIND $keys AS key MATCH (n:TapestryNode {tapestryKey: key}) WHERE NOT n:GraphChange DETACH DELETE n';
/** Delete the tags, then the nodes; the nodes and relationships that went must be those that were read, or it throws. */
async function remove(tx, { keys, tags }, seen, label) {
  let nodesDeleted = 0;
  let relationshipsDeleted = 0;
  for (const [statement, of] of [[DELETE_TAGS, tags.map((t) => t.key)], [DELETE_NODES, keys]]) {
    if (!of.length) continue;
    const { counters } = await tx.run(statement, { keys: of });
    nodesDeleted += counters.nodesDeleted;
    relationshipsDeleted += counters.relationshipsDeleted;
  }
  const nodes = keys.length + tags.length;
  if (nodesDeleted !== nodes || relationshipsDeleted !== seen.size) {
    throw new Error(`${label} changed while it was being deleted: ${nodesDeleted} nodes and ${relationshipsDeleted} relationships went, where ${nodes} and ${seen.size} were read. Nothing was deleted; try again`);
  }
}

// ── what is in the way (Decisions 5 and 6) ──
const KINDS = Object.freeze({
  atoms: { code: 'has-atoms', way: 'none yet: nothing takes the Atoms of a node out again' },
  elements: { code: 'not-empty', way: 'graph remove-from-concept, move-element or delete-node takes an element out', theirs: "another author's element stays while its author's letter claims it: raw delete-node (to come) is the owner's way" },
  sets: { code: 'not-empty', way: 'graph delete-set deletes an empty set, and unlink-set takes one out from under a parent' },
  concepts: { code: 'not-empty', way: "graph unlink-set takes another concept's superset out from under it, and graph delete-concept deletes that concept" },
  enumerates: { code: 'in-use', way: 'graph unenumerate takes the link out' },
  'shared-definition': { code: 'in-use', way: "deleting that concept (graph delete-concept) ends it: no operation takes a b pointer out yet" },
  listed: { code: 'in-use', way: "graph update-node takes it out of that element's JSON" },
  'field-value': { code: 'in-use', way: "graph update-node gives the field another value, and graph unenumerate takes the field's link out" },
  'not-checked': { code: 'in-use', way: 'whether one of them names it is not known, so it stays' },
  letters: { code: 'claimed', way: "it is their author's to take back; raw delete-node (to come) is the owner's way" },
  links: { code: 'still-linked', way: 'withLinks: true takes them with it, and graph remove-relationship takes one out' },
});
const WHAT = Object.freeze({
  atoms: ['of its nodes has Atoms', 'of its nodes have Atoms'],
  elements: ['element in it', 'elements in it'],
  sets: ['set in it', 'sets in it'],
  concepts: ['concept under it', 'concepts under it'],
  enumerates: ['field whose allowed values are its elements', 'fields whose allowed values are its elements'],
  'shared-definition': ["concept wired to it as its shared definition", "concepts wired to it as their shared definition"],
  listed: ['graph element that lists one of its nodes', 'graph elements that list its nodes'],
  'field-value': ['node with a field that names one of its nodes', 'nodes with a field that names one of its nodes'],
  'not-checked': ['concept whose elements are too many to read in one call', 'concepts whose elements are too many to read in one call'],
  letters: ["letter by another author that points at it", "letters by other authors that point at it"],
  links: ['plain link to another node', 'plain links to other nodes'],
});
const ORDER = Object.keys(KINDS);

/** A reason, as answered (Decision 6). `rows` are the nodes it is about; `n` how many things it counts. */
function reason(kind, rows, n, types = null) {
  const ownKeys = R.ownKeys();
  const seen = new Map();
  for (const r of rows) if (text(r.tapestryKey) && !seen.has(r.tapestryKey)) seen.set(r.tapestryKey, R.nodeOf(r, ownKeys));
  const nodes = [...seen.values()].sort((a, b) => byKey(a.tapestryKey, b.tapestryKey));
  const said = nodes.slice(0, MAX_SAID).map((x) => (x.name ? `"${x.name}" (${x.tapestryKey})` : x.tapestryKey));
  const first = !said.length ? '' : nodes.length > said.length ? `, the first ${said.length} by tapestryKey ${said.join(', ')}` : `: ${said.join(', ')}`;
  const how = types ? ` (${types.join(', ')})` : '';
  return {
    code: KINDS[kind].code,
    kind,
    count: n,
    nodes: nodes.slice(0, MAX_NAMED),
    message: `${count(n)} ${WHAT[kind][n === 1 ? 0 : 1]}${how}${first}. The way on: ${KINDS[kind].way}${KINDS[kind].theirs && nodes.some((x) => !x.own) ? `; ${KINDS[kind].theirs}` : ''}`,
    clearedByWithLinks: kind === 'links',
  };
}

/** Every reason in the way, in order. `gathered` is what gather read, `parts` [{ key, role }], `facts` Map(key → facts). */
async function reasonsOf(read, { gathered, parts, facts }) {
  const T = K.rel();
  const { PROP, TERM } = S.aliases();
  const mine = new Set(gathered.keys);
  const tagKeys = new Set(gathered.tags.map((t) => t.key));
  const ownKeys = R.ownKeys();
  const roleOf = new Map(parts.map((p) => [p.key, p.role]));
  const found = Object.fromEntries(ORDER.map((k) => [k, { rows: [], n: 0, types: new Set() }]));
  const put = (kind, row, type = null) => { found[kind].rows.push(row); found[kind].n++; if (type) found[kind].types.add(type); };

  for (const row of await A.atomized(read, gathered.keys)) put('atoms', row);

  // The relationships whose other end stays, each once.
  const seen = new Set();
  const outside = [];
  const take = (of, r, tag) => {
    if (seen.has(r.id) || mine.has(r.tapestryKey) || tagKeys.has(r.tapestryKey)) return;
    seen.add(r.id);
    // `atoms` says when one of these has Atoms, and an Atom elsewhere that points here only loses what it says (ADR
    // node-reduction-verdict/0002 Decision 5). Any other way to an Atom counts: as an element of a set here, it would go
    // out of its concept (Amendment 1, point 3).
    if ((r.labels || []).includes('Atom') && (r.direction === 'in' || r.type === A.TYPES.INTO)) return;
    outside.push({ ...r, of, tag });
  };
  for (const key of gathered.keys) for (const r of gathered.rels.get(key)) take(key, r, false);
  for (const t of gathered.tags) for (const r of t.rels) take(t.key, r, true);

  // Who a tag belongs to: the event that has it.
  const POINTS = ['REFERENCES', 'INHERITS_FROM'];
  const tagEnds = uniq(outside.filter((r) => r.direction === 'in' && POINTS.includes(r.type) && (r.labels || []).includes(TAG)).map((r) => r.tapestryKey).filter(text));
  const havers = new Map();
  if (tagEnds.length) {
    for (const r of await read(
      `MATCH (o)-[:HAS_TAG]->(t:${TAG}:TapestryNode) WHERE t.tapestryKey IN $keys
       RETURN t.tapestryKey AS tag, o.tapestryKey AS tapestryKey, coalesce(o.tapestryValue, o.name) AS name, o.uuid AS address, o.pubkey AS author`,
      { keys: tagEnds },
    )) { if (!havers.has(r.tag)) havers.set(r.tag, []); havers.get(r.tag).push(r); }
  }
  const isOwn = (row) => R.nodeOf(row, ownKeys).own;

  for (const r of outside) {
    const out = r.direction === 'out';
    if (out && r.type === TERM) { put('elements', r); continue; }
    if (out && r.type === PROP) { put((r.labels || []).includes('Superset') ? 'concepts' : 'sets', r); continue; }
    if (out && r.type === T.ENUM) { put('enumerates', r); continue; }
    if (!out && POINTS.includes(r.type)) {
      // A tag with no event that has it is nobody's letter: a plain link.
      const pointing = (r.labels || []).includes(TAG) ? havers.get(r.tapestryKey) || [] : [r];
      const others = pointing.filter((p) => !isOwn(p));
      if (others.length) { found.letters.rows.push(...others); found.letters.n = new Set(found.letters.rows.map((p) => p.tapestryKey || p.address)).size; continue; }
      const pointer = r.type === 'INHERITS_FROM' || (isObject(r.properties) && r.properties.source === 'b-tag');
      if (pointer && pointing.length) { put('shared-definition', pointing[0]); continue; }
    }
    const goes = r.type === 'HAS_TAG' ? out || r.tag
      : r.type === 'AUTHORS' ? !out
        : out && r.tag ? true
          : out && (r.type === 'INHERITS_FROM' || (r.type === 'REFERENCES' && isObject(r.properties) && r.properties.source === 'b-tag')) ? true
            : !out && (r.type === TERM || r.type === PROP) ? true
              : !out && r.type === T.ENUM ? ['property', 'jsonSchema', 'primaryProperty'].includes(roleOf.get(r.of)) : false;
    if (!goes) put('links', r, r.type);
  }

  // A graph that lists one of its addresses (Decision 6). Another concept's own graph whose JSON is in the store isn't
  // read there: it lists that concept's nodes, and reading every one would pass the bound (Amendment 2). Nor is the
  // installed-firmware graph, while firmware safety is off: it is firmware's record of what it installed, which every
  // install rewrites, not a use (ADR firmware-safety-switch/0002 Amendment 1, item 1). With safety on the read is the
  // one from before the switch, and the list counts as a use (Amendment 2, item 1).
  const addresses = uniq(parts.map((p) => facts.get(p.key) && facts.get(p.key).uuid).filter(text));
  const graphs = K.firmwareUuid('graph');
  if (graphs && addresses.length) {
    const rows = await read(
      `MATCH (h:TapestryNode {uuid: $graph})-[:${T.INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(e:TapestryNode)
       WHERE (h:ConceptHeader OR h:ListHeader) AND NOT e.tapestryKey IN $keys AND ($installed IS NULL OR e.uuid IS NULL OR e.uuid <> $installed)
       WITH DISTINCT e
       MATCH (e)-[:HAS_TAG]->(t:${TAG} {type: 'json'})
       WHERE (t.value STARTS WITH 'lmdb:' AND NOT (e)-[:${[T.TREE, T.CORE, T.GRAPH].join('|')}]->()) OR size([a IN $addresses WHERE t.value CONTAINS a]) > 0
       RETURN ${R.nodeColumns('e')}, t.value AS json
       LIMIT ${CAP + 1}`,
      { graph: graphs, keys: gathered.keys, addresses, installed: FS.firmwareLocked() ? null : require('../../../lib/installedFirmware').listAddress() },
    );
    if (rows.length > CAP) put('not-checked', (await read(`MATCH (h:TapestryNode {uuid: $graph}) WHERE h:ConceptHeader OR h:ListHeader RETURN ${R.nodeColumns('h')} LIMIT 1`, { graph: graphs }))[0] || {});
    const wanted = new Set(addresses);
    for (const r of rows.slice(0, CAP)) {
      const { json, problem } = F.readJson(r.json);
      // Inline JSON that doesn't parse, and holds an address, can't be told apart from a list of it.
      if (problem ? !(text(r.json) && r.json.startsWith('lmdb:')) : holdsString(json, (s) => wanted.has(s))) put('listed', r);
    }
  }

  // A field whose value names one of its nodes (Decision 6; rule 10's own reading).
  for (const r of await fieldValues(read, gathered.keys)) put(r.beyond ? 'not-checked' : 'field-value', r);

  return ORDER.filter((k) => found[k].n > 0).map((k) => reason(k, found[k].rows, found[k].n, found[k].types.size ? [...found[k].types].sort() : null));
}

/** Whether a JSON value holds, anywhere, a string `test` accepts. */
function holdsString(v, test) {
  if (typeof v === 'string') return test(v);
  if (Array.isArray(v)) return v.some((x) => holdsString(x, test));
  return isObject(v) && Object.values(v).some((x) => holdsString(x, test));
}

/** The nodes with a field whose allowed values reach one of `keys`, and whose value is one of them. */
async function fieldValues(read, keys) {
  const T = K.rel();
  const { PROP, TERM } = S.aliases();
  const reaching = uniq((await F.conceptsOfNodes(read, keys)).map((r) => r.concept));
  if (!reaching.length) return [];
  const sources = (await K.headersByKey(read, reaching)).filter((h) => !X.RESERVED_KEYS.includes(h.oKey)).map((h) => h.key);
  if (!sources.length) return [];
  const links = await read(
    `MATCH (h:TapestryNode)-[:${T.INIT}]->(s:Superset)-[:${T.ENUM}]->(p:Property)
     WHERE h.tapestryKey IN $sources AND NOT p.tapestryKey IN $keys
     MATCH (p)-[:${T.MEMBER}*1..33]->(pp)
     MATCH ${topOf(T, 'c')}
     WHERE (c:ConceptHeader OR c:ListHeader) AND ${isTop(T, 'c')}
     RETURN DISTINCT s.tapestryKey AS superset, c.tapestryKey AS concept`,
    { sources, keys },
  );
  const supersets = new Set(links.map((r) => r.superset));
  const concepts = uniq(links.map((r) => r.concept).filter(text)).sort(byKey);
  const refs = keys.map((k) => `tapestry:${k}`);
  const wanted = new Set(keys);
  const out = [];
  const seen = new Set();
  for (const concept of concepts) {
    const fields = (await E.enumeratedFieldsOf(read, concept)).filter((f) => supersets.has(f.superset));
    const [h] = await K.headersByKey(read, [concept]);
    if (!fields.length || !h || !h.oKey) continue;
    const rows = await read(
      `MATCH (h:TapestryNode {tapestryKey: $concept})-[:${T.INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(e:TapestryNode)
       WITH DISTINCT e
       OPTIONAL MATCH (e)-[:HAS_TAG]->(t:${TAG} {type: 'json'})
       WITH e, head(collect(t.value)) AS json
       WHERE NOT e.tapestryKey IN $keys AND (json STARTS WITH 'lmdb:' OR size([r IN $refs WHERE coalesce(json, '') CONTAINS r OR coalesce(e.tapestryOwnSections, '') CONTAINS r]) > 0)
       RETURN ${R.nodeColumns('e')}, json, e.tapestryOwnSections AS own
       LIMIT ${CAP + 1}`,
      { concept, keys, refs },
    );
    if (rows.length > CAP) out.push({ beyond: true, tapestryKey: concept, name: h.name, address: h.uuid, author: h.author });
    for (const r of rows.slice(0, CAP)) {
      if (!text(r.tapestryKey) || seen.has(r.tapestryKey)) continue;
      const read1 = F.readJson(r.json);
      const beside = F.ownSectionsOf(r.own);
      const json = beside.sections ? F.overlaySections(read1.json, beside.sections) : read1.json;
      const names = fields.some((f) => {
        let v = has(json, h.oKey) ? json[h.oKey] : undefined;
        for (const k of f.path) v = has(v, k) ? v[k] : undefined;
        return (Array.isArray(v) ? v : [v]).some((x) => wanted.has(E.refOf(x)));
      });
      if (names) { seen.add(r.tapestryKey); out.push(r); }
    }
  }
  return out;
}

/** The refusal for the first reason left, which says that a dry run lists them all. */
function blocked(label, reasons, input) {
  const [first] = reasons;
  const more = reasons.length > 1 ? ` ${reasons.length - 1} more thing${reasons.length === 2 ? ' is' : 's are'} in the way.` : '';
  return refusal(first.code, `${label} can't be deleted: ${first.message}.${more} Nothing changed. The same call with dryRun: true lists everything in its way.`, { input });
}

// ── what stays (Decision 11) ──
/** The letters that stay: each part's own, and each of the instance's own relationship elements that names a part. */
async function lettersOf(read, { parts, facts }) {
  const out = [];
  for (const { key, role } of parts) {
    const f = facts.get(key);
    if (f && f.hasLetter && f.uuid) out.push({ address: f.uuid, says: `the ${ROLE_WORDS[role]}'s letter stays wherever it was sent, this instance's relay among them; importing it makes the node again, with a new tapestryKey, until export retract (to come) takes it back` });
  }
  const addresses = uniq(parts.map((p) => facts.get(p.key) && facts.get(p.key).uuid).filter(text));
  const relationship = K.firmwareUuid('relationship');
  if (!relationship || !addresses.length) return out;
  const { INIT, PROP, TERM } = S.aliases();
  const rows = await read(
    `MATCH (h:TapestryNode {uuid: $relationship})-[:${INIT}]->(:Superset)-[:${PROP}*0..]->()-[:${TERM}]->(e:TapestryNode)
     WHERE (h:ConceptHeader OR h:ListHeader) AND e.pubkey IN $own AND NOT e.tapestryKey IN $keys
     WITH DISTINCT e
     MATCH (e)-[:HAS_TAG]->(t:${TAG})
     WHERE t.type IN ['nodeFrom', 'nodeTo'] AND t.value IN $addresses
     RETURN DISTINCT coalesce(e.uuid, e.tapestryKey) AS address, e.tapestryKey AS key
     LIMIT ${CAP}`,
    { relationship, own: R.ownKeys(), keys: parts.map((p) => p.key), addresses },
  );
  for (const r of rows.sort((a, b) => byKey(String(a.address), String(b.address)))) {
    if (text(r.address)) out.push({ address: r.address, says: `this relationship element (${r.key}) still records a link of one of its nodes; graph delete-node deletes it` });
  }
  return out;
}

/** The nodes whose JSON the store keeps a copy of (tapestryJsonUpdatedAt). */
const cachesOf = (gathered) => gathered.keys.filter((k) => { const n = gathered.nodes.get(k); return isObject(n) && n.tapestryJsonUpdatedAt !== undefined && n.tapestryJsonUpdatedAt !== null; });

/** Who made an entry, in words. */
const whoOf = (by) => (by && by.role === 'local' ? 'the command inside the instance' : `${by && by.role} ${by && by.pubkey}`);

/**
 * The note of an answer: what went or would go, and what stays. A delete of firmware's own item, which firmware safety
 * off let through, says the next install puts it back (ADR firmware-safety-switch/0002 § 5).
 */
function noteOf({ dryRun, reasons, letters, caches, what, firmware = false }) {
  if (dryRun && reasons.length) return `Nothing changed: a dry run. ${what} can't be deleted until everything in reasons is out of the way${reasons.every((r) => r.clearedByWithLinks) ? ', which withLinks: true does' : ''}.`;
  const notes = [dryRun ? `Nothing changed: a dry run. The same call without dryRun deletes ${what.charAt(0).toLowerCase()}${what.slice(1)}.` : `Deleted from this instance's graph only: nothing was signed or sent anywhere.`];
  if (letters.length) notes.push(`${count(letters.length)} letter${letters.length === 1 ? '' : 's'} in letters ${dryRun ? 'would stay' : 'stay'}.`);
  else notes.push('It had no letter, so nothing of it was sent anywhere.');
  if (caches.length) notes.push("The store keeps the cached copy of each node in caches until cache rebuild (to come) drops it.");
  notes.push(dryRun ? 'The change entry would keep each node whole.' : 'Its change entry keeps each node whole, and no operation puts them back yet: a backup does, or a call for each part, by hand.');
  if (firmware && !dryRun) notes.push(FS.FIRMWARE_NOTE);
  return notes.join(' ');
}

// ── the answers' schemas (Decision 11) ──
const PART = Object.freeze({
  type: 'object',
  required: ['role', ...R.NODE.required, 'hasLetter'],
  properties: {
    role: { type: 'string', enum: Object.keys(ROLE_WORDS), description: "Which part it is: a core node by its role, a property, or the set" },
    ...R.NODE.properties,
    hasLetter: { type: 'boolean', description: 'Whether it came from a nostr event, its letter' },
  },
});
const REMOVED = Object.freeze({
  type: 'object',
  required: [...R.RELATIONSHIP.required, 'tag'],
  properties: {
    ...R.RELATIONSHIP.properties,
    tag: {
      type: 'object',
      nullable: true,
      required: ['key', 'type'],
      properties: { key: { type: 'string', description: "The tag's tapestryKey" }, type: { type: 'string', description: "The tag's type, such as a or e" } },
      description: 'For a relationship one of its tags had, that tag: direction, from and to are then the tag\'s; null for one of a node\'s own',
    },
  },
});
const REASON = Object.freeze({
  type: 'object',
  required: ['code', 'kind', 'count', 'nodes', 'message', 'clearedByWithLinks'],
  properties: {
    code: { type: 'string', enum: ['has-atoms', 'not-empty', 'in-use', 'claimed', 'still-linked'], description: 'The refusal it gives' },
    kind: { type: 'string', enum: ORDER, description: 'What is in the way' },
    count: { type: 'integer', minimum: 1, description: 'How many' },
    nodes: { type: 'array', items: R.NODE, description: `The first ${MAX_NAMED} nodes it is about, by tapestryKey` },
    message: { type: 'string', description: 'In words, with the way on' },
    clearedByWithLinks: { type: 'boolean', description: 'Whether withLinks: true takes it out of the way' },
  },
});
const DELETION = Object.freeze({
  type: 'object',
  nullable: true,
  required: ['id', 'at', 'by', 'operation'],
  description: 'For already-gone, the change entry that records the deletion; null otherwise',
  properties: { id: ENTRY.properties.id, at: ENTRY.properties.at, by: ENTRY.properties.by, operation: ENTRY.properties.operation },
});
const OUTCOME = Object.freeze({ type: 'string', enum: ['deleted', 'already-gone', 'would-delete', 'blocked'], description: 'deleted; already-gone when an entry records that it was deleted before; for a dry run, would-delete, or blocked when something is in its way' });
/** A fact in every 200 answer of the three deletes, delete-node's included (ADR firmware-safety-switch/0003 § 6, Amendment 1 item 3). */
const FIRMWARE = Object.freeze({ type: 'boolean', description: "Whether the item is one of firmware's own, which the next firmware install puts back" });
const COUNTS = Object.freeze({
  type: 'object',
  required: ['nodes', 'tags', 'relationships'],
  description: 'How many nodes, tags and relationships went, or would go; each 0 for already-gone',
  properties: { nodes: { type: 'integer', minimum: 0 }, tags: { type: 'integer', minimum: 0 }, relationships: { type: 'integer', minimum: 0 } },
});
const LETTERS = Object.freeze({
  type: 'array',
  description: "The letters that stay: each deleted node's own, and each of the instance's own relationship elements that names one, found through the relationship concept",
  items: { type: 'object', required: ['address', 'says'], properties: { address: { type: 'string', description: "The letter's address" }, says: { type: 'string', description: 'What it still says, in words' } } },
});
/** The result's properties both answers have, beside what they name the deleted thing by. */
const RESULT = Object.freeze({
  outcome: OUTCOME,
  nodes: { type: 'array', items: PART, description: 'Each node that went, or would go, as it was; empty for already-gone' },
  relationships: { type: 'array', items: REMOVED, description: 'Each relationship that ended at a node that stays, once; those between the nodes that went are only counted' },
  counts: COUNTS,
  reasons: { type: 'array', items: REASON, description: 'Everything in its way, for a dry run that answers blocked; else empty' },
  letters: LETTERS,
  caches: { type: 'array', items: { type: 'string' }, description: "The tapestryKeys of the nodes whose JSON the store keeps a copy of, until cache rebuild (to come): readers of the cache may still show it" },
  deletion: DELETION,
  firmware: FIRMWARE,
  note: { type: 'string', description: 'In words: what went, and what stays' },
  change: CHANGE_ENTRY,
});

/**
 * Both operations' steps 5 to 8, once the parts are known and may be deleted: the count, what goes, the reasons, then
 * the preview, the refusal or the delete. → { data, changes }: the answer's shared fields, and the node-deleted changes.
 * `firmware` says the item is firmware's own: the answer carries it, a dry run's and a blocked one's too, and a delete's
 * note says the next install puts it back (ADR firmware-safety-switch/0002 § 5; 0003 § 6). `loadBearing` is the case
 * of a load-bearing delete acceptBreaking accepted: a would-delete or deleted answer carries it, and no other answer
 * has the key (story firmware-safety-switch #4, ADR firmware-safety-switch/0004 § 1a).
 */
async function carryOut(ctx, inputs, { parts, facts, whole, conceptsOf, label, input, firmware = false, loadBearing = null }) {
  const { tx } = ctx;
  const read = (cypher, params) => tx.read(cypher, params);
  const keys = parts.map((p) => p.key);
  const dryRun = inputs.dryRun === true;
  const tooMany = (total) => refusal(TOO_MANY.code, `${label} has ${count(total)} relationships to remove, its tags' among them, more than the ${count(CAP)} one call removes: each goes into its change entry. If it holds elements or sets, take them out first, and graph remove-property takes its properties out; then it has fewer. Nothing changed.`, { input });

  const counted = await countOf(read, keys);
  if (counted > CAP) throw tooMany(counted);
  const gathered = await gather(read, keys, { whole });
  const { changes, removed, seen } = recordsOf(gathered, { conceptsOf, labelOf: (k) => N.labelOf(facts.get(k) || { key: k }) });
  if (seen.size > CAP) throw tooMany(seen.size);

  const all = await reasonsOf(read, { gathered, parts, facts });
  const reasons = inputs.withLinks === true ? all.filter((r) => !r.clearedByWithLinks) : all;
  if (reasons.length && !dryRun) throw blocked(label, reasons, input);

  if (!dryRun) await remove(tx, gathered, seen, label);
  const letters = await lettersOf(read, { parts, facts });
  const caches = cachesOf(gathered);
  const ownKeys = R.ownKeys();
  const outcome = !dryRun ? 'deleted' : reasons.length ? 'blocked' : 'would-delete';
  const data = {
    outcome,
    nodes: parts.map(({ key, role }) => {
      const f = facts.get(key);
      return { role, ...R.nodeOf({ tapestryKey: key, name: f.name, address: f.uuid, author: f.author }, ownKeys), hasLetter: f.hasLetter === true };
    }),
    relationships: removed.filter((r) => !r.inside).map(({ inside, ...r }) => r),
    counts: { nodes: keys.length, tags: gathered.tags.length, relationships: seen.size },
    reasons,
    letters,
    caches,
    deletion: null,
    firmware: firmware === true,
    ...(loadBearing && outcome !== 'blocked' ? { loadBearing } : {}),
    note: noteOf({ dryRun, reasons, letters, caches, what: label, firmware }),
  };
  const tookLinks = inputs.withLinks === true && all.some((r) => r.clearedByWithLinks);
  return { data, changes: dryRun ? [] : changes, tookLinks };
}

/**
 * The shared fields of an already-gone answer, from the entry that records the deletion. `firmware` says the item was
 * one of firmware's own (ADR firmware-safety-switch/0003 Amendment 1, item 3).
 */
function goneAnswer({ entry }, label, firmware = false) {
  return {
    outcome: 'already-gone',
    nodes: [],
    relationships: [],
    counts: { nodes: 0, tags: 0, relationships: 0 },
    reasons: [],
    letters: [],
    caches: [],
    deletion: { id: entry.id, at: entry.at, by: entry.by, operation: entry.operation },
    firmware: firmware === true,
    note: `${label} was deleted at ${entry.at}, by ${whoOf(entry.by)}, through ${entry.operation}: its entry is ${entry.id}. Nothing changed.`,
  };
}

/** Each node's concepts, as a node-deleted change records them, and the addresses of those that reach it. */
async function conceptsFor(read, keys) {
  const rows = await F.conceptsOfNodes(read, keys);
  const headers = new Map((await K.headersByKey(read, uniq(rows.map((r) => r.concept)))).map((h) => [h.key, h]));
  const records = new Map(keys.map((k) => [k, []]));
  for (const r of [...rows].sort((a, b) => byKey(a.concept, b.concept))) {
    const h = headers.get(r.concept);
    if (records.has(r.key)) records.get(r.key).push({ concept: r.concept, name: (h && h.name) || null, address: (h && h.uuid) || null });
  }
  return { of: (k) => records.get(k) || [], addresses: new Map([...records].map(([k, cs]) => [k, cs.map((c) => c.address).filter(text)])) };
}

/** Each node's facts, or the refusal for the first that isn't the instance's own (Decision 2, step 4). */
function factsFor(parts, whole) {
  return new Map(parts.map(({ key }) => {
    const n = whole.get(key);
    if (!n) throw new Error(`${key} went missing while it was read. Nothing was deleted; try again`);
    return [key, N.factsOf(key, n, whole.tagCounts ? whole.tagCounts.get(key) : undefined)];
  }));
}

module.exports = {
  INPUTS, RESULT, FIRMWARE, CAP,
  NOT_INSTALLED, SHARED_PART, NO_SUPERSET, NOT_EMPTY, IN_USE, CLAIMED, STILL_LINKED, TOO_MANY,
  requireInstalled, lockNodes, conceptParts, sharedPart, nodesWhole, countsOf, recordsOf, carryOut, goneAnswer, conceptsFor, factsFor,
};
