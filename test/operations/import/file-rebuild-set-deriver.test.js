'use strict';
/**
 * The set's deriver honours fromGraph, so a rebuild from the graph reaches sets too (story firmware-from-file #4: a newer
 * import changes sets, and update-node never does). Run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.md (AC1, for sets)
 *   ADR:   engineering-team/decisions/firmware-from-file/0003-newer-import-refreshes-stored-json.md (Decision 3, which
 *          amends ADR tapestry-explorer-change/0020 Decision 2)
 *   Plan:  engineering-team/stories/firmware-from-file/4-newer-import-refreshes-stored-json.test-plan.md
 *
 * Stack-free: test/helpers/refreshFromGraphChild.js runs the real derive step (src/lib/tapestry-derive.js and the
 * derivers) over world A's extended "Widgets and Gadgets" graph (test/helpers/fileImportFixtures.js; generic made-up
 * data), every statement run by the Cypher engine, against an in-memory store. Blue Widgets, a set, holds in its json tag
 * a description and a word type of its own; its stored entry, built before, holds neither.
 *
 *   SD1  without fromGraph the set's deriver still builds on the stored entry, as before (Decision 3 adds the flag and
 *        changes no other derive pass)
 *   SD2  deriveNode(set, { fromGraph: true }) builds from the json tag: its set section's description and its own word
 *        type are the graph's, the stale ones gone
 *   SD3  refreshFromGraph on a set whose entry the derive step wrote: refreshed, stamped derive:Set, its set section the
 *        json tag's and its elements the graph's
 *
 * EXPECTED at Test Design: SD2 and SD3 fail (set.js reads the stored entry whatever the flag); SD1 passes today, as a
 * guard that the default doesn't change (it also checks the derive ran and wrote, so it isn't vacuous).
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const I = require('../../helpers/fileImportFixtures');
const E = require('../../helpers/cypherEngine');

const { ROOT, assert, tmp } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: the set\'s deriver builds from the graph with fromGraph (a newer import\'s sets)');

const CHILD = path.join(ROOT, 'test/helpers/refreshFromGraphChild.js');
const FROM_GRAPH = 'widgets painted blue, as the graph now holds them';
const STALE = 'the stale description, from the entry built before';
const OWN_TYPE = 'paintedSet';

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const ext = await I.extended();
    const s = I.copy(ext.state);
    const k = ext.keys;
    const [tag] = E.run(s, "MATCH (n:TapestryNode {tapestryKey: $k})-[:HAS_TAG]->(t) WHERE t.type = 'json' RETURN t.uuid AS uuid, t.value AS value", { k: k.blueWidgets }).rows;
    if (!tag) throw new Error('the set-deriver suite\'s setup: Blue Widgets has no json tag');
    const json = JSON.parse(tag.value);
    json.set = { ...(json.set || {}), description: FROM_GRAPH };
    json.word = { ...(json.word || {}), wordTypes: ['word', 'set', OWN_TYPE] };
    E.run(s, 'MATCH (t {uuid: $u}) SET t.value = $v RETURN t.uuid AS u', { u: tag.uuid, v: JSON.stringify(json) });
    const staleData = { word: { ...json.word, wordTypes: ['word', 'set'] }, set: { ...json.set, description: STALE }, graphContext: { derivedAt: 1700000000, elements: { direct: [], indirect: [] } } };
    const entries = { [k.blueWidgets]: { updatedAt: 1700000000, rebuiltFrom: 'derive:Set', data: staleData } };
    const dir = tmp('rebuild-set-deriver-');
    const once = (plan, name) => {
      const stateFile = path.join(dir, `${name}-state.json`);
      const planFile = path.join(dir, `${name}-plan.json`);
      fs.writeFileSync(stateFile, JSON.stringify(s));
      fs.writeFileSync(planFile, JSON.stringify(plan));
      const child = spawnSync(process.execPath, [CHILD, stateFile, planFile], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
      const line = (child.stdout || '').split('RESULT:')[1];
      assert(line, `the refresh child must print its result: ${(child.stderr || '').slice(-600)}`);
      const out = JSON.parse(line);
      assert(!out.error, `the refresh child stopped: ${out.error}`);
      return out.steps;
    };
    const derive = once({ entries, register: true, steps: [{ id: 'today', call: 'deriveByKey', key: k.blueWidgets }, { id: 'flag', call: 'deriveNode', key: k.blueWidgets, fromGraph: true }] }, 'derive');
    const refresh = once({ entries, steps: [{ id: 'refresh', call: 'refresh', key: k.blueWidgets }] }, 'refresh');
    return { k, derive, refresh };
  })();
  return MAIN;
}

const setOf = (st) => (st && st.after && st.after.data && st.after.data.set) || {};
const typesOf = (st) => (st && st.after && st.after.data && st.after.data.word && st.after.data.word.wordTypes) || [];

test('SD1 [Decision 3]: without fromGraph the set\'s deriver still builds on the stored entry', async () => {
  const { derive } = await main();
  const st = derive.today;
  assert(!st.threw && st.answer && st.answer.derivedBy === 'Set', `setup: deriveByKey ran the set's deriver; got ${show([st.threw, st.answer])}`);
  assert(st.calls.some((c) => c.op === 'put'), 'setup: it wrote the entry');
  assert(setOf(st).description === STALE, `the default is unchanged: the stored entry's description stays; got ${show(setOf(st))}`);
});

test('SD2 [Decision 3]: deriveNode(set, { fromGraph: true }) builds from the json tag', async () => {
  const { derive } = await main();
  const st = derive.flag;
  assert(!st.threw && st.answer && st.answer.derivedBy === 'Set', `deriveNode ran the set's deriver; got ${show([st.threw, st.answer])}`);
  assert(setOf(st).description === FROM_GRAPH, `the set section's description is the json tag's, "${FROM_GRAPH}"; got ${show(setOf(st))}`);
  assert(typesOf(st).includes(OWN_TYPE), `the set's own word type, from the json tag, is kept (ADR graph-operations-first-slice/0127 Decision 7 reads the json tag's list); got ${show(typesOf(st))}`);
});

test('SD3 [Decision 3]: refreshFromGraph on a set rebuilds it from the graph', async () => {
  const { k, refresh } = await main();
  const st = refresh.refresh;
  assert(st.answer && st.answer.outcome === 'refreshed', `refreshed; got ${show(st.answer)}`);
  assert(st.after && st.after.rebuiltFrom === 'derive:Set', `stamped by the set's deriver; got ${show(st.after && st.after.rebuiltFrom)}`);
  assert(setOf(st).description === FROM_GRAPH, `its set section is the json tag's; got ${show(setOf(st))}`);
  const elements = ((((st.after.data || {}).graphContext || {}).elements || {}).direct || []).map((x) => x.tapestryKey);
  assert(elements.includes(k.sprocket), `its elements are the graph's, Sprocket among them; got ${show(elements)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
