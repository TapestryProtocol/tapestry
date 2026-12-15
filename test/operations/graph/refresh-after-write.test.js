'use strict';
/**
 * The stored Tapestry JSON brought in line after a word's write — update-node, create-element and add-to-concept each
 * declare an afterCommit that calls refreshFromGraph. Its own suite, found and run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/10-edit-a-word.md (AC4 "Saved, and shown at once"; AC7's
 *          name-in-use; Open questions, the owner's widening: "a word made through the new-element form
 *          (create-element) or added to a concept (add-to-concept) also has its stored Tapestry JSON brought in line right
 *          after the write ... Tested like the edit's refresh")
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0010-edit-a-word.md (Decision 1 and its table, owner
 *          decisions 1 and 5; Decision 8, name-in-use's concepts)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/10-edit-a-word.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/graphFake.js, seeded by test/helpers/updateNodeGraph.js,
 * createElementGraph.js and membershipGraph.js. refreshFromGraph is the harness's stand-in
 * (test/helpers/refreshFromGraphStub.js), told what to answer for each key and given the run's state file, so each call
 * records the node's json tag as the committed graph held it when the refresh ran. What refreshFromGraph itself does is
 * test/operations/graph/refresh-from-graph.test.js's.
 *
 *   RW1  update-node: an updated call refreshes the node once, after its commit (the refresh sees the saved JSON), and
 *        answers cacheOutOfDate false with the note "Its stored Tapestry JSON was built again from the graph." and no
 *        "cache rebuild"; a node the derive step had cached too
 *   RW2  update-node: a refresh that answers kept or failed gives cacheOutOfDate true, and the note says why the stored
 *        copy was left as it was, never "cache rebuild"
 *   RW3  update-node: none (no deriver for its labels) gives apply's own value: true for a cached node, false otherwise
 *   RW4  update-node: unchanged refreshes too; a refusal (unknown-node, invalid-fields, name-in-use) never does
 *   RW5  update-node: a refresh that throws still answers the saved change, 200 updated, the graph holding it
 *   RW6  update-node: the command gets the same refresh and the same answer (owner decision 1: every caller)
 *   RW7  update-node: name-in-use carries concepts, the tapestryKey of the concept where the name is in use; its input,
 *        status and code are as before
 *   RW8  update-node's declaration: its description and cacheOutOfDate's say the stored copy is built again from the graph
 *        after the write, and what cacheOutOfDate now means; neither promises a cache rebuild to come
 *   RW9  create-element: a created element is refreshed once, after the commit that made it; a refusal never is; a refresh
 *        that throws still answers created
 *   RW10 add-to-concept: an added node is refreshed once, after its commit; refreshed gives cacheOutOfDate false, kept
 *        true; a refusal never is
 *
 * EXPECTED at Test Design: every test fails at the first refresh that never ran (no write declares afterCommit yet), but
 * RW5, which passes today (update-node answers its saved change whatever the refresh does), RW7 at name-in-use with no
 * concepts, and RW8 at "until cache rebuild (to come)" in the declaration.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const E = require('../../helpers/createElementGraph');
const M = require('../../helpers/membershipGraph');
const U = require('../../helpers/updateNodeGraph');
const { addSeedList } = require('../../helpers/firmwareListSeed');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: a word\'s stored Tapestry JSON brought in line after update-node, create-element and add-to-concept');

const UPDATE = '/api/tapestry/graph/update-node';
const CREATE = '/api/tapestry/graph/create-element';
const ADD = '/api/tapestry/graph/add-to-concept';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/update-node.js');
const NOBODY = '00000000-0000-4000-8000-0000000000ee';
const ADR = 'ADR tapestry-explorer-change/0010';
const BUILT = 'Its stored Tapestry JSON was built again from the graph.';

const post = (id, url, body, caller = 'owner') => ({ id, method: 'POST', url, caller, body });
const refreshes = (r) => ((r.data && r.data.runs && r.data.runs.refreshFromGraph) || []);
const callsFor = (r, key) => refreshes(r).filter((c) => c.key === key);

/** A harness run over `file`, the stand-in told `stub` and given the state file. */
function runOn(file, requests, { cli = [], stub = {}, firmwareList, env } = {}) {
  const dir = path.dirname(file);
  const r = S.runHarness({
    refreshStub: { ...stub, stateFile: file },
    ...(firmwareList !== undefined ? { firmwareList } : {}),
    scenarios: [{ graphFake: { stateFile: file }, requests, cli }],
  }, { dir, env: env || S.childEnv(dir, { firmwareFolder: 'empty' }) });
  return { r, a: S.answered(r) };
}
async function updateSeed() {
  const seed = await U.seedUpdateNode();
  addSeedList(seed.state, { nodes: [`39998:${TA}:dog`, seed.uuids.firmwareRover] });
  return { file: seed.file(tmp('refresh-after-write-')), k: seed.keys };
}

// ── update-node ──
let UN = null;
function updates() {
  if (UN) return UN;
  UN = (async () => {
    const { file, k } = await updateSeed();
    const { r, a } = runOn(file, [
      post('rw1-rover', UPDATE, { node: k.rover, fields: { description: 'a beagle, saved and refreshed' } }),
      post('rw1-stamped', UPDATE, { node: k.stamped, fields: { description: 'changed after its cache was made' } }),
      post('rw2-kept', UPDATE, { node: k.lucky, fields: { description: 'saved, its stored copy kept' } }),
      post('rw2-failed', UPDATE, { node: k.oddSlug, fields: { slug: 'odd-one', description: 'saved, its refresh failed' } }),
      post('rw3-none', UPDATE, { node: k.ghosty, fields: { description: 'saved, no deriver' } }),
      post('rw4-unchanged', UPDATE, { node: k.rover, fields: { description: 'a beagle, saved and refreshed' } }),
      post('rw4-unknown', UPDATE, { node: NOBODY, fields: { description: 'nobody' } }),
      post('rw4-invalid', UPDATE, { node: k.gizmo, fields: { size: 'not a size' } }),
      post('rw7-niu', UPDATE, { node: k.handy, name: 'Lucky' }),
    ], {
      stub: { byKey: { [k.lucky]: 'kept', [k.oddSlug]: 'failed', [k.ghosty]: 'none' } },
      cli: [{ id: 'rw6-cli', argv: ['graph', 'update-node', '--node', k.patch, '--fields', '{"description":"from the command"}'] }],
    });
    // RW3's cached node with none, in a run of its own.
    const second = await updateSeed();
    const none = runOn(second.file, [post('rw3-stamped', UPDATE, { node: second.k.stamped, fields: { description: 'cached, no deriver' } })], { stub: { outcome: 'none' } });
    // RW5: a refresh that throws.
    const third = await updateSeed();
    const throws = runOn(third.file, [post('rw5', UPDATE, { node: third.k.rover, fields: { description: 'saved though the refresh threw' } })], { stub: { throws: true } });
    return { file, k, r, a, none, throws, third };
  })();
  return UN;
}
const data = (a, id, what) => {
  const x = a.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${what}: ${id} answers 200; got ${x.status} ${show(x.body).slice(0, 400)}`);
  return x.body.data;
};

test('RW1: an updated call refreshes the node once, after its commit, and answers cacheOutOfDate false with the note', async () => {
  const { r, a, k } = await updates();
  const d = data(a, 'rw1-rover', 'RW1');
  assert(d.outcome === 'updated', `RW1: rover's change is updated; got ${show(d).slice(0, 300)}`);
  const calls = callsFor(r, k.rover);
  assert(calls.length >= 1, `RW1 (${ADR} Decision 1): update-node's afterCommit calls refreshFromGraph(node) after the commit; no call for rover (all calls: ${show(refreshes(r).map((c) => c.key))})`);
  assert((calls[0].json || []).some((j) => String(j).includes('a beagle, saved and refreshed')),
    `RW1: when the refresh runs, the committed graph already holds the saved JSON ("it runs once, after the commit that succeeded"); the json tag then read ${show(calls[0].json)}`);
  assert(d.cacheOutOfDate === false, `RW1 (Decision 1's table, refreshed): cacheOutOfDate is false; got ${show(d.cacheOutOfDate)}`);
  assert(String(d.note).includes(BUILT) && !/cache rebuild/.test(String(d.note)), `RW1: the note says "${BUILT}", and "until cache rebuild (to come)" goes; got ${show(d.note)}`);
  const st = data(a, 'rw1-stamped', 'RW1');
  assert(st.outcome === 'updated' && st.cacheOutOfDate === false && String(st.note).includes(BUILT), `RW1: a node the derive step had cached is in line too; got ${show({ c: st.cacheOutOfDate, note: st.note })}`);
  assert(callsFor(r, k.stamped).length === 1, `RW1: one refresh for stamped; got ${callsFor(r, k.stamped).length}`);
});

test('RW2: kept or failed gives cacheOutOfDate true, with a note saying why the stored copy was left as it was', async () => {
  const { r, a, k } = await updates();
  for (const [id, key, outcome] of [['rw2-kept', k.lucky, 'kept'], ['rw2-failed', k.oddSlug, 'failed']]) {
    const d = data(a, id, 'RW2');
    assert(callsFor(r, key).length === 1, `RW2 (${outcome}): the path under test ran: one refresh for the node; got ${callsFor(r, key).length}`);
    assert(d.outcome === 'updated' && d.cacheOutOfDate === true, `RW2 (${ADR} Decision 1's table, ${outcome}): cacheOutOfDate is true; got ${show({ outcome: d.outcome, c: d.cacheOutOfDate })}`);
    const note = String(d.note);
    assert(/Tapestry JSON/.test(note) && !note.includes(BUILT) && !/cache rebuild/.test(note),
      `RW2 (${outcome}): the note has a sentence on why the stored Tapestry JSON was left as it was, neither "${BUILT}" nor a cache rebuild to come; got ${show(note)}`);
  }
});

test('RW3: none (no deriver for its labels) gives apply\'s own cacheOutOfDate', async () => {
  const { r, a, k, none } = await updates();
  const d = data(a, 'rw3-none', 'RW3');
  assert(callsFor(r, k.ghosty).length === 1, `RW3: the path under test ran: one refresh for ghosty, answered none; got ${callsFor(r, k.ghosty).length}`);
  assert(d.cacheOutOfDate === false && !String(d.note).includes(BUILT), `RW3 (${ADR} Decision 1's table, none): a node never cached keeps apply's false, and the note says nothing of a build; got ${show({ c: d.cacheOutOfDate, note: d.note })}`);
  const s = data(none.a, 'rw3-stamped', 'RW3');
  assert(refreshes(none.r).length === 1, `RW3: the cached node's refresh ran, answered none; got ${show(refreshes(none.r))}`);
  assert(s.cacheOutOfDate === true, `RW3: a node the derive step had cached keeps apply's true when no deriver takes it; got ${show(s.cacheOutOfDate)}`);
});

test('RW4: unchanged refreshes too; a refusal never does', async () => {
  const { r, a, k } = await updates();
  const d = data(a, 'rw4-unchanged', 'RW4');
  assert(d.outcome === 'unchanged', `RW4: the same change again is unchanged; got ${show(d.outcome)}`);
  assert(callsFor(r, k.rover).length === 2, `RW4 (${ADR} Decision 1: "It runs on updated and on unchanged, never on a refusal"): rover is refreshed after its update and again after the unchanged call; got ${callsFor(r, k.rover).length} call(s)`);
  assert(d.cacheOutOfDate === false, `RW4: unchanged and refreshed: cacheOutOfDate false; got ${show(d.cacheOutOfDate)}`);
  // invalid-fields is 400, as the rule element-fits-schema declares it and update-node's UN20 pins it.
  const refusedKeys = [[NOBODY, 'rw4-unknown', 404, 'unknown-node'], [k.gizmo, 'rw4-invalid', 400, 'invalid-fields'], [k.handy, 'rw7-niu', 409, 'name-in-use']];
  for (const [key, id, status, code] of refusedKeys) {
    const x = a.req(id);
    assert(x.status === status && x.body.code === code, `RW4: ${id} is refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 300)}`);
    assert(callsFor(r, key).length === 0, `RW4: no refresh for ${id}, which saved nothing; got ${show(callsFor(r, key))}`);
  }
});

test('RW5: a refresh that throws still answers the saved change, and the graph holds it', async () => {
  const { throws, third } = await updates();
  const d = data(throws.a, 'rw5', 'RW5');
  assert(d.outcome === 'updated', `RW5 (${ADR} Decision 1: "A saved change is never answered as a failure"): 200 updated; got ${show(d).slice(0, 300)}`);
  const g = S.readState(third.file);
  const j = C.json(g, third.k.rover);
  assert(j && j.beagle && j.beagle.description === 'saved though the refresh threw', `RW5: the graph holds the change; got ${show(j && j.beagle)}`);
});

test('RW6: the command gets the same refresh and the same answer', async () => {
  const { r, a, k } = await updates();
  const c = a.cmd('rw6-cli');
  assert(c.code === 0, `RW6: the command answers with exit 0; got ${c.code} ${c.stdout.slice(0, 300)} ${c.stderr.slice(0, 300)}`);
  const body = JSON.parse(c.stdout);
  assert(callsFor(r, k.patch).length === 1, `RW6 (${ADR}, owner decision 1: "the refresh runs for every update-node caller (command line and agents too)"): one refresh for the command's node; got ${callsFor(r, k.patch).length}`);
  assert(body.data && body.data.cacheOutOfDate === false && String(body.data.note).includes(BUILT), `RW6: the command's answer says the stored copy was built again; got ${show(body.data && { c: body.data.cacheOutOfDate, note: body.data.note })}`);
});

test('RW7: name-in-use carries concepts: the tapestryKey of the concept where the name is in use', async () => {
  const { a, k } = await updates();
  const x = a.req('rw7-niu');
  assert(x.status === 409 && x.body.code === 'name-in-use' && x.body.input === 'name', `RW7: handy renamed Lucky is refused 409 name-in-use, input name, as before; got ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(Array.isArray(x.body.concepts) && x.body.concepts.length === 1 && x.body.concepts[0] === k.beagle,
    `RW7 (${ADR} Decision 8: "update-node's name-in-use throw adds concepts: [c], the tapestryKey of the concept where the name is in use"): concepts is [beagle's key ${k.beagle}]; got ${show(x.body.concepts)}`);
});

test('RW8: update-node\'s declaration says the stored copy is built again from the graph after the write, with no cache rebuild to come', () => {
  delete require.cache[require.resolve(DECL)];
  const decl = require(DECL);
  const description = Array.isArray(decl.description) ? decl.description.join(' ') : String(decl.description || '');
  const schema = decl.result && decl.result.schema && decl.result.schema.properties && decl.result.schema.properties.cacheOutOfDate;
  const cache = String(schema && schema.description);
  assert(/again from the graph/.test(description) && !/cache rebuild/.test(description), `RW8 (${ADR} Decision 1: "after the write the derive step builds the node's stored Tapestry JSON again from the graph"): update-node's description says so, with no cache rebuild to come; got ${show(description.match(/.{0,80}(again from the graph|cache rebuild|cached copy).{0,80}/) || description.slice(0, 200))}`);
  assert(/may still differ/.test(cache) && !/cache rebuild/.test(cache), `RW8: cacheOutOfDate's description is "whether the node's stored copy may still differ from it after this call"; got ${show(cache)}`);
  assert(typeof decl.afterCommit === 'function', `RW8: update-node declares afterCommit (${ADR} Decision 1); got ${typeof decl.afterCommit}`);
});

// ── create-element ──
let CE = null;
function creates() {
  if (CE) return CE;
  CE = (async () => {
    const seed = await E.seedCreateElement();
    const file = seed.file(tmp('refresh-after-create-'));
    const k = seed.keys;
    const one = runOn(file, [
      post('rw9-made', CREATE, { concept: k.beagle, name: 'Freshly Made', fields: { description: 'made, then built' } }),
      post('rw9-refused', CREATE, { concept: NOBODY, name: 'Nowhere', fields: { description: 'no such concept' } }),
    ]);
    const seed2 = await E.seedCreateElement();
    const file2 = seed2.file(tmp('refresh-after-create-throws-'));
    const two = runOn(file2, [post('rw9-throws', CREATE, { concept: seed2.keys.beagle, name: 'Made Anyway', fields: { description: 'its refresh threw' } })], { stub: { throws: true } });
    return { k, one, two };
  })();
  return CE;
}

test('RW9: create-element refreshes the element it made, once, after its commit; a refusal never; a throw still answers created', async () => {
  const { one, two } = await creates();
  const d = data(one.a, 'rw9-made', 'RW9');
  assert(d.outcome === 'created' && d.element && typeof d.element.tapestryKey === 'string', `RW9: the element is created; got ${show(d).slice(0, 300)}`);
  const calls = callsFor(one.r, d.element.tapestryKey);
  assert(calls.length === 1, `RW9 (${ADR}, owner decision 5: "create-element and add-to-concept declare the same after-commit refresh"): one refresh for the new element; got ${calls.length} (all: ${show(refreshes(one.r).map((c) => c.key))})`);
  assert((calls[0].json || []).some((j) => String(j).includes('made, then built')), `RW9: the refresh ran after the commit: the committed graph already held the new element's JSON; got ${show(calls[0].json)}`);
  const x = one.a.req('rw9-refused');
  assert(x.status >= 400 && refreshes(one.r).length === 1, `RW9: the refused call (${x.status} ${x.body && x.body.code}) refreshed nothing; all calls: ${show(refreshes(one.r).map((c) => c.key))}`);
  const t = data(two.a, 'rw9-throws', 'RW9');
  assert(t.outcome === 'created', `RW9: a refresh that throws still answers created; got ${show(t.outcome)}`);
  assert(refreshes(two.r).length === 1, `RW9: the path under test ran: the throwing refresh was called once; got ${show(refreshes(two.r))}`);
});

// ── add-to-concept ──
let AC = null;
function adds() {
  if (AC) return AC;
  AC = (async () => {
    const seed = await M.seedMemberships();
    const file = seed.file(tmp('refresh-after-add-'));
    const k = seed.keys;
    const firmwareList = M.firmwareListOf(S.readState(file));
    const r = runOn(file, [
      post('rw10-added', ADD, { node: k.whiskers, concept: k.beagle, fields: { description: 'a cat among the beagles' } }),
      post('rw10-kept', ADD, { node: k.ghosty, concept: k.pet, fields: { description: 'a ghost of a pet' } }),
      post('rw10-refused', ADD, { node: NOBODY, concept: k.beagle, fields: { description: 'nobody' } }),
    ], { stub: { byKey: { [k.ghosty]: 'kept' } }, firmwareList, env: S.childEnv(path.dirname(file)) });
    return { k, ...r };
  })();
  return AC;
}

test('RW10: add-to-concept refreshes the node it added, once, after its commit; refreshed is in line, kept is not; a refusal never', async () => {
  const { r, a, k } = await adds();
  const d = data(a, 'rw10-added', 'RW10');
  assert(d.outcome === 'added', `RW10: whiskers is added to beagle; got ${show(d).slice(0, 300)}`);
  const calls = callsFor(r, k.whiskers);
  assert(calls.length === 1, `RW10 (${ADR}, owner decision 5): one refresh for the added node; got ${calls.length} (all: ${show(refreshes(r).map((c) => c.key))})`);
  assert((calls[0].json || []).some((j) => String(j).includes('a cat among the beagles')), `RW10: the refresh ran after the commit: the committed graph held the beagle section; got ${show(calls[0].json)}`);
  assert(d.cacheOutOfDate === false, `RW10 ("the same after-commit refresh", Decision 1's table): refreshed gives cacheOutOfDate false; got ${show(d.cacheOutOfDate)}`);
  const kept = data(a, 'rw10-kept', 'RW10');
  assert(kept.outcome === 'added' && callsFor(r, k.ghosty).length === 1 && kept.cacheOutOfDate === true, `RW10: kept gives cacheOutOfDate true; got ${show({ outcome: kept.outcome, calls: callsFor(r, k.ghosty).length, c: kept.cacheOutOfDate })}`);
  const x = a.req('rw10-refused');
  assert(x.status >= 400 && callsFor(r, NOBODY).length === 0, `RW10: the refused call (${x.status} ${x.body && x.body.code}) refreshed nothing; got ${show(callsFor(r, NOBODY))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
void fs;
