'use strict';
/**
 * tapestry-explorer-read #6: one word, its fields at its tier. The pure functions that give a word's tier and its
 * fields card's rows (src/lib/explorerWord.js: tierOf, valueOf, fieldsOf), and the words they add to
 * src/lib/explorerWords.js.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0006-one-word-its-fields-at-its-tier-a-fields-read-and-the-tier-in-the-page.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.test-plan.md
 *
 * Stack-free. The modules load under node. Every expected string comes from
 * product-team/guides/tapestry-explorer-design-words.md, read and parsed at run time as
 * test/tapestry-explorer-word-lib.test.js reads it, and FILLS' new value comes from the story's own words, read the same
 * way. The answers the functions take are built by hand in the shapes the plan fixes: the page read's rows
 * (graph list-validation-nodes, { tapestryKey, name, concept }), the check read's answer (graph check-node,
 * { node, pov, built, builtAt, json, checks }) and the fields read's answer (graph list-node-fields,
 * { node, pov, header, json, concepts, sections, schemas }). They copy the shapes of the story's check figures: Rover
 * from dog and from word, dog's concept header from concept header and from word, tapestry protocol and physics glossary
 * entry's header with no Tapestry JSON, and the record with no section relationship. No figure from a live graph is
 * pinned. test/tapestry-explorer-fields.test.js mounts the page.
 *
 *   FL1   tierOf, rule 1: TL4 when no row of the page read names the concept seen from, at once: while the check
 *         reads, when it failed, and whatever its answer holds; concept is the seen concept
 *   FL2   tierOf, rules 2 and 3: TL7 when the check read failed, even over an answer it still holds; TL6 while the
 *         check has not answered, whatever the mark will be, so a mark not yet arrived never gives TL3
 *   FL3   tierOf, rule 5: TL1 when every check of the seen concept's rows passes, TL2 when any fails, TL3 when none
 *         fails and one could not be checked (the check figures; a concept with two JSON Schema nodes; one JSON Schema
 *         node under two concepts, each taking its own concept's check)
 *   FL4   tierOf, rule 4: TL7 for a row of the seen concept whose check the answer lacks, before rule 5; a missing
 *         check on another concept's row changes nothing
 *   FL5   valueOf: null for absent and for the empty string; text as stored, line breaks kept; a number, true, false or
 *         null as JSON text; an object and the empty list as compact JSON; a list with items one item at a time
 *   FL6   fieldsOf at TL1: one row per field the JSON Schema names, in its order, each value by valueOf, a named field
 *         the section lacks null, a field it does not name left out (Rover from dog, dog's concept header from concept
 *         header, every value form); a section that is no object gives each field null and no noSection
 *   FL7   fieldsOf at TL1 for a concept with two JSON Schema nodes: each field once, the first row's schema first, in
 *         the rows' order; a schema the rows do not name, or of another concept, left out
 *   FL8   fieldsOf at Tier 1, a word: Name from the seen concept's section, then the section word; Description the
 *         same; null, the empty string, a section that is no object and a concept with no key each skip their step
 *         (Rover from word, Rover from dog at Tier 1, the record's name, TL4)
 *   FL9   fieldsOf at Tier 1, a concept header: Names from the section conceptHeader's oNames when it is an object,
 *         else null; Description from the seen concept's section, then conceptHeader, then word (dog's concept header
 *         from word)
 *   FL10  fieldsOf with no Tapestry JSON (missing) or one the Explorer cannot read: Name or Names and Description null,
 *         and no noSection (tapestry protocol, physics glossary entry's header, a garbled word)
 *   FL11  noSection and none: noSection the seen concept's key when the Tapestry JSON is held and lacks that section,
 *         at either tier (the record from relationship); none at TL1 when no field is named and noSection is null (two
 *         JSON Schemas that name no field, a concept with no key)
 *   FL12  no Tier 3: WORDS holds the six tier lines and no TL5, TL8 or TL9, and tierOf gives only TL1, TL2, TL3, TL4,
 *         TL6 and TL7 over every state FL1 to FL4 build, each of them at least once
 *   FL13  fieldsOf at TL6 and TL7: the Tier 1 rows, the same as at TL2, TL3 and TL4; pending at TL6 alone; advanced at
 *         TL2, TL3, TL4 and TL7, not at TL1 or TL6
 *   FL14  WORDS holds TL1, TL2, TL3, TL4, TL6, TL7, L1, X127 (two), X128, X129 and X247 as the words file holds them,
 *         and no TL5; FILLS.wordFields is the story's "this word's fields", the fill of X43 and X85's fourth form
 *
 * EXPECTED NOW (pre-implementation): every test FAILS. FL1 to FL4 fail because src/lib/explorerWord.js exports no
 * tierOf() (ADR Decision 4). FL5 fails because it exports no valueOf(), and FL6 to FL11 and FL13 because it exports no
 * fieldsOf() (Decision 5). FL12 fails because WORDS holds none of the six tier lines and explorerWord.js exports no
 * tierOf(). FL14 fails because WORDS holds none of Decision 8's ids and FILLS holds no wordFields. Each message names
 * what is missing, with the ADR decision and the plan's section. No test here is a guard that passes now.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB_DIR = path.join(ROOT, 'src/lib');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const STORY_MD = path.join(ROOT, 'engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md');
const ADR = 'ADR tapestry-explorer-read/0006';
const PLAN_LIB = 'the test plan, "The pure module"';
const PLAN_WORDS = 'the test plan, "The words"';
const NL = String.fromCharCode(10);
const DECISION = { tierOf: 'Decision 4', valueOf: 'Decision 5', fieldsOf: 'Decision 5' };

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => (v === undefined ? 'undefined' : JSON.stringify(v));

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

// ── the modules under test, loaded lazily so a missing file, export or id fails inside its test ────────────────────

function load(id, name, why) {
  const file = path.join(LIB_DIR, `${name}.js`);
  assert(fs.existsSync(file), `${id}: src/lib/${name}.js does not exist (${why})`);
  delete require.cache[require.resolve(file)];
  return require(file);
}
/**
 * An export of the module's own: every object inherits a valueOf from Object.prototype, so `typeof M.valueOf` is
 * "function" with no export at all. Only an own property counts.
 */
const exports_ = (M, f) => Object.prototype.hasOwnProperty.call(M, f) && typeof M[f] === 'function';
/** src/lib/explorerWord.js, with each named function. */
function wordLib(id, ...fns) {
  const M = load(id, 'explorerWord', `${ADR} Decisions 4 and 5`);
  const missing = fns.filter((f) => !exports_(M, f));
  assert(missing.length === 0, `${id}: src/lib/explorerWord.js exports no ${missing.map((f) => `${f}()`).join(' and no ')} yet (${ADR} ${missing.map((f) => `${DECISION[f]}: "explorerWord.js gains ${f}"`).join('; ')}; ${PLAN_LIB}, ${missing.join(', ')})`);
  return M;
}
/** src/lib/explorerWords.js, its WORDS holding each named id. */
function wordsLib(id, ...ids) {
  const M = load(id, 'explorerWords', `${ADR} Decision 8`);
  assert(M.WORDS && typeof M.WORDS === 'object', `${id}: src/lib/explorerWords.js exports WORDS`);
  const missing = ids.filter((k) => !(k in M.WORDS));
  assert(missing.length === 0, `${id}: WORDS in src/lib/explorerWords.js has no ${missing.join(', ')} yet (${ADR} Decision 8: "WORDS gains, each by its id and verbatim"; ${PLAN_WORDS})`);
  return M;
}

// ── the words file, parsed at run time (as test/tapestry-explorer-word-lib.test.js parses it) ───────────────────────

let wordsCache = null;
function wordsFile() {
  if (wordsCache) return wordsCache;
  assert(fs.existsSync(WORDS_MD), `${path.relative(ROOT, WORDS_MD)} is missing; every expected string comes from it`);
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
const quoted = (text) => (String(text).match(/"[^"]*"/g) || []).map((q) => q.slice(1, -1));
function rowOf(id) {
  const r = wordsFile().rows.get(id);
  assert(r, `the words file has no row with the id ${id}`);
  return r;
}
function cell(id, column) {
  const r = rowOf(id);
  assert(column in r.cells, `the words file's row ${id} (line ${r.line}) has no column "${column}"`);
  return r.cells[column];
}
/** The quoted strings of one id's row, in one named column. */
function words(id, column = 'Exact text') {
  const q = quoted(cell(id, column));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return q;
}
const fillLocal = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), String(template));
/** The value a sample puts in a template's one slot: the template's text before and after the slot must frame it. */
function slotValue(template, slot, sample, where) {
  const [pre, post, extra] = String(template).split(`{${slot}}`);
  assert(post !== undefined && extra === undefined, `${where}: the template ${show(template)} holds {${slot}} once; the words file changed`);
  assert(sample.startsWith(pre) && sample.endsWith(post) && sample.length >= pre.length + post.length,
    `${where}: ${show(sample)} is not ${show(template)} with {${slot}} filled; the words file changed`);
  return sample.slice(pre.length, sample.length - post.length);
}

// ── the reads' answers, built by hand in the plan's shapes ─────────────────────────────────────────────────────────

const key = (n) => `6f1e1d00-0000-4000-8000-${String(n).padStart(12, '0')}`;
const concept = (n, name, k) => ({ tapestryKey: key(n), name, key: k });
const schemaNode = (n, name) => ({ tapestryKey: key(n), name });
/** The concepts, each { tapestryKey, name, key } as the fields read and a check name a concept. */
const C = {
  dog: concept(1, 'dog', 'dog'),
  word: concept(2, 'word', 'word'),
  conceptHeader: concept(3, 'concept header', 'conceptHeader'),
  relationship: concept(4, 'relationship', 'relationship'),
  graph: concept(5, 'graph', 'graph'),
  tapestry: concept(6, 'tapestry', 'tapestry'),
  animal: concept(7, 'animal', 'animal'),
  // A concept with no JSON Schema node (TL4's declared sample, B33).
  crate: concept(8, 'crate', 'crate'),
  // A concept with no key (ADR Decision 9, case 5).
  box: concept(9, 'box', null),
  pair: concept(10, 'pair', 'pair'),
  gadget: concept(11, 'gadget', 'gadget'),
};
/** JSON Schema nodes, each { tapestryKey, name }. */
const S = {
  dog: schemaNode(101, 'JSON schema for the concept of dogs'),
  word: schemaNode(102, 'JSON schema for the concept of words'),
  conceptHeader: schemaNode(103, 'JSON schema for the concept of concept headers'),
  relationship: schemaNode(104, 'JSON schema for the concept of relationships'),
  graph: schemaNode(105, 'JSON schema for the concept of graphs'),
  tapestry: schemaNode(106, 'JSON schema for the concept of tapestries'),
  tapestry2: schemaNode(107, 'second JSON schema for the concept of tapestries'),
  animal: schemaNode(108, 'JSON schema for the concept of animals'),
  // One JSON Schema node that points to the headers of dog and animal: two rows, one for each concept.
  shared: schemaNode(109, 'JSON schema shared by dogs and animals'),
  crate: schemaNode(110, 'JSON schema the graph no longer joins to crate'),
  box: schemaNode(111, 'JSON schema for the concept of boxes'),
  pairA: schemaNode(112, 'JSON schema A for the concept of pairs'),
  pairB: schemaNode(113, 'JSON schema B for the concept of pairs'),
  gadget: schemaNode(114, 'JSON schema for the concept of gadgets'),
};
/** A row of the page read, graph list-validation-nodes: { tapestryKey, name, concept }. */
const vnRow = (s, c) => ({ tapestryKey: s.tapestryKey, name: s.name, concept: c.tapestryKey });
/** One check of graph check-node: { schema, concept, outcome, cause, problem, findings }. */
const check = (c, s, outcome, cause = null) => ({ schema: s, concept: c, outcome, cause, problem: null, findings: [] });
/** The check read's whole answer. */
const checkAnswer = (checks, json = 'held') => ({ node: key(900), pov: 'everyone', built: true, builtAt: '2026-12-05T09:08:00.000Z', json, checks });
/** The check read's state as tierOf takes it: { answer, failed }. */
const PENDING = () => ({ answer: null, failed: false });
const FAILED = () => ({ answer: null, failed: true });
const answered = (checks, json = 'held') => ({ answer: checkAnswer(checks, json), failed: false });

const POV = { name: 'everyone', observer: null, cutoff: null, scored: false };
/** One schema of the fields read: { schema: { tapestryKey, name }, concept: { tapestryKey, name, key }, fields }. */
const schemaRow = (s, c, fields) => ({ schema: { tapestryKey: s.tapestryKey, name: s.name }, concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key }, fields });
/** The fields read's whole answer: { node, pov, header, json, concepts, sections, schemas }. */
const fieldsAnswer = ({ node = key(901), header = false, json = 'held', concepts, sections, schemas }) => ({ node, pov: POV, header, json, concepts, sections, schemas });

const WORD_FIELDS = ['slug', 'name', 'wordTypes'];
const DOG_NAMES = { singular: 'dog', plural: 'dogs' };
const RECORD_NAME = 'superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays';

/**
 * Rover (the story's check figures): an element of dog and of word. It passes dog's JSON Schema and fails word's. Its
 * section dog holds slug, name and breed in that order, and one field dog's JSON Schema does not name; dog's JSON Schema
 * names slug, breed and name. Its section word names it "dog: Rover" and holds no description.
 */
function rover() {
  return {
    nodes: [vnRow(S.dog, C.dog), vnRow(S.word, C.word)],
    check: answered([check(C.dog, S.dog, 'passes'), check(C.word, S.word, 'fails')]),
    fields: fieldsAnswer({
      concepts: [C.dog, C.word],
      sections: {
        word: { slug: 'dog-rover', name: 'dog: Rover', wordTypes: ['word', 'goldenRetriever'] },
        dog: { slug: 'rover', name: 'Rover', breed: 'goldenRetriever', nickname: 'Rov' },
      },
      schemas: [schemaRow(S.dog, C.dog, ['slug', 'breed', 'name']), schemaRow(S.word, C.word, WORD_FIELDS)],
    }),
  };
}
/**
 * The concept header of dog (the story's check figures): an element of concept header and of word. It passes the first
 * and fails the second. Its section conceptHeader holds the five objects and "Dog is a concept.", stored in another
 * order than the JSON Schema names them; its section word holds no description.
 */
function dogHeader() {
  return {
    nodes: [vnRow(S.conceptHeader, C.conceptHeader), vnRow(S.word, C.word)],
    check: answered([check(C.conceptHeader, S.conceptHeader, 'passes'), check(C.word, S.word, 'fails')]),
    fields: fieldsAnswer({
      header: true,
      concepts: [C.conceptHeader, C.word],
      sections: {
        word: { slug: 'concept-header-for-the-concept-of-dogs', name: 'concept header for the concept of dogs', wordTypes: ['word', 'conceptHeader'] },
        conceptHeader: {
          description: 'Dog is a concept.',
          oNames: { singular: 'dog', plural: 'dogs' },
          oKeys: { singular: 'dog', plural: 'dogs' },
          oSlugs: { singular: 'dog', plural: 'dogs' },
          oLabels: { singular: 'Dog', plural: 'Dogs' },
          oTitles: { singular: 'Dog', plural: 'Dogs' },
        },
      },
      schemas: [
        schemaRow(S.conceptHeader, C.conceptHeader, ['oNames', 'oSlugs', 'oKeys', 'oTitles', 'oLabels', 'description']),
        schemaRow(S.word, C.word, WORD_FIELDS),
      ],
    }),
  };
}
/** tapestry protocol (the story's check figures): graph, tapestry and word; a build ran, the store holds no Tapestry JSON. */
function tapestryProtocol() {
  return {
    nodes: [vnRow(S.graph, C.graph), vnRow(S.tapestry, C.tapestry), vnRow(S.word, C.word)],
    check: answered([C.graph, C.tapestry, C.word].map((c) => check(c, S[c.key], 'fails', 'no-json')), 'missing'),
    fields: fieldsAnswer({
      json: 'missing',
      concepts: [C.graph, C.tapestry, C.word],
      sections: {},
      schemas: [schemaRow(S.graph, C.graph, ['graphType']), schemaRow(S.tapestry, C.tapestry, ['graphs']), schemaRow(S.word, C.word, WORD_FIELDS)],
    }),
  };
}
/** The concept header of physics glossary entry (the story's check figures): no build date, no Tapestry JSON. */
function physicsHeader() {
  return {
    nodes: [vnRow(S.conceptHeader, C.conceptHeader), vnRow(S.word, C.word)],
    check: answered([check(C.conceptHeader, S.conceptHeader, 'fails', 'no-json'), check(C.word, S.word, 'fails', 'no-json')], 'missing'),
    fields: fieldsAnswer({
      header: true,
      json: 'missing',
      concepts: [C.conceptHeader, C.word],
      sections: {},
      schemas: [
        schemaRow(S.conceptHeader, C.conceptHeader, ['oNames', 'oSlugs', 'oKeys', 'oTitles', 'oLabels', 'description']),
        schemaRow(S.word, C.word, WORD_FIELDS),
      ],
    }),
  };
}
/** The record (the story's check figures): relationship and word, its Tapestry JSON holding the section word alone. */
function record() {
  return {
    nodes: [vnRow(S.relationship, C.relationship), vnRow(S.word, C.word)],
    check: answered([check(C.relationship, S.relationship, 'fails'), check(C.word, S.word, 'fails')]),
    fields: fieldsAnswer({
      concepts: [C.relationship, C.word],
      sections: { word: { slug: 'superset-for-nostr-relays', name: RECORD_NAME, wordTypes: ['word'] } },
      schemas: [schemaRow(S.relationship, C.relationship, ['nodeFrom', 'relationshipType', 'nodeTo']), schemaRow(S.word, C.word, WORD_FIELDS)],
    }),
  };
}
/** A word whose Tapestry JSON the Explorer cannot read (ADR Decision 9, case 3): RS10, so TL3. */
function garbled() {
  return {
    nodes: [vnRow(S.dog, C.dog)],
    check: answered([check(C.dog, S.dog, 'unchecked', 'unreadable-json')], 'unreadable'),
    fields: fieldsAnswer({ json: 'unreadable', concepts: [C.dog], sections: {}, schemas: [schemaRow(S.dog, C.dog, ['slug', 'breed', 'name'])] }),
  };
}
/** An element of crate, a concept with no JSON Schema node, and of word (TL4's declared sample). */
function crateWord(sections = { word: { name: 'crate one, as a word' }, crate: { name: 'Crate one', description: 'Holds things.' } }) {
  return {
    nodes: [vnRow(S.word, C.word)],
    check: answered([check(C.word, S.word, 'passes')]),
    fields: fieldsAnswer({ concepts: [C.crate, C.word], sections, schemas: [schemaRow(S.word, C.word, WORD_FIELDS)] }),
  };
}
/** An element of tapestry, which has two JSON Schema nodes, and of word: the bot team. */
function botTeam() {
  return {
    nodes: [vnRow(S.tapestry, C.tapestry), vnRow(S.tapestry2, C.tapestry), vnRow(S.word, C.word)],
    fields: fieldsAnswer({
      concepts: [C.tapestry, C.word],
      sections: {
        word: { name: 'bot team' },
        tapestry: { stage: 3, name: 'bot team', slug: 'bot-team', graphs: ['bots', 'tasks'], extra: 'left out' },
      },
      schemas: [
        schemaRow(S.tapestry, C.tapestry, ['slug', 'name', 'graphs']),
        schemaRow(S.tapestry2, C.tapestry, ['name', 'stage', 'slug', 'owner']),
        schemaRow(S.word, C.word, WORD_FIELDS),
      ],
    }),
  };
}

// ── what fieldsOf answers, in the plan's shapes ───────────────────────────────────────────────────────────────────

const T = (text) => ({ text });
const J = (json) => ({ json });
const field = (f, value) => ({ field: f, value });
const nameRow = (value) => ({ words: 'X127', form: 0, value });
const descRow = (value) => ({ words: 'X127', form: 1, value });
const namesRow = (names) => ({ words: 'X93', form: 0, names });
const headDescRow = (value) => ({ words: 'X93', form: 2, value });
/** fieldsOf's whole answer at a tier id: advanced at every id but TL1 and TL6, pending at TL6 alone (the plan). */
const expected = (id, rows, { noSection = null, none = false } = {}) => ({ rows, noSection, none, advanced: id !== 'TL1' && id !== 'TL6', pending: id === 'TL6' });
const TIER1_IDS = ['TL2', 'TL3', 'TL4', 'TL6', 'TL7'];
const ALL_IDS = ['TL1', ...TIER1_IDS];

/** tierOf over each case [what, nodes, seen, check, want id], the wrongs pushed. */
function tierCases(M, cases, wrong) {
  for (const [what, nodes, seen, chk, id] of cases) {
    let got;
    try { got = M.tierOf(nodes, seen, chk); } catch (err) { wrong.push(`${what}: tierOf threw ${err.message}`); continue; }
    const want = { id, concept: seen };
    if (!same(got, want)) wrong.push(`${what}: tierOf gives ${show(got)}, want ${show(want)}`);
  }
}
/** fieldsOf over each case [what, answer, seen, tier, nodes, want], the wrongs pushed. */
function fieldsCases(M, cases, wrong) {
  for (const [what, answer, seen, tier, nodes, want] of cases) {
    let got;
    try { got = M.fieldsOf(answer, seen, tier, nodes); } catch (err) { wrong.push(`${what}: fieldsOf threw ${err.message}`); continue; }
    if (!same(got, want)) wrong.push(`${what}: fieldsOf gives ${show(got)}, want ${show(want)}`);
  }
}

// ── the states tierOf is asked about, one list a rule (FL12 sweeps them all) ──────────────────────────────────────

function rule1Cases() {
  const crate = crateWord();
  const seen = C.crate.tapestryKey;
  return [
    ['crate, while the check reads', crate.nodes, seen, PENDING(), 'TL4'],
    ['crate, when the check failed', crate.nodes, seen, FAILED(), 'TL4'],
    ['crate, the check answered with word passing', crate.nodes, seen, crate.check, 'TL4'],
    ['crate, the check answered with word failing', crate.nodes, seen, answered([check(C.word, S.word, 'fails')]), 'TL4'],
    ['crate, the check failed though it still holds an answer', crate.nodes, seen, { answer: crate.check.answer, failed: true }, 'TL4'],
    ['crate, the answer holding a check for crate that no row of the page read names', crate.nodes, seen, answered([check(C.crate, S.crate, 'fails'), check(C.word, S.word, 'passes')]), 'TL4'],
    ['an element of crate alone, no row at all (X133), while the check reads', [], seen, PENDING(), 'TL4'],
    ['an element of crate alone, no row at all (X133), when the check failed', [], seen, FAILED(), 'TL4'],
  ];
}
function rule23Cases() {
  const r = rover();
  const dog = C.dog.tapestryKey;
  return [
    ['Rover from dog, the check read failed', r.nodes, dog, FAILED(), 'TL7'],
    ['Rover from dog, the check read failed over an answer in which dog passes', r.nodes, dog, { answer: r.check.answer, failed: true }, 'TL7'],
    ['Rover from dog, the check read failed over an answer that lacks dog\'s check', r.nodes, dog, { answer: checkAnswer([check(C.word, S.word, 'fails')]), failed: true }, 'TL7'],
    ['Rover from dog, while the check reads', r.nodes, dog, PENDING(), 'TL6'],
    ['Rover from word, while the check reads', r.nodes, C.word.tapestryKey, PENDING(), 'TL6'],
    ['the record from relationship, whose mark will be Fails, while the check reads', record().nodes, C.relationship.tapestryKey, PENDING(), 'TL6'],
    ['a garbled word from dog, whose mark will be Could not be checked, while the check reads (never TL3)', garbled().nodes, dog, PENDING(), 'TL6'],
    ['the bot team from tapestry, two JSON Schema nodes, while the check reads', botTeam().nodes, C.tapestry.tapestryKey, PENDING(), 'TL6'],
  ];
}
function rule5Cases() {
  const r = rover();
  const h = dogHeader();
  const tp = tapestryProtocol();
  const ph = physicsHeader();
  const g = garbled();
  const bt = botTeam();
  const tap = C.tapestry.tapestryKey;
  const two = (a, b) => answered([check(C.word, S.word, 'passes'), check(C.tapestry, S.tapestry2, b), check(C.tapestry, S.tapestry, a)]);
  const spotRows = [vnRow(S.shared, C.dog), vnRow(S.shared, C.animal)];
  const spotCheck = answered([check(C.animal, S.shared, 'fails'), check(C.dog, S.shared, 'passes')]);
  return [
    ['Rover from dog (the story\'s check figure: TL1 with dog)', r.nodes, C.dog.tapestryKey, r.check, 'TL1'],
    ['Rover from word (the story\'s check figure: TL2 with word)', r.nodes, C.word.tapestryKey, r.check, 'TL2'],
    ['dog\'s concept header from concept header', h.nodes, C.conceptHeader.tapestryKey, h.check, 'TL1'],
    ['dog\'s concept header from word', h.nodes, C.word.tapestryKey, h.check, 'TL2'],
    ['the record from relationship (the story\'s check figure: TL2)', record().nodes, C.relationship.tapestryKey, record().check, 'TL2'],
    ['tapestry protocol from tapestry, no Tapestry JSON (RS5 fails)', tp.nodes, tap, tp.check, 'TL2'],
    ['physics glossary entry\'s header from concept header, no Tapestry JSON (RS4 fails)', ph.nodes, C.conceptHeader.tapestryKey, ph.check, 'TL2'],
    ['a garbled word from dog (RS10, Could not be checked)', g.nodes, C.dog.tapestryKey, g.check, 'TL3'],
    ['a JSON Schema the Explorer cannot use (RS11, Could not be checked)', [vnRow(S.dog, C.dog)], C.dog.tapestryKey, answered([check(C.dog, S.dog, 'unchecked', 'schema')]), 'TL3'],
    ['two JSON Schema nodes, both pass', bt.nodes, tap, two('passes', 'passes'), 'TL1'],
    ['two JSON Schema nodes, the first passes and the second fails', bt.nodes, tap, two('passes', 'fails'), 'TL2'],
    ['two JSON Schema nodes, the first fails and the second passes', bt.nodes, tap, two('fails', 'passes'), 'TL2'],
    ['two JSON Schema nodes, one passes and one could not be checked', bt.nodes, tap, two('passes', 'unchecked'), 'TL3'],
    ['two JSON Schema nodes, one could not be checked and one fails', bt.nodes, tap, two('unchecked', 'fails'), 'TL2'],
    ['two JSON Schema nodes, neither could be checked', bt.nodes, tap, two('unchecked', 'unchecked'), 'TL3'],
    ['one JSON Schema node under dog and animal, seen from dog: dog\'s own check passes, though animal\'s comes first and fails', spotRows, C.dog.tapestryKey, spotCheck, 'TL1'],
    ['one JSON Schema node under dog and animal, seen from animal: animal\'s own check fails', spotRows, C.animal.tapestryKey, spotCheck, 'TL2'],
  ];
}
function rule4Cases() {
  const r = rover();
  const bt = botTeam();
  const tap = C.tapestry.tapestryKey;
  return [
    ['Rover from dog, the answer lacking dog\'s check', r.nodes, C.dog.tapestryKey, answered([check(C.word, S.word, 'fails')]), 'TL7'],
    ['Rover from dog, the answer holding no check', r.nodes, C.dog.tapestryKey, answered([]), 'TL7'],
    ['two JSON Schema nodes, the first passes and the second\'s check is missing', bt.nodes, tap, answered([check(C.tapestry, S.tapestry, 'passes'), check(C.word, S.word, 'passes')]), 'TL7'],
    ['two JSON Schema nodes, the first fails and the second\'s check is missing (rule 4 before rule 5)', bt.nodes, tap, answered([check(C.tapestry, S.tapestry, 'fails')]), 'TL7'],
    ['two JSON Schema nodes, the first could not be checked and the second\'s check is missing', bt.nodes, tap, answered([check(C.tapestry, S.tapestry2, 'unchecked', 'schema')]), 'TL7'],
    ['dog\'s row, the answer holding a check of its JSON Schema node for another concept only', [vnRow(S.shared, C.dog)], C.dog.tapestryKey, answered([check(C.animal, S.shared, 'passes')]), 'TL7'],
    ['Rover from dog, dog passes and only word\'s check is missing: another concept\'s row changes nothing', r.nodes, C.dog.tapestryKey, answered([check(C.dog, S.dog, 'passes')]), 'TL1'],
  ];
}

// ── FL1 to FL4: tierOf ─────────────────────────────────────────────────────────────────────────────────────────────

test('FL1: tierOf(nodes, seen, check) gives TL4 when no row of the page read names the concept seen from, at once: while the check reads, when it failed, and whatever its answer holds; its concept is the seen concept', () => {
  const M = wordLib('FL1', 'tierOf');
  const wrong = [];
  tierCases(M, rule1Cases(), wrong);
  assert(wrong.length === 0, `FL1: ${wrong.join('; ')} (${ADR} Decision 4, rule 1: "No row of nodes names seen: TL4. It waits for no mark"; ${PLAN_LIB}, tierOf)`);
});

test('FL2: tierOf gives TL7 when the check read failed, even over an answer it still holds, and TL6 while the check has not answered, whatever the mark will be, so a mark that has not arrived never gives TL3', () => {
  const M = wordLib('FL2', 'tierOf');
  const wrong = [];
  tierCases(M, rule23Cases(), wrong);
  assert(wrong.length === 0, `FL2: ${wrong.join('; ')} (${ADR} Decision 4, rules 2 and 3: "The check read failed: TL7. The check has not answered: TL6", and "A check that has not arrived never gives TL3 (B34)"; ${PLAN_LIB}, tierOf)`);
});

test('FL3: tierOf gives TL1 when every check of the seen concept\'s rows passes, TL2 when any fails, and TL3 when none fails and one could not be checked: Rover from dog TL1 and from word TL2, a concept with two JSON Schema nodes taking every one of its checks, and one JSON Schema node under two concepts taking each concept\'s own check', () => {
  const M = wordLib('FL3', 'tierOf');
  const wrong = [];
  tierCases(M, rule5Cases(), wrong);
  assert(wrong.length === 0, `FL3: ${wrong.join('; ')} (${ADR} Decision 4, rule 5: "Every check of seen's rows passes: TL1. Any fails: TL2. Otherwise (none fails, one could not be checked): TL3", and "The rows pair with their checks through orderChecks"; the story's call "A concept with two JSON Schema nodes"; ${PLAN_LIB}, tierOf)`);
});

test('FL4: tierOf gives TL7 for a row of the seen concept whose check the answer does not hold (the graph changed between the two reads), before any pass or fail of its other rows; a missing check on another concept\'s row changes nothing', () => {
  const M = wordLib('FL4', 'tierOf');
  const wrong = [];
  tierCases(M, rule4Cases(), wrong);
  assert(wrong.length === 0, `FL4: ${wrong.join('; ')} (${ADR} Decision 4, rule 4: "A row of seen whose check the answer does not hold ... TL7", before rule 5; ${PLAN_LIB}, tierOf: "a row of seen with no check in the answer (orderChecks gives null) -> TL7")`);
});

// ── FL5: valueOf ───────────────────────────────────────────────────────────────────────────────────────────────────

test('FL5: valueOf(v) gives null for an absent value and for the empty string; { text } for a string as stored, its line breaks kept; { text } as JSON for a number, true, false and null; { json } compact for an object and for the empty list; { items } for a list with items, each item { text } or { json } by the same rule', () => {
  const M = wordLib('FL5', 'valueOf');
  const link = `tapestry:${key(77)}`;
  const cases = [
    ['an absent value (undefined)', undefined, null],
    ['the empty string', '', null],
    ['text', 'Rover', T('Rover')],
    ['text with line breaks', `line one${NL}line two${NL}`, T(`line one${NL}line two${NL}`)],
    ['text with spaces at its ends', '  Rover  ', T('  Rover  ')],
    ['text that reads "null"', 'null', T('null')],
    ['text that reads "3"', '3', T('3')],
    ['a link by key, text until queue story 10 (Decision 9, case 7)', link, T(link)],
    ['the number 3', 3, T('3')],
    ['the number 0', 0, T('0')],
    ['the number -2.5', -2.5, T('-2.5')],
    ['true', true, T('true')],
    ['false', false, T('false')],
    ['a held null', null, T('null')],
    ['an object (dog\'s oNames)', { singular: 'dog', plural: 'dogs' }, J('{"singular":"dog","plural":"dogs"}')],
    ['an empty object', {}, J('{}')],
    ['an object holding a list and a null, compact', { a: { b: [1, 2] }, c: null }, J('{"a":{"b":[1,2]},"c":null}')],
    ['the empty list', [], J('[]')],
    ['a list of text (Rover\'s word types)', ['word', 'goldenRetriever'], { items: [T('word'), T('goldenRetriever')] }],
    ['a list of a number, true, false and null', [3, true, false, null], { items: [T('3'), T('true'), T('false'), T('null')] }],
    ['a list of an object, a list and the empty list', [{ singular: 'dog' }, ['a', 1], []], { items: [J('{"singular":"dog"}'), J('["a",1]'), J('[]')] }],
    ['a list of one text with a line break', [`a${NL}b`], { items: [T(`a${NL}b`)] }],
  ];
  const wrong = [];
  for (const [what, v, want] of cases) {
    let got;
    try { got = M.valueOf(v); } catch (err) { wrong.push(`${what}: valueOf threw ${err.message}`); continue; }
    if (!same(got, want)) wrong.push(`${what}: valueOf(${show(v)}) gives ${show(got)}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `FL5: ${wrong.join('; ')} (${ADR} Decision 5, "valueOf(v)", and Decision 9, case 6: "An empty string reads Not set ... A held null shows as null at Tier 2"; ${PLAN_LIB}, valueOf)`);
});

// ── FL6 and FL7: fieldsOf at TL1 ───────────────────────────────────────────────────────────────────────────────────

test('FL6: fieldsOf at TL1 gives one row per field the JSON Schema of the seen concept names, in the JSON Schema\'s order, each value by valueOf from that concept\'s section, a named field the section lacks null and a field it does not name left out (Rover from dog: slug, breed, name; dog\'s concept header: five objects as JSON, then its description); a section that is no object gives each field null and no noSection', () => {
  const M = wordLib('FL6', 'fieldsOf');
  const r = rover();
  const h = dogHeader();
  const gadgetSchema = ['title', 'notes', 'count', 'zero', 'good', 'lost', 'nothing', 'blank', 'tags', 'empty', 'owner', 'link', 'missing'];
  const link = `tapestry:${key(77)}`;
  const gadget = fieldsAnswer({
    concepts: [C.gadget, C.word],
    sections: {
      word: { name: 'gadget one, as a word' },
      gadget: {
        secret: 'not named, so not shown', owner: { name: 'Ann', pets: ['Rex'] }, title: 'Gadget one', notes: `first line${NL}second line`,
        count: 3, zero: 0, good: true, lost: false, nothing: null, blank: '', tags: ['word', 7, { a: 1 }, ['x'], null], empty: [], link,
      },
    },
    schemas: [schemaRow(S.gadget, C.gadget, gadgetSchema), schemaRow(S.word, C.word, WORD_FIELDS)],
  });
  const gadgetRows = [vnRow(S.gadget, C.gadget), vnRow(S.word, C.word)];
  const noObject = (section) => {
    const a = rover().fields;
    a.sections.dog = section;
    return a;
  };
  const allNull = [field('slug', null), field('breed', null), field('name', null)];
  const cases = [
    ['Rover from dog (the story\'s check figure: slug "rover", breed "goldenRetriever", name "Rover"; nickname left out)', r.fields, C.dog.tapestryKey, 'TL1', r.nodes,
      expected('TL1', [field('slug', T('rover')), field('breed', T('goldenRetriever')), field('name', T('Rover'))])],
    ['dog\'s concept header from concept header (the story\'s check figure: six rows, five objects as JSON, then "Dog is a concept.")', h.fields, C.conceptHeader.tapestryKey, 'TL1', h.nodes,
      expected('TL1', [
        field('oNames', J('{"singular":"dog","plural":"dogs"}')),
        field('oSlugs', J('{"singular":"dog","plural":"dogs"}')),
        field('oKeys', J('{"singular":"dog","plural":"dogs"}')),
        field('oTitles', J('{"singular":"Dog","plural":"Dogs"}')),
        field('oLabels', J('{"singular":"Dog","plural":"Dogs"}')),
        field('description', T('Dog is a concept.')),
      ])],
    ['every value form, in the JSON Schema\'s order (text, line breaks, a number, 0, true, false, null, the empty string, a list, the empty list, an object, a link by key, a named field the section lacks)', gadget, C.gadget.tapestryKey, 'TL1', gadgetRows,
      expected('TL1', [
        field('title', T('Gadget one')), field('notes', T(`first line${NL}second line`)), field('count', T('3')), field('zero', T('0')),
        field('good', T('true')), field('lost', T('false')), field('nothing', T('null')), field('blank', null),
        field('tags', { items: [T('word'), T('7'), J('{"a":1}'), J('["x"]'), T('null')] }), field('empty', J('[]')),
        field('owner', J('{"name":"Ann","pets":["Rex"]}')), field('link', T(link)), field('missing', null),
      ])],
    ['Rover from dog, its section dog a text (no object): each field null, no noSection (Decision 9, case 4)', noObject('Rover'), C.dog.tapestryKey, 'TL1', r.nodes, expected('TL1', allNull)],
    ['Rover from dog, its section dog a held null: each field null, no noSection', noObject(null), C.dog.tapestryKey, 'TL1', r.nodes, expected('TL1', allNull)],
    ['Rover from dog, its section dog a list: each field null, no noSection', noObject(['rover', 'Rover']), C.dog.tapestryKey, 'TL1', r.nodes, expected('TL1', allNull)],
  ];
  const wrong = [];
  fieldsCases(M, cases, wrong);
  assert(wrong.length === 0, `FL6: ${wrong.join('; ')} (${ADR} Decision 5, "Tier 2 (TL1)": "one row for each field, its name in mono and valueOf(S[k][field])"; the story's criterion "Tier 2"; ${PLAN_LIB}, fieldsOf: "null when S[k] is no object or lacks it")`);
});

test('FL7: fieldsOf at TL1 for a concept with two JSON Schema nodes lists the fields of each, in the order of the page read\'s rows, the first row\'s first, each field once; a schema no row of the seen concept names, or one of another concept under the same JSON Schema node, gives no field', () => {
  const M = wordLib('FL7', 'fieldsOf');
  const tap = C.tapestry.tapestryKey;
  const bt = botTeam();
  const reversed = [vnRow(S.tapestry2, C.tapestry), vnRow(S.tapestry, C.tapestry), vnRow(S.word, C.word)];
  const oneRow = [vnRow(S.tapestry2, C.tapestry), vnRow(S.word, C.word)];
  // spot: one JSON Schema node under dog and animal; check-node's order puts animal's schema first.
  const spot = fieldsAnswer({
    concepts: [C.animal, C.dog, C.word],
    sections: { word: { name: 'Spot, as a word' }, dog: { name: 'Spot', breed: 'irishSetter' }, animal: { legs: 4 } },
    schemas: [schemaRow(S.shared, C.animal, ['legs']), schemaRow(S.shared, C.dog, ['name', 'breed']), schemaRow(S.word, C.word, WORD_FIELDS)],
  });
  const spotRows = [vnRow(S.shared, C.dog), vnRow(S.shared, C.animal), vnRow(S.word, C.word)];
  const cases = [
    ['the bot team from tapestry, rows in check-node\'s order: slug, name, graphs, then stage and owner (owner Not set; extra left out)', bt.fields, tap, 'TL1', bt.nodes,
      expected('TL1', [field('slug', T('bot-team')), field('name', T('bot team')), field('graphs', { items: [T('bots'), T('tasks')] }), field('stage', T('3')), field('owner', null)])],
    ['the bot team from tapestry, the second JSON Schema node\'s row first: name, stage, slug, owner, then graphs', bt.fields, tap, 'TL1', reversed,
      expected('TL1', [field('name', T('bot team')), field('stage', T('3')), field('slug', T('bot-team')), field('owner', null), field('graphs', { items: [T('bots'), T('tasks')] })])],
    ['the bot team from tapestry, the page read naming one of its two JSON Schema nodes: that one\'s fields alone', bt.fields, tap, 'TL1', oneRow,
      expected('TL1', [field('name', T('bot team')), field('stage', T('3')), field('slug', T('bot-team')), field('owner', null)])],
    ['spot from dog, under a JSON Schema node shared with animal: dog\'s fields alone, not animal\'s legs', spot, C.dog.tapestryKey, 'TL1', spotRows,
      expected('TL1', [field('name', T('Spot')), field('breed', T('irishSetter'))])],
    ['spot from animal, under the same node: animal\'s legs alone', spot, C.animal.tapestryKey, 'TL1', spotRows,
      expected('TL1', [field('legs', T('4'))])],
  ];
  const wrong = [];
  fieldsCases(M, cases, wrong);
  assert(wrong.length === 0, `FL7: ${wrong.join('; ')} (${ADR} Decision 5, "Tier 2 (TL1)": "the fields of each schema of answer.schemas that matches a row of nodes for seen by its schema's and its concept's tapestryKeys, in the rows' order, each field once", and Decision 9, case 1; ${PLAN_LIB}, fieldsOf)`);
});

// ── FL8 to FL11: fieldsOf at Tier 1, and its notes ─────────────────────────────────────────────────────────────────

test('FL8: fieldsOf at Tier 1 gives a word Name and Description (X127): Name the first of the seen concept\'s section\'s name and the section word\'s, Description the same with description; absent, null and the empty string give no value, 0 and false do; a section that is no object and a concept with no key skip their step (Rover from word "dog: Rover", Rover from dog "Rover", the record\'s name, TL4)', () => {
  const M = wordLib('FL8', 'fieldsOf');
  const dog = C.dog.tapestryKey;
  const r = rover();
  /** Rover's answer with its sections replaced. */
  const withSections = (sections) => ({ ...rover().fields, sections });
  const W = { slug: 'dog-rover', name: 'dog: Rover', description: 'A word.' };
  const plainBox = fieldsAnswer({
    concepts: [C.box, C.word],
    sections: { word: { name: 'a plain box', description: 'Holds things.' } },
    schemas: [schemaRow(S.box, C.box, null), schemaRow(S.word, C.word, WORD_FIELDS)],
  });
  const boxRows = [vnRow(S.box, C.box), vnRow(S.word, C.word)];
  const crate = crateWord();
  const cases = [
    ['Rover from word (the story\'s check figure: Name "dog: Rover", Description Not set)', r.fields, C.word.tapestryKey, 'TL2', r.nodes,
      expected('TL2', [nameRow(T('dog: Rover')), descRow(null)])],
    ['Rover from dog at Tier 1: its section dog names it "Rover" (the story\'s call)', r.fields, dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(T('Rover')), descRow(null)])],
    ['the record from word: Name from the section word', record().fields, C.word.tapestryKey, 'TL2', record().nodes,
      expected('TL2', [nameRow(T(RECORD_NAME)), descRow(null)])],
    ['the section dog with a name and a description: both from it', withSections({ word: W, dog: { name: 'Rover', description: 'A good dog.' } }), dog, 'TL3', r.nodes,
      expected('TL3', [nameRow(T('Rover')), descRow(T('A good dog.'))])],
    ['the section dog with no name and no description: both from the section word', withSections({ word: W, dog: { slug: 'rover' } }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(T('dog: Rover')), descRow(T('A word.'))])],
    ['the section dog holding null for both: both from the section word', withSections({ word: W, dog: { name: null, description: null } }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(T('dog: Rover')), descRow(T('A word.'))])],
    ['the section dog holding the empty string for both: both from the section word', withSections({ word: W, dog: { name: '', description: '' } }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(T('dog: Rover')), descRow(T('A word.'))])],
    ['the section dog holding 0 and false: each a value, as JSON', withSections({ word: W, dog: { name: 0, description: false } }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(T('0')), descRow(T('false'))])],
    ['a name with a line break, kept, and a description that is an object, as JSON', withSections({ word: W, dog: { name: `Rover${NL}the dog`, description: { en: 'A good dog.' } } }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(T(`Rover${NL}the dog`)), descRow(J('{"en":"A good dog."}'))])],
    ['the section dog a text (no object): its step skipped, both from the section word (Decision 9, case 4)', withSections({ word: W, dog: 'Rover' }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(T('dog: Rover')), descRow(T('A word.'))])],
    ['the section dog a held null: its step skipped, and no noSection', withSections({ word: W, dog: null }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(T('dog: Rover')), descRow(T('A word.'))])],
    ['the section dog a list: its step skipped', withSections({ word: W, dog: ['Rover'] }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(T('dog: Rover')), descRow(T('A word.'))])],
    ['neither section names it: both null', withSections({ word: { slug: 'dog-rover' }, dog: { slug: 'rover' } }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(null), descRow(null)])],
    ['the section word a text (no object) and dog naming nothing: both null', withSections({ word: 'dog: Rover', dog: { slug: 'rover' } }), dog, 'TL2', r.nodes,
      expected('TL2', [nameRow(null), descRow(null)])],
    ['a concept with no key: the section word alone, no noSection (Decision 9, case 5)', plainBox, C.box.tapestryKey, 'TL3', boxRows,
      expected('TL3', [nameRow(T('a plain box')), descRow(T('Holds things.'))])],
    ['an element of crate, which has no JSON Schema (TL4): Name and Description from the section crate', crate.fields, C.crate.tapestryKey, 'TL4', crate.nodes,
      expected('TL4', [nameRow(T('Crate one')), descRow(T('Holds things.'))])],
  ];
  const wrong = [];
  fieldsCases(M, cases, wrong);
  assert(wrong.length === 0, `FL8: ${wrong.join('; ')} (${ADR} Decision 5, "Tier 1": "X127's Name, the first of S[k].name and S.word.name that gives a value, then Description ... A step gives a value when it is neither absent, null nor the empty string ... A section that is no object gives none. k null skips its step"; the story's criterion "Tier 1" and its call "Tier 1's Name follows the rule B10 gives the description"; ${PLAN_LIB}, fieldsOf)`);
});

test('FL9: fieldsOf at Tier 1 gives a concept header Names and Description (X93): names the section conceptHeader\'s oNames when it is an object, else null; Description the first of the seen concept\'s section, conceptHeader and word to give one (dog\'s concept header from word: names dog and dogs, "Dog is a concept.")', () => {
  const M = wordLib('FL9', 'fieldsOf');
  const h = dogHeader();
  const wordKey = C.word.tapestryKey;
  /** A concept header that is an element of tapestry and word, seen from tapestry, its sections as given. */
  const tapHeader = (sections) => fieldsAnswer({
    header: true,
    concepts: [C.tapestry, C.word],
    sections,
    schemas: [schemaRow(S.tapestry, C.tapestry, ['graphs']), schemaRow(S.word, C.word, WORD_FIELDS)],
  });
  const tapRows = [vnRow(S.tapestry, C.tapestry), vnRow(S.word, C.word)];
  const tap = C.tapestry.tapestryKey;
  const CH = { oNames: { singular: 'dog', plural: 'dogs' }, description: 'C' };
  /** dog's concept header with its section conceptHeader replaced. */
  const withHeader = (conceptHeader) => {
    const a = dogHeader().fields;
    if (conceptHeader === undefined) delete a.sections.conceptHeader;
    else a.sections.conceptHeader = conceptHeader;
    return a;
  };
  const cases = [
    ['dog\'s concept header from word (the story\'s check figure: Names "dog (singular) · dogs (plural)", Description "Dog is a concept.")', h.fields, wordKey, 'TL2', h.nodes,
      expected('TL2', [namesRow(DOG_NAMES), headDescRow(T('Dog is a concept.'))])],
    ['dog\'s concept header from concept header, could not be checked', h.fields, C.conceptHeader.tapestryKey, 'TL3', h.nodes,
      expected('TL3', [namesRow(DOG_NAMES), headDescRow(T('Dog is a concept.'))])],
    ['seen from tapestry, every section with a description: the seen concept\'s first', tapHeader({ tapestry: { description: 'T' }, conceptHeader: CH, word: { description: 'W' } }), tap, 'TL2', tapRows,
      expected('TL2', [namesRow(DOG_NAMES), headDescRow(T('T'))])],
    ['seen from tapestry, its section with none: conceptHeader\'s next', tapHeader({ tapestry: { graphs: [] }, conceptHeader: CH, word: { description: 'W' } }), tap, 'TL2', tapRows,
      expected('TL2', [namesRow(DOG_NAMES), headDescRow(T('C'))])],
    ['seen from tapestry, conceptHeader\'s the empty string: word\'s next', tapHeader({ tapestry: { graphs: [] }, conceptHeader: { oNames: DOG_NAMES, description: '' }, word: { description: 'W' } }), tap, 'TL2', tapRows,
      expected('TL2', [namesRow(DOG_NAMES), headDescRow(T('W'))])],
    ['seen from tapestry, no section with a description: null', tapHeader({ tapestry: { graphs: [] }, conceptHeader: { oNames: DOG_NAMES }, word: { name: 'x' } }), tap, 'TL2', tapRows,
      expected('TL2', [namesRow(DOG_NAMES), headDescRow(null)])],
    ['oNames with a singular name alone: names as stored', withHeader({ oNames: { singular: 'dog' }, description: 'Dog is a concept.' }), wordKey, 'TL2', h.nodes,
      expected('TL2', [namesRow({ singular: 'dog' }), headDescRow(T('Dog is a concept.'))])],
    ['oNames a text (no object): names null', withHeader({ oNames: 'dog', description: 'Dog is a concept.' }), wordKey, 'TL2', h.nodes,
      expected('TL2', [namesRow(null), headDescRow(T('Dog is a concept.'))])],
    ['no oNames: names null', withHeader({ description: 'Dog is a concept.' }), wordKey, 'TL2', h.nodes,
      expected('TL2', [namesRow(null), headDescRow(T('Dog is a concept.'))])],
    ['no section conceptHeader: names null, and Description from word', (() => { const a = withHeader(undefined); a.sections.word.description = 'W'; return a; })(), wordKey, 'TL2', h.nodes,
      expected('TL2', [namesRow(null), headDescRow(T('W'))])],
    ['the section conceptHeader a text (no object): names null, its step skipped', withHeader('dog'), wordKey, 'TL2', h.nodes,
      expected('TL2', [namesRow(null), headDescRow(null)])],
  ];
  const wrong = [];
  fieldsCases(M, cases, wrong);
  assert(wrong.length === 0, `FL9: ${wrong.join('; ')} (${ADR} Decision 5, "Tier 1": "For a node with header: X93's Names, with S.conceptHeader.oNames ... Then Description: the first of S[k].description, S.conceptHeader.description, S.word.description that gives a value"; the story's call "A concept header at Tier 1"; ${PLAN_LIB}, fieldsOf: "names S.conceptHeader.oNames when it is an object, else null")`);
});

test('FL10: fieldsOf with no Tapestry JSON in the store, or one the Explorer cannot read, gives Name or Names and Description null, and no noSection: tapestry protocol from tapestry, physics glossary entry\'s header from concept header, a garbled word from dog', () => {
  const M = wordLib('FL10', 'fieldsOf');
  const tp = tapestryProtocol();
  const ph = physicsHeader();
  const g = garbled();
  const cases = [
    ['tapestry protocol from tapestry (the story\'s check figure: Name Not set, Description Not set)', tp.fields, C.tapestry.tapestryKey, 'TL2', tp.nodes,
      expected('TL2', [nameRow(null), descRow(null)])],
    ['tapestry protocol from word', tp.fields, C.word.tapestryKey, 'TL2', tp.nodes,
      expected('TL2', [nameRow(null), descRow(null)])],
    ['physics glossary entry\'s header from concept header (the story\'s check figure: Names Not set, Description Not set)', ph.fields, C.conceptHeader.tapestryKey, 'TL2', ph.nodes,
      expected('TL2', [namesRow(null), headDescRow(null)])],
    ['a garbled word from dog, could not be checked (Decision 9, case 3)', g.fields, C.dog.tapestryKey, 'TL3', g.nodes,
      expected('TL3', [nameRow(null), descRow(null)])],
  ];
  const wrong = [];
  fieldsCases(M, cases, wrong);
  assert(wrong.length === 0, `FL10: ${wrong.join('; ')} (${ADR} Decision 1: "With json missing or unreadable, {}", and Decision 9, case 3: "Name and Description Not set, no X129"; the story's criterion "Tier 1": "so do both when the Tapestry LMDB holds no Tapestry JSON for the word, or one the Explorer cannot read"; ${PLAN_LIB}, fieldsOf)`);
});

test('FL11: fieldsOf gives noSection, the seen concept\'s key, when the Tapestry JSON is held and lacks that section, at either tier (the record from relationship; at TL1 in place of the rows); none at TL1 when noSection is null and no field is named (two JSON Schemas that name none, a concept with no key); neither with no Tapestry JSON', () => {
  const M = wordLib('FL11', 'fieldsOf');
  const rec = record();
  const tp = tapestryProtocol();
  const g = garbled();
  // spot passes animal's JSON Schema though its Tapestry JSON holds no section animal.
  const spot = fieldsAnswer({
    concepts: [C.animal, C.dog, C.word],
    sections: { word: { name: 'Spot, as a word' }, dog: { name: 'Spot' } },
    schemas: [schemaRow(S.animal, C.animal, ['legs']), schemaRow(S.dog, C.dog, ['name']), schemaRow(S.word, C.word, WORD_FIELDS)],
  });
  const spotRows = [vnRow(S.animal, C.animal), vnRow(S.dog, C.dog), vnRow(S.word, C.word)];
  const twin = fieldsAnswer({
    concepts: [C.pair, C.word],
    sections: { word: { name: 'twin' }, pair: { left: 1, right: 2 } },
    schemas: [schemaRow(S.pairA, C.pair, []), schemaRow(S.pairB, C.pair, []), schemaRow(S.word, C.word, WORD_FIELDS)],
  });
  const twinRows = [vnRow(S.pairA, C.pair), vnRow(S.pairB, C.pair), vnRow(S.word, C.word)];
  const plainBox = fieldsAnswer({
    concepts: [C.box, C.word],
    sections: { word: { name: 'a plain box' } },
    schemas: [schemaRow(S.box, C.box, null), schemaRow(S.word, C.word, WORD_FIELDS)],
  });
  const boxRows = [vnRow(S.box, C.box), vnRow(S.word, C.word)];
  const crate = crateWord({ word: { name: 'crate one, as a word' } });
  const cases = [
    ['the record from relationship (the story\'s check figure: TL2, Name from word, Description Not set, X129 with relationship)', rec.fields, C.relationship.tapestryKey, 'TL2', rec.nodes,
      expected('TL2', [nameRow(T(RECORD_NAME)), descRow(null)], { noSection: 'relationship' })],
    ['the record from word, whose section it holds: no noSection', rec.fields, C.word.tapestryKey, 'TL2', rec.nodes,
      expected('TL2', [nameRow(T(RECORD_NAME)), descRow(null)])],
    ['spot from animal at TL1, no section animal: noSection in place of the rows, and no none', spot, C.animal.tapestryKey, 'TL1', spotRows,
      expected('TL1', [], { noSection: 'animal' })],
    ['an element of crate (TL4) with no section crate: noSection under Name and Description', crate.fields, C.crate.tapestryKey, 'TL4', crate.nodes,
      expected('TL4', [nameRow(T('crate one, as a word')), descRow(null)], { noSection: 'crate' })],
    ['tapestry protocol from tapestry, no Tapestry JSON: no noSection, its mark says so', tp.fields, C.tapestry.tapestryKey, 'TL2', tp.nodes,
      expected('TL2', [nameRow(null), descRow(null)])],
    ['a garbled word from dog, its Tapestry JSON unreadable: no noSection', g.fields, C.dog.tapestryKey, 'TL3', g.nodes,
      expected('TL3', [nameRow(null), descRow(null)])],
    ['twin from pair at TL1, two JSON Schemas that name no field, the section held: none, no rows (X247)', twin, C.pair.tapestryKey, 'TL1', twinRows,
      expected('TL1', [], { none: true })],
    ['twin from pair at TL1, no field named and no section pair: noSection, so no none (X129, not X247)', { ...twin, sections: { word: { name: 'twin' } } }, C.pair.tapestryKey, 'TL1', twinRows,
      expected('TL1', [], { noSection: 'pair' })],
    ['a concept with no key at TL1: its fields null, so none, and no noSection (Decision 9, case 5)', plainBox, C.box.tapestryKey, 'TL1', boxRows,
      expected('TL1', [], { none: true })],
    ['a concept with no key at Tier 1: no noSection', plainBox, C.box.tapestryKey, 'TL2', boxRows,
      expected('TL2', [nameRow(T('a plain box')), descRow(null)])],
    ['twin from pair at Tier 1: none stays false', twin, C.pair.tapestryKey, 'TL2', twinRows,
      expected('TL2', [nameRow(T('twin')), descRow(null)])],
  ];
  const wrong = [];
  fieldsCases(M, cases, wrong);
  assert(wrong.length === 0, `FL11: ${wrong.join('; ')} (${ADR} Decision 5, "A missing section": "With answer.json held, k not null and S holding no section k: noSection: k. At Tier 2 it stands in place of the rows. At Tier 1 it stands under the two rows", and "No field named"; Decision 9, case 5; the story's criterion "A missing section" and its call "X129 needs a Tapestry JSON"; ${PLAN_LIB}, fieldsOf: "none: true at TL1 when noSection is null and no field is named")`);
});

// ── FL12: no Tier 3 ────────────────────────────────────────────────────────────────────────────────────────────────

test('FL12: no page opens at Tier 3: WORDS holds the six tier lines TL1, TL2, TL3, TL4, TL6 and TL7 and no TL5, TL8 or TL9, and tierOf gives only those six ids over every state FL1 to FL4 build, each of them at least once', () => {
  const wrong = [];
  const W = load('FL12', 'explorerWords', `${ADR} Decision 8`);
  const tiers = ['TL1', 'TL2', 'TL3', 'TL4', 'TL6', 'TL7'];
  const held = W.WORDS && typeof W.WORDS === 'object' ? W.WORDS : {};
  const absent = tiers.filter((id) => !(id in held));
  if (absent.length) wrong.push(`WORDS in src/lib/explorerWords.js has no ${absent.join(', ')} yet (${ADR} Decision 8)`);
  for (const id of ['TL5', 'TL8', 'TL9']) if (id in held) wrong.push(`WORDS holds ${id}, which no page of the first version shows (TL5 retired by D53; TL8 and TL9 wait on open question 47)`);
  const M = load('FL12', 'explorerWord', `${ADR} Decision 4`);
  if (!exports_(M, 'tierOf')) {
    wrong.push(`src/lib/explorerWord.js exports no tierOf() yet (${ADR} Decision 4: "explorerWord.js gains tierOf")`);
  } else {
    const seen = new Set();
    for (const [what, nodes, s, chk] of [...rule1Cases(), ...rule23Cases(), ...rule5Cases(), ...rule4Cases()]) {
      let got;
      try { got = M.tierOf(nodes, s, chk); } catch (err) { wrong.push(`${what}: tierOf threw ${err.message}`); continue; }
      const id = got && got.id;
      seen.add(id);
      if (!tiers.includes(id)) wrong.push(`${what}: tierOf gives ${show(id)}, which is none of ${tiers.join(', ')}`);
    }
    const never = tiers.filter((id) => !seen.has(id));
    if (never.length) wrong.push(`tierOf never gives ${never.join(', ')} over these states`);
  }
  assert(wrong.length === 0, `FL12: ${wrong.join('; ')} (the story's criterion "No Tier 3": "no page opens at Tier 3, custom, and no page shows TL8, TL9"; ${ADR} Decisions 4 and 8; ${PLAN_WORDS}: "no TL5, TL8 or TL9")`);
});

// ── FL13: TL6 and TL7 ──────────────────────────────────────────────────────────────────────────────────────────────

test('FL13: fieldsOf at TL6 and TL7 gives the Tier 1 rows, the same as at TL2, TL3 and TL4, so Name and Description stand while the mark reads and when the check did not run; pending at TL6 alone; advanced (X128) at TL2, TL3, TL4 and TL7 and not at TL1 or TL6; none at no Tier 1 id', () => {
  const M = wordLib('FL13', 'fieldsOf');
  const r = rover();
  const h = dogHeader();
  const rec = record();
  const words = [
    ['Rover from dog', r, C.dog.tapestryKey,
      [nameRow(T('Rover')), descRow(null)], null,
      [field('slug', T('rover')), field('breed', T('goldenRetriever')), field('name', T('Rover'))]],
    ['dog\'s concept header from concept header', h, C.conceptHeader.tapestryKey,
      [namesRow(DOG_NAMES), headDescRow(T('Dog is a concept.'))], null,
      [field('oNames', J('{"singular":"dog","plural":"dogs"}')), field('oSlugs', J('{"singular":"dog","plural":"dogs"}')), field('oKeys', J('{"singular":"dog","plural":"dogs"}')),
        field('oTitles', J('{"singular":"Dog","plural":"Dogs"}')), field('oLabels', J('{"singular":"Dog","plural":"Dogs"}')), field('description', T('Dog is a concept.'))]],
    ['the record from relationship', rec, C.relationship.tapestryKey,
      [nameRow(T(RECORD_NAME)), descRow(null)], 'relationship', []],
  ];
  const cases = [];
  for (const [what, w, seen, tier1Rows, noSection, tier2Rows] of words) {
    for (const id of ALL_IDS) {
      const want = id === 'TL1' ? expected(id, tier2Rows, { noSection }) : expected(id, tier1Rows, { noSection });
      cases.push([`${what} at ${id}`, w.fields, seen, id, w.nodes, want]);
    }
  }
  const wrong = [];
  fieldsCases(M, cases, wrong);
  assert(wrong.length === 0, `FL13: ${wrong.join('; ')} (${ADR} Decision 5: "Tier 1 (TL2, TL3, TL4, TL6, TL7): two rows", "Under the card. advanced: true at Tier 1, except TL6", and "While the mark has not arrived (TL6): the Tier 1 rows, with pending: true ... and no X128"; the story's criterion "Designed states"; ${PLAN_LIB}, fieldsOf: "advanced: true at every id but TL1 and TL6. pending: true at TL6 alone")`);
});

// ── FL14: the words ────────────────────────────────────────────────────────────────────────────────────────────────

/** What WORDS must gain, read from the words file (ADR Decision 8; the plan, "The words"). */
function expectedWords() {
  const strings = {
    TL1: 'Line', TL2: 'Line', TL3: 'Line', TL4: 'Line', TL6: 'Line', TL7: 'Line',
    L1: 'Exact text', X128: 'Exact text', X129: 'Exact text', X247: 'Exact text',
  };
  const lists = { X127: 'Exact text' };
  const out = {};
  for (const [id, col] of Object.entries(strings)) {
    const q = words(id, col);
    assert(q.length === 1, `the words file's ${id} holds one string in its "${col}" column; it holds ${q.length}: ${show(q)}; the words file changed`);
    out[id] = q[0];
  }
  for (const [id, col] of Object.entries(lists)) {
    const q = words(id, col);
    assert(q.length === 2, `the words file's ${id} holds two strings in its "${col}" column; it holds ${q.length}: ${show(q)}; the words file changed`);
    out[id] = q;
  }
  return out;
}
/** The story's X43 for the fields card and its {name}: "The Explorer could not read this word's fields." (X43, `{name}` "this word's fields"). */
function storyWordFields() {
  assert(fs.existsSync(STORY_MD), `the story ${path.relative(ROOT, STORY_MD)} is missing; FL14 reads FILLS.wordFields from it`);
  const md = fs.readFileSync(STORY_MD, 'utf8');
  const found = [...md.matchAll(/"([^"]*)" \(X43, `\{name\}` "([^"]*)"\)/g)];
  assert(found.length === 1, `FL14: the story quotes one X43 with its {name} for the fields card; it quotes ${found.length}`);
  const [, sentence, named] = found[0];
  const fromSentence = slotValue(words('X43')[0], 'name', sentence, 'FL14, X43');
  assert(fromSentence === named, `FL14: the story's X43 ${show(sentence)} fills {name} with ${show(fromSentence)}, but names ${show(named)}`);
  return { sentence, fill: named };
}

test('FL14: WORDS holds TL1, TL2, TL3, TL4, TL6, TL7, L1, X128, X129 and X247 as strings and X127 as a list of two, each as its row in the words file holds it, slots and bold marks kept, and no TL5; FILLS.wordFields is the story\'s "this word\'s fields", which fills X43 and X85\'s fourth form', () => {
  const want = expectedWords();
  const story = storyWordFields();
  const M = load('FL14', 'explorerWords', `${ADR} Decision 8`);
  const WORDS = M.WORDS && typeof M.WORDS === 'object' ? M.WORDS : {};
  const wrong = [];
  const missing = Object.keys(want).filter((id) => !(id in WORDS));
  if (missing.length) wrong.push(`WORDS has no ${missing.join(', ')}`);
  for (const [id, value] of Object.entries(want)) {
    if (id in WORDS && !same(WORDS[id], value)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(value)} (words file line ${rowOf(id).line})`);
  }
  if ('TL5' in WORDS) wrong.push('WORDS holds TL5, which the words file retires (PRD D53)');
  const FILLS = M.FILLS && typeof M.FILLS === 'object' ? M.FILLS : {};
  if (FILLS.wordFields !== story.fill) wrong.push(`FILLS.wordFields is ${show(FILLS.wordFields)}, want ${show(story.fill)}`);
  else if (typeof M.fill === 'function') {
    if (M.fill(WORDS.X43, { name: FILLS.wordFields }) !== story.sentence) wrong.push(`X43 with FILLS.wordFields does not read the story's ${show(story.sentence)}`);
    const reading = fillLocal(words('X85')[3], { name: story.fill });
    if (!Array.isArray(WORDS.X85) || M.fill(WORDS.X85[3], { name: FILLS.wordFields }) !== reading) wrong.push(`X85's fourth form with FILLS.wordFields does not read ${show(reading)}`);
  }
  assert(wrong.length === 0, `FL14: ${wrong.join('; ')} (${ADR} Decision 8: "WORDS gains, each by its id and verbatim: TL1, TL2, TL3, TL4, TL6, TL7, L1, X127 (both), X128, X129 and X247", and "FILLS gains wordFields ("this word's fields")"; ${PLAN_WORDS})`);
});

test('FL15: fields edit decision for the installed-firmware record gives its own refusal words and offers no safety switch (safety on and off), leaving other firmware nodes unchanged', () => {
  const { sectionEdit } = load('FL15', 'explorerChange', 'sectionEdit');
  const { sectionOffersSwitch } = load('FL15', 'explorerSafety', 'sectionOffersSwitch');
  const { WORDS } = load('FL15', 'explorerWords', 'WORDS');
  assert(typeof sectionOffersSwitch === 'function', 'FL15: explorerSafety.js must export sectionOffersSwitch');
  const RECORD_WHY = 'This node is the record of the firmware installed here. It changes only when firmware is installed.';
  const flatText = (x) => (Array.isArray(x) ? x.map((p) => (p && typeof p === 'object' ? p.text : String(p))).join('') : String(x || ''));
  const base = {
    node: { tapestryKey: 'tk-rec', name: 'installed firmware', address: '39999:aa:plain', author: 'aa'.repeat(32), own: true },
    concept: { tapestryKey: 'tk-dog', name: 'dog', key: 'dog' },
    keptIn: 'beside', whose: 'firmware', section: null,
  };
  for (const [label, ans, locked] of [
    ['safety on', { ...base, installedRecord: true, fields: 'firmware-node', rename: 'firmware-node' }, true],
    ['safety off', { ...base, installedRecord: true, fields: 'firmware-record', rename: 'firmware-record' }, false],
  ]) {
    const ed = sectionEdit(ans, WORDS, locked);
    assert(ed && ed.control === false && flatText(ed.why) === RECORD_WHY,
      `FL15 (${label}): want control=false and installed-record sentence; got ${show(ed)}`);
    assert(sectionOffersSwitch(ans) === false, `FL15 (${label}): no switch link offered for the record`);
  }
  const otherFw = { ...base, node: { ...base.node, name: 'Rover' }, installedRecord: false, fields: 'firmware-node', rename: 'firmware-node' };
  const otherEd = sectionEdit(otherFw, WORDS, true);
  assert(otherEd && otherEd.control === false && flatText(otherEd.why) !== RECORD_WHY && /firmware safety/i.test(flatText(otherEd.why)),
    `FL15 (other firmware node): keeps CH337; got ${show(otherEd)}`);
  assert(sectionOffersSwitch(otherFw) === true, 'FL15 (other firmware node): still offers switch link when safety is on');
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #6: one word's tier, its fields' rows and their words under src/lib${NL}`);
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
