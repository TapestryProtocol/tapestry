'use strict';
/**
 * refreshFromGraph, the derive step's rebuild of one word's stored Tapestry JSON from the graph — its own suite, found
 * and run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/20-edit-a-word.md (AC4, "Saved, and shown at once"; Open
 *          question 3, "The cached copy is fixed here")
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0020-edit-a-word.md (Decision 2: refreshFromGraph, the
 *          fromGraph flag, and the principle-4 guard)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/20-edit-a-word.test-plan.md
 *
 * Stack-free. A child, test/helpers/refreshFromGraphChild.js, runs the real src/lib/tapestry-derive.js and derivers over
 * test/helpers/updateNodeGraph.js's seed, every statement through test/helpers/cypherEngine.js, with
 * src/lib/neo4j-driver.js and src/lib/tapestry-store.js replaced in its require.cache by the engine and an in-memory
 * store. Nothing opens Neo4j or an LMDB: no graph and no store outside the child's memory is ever written.
 *
 * Principle 4 (CLAUDE.md; BIBLE §29 and §30): neo4j is the self and the LMDB a cache under it, but an LMDB entry can hold
 * what exists nowhere else. RF3 and RF4 hold the two refusals that protect it: an entry is never replaced when any json
 * tag of the word is an lmdb: reference, or when the entry's stamp (rebuiltFrom) does not start with "derive:". Each
 * proves the entry is byte for byte as it was, and that no put and no remove reached the store.
 *
 *   RF1  one of the instance's own words with a stale derive entry: refreshed; the entry is rebuilt from the json tag
 *        (the graph's value, not the entry's), a section the graph no longer holds is gone, the word block and
 *        graphContext are there, the stamp starts with "derive:", tapestryJsonUpdatedAt is written; one put, no remove
 *   RF2  a word with no entry at all: refreshed, built from its json tag
 *   RF3  [principle 4] a word whose json tag is an lmdb: reference, its entry stamped derive: — kept, with a reason; the
 *        entry untouched; no put, no remove, no stamp written
 *   RF4  [principle 4] an entry whose stamp does not start with "derive:" — one written by POST /api/tapestry-key with a
 *        stamp of its own, and one with no stamp at all: each kept, with a reason; untouched; no put, no remove
 *   RF5  a word kept beside (another author's letter, the owner's section in tapestryOwnSections) with a stale derive
 *        entry: refreshed from the letter's JSON with the owner's sections laid over it, not from the entry
 *   RF6  a derive that throws partway, or a put that fails: failed, and the old entry stays as it was; nothing is
 *        removed first, so no reader ever finds no entry
 *   RF7  a node no deriver takes (a tag node): none; the store is not written
 *   RF8  refreshFromGraph registers the derivers itself when none are registered
 *   RF9  the fromGraph flag: deriveNode(node, { fromGraph: true }) builds from the json tag past a stale entry; without
 *        it, deriveByKey still prefers the stored entry, as today (OPEN.md row 139 is left as it is)
 *   RF10 refreshFromGraph is exported beside deriveByKey, and the module's own text says what the guard keeps
 *
 * EXPECTED at Test Design: RF1 to RF8 fail at "src/lib/tapestry-derive.js exports no refreshFromGraph"; RF9's first half
 * fails (deriveWord ignores fromGraph today and builds from the stale entry), its second half passes; RF10 fails at the
 * missing export.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const U = require('../../helpers/updateNodeGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: refreshFromGraph rebuilds one word\'s stored Tapestry JSON from the graph');

const CHILD = path.join(ROOT, 'test/helpers/refreshFromGraphChild.js');
const DERIVE = path.join(ROOT, 'src/lib/tapestry-derive.js');
const ADR = 'ADR tapestry-explorer-change/0020 Decision 2';

// ── the seed and the stored entries ──
const stale = (data, rebuiltFrom = 'derive:ListItem') => ({ updatedAt: 1700000000, ...(rebuiltFrom === null ? {} : { rebuiltFrom }), data });

let RUN = null;
async function main() {
  if (RUN) return RUN;
  const seed = await U.seedUpdateNode();
  const s = seed.state;
  const k = seed.keys;
  const nodeOf = (key) => s.nodes.find((n) => n.props.tapestryKey === key);
  const jsonOf = (key) => {
    const n = nodeOf(key);
    const tags = s.rels.filter((r) => r.type === 'HAS_TAG' && r.from === n.eid).map((r) => s.nodes.find((x) => x.eid === r.to));
    const t = tags.find((x) => x.props.type === 'json');
    return t ? t.props.value : null;
  };
  // ace, an admin's letter, kept beside: the owner's beagle section sits in tapestryOwnSections, as add-to-concept and
  // update-node write it, its description changed since the stale entry was built.
  const ace = nodeOf(k.ace);
  ace.props.tapestryOwnSections = JSON.stringify({ beagle: { name: 'Ace', slug: 'ace', description: 'fixed by the owner, kept beside' } });
  // A tag node: no deriver takes NostrEventTag.
  const roverTag = s.rels.find((r) => r.type === 'HAS_TAG' && r.from === nodeOf(k.rover).eid);
  k.roverTag = s.nodes.find((n) => n.eid === roverTag.to).props.tapestryKey;

  const roverJson = JSON.parse(jsonOf(k.rover));
  const luckyJson = JSON.parse(jsonOf(k.lucky));
  // Stale: what an earlier derive built before update-node changed the graph, and a section the graph has since dropped.
  const roverStale = { ...JSON.parse(JSON.stringify(roverJson)), beagle: { ...roverJson.beagle, description: 'the old description, from before the save' }, retired: { name: 'Rover', slug: 'rover' }, graphContext: { derivedAt: 1700000000 } };
  const phantomEntry = { word: { slug: 'beagle--phantom', name: 'beagle: Phantom' }, beagle: { name: 'Phantom', slug: 'phantom', description: 'held only in the LMDB, nowhere in the graph' } };
  const odieEntry = { word: { slug: 'beagle--odie', name: 'beagle: Odie!' }, beagle: { name: 'Odie!', slug: 'odie', description: 'written through POST /api/tapestry-key, held nowhere else' } };
  const patchEntry = { word: { slug: 'beagle--patch', name: 'beagle: Patch' }, beagle: { name: 'Patch', slug: 'patch', description: 'an unstamped entry, held nowhere else' } };
  const aceStale = { word: { slug: 'beagle--ace', name: 'beagle: Ace' }, beagle: { name: 'Ace', slug: 'ace', description: 'the stale description' } };
  const stampedStale = { word: { slug: 'beagle--stamped', name: 'beagle: Stamped' }, beagle: { name: 'Stamped', slug: 'stamped', description: 'stale, before the derive broke' } };
  const lucky2Stale = { word: { slug: 'beagle--lucky', name: 'beagle: Lucky' }, beagle: { name: 'Lucky', slug: 'lucky', description: 'stale, before the put broke' } };
  const ghostyStale = { word: { slug: 'beagle--ghosty', name: 'beagle: Ghosty' }, beagle: { name: 'Ghosty', slug: 'ghosty', description: 'the stored description, the flag skips it' } };

  const entries = {
    [k.rover]: stale(roverStale),
    [k.phantom]: stale(phantomEntry, 'derive:ListItem'),
    [k.odie]: stale(odieEntry, 'manual-edit'),
    [k.patch]: stale(patchEntry, null),
    [k.ace]: stale(aceStale),
    [k.stamped]: stale(stampedStale),
    [k.handy]: stale(lucky2Stale),
    [k.ghosty]: stale(ghostyStale),
  };
  const plan = {
    entries,
    steps: [
      { id: 'rf1', call: 'refresh', key: k.rover },
      { id: 'rf2', call: 'refresh', key: k.lucky },
      { id: 'rf3', call: 'refresh', key: k.phantom },
      { id: 'rf4-stamp', call: 'refresh', key: k.odie },
      { id: 'rf4-none', call: 'refresh', key: k.patch },
      { id: 'rf5', call: 'refresh', key: k.ace },
      { id: 'rf6-read', call: 'refresh', key: k.stamped, failQuery: 'IS_A_SUPERSET_OF*1..10' },
      { id: 'rf6-put', call: 'refresh', key: k.handy, failPut: true },
      { id: 'rf7', call: 'refresh', key: k.roverTag },
    ],
  };
  // RF9, in a run of its own with the derivers registered: deriveByKey alone keeps preferring the stale entry, then
  // deriveNode with the flag builds past it.
  const plan2 = { entries: { [k.ghosty]: stale(ghostyStale) }, register: true, steps: [{ id: 'rf9-today', call: 'deriveByKey', key: k.ghosty }, { id: 'rf9-flag', call: 'deriveNode', key: k.ghosty, fromGraph: true }] };

  const dir = tmp('refresh-from-graph-');
  const once = (p, name) => {
    const stateFile = path.join(dir, `${name}-state.json`);
    const planFile = path.join(dir, `${name}-plan.json`);
    fs.writeFileSync(stateFile, JSON.stringify(s));
    fs.writeFileSync(planFile, JSON.stringify(p));
    const child = spawnSync(process.execPath, [CHILD, stateFile, planFile], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir), timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
    const line = (child.stdout || '').split('RESULT:')[1];
    assert(line, `the refresh child must print its result: ${(child.stderr || '').slice(-600)}`);
    const out = JSON.parse(line);
    assert(!out.error, `the refresh child stopped: ${out.error}`);
    return out.steps;
  };
  RUN = { k, roverJson, luckyJson, phantomEntry, odieEntry, patchEntry, entries, steps: once(plan, 'one'), today: once(plan2, 'two') };
  return RUN;
}

const answered = (step, label) => {
  assert(step, `${label}: the step never ran`);
  assert(!step.threw, `${label}: ${step.threw}`);
  return step.answer;
};
const puts = (step) => step.calls.filter((c) => c.op === 'put');
const removes = (step) => step.calls.filter((c) => c.op === 'remove');
const stampWrites = (step, key) => step.writes.filter((w) => /tapestryJsonUpdatedAt/.test(w.cypher) && JSON.stringify(w.params).includes(key));
/** The node's own sections: every top-level key but the ones the derive builds. */
const sections = (data) => Object.fromEntries(Object.entries(data || {}).filter(([key]) => !['word', 'graphContext', 'cameFrom', 'installed'].includes(key)));

test('RF1: an own word with a stale derive entry is rebuilt from its json tag, in one put', async () => {
  const { k, roverJson, steps } = await main();
  const st = steps.rf1;
  const a = answered(st, 'RF1');
  assert(a && a.outcome === 'refreshed', `RF1 (${ADR}): refreshFromGraph answers { outcome: 'refreshed' } for an own word whose entry the derive step wrote; got ${show(a)}`);
  const data = st.after && st.after.data;
  assert(data && data.beagle && data.beagle.description === roverJson.beagle.description,
    `RF1: the entry's beagle section is the json tag's, the graph's copy (${show(roverJson.beagle.description)}), not the stale entry's; got ${show(data && data.beagle)}`);
  assert(!('retired' in data), `RF1: a section the old entry held and the graph has since dropped is gone (${ADR}: "a stale copy of a change the graph recorded"); got sections ${show(Object.keys(data))}`);
  assert(data.word && typeof data.word === 'object' && data.graphContext && data.graphContext.derivedAt !== 1700000000,
    `RF1: the word block and a fresh graphContext are rebuilt; got ${show({ word: data.word, graphContext: data.graphContext })}`);
  assert(typeof st.after.rebuiltFrom === 'string' && st.after.rebuiltFrom.startsWith('derive:'), `RF1: the new entry is stamped derive:<Label>; got ${show(st.after.rebuiltFrom)}`);
  assert(puts(st).length === 1 && removes(st).length === 0, `RF1 (${ADR}: "store.put then replaces the entry in one step. Nothing is removed first"): one put, no remove; got ${show(st.calls.filter((c) => c.op !== 'get'))}`);
  assert(stampWrites(st, k.rover).length === 1, `RF1: tapestryJsonUpdatedAt is written on the node, as every derive stamps it; got ${show(st.writes)}`);
});

test('RF2: a word with no stored entry is built from its json tag', async () => {
  const { luckyJson, steps } = await main();
  const st = steps.rf2;
  const a = answered(st, 'RF2');
  assert(a && a.outcome === 'refreshed', `RF2 (${ADR}): a word with no entry is refreshed; got ${show(a)}`);
  assert(st.before === null && st.after && show(sections(st.after.data)) === show(sections(luckyJson)),
    `RF2: the new entry's sections are the json tag's; got ${show(st.after && sections(st.after.data))}, want ${show(sections(luckyJson))}`);
  assert(removes(st).length === 0, 'RF2: nothing is removed');
});

test('RF3 [principle 4]: a word whose json tag is an lmdb: reference keeps its entry, untouched', async () => {
  const { k, entries, steps } = await main();
  const st = steps.rf3;
  const a = answered(st, 'RF3');
  assert(a && a.outcome === 'kept', `RF3 (${ADR}, the guard's case 1; BIBLE §29: "an entry an earlier offload wrote, while the node's json tag is still an lmdb: reference"): the answer is { outcome: 'kept' }, even though the entry is stamped derive:; got ${show(a)}`);
  assert(typeof a.why === 'string' && a.why.trim().length > 0, `RF3: kept answers a reason (why); got ${show(a.why)}`);
  assert(show(st.after) === show(entries[k.phantom]), `RF3: the entry, which may be the only copy of that JSON, is byte for byte as it was; before ${show(entries[k.phantom])}, after ${show(st.after)}`);
  assert(puts(st).length === 0 && removes(st).length === 0, `RF3: no put and no remove reached the store; got ${show(st.calls.filter((c) => c.op !== 'get'))}`);
  assert(stampWrites(st, k.phantom).length === 0, `RF3: no stamp is written on the node; got ${show(st.writes)}`);
});

test('RF4 [principle 4]: an entry not stamped by the derive step is kept, untouched: another stamp, and none', async () => {
  const { k, entries, steps } = await main();
  for (const [id, key, what] of [['rf4-stamp', k.odie, 'stamped manual-edit, as POST /api/tapestry-key/:key writes a caller\'s rebuiltFrom'], ['rf4-none', k.patch, 'with no rebuiltFrom at all']]) {
    const st = steps[id];
    const a = answered(st, `RF4 (${what})`);
    assert(a && a.outcome === 'kept', `RF4 (${ADR}, the guard's case 2: "an entry exists whose rebuiltFrom does not start with derive:"): an entry ${what} is kept; got ${show(a)}`);
    assert(typeof a.why === 'string' && a.why.trim().length > 0, `RF4 (${what}): kept answers a reason; got ${show(a.why)}`);
    assert(show(st.after) === show(entries[key]), `RF4 (${what}): the entry, whose content may be held nowhere in the graph, is byte for byte as it was; got ${show(st.after)}`);
    assert(puts(st).length === 0 && removes(st).length === 0, `RF4 (${what}): no put and no remove; got ${show(st.calls.filter((c) => c.op !== 'get'))}`);
    assert(stampWrites(st, key).length === 0, `RF4 (${what}): no stamp is written; got ${show(st.writes)}`);
  }
});

test('RF5: a word kept beside is rebuilt from its letter\'s JSON with the owner\'s sections laid over it, not from the entry', async () => {
  const { steps } = await main();
  const st = steps.rf5;
  const a = answered(st, 'RF5');
  assert(a && a.outcome === 'refreshed', `RF5 (${ADR}: "The fromGraph base for ... a word kept beside"): refreshed; got ${show(a)}`);
  const d = st.after && st.after.data;
  assert(d && d.beagle && d.beagle.description === 'fixed by the owner, kept beside', `RF5: the beagle section is the owner's, kept beside (tapestryOwnSections), laid over the letter's JSON; got ${show(d && d.beagle)}`);
  assert(removes(st).length === 0 && puts(st).length === 1, `RF5: one put, no remove; got ${show(st.calls.filter((c) => c.op !== 'get'))}`);
});

test('RF6: a derive that throws partway, or a put that fails, answers failed and leaves the old entry in place', async () => {
  const { k, entries, steps } = await main();
  for (const [id, key, what] of [['rf6-read', k.stamped, 'a read that throws partway through the derive'], ['rf6-put', k.handy, 'a put that fails']]) {
    const st = steps[id];
    assert(!st.threw, `RF6 (${what}): "A throw inside is caught and answered failed" (${ADR}); it threw ${show(st.threw)}`);
    assert(st.answer && st.answer.outcome === 'failed', `RF6 (${what}): the answer is { outcome: 'failed' }; got ${show(st.answer)}`);
    assert(show(st.after) === show(entries[key]), `RF6 (${what}): "a derive that throws leaves the old entry in place", so check-node never finds no-json; got ${show(st.after)}`);
    assert(removes(st).length === 0, `RF6 (${what}): nothing is removed first; got ${show(st.calls)}`);
  }
});

test('RF7: a node no deriver takes answers none, and the store is not written', async () => {
  const { steps } = await main();
  const st = steps.rf7;
  const a = answered(st, 'RF7');
  assert(a && a.outcome === 'none', `RF7 (${ADR}): a tag node, which no deriver takes, answers { outcome: 'none' }; got ${show(a)}`);
  assert(puts(st).length === 0 && removes(st).length === 0, `RF7: no put, no remove; got ${show(st.calls.filter((c) => c.op !== 'get'))}`);
});

test('RF8: refreshFromGraph registers the derivers itself when none are registered', async () => {
  const { steps } = await main();
  const st = steps.rf1;
  answered(st, 'RF8');
  assert(Array.isArray(st.labels) && st.labels.includes('ListItem'), `RF8 (${ADR}: "It registers the derivers when none are registered, as _seed.js's refreshCache does"): the child registered none, and after the call ListItem's deriver is there; got ${show(st.labels)}`);
});

test('RF9: the fromGraph flag builds past a stale entry; without it deriveByKey still prefers the entry, as today', async () => {
  const { k, today } = await main();
  const was = (await main()).entries[k.ghosty].data.beagle.description;
  const t = today['rf9-today'];
  assert(!t.threw && t.after && t.after.data.beagle.description === was,
    `RF9 (OPEN.md row 139 "stays as it is for every other derive"): deriveByKey with no flag still builds from the stored entry; got ${show(t.threw || (t.after && t.after.data.beagle))}`);
  const st = today['rf9-flag'];
  assert(!st.threw, `RF9: deriveNode(node, { fromGraph: true }) runs; it threw ${show(st.threw)}`);
  const d = st.after && st.after.data;
  assert(d && d.beagle && d.beagle.description !== was && d.beagle.description === 'Ghosty, a beagle',
    `RF9 (${ADR}: "deriveWord's getExistingWordJson(node, { fromGraph }) skips its first branch, the store"): with the flag the beagle section is the json tag's, "Ghosty, a beagle"; got ${show(d && d.beagle)}`);
});

test('RF10: refreshFromGraph is exported beside deriveByKey, and the module says what the guard keeps', () => {
  const src = fs.readFileSync(DERIVE, 'utf8');
  const exportsBlock = (src.match(/module\.exports\s*=\s*\{[\s\S]*?\};/) || [''])[0];
  assert(/\brefreshFromGraph\b/.test(exportsBlock) && /\bderiveByKey\b/.test(exportsBlock), `RF10 (${ADR}: "exported beside deriveByKey"); the exports: ${show(exportsBlock)}`);
  assert(/lmdb:/.test(src) && /derive:/.test(src) && /§29|§30|principle 4/i.test(src),
    'RF10: the module\'s own text names the guard: an lmdb: json tag, a stamp that does not start with derive:, and BIBLE §29/§30 (principle 4)');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
