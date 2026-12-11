'use strict';
/**
 * The installed-firmware reader names the installed concepts: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/96-status-and-explorer-read-the-graph.md (AC1)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0096-status-and-explorer-read-the-graph.md (Decision 1)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/96-status-and-explorer-read-the-graph.test-plan.md
 *
 * Stack-free. Each test runs src/lib/installedFirmware.js in a child of its own, as the reader's own suite does
 * (test/operations/installed-firmware.test.js), over a state built here with test/helpers/installedFirmwareGraph.js, the
 * firmware folder empty.
 *
 *   IC1  with a list: concepts() is one { slug, address } per header address in the list, each 39998:<TA>:<slug>,
 *        ordered by slug; basis() is 'list'
 *   IC2  a header by another author that the list names is left out
 *   IC3  a header of the assistant's outside the kernel that the list names (dog) is in: the kernel's slugs plus one
 *   IC4  with no list, and before the first load: the kernel's slugs at their addresses; basis() is 'kernel'
 *   IC5  with no assistant key: the kernel's slugs, each address null; basis() is 'kernel'
 *   IC6  a list that names no header of the assistant's (none at all, or only another author's): the kernel's slugs at
 *        their addresses, and basis() is 'kernel' (review finding 2)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');
const H = require('../helpers/installedFirmwareGraph');
const { emptyState } = require('../helpers/graphFake');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: the installed-firmware reader names the installed concepts');

const MODULE = path.join(ROOT, 'src/lib/installedFirmware.js');
const ENGINE = path.join(ROOT, 'test/helpers/cypherEngine.js');
const OTHER = 'ee'.repeat(32);
const SORTED_KERNEL = [...H.SLUGS].sort();
// How many slugs the kernel table holds (17 since tapestry joined it); the suite counts from the helper, never a literal.
const K = SORTED_KERNEL.length;

/** Run fn(R, read) in a child: R the reader, freshly required; read the engine over `state`. → what fn returned. */
function inChild(fn, { state = emptyState(), noAssistant = false } = {}) {
  const dir = tmp('installed-firmware-concepts-');
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({ state, fn: fn.toString() }));
  const script = `
    const fs = require('fs');
    const out = (x) => process.stdout.write('RESULT:' + JSON.stringify(x));
    (async () => {
      const spec = JSON.parse(fs.readFileSync(${show(specFile)}, 'utf8'));
      const E = require(${show(ENGINE)});
      const read = async (cypher, params) => E.run(spec.state, cypher, params || {}).rows;
      const R = require(${show(MODULE)});
      const fn = eval('(' + spec.fn + ')');
      out({ ok: await fn(R, read) });
    })().catch((e) => out({ error: String((e && e.stack) || e) }));`;
  const env = S.childEnv(dir, { firmwareFolder: 'empty' });
  if (noAssistant) delete env.TA_PUBKEY;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  const m = String(r.stdout || '').match(/RESULT:([\s\S]*)$/);
  if (!m) throw new Error(`the child answered nothing: ${String(r.stderr || '').split('\n').slice(-8).join(' | ')}`);
  const res = JSON.parse(m[1]);
  if (res.error) throw new Error(`the child failed: ${res.error.split('\n').slice(0, 4).join(' | ')}`);
  return res.ok;
}

/** fn for inChild: load once, then answer concepts() and basis(), each a function or not. */
const LOADED = async (R, read) => {
  if (typeof R.concepts !== 'function' || typeof R.basis !== 'function') return { missing: { concepts: typeof R.concepts, basis: typeof R.basis } };
  await R.ensure(read, { now: 1000000 });
  return { concepts: R.concepts(), basis: R.basis() };
};
const need = (x) => assert(!x.missing, `the reader exports concepts() and basis() (ADR 0096 Decision 1); got ${show(x.missing)}`);
const at = (slug, ta = TA) => `39998:${ta}:${slug}`;
const slugsOf = (cs) => cs.map((c) => c.slug);

test('IC1 [AC1; Decision 1]: with a list, concepts() names each header the list holds, { slug, address }, ordered by slug, and basis() is list', () => {
  const state = emptyState();
  H.seedFirmware(state, { list: { version: '1.0.0', at: '2026-12-10T00:00:00.000Z' } });
  const x = inChild(LOADED, { state });
  need(x);
  assert(x.basis === 'list', `basis() is 'list'; got ${show(x.basis)}`);
  assert(show(slugsOf(x.concepts)) === show(SORTED_KERNEL), `one entry per header the list names, ordered by slug; got ${show(slugsOf(x.concepts))}`);
  for (const c of x.concepts) {
    assert(show(Object.keys(c).sort()) === show(['address', 'slug']) && c.address === at(c.slug), `each entry is { slug, address } at 39998:<TA>:<slug>; got ${show(c)}`);
  }
});

test('IC2 [AC1; Decision 1]: a header by another author that the list names is left out', () => {
  const state = emptyState();
  H.seedFirmware(state, { list: { version: '1.0.0', nodes: [at('thing', OTHER)] } });
  const x = inChild(LOADED, { state });
  need(x);
  assert(x.concepts.length === K && !x.concepts.some((c) => c.slug === 'thing' || String(c.address).includes(OTHER)), `the other author's header is left out; got ${show(x.concepts)}`);
});

test('IC3 [AC1; Decision 1]: a header of the assistant\'s outside the kernel that the list names is in: the kernel\'s slugs plus one', () => {
  const state = emptyState();
  H.seedFirmware(state, { list: { version: '1.0.0', nodes: [at('dog')] } });
  const x = inChild(LOADED, { state });
  need(x);
  const dog = x.concepts.find((c) => c.slug === 'dog');
  assert(dog && dog.address === at('dog') && x.concepts.length === K + 1, `dog is in, and the length is ${K + 1}; got ${show(slugsOf(x.concepts))}`);
  assert(show(slugsOf(x.concepts)) === show([...SORTED_KERNEL, 'dog'].sort()), `ordered by slug; got ${show(slugsOf(x.concepts))}`);
});

test('IC4 [AC1; Decision 1]: with no list, and before the first load, concepts() is the kernel\'s slugs at their addresses, and basis() is kernel', () => {
  const state = emptyState();
  H.seedFirmware(state);
  const x = inChild(async (R, read) => {
    if (typeof R.concepts !== 'function' || typeof R.basis !== 'function') return { missing: { concepts: typeof R.concepts, basis: typeof R.basis } };
    const before = { concepts: R.concepts(), basis: R.basis() };
    await R.ensure(read, { now: 1000000 });
    return { before, after: { concepts: R.concepts(), basis: R.basis() } };
  }, { state });
  need(x);
  for (const [when, y] of Object.entries({ before: x.before, after: x.after })) {
    assert(y.basis === 'kernel', `${when} the load: basis() is 'kernel'; got ${show(y.basis)}`);
    assert(show(slugsOf(y.concepts)) === show(SORTED_KERNEL) && y.concepts.every((c) => c.address === at(c.slug)), `${when} the load: the kernel's slugs at their addresses; got ${show(y.concepts)}`);
  }
});

test('IC5 [AC1, AC7; Decision 1]: with no assistant key, concepts() is the kernel\'s slugs with no address, and basis() is kernel', () => {
  const x = inChild(LOADED, { noAssistant: true });
  need(x);
  assert(x.basis === 'kernel', `basis() is 'kernel'; got ${show(x.basis)}`);
  assert(show(slugsOf(x.concepts)) === show(SORTED_KERNEL) && x.concepts.every((c) => c.address === null), `the kernel's slugs, each address null; got ${show(x.concepts)}`);
});

test('IC6 [AC1, AC2; review finding 2]: a list that names no header of the assistant\'s answers the kernel\'s slugs, and basis() kernel', () => {
  for (const [label, state] of [['a list naming nothing', H.listAlone()], ['a list naming only another author\'s header', H.listAlone({ nodes: [at('word', OTHER)] })]]) {
    const x = inChild(LOADED, { state });
    need(x);
    assert(x.basis === 'kernel', `${label}: basis() is 'kernel'; got ${show(x.basis)}`);
    assert(show(slugsOf(x.concepts)) === show(SORTED_KERNEL) && x.concepts.every((c) => c.address === at(c.slug)), `${label}: the kernel's slugs at their addresses; got ${show(x.concepts)}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
