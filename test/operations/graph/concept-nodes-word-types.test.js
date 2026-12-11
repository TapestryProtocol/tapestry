'use strict';
/**
 * conceptNodes takes a JSON schema's word types from their home: its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/120-list-end-state-and-docs.md (AC2, AC6)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0120-list-end-state-and-docs.md (Decision 2)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/120-list-end-state-and-docs.test-plan.md
 *
 * Stack-free. K is src/operations/catalog/graph/_concepts.js. Each check runs in a child of its own, with TA_PUBKEY set
 * to graphOpsSuite.js's TA and TAPESTRY_FIRMWARE_DIR an empty folder, so every module is required fresh.
 *
 *   CN1  conceptNodes for dog answers eight nodes and throws nothing; the JSON schema node's word has wordTypes
 *        [word, validationTool, jsonSchema]
 *   CN2  that wordTypes is a copy: not the frozen list, and pushing to it leaves the list at three
 *   CN3  after the call, the child has loaded src/lib/jsonSchemaWordTypes.js and not the files module; _concepts.js's
 *        code doesn't name normalize/firmware
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph conceptNodes takes the word types from their home');

const CONCEPTS_JS = path.join(ROOT, 'src/operations/catalog/graph/_concepts.js');
const WORD_TYPES_JS = path.join(ROOT, 'src/lib/jsonSchemaWordTypes.js');
const FILES_MODULE = path.join(ROOT, 'src/api/normalize/firmware.js');

/** conceptNodes for dog in a child with an empty firmware folder → what the child reports, or throws with its stderr. */
function inChild() {
  const dir = tmp('concept-nodes-word-types-');
  const env = S.childEnv(dir, { firmwareFolder: 'empty' });
  const script = `
    const K = require(${show(CONCEPTS_JS)});
    const CN = require(${show(path.join(ROOT, 'src/lib/conceptNames.js'))});
    const names = CN.deriveAllNames('dog', 'dogs');
    let built, error = null;
    try { built = K.conceptNodes({ names, d: 'dog', ta: process.env.TA_PUBKEY }); } catch (e) { error = e.message; }
    const out = { error };
    if (built) {
      const json = built.nodes.jsonSchema.json;
      const word = (typeof json === 'string' ? JSON.parse(json) : json).word;
      const list = require(${show(WORD_TYPES_JS)}).JSON_SCHEMA_WORD_TYPES;
      out.roles = Object.keys(built.nodes);
      out.wordTypes = word.wordTypes.slice();
      out.same = word.wordTypes === list;
      out.listFrozen = Object.isFrozen(list);
      try { word.wordTypes.push('extra'); out.pushed = true; } catch { out.pushed = false; }
      out.listAfter = list.slice();
      out.cached = Object.keys(require.cache).map((k) => require('path').relative(${show(ROOT)}, k).split(require('path').sep).join('/'));
    }
    process.stdout.write('\\n@@' + JSON.stringify(out) + '@@\\n');
  `;
  const r = spawnSync(process.execPath, ['-e', script], { cwd: dir, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  const m = /@@(.*)@@/.exec(r.stdout || '');
  if (!m) throw new Error(`the child answered nothing; status ${r.status}: ${r.stderr}`);
  return JSON.parse(m[1]);
}

let ONCE = null;
const child = () => (ONCE || (ONCE = inChild()));

test('CN1 [AC2; Decision 2]: conceptNodes for dog answers eight nodes with the folder empty; the JSON schema\'s word types are [word, validationTool, jsonSchema]', () => {
  const x = child();
  assert(x.error === null, `conceptNodes throws nothing; got ${show(x.error)}`);
  assert(x.roles.length === 8, `eight nodes; got ${show(x.roles)}`);
  assert(show(x.wordTypes) === show(['word', 'validationTool', 'jsonSchema']), `the JSON schema's wordTypes; got ${show(x.wordTypes)}`);
});

test('CN2 [AC2; Decision 2]: the word types are a copy: not the frozen list, and pushing to it leaves the list at three', () => {
  const x = child();
  assert(x.same === false, 'the node\'s wordTypes is not the frozen list itself');
  assert(x.listFrozen && x.pushed, `the list is frozen and the copy takes a push; got ${show({ frozen: x.listFrozen, pushed: x.pushed })}`);
  assert(show(x.listAfter) === show(['word', 'validationTool', 'jsonSchema']), `the list is still three; got ${show(x.listAfter)}`);
});

test('CN3 [AC2, AC6; Decision 2]: after the call the child has loaded src/lib/jsonSchemaWordTypes.js and not the files module; _concepts.js names no normalize/firmware', () => {
  const x = child();
  assert(x.cached.includes('src/lib/jsonSchemaWordTypes.js'), 'src/lib/jsonSchemaWordTypes.js is loaded');
  assert(!x.cached.includes('src/api/normalize/firmware.js'), `the files module is not loaded; got ${show(x.cached.filter((k) => /firmware/.test(k)))}`);
  const code = S.stripComments(fs.readFileSync(CONCEPTS_JS, 'utf8'));
  assert(!/normalize\/firmware/.test(code), '_concepts.js\'s code doesn\'t name normalize/firmware');
  assert(fs.existsSync(FILES_MODULE), `${FILES_MODULE} still exists, for today's install`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
