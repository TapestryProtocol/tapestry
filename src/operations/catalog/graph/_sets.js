'use strict';
/**
 * The class thread's sets (story graph-operations-first-slice #28, ADR graph-operations-first-slice/0028 Decision 2):
 * what graph link-set and unlink-set share, and what the rules class-thread-acyclic and set-has-a-parent read. Since
 * story #101 (ADR graph-operations-first-slice/0101) unlink-set judges by the firmware's R6, below, not by
 * set-has-a-parent; since story #102 (ADR graph-operations-first-slice/0102) link-set runs no rule and a link may close
 * a loop, which link-set names with ancestors, isAbove and chain.
 *
 * A class-thread link runs from a parent to a set by the class thread's propagation type. What counts as which
 * (Decision 5, refined by Amendment 3): a superset is a node labelled Superset that has an address, its uuid; a set,
 * one labelled Set and not Superset that has one; a parent, either; a concept header, a node with a Superset at the
 * end of its IS_THE_CONCEPT_FOR, which is named only to say which key to pass. These are the labels graph create-set
 * and POST /api/normalize/create-set write and check. A node with no address, such as one of the trust pipeline's card sets (labelled
 * Set), is none of them.
 *
 * Like _nodes.js and _fields.js, it opens nothing when it loads: firmware, the assistant's key and the config are
 * required when first called (ADR graph-operations-foundation/0001 Decision 10).
 *
 *   aliases()                                      { INIT, PROP, TERM }: the only type names its statements interpolate
 *   nodeOf(read, key)                              R1: { key, uuid, name, labels, pubkey, hasLetter }, or null
 *   nodesOf(read, keys)                            R1 for many nodes in one read: Map(key → { key, uuid, name, labels })
 *   kindOf(node)                                   'superset', 'set' or 'other'
 *   supersetOf(read, key)                          R2: the tapestryKey of the superset a concept header points to
 *   parentsOf(read, keys)                          R3: one level up for many nodes at once
 *   isLinked(read, parent, set)                    whether a link runs from parent to set
 *   ancestors(read, from, { skip, nodes })         the class thread above `from`, Map(child → [parent]) (Decision 8)
 *   isAbove(up, key), chain(up, from, to)          whether a walk reached `key`, and the path up from `from` to `to`
 *   childrenOf(read, key)                          R4: a node's direct sets
 *   requireEnds(tx, { set, parent })               link-set's and unlink-set's first two steps (Decision 1), and the
 *                                                  properties-set refusal (story #127, ADR 0127 Decision 4); a concept
 *                                                  header stands for its superset (story #140, ADR 0140 Decision 2)
 *   lockedEnds(tx, { set, parent }, end)           the lock on one end, 'set' or 'parent', then requireEnds; a header's
 *                                                  superset is locked too, and the ends read again (ADR 0140 Decision 2)
 *   refusePropertiesSet(read, node, input)         properties-set when the node is a concept's Properties Set
 *   firmwareSetOf(uuid)                            the installed-firmware list's address, when firmware made the set
 *   isFirmwareLink(read, parentNode, setNode)      { part, what } when firmware made the link, or null; reads nothing
 *   firmwarePrunes(read, { parent, set, before })  the links firmware's prune would take out (Decision 6); under word's
 *                                                  superset, all but the supersets of concepts owed word's link (ADR
 *                                                  graph-operations-first-slice/0104 Decision 7)
 *   firmwareLoops(read, { parent, set, before })   the supersets the prune covers that are below themselves (ADR 0102
 *                                                  Decision 6)
 *   (story graph-operations-first-slice #110, ADR graph-operations-first-slice/0110 Decision 3: the four firmware
 *   lookups answer from the installed-firmware reader, src/lib/installedFirmware.js)
 *   peerClaim(read, parentNode, setNode)           a peer's letter that claims the link, or null (Decision 7)
 *   ownLetters(read, parentNode, setNode)          the instance's own letters that still name the parent (Decision 7)
 *   describe(node)                                 "<name>" (<tapestryKey>), for messages
 *
 * And what the set writes share (story graph-operations-first-slice #27, ADR graph-operations-first-slice/0027):
 * graph create-set, and graph delete-set's reading of a set (_removal.js holds the rest of it).
 *   requireParent(tx, parent)                      unknown-node, then not-a-parent, as link-set reads a parent (Decision 4),
 *                                                  then properties-set
 *   linkUnder(tx, parent, set)                     one class-thread link from parent to set, by link-set's MERGE (Decision 11)
 *   setJson({ name, slug, description, others })   a set's word-wrapper JSON, as firmware's set files hold it (Decision 9)
 *   setTags({ d, name, setConcept, parent, description, json })  the tags of the letter a set write would sign (Decision 10)
 *   findSetRepeat(read, { parent, name, ta, address })  R7: this instance's own set under parent the call repeats (Decision 7)
 *   setDiffers(repeat, { name, description })      each input given that differs from what the repeated set holds
 *   describeSet({ key, address, name, slug, description, parents, hasLetter })  a set as an answer gives it (Decision 13)
 *
 * And what the firmware's R6 asks of the set writes (story graph-operations-first-slice #101, ADR
 * graph-operations-first-slice/0101): whether a superset reaches a node, and what a node holds.
 *   reachedBySuperset(read, key)                   { reached, path }: whether an IS_THE_CONCEPT_FOR link ends at the
 *                                                  node or above it, one read a level (Decisions 1 and 2), and the nodes
 *                                                  between (ADR 0102 Decision 7)
 *   holdsOf(read, key)                             the nodes its element and class-thread links run to, each counted
 *                                                  once, the first five of each named (Decision 3)
 *   heldWords(held)                                what holdsOf found, in words, for messages
 *   requireReached(read, node, input)              unreached-parent when no superset reaches node (Decision 9)
 */

const CN = require('../../../lib/conceptNames');
const { refusal } = require('../../refusal');
const N = require('./_nodes');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** The class thread's relationship types, as the installed firmware names them (as _fields.js takes them; ADR 0093). */
function aliases() {
  const { INIT, PROP, TERM } = require('../../../lib/installedFirmware').rel();
  return { INIT, PROP, TERM };
}

// ── what the two operations refuse with (Decision 1; Amendment 1, item 2) ──
const UNKNOWN_SET_OR_PARENT = Object.freeze({ code: 'unknown-node', status: 404, when: 'A set or parent that names no node of the graph (a change entry is not one); the refusal names which' });
const NOT_A_SET = Object.freeze({ code: 'not-a-set', status: 409, when: "A set that is neither a set nor a superset: an element, a concept header (the refusal names its superset, the key to pass), a node with no address, such as one of the trust pipeline's card sets, or any other node" });
const NOT_A_PARENT = Object.freeze({ code: 'not-a-parent', status: 409, when: "A parent that is neither a superset nor a set: an element, a concept header (the refusal names its superset, the key to pass), a node with no address, such as one of the trust pipeline's card sets, or any other node" });
/** link-set's and unlink-set's, which take a concept header for its superset (story #140, ADR 0140 Decision 2). */
const NOT_A_SET_END = Object.freeze({ code: 'not-a-set', status: 409, when: "A set that is neither a set, a superset nor the header of a concept with a superset: an element, a node with no address, such as one of the trust pipeline's card sets, or any other node" });
const NOT_A_PARENT_END = Object.freeze({ code: 'not-a-parent', status: 409, when: "A parent that is neither a superset, a set nor the header of a concept with a superset: an element, a node with no address, such as one of the trust pipeline's card sets, or any other node" });
/**
 * A concept's Properties Set as a set write's set, parent, from or to (story graph-operations-first-slice #127, ADR
 * graph-operations-first-slice/0127 Decision 4): its links belong to its concept's property writes, as word's link to a
 * concept belongs to create-concept.
 */
const PROPERTIES_SET = Object.freeze({ code: 'properties-set', status: 409, when: "A concept's Properties Set, the set under property's superset that holds the concept's properties: its place and what it holds follow its concept's properties, which graph add-property and graph remove-property change, so no set write puts a set under it, moves it or names it as a move's from or to; the refusal names it and its input, and the concept whose Properties Set it is as `other` ({ tapestryKey, name }; the first by name, then by tapestryKey; ADR concept-sets-workspace/0004 Amendment 1)" });

/** The link an answer is about. */
const LINK = Object.freeze({
  type: 'object',
  required: ['set', 'parent'],
  properties: {
    set: { type: 'string', description: "The tapestryKey of the set, or of the concept's superset" },
    parent: { type: 'string', description: 'The tapestryKey of the superset or set it is directly under' },
  },
});

/** "<name>" (<tapestryKey>) for messages, or the key alone. */
function describe(node) {
  if (!node) return 'a node';
  const key = typeof node.key === 'string' && node.key ? node.key : null;
  const name = typeof node.name === 'string' && node.name ? node.name : null;
  if (name) return key ? `"${name}" (${key})` : `"${name}"`;
  return key || 'a node';
}

const say = {
  notASet(node) {
    return `${describe(node)}, which set names, is neither a set nor a superset. A set or a superset is a node labelled Set or Superset that has an address, its uuid; a node with no address, such as one of the trust pipeline's card sets, isn't one. Pass the tapestryKey of a set or of a concept's superset.`;
  },
  notAParent(node, superset) {
    return superset
      ? `${describe(node)}, which parent names, is a concept header, not a superset or a set. To use its concept's class thread, pass its superset's tapestryKey, ${superset}.`
      : `${describe(node)}, which parent names, is neither a superset nor a set, so no set goes under it. A superset or a set is a node labelled Superset or Set that has an address, its uuid; a node with no address, such as one of the trust pipeline's card sets, isn't one. Pass the tapestryKey of a concept's superset or of a set.`;
  },
};

// ── the reads (Decision 10's statements) ──
/** R1: the node a tapestryKey names (never a change entry) → { key, uuid, name, labels, pubkey, hasLetter }, or null. */
async function nodeOf(read, key) {
  if (typeof key !== 'string' || !key) return null;
  const rows = await read('MATCH (n:TapestryNode {tapestryKey: $key}) WHERE NOT n:GraphChange RETURN n', { key });
  const n = rows.length && isObject(rows[0].n) ? rows[0].n : null;
  if (!n) return null;
  return {
    key,
    uuid: typeof n.uuid === 'string' ? n.uuid : null,
    name: typeof n.name === 'string' ? n.name : null,
    labels: Array.isArray(n._labels) ? [...n._labels] : [],
    pubkey: typeof n.pubkey === 'string' ? n.pubkey : null,
    // A letter is an event: a set POST /api/normalize/create-set signed has its event's id, one made with no event has none (Context 5).
    hasLetter: n.id !== undefined && n.id !== null,
  };
}

/** R1 for many nodes at once, in one read → Map(key → { key, uuid, name, labels }), a key that names no node left out. */
async function nodesOf(read, keys) {
  const wanted = [...new Set((Array.isArray(keys) ? keys : []).filter((k) => typeof k === 'string' && k))];
  if (!wanted.length) return new Map();
  const rows = await read(
    `UNWIND $keys AS key
     MATCH (n:TapestryNode {tapestryKey: key})
     WHERE NOT n:GraphChange
     RETURN key, n.uuid AS uuid, n.name AS name, labels(n) AS labels`,
    { keys: wanted },
  );
  return new Map(rows.filter((r) => typeof r.key === 'string').map((r) => [r.key, {
    key: r.key,
    uuid: typeof r.uuid === 'string' ? r.uuid : null,
    name: typeof r.name === 'string' ? r.name : null,
    labels: Array.isArray(r.labels) ? r.labels : [],
  }]));
}

/**
 * 'superset' (labelled Superset), 'set' (Set, not Superset) or 'other' (Decision 5). Only a node with an address, its
 * uuid, is either (Amendment 3): the trust pipeline's card sets are labelled Set and have none. A node read with R1, a
 * parent read with R3 and a walk's node each carry the uuid this reads.
 */
function kindOf(node) {
  if (!node || typeof node.uuid !== 'string' || !node.uuid) return 'other';
  const labels = Array.isArray(node.labels) ? node.labels : [];
  if (labels.includes('Superset')) return 'superset';
  if (labels.includes('Set')) return 'set';
  return 'other';
}

/** R2: the tapestryKey of the superset the concept header keyed `key` points to, or null for any other node. */
async function supersetOf(read, key) {
  const { INIT } = aliases();
  const rows = await read(`MATCH (h:TapestryNode {tapestryKey: $key})-[:${INIT}]->(s:Superset) RETURN s.tapestryKey AS key LIMIT 1`, { key });
  return rows.length && typeof rows[0].key === 'string' ? rows[0].key : null;
}

/** R2 in reverse: the uuids of the concept headers that point to the superset keyed `key`. */
async function headersOf(read, key) {
  const { INIT } = aliases();
  const rows = await read(`MATCH (s:TapestryNode {tapestryKey: $key})<-[:${INIT}]-(h) RETURN h.uuid AS uuid`, { key });
  return [...new Set(rows.map((r) => r.uuid).filter((u) => typeof u === 'string' && u))];
}

/** R3: each node's parents, one level up → [{ child, parent, uuid, name, labels }], a row per link (two copies, two). */
async function parentsOf(read, keys) {
  const wanted = [...new Set((Array.isArray(keys) ? keys : []).filter((k) => typeof k === 'string' && k))];
  if (!wanted.length) return [];
  const { PROP } = aliases();
  const rows = await read(
    `MATCH (c:TapestryNode)<-[:${PROP}]-(u:TapestryNode)
     WHERE c.tapestryKey IN $keys AND NOT u:GraphChange
     RETURN c.tapestryKey AS child, u.tapestryKey AS parent, u.uuid AS uuid, u.name AS name, labels(u) AS labels`,
    { keys: wanted },
  );
  return rows.filter((r) => typeof r.child === 'string' && typeof r.parent === 'string').map((r) => ({
    child: r.child,
    parent: r.parent,
    key: r.parent,
    uuid: typeof r.uuid === 'string' ? r.uuid : null,
    name: typeof r.name === 'string' ? r.name : null,
    labels: Array.isArray(r.labels) ? r.labels : [],
  }));
}

/** Whether a class-thread link runs from the node keyed `parent` to the node keyed `set`. */
async function isLinked(read, parent, set) {
  return (await parentsOf(read, [set])).some((r) => r.parent === parent);
}

/** R4: the tapestryKeys of a node's direct sets, each once. */
async function childrenOf(read, key) {
  const { PROP } = aliases();
  const rows = await read(`MATCH (p:TapestryNode {tapestryKey: $key})-[:${PROP}]->(c:TapestryNode) WHERE NOT c:GraphChange RETURN c.tapestryKey AS key`, { key });
  return [...new Set(rows.map((r) => r.key).filter((k) => typeof k === 'string'))];
}

// ── the walks (Decision 8) ──
/**
 * The class thread above `from`, read one level at a time over the frontier of keys not yet visited, until nothing new
 * appears → Map(child → [parent]), one entry for `from` and each node above it. The visited set ends the walk on a
 * cycle the old routes made; `from` is in it from the start, so its parents are read once. `skip: [parent, child]`
 * leaves that one link out of the first level (Decision 6). `nodes`, when given, is a Map that gets each parent read,
 * { key, uuid, name, labels }, for messages and kinds.
 */
async function ancestors(read, from, { skip = null, nodes = null } = {}) {
  const up = new Map();
  const seen = new Set([from]);
  let frontier = [from];
  let first = true;
  while (frontier.length) {
    for (const k of frontier) up.set(k, []);
    const next = [];
    for (const r of await parentsOf(read, frontier)) {
      if (first && skip && r.parent === skip[0] && r.child === skip[1]) continue;
      const list = up.get(r.child);
      if (!list || list.includes(r.parent)) continue;
      list.push(r.parent);
      if (nodes && !nodes.has(r.parent)) nodes.set(r.parent, { key: r.parent, uuid: r.uuid, name: r.name, labels: r.labels });
      if (!seen.has(r.parent)) { seen.add(r.parent); next.push(r.parent); }
    }
    frontier = next;
    first = false;
  }
  return up;
}

/** Whether `key` is a parent anywhere in the walk `up`: the walk's node is below it. */
function isAbove(up, key) {
  for (const parents of up.values()) if (parents.includes(key)) return true;
  return false;
}

/** The path up from `from` to `to` in the walk `up`, as tapestryKeys, `from` first; [from, to] when there is none. */
function chain(up, from, to) {
  const prev = new Map([[from, null]]);
  const queue = [from];
  while (queue.length) {
    const x = queue.shift();
    if (x === to) break;
    for (const p of up.get(x) || []) if (!prev.has(p)) { prev.set(p, x); queue.push(p); }
  }
  if (!prev.has(to)) return [from, to];
  const out = [];
  for (let x = to; x !== null; x = prev.get(x)) out.unshift(x);
  return out;
}

// ── both operations' first two steps (Decision 1) ──
/** The node an end stands for: itself, a set or a superset, or a concept header's superset; null for any other node. */
async function endOf(read, node) {
  if (kindOf(node) !== 'other') return node;
  const superset = await nodeOf(read, await supersetOf(read, node.key));
  return superset && kindOf(superset) !== 'other' ? superset : null;
}

/**
 * Refuse unknown-node, naming the input, unless `set` and `parent` each name a node; then not-a-set unless `set` is a
 * set or a superset, and not-a-parent unless `parent` is a superset or a set. A concept header stands for its concept's
 * superset at either end (story graph-operations-first-slice #140, ADR graph-operations-first-slice/0140 Decision 2), so
 * the nodes answered are the ends of the link, and their keys may not be the ones given. → { setNode, parentNode }
 */
async function requireEnds(tx, { set, parent }) {
  await N.requireNodes(tx, [['set', set], ['parent', parent]]);
  const read = (cypher, params) => tx.read(cypher, params);
  const setGiven = await nodeOf(read, set);
  const parentGiven = await nodeOf(read, parent);
  if (!setGiven || !parentGiven) throw new Error('the set or the parent went missing after it was found');
  const setNode = await endOf(read, setGiven);
  if (!setNode) throw refusal(NOT_A_SET_END.code, say.notASet(setGiven), { input: 'set' });
  const parentNode = await endOf(read, parentGiven);
  if (!parentNode) throw refusal(NOT_A_PARENT_END.code, say.notAParent(parentGiven, null), { input: 'parent' });
  await refusePropertiesSet(read, setNode, 'set');
  await refusePropertiesSet(read, parentNode, 'parent');
  return { setNode, parentNode };
}

// The node property a lock writes and takes away again in the same transaction, so nothing of it is ever committed:
// the same name ADR graph-operations-first-slice/0016's lock (C1) uses.
const LOCK_PROPERTY = 'tapestryLock';
const LOCK_STATEMENT = `UNWIND $rows AS row
   MATCH (n:TapestryNode {tapestryKey: row.key}) WHERE NOT n:GraphChange
   SET n += row.props
   RETURN count(n) AS n`;
/**
 * Take a write lock on one node until the transaction ends (ADR graph-operations-first-slice/0028 Amendment 2): a
 * relationship's DELETE doesn't lock its ends, so two unlink-sets of one set would otherwise both pass their re-check.
 * It sets a property and removes it again, in the statement shape field mapping's copies use, so the node is left as
 * it was and only the lock remains, held until commit or rollback.
 */
async function lockNode(tx, key) {
  await tx.run(LOCK_STATEMENT, { rows: [{ key, props: { [LOCK_PROPERTY]: true } }] });
  await tx.run(LOCK_STATEMENT, { rows: [{ key, props: { [LOCK_PROPERTY]: null } }] });
}

/**
 * lockNode's lock on one end of a link, 'set' or 'parent', before anything is read, then requireEnds. When that end was
 * named by its concept's header, the superset it stands for is locked as well and the ends are read again, so what the
 * caller judges was read under the lock on the node the link is on (ADR graph-operations-first-slice/0140 Decision 2).
 */
async function lockedEnds(tx, ends, end) {
  const locked = new Set();
  let key = ends[end];
  for (;;) {
    await lockNode(tx, key);
    locked.add(key);
    const found = await requireEnds(tx, ends);
    ({ key } = found[`${end}Node`]);
    if (locked.has(key)) return found;
  }
}

/** lockNode's lock on each of `keys`, in the order given, in two statements (story graph-operations-first-slice #17, ADR 0017 Amendment 2). */
async function lockNodes(tx, keys) {
  for (const value of [true, null]) await tx.run(LOCK_STATEMENT, { rows: keys.map((key) => ({ key, props: { [LOCK_PROPERTY]: value } })) });
}

// ── firmware's links and firmware's prune (Decision 6; ADR graph-operations-first-slice/0110 Decision 3) ──
const reader = () => require('../../../lib/installedFirmware');

/** The installed-firmware list's address when firmware made the set at this address, or null. */
function firmwareSetOf(uuid) {
  const R = reader();
  return typeof uuid === 'string' && uuid && R.isFirmwareNode(uuid) ? R.listAddress() : null;
}

/** A node's descriptors (Decision 6): node:<uuid>, and for a superset superset-of:<uuid> of each header that points to it. */
async function descriptorsOf(read, node) {
  const out = node && node.uuid ? [`node:${node.uuid}`] : [];
  if (node && kindOf(node) === 'superset') for (const h of await headersOf(read, node.key)) out.push(`superset-of:${h}`);
  return out;
}

/**
 * Whether firmware made the link from parentNode to setNode, as the reader says → { part, what }, or null. part 'list'
 * when the installed-firmware list names it (in graph.relationships or keptRelationships); 'unlisted' while firmware's
 * own can't be told apart, what then saying why. Reads nothing; `read` is kept for its callers.
 */
async function isFirmwareLink(read, parentNode, setNode) { // eslint-disable-line no-unused-vars
  const R = reader();
  const from = parentNode && parentNode.uuid;
  const to = setNode && setNode.uuid;
  if (!from || !to) return null;
  const made = R.madeRelationship(R.rel().PROP, from, to);
  // A link today's install makes for a community reference, from a firmware concept's superset to the curator's
  // (review round 1, finding 2).
  if (!made && !R.madeReference(from, to)) return null;
  const u = R.unlisted();
  if (u) return { part: 'unlisted', what: u.message };
  const { version } = R.installed();
  if (!made) return { part: 'list', what: `the installed-firmware list (${R.listAddress()}), which names the community reference firmware ${version || 'of no recorded version'} made this link for` };
  return { part: 'list', what: `the installed-firmware list (${R.listAddress()}), which names this link among those firmware ${version || 'of no recorded version'} made` };
}

/**
 * The links install's prune pass (src/firmware/install.js:807–833) would take out, among those a link from `parent` to
 * `set` could affect → [{ parent, set, isNew }], by tapestryKey, isNew when it is that link itself. The supersets are
 * `parent` and those above it that are a firmware concept's, as the reader says (ADR 0110 Decision 3); for each, F, a
 * link F → Y to a direct child is prunable when F is above Y through another parent. With no firmware it reads nothing. Unlike install it walks with no depth limit, on the safe side.
 * Given `before`, what it found before the link was made, it answers only the links that weren't among them, so a
 * redundancy already in the graph never blocks an unrelated link.
 */
async function firmwarePrunes(read, { parent, set, before = null }) {
  const R = reader();
  if (R.firmwareState() === 'none') return [];
  const firmwareSuperset = (d) => d.startsWith('superset-of:') && R.isFirmwareConcept(d.slice('superset-of:'.length));
  const nodes = new Map();
  const self = await nodeOf(read, parent);
  if (self) nodes.set(parent, self);
  const up = await ancestors(read, parent, { nodes });
  // Word's superset (story graph-operations-first-slice #104, ADR 0104 Decision 7): its link to the superset of a concept
  // owed one is R10's, never a reason to refuse, so those children are left out, read in one statement. Every other node
  // directly under it, a plain set or firmware's own superset, is judged as under any covered superset.
  const word = wordDescriptor();
  const covered = [];
  for (const key of new Set([parent, ...up.keys()])) {
    const n = nodes.get(key);
    if (!n || kindOf(n) !== 'superset') continue;
    const ds = await descriptorsOf(read, n);
    if (ds.some(firmwareSuperset)) covered.push({ top: key, isWord: !!word && ds.includes(word) });
  }
  const out = [];
  for (const { top, isWord } of covered) {
    let children = await childrenOf(read, top);
    if (isWord) {
      const owed = await require('./_concepts').owedWordLink(read, children);
      children = children.filter((c) => !owed.has(c));
    }
    for (const child of children) {
      if (isAbove(await ancestors(read, child, { skip: [top, child] }), top)) out.push({ parent: top, set: child, isNew: top === parent && child === set });
    }
  }
  if (!Array.isArray(before)) return out;
  return out.filter((l) => !before.some((b) => b.parent === l.parent && b.set === l.set));
}

/** The descriptor of word's superset, superset-of:<word's address>, or null with no assistant key (ADR 0104 Decision 7). */
function wordDescriptor() {
  const uuid = require('./_concepts').firmwareUuid('word');
  return uuid ? `superset-of:${uuid}` : null;
}

/**
 * The supersets at or above `parent` that are a firmware concept's, as the reader says (the ones firmwarePrunes covers,
 * ADR 0110 Decision 3), and that are below themselves in the class thread → [{ superset, node }], by tapestryKey (ADR
 * graph-operations-first-slice/0102 Decision 6). With no firmware it reads nothing. Read
 * after a link from `parent` to `set`, one the link put below itself is `set`, or has `set` above it. A reinstall's
 * prune takes out each direct link from such a superset to a set that is also below it through another set, and every
 * set on the loop is. Given `before`, what it found before the link was made, it answers only the supersets that
 * weren't among them, so a loop already in the graph never blocks an unrelated link.
 */
async function firmwareLoops(read, { parent, set, before = null }) {
  const R = reader();
  if (R.firmwareState() === 'none') return [];
  const firmwareSuperset = (d) => d.startsWith('superset-of:') && R.isFirmwareConcept(d.slice('superset-of:'.length));
  const nodes = new Map();
  const self = await nodeOf(read, parent);
  if (self) nodes.set(parent, self);
  const up = await ancestors(read, parent, { nodes });
  const out = [];
  for (const key of [...new Set([parent, ...up.keys()])].sort()) {
    const n = nodes.get(key);
    if (!n || kindOf(n) !== 'superset') continue;
    if (!(await descriptorsOf(read, n)).some(firmwareSuperset)) continue;
    if (isAbove(await ancestors(read, key), key)) out.push({ superset: key, node: n });
  }
  if (!Array.isArray(before)) return out;
  return out.filter((l) => !before.some((b) => b.superset === l.superset));
}

// ── peers' links and the instance's own letters (Decision 7) ──
/** The instance's own keys: its assistant's and its owner's. */
function ownKeys() {
  const { getOwnerAssistantPubkey } = require('../../../utils/assistantKeys');
  const { getOwnerPubkey } = require('../../../utils/config');
  return [getOwnerAssistantPubkey(), getOwnerPubkey()].filter((k) => typeof k === 'string' && k);
}

/** R5: whether setNode's own letter names parentNode as its parent, in an s tag. */
async function letterNames(read, parentNode, setNode) {
  if (!setNode.hasLetter || !parentNode.uuid) return false;
  const rows = await read("MATCH (s:TapestryNode {tapestryKey: $key})-[:HAS_TAG]->(t:NostrEventTag) WHERE t.type = 's' RETURN t.value AS value", { key: setNode.key });
  return rows.some((r) => r.value === parentNode.uuid);
}

/**
 * A peer's claim on the link → { author, address }, or null: the set's author isn't one of the instance's own keys, the
 * set has a letter, and one of its s tags is the parent's uuid. That is the link a pull of their class thread makes
 * again (Context 6).
 */
async function peerClaim(read, parentNode, setNode) {
  if (ownKeys().includes(setNode.pubkey)) return null;
  return (await letterNames(read, parentNode, setNode)) ? { author: setNode.pubkey, address: setNode.uuid } : null;
}

/**
 * The instance's own letters that still name the parent → [{ address, says }]: one, when the set's author is one of
 * the instance's own keys, the set has a letter, and one of its s tags is the parent's uuid; else []. A would-be s tag
 * on a set with no event isn't a letter.
 */
async function ownLetters(read, parentNode, setNode) {
  if (!ownKeys().includes(setNode.pubkey)) return [];
  if (!(await letterNames(read, parentNode, setNode))) return [];
  return [{ address: setNode.uuid, says: `its s tag still names ${parentNode.uuid} as a parent, which the graph no longer has it under; export nostr sends a letter that matches when the assistant signed this one, and answers owner-signed and leaves it as it is when the owner did` }];
}

// ── making a set (ADR graph-operations-first-slice/0027) ──
/**
 * Decision 4: refuse unknown-node, naming parent, unless `parent` names a node; then not-a-parent unless it is a
 * superset or a set, naming a concept header's superset as the key to pass. These are the reads and the words
 * requireEnds uses on link-set's parent, so the two accept and refuse the same nodes, but for a concept header, which
 * link-set takes for its superset (ADR graph-operations-first-slice/0140 Decision 2). → the parent node, as R1 reads it
 */
async function requireParent(tx, parent) {
  await N.requireNodes(tx, [['parent', parent]]);
  const read = (cypher, params) => tx.read(cypher, params);
  const node = await nodeOf(read, parent);
  if (!node) throw new Error('the parent went missing after it was found');
  if (kindOf(node) === 'other') throw refusal(NOT_A_PARENT.code, say.notAParent(node, await supersetOf(read, parent)), { input: 'parent' });
  await refusePropertiesSet(read, node, 'parent');
  return node;
}

/** Decision 11: one class-thread link from the node keyed `parent` to the node keyed `set`, by link-set's MERGE. */
async function linkUnder(tx, parent, set) {
  const { PROP } = aliases();
  const { rows } = await tx.run(
    `MATCH (a:TapestryNode {tapestryKey: $from}) WHERE NOT a:GraphChange
     MATCH (b:TapestryNode {tapestryKey: $to}) WHERE NOT b:GraphChange
     MERGE (a)-[r:\`${PROP}\`]->(b)
     RETURN count(r) AS n`,
    { from: parent, to: set },
  );
  if (!rows.length || rows[0].n !== 1) throw new Error(`the new set's ${PROP} found ${rows.length ? rows[0].n : 0} pairs of nodes to join, not 1`);
}

/**
 * A set's word-wrapper JSON (Decision 9), keys in the order firmware's set files hold them: its word block (the-set-of-
 * <slug>, "The set of <name>", "The Set of <Title>"), whose wordTypes list word, set, then the key of each other concept
 * the set is an element of, sorted (D10: membership is the edges); then its set section, holding its slug, name, title
 * and, when given, its description. No value is made up.
 */
function setJson({ name, slug, description = null, others = [] }) {
  const title = CN.toTitleName(name);
  const rest = [...new Set((Array.isArray(others) ? others : []).filter((k) => typeof k === 'string' && k && k !== 'word' && k !== 'set'))].sort();
  const word = { slug: `the-set-of-${slug}`, name: `The set of ${name}`, title: `The Set of ${title}`, wordTypes: ['word', 'set', ...rest] };
  const section = { slug, name, title, ...(typeof description === 'string' && description ? { description } : {}) };
  return { word, set: section };
}

/** The tags of the letter a set write would sign (Decision 10), today's create-set's then json: d, name, z, s, description when given, json. */
function setTags({ d, name, setConcept, parent, description = null, json }) {
  return [['d', d], ['name', name], ['z', setConcept], ['s', parent], ...(typeof description === 'string' && description ? [['description', description]] : []), ['json', json]];
}

/**
 * R7 (Decision 7): this instance's own set directly under the node keyed `parent` that the call repeats: one labelled
 * Set and not Superset, with an address, made by the assistant, with a letter or without, whose name, lowercased, is the
 * name lowercased, or that sits at the address the name and parent give, with or without a nonce. Of several, the one
 * at the plain address, then the lowest tapestryKey. Another author's set is never one. → { key, uuid, name, hasLetter,
 * description, json, parents } or null
 */
async function findSetRepeat(read, { parent, name, ta, address }) {
  const { PROP } = aliases();
  const rows = await read(
    `MATCH (p:TapestryNode {tapestryKey: $parent})-[:${PROP}]->(s:Set)
     WHERE NOT s:Superset AND NOT s:GraphChange AND s.uuid IS NOT NULL AND s.pubkey = $ta
       AND (toLower(s.name) = $name OR s.uuid = $address OR s.uuid STARTS WITH $nonced)
     WITH DISTINCT s
     OPTIONAL MATCH (s)-[:HAS_TAG]->(d:NostrEventTag {type: 'description'})
     OPTIONAL MATCH (s)-[:HAS_TAG]->(j:NostrEventTag {type: 'json'})
     OPTIONAL MATCH (u)-[:${PROP}]->(s)
     RETURN s.tapestryKey AS key, s.uuid AS uuid, s.name AS name, s.id IS NOT NULL AS hasLetter,
            head(collect(DISTINCT d.value)) AS description, head(collect(DISTINCT j.value)) AS json,
            collect(DISTINCT u.tapestryKey) AS parents`,
    { parent, ta, name: name.toLowerCase(), address, nonced: `${address}~` },
  );
  const found = rows.filter((r) => typeof r.key === 'string');
  found.sort((a, b) => (a.uuid === address ? 0 : 1) - (b.uuid === address ? 0 : 1) || a.key.localeCompare(b.key));
  const r = found[0];
  if (!r) return null;
  const parents = [...new Set((Array.isArray(r.parents) ? r.parents : []).filter((k) => typeof k === 'string'))].sort();
  return {
    key: r.key,
    uuid: typeof r.uuid === 'string' ? r.uuid : null,
    name: typeof r.name === 'string' ? r.name : null,
    hasLetter: r.hasLetter === true,
    description: typeof r.description === 'string' && r.description ? r.description : null,
    json: r.json === undefined ? null : r.json,
    parents,
  };
}

/** Each input given that differs from what the repeated set holds (Decision 7): the name, case included; the description, when one is given. */
function setDiffers(repeat, { name, description }) {
  const out = [];
  if (repeat.name !== name) out.push({ input: 'name', given: name, holds: repeat.name });
  const held = typeof repeat.description === 'string' && repeat.description ? repeat.description : null;
  if (typeof description === 'string' && description !== held) out.push({ input: 'description', given: description, holds: held });
  return out;
}

/** A set as an answer gives it (Decision 13). */
function describeSet({ key, address = null, name = null, slug = null, description = null, parents = [], hasLetter = false }) {
  return {
    tapestryKey: key,
    address: typeof address === 'string' && address ? address : null,
    name: typeof name === 'string' ? name : null,
    slug: typeof slug === 'string' && slug ? slug : null,
    description: typeof description === 'string' && description ? description : null,
    parents: [...parents],
    hasLetter: hasLetter === true,
  };
}

// ── whether a superset reaches a node (story graph-operations-first-slice #101, ADR graph-operations-first-slice/0101) ──
/** A parent no superset reaches (Decision 9): create-set and link-set refuse to put anything under it. */
const UNREACHED_PARENT = Object.freeze({ code: 'unreached-parent', status: 409, when: 'A parent no superset reaches: no IS_THE_CONCEPT_FOR link ends at it or at any node above it, so by the firmware\'s rules it is no set and nothing may go under it; the refusal names it, and the way on' });

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Whether a superset reaches the node `key` (Decisions 1 and 2): an IS_THE_CONCEPT_FOR link ends at it, or at a node
 * above it by class-thread links, however many. Labels aren't read. It walks up a level at a time, one read a level,
 * each node read once, and stops at the first level that holds such a node; a loop nothing reaches ends once each of its
 * nodes is read. → { reached, path }. `path` is the tapestryKeys of the nodes between `key` and that superset, nearest
 * first, neither end among them: [] for a superset and for a node directly under one, null when none reaches it (ADR
 * graph-operations-first-slice/0102 Decision 7). Of several ways up it answers one by tapestryKey: each level's nodes
 * are taken in tapestryKey order, a parent is kept with the first child it was found through, and of the supersets met
 * at one level the lowest key is the top, so the same graph gives the same path. A key that names no node, or a change
 * entry, isn't reached.
 */
async function reachedBySuperset(read, key) {
  if (typeof key !== 'string' || !key) return { reached: false, path: null };
  const { INIT, PROP } = aliases();
  const seen = new Set([key]);
  const via = new Map(); // a node above `key` → the child it was first found through
  let level = [key];
  while (level.length) {
    const rows = (await read(
      `UNWIND $keys AS key
       MATCH (n:TapestryNode {tapestryKey: key})
       WHERE NOT n:GraphChange
       OPTIONAL MATCH (n)<-[:${PROP}]-(u:TapestryNode)
       WHERE NOT u:GraphChange
       RETURN key, EXISTS { MATCH (h)-[:${INIT}]->(n) } AS top, u.tapestryKey AS parent`,
      { keys: level },
    )).filter((r) => typeof r.key === 'string').sort((a, b) => cmp(a.key, b.key) || cmp(a.parent || '', b.parent || ''));
    const top = rows.find((r) => r.top === true);
    if (top) {
      const path = [];
      for (let k = via.get(top.key); k !== undefined && k !== key; k = via.get(k)) path.push(k);
      return { reached: true, path: path.reverse() };
    }
    const next = [];
    for (const r of rows) {
      if (typeof r.parent !== 'string' || !r.parent || seen.has(r.parent)) continue;
      seen.add(r.parent);
      via.set(r.parent, r.key);
      next.push(r.parent);
    }
    level = next.sort(cmp);
  }
  return { reached: false, path: null };
}

/** How many of a node's links holdsOf names, at most. */
const HELD_NAMED = 5;
/**
 * What the node `key` holds (Decision 3): how many nodes its element links and its class-thread links run to, change
 * entries left out, whoever wrote the node at the end, and the first five of each by tapestryKey, with their names. A
 * node two copies of one link run to, as older paths could make, counts once. A link from the node to itself is a set it
 * holds. Both types are the reader's names (ADR 0093). → { elements: { count, first: [{ tapestryKey, name }] }, sets: … }
 */
async function holdsOf(read, key) {
  const { PROP, TERM } = aliases();
  const rows = await read(
    `MATCH (n:TapestryNode {tapestryKey: $key})-[r:${TERM}|${PROP}]->(m:TapestryNode)
     WHERE NOT n:GraphChange AND NOT m:GraphChange
     RETURN type(r) AS type, m.tapestryKey AS key, m.name AS name`,
    { key },
  );
  const of = (type) => {
    const links = rows.filter((r) => r.type === type && typeof r.key === 'string');
    const byKey = new Map();
    for (const r of links) if (!byKey.has(r.key)) byKey.set(r.key, { tapestryKey: r.key, name: typeof r.name === 'string' && r.name ? r.name : null });
    const first = [...byKey.values()].sort((a, b) => (a.tapestryKey < b.tapestryKey ? -1 : a.tapestryKey > b.tapestryKey ? 1 : 0)).slice(0, HELD_NAMED);
    return { count: byKey.size, first };
  };
  return { elements: of(TERM), sets: of(PROP) };
}

/** "1 element", "7 sets", "no sets", for messages. */
function countOf(n, noun) {
  if (!n) return `no ${noun}s`;
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}
/** What holdsOf found, in words: the counts, and the first of each named. */
function heldWords(held) {
  const named = (part, noun) => {
    if (!part.count) return null;
    const names = part.first.map((x) => describe({ key: x.tapestryKey, name: x.name })).join(', ');
    const more = part.count > part.first.length ? `, the first ${part.first.length} by tapestryKey` : '';
    return `${countOf(part.count, noun)} (${names}${more})`;
  };
  const parts = [named(held.elements, 'element'), named(held.sets, 'set')];
  const listed = parts.filter(Boolean);
  if (!held.elements.count) listed.push(countOf(0, 'element'));
  if (!held.sets.count) listed.push(countOf(0, 'set'));
  return listed.join(' and ');
}

/**
 * Decision 9: refuse unreached-parent when no superset reaches `node`, a node nodeOf read; `input` names the input it
 * came from. → the walk's answer, when it is reached
 */
async function requireReached(read, node, input) {
  const r = await reachedBySuperset(read, node.key);
  if (r.reached) return r;
  throw refusal(UNREACHED_PARENT.code, `No superset reaches ${describe(node)}, which ${input} names: no IS_THE_CONCEPT_FOR link ends at it or at any node above it, so by the firmware's rules it is no set, and nothing may go under it. Nothing changed. Put it under a superset, or under a set a superset reaches, first (graph link-set), or delete it (graph delete-set).`, { input });
}

/**
 * Refuse properties-set when `node`, a node nodeOf read, is a concept's Properties Set (ADR 0127 Decision 4); `input`
 * names the input it came from. One read, K.isPropertiesSet's check, which also reads the concept the set is for, so
 * the refusal names it as `other` (ADR concept-sets-workspace/0004 Amendment 1).
 */
async function refusePropertiesSet(read, node, input) {
  if (!node) return;
  const R = require('./_concepts').rel();
  const rows = await read(`MATCH (h:TapestryNode)<-[:${R.PROPERTIES}]-(ps:TapestryNode {tapestryKey: $key})
     RETURN DISTINCT h.tapestryKey AS key, h.name AS name
     ORDER BY CASE WHEN h.name IS NULL THEN 1 ELSE 0 END, h.name, h.tapestryKey`, { key: node.key });
  if (!rows.length) return;
  const other = { tapestryKey: rows[0].key, name: typeof rows[0].name === 'string' ? rows[0].name : null };
  throw refusal(PROPERTIES_SET.code, `${describe(node)}, which ${input} names, is a concept's Properties Set: it holds that concept's properties, under property's superset, and graph add-property and graph remove-property change what it holds. Its place in the class thread follows them, so no set write puts a set under it, takes it from under its parent or moves an element into it or out of it. Nothing changed.`, { input, other });
}

module.exports = {
  UNKNOWN_SET_OR_PARENT,
  PROPERTIES_SET,
  refusePropertiesSet,
  NOT_A_SET,
  NOT_A_PARENT,
  NOT_A_SET_END,
  NOT_A_PARENT_END,
  LINK,
  say,
  aliases,
  describe,
  nodeOf, nodesOf,
  kindOf,
  supersetOf,
  parentsOf,
  isLinked,
  childrenOf,
  ancestors,
  isAbove,
  chain,
  requireEnds,
  lockedEnds,
  lockNode,
  lockNodes,
  descriptorsOf,
  isFirmwareLink,
  firmwareSetOf,
  firmwarePrunes,
  firmwareLoops,
  peerClaim,
  ownLetters,
  requireParent,
  linkUnder,
  setJson,
  setTags,
  findSetRepeat,
  setDiffers,
  describeSet,
  UNREACHED_PARENT,
  reachedBySuperset,
  holdsOf,
  heldWords,
  requireReached,
};
