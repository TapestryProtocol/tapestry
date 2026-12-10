'use strict';
/**
 * tapestry-explorer-read #3: the concept page's pure modules under src/lib, the words they hold, and the links the
 * Concepts table's "Sits under" cells carry.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0003-the-concept-page-its-reads-and-its-addresses.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/3-one-concept-its-overview-elements-and-sets.test-plan.md
 *
 * Stack-free. The modules load under node; the words come from product-team/guides/tapestry-explorer-design-words.md,
 * read and parsed at run time, so no expected string is retyped where the words file holds it.
 *
 *   CL1     src/lib/explorerAddress.js and explorerConcept.js are plain CommonJS with no require and no import
 *   CA1     explorerAddress: CONCEPTS_PATH, TABS, conceptPath and tabOf (ADR Decision 5)
 *   CW1     WORDS.X85 holds X85's four strings and WORDS.X79 X79's six (ADR Decision 10)
 *   CW2     WORDS gains this story's ids verbatim
 *   CW3     FILLS gains thisConcept, under, tapestries, elementsOf, setsOf and the two tables' nouns; story 1's stay
 *   CW4     within(template, slot, inner) puts an inner template in a slot, its marks and slots kept
 *   CC1     countWords: X94 and W6, thousands with a comma
 *   CC2     namesLine: X93's second string, or the half of it the header holds, or null
 *   CC3     underLines: X96 for each step, then X97 for outside and under-none, X88 for is-word
 *   CC4     moreWords: the first two names, then X82
 *   CC5     pageOutcome: the four outcomes of Decision 7, a refusal for the gate, and a failure; a malformed key
 *           (400 invalid-input on concept) is not-found (review round 1, Blocking 2)
 *   CC6     byName: names A to Z without case, then as written, then tapestryKey, a row with no name last
 *   CS1     sitsUnderParts gives each bold concept name its tapestryKey, and the bold "word" the answer's word
 *   CC7     underLines gives each bold name of another concept its tapestryKey, and the bold "word" of X97 the
 *           answer's word; this concept's name and X88's "word" carry none (review round 1, Blocking 1)
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-read/0003';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);
const ELLIPSIS_CP = 0x2026;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

/** Deep equality that ignores key order and treats a key holding undefined as absent. */
function same(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort();
    const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
    return same(ka, kb) && ka.every((k) => same(a[k], b[k]));
  }
  return false;
}

// ── the modules ──
function lib(id, name, ...fns) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist yet (${ADR} Implementation notes, Page)`);
  delete require.cache[require.resolve(file)];
  const M = require(file);
  for (const f of fns) assert(typeof M[f] === 'function', `${id}: src/lib/${name}.js exports ${f}() (${PLAN})`);
  return M;
}

// ── the words file, parsed at run time (as test/tapestry-explorer-lib.test.js parses it) ──
let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    if (cells.length !== header.length) throw new Error(`words file line ${i + 1}: ${cells.length} cells under a ${header.length}-column header`);
    if (rows.has(cells[0])) throw new Error(`words file: the id ${cells[0]} starts two rows`);
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = { md, rows };
  return wordsCache;
}
const quoted = (cell) => (String(cell).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
function cell(id, column) {
  const r = wordsFile().rows.get(id);
  assert(r, `the words file has no row with the id ${id}`);
  assert(column in r.cells, `the words file's row ${id} (line ${r.line}) has no column "${column}"`);
  return r.cells[column];
}
function words(id, column = 'Exact text') {
  const q = quoted(cell(id, column));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return q;
}
/** Parts with empty ones dropped and neighbours of the same weight joined, each as { text, bold }. */
function norm(parts) {
  const out = [];
  for (const p of parts || []) {
    if (!p || typeof p.text !== 'string') return [{ text: `not a part: ${show(p)}`, bold: null }];
    if (!p.text) continue;
    const bold = p.bold === true;
    if (out.length && out[out.length - 1].bold === bold) out[out.length - 1].text += p.text;
    else out.push({ text: p.text, bold });
  }
  return out;
}
const marked = (s) => norm(String(s).split('**').map((text, i) => ({ text, bold: i % 2 === 1 })));
const fillLocal = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(v), template);
const plain = (s) => String(s).split('**').join('');

/** What WORDS must gain, read from the words file. */
function expectedWords() {
  return {
    K3: { kind: words('K3', 'Kind line')[0], sentence: words('K3', 'Sentence under the title')[0] },
    L4: words('L4', 'Accessible name')[0],
    W6: words('W6', 'Words'),
    X49: words('X49')[0],
    X50: words('X50')[0],
    X51: words('X51'),
    X79: words('X79'),
    X82: words('X82')[0],
    X85: words('X85'),
    X93: words('X93'),
    X94: words('X94'),
    X95: words('X95')[0],
    X96: words('X96')[0],
    X97: words('X97')[0],
    X98: words('X98'),
    X100: words('X100')[0],
    X102: words('X102'),
    X107: words('X107')[0],
    X108: words('X108')[0],
    X121: words('X121'),
    X148: words('X148')[0],
    X177: words('X177'),
    X183: words('X183'),
    CP4: words('CP4', 'Caption')[0],
  };
}

/** The source with comments taken out. */
const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

// ── CL ──
test('CL1: src/lib/explorerAddress.js and explorerConcept.js are plain CommonJS: module.exports, no require and no import, so the browser takes each through its @tapestry/* alias', () => {
  const wrong = [];
  for (const name of ['explorerAddress', 'explorerConcept']) {
    const file = path.join(LIB_DIR, `${name}.js`);
    if (!fs.existsSync(file)) { wrong.push(`src/lib/${name}.js does not exist yet`); continue; }
    const code = codeOf(fs.readFileSync(file, 'utf8'));
    if (!/module\.exports\s*=/.test(code)) wrong.push(`${name}.js has no module.exports`);
    if (/\brequire\s*\(/.test(code)) wrong.push(`${name}.js requires a module`);
    if (/^\s*(import|export)\b/m.test(code)) wrong.push(`${name}.js is an ES module`);
  }
  assert(wrong.length === 0, `CL1: ${wrong.join('; ')} (${ADR} Implementation notes, Page: "pure CommonJS, each with its alias")`);
});

// ── CA ──
test('CA1: explorerAddress holds CONCEPTS_PATH /explorer/concepts, TABS overview, elements and sets; conceptPath(key, tab) spells Decision 5\'s addresses; tabOf reads a segment back, an empty one as overview and an unknown one as null', () => {
  const A = lib('CA1', 'explorerAddress', 'conceptPath', 'tabOf');
  const key = '0a1b2c3d-0000-4000-8000-000000000001';
  const wrong = [];
  if (A.CONCEPTS_PATH !== '/explorer/concepts') wrong.push(`CONCEPTS_PATH is ${show(A.CONCEPTS_PATH)}`);
  if (!same(A.TABS, ['overview', 'elements', 'sets'])) wrong.push(`TABS is ${show(A.TABS)}`);
  for (const [args, want] of [[[key], `/explorer/concept/${key}`], [[key, 'overview'], `/explorer/concept/${key}`], [[key, 'elements'], `/explorer/concept/${key}/elements`], [[key, 'sets'], `/explorer/concept/${key}/sets`]]) {
    const got = A.conceptPath(...args);
    if (got !== want) wrong.push(`conceptPath(${args.map(show).join(', ')}) is ${show(got)}, want ${show(want)}`);
  }
  for (const [seg, want] of [[undefined, 'overview'], ['', 'overview'], [null, 'overview'], ['elements', 'elements'], ['sets', 'sets'], ['properties', null], ['Elements', null], ['nope', null]]) {
    const got = A.tabOf(seg);
    if (got !== want) wrong.push(`tabOf(${show(seg)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CA1: ${wrong.join('; ')} (${ADR} Decision 5)`);
});

// ── CW ──
test('CW1: WORDS.X85 holds X85\'s four strings and WORDS.X79 X79\'s six, as WORDS.X40 holds two', () => {
  const { WORDS } = lib('CW1', 'explorerWords');
  assert(same(WORDS.X85, words('X85')) && WORDS.X85.length === 4, `WORDS.X85 is X85's four strings (${ADR} Decision 10); got ${show(WORDS.X85)}`);
  assert(same(WORDS.X79, words('X79')) && WORDS.X79.length === 6, `WORDS.X79 is X79's six strings (${ADR} Decision 10); got ${show(WORDS.X79)}`);
});

test('CW2: WORDS gains K3 as { kind, sentence }, L4, W6, X49 to X51, X82, X93 to X98, X100, X102, X107, X108, X121, X148, X177, X183 and CP4, each as the words file holds it, bold marks and slots kept', () => {
  const { WORDS } = lib('CW2', 'explorerWords');
  const wrong = [];
  for (const [id, value] of Object.entries(expectedWords())) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], value)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(value)}`);
  }
  assert(wrong.length === 0, `CW2: ${wrong.length} value(s) differ from the words file: ${wrong.join('; ')} (${ADR} Decision 10)`);
});

test('CW3: FILLS gains thisConcept, under, tapestries (X43\'s own example), elementsOf (X85\'s third form without "Reading " and the ellipsis), setsOf, and the nouns element, elements, set and sets; story 1\'s and story 2\'s fills keep their values', () => {
  const x85 = words('X85')[2];
  assert(x85.startsWith('Reading ') && x85.codePointAt(x85.length - 1) === ELLIPSIS_CP, `the words file's X85 third string starts with "Reading " and ends in U+2026; it reads ${show(x85)}`);
  // The cell quotes "the" before its example, so the example is the quoted string that names tapestries (corrected at
  // Implementation, story #3's Deviations).
  const example = quoted(cell('X43', 'Fill slots')).find((q) => q.includes('tapestries'));
  assert(example === 'the tapestries that list this concept', `X43's Fill slots give "the tapestries that list this concept" as their example; got ${show(example)}`);
  const things = cell('X80', 'Fill slots');
  assert(/\belement\b/.test(things) && /\bset\b/.test(things), `X80's Fill slots name element and set; got ${show(things)}`);
  const want = {
    thisConcept: 'this concept',
    under: 'the concepts this concept sits under',
    tapestries: example,
    elementsOf: x85.slice('Reading '.length, -1),
    setsOf: 'the sets of the concept **{concept}**',
    elementThing: 'element',
    elementThings: 'elements',
    setThing: 'set',
    setThings: 'sets',
    concepts: words('X85')[0].slice('Reading '.length, -1),
    counts: words('B34', 'Words')[1],
    graph: 'this graph',
    thing: 'concept',
    things: 'concepts',
  };
  const { FILLS } = lib('CW3', 'explorerWords');
  const wrong = Object.entries(want).filter(([k, v]) => FILLS[k] !== v).map(([k, v]) => `FILLS.${k} is ${show(FILLS[k])}, want ${show(v)}`);
  assert(wrong.length === 0, `CW3: ${wrong.join('; ')} (${ADR} Decision 10; ${PLAN})`);
});

test('CW4: within(template, slot, inner) puts inner in the slot as written, its bold marks and slots kept, for parts to fill: X43 with elementsOf and dog gives "dog" in bold; X85\'s fourth form with setsOf; an inner holding $& stays as written', () => {
  const M = lib('CW4', 'explorerWords', 'within', 'parts');
  const x43 = words('X43')[0];
  const elementsOf = words('X85')[2].slice('Reading '.length, -1);
  const setsOf = 'the sets of the concept **{concept}**';
  const wrong = [];
  const t1 = M.within(x43, 'name', elementsOf);
  if (t1 !== fillLocal(x43, { name: elementsOf })) wrong.push(`within(X43, 'name', elementsOf) is ${show(t1)}`);
  const p1 = norm(M.parts(t1, { concept: 'dog' }));
  if (!same(p1, marked(fillLocal(x43, { name: elementsOf.replace('{concept}', 'dog') })))) wrong.push(`parts of it with dog are ${show(p1)}`);
  const t2 = M.within(words('X85')[3], 'name', setsOf);
  if (t2 !== fillLocal(words('X85')[3], { name: setsOf })) wrong.push(`within(X85's fourth, 'name', setsOf) is ${show(t2)}`);
  const t3 = M.within('a {x} b', 'x', '$& and $1');
  if (t3 !== 'a $& and $1 b') wrong.push(`within keeps $& as written; got ${show(t3)}`);
  assert(wrong.length === 0, `CW4: ${wrong.join('; ')} (${ADR} Decision 10: "A fill that holds bold and a slot")`);
});

// ── CC: explorerConcept ──
test('CC1: countWords(which, n, WORDS): X94 for sets, properties and elements, W6 for one, thousands with a comma', () => {
  const C = lib('CC1', 'explorerConcept', 'countWords');
  const { WORDS } = lib('CC1', 'explorerWords');
  const x94 = words('X94');
  const w6 = words('W6', 'Words');
  const cases = [
    [['sets', 49], fillLocal(x94[0], { n: '49' })],
    [['properties', 16], fillLocal(x94[1], { n: '16' })],
    [['elements', 1408], fillLocal(x94[2], { n: '1,408' })],
    [['elements', 0], fillLocal(x94[2], { n: '0' })],
    [['sets', 1], w6[0]],
    [['properties', 1], w6[1]],
    [['elements', 1], w6[2]],
    [['sets', 20000], fillLocal(x94[0], { n: '20,000' })],
  ];
  const wrong = [];
  for (const [args, want] of cases) {
    let got;
    try { got = C.countWords(args[0], args[1], WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`countWords(${args.map(show).join(', ')}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC1: ${wrong.join('; ')} (${ADR} Decision 10; story, "Overview": thousands written with a comma)`);
});

test('CC2: namesLine(names, WORDS): both forms fill X93\'s second string; one form alone is its half of it; no form is null', () => {
  const C = lib('CC2', 'explorerConcept', 'namesLine');
  const { WORDS } = lib('CC2', 'explorerWords');
  const x93 = words('X93')[1];
  const [one, two] = x93.split(' · ');
  const cases = [
    [{ singular: 'dog', plural: 'dogs' }, fillLocal(x93, { singular: 'dog', plural: 'dogs' })],
    [{ singular: 'image', plural: null }, fillLocal(one, { singular: 'image' })],
    [{ singular: null, plural: 'nips' }, fillLocal(two, { plural: 'nips' })],
    [{ singular: null, plural: null }, null],
    [null, null],
  ];
  const wrong = [];
  for (const [names, want] of cases) {
    let got;
    try { got = C.namesLine(names, WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`namesLine(${show(names)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC2: ${wrong.join('; ')} (${ADR} Decision 10: "the Names row (X93, the forms the header holds)")`);
});

test('CC3: underLines(placement, name, WORDS): one X96 line a step, A this concept then each step before, the concept names bold and the set names plain; X97 for this concept after an outside chain and alone for under-none; X88 for the word; none for no superset; X84 for a name not read', () => {
  const C = lib('CC3', 'explorerConcept', 'underLines');
  const { WORDS } = lib('CC3', 'explorerWords');
  const x96 = words('X96')[0];
  const x97 = words('X97')[0];
  const x88 = words('X88')[0];
  const x84 = words('X84')[0];
  const node = (tapestryKey, name) => ({ tapestryKey, name });
  const step = (sup, set) => ({ superset: node('s', sup), set: node('t', set) });
  const line = (A, B, sup, set) => fillLocal(x96, { A, B, 'superset of A': sup, 'set of B': set });
  const cases = [
    ['custom nip, outside', { reading: 'outside', chain: [node('w', 'written content')], steps: [step('superset for the concept of custom nips', 'superset for the concept of written content')] }, 'custom nip',
      [line('custom nip', 'written content', 'superset for the concept of custom nips', 'superset for the concept of written content'), fillLocal(x97, { concept: 'custom nip' })]],
    ['json schema, two steps to the word', { reading: 'reaches-word', chain: [node('v', 'validation tool'), node('w', 'word')], steps: [step('superset for the concept of json schemas', 'superset for the concept of validation tools'), step('superset for the concept of validation tools', 'superset for the concept of words')] }, 'json schema',
      [line('json schema', 'validation tool', 'superset for the concept of json schemas', 'superset for the concept of validation tools'), line('validation tool', 'word', 'superset for the concept of validation tools', 'superset for the concept of words')]],
    ['dog, under none', { reading: 'under-none', chain: [], steps: [] }, 'dog', [fillLocal(x97, { concept: 'dog' })]],
    ['the word', { reading: 'is-word', chain: [], steps: [] }, 'word', [x88]],
    ['no superset', { reading: 'no-superset', chain: [], steps: [] }, 'bare', []],
  ];
  const wrong = [];
  for (const [what, placement, name, want] of cases) {
    let got;
    try { got = C.underLines(placement, name, WORDS); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    if (!Array.isArray(got) || got.length !== want.length) { wrong.push(`${what}: want ${want.length} line(s), got ${show(got)}`); continue; }
    want.forEach((w, i) => { if (!same(norm(got[i]), marked(w))) wrong.push(`${what}, line ${i + 1}: want ${show(marked(w))}, got ${show(norm(got[i]))}`); });
  }
  let nameless;
  try { nameless = C.underLines({ reading: 'outside', chain: [node('p', null)], steps: [{ superset: node('s', null), set: node(null, null) }] }, null, WORDS); } catch (err) { nameless = `threw ${err.message}`; }
  const text = Array.isArray(nameless) ? nameless.map((l) => norm(l).map((p) => p.text).join('')) : nameless;
  const wantText = [plain(line(x84, x84, x84, x84)), plain(fillLocal(x97, { concept: x84 }))];
  if (!same(text, wantText)) wrong.push(`names not read: want ${show(wantText)}, got ${show(text)}`);
  assert(wrong.length === 0, `CC3: ${wrong.join('; ')} (${ADR} Decision 10; story, "Under which concepts")`);
});

test('CC4: moreWords(names, WORDS): none is empty; one or two names joined by a comma and a space; more give the first two and X82 with the rest\'s number; a name not read is X84', () => {
  const C = lib('CC4', 'explorerConcept', 'moreWords');
  const { WORDS } = lib('CC4', 'explorerWords');
  const x82 = words('X82')[0];
  const x84 = words('X84')[0];
  const cases = [
    [[], ''],
    [['superset for the concept of dogs'], 'superset for the concept of dogs'],
    [['A', 'B'], 'A, B'],
    [['A', 'B', 'C'], `A, B ${fillLocal(x82, { n: '1' })}`],
    [['A', 'B', 'C', 'D', 'E'], `A, B ${fillLocal(x82, { n: '3' })}`],
    [[null, 'B'], `${x84}, B`],
  ];
  const wrong = [];
  for (const [names, want] of cases) {
    let got;
    try { got = C.moreWords(names, WORDS); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`moreWords(${show(names)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC4: ${wrong.join('; ')} (${ADR} Decision 8: "the first two names in the read's order, joined by a comma and a space, then X82 when more stand")`);
});

test('CC5: pageOutcome(status, body): a row with hasSuperset is concept, one without no-superset; 404 unknown-node and 400 invalid-input on concept are not-found; 409 not-a-concept other-kind; 401 and 403 refused; anything else failed', () => {
  const C = lib('CC5', 'explorerConcept', 'pageOutcome');
  const ok = (row) => ({ success: true, data: { concepts: row ? [row] : [], cursor: null } });
  const cases = [
    [200, ok({ tapestryKey: 'k', name: 'dog', hasSuperset: true }), 'concept'],
    [200, ok({ tapestryKey: 'k', name: 'bare', hasSuperset: false }), 'no-superset'],
    [404, { success: false, code: 'unknown-node', error: 'x' }, 'not-found'],
    [409, { success: false, code: 'not-a-concept', error: 'x' }, 'other-kind'],
    [401, null, 'refused'],
    [403, { success: false, code: 'not-allowed' }, 'refused'],
    [500, null, 'failed'],
    [404, null, 'failed'],
    // A key that is no tapestryKey at all: the read refuses it before any lookup (corrected in review round 1; the
    // owner ruled for the criterion "Addresses" at the round 1 gate).
    [400, { success: false, code: 'invalid-input', input: 'concept', error: 'x' }, 'not-found'],
    [400, { success: false, code: 'invalid-input', input: 'pov', error: 'x' }, 'failed'],
    [400, { success: false, code: 'invalid-input', error: 'x' }, 'failed'],
    [400, { success: false, code: 'unknown-input', input: 'concept', error: 'x' }, 'failed'],
    [200, ok(null), 'failed'],
    [200, null, 'failed'],
    [0, null, 'failed'],
  ];
  const wrong = [];
  for (const [status, body, want] of cases) {
    let got;
    try { got = C.pageOutcome(status, body); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`pageOutcome(${status}, ${show(body)}) is ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CC5: ${wrong.join('; ')} (${ADR} Decision 7; ${PLAN})`);
});

test('CC7: underLines(placement, name, WORDS, wordKey) gives each bold name of another concept its step\'s tapestryKey as key, and the bold "word" of X97 the word\'s key; this concept\'s name, X88\'s "word" and a name or key the read could not give carry none; a plain part carries none', () => {
  const C = lib('CC7', 'explorerConcept', 'underLines');
  const { WORDS } = lib('CC7', 'explorerWords');
  const W = 'wkey-0000';
  const node = (tapestryKey, name) => ({ tapestryKey, name });
  const step = (sup, set) => ({ superset: node('s', sup), set: node('t', set) });
  const x84 = words('X84')[0];
  // Each case: the bold parts of every line, in order, as [text, key], a part with no key as [text].
  const cases = [
    ['custom nip, outside', { reading: 'outside', chain: [node('w', 'written content')], steps: [step('cn', 'wc')] }, 'custom nip',
      [['custom nip'], ['written content', 'w'], ['custom nip'], ['word', W], ['word', W]]],
    ['json schema, two steps to the word', { reading: 'reaches-word', chain: [node('v', 'validation tool'), node(W, 'word')], steps: [step('js', 'vt'), step('vt', 'ws')] }, 'json schema',
      [['json schema'], ['validation tool', 'v'], ['validation tool', 'v'], ['word', W]]],
    ['dog, under none', { reading: 'under-none', chain: [], steps: [] }, 'dog', [['dog'], ['word', W], ['word', W]]],
    ['the word', { reading: 'is-word', chain: [], steps: [] }, 'word', [['word']]],
    ['no superset', { reading: 'no-superset', chain: [], steps: [] }, 'bare', []],
    ['a step with no name, then one with no key', { reading: 'outside', chain: [node('p', null), node(null, 'keyless')], steps: [step('a', 'b'), step('c', 'd')] }, 'custom nip',
      [['custom nip'], [x84], [x84], ['keyless'], ['custom nip'], ['word', W], ['word', W]]],
  ];
  const wrong = [];
  const boldOf = (lines) => lines.flat().filter((p) => p && p.bold === true && p.text !== '').map((p) => (p.key === undefined || p.key === null ? [p.text] : [p.text, p.key]));
  for (const [what, placement, name, want] of cases) {
    let got;
    try { got = C.underLines(placement, name, WORDS, W); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    if (!Array.isArray(got)) { wrong.push(`${what}: not a list of lines: ${show(got)}`); continue; }
    const bold = boldOf(got);
    if (!same(bold, want)) wrong.push(`${what}: bold parts want ${show(want)}, got ${show(bold)}`);
    const keyed = got.flat().filter((p) => p && p.bold !== true && p.key !== undefined && p.key !== null);
    if (keyed.length) wrong.push(`${what}: a plain part carries a key: ${show(keyed)}`);
  }
  let none;
  try { none = C.underLines({ reading: 'under-none', chain: [], steps: [] }, 'dog', WORDS, null); } catch (err) { none = `threw ${err.message}`; }
  if (!Array.isArray(none) || boldOf(none).some((b) => b.length > 1)) wrong.push(`with no word key, the bold "word" carries no key; got ${show(none)}`);
  assert(wrong.length === 0, `CC7: ${wrong.join('; ')} (story, planning call Q3: "Concept names, the counts of sets and elements, and the tabs are links now"; review round 1, Blocking 1)`);
});

test('CC6: byName(rows) gives a new list by name A to Z without case, then as written, then by tapestryKey, a row with no name last, and leaves its input as it was', () => {
  const C = lib('CC6', 'explorerConcept', 'byName');
  const rows = [
    { tapestryKey: 'k5', name: 'validation' },
    { tapestryKey: 'k4', name: null },
    { tapestryKey: 'k3', name: 'Firmware' },
    { tapestryKey: 'k2', name: 'firmware' },
    { tapestryKey: 'k7', name: 'physics' },
    { tapestryKey: 'k1', name: 'physics' },
    { tapestryKey: 'k6', name: 'alpha' },
  ];
  const before = show(rows);
  const got = C.byName(rows);
  const want = ['k6', 'k3', 'k2', 'k1', 'k7', 'k5', 'k4'];
  assert(Array.isArray(got) && same(got.map((r) => r.tapestryKey), want), `CC6: byName gives ${show(want)}; got ${show(got && got.map((r) => r.tapestryKey))} (${ADR} Decision 6: "compared as the Concepts table compares names")`);
  assert(show(rows) === before, 'CC6: byName leaves its input as it was');
});

// ── CS: explorerConcepts.sitsUnderParts ──
test('CS1: sitsUnderParts(placement, WORDS, wordKey) gives each bold concept name its step\'s tapestryKey as key and the bold "word" of X88, X90 and X91 the word\'s key; a plain part has none; the words are story 2\'s', () => {
  const C = lib('CS1', 'explorerConcepts', 'sitsUnderParts');
  const { WORDS } = lib('CS1', 'explorerWords');
  const W = 'wkey-0000';
  const step = (tapestryKey, name) => ({ tapestryKey, name });
  const cases = [
    ['is-word', { reading: 'is-word', chain: [] }, [['word', W]]],
    ['under-none', { reading: 'under-none', chain: [] }, [['word', W]]],
    ['no-superset', { reading: 'no-superset', chain: [] }, []],
    ['reaches-word', { reading: 'reaches-word', chain: [step('g', 'graph'), step(W, 'word')] }, [['graph', 'g'], ['word', W]]],
    ['outside', { reading: 'outside', chain: [step('c', 'custom nip'), step('w', 'written content')] }, [['custom nip', 'c'], ['written content', 'w'], ['word', W]]],
    ['a parent with no name', { reading: 'outside', chain: [step('n', null)] }, [['word', W]]],
  ];
  const wrong = [];
  for (const [what, placement, want] of cases) {
    let parts;
    try { parts = C.sitsUnderParts(placement, WORDS, W); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    const bold = parts.filter((p) => p.bold === true && p.text !== '').map((p) => [p.text, p.key]);
    if (!same(bold, want)) wrong.push(`${what}: bold parts want ${show(want)}, got ${show(bold)}`);
    const keyed = parts.filter((p) => p.bold !== true && p.key !== undefined && p.key !== null);
    if (keyed.length) wrong.push(`${what}: a plain part carries a key: ${show(keyed)}`);
    const before = C.sitsUnderText(placement, WORDS);
    if (parts.map((p) => p.text).join('') !== before) wrong.push(`${what}: the words differ from sitsUnderText's`);
  }
  let none;
  try { none = C.sitsUnderParts({ reading: 'is-word', chain: [] }, WORDS, null); } catch (err) { none = `threw ${err.message}`; }
  const noKey = Array.isArray(none) && none.filter((p) => p.bold === true).every((p) => p.key === null || p.key === undefined);
  if (!noKey) wrong.push(`with no word key, the bold "word" carries no key; got ${show(none)}`);
  assert(wrong.length === 0, `CS1: ${wrong.join('; ')} (${ADR} Decision 9)`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #3: the concept page's modules under src/lib${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
