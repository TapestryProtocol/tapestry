'use strict';
/**
 * tapestry-explorer-change #18: a concept's properties, the pure rules, from the outside. src/lib/explorerChange.js's
 * functions for who sees what on the Properties card (propertiesWriter, propertyRows, theirsLine), what a change sends
 * (addInputs, changeInputs), the confirm card's rows (confirmRows), the address of CH188 (failsAddress), and answerOf
 * passing on the node a refusal names.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0018-a-concepts-properties.md (Decisions 3, 5, 7 to 9, 11)
 * Plan:  engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.test-plan.md ("Names this plan fixes")
 *
 * Stack-free. The fixtures are dog's properties as list-properties gives its rows and describe-concept its facts, with
 * each case of Decision 5: the primary property, another author's node (microchip), a row outside the writes' tree
 * (stray), a marked field (name), a group with three properties directly under it (owner: phone, email and home, home
 * a group with two, city and rooms), a group with none (collar), a list of text (toys) and a list of whole numbers under
 * a group (home's rooms).
 *
 *   PL1  explorerChange.js stays plain CommonJS with no require, and exports the story's ten functions
 *   PL2  propertiesWriter, in update-property's order: none for a reader who may not write or an author not known yet,
 *        none for no author, not-own for the owner's key or another author's, firmware, else controls
 *   PL3  propertyRows: the primary property, another author's node and a row outside the writes' tree have no
 *        controls; a marked field has change alone; every other row change and remove
 *   PL4  propertyRows' locked: a group with n properties directly under it, a marked field, else null; a group with
 *        none under it is not locked
 *   PL5  propertyRows' current: type, required and description from describe-concept, itemsType read from the JSON
 *        Schema at the property's path (nested too), null when none; enumerates passed on for story 16
 *   PL6  propertyRows with no facts (the facts read out or failed): no row has a control
 *   PL7  theirsLine: null with no other author's row; CH164's first form for one, its key cut to 8; the second form
 *        for two or more, the names joined by "and"
 *   PL8  addInputs: concept, name as typed, type and required always; description only when not blank; parent only
 *        for a group; schema.items only for a list
 *   PL9  changeInputs: the property, then only what differs from current: type, items, items null when it stops being
 *        a list, required, description trimmed (empty takes it out); nothing differs → no key but property
 *   PL10 confirmRows: every removed entry after the first as { name, parent }, ten at most with the rest in more;
 *        held is elements.stillHold.count
 *   PL11 failsAddress adds choice=fails to an Elements tab address and keeps every other part, graph included
 *   PL12 answerOf passes node on a refused answer whose body has one, and on no other kind; propertyFailure and
 *        propertyToast are functions (their words are held by the page suite)
 *
 * EXPECTED at Test Design: PL1 at the first missing export (propertiesWriter); PL2 to PL11 at the function
 * explorerChange.js does not export yet; PL12 at node missing from answerOf's refused answer.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerChange.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-change/0018';
const NL = String.fromCharCode(10);
const OTHER = `9a410c3d${'0'.repeat(56)}`;
const OTHER2 = `7c22aa01${'1'.repeat(56)}`;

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

// ── the words file, read at run time ─────────────────────────────────────────────────────────────────────────────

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
const fill = (t, v) => Object.entries(v).reduce((s, [k, x]) => s.split(`{${k}}`).join(String(x)), t);
const plain = (s) => String(s).split('**').join('');
/** A line's words, whether a function gives it as a string (bold marks kept) or as parts [{ text, bold }]. */
function textOf(x) {
  if (x === null || x === undefined) return x;
  if (typeof x === 'string') return plain(x);
  if (Array.isArray(x)) return x.map((p) => (typeof p === 'string' ? p : (p && p.text) || '')).join('');
  if (typeof x === 'object' && Array.isArray(x.parts)) return textOf(x.parts);
  return String(x);
}

// ── the fixtures ─────────────────────────────────────────────────────────────────────────────────────────────────

const AUTHOR = 'dd'.repeat(32);
const row = (k, name, o = {}) => ({
  tapestryKey: k, name, address: `39999:${o.author || AUTHOR}:${k}`, author: o.author || AUTHOR, own: o.own !== false,
  primary: !!o.primary, parents: o.parents || [{ tapestryKey: 'tk-dog-pp', name: 'dog' }], type: o.type || 'string',
  required: !!o.required, description: o.description || null, valuesFrom: o.valuesFrom || [],
});
const ROWS = [
  row('tk-dog-pp', 'dog', { primary: true, type: 'object', parents: [{ tapestryKey: 'tk-dog-js', name: 'json schema for dog' }] }),
  row('tk-breed', 'breed', { description: 'The breed of the dog.', valuesFrom: [{ start: 'tk-breed-superset', concept: { tapestryKey: 'tk-dog-breed', name: 'dog breed' } }] }),
  row('tk-microchip', 'microchip', { author: OTHER, own: false }),
  row('tk-name', 'name', { required: true }),
  row('tk-owner', 'owner', { type: 'object', description: 'Who looks after the dog.' }),
  row('tk-phone', 'phone', { parents: [{ tapestryKey: 'tk-owner', name: 'owner' }] }),
  row('tk-email', 'email', { parents: [{ tapestryKey: 'tk-owner', name: 'owner' }] }),
  row('tk-home', 'home', { type: 'object', parents: [{ tapestryKey: 'tk-owner', name: 'owner' }] }),
  row('tk-city', 'city', { parents: [{ tapestryKey: 'tk-home', name: 'home' }] }),
  row('tk-rooms', 'rooms', { type: 'array', parents: [{ tapestryKey: 'tk-home', name: 'home' }] }),
  row('tk-collar', 'collar', { type: 'object' }),
  row('tk-toys', 'toys', { type: 'array' }),
  row('tk-stray', 'stray', { type: 'string' }),
];
const fact = (property, name, p, type, o = {}) => ({ property, name, path: p, type, required: !!o.required, description: o.description || null, marked: o.marked || null, enumerates: o.enumerates || null });
const FACTS = {
  concept: { tapestryKey: 'tk-dog', name: 'dog', key: 'dog', slug: 'dog' },
  author: AUTHOR,
  firmware: false,
  properties: [
    fact('tk-breed', 'breed', ['breed'], 'string', { description: 'The breed of the dog.', enumerates: { superset: 'tk-breed-superset', concept: 'tk-dog-breed' } }),
    fact('tk-microchip', 'microchip', ['microchip'], 'string'),
    fact('tk-name', 'name', ['name'], 'string', { required: true, marked: 'dog_name' }),
    fact('tk-owner', 'owner', ['owner'], 'object', { description: 'Who looks after the dog.' }),
    fact('tk-phone', 'phone', ['owner', 'phone'], 'string'),
    fact('tk-email', 'email', ['owner', 'email'], 'string'),
    fact('tk-home', 'home', ['owner', 'home'], 'object'),
    fact('tk-city', 'city', ['owner', 'home', 'city'], 'string', { required: true }),
    fact('tk-rooms', 'rooms', ['owner', 'home', 'rooms'], 'array'),
    fact('tk-collar', 'collar', ['collar'], 'object'),
    fact('tk-toys', 'toys', ['toys'], 'array'),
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
            breed: { type: 'string', description: 'The breed of the dog.' },
            microchip: { type: 'string' },
            name: { type: 'string' },
            owner: {
              type: 'object',
              description: 'Who looks after the dog.',
              properties: {
                phone: { type: 'string' }, email: { type: 'string' },
                home: { type: 'object', required: ['city'], properties: { city: { type: 'string' }, rooms: { type: 'array', items: { type: 'integer' } } } },
              },
            },
            collar: { type: 'object', properties: {} },
            toys: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
  },
};
/** The model propertyRows gives a row, whether it answers a Map, an object keyed by tapestryKey, or a list. */
function modelOf(out, k) {
  if (out instanceof Map) return out.get(k) || null;
  if (Array.isArray(out)) return out.find((m) => m && (m.tapestryKey === k || (m.row && m.row.tapestryKey === k))) || null;
  if (out && typeof out === 'object') return out[k] || null;
  return null;
}

// ── PL1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

const EXPORTS = ['propertiesWriter', 'propertyRows', 'theirsLine', 'addInputs', 'changeInputs', 'confirmRows', 'propertyFailure', 'propertyToast', 'failsAddress', 'answerOf'];

test('PL1: explorerChange.js stays plain CommonJS with no require, and exports the story\'s functions', () => {
  const src = fs.readFileSync(LIB, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert(!/\brequire\s*\(/.test(src), `explorerChange.js holds no require (${ADR}, Implementation notes: "still zero requires")`);
  const mod = lib();
  const missing = EXPORTS.filter((n) => typeof mod[n] !== 'function');
  assert(missing.length === 0, `PL1: explorerChange.js exports no function ${missing.join(', ')} (${ADR}, Implementation notes, "Shared rules")`);
  const header = fs.readFileSync(LIB, 'utf8').split('*/')[0];
  assert(/tapestry-explorer-change #18/.test(header) && EXPORTS.slice(0, 9).every((n) => header.includes(n)), `PL1: its header lists them under "Story tapestry-explorer-change #18"`);
});

// ── PL2 to PL6: who sees what (Decision 5) ───────────────────────────────────────────────────────────────────────

test('PL2: propertiesWriter answers none, not-own, firmware or controls, in update-property\'s order', () => {
  const pw = fn('propertiesWriter', 'PL2');
  const cases = [
    [{ role: 'visitor', authorAs: 'assistant', firmware: false }, 'none', 'a reader who may not write'],
    [{ role: null, authorAs: 'assistant', firmware: false }, 'none', 'no role'],
    [{ role: 'owner', authorAs: null, firmware: false }, 'none', 'the author not known yet'],
    [{ role: 'owner', authorAs: undefined, firmware: true }, 'none', 'the author not known yet, firmware'],
    [{ role: 'owner', authorAs: 'none', firmware: false }, 'none', 'no author recorded (CH163 has none to name)'],
    [{ role: 'owner', authorAs: 'owner', firmware: false }, 'not-own', 'the owner\'s own key'],
    [{ role: 'admin', authorAs: 'another', firmware: false }, 'not-own', 'another author\'s key'],
    [{ role: 'owner', authorAs: 'another', firmware: true }, 'not-own', 'another author before firmware'],
    [{ role: 'owner', authorAs: 'assistant', firmware: true }, 'firmware', 'firmware\'s concept'],
    [{ role: 'owner', authorAs: 'assistant', firmware: false }, 'controls', 'the owner on an own concept'],
    [{ role: 'admin', authorAs: 'assistant', firmware: false }, 'controls', 'an admin on an own concept'],
  ];
  const wrong = cases.map(([input, want, what]) => { const got = pw(input); return got === want ? null : `${what}: want ${want}, got ${show(got)}`; }).filter(Boolean);
  assert(wrong.length === 0, `PL2 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

test('PL3: propertyRows: the primary property, another author\'s node and a row outside the writes\' tree have no controls; a marked field has change alone', () => {
  const out = fn('propertyRows', 'PL3')(ROWS, FACTS);
  const wrong = [];
  const at = (k) => { const m = modelOf(out, k); if (!m) wrong.push(`no model for ${k}`); return m || {}; };
  const pp = at('tk-dog-pp');
  if (pp.primary !== true || pp.change || pp.remove) wrong.push(`the primary property: primary, no change, no remove; got ${show(pp)}`);
  for (const k of ['tk-microchip', 'tk-stray']) { const m = at(k); if (m.change || m.remove) wrong.push(`${k}: no controls; got ${show(m)}`); }
  const nm = at('tk-name');
  if (nm.change !== true || nm.remove !== false) wrong.push(`a marked field: change alone; got ${show({ change: nm.change, remove: nm.remove })}`);
  for (const k of ['tk-breed', 'tk-owner', 'tk-phone', 'tk-home', 'tk-city', 'tk-collar', 'tk-toys']) {
    const m = at(k);
    if (m.change !== true || m.remove !== true) wrong.push(`${k}: change and remove; got ${show({ change: m.change, remove: m.remove })}`);
    if (m.primary === true) wrong.push(`${k} is not the primary property`);
  }
  assert(wrong.length === 0, `PL3 (${ADR} Decision 5, propertyRows): ${wrong.join('; ')}`);
});

test('PL4: propertyRows\' locked: a group with n properties directly under it, a marked field, else null', () => {
  const out = fn('propertyRows', 'PL4')(ROWS, FACTS);
  const lockOf = (k) => { const m = modelOf(out, k); return m ? m.locked : 'no model'; };
  const wrong = [];
  const want = [['tk-owner', { why: 'group', n: 3 }], ['tk-home', { why: 'group', n: 2 }], ['tk-name', { why: 'marked' }], ['tk-collar', null], ['tk-breed', null], ['tk-toys', null], ['tk-city', null]];
  for (const [k, w] of want) {
    const got = lockOf(k);
    const same = w === null ? got === null : got && got.why === w.why && (w.n === undefined || got.n === w.n);
    if (!same) wrong.push(`${k}: locked ${show(w)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `PL4 (${ADR} Decision 5: a group counts the properties directly under it, one more key on the same path, as update-property's P.childrenOf does): ${wrong.join('; ')}`);
});

test('PL5: propertyRows\' current: type, required and description from the facts, itemsType from the JSON Schema at the property\'s path; enumerates passed on', () => {
  const out = fn('propertyRows', 'PL5')(ROWS, FACTS);
  const wrong = [];
  const want = {
    'tk-breed': { type: 'string', itemsType: null, required: false, description: 'The breed of the dog.' },
    'tk-name': { type: 'string', itemsType: null, required: true, description: null },
    'tk-toys': { type: 'array', itemsType: 'string', required: false, description: null },
    'tk-rooms': { type: 'array', itemsType: 'integer', required: false, description: null },
    'tk-city': { type: 'string', itemsType: null, required: true, description: null },
    'tk-owner': { type: 'object', itemsType: null, required: false, description: 'Who looks after the dog.' },
  };
  for (const [k, w] of Object.entries(want)) {
    const m = modelOf(out, k);
    const c = m && m.current;
    const got = c ? { type: c.type, itemsType: c.itemsType === undefined ? null : c.itemsType, required: c.required, description: c.description === undefined ? null : c.description } : null;
    if (show(got) !== show(w)) wrong.push(`${k}: current ${show(w)}; got ${show(got)}`);
  }
  const breed = modelOf(out, 'tk-breed');
  if (!breed || show(breed.enumerates) !== show({ superset: 'tk-breed-superset', concept: 'tk-dog-breed' })) wrong.push(`breed's enumerates from the facts, for story 16; got ${show(breed && breed.enumerates)}`);
  assert(wrong.length === 0, `PL5 (${ADR} Decision 5, current): ${wrong.join('; ')}`);
});

test('PL6: propertyRows with no facts gives no row a control', () => {
  const pr = fn('propertyRows', 'PL6');
  const wrong = [];
  for (const facts of [null, undefined]) {
    const out = pr(ROWS, facts);
    for (const r of ROWS) {
      const m = modelOf(out, r.tapestryKey);
      if (m && (m.change || m.remove)) wrong.push(`${show(facts)}: ${r.name} has a control; got ${show(m)}`);
    }
  }
  assert(wrong.length === 0, `PL6 (${ADR} Decision 4: no control shows until the page knows the operation would take it): ${wrong.join('; ')}`);
});

test('PL7: theirsLine: null with no other author\'s row; CH164\'s first form for one; its second for two or more, the names joined by "and"', () => {
  const tl = fn('theirsLine', 'PL7');
  const { WORDS } = wordsModule();
  const ch164 = words('CH164');
  const wrong = [];
  const own = ROWS.filter((r) => r.own);
  if (tl(own, WORDS) !== null) wrong.push(`no other author's row: null; got ${show(tl(own, WORDS))}`);
  const one = textOf(tl(ROWS, WORDS));
  const wantOne = fill(ch164[0], { author: '9a410c3d…', property: 'microchip' });
  if (one !== wantOne) wrong.push(`one row: ${show(wantOne)}; got ${show(one)}`);
  const two = [...ROWS, row('tk-tattoo', 'tattoo', { author: OTHER2, own: false })];
  const gotTwo = textOf(tl(two, WORDS));
  const wantTwo = fill(ch164[1], { properties: 'microchip and tattoo' });
  if (gotTwo !== wantTwo) wrong.push(`two rows: ${show(wantTwo)}; got ${show(gotTwo)}`);
  assert(wrong.length === 0, `PL7 (${ADR} Decision 5, theirsLine; words file CH164): ${wrong.join('; ')}`);
});

// ── PL8 and PL9: what a change sends (Decisions 7 and 8) ─────────────────────────────────────────────────────────

test('PL8: addInputs sends concept, name, type and required always; description only when not blank; parent for a group; items for a list', () => {
  const ai = fn('addInputs', 'PL8');
  const base = { name: 'coat', type: 'string', itemsType: 'string', required: false, description: '', parent: null };
  const cases = [
    [base, { concept: 'tk-dog', name: 'coat', type: 'string', required: false }, 'the form as it opens, a name typed'],
    [{ ...base, name: '  coat  ' }, { concept: 'tk-dog', name: '  coat  ', type: 'string', required: false }, 'the name as typed: the operation trims it'],
    [{ ...base, required: true, description: 'The colour of its coat.' }, { concept: 'tk-dog', name: 'coat', type: 'string', required: true, description: 'The colour of its coat.' }, 'required, and a description'],
    [{ ...base, description: '   ' }, { concept: 'tk-dog', name: 'coat', type: 'string', required: false }, 'a blank description is not sent'],
    [{ ...base, parent: 'tk-owner' }, { concept: 'tk-dog', name: 'coat', type: 'string', required: false, parent: 'tk-owner' }, 'under a group'],
    [{ ...base, type: 'array', itemsType: 'integer' }, { concept: 'tk-dog', name: 'coat', type: 'array', required: false, schema: { items: { type: 'integer' } } }, 'a list of whole numbers'],
    [{ ...base, type: 'integer', itemsType: 'integer' }, { concept: 'tk-dog', name: 'coat', type: 'integer', required: false }, 'not a list: no items, whatever the list\'s choice holds'],
  ];
  const canon = (o) => show(Object.keys(o).sort().reduce((x, k) => { x[k] = o[k]; return x; }, {}));
  const wrong = cases.map(([values, want, what]) => { const got = ai(values, 'tk-dog'); return canon(got || {}) === canon(want) ? null : `${what}: want ${canon(want)}, got ${show(got)}`; }).filter(Boolean);
  assert(wrong.length === 0, `PL8 (${ADR} Decision 7, "What is sent"): ${wrong.join('; ')}`);
});

test('PL9: changeInputs sends the property and only what differs from current; nothing differs gives the property alone', () => {
  const ci = fn('changeInputs', 'PL9');
  const breed = { property: 'tk-breed', type: 'string', itemsType: null, required: false, description: 'The breed of the dog.' };
  const toys = { property: 'tk-toys', type: 'array', itemsType: 'string', required: false, description: null };
  const v = (cur, o) => ({ type: cur.type, itemsType: cur.itemsType, required: cur.required, description: cur.description === null ? '' : cur.description, ...o });
  const cases = [
    [breed, v(breed, {}), { property: 'tk-breed' }, 'nothing differs'],
    [breed, v(breed, { required: true }), { property: 'tk-breed', required: true }, 'required alone'],
    [breed, v(breed, { type: 'integer' }), { property: 'tk-breed', type: 'integer' }, 'the type alone'],
    [breed, v(breed, { type: 'array', itemsType: 'string' }), { property: 'tk-breed', type: 'array', schema: { items: { type: 'string' } } }, 'it becomes a list'],
    [toys, v(toys, { itemsType: 'number' }), { property: 'tk-toys', schema: { items: { type: 'number' } } }, 'the list\'s item type alone'],
    [toys, v(toys, { type: 'string' }), { property: 'tk-toys', type: 'string', schema: { items: null } }, 'it stops being a list: no item type stays'],
    [breed, v(breed, { description: '  Which breed.  ' }), { property: 'tk-breed', description: 'Which breed.' }, 'the description, trimmed'],
    [breed, v(breed, { description: '   ' }), { property: 'tk-breed', description: '' }, 'an emptied description takes it out'],
    [breed, v(breed, { description: ' The breed of the dog. ' }), { property: 'tk-breed' }, 'the same description with spaces round it is no change'],
  ];
  const canon = (o) => show(Object.keys(o).sort().reduce((x, k) => { x[k] = o[k]; return x; }, {}));
  const wrong = cases.map(([cur, values, want, what]) => { const got = ci(cur, values); return canon(got || {}) === canon(want) ? null : `${what}: want ${canon(want)}, got ${show(got)}`; }).filter(Boolean);
  assert(wrong.length === 0, `PL9 (${ADR} Decision 8, "What is sent"): ${wrong.join('; ')}`);
});

// ── PL10 and PL11: the confirm card and CH188 (Decisions 9 and 11) ───────────────────────────────────────────────

test('PL10: confirmRows lists every removed entry after the first as { name, parent }, ten at most, the rest in more; held is the count still holding', () => {
  const cr = fn('confirmRows', 'PL10');
  const { WORDS } = wordsModule();
  const p = (field, at) => ({ property: `tk-${field}`, field, path: at, parent: null, type: 'string' });
  const owner = { outcome: 'would-remove', removed: [p('owner', ['owner']), p('phone', ['owner', 'phone']), p('home', ['owner', 'home']), p('city', ['owner', 'home', 'city'])], elements: { stillHold: { count: 4, elements: [] } } };
  const wrong = [];
  const a = cr(owner, WORDS);
  if (show(a && a.rows) !== show([{ name: 'phone', parent: 'owner' }, { name: 'home', parent: 'owner' }, { name: 'city', parent: 'home' }])) wrong.push(`owner's rows, in the answer's order, each with the field it sits under; got ${show(a && a.rows)}`);
  if (!a || a.more !== 0 || a.held !== 4) wrong.push(`more 0 and held 4; got ${show(a && { more: a.more, held: a.held })}`);
  const alone = cr({ outcome: 'would-remove', removed: [p('breed', ['breed'])], elements: { stillHold: { count: 0, elements: [] } } }, WORDS);
  if (!alone || show(alone.rows) !== show([]) || alone.held !== 0) wrong.push(`a property with nothing under it: no rows, held 0; got ${show(alone)}`);
  const many = { outcome: 'would-remove', removed: [p('owner', ['owner']), ...Array.from({ length: 12 }, (_, i) => p(`f${i + 1}`, ['owner', `f${i + 1}`]))], elements: { stillHold: { count: 1, elements: [] } } };
  const m = cr(many, WORDS);
  if (!m || !Array.isArray(m.rows) || m.rows.length !== 10 || m.rows[0].name !== 'f1' || m.rows[9].name !== 'f10' || m.more !== 2 || m.held !== 1) wrong.push(`twelve under it: the first ten, more 2 (CH57), held 1; got ${show(m && { n: m.rows && m.rows.length, first: m.rows && m.rows[0], more: m.more, held: m.held })}`);
  assert(wrong.length === 0, `PL10 (${ADR} Decision 9, confirmRows): ${wrong.join('; ')}`);
});

test('PL11: failsAddress adds choice=fails to an Elements tab address and keeps every other part, graph included', () => {
  const fa = fn('failsAddress', 'PL11');
  const parse = (s) => { const u = new URL(String(s), 'https://x.example'); return { path: u.pathname, q: [...u.searchParams.entries()].sort() }; };
  const wrong = [];
  for (const [given, wantPath, wantQ] of [
    ['/explorer/concept/tk-dog/elements', '/explorer/concept/tk-dog/elements', [['choice', 'fails']]],
    ['/explorer/concept/tk-dog/elements?graph=tk-tap', '/explorer/concept/tk-dog/elements', [['choice', 'fails'], ['graph', 'tk-tap']]],
    ['/explorer/concept/tk-dog/elements?graph=tk-tap&route=c.tk-dog&choice=passes&sort=marks', '/explorer/concept/tk-dog/elements', [['choice', 'fails'], ['graph', 'tk-tap'], ['route', 'c.tk-dog'], ['sort', 'marks']]],
  ]) {
    const got = parse(fa(given));
    if (got.path !== wantPath || show(got.q) !== show(wantQ.sort())) wrong.push(`${given}: want ${wantPath} with ${show(wantQ)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `PL11 (${ADR} Decision 11, failsAddress): ${wrong.join('; ')}`);
});

// ── PL12: answerOf's node (Decision 3) ───────────────────────────────────────────────────────────────────────────

test('PL12: answerOf passes node on a refused answer whose body has one, and on no other kind', () => {
  const ao = lib().answerOf;
  const node = { tapestryKey: 'tk-microchip', name: 'microchip', author: OTHER };
  const wrong = [];
  const r = ao(409, { success: false, error: 'the operation\'s words', code: 'not-own-node', node }, null);
  if (!r || r.kind !== 'refused' || r.code !== 'not-own-node' || show(r.node) !== show(node)) wrong.push(`refused not-own-node keeps its node; got ${show(r)}`);
  if (r && Object.values(r).some((v) => v === 'the operation\'s words')) wrong.push('the operation\'s words are never passed on');
  const m = ao(409, { success: false, error: 'x', code: 'marked-field', node: { tapestryKey: 'tk-name', name: 'name', author: null } }, null);
  if (!m || m.kind !== 'refused' || !m.node || m.node.name !== 'name') wrong.push(`refused marked-field keeps its node; got ${show(m)}`);
  const none = ao(409, { success: false, error: 'x', code: 'has-properties' }, null);
  if (!none || none.kind !== 'refused' || (none.node !== undefined && none.node !== null)) wrong.push(`a refusal with no node has none; got ${show(none)}`);
  const held = ao(403, { success: false, error: 'x', code: 'protected-concept', node }, null);
  if (!held || held.kind !== 'held' || 'node' in held) wrong.push(`only a refused answer carries node; held got ${show(held)}`);
  for (const name of ['propertyFailure', 'propertyToast']) if (typeof lib()[name] !== 'function') wrong.push(`explorerChange.js exports ${name}`);
  assert(wrong.length === 0, `PL12 (${ADR} Decisions 3, 10 and 11): ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #18: a concept's properties, the pure rules${NL}`);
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
