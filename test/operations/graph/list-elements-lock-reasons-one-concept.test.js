'use strict';
/**
 * graph list-elements, each set's lock reasons, with the installed-firmware record in one concept at a time: LR12 of
 * story concept-sets-workspace #2. It is a suite of its own, beside list-elements-lock-reasons.test.js (LR1 to LR11), so
 * that the gate can run its sweep apart from theirs. Run by test/operations.test.js.
 *   ADR: engineering-team/decisions/concept-sets-workspace/0002-list-elements-lock-reasons.md
 *
 * Stack-free: the real catalog over a graph lifecycle seed-firmware made (test/helpers/seedFirmwareFixtures.js), one
 * harness run a concept, on a copy of the graph of that run's own.
 *
 *   LR12 the record in one concept only, each concept in turn: last-concept from both listings and from the take-out
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const MG = require('../../helpers/membershipGraph');
const { settingsFile, le, rm, ok, codeOf, nodeAt, sweptConcepts } = require('../../helpers/listElementsLocks');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-elements, lock reasons, the record in one concept only (concept-sets-workspace #2)');

const ABSENT = '(absent)';

test('LR12: with the installed-firmware record in one concept only, each concept in turn, its listing and its superset\'s say last-concept, as remove-from-concept answers with and without set; with safety on and off', async () => {
  const G = require(path.join(ROOT, 'test/helpers/graphFake.js'));
  const F = require(path.join(ROOT, 'test/helpers/seedFirmwareFixtures.js'));
  const base = F.seededState();
  const firmwareList = MG.firmwareListOf(base);
  const record = nodeAt(base, `39999:${S.TA}:installed-firmware`);
  assert(record && record.props.tapestryKey, 'setup: the seeded graph holds the record');
  const node = record.props.tapestryKey;
  const pairs = sweptConcepts(base);
  assert(pairs.length >= 20, `setup: 20 concepts or more to place the record in; got ${pairs.length}`);
  // The switch is set before each request, so one run per concept reads both ways.
  const FLIP = path.join(ROOT, 'test/helpers/firmwareSafetyFlip.js');
  const problems = [];
  for (const { ch, sup } of pairs) {
    const st = JSON.parse(JSON.stringify(base));
    st.rels = st.rels.filter((r) => !(r.type === 'HAS_ELEMENT' && r.to === record.eid));
    st.rels.push({ eid: st.nextEid++, type: 'HAS_ELEMENT', from: sup.eid, to: record.eid, props: {} });
    const dir = tmp('lr12-one-concept-');
    const file = path.join(dir, 'graph.json');
    G.writeState(file, st);
    const concept = ch.props.tapestryKey;
    const set = sup.props.tapestryKey;
    const requests = ['on', 'off'].flatMap((mode) => [
      le(`concept-${mode}`, { concept, pov: 'everyone', limit: 200, sets: true }),
      le(`set-${mode}`, { set, pov: 'everyone', limit: 200, sets: true }),
      rm(`rm-set-${mode}`, node, concept, set),
      rm(`rm-${mode}`, node, concept),
    ].map((r) => ({ ...r, headers: { 'X-Test-Firmware-Safety': mode } })));
    const env = { ...S.childEnv(dir), TAPESTRY_SETTINGS_PATH: settingsFile('on') };
    const a = S.answered(S.runHarness({ firmwareList, preload: [FLIP], scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir, env }));
    for (const mode of ['on', 'off']) {
      const listed = (id) => {
        const el = ok(a, id).elements.find((e) => e.tapestryKey === node);
        const row = el && (el.sets || []).find((x) => x.tapestryKey === set);
        return row ? row.removeRefused : ABSENT;
      };
      const got = [listed(`concept-${mode}`), listed(`set-${mode}`), codeOf(a.req(`rm-set-${mode}`)), codeOf(a.req(`rm-${mode}`))];
      if (!got.every((c) => c === 'last-concept')) problems.push(`${ch.props.uuid}, safety ${mode}: concept's listing, set's listing, take-out with set, without: ${show(got)}`);
    }
  }
  assert(!problems.length, `LR12, of ${pairs.length} concepts:\n${problems.join('\n')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
