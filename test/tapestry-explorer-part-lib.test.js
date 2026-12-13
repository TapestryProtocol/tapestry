'use strict';
/**
 * Unit tests for src/lib/explorerPart.js and part strings in src/lib/explorerWords.js
 * (tapestry-explorer-connections #6).
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/6-a-set-a-property-a-json-schema-node-and-a-graph-node.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0007-a-set-a-property-a-json-schema-node-and-a-graph-node.md (Decision 2)
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/6-a-set-a-property-a-json-schema-node-and-a-graph-node.test-plan.md (PL1-PL3)
 *
 * Stack-free. Expected copy comes dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): PL1-PL3 FAIL because src/lib/explorerPart.js does not exist and
 * explorerWords.js lacks T5-T9, T11, T31, K8-K18, RT13, X109, X146, X147, X149-X158.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT_DIR, 'product-team/guides/tapestry-explorer-design-words.md');
const PART_MOD = path.join(ROOT_DIR, 'src/lib/explorerPart.js');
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
  const matches = raw ? (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1)) : [];
  assert(r, `words file lacks ${id}`);
  return { row: r, quotes: matches };
}

function loadPart() {
  assert(fs.existsSync(PART_MOD), 'src/lib/explorerPart.js does not exist yet');
  delete require.cache[require.resolve(PART_MOD)];
  return require(PART_MOD);
}

test('PL1: src/lib/explorerPart.js is plain CJS with zero require and zero import', () => {
  assert(fs.existsSync(PART_MOD), 'explorerPart.js missing');
  const src = fs.readFileSync(PART_MOD, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert(!/\brequire\s*\(/.test(src) && !/\bimport\b/.test(src), 'PL1: zero require/import');
});

test('PL2: explorerWords.js has T5-T9, T11, T31, K8-K18, RT13, X109, X146, X147, X149-X158 verbatim and FILLS.thisPart', () => {
  delete require.cache[require.resolve(WORDS_MOD)];
  const { WORDS, FILLS } = require(WORDS_MOD);
  for (const id of ['T5', 'T6', 'T7', 'T8', 'T9', 'T11', 'T31', 'K8', 'K9', 'K10', 'K11', 'K12', 'K13', 'K18', 'RT13', 'X109', 'X146', 'X149', 'X151', 'X152', 'X156', 'X157', 'X158']) {
    const want = wordsRow(id).quotes[0];
    assert(WORDS[id] === want, `WORDS.${id} mismatch: got ${show(WORDS[id])}, want ${show(want)}`);
  }
  for (const id of ['K14', 'K15', 'K16', 'K17']) {
    const { row } = wordsRow(id);
    const kindWant = (String(row['Kind line']).match(/"[^"]*"/) || [''])[0].slice(1, -1);
    const sentWant = (String(row['Sentence under the title']).match(/"[^"]*"/) || [''])[0].slice(1, -1);
    assert(WORDS[id] && WORDS[id].kind === kindWant && WORDS[id].sentence === sentWant,
      `WORDS.${id} mismatch: got ${show(WORDS[id])}, want ${show({ kind: kindWant, sentence: sentWant })}`);
  }
  for (const id of ['X147', 'X150', 'X153', 'X154', 'X155']) {
    const want = wordsRow(id).quotes;
    assert(show(WORDS[id]) === show(want), `WORDS.${id} mismatch: got ${show(WORDS[id])}, want ${show(want)}`);
  }
  assert(FILLS.thisPart, 'FILLS.thisPart present');
});

test('PL3: partHead, needsPartRead, sliceTwelve, schemaSummaryText, graphRoleSentence, and fieldsTotalText', () => {
  const P = loadPart();
  const { WORDS } = require(WORDS_MOD);
  assert(P.needsPartRead('superset') && P.needsPartRead('property') && P.needsPartRead('jsonSchema') && P.needsPartRead('coreNodesGraph'),
    'needsPartRead true for data-backed part roles');
  assert(!P.needsPartRead('conceptHeader') && !P.needsPartRead('element') && !P.needsPartRead(null),
    'needsPartRead false for header, element, null');

  const h = P.partHead({ as: 'superset', concept: { tapestryKey: 'k1', name: 'dog' } }, false, WORDS);
  assert(h && h.kindId === 'K9' && h.sentenceId === 'T6' && h.conceptName === 'dog', `superset head: ${show(h)}`);
  const tp = P.partHead({ as: 'element', concept: { tapestryKey: 'k2', name: 'tapestry' } }, true, WORDS);
  assert(tp && tp.kindId === 'K18' && tp.sentenceId === 'T31', `tapestry head: ${show(tp)}`);

  const sliced = P.sliceTwelve(Array.from({ length: 14 }, (_, i) => ({ name: `item-${i}` })));
  assert(sliced.shown.length === 12 && sliced.more === 2, `sliceTwelve: ${show(sliced)}`);

  const sum = P.schemaSummaryText({ conceptKey: 'dog', required: ['slug', 'name'], optional: ['breed'] }, WORDS);
  assert(sum.includes('In the section dog, it requires 2 fields: slug and name.') && sum.includes('It names 1 more: breed.'),
    `schemaSummaryText: ${show(sum)}`);
  assert(P.fieldsTotalText(3, WORDS) === '3 fields' && P.fieldsTotalText(1, WORDS) === '1 field',
    'fieldsTotalText uses L20');
  assert(P.graphRoleSentence('coreNodesGraph', 'core nodes graph for dogs', 'dog', WORDS).startsWith('core nodes graph for dogs'),
    'graphRoleSentence builds RT11');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-connections #6: part unit tests${NL}`);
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
