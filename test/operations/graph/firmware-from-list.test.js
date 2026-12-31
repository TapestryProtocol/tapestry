'use strict';
/**
 * What firmware made, read from the installed-firmware list by the graph helpers and the operations: its own suite, run
 * by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.md (AC2 to AC6)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0110-firmware-made-from-the-installed-list.md
 *          (Decisions 2 to 6, 11)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/110-firmware-made-from-the-installed-list.test-plan.md
 *
 * Stack-free, and every case with an empty firmware folder. FH cases load the reader over a state in a child
 * (test/helpers/firmwareListGraph.js's inChild), then call the four graph files' helpers. OP, GT and HD cases run the
 * real catalog in test/helpers/operationsHarness.js through the cypher engine, the owner calling over HTTP.
 *
 *   FH1-FH7  _concepts.js, _elements.js, _sets.js and _memberships.js answer from the list; the file readers are gone
 *   WT1      the one rule message the owner's ruling 4 lets change prints the problem alone
 *   OP1-OP11 each refusal over a list, naming it and no file; the owner's own node, link or membership left alone
 *   GT1-GT7  a write of the graph or rules group is refused firmware-unlisted while firmware has no list; reads go on
 *   HD1-HD3  the harness gives a state with a kernel header a list unless the spec says otherwise
 *   HD4-HD7  the list it gave is taken back after the run unless kept or changed; external CLI servers give one too (review
 *            finding 13)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const H = require('../../helpers/firmwareListGraph');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: what firmware made, read from the installed-firmware list');
const { TA, LIST, U_MSG } = H;
const G_ERR = `${U_MSG} Nothing changed.`;
const GRAPH = 'src/operations/catalog/graph';
const FOUR = ['_concepts.js', '_elements.js', '_memberships.js', '_sets.js'].map((f) => `${GRAPH}/${f}`);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const expect = (got, want, what) => assert(same(got, want), `${what}: want ${show(want)}, got ${show(got)}`);
const NAMES_LIST = `the installed-firmware list (${LIST})`;

// ── the helpers, in a child ──

/** In the child: load the reader, then run args.calls against K, X, S, M. Each call is [module, fn, ...args]; '$read' is the counting read. */
function helpers(ctx, args) {
  return (async () => {
    await ctx.R.ensure(ctx.read, { now: 0 });
    const mods = {
      K: ctx.req('src/operations/catalog/graph/_concepts.js'), X: ctx.req('src/operations/catalog/graph/_elements.js'),
      S: ctx.req('src/operations/catalog/graph/_sets.js'), M: ctx.req('src/operations/catalog/graph/_memberships.js'),
    };
    let reads = 0;
    const read = async (q, p) => { reads += 1; return ctx.read(q, p); };
    const out = [];
    for (const [m, fn, ...a] of args.calls) {
      try {
        if (fn === 'typeof') { out.push(typeof mods[m][a[0]]); continue; }
        const v = await mods[m][fn](...a.map((x) => (x === '$read' ? read : x)));
        out.push(v && v.addresses instanceof Set ? { addresses: [...v.addresses], letterFiles: [...v.letterFiles], problems: v.problems } : v);
      } catch (e) { out.push({ threw: e.message }); }
    }
    return { out, reads };
  })();
}
const call = (state, calls) => H.inChild(helpers, { state, args: { calls } });

let FW = null;
let NOLIST = null;
const fw = async () => { if (!FW) FW = await H.fw(); return FW; };
const noList = async () => { if (!NOLIST) NOLIST = await H.fwNoList(); return NOLIST; };
const labelsOf = (state, uuid) => state.nodes.find((n) => n.props.uuid === uuid && !n.labels.includes('NostrEventTag')).labels;

test('FH1 [AC2; Decision 2]: _concepts.js answers from the list', async () => {
  const { state, at } = await fw();
  const { out } = call(state, [
    ['K', 'isFirmware', at.H_DOG], ['K', 'isFirmware', at.H_TOY], ['K', 'firmwareNodeAddresses'],
    ['K', 'isFirmwareNode', at.LASSIE], ['K', 'isFirmwareOwn', { address: at.ROVER }], ['K', 'isFirmwareOwn', { address: at.REX }],
    ['K', 'isFirmwareSetLink', { author: TA, relationshipLetter: true, installed: '{"digest":"x","parts":{}}', cameFrom: '{"kind":"file","address":"concepts/dog/sets/working-dogs.json"}' }],
    ['K', 'typeof', 'firmwareHeadersIn'],
  ]);
  expect(out.slice(0, 2), [true, false], 'isFirmware of H_DOG and H_TOY');
  const f = out[2];
  assert(f.addresses.includes(at.ROVER) && !f.addresses.includes(at.REX), `firmwareNodeAddresses().addresses holds ROVER and not REX; got ${show(f.addresses.length)} addresses`);
  expect([f.letterFiles.length, f.problems], [0, []], 'letterFiles is empty and problems []');
  expect(out.slice(3), [true, true, false, false, 'undefined'], 'isFirmwareNode(LASSIE), isFirmwareOwn of ROVER and REX, isFirmwareSetLink, typeof firmwareHeadersIn');
});

test('FH2 [AC2; Decision 3]: _elements.js: firmwareElementOf answers the list\'s address for a node it names', async () => {
  const { state, at } = await fw();
  const { out } = call(state, [['X', 'firmwareElementOf', at.ROVER], ['X', 'firmwareElementOf', at.WORKING], ['X', 'firmwareElementOf', at.REX], ['X', 'firmwareElementOf', undefined], ['X', 'typeof', 'firmwareElements']]);
  expect(out, [LIST, LIST, null, null, 'undefined'], 'firmwareElementOf of ROVER, WORKING, REX, undefined; typeof firmwareElements');
});

test('FH3 [AC2; Decision 3]: _sets.js: firmwareSetOf and isFirmwareLink answer from the list, with no read', async () => {
  const { state, at } = await fw();
  const made = { part: 'list', what: `${NAMES_LIST}, which names this link among those firmware 1.0.0 made` };
  const { out, reads } = call(state, [
    ['S', 'firmwareSetOf', at.WORKING], ['S', 'firmwareSetOf', at.SOFT],
    ['S', 'isFirmwareLink', '$read', { uuid: at.S_DOG }, { uuid: at.WORKING }], ['S', 'isFirmwareLink', '$read', { uuid: at.WORKING }, { uuid: at.GUARD }],
    ['S', 'isFirmwareLink', '$read', { uuid: at.S_DOG }, { uuid: at.GUARD }], ['S', 'isFirmwareLink', '$read', { uuid: at.S_DOG }, { uuid: at.MY_DOGS }],
    ['S', 'typeof', 'firmwareLinks'],
  ]);
  expect(out, [LIST, null, made, made, null, null, 'undefined'], 'the answers');
  assert(reads === 0, `read was called 0 times; got ${reads}`);
});

test('FH4 [AC2; Decision 3]: _memberships.js: firmwareMembership names the list\'s membership, or the concept it makes a node an element of', async () => {
  const { state, at, keys } = await fw();
  const way = (n) => ({ from: keys[n], uuid: at[n], labels: labelsOf(state, at[n]) });
  const { out } = call(state, [
    ['M', 'firmwareMembership', '$read', { facts: { uuid: at.ROVER }, ways: [way('S_DOG')], left: [] }],
    ['M', 'firmwareMembership', '$read', { facts: { uuid: at.REX }, ways: [way('S_DOG')], left: [] }],
    ['M', 'firmwareMembership', '$read', { facts: { uuid: at.FIDO }, ways: [way('MY_DOGS')], left: [{ concept: keys.H_DOG, uuid: at.H_DOG }] }],
    ['M', 'firmwareMembership', '$read', { facts: { uuid: at.FIDO }, ways: [way('MY_DOGS')], left: [{ concept: keys.H_TOY, uuid: at.H_TOY }] }],
    ['M', 'firmwareMembership', '$read', { facts: {}, ways: [way('S_DOG')], left: [] }],
    ['M', 'typeof', 'firmwareMemberships'],
  ]);
  expect(out, [
    { what: `${NAMES_LIST}, which names the membership of ${at.ROVER} in ${at.S_DOG}` }, null,
    { what: `${NAMES_LIST}, which makes ${at.FIDO} an element of ${at.H_DOG}` }, null, null, 'undefined',
  ], 'the answers');
});

test('FH5 [AC2, AC5; Decision 5]: with firmware and no list, every node under the assistant is firmware\'s, and the answers say why', async () => {
  const { state, at, keys } = await noList();
  const way = (n) => ({ from: keys[n], uuid: at[n], labels: labelsOf(state, at[n]) });
  const { out } = call(state, [
    ['K', 'isFirmware', at.H_TOY], ['K', 'isFirmwareNode', at.REX], ['K', 'firmwareNodeAddresses'],
    ['X', 'firmwareElementOf', at.REX], ['S', 'firmwareSetOf', at.SOFT],
    ['S', 'isFirmwareLink', '$read', { uuid: at.S_DOG }, { uuid: at.MY_DOGS }],
    ['M', 'firmwareMembership', '$read', { facts: { uuid: at.REX }, ways: [way('S_DOG')], left: [] }],
  ]);
  expect(out.slice(0, 2), [true, true], 'isFirmware(H_TOY), isFirmwareNode(REX)');
  expect(out[2], { addresses: [], letterFiles: [], problems: [U_MSG] }, 'firmwareNodeAddresses()');
  expect(out.slice(3), [LIST, LIST, { part: 'unlisted', what: U_MSG }, { what: U_MSG }], 'firmwareElementOf, firmwareSetOf, isFirmwareLink, firmwareMembership');
});

test('FH6 [AC2; Decision 3]: with no firmware, nothing is firmware\'s, and firmwarePrunes reads nothing', async () => {
  const at = H.A;
  const { out, reads } = call(H.empty(), [
    ['K', 'isFirmware', at.H_DOG], ['K', 'firmwareNodeAddresses'], ['X', 'firmwareElementOf', at.ROVER],
    ['S', 'isFirmwareLink', '$read', { uuid: at.S_DOG }, { uuid: at.WORKING }], ['S', 'firmwarePrunes', '$read', { parent: 'k1', set: 'k2' }],
  ]);
  expect(out, [false, { addresses: [], letterFiles: [], problems: [] }, null, null, []], 'the answers');
  assert(reads === 0, `read was called 0 times; got ${reads}`);
});

test('FH7 [AC2, AC4; Decisions 2 and 3; story 120 AC2]: the four files require no install target, don\'t name the files module, and keep no file reader; firmware-unlisted\'s words and the firmware codes\' when use no word protected', async () => {
  for (const rel of FOUR) {
    const text = S.stripComments(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    assert(!/firmware\/target/.test(text), `${rel} doesn't require src/firmware/target.js`);
    // Story graph-operations-first-slice #120 (ADR 0120 Decision 2): conceptNodes takes the word types from their home,
    // so none of the four names the files module.
    const want = [];
    expect([...new Set(S.functionsHolding(text, /normalize\/firmware/))], want, `${rel} names the files module only in`);
    assert(!/manifestUuid|firmwareLinks|firmwareMemberships|firmwareElements\b/.test(text), `${rel} holds none of manifestUuid, firmwareLinks, firmwareMemberships, firmwareElements`);
  }
  // AC4: no code, field or message this story made uses the word protected, which a later story (100, the owner's
  // protected concepts) uses for its own. Held by what this story made, as it answers: firmware-unlisted's words, as
  // GT1's writes and command answer them, and the when of firmware-unlisted and the six firmware codes, as the list
  // route answers them.
  const g = await gt();
  for (const id of ['gt-update', 'gt-delete', 'gt-create', 'gt-link', 'gt-unlink', 'gt-add', 'gt-batch', 'gt-repair']) {
    const said = String(g.req(id).body && g.req(id).body.error);
    assert(!/protected/i.test(said), `${id}'s firmware-unlisted words use no word protected; got ${show(said)}`);
  }
  const c = g.cmd('gt-cli');
  assert(!/protected/i.test(c.stdout + c.stderr), `the command's firmware-unlisted answer uses no word protected; got ${(c.stdout + c.stderr).slice(0, 400)}`);
  const a = await opsA();
  const ops = a.req('list').body.data.operations || a.req('list').body.data;
  const CODES = ['firmware-unlisted', 'firmware-concept', 'firmware-link', 'firmware-membership', 'firmware-node', 'firmware-prunes', 'not-firmware'];
  const listed = ops.flatMap((o) => (o.refusals || []).filter((r) => CODES.includes(r.code)).map((r) => ({ op: `${o.group} ${o.name}`, code: r.code, when: r.when })));
  const unseen = CODES.filter((code) => !listed.some((r) => r.code === code));
  assert(!unseen.length, `the list route lists each of the codes; not listed: ${show(unseen)}`);
  const said = listed.filter((r) => typeof r.when !== 'string' || /protected/i.test(r.when));
  assert(!said.length, `each code's when is words that use no word protected; got ${show(said)}`);
});

test('WT1 [the owner\'s ruling 4]: the rule word-types-hold-concept-keys prints the problem alone, and only that line changes', () => {
  const rel = 'src/operations/rules/word-types-hold-concept-keys.js';
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  assert(!text.includes('Mend the firmware folder') && !text.includes("Firmware's definition can't be read"), `${rel} holds neither phrase`);
  // Review round 1, finding 9: the line itself, why and wayOn, wayOn a full sentence.
  const LINE = "    return { why: firmware.problems[0].replace(/\\.$/, ''), wayOn: 'Repair again once the problem is mended.' };";
  assert(text.split('\n').includes(LINE), `${rel} holds the ruled line ${show(LINE)}`);
  // On the branch that made the ruled change, the diff from staging is that one line. Once it has merged, a branch
  // that leaves the protected file alone has no diff, and any other change to it is still refused here.
  const base = spawnSync('git', ['merge-base', 'HEAD', 'origin/staging'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  const diff = spawnSync('git', ['diff', '-U0', base, '--', rel], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\n');
  const minus = diff.filter((l) => l.startsWith('-') && !l.startsWith('---'));
  const plus = diff.filter((l) => l.startsWith('+') && !l.startsWith('+++'));
  if (!minus.length && !plus.length) return;
  // The owner approved two more lines (ADR node-reduction-verdict/0002 Decision 6): the concepts atom and tapestry value
  // don't count, as word and graphContext don't.
  const ATOMS = {
    minus: ["-    const { RESERVED_KEYS } = require('../catalog/graph/_elements');", "-      .filter((h) => h && typeof h.oKey === 'string' && h.oKey && !RESERVED_KEYS.includes(h.oKey))"],
    plus: ["+    const { uncounted } = require('../catalog/graph/_elements');", "+      .filter((h) => h && typeof h.oKey === 'string' && h.oKey && !uncounted(h))"],
  };
  if (same({ minus, plus }, ATOMS)) return;
  // The owner approved three more lines (ADR firmware-safety-switch/0005 Decision 4): rules repair leaves the
  // installed-firmware record as it is, and says why.
  const RECORD = {
    minus: [],
    plus: [
      '+  if (K.isInstalledRecord(node.address)) {',
      "+    return { why: `${label} is the record of the firmware installed here: it changes only when firmware is installed`, wayOn: 'A firmware install writes the record.' };",
      '+  }',
    ],
  };
  if (same({ minus, plus }, RECORD)) return;
  // The scan of one concept's nodes finds its primary property in either shape of its link (ADR
  // graph-operations-first-slice/0139 Decision 1).
  const BOTH_SHAPES = {
    minus: ['-        `MATCH (n)-[:${SCHEMA}|${PRIMARY}|${PROPERTIES}|${TREE}|${CORE}|${GRAPH}]->(h:TapestryNode {tapestryKey: $key})', "-         WHERE ${JUDGEABLE('n')}"],
    plus: ["+const L = require('../../lib/primaryPropertyLink');", "+        `MATCH ${L.coreUp([SCHEMA, PRIMARY, PROPERTIES, TREE, CORE, GRAPH], { c: 'n', h: 'h:TapestryNode {tapestryKey: $key}' })}", "+         WHERE ${L.isCore()} AND ${JUDGEABLE('n')}"],
  };
  if (same({ minus, plus }, BOTH_SHAPES)) return;
  assert(minus.length === 1 && plus.length === 1 && /firmware\.problems/.test(minus[0]) && plus[0] === `+${LINE}`, `only the ruled line changes; got ${show({ minus, plus })}`);
});

// ── the operations over a list ──
const post = (id, name, body, caller = 'owner') => ({ id, method: 'POST', url: `/api/tapestry/graph/${name}`, caller, body });
const get = (id, name, query, caller = 'owner') => ({ id, method: 'GET', url: `/api/tapestry/graph/${name}?${new URLSearchParams(query).toString()}`, caller });

let OPS_A = null;
async function opsA() {
  if (OPS_A) return OPS_A;
  const { state, keys: k } = await fw();
  OPS_A = H.opsRun({
    state, label: 'firmware-list-op-a-',
    requests: [
      post('op1-rover', 'update-node', { node: k.ROVER, name: 'Rover two' }),
      post('op1-rex', 'update-node', { node: k.REX, name: 'Rexy' }),
      post('op2-rover', 'delete-node', { node: k.ROVER }),
      post('op3-guard', 'delete-set', { set: k.GUARD }),
      post('op4', 'unlink-set', { set: k.WORKING, parent: k.S_DOG }),
      post('op5-kept', 'unlink-set', { set: k.GUARD, parent: k.WORKING }),
      post('op5-own', 'unlink-set', { set: k.GUARD, parent: k.S_DOG }),
      post('op6', 'link-set', { parent: k.S_DOG, set: k.HERDING }),
      post('op6-own', 'link-set', { parent: k.S_TOY, set: k.PLUSH }),
      post('op7-rover', 'move-element', { node: k.ROVER, from: k.S_DOG, to: k.WORKING }),
      post('op7-rex', 'move-element', { node: k.REX, from: k.S_DOG, to: k.MY_DOGS }),
      post('op8-rover', 'remove-from-concept', { node: k.ROVER, concept: k.H_DOG }),
      post('op8-fido', 'remove-from-concept', { node: k.FIDO, concept: k.H_DOG }),
      post('op8-lassie', 'remove-from-concept', { node: k.LASSIE, concept: k.H_DOG }),
      post('op2-rex', 'delete-node', { node: k.REX }),
      post('op10-dog', 'update-concept', { concept: k.H_DOG, description: 'Dogs, firmware or not.' }),
      post('op10-toy', 'update-concept', { concept: k.H_TOY, description: 'Toys of every kind.' }),
      post('op10-delete', 'delete-concept', { concept: k.H_DOG }),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'owner' },
    ],
  });
  return OPS_A;
}
let OPS_B = null;
async function opsB() {
  if (OPS_B) return OPS_B;
  const { state, keys: k } = await fw();
  OPS_B = H.opsRun({
    state, label: 'firmware-list-op-b-',
    requests: [
      post('op9-rover', 'add-to-concept', { node: k.ROVER, concept: k.H_TOY, tolerate: true }),
      post('op9-lassie', 'add-to-concept', { node: k.LASSIE, concept: k.H_TOY, tolerate: true }),
      post('op9-ball', 'add-to-concept', { node: k.BALL, concept: k.H_DOG, tolerate: true }),
      get('op11-dog', 'describe-concept', { concept: k.H_DOG }),
      get('op11-toy', 'describe-concept', { concept: k.H_TOY }),
      get('op11-rover', 'describe-node', { node: k.ROVER }),
      get('op11-rex', 'describe-node', { node: k.REX }),
    ],
  });
  return OPS_B;
}

/** The refusal's body, asserting status and code. */
function refused(a, id, status, code) {
  const r = a.req(id);
  assert(r.status === status && r.body && r.body.code === code, `${id} is refused ${status} ${code}; got ${r.status} ${show(r.body).slice(0, 600)}`);
  return r.body;
}
function ok(a, id) {
  const r = a.req(id);
  assert(r.status === 200 && r.body && r.body.success === true, `${id} answers 200; got ${r.status} ${show(r.body).slice(0, 600)}`);
  return r.body.data;
}
function namesList(body, id) {
  const e = String(body.error || '');
  assert(e.includes(NAMES_LIST), `${id}'s refusal names ${NAMES_LIST}; got ${e.slice(0, 400)}`);
  assert(!/\.json|concepts\//.test(e), `${id}'s refusal names no file; got ${e.slice(0, 400)}`);
}
const nodeAt = (st, uuid) => st.nodes.find((n) => n.props.uuid === uuid && !n.labels.includes('NostrEventTag')) || null;
const linked = (st, from, type, to) => { const a = nodeAt(st, from); const b = nodeAt(st, to); return !!a && !!b && st.rels.some((r) => r.from === a.eid && r.type === type && r.to === b.eid); };
const jsonTagOf = (st, uuid) => {
  const n = nodeAt(st, uuid);
  const t = st.rels.filter((r) => r.from === n.eid && r.type === 'HAS_TAG').map((r) => st.nodes.find((x) => x.eid === r.to)).find((x) => x && x.props.type === 'json');
  return t ? t.props.value : null;
};

test('OP1 [AC3]: update-node refuses firmware-node for a node the list names, naming the list; the owner\'s REX is renamed', async () => {
  const a = await opsA();
  const { state: seed, at } = await fw();
  namesList(refused(a, 'op1-rover', 409, 'firmware-node'), 'op1-rover');
  assert(nodeAt(a.state(), at.ROVER).props.name === nodeAt(seed, at.ROVER).props.name, 'ROVER keeps its name');
  ok(a, 'op1-rex');
});

test('OP2 [AC3]: delete-node refuses firmware-node for ROVER, naming the list; the owner\'s REX goes', async () => {
  const a = await opsA();
  const { at } = await fw();
  namesList(refused(a, 'op2-rover', 409, 'firmware-node'), 'op2-rover');
  assert(nodeAt(a.state(), at.ROVER), 'ROVER is still there');
  ok(a, 'op2-rex');
  assert(!nodeAt(a.state(), at.REX), 'REX is gone');
});

test('OP3 [AC3]: delete-set refuses firmware-node for GUARD, naming the list', async () => {
  const a = await opsA();
  const { at } = await fw();
  namesList(refused(a, 'op3-guard', 409, 'firmware-node'), 'op3-guard');
  assert(nodeAt(a.state(), at.GUARD), 'GUARD is still there');
});

test('OP4 [AC3]: unlink-set refuses firmware-link for a link the list names', async () => {
  const a = await opsA();
  const { at } = await fw();
  const b = refused(a, 'op4', 409, 'firmware-link');
  assert(String(b.error).includes(`${NAMES_LIST}, which names this link among those firmware 1.0.0 made`), `the words; got ${String(b.error).slice(0, 400)}`);
  assert(linked(a.state(), at.S_DOG, 'IS_A_SUPERSET_OF', at.WORKING), 'the link is still there');
});

test('OP5 [AC3]: unlink-set refuses a kept link the same way; the owner\'s link goes', async () => {
  const a = await opsA();
  const { at } = await fw();
  const b = refused(a, 'op5-kept', 409, 'firmware-link');
  assert(String(b.error).includes(`${NAMES_LIST}, which names this link among those firmware 1.0.0 made`), `the words; got ${String(b.error).slice(0, 400)}`);
  const d = ok(a, 'op5-own');
  assert(d.state === 'unlinked' || d.outcome === 'unlinked' || JSON.stringify(d).includes('unlinked'), `op5-own unlinked; got ${show(d).slice(0, 300)}`);
  assert(linked(a.state(), at.WORKING, 'IS_A_SUPERSET_OF', at.GUARD), 'GUARD is still under WORKING');
  assert(!linked(a.state(), at.S_DOG, 'IS_A_SUPERSET_OF', at.GUARD), 'GUARD is no longer under S_DOG');
});

test('OP6 [AC3]: link-set refuses firmware-prunes under a firmware concept\'s superset; links under the owner\'s', async () => {
  const a = await opsA();
  const { at } = await fw();
  refused(a, 'op6', 409, 'firmware-prunes');
  assert(!linked(a.state(), at.S_DOG, 'IS_A_SUPERSET_OF', at.HERDING), 'no link S_DOG → HERDING');
  const d = ok(a, 'op6-own');
  assert(JSON.stringify(d).includes('linked'), `op6-own linked; got ${show(d).slice(0, 300)}`);
});

test('OP7 [AC3]: move-element refuses firmware-membership for ROVER\'s listed membership; moves the owner\'s REX', async () => {
  const a = await opsA();
  const { at } = await fw();
  const b = refused(a, 'op7-rover', 409, 'firmware-membership');
  assert(String(b.error).includes(`which names the membership of ${at.ROVER} in ${at.S_DOG}`), `the words; got ${String(b.error).slice(0, 400)}`);
  assert(linked(a.state(), at.S_DOG, 'HAS_ELEMENT', at.ROVER) && !linked(a.state(), at.WORKING, 'HAS_ELEMENT', at.ROVER), 'ROVER stays in S_DOG');
  ok(a, 'op7-rex');
});

test('OP8 [AC3]: remove-from-concept refuses firmware-membership for a listed membership and for a concept the list makes a node an element of', async () => {
  const a = await opsA();
  const { at } = await fw();
  const r = refused(a, 'op8-rover', 409, 'firmware-membership');
  assert(String(r.error).includes(`which names the membership of ${at.ROVER} in ${at.S_DOG}`), `ROVER's words; got ${String(r.error).slice(0, 400)}`);
  const f = refused(a, 'op8-fido', 409, 'firmware-membership');
  assert(String(f.error).includes(`which makes ${at.FIDO} an element of ${at.H_DOG}`), `FIDO's words; got ${String(f.error).slice(0, 400)}`);
  assert(linked(a.state(), at.MY_DOGS, 'HAS_ELEMENT', at.FIDO), 'MY_DOGS still holds FIDO');
  const l = refused(a, 'op8-lassie', 409, 'firmware-membership');
  assert(String(l.error).includes(`which names the membership of ${at.LASSIE} in ${at.HERDING}`), `LASSIE's words; got ${String(l.error).slice(0, 400)}`);
});

test('OP9 [AC3; Decision 3]: add-to-concept keeps the section beside a node the list names; in the json tag of the owner\'s', async () => {
  const b = await opsB();
  const { state: seed, at } = await fw();
  for (const id of ['op9-rover', 'op9-lassie', 'op9-ball']) ok(b, id);
  const st = b.state();
  const own = (uuid) => { const v = nodeAt(st, uuid).props.tapestryOwnSections; return typeof v === 'string' ? JSON.parse(v) : v || {}; };
  assert(own(at.ROVER).toy, `toy's section is in ROVER's tapestryOwnSections; got ${show(own(at.ROVER))}`);
  assert(jsonTagOf(st, at.ROVER) === jsonTagOf(seed, at.ROVER), "ROVER's json tag is the seed's");
  assert(own(at.LASSIE).toy, `toy's section is beside LASSIE; got ${show(own(at.LASSIE))}`);
  assert(JSON.parse(jsonTagOf(st, at.BALL)).dog, `dog's section is in BALL's json tag; got ${jsonTagOf(st, at.BALL)}`);
});

test('OP10 [AC3]: update-concept and delete-concept refuse firmware-concept for dog; toy is the owner\'s', async () => {
  const a = await opsA();
  refused(a, 'op10-dog', 409, 'firmware-concept');
  ok(a, 'op10-toy');
  refused(a, 'op10-delete', 409, 'firmware-concept');
});

test('OP11 [AC3]: describe-concept and describe-node mark what the list names firmware\'s', async () => {
  const b = await opsB();
  const dog = ok(b, 'op11-dog');
  const toy = ok(b, 'op11-toy');
  expect([dog.firmware, toy.firmware], [true, false], 'describe-concept firmware of dog and toy');
  expect([ok(b, 'op11-rover').node.firmware, ok(b, 'op11-rex').node.firmware], [true, false], 'describe-node firmware of ROVER and REX');
});

// ── the window ──
let GT = null;
async function gt() {
  if (GT) return GT;
  const { state, keys: k } = await noList();
  GT = H.opsRun({
    state, firmwareList: false, label: 'firmware-list-gt-',
    requests: [
      post('gt-update', 'update-node', { node: k.REX, name: 'Rexy' }),
      post('gt-delete', 'delete-node', { node: k.REX }),
      post('gt-create', 'create-concept', { name: 'widget' }),
      post('gt-link', 'link-set', { parent: k.S_TOY, set: k.PLUSH }),
      post('gt-unlink', 'unlink-set', { parent: k.S_DOG, set: k.GUARD }),
      post('gt-add', 'add-to-concept', { node: k.BALL, concept: k.H_DOG }),
      post('gt-batch', 'batch', { steps: [{ op: 'update-node', inputs: { node: k.REX, name: 'Rexy' } }] }),
      { id: 'gt-repair', method: 'POST', url: '/api/tapestry/rules/repair', caller: 'owner', body: {} },
      get('gt2-describe', 'describe-concept', { concept: k.H_TOY }),
      get('gt2-elements', 'list-elements', { concept: k.H_TOY }),
      { id: 'gt2-check', method: 'GET', url: '/api/tapestry/rules/check?scope=graph', caller: 'owner' },
      { id: 'gt6-import', method: 'POST', url: '/api/tapestry/import/nostr', caller: 'owner', body: {} },
      { id: 'gt6-status', method: 'GET', url: '/api/tapestry/lifecycle/status', caller: 'owner' },
    ],
    cli: [{ id: 'gt-cli', argv: ['graph', 'update-node', '--node', k.REX, '--name', 'Rexy'] }],
  });
  return GT;
}

test('GT1 [AC6; Decision 6]: every graph or rules write answers 409 firmware-unlisted before it runs; nothing changes', async () => {
  const a = await gt();
  const { state: seed } = await noList();
  for (const id of ['gt-update', 'gt-delete', 'gt-create', 'gt-link', 'gt-unlink', 'gt-add', 'gt-batch', 'gt-repair']) {
    const b = refused(a, id, 409, 'firmware-unlisted');
    assert(b.error === G_ERR, `${id}'s error is exactly G_ERR; got ${show(b.error)}`);
  }
  const st = a.state();
  const strip = (s) => ({ nodes: s.nodes, rels: s.rels });
  assert(same(strip(st), strip(seed)), 'the state equals the seed');
  assert(!st.nodes.some((n) => n.labels.includes('GraphChange')), 'no change entry');
  assert(!(st.log || []).some((e) => e.call === 'begin'), `no transaction began; got ${show((st.log || []).filter((e) => e.call === 'begin').length)}`);
  const c = a.cmd('gt-cli');
  assert(c.code !== 0 && /firmware-unlisted/.test(c.stdout + c.stderr) && (c.stdout + c.stderr).includes('installed-firmware-list'), `the command answers the refusal; got ${c.code} ${(c.stdout + c.stderr).slice(0, 400)}`);
});

test('GT2 [AC5, AC6; Decision 5]: reads answer, with firmware\'s marks on the owner\'s own', async () => {
  const a = await gt();
  const { keys: k } = await noList();
  const d = ok(a, 'gt2-describe');
  expect(d.firmware, true, 'toy: firmware');
  const el = ok(a, 'gt2-elements');
  assert(JSON.stringify(el).includes(k.BALL), `list-elements of toy holds BALL; got ${show(el).slice(0, 300)}`);
  ok(a, 'gt2-check');
});

test('GT3 [AC6]: over an empty graph create-concept answers not-installed, never firmware-unlisted; over a list REX is renamed', async () => {
  const a = H.opsRun({ state: H.empty(), label: 'firmware-list-gt3-', requests: [post('gt3-create', 'create-concept', { name: 'widget' })] });
  refused(a, 'gt3-create', 409, 'not-installed');
  ok(await opsA(), 'op1-rex');
});

test('GT4 [AC6; Decision 6]: the list route: exactly the graph and rules writes list firmware-unlisted, 409', async () => {
  const a = await opsA();
  const ops = a.req('list').body.data.operations || a.req('list').body.data;
  assert(Array.isArray(ops) && ops.length > 20, `the list holds the operations; got ${show(ops).slice(0, 200)}`);
  for (const o of ops) {
    const want = o.kind === 'write' && (o.group === 'graph' || o.group === 'rules');
    const has = (o.refusals || []).filter((r) => r.code === 'firmware-unlisted');
    assert(want ? has.length === 1 && has[0].status === 409 : has.length === 0, `${o.group} ${o.name} ${want ? 'lists' : "doesn't list"} firmware-unlisted 409; got ${show(has)}`);
  }
  const { BUILT_IN_REFUSALS } = require(path.join(ROOT, 'src/operations/declaration.js'));
  assert(BUILT_IN_REFUSALS.filter((r) => r.code === 'firmware-unlisted').length === 1, 'BUILT_IN_REFUSALS holds firmware-unlisted once');
});

test('GT5 [AC6; Decision 6]: with the load failed (unread) a write isn\'t refused firmware-unlisted; REX is firmware\'s and unchanged', async () => {
  const { state, keys: k, at } = await noList();
  const a = H.opsRun({
    state, firmwareList: false, label: 'firmware-list-gt5-', graphFailures: { failReads: { times: 1 } },
    requests: [post('gt5', 'update-node', { node: k.REX, name: 'Rexy' })], firmwareLoad: 'through-graph',
  });
  refused(a, 'gt5', 409, 'firmware-node');
  assert(nodeAt(a.state(), at.REX).props.name === nodeAt(state, at.REX).props.name, 'REX is unchanged');
});

test('GT6 [AC6]: import nostr and the lifecycle group aren\'t refused', async () => {
  const a = await gt();
  refused(a, 'gt6-import', 400, 'no-source');
  ok(a, 'gt6-status');
});

test('GT7 [AC6]: src/operations/write.js doesn\'t hold firmware-unlisted', () => {
  assert(!fs.readFileSync(path.join(ROOT, 'src/operations/write.js'), 'utf8').includes('firmware-unlisted'), 'write.js holds no firmware-unlisted');
  // No merge-base diff: a later story (100) changes write.js, and that story's own tests hold the write path.
});

// ── the harness default ──
test('HD1 [Decision 11]: with no firmwareList, a state with a kernel header gains a list naming its headers and supersets; a write answers as before', () => {
  const g = S.seedGraph();
  const a = H.opsRun({ state: g.state, keepFirmwareList: true, label: 'firmware-list-hd1-', requests: [post('hd1', 'create-concept', { name: 'widget' })] });
  const st = a.state();
  const list = nodeAt(st, LIST);
  assert(list, `the state holds a node at ${LIST}`);
  const json = JSON.parse(jsonTagOf(st, LIST));
  const named = json.graph.nodes.map((n) => n.slug);
  assert(named.includes(S.HANDLE) && named.includes(`39999:${TA}:relationship-type-superset`), `the list names the relationship-type header and superset; got ${show(named)}`);
  refused(a, 'hd1', 409, 'not-installed');
});

test('HD2 [Decision 11]: firmwareList false leaves the state with no list, and a graph write answers firmware-unlisted', () => {
  const g = S.seedGraph();
  const a = H.opsRun({ state: g.state, firmwareList: false, label: 'firmware-list-hd2-', requests: [post('hd2', 'create-concept', { name: 'widget' })] });
  assert(!nodeAt(a.state(), LIST), 'no node at the list\'s address');
  refused(a, 'hd2', 409, 'firmware-unlisted');
});

test('HD3 [Decision 11]: firmwareList as an object is that list; a state with no kernel header gains nothing', () => {
  const g = S.seedGraph();
  const X = `39999:${TA}:node-a`;
  const a = H.opsRun({ state: g.state, firmwareList: { version: '9.9.9', nodes: [X] }, keepFirmwareList: true, label: 'firmware-list-hd3-', requests: [get('hd3', 'describe-node', { node: g.keys.A })] });
  const json = JSON.parse(jsonTagOf(a.state(), LIST));
  expect(json.installedFirmware.version, '9.9.9', "the list's version");
  const d = ok(a, 'hd3');
  assert(d.node.firmware === true, `describe-node of X marks it firmware's; got ${show(d.node.firmware)}`);
  const bare = S.seedGraph({ noConcept: true });
  const b = H.opsRun({ state: bare.state, keepFirmwareList: true, label: 'firmware-list-hd3b-', requests: [] });
  assert(!nodeAt(b.state(), LIST), 'a state with no kernel header gains no list');
});

// Review round 1, finding 13: the default list's departures, each pinned.
const rtElements = (st) => {
  const byEid = new Map(st.nodes.map((n) => [n.eid, n]));
  const sup = nodeAt(st, `39999:${TA}:relationship-type-superset`);
  const out = [];
  const seen = new Set();
  const walk = (n) => {
    if (!n || seen.has(n.eid)) return;
    seen.add(n.eid);
    for (const r of st.rels.filter((x) => x.from === n.eid)) {
      const to = byEid.get(r.to);
      if (r.type === 'IS_A_SUPERSET_OF') walk(to);
      if (r.type === 'HAS_ELEMENT' && to && to.props.pubkey === TA && typeof to.props.uuid === 'string') out.push(to.props.uuid);
    }
  };
  walk(sup);
  return out;
};
const plain = (st) => ({ n: st.nodes, r: st.rels });

test('HD4 [Decision 11; review finding 13]: the default list names the relationship types\' elements, and is taken back after a run that left it as added: the state then equals the seed', async () => {
  const { state, keys: k } = await noList();
  const elements = rtElements(state);
  assert(elements.length === 14, `the seed holds the fourteen relationship-type elements under the assistant; got ${elements.length}`);
  const kept = H.opsRun({ state, keepFirmwareList: true, label: 'firmware-list-hd4k-', requests: [get('hd4k', 'describe-node', { node: k.ROVER })] });
  const named = JSON.parse(jsonTagOf(kept.state(), LIST)).graph.nodes.map((n) => n.slug);
  const missing = elements.filter((e) => !named.includes(e));
  assert(!missing.length, `the default list names each relationship-type element; it lacks ${show(missing)}`);
  const a = H.opsRun({ state, label: 'firmware-list-hd4-', requests: [get('hd4', 'describe-node', { node: k.ROVER })] });
  ok(a, 'hd4');
  assert(!nodeAt(a.state(), LIST), 'the list is taken back after the run');
  assert(same(plain(a.state()), plain(state)), 'the state after equals the seed');
});

test('HD5 [Decision 11; review finding 13]: firmwareList false adds no list at any point, kept or not', () => {
  const g = S.seedGraph();
  const a = H.opsRun({ state: g.state, firmwareList: false, keepFirmwareList: true, label: 'firmware-list-hd5-', requests: [get('hd5', 'describe-node', { node: g.keys.A })] });
  assert(!nodeAt(a.state(), LIST), 'no node at the list\'s address');
  const d = ok(a, 'hd5');
  assert(d.node.firmware === true, `with no list, a node under the assistant is taken for firmware's; got ${show(d.node.firmware)}`);
});

test('HD6 [Decision 11; review finding 13]: a list an operation changed is kept after the run', () => {
  const F = require('../../helpers/seedFirmwareFixtures');
  return F.todayState().then((state) => {
    const a = H.opsRun({ state, firmwareFolder: F.copyFirmware(), label: 'firmware-list-hd6-', requests: [{ id: 'hd6', method: 'POST', url: '/api/tapestry/lifecycle/seed-firmware', caller: 'owner', body: {} }] });
    ok(a, 'hd6');
    const list = nodeAt(a.state(), LIST);
    assert(list, 'the list seed-firmware wrote over the default one is still there after the run');
    const json = JSON.parse(jsonTagOf(a.state(), LIST));
    assert(json.installedFirmware && json.installedFirmware.version === '1.0.0' && json.graph.nodes.length > 100, `it is seed-firmware's list for 1.0.0; got ${show(json.installedFirmware)} naming ${json.graph.nodes.length}`);
  });
});

test('HD7 [Decision 11; review finding 13]: the external CLI suites\' server gives a state with a kernel header a list, and none with firmwareList false', async () => {
  const { spawn } = require('child_process');
  const CG = require('../../helpers/graphFake');
  const one = async (firmwareList) => {
    const dir = S.tmp('firmware-list-hd7-');
    const stateFile = path.join(dir, 'graph.json');
    CG.writeState(stateFile, { ...JSON.parse(JSON.stringify(S.seedGraph().state)), log: [], failures: {} });
    const specFile = path.join(dir, 'spec.json');
    const recordFile = path.join(dir, 'requests.jsonl');
    fs.writeFileSync(recordFile, '');
    fs.writeFileSync(specFile, JSON.stringify({ root: ROOT, catalogDir: path.join(ROOT, 'src/operations/catalog'), recordFile, graphFakeState: stateFile, ...(firmwareList === undefined ? {} : { firmwareList }) }));
    const proc = spawn(process.execPath, [path.join(ROOT, 'test/helpers/externalCliServer.js'), specFile], { cwd: ROOT, env: S.childEnv(dir), stdio: ['ignore', 'pipe', 'pipe'] });
    try {
      await new Promise((resolve, reject) => {
        let out = '';
        let err = '';
        const timer = setTimeout(() => reject(new Error(`the server didn't start within 30 s: ${err.slice(-400)}`)), 30000);
        proc.stdout.on('data', (d) => { out += d; if (out.includes('externalCliServer-ready ')) { clearTimeout(timer); resolve(); } });
        proc.stderr.on('data', (d) => { err += d; });
        proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`the server exited ${code}: ${err.slice(-600)}`)); });
      });
    } finally { proc.kill(); }
    return CG.readState(stateFile);
  };
  assert(nodeAt(await one(), LIST), 'with no firmwareList, the state gains the list');
  assert(!nodeAt(await one(false), LIST), 'with firmwareList false, it gains none');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
