'use strict';
/**
 * tapestry-explorer-change #20, "Edit a word": the edit's pure rules in src/lib/explorerChange.js, and its words in
 * src/lib/explorerWords.js, from the outside.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/20-edit-a-word.md (AC1, AC2, AC3, AC5 and AC6's sending
 *        rules; AC9's words)
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0020-edit-a-word.md (Decisions 4, 5, 6 and 10)
 * Plan:  engineering-team/stories/tapestry-explorer-change/20-edit-a-word.test-plan.md
 *
 * Stack-free. Every expected string is read at run time from product-team/guides/tapestry-explorer-design-words.md.
 * The fixture is the drawing's own word, EditWord.dc.html's Rover: an element of dog with a breed (a chooser over the
 * concept breed's elements), a birthday (a date), a weight (a number), whether he is a good boy (Yes or No), a list of
 * toys and an address (read-only), a `tapestry:` value in a text field (read-only), and a home whose values come from a
 * set (enumerates with no concept: read-only).
 *
 * Where the ADR names a result and leaves its field names open, the plan pins them (section "Shapes the plan pins"):
 * sectionEdit's form is { renamable, sentence, nameLine }; editRows gives formFields-like rows, { field, input,
 * required, ... }, input null for a read-only row. A sentence may come back as a string or as parts (the key "in
 * mono"): the tests read its text, with ** and ` marks taken out.
 *
 *   EL1  sectionEdit: fields yes → control and form: renamable from rename; no sentence for the instance's own word, CH21
 *        for another author's, CH252 for firmware's; the line under a plain name CH22 or CH338, none when renamable
 *   EL2  sectionEdit: not-own-node → no control, why CH250 (the key cut to 8 and "…", the concept's key); firmware-node →
 *        CH337; every other code, a person node, a placeholder, and no answer at all → no control and no why
 *   EL3  shortKey: a public key's first 8 characters and "…"
 *   EL4  editRows: slug, name, description, then the JSON Schema's section fields in its order, no field twice; name is
 *        required whatever the schema says; the rest required as the schema's section says
 *   EL5  editRows: read-only rows (input null) for an object, a list, a tapestry: value in a field that is not a chooser,
 *        and enumerates with no concept; a chooser for enumerates with a concept; the slug row has no input
 *   EL6  editRows: a field the JSON Schema names with no property node takes the input its schema type gives; a field
 *        with a property node but none in the JSON Schema is no row
 *   EL7  editSlug: renamedJson's rule
 *   EL8  editFieldsOf: only what changed: an untouched field, a trimmed text equal to the opening, a number equal as JSON,
 *        the same Yes, the same chooser value, all send nothing; an emptied or cleared field that had a value sends null;
 *        an emptied one that had none sends nothing; never name or slug; never a read-only row
 *   EL9  editInputs: node and concept always; nothing changed → { node, concept, fields: {} } exactly; name only when
 *        renamable and it differs once cleaned; tolerate only from "Save anyway"
 *   EW1  WORDS holds CH3, CH21, CH22, CH33, CH46, CH49 (title and sentence), CH51 and CH250 to CH258 (CH258 both its
 *        forms) but the two that retire, with CH337 and CH338 in their places, equal to the words file
 *
 * Story firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 3 and § 7; plan
 * engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md) re-aims three
 * cases. Two of the edit's firmware sentences retire: CH337 takes the place of the line for a section only firmware's
 * file holds, and CH338 the place of the line under firmware's plain name. EL1's line under the name reads CH338, EL2's
 * firmware-node why reads CH337, and EW1 asks WORDS for both. sectionEdit called with two arguments counts as locked
 * (its `locked` defaults to true), so CH252 stays in EL1.
 *   EW2  CH16 is ["· required", "required"]; CH44oneEdit is CH44's one-field edit form, as the words file's Fill slots
 *        cell words it (owner decision 3)
 *
 * EXPECTED at Test Design: EL1 to EL9 fail at the first function explorerChange.js does not export yet (sectionEdit,
 * shortKey, editRows, editSlug, editFieldsOf, editInputs); EW1 at the first id WORDS lacks (CH3); EW2 at CH16, still
 * one string.
 *
 * EXPECTED NOW (pre-implementation, story firmware-safety-switch #3): EL1 fails at firmware's line under the name, still
 * the retired sentence rather than CH338; EL2 at firmware-node's why, still the retired sentence rather than CH337; EW1
 * at "WORDS has no CH337" and "WORDS has no CH338". EL3 to EL9 and EW2 pass.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerChange.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-change/0020';
const NL = String.fromCharCode(10);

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
function wordsModule() {
  delete require.cache[require.resolve(WORDS_JS)];
  return require(WORDS_JS);
}

// ── the words file, read at run time ──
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
const quoted = (cell) => (String(cell).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
function words(id, column = 'Exact text') {
  const r = wordsRows().get(id);
  assert(r, `the words file has no row ${id}`);
  const q = quoted(r.cells[column]);
  assert(q.length, `the words file's row ${id} holds no quoted string in "${column}"`);
  return q;
}
const ONE = (id) => words(id)[0];
const fill = (t, v) => Object.entries(v).reduce((s, [k, x]) => s.split(`{${k}}`).join(String(x)), t);
/** A sentence's text: a string, or parts (strings, or { text } / { children }), with ** and ` marks taken out. */
function flat(x) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x.replace(/\*\*/g, '').replace(/`/g, '');
  if (Array.isArray(x)) return x.map(flat).join('');
  if (typeof x === 'object') return flat(x.text !== undefined ? x.text : x.children !== undefined ? x.children : x.value);
  return String(x);
}

// ── the fixture: Rover, an element of dog, as EditWord.dc.html draws him ──
const AUTHOR = '9a410c3d'.padEnd(64, 'e');
const SHORT = '9a410c3d…';
const prop = (name, type, o = {}) => ({
  property: `tk-p-${name}`, name, path: o.path || [name], type, required: !!o.required, description: o.description || null, marked: null,
  enumerates: o.enumerates || null,
});
const PROPS = [
  prop('name', 'string'), prop('slug', 'string'), prop('description', 'string'),
  prop('breed', 'string', { enumerates: { superset: 'tk-breed-superset', concept: 'tk-breed' } }),
  prop('birthday', 'string'), prop('weight', 'number'), prop('goodBoy', 'boolean'),
  prop('toys', 'array'), prop('address', 'object'), prop('city', 'string', { path: ['address', 'city'] }),
  prop('friend', 'string'), prop('home', 'string', { enumerates: { superset: 'tk-kennels', concept: null } }),
  prop('nickname', 'string'), prop('legacy', 'string'),
];
const SCHEMA = {
  type: 'object',
  required: ['dog'],
  properties: {
    dog: {
      type: 'object',
      required: ['name', 'slug', 'weight'],
      properties: {
        slug: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' },
        breed: { type: 'string' }, birthday: { type: 'string', format: 'date' }, weight: { type: 'number' },
        goodBoy: { type: 'boolean' }, toys: { type: 'array', items: { type: 'string' } },
        address: { type: 'object', properties: { city: { type: 'string' } } },
        friend: { type: 'string' }, home: { type: 'string' }, nickname: { type: 'string' },
        legs: { type: 'integer' }, tail: { type: 'string', format: 'date' },
      },
    },
  },
};
// The section as describe-section answers it: the graph's copy.
const SECTION = {
  name: 'Rover', slug: 'rover', description: 'A good dog.',
  breed: 'tapestry:tk-beagle', birthday: '2021-04-02', weight: 31.5, goodBoy: true,
  toys: ['ball'], address: { city: 'Lyon' }, friend: 'tapestry:tk-cat', home: 'tapestry:tk-kennel-1', nickname: 'Rov',
};
const ORDER = ['slug', 'name', 'description', 'breed', 'birthday', 'weight', 'goodBoy', 'toys', 'address', 'friend', 'home', 'nickname', 'legs', 'tail'];
function rows() {
  return fn('editRows', 'the rows')({ properties: PROPS, schema: SCHEMA, sectionKey: 'dog', section: SECTION, name: 'Rover', slug: 'rover' });
}
const rowOf = (rs, field) => rs.find((r) => r.field === field);

/** describe-section's answer for Rover, with what the case changes. */
const answer = (o = {}) => ({
  node: { tapestryKey: 'tk-rover', name: 'Rover', address: `39999:${AUTHOR}:rover`, author: AUTHOR, own: false, ...(o.node || {}) },
  concept: { tapestryKey: 'tk-dog', name: 'dog', key: 'dog' },
  keptIn: 'beside', whose: 'author', fields: 'yes', rename: 'not-own-node', section: SECTION,
  ...o,
});

// ── EL1 to EL3: who sees "Edit", and the sentence in its place (Decision 4) ──

test('EL1: sectionEdit with fields yes: a control, and its form says whether the name is an input and what stands under the title and the name', () => {
  const sectionEdit = fn('sectionEdit', 'EL1');
  const { WORDS } = wordsModule();
  const own = sectionEdit(answer({ whose: 'own', keptIn: 'json-tag', rename: 'yes', node: { own: true, author: null } }), WORDS);
  assert(own && own.control === true && own.form, `EL1 (${ADR} Decision 4): fields yes gives { control: true, form }; got ${show(own)}`);
  assert(own.form.renamable === true && !flat(own.form.sentence) && !flat(own.form.nameLine), `EL1: the instance's own word: the name is an input, no sentence under the title, no line under the name; got ${show(own.form)}`);

  const author = sectionEdit(answer(), WORDS);
  const fills = { name: 'Rover', 'public key': SHORT };
  assert(author.control === true && author.form.renamable === false, `EL1: another author's word kept beside: a control, the name plain text (rename not-own-node); got ${show(author)}`);
  assert(flat(author.form.sentence) === fill(ONE('CH21'), fills), `EL1: the sentence under the title is CH21, the key cut to 8 and "…"; got ${show(flat(author.form.sentence))}, want ${show(fill(ONE('CH21'), fills))}`);
  assert(flat(author.form.nameLine) === fill(ONE('CH22'), fills), `EL1: the line under the plain name is CH22; got ${show(flat(author.form.nameLine))}`);

  const fw = sectionEdit(answer({ whose: 'firmware', rename: 'firmware-node', node: { own: true, author: 'dd'.repeat(32) } }), WORDS);
  assert(fw.control === true && fw.form.renamable === false, `EL1: firmware's own element with the owner's section: a control, the name plain; got ${show(fw)}`);
  assert(flat(fw.form.sentence) === fill(ONE('CH252'), { name: 'Rover' }), `EL1: firmware's sentence is CH252; got ${show(flat(fw.form.sentence))}`);
  assert(flat(fw.form.nameLine) === fill(ONE('CH338'), { name: 'Rover' }), `EL1: firmware's line under the name is CH338 (ADR firmware-safety-switch/0003 § 3: sectionEdit's nameLine becomes CH338); got ${show(flat(fw.form.nameLine))}, want ${show(fill(ONE('CH338'), { name: 'Rover' }))}`);

  const ownNoRename = sectionEdit(answer({ whose: 'own', keptIn: 'json-tag', rename: 'unreadable-json', node: { own: true } }), WORDS);
  assert(ownNoRename.control === true && ownNoRename.form.renamable === false, `EL1: renamable is rename === 'yes' and nothing else; got ${show(ownNoRename.form)}`);
});

test('EL2: sectionEdit: CH250 for another author\'s section, CH337 for firmware\'s; nothing for every other case', () => {
  const sectionEdit = fn('sectionEdit', 'EL2');
  const { WORDS } = wordsModule();
  const theirs = sectionEdit(answer({ fields: 'not-own-node', section: null }), WORDS);
  const want250 = fill(ONE('CH250'), { name: 'Rover', 'public key': SHORT, 'concept key': 'dog' });
  assert(theirs && theirs.control === false && flat(theirs.why) === want250, `EL2 (${ADR} Decision 4): not-own-node gives { control: false, why: CH250 }; got ${show(theirs)}, want why ${show(want250)}`);
  const fw = sectionEdit(answer({ fields: 'firmware-node', whose: 'firmware', section: null }), WORDS);
  const want337 = fill(ONE('CH337'), { name: 'Rover', 'concept key': 'dog' });
  assert(fw && fw.control === false && flat(fw.why) === want337, `EL2: firmware-node gives CH337 (ADR firmware-safety-switch/0003 § 3: the fields === 'firmware-node' line becomes CH337); got ${show(fw)}, want why ${show(want337)}`);
  const nothing = [
    ['no-section', answer({ fields: 'no-section', section: null })],
    ['unreadable-json', answer({ fields: 'unreadable-json', section: null })],
    ['made-elsewhere', answer({ fields: 'made-elsewhere', section: null })],
    ['not-its-concept', answer({ fields: 'not-its-concept', section: null })],
    ['person-node', answer({ fields: 'person-node', whose: 'person', section: null })],
    ['a person node with the owner\'s section (owner decision 4)', answer({ whose: 'person' })],
    ['a placeholder with the owner\'s section (owner decision 4)', answer({ whose: 'placeholder' })],
    ['no answer (the read is out, or failed)', null],
  ];
  for (const [what, a] of nothing) {
    const got = sectionEdit(a, WORDS);
    assert(got && got.control === false && (got.why === null || got.why === undefined), `EL2: ${what}: { control: false, why: null }; got ${show(got)}`);
  }
});

test('EL3: shortKey is a public key\'s first 8 characters and "…"', () => {
  const shortKey = fn('shortKey', 'EL3');
  assert(shortKey(AUTHOR) === SHORT, `EL3 (${ADR}, "a shortKey(pubkey) for {first 8}…"); got ${show(shortKey(AUTHOR))}`);
});

// ── EL4 to EL6: the form's rows (Decision 5) ──

test('EL4: editRows: slug, name, description, then the section\'s fields in the JSON Schema\'s order; name always required', () => {
  const rs = rows();
  assert(Array.isArray(rs), `EL4: editRows gives a list; got ${show(rs)}`);
  const got = rs.map((r) => r.field);
  assert(show(got) === show(ORDER), `EL4 (${ADR} Decision 5): the rows' order: slug, name, description, then each field schema.properties.dog.properties names, in that order, but name, slug and description; got ${show(got)}, want ${show(ORDER)}`);
  assert(rowOf(rs, 'name').required === true, `EL4: name carries "required" always: the operation needs a name; got ${show(rowOf(rs, 'name'))}`);
  assert(rowOf(rs, 'weight').required === true && rowOf(rs, 'breed').required === false && rowOf(rs, 'description').required === false, `EL4: the rest as the section's required list says; got weight ${show(rowOf(rs, 'weight').required)}, breed ${show(rowOf(rs, 'breed').required)}`);
  const noName = fn('editRows', 'EL4')({ properties: PROPS, schema: { type: 'object', properties: { dog: { type: 'object', required: [], properties: { name: { type: 'string' } } } } }, sectionKey: 'dog', section: SECTION, name: 'Rover', slug: 'rover' });
  assert(rowOf(noName, 'name') && rowOf(noName, 'name').required === true, `EL4: name is required even when the schema does not list it; got ${show(rowOf(noName, 'name'))}`);
});

test('EL5: editRows: read-only rows for an object, a list, a tapestry: value in a field that is not a chooser, and enumerates with no concept', () => {
  const rs = rows();
  const inputOf = (f) => (rowOf(rs, f) || {}).input;
  for (const f of ['toys', 'address', 'friend', 'home', 'slug']) {
    assert(rowOf(rs, f) && !inputOf(f), `EL5 (${ADR} Decision 5, "Read-only rows"): ${f} is a row with no input (input null); got ${show(rowOf(rs, f))}`);
  }
  assert(inputOf('breed') === 'chooser' && rowOf(rs, 'breed').enumerates && rowOf(rs, 'breed').enumerates.concept === 'tk-breed', `EL5: breed, whose values are breed's elements, is a chooser; got ${show(rowOf(rs, 'breed'))}`);
  assert(inputOf('name') === 'text' && inputOf('description') === 'textarea' && inputOf('birthday') === 'date' && inputOf('weight') === 'number' && inputOf('goodBoy') === 'yesno' && inputOf('nickname') === 'text',
    `EL5: each other row takes formFields' input: name text, description textarea, birthday date, weight number, goodBoy yesno, nickname text; got ${show(rs.map((r) => [r.field, r.input]))}`);
  const plain = fn('editRows', 'EL5')({ properties: PROPS, schema: SCHEMA, sectionKey: 'dog', section: { ...SECTION, friend: 'Felix' }, name: 'Rover', slug: 'rover' });
  assert(rowOf(plain, 'friend').input === 'text', `EL5: friend with plain text is a text input; only a tapestry: value makes it read-only; got ${show(rowOf(plain, 'friend'))}`);
});

test('EL6: a field the JSON Schema names with no property node takes its schema type\'s input; one with a property node but none in the schema is no row', () => {
  const rs = rows();
  assert(rowOf(rs, 'legs') && rowOf(rs, 'legs').input === 'integer', `EL6 (${ADR} Decision 5, item 2): legs, an integer in the schema with no property node, takes an integer input; got ${show(rowOf(rs, 'legs'))}`);
  assert(rowOf(rs, 'tail') && rowOf(rs, 'tail').input === 'date', `EL6: tail, a date in the schema with no property node, takes a date input; got ${show(rowOf(rs, 'tail'))}`);
  assert(!rowOf(rs, 'legacy'), `EL6: legacy, a property node the JSON Schema does not name, is no row (rows come from the JSON Schema); got ${show(rowOf(rs, 'legacy'))}`);
  assert(!rowOf(rs, 'city'), `EL6: city, a nested property, is no row of its own; got ${show(rowOf(rs, 'city'))}`);
});

// ── EL7: the slug row (Decision 5) ──

test('EL7: editSlug follows renamedJson\'s rule', () => {
  const editSlug = fn('editSlug', 'EL7');
  const cases = [
    [['rover', 'Rover', 'Rover'], 'rover', 'the name unchanged: the section\'s slug'],
    [['odd-one', 'Oddslug', 'Oddslug'], 'odd-one', 'the name unchanged, a slug of its own: kept'],
    [[undefined, 'Rover', 'Rover'], 'rover', 'the name unchanged, no slug in the section: slugOf(name)'],
    [['rover', 'Rover', 'Rover Two'], 'rover-two', 'a rename, the slug the old name gave: the new name\'s'],
    [['rover', 'Rover', '  Rover   Two '], 'rover-two', 'a rename, trimmed and folded as slugOf does'],
    [['odd-one', 'Oddslug', 'Oddslug Two'], 'odd-one', 'a rename, a slug of its own: unchanged'],
  ];
  for (const [args, want, what] of cases) {
    const got = editSlug(...args);
    assert(got === want, `EL7 (${ADR} Decision 5, "The slug row"): ${what}: editSlug(${args.map(show).join(', ')}) is ${show(want)}; got ${show(got)}`);
  }
});

// ── EL8 and EL9: what a save sends (Decision 6) ──

const OPENING = SECTION;
const UNTOUCHED = { name: 'Rover', description: 'A good dog.', breed: 'tapestry:tk-beagle', birthday: '2021-04-02', weight: '31.5', goodBoy: true, nickname: 'Rov', legs: '', tail: '' };

test('EL8: editFieldsOf sends only what changed; an emptied field that had a value sends null', () => {
  const editFieldsOf = fn('editFieldsOf', 'EL8');
  const rs = rows();
  const none = editFieldsOf(rs, OPENING, UNTOUCHED);
  assert(show(none) === '{}', `EL8 (${ADR} Decision 6): nothing touched sends nothing; got ${show(none)}`);
  const same = editFieldsOf(rs, OPENING, { ...UNTOUCHED, description: '  A good dog.  ', weight: '31.50', goodBoy: 'yes' });
  assert(show(same) === '{}', `EL8: a text equal once trimmed, a number equal as JSON (31.50 is 31.5), the same Yes: nothing; got ${show(same)}`);
  const changed = editFieldsOf(rs, OPENING, { ...UNTOUCHED, description: 'A better dog.', weight: '32', goodBoy: 'no', breed: 'tapestry:tk-collie', legs: '4' });
  assert(show(Object.keys(changed).sort()) === show(['breed', 'description', 'goodBoy', 'legs', 'weight']), `EL8: each changed field, and no other; got ${show(changed)}`);
  assert(changed.description === 'A better dog.' && changed.weight === 32 && changed.goodBoy === false && changed.breed === 'tapestry:tk-collie' && changed.legs === 4, `EL8: each normalized as fieldsOf normalizes it; got ${show(changed)}`);
  const emptied = editFieldsOf(rs, OPENING, { ...UNTOUCHED, nickname: '   ', breed: '', birthday: '' });
  assert(show(emptied) === show({ breed: null, birthday: null, nickname: null }) || (emptied.nickname === null && emptied.breed === null && emptied.birthday === null && Object.keys(emptied).length === 3),
    `EL8 (story owner decision 4): an emptied text, a cleared chooser and an emptied date that had values each send null; got ${show(emptied)}`);
  const clearedNull = editFieldsOf(rs, OPENING, { ...UNTOUCHED, breed: null });
  assert(clearedNull.breed === null, `EL8: a chooser cleared to null sends null; got ${show(clearedNull)}`);
  const neverSet = editFieldsOf(rs, OPENING, { ...UNTOUCHED, legs: '   ' });
  assert(!('legs' in neverSet), `EL8: an emptied field that had no value sends nothing; got ${show(neverSet)}`);
  const named = editFieldsOf(rs, OPENING, { ...UNTOUCHED, name: 'Rover Two', slug: 'rover-two', toys: ['bone'], friend: 'Felix' });
  assert(!('name' in named) && !('slug' in named) && !('toys' in named) && !('friend' in named), `EL8: never name or slug (name goes as name), never a read-only row; got ${show(named)}`);
});

test('EL9: editInputs: node and concept always, fields {} when nothing changed, name only when renamable and changed, tolerate only from Save anyway', () => {
  const editInputs = fn('editInputs', 'EL9');
  const rs = rows();
  const base = { node: 'tk-rover', concept: 'tk-dog', rows: rs, opening: OPENING, values: UNTOUCHED, openingName: 'Rover', typedName: 'Rover', renamable: true };
  const none = editInputs(base);
  assert(show(none) === show({ node: 'tk-rover', concept: 'tk-dog', fields: {} }), `EL9 (${ADR} Decision 6): nothing changed: { node, concept, fields: {} } exactly, so update-node answers unchanged; got ${show(none)}`);
  const spaced = editInputs({ ...base, typedName: '  Rover  ' });
  assert(!('name' in spaced), `EL9: a name equal once cleaned is no rename; got ${show(spaced)}`);
  const renamed = editInputs({ ...base, typedName: '  Rover   Two ' });
  assert(typeof renamed.name === 'string' && renamed.name.trim().replace(/\s+/g, ' ') === 'Rover Two', `EL9: a renamable name that differs is sent as name; got ${show(renamed)}`);
  const plain = editInputs({ ...base, typedName: 'Rover Two', renamable: false });
  assert(!('name' in plain), `EL9: a name that is not renamable is never sent; got ${show(plain)}`);
  const changed = editInputs({ ...base, values: { ...UNTOUCHED, description: 'A better dog.' } });
  assert(show(changed.fields) === show({ description: 'A better dog.' }) && !('description' in changed), `EL9: description goes in fields like any other; got ${show(changed)}`);
  assert(!('tolerate' in changed) || changed.tolerate === false, `EL9: a plain save sends no tolerate; got ${show(changed)}`);
  const anyway = editInputs({ ...base, values: { ...UNTOUCHED, weight: 'heavy' }, tolerate: true });
  assert(anyway.tolerate === true && anyway.fields.weight === 'heavy', `EL9: "Save anyway" resends with tolerate: true; got ${show(anyway)}`);
});

// ── EW1 and EW2: the words (Decision 10) ──

test('EW1: WORDS holds the edit\'s words, equal to the words file', () => {
  const { WORDS } = wordsModule();
  const want = {
    CH3: ONE('CH3'), CH21: ONE('CH21'), CH22: ONE('CH22'), CH33: ONE('CH33'), CH46: ONE('CH46'), CH49: words('CH49'), CH51: ONE('CH51'),
    // firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 7): CH337 and CH338 in the places of the two that retire.
    CH250: ONE('CH250'), CH337: ONE('CH337'), CH252: ONE('CH252'), CH338: ONE('CH338'), CH254: ONE('CH254'), CH255: ONE('CH255'),
    CH256: ONE('CH256'), CH257: ONE('CH257'), CH258: words('CH258'),
  };
  const wrong = [];
  if (words('CH49').length !== 2) wrong.push(`the words file's CH49 holds a title and a sentence; got ${show(words('CH49'))}`);
  if (words('CH258').length !== 2) wrong.push(`the words file's CH258 holds its two forms, after a save that changed the word and after one that changed nothing; got ${show(words('CH258'))}`);
  for (const [id, w] of Object.entries(want)) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (show(WORDS[id]) !== show(w)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(w)} (words file line ${wordsRows().get(id).line})`);
  }
  assert(wrong.length === 0, `EW1 (${ADR} Decision 10; CH337 and CH338, ADR firmware-safety-switch/0003 § 7): ${wrong.join('; ')}`);
});

test('EW2: CH16 holds both its forms; CH44oneEdit is CH44\'s one-field edit form', () => {
  const { WORDS } = wordsModule();
  assert(show(words('CH16')) === show(['· required', 'required']), `EW2: the words file's CH16 holds "· required" and the edit's caption "required"; got ${show(words('CH16'))}`);
  assert(show(WORDS.CH16) === show(['· required', 'required']), `EW2 (${ADR} Decision 10): WORDS.CH16 is ["· required", "required"], FieldInput moving to CH16[0]; got ${show(WORDS.CH16)}`);
  const one = words('CH44', 'Fill slots');
  assert(one.length >= 2 && /save again, or save \{name\} now anyway/.test(one[0]) && one[1] === WORDS.CH44one, `EW2: the words file's CH44 Fill slots cell quotes the edit's one-field form first, then the new element's (WORDS.CH44one); got ${show(one)}`);
  assert(WORDS.CH44oneEdit === one[0], `EW2 (owner decision 3, worded 2026-12-15): WORDS.CH44oneEdit reads ${show(one[0])}; got ${show(WORDS.CH44oneEdit)}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #20: the edit's rules and words${NL}`);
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
