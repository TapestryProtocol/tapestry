'use strict';
/**
 * import nostr — another author's adoption: SOURCED_FROM letters and an external source's inherit b. Run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/external-sources/1-firmware-knows-external-sources.md (AC-4, AC-5)
 *   ADR:   engineering-team/decisions/external-sources/0001-firmware-external-sources.md (Decision 5; Context, "Import
 *          nostr's gate")
 *   Plan:  engineering-team/stories/external-sources/1-firmware-knows-external-sources.test-plan.md
 *
 * Stack-free, over test/helpers/cypherGraphFake.js and test/helpers/relayFake.js, with firmware/active's relationship
 * types (import's structureTypes() reads them). Alice adopted bob's Dutch on her instance, as the brainstorm-harness's
 * `brain adopt` does: her element, her external source (b inherit to bob's original), and her SOURCED_FROM letter from
 * the one to the other. This instance imports what she published.
 *
 *   XS1 [AC-4]  alice's SOURCED_FROM letter between her element and her external source yields SOURCED_FROM between
 *               them, and the letter itself is recorded
 *   XS2 [AC-4]  her SOURCED_FROM letter from her element to bob's original yields nothing, and no placeholder at bob's
 *               address beyond the one her b makes (passes before the change too; XS1 shows the same run reached the
 *               gate)
 *   XS3 [AC-5]  her external source's ["b", <bob's original>, "inherit"] yields INHERITS_FROM to bob's original, and
 *               her element carries none (passes before the change too: CE5's shape, the carrier an external source)
 */

const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/importFixtures');

const { assert, show } = S;
const { test, run } = S.makeSuite('operations: import nostr — another author\'s adoption (SOURCED_FROM, inherit b)');
const { KEYS, imp, letter } = F;
const al = KEYS.alice, bob = KEYS.bob;
const A = (kind, key, d) => `${kind}:${key.pubkey}:${d}`;

const original = letter(bob, { kind: 39999, at: 1700007000, tags: [['d', 'dutch'], ['name', 'Dutch'], ['z', A(39998, bob, 'rabbit-breed')]] });
const mine = letter(al, { kind: 39999, at: 1700007001, tags: [['d', 'dutch-mine'], ['name', 'Dutch'], ['z', A(39998, al, 'rabbit-breed')]] });
const source = letter(al, { kind: 39999, at: 1700007002, tags: [['d', 'dutch-from-bob'], ['name', 'Dutch, from Bob'], ['z', A(39998, al, 'external-source')],
  ['b', F.addressOf(original), 'inherit'],
  ['json', JSON.stringify({ externalSource: { name: 'Dutch, from Bob', sourceType: 'nostrEvent', bTag: F.addressOf(original), bTagType: 'inherit' } })]] });
const sourced = F.relationshipLetter(al, { d: 'dutch-sourced-from-dutch-from-bob', from: F.addressOf(mine), to: F.addressOf(source), type: 'SOURCED_FROM', at: 1700007003 });
const crossed = F.relationshipLetter(al, { d: 'dutch-sourced-from-bobs-dutch', from: F.addressOf(mine), to: F.addressOf(original), type: 'SOURCED_FROM', at: 1700007004 });

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    F.needDecl();
    const state = F.emptyGraph();
    const relays = { [F.PEER_RELAY]: F.relay([original, mine, source, sourced, crossed]) };
    const r = F.runImport({
      state, relays, label: 'import-nostr-sourced-from',
      requests: [imp('xs-1', 'admin', { relay: F.PEER_RELAY, addresses: [original, mine, source, sourced, crossed].map(F.addressOf) })],
    });
    return { r, after: r.state() };
  })();
  return MAIN;
}

test('XS1 [AC-4]: alice\'s SOURCED_FROM letter between her element and her external source yields SOURCED_FROM between them', async () => {
  const { after, r } = await main();
  const letterNode = F.nodesAt(after, F.addressOf(sourced));
  assert(letterNode.length === 1, `the letter is recorded as a node; got ${letterNode.length}. ${show(r.log()).slice(0, 400)}`);
  const made = F.relsOf(after, { type: 'SOURCED_FROM', from: F.addressOf(mine), to: F.addressOf(source) });
  assert(made.length === 1, `SOURCED_FROM from her element to her external source, a type firmware declares outside nostr (BIBLE §6); got ${made.length}: ${show(F.relsOf(after, { type: 'SOURCED_FROM' }))}`);
});

test('XS2 [AC-4]: her SOURCED_FROM letter from her element to bob\'s original yields nothing', async () => {
  const { after } = await main();
  assert(F.nodesAt(after, F.addressOf(crossed)).length === 1, 'the crossing letter is recorded too, so the gate ran on it');
  const made = F.relsOf(after, { type: 'SOURCED_FROM', from: F.addressOf(mine), to: F.addressOf(original) });
  assert(made.length === 0, `no SOURCED_FROM to bob's node: a letter links two nodes its author signed (BIBLE §6); got ${show(made)}`);
});

test('XS3 [AC-5]: her external source\'s inherit b yields INHERITS_FROM to bob\'s original; her element carries none', async () => {
  const { after } = await main();
  const inh = F.relsOf(after, { type: 'INHERITS_FROM', from: F.addressOf(source), to: F.addressOf(original) });
  assert(inh.length === 1, `INHERITS_FROM from her external source to bob's Dutch (Inherit-From's derivation, for an external source); got ${show(F.relsOf(after, { type: 'INHERITS_FROM' }))}`);
  assert(F.relsOf(after, { type: 'INHERITS_FROM', from: F.addressOf(mine) }).length === 0, 'her element inherits from nothing: it carries no b');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
