'use strict';
/**
 * graph create-concept's key-in-use carries the concept that holds the key, and its repeat is found by one rule shared
 * with lookup-name — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md (AC "Refused": key-in-use "names the
 *          concept that holds the key")
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0015-make-a-concept.md (Decisions 3 and 4)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/15-make-a-concept.test-plan.md (KH1 to KH4)
 *
 * Stack-free. KH1 runs graph create-concept through test/helpers/operationsHarness.js over test/helpers/graphFake.js on
 * test/helpers/conceptGraph.js's seed: web3 is made, then web 3, whose key web3 is web3's. KH2 to KH4 load the modules.
 *
 *   KH1  key-in-use answers holder { tapestryKey, name, key } of the concept that holds the key, and nothing more in it;
 *        the status and the message stay as they were; the command's refusal is the route's, holder included
 *   KH2  Refusal copies extra.holder when it is a plain object with a string tapestryKey, keeping only tapestryKey, name
 *        and key; any other holder is left out; the header lists holder
 *   KH3  openapi.js's REFUSAL_SCHEMA documents holder; create-concept's description says key-in-use carries it
 *   KH4  K.repeatOf(own, name, ta) is K.standingAt(own, name, ta, CN.toSlugName(name)): c and c++ at one address, a
 *        concept found at a nonce, a slug that differs, and null with no assistant key
 *
 * EXPECTED at Test Design: KH1 at the missing holder on the answer; KH2 at the holder Refusal drops; KH3 at the schema
 * with no holder; KH4 at the missing repeatOf.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph create-concept, key-in-use\'s holder and the repeat rule');

const ADR = 'ADR tapestry-explorer-change/0015';
const ROUTE = '/api/tapestry/graph/create-concept';
const REFUSAL = path.join(ROOT, 'src/operations/refusal.js');
const OPENAPI = path.join(ROOT, 'src/operations/openapi.js');
const DECL = path.join(ROOT, 'src/operations/catalog/graph/create-concept.js');
const CONCEPTS = path.join(ROOT, 'src/operations/catalog/graph/_concepts.js');
const NAMES = path.join(ROOT, 'src/lib/conceptNames.js');

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const seed = await C.seedConcepts({});
    const file = seed.file(tmp('create-concept-holder-'));
    const post = (id, body) => ({ id, method: 'POST', url: ROUTE, caller: 'owner', body });
    const r = S.runHarness({
      scenarios: [{
        graphFake: { stateFile: file },
        requests: [post('web3', { name: 'web3' }), post('web-3', { name: 'web 3' })],
        cli: [{ id: 'cli-web-3', argv: ['graph', 'create-concept', '--name', 'web 3'] }],
      }],
    }, { dir: path.dirname(file) });
    return S.answered(r);
  })();
  return MAIN;
}

test('KH1: key-in-use answers the holder { tapestryKey, name, key }; its status and message are as before; the command\'s refusal is the route\'s', async () => {
  const a = await main();
  const made = a.req('web3');
  assert(made.status === 200 && made.body.data.outcome === 'created', `KH1: (the path under test) web3 is made; got ${made.status} ${show(made.body).slice(0, 300)}`);
  const c = made.body.data.concept;
  const x = a.req('web-3');
  assert(x.status === 409 && x.body.code === 'key-in-use', `KH1: (the path under test) web 3 is refused 409 key-in-use; got ${x.status} ${show(x.body)}`);
  assert(String(x.body.error).startsWith('The key web3, which elements\' JSON is filed under, belongs to web3 (') && String(x.body.error).includes(c.address), `KH1: the message is as it was (${ADR} Decision 4: "The message and the status are unchanged"); got ${show(x.body.error)}`);
  const want = { tapestryKey: c.conceptHeader, name: 'web3', key: 'web3' };
  assert(show(x.body.holder) === show(want), `KH1: the refusal carries holder ${show(want)}: the holder's tapestryKey, its singular name and its key, the facts keyHolder already has (${ADR} Decision 4); got ${show(x.body.holder)}`);
  const cmd = a.cmd('cli-web-3');
  const body = JSON.parse(cmd.stdout);
  assert(cmd.code === 1 && show(body.holder) === show(x.body.holder), `KH1: the command's refusal carries the same holder; got ${cmd.code} ${show(body)}`);
});

test('KH2: Refusal copies a holder of the right shape, keeping its three fields, and leaves out any other', () => {
  delete require.cache[require.resolve(REFUSAL)];
  const { refusal } = require(REFUSAL);
  const kept = refusal('key-in-use', 'm', { holder: { tapestryKey: 'tk-1', name: 'kennel', key: 'dogHouse', secret: 'not this', author: TA } }).extra.holder;
  assert(show(kept) === show({ tapestryKey: 'tk-1', name: 'kennel', key: 'dogHouse' }), `KH2: a plain object with a string tapestryKey is copied, with only tapestryKey, name and key (${ADR} Decision 4); got ${show(kept)}`);
  for (const [what, holder] of [['a list', [{ tapestryKey: 'tk-1' }]], ['no tapestryKey', { name: 'kennel' }], ['a number for tapestryKey', { tapestryKey: 7 }], ['null', null], ['text', 'kennel']]) {
    const e = refusal('key-in-use', 'm', { holder }).extra;
    assert(!('holder' in e), `KH2: ${what} is not a holder, so none is copied; got ${show(e)}`);
  }
  const header = fs.readFileSync(REFUSAL, 'utf8').slice(0, 3000);
  assert(/holder/.test(header.slice(0, header.indexOf('*/'))), 'KH2: refusal.js\'s header lists holder among the extra fields');
});

test('KH3: the refusal schema documents holder, and create-concept\'s description says key-in-use carries it', () => {
  const src = fs.readFileSync(OPENAPI, 'utf8');
  const block = src.slice(src.indexOf('const REFUSAL_SCHEMA'), src.indexOf('});', src.indexOf('const REFUSAL_SCHEMA')));
  assert(/\bholder\s*:/.test(block), `KH3: src/operations/openapi.js's REFUSAL_SCHEMA documents holder (${ADR} Decision 4)`);
  delete require.cache[require.resolve(DECL)];
  const op = require(DECL);
  const text = Array.isArray(op.description) ? op.description.join(' ') : String(op.description);
  assert(/`holder`/.test(text), 'KH3: create-concept\'s description gains a sentence on `holder` (ADR Implementation notes)');
});

test('KH4: repeatOf(own, name, ta) is standingAt with the slug the name gives, for every case', () => {
  const K = require(CONCEPTS);
  const CN = require(NAMES);
  assert(typeof K.repeatOf === 'function', `KH4: _concepts.js exports repeatOf (${ADR} Decision 3); it exports ${show(Object.keys(K).filter((n) => /repeat|standing/i.test(n)))}`);
  const own = [
    { key: 'tk-c', uuid: `39998:${TA}:c`, madeSlug: 'c' },
    { key: 'tk-cpp', uuid: `39998:${TA}:c~1`, madeSlug: 'c++' },
    { key: 'tk-dog', uuid: `39998:${TA}:dog~2`, madeSlug: 'dog' },
    { key: 'tk-cat', uuid: `39998:${TA}:cat`, madeSlug: 'cat' },
    { key: 'tk-moved', uuid: `39998:${TA}:owl`, madeSlug: 'barn-owl' },
  ];
  const wrong = [];
  for (const name of ['C++', 'c', 'c++', 'dog', 'DOG', 'cat', 'owl', 'Barn Owl', 'nothing here']) {
    const want = K.standingAt(own, name, TA, CN.toSlugName(name));
    const got = K.repeatOf(own, name, TA);
    if ((got && got.key) !== (want && want.key)) wrong.push(`${show(name)}: repeatOf gives ${show(got && got.key)}, standingAt ${show(want && want.key)}`);
  }
  if (K.repeatOf(own, 'C++', TA).key !== 'tk-cpp') wrong.push('C++ repeats c++ at c~1, not c');
  if (K.repeatOf(own, 'cat', null) !== null) wrong.push('no assistant key, no repeat');
  assert(wrong.length === 0, `KH4 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
