'use strict';
/**
 * Pure unit tests for Advanced, "Stored JSON" (`src/lib/explorerWords.js` and
 * `src/lib/explorerAdvanced.js`), verifying verbatim design words, strict JSON comparison,
 * build lines, multi-tag titles, RA4 mapping, and viewer lines.
 *
 *   Story: engineering-team/stories/tapestry-explorer-nodes/5-advanced-stored-json.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-nodes/0005-advanced-stored-json.md
 *   Plan:  engineering-team/stories/tapestry-explorer-nodes/5-advanced-stored-json.test-plan.md (SL1-SL6)
 *
 * Stack-free.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const WORDS_MOD = require(path.join(ROOT, 'src/lib/explorerWords'));
const ADV = require(path.join(ROOT, 'src/lib/explorerAdvanced'));
const WORD_MOD = require(path.join(ROOT, 'src/lib/explorerWord'));

const NL = String.fromCharCode(10);
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);

let wc = null;
function words(id) {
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
  const raw = r && (r['Exact text'] ?? r['Kind line'] ?? r.Sentence ?? r['Accessible name'] ?? r.Words ?? r.Line);
  assert(raw !== undefined, `test bug: design words lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}

test('SL1: WORDS holds verbatim RA1-RA15, AN8, L7, L15, X46, X47 and X205-X211', () => {
  const { WORDS } = WORDS_MOD;
  const singles = ['RA1', 'RA3', 'RA4', 'RA5', 'RA6', 'RA7', 'RA8', 'RA9', 'RA10', 'RA11', 'RA12', 'L7', 'L15', 'X46', 'X47', 'X211'];
  const lists = [
    ['RA2', 3], ['RA13', 3], ['RA14', 3], ['RA15', 2],
    ['AN8', 2], ['X205', 4], ['X206', 2], ['X207', 2],
    ['X208', 4], ['X209', 4], ['X210', 2],
  ];
  const wrong = [];
  for (const id of singles) {
    const want = words(id)[0];
    if (WORDS[id] !== want) wrong.push(`WORDS.${id} = ${show(WORDS[id])}, want ${show(want)}`);
  }
  for (const [id, count] of lists) {
    const want = words(id);
    if (want.length !== count) wrong.push(`test bug: ${id} has ${want.length} entries, want ${count}`);
    if (show(WORDS[id]) !== show(want)) wrong.push(`WORDS.${id} = ${show(WORDS[id])}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `SL1: ${wrong.join('; ')}`);
});

test('SL2: diffJson & deepEqual compare objects, missing keys, nested paths, arrays, and types strictly', () => {
  assert(ADV.deepEqual({ a: 1, b: [true, { c: 'x' }] }, { b: [true, { c: 'x' }], a: 1 }), 'SL2: object key order ignored');
  assert(ADV.diffJson({ a: 1, b: 2 }, { b: 2, a: 1 }).length === 0, 'SL2: equal objects produce 0 diffs');
  assert(!ADV.deepEqual({ a: 1 }, { a: '1' }), 'SL2: string vs number differs');
  assert(!ADV.deepEqual({ a: [1, 2] }, { a: [2, 1] }), 'SL2: array order differs');

  const d1 = ADV.diffJson({ word: { slug: 'rover' } }, { word: { slug: 'rover' }, graphContext: { elementOf: { direct: ['dogs'] } } });
  assert(d1.length === 1 && d1[0].path === 'graphContext' && d1[0].left.set === false && d1[0].right.set === true,
    `SL2: absent key reported with set:false; got ${show(d1)}`);

  const d2 = ADV.diffJson({ a: { b: 1, items: ['x', 'y'] } }, { a: { b: '1', items: ['x'] } });
  assert(d2.length === 2 && d2[0].path === 'a.b' && d2[1].path === 'a.items[1]' && d2[1].right.set === false,
    `SL2: nested path and shorter array reported; got ${show(d2)}`);
});

test('SL3: storedBuildLine formats UTC dates and matches RA10, RA11, RA12', () => {
  const { WORDS } = WORDS_MOD;
  assert(ADV.storedBuildLine('json', '2026-11-16T07:21:00.000Z', WORDS) === 'Built 16 Nov 2026, 07:21 UTC.', 'SL3: RA10');
  assert(ADV.storedBuildLine('nothing', '2026-11-16T07:23:00.000Z', WORDS) === 'Built 16 Nov 2026, 07:23 UTC. The Tapestry LMDB holds no Tapestry JSON for this node now.', 'SL3: RA11');
  assert(ADV.storedBuildLine('nothing', null, WORDS) === 'Never built.', 'SL3: RA12');
});

test('SL4: storedPlaceName names 1, 2, or 3+ json tag nodes cleanly', () => {
  const { WORDS } = WORDS_MOD;
  assert(show(ADV.storedPlaceName(0, 1, WORDS)) === show({ card: 'json tag node', short: 'json tag node' }), 'SL4: single');
  assert(show(ADV.storedPlaceName(0, 2, WORDS)) === show({ card: 'json tag node 1 of 2', short: 'json tag node 1' }), 'SL4: 1 of 2');
  assert(show(ADV.storedPlaceName(1, 2, WORDS)) === show({ card: 'json tag node 2 of 2', short: 'json tag node 2' }), 'SL4: 2 of 2');
  assert(show(ADV.storedPlaceName(2, 3, WORDS)) === show({ card: 'json tag node 3 of 3', short: 'json tag node 3' }), 'SL4: 3 of 3');
});

test('SL5: storedReasonsOf converts missing root graphContext (RS3) to RA4 while keeping other reasons', () => {
  const { WORDS } = WORDS_MOD;
  const check = {
    schema: { tapestryKey: 's1', name: 'words' },
    concept: { tapestryKey: 'c1', name: 'word', key: 'word' },
    outcome: 'fails',
    cause: null,
    problem: null,
    olderWordSchema: false,
    findings: [
      { keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: 'graphContext' }, words: 'must have required property graphContext' },
      { keyword: 'required', path: 'word', schemaPath: '#/properties/word/required', params: { missingProperty: 'slug' }, words: 'must have required property slug' },
    ],
  };
  const reasons = ADV.storedReasonsOf(check, { checks: [check] }, WORDS, WORD_MOD.reasonsOf);
  assert(reasons.length === 2 && reasons[0].id === 'RA4' && reasons[1].id === 'RS2', `SL5: expected [RA4, RS2]; got ${show(reasons)}`);
});

test('SL6: comparedPairsOf handles 0/1/2/3 places, X208 titles, RA13/RA14/RA15, and viewerLines splits cleanly', () => {
  const { WORDS } = WORDS_MOD;
  const none = ADV.comparedPairsOf([], WORDS);
  assert(none.kind === 'none' && none.line === 'Compared · nothing to compare' && none.note === 'No place holds JSON.', 'SL6: none');

  const one = ADV.comparedPairsOf([{ id: 't1', short: 'json tag node', isTapestryJson: false, json: { a: 1 } }], WORDS);
  assert(one.kind === 'one' && one.line === 'Compared · nothing to compare' && one.note === 'Only one place holds JSON.', 'SL6: one');

  const bigA = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`k${i}`, i]));
  const bigB = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`k${i}`, i + 1]));
  const res = ADV.comparedPairsOf([
    { id: 't', short: 'json tag node', isTapestryJson: false, json: { a: 1 } },
    { id: 'v', short: 'tapestryValue', isTapestryJson: false, json: bigA },
    { id: 'l', short: 'Tapestry JSON', isTapestryJson: true, json: bigB },
  ], WORDS);
  assert(res.kind === 'pairs' && res.pairs.length === 3, 'SL6: 3 pairs for 3 places');
  assert(res.pairs[0].title === 'json tag node and tapestryValue' && res.pairs[0].diffs.length === 26 && res.pairs[0].summary === 'Compared · different, 26 differences' && res.pairs[0].note === null, 'SL6: non-lmdb diff has no RA15');
  assert(res.pairs[1].title === 'json tag node and Tapestry JSON' && res.pairs[1].note === WORDS.RA15[0], 'SL6: RA15 form 0');
  assert(res.pairs[2].title === 'tapestryValue and Tapestry JSON' && res.pairs[2].note === 'The Tapestry JSON holds what building adds, such as graphContext. The tapestryValue does not.', 'SL6: RA15 form 1');

  const twoTags = ADV.comparedPairsOf([
    { id: 't1', short: 'json tag node 1', isTapestryJson: false, json: { x: 1 } },
    { id: 't2', short: 'json tag node 2', isTapestryJson: false, json: { x: 1 } },
  ], WORDS);
  assert(twoTags.pairs[0].title === 'json tag node 1 and json tag node 2' && twoTags.pairs[0].summary === 'Compared · strictly equal', 'SL6: two tags equal');

  assert(show(ADV.viewerLines('line1\r\nline2\nline3')) === show(['line1', 'line2', 'line3']), 'SL6: viewerLines');
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-nodes #5: Stored JSON lib tests${NL}`);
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
