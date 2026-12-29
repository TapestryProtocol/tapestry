'use strict';
/**
 * tapestry-explorer-change #16: a property's values from a concept, the pure rules, from the outside. What
 * src/lib/explorerChange.js gives the Properties tab for "Choose a concept" and "Stop taking values from {source}":
 * which control a row takes (propertyRows' values) and the change card's lock (locked.why 'source'), the chooser's rows
 * (sourceChoices), the refused answer's new facts (answerOf's keywords and holds), the panels (propertyFailure's
 * choose and stop places, and enumerated-field on change), the toasts (propertyToast's four outcomes and CH208's three
 * forms), and the element forms' rule for a list of text with a source (inputOf, through formFields and story 20's
 * editRows).
 *
 * Story: engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0016-a-propertys-values-from-a-concept.md (Decisions 5, 6
 *        and 8 to 11; Implementation notes, "Shared rules")
 * Plan:  engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.test-plan.md
 *
 * Stack-free. The fixtures are dog's properties as list-properties gives its rows (valuesFrom) and describe-concept its
 * facts (holdsReference, ADR Decision 3), with each case Decision 6 names: text and a list of text with no source,
 * text and a list of text with one, a number, a group, a property under a group, another author's node, a marked
 * field with and without a source, a number some older write linked, a property linked from a set, and a row the
 * writes' tree does not hold. The words are read from src/lib/explorerWords.js and held to the words file; the three
 * strings the owner approved at the ADR gate and the words file does not hold yet (CH219, CH310 and CH208's "at least"
 * form) are quoted from ADR 0016's "Decisions for the owner", and test/tapestry-explorer-change-lib.test.js (CW12)
 * holds the words file to the same text.
 *
 *   VL1  explorerChange.js stays plain CommonJS with no require, exports sourceChoices, and lists the story's
 *        functions under "Story tapestry-explorer-change #16"
 *   VL2  propertyRows' values: stop on a row with a change control and a source; choose on one with none whose property
 *        can hold a reference (text or a list of text, a marked field too); null on any other row, and with no facts
 *   VL3  propertyRows' locked: { why: 'source' } for a row with a source whose property can hold a reference, unless
 *        marked or a group; null for a linked number
 *   VL4  sourceChoices: the rows whose asSource is null, in the order list-concepts gives them
 *   VL5  answerOf passes keywords (their strings) and holds (a string) on a refused answer, beside node, and on no
 *        other kind
 *   VL6  propertyFailure's choose and stop places: CH212 or CH213 as the title, then by code CH47, CH52 with Try again,
 *        CH214 to CH218, CH192 and CH51; CH43 with the code for anything else, or one of them without its fact; the
 *        re-read where Decision 9 says
 *   VL7  propertyFailure's change place: enumerated-field reads CH310 with the source the refusal names, and re-reads;
 *        CH54 without it
 *   VL8  propertyToast's four outcomes: CH206 (tick, the change), CH207 (the answer's source first), CH210 (tick, the
 *        change), CH211; never CH187
 *   VL9  CH208 after CH206: its form for n, for one, and "at least" when values.beyond; none for 0
 *   VL10 the new-element form (formFields): a list of text with a source picks several, sent as a list in its order (ADR
 *        fibercode-v2/0008, which changes Decision 11); another list with one has no input; text with one keeps its chooser
 *   VL11 story 20's edit form (editRows): the same list picks several, with or without a value; read-only when it holds
 *        anything but texts; a save sends the list when it changed and null when it was emptied
 *
 * EXPECTED at Test Design: VL1 at the missing export sourceChoices; VL2 and VL3 at the values field propertyRows does
 * not give; VL4 at sourceChoices; VL5 at keywords answerOf leaves out; VL6 and VL7 at the title or sentence
 * propertyFailure does not give for these places and codes (WORDS has no CH212 yet); VL8 and VL9 at the outcomes
 * propertyToast does not know; VL10 at the chooser formFields still gives a list with a source. VL11 fails first because
 * editRows is not on this branch: story 20 ("Edit a word") is on staging at 54f216d1f, not yet merged here. Once staging
 * is merged, it fails at staging's editRows giving that field a chooser when it holds no value, until Decision 11's one
 * line in inputOf.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerChange.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const CONCEPT_JS = path.join(ROOT, 'src/lib/explorerConcept.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-change/0016';
const NL = String.fromCharCode(10);
const OTHER = `9a410c3d${'0'.repeat(56)}`;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function lib() {
  delete require.cache[require.resolve(LIB)];
  return require(LIB);
}
function fn(name, what) {
  const mod = lib();
  assert(typeof mod[name] === 'function', `${what}: explorerChange.js exports no function ${name} (${ADR}, Implementation notes, "Shared rules")`);
  return mod[name];
}
function WORDS() {
  delete require.cache[require.resolve(WORDS_JS)];
  return require(WORDS_JS).WORDS;
}

// ── the words file, read at run time, and the three strings ADR 0016's owner gate approved ─────────────────────────

let rowsCache = null;
function wordsRows() {
  if (rowsCache) return rowsCache;
  const rows = new Map();
  let header = null;
  fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  rowsCache = rows;
  return rows;
}
function words(id) {
  const r = wordsRows().get(id);
  assert(r, `the words file has no row ${id}`);
  const q = (String(r.cells['Exact text']).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length, `the words file's row ${id} holds no quoted string`);
  return q;
}
const one = (id) => words(id)[0];
/** ADR 0016, "Decisions for the owner", 3 and 4, approved as drafted on 2026-12-15. */
const ADR_WORDS = Object.freeze({
  CH219: '{property} takes its values from **{source}**, so it stays {type}. Stop taking values from **{source}** first to change what {property} holds.',
  CH310: '{property} takes its values from **{source}**, chosen by another change while this page was open, so it must hold text or a list of text. Stop taking values from **{source}** first, then change what {property} holds.',
  CH208atLeast: 'At least {n} elements of **{concept}** hold a value of {property} that names no element of **{source}**. No element changed.',
});
const fill = (t, v) => Object.entries(v).reduce((s, [k, x]) => s.split(`{${k}}`).join(String(x)), String(t));
const plain = (s) => String(s).split('**').join('');
const said = (t, v) => plain(fill(t, v));
/** A line's words, whether a function gives it as a string (bold marks kept) or as runs or parts [{ text }]. */
function textOf(x) {
  if (x === null || x === undefined) return x;
  if (typeof x === 'string') return plain(x);
  if (Array.isArray(x)) return x.map((p) => (typeof p === 'string' ? plain(p) : (p && p.text) || '')).join('');
  if (typeof x === 'object' && Array.isArray(x.parts)) return textOf(x.parts);
  if (typeof x === 'object' && Array.isArray(x.runs)) return textOf(x.runs);
  return String(x);
}
/** X117's words for a stored type, "number (number)", as the "JSON type" column reads it (CH216's and CH219's {type}). */
function typeWords(type) {
  delete require.cache[require.resolve(CONCEPT_JS)];
  return require(CONCEPT_JS).typeCell(type, WORDS()).text;
}

// ── the fixtures ─────────────────────────────────────────────────────────────────────────────────────────────────

const AUTHOR = 'dd'.repeat(32);
const BREED = { start: 'tk-breed-superset', concept: { tapestryKey: 'tk-dog-breed', name: 'dog breed' } };
const TAGS = { start: 'tk-tag-superset', concept: { tapestryKey: 'tk-tag', name: 'tag' } };
const KENNELS = { start: { tapestryKey: 'tk-kennels', name: 'kennels' }, concept: null };
const row = (k, name, o = {}) => ({
  tapestryKey: k, name, address: `39999:${o.author || AUTHOR}:${k}`, author: o.author || AUTHOR, own: o.own !== false,
  primary: !!o.primary, parents: o.parents || [{ tapestryKey: 'tk-dog-pp', name: 'dog' }], type: o.type || 'string',
  required: !!o.required, description: null, valuesFrom: o.valuesFrom || [],
});
const ROWS = [
  row('tk-dog-pp', 'dog', { primary: true, type: 'object', parents: [{ tapestryKey: 'tk-dog-js', name: 'json schema for dog' }] }),
  row('tk-breed', 'breed', { valuesFrom: [BREED] }),
  row('tk-coat', 'coat'),
  row('tk-toys', 'toys', { type: 'array' }),
  row('tk-tags', 'tags', { type: 'array', valuesFrom: [TAGS] }),
  row('tk-age', 'age', { type: 'integer' }),
  row('tk-owner', 'owner', { type: 'object' }),
  row('tk-phone', 'phone', { parents: [{ tapestryKey: 'tk-owner', name: 'owner' }] }),
  row('tk-microchip', 'microchip', { author: OTHER, own: false }),
  row('tk-name', 'name', { required: true }),
  row('tk-chip', 'chip', { valuesFrom: [BREED] }),
  row('tk-legacy', 'legacy', { type: 'number', valuesFrom: [BREED] }),
  row('tk-kennel', 'kennel', { valuesFrom: [KENNELS] }),
  row('tk-stray', 'stray'),
];
const fact = (property, name, p, type, holdsReference, o = {}) => ({ property, name, path: p, type, required: false, description: null, marked: o.marked || null, enumerates: o.enumerates || null, holdsReference });
const FACTS = {
  concept: { tapestryKey: 'tk-dog', name: 'dog', key: 'dog', slug: 'dog' },
  author: AUTHOR,
  firmware: false,
  properties: [
    fact('tk-breed', 'breed', ['breed'], 'string', 'one', { enumerates: { superset: 'tk-breed-superset', concept: 'tk-dog-breed' } }),
    fact('tk-coat', 'coat', ['coat'], 'string', 'one'),
    fact('tk-toys', 'toys', ['toys'], 'array', 'list'),
    fact('tk-tags', 'tags', ['tags'], 'array', 'list', { enumerates: { superset: 'tk-tag-superset', concept: 'tk-tag' } }),
    fact('tk-age', 'age', ['age'], 'integer', null),
    fact('tk-owner', 'owner', ['owner'], 'object', null),
    fact('tk-phone', 'phone', ['owner', 'phone'], 'string', 'one'),
    fact('tk-microchip', 'microchip', ['microchip'], 'string', 'one'),
    fact('tk-name', 'name', ['name'], 'string', 'one', { marked: 'dog_name' }),
    fact('tk-chip', 'chip', ['chip'], 'string', 'one', { marked: 'dog_chip', enumerates: { superset: 'tk-breed-superset', concept: 'tk-dog-breed' } }),
    fact('tk-legacy', 'legacy', ['legacy'], 'number', null, { enumerates: { superset: 'tk-breed-superset', concept: 'tk-dog-breed' } }),
    fact('tk-kennel', 'kennel', ['kennel'], 'string', 'one', { enumerates: { superset: 'tk-kennels', concept: null } }),
  ],
  schema: {
    node: 'tk-dog-js',
    problem: null,
    document: {
      type: 'object',
      required: ['dog'],
      properties: {
        dog: {
          type: 'object',
          required: ['name'],
          properties: {
            breed: { type: 'string' }, coat: { type: 'string' }, toys: { type: 'array', items: { type: 'string' } },
            tags: { type: 'array', items: { type: 'string' } }, age: { type: 'integer' },
            owner: { type: 'object', properties: { phone: { type: 'string' } } },
            microchip: { type: 'string' }, name: { type: 'string' }, chip: { type: 'string' }, legacy: { type: 'number' }, kennel: { type: 'string' },
          },
        },
      },
    },
  },
};
function modelOf(out, k) {
  if (out instanceof Map) return out.get(k) || null;
  if (Array.isArray(out)) return out.find((m) => m && (m.tapestryKey === k || (m.row && m.row.tapestryKey === k))) || null;
  if (out && typeof out === 'object') return out[k] || null;
  return null;
}
const CTX = { property: 'coat', concept: 'dog', source: 'coat color' };

// ── VL1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

test('VL1: explorerChange.js stays plain CommonJS with no require, exports sourceChoices, and lists the story\'s functions under "Story tapestry-explorer-change #16"', () => {
  const src = fs.readFileSync(LIB, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert(!/\brequire\s*\(/.test(src), `VL1: explorerChange.js holds no require (${ADR}, Implementation notes: "still zero requires")`);
  assert(typeof lib().sourceChoices === 'function', `VL1: explorerChange.js exports sourceChoices (${ADR}, Implementation notes, "Shared rules")`);
  const header = fs.readFileSync(LIB, 'utf8').split('*/')[0];
  const at = header.indexOf('Story tapestry-explorer-change #16');
  const part = at < 0 ? '' : header.slice(at);
  const missing = ['propertyRows', 'answerOf', 'propertyFailure', 'propertyToast', 'inputOf', 'sourceChoices'].filter((n) => !part.includes(n));
  assert(at >= 0 && missing.length === 0, `VL1: the header lists the story's changes under "Story tapestry-explorer-change #16"; ${at < 0 ? 'there is no such heading' : `it does not name ${missing.join(', ')}`}`);
});

// ── VL2 and VL3: a row's control and its lock (Decision 6) ───────────────────────────────────────────────────────

test('VL2: propertyRows\' values: stop with a source, choose on text or a list of text with none, null on every other row and with no facts', () => {
  const out = fn('propertyRows', 'VL2')(ROWS, FACTS);
  const wrong = [];
  const want = {
    'tk-dog-pp': null, 'tk-breed': 'stop', 'tk-coat': 'choose', 'tk-toys': 'choose', 'tk-tags': 'stop', 'tk-age': null, 'tk-owner': null,
    'tk-phone': 'choose', 'tk-microchip': null, 'tk-name': 'choose', 'tk-chip': 'stop', 'tk-legacy': 'stop', 'tk-kennel': 'stop', 'tk-stray': null,
  };
  const why = {
    'tk-dog-pp': 'the primary property', 'tk-breed': 'text with a source', 'tk-coat': 'text with none', 'tk-toys': 'a list of text with none',
    'tk-tags': 'a list of text with a source', 'tk-age': 'a whole number', 'tk-owner': 'a group', 'tk-phone': 'text under a group',
    'tk-microchip': 'another author\'s node', 'tk-name': 'a marked field with none (the drawing\'s name row)', 'tk-chip': 'a marked field with a source',
    'tk-legacy': 'a number some older write linked: stop takes the link out', 'tk-kennel': 'linked from a set', 'tk-stray': 'a row the writes\' tree does not hold',
  };
  for (const [k, v] of Object.entries(want)) {
    const m = modelOf(out, k);
    if (!m) { wrong.push(`${k}: a model`); continue; }
    if (!('values' in m)) { wrong.push(`${k}: the model has values`); continue; }
    if (m.values !== v) wrong.push(`${why[k]} (${k}): ${show(v)}; got ${show(m.values)}`);
  }
  const none = fn('propertyRows', 'VL2')(ROWS, null);
  const any = ROWS.filter((r) => { const m = modelOf(none, r.tapestryKey); return !m || m.values !== null; }).map((r) => r.name);
  if (any.length) wrong.push(`with no facts (the read out or failed) every row's values is null; these are not: ${show(any)}`);
  assert(wrong.length === 0, `VL2 (story AC1, AC2 and AC4; ${ADR} Decision 6): ${wrong.join('; ')}`);
});

test('VL3: propertyRows\' locked: { why: source } for a row with a source that can hold a reference, unless marked or a group; null for a linked number', () => {
  const out = fn('propertyRows', 'VL3')(ROWS, FACTS);
  const wrong = [];
  for (const [k, v, what] of [
    ['tk-breed', { why: 'source' }, 'text with a source'],
    ['tk-tags', { why: 'source' }, 'a list of text with a source'],
    ['tk-kennel', { why: 'source' }, 'text linked from a set'],
    ['tk-chip', { why: 'marked' }, 'a marked field with a source keeps the marked lock'],
    ['tk-owner', { why: 'group', n: 1 }, 'a group keeps its lock'],
    ['tk-legacy', null, 'a linked number, which cannot hold a reference: nothing to keep'],
    ['tk-coat', null, 'text with no source'],
  ]) {
    const m = modelOf(out, k);
    if (!m || show(m.locked) !== show(v)) wrong.push(`${what} (${k}): locked ${show(v)}; got ${show(m && m.locked)}`);
  }
  assert(wrong.length === 0, `VL3 (${ADR} Decisions 6 and 10): ${wrong.join('; ')}`);
});

// ── VL4: the chooser's rows ──────────────────────────────────────────────────────────────────────────────────────

test('VL4: sourceChoices keeps the rows whose asSource is null, in the order list-concepts gives them', () => {
  const sc = fn('sourceChoices', 'VL4');
  const c = (k, name, asSource) => ({ tapestryKey: k, name, address: `39998:${AUTHOR}:${k}`, author: AUTHOR, own: true, names: { singular: name, plural: null }, hasSuperset: asSource !== 'no-superset', description: null, asSource });
  const rows = [c('tk-cat', 'cat', null), c('tk-coat-color', 'coat color', null), c('tk-dog', 'dog', null), c('tk-gc', 'graph context', 'reserved-source'), c('tk-loner', 'loner', 'no-superset'), c('tk-twin', 'twin', 'no-superset'), c('tk-word', 'word', 'reserved-source'), c('tk-zebra', 'zebra', null)];
  const got = sc(rows);
  const keys = (Array.isArray(got) ? got : []).map((r) => r && (r.tapestryKey || (r.row && r.row.tapestryKey)));
  assert(show(keys) === show(['tk-cat', 'tk-coat-color', 'tk-dog', 'tk-zebra']), `VL4 (story AC2; ${ADR} Decision 7, "Which rows"): the concepts enumerate takes, in list-concepts' order; got ${show(keys)}`);
  assert(show(sc([]).map ? sc([]) : null) === show([]), 'VL4: no rows give none');
});

// ── VL5: answerOf ────────────────────────────────────────────────────────────────────────────────────────────────

test('VL5: answerOf passes keywords (their strings) and holds (a string) on a refused answer, beside node, and on no other kind', () => {
  const answerOf = fn('answerOf', 'VL5');
  const wrong = [];
  const a = answerOf(409, { success: false, error: 'x', code: 'refuses-references', input: 'property', keywords: ['enum', 3, 'pattern'] });
  if (a.kind !== 'refused' || show(a.keywords) !== show(['enum', 'pattern'])) wrong.push(`refuses-references keeps keywords' strings; got ${show(a)}`);
  const b = answerOf(409, { success: false, error: 'x', code: 'not-enumerable', input: 'property', holds: 'number' });
  if (b.kind !== 'refused' || b.holds !== 'number') wrong.push(`not-enumerable keeps holds; got ${show(b)}`);
  const c = answerOf(409, { success: false, error: 'x', code: 'enumerated-elsewhere', node: { tapestryKey: 'tk-hair-color', name: 'hair color', author: null } });
  if (c.kind !== 'refused' || !c.node || c.node.name !== 'hair color') wrong.push(`enumerated-elsewhere keeps node; got ${show(c)}`);
  const d = answerOf(409, { success: false, error: 'x', code: 'not-enumerable', holds: 7, keywords: 'enum' });
  if ('holds' in d || 'keywords' in d) wrong.push(`a holds that is not a string, and keywords that are not a list, are left out; got ${show(d)}`);
  const e = answerOf(200, { success: true, data: { keywords: ['enum'], holds: 'number' } });
  if (e.kind !== 'done' || 'keywords' in e || 'holds' in e) wrong.push(`a done answer carries neither; got ${show(e)}`);
  if (JSON.stringify(a).includes('"x"')) wrong.push('never the operation\'s own words');
  assert(wrong.length === 0, `VL5 (${ADR} Decision 5, "answerOf"): ${wrong.join('; ')}`);
});

// ── VL6 and VL7: the panels (Decision 9 and 10) ──────────────────────────────────────────────────────────────────

test('VL6: propertyFailure\'s choose and stop: CH212 or CH213, then by code CH47, CH52, CH214 to CH218, CH192, CH51; CH43 with the code otherwise; the re-read where Decision 9 says', () => {
  const pf = fn('propertyFailure', 'VL6');
  const W = WORDS();
  const wrong = [];
  const title = { choose: said(one('CH212'), { property: 'coat', source: 'coat color' }), stop: said(one('CH213'), { property: 'coat', source: 'coat color' }) };
  const keywords = ['enum', 'pattern'];
  const cases = [
    ['held', { kind: 'held', concepts: ['tk-dog'] }, 'place', said(one('CH47'), { concept: 'dog' }), false],
    ['refuses-references', { kind: 'refused', code: 'refuses-references', input: 'property', keywords }, 'place', said(one('CH214'), { concept: 'dog', property: 'coat', keywords: 'enum and pattern' }), false],
    ['enumerated-elsewhere', { kind: 'refused', code: 'enumerated-elsewhere', node: { tapestryKey: 'tk-hair-color', name: 'hair color', author: null } }, 'place', said(one('CH215'), { property: 'coat', other: 'hair color' }), true],
    ['not-enumerable', { kind: 'refused', code: 'not-enumerable', holds: 'number' }, 'place', said(one('CH216'), { property: 'coat', type: typeWords('number') }), true],
    ['reserved-source', { kind: 'refused', code: 'reserved-source', input: 'source' }, 'place', said(one('CH217'), { property: 'coat', source: 'coat color' }), true],
    ['no-superset', { kind: 'refused', code: 'no-superset', input: 'source' }, 'place', said(one('CH218'), { property: 'coat', source: 'coat color' }), true],
    ['marked-field', { kind: 'refused', code: 'marked-field', node: { tapestryKey: 'tk-coat', name: 'coat', author: null } }, 'place', said(one('CH192'), { property: 'coat', concept: 'dog' }), true],
    ['not-own-node', { kind: 'refused', code: 'not-own-node', node: { tapestryKey: 'tk-coat', name: 'coat', author: OTHER } }, 'place', fill(one('CH51'), { name: 'coat', 'public key': `${OTHER.slice(0, 8)}…` }), true],
  ];
  for (const place of ['choose', 'stop']) {
    for (const [what, answer, , sentence, reread] of cases) {
      const f = pf(answer, place, CTX, W) || {};
      if (textOf(f.title) !== title[place]) wrong.push(`${place}, ${what}: titled ${show(title[place])}; got ${show(textOf(f.title))}`);
      if (textOf(f.sentence) !== sentence) wrong.push(`${place}, ${what}: reads ${show(sentence)}; got ${show(textOf(f.sentence))}`);
      if (!!f.reread !== reread) wrong.push(`${place}, ${what}: reread ${reread}; got ${show(f.reread)}`);
    }
    const rr = pf(cases[1][1], place, CTX, W) || {};
    const monoRuns = Array.isArray(rr.sentence) ? rr.sentence.filter((r) => r && r.mono).map((r) => r.text) : null;
    if (show(monoRuns) !== show(keywords)) wrong.push(`${place}, refuses-references: the sentence comes as fillRuns' runs, each keyword a mono run of its own, joined by a plain "and" (Decision 9); got ${show(monoRuns || rr.sentence)}`);
    const u = pf({ kind: 'unreached' }, place, CTX, W) || {};
    if (textOf(u.title) !== one('CH506') || u.tryAgain !== false || u.reload !== true || u.reread) wrong.push(`${place}, unreached: CH506 title, reload true, tryAgain false, no re-read; got ${show(u)}`);
    for (const [what, answer, code] of [
      ['another code', { kind: 'refused', code: 'tangled-tree' }, 'tangled-tree'],
      ['refuses-references without keywords', { kind: 'refused', code: 'refuses-references' }, 'refuses-references'],
      ['enumerated-elsewhere without node', { kind: 'refused', code: 'enumerated-elsewhere' }, 'enumerated-elsewhere'],
      ['not-enumerable without holds', { kind: 'refused', code: 'not-enumerable' }, 'not-enumerable'],
    ]) {
      const f = pf(answer, place, CTX, W) || {};
      if (textOf(f.title) !== one('CH43') || f.details !== code || (f.sentence !== null && textOf(f.sentence) !== one('CH54'))) wrong.push(`${place}, ${what}: CH43 as the title, the code ${code} under CH53, CH54 (ChangeFailure's own, or given); got ${show(f)}`);
    }
  }
  assert(wrong.length === 0, `VL6 (story AC5; ${ADR} Decision 9): ${wrong.join('; ')}`);
});

test('VL7: propertyFailure\'s change place: enumerated-field reads CH310 under CH190, naming the source the refusal names, and re-reads; CH54 without it', () => {
  const pf = fn('propertyFailure', 'VL7');
  const W = WORDS();
  const wrong = [];
  const f = pf({ kind: 'refused', code: 'enumerated-field', input: 'type', node: { tapestryKey: 'tk-hair-color', name: 'hair color', author: null } }, 'change', { property: 'coat', concept: 'dog' }, W) || {};
  if (textOf(f.title) !== said(one('CH190'), { property: 'coat' })) wrong.push(`titled CH190; got ${show(textOf(f.title))}`);
  const want = said(ADR_WORDS.CH310, { property: 'coat', source: 'hair color' });
  if (textOf(f.sentence) !== want) wrong.push(`reads CH310 ${show(want)}; got ${show(textOf(f.sentence))}`);
  if (f.reread !== true) wrong.push(`re-reads, so the card's lock follows the graph; got ${show(f.reread)}`);
  const g = pf({ kind: 'refused', code: 'enumerated-field', input: 'type' }, 'change', { property: 'coat', concept: 'dog' }, W) || {};
  if (textOf(g.title) !== said(one('CH190'), { property: 'coat' }) || textOf(g.sentence) !== one('CH54')) wrong.push(`without node: CH190's title and CH54; got ${show(g)}`);
  assert(wrong.length === 0, `VL7 (${ADR} Decision 10; owner decision 3): ${wrong.join('; ')}`);
});

// ── VL8 and VL9: the toasts (Decision 8) ─────────────────────────────────────────────────────────────────────────

const REPORT = (stopped) => ({ judged: 3, notJudged: 0, stoppedFitting: { count: stopped, elements: [] }, alreadyNotFitting: { count: 0, elements: [] }, before: { fit: 3, misfit: 0 }, limit: 10000, beyond: false });
const enumerated = (count, { beyond = false, outcome = 'enumerated', sourceName = 'coat color' } = {}) => ({
  outcome,
  property: { property: 'tk-coat', concept: 'tk-dog', field: 'coat', path: ['coat'], type: 'string' },
  source: { concept: 'tk-coat-color', name: sourceName, superset: 'tk-coat-color-superset' },
  allowed: { count: 4, elements: [], more: false },
  values: { judged: 5, notAllowed: { count: count + 7, elements: [] }, limit: 10000, beyond, forProperty: { field: 'dog.coat', count } },
  caughtUp: { added: [], changed: [], removed: [] }, filledIn: [], elements: REPORT(3), letterOutOfDate: false, cacheOutOfDate: false,
  change: outcome === 'enumerated' ? { id: 'tk-change-7', operation: 'graph enumerate', changes: [] } : null,
});
const toastText = (t) => (t && typeof t.template === 'string' ? said(t.template, t.values || {}) : null);

test('VL8: propertyToast\'s four outcomes: CH206 with the tick and the change, CH207 naming the answer\'s source first, CH210 with the tick and the change, CH211; never CH187', () => {
  const pt = fn('propertyToast', 'VL8');
  const W = WORDS();
  const wrong = [];
  const sentence = (id, v) => said(one(id), { property: 'coat', concept: 'dog', ...v });
  const cases = [
    ['enumerated', enumerated(0), CTX, sentence('CH206', { source: 'coat color' }), true, 'tk-change-7'],
    ['already-enumerated', enumerated(0, { outcome: 'already-enumerated', sourceName: 'coat colour' }), CTX, sentence('CH207', { source: 'coat colour' }), false, null],
    ['already-enumerated', { ...enumerated(0, { outcome: 'already-enumerated' }), source: { concept: 'tk-coat-color', name: null, superset: 's' } }, CTX, sentence('CH207', { source: 'coat color' }), false, null],
    ['unenumerated', { outcome: 'unenumerated', property: { property: 'tk-coat' }, source: { concept: 'tk-coat-color', name: 'coat color' }, change: { id: 'tk-change-8' } }, CTX, sentence('CH210', { source: 'coat color' }), true, 'tk-change-8'],
    ['not-enumerated', { outcome: 'not-enumerated', property: { property: 'tk-coat' }, source: null, change: null }, CTX, sentence('CH211', {}), false, null],
  ];
  for (const [outcome, data, ctx, want, tick, change] of cases) {
    const t = pt(outcome, data, ctx, W) || {};
    if (toastText(t) !== want) wrong.push(`${outcome}${outcome === 'already-enumerated' && data.source.name ? ' (the answer\'s source)' : outcome === 'already-enumerated' ? ' (no name in the answer: the chosen row\'s)' : ''}: reads ${show(want)}; got ${show(toastText(t))}`);
    if (t.tick !== tick) wrong.push(`${outcome}: tick ${tick}; got ${show(t.tick)}`);
    if ((t.change && t.change.id) !== (change || undefined) && !(change === null && t.change === null)) wrong.push(`${outcome}: change ${show(change)}; got ${show(t.change)}`);
    if (t.name !== 'coat') wrong.push(`${outcome}: Close names coat (CH64's long form); got ${show(t.name)}`);
    if (toastText(t) && toastText(t).includes(plain(fill(one('CH187'), { n: 3, concept: 'dog' })).slice(0, 20))) wrong.push(`${outcome}: no CH187, the schema did not change`);
  }
  assert(wrong.length === 0, `VL8 (story AC2 and AC4; ${ADR} Decision 8): ${wrong.join('; ')}`);
});

test('VL9: CH208 follows CH206: its form for n, for one, and "at least" when values.beyond; nothing for 0', () => {
  const pt = fn('propertyToast', 'VL9');
  const W = WORDS();
  const wrong = [];
  const head = said(one('CH206'), { property: 'coat', source: 'coat color' });
  const forms = words('CH208');
  const v = { property: 'coat', concept: 'dog', source: 'coat color' };
  for (const [count, beyond, want, what] of [
    [2, false, `${head} ${said(forms[0], { ...v, n: '2' })}`, 'n'],
    [1234, false, `${head} ${said(forms[0], { ...v, n: '1,234' })}`, 'n, written with a comma'],
    [1, false, `${head} ${said(forms[1] || '(the form for one)', v)}`, 'one'],
    [12000, true, `${head} ${said(ADR_WORDS.CH208atLeast, { ...v, n: '12,000' })}`, '"at least" (owner decision 4)'],
    [0, false, head, 'none'],
  ]) {
    const t = pt('enumerated', enumerated(count, { beyond }), CTX, W) || {};
    if (toastText(t) !== want) wrong.push(`${what}, ${count}${beyond ? ', beyond' : ''}: ${show(want)}; got ${show(toastText(t))}`);
  }
  assert(wrong.length === 0, `VL9 (story AC3; ${ADR} Decision 8, "CH208's form"): ${wrong.join('; ')}`);
});

// ── VL10 and VL11: a list of text with a source in the element forms (Decision 11) ──────────────────────────────

const prop = (name, type, o = {}) => ({ property: `tk-p-${name}`, name, path: [name], type, required: false, description: null, marked: null, enumerates: o.enumerates || null, holdsReference: o.holdsReference === undefined ? null : o.holdsReference });
const ELEMENT_PROPS = [
  prop('name', 'string'), prop('slug', 'string'), prop('description', 'string'),
  prop('breed', 'string', { enumerates: { superset: 'tk-breed-superset', concept: 'tk-dog-breed' }, holdsReference: 'one' }),
  prop('colors', 'array', { enumerates: { superset: 'tk-color-superset', concept: 'tk-color' }, holdsReference: 'list' }),
  prop('coat', 'string', { holdsReference: 'one' }),
];
const ELEMENT_SCHEMA = {
  type: 'object',
  required: ['dog'],
  properties: { dog: { type: 'object', required: ['name', 'slug'], properties: { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' }, breed: { type: 'string' }, colors: { type: 'array', items: { type: 'string' } }, coat: { type: 'string' } } } },
};

test('VL10: the new-element form (formFields): a list of text with a source picks several, sent in its order; text with a source keeps its chooser', () => {
  const ff = fn('formFields', 'VL10');
  const entries = ff(ELEMENT_PROPS, ELEMENT_SCHEMA, 'dog');
  const by = Object.fromEntries(entries.map((e) => [e.field, e]));
  const wrong = [];
  if (!by.colors || by.colors.input !== 'choosers' || !by.colors.enumerates || by.colors.enumerates.concept !== 'tk-color') wrong.push(`colors, a list of text with a source, picks several of tk-color; got ${show(by.colors)}`);
  if (ff([prop('colors', 'array', { enumerates: { superset: 'tk-color-superset', concept: 'tk-color' } })], ELEMENT_SCHEMA, 'dog').length) wrong.push('a list that cannot hold a reference gets no input');
  const list = ['tapestry:b', 'tapestry:a', 'tapestry:b'];
  const sent = [fn('fieldsOf', 'VL10')(entries, { colors: list }), fn('fieldsOf', 'VL10')(entries, { colors: [] })];
  if (show(sent) !== show([{ colors: list }, {}])) wrong.push(`a list is sent as chosen, repeats and all, and an empty one left out; got ${show(sent)}`);
  if (!by.breed || by.breed.input !== 'chooser' || !by.breed.enumerates || by.breed.enumerates.concept !== 'tk-dog-breed') wrong.push(`breed, text with a source, keeps its chooser; got ${show(by.breed)}`);
  if (!by.coat || by.coat.input !== 'text') wrong.push(`coat, text with none, a text input; got ${show(by.coat)}`);
  assert(wrong.length === 0, `VL10 (${ADR} Decision 11; owner decision 6): ${wrong.join('; ')}`);
});

test('VL11: story 20\'s edit form (editRows): a list of text with a source picks several, with or without a value; text with a source keeps its chooser', () => {
  const m = lib();
  assert(typeof m.editRows === 'function', `VL11: explorerChange.js has no editRows on this branch: story 20 ("Edit a word", ADR 0020) is on staging at 54f216d1f; merge staging, then this test holds Decision 11's rule over its editRows (${ADR} Decision 11, Implementation notes "Branch")`);
  const wrong = [];
  for (const [what, section] of [['with no value', { name: 'Rex', slug: 'rex' }], ['with a value', { name: 'Rex', slug: 'rex', colors: ['tapestry:00000000-0000-4000-8000-000000000001'] }]]) {
    const rows = m.editRows({ properties: ELEMENT_PROPS, schema: ELEMENT_SCHEMA, sectionKey: 'dog', section, readOnly: [] });
    const by = Object.fromEntries((rows || []).map((r) => [r.field, r]));
    if (!by.colors || by.colors.input !== 'choosers') wrong.push(`${what}: colors picks several; got ${show(by.colors)}`);
    const held = section.colors || [];
    const saves = [held, [...held, 'tapestry:b'], []].map((colors) => m.editFieldsOf(rows, section, { colors }));
    const want = [{}, { colors: [...held, 'tapestry:b'] }, held.length ? { colors: null } : {}];
    if (show(saves) !== show(want)) wrong.push(`${what}: a save sends the list only when it changed, null when emptied: want ${show(want)}, got ${show(saves)}`);
    if (!by.breed || by.breed.input !== 'chooser') wrong.push(`${what}: breed keeps its chooser; got ${show(by.breed)}`);
  }
  const odd = m.editRows({ properties: ELEMENT_PROPS, schema: ELEMENT_SCHEMA, sectionKey: 'dog', section: { name: 'Rex', slug: 'rex', colors: [{ a: 1 }] }, readOnly: [] }).find((r) => r.field === 'colors');
  if (!odd || odd.input !== null) wrong.push(`a list that holds anything but texts stands read-only; got ${show(odd)}`);
  assert(wrong.length === 0, `VL11 (${ADR} Decision 11; owner decision 6): ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #16: a property's values from a concept, the pure rules${NL}`);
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
