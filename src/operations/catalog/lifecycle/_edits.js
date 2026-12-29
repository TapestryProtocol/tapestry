'use strict';
/**
 * The firmware edits a reinstall would undo (story firmware-safety-switch #1, ADR firmware-safety-switch/0001
 * Decision 1).
 *
 * A firmware edit is a node or relationship that seed-firmware's plan keeps and that a graph operation's change entry
 * names. seed-firmware keeps a firmware node whose content differs from what was installed (or, with no record, from
 * the firmware), and a relationship between firmware nodes that was taken out or whose properties changed. So these
 * fall out by themselves:
 *   - a deleted firmware node: it comes back as added, and so do its relationships;
 *   - an edit since brought in line: it is no longer kept;
 *   - a difference the older installer left with nobody editing: no graph operation's entry names it.
 * The change entries don't count when they aren't the graph group's (seed-firmware, the migrations, import, export,
 * rules), when the change is a deletion (whose `nodes` names the other ends), or when it changes a section kept beside
 * the node (`property: 'tapestryOwnSections'`), which seed-firmware doesn't compare and the older install doesn't touch.
 * A change names a node by `node` or `nodes`, and concept-updated names the header it changes by `concept`. A change
 * that holds `type`, `from` and `to` changes a relationship, and counts only when it is a kept one: the end its `node`
 * or `nodes` names didn't change. misfit-tolerated records a finding and counts for nothing, and so does
 * value-node-shared, which leaves what seed-firmware compares as it was. A property write's commit
 * rewrites its concept's property tree graph and primary property and no change names them, so its five kinds also
 * count those two of the concept whose header their `concept` names, and the read asks for the entries that name such
 * a header. When two entries that count an item have the same `at`, the one with the greater id is its last (ADR 0001
 * Amendment 2). Every change kind the graph catalog records is classed in
 * test/operations/lifecycle/firmware-edits.test.js's KINDS.
 *
 *   readFirmwareEdits(read, { first, every, detail })  read is (cypher, params) → rows. Reads the state and plan
 *                                       seed-firmware would read, then the change entries that name a kept node or
 *                                       relationship's end. No assistant key, firmware that can't be read, no
 *                                       installed-firmware graph or a held address answers no edits. A read that fails
 *                                       rejects. Writes nothing and takes no lock.
 *   editsOf(plan, state, entries, { first, every, detail })  the counting rules, pure: entries are rows { id, at,
 *                                       byRole, byPubkey, operation, changes } with changes as the entry's JSON text.
 *   → { count, nodes, relationships, first, more }: first holds up to `first` items (20 when not given), nodes by
 *     address, then relationships by type, from and to:
 *       { kind: 'node', address, tapestryKey, name, differs: <plan's parts>, last }
 *       { kind: 'relationship', type, from: { address, tapestryKey }, to: { address, tapestryKey },
 *         differs: 'missing' | 'properties', last }
 *     last is the latest entry that counted the item: { at, by: { role, pubkey }, operation, entry }, pubkey null for
 *     the instance's own writes, as the change history gives it.
 *
 * What lifecycle firmware-edits asks for besides (story firmware-safety-switch #4, ADR firmware-safety-switch/0004
 * § 3a and Implementation notes "Server"; Amendment 1 item 1). The reinstall route asks for neither, so its answer stays
 * as story 1 set it:
 *   every: true    every item, first aside.
 *   detail: true   each relationship end gains its name, from the state; `from` gains its concept, { tapestryKey, name }
 *                  of the concept whose class thread holds it as one of its sets or as its superset, by the plan's
 *                  roles (a firmware set is one of its own concept's sets, never the concept set's, whose superset
 *                  holds it as an element), or null; and the answer gains wouldAdd, how many nodes the plan adds.
 *
 * Its name starts with `_`, so the loader skips it. It requires nothing when it loads.
 */

const FIRST = 20;
const DELETIONS = new Set(['node-deleted', 'concept-deleted']);
// misfit-tolerated: a finding a write let through with tolerate, which writes nothing of its own, and the write's own
// change is judged. value-node-shared: an Atom was pointed to a node that was there, which gains a label and a
// membership in tapestry value, neither of which seed-firmware compares (ADR node-reduction-verdict/0002 Decision 2).
const NOTHING = new Set(['misfit-tolerated', 'value-node-shared']);
// The one kind that names the node it changes outside node and nodes: graph update-concept's header, as `concept`.
const HEADER = 'concept-updated';
// The kinds a property write's commit records (_properties.js), which also rewrites the concept's property tree graph
// and primary property unnamed: each counts those two, found by the header its `concept` names (ADR 0001 Amendment 2
// item 9). Firmware ships no other property node, so no other node of the tree can be firmware's.
const REWRITTEN = new Set(['propertyTreeGraph', 'primaryProperty']);
const PROPERTY_WRITES = new Set(['property-added', 'property-changed', 'property-removed', 'schema-changed', 'properties-set-aligned', 'definitions-aligned']);
const OWN_SECTIONS = 'tapestryOwnSections';
// size([…]) > 0 and not any(…), so the test graph's Cypher engine runs it as Neo4j does.
const ENTRIES = `MATCH (c:GraphChange)
WHERE c.operation STARTS WITH 'graph ' AND size([k IN coalesce(c.keys, []) WHERE k IN $keys]) > 0
RETURN c.tapestryKey AS id, c.at AS at, c.byRole AS byRole, c.byPubkey AS byPubkey, c.operation AS operation, c.changes AS changes`;

const none = (detail) => ({ count: 0, nodes: 0, relationships: 0, first: [], more: 0, ...(detail ? { wouldAdd: 0 } : {}) });
// The roles of a node a concept's class thread holds as one of its sets or as its superset (Amendment 1 item 1).
const SET_ROLES = new Set(['set', 'superset']);
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const isText = (x) => typeof x === 'string' && x !== '';
const relKey = (type, from, to) => `${type}\u0000${from}\u0000${to}`;

/** The node at an address in the state readState read: a firmware node, or a letter's. */
function nodeAt(state, address) {
  return (state.found && state.found.get(address)) || (state.letters && state.letters.get(address)) || null;
}

/**
 * The plan's kept nodes and relationships that can be named, by tapestryKey and by type and ends' keys; and trees, each
 * header's tapestryKey → the tapestryKeys of its concept's kept property tree graph and primary property, whatever the
 * header's own outcome.
 */
function candidatesOf(plan, state) {
  const nodes = new Map();
  const headers = new Map(); // concept slug → its header's tapestryKey
  const treeOf = new Map(); // concept slug → its kept property tree graph's and primary property's tapestryKeys
  for (const n of plan.nodes || []) {
    if (n.role === 'conceptHeader' && isText(n.tapestryKey) && isText(n.concept)) headers.set(n.concept, n.tapestryKey);
    if (n.outcome !== 'kept' || !isText(n.tapestryKey)) continue;
    nodes.set(n.tapestryKey, n);
    if (REWRITTEN.has(n.role) && isText(n.concept)) treeOf.set(n.concept, [...(treeOf.get(n.concept) || []), n.tapestryKey]);
  }
  const trees = new Map();
  for (const [slug, tree] of treeOf) if (headers.has(slug)) trees.set(headers.get(slug), tree);
  const rels = new Map();
  for (const r of plan.relationships || []) {
    if (r.outcome !== 'kept') continue;
    const from = nodeAt(state, r.from);
    const to = nodeAt(state, r.to);
    if (!from || !to || !isText(from.key) || !isText(to.key)) continue;
    rels.set(relKey(r.type, from.key, to.key), { r, from: { address: r.from, tapestryKey: from.key }, to: { address: r.to, tapestryKey: to.key } });
  }
  return { nodes, rels, trees };
}

/**
 * detail's ends: from → { address, tapestryKey, name, concept }, to → { address, tapestryKey, name }. A name is the
 * node's in the state; a concept is its header's tapestryKey and name, from the plan's node at the end's address, a set
 * or superset of that concept, or null.
 */
function endsOf(plan, state) {
  const byAddress = new Map();
  const headers = new Map(); // concept slug → its header's plan node
  for (const n of plan.nodes || []) {
    if (isText(n.address)) byAddress.set(n.address, n);
    if (n.role === 'conceptHeader' && isText(n.concept)) headers.set(n.concept, n);
  }
  const nameAt = (address) => { const at = nodeAt(state, address); return at && at.name !== undefined ? at.name : null; };
  const conceptOf = (address) => {
    const n = byAddress.get(address);
    const h = n && SET_ROLES.has(n.role) ? headers.get(n.concept) : null;
    return h && isText(h.tapestryKey) ? { tapestryKey: h.tapestryKey, name: nameAt(h.address) } : null;
  };
  return {
    from: (end) => ({ ...end, name: nameAt(end.address), concept: conceptOf(end.address) }),
    to: (end) => ({ ...end, name: nameAt(end.address) }),
  };
}

/** An entry's changes, or null when they can't be read. */
function changesOf(e) {
  if (Array.isArray(e.changes)) return e.changes;
  try {
    const parsed = JSON.parse(e.changes);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function lastOf(e) {
  const role = e.byRole === undefined ? null : e.byRole;
  return { at: e.at, by: { role, pubkey: role === 'local' ? null : (e.byPubkey || null) }, operation: e.operation, entry: e.id };
}

function editsOf(plan, state, entries, { first = FIRST, every = false, detail = false } = {}) {
  const { nodes, rels, trees } = candidatesOf(plan || {}, state || {});
  const latest = new Map(); // node key, or relationship key → the latest entry that counted it
  const count = (k, e) => {
    const was = latest.get(k);
    const later = was ? byText(String(was.at || ''), String(e.at || '')) || byText(String(was.id || ''), String(e.id || '')) : -1;
    if (later < 0) latest.set(k, e);
  };
  for (const e of entries || []) {
    if (!e || typeof e.operation !== 'string' || !e.operation.startsWith('graph ')) continue;
    const changes = changesOf(e);
    if (!changes) continue;
    for (const c of changes) {
      if (!c || typeof c !== 'object' || DELETIONS.has(c.change) || NOTHING.has(c.change) || c.property === OWN_SECTIONS) continue;
      if (isText(c.type) && isText(c.from) && isText(c.to)) {
        const rk = relKey(c.type, c.from, c.to);
        if (rels.has(rk)) count(`r\u0000${rk}`, e);
        continue;
      }
      const named = [
        c.node, ...(Array.isArray(c.nodes) ? c.nodes : []),
        ...(c.change === HEADER ? [c.concept] : []),
        ...(PROPERTY_WRITES.has(c.change) && trees.has(c.concept) ? trees.get(c.concept) : []),
      ].filter(isText);
      for (const k of named) if (nodes.has(k)) count(`n\u0000${k}`, e);
    }
  }

  const nodeItems = [];
  for (const [k, n] of nodes) {
    const e = latest.get(`n\u0000${k}`);
    if (!e) continue;
    const at = nodeAt(state, n.address);
    nodeItems.push({ kind: 'node', address: n.address, tapestryKey: k, name: at && at.name !== undefined ? at.name : null, differs: Array.isArray(n.parts) ? [...n.parts] : [], last: lastOf(e) });
  }
  nodeItems.sort((a, b) => byText(a.address, b.address));
  const relItems = [];
  const ends = detail === true ? endsOf(plan || {}, state || {}) : null;
  for (const [k, x] of rels) {
    const e = latest.get(`r\u0000${k}`);
    if (!e) continue;
    relItems.push({ kind: 'relationship', type: x.r.type, from: ends ? ends.from(x.from) : x.from, to: ends ? ends.to(x.to) : x.to, differs: x.r.missing ? 'missing' : 'properties', last: lastOf(e) });
  }
  relItems.sort((a, b) => byText(a.type, b.type) || byText(a.from.address, b.from.address) || byText(a.to.address, b.to.address));

  const all = [...nodeItems, ...relItems];
  const shown = every === true ? all : all.slice(0, Number.isInteger(first) && first >= 0 ? first : FIRST);
  const answer = { count: all.length, nodes: nodeItems.length, relationships: relItems.length, first: shown, more: all.length - shown.length };
  // wouldAdd: the nodes a seed-firmware run would put back (ADR firmware-safety-switch/0004 § 4a).
  return detail === true ? { ...answer, wouldAdd: ((plan && plan.nodes) || []).filter((n) => n && n.outcome === 'added').length } : answer;
}

async function readFirmwareEdits(read, { first = FIRST, every = false, detail = false } = {}) {
  const ask = typeof read === 'function' ? read : (cypher, params) => require('../../graph').read(cypher, params);
  const ta = require('../graph/_concepts').assistant();
  if (!ta) return none(detail);
  const { buildTarget } = require('../../../firmware/target');
  const target = buildTarget({ dir: require('../../../api/normalize/firmware').firmwareDir(), ta });
  if (target.problems.length) return none(detail);
  const S = require('./_seed');
  const state = await S.readState(ask, target);
  // No installed-firmware graph: nothing was recorded to keep an edit against, and the reinstall runs as it did.
  if (state.held || !state.last) return none(detail);
  let plan;
  try {
    plan = S.plan(target, state);
  } catch (err) {
    if (err && err.code === S.ADDRESS_HELD.code) return none(detail);
    throw err;
  }
  const { nodes, rels, trees } = candidatesOf(plan, state);
  // A property write's entry names the header, not the tree graph it rewrote: ask for the header too.
  const keys = new Set([...nodes.keys(), ...trees.keys()]);
  for (const x of rels.values()) { keys.add(x.from.tapestryKey); keys.add(x.to.tapestryKey); }
  if (!keys.size) return detail === true ? editsOf(plan, state, [], { detail }) : none();
  const entries = await ask(ENTRIES, { keys: [...keys].sort() });
  return editsOf(plan, state, entries, { first, every, detail });
}

module.exports = { readFirmwareEdits, editsOf };
