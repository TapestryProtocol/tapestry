'use strict';
/**
 * The installed-firmware reader says what firmware made: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.md (AC1, AC5)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0110-firmware-made-from-the-installed-list.md (Decision 1)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.test-plan.md
 *
 * Stack-free. Each case loads src/lib/installedFirmware.js in a child of its own with an empty firmware folder
 * (test/helpers/firmwareListGraph.js's inChild), over a state through test/helpers/cypherEngine.js, and logs the
 * statements its read was given.
 *
 *   IM1  listed: the state, three statements (F1, F2 and F3), the lookups from the list, kept relationships counted
 *   IM2  unlisted: four statements, F4 the fourth; every address under the assistant is firmware's; unlisted()
 *   IM3  none: the kernel's concepts, nothing else
 *   IM4  unread: every address under the assistant is firmware's; R_MSG; problems() empty
 *   IM5  no assistant key: no statement, none, nothing is firmware's
 *   IM6  a list that names no header counts as none
 *   IM7  basis(), concepts() and installed() answer as before
 *   IM8  a first load that fails leaves the state unread, with load-failed
 *   FK1  graphFake.js and cypherEngine.js answer F4 alike
 */

const H = require('../helpers/firmwareListGraph');
const S = require('../helpers/graphOpsSuite');
const IF = require('../helpers/installedFirmwareGraph');
const G = require('../helpers/graphFake');
const E = require('../helpers/cypherEngine');

const { assert, show } = S;
const { test, run } = S.makeSuite('operations: the installed-firmware reader says what firmware made');
const { TA, PEER, LIST, U_MSG, R_MSG, F4, KERNEL_HEADERS } = H;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** In the child: load once, then answer each probe. args: { probes: [[fn, ...args]], load: true } */
function probe(ctx, args) {
  return (async () => {
    if (args.load !== false) await ctx.R.ensure(ctx.read, { now: 0 });
    const out = { statements: ctx.log.map((l) => ({ cypher: l.cypher.replace(/\s+/g, ' ').trim(), params: l.params })) };
    out.answers = args.probes.map(([fn, ...a]) => {
      try { return typeof ctx.R[fn] === 'function' ? ctx.R[fn](...a) : { missing: fn }; } catch (e) { return { threw: e.message }; }
    });
    out.problems = ctx.R.problems();
    out.basis = ctx.R.basis();
    out.installed = (() => { const i = ctx.R.installed(); return { ...i, nodes: [...i.nodes] }; })();
    out.concepts = ctx.R.concepts();
    return out;
  })();
}
const ask = (state, probes, opts = {}) => H.inChild(probe, { state, args: { probes, load: opts.load }, env: opts.env || {} });
const expect = (got, want, what) => assert(same(got, want), `${what}: want ${show(want)}, got ${show(got)}`);

test('IM1 [AC1; Decision 1]: listed: three statements, the lookups from the list, a kept relationship counted', async () => {
  const { state, at } = await H.fw();
  const p = [
    ['firmwareState'],
    ['isFirmwareConcept', at.H_DOG], ['isFirmwareConcept', `39998:${TA}:word`], ['isFirmwareConcept', at.H_TOY], ['isFirmwareConcept', at.ROVER], ['isFirmwareConcept', null],
    ['isFirmwareNode', at.ROVER], ['isFirmwareNode', at.GUARD], ['isFirmwareNode', at.REX], ['isFirmwareNode', at.H_TOY],
    ['madeRelationship', 'IS_A_SUPERSET_OF', at.S_DOG, at.WORKING], ['madeRelationship', 'IS_A_SUPERSET_OF', at.WORKING, at.GUARD],
    ['madeRelationship', 'IS_A_SUPERSET_OF', at.S_DOG, at.GUARD], ['madeRelationship', 'IS_A_SUPERSET_OF', at.S_DOG, at.MY_DOGS],
    ['madeRelationship', 'HAS_ELEMENT', at.S_DOG, at.WORKING],
    ['madeInto', 'HAS_ELEMENT', at.FIDO], ['madeInto', 'IS_THE_CONCEPT_FOR', at.S_DOG], ['madeInto', 'HAS_ELEMENT', at.REX],
    ['listAddress'], ['unlisted'],
  ];
  const r = ask(state, p);
  const a = r.answers;
  expect(a[0], 'listed', 'firmwareState()');
  assert(r.statements.length === 3 && !r.statements.some((s) => s.cypher === F4), `three statements, F1, F2 and F3, and no F4; got ${show(r.statements.map((s) => s.cypher.slice(0, 60)))}`);
  expect(a.slice(1, 6), [true, true, false, false, false], 'isFirmwareConcept of H_DOG, word, H_TOY, ROVER, null');
  expect(a.slice(6, 10), [true, true, false, false], 'isFirmwareNode of ROVER, GUARD, REX, H_TOY');
  expect(a.slice(10, 15), [true, true, false, false, false], 'madeRelationship: S_DOG→WORKING, WORKING→GUARD (kept), S_DOG→GUARD, S_DOG→MY_DOGS, HAS_ELEMENT S_DOG→WORKING');
  expect(a[15], [at.S_DOG], "madeInto('HAS_ELEMENT', FIDO)");
  expect(a[16], [at.H_DOG], "madeInto('IS_THE_CONCEPT_FOR', S_DOG)");
  expect(a[17], [], "madeInto('HAS_ELEMENT', REX)");
  expect(a[18], LIST, 'listAddress()');
  expect(a[19], null, 'unlisted()');
  assert(!r.problems.some((x) => x.code === 'firmware-unlisted'), `no firmware-unlisted problem; got ${show(r.problems)}`);

  // Review round 1, finding 8 (Decision 1 as amended): in listed, the list alone says which concepts are firmware's, a
  // kernel concept's header too; a relationship listed by its slug meets a caller's name (R22); direction counts (R25).
  const { state: bare } = await H.fwNoList();
  const row = (from, type, to) => ({ nodeFrom: { slug: from }, relationshipType: { slug: type }, nodeTo: { slug: to } });
  const small = H.withList(bare, { nodes: [at.H_DOG, at.S_DOG, at.WORKING, at.ROVER], relationships: [row(at.S_DOG, 'CLASS_THREAD_TERMINATION', at.ROVER), row(at.S_DOG, 'IS_A_SUPERSET_OF', at.WORKING), row(at.H_DOG, 'IS_THE_CONCEPT_FOR', at.S_DOG), row(at.H_DOG, 'REFERENCES', `39998:${PEER}:cat`), row(at.H_DOG, 'REFERENCES', `39999:${PEER}:mouse`)] });
  const q = ask(small, [
    ['firmwareState'], ['isFirmwareConcept', `39998:${TA}:word`], ['isFirmwareNode', `39998:${TA}:word`], ['isFirmwareConcept', at.H_DOG],
    ['madeRelationship', 'HAS_ELEMENT', at.S_DOG, at.ROVER], ['madeRelationship', 'CLASS_THREAD_TERMINATION', at.S_DOG, at.ROVER],
    ['madeInto', 'HAS_ELEMENT', at.ROVER], ['madeInto', 'CLASS_THREAD_TERMINATION', at.ROVER],
    ['madeRelationship', 'HAS_ELEMENT', at.ROVER, at.S_DOG], ['madeRelationship', 'IS_A_SUPERSET_OF', at.WORKING, at.S_DOG],
    ['madeRelationship', 'IS_A_SUPERSET_OF', at.S_DOG, at.WORKING],
    // Review round 2, R2-2: madeReference in listed.
    ['madeReference', at.S_DOG, `39999:${PEER}:cat-superset`], ['madeReference', at.S_DOG, `39999:${PEER}:mouse-superset`],
    ['madeReference', at.WORKING, `39999:${PEER}:cat-superset`], ['madeReference', at.S_DOG, `39999:${PEER}:cat`],
    ['madeReference', at.S_DOG, `39998:${PEER}:cat-superset`], ['madeReference', at.H_DOG, `39999:${PEER}:cat-superset`],
  ]);
  expect(q.answers.slice(0, 4), ['listed', false, false, true], 'a list naming dog alone: listed; word, a kernel concept it doesn\'t name, isn\'t firmware\'s; dog is');
  expect(q.answers.slice(4, 8), [true, true, [at.S_DOG], [at.S_DOG]], 'a relationship listed as CLASS_THREAD_TERMINATION, asked by its name and its slug');
  expect(q.answers.slice(8, 11), [false, false, true], 'the relationships turned round aren\'t firmware\'s; S_DOG→WORKING is');
  expect(q.answers.slice(11, 17), [true, false, false, false, false, false], 'madeReference: dog\'s superset to cat\'s, a header dog references; not to mouse\'s, whose reference isn\'t a header; not from WORKING or the header; not to cat\'s header-kind or bare address');

  // Listed state: the installed-firmware list is the authority for isFirmwareNode regardless of author,
  // including community reference addresses named in graph.nodes / installedFirmware.references,
  // while installed().nodes continues to exclude references.
  const peerListedNode = `39998:${PEER}:listed-ref`;
  const peerListedPlain = `39999:${PEER}:listed-plain`;
  const peerUnlisted = `39998:${PEER}:unlisted-ref`;
  const taUnlisted = `39999:${TA}:unlisted-own`;
  const withRefs = H.withList(bare, {
    nodes: [at.H_DOG, at.S_DOG, at.ROVER, peerListedNode, peerListedPlain],
    references: [peerListedNode],
    relationships: [row(at.H_DOG, 'IS_THE_CONCEPT_FOR', at.S_DOG)],
  });
  const refAns = ask(withRefs, [
    ['firmwareState'],
    ['isFirmwareNode', at.ROVER],
    ['isFirmwareNode', peerListedNode],
    ['isFirmwareNode', peerListedPlain],
    ['isFirmwareNode', taUnlisted],
    ['isFirmwareNode', peerUnlisted],
    ['isFirmwareConcept', peerListedNode],
  ]);
  expect(refAns.answers, ['listed', true, true, true, false, false, false],
    'listed isFirmwareNode answers true for listed assistant and listed other-author nodes (including references), false for unlisted of either author, and isFirmwareConcept stays false for another author');
  assert(!refAns.installed.nodes.includes(peerListedNode),
    `installed().nodes still excludes references; got ${show(refAns.installed.nodes)}`);
});

test('IM2 [AC1, AC5; Decisions 1 and 5]: unlisted: F4 fourth; every address under the assistant is firmware\'s; unlisted() and problems() say why', async () => {
  const { state, at } = await H.fwNoList();
  const p = [
    ['firmwareState'],
    ['isFirmwareConcept', at.H_TOY], ['isFirmwareConcept', `39998:${PEER}:toy`], ['isFirmwareConcept', `39998:${TA}:`],
    ['isFirmwareNode', at.REX], ['isFirmwareNode', `30023:${TA}:x`], ['isFirmwareNode', `39999:${PEER}:x`], ['isFirmwareNode', ''],
    ['madeRelationship', 'IS_A_SUPERSET_OF', at.S_DOG, at.MY_DOGS], ['madeRelationship', 'IS_A_SUPERSET_OF', at.S_DOG, `39999:${PEER}:x`],
    ['madeInto', 'HAS_ELEMENT', at.ROVER], ['unlisted'], ['isFirmwareConcept', at.S_DOG], ['isFirmwareConcept', at.REX],
    ['madeReference', at.S_DOG, `39999:${PEER}:x-superset`], ['madeReference', at.S_DOG, `39999:${PEER}:x`],
    ['madeReference', `39999:${PEER}:y`, `39999:${PEER}:x-superset`], ['madeReference', at.S_DOG, `39998:${PEER}:x-superset`],
    ['madeReference', at.S_DOG, `39999:${TA}:x-superset`],
  ];
  const r = ask(state, p);
  const a = r.answers;
  expect(a[0], 'unlisted', 'firmwareState()');
  expect(a.slice(12, 14), [false, false], 'isFirmwareConcept of a set and an element under the assistant: only a header is a concept (R10)');
  expect(a.slice(14, 19), [true, false, false, false, false], 'madeReference unlisted: from the assistant\'s to another author\'s superset only (review round 2, R2-2)');
  assert(r.statements.length === 4 && r.statements[3].cypher === F4, `four statements, the fourth F4; got ${show(r.statements.map((s) => s.cypher.slice(0, 70)))}`);
  expect(r.statements[3].params.uuids, KERNEL_HEADERS, "F4's uuids, the seventeen in KERNEL.slugs' order");
  expect(a.slice(1, 4), [true, false, false], 'isFirmwareConcept of H_TOY, a peer\'s, an empty d-tag');
  expect(a.slice(4, 8), [true, true, false, false], 'isFirmwareNode of REX, 30023:<TA>:x, a peer\'s, empty');
  expect(a.slice(8, 10), [true, false], 'madeRelationship under the assistant, and to a peer\'s');
  expect(a[10], [], "madeInto('HAS_ELEMENT', ROVER)");
  expect(a[11], { code: 'firmware-unlisted', message: U_MSG }, 'unlisted()');
  expect(r.problems, [{ code: 'firmware-unlisted', message: U_MSG }], 'problems()');
});

test('IM3 [AC1; Decision 1]: none: four statements; the kernel\'s concepts, nothing else', () => {
  const at = H.A;
  const r = ask(H.empty(), [
    ['firmwareState'], ['isFirmwareConcept', `39998:${TA}:word`], ['isFirmwareConcept', at.H_DOG], ['isFirmwareNode', at.ROVER],
    ['madeRelationship', 'HAS_ELEMENT', at.S_DOG, at.ROVER], ['unlisted'],
    // Review round 1, finding 8 (Decision 1 as amended): a kernel concept's header address is firmware's node too.
    ['isFirmwareNode', `39998:${TA}:word`], ['isFirmwareNode', `39999:${TA}:word-superset`], ['isFirmwareConcept', `39999:${TA}:word`],
    ['madeReference', at.S_DOG, `39999:${PEER}:x-superset`],
  ]);
  assert(r.statements.length === 4, `four statements; got ${r.statements.length}`);
  expect(r.answers, ['none', true, false, false, false, null, true, false, false, false], 'the answers');
});

test('IM4 [AC1, AC5; Decision 5]: unread: every address under the assistant is firmware\'s, R_MSG, and problems() is empty', () => {
  const at = H.A;
  const r = ask(H.empty(), [['firmwareState'], ['isFirmwareNode', at.REX], ['isFirmwareConcept', at.H_TOY], ['unlisted'], ['isFirmwareConcept', at.REX],
    ['madeReference', at.S_DOG, `39999:${PEER}:x-superset`], ['madeReference', at.S_DOG, `39999:${PEER}:x`], ['madeReference', `39999:${PEER}:y`, `39999:${PEER}:x-superset`]], { load: false });
  expect(r.answers, ['unread', true, true, { code: 'firmware-unlisted', message: R_MSG }, false, true, false, false], 'the answers');
  expect(r.problems, [], 'problems()');
});

test('IM5 [AC1; Decision 1]: no assistant key: no statement, none, nothing is firmware\'s', async () => {
  const { state, at } = await H.fw();
  const r = ask(state, [
    ['firmwareState'], ['isFirmwareNode', at.ROVER], ['isFirmwareConcept', at.H_DOG], ['madeRelationship', 'HAS_ELEMENT', at.S_DOG, at.ROVER],
    ['listAddress'], ['unlisted'],
  ], { env: { TA_PUBKEY: null } });
  assert(r.statements.length === 0, `no statement; got ${r.statements.length}`);
  expect(r.answers, ['none', false, false, false, null, null], 'the answers');
});

test('IM6 [AC1; Decision 1]: a list that names no header of the assistant\'s counts as no list', async () => {
  const { state, at } = await H.fwNoList();
  const alone = IF.listAlone({ nodes: [at.ROVER] });
  const merged = JSON.parse(JSON.stringify(state));
  const shift = merged.nextEid;
  for (const n of alone.nodes) merged.nodes.push({ ...n, eid: n.eid + shift });
  for (const x of alone.rels) merged.rels.push({ ...x, eid: x.eid + shift, from: x.from + shift, to: x.to + shift });
  merged.nextEid = shift + alone.nextEid;
  const r = ask(merged, [['firmwareState']]);
  assert(r.basis === 'kernel', `basis() is kernel; got ${r.basis}`);
  assert(r.statements.some((s) => s.cypher === F4), 'F4 runs');
  expect(r.answers[0], 'unlisted', 'firmwareState() over FW-NOLIST and the list');
  const r2 = ask(IF.listAlone({ nodes: [at.ROVER] }), [['firmwareState']]);
  expect(r2.answers[0], 'none', 'firmwareState() over the list alone');
});

test('IM7 [AC1]: basis(), concepts() and installed() answer as before; kept relationships stay out of installed()', async () => {
  const { state, at } = await H.fw();
  const r = ask(state, [['firmwareState']]);
  expect(r.basis, 'list', 'basis()');
  const slugs = r.concepts.map((c) => c.slug);
  assert(r.concepts.length === IF.SLUGS.length + 1 && slugs.includes('dog') && IF.SLUGS.every((s) => slugs.includes(s)), `concepts() holds the kernel's seventeen and dog; got ${show(slugs)}`);
  assert(!r.installed.relationships.some((x) => x.from === at.WORKING && x.to === at.GUARD), 'installed() holds no relationship WORKING → GUARD');
  assert(!r.installed.relationships.some((x) => x.to === at.FIDO), 'installed() holds no relationship to FIDO');
  expect(r.installed.version, '1.0.0', 'installed().version');
});

test('IM8 [AC1]: a first load that fails: ensure rejects, the state is unread, problems() holds load-failed', () => {
  const r = H.inChild((ctx) => (async () => {
    ctx.fail = new Error('down');
    let rejected = false;
    try { await ctx.R.ensure(ctx.read, { now: 0 }); } catch { rejected = true; }
    return { rejected, state: typeof ctx.R.firmwareState === 'function' ? ctx.R.firmwareState() : null, problems: ctx.R.problems() };
  })());
  assert(r.rejected, 'ensure rejects');
  expect(r.state, 'unread', 'firmwareState()');
  assert(r.problems.length === 1 && r.problems[0].code === 'load-failed', `one problem, load-failed; got ${show(r.problems)}`);
});

test('FK1 [AC1]: graphFake.js and cypherEngine.js answer F4 alike over FW, FW-NOLIST and EMPTY', async () => {
  const uuids = KERNEL_HEADERS;
  for (const [name, state, rows] of [['FW', (await H.fw()).state, 1], ['FW-NOLIST', (await H.fwNoList()).state, 1], ['EMPTY', H.empty(), 0]]) {
    const g = G.exec(JSON.parse(JSON.stringify(state)), F4, { uuids }, { write: false }).rows;
    const e = E.run(JSON.parse(JSON.stringify(state)), F4, { uuids }).rows;
    assert(same(g, e) && g.length === rows, `${name}: both answer ${rows} row(s), the same; got ${show(g)} and ${show(e)}`);
    if (rows) assert(uuids.includes(g[0].uuid), `${name}: the row is a kernel header; got ${show(g[0])}`);
  }
});

test('IM9: isInstalledRecordAddress matches in every state including none; isInstalledRecord stays false in none, for foreign authors, and with no assistant key', async () => {
  const { state, at } = await H.fw();
  const FOREIGN_RECORD = `39999:${PEER}:installed-firmware`;
  const listed = ask(state, [
    ['isInstalledRecord', LIST],
    ['isInstalledRecordAddress', LIST],
    ['isInstalledRecord', FOREIGN_RECORD],
    ['isInstalledRecordAddress', FOREIGN_RECORD],
    ['isInstalledRecord', at.ROVER],
    ['isInstalledRecord', at.H_DOG],
    ['isInstalledRecord', ''],
    ['isInstalledRecord', null],
  ]);
  expect(listed.answers, [true, true, false, false, false, false, false, false], 'listed: true only for listAddress() under this assistant, never another author ending :installed-firmware');

  const { state: bare } = await H.fwNoList();
  const small = H.withList(bare, { nodes: [at.H_DOG] });
  const smallListed = ask(small, [['isInstalledRecord', LIST], ['isInstalledRecordAddress', LIST], ['isInstalledRecord', FOREIGN_RECORD], ['isInstalledRecord', at.H_DOG], ['isFirmwareNode', LIST]]);
  expect(smallListed.answers, [true, true, false, false, false], 'listed with a single-header list: both helpers are true for LIST, false for foreign :installed-firmware, while isFirmwareNode stays false');

  const unlisted = ask(bare, [['firmwareState'], ['isInstalledRecord', LIST], ['isInstalledRecordAddress', LIST], ['isInstalledRecord', FOREIGN_RECORD], ['isInstalledRecord', at.ROVER]]);
  expect(unlisted.answers, ['unlisted', true, true, false, false], 'unlisted: true for listAddress(), false for foreign :installed-firmware and other addresses');

  const unread = ask(H.empty(), [['firmwareState'], ['isInstalledRecord', LIST], ['isInstalledRecordAddress', LIST], ['isInstalledRecord', FOREIGN_RECORD], ['isInstalledRecord', at.ROVER]], { load: false });
  expect(unread.answers, ['unread', true, true, false, false], 'unread: true for listAddress(), false for foreign :installed-firmware and other addresses');

  const none = ask(H.empty(), [['firmwareState'], ['isInstalledRecord', LIST], ['isInstalledRecordAddress', LIST], ['isInstalledRecord', FOREIGN_RECORD], ['isInstalledRecord', at.ROVER]]);
  expect(none.answers, ['none', false, true, false, false], 'none: isInstalledRecord stays false while isInstalledRecordAddress matches listAddress()');

  const noKey = ask(state, [['firmwareState'], ['isInstalledRecord', LIST], ['isInstalledRecordAddress', LIST], ['isInstalledRecord', FOREIGN_RECORD], ['isInstalledRecord', null]], { env: { TA_PUBKEY: null } });
  expect(noKey.answers, ['none', false, false, false, false], 'no assistant key: both false');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
