'use strict';
/**
 * tapestry-explorer-change #11: rename a concept, and delete one. The pure rules in src/lib/explorerChange.js and the
 * story's words in src/lib/explorerWords.js, from the outside.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0011-rename-and-delete-a-concept.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.test-plan.md
 *
 * Stack-free. Every expected string is read at run time from product-team/guides/tapestry-explorer-design-words.md.
 * A rule may give its words as a string, as { template, values } or as parts [{ text }]: textOf reads each the same,
 * so the tests pin the words and not the shape (the ADR names each function's inputs, not the shape of its words).
 *
 *   RL1  explorerChange.js still has no require, and exports the ten functions of ADR 0011's "Shared rules"
 *   RL2  conceptControls: the ADR's table row by row (Decision 2): no role, no identity, firmware (before authorAs),
 *        name-keyed, the assistant's, the owner's key's, no author, another author's
 *   RL3  renameDiff: each typed name cleaned and lowercased as update-concept stores names, compared with the concept's
 *   RL4  renameLabel: CH282's three forms, the name and plural as typed
 *   RL5  keyLine: CH281's two forms, by whether the slug is stored, the slug and key as the page read them; the line
 *        does not change as the reader types (guide, "The rename form")
 *   RL6  renameBox: the concept being renamed is never a row; the repeat is ignored; CH283 for one other concept or
 *        more; each row "Open the concept {name}" (CH149); taken false and no new row; null with no other concept
 *   RL7  renameToast: CH284's first form when the singular changed, its second when only the plural did; CH285 after it
 *        when letterOutOfDate; the change entry for "See the change"; Close named CH153; a tick
 *   RL8  renameRefusalPlace: bad-name under the input it names, name-keyed under Name, every other answer in the panel
 *   RL9  conceptDeleteOutcome: confirm, blocked with every reason in order, deleted with letters and change, gone, and
 *        story 7's gate, held, unreached and refused
 *   RL10 conceptDeleteRows: decision 47's order (core nodes in the Core nodes tab's order, relationships, properties,
 *        tags); no header row; a doubled role two rows, a missing one none; a relationship's near end by its part's
 *        name; past 10 rows the rest in `more`
 *   RL11 conceptBlockedRows: one row per reason in order, each kind's form of CH293, CH295, CH124 or CH296, its count
 *        in X94, W6 or L20's words, the forms for one, the first one or two nodes, and the Elements or Sets control
 *   RW1  WORDS holds CH12, CH13, CH124 and CH280 to CH303 as the words file quotes them, several forms as arrays
 *   RW2  CH281 holds its two live forms alone: its three retired forms are no strings (owner decision 1)
 *
 * EXPECTED at Test Design: RL1 to RL11 fail at the first function explorerChange.js does not export yet; RW1 at the
 * first id WORDS lacks (CH12); RW2 at WORDS holding no CH281.
 * Depends on story 15 (Loom A12.6, not yet on staging): RL7 reads CH153, and RL6 CH149, from the words file, which
 * hold them once story 15 merges; until then those two fail at the words file even once the rules exist.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerChange.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-change/0011';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function lib(what) {
  assert(fs.existsSync(LIB), `${what}: src/lib/explorerChange.js does not exist`);
  delete require.cache[require.resolve(LIB)];
  return require(LIB);
}
function fn(mod, name, what) {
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
/** The quoted strings of a row's words column ("Exact text", or "Words" for the W ids), in order. */
function words(id) {
  const r = wordsRows().get(id);
  assert(r, `the words file has no row with the id ${id}${['CH144', 'CH149', 'CH153', 'CH154'].includes(id) ? ' (story 15, Loom A12.6, brings it: merge staging once story 15 is on it)' : ''}`);
  const cell = r.cells['Exact text'] !== undefined ? r.cells['Exact text'] : r.cells.Words;
  const q = (String(cell).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string`);
  return q;
}
const ONE = (id) => words(id)[0];
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), String(template));
const plain = (s) => String(s).split('**').join('');
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
const same = (a, b) => show(a) === show(b);

/** A rule's words, whatever their shape: a string, { template, values } (with `name` beside them), { line }, or parts. */
function textOf(x, extra = {}) {
  if (x === null || x === undefined) return null;
  if (typeof x === 'string') return x;
  if (Array.isArray(x)) return x.map((p) => (typeof p === 'string' ? p : p && p.text !== undefined ? p.text : '')).join('');
  if (typeof x === 'object' && typeof x.template === 'string') return fill(x.template, { ...(x.values || {}), ...(x.name !== undefined ? { name: x.name } : {}), ...extra });
  if (typeof x === 'object' && x.line !== undefined) return textOf(x.line, extra);
  if (typeof x === 'object' && x.label !== undefined) return textOf(x.label, extra);
  if (typeof x === 'object' && x.text !== undefined) return textOf(x.text, extra);
  return null;
}
const said = (x, extra) => { const t = textOf(x, extra); return t === null ? null : flat(plain(t)); };

/** The WORDS the rules take: the module's, as the page passes them. */
function W() { return wordsModule().WORDS; }

// ── RL1: the module ──────────────────────────────────────────────────────────────────────────────────────────────

const NEW = ['conceptControls', 'renameDiff', 'renameLabel', 'keyLine', 'renameBox', 'renameToast', 'renameRefusalPlace', 'conceptDeleteOutcome', 'conceptDeleteRows', 'conceptBlockedRows'];

test('RL1: explorerChange.js has still no require, and exports the ten rules story 11 adds', () => {
  const src = fs.readFileSync(LIB, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const wrong = [];
  if (/\brequire\s*\(/.test(src)) wrong.push('it requires nothing: the browser loads it through @tapestry/explorerChange (ADR 0004; ADR 0011 Decision 4, "explorerChange.js stays free of requires")');
  const m = lib('RL1');
  for (const name of NEW) if (typeof m[name] !== 'function') wrong.push(`it exports ${name}`);
  assert(wrong.length === 0, `RL1 (${ADR}, Implementation notes): ${wrong.join('; ')}`);
});

// ── RL2: who sees which control ──────────────────────────────────────────────────────────────────────────────────

const facts = (o = {}) => ({
  tapestryKey: 'tk-cat', name: 'cat', names: { singular: 'cat', plural: 'cats' }, own: true, hasSuperset: true,
  authorAs: 'assistant', firmware: false, nameKeyed: false, key: 'cat', slug: 'cat', keyFollowsName: false, slugFollowsName: false, ...o,
});

test('RL2: conceptControls follows the ADR\'s table row by row, firmware before whose it is', () => {
  const conceptControls = fn(lib('RL2'), 'conceptControls', 'RL2');
  const cases = [
    ['the owner on the assistant\'s concept', 'owner', facts(), { rename: true, delete: true }],
    ['an admin on the assistant\'s concept', 'admin', facts(), { rename: true, delete: true }],
    ['the owner\'s own key', 'owner', facts({ authorAs: 'owner' }), { rename: false, delete: true }],
    ['no author', 'admin', facts({ authorAs: 'none' }), { rename: false, delete: true }],
    ['another author', 'owner', facts({ authorAs: 'another', own: false }), { rename: false, delete: false }],
    ['a firmware concept, made with the assistant\'s key', 'owner', facts({ firmware: true }), { rename: false, delete: false }],
    ['a firmware concept whose author reads as the owner', 'owner', facts({ firmware: true, authorAs: 'owner' }), { rename: false, delete: false }],
    ['a concept the server finds by its name', 'owner', facts({ nameKeyed: true, name: 'goal set', names: { singular: 'goal set', plural: 'goal sets' } }), { rename: false, delete: false }],
    ['a row with no identity facts', 'owner', { tapestryKey: 'tk-cat', name: 'cat', names: { singular: 'cat', plural: 'cats' }, own: true, hasSuperset: true }, { rename: false, delete: false }],
    ['no row', 'owner', null, { rename: false, delete: false }],
    ['a signed-in reader who may not write', 'signed-in', facts(), { rename: false, delete: false }],
    ['a reader with no role', null, facts(), { rename: false, delete: false }],
    ['a guest', 'guest', facts(), { rename: false, delete: false }],
  ];
  const wrong = [];
  for (const [what, role, row, want] of cases) {
    const got = conceptControls(role, row);
    const two = got && { rename: got.rename === true, delete: got.delete === true };
    if (!two || !same(two, want)) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL2 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

// ── RL3 to RL5: the rename form's words ──────────────────────────────────────────────────────────────────────────

test('RL3: renameDiff cleans and lowercases each typed name before comparing it with the concept\'s', () => {
  const renameDiff = fn(lib('RL3'), 'renameDiff', 'RL3');
  const names = { singular: 'cat', plural: 'cats' };
  const cases = [
    [{ name: 'cat', plural: 'cats' }, { name: false, plural: false }],
    [{ name: '  Cat ', plural: 'CATS' }, { name: false, plural: false }],
    [{ name: 'barn   cat', plural: 'cats' }, { name: true, plural: false }],
    [{ name: 'cat', plural: 'kitties' }, { name: false, plural: true }],
    [{ name: 'barn cat', plural: 'barn cats' }, { name: true, plural: true }],
  ];
  const wrong = [];
  for (const [typed, want] of cases) {
    const got = renameDiff(names, typed);
    if (!got || got.name !== want.name || got.plural !== want.plural) wrong.push(`${show(typed)}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL3 (${ADR} Decision 4, "What differs"): ${wrong.join('; ')}`);
});

test('RL4: renameLabel gives CH282\'s form for a new name, for a new plural alone, and while neither differs', () => {
  const m = lib('RL4');
  const renameLabel = fn(m, 'renameLabel', 'RL4');
  const f = words('CH282');
  const cases = [
    [{ name: 'barn cat', plural: 'barn cats' }, { name: true, plural: true }, fill(f[0], { concept: 'cat', name: 'barn cat' })],
    [{ name: 'barn cat', plural: 'cats' }, { name: true, plural: false }, fill(f[0], { concept: 'cat', name: 'barn cat' })],
    [{ name: 'cat', plural: 'kitties' }, { name: false, plural: true }, fill(f[1], { concept: 'cat', plural: 'kitties' })],
    [{ name: 'cat', plural: 'cats' }, { name: false, plural: false }, fill(f[2], { concept: 'cat' })],
  ];
  const wrong = [];
  for (const [typed, diff, want] of cases) {
    const got = said(renameLabel('cat', typed, diff, W()));
    if (got !== want) wrong.push(`${show(typed)}: want ${show(want)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL4 (${ADR} Decision 4; CH282): ${wrong.join('; ')}`);
});

test('RL5: keyLine gives CH281\'s first form for a stored slug and its second for one that follows the name, and does not change as the reader types', () => {
  const keyLine = fn(lib('RL5'), 'keyLine', 'RL5');
  const f = words('CH281');
  const preview = (k, s) => ({ key: k, slug: s, plural: '', description: '' });
  const wrong = [];
  const stored = facts({ name: 'cat', key: 'cat', slug: 'feline' });
  const want0 = plain(fill(f[0], { slug: 'feline', key: 'cat', concept: 'cat' }));
  for (const [typed, pv] of [[{ name: 'cat', plural: 'cats' }, preview('cat', 'cat')], [{ name: 'barn cat', plural: 'barn cats' }, preview('barnCat', 'barn-cat')]]) {
    const got = said(keyLine(stored, 'cat', typed, pv, W()));
    if (got !== want0) wrong.push(`slug stored, typed ${show(typed.name)}: want ${show(want0)}, got ${show(got)}`);
  }
  const follows = facts({ name: 'puppy', names: { singular: 'puppy', plural: 'puppies' }, key: 'puppy', slug: 'puppy', slugFollowsName: true });
  const want1 = plain(fill(f[1], { key: 'puppy', concept: 'puppy', slug: 'puppy' }));
  for (const [typed, pv] of [[{ name: 'puppy', plural: 'puppies' }, preview('puppy', 'puppy')], [{ name: 'young dog', plural: 'young dogs' }, preview('youngDog', 'young-dog')]]) {
    const got = said(keyLine(follows, 'puppy', typed, pv, W()));
    if (got !== want1) wrong.push(`slug follows the name, typed ${show(typed.name)}: want ${show(want1)}, got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL5 (${ADR} Decision 4 as the owner's decision 1 narrows it; guide, "The rename form": "The line does not change as the reader types"): ${wrong.join('; ')}`);
});

// ── RL6: the box under Name ──────────────────────────────────────────────────────────────────────────────────────

const AUTHOR = '3c'.repeat(32);
const OTHER = '9a'.repeat(32);
const match = (key, singular, plural, o = {}) => ({
  tapestryKey: key, name: singular, address: `39998:${o.author || AUTHOR}:${singular}`, author: o.author || AUTHOR, own: o.own !== false,
  kind: 'word', concepts: [], inConcept: null, names: { singular, plural }, firmware: o.firmware === true,
});
const lookup = (matches, repeat = null, total = matches.length) => ({ pov: { name: 'everyone' }, name: 'pet', concept: null, wordKey: 'tk-word', total, matches, repeat, cursor: null });

test('RL6: renameBox lists every other concept of the name, never the one renamed, with CH283 and "Open the concept {name}", and blocks nothing', () => {
  const renameBox = fn(lib('RL6'), 'renameBox', 'RL6');
  const ctx = { typed: 'pet', self: 'tk-cat', concept: 'cat' };
  const wrong = [];
  const self = match('tk-cat', 'cat', 'pets');
  const pet = match('tk-pet', 'pet', 'pets');
  const theirs = match('tk-pet-2', 'Pet', 'Pets', { author: OTHER, own: false });
  if (renameBox(lookup([]), ctx, W()) !== null) wrong.push('no match: null');
  if (renameBox(lookup([self], self), ctx, W()) !== null) wrong.push('only the concept renamed matches (it is the repeat too): null');
  const one = renameBox(lookup([self, pet], self), ctx, W());
  if (!one) wrong.push('one other concept: a box');
  else {
    const first = fill(words('CH283')[0], { name: 'pet', concept: 'cat' });
    if (said(one.first) !== first) wrong.push(`one other concept: first reads ${show(first)}; got ${show(said(one.first))}`);
    if (!Array.isArray(one.rows) || one.rows.length !== 1 || one.rows[0].key !== 'tk-pet') wrong.push(`one other concept: one row, pet's; got ${show(one.rows && one.rows.map((r) => r.key))}`);
    else if (said(one.rows[0].controlText) !== fill(ONE('CH149'), { name: 'pet' })) wrong.push(`pet's row opens it, "${fill(ONE('CH149'), { name: 'pet' })}" (CH149); got ${show(one.rows[0].controlText)}`);
    if (one.taken !== false) wrong.push(`taken is false: the box blocks nothing (decision 46); got ${show(one.taken)}`);
    if (one.newRow !== null && one.newRow !== undefined) wrong.push(`no new row: a rename makes no node; got ${show(one.newRow)}`);
  }
  const two = renameBox(lookup([pet, theirs, self], null, 3), ctx, W());
  if (!two) wrong.push('two other concepts: a box');
  else {
    const first = fill(words('CH283')[1], { n: 2, name: 'pet', concept: 'cat' });
    if (said(two.first) !== first) wrong.push(`two other concepts: first reads ${show(first)}, counting the rows without the one renamed; got ${show(said(two.first))}`);
    const keys = (two.rows || []).map((r) => r.key).sort();
    if (!same(keys, ['tk-pet', 'tk-pet-2'])) wrong.push(`two other concepts: their two rows; got ${show(keys)}`);
  }
  assert(wrong.length === 0, `RL6 (${ADR} Decision 5; decision 46): ${wrong.join('; ')}`);
});

// ── RL7 and RL8: the answers ─────────────────────────────────────────────────────────────────────────────────────

const CHANGE = { id: 'tk-change-1', at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph update-concept', changes: [] };
const updated = (singular, plural, changed, o = {}) => ({
  outcome: 'updated',
  concept: { conceptHeader: 'tk-cat', nodes: {}, address: `39998:${AUTHOR}:cat`, names: { singular, plural }, slug: 'cat', key: 'cat', description: null, hasLetter: !!o.letter },
  changed, letterOutOfDate: !!o.letter, change: CHANGE,
});

test('RL7: renameToast says the rename in CH284\'s form for it, adds CH285 when the letter is out of date, and carries the change and CH153', () => {
  const renameToast = fn(lib('RL7'), 'renameToast', 'RL7');
  const f = words('CH284');
  const cases = [
    ['a new name and plural', updated('barn cat', 'barn cats', ['name', 'plural']), plain(fill(f[0], { old: 'cat', concept: 'barn cat', plural: 'barn cats' })), 'barn cat'],
    ['a new name alone', updated('barn cat', 'cats', ['name']), plain(fill(f[0], { old: 'cat', concept: 'barn cat', plural: 'cats' })), 'barn cat'],
    ['a new plural alone', updated('cat', 'kitties', ['plural']), plain(fill(f[1], { concept: 'cat', plural: 'kitties' })), 'cat'],
    ['a new name, the letter out of date', updated('barn cat', 'barn cats', ['name', 'plural'], { letter: true }), `${plain(fill(f[0], { old: 'cat', concept: 'barn cat', plural: 'barn cats' }))} ${plain(fill(ONE('CH285'), { concept: 'barn cat' }))}`, 'barn cat'],
  ];
  const wrong = [];
  for (const [what, data, want, now] of cases) {
    const t = renameToast(data, 'cat', W());
    if (!t) { wrong.push(`${what}: a toast`); continue; }
    if (said(t) !== want) wrong.push(`${what}: reads ${show(want)}; got ${show(said(t))}`);
    const id = t.change && (t.change.id || (t.change.to && String(t.change.to)));
    if (!id || !String(id).includes('tk-change-1')) wrong.push(`${what}: "See the change" opens the entry the operation recorded; got ${show(t.change)}`);
    if (said(t.closeLabel) !== fill(ONE('CH153'), { concept: now })) wrong.push(`${what}: Close is named "${fill(ONE('CH153'), { concept: now })}" (CH153); got ${show(t.closeLabel)}`);
    if (t.tick === false) wrong.push(`${what}: the toast keeps its tick`);
  }
  assert(wrong.length === 0, `RL7 (${ADR} Decision 6, step 5): ${wrong.join('; ')}`);
});

test('RL8: renameRefusalPlace puts bad-name under its input, name-keyed under Name, and every other answer in the panel', () => {
  const place = fn(lib('RL8'), 'renameRefusalPlace', 'RL8');
  const cases = [
    [{ kind: 'refused', code: 'bad-name', input: 'plural' }, 'plural'],
    [{ kind: 'refused', code: 'bad-name', input: 'name' }, 'name'],
    [{ kind: 'refused', code: 'name-keyed', input: 'name' }, 'name'],
    [{ kind: 'refused', code: 'key-in-use', input: 'name', holder: { tapestryKey: 'tk-kennel', name: 'kennel', key: 'dogHouse' } }, 'panel'],
    [{ kind: 'refused', code: 'unknown-concept', input: 'concept' }, 'panel'],
    [{ kind: 'refused', code: 'not-own-concept' }, 'panel'],
    [{ kind: 'held' }, 'panel'],
    [{ kind: 'unreached' }, 'panel'],
    [{ kind: 'refused', code: null }, 'panel'],
  ];
  const wrong = [];
  for (const [a, want] of cases) if (place(a) !== want) wrong.push(`${show(a)}: ${want}; got ${show(place(a))}`);
  assert(wrong.length === 0, `RL8 (${ADR} Decision 6, "Refused"): ${wrong.join('; ')}`);
});

// ── RL9 to RL11: the delete ──────────────────────────────────────────────────────────────────────────────────────

const SECRET = 'cat per design D19: run graph delete-concept --with-links';
const part = (role, key, name) => ({ role, tapestryKey: key, name, address: `39999:${AUTHOR}:${key}`, author: AUTHOR, own: true, hasLetter: false });
const relOf = (type, direction, from, to, node, tag = null) => ({ type, direction, from, to, node, properties: {}, tag });
const nd = (key, name) => ({ tapestryKey: key, name, address: `39999:${AUTHOR}:${key}`, author: AUTHOR, own: true });
const dry = (o = {}) => ({
  outcome: o.outcome || 'would-delete',
  concept: { conceptHeader: 'tk-cat', name: 'cat', slug: 'cat', key: 'cat', address: `39998:${AUTHOR}:cat` },
  nodes: o.nodes || [], missing: o.missing || [], doubled: o.doubled || [], relationships: o.relationships || [],
  counts: { nodes: (o.nodes || []).length, tags: o.tags === undefined ? 0 : o.tags, relationships: 9 },
  reasons: o.reasons || [], letters: o.letters || [], caches: [], deletion: null, note: SECRET, change: o.change === undefined ? null : o.change,
});

test('RL9: conceptDeleteOutcome reads each answer: confirm, blocked with every reason, deleted with letters and change, gone, and the shared refusals', () => {
  const out = fn(lib('RL9'), 'conceptDeleteOutcome', 'RL9');
  const reasons = [
    { code: 'not-empty', kind: 'elements', count: 3, nodes: [nd('tk-tom', 'Tom')], message: SECRET, clearedByWithLinks: false },
    { code: 'in-use', kind: 'listed', count: 1, nodes: [nd('tk-farm', 'the farm')], message: SECRET, clearedByWithLinks: false },
    { code: 'still-linked', kind: 'links', count: 2, nodes: [nd('tk-barn', 'the barn')], message: SECRET, clearedByWithLinks: true },
  ];
  const wrong = [];
  const confirm = out({ kind: 'done', data: dry() });
  if (!confirm || confirm.kind !== 'confirm' || !confirm.data || confirm.data.outcome !== 'would-delete') wrong.push(`would-delete: confirm with the data; got ${show(confirm && confirm.kind)}`);
  const blocked = out({ kind: 'done', data: dry({ outcome: 'blocked', reasons }) });
  if (!blocked || blocked.kind !== 'blocked' || !Array.isArray(blocked.reasons) || !same(blocked.reasons.map((r) => r.kind), ['elements', 'listed', 'links'])) wrong.push(`blocked: every reason, in the answer's order, not only story 7's holds-elements; got ${show(blocked)}`);
  const deleted = out({ kind: 'done', data: dry({ outcome: 'deleted', letters: [{ address: 'a', says: 'b' }], change: CHANGE }) });
  if (!deleted || deleted.kind !== 'deleted' || deleted.letters !== true || !deleted.change || deleted.change.id !== 'tk-change-1') wrong.push(`deleted with letters: { kind: deleted, letters: true, change: { id } }; got ${show(deleted)}`);
  const bare = out({ kind: 'done', data: dry({ outcome: 'deleted', letters: [], change: CHANGE }) });
  if (!bare || bare.kind !== 'deleted' || bare.letters !== false) wrong.push(`deleted with no letter: letters false; got ${show(bare)}`);
  const gone = out({ kind: 'done', data: dry({ outcome: 'already-gone' }) });
  if (!gone || gone.kind !== 'gone') wrong.push(`already-gone: gone; got ${show(gone)}`);
  const gate = out({ kind: 'gate', status: 401 });
  if (!gate || gate.kind !== 'gate' || gate.status !== 401) wrong.push(`gate: as deleteOutcome; got ${show(gate)}`);
  const held = out({ kind: 'held' });
  if (!held || held.kind !== 'held') wrong.push(`held: held; got ${show(held)}`);
  const un = out({ kind: 'unreached' });
  if (!un || un.kind !== 'unreached') wrong.push(`unreached: unreached; got ${show(un)}`);
  const shared = out({ kind: 'refused', code: 'shared-part' });
  if (!shared || shared.kind !== 'refused' || shared.code !== 'shared-part') wrong.push(`shared-part: refused with its code; got ${show(shared)}`);
  for (const x of [confirm, deleted, gone, held, un, shared]) if (x && show({ ...x, data: undefined }).includes(SECRET)) wrong.push(`${x.kind} carries none of the operation's words outside its data`);
  assert(wrong.length === 0, `RL9 (${ADR} Decision 8, conceptDeleteOutcome): ${wrong.join('; ')}`);
});

const ROLE_KEYS = ['superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph', 'property'];
/** A node row's role as CH292 words it, whether the rule gives the role's key or its words already. */
function roleWords(role) {
  const i = ROLE_KEYS.indexOf(role);
  return i >= 0 ? words('CH292')[i + 1] : role;
}
/** A row's words, as the card reads it: a node row CH292 "{role}: {name}", a relationship by its ends. */
function rowWords(r) {
  if (!r || typeof r !== 'object') return show(r);
  if (r.kind === 'node') return `${roleWords(r.role)}: ${r.name === null || r.name === undefined ? `${String(r.key || r.tapestryKey).slice(0, 8)}…` : r.name}`;
  if (r.kind === 'tags') return `tags ${r.n}`;
  const end = (e) => (!e ? '?' : e.self ? 'cat' : e.tag !== undefined ? e.tag : e.name !== null && e.name !== undefined ? e.name : `${String(e.key).slice(0, 8)}…`);
  return `${end(r.from)} ${r.type} ${end(r.to)}`;
}
const CORE = (doubled = false, missing = []) => [
  part('property', 'tk-colour', 'colour'),
  part('coreNodesGraph', 'tk-cat-cng', 'core nodes graph for the concept of cats'),
  part('conceptGraph', 'tk-cat-cg', 'concept graph for the concept of cats'),
  ...(doubled ? [part('conceptGraph', 'tk-cat-cg-2', 'second concept graph for the concept of cats')] : []),
  part('propertyTreeGraph', 'tk-cat-ptg', 'property tree graph for the concept of cats'),
  part('properties', 'tk-cat-props', 'the set of properties for the concept of cats'),
  part('primaryProperty', 'tk-cat-pp', 'primary property for the concept of cats'),
  part('jsonSchema', 'tk-cat-schema', 'JSON schema for the concept of cats'),
  part('superset', 'tk-cat-superset', 'superset for the concept of cats'),
  part('conceptHeader', 'tk-cat', 'cat'),
].filter((x) => !missing.includes(x.role));
const WORD_LINK = relOf('IS_A_SUPERSET_OF', 'in', 'tk-word-superset', 'tk-cat-superset', nd('tk-word-superset', 'superset for the concept of words'));
const HEADER_LINK = relOf('REFERENCES', 'out', 'tk-cat', 'tk-max', nd('tk-max', 'Max'));
const ROLE_ORDER = ['superset', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'conceptGraph', 'coreNodesGraph'];

test('RL10: conceptDeleteRows lists the core nodes in the Core nodes tab\'s order, then the relationships, the properties and the tags, ten at most', () => {
  const m = lib('RL10');
  const rowsOf = fn(m, 'conceptDeleteRows', 'RL10');
  const wrong = [];
  const a = rowsOf(dry({ nodes: CORE(), relationships: [WORD_LINK], tags: 31 }));
  // The drawing's list for cat (RenameDeleteConcept.dc.html, the confirm card), node rows in CH292's words.
  const want = [
    'Superset: superset for the concept of cats', 'JSON Schema: JSON schema for the concept of cats', 'Primary property: primary property for the concept of cats',
    'Set of properties: the set of properties for the concept of cats', 'Property tree graph: property tree graph for the concept of cats',
    'Concept graph: concept graph for the concept of cats', 'Core nodes graph: core nodes graph for the concept of cats',
    'superset for the concept of words IS_A_SUPERSET_OF superset for the concept of cats', 'Property: colour', 'tags 31',
  ];
  if (!a || !Array.isArray(a.rows) || !same(a.rows.map(rowWords), want) || a.more !== 0) wrong.push(`the ten rows in decision 47's order, the header with no row, more 0: want ${show(want)}; got ${show(a && a.rows && a.rows.map(rowWords))}, more ${show(a && a.more)}`);
  const b = rowsOf(dry({ nodes: CORE(true, ['propertyTreeGraph']), relationships: [WORD_LINK, HEADER_LINK], tags: 2 }));
  const wantB = [
    'Superset: superset for the concept of cats', 'JSON Schema: JSON schema for the concept of cats', 'Primary property: primary property for the concept of cats',
    'Set of properties: the set of properties for the concept of cats',
    'Concept graph: concept graph for the concept of cats', 'Concept graph: second concept graph for the concept of cats', 'Core nodes graph: core nodes graph for the concept of cats',
    'superset for the concept of words IS_A_SUPERSET_OF superset for the concept of cats', 'cat REFERENCES Max', 'Property: colour',
  ];
  if (!b || !Array.isArray(b.rows) || !same(b.rows.map(rowWords), wantB)) wrong.push(`a doubled role two rows in the answer's order, a missing one none, the header's near end by the concept's name: want ${show(wantB)}; got ${show(b && b.rows && b.rows.map(rowWords))}`);
  if (!b || b.more !== 1) wrong.push(`past 10 rows the tags row is counted in more: 1; got ${show(b && b.more)}`);
  const roles = (b && b.rows ? b.rows : []).filter((r) => r.kind === 'node').map((r) => roleWords(r.role));
  if (roles.includes('conceptHeader') || roles.some((r) => /header/i.test(String(r)))) wrong.push('the header has no row: CH56 already names it');
  const ORDER_WORDS = ROLE_ORDER.map(roleWords);
  if (ORDER_WORDS.some((r, i) => i > 0 && roles.indexOf(r) >= 0 && roles.indexOf(ORDER_WORDS[i - 1]) > roles.indexOf(r))) wrong.push(`the core roles keep the Core nodes tab's order; got ${show(roles)}`);
  assert(wrong.length === 0, `RL10 (${ADR} Decision 8, conceptDeleteRows; decision 47): ${wrong.join('; ')}`);
});

const reason = (code, kind, count, names) => ({ code, kind, count, nodes: names.map((n, i) => nd(`tk-${kind}-${i}`, n)), message: SECRET, clearedByWithLinks: kind === 'links' });

test('RL11: conceptBlockedRows gives one row a reason, in the dry run\'s order, each kind in its form for one or for more, with its way on', () => {
  const rowsOf = fn(lib('RL11'), 'conceptBlockedRows', 'RL11');
  const c293 = words('CH293');
  const c295 = words('CH295');
  const c296 = words('CH296');
  const [sets, , elements] = words('X94');
  const [set1, , element1] = words('W6');
  const [concepts, concept1] = words('L20');
  const cases = [
    [reason('not-empty', 'elements', 3, ['Tom', 'Felix', 'Max']), fill(c293[0], { concept: 'cat', count: fill(elements, { n: 3 }), first: 'Tom and Felix' }), 'elements'],
    [reason('not-empty', 'elements', 1, ['Tom']), fill(c293[3], { concept: 'cat', count: element1, first: 'Tom' }), 'elements'],
    [reason('not-empty', 'sets', 2, ['Kittens', 'Strays']), fill(c293[1], { concept: 'cat', count: fill(sets, { n: 2 }), first: 'Kittens and Strays' }), 'sets'],
    [reason('not-empty', 'sets', 1, ['Kittens']), fill(c293[4], { concept: 'cat', count: set1, first: 'Kittens' }), 'sets'],
    [reason('not-empty', 'concepts', 2, ['superset for the concept of lions', 'superset for the concept of tigers']), fill(c293[2], { concept: 'cat', count: fill(concepts, { n: 2 }), first: 'superset for the concept of lions and superset for the concept of tigers' }), null],
    [reason('not-empty', 'concepts', 1, ['superset for the concept of lions']), fill(c293[5], { concept: 'cat', count: concept1, first: 'superset for the concept of lions' }), null],
    [reason('in-use', 'enumerates', 2, ['breed', 'kind']), fill(c295[0], { n: 2, concept: 'cat', first: 'breed and kind' }), null],
    [reason('in-use', 'field-value', 2, ['Rover', 'Bella']), fill(c295[1], { n: 2, concept: 'cat', first: 'Rover and Bella' }), null],
    [reason('in-use', 'listed', 2, ['the farm', 'the barn']), fill(c295[2], { n: 2, concept: 'cat', first: 'the farm and the barn' }), null],
    [reason('in-use', 'shared-definition', 2, ['lion', 'tiger']), fill(c295[3], { n: 2, concept: 'cat', first: 'lion and tiger' }), null],
    [reason('in-use', 'not-checked', 2, ['dog', 'pet']), fill(c295[4], { n: 2, concept: 'cat', first: 'dog and pet' }), null],
    [reason('in-use', 'enumerates', 1, ['breed']), fill(c295[5], { concept: 'cat', first: 'breed' }), null],
    [reason('in-use', 'field-value', 1, ['Rover']), fill(c295[6], { concept: 'cat', first: 'Rover' }), null],
    [reason('in-use', 'listed', 1, ['the farm']), fill(c295[7], { concept: 'cat', first: 'the farm' }), null],
    [reason('in-use', 'shared-definition', 1, ['lion']), fill(c295[8], { concept: 'cat', first: 'lion' }), null],
    [reason('in-use', 'not-checked', 1, ['dog']), fill(c295[9], { concept: 'cat', first: 'dog' }), null],
    [reason('claimed', 'letters', 1, ['cat']), fill(ONE('CH124'), { name: 'cat' }), null],
    [reason('still-linked', 'links', 2, ['the barn', 'the farm', 'Rover']), fill(c296[0], { n: 2, concept: 'cat', first: 'the barn and the farm' }), null],
    [reason('still-linked', 'links', 1, ['the barn']), fill(c296[1], { concept: 'cat', first: 'the barn' }), null],
  ];
  const wrong = [];
  const got = rowsOf(cases.map((x) => x[0]), 'cat', W());
  if (!Array.isArray(got) || got.length !== cases.length) {
    assert(false, `RL11 (${ADR} Decision 9): one row for each of the ${cases.length} reasons; got ${show(got && got.length)}`);
  }
  cases.forEach(([r, want, control], i) => {
    const row = got[i];
    const firstNames = Array.isArray(row.first) ? row.first.map((n) => (n && typeof n === 'object' ? n.name : n)).join(' and ') : row.first;
    const sentence = said({ template: row.template, values: row.values || {} }, { first: firstNames });
    if (sentence !== plain(want)) wrong.push(`${r.kind} ×${r.count}: reads ${show(plain(want))}; got ${show(sentence)}`);
    if (Array.isArray(row.first) && row.first.length !== Math.min(r.count === 1 ? 1 : 2, r.nodes.length)) wrong.push(`${r.kind} ×${r.count}: first holds the first ${r.count === 1 ? 'node' : 'two nodes'}; got ${row.first.length}`);
    if (Array.isArray(row.first) && row.first.some((n) => !n || typeof n !== 'object' || typeof n.tapestryKey !== 'string')) wrong.push(`${r.kind}: each first node keeps its tapestryKey, so the page links it`);
    if ((row.control || null) !== control) wrong.push(`${r.kind}: its control is ${show(control)}; got ${show(row.control)}`);
  });
  assert(wrong.length === 0, `RL11 (${ADR} Decision 9; guide, "Blocked"): ${wrong.join('; ')}`);
});

// ── RW1 and RW2: the words ───────────────────────────────────────────────────────────────────────────────────────

const IDS = ['CH12', 'CH13', 'CH124', ...Array.from({ length: 24 }, (_, i) => `CH${280 + i}`)];

test('RW1: WORDS holds CH12, CH13, CH124 and CH280 to CH303 as the words file quotes them, several forms as an array in its order', () => {
  const { WORDS } = wordsModule();
  const wrong = [];
  for (const id of IDS) {
    const q = words(id);
    const want = q.length === 1 ? q[0] : q;
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    const got = WORDS[id];
    const ok = q.length === 1 ? (got === q[0] || same(got, q)) : same(got, want);
    if (!ok) wrong.push(`WORDS.${id} is ${show(got)}, want ${show(want)} (words file line ${wordsRows().get(id).line})`);
  }
  assert(wrong.length === 0, `RW1 (${ADR} Decision 11): ${wrong.join('; ')}`);
});

test('RW2: CH281 holds its two live forms alone, for a concept whose JSON holds its concept key; its retired forms are no strings', () => {
  const { WORDS } = wordsModule();
  assert('CH281' in WORDS, `RW2 (${ADR}, owner decision 1): WORDS has no CH281`);
  assert(Array.isArray(WORDS.CH281) && WORDS.CH281.length === 2 && words('CH281').length === 2, `RW2 (${ADR}, owner decision 1; words file, "Owner decisions of 2026-12-15 on these words"): CH281 holds exactly two forms; got ${show(WORDS.CH281)}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #11: rename a concept, and delete one: the shared rules and the words${NL}`);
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
