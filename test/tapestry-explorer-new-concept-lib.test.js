'use strict';
/**
 * tapestry-explorer-change #15: make a concept. The rules the new-concept form shares with nothing else, from the outside:
 * src/lib/explorerChange.js (what is sent, the box, a row's line, the toast, where a refusal stands, the bad-name line,
 * and answerOf's two new fields) and the story's words in src/lib/explorerWords.js.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/15-make-a-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0015-make-a-concept.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/15-make-a-concept.test-plan.md
 *
 * Stack-free. Every expected string is read at run time from product-team/guides/tapestry-explorer-design-words.md; the
 * rows' lines and the toast's sentence are also held to the drawing,
 * product-team/guides/tapestry-explorer-wireframes-phase2/NewConcept.dc.html, which writes them out in full.
 *
 * Function shapes the plan pins (the ADR names each function and what it holds, not every key):
 *   conceptToast(data, WORDS) gives what Toast.jsx draws: { template, name, values, change, closeLabel, tick }, its
 *   sentence fill(template, { ...values, name }), as Toast fills it; `change` truthy when "See the change" shows (the
 *   page builds its link), `open` never set; `tick` false for already-exists.
 *   badNameLine(input, reason, n, WORDS) gives the line, as a string or as { line, known }.
 *
 *   NL1  conceptInputs: the name cleaned; Plural and Description sent only when not blank once trimmed
 *   NL2  conceptLine: CH39line's frame, its kind CH148 with that concept's own plural, "Concept" alone with no plural
 *        (owner decision 4); who is "the firmware" (CH148), "you", or the author cut to 8 in mono; the key cut to 8 in
 *        mono; the drawing's three row lines, word for word
 *   NL3  conceptBox: null with nothing to show; CH147 for one match or several; rows by name by code point, then key;
 *        each row's name the concept's own singular, its control "open" with CH149; the new row CH150 with the typed name;
 *        more past the rows
 *   NL4  conceptBox when taken: CH151 (own) or CH151's firmware form, the repeat first, no new row, the repeat counted once
 *   NL5  conceptToast on created: CH35 with the stored singular, See the change, no Open, the tick
 *   NL6  conceptToast on already-exists: CH152's first or firmware sentence, then CH152's "not saved" sentence for plural,
 *        description, or both, nothing for a name; Close alone, its name CH153; no See the change; no tick (owner
 *        decision 3); the drawing's toast word for word
 *   NL7  conceptRefusalPlace: bad-name under the input it names; bad-description under Description; the rest in the panel
 *   NL8  badNameLine: CH154's five forms by reason, with {input} and {n}
 *   NL9  answerOf passes a refused answer's input and holder, never its error; every other kind is as before; the
 *        header lists story 15's functions
 *   NW1  WORDS holds CH2 and CH144 to CH158 as the words file gives them, a row of several strings as a list in its order
 *
 * EXPECTED at Test Design: NL1 to NL8 fail at the first function explorerChange.js does not export yet; NL9 at the
 * missing input on a refused answer; NW1 at the first id WORDS lacks (CH2).
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerChange.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const DRAWING = path.join(ROOT, 'product-team/guides/tapestry-explorer-wireframes-phase2/NewConcept.dc.html');
const ADR = 'ADR tapestry-explorer-change/0015';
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
  const m = lib();
  assert(typeof m[name] === 'function', `${what}: explorerChange.js exports no function ${name} yet (${ADR}, Implementation notes, "Shared rules")`);
  return m[name];
}
function wordsModule() {
  delete require.cache[require.resolve(WORDS_JS)];
  return require(WORDS_JS);
}

// ── the words file and the drawing, read at run time ─────────────────────────────────────────────────────────────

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
function words(id) {
  const r = wordsRows().get(id);
  assert(r, `the words file has no row ${id}`);
  const q = quoted(r.cells['Exact text']);
  assert(q.length, `the words file's row ${id} holds no quoted string in "Exact text"`);
  return q;
}
const ONE = (id) => words(id)[0];
/** The drawing's text, its tags dropped and white space folded, so a sentence it draws can be looked for whole. */
const drawn = () => fs.readFileSync(DRAWING, 'utf8').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');

const fill = (t, v) => Object.entries(v).reduce((s, [k, x]) => s.split(`{${k}}`).join(String(x)), t);
const plain = (s) => String(s).split('**').join('');
/** Parts [{ text, bold }] (or a string) as one string, bold between "**". */
const md = (x) => {
  if (typeof x === 'string') return x;
  if (!Array.isArray(x)) return show(x);
  return x.map((p) => (p && p.bold ? `**${p.text}**` : String(p && p.text))).join('').split('****').join('');
};
const lineOf = (x) => (typeof x === 'string' || Array.isArray(x) ? md(x) : x && md(x.line));

// ── the fixtures: concepts as lookup-name's concept mode answers them ───────────────────────────────────────────

const OTHER = `9a410c3d${'0'.repeat(56)}`;
const SECOND = `c2a85f13${'0'.repeat(56)}`;
const OWN = `3c${'3c'.repeat(31)}`;
const K_DOG = '0a1b2c3d-0000-4000-8000-000000000001';
const K_DOG2 = '4f60b2d8-0000-4000-8000-000000000002';
const K_MINE = '7d1e4b90-0000-4000-8000-000000000003';
const K_SET = '3c9d2e71-0000-4000-8000-000000000004';
const cut = (s) => `${s.slice(0, 8)}…`;
const concept = (key, singular, plural, o = {}) => ({
  tapestryKey: key, name: singular, address: `39998:${o.author || OWN}:${singular}`, author: o.author || OWN, own: o.own === undefined ? !o.author : o.own,
  kind: 'word', concepts: [], inConcept: null, names: { singular, plural }, firmware: !!o.firmware,
});
const answer = (o) => ({ pov: { name: 'everyone' }, name: o.name, concept: null, wordKey: 'tk-word', total: o.total, matches: o.matches, repeat: o.repeat || null, cursor: null });
const FRAME = '{kind} · made by {who} · {key}';

// ── NL1 ──

test('NL1: conceptInputs sends the name cleaned, and Plural and Description only when they are not blank', () => {
  const conceptInputs = fn('conceptInputs', 'NL1');
  const a = conceptInputs({ name: '  Dog   House ', plural: '   ', description: '' });
  assert(show(a) === show({ name: 'Dog House' }), `NL1: a blank Plural and Description are left out, since create-concept refuses an empty plural (${ADR} Decision 6, "What is sent"); got ${show(a)}`);
  const b = conceptInputs({ name: 'cat', plural: ' cats ', description: '  A small animal.  ' });
  assert(b && b.name === 'cat' && typeof b.plural === 'string' && b.plural.trim() === 'cats' && typeof b.description === 'string' && b.description.trim() === 'A small animal.' && Object.keys(b).length === 3,
    `NL1: a Plural and a Description given are sent; got ${show(b)}`);
  const c = conceptInputs({ name: 'cat' });
  assert(show(c) === show({ name: 'cat' }), `NL1: inputs never touched are left out; got ${show(c)}`);
});

// ── NL2 ──

test('NL2: conceptLine fills the row line\'s frame: Concept · {plural} (plural), "Concept" alone with no plural; who made it; the key cut to 8; the drawing\'s three lines', () => {
  const conceptLine = fn('conceptLine', 'NL2');
  const { WORDS } = wordsModule();
  const [kind, firmwareWho] = words('CH148');
  const k = (plural) => fill(kind, { plural });
  const cases = [
    ['another author\'s dog', concept(K_DOG, 'dog', 'dogs', { author: OTHER }), fill(FRAME, { kind: k('dogs'), who: cut(OTHER), key: cut(K_DOG) }), [cut(OTHER), cut(K_DOG)]],
    ['the instance\'s own dog', concept(K_MINE, 'dog', 'dogs'), fill(FRAME, { kind: k('dogs'), who: 'you', key: cut(K_MINE) }), [cut(K_MINE)]],
    ['firmware\'s set', concept(K_SET, 'set', 'sets', { firmware: true }), fill(FRAME, { kind: k('sets'), who: firmwareWho, key: cut(K_SET) }), [cut(K_SET)]],
    ['a concept with no plural (owner decision 4)', concept(K_DOG, 'dog', '', { author: OTHER }), fill(FRAME, { kind: 'Concept', who: cut(OTHER), key: cut(K_DOG) }), [cut(OTHER), cut(K_DOG)]],
    ['a concept whose plural is null', concept(K_DOG, 'dog', null, { author: OTHER }), fill(FRAME, { kind: 'Concept', who: cut(OTHER), key: cut(K_DOG) }), [cut(OTHER), cut(K_DOG)]],
  ];
  const wrong = [];
  for (const [what, m, want, monos] of cases) {
    let got;
    try { got = conceptLine(m, WORDS); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    if (md(got) !== want) wrong.push(`${what}: want ${show(want)}, got ${show(md(got))}`);
    const mono = Array.isArray(got) ? got.filter((p) => p && p.mono).map((p) => p.text) : null;
    if (show(mono) !== show(monos)) wrong.push(`${what}: the parts in mono are ${show(monos)} (the author cut to 8 and the key; "you" and "the firmware" are not); got ${show(mono)}`);
  }
  const d = drawn();
  for (const [m, line] of [
    [concept(K_DOG, 'dog', 'dogs', { author: OTHER }), 'Concept · dogs (plural) · made by 9a410c3d… · 0a1b2c3d…'],
    [concept(K_MINE, 'dog', 'dogs'), 'Concept · dogs (plural) · made by you · 7d1e4b90…'],
    [concept(K_SET, 'set', 'sets', { firmware: true }), 'Concept · sets (plural) · made by the firmware · 3c9d2e71…'],
  ]) {
    if (!d.includes(line)) wrong.push(`the drawing no longer writes ${show(line)}`);
    let got = null;
    try { got = md(conceptLine(m, WORDS)); } catch { /* reported above */ }
    if (got !== line) wrong.push(`the drawing's row reads ${show(line)} (NewConcept.dc.html lines 132, 176, 186); got ${show(got)}`);
  }
  assert(wrong.length === 0, `NL2 (${ADR} Decision 7, conceptLine): ${wrong.join('; ')}`);
});

// ── NL3 and NL4 ──

test('NL3: conceptBox: nothing to show is null; CH147 for one or several; rows by name then key, each "Open the concept {name}"; the new row CH150; more', () => {
  const conceptBox = fn('conceptBox', 'NL3');
  const conceptLine = fn('conceptLine', 'NL3');
  const { WORDS } = wordsModule();
  const ch77 = words('CH147');
  const ch80 = words('CH150');
  const wrong = [];
  for (const [what, a] of [['no answer', null], ['no match', answer({ name: 'cat', total: 0, matches: [] })]]) {
    const got = conceptBox(a, { typed: 'cat' }, WORDS);
    if (got !== null) wrong.push(`${what}: null, so no box shows; got ${show(got)}`);
  }
  // Typed dogs, one concept dog found by its plural (the drawing's state 4).
  const dog = concept(K_DOG, 'dog', 'dogs', { author: OTHER });
  const one = conceptBox(answer({ name: 'dogs', total: 1, matches: [dog] }), { typed: 'dogs' }, WORDS);
  if (!one) wrong.push('one match: a box');
  else {
    if (one.taken !== false) wrong.push(`one match: not taken; got ${show(one.taken)}`);
    const first = fill(ch77[1], { name: 'dogs' });
    if (md(one.first) !== first) wrong.push(`one match: first reads ${show(first)} (CH147, one); got ${show(md(one.first))}`);
    if (!drawn().includes(plain(first))) wrong.push(`the drawing's state 4 no longer reads ${show(first)}`);
    const r = (one.rows || [])[0] || {};
    if (one.rows.length !== 1 || r.key !== K_DOG || r.name !== 'dog' || r.control !== 'open' || r.controlText !== fill(ONE('CH149'), { name: 'dog' })) {
      wrong.push(`one match: one row, the concept's own name dog (not the typed dogs), "${fill(ONE('CH149'), { name: 'dog' })}" (CH149); got ${show(r)}`);
    }
    if (md(r.line) !== md(conceptLine(dog, WORDS))) wrong.push(`one match: a row's line is conceptLine's; got ${show(md(r.line))}`);
    const n = one.newRow || {};
    const want = { title: fill(ch80[0], { name: 'dogs' }), line: ch80[1], control: fill(ch80[2], { name: 'dogs' }), chosen: fill(ch80[3], { name: 'dogs' }) };
    const got = { title: md(n.title), line: md(n.line), control: md(n.control), chosen: md(n.chosen) };
    if (show(got) !== show(want)) wrong.push(`one match: newRow is CH150's { title, line, control, chosen } with the typed name; want ${show(want)}, got ${show(got)}`);
    if (one.more !== 0) wrong.push(`one match: nothing more; got ${show(one.more)}`);
  }
  // Typed dog, two concepts dog (the drawing's state 3), given out of order.
  const dog2 = concept(K_DOG2, 'dog', 'dogs', { author: SECOND });
  const two = conceptBox(answer({ name: 'dog', total: 2, matches: [dog2, dog] }), { typed: '  dog ' }, WORDS);
  const first2 = fill(ch77[0], { n: 2, name: 'dog' });
  if (!two || md(two.first) !== first2) wrong.push(`two matches: first reads ${show(first2)} (CH147, several), the typed name cleaned; got ${show(two && md(two.first))}`);
  if (two && show(two.rows.map((x) => x.key)) !== show([K_DOG, K_DOG2])) wrong.push(`two matches: by name, then by key; got ${show(two.rows.map((x) => x.key))}`);
  if (!drawn().includes(plain(first2))) wrong.push(`the drawing's state 3 no longer reads ${show(first2)}`);
  // By name by code point: Dog before dog before dogs.
  const k = (n) => `00000000-0000-4000-8000-00000000000${n}`;
  const order = conceptBox(answer({ name: 'dog', total: 3, matches: [concept(k(3), 'dogs', 'dogss'), concept(k(2), 'dog', 'dogs'), concept(k(1), 'Dog', 'Dogs')] }), { typed: 'dog' }, WORDS);
  if (!order || show(order.rows.map((x) => x.key)) !== show([k(1), k(2), k(3)])) wrong.push(`order: by name by code point (Dog, dog, dogs); got ${show(order && order.rows.map((x) => x.key))}`);
  const many = conceptBox(answer({ name: 'widget', total: 52, matches: Array.from({ length: 50 }, (_, i) => concept(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, 'widget', 'widgets', { author: OTHER })) }), { typed: 'widget' }, WORDS);
  if (!many || many.rows.length !== 50 || many.more !== 2) wrong.push(`52 matches, 50 on the page: 50 rows and 2 more; got ${show(many && { rows: many.rows.length, more: many.more })}`);
  if (many && md(many.first) !== fill(ch77[0], { n: 52, name: 'widget' })) wrong.push(`52 matches: CH147 counts the total; got ${show(md(many.first))}`);
  assert(wrong.length === 0, `NL3 (${ADR} Decision 7, conceptBox): ${wrong.join('; ')}`);
});

test('NL4: conceptBox when taken: CH151 or its firmware form, the repeat first, no new row, the repeat counted once', () => {
  const conceptBox = fn('conceptBox', 'NL4');
  const { WORDS } = wordsModule();
  const ch81 = words('CH151');
  const wrong = [];
  const mine = concept(K_MINE, 'dog', 'dogs');
  const other = concept(K_DOG, 'dog', 'dogs', { author: OTHER });
  const t = conceptBox(answer({ name: 'DOG', total: 2, matches: [other, mine], repeat: mine }), { typed: 'DOG' }, WORDS);
  const own = fill(ch81[0], { concept: 'dog' });
  if (!t) wrong.push('taken: a box');
  else {
    if (t.taken !== true) wrong.push(`taken is true; got ${show(t.taken)}`);
    if (md(t.first) !== own) wrong.push(`first reads ${show(own)} (CH151), with the concept's own name dog, not the typed DOG; got ${show(md(t.first))}`);
    if (show(t.rows.map((r) => r.key)) !== show([K_MINE, K_DOG])) wrong.push(`the repeat first, listed once, the rest after; got ${show(t.rows.map((r) => r.key))}`);
    if (t.rows.some((r) => r.control !== 'open')) wrong.push('every row offers Open');
    if (t.newRow !== null) wrong.push(`no third choice: newRow is null; got ${show(t.newRow)}`);
    if (t.more !== 0) wrong.push(`nothing more; got ${show(t.more)}`);
  }
  if (!drawn().includes(plain(own))) wrong.push(`the drawing's state 5 no longer reads ${show(plain(own))}`);
  const set = concept(K_SET, 'set', 'sets', { firmware: true });
  const fw = conceptBox(answer({ name: 'set', total: 0, matches: [], repeat: set }), { typed: 'set' }, WORDS);
  const fwFirst = fill(ch81[1], { concept: 'set' });
  if (!fw || fw.taken !== true || md(fw.first) !== fwFirst || fw.rows.length !== 1 || fw.rows[0].key !== K_SET || fw.more !== 0 || fw.newRow !== null) {
    wrong.push(`firmware's set, a repeat no match holds: CH151's firmware form ${show(fwFirst)}, its one row, nothing more, no new row; got ${show(fw && { taken: fw.taken, first: md(fw.first), rows: fw.rows.map((r) => r.key), more: fw.more })}`);
  }
  if (!drawn().includes(plain(fwFirst))) wrong.push(`the drawing's state 6 no longer reads ${show(plain(fwFirst))}`);
  assert(wrong.length === 0, `NL4 (${ADR} Decision 7; story AC "Already made here"): ${wrong.join('; ')}`);
});

// ── NL5 and NL6: the toast ──

const sentence = (t) => fill(String(t.template), { ...(t.values || {}), name: t.name });
const CREATED = { outcome: 'created', concept: { conceptHeader: 'tk-cat', names: { singular: 'cat', plural: 'cats' }, description: 'Cat is a concept.', firmware: false }, differs: [], change: { id: 'tk-change-1' } };
const existing = (differs, firmware = false) => ({ outcome: 'already-exists', concept: { conceptHeader: 'tk-dog', names: { singular: 'dog', plural: 'dogs' }, description: 'A dog.', firmware }, differs, change: null });
const differ = (input) => ({ input, given: 'x', holds: 'y' });

test('NL5: conceptToast on created: CH35 with the stored singular, "See the change", no "Open {name}", and the tick', () => {
  const conceptToast = fn('conceptToast', 'NL5');
  const { WORDS } = wordsModule();
  const t = conceptToast({ ...CREATED, concept: { ...CREATED.concept } }, WORDS);
  const want = fill(ONE('CH35'), { name: 'cat' });
  assert(t && sentence(t) === want, `NL5: the toast reads ${show(want)} (CH35), {name} the concept's stored singular; got ${show(t && sentence(t))}`);
  assert(drawn().includes(plain(want)), `NL5: the drawing's state 9 reads ${show(plain(want))}`);
  assert(!!t.change && !t.open, `NL5: "See the change" shows and "Open {name}" does not, since the reader is on cat's page (${ADR} Decision 8); got ${show({ change: t.change, open: t.open })}`);
  assert(t.tick !== false, `NL5: the created toast keeps its tick; got ${show(t.tick)}`);
  assert(!t.closeLabel || t.closeLabel === fill(words('CH64')[1], { name: 'cat' }), `NL5: Close's accessible name is CH64's; got ${show(t.closeLabel)}`);
});

test('NL6: conceptToast on already-exists: CH152\'s sentences by firmware and by what differs, Close alone named CH153, no tick', () => {
  const conceptToast = fn('conceptToast', 'NL6');
  const { WORDS } = wordsModule();
  const ch82 = words('CH152');
  const wrong = [];
  const cases = [
    ['nothing differs', existing([]), ch82[0]],
    ['the name differs in case alone', existing([differ('name')]), ch82[0]],
    ['the plural differs', existing([differ('plural')]), `${ch82[0]} ${fill(ch82[2], { input: 'plural' })}`],
    ['the description differs', existing([differ('description')]), `${ch82[0]} ${fill(ch82[2], { input: 'description' })}`],
    ['the name and the description differ', existing([differ('name'), differ('description')]), `${ch82[0]} ${fill(ch82[2], { input: 'description' })}`],
    ['both differ', existing([differ('plural'), differ('description')]), `${ch82[0]} ${ch82[3]}`],
    ['firmware\'s, nothing differs', existing([], true), ch82[1]],
    ['firmware\'s, the plural differs', existing([differ('plural')], true), `${ch82[1]} ${fill(ch82[2], { input: 'plural' })}`],
  ];
  for (const [what, data, template] of cases) {
    let t;
    try { t = conceptToast(data, WORDS); } catch (err) { wrong.push(`${what}: threw ${err.message}`); continue; }
    const want = fill(template, { concept: 'dog' });
    if (!t || sentence(t) !== want) { wrong.push(`${what}: ${show(want)}; got ${show(t && sentence(t))}`); continue; }
    if (t.change || t.open) wrong.push(`${what}: Close alone, no "See the change" and no "Open"; got ${show({ change: t.change, open: t.open })}`);
    if (t.closeLabel !== fill(ONE('CH153'), { concept: 'dog' })) wrong.push(`${what}: Close's accessible name is CH153, ${show(fill(ONE('CH153'), { concept: 'dog' }))}; got ${show(t.closeLabel)}`);
    if (t.tick !== false) wrong.push(`${what}: no tick, as the drawing's state 10 draws none (owner decision 3); got ${show(t.tick)}`);
  }
  const drawnLate = 'Nothing changed. You already made the concept dog. The description you gave was not saved: the concept dog keeps its own.';
  if (!drawn().includes(drawnLate)) wrong.push('the drawing\'s state 10 no longer reads its toast so');
  const late = conceptToast(existing([differ('description')]), WORDS);
  if (late && plain(sentence(late)) !== drawnLate) wrong.push(`the drawing's toast reads ${show(drawnLate)} (NewConcept.dc.html line 320); got ${show(plain(sentence(late)))}`);
  assert(wrong.length === 0, `NL6 (${ADR} Decision 8, conceptToast): ${wrong.join('; ')}`);
});

// ── NL7 and NL8: refused ──

test('NL7: conceptRefusalPlace puts bad-name under the input it names, bad-description under Description, and the rest in the panel', () => {
  const place = fn('conceptRefusalPlace', 'NL7');
  const cases = [
    [{ kind: 'refused', code: 'bad-name', input: 'name' }, 'name'],
    [{ kind: 'refused', code: 'bad-name', input: 'plural' }, 'plural'],
    [{ kind: 'refused', code: 'bad-description', input: 'description' }, 'description'],
    [{ kind: 'refused', code: 'bad-description' }, 'description'],
    [{ kind: 'refused', code: 'key-in-use', holder: { tapestryKey: 'tk-k', name: 'kennel', key: 'dogHouse' } }, 'panel'],
    [{ kind: 'refused', code: 'not-installed' }, 'panel'],
    [{ kind: 'refused', code: 'no-free-address' }, 'panel'],
    [{ kind: 'held' }, 'panel'],
    [{ kind: 'unreached' }, 'panel'],
  ];
  const wrong = cases.filter(([a, want]) => place(a) !== want).map(([a, want]) => `${show(a)} goes to ${want}; got ${show(place(a))}`);
  assert(wrong.length === 0, `NL7 (${ADR} Decision 9): ${wrong.join('; ')}`);
});

test('NL8: badNameLine gives CH154\'s line for the reason the operation\'s own check finds, with {input} and {n}', () => {
  const badNameLine = fn('badNameLine', 'NL8');
  const { WORDS } = wordsModule();
  const ch84 = words('CH154');
  const cases = [
    ['name', 'empty', 0, ch84[0]],
    ['name', 'no-slug', 3, fill(ch84[1], { input: 'name' })],
    ['plural', 'no-slug', 3, fill(ch84[1], { input: 'plural' })],
    ['name', 'too-long', 201, fill(ch84[2], { input: 'name', n: 201 })],
    ['plural', 'too-long', 230, fill(ch84[2], { input: 'plural', n: 230 })],
    ['name', 'control', 8, fill(ch84[3], { input: 'name' })],
    ['plural', 'direction', 8, fill(ch84[3], { input: 'plural' })],
    ['name', 'invisible', 7, fill(ch84[3], { input: 'name' })],
    ['name', null, 4, fill(ch84[4], { input: 'name' })],
    ['plural', null, 4, fill(ch84[4], { input: 'plural' })],
  ];
  const wrong = [];
  for (const [input, reason, n, want] of cases) {
    let got;
    try { got = lineOf(badNameLine(input, reason, n, WORDS)); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`(${input}, ${reason}, ${n}): want ${show(want)}; got ${show(got)}`);
  }
  if (!drawn().includes(plain(fill(ch84[1], { input: 'plural' })))) wrong.push('the drawing\'s state 7 no longer reads CH154\'s no-slug line for the plural');
  assert(wrong.length === 0, `NL8 (${ADR} Decision 9, the table of reasons): ${wrong.join('; ')}`);
});

// ── NL9: answerOf ──

test('NL9: answerOf passes a refused answer\'s input and holder, never its error; the other kinds are as they were; the header lists story 15', () => {
  const answerOf = fn('answerOf', 'NL9');
  const SECRET = 'The key dogHouse, which elements\' JSON is filed under, belongs to kennel (39998:x:kennel)';
  const holder = { tapestryKey: 'tk-kennel', name: 'kennel', key: 'dogHouse' };
  const wrong = [];
  const bad = answerOf(400, { success: false, error: SECRET, code: 'bad-name', input: 'plural' }, null);
  if (!bad || bad.kind !== 'refused' || bad.code !== 'bad-name' || bad.input !== 'plural') wrong.push(`bad-name keeps its input: { kind: refused, code: bad-name, input: plural }; got ${show(bad)}`);
  const held = answerOf(409, { success: false, error: SECRET, code: 'key-in-use', holder }, null);
  if (!held || held.kind !== 'refused' || show(held.holder) !== show(holder)) wrong.push(`key-in-use keeps its holder; got ${show(held)}`);
  for (const a of [bad, held]) if (a && JSON.stringify(a).includes(SECRET)) wrong.push(`a refused answer never carries the operation's error; got ${show(a)}`);
  const plainRefused = answerOf(409, { success: false, error: SECRET, code: 'no-free-address' }, null);
  if (!plainRefused || 'input' in plainRefused || 'holder' in plainRefused) wrong.push(`a refusal with neither has neither; got ${show(plainRefused)}`);
  const odd = answerOf(400, { success: false, error: SECRET, code: 'bad-name', input: 7, holder: 'kennel' }, null);
  if (!odd || 'input' in odd || 'holder' in odd) wrong.push(`an input that is not text, or a holder that is not an object, is not passed; got ${show(odd)}`);
  const kinds = [
    [answerOf(403, { success: false, error: SECRET, code: 'protected-concept', input: 'name' }, null), { kind: 'held' }],
    [answerOf(401, { success: false, error: SECRET, code: 'sign-in-required' }, null), { kind: 'gate', status: 401 }],
    [answerOf(500, { success: false, error: SECRET, code: 'failed', input: 'name' }, null), { kind: 'unreached' }],
    [answerOf(200, { success: true, data: { outcome: 'created' } }, null), { kind: 'done', data: { outcome: 'created' } }],
  ];
  for (const [got, want] of kinds) if (show(got) !== show(want)) wrong.push(`the other kinds are as before: ${show(want)}; got ${show(got)}`);
  const header = fs.readFileSync(LIB, 'utf8');
  const head = header.slice(0, header.indexOf('*/'));
  if (!/Story tapestry-explorer-change #15/.test(head) || !['conceptInputs', 'conceptBox', 'conceptLine', 'conceptToast', 'conceptRefusalPlace', 'badNameLine'].every((f) => head.includes(f))) wrong.push('the header lists conceptInputs, conceptBox, conceptLine, conceptToast, conceptRefusalPlace and badNameLine under "Story tapestry-explorer-change #15"');
  assert(wrong.length === 0, `NL9 (${ADR} Decision 4, "answerOf passes on two named fields"): ${wrong.join('; ')}`);
});

// ── NW1: the words ──

test('NW1: WORDS holds CH2 and CH144 to CH158 as the words file gives them, a row of several strings as a list', () => {
  const { WORDS } = wordsModule();
  const ids = ['CH2', ...Array.from({ length: 15 }, (_, i) => `CH${144 + i}`)];
  const wrong = [];
  for (const id of ids) {
    const all = words(id);
    const want = all.length > 1 ? all : all[0];
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (show(WORDS[id]) !== show(want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)} (words file line ${wordsRows().get(id).line})`);
  }
  // The rows the ADR names as lists, and CH148, whose second string ("the firmware") the row line needs (plan).
  const lists = { CH147: 2, CH148: 2, CH150: 4, CH151: 2, CH152: 4, CH154: 5, CH156: 3 };
  for (const [id, n] of Object.entries(lists)) if (words(id).length !== n) wrong.push(`the words file's ${id} holds ${n} strings; it holds ${words(id).length}`);
  for (const [id, want] of [['CH15', 'New concept'], ['CH26', 'Make {concept}'], ['CH32', 'Making {name}…']]) {
    if (!Array.isArray(WORDS[id]) || !WORDS[id].includes(want)) wrong.push(`WORDS.${id} already holds the concept form ${show(want)}; got ${show(WORDS[id])}`);
  }
  assert(wrong.length === 0, `NW1 (${ADR} Decision 11): ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #15: the rules of the new-concept form${NL}`);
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
