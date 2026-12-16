'use strict';
/**
 * graph update-concept's key-in-use carries the concept that holds the key (story tapestry-explorer-change #11, rename
 * a concept and delete one; Loom A12.13). Found and run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.md (AC "Refused": key-in-use
 *          "naming the concept that holds the key")
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0011-rename-and-delete-a-concept.md (Decision 7)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.test-plan.md
 *
 * Stack-free: the real catalog through the harness over test/helpers/graphFake.js, on test/helpers/conceptGraph.js's
 * seed with { pair: true }, whose plainhead header holds no JSON, so its key follows its name: renamed cat, it would
 * take cat's key (test/operations/graph/slug-may-repeat.test.js SR39 pins the message word for word).
 *
 *   UH1  renaming plainhead cat is refused 409 key-in-use, input name, the message word for word as SR39 has it, and
 *        holder { tapestryKey, name, key } of cat, its singular name and its key, and nothing more in holder; the
 *        command's refusal is the route's, holder included
 *   UH2  update-concept's description, and its row in docs/GRAPH_OPERATIONS_CATALOG.md, say key-in-use carries holder
 *   UH3  create-concept's holder and update-concept's have one shape: the same three fields, in the same order
 *
 * EXPECTED at Test Design: UH1 fails at the missing holder; UH2 at the description; UH3 at update-concept's missing
 * holder. Depends on story 15 (tapestry-explorer-change #15, make a concept; Loom A12.6, not yet on staging):
 * src/operations/refusal.js copies `holder` only once story 15's holderOf is in, and create-concept answers a holder
 * only from story 15. Until story 15 merges, UH1 and UH3 fail even with Decision 7's one line in update-concept.js.
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph update-concept, key-in-use\'s holder');

const ADR = 'ADR tapestry-explorer-change/0011';
const UPDATE = '/api/tapestry/graph/update-concept';
const CREATE = '/api/tapestry/graph/create-concept';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/update-concept.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const at = (d) => `39998:${TA}:${d}`;

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const seed = await C.seedConcepts({ pair: true });
    const k = seed.keys;
    const file = seed.file(tmp('update-concept-holder-'));
    const post = (url, id, body) => ({ id, method: 'POST', url, caller: 'owner', body });
    const r = S.runHarness({
      scenarios: [{
        graphFake: { stateFile: file },
        requests: [
          post(UPDATE, 'plain-cat', { concept: k.plainhead, name: 'cat' }),
          post(CREATE, 'web3', { name: 'web3' }),
          post(CREATE, 'web-3', { name: 'web 3' }),
        ],
        cli: [{ id: 'cli-plain-cat', argv: ['graph', 'update-concept', '--concept', k.plainhead, '--name', 'cat'] }],
      }],
    }, { dir: path.dirname(file) });
    return { a: S.answered(r), k };
  })();
  return MAIN;
}

test('UH1: renaming plainhead cat is refused key-in-use with its message as it was, and carries holder: cat\'s tapestryKey, singular name and key', async () => {
  const { a, k } = await main();
  const x = a.req('plain-cat');
  assert(x.status === 409 && x.body.code === 'key-in-use', `UH1: (the path under test) renaming plainhead cat is refused 409 key-in-use; got ${x.status} ${show(x.body).slice(0, 400)}`);
  const want = `The key cat, which elements' JSON is filed under, belongs to cat (${at('cat')}), whose slug is feline: two of this instance's concepts can't share a key, and plainhead (${at('plainhead')}) has no key in its JSON, so its key would be the new name's. Nothing changed. Choose another name.`;
  assert(x.body.error === want && x.body.input === 'name', `UH1: the message and input are as they were (${ADR} Decision 7: "The message, the status and the input don't change"); got ${show(x.body)}`);
  const holder = { tapestryKey: k.cat, name: 'cat', key: 'cat' };
  assert(show(x.body.holder) === show(holder), `UH1: the refusal carries holder ${show(holder)}, as create-concept's does (${ADR} Decision 7)${x.body.holder === undefined ? '; it has none (Decision 7\'s line in update-concept.js, and story 15\'s holderOf in refusal.js, which copies it)' : ''}; got ${show(x.body.holder)}`);
  const cmd = a.cmd('cli-plain-cat');
  let body = null;
  try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
  assert(cmd.code === 1 && body && show(body.holder) === show(holder), `UH1: graph update-concept's refusal carries the same holder; got ${cmd.code} ${show(body).slice(0, 300)}`);
});

test('UH2: update-concept\'s description says key-in-use carries `holder`', () => {
  delete require.cache[require.resolve(DECL)];
  const op = require(DECL);
  const text = Array.isArray(op.description) ? op.description.join(' ') : String(op.description);
  assert(/key-in-use/.test(text) && /`holder`/.test(text), `UH2 (${ADR} Decision 7: "update-concept's description gains one sentence on holder"): the description names \`holder\` beside key-in-use`);
  const row = fs.readFileSync(CATALOG, 'utf8').split('\n').find((l) => l.startsWith('| `update-concept` |'));
  assert(row && /holder/.test(row), `UH2 (${ADR} Implementation notes: "docs/GRAPH_OPERATIONS_CATALOG.md: the list-concepts and update-concept rows"): the catalog's update-concept row says key-in-use names its holder`);
});

test('UH3: create-concept\'s holder and update-concept\'s have one shape', async () => {
  const { a } = await main();
  const made = a.req('web3');
  const refused = a.req('web-3');
  const renamed = a.req('plain-cat');
  const created = refused.body && refused.body.holder;
  const updated = renamed.body && renamed.body.holder;
  assert(made.status === 200 && created, `UH3: (story 15) create-concept's key-in-use carries holder; got ${refused.status} ${show(refused.body).slice(0, 300)}`);
  assert(updated && show(Object.keys(updated)) === show(Object.keys(created)), `UH3 (${ADR} Decision 7: holder "is built exactly as ADR 0015 Decision 4 builds create-concept's"): one shape, ${show(Object.keys(created))}; update-concept's is ${show(updated)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
