'use strict';
/**
 * tapestry-explorer-read #8: RL2 under word.wordTypes RS6 reasons against an older JSON Schema of the concept word.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/8-reinstall-installed-firmware-and-rl2.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0008-reinstall-installed-firmware-and-rl2.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/8-reinstall-installed-firmware-and-rl2.test-plan.md
 *
 * Stack-free. Verifies WORDS.RL2 against the words file, carriedWordSchema() in src/api/firmware/carried.js,
 * _check.js olderWordSchema flag, explorerWord.js reasonsOf/lineOf/linesOf/titleFail, and bold **word** rendering
 * in WordPage, ValidationNodes, and MarkCell via test/helpers/jsxRender.js.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const { oldWordSchema } = require('./helpers/wordGraph');

const ROOT = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORD_LIB_JS = path.join(ROOT, 'src/lib/explorerWord.js');
const CARRIED_JS = path.join(ROOT, 'src/api/firmware/carried.js');
const CHECK_JS = path.join(ROOT, 'src/operations/catalog/graph/_check.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function rl2FromWordsFile() {
  const lines = fs.readFileSync(WORDS_MD, 'utf8').split('\n');
  const row = lines.find((l) => /^\|\s*RL2\s*\|/.test(l));
  assert(row, 'RL2 row exists in tapestry-explorer-design-words.md');
  const cells = row.split('|').slice(1, -1).map((c) => c.trim());
  const quoted = cells[2].match(/^"([\s\S]*)"$/);
  assert(quoted, `RL2 Line cell is quoted; got ${show(cells[2])}`);
  return quoted[1];
}

test('RL2-1: WORDS.RL2 matches row RL2 of tapestry-explorer-design-words.md verbatim', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  const { WORDS } = require(WORDS_JS);
  const want = rl2FromWordsFile();
  assert(WORDS.RL2 === want, `WORDS.RL2 is ${show(WORDS.RL2)}, want ${show(want)}`);
});

test('RL2-2: carriedWordSchema() returns parsed word schema when present and null when absent or invalid', () => {
  delete require.cache[require.resolve(CARRIED_JS)];
  const carried = require(CARRIED_JS);
  assert(typeof carried.carriedWordSchema === 'function', 'carried.js exports carriedWordSchema');
  const active = carried.carriedWordSchema();
  assert(active && typeof active === 'object' && active.jsonSchema, `expected wrapped word json-schema from firmware/active; got ${show(active)}`);

  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rl2-empty-fw-'));
  try {
    assert(carried.carriedWordSchema({ activeDir: emptyDir }) === null, 'missing folder returns null');
    const badDir = path.join(emptyDir, 'bad');
    fs.mkdirSync(path.join(badDir, 'concepts/word'), { recursive: true });
    fs.writeFileSync(path.join(badDir, 'concepts/word/json-schema.json'), '{not json');
    assert(carried.carriedWordSchema({ activeDir: badDir }) === null, 'invalid json returns null');
  } finally {
    fs.rmSync(emptyDir, { recursive: true, force: true });
  }
});

test('RL2-3: _check.js checkOf sets olderWordSchema true only when concept word fails on wordTypes due to older instance schema and carried firmware schema does not', () => {
  const legacyWordSchemaNode = {
    tapestryKey: '11111111-1111-4111-8111-111111111111',
    name: 'JSON schema for the concept of words',
    json: JSON.stringify(oldWordSchema()),
  };
  const wordConcept = { tapestryKey: '22222222-2222-4222-8222-222222222222', name: 'word', key: 'word' };
  const dogConcept = { tapestryKey: '33333333-3333-4333-8333-333333333333', name: 'dog', key: 'dog' };
  const storedDogHeader = {
    missing: false,
    json: {
      word: { slug: 'dog-header', name: 'dog', wordTypes: ['word', 'conceptHeader'] },
      conceptHeader: { oKeys: { singular: 'dog' } },
      graphContext: { identifiers: {}, derivedAt: 1 },
    },
  };
  const storedNoWordTypesFail = {
    missing: false,
    json: { word: { slug: 'gc', name: 'gc', wordTypes: ['word'] } },
  };
  const noTypesSchemaNode = {
    tapestryKey: '11111111-1111-4111-8111-111111111111',
    name: 'word schema missing graphContext only',
    json: JSON.stringify({ type: 'object', required: ['word', 'graphContext'] }),
  };

  delete require.cache[require.resolve(CHECK_JS)];
  const { checkOf, CHECK } = require(CHECK_JS);
  assert(CHECK.required.includes('olderWordSchema') && CHECK.properties.olderWordSchema?.type === 'boolean', 'CHECK declares required boolean olderWordSchema');

  // 1. Fails oldWordSchema on word.wordTypes and firmware word schema passes word.wordTypes -> true
  const hit = checkOf(legacyWordSchemaNode, wordConcept, storedDogHeader);
  assert(hit.outcome === 'fails' && hit.olderWordSchema === true, `expected olderWordSchema=true; got ${show(hit)}`);

  // 2. Non-word concept -> false even if const/enum fails on wordTypes
  const nonWord = checkOf(legacyWordSchemaNode, dogConcept, storedDogHeader);
  assert(nonWord.olderWordSchema === false, `non-word concept must be olderWordSchema=false; got ${show(nonWord)}`);

  // 3. Failure only on graphContext (not wordTypes) -> false
  const nonTypes = checkOf(noTypesSchemaNode, wordConcept, storedNoWordTypesFail);
  assert(nonTypes.outcome === 'fails' && nonTypes.olderWordSchema === false, `missing graphContext alone must be olderWordSchema=false; got ${show(nonTypes)}`);

  // 4. Passing check -> false
  const pass = checkOf({ tapestryKey: legacyWordSchemaNode.tapestryKey, name: 'new', json: JSON.stringify({ type: 'object', required: ['word'] }) }, wordConcept, storedDogHeader);
  assert(pass.outcome === 'passes' && pass.olderWordSchema === false, `passing check must be olderWordSchema=false; got ${show(pass)}`);

  // 5. Carried firmware schema also fails wordTypes -> false
  const sameFw = checkOf(legacyWordSchemaNode, wordConcept, storedDogHeader, { carriedWordSchema: oldWordSchema() });
  assert(sameFw.olderWordSchema === false, `when carried schema also fails wordTypes, olderWordSchema=false; got ${show(sameFw)}`);

  // 6. No firmware files carried (TAPESTRY_FIRMWARE_DIR empty) -> false
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rl2-no-fw-'));
  try {
    const script = `
      const { checkOf } = require(${JSON.stringify(CHECK_JS)});
      const res = checkOf(${JSON.stringify(legacyWordSchemaNode)}, ${JSON.stringify(wordConcept)}, ${JSON.stringify(storedDogHeader)});
      process.stdout.write(JSON.stringify({ olderWordSchema: res.olderWordSchema, outcome: res.outcome }));
    `;
    const r = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, env: { ...process.env, TAPESTRY_FIRMWARE_DIR: emptyDir }, encoding: 'utf8' });
    assert(r.status === 0, `child failed: ${r.stderr}`);
    const parsed = JSON.parse(r.stdout);
    assert(parsed.outcome === 'fails' && parsed.olderWordSchema === false, `empty TAPESTRY_FIRMWARE_DIR must give olderWordSchema=false; got ${show(parsed)}`);
  } finally {
    fs.rmSync(emptyDir, { recursive: true, force: true });
  }
});

test('RL2-4: explorerWord.js marks RS6 on word.wordTypes with RL2 when check.olderWordSchema is true and falls back to RL6 otherwise', () => {
  delete require.cache[require.resolve(WORDS_JS)];
  delete require.cache[require.resolve(WORD_LIB_JS)];
  const { WORDS } = require(WORDS_JS);
  const M = require(WORD_LIB_JS);

  const schemaRef = { tapestryKey: '11111111-1111-4111-8111-111111111111', name: 'word schema' };
  const wordConcept = { tapestryKey: '22222222-2222-4222-8222-222222222222', name: 'word', key: 'word' };
  const f1 = { keyword: 'const', path: 'word.wordTypes', schemaPath: '#/allOf/0/then', params: { allowedValue: 'conceptHeader' }, holds: ['word', 'conceptHeader'], words: 'x' };
  const f2 = { keyword: 'const', path: 'word.wordTypes', schemaPath: '#/allOf/1/then', params: { allowedValue: 'word' }, holds: ['word', 'conceptHeader'], words: 'x' };
  const fGc = { keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: 'graphContext' }, words: 'x' };
  const fOtherPath = { keyword: 'const', path: 'word.slug', schemaPath: '#/properties/word/properties/slug/const', params: { allowedValue: 'x' }, holds: 'y', words: 'x' };

  const olderCheck = { schema: schemaRef, concept: wordConcept, outcome: 'fails', cause: null, problem: null, olderWordSchema: true, findings: [f1, f2] };
  const reasons = M.reasonsOf(olderCheck, { checks: [olderCheck] }, WORDS);
  assert(reasons.length === 2 && reasons.every((r) => r.id === 'RS6' && r.olderWordSchema === true), `expected two RS6 with olderWordSchema=true; got ${show(reasons)}`);
  assert(M.lineOf(reasons[0]) === 'RL2', `lineOf gives RL2; got ${show(M.lineOf(reasons[0]))}`);
  const deduped = M.linesOf(reasons);
  assert(JSON.stringify(deduped) === JSON.stringify([null, 'RL2']), `linesOf deduplicates RL2 once under last; got ${show(deduped)}`);

  // Mixed wordTypes RS6 + missing graphContext RS3 -> RL2 then RL6
  const mixedCheck = { ...olderCheck, findings: [f1, fGc] };
  const mixedLines = M.linesOf(M.reasonsOf(mixedCheck, { checks: [mixedCheck] }, WORDS));
  assert(JSON.stringify(mixedLines) === JSON.stringify(['RL2', 'RL6']), `mixed RS6+RS3 gives [RL2, RL6]; got ${show(mixedLines)}`);

  // Other path (word.slug) stays RL6 even if olderWordSchema is true
  const slugCheck = { ...olderCheck, findings: [fOtherPath] };
  const slugLines = M.linesOf(M.reasonsOf(slugCheck, { checks: [slugCheck] }, WORDS));
  assert(JSON.stringify(slugLines) === JSON.stringify(['RL6']), `non-wordTypes path stays RL6; got ${show(slugLines)}`);

  // olderWordSchema false -> RL6
  const normalCheck = { ...olderCheck, olderWordSchema: false };
  const normalReasons = M.reasonsOf(normalCheck, { checks: [normalCheck] }, WORDS);
  assert(!('olderWordSchema' in normalReasons[0]) && M.lineOf(normalReasons[0]) === 'RL6', `olderWordSchema=false keeps RL6 and clean reason shape; got ${show(normalReasons)}`);

  // titleFail surfaces RL2
  const rows = [{ node: { tapestryKey: schemaRef.tapestryKey, name: schemaRef.name, concept: wordConcept.tapestryKey }, check: olderCheck }];
  const tf = M.titleFail(rows, wordConcept.tapestryKey, { checks: [olderCheck] }, WORDS);
  assert(tf && tf.line === 'RL2', `titleFail surfaces line RL2; got ${show(tf)}`);
});

test('RL2-5: ValidationNodes and MarkCell render RL2 with bold <strong>word</strong> and no literal asterisks', async () => {
  const schemaKey = '11111111-1111-4111-8111-111111111111';
  const wordConceptKey = '22222222-2222-4222-8222-222222222222';
  const check = {
    schema: { tapestryKey: schemaKey, name: 'JSON schema for the concept of words' },
    concept: { tapestryKey: wordConceptKey, name: 'word', key: 'word' },
    outcome: 'fails',
    cause: null,
    problem: null,
    olderWordSchema: true,
    findings: [
      { keyword: 'const', path: 'word.wordTypes', schemaPath: '#/allOf/0/then', params: { allowedValue: 'conceptHeader' }, holds: ['word', 'conceptHeader'], words: 'x' },
    ],
  };

  // ValidationNodes
  {
    const env = jsxEnv({
      stubs: (h) => ({
        'react-router-dom': { Link: ({ children, ...p }) => h('a', p, children) },
        'pages/explorer/useTrail': { useTrailLinks: () => ({ link: () => ({ to: '/explorer' }) }) },
        'pages/explorer/ds/Card': { Card: ({ children, ...p }) => h('div', p, children) },
      }),
    });
    const ValidationNodes = env.load(path.join(ROOT, 'ui/src/pages/explorer/ValidationNodes.jsx')).default;
    await env.mount(env.h(ValidationNodes, {
      nodes: [{ tapestryKey: schemaKey, name: 'JSON schema for the concept of words', concept: wordConceptKey }],
      concepts: [{ tapestryKey: wordConceptKey, name: 'word', key: 'word' }],
      seen: wordConceptKey,
      check: { state: 'in', value: { checks: [check] } },
    }));
    const treeText = text(env.tree);
    assert(treeText.includes('An older JSON Schema of the concept word on this instance gives every word this reason.'), `ValidationNodes renders RL2; got ${show(treeText)}`);
    assert(!treeText.includes('**word**'), `ValidationNodes must not leak literal **word**; got ${show(treeText)}`);
    const strongs = all(env.tree, (n) => n.type === 'strong').map(text);
    assert(strongs.includes('word'), `ValidationNodes renders <strong>word</strong> in RL2; got ${show(strongs)}`);
  }

  // MarkCell (expanded or single unchecked; test failing check with 2 reasons so Show more shows RL2, or 1 reason? MarkCell shows line when open!)
  {
    const check2 = {
      ...check,
      findings: [
        ...check.findings,
        { keyword: 'const', path: 'word.wordTypes', schemaPath: '#/allOf/1/then', params: { allowedValue: 'word' }, holds: ['word', 'conceptHeader'], words: 'x' },
      ],
    };
    const env = jsxEnv({
      stubs: (h) => ({
        'react-router-dom': { Link: ({ children, ...p }) => h('a', p, children) },
        'pages/explorer/useTrail': { useTrailLinks: () => ({ link: () => ({ to: '/explorer' }) }) },
      }),
    });
    const MarkCell = env.load(path.join(ROOT, 'ui/src/pages/explorer/MarkCell.jsx')).default;
    await env.mount(env.h(MarkCell, {
      entry: { element: true, checks: [check2] },
      answered: true,
      checking: false,
      conceptKey: wordConceptKey,
    }));
    const moreBtn = all(env.tree, (n) => n.type === 'button')[0];
    assert(moreBtn, 'MarkCell shows expand button for 2 reasons');
    await moreBtn.props.onClick({ preventDefault() {} });
    await env.settle();
    const treeText = text(env.tree);
    assert(treeText.includes('An older JSON Schema of the concept word on this instance gives every word this reason.'), `MarkCell renders RL2 when expanded; got ${show(treeText)}`);
    assert(!treeText.includes('**word**'), `MarkCell must not leak literal **word**; got ${show(treeText)}`);
    const strongs = all(env.tree, (n) => n.type === 'strong').map(text);
    assert(strongs.includes('word'), `MarkCell renders <strong>word</strong> in RL2; got ${show(strongs)}`);
  }
});

async function run() {
  let passed = 0, failed = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      passed++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${err.message}`);
      failures.push({ name, message: err.message });
      failed++;
    }
  }
  console.log(`\ntapestry-explorer-rl2: ${passed} passed, ${failed} failed`);
  return { pass: passed, fail: failed, failures, skipped: 0 };
}

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}

module.exports = { run };
