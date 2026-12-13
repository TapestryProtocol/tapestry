'use strict';
/**
 * Unit tests for "Seen from" pure logic in explorerWords.js, explorerWord.js, and explorerTrail.js
 * (tapestry-explorer-connections #3).
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/3-seen-from.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0006-seen-from.md
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/3-seen-from.test-plan.md (SFL1-SFL5)
 *
 * Stack-free. Expected wording comes dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): SFL1-SFL5 FAIL because WORDS lacks W2/X124/X125, seenFrom lacks routeFrom
 * fallback, and explorerTrail lacks routeSeenFrom / seenByNode support in stepLinks.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const WORDS_MOD = path.join(ROOT, 'src/lib/explorerWords.js');
const WORD_MOD = path.join(ROOT, 'src/lib/explorerWord.js');
const TRAIL_MOD = path.join(ROOT, 'src/lib/explorerTrail.js');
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
  const raw = r && (r['Exact text'] ?? r.Words ?? r.Label ?? r.Sentence);
  assert(raw !== undefined, `words file lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('SFL1: explorerWords.js has W2, X124, and X125 verbatim from the words file', () => {
  delete require.cache[require.resolve(WORDS_MOD)];
  const { WORDS } = require(WORDS_MOD);
  assert(WORDS.W2 === wordsRow('W2')[0], `WORDS.W2 mismatch: got ${show(WORDS.W2)}, want ${show(wordsRow('W2')[0])}`);
  assert(WORDS.X124 === wordsRow('X124')[0], `WORDS.X124 mismatch: got ${show(WORDS.X124)}, want ${show(wordsRow('X124')[0])}`);
  assert(WORDS.X125 === wordsRow('X125')[0], `WORDS.X125 mismatch: got ${show(WORDS.X125)}, want ${show(wordsRow('X125')[0])}`);
});

test('SFL2: seenFrom(concepts, from, routeFrom) prefers valid from, then valid routeFrom, else concepts[0]', () => {
  delete require.cache[require.resolve(WORD_MOD)];
  const { seenFrom } = require(WORD_MOD);
  const concepts = [{ tapestryKey: uuid(1), name: 'nostrhub' }, { tapestryKey: uuid(2), name: 'custom' }, { tapestryKey: uuid(3), name: 'written' }];
  assert(seenFrom(concepts, uuid(3), uuid(2)) === uuid(3), 'explicit valid from wins over routeFrom');
  assert(seenFrom(concepts, uuid(99), uuid(2)) === uuid(2), 'stale from falls back to valid routeFrom');
  assert(seenFrom(concepts, null, uuid(2)) === uuid(2), 'absent from uses valid routeFrom');
  assert(seenFrom(concepts, uuid(99), uuid(88)) === uuid(1), 'both invalid fall back to concepts[0]');
  assert(seenFrom([], uuid(2), uuid(3)) === null, 'empty concepts returns null');
});

test('SFL3: routeSeenFrom(steps) reads concept key only when preceding table is a concept table', () => {
  delete require.cache[require.resolve(TRAIL_MOD)];
  const { routeSeenFrom } = require(TRAIL_MOD);
  assert(typeof routeSeenFrom === 'function', 'explorerTrail.js must export routeSeenFrom');
  const c1 = uuid(10);
  const c2 = uuid(11);
  assert(routeSeenFrom([{ table: 'concepts' }, { concept: c1 }, { table: 'elements' }]) === c1, 'elements table gives concept');
  assert(routeSeenFrom([{ table: 'concepts' }, { concept: c2 }, { table: 'relationships' }]) === c2, 'relationships table gives concept');
  assert(routeSeenFrom([{ table: 'nodes' }]) === null, 'nodes table gives null');
  assert(routeSeenFrom([{ table: 'concepts' }, { concept: c1 }, { table: 'elements' }, { node: uuid(20) }]) === null, 'last step is node not concept table');
});

test('SFL4: stepLinks(trail, seenByNode) remembers chosen seen concept for node steps and /relationships tab', () => {
  delete require.cache[require.resolve(TRAIL_MOD)];
  const { stepLinks } = require(TRAIL_MOD);
  const cCustom = uuid(2);
  const cWritten = uuid(3);
  const wNode = uuid(10);
  const schemaNode = uuid(20);
  const trail = [{ table: 'concepts' }, { concept: cCustom }, { table: 'elements' }, { node: wNode }, { node: schemaNode }];
  const hrefs = stepLinks(trail, new Map([[wNode, cWritten]]));
  assert(hrefs[4] && hrefs[4].includes(`from=${cWritten}`),
    `stepLinks uses seenByNode (${cWritten}) for node step; got ${show(hrefs[4])}`);

  const trailRel = [{ table: 'concepts' }, { concept: cCustom }, { table: 'elements' }, { node: wNode }, { table: 'relationships' }, { relationship: { type: 'HAS_ELEMENT', from: wNode, to: schemaNode } }];
  const hrefsRel = stepLinks(trailRel, new Map([[wNode, cWritten]]));
  assert(hrefsRel[5] && hrefsRel[5].includes(`/relationships?from=${cWritten}`),
    `stepLinks uses seenByNode for /relationships tab step; got ${show(hrefsRel[5])}`);
});

test('SFL5: explorerTrail.js and explorerWord.js remain plain CommonJS', () => {
  for (const file of [WORD_MOD, TRAIL_MOD]) {
    const src = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    assert(!/\bimport\b/.test(src), `${path.basename(file)} must remain CJS without ESM import`);
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-connections #3: Seen from pure logic${NL}`);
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
