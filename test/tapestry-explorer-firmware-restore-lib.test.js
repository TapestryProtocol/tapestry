'use strict';
/**
 * firmware-safety-switch #4, "The load-bearing confirm and Restore firmware's version in the Explorer": the nine helpers
 * src/lib/explorerChange.js gains for the load-bearing confirm, the load-bearing edit card, the restore and the move
 * back, and the story's words CH342 to CH358 in src/lib/explorerWords.js, from the outside.
 *
 * Story: engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md
 * ADR:   engineering-team/decisions/firmware-safety-switch/0004-load-bearing-confirm-and-restore.md (and its Amendment 1,
 *        in the plan)
 * Plan:  engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.test-plan.md
 *
 * Stack-free. Every expected string is read at run time from product-team/guides/tapestry-explorer-design-words.md,
 * section 4.9's rows CH342 to CH358 (their "Exact text", and the {field} and {fields} values of CH345's and CH354's
 * "Fill slots"). A helper takes its words as WORDS. The rule cases (RL2 to RL12) pass the words module's WORDS with
 * CH342 to CH358 laid over it as the words file gives them (a row of several strings as a list, in order), so each tests
 * its rule alone. RW1 tests the module's own copy. `runs` are explorerChange.fillRuns' form, [{ text, bold, mono }]; the
 * suite builds its expected runs itself and checks its builder against fillRuns first.
 *
 *   RL1  explorerChange exports the nine names: loadBearingBlock, loadBearingEdit, firmwareEdits, restoreShown,
 *        restoreInputs, restoreCard, restoreOutcome, moveBacks, moveBackLine
 *   RL2  loadBearingBlock: CH342's form (the concept's, CH342[1], for 'concept') and CH343's sentence for each of the
 *        four cases, filled, and CH344 with {name}; null for undefined, null, 'concept-slug' and an unknown string
 *   RL3  loadBearingEdit for one field, for each of slug, alias and category: title CH345[0] with {field} and {name}; the
 *        field's sentence (CH345[1], [2] or [3]) with {old} from `opening` and {new} from `sent` as mono runs; CH346
 *        with {field}; CH347; `fields` as given. answerOf keeps a load-bearing refusal's `fields`, so useChange's answer
 *        carries them
 *   RL4  loadBearingEdit for two fields and for three: title CH354[0] with {fields} ("slug and alias", "slug, alias and
 *        category", and the other two pairs, read from CH354's fill slots); the sentences in the order slug, alias,
 *        category even when the answer lists them in another; confirm CH354[1]
 *   RL5  loadBearingEdit gives null for a done answer, another refusal, a load-bearing refusal with no fields or an empty
 *        list, unreached, and null; the same context with a field gives the card (the path runs)
 *   RL6  firmwareEdits sorts what is into the node: its node item to `node`; a missing membership whose from.concept is
 *        among conceptKeys to `moves`; one whose concept is not, or is null, to `relationships`; differs 'properties'
 *        to `relationships`; items into another node, and out of this one, left out; null edits gives the empty view.
 *        A missing set link (IS_A_SUPERSET_OF) whose from.concept is among conceptKeys goes to `relationships`: a move
 *        is a missing HAS_ELEMENT only (review round 1, finding 3)
 *   RL7  restoreShown: true for the owner with a node item, and with only a take-out (decision 74); false for an
 *        admin, for null and other roles, for a view holding only moves, for the empty view and for null
 *   RL8  restoreInputs: { take: [key] } with no takeRelationships key when there are none; with some, each as { type,
 *        from: from.tapestryKey, to: to.tapestryKey }, and never a move; take is [key] even with no node item
 *   RL9  restoreCard: title CH349 and sentence CH350 with {name}; no lines with no relationships and wouldAdd 0;
 *        CH357[0] for one set; CH357[1] with {count} 3 and {sets} "a, b and c"; CH358[0] for 1, CH358[1] for 4; both
 *        lines, CH357 first; a move beside a take-out is not counted; confirm CH351's two strings, keep CH352. A
 *        relationship whose properties differ is still there, so CH357 names only the missing ones: none for a changed
 *        link alone, and only the take-out beside one (review round 1, finding 11)
 *   RL10 restoreOutcome over useChange's answers (explorerChange.answerOf's reading): done to restored; 409 busy and
 *        not-firmware to refused with the code; a network failure and a 500 to unreached; 401 and 403 to gate with the
 *        status
 *   RL11 moveBacks: a move whose concept's line holds the word in one set gives `from` as that set and `to` as
 *        firmware's set, with names; a line holding it in two sets gives from null; relationships (not moves) give
 *        nothing, and null edits gives nothing
 *   RL12 moveBackLine: CH355 with {name} and {set} as runs; with a `from`, control CH356[0] and label CH356[1]; with from
 *        null, control and label null
 *   RL13 deleteShown of { kind: 'refused', code: 'load-bearing' } is false; a would-delete carrying loadBearing still
 *        shows; deleteOutcome, conceptDeleteOutcome and setOutcome keep data.loadBearing on a confirm (passes now)
 *   RW1  WORDS holds CH342 to CH358, each equal to the words file's row, several strings as a list in order
 *   RW2  CH342 to CH358 are named only in src/lib/explorerChange.js and src/lib/explorerWords.js (CH348 and CH353 also
 *        under ui/src/pages/explorer/); explorerChange.js names each id its helpers give; no file under ui/src holds
 *        their text
 *
 * Readings of the plan, written down here:
 *   - A title, a button's words, "keep" and restoreCard's `sentence` are filled strings, as renameLabel gives a
 *     button's words. The plan names runs only for loadBearingBlock's lines, loadBearingEdit's sentences, restoreCard's
 *     lines and moveBackLine's sentence.
 *   - RL3's last check is the plan's "the answer is useChange's: { kind: 'refused', code: 'load-bearing', fields, … }".
 *     useChange resolves to answerOf's reading, and answerOf today keeps no `fields`, so the check holds answerOf to it.
 *   - RL4 holds `fields` to the same fields as the answer's, in any order; RL3 holds it to the answer's list.
 *   - RL9's take-outs are `differs: 'missing'`. A 'properties' relationship is not counted in CH357 (review round 1,
 *     finding 11, settling what this reading left open).
 *   - RL11 reads moveBacks' `concept` as the concept's tapestryKey, or an object carrying it: the plan names the key
 *     and not its form. `to` and `from` are held to { tapestryKey, name }; an extra key passes.
 *   - RL10 takes kind and its one named fact (code, status); an extra key passes.
 *   - RW2: no helper among the nine gives CH348 (the restore control) or CH353 (the restore's toast), so a page names
 *     them. The plan's "named only in" is read as: CH348 and CH353 may also be named under ui/src/pages/explorer/.
 *     Its half "explorerChange.js names each id its helpers give" is this suite's reading of "named in", so the rule is
 *     not vacuous.
 *
 * EXPECTED NOW (review round 1, before its fixes): RL6 fails at its set-link row, which firmwareEdits sorts to
 * `moves`. RL9's two rows pass now: they pin restoreCard's existing filter (finding 11).
 *
 * EXPECTED NOW (pre-implementation):
 *   - RL1 to RL12 FAIL: explorerChange.js exports none of the nine names. Each case loads its function on its own, so
 *     each fails alone, naming the function. RL3 also names answerOf dropping `fields`.
 *   - RL13 FAILS: deleteShown gives true for a load-bearing refusal (story 3's branch). Its other halves pass now.
 *   - RW1 FAILS: WORDS has none of CH342 to CH358.
 *   - RW2 FAILS: explorerChange.js names none of CH342 to CH358. Its "named only in" half and its text half pass now:
 *     no source file names those ids or holds their words yet. Its probe checks that the scanner would catch a breach.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CHANGE = path.join(ROOT, 'src/lib/explorerChange.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const SRC_DIR = path.join(ROOT, 'src');
const UI_SRC = path.join(ROOT, 'ui/src');
const ADR = 'ADR firmware-safety-switch/0004';
const PLAN = 'the test plan, "Names this plan fixes"';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');

/** Deep equality that ignores key order and treats a key holding undefined as absent. */
function same(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i]));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).filter((k) => a[k] !== undefined).sort();
    const kb = Object.keys(b).filter((k) => b[k] !== undefined).sort();
    return same(ka, kb) && ka.every((k) => same(a[k], b[k]));
  }
  return false;
}
/** The named keys of an object, so a check holds the plan's keys and lets an extra key pass. */
const pick = (o, keys) => (o && typeof o === 'object' ? Object.fromEntries(keys.map((k) => [k, o[k]])) : o);
const ids = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => `CH${from + i}`);
/** What a value is on the wire: JSON's reading of it, so a key holding undefined is no key. */
const wire = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

// ── the modules under test, loaded inside each test so a missing name fails only there ─────────────────────────────

const NINE = ['loadBearingBlock', 'loadBearingEdit', 'firmwareEdits', 'restoreShown', 'restoreInputs', 'restoreCard', 'restoreOutcome', 'moveBacks', 'moveBackLine'];

function changeModule() {
  delete require.cache[require.resolve(CHANGE)];
  return require(CHANGE);
}
function change(id, name) {
  const m = changeModule();
  assert(typeof m[name] === 'function', `${id}: explorerChange.js exports no function ${name} (${PLAN})`);
  return m[name];
}
function wordsModule() {
  delete require.cache[require.resolve(WORDS_JS)];
  return require(WORDS_JS);
}

// ── the words file, parsed at run time (test/tapestry-explorer-firmware-safety-lib.test.js's reader) ───────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  assert(fs.existsSync(WORDS_MD), `${rel(WORDS_MD)} is missing; every expected string comes from it`);
  const md = fs.readFileSync(WORDS_MD, 'utf8');
  const rows = new Map();
  let header = null;
  md.split(NL).forEach((line, i) => {
    if (!line.startsWith('|')) { header = null; return; }
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (cells[0] === 'Id') { header = cells; return; }
    if (!header || /^-+$/.test(cells[0])) return;
    if (cells.length !== header.length) throw new Error(`words file line ${i + 1}: ${cells.length} cells under a ${header.length}-column header`);
    if (rows.has(cells[0])) throw new Error(`words file: the id ${cells[0]} starts two rows (lines ${rows.get(cells[0]).line} and ${i + 1})`);
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = { md, rows };
  return wordsCache;
}
const quoted = (cell) => (String(cell).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
function row(id) {
  const r = wordsFile().rows.get(id);
  assert(r, `the words file has no row with the id ${id}`);
  return r;
}
/** The quoted strings of one id's row, in one named column. */
function words(id, column = 'Exact text') {
  const r = row(id);
  assert(column in r.cells, `the words file's row ${id} (line ${r.line}) has no column "${column}"`);
  const q = quoted(r.cells[column]);
  assert(q.length > 0, `the words file's row ${id} (line ${r.line}) holds no quoted string in its "${column}" column`);
  return q;
}
const ONE = (id) => words(id)[0];
/** How WORDS holds a row: its one string, or its strings as a list, in order. */
const asHeld = (id) => { const w = words(id); return w.length === 1 ? w[0] : w; };
const fill = (t, v) => Object.entries(v).reduce((s, [k, x]) => s.split(`{${k}}`).join(String(x)), t);

const STORY4 = ids(342, 358);

/** The words module's WORDS with CH342 to CH358 laid over it from the words file, for the rule cases. */
function wordsIn() {
  const out = { ...wordsModule().WORDS };
  for (const id of STORY4) out[id] = asHeld(id);
  return out;
}

/** CH345's {field} words and CH354's {fields} words, from their "Fill slots" cells, by the fields they name. */
const FIELD_ORDER = ['slug', 'alias', 'category'];
function fieldWords() {
  const one = words('CH345', 'Fill slots');
  assert(one.length === 3, `the words file's CH345 should quote {field}'s three values in its "Fill slots" cell; it quotes ${show(one)}`);
  const many = words('CH354', 'Fill slots');
  assert(many.length === 4, `the words file's CH354 should quote {fields}' four values in its "Fill slots" cell; it quotes ${show(many)}`);
  return {
    field: { slug: one[0], alias: one[1], category: one[2] },
    fields: { 'slug,alias': many[0], 'slug,category': many[1], 'alias,category': many[2], 'slug,alias,category': many[3] },
  };
}

/**
 * The runs explorerChange.fillRuns gives for a template with no backtick, filled with values that hold no marks: the
 * template cut at each **, every other piece bold, each {slot} in `mono` a mono run, runs of one style joined.
 */
function runsOf(template, values = {}, mono = []) {
  const out = [];
  const push = (text, bold, m) => {
    if (text === '') return;
    const last = out[out.length - 1];
    if (last && last.bold === bold && last.mono === m) last.text += text;
    else out.push({ text, bold, mono: m });
  };
  String(template).split('**').forEach((part, i) => {
    part.split(/(\{[^{}]+\})/).forEach((piece) => {
      const s = /^\{([^{}]+)\}$/.exec(piece);
      if (s && s[1] in values) push(String(values[s[1]]), i % 2 === 1, mono.includes(s[1]));
      else push(piece, i % 2 === 1, false);
    });
  });
  return out;
}
/** The suite's runsOf, checked against fillRuns on a bold slot and on two mono slots. */
function runsAgree(id) {
  const { fillRuns } = changeModule();
  assert(typeof fillRuns === 'function', `${id}: explorerChange.js exports no fillRuns`);
  const probes = [
    [words('CH342')[1], { concept: 'relationship type' }, []],
    [words('CH345')[1], { name: 'has element', old: 'HAS_ELEMENT', new: 'HAS_ITEM' }, ['old', 'new']],
  ];
  for (const [t, v, m] of probes) {
    assert(same(fillRuns(t, v, m), runsOf(t, v, m)), `${id}: the suite's runsOf disagrees with explorerChange.fillRuns on ${show(t)}: ${show(runsOf(t, v, m))} against ${show(fillRuns(t, v, m))}`);
  }
}
/** A call's result, or the words of what it threw. */
const attempt = (fn) => { try { return fn(); } catch (err) { return `threw ${err.message}`; } };

// ── the fixtures: Fido, one of firmware's elements, with the read lifecycle firmware-edits' items ─────────────────

const FIRMWARE_AUTHOR = 'dd'.repeat(32);
const addr = (slug) => `39999:${FIRMWARE_AUTHOR}:${slug}`;
const LAST = { at: '2026-12-21T10:00:00.000Z', by: { role: 'owner', pubkey: null }, operation: 'graph move-element', entry: 'chg-1' };
const FIDO = 'tk-fido';
const C_DOG = { tapestryKey: 'tk-c-dog', name: 'dog' };
const C_PET = { tapestryKey: 'tk-c-pet', name: 'pet' };

/** A node item, as the plan shapes it. */
const nodeItem = (key, name) => ({ kind: 'node', address: addr(key), tapestryKey: key, name, differs: ['properties'], last: LAST });
/** A relationship item, as Amendment 1 shapes it: `from` carries its concept. */
const relItem = ({ from, fromName, concept, to = FIDO, toName = 'Fido', differs = 'missing', type = 'HAS_ELEMENT' }) => ({
  kind: 'relationship',
  type,
  from: { address: addr(from), tapestryKey: from, name: fromName, concept },
  to: { address: addr(to), tapestryKey: to, name: toName },
  differs,
  last: LAST,
});

const N_FIDO = nodeItem(FIDO, 'Fido');
const N_REX = nodeItem('tk-rex', 'Rex');
// Firmware puts Fido in good dogs; on this graph Fido was moved to show dogs, and still sits in dog: a move.
const MOVE = relItem({ from: 'tk-s-good-dogs', fromName: 'good dogs', concept: C_DOG });
// Firmware puts Fido in house pets; Fido was taken out of pet: a take-out.
const TAKEOUT = relItem({ from: 'tk-s-house-pets', fromName: 'house pets', concept: C_PET });
// A missing link from a node no concept's class thread holds: concept null.
const LOOSE = relItem({ from: 'tk-s-loose', fromName: 'loose ends', concept: null });
// A kept link whose properties differ, from a set of dog, the concept Fido sits in.
const PROPS = relItem({ from: 'tk-s-best-dogs', fromName: 'best dogs', concept: C_DOG, differs: 'properties' });
// Items for other nodes: into Rex, and out of Fido into Rex.
const INTO_REX = relItem({ from: 'tk-s-good-dogs', fromName: 'good dogs', concept: C_DOG, to: 'tk-rex', toName: 'Rex' });
const OUT_OF_FIDO = relItem({ from: FIDO, fromName: 'Fido', concept: null, to: 'tk-rex', toName: 'Rex', type: 'IS_A_FRIEND_OF' });
// Review round 1, finding 3: firmware puts the set "good dogs" under dog's superset (IS_A_SUPERSET_OF); that link is
// missing here. Its from end is a set of dog, so the server gives it from.concept dog, but move-element moves elements
// between sets, not sets: it is the restore's, never a move.
const S_GOOD = 'tk-s-good-dogs';
const SET_LINK = relItem({ from: 'tk-s-dogs-superset', fromName: 'dogs', concept: C_DOG, to: S_GOOD, toName: 'good dogs', type: 'IS_A_SUPERSET_OF' });

/** lifecycle firmware-edits' data, as the plan shapes it. */
const editsData = (first, wouldAdd = 0) => ({
  count: first.length,
  nodes: first.filter((x) => x.kind === 'node').length,
  relationships: first.filter((x) => x.kind === 'relationship').length,
  first,
  more: 0,
  wouldAdd,
});
const view = (o = {}) => ({ node: null, relationships: [], moves: [], ...o });
const EMPTY_VIEW = view();
const refOf = (r) => ({ type: r.type, from: r.from.tapestryKey, to: r.to.tapestryKey });

// list-node-concepts' concepts, each { tapestryKey, name, key, sets }.
const S_SHOW = { tapestryKey: 'tk-s-show-dogs', name: 'show dogs' };
const S_AGILITY = { tapestryKey: 'tk-s-agility-dogs', name: 'agility dogs' };
const S_ANIMALS = { tapestryKey: 'tk-s-animals', name: 'animals' };
const dogLine = (sets) => ({ tapestryKey: C_DOG.tapestryKey, name: C_DOG.name, key: 'dog', sets });
const ANIMAL_LINE = { tapestryKey: 'tk-c-animal', name: 'animal', key: 'animal', sets: [S_ANIMALS] };

// ── RL1: the nine names ────────────────────────────────────────────────────────────────────────────────────────────

test('RL1: explorerChange.js exports the nine names the plan fixes', () => {
  const m = changeModule();
  const missing = NINE.filter((n) => typeof m[n] !== 'function');
  assert(missing.length === 0, `RL1 (${ADR}, Implementation notes, Explorer; ${PLAN}): explorerChange.js exports no function ${missing.join(', ')}`);
});

// ── RL2 to RL5: the load-bearing confirm and edit card ─────────────────────────────────────────────────────────────

test('RL2: loadBearingBlock gives CH342\'s form and CH343\'s sentence for each of the four cases, filled, with CH344 as the button; null for no case, concept-slug and a case it does not know', () => {
  const loadBearingBlock = change('RL2', 'loadBearingBlock');
  runsAgree('RL2');
  const W = wordsIn();
  const [NEEDS_NODE, NEEDS_CONCEPT] = words('CH342');
  const STOPS = words('CH343');
  assert(STOPS.length === 4, `RL2: the words file's CH343 should hold four sentences, one a case; it holds ${STOPS.length}`);
  const wrong = [];
  const cases = [
    ['concept', { name: 'relationship type', concept: 'relationship type' }, [runsOf(NEEDS_CONCEPT, { concept: 'relationship type' }), runsOf(STOPS[0], { concept: 'relationship type' })], 'relationship type'],
    ['relationship-type', { name: 'has element' }, [runsOf(NEEDS_NODE, { name: 'has element' }), runsOf(STOPS[1], { name: 'has element' })], 'has element'],
    ['fields-set', { name: 'fields' }, [runsOf(NEEDS_NODE, { name: 'fields' }), runsOf(STOPS[2], { name: 'fields' })], 'fields'],
    ['relays-set', { name: 'general-purpose relays' }, [runsOf(NEEDS_NODE, { name: 'general-purpose relays' }), runsOf(STOPS[3], { name: 'general-purpose relays' })], 'general-purpose relays'],
  ];
  for (const [kase, fills, lines, name] of cases) {
    const got = attempt(() => loadBearingBlock(kase, fills, W));
    const want = { lines, button: fill(ONE('CH344'), { name }) };
    if (!got || typeof got !== 'object' || !same(pick(got, ['lines', 'button']), want)) wrong.push(`${kase}: ${show(want)}; got ${show(got)}`);
  }
  if (!cases[0][2][0].some((r) => r.bold && r.text === 'relationship type')) wrong.push('the words file\'s CH342 no longer holds {concept} in bold in its form for a concept');
  for (const kase of [undefined, null, 'concept-slug', 'not-a-case']) {
    const got = attempt(() => loadBearingBlock(kase, { name: 'has element', concept: 'relationship type' }, W));
    if (got !== null) wrong.push(`${show(kase === undefined ? 'undefined' : kase)}: null; got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL2 (${ADR} § 1a; ${PLAN}, loadBearingBlock; story AC-1): ${wrong.join('; ')}`);
});

const OPENING = { slug: 'HAS_ELEMENT', alias: 'hasElement', category: 'core' };
const SENT = { slug: 'HAS_ITEM', alias: 'hasItem', category: 'class', description: 'Puts an element in a set.' };
const LB = (fields) => ({ kind: 'refused', code: 'load-bearing', input: 'acceptBreaking', fields });
const SENTENCE_OF = { slug: 1, alias: 2, category: 3 };
const EDIT_KEYS = ['title', 'sentences', 'confirm', 'keep', 'fields'];

test('RL3: loadBearingEdit for one field (slug, alias, category): CH345\'s title with {field}, the field\'s sentence with {old} and {new} as mono runs, CH346 and CH347, fields as given; answerOf keeps the refusal\'s fields', () => {
  const loadBearingEdit = change('RL3', 'loadBearingEdit');
  runsAgree('RL3');
  const W = wordsIn();
  const CH345 = words('CH345');
  const F = fieldWords();
  const name = 'has element';
  const wrong = [];
  for (const f of FIELD_ORDER) {
    const got = attempt(() => loadBearingEdit(LB([f]), { name, opening: OPENING, sent: SENT }, W));
    const want = {
      title: fill(CH345[0], { field: F.field[f], name }),
      sentences: [runsOf(CH345[SENTENCE_OF[f]], { name, old: OPENING[f], new: SENT[f] }, ['old', 'new'])],
      confirm: fill(ONE('CH346'), { field: F.field[f] }),
      keep: ONE('CH347'),
      fields: [f],
    };
    if (!got || typeof got !== 'object' || !same(pick(got, EDIT_KEYS), want)) wrong.push(`${f}: ${show(want)}; got ${show(got)}`);
  }
  // The answer is useChange's, which is answerOf's reading of the refusal's body (ADR § 2a; the plan's loadBearingEdit).
  const { answerOf } = changeModule();
  const body = { success: false, code: 'load-bearing', input: 'acceptBreaking', loadBearing: 'relationship-type', fields: ['alias'], error: 'Firmware\'s code reads the alias.' };
  const read = attempt(() => answerOf(409, body, null));
  if (!read || read.kind !== 'refused' || read.code !== 'load-bearing' || !same(read.fields, ['alias'])) {
    wrong.push(`answerOf(409, a load-bearing refusal with fields ['alias']) keeps fields, so useChange's answer carries them; got ${show(read)}`);
  }
  assert(wrong.length === 0, `RL3 (${ADR} § 2a; ${PLAN}, loadBearingEdit; story AC-3): ${wrong.join('; ')}`);
});

test('RL4: loadBearingEdit for two fields and for three: CH354\'s title with {fields}, the sentences in the order slug, alias, category whatever order the answer gives, and CH354\'s button', () => {
  const loadBearingEdit = change('RL4', 'loadBearingEdit');
  runsAgree('RL4');
  const W = wordsIn();
  const CH345 = words('CH345');
  const [TITLE, CONFIRM] = words('CH354');
  const F = fieldWords();
  const name = 'has element';
  const wrong = [];
  const cases = [
    [['slug', 'alias'], ['slug', 'alias']],
    [['alias', 'slug'], ['slug', 'alias']],
    [['slug', 'category'], ['slug', 'category']],
    [['category', 'alias'], ['alias', 'category']],
    [['slug', 'alias', 'category'], ['slug', 'alias', 'category']],
    [['category', 'slug', 'alias'], ['slug', 'alias', 'category']],
  ];
  for (const [given, ordered] of cases) {
    const got = attempt(() => loadBearingEdit(LB(given), { name, opening: OPENING, sent: SENT }, W));
    const fieldsWords = F.fields[ordered.join(',')];
    const want = {
      title: fill(TITLE, { fields: fieldsWords, name }),
      sentences: ordered.map((f) => runsOf(CH345[SENTENCE_OF[f]], { name, old: OPENING[f], new: SENT[f] }, ['old', 'new'])),
      confirm: fill(CONFIRM, { fields: fieldsWords }),
      keep: ONE('CH347'),
    };
    if (!got || typeof got !== 'object' || !same(pick(got, ['title', 'sentences', 'confirm', 'keep']), want)) wrong.push(`${show(given)}: ${show(want)}; got ${show(got)}`);
    else if (!Array.isArray(got.fields) || !same([...got.fields].sort(), [...given].sort())) wrong.push(`${show(given)}: fields holds the answer's fields; got ${show(got.fields)}`);
  }
  assert(wrong.length === 0, `RL4 (${ADR} § 2a and the design addition's CH354; ${PLAN}, loadBearingEdit; story AC-3): ${wrong.join('; ')}`);
});

test('RL5: loadBearingEdit gives null for a done answer, another refusal, a load-bearing refusal with no fields or none listed, unreached and null; the same context with a field gives the card', () => {
  const loadBearingEdit = change('RL5', 'loadBearingEdit');
  const W = wordsIn();
  const ctx = { name: 'has element', opening: OPENING, sent: SENT };
  const wrong = [];
  // The path runs: the same context with a load-bearing refusal naming a field gives a card.
  const card = attempt(() => loadBearingEdit(LB(['alias']), ctx, W));
  if (!card || typeof card !== 'object' || !Array.isArray(card.sentences)) wrong.push(`a load-bearing refusal with fields ['alias'] gives the card; got ${show(card)}`);
  const cases = [
    ['a done answer (updated)', { kind: 'done', data: { outcome: 'updated' } }],
    ['another refusal (name-in-use)', { kind: 'refused', code: 'name-in-use', concepts: ['tk-c-dog'] }],
    ['a lock refusal (firmware-node)', { kind: 'refused', code: 'firmware-node', lock: { code: 'firmware-node', sentOff: false } }],
    ['a refusal with no code', { kind: 'refused', code: null }],
    ['a load-bearing refusal with no fields', { kind: 'refused', code: 'load-bearing', input: 'acceptBreaking' }],
    ['a load-bearing refusal with an empty fields list', LB([])],
    ['unreached', { kind: 'unreached' }],
    ['null', null],
  ];
  for (const [what, answer] of cases) {
    const got = attempt(() => loadBearingEdit(answer, ctx, W));
    if (got !== null) wrong.push(`${what}: null; got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL5 (${ADR} § 2a; ${PLAN}, loadBearingEdit "null for any other answer, or one with no fields"; story AC-5): ${wrong.join('; ')}`);
});

// ── RL6 to RL10: the restore ───────────────────────────────────────────────────────────────────────────────────────

test('RL6: firmwareEdits sorts what is into the node: its item to node, a missing membership of a concept it is in to moves, a take-out, a concept-less one and a changed one to relationships; other nodes\' items left out; null edits gives the empty view', () => {
  const firmwareEdits = change('RL6', 'firmwareEdits');
  const wrong = [];
  const check = (what, args, want) => {
    const got = attempt(() => firmwareEdits(...args));
    if (!got || typeof got !== 'object' || !same(pick(got, ['node', 'relationships', 'moves']), want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  };
  const all = editsData([N_REX, N_FIDO, INTO_REX, MOVE, OUT_OF_FIDO, TAKEOUT, LOOSE, PROPS], 2);
  check('Fido, still in dog', [all, FIDO, [C_DOG.tapestryKey]], { node: N_FIDO, relationships: [TAKEOUT, LOOSE, PROPS], moves: [MOVE] });
  check('Fido, in no concept the page knows: the missing membership of dog is a take-out', [all, FIDO, []], { node: N_FIDO, relationships: [MOVE, TAKEOUT, LOOSE, PROPS], moves: [] });
  check('Fido, still in dog and pet: no take-out, two moves', [all, FIDO, [C_DOG.tapestryKey, C_PET.tapestryKey]], { node: N_FIDO, relationships: [LOOSE, PROPS], moves: [MOVE, TAKEOUT] });
  check('Fido with no node item listed (decision 74)', [editsData([TAKEOUT]), FIDO, [C_DOG.tapestryKey]], { node: null, relationships: [TAKEOUT], moves: [] });
  check('a node the read lists nothing for', [all, 'tk-spot', [C_DOG.tapestryKey]], EMPTY_VIEW);
  check('null edits', [null, FIDO, [C_DOG.tapestryKey]], EMPTY_VIEW);
  check('undefined edits', [undefined, FIDO, [C_DOG.tapestryKey]], EMPTY_VIEW);
  check('edits with no first', [{ count: 0, nodes: 0, relationships: 0, more: 0, wouldAdd: 0 }, FIDO, [C_DOG.tapestryKey]], EMPTY_VIEW);
  check('a missing set link (IS_A_SUPERSET_OF) from a set of dog, into a set whose page is in dog: the restore\'s, not a move (review round 1, finding 3)', [editsData([SET_LINK]), S_GOOD, [C_DOG.tapestryKey]], { node: null, relationships: [SET_LINK], moves: [] });
  assert(wrong.length === 0, `RL6 (${ADR} § 5c and Amendment 1, item 1; ${PLAN}, firmwareEdits; story AC-7, AC-11): ${wrong.join('; ')}`);
});

test('RL7: restoreShown is true for the owner with a node item, and with only a take-out; false for an admin, other roles and null, for only moves, the empty view and null', () => {
  const restoreShown = change('RL7', 'restoreShown');
  const V_NODE = view({ node: N_FIDO });
  const V_TAKEOUT = view({ relationships: [TAKEOUT] });
  const V_MOVES = view({ moves: [MOVE] });
  const cases = [
    ['the owner, a node item', 'owner', V_NODE, true],
    ['the owner, only a take-out (decision 74)', 'owner', V_TAKEOUT, true],
    ['the owner, a node item, a take-out and a move', 'owner', view({ node: N_FIDO, relationships: [TAKEOUT], moves: [MOVE] }), true],
    ['the owner, only moves', 'owner', V_MOVES, false],
    ['the owner, the empty view', 'owner', EMPTY_VIEW, false],
    ['the owner, a null view', 'owner', null, false],
    ['an admin, a node item', 'admin', V_NODE, false],
    ['an admin, only a take-out', 'admin', V_TAKEOUT, false],
    ['a signed-in reader, a node item', 'signed-in', V_NODE, false],
    ['a visitor, a node item', 'visitor', V_NODE, false],
    ['no role, a node item', null, V_NODE, false],
  ];
  const wrong = [];
  for (const [what, role, v, want] of cases) {
    const got = attempt(() => restoreShown(role, v));
    if (got !== want) wrong.push(`${what}: ${want}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL7 (${ADR} § 3a and Amendment 1, item 2; ${PLAN}, restoreShown; story AC-7, decision 74): ${wrong.join('; ')}`);
});

test('RL8: restoreInputs gives { take: [key] } with no takeRelationships key when there are none; with some, each as { type, from, to } by tapestryKey, never a move; take is [key] even with no node item', () => {
  const restoreInputs = change('RL8', 'restoreInputs');
  const wrong = [];
  const check = (what, v, want) => {
    const got = attempt(() => restoreInputs(FIDO, v));
    const sent = typeof got === 'string' ? got : wire(got);
    if (!same(sent, want)) wrong.push(`${what}: ${show(want)}; got ${show(sent)}`);
    else if (sent && !('takeRelationships' in want) && Object.prototype.hasOwnProperty.call(sent, 'takeRelationships')) wrong.push(`${what}: no takeRelationships key; got ${show(sent)}`);
  };
  check('a node item alone', view({ node: N_FIDO }), { take: [FIDO] });
  check('a node item and a move: the move is not taken', view({ node: N_FIDO, moves: [MOVE] }), { take: [FIDO] });
  check('a node item, a take-out, a changed link and a move', view({ node: N_FIDO, relationships: [TAKEOUT, PROPS], moves: [MOVE] }), { take: [FIDO], takeRelationships: [refOf(TAKEOUT), refOf(PROPS)] });
  check('only a take-out (Amendment 1, item 3: take is still the node)', view({ relationships: [TAKEOUT] }), { take: [FIDO], takeRelationships: [refOf(TAKEOUT)] });
  if (refOf(TAKEOUT).from !== 'tk-s-house-pets' || refOf(TAKEOUT).to !== FIDO) wrong.push('the suite\'s refOf does not give tapestryKeys');
  assert(wrong.length === 0, `RL8 (${ADR} § 5c and Amendment 1, item 3; ${PLAN}, restoreInputs; story AC-9, AC-11): ${wrong.join('; ')}`);
});

const setLink = (key, name) => relItem({ from: key, fromName: name, concept: C_PET });

test('RL9: restoreCard: CH349 and CH350 with {name}; CH357 for the sets a take-out brings back (one, or {count} and {sets} "a, b and c"); CH358 for wouldAdd (1, or {count}); CH357 first; a move is not counted; CH351\'s two strings and CH352', () => {
  const restoreCard = change('RL9', 'restoreCard');
  runsAgree('RL9');
  const W = wordsIn();
  const name = 'Fido';
  const [ONE_SET, SETS] = words('CH357');
  const [ONE_ITEM, ITEMS] = words('CH358');
  const [RESTORE, RESTORING] = words('CH351');
  const frame = { title: fill(ONE('CH349'), { name }), sentence: fill(ONE('CH350'), { name }), confirm: [fill(RESTORE, { name }), fill(RESTORING, { name })], keep: ONE('CH352') };
  const wrong = [];
  const check = (what, v, wouldAdd, lines) => {
    const got = attempt(() => restoreCard(name, v, wouldAdd, W));
    const want = { ...frame, lines };
    if (!got || typeof got !== 'object' || !same(pick(got, ['title', 'sentence', 'lines', 'confirm', 'keep']), want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  };
  check('a node item, no relationships, wouldAdd 0: no lines', view({ node: N_FIDO }), 0, []);
  check('one take-out, and a move beside it', view({ node: N_FIDO, relationships: [TAKEOUT], moves: [MOVE] }), 0, [runsOf(ONE_SET, { name, set: 'house pets' })]);
  check('only a take-out, no node item', view({ relationships: [TAKEOUT] }), 0, [runsOf(ONE_SET, { name, set: 'house pets' })]);
  check('three take-outs', view({ node: N_FIDO, relationships: [setLink('tk-s-a', 'a'), setLink('tk-s-b', 'b'), setLink('tk-s-c', 'c')] }), 0, [runsOf(SETS, { name, count: 3, sets: 'a, b and c' })]);
  check('wouldAdd 1', view({ node: N_FIDO }), 1, [runsOf(ONE_ITEM, {})]);
  check('wouldAdd 4', view({ node: N_FIDO }), 4, [runsOf(ITEMS, { count: 4 })]);
  check('one take-out and wouldAdd 2: CH357, then CH358', view({ node: N_FIDO, relationships: [TAKEOUT] }), 2, [runsOf(ONE_SET, { name, set: 'house pets' }), runsOf(ITEMS, { count: 2 })]);
  // Review round 1, finding 11: a link whose properties differ is still there, so CH357 names only the missing ones.
  check('a changed link alone: no CH357', view({ node: N_FIDO, relationships: [PROPS] }), 0, []);
  check('a take-out and a changed link: CH357 names only the take-out', view({ node: N_FIDO, relationships: [TAKEOUT, PROPS] }), 0, [runsOf(ONE_SET, { name, set: 'house pets' })]);
  assert(wrong.length === 0, `RL9 (${ADR} §§ 4a and 5c, and the design addition's CH357 and CH358; ${PLAN}, restoreCard; story AC-8): ${wrong.join('; ')}`);
});

test('RL10: restoreOutcome over useChange\'s answers: done is restored; a 409 busy or not-firmware is refused with its code; a network failure and a 500 are unreached; a 401 and a 403 are gate with the status', () => {
  const restoreOutcome = change('RL10', 'restoreOutcome');
  const { answerOf } = changeModule();
  const wrong = [];
  // useChange resolves to answerOf(status, body, networkError), the reading every outcome reader of explorerChange takes.
  const cases = [
    ['a 200 (done)', answerOf(200, { success: true, data: { installed: true } }, null), { kind: 'restored' }],
    ['a 409 busy', answerOf(409, { success: false, code: 'busy', error: 'Another lifecycle run holds the lock.' }, null), { kind: 'refused', code: 'busy' }],
    ['a 409 not-firmware', answerOf(409, { success: false, code: 'not-firmware', input: 'takeRelationships', error: 'x' }, null), { kind: 'refused', code: 'not-firmware' }],
    ['a network failure', answerOf(0, null, 'Failed to fetch'), { kind: 'unreached' }],
    ['a 500 (CH52 covers both)', answerOf(500, { success: false, error: 'x' }, null), { kind: 'unreached' }],
    ['a 401', answerOf(401, { success: false, code: 'sign-in-required', error: 'x' }, null), { kind: 'gate', status: 401 }],
    ['a 403', answerOf(403, { success: false, code: 'not-allowed', error: 'x' }, null), { kind: 'gate', status: 403 }],
  ];
  for (const [what, answer, want] of cases) {
    const got = attempt(() => restoreOutcome(answer));
    if (!got || typeof got !== 'object' || !same(pick(got, Object.keys(want)), want)) wrong.push(`${what} (${show(answer)}): ${show(want)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL10 (${ADR}, Implementation notes, "what the restore's answer means"; ${PLAN}, restoreOutcome; story AC-9, AC-10): ${wrong.join('; ')}`);
});

// ── RL11 and RL12: the move back ───────────────────────────────────────────────────────────────────────────────────

const conceptKeyOf = (c) => (typeof c === 'string' ? c : c && typeof c === 'object' ? c.tapestryKey : c);
const END_KEYS = ['tapestryKey', 'name'];
/** A moveBacks entry with `to` and `from` held to { tapestryKey, name } and `concept` to its key. */
const moveShape = (m) => (m && typeof m === 'object'
  ? { concept: conceptKeyOf(m.concept), to: pick(m.to, END_KEYS), from: m.from === null ? null : pick(m.from, END_KEYS) }
  : m);

test('RL11: moveBacks: a move whose concept\'s line holds the word in one set gives from that set and to firmware\'s set; two sets give from null; relationships give nothing', () => {
  const moveBacks = change('RL11', 'moveBacks');
  const wrong = [];
  const check = (what, args, want) => {
    const got = attempt(() => moveBacks(...args));
    const shaped = Array.isArray(got) ? got.map(moveShape) : got;
    if (!same(shaped, want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  };
  const edits = editsData([N_FIDO, INTO_REX, MOVE, TAKEOUT, LOOSE, PROPS]);
  const GOOD = { tapestryKey: 'tk-s-good-dogs', name: 'good dogs' };
  check('dog\'s line holds Fido in show dogs alone', [edits, FIDO, [dogLine([S_SHOW]), ANIMAL_LINE]], [{ concept: C_DOG.tapestryKey, to: GOOD, from: S_SHOW }]);
  check('dog\'s line holds Fido in show dogs and agility dogs', [edits, FIDO, [dogLine([S_SHOW, S_AGILITY]), ANIMAL_LINE]], [{ concept: C_DOG.tapestryKey, to: GOOD, from: null }]);
  check('only relationships: a take-out, a concept-less link and a changed one', [editsData([N_FIDO, TAKEOUT, LOOSE, PROPS]), FIDO, [dogLine([S_SHOW]), ANIMAL_LINE]], []);
  check('the move, with Fido in no concept the page knows: a take-out, no move back', [edits, FIDO, [ANIMAL_LINE]], []);
  check('null edits', [null, FIDO, [dogLine([S_SHOW])]], []);
  assert(wrong.length === 0, `RL11 (${ADR} § 5c; ${PLAN}, moveBacks; story AC-11, decisions 73 and 74): ${wrong.join('; ')}`);
});

test('RL12: moveBackLine gives CH355 with {name} and {set} as runs; with a from, CH356\'s control and its label; with from null, neither', () => {
  const moveBackLine = change('RL12', 'moveBackLine');
  runsAgree('RL12');
  const W = wordsIn();
  const name = 'Fido';
  const [CONTROL, LABEL] = words('CH356');
  const GOOD = { tapestryKey: 'tk-s-good-dogs', name: 'good dogs' };
  const sentence = runsOf(ONE('CH355'), { name, set: 'good dogs' });
  const wrong = [];
  const cases = [
    ['a move from show dogs', { concept: C_DOG.tapestryKey, to: GOOD, from: S_SHOW }, { sentence, control: CONTROL, label: fill(LABEL, { name, set: 'good dogs' }) }],
    ['a move from two sets (from null)', { concept: C_DOG.tapestryKey, to: GOOD, from: null }, { sentence, control: null, label: null }],
  ];
  for (const [what, move, want] of cases) {
    const got = attempt(() => moveBackLine(move, name, W));
    const shaped = got && typeof got === 'object' ? { sentence: got.sentence, control: got.control === undefined ? 'undefined' : got.control, label: got.label === undefined ? 'undefined' : got.label } : got;
    if (!same(shaped, want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL12 (${ADR} § 5c, and the design addition's CH355 and CH356; ${PLAN}, moveBackLine; story AC-11): ${wrong.join('; ')}`);
});

// ── RL13: the check accepts ────────────────────────────────────────────────────────────────────────────────────────

test('RL13: deleteShown of a load-bearing refusal is false, since the check accepts; a would-delete carrying loadBearing still shows; the three outcome readers keep data.loadBearing on a confirm', () => {
  const m = changeModule();
  const wrong = [];
  const refusal = attempt(() => m.deleteShown({ kind: 'refused', code: 'load-bearing' }));
  if (refusal !== false) wrong.push(`deleteShown({ kind: 'refused', code: 'load-bearing' }): false, since the check sends acceptBreaking and a load-bearing delete arrives as a would-delete; got ${show(refusal)}`);
  const accepted = { kind: 'done', data: { outcome: 'would-delete', loadBearing: 'relationship-type', firmware: true, relationships: [] } };
  const shown = attempt(() => m.deleteShown(accepted));
  if (shown !== true) wrong.push(`deleteShown of a would-delete with loadBearing: true; got ${show(shown)}`);
  // The card reads outcome.data.loadBearing as it reads outcome.data.firmware for CH341 (the plan, "runs").
  for (const reader of ['deleteOutcome', 'conceptDeleteOutcome', 'setOutcome']) {
    const got = attempt(() => m[reader](accepted));
    if (!got || got.kind !== 'confirm' || !got.data || got.data.loadBearing !== 'relationship-type') wrong.push(`${reader} of a would-delete with loadBearing: confirm, its data keeping loadBearing; got ${show(got)}`);
  }
  assert(wrong.length === 0, `RL13 (${ADR} § 1a and Implementation notes, "deleteShown's load-bearing branch goes"; ${PLAN}): ${wrong.join('; ')}`);
});

// ── RW1 and RW2: the words ─────────────────────────────────────────────────────────────────────────────────────────

test('RW1: WORDS holds CH342 to CH358, each equal to the words file\'s row, several strings as a list in order', () => {
  const { WORDS } = wordsModule();
  const wrong = [];
  const missing = STORY4.filter((id) => !(id in WORDS));
  if (missing.length) wrong.push(`WORDS has no ${missing.join(', ')}`);
  for (const id of STORY4) {
    if (!(id in WORDS)) continue;
    const want = asHeld(id);
    if (!same(WORDS[id], want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)} (words file line ${row(id).line})`);
  }
  assert(wrong.length === 0, `RW1 (${ADR}, Implementation notes, "the words go in src/lib/explorerWords.js"; ${PLAN}; story AC-12): ${wrong.join('; ')}`);
});

// The source scanner, test/tapestry-explorer-firmware-safety-lib.test.js's (FW3).
const STRIP = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*"|`(?:[^`\\]|\\[\s\S])*`/g;
/** The source with its comments blanked and its strings kept, in one pass left to right. */
const withoutComments = (src) => src.replace(STRIP, (m) => (m[0] === '/' ? ' ' : m));
/** Which of the ids the source names outside a comment, as whole ids. */
const namesIn = (src, list) => { const code = withoutComments(src); return list.filter((id) => new RegExp(`\\b${id}\\b`).test(code)); };
/** Which of the pieces of text the source holds outside a comment, an escaped quote read as the quote. */
const piecesIn = (src, pieces) => { const code = withoutComments(src).replace(/\\(['"`])/g, '$1'); return pieces.filter((p) => code.includes(p)); };
const CODE_FILE = /\.(?:[cm]?jsx?|ts|tsx|css)$/;
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(f));
    else if (CODE_FILE.test(e.name)) out.push(f);
  }
  return out;
}
const read = (f) => fs.readFileSync(f, 'utf8');

test('RW2: CH342 to CH358 are named only in explorerChange.js and explorerWords.js (CH348 and CH353 also under ui/src/pages/explorer/); explorerChange.js names each its helpers give; no file under ui/src holds their text', () => {
  const CHANGE_REL = 'src/lib/explorerChange.js';
  const WORDS_REL = 'src/lib/explorerWords.js';
  const PAGES = 'ui/src/pages/explorer/';
  // No helper of the nine gives the restore control (CH348) or the restore's toast (CH353): a page names them.
  const PAGE_IDS = ['CH348', 'CH353'];
  const HELPER_IDS = STORY4.filter((id) => !PAGE_IDS.includes(id));
  const allowed = (id, r) => r === CHANGE_REL || r === WORDS_REL || (PAGE_IDS.includes(id) && r.startsWith(PAGES));
  // Each string's pieces between its {slots} and marks, kept when long enough to stand for the string alone.
  const pieces = STORY4.flatMap((id) => words(id).flatMap((w) => w.split(/\{[^}]*\}|\*\*|`/).map((p) => p.trim()).filter((p) => p.length >= 12)));

  // The scanner can catch a breach: a name in code and a string, never in a comment, and a word typed as text.
  const probe = ['const a = "the instance\'s owner"; // CH344 in a comment', '/* CH345 */ const b = WORDS.CH342;', `const c = 'it reads CH349'; const d = <p>${ONE('CH352')}</p>;`].join(NL);
  const probeNames = namesIn(probe, STORY4);
  assert(same(probeNames, ['CH342', 'CH349']), `RW2: the suite's scanner should find CH342 and CH349 in its probe, and not the commented CH344 and CH345; it found ${show(probeNames)}`);
  assert(piecesIn(probe, pieces).includes(ONE('CH352')), `RW2: the suite's scanner should find CH352's words typed in its probe; it found ${show(piecesIn(probe, pieces))}`);

  const sources = [...walk(SRC_DIR), ...walk(UI_SRC)];
  assert(sources.length > 100 && sources.some((f) => rel(f) === WORDS_REL) && sources.some((f) => rel(f) === CHANGE_REL),
    `RW2: the scan of src/ and ui/src/ found ${sources.length} files, without ${WORDS_REL} or ${CHANGE_REL}`);
  const wrong = [];
  for (const f of sources) {
    const r = rel(f);
    const src = read(f);
    const out = namesIn(src, STORY4).filter((id) => !allowed(id, r));
    if (out.length) wrong.push(`${r} names ${out.join(', ')}`);
    if (r.startsWith('ui/src/')) {
      const typed = piecesIn(src, pieces);
      if (typed.length) wrong.push(`${r} holds the words ${typed.map((p) => show(p)).join(', ')} as its own text; they come from WORDS`);
    }
  }
  const unnamed = HELPER_IDS.filter((id) => namesIn(read(CHANGE), [id]).length === 0);
  if (unnamed.length) wrong.push(`${CHANGE_REL} names none of ${unnamed.join(', ')}: its helpers give these words, from WORDS by id`);
  assert(wrong.length === 0, `RW2 (${ADR}, Implementation notes, "the words go in src/lib/explorerWords.js" and "these stay in explorerChange.js"; ${PLAN}; story AC-12): ${wrong.join('; ')}`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}firmware-safety-switch #4: the load-bearing confirm, the restore, the move back, and the words${NL}`);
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
