'use strict';
/**
 * Unit tests for src/lib/explorerNonWord.js and non-word strings in src/lib/explorerWords.js
 * (tapestry-explorer-nodes #2).
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0002-a-node-that-is-not-a-word.md (Decision 4)
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/2-a-node-that-is-not-a-word.test-plan.md (NWL1-NWL7)
 *
 * Stack-free. Expected copy comes dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): NWL1-NWL7 FAIL because src/lib/explorerNonWord.js does not exist and
 * explorerWords.js lacks K21-K24, NW1-NW7, X162-X167, FILLS.thisNode, FILLS.touchedNodes, FILLS.nodeRelationships.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT_DIR, 'product-team/guides/tapestry-explorer-design-words.md');
const MODULE = path.join(ROOT_DIR, 'src/lib/explorerNonWord.js');
const WORDS_MOD = path.join(ROOT_DIR, 'src/lib/explorerWords.js');
const NL = String.fromCharCode(10);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);

let wc = null;
function wordsRow(id) {
  if (!wc) {
    const rows = new Map();
    let hdr = null;
    fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((l) => {
      if (!l.startsWith('|')) { hdr = null; return; }
      const c = l.split('|').slice(1, -1).map((s) => s.trim());
      if (c[0] === 'Id') { hdr = c; return; }
      if (!hdr || /^-+$/.test(c[0])) return;
      rows.set(c[0], Object.fromEntries(hdr.map((h, i) => [h, c[i]])));
    });
    wc = rows;
  }
  const r = wc.get(id);
  const raw = r && (r['Exact text'] ?? r['Kind line'] ?? r.Sentence);
  assert(raw !== undefined, `words file lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}

function loadMod() {
  assert(fs.existsSync(MODULE), 'src/lib/explorerNonWord.js does not exist yet');
  delete require.cache[require.resolve(MODULE)];
  return require(MODULE);
}

test('NWL1: src/lib/explorerNonWord.js is plain CJS with zero require and zero import', () => {
  assert(fs.existsSync(MODULE), 'explorerNonWord.js missing');
  const src = fs.readFileSync(MODULE, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert(!/\brequire\s*\(/.test(src) && !/\bimport\b/.test(src), 'NWL1: zero require/import');
});

test('NWL2: explorerWords.js has K21-K24, NW1-NW7, X162-X167 verbatim and FILLS for non-word states', () => {
  delete require.cache[require.resolve(WORDS_MOD)];
  const { WORDS, FILLS } = require(WORDS_MOD);
  for (const id of ['K21', 'K22', 'K23', 'K24', 'NW1', 'NW2', 'NW3', 'NW4', 'NW5', 'NW6', 'NW7', 'X165', 'X166']) {
    const want = wordsRow(id)[0];
    assert(WORDS[id] === want, `WORDS.${id} mismatch: got ${show(WORDS[id])}, want ${show(want)}`);
  }
  for (const id of ['X162', 'X163', 'X164', 'X167']) {
    const want = wordsRow(id);
    assert(show(WORDS[id]) === show(want), `WORDS.${id} mismatch: got ${show(WORDS[id])}, want ${show(want)}`);
  }
  assert(FILLS.thisNode && FILLS.touchedNodes && FILLS.nodeRelationships,
    `FILLS missing non-word keys: ${show({ thisNode: FILLS.thisNode, touchedNodes: FILLS.touchedNodes, nodeRelationships: FILLS.nodeRelationships })}`);
});

test('NWL3: NON_WORD_KINDS, isNonWordKind, nonWordMeta, and relationshipQuery', () => {
  const { isNonWordKind, nonWordMeta, relationshipQuery } = loadMod();
  const { WORDS } = require(WORDS_MOD);
  assert(isNonWordKind('tag-node') && isNonWordKind('change-entry') && isNonWordKind('person-node') && isNonWordKind('placeholder') && isNonWordKind('outside'),
    'five non-word kinds matched');
  assert(!isNonWordKind('word') && !isNonWordKind(null),
    'word and null excluded');

  const jt = nonWordMeta({ kind: 'tag-node', tag: { type: 'json', belongsTo: { name: 'Rover' } } }, WORDS);
  assert(jt.kindId === 'K21' && show(jt.sentenceIds) === show(['NW1', 'NW2']) && jt.ownerName === 'Rover',
    `json tag meta mismatch: ${show(jt)}`);
  const pt = nonWordMeta({ kind: 'tag-node', tag: { type: 'title', belongsTo: { name: 'Rover' } } }, WORDS);
  assert(pt.kindId === 'K21' && show(pt.sentenceIds) === show(['NW1']), `plain tag meta mismatch: ${show(pt)}`);
  assert(nonWordMeta({ kind: 'change-entry' }, WORDS).kindId === 'K22');
  assert(nonWordMeta({ kind: 'person-node' }, WORDS).kindId === 'K23');
  assert(nonWordMeta({ kind: 'placeholder' }, WORDS).kindId === 'K24');

  assert(show(relationshipQuery('tag-node')) === show({ type: 'HAS_TAG', direction: 'in' }));
  assert(show(relationshipQuery('person-node')) === show({ type: 'FOLLOWS', direction: 'both' }));
  assert(show(relationshipQuery('placeholder')) === show({ type: 'REFERENCES', direction: 'in' }));
  assert(relationshipQuery('change-entry') === null);
});

test('NWL3b [node-reduction-verdict #2, AC10]: K28, K29, NW9 and NW10 stand in the guide and in WORDS; an Atom and a tapestry value are non-word kinds, with their own kind line and sentence', () => {
  delete require.cache[require.resolve(WORDS_MOD)];
  const { WORDS } = require(WORDS_MOD);
  const wrong = [];
  for (const [id, want] of [
    ['K28', 'Node · an Atom, which is not a word'], ['K29', 'Node · a tapestry value, which is not a word'],
    ['NW9', 'This node is not a word. It is an Atom, which holds one field of a word.'], ['NW10', 'This node is not a word. It is a value that Atoms point to.'],
  ]) {
    let row;
    try { [row] = wordsRow(id); } catch (err) { row = null; }
    if (row !== want) wrong.push(`the guide's ${id} is ${show(row)}, want ${show(want)}`);
    if (WORDS[id] !== want) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)}`);
  }
  const { isNonWordKind, nonWordMeta } = loadMod();
  for (const [kind, kindId, sentenceId] of [['atom', 'K28', 'NW9'], ['tapestry-value', 'K29', 'NW10']]) {
    if (!isNonWordKind(kind)) wrong.push(`isNonWordKind(${show(kind)}) is true`);
    const meta = nonWordMeta({ kind }, WORDS);
    if (!meta || meta.kindId !== kindId || show(meta.sentenceIds) !== show([sentenceId])) wrong.push(`nonWordMeta of ${kind} gives ${kindId} and ${sentenceId}; got ${show(meta)}`);
  }
  assert(wrong.length === 0, `NWL3b (ADR node-reduction-verdict/0002 Decisions 8 and 9): ${wrong.join('; ')}`);
});

test('NWL4: previewTagValue cuts after 300 characters and reports truncated', () => {
  const { previewTagValue } = loadMod();
  const short = previewTagValue('short');
  assert(short.text === 'short' && short.truncated === false, `short: ${show(short)}`);
  const exact = previewTagValue('a'.repeat(300));
  assert(exact.text.length === 300 && exact.truncated === false, `exact 300: ${show(exact)}`);
  const long = previewTagValue('x'.repeat(350));
  assert(long.text === 'x'.repeat(300) && long.truncated === true, `long: ${show(long)}`);
});

test('NWL5: whoLabel maps owner, admin, local to X164', () => {
  const { whoLabel } = loadMod();
  const { WORDS } = require(WORDS_MOD);
  assert(whoLabel('owner', WORDS) === WORDS.X164[0]);
  assert(whoLabel('admin', WORDS) === WORDS.X164[1]);
  assert(whoLabel('local', WORDS) === WORDS.X164[2]);
  assert(whoLabel(null, WORDS) === WORDS.X83);
});

test('NWL6: cutPubkey and cutAddress cut 64-char hex to 8 chars with ellipsis', () => {
  const { cutPubkey, cutAddress } = loadMod();
  const pk = '9f8e7d6c'.repeat(8);
  assert(cutPubkey(pk) === '9f8e7d6c…', `cutPubkey: ${show(cutPubkey(pk))}`);
  assert(cutAddress(`39998:${pk}:rabbit-breed`) === '39998:9f8e7d6c…:rabbit-breed',
    `cutAddress: ${show(cutAddress(`39998:${pk}:rabbit-breed`))}`);
  assert(cutAddress('') === null);
});

test('NWL7: formatChangeRows flattens graph changes array into table rows', () => {
  const { formatChangeRows } = loadMod();
  const rows = formatChangeRows([
    { change: 'field-changed', field: 'dog.breed', was: 'golden', now: 'goldenRetriever' },
    { change: 'relationship-added', type: 'LOVES', from: '00000000-0000-4000-8000-000000000001', to: '00000000-0000-4000-8000-000000000002' },
  ]);
  assert(rows.length === 2, `want 2 rows; got ${show(rows)}`);
  assert(rows[0].action === 'field-changed' && rows[0].target === 'dog.breed' && rows[0].before === 'golden' && rows[0].after === 'goldenRetriever',
    `row 0: ${show(rows[0])}`);
  assert(rows[1].action === 'relationship-added' && rows[1].target === 'LOVES',
    `row 1: ${show(rows[1])}`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #2: non-word pure logic${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail += 1;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
