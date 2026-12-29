'use strict';
/**
 * Unit tests for src/lib/explorerLinks.js and explorerWords.js link copy (tapestry-explorer-connections #4).
 *
 *   Story: engineering-team/stories/tapestry-explorer-connections/4-links-by-key-in-a-word.md
 *   ADR:   engineering-team/decisions/tapestry-explorer-connections/0004-links-by-key-in-a-word.md
 *   Plan:  engineering-team/stories/tapestry-explorer-connections/4-links-by-key-in-a-word.test-plan.md (EL1-EL8)
 *
 * Stack-free. All expected copy read dynamically from product-team/guides/tapestry-explorer-design-words.md.
 *
 * EXPECTED NOW (pre-implementation): EL1-EL8 FAIL because src/lib/explorerLinks.js does not exist yet and
 * explorerWords.js lacks AN9, X41, X142-X145, and FILLS.linkNames.
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const WORDS_MD = path.join(ROOT_DIR, 'product-team/guides/tapestry-explorer-design-words.md');
const MODULE = path.join(ROOT_DIR, 'src/lib/explorerLinks.js');
const WORDS_MOD = path.join(ROOT_DIR, 'src/lib/explorerWords.js');
const NL = String.fromCharCode(10);

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);

let wc = null;
function wordsRow(id, col = 'Exact text') {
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
  assert(r && col in r, `words file lacks ${id}.${col}`);
  return (String(r[col]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}

function loadMod() {
  assert(fs.existsSync(MODULE), 'src/lib/explorerLinks.js does not exist yet');
  delete require.cache[require.resolve(MODULE)];
  return require(MODULE);
}

const uk = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('EL1: src/lib/explorerLinks.js is plain CJS with zero require and zero import', () => {
  assert(fs.existsSync(MODULE), 'explorerLinks.js missing');
  const src = fs.readFileSync(MODULE, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert(!/\brequire\s*\(/.test(src) && !/\bimport\b/.test(src), 'EL1: zero require/import');
});

test('EL2: explorerWords.js holds AN9, X41, X142-X145 verbatim and FILLS.linkNames', () => {
  delete require.cache[require.resolve(WORDS_MOD)];
  const { WORDS, FILLS } = require(WORDS_MOD);
  assert(WORDS.AN9 === wordsRow('AN9', 'Accessible name')[0], `EL2: AN9; got ${show(WORDS.AN9)}`);
  assert(WORDS.X41 === wordsRow('X41')[0], `EL2: X41; got ${show(WORDS.X41)}`);
  assert(WORDS.X142 === wordsRow('X142')[0], `EL2: X142; got ${show(WORDS.X142)}`);
  assert(WORDS.X143 === wordsRow('X143')[0], `EL2: X143; got ${show(WORDS.X143)}`);
  assert(WORDS.X144 === wordsRow('X144')[0], `EL2: X144; got ${show(WORDS.X144)}`);
  assert(WORDS.X145 === wordsRow('X145')[0], `EL2: X145; got ${show(WORDS.X145)}`);
  assert(FILLS.linkNames === 'the linked names', `EL2: FILLS.linkNames; got ${show(FILLS.linkNames)}`);
});

test('EL3: parseValueLink matches whole tapestry:<uuid> and normalizes lowercase', () => {
  const { parseValueLink } = loadMod();
  const k = uk(1).toUpperCase();
  assert(show(parseValueLink(`tapestry:${k}`)) === show({ key: uk(1) }), 'EL3: matches uppercase uuid');
  assert(parseValueLink(`prefix tapestry:${uk(1)}`) === null, 'EL3: rejects prefixed string');
  assert(parseValueLink('tapestry:not-a-uuid') === null, 'EL3: rejects bad uuid');
  assert(parseValueLink(null) === null, 'EL3: handles null');
});

test('EL4: parseTextLinks parses inline, angle-bracket, reference, and autolink references, skipping code spans/blocks', () => {
  const { parseTextLinks } = loadMod();
  const k1 = uk(10);
  const k2 = uk(11);
  const k3 = uk(12);
  const k4 = uk(13);
  const text = [
    `Hello [Observer](tapestry:${k1}), [World](<tapestry:${k2}>), [Ref Text][id1] and <tapestry:${k3}>.`,
    `Skip \`[code](tapestry:${k4})\` and:`,
    '```',
    `[fenced](tapestry:${k4})`,
    '```',
    '',
    `[id1]: tapestry:${k2.toUpperCase()}`,
  ].join('\n');
  const segs = parseTextLinks(text);
  const links = segs.filter((s) => s.type === 'link');
  assert(links.length === 4, `EL4: 4 links outside code; got ${show(links)}`);
  assert(links[0].words === 'Observer' && links[0].key === k1, 'EL4: inline link');
  assert(links[1].words === 'World' && links[1].key === k2, 'EL4: angle bracket inline');
  assert(links[2].words === 'Ref Text' && links[2].key === k2, 'EL4: reference link');
  assert(links[3].words === null && links[3].key === k3, 'EL4: autolink has words: null');
  const joined = segs.map((s) => (s.type === 'text' ? s.text : `[${s.words || s.key}]`)).join('');
  assert(joined.includes(`[code](tapestry:${k4})`) && joined.includes(`[fenced](tapestry:${k4})`), 'EL4: code untouched');
  assert(!links.some((l) => l.key === k4), 'EL4: ignored code key');
});

test('EL5: keysInFields collects sorted unique target keys across values, arrays, and inline text links', () => {
  const { keysInFields } = loadMod();
  const fields = {
    rows: [
      { field: 'glossaryTerms', value: { items: [{ text: `tapestry:${uk(30)}` }, { text: 'plain' }] } },
      { field: 'author', value: { text: `tapestry:${uk(10).toUpperCase()}` } },
      { field: 'description', value: { text: `See [A](tapestry:${uk(20)}) and [B](tapestry:${uk(10)})` } },
      { words: 'X127', form: 1, value: { text: `[Desc](tapestry:${uk(40)})` } },
    ],
  };
  assert(show(keysInFields(fields)) === show([uk(10), uk(20), uk(30), uk(40)]), 'EL5: distinct sorted keys');
  assert(show(keysInFields({ rows: [] })) === show([]), 'EL5: empty rows -> []');
});

test('EL6: accessibleName formats AN9 and returns null when equal case/whitespace-insensitively', () => {
  const { accessibleName } = loadMod();
  const { WORDS } = require(WORDS_MOD);
  assert(accessibleName('World', 'The Loop Count', WORDS) === 'World: The Loop Count', 'EL6: World -> AN9');
  assert(accessibleName('the canonical-measure principle', 'The canonical-measure principle', WORDS) === null,
    'EL6: equal case-insensitively returns null');
  assert(accessibleName('  Observer ', 'observer', WORDS) === null, 'EL6: whitespace/case normalized');
});

test('EL9 [graph-operations-first-slice #137]: namedElement finds the element a readable value names, only in a field with a format', () => {
  const { namedElement } = loadMod();
  const el = { value: 'dutch', tapestryKey: uk(3), name: 'Dutch' };
  const list = [{ concept: uk(1), field: 'breed', source: { tapestryKey: uk(2), name: 'rabbit breed' }, format: 'rabbitBreed.slug', named: [el] }, { concept: uk(1), field: 'plain', source: { tapestryKey: uk(2), name: 'rabbit breed' } }];
  assert(namedElement(list, uk(1), 'breed', 'dutch') === el, 'EL9: the element');
  for (const [f, v] of [['breed', 'rex'], ['breed', 'Dutch'], ['plain', 'dutch'], ['other', 'dutch']]) assert(namedElement(list, uk(1), f, v) === null, `EL9: null for ${f} ${v}`);
  assert(namedElement(null, uk(1), 'breed', 'dutch') === null, 'EL9: no list is safe');
});

test('EL7: enumeratedSource locates matching { concept, field } entry', () => {
  const { enumeratedSource } = loadMod();
  const list = [{ concept: uk(1), field: 'glossaryTerms', source: { tapestryKey: uk(2), name: 'physics glossary entry' } }];
  assert(enumeratedSource(list, uk(1), 'glossaryTerms').name === 'physics glossary entry', 'EL7: found');
  assert(enumeratedSource(list, uk(1), 'other') === null, 'EL7: other field null');
  assert(enumeratedSource(null, uk(1), 'glossaryTerms') === null, 'EL7: null list safe');
});

test('EL8: captionForValue and linksOutcome handle reading, failed, missing, X142, X143, and valid elements', () => {
  const { captionForValue, linksOutcome } = loadMod();
  const src = { tapestryKey: uk(50), name: 'physics glossary entry' };
  const targetIn = { tapestryKey: uk(1), exists: true, name: 'Observer', concepts: [uk(50)] };
  const targetOut = { tapestryKey: uk(2), exists: true, name: 'Other', concepts: [uk(99)] };
  const targetMiss = { tapestryKey: uk(3), exists: false, name: null, concepts: [] };

  assert(captionForValue({ isLink: true, target: null, linkState: 'reading', source: src }) === null, 'EL8: reading -> null (never X144)');
  assert(captionForValue({ isLink: true, target: null, linkState: 'failed', source: src }) === null, 'EL8: failed -> null');
  assert(show(captionForValue({ isLink: false, target: null, linkState: 'in', source: src })) === show({ id: 'X142', concept: 'physics glossary entry' }), 'EL8: X142 plain text');
  assert(show(captionForValue({ isLink: true, target: targetOut, linkState: 'in', source: src })) === show({ id: 'X143', concept: 'physics glossary entry' }), 'EL8: X143 outside concept');
  assert(captionForValue({ isLink: true, target: targetIn, linkState: 'in', source: src }) === null, 'EL8: valid element -> null');
  assert(show(captionForValue({ isLink: true, target: targetMiss, linkState: 'in', source: src })) === show({ id: 'X144' }), 'EL8: X144 missing');
  assert(captionForValue({ isLink: false, target: null, linkState: 'in', source: null }) === null, 'EL8: unenumerated plain text -> null');

  assert(linksOutcome(401, null) === 'refused', 'EL8: 401 refused');
  assert(linksOutcome(403, null) === 'refused', 'EL8: 403 refused');
  assert(linksOutcome(500, { success: false }) === 'failed', 'EL8: 500 failed');
  assert(linksOutcome(200, { success: true, data: { targets: [] } }) === 'in', 'EL8: 200 valid -> in');
});

async function run() {
  let pass = 0; let fail = 0;
  console.log('\n=== tapestry-explorer-links-lib (tapestry-explorer-connections #4) ===');
  for (const t of tests) {
    try { await t.fn(); console.log(`  PASS  ${t.name}`); pass += 1; }
    catch (err) { console.log(`  FAIL  ${t.name}\n        ${err.message}`); fail += 1; }
  }
  console.log(`\ntapestry-explorer-links-lib: ${pass} passed, ${fail} failed`);
  return { pass, fail, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
