'use strict';
/**
 * What counts as a firmware edit: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md ("What counts as a
 *          firmware edit"; AC-2, AC-4)
 *   ADR:   engineering-team/decisions/firmware-safety-switch/0001-reinstall-stops-for-firmware-edits.md (Decision 1)
 *   Plan:  engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.test-plan.md
 *
 * Stack-free and pure. src/operations/catalog/lifecycle/_edits.js's editsOf(plan, state, entries, { first }) is given
 * seed-firmware's plan (its nodes and relationships, each with an outcome), the state readState read (state.found: each
 * firmware node's address → { key, address, name }) and the change entries the read found, as rows
 * { id, at, byRole, byPubkey, operation, changes } with changes as the entry's JSON text. Nothing reads a graph.
 *
 *   FE1   a kept node a graph operation's change names, by node: it counts, with the item's whole shape
 *   FE2   a kept node with no record counts the same, with the parts that differ from firmware
 *   FE3   a kept relationship a change names by its type and both ends: missing, or its properties changed
 *   FE4   kept nodes and relationships no change entry names count for nothing (the older installer's drift)
 *   FE5   entries of other groups (lifecycle, import, export, rules) count for nothing
 *   FE6   a deletion's change naming a node in `nodes` counts for nothing; another change's `nodes` counts
 *   FE7   a change to a section kept beside (property tapestryOwnSections) counts for nothing
 *   FE8   a change naming a node that isn't kept (unchanged, made again after a delete, brought in line) counts nothing
 *   FE9   a relationship counts only for a change with its type and its two ends, in that direction
 *   FE10  an item's last is the latest entry that counted it, with by.pubkey null for the instance
 *   FE11  an entry whose changes can't be read is skipped, and the others still count
 *   FE12  the order (nodes by address, then relationships by type, from, to), the cap, and the counts
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, OWNER, assert, show } = S;
const { test, run } = S.makeSuite('operations: what counts as a firmware edit (firmware-safety-switch #1)');
const EDITS = path.join(ROOT, 'src/operations/catalog/lifecycle/_edits.js');
const ADMIN = 'ad'.repeat(32);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** editsOf, or a failure that names the missing module. */
function editsOf(...args) {
  let E;
  try { E = require(EDITS); } catch (err) {
    if (err && err.code === 'MODULE_NOT_FOUND' && String(err.message).includes('_edits')) {
      throw new Error('src/operations/catalog/lifecycle/_edits.js is missing: ADR firmware-safety-switch/0001 Decision 1 makes it, exporting editsOf');
    }
    throw err;
  }
  assert(typeof E.editsOf === 'function', `_edits.js exports editsOf(plan, state, entries, { first }); got ${show(Object.keys(E))}`);
  return E.editsOf(...args);
}

// ── fixtures ──
const node = (id, name) => ({ key: `k${id}`, address: `addr-${id}`, name });
const NAMES = { a: 'alpha', b: 'beta', c: 'gamma', d: 'delta' };
function stateOf(ids = Object.keys(NAMES)) {
  return { found: new Map(ids.map((id) => [`addr-${id}`, node(id, NAMES[id] || `node ${id}`)])), letters: new Map() };
}
/** A plan node: { address, target, tapestryKey, outcome, … } as seed-firmware's plan gives it. */
const pn = (id, outcome, more = {}) => ({ address: `addr-${id}`, target: `addr-${id}`, tapestryKey: outcome === 'added' ? null : `k${id}`, role: 'element', outcome, ...more });
const kept = (id, parts = ['name'], more = {}) => pn(id, 'kept', { parts, ...more });
/** A plan relationship, by its ends' addresses. */
const pr = (type, from, to, outcome, more = {}) => ({ type, from: `addr-${from}`, to: `addr-${to}`, outcome, ...more });
/** A change entry row as the read returns it. */
function entry(id, at, operation, changes, { role = 'owner', pubkey = OWNER } = {}) {
  return { id, at, byRole: role, byPubkey: role === 'local' ? null : pubkey, operation, changes: typeof changes === 'string' ? changes : JSON.stringify(changes) };
}
const T1 = '2026-12-18T10:00:00.000Z';
const T2 = '2026-12-18T11:00:00.000Z';
const T3 = '2026-12-18T12:00:00.000Z';
const renamed = (id) => ({ change: 'node-renamed', node: `k${id}`, was: 'before', now: NAMES[id] || id });
const NONE = { count: 0, nodes: 0, relationships: 0, first: [], more: 0 };

test('FE1 [story: what counts; AC-2; Decision 1]: a kept node a graph operation\'s change names counts, as { kind, address, tapestryKey, name, differs, last }', () => {
  const plan = { nodes: [kept('a', ['name']), pn('b', 'unchanged')], relationships: [] };
  const r = editsOf(plan, stateOf(), [entry('gc-1', T1, 'graph update-node', [renamed('a')])], {});
  const want = {
    count: 1, nodes: 1, relationships: 0,
    first: [{ kind: 'node', address: 'addr-a', tapestryKey: 'ka', name: 'alpha', differs: ['name'], last: { at: T1, by: { role: 'owner', pubkey: OWNER }, operation: 'graph update-node', entry: 'gc-1' } }],
    more: 0,
  };
  assert(same(r, want), `${show(want)}; got ${show(r)}`);
});

test('FE2 [story: what counts; AC-2]: a kept node with no record counts the same, its differs the parts that differ from firmware', () => {
  const plan = { nodes: [kept('b', ['json', 'tags:z'], { noRecord: true })], relationships: [] };
  const changes = [{ change: 'field-changed', node: 'kb', concept: 'kc', field: 'description', was: 'x', now: 'y' }];
  const r = editsOf(plan, stateOf(), [entry('gc-2', T1, 'graph update-node', changes, { role: 'admin', pubkey: ADMIN })], {});
  const item = r && r.first && r.first[0];
  assert(r.count === 1 && item && item.kind === 'node' && item.tapestryKey === 'kb' && same(item.differs, ['json', 'tags:z']), `one node item for kb, differs ["json","tags:z"]; got ${show(r)}`);
  assert(same(item.last.by, { role: 'admin', pubkey: ADMIN }), `by the admin; got ${show(item.last)}`);
});

test('FE3 [story: what counts (memberships, set links taken out or moved); AC-2; Decision 1]: a kept relationship a change names by its type and both ends counts: missing, or its properties changed', () => {
  const plan = {
    nodes: [pn('a', 'unchanged'), pn('b', 'unchanged'), pn('c', 'unchanged')],
    relationships: [pr('HAS_ELEMENT', 'a', 'b', 'kept', { missing: true }), pr('IS_A_SUPERSET_OF', 'a', 'c', 'kept', { was: { weight: 2 } })],
  };
  const entries = [
    entry('gc-3', T1, 'graph move-element', [{ change: 'membership-removed', type: 'HAS_ELEMENT', from: 'ka', to: 'kb', node: 'kb', concept: 'kz' }]),
    entry('gc-4', T2, 'graph link-set', [{ change: 'set-linked', type: 'IS_A_SUPERSET_OF', from: 'ka', to: 'kc' }]),
  ];
  const r = editsOf(plan, stateOf(), entries, {});
  const want = {
    count: 2, nodes: 0, relationships: 2,
    first: [
      { kind: 'relationship', type: 'HAS_ELEMENT', from: { address: 'addr-a', tapestryKey: 'ka' }, to: { address: 'addr-b', tapestryKey: 'kb' }, differs: 'missing', last: { at: T1, by: { role: 'owner', pubkey: OWNER }, operation: 'graph move-element', entry: 'gc-3' } },
      { kind: 'relationship', type: 'IS_A_SUPERSET_OF', from: { address: 'addr-a', tapestryKey: 'ka' }, to: { address: 'addr-c', tapestryKey: 'kc' }, differs: 'properties', last: { at: T2, by: { role: 'owner', pubkey: OWNER }, operation: 'graph link-set', entry: 'gc-4' } },
    ],
    more: 0,
  };
  assert(same(r, want), `${show(want)}; got ${show(r)}`);
});

test('FE4 [story: doesn\'t count (older-installer drift); AC-4 (b)]: kept nodes and relationships no change entry names count for nothing', () => {
  const plan = { nodes: [kept('a'), kept('b', ['json'], { noRecord: true })], relationships: [pr('HAS_ELEMENT', 'a', 'b', 'kept', { missing: true, noRecord: true })] };
  const r = editsOf(plan, stateOf(), [], {});
  assert(same(r, NONE), `${show(NONE)}; got ${show(r)}`);
  const other = editsOf(plan, stateOf(), [entry('gc-x', T1, 'graph update-node', [renamed('c')])], {});
  assert(same(other, NONE), `an entry naming another node changes nothing; got ${show(other)}`);
});

test('FE5 [story: doesn\'t count (seed-firmware\'s and migrations\' writes); AC-4 (b), (c)]: entries of other groups count for nothing; the same change from a graph operation counts', () => {
  const plan = { nodes: [kept('a')], relationships: [pr('HAS_ELEMENT', 'a', 'b', 'kept', { missing: true })] };
  const changes = [renamed('a'), { change: 'membership-removed', type: 'HAS_ELEMENT', from: 'ka', to: 'kb', node: 'kb' }];
  for (const operation of ['lifecycle seed-firmware', 'lifecycle migrate', 'import nostr', 'export nostr', 'rules fix']) {
    const r = editsOf(plan, stateOf(), [entry('gc-5', T1, operation, changes)], {});
    assert(same(r, NONE), `${operation}: ${show(NONE)}; got ${show(r)}`);
  }
  const g = editsOf(plan, stateOf(), [entry('gc-5', T1, 'graph batch', changes), entry('gc-6', T2, 'graph update-node', changes)], {});
  assert(g.count === 2 && g.nodes === 1 && g.relationships === 1, `from graph update-node: the node and the relationship count; got ${show(g)}`);
});

test('FE6 [story: doesn\'t count (deletions); Decision 1]: a deletion\'s change naming a kept node in nodes counts for nothing; another change\'s nodes counts', () => {
  const plan = { nodes: [kept('a')], relationships: [] };
  const deletions = [
    entry('gc-7', T1, 'graph delete-node', [{ change: 'node-deleted', node: 'kgone', nodes: ['ka'], was: {} }]),
    entry('gc-8', T2, 'graph delete-concept', [{ change: 'concept-deleted', node: 'kgone2', nodes: ['ka'], count: 1 }]),
  ];
  const r = editsOf(plan, stateOf(), deletions, {});
  assert(same(r, NONE), `deletions: ${show(NONE)}; got ${show(r)}`);
  const listed = editsOf(plan, stateOf(), [...deletions, entry('gc-9', T3, 'graph enumerate', [{ change: 'enumeration-added', type: 'ENUMERATES', from: 'kx', to: 'ky', nodes: ['ka'] }])], {});
  assert(listed.count === 1 && listed.first[0].tapestryKey === 'ka' && listed.first[0].last.entry === 'gc-9', `enumeration-added's nodes counts ka, its last gc-9; got ${show(listed)}`);
});

test('FE7 [story: doesn\'t count (own items placed under firmware\'s); ADR Context]: a change to a section kept beside, property tapestryOwnSections, counts for nothing', () => {
  const plan = { nodes: [kept('a', ['json'])], relationships: [] };
  const own = { change: 'field-changed', node: 'ka', concept: 'kmine', field: 'notes', was: null, now: 'x', property: 'tapestryOwnSections' };
  const r = editsOf(plan, stateOf(), [entry('gc-10', T1, 'graph update-node', [own])], {});
  assert(same(r, NONE), `${show(NONE)}; got ${show(r)}`);
  const { property, ...field } = own;
  const f = editsOf(plan, stateOf(), [entry('gc-11', T1, 'graph update-node', [field])], {});
  assert(f.count === 1, `the same field change on the node's own JSON counts; got ${show(f)}`);
});

test('FE8 [story: doesn\'t count (deletions, restored edits)]: a change naming a node that isn\'t kept counts for nothing', () => {
  const plan = {
    nodes: [pn('a', 'unchanged'), pn('b', 'changed'), pn('c', 'put-back', { parts: ['json'] }), pn('e', 'added'), pn('d', 'unchanged', { adopt: true })],
    relationships: [pr('HAS_ELEMENT', 'a', 'b', 'unchanged'), pr('HAS_ELEMENT', 'a', 'c', 'added'), pr('HAS_ELEMENT', 'a', 'd', 'changed')],
  };
  const changes = ['a', 'b', 'c', 'd', 'e'].map(renamed)
    .concat(['b', 'c', 'd'].map((t) => ({ change: 'membership-removed', type: 'HAS_ELEMENT', from: 'ka', to: `k${t}`, node: `k${t}` })));
  const r = editsOf(plan, stateOf(['a', 'b', 'c', 'd']), [entry('gc-12', T1, 'graph update-node', changes)], {});
  assert(same(r, NONE), `${show(NONE)}; got ${show(r)}`);
});

test('FE9 [Decision 1]: a relationship counts only for a change with its type and its two ends, in that direction', () => {
  const plan = { nodes: [pn('a', 'unchanged'), pn('b', 'unchanged'), pn('c', 'unchanged')], relationships: [pr('HAS_ELEMENT', 'a', 'b', 'kept', { missing: true })] };
  const changes = [
    { change: 'set-unlinked', type: 'IS_A_SUPERSET_OF', from: 'ka', to: 'kb' },
    { change: 'membership-removed', type: 'HAS_ELEMENT', from: 'kb', to: 'ka', node: 'ka' },
    { change: 'membership-removed', type: 'HAS_ELEMENT', from: 'ka', to: 'kc', node: 'kc' },
    renamed('a'),
  ];
  const r = editsOf(plan, stateOf(), [entry('gc-13', T1, 'graph move-element', changes)], {});
  assert(same(r, NONE), `${show(NONE)}; got ${show(r)}`);
});

test('FE10 [AC-2 (when and by whom); Decision 1]: an item\'s last is the latest entry that counted it; the instance\'s has by.pubkey null', () => {
  const plan = { nodes: [kept('a')], relationships: [] };
  const entries = [
    entry('gc-late-other', T3, 'lifecycle seed-firmware', [renamed('a')]),
    entry('gc-local', T2, 'graph move-element', [{ change: 'tag-added', node: 'ka', field: 'n', now: 'x' }], { role: 'local' }),
    entry('gc-admin', T1, 'graph update-node', [renamed('a')], { role: 'admin', pubkey: ADMIN }),
  ];
  const r = editsOf(plan, stateOf(), entries, {});
  const last = r && r.first && r.first[0] && r.first[0].last;
  assert(r.count === 1 && same(last, { at: T2, by: { role: 'local', pubkey: null }, operation: 'graph move-element', entry: 'gc-local' }), `last is gc-local at ${T2}, by the instance; got ${show(r)}`);
});

test('FE11 [ADR Implementation notes]: an entry whose changes can\'t be read is skipped, and the others still count', () => {
  const plan = { nodes: [kept('a'), kept('b')], relationships: [] };
  const entries = [entry('gc-bad', T2, 'graph update-node', '{"oops'), entry('gc-ok', T1, 'graph update-node', [renamed('b')])];
  let r;
  try { r = editsOf(plan, stateOf(), entries, {}); } catch (err) { throw new Error(`editsOf threw on an unreadable entry: ${err.message}`); }
  assert(r.count === 1 && r.first[0].tapestryKey === 'kb' && r.first[0].last.entry === 'gc-ok', `kb alone, from gc-ok; got ${show(r)}`);
});

test('FE12 [AC-2 (count plus the first ones in a fixed order); Decision 1]: nodes by address, then relationships by type, from and to; first caps the list, 20 when not given', () => {
  const plan = {
    nodes: [kept('c'), kept('a'), kept('b')],
    relationships: [pr('IS_A_SUPERSET_OF', 'a', 'b', 'kept', { missing: true }), pr('HAS_ELEMENT', 'b', 'c', 'kept', { missing: true }), pr('HAS_ELEMENT', 'a', 'c', 'kept', { was: {} })],
  };
  const changes = ['a', 'b', 'c'].map(renamed).concat([
    { change: 'set-unlinked', type: 'IS_A_SUPERSET_OF', from: 'ka', to: 'kb' },
    { change: 'membership-removed', type: 'HAS_ELEMENT', from: 'kb', to: 'kc', node: 'kc' },
    { change: 'membership-removed', type: 'HAS_ELEMENT', from: 'ka', to: 'kc', node: 'kc' },
  ]);
  const r = editsOf(plan, stateOf(), [entry('gc-14', T1, 'graph batch', changes)], { first: 4 });
  const ids = (r.first || []).map((x) => (x.kind === 'node' ? `node ${x.tapestryKey}` : `${x.type} ${x.from.tapestryKey}->${x.to.tapestryKey}`));
  const want = ['node ka', 'node kb', 'node kc', 'HAS_ELEMENT ka->kc'];
  assert(same(ids, want), `first in order ${show(want)}; got ${show(ids)}`);
  assert(r.count === 6 && r.nodes === 3 && r.relationships === 3 && r.more === 2, `count 6, nodes 3, relationships 3, more 2; got ${show({ count: r.count, nodes: r.nodes, relationships: r.relationships, more: r.more })}`);

  const many = Array.from({ length: 25 }, (_, i) => `n${String(i).padStart(2, '0')}`);
  const state = { found: new Map(many.map((id) => [`addr-${id}`, node(id, id)])), letters: new Map() };
  const big = editsOf({ nodes: many.map((id) => kept(id)), relationships: [] }, state, [entry('gc-15', T1, 'graph batch', many.map((id) => ({ change: 'node-renamed', node: `k${id}` })))], {});
  assert(big.count === 25 && big.first.length === 20 && big.more === 5 && big.first[0].tapestryKey === 'kn00' && big.first[19].tapestryKey === 'kn19', `25 counted, the first 20 shown in order, 5 more; got count ${big.count}, ${big.first && big.first.length} shown, more ${big.more}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
