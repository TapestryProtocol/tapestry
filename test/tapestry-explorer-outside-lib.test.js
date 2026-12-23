'use strict';
/**
 * Unit tests for nodes outside every concept in src/lib/explorerWords.js and src/lib/explorerNonWord.js
 * (tapestry-explorer-nodes #3).
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/3-nodes-outside-every-concept.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0003-nodes-outside-every-concept.md
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/3-nodes-outside-every-concept.test-plan.md (ONL1-ONL2)
 *
 * Stack-free. Expected copy comes dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): ONL1-ONL2 FAIL because explorerWords.js lacks K4, K27, NW8, X101,
 * X178, X242 and explorerNonWord.js excludes 'outside'.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT_DIR, 'product-team/guides/tapestry-explorer-design-words.md');
const NON_WORD_MOD = path.join(ROOT_DIR, 'src/lib/explorerNonWord.js');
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

test('ONL1: explorerWords.js has K4, K27, NW8, X101, X178, X242 verbatim from the design words file', () => {
  delete require.cache[require.resolve(WORDS_MOD)];
  const { WORDS } = require(WORDS_MOD);
  for (const id of ['K4', 'K27', 'NW8', 'X101', 'X242']) {
    const want = wordsRow(id)[0];
    assert(WORDS[id] === want, `WORDS.${id} mismatch: got ${show(WORDS[id])}, want ${show(want)}`);
  }
  const wantX178 = wordsRow('X178');
  assert(show(WORDS.X178) === show(wantX178), `WORDS.X178 mismatch: got ${show(WORDS.X178)}, want ${show(wantX178)}`);
});

test('ONL2: explorerNonWord.js includes outside in NON_WORD_KINDS, maps nonWordMeta to K27/NW8, and keeps relationshipQuery null', () => {
  delete require.cache[require.resolve(NON_WORD_MOD)];
  delete require.cache[require.resolve(WORDS_MOD)];
  const { NON_WORD_KINDS, isNonWordKind, nonWordMeta, relationshipQuery } = require(NON_WORD_MOD);
  const { WORDS } = require(WORDS_MOD);
  assert(isNonWordKind('outside'), 'isNonWordKind("outside") must be true');
  assert(Array.isArray(NON_WORD_KINDS) && NON_WORD_KINDS.includes('outside') && NON_WORD_KINDS.length === 7,
    `NON_WORD_KINDS must hold the seven non-word kinds; got ${show(NON_WORD_KINDS)}`);
  const meta = nonWordMeta({ kind: 'outside', node: { name: 'tag' } }, WORDS);
  assert(meta && meta.kindId === 'K27' && show(meta.sentenceIds) === show(['NW8']),
    `nonWordMeta("outside") mismatch: got ${show(meta)}`);
  assert(relationshipQuery('outside') === null, 'outside uses list-node-relationships (relationshipQuery === null)');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #3: outside-node lib tests${NL}`);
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
