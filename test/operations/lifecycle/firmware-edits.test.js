'use strict';
/**
 * What counts as a firmware edit: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-safety-switch/1-reinstall-stops-for-firmware-edits.md ("What counts as a
 *          firmware edit"; AC-2, AC-4)
 *   ADR:   engineering-team/decisions/firmware-safety-switch/0001-reinstall-stops-for-firmware-edits.md (Decision 1,
 *          Amendment 2)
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
 *
 * Review round 1 and ADR 0001 Amendment 2 change FE6 and add FE13 to FE19:
 *   FE6   its other change naming the node in `nodes` is now core-nodes-renamed: enumeration-added changes a relationship
 *   FE13  concept-updated counts its concept's header: a description or a slug alone, and a rename beside its core nodes
 *   FE14  a relationship change (type, from and to) counts only by the relationship rule: its node and nodes count for
 *         nothing, so a firmware element with leftover differences the owner only put in a set isn't listed
 *   FE15  misfit-tolerated counts for nothing; the write it came with counts
 *   FE16  two entries at the same `at`: last is the one with the greater id, in whatever order they come
 *   FE17  every change kind the graph catalog records is in KINDS, and every kind in KINDS is still recorded there
 *   FE18  each kind in KINDS, in its recorded shape, counts as KINDS says
 *   FE19  readFirmwareEdits answers none with no assistant key, a held address and plan's address-held, reading no
 *         change entries; through the same patches, a kept node an entry names counts
 *
 * Review round 2 and Amendment 2 item 9 add FE20 and the class `property` in KINDS:
 *   FE20  a property write's change counts the property tree graph and primary property of the concept its `concept`
 *         names, each when kept; another concept's, and any other kind naming the header, count nothing (the primary
 *         property from review round 3)
 *   FE21  readFirmwareEdits asks for the entries that name the header of a concept whose tree graph or primary property
 *         is kept, though the header is no candidate itself, and counts both from such an entry
 * FE17's scan reads text: a kind built any other way (from a variable, in a template) isn't found. None is today.
 *
 * Story firmware-safety-switch #4's review round 1 (finding 8; ADR firmware-safety-switch/0004 Amendment 1 item 1) adds:
 *   FE22  with detail, a relationship's from carries its concept only when from is one of the concept's sets or its
 *         superset: from a set or the superset, the concept's header { tapestryKey, name }; from the header itself or
 *         an element of the same concept, null
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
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
  // Amendment 2 item 2: enumeration-added changes a relationship, so its nodes no longer count; core-nodes-renamed's do.
  const listed = editsOf(plan, stateOf(), [...deletions, entry('gc-9', T3, 'graph update-concept', [{ change: 'core-nodes-renamed', concept: 'kz', nodes: ['ka'], count: 1 }])], {});
  assert(listed.count === 1 && listed.first[0].tapestryKey === 'ka' && listed.first[0].last.entry === 'gc-9', `core-nodes-renamed's nodes counts ka, its last gc-9; got ${show(listed)}`);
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

// ── review round 1; ADR 0001 Amendment 2 ──

test('FE13 [story: what counts (a firmware node\'s name, JSON, tags); AC-2; Amendment 2 item 1]: concept-updated counts its concept\'s header: a description or a slug alone, and a rename beside its core nodes', () => {
  const header = (field, was, now) => ({ change: 'concept-updated', concept: 'kh', field, was, now });
  for (const [field, parts] of [['description', ['json', 'tags:description']], ['slug', ['tags:slug']]]) {
    const plan = { nodes: [kept('h', parts)], relationships: [] };
    const r = editsOf(plan, stateOf(['h']), [entry(`gc-${field}`, T1, 'graph update-concept', [header(field, 'was', 'now')])], {});
    const item = r && r.first && r.first[0];
    assert(r.count === 1 && item && item.tapestryKey === 'kh' && same(item.differs, parts) && item.last.operation === 'graph update-concept' && item.last.entry === `gc-${field}`,
      `${field} alone: the header kh counts, differs ${show(parts)}, last gc-${field}; got ${show(r)}`);
  }
  const plan = { nodes: [kept('h'), kept('s'), kept('t')], relationships: [] };
  const changes = [header('name', 'dog', 'hound'), { change: 'core-nodes-renamed', concept: 'kh', nodes: ['ks', 'kt'], count: 2 }];
  const r = editsOf(plan, stateOf(['h', 's', 't']), [entry('gc-rename', T1, 'graph update-concept', changes)], {});
  const keys = (r.first || []).map((x) => x.tapestryKey);
  assert(r.count === 3 && same(keys, ['kh', 'ks', 'kt']), `a rename lists the header with its core nodes, kh, ks and kt; got ${show(r)}`);
});

test('FE14 [story: doesn\'t count (leftover differences); AC-4 (c); Amendment 2 item 2]: a relationship change counts only by the relationship rule; its node and nodes count for nothing', () => {
  const plan = { nodes: [kept('a', ['json'])], relationships: [] };
  const rels = [
    ['graph add-to-concept', { change: 'membership-added', type: 'HAS_ELEMENT', from: 'kmine', to: 'ka', node: 'ka', concept: 'kmine-c' }],
    ['graph remove-from-concept', { change: 'membership-removed', type: 'HAS_ELEMENT', from: 'kmine', to: 'ka', node: 'ka', concept: 'kmine-c' }],
    ['graph enumerate', { change: 'enumeration-added', type: 'ENUMERATES', from: 'kx', to: 'ky', concept: 'kz', nodes: ['ka'] }],
    ['graph unenumerate', { change: 'enumeration-removed', type: 'ENUMERATES', from: 'kx', to: 'ky', nodes: ['ka'], count: 1 }],
  ];
  for (const [operation, change] of rels) {
    const r = editsOf(plan, stateOf(), [entry('gc-rel', T1, operation, [change])], {});
    assert(same(r, NONE), `${change.change} naming the kept node ka: ${show(NONE)}; got ${show(r)}`);
  }
  const withRel = { nodes: [pn('b', 'unchanged'), kept('a', ['json'])], relationships: [pr('HAS_ELEMENT', 'b', 'a', 'kept', { missing: true })] };
  const r = editsOf(withRel, stateOf(), [entry('gc-out', T1, 'graph remove-from-concept', [{ change: 'membership-removed', type: 'HAS_ELEMENT', from: 'kb', to: 'ka', node: 'ka', concept: 'kz' }])], {});
  assert(r.count === 1 && r.nodes === 0 && r.relationships === 1, `firmware's own membership taken out counts as the relationship alone; got ${show(r)}`);
});

test('FE15 [Amendment 2 item 3]: misfit-tolerated counts for nothing; the write it came with counts', () => {
  const plan = { nodes: [kept('a', ['json'])], relationships: [] };
  const misfit = { change: 'misfit-tolerated', node: 'ka', concept: 'kz', rule: 'element-fits-schema', problems: [{ path: '/x', message: 'm' }] };
  const r = editsOf(plan, stateOf(), [entry('gc-m', T1, 'graph add-to-concept', [misfit])], {});
  assert(same(r, NONE), `misfit-tolerated alone: ${show(NONE)}; got ${show(r)}`);
  const w = editsOf(plan, stateOf(), [entry('gc-w', T1, 'graph update-node', [{ change: 'field-changed', node: 'ka', concept: 'kz', field: 'x', was: 1, now: 2 }, misfit])], {});
  assert(w.count === 1 && w.first[0].last.entry === 'gc-w', `with the field-changed it came with, ka counts; got ${show(w)}`);
});

test('FE16 [AC-2 (when and by whom); Amendment 2 item 6]: two entries at the same at: last is the one with the greater id, in whatever order they come', () => {
  const plan = { nodes: [kept('a')], relationships: [] };
  const one = entry('gc-b', T1, 'graph update-node', [renamed('a')]);
  const two = entry('gc-a', T1, 'graph move-element', [{ change: 'tag-added', node: 'ka', field: 'n', now: 'x' }], { role: 'admin', pubkey: ADMIN });
  for (const order of [[one, two], [two, one]]) {
    const r = editsOf(plan, stateOf(), order, {});
    const last = r && r.first && r.first[0] && r.first[0].last;
    assert(last && last.entry === 'gc-b' && last.operation === 'graph update-node', `given ${show(order.map((e) => e.id))}: last is gc-b; got ${show(last)}`);
  }
});

/**
 * Every change kind the graph catalog records, with how a firmware edit counts it (ADR 0001 Amendment 2 item 5), and a
 * change in the shape the catalog records it, naming the kept node ka. Classes:
 *   node          counts the nodes its `node` and `nodes` name
 *   concept       counts the header its `concept` names
 *   property      a property write's commit: counts the nodes its `node` and `nodes` name, and the property tree graph
 *                 and primary property of the concept whose header its `concept` names, which the commit rewrites
 *                 unnamed (item 9)
 *   relationship  changes a relationship (type, from, to): counts it when it is firmware's kept one, and no node
 *   deletion      counts for nothing: the next install puts a deleted item back
 *   nothing       counts for nothing: it writes nothing a node's name, JSON or tags hold
 * A new kind goes in here, classed, before its operation lands.
 */
const K = 'ka';
const KINDS = {
  'node-renamed': ['node', { node: K, was: 'x', now: 'y' }],
  'field-changed': ['node', { node: K, concept: 'kz', field: 'f', was: 1, now: 2 }],
  'tag-added': ['node', { node: K, field: 'n', now: 'x' }],
  'tag-removed': ['node', { node: K, field: 'n', was: 'x' }],
  'section-added': ['node', { node: K, concept: 'kz', field: 'f', was: null, now: {} }],
  'section-removed': ['node', { node: K, concept: 'kz', field: 'f', was: {}, now: null }],
  'schema-changed': ['property', { concept: 'kz', node: K, was: {}, now: {} }],
  'properties-set-aligned': ['property', { concept: 'kz', node: K, labelled: 1, linked: 0, elementsAdded: 0 }],
  'definitions-aligned': ['property', { concept: 'kz', nodes: [K] }],
  'property-added': ['property', { concept: 'kz', node: K, field: 'f', path: ['f'], now: {} }],
  'property-changed': ['property', { concept: 'kz', node: K, field: 'f', path: ['f'], was: {}, now: {} }],
  'property-removed': ['property', { concept: 'kz', node: K, field: 'f', path: ['f'], was: {} }],
  'core-nodes-renamed': ['node', { concept: 'kz', nodes: [K], count: 1 }],
  'elements-renamed': ['node', { concept: 'kz', nodes: [K], count: 1, was: 'x', now: 'y' }],
  'copies-set': ['node', { property: 'p', nodes: [K], count: 1 }],
  'copies-removed': ['node', { property: 'p', nodes: [K], count: 1 }],
  'field-marked': ['node', { node: K, concept: 'kz', field: 'f', property: 'kp' }],
  'field-unmarked': ['node', { node: K, concept: 'kz', field: 'f', property: 'kp' }],
  'element-created': ['node', { node: K, concept: 'kz', from: 'kz2', name: 'n', slug: 's' }],
  'set-created': ['node', { node: K, from: 'kz2', name: 'n', slug: 's' }],
  'concept-created': ['node', { concept: 'kz', nodes: [K], count: 1, name: 'n', slug: 's' }],
  'concept-filled-out': ['node', { concept: 'kz', nodes: [K], count: 1, name: 'n', slug: 's' }],
  'concept-updated': ['concept', { concept: K, field: 'description', was: 'a', now: 'b' }],
  'relationship-added': ['relationship', { type: 'R', from: 'kx', to: K }],
  'relationship-removed': ['relationship', { type: 'R', from: 'kx', to: K, count: 1 }],
  'set-linked': ['relationship', { type: 'R', from: 'kx', to: K }],
  'set-unlinked': ['relationship', { type: 'R', from: 'kx', to: K }],
  'membership-added': ['relationship', { type: 'R', from: 'kx', to: K, node: K, concept: 'kz' }],
  'membership-removed': ['relationship', { type: 'R', from: 'kx', to: K, node: K, concept: 'kz' }],
  'enumeration-added': ['relationship', { type: 'R', from: 'kx', to: 'ky', concept: 'kz', nodes: [K] }],
  'enumeration-removed': ['relationship', { type: 'R', from: 'kx', to: 'ky', nodes: [K], count: 1 }],
  'node-deleted': ['deletion', { node: 'kgone', nodes: [K], was: {} }],
  'concept-deleted': ['deletion', { node: 'kgone', nodes: [K], count: 1 }],
  'misfit-tolerated': ['nothing', { node: K, concept: 'kz', rule: 'element-fits-schema', problems: [] }],
  'item-adopted': ['nothing', { item: 'x', author: 'y', concept: K, path: 'item', tolerated: [], element: K, externalSource: null, reused: false }],
  // graph create-atoms (ADR node-reduction-verdict/0002 Decision 1). A value node that was there gains a label and a
  // membership, neither of which seed-firmware compares.
  'atom-created': ['node', { node: K, field: 'dog.name', from: 'kz2' }],
  'value-node-created': ['node', { node: K }],
  'value-node-shared': ['nothing', { node: K }],
  // graph promote-to-concept (ADR graph-operations-first-slice/0135 Decision 9).
  'element-promoted': ['node', { node: K, was: { labels: [], properties: {}, tags: [] }, now: { labels: [], properties: {}, tags: [] } }],
  'address-followed': ['node', { node: K, was: { tags: [] }, now: { tags: [] } }],
};

/** The change kinds src/operations/catalog/graph/ records: change: '<kind>', and _properties.js's entry('<kind>', …). */
function recordedKinds(root = ROOT) {
  const found = new Map(); // kind → the first file that records it
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.js')) {
        const text = fs.readFileSync(p, 'utf8');
        for (const m of text.matchAll(/\bchange: '([a-z][a-z-]*)'|\bentry\('([a-z][a-z-]*)'/g)) {
          const kind = m[1] || m[2];
          if (!found.has(kind)) found.set(kind, path.relative(root, p));
        }
      }
    }
  };
  walk(path.join(root, 'src/operations/catalog/graph'));
  return found;
}

test('FE17 [Amendment 2 item 5]: every change kind the graph catalog records is in KINDS, and every kind in KINDS is still recorded there', () => {
  const found = recordedKinds();
  assert(found.size >= 30, `the scan finds the catalog's change kinds (at least 30); got ${found.size}: ${show([...found.keys()])}`);
  const unclassed = [...found].filter(([k]) => !(k in KINDS)).map(([k, f]) => `${k} (${f})`);
  assert(unclassed.length === 0, `each recorded kind is classed in KINDS, so a firmware edit counts it on purpose; not classed: ${unclassed.join(', ')}`);
  const gone = Object.keys(KINDS).filter((k) => !found.has(k));
  assert(gone.length === 0, `each kind in KINDS is still recorded under src/operations/catalog/graph/; not found: ${gone.join(', ')}`);
});

test('FE18 [Amendment 2 items 1 to 5 and 9]: each kind in KINDS, in its recorded shape, counts as KINDS says', () => {
  const state = stateOf(['a', 'x', 'y', 'z', 'g', 'q']);
  const wrong = [];
  // kz is a concept's header; kg its property tree graph and kq its primary property, kept: only the property class
  // counts them.
  const tree = [pn('z', 'unchanged', { role: 'conceptHeader', concept: 'zed' }), kept('g', ['json'], { role: 'propertyTreeGraph', concept: 'zed' }), kept('q', ['json'], { role: 'primaryProperty', concept: 'zed' })];
  for (const [kind, [cls, shape]] of Object.entries(KINDS)) {
    const e = entry(`gc-${kind}`, T1, 'graph batch', [{ change: kind, ...shape }]);
    const r = editsOf({ nodes: [pn('x', 'unchanged'), kept('a'), pn('y', 'unchanged')], relationships: [] }, state, [e], {});
    const nodeCounted = r.count === 1 && r.nodes === 1 && r.first[0].tapestryKey === K;
    const counts = cls === 'node' || cls === 'concept' || cls === 'property';
    if (counts && !nodeCounted) wrong.push(`${kind} (${cls}) should count ka; got ${show(r)}`);
    if (!counts && r.count !== 0) wrong.push(`${kind} (${cls}) should count no node; got ${show(r)}`);
    const t = editsOf({ nodes: [pn('x', 'unchanged'), kept('a'), pn('y', 'unchanged'), ...tree], relationships: [] }, state, [e], {});
    const listed = new Set((t.first || []).map((x) => x.tapestryKey));
    const both = listed.has('kg') && listed.has('kq');
    if (cls === 'property' && shape.concept === 'kz' && !both) wrong.push(`${kind} (property) should count kz's property tree graph kg and primary property kq; got ${show(t)}`);
    if (cls !== 'property' && (listed.has('kg') || listed.has('kq'))) wrong.push(`${kind} (${cls}) should count neither a property tree graph nor a primary property; got ${show(t)}`);
    if (cls === 'relationship') {
      const to = shape.to === K ? 'a' : 'y';
      const plan = { nodes: [pn('x', 'unchanged'), kept('a'), pn('y', 'unchanged')], relationships: [pr('R', 'x', to, 'kept', { missing: true })] };
      const rr = editsOf(plan, state, [e], {});
      if (!(rr.count === 1 && rr.relationships === 1 && rr.nodes === 0)) wrong.push(`${kind} should count firmware's kept relationship R kx->k${to} alone; got ${show(rr)}`);
    }
  }
  assert(wrong.length === 0, `every kind counts as KINDS says:\n        ${wrong.join('\n        ')}`);
});

test('FE20 [Amendment 2 item 9; review rounds 2 and 3, blocking 1]: a property write\'s change counts the property tree graph and primary property of the concept its concept names, when kept; another concept\'s, and other kinds naming the header, count nothing', () => {
  const plan = {
    nodes: [
      pn('h', 'unchanged', { role: 'conceptHeader', concept: 'dog' }), kept('g', ['json'], { role: 'propertyTreeGraph', concept: 'dog' }),
      kept('q', ['json'], { role: 'primaryProperty', concept: 'dog' }),
      kept('s', ['json'], { role: 'jsonSchema', concept: 'dog' }), kept('p', ['json'], { role: 'property', concept: 'dog' }),
      pn('o', 'unchanged', { role: 'conceptHeader', concept: 'cat' }), kept('t', ['json'], { role: 'propertyTreeGraph', concept: 'cat' }),
      kept('r', ['json'], { role: 'primaryProperty', concept: 'cat' }),
    ],
    relationships: [],
  };
  const state = stateOf(['h', 'g', 'q', 's', 'p', 'o', 't', 'r']);
  // An enumerate whose catch-up only adds a property: the new property isn't firmware's, so the tree graph and the
  // primary property count, and nothing else.
  const caughtUp = editsOf(plan, state, [entry('gc-enum', T1, 'graph enumerate', [
    { change: 'property-added', concept: 'kh', node: 'k-new', field: 'x', path: ['x'], now: {}, catchUp: true },
    { change: 'enumeration-added', type: 'ENUMERATES', from: 'ksup', to: 'k-new', concept: 'kz', nodes: ['kz'] },
  ])], {});
  const caughtKeys = (caughtUp.first || []).map((x) => x.tapestryKey).sort();
  assert(caughtUp.count === 2 && same(caughtKeys, ['kg', 'kq']) && caughtUp.first.every((x) => x.last.entry === 'gc-enum'), `the enumerate's catch-up counts dog's property tree graph kg and primary property kq alone; got ${show(caughtUp)}`);
  // A property write that changes the schema: the property, the primary property, the schema and the tree graph.
  const schema = editsOf(plan, state, [entry('gc-prop', T1, 'graph update-property', [
    { change: 'property-changed', concept: 'kh', node: 'kp', field: 'p', path: ['p'], was: {}, now: {} },
    { change: 'schema-changed', concept: 'kh', node: 'ks', was: {}, now: {} },
  ])], {});
  const keys = (schema.first || []).map((x) => x.tapestryKey).sort();
  assert(schema.count === 4 && same(keys, ['kg', 'kp', 'kq', 'ks']), `the property, the primary property, the schema and the tree graph; got ${show(schema)}`);
  // Only the named concept's: cat's kt and kr aren't counted. And other kinds naming dog's header count neither of dog's.
  assert(!keys.includes('kt') && !keys.includes('kr'), `cat's tree graph kt and primary property kr aren't counted; got ${show(keys)}`);
  const others = [
    { change: 'field-marked', node: 'k-mine', concept: 'kh', field: 'f', property: 'kq' },
    { change: 'section-added', node: 'k-mine', concept: 'kh', field: 'f', was: null, now: {} },
    { change: 'misfit-tolerated', node: 'k-mine', concept: 'kh', rule: 'element-fits-schema', problems: [] },
  ];
  const r = editsOf(plan, state, [entry('gc-other', T1, 'graph add-to-concept', others)], {});
  assert(same(r, NONE), `other kinds naming dog's header count nothing; got ${show(r)}`);
});

/** readFirmwareEdits in a child, through patched _concepts.assistant and _seed's readState and plan. */
function readIn(cases) {
  const dir = S.tmp('firmware-edits-read-');
  const script = `
    const path = require('path');
    const ROOT = ${show(ROOT)};
    const C = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
    const Seed = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_seed.js'));
    const { readFirmwareEdits } = require(path.join(ROOT, 'src/operations/catalog/lifecycle/_edits.js'));
    const realRead = Seed.readState, realPlan = Seed.plan;
    const cases = ${JSON.stringify(cases)};
    (async () => {
      const out = {};
      for (const c of cases) {
        C.assistant = () => c.ta;
        Seed.readState = c.state ? async () => ({ ...c.state, found: new Map(c.state.found || []), letters: new Map() }) : realRead;
        Seed.plan = c.plan === 'held' ? () => { const e = new Error('held'); e.code = Seed.ADDRESS_HELD.code; throw e; } : c.plan ? () => c.plan : realPlan;
        const asked = [];
        const read = async (cypher, params) => { asked.push(params || null); return c.entries || []; };
        try { out[c.name] = { answer: await readFirmwareEdits(read), asked: asked.length, keys: asked.length ? asked[asked.length - 1].keys : null }; } catch (err) { out[c.name] = { threw: err.message }; }
      }
      process.stdout.write(JSON.stringify(out));
    })();
  `;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: dir, env: S.childEnv(dir), encoding: 'utf8', timeout: 60000 });
  assert(r.status === 0, `the child runs; got ${r.status}: ${r.stderr}`);
  return JSON.parse(r.stdout);
}

test('FE19 [Decision 1 (when it answers none); review round 1 non-blocking 4; Amendment 2 item 8]: readFirmwareEdits answers none with no assistant key, a held address or plan\'s address-held, reading no change entries; through the same patches a kept node an entry names counts', () => {
  const last = { key: 'kig', version: '1.0.0' };
  const found = [['addr-a', { key: 'ka', address: 'addr-a', name: 'alpha' }]];
  const keptPlan = { nodes: [{ address: 'addr-a', target: 'addr-a', tapestryKey: 'ka', role: 'element', outcome: 'kept', parts: ['name'] }], relationships: [] };
  const named = [{ id: 'gc-1', at: T1, byRole: 'owner', byPubkey: OWNER, operation: 'graph update-node', changes: JSON.stringify([{ change: 'node-renamed', node: 'ka' }]) }];
  const out = readIn([
    { name: 'no key', ta: null, state: { held: null, last, found }, plan: keptPlan, entries: named },
    { name: 'held', ta: S.TA, state: { held: 'run-1', last, found }, plan: keptPlan, entries: named },
    { name: 'address-held', ta: S.TA, state: { held: null, last, found }, plan: 'held', entries: named },
    { name: 'counts', ta: S.TA, state: { held: null, last, found }, plan: keptPlan, entries: named },
  ]);
  for (const name of ['no key', 'held', 'address-held']) {
    const x = out[name] || {};
    assert(x.answer && same(x.answer, NONE) && x.asked === 0, `${name}: ${show(NONE)}, no change entries read; got ${show(x)}`);
  }
  const c = out.counts || {};
  assert(c.answer && c.answer.count === 1 && c.answer.first[0].tapestryKey === 'ka' && c.asked === 1, `through the same patches, ka counts after one read of the change entries; got ${show(c)}`);
});

test('FE21 [Amendment 2 item 9; review rounds 2 and 3, blocking 1]: readFirmwareEdits asks for the entries naming the header of a concept whose tree graph or primary property is kept, the header no candidate itself, and counts both', () => {
  const last = { key: 'kig', version: '1.0.0' };
  const found = [['addr-h', { key: 'kh', address: 'addr-h', name: 'dog' }], ['addr-g', { key: 'kg', address: 'addr-g', name: 'dog tree' }], ['addr-q', { key: 'kq', address: 'addr-q', name: 'dog primary' }]];
  // A clean instance: the header unchanged, no kept relationship; only the tree graph and primary property are kept.
  const plan = { nodes: [
    { address: 'addr-h', target: 'addr-h', tapestryKey: 'kh', role: 'conceptHeader', concept: 'dog', outcome: 'unchanged' },
    { address: 'addr-g', target: 'addr-g', tapestryKey: 'kg', role: 'propertyTreeGraph', concept: 'dog', outcome: 'kept', parts: ['json'] },
    { address: 'addr-q', target: 'addr-q', tapestryKey: 'kq', role: 'primaryProperty', concept: 'dog', outcome: 'kept', parts: ['json'] },
  ], relationships: [] };
  const entries = [{ id: 'gc-prop', at: T1, byRole: 'owner', byPubkey: OWNER, operation: 'graph add-property', changes: JSON.stringify([{ change: 'property-added', concept: 'kh', node: 'k-new', field: 'x', path: ['x'], now: {} }]) }];
  const out = readIn([{ name: 'tree', ta: S.TA, state: { held: null, last, found }, plan, entries }]);
  const x = out.tree || {};
  assert(Array.isArray(x.keys) && x.keys.includes('kh') && x.keys.includes('kg'), `the read asks for entries naming the header kh, beside the kept tree graph kg; got ${show(x)}`);
  const counted = x.answer && (x.answer.first || []).map((i) => i.tapestryKey).sort();
  assert(x.answer && x.answer.count === 2 && same(counted, ['kg', 'kq']) && x.answer.first.every((i) => i.last.entry === 'gc-prop'), `the tree graph and the primary property count, from gc-prop; got ${show(x)}`);
});

// ── story firmware-safety-switch #4, review round 1 ──

test('FE22 [ADR firmware-safety-switch/0004 Amendment 1 item 1; story 4 review round 1, finding 8]: with detail, from carries its concept only for a set or the superset, as the concept\'s header; from the header itself or an element of the same concept, null', () => {
  const plan = {
    nodes: [
      pn('h', 'unchanged', { role: 'conceptHeader', concept: 'dog' }), pn('p', 'unchanged', { role: 'superset', concept: 'dog' }),
      pn('s', 'unchanged', { role: 'set', concept: 'dog' }), pn('e', 'unchanged', { role: 'element', concept: 'dog' }),
    ],
    relationships: [
      pr('CLASS_THREAD_INITIATION', 'h', 'p', 'kept', { missing: true }), pr('CLASS_THREAD_PROPAGATION', 'p', 's', 'kept', { missing: true }),
      pr('HAS_ELEMENT', 's', 'e', 'kept', { missing: true }), pr('REFERENCES', 'e', 'h', 'kept', { was: {} }),
    ],
  };
  const names = { h: 'dog', p: 'all dogs', s: 'hounds', e: 'rex' };
  const state = { found: new Map(Object.entries(names).map(([id, name]) => [`addr-${id}`, node(id, name)])), letters: new Map() };
  const changes = [['CLASS_THREAD_INITIATION', 'h', 'p'], ['CLASS_THREAD_PROPAGATION', 'p', 's'], ['HAS_ELEMENT', 's', 'e'], ['REFERENCES', 'e', 'h']]
    .map(([type, from, to]) => ({ change: 'relationship-removed', type, from: `k${from}`, to: `k${to}` }));
  const r = editsOf(plan, state, [entry('gc-22', T1, 'graph batch', changes)], { detail: true });
  const dog = { tapestryKey: 'kh', name: 'dog' };
  const got = (r.first || []).map((x) => [x.type, x.from && x.from.concept]);
  const want = [['CLASS_THREAD_INITIATION', null], ['CLASS_THREAD_PROPAGATION', dog], ['HAS_ELEMENT', dog], ['REFERENCES', null]];
  assert(same(got, want), `from.concept by from's role: the header null, the superset and the set dog's header, the element null; ${show(want)}; got ${show(got)}`);
  const set = (r.first || []).find((x) => x.type === 'HAS_ELEMENT') || {};
  const ends = { from: { address: 'addr-s', tapestryKey: 'ks', name: 'hounds', concept: dog }, to: { address: 'addr-e', tapestryKey: 'ke', name: 'rex' } };
  assert(same({ from: set.from, to: set.to }, ends), `the set's membership: from with its name and concept, to with its name; ${show(ends)}; got ${show({ from: set.from, to: set.to })}`);
  assert(r.count === 4 && r.wouldAdd === 0, `four relationships, wouldAdd 0 (no node added); got ${show({ count: r.count, wouldAdd: r.wouldAdd })}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
