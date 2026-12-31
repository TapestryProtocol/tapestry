'use strict';
/**
 * tapestry-explorer-read #6: one word's fields at its tier, rendered in Node from the outside. The tier line under the
 * head, the card "Fields" at Tier 2 (the fields the JSON Schema of the concept seen from names) and at Tier 1 (Name and
 * Description, or Names and Description), X128 under a Tier 1 card, X129 and X247, every part's designed states, and
 * the fourth read the page sends.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0006-one-word-its-fields-at-its-tier-a-fields-read-and-the-tier-in-the-page.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/6-one-word-its-fields-at-its-tier.test-plan.md
 *
 * Stack-free. The harness is story 5's (test/tapestry-explorer-word.test.js, whose header describes it), copied as story
 * 5 copied story 3's: the suite loads ui/src/pages/explorer/explorerRoutes.jsx through test/helpers/jsxRender.js under
 * one route '/explorer' with a stand-in for ExplorerPage that hands the page onReadStatus, the stand-in router, the
 * design system's Button and Card, and the window. fetch answers four reads by kind from a fake graph of words
 * (makeWords), and lets a test hold, fail or refuse any of them:
 *   - 'page'      GET /api/tapestry/graph/list-validation-nodes  { node, pov, concepts, validationNodes }, B11's order
 *   - 'check'     GET /api/tapestry/graph/check-node              { node, pov, built, builtAt, json, checks }
 *   - 'concepts'  GET /api/tapestry/graph/list-node-concepts      { node, pov, concepts, wordTypes }
 *   - 'fields'    GET /api/tapestry/graph/list-node-fields        { node, pov, header, json, concepts, sections,
 *                                                                 schemas } (ADR 0006 Decision 1; plan, "The read")
 * The words copy the shapes of the story's check figures: Rover, an element of dog and word, passing dog's JSON Schema
 * and failing word's, its section dog holding slug, name, breed and one field dog's JSON Schema does not name; the
 * concept header of dog, passing concept header's and failing word's, its section conceptHeader holding the five name
 * objects and "Dog is a concept."; tapestry protocol and the concept header of physics glossary entry, with no Tapestry
 * JSON; the record of a relationship, whose JSON holds the section word alone. Other words carry the rest: Biscuit,
 * passing animal's JSON Schema with no section animal (X129 in place of the rows); Westminster Kennel Club, whose
 * concept club's JSON Schema names no field (X247) and whose concept word's JSON Schema cannot be used (TL3); Max, one
 * field of each value form; shopping note, seen from note, which has no JSON Schema, beside word, which has one (TL4
 * while the check is held); grocery list (TL4, X133, no check read); a tag node no concept reaches.
 *
 * What the page is read by (plan, "The page"): semibold is strong, b, the class explorer-name or a class that names
 * semibold; mono is a code element or the class mono or explorer-mono; a skeleton row is an element with
 * aria-hidden="true". The tier line is the one element with role="status" and the class explorer-tier-line; the fields
 * card is the design system's Card with the class explorer-fields and the h2 "Fields" (L1), then a status region, then a
 * table with the class explorer-field-list and no thead, each row a th scope="row" label and a td value; "Not set" (X83)
 * as a value carries the class explorer-not-set; a list value stands one item under another, each a list item (an li,
 * or role="listitem"), as story 5's suite reads a list. Every expected string comes from
 * product-team/guides/tapestry-explorer-design-words.md, read at run time; FILLS.wordFields, "this word's fields", is
 * the Product Owner's (story, Open questions; ADR 0006 Decision 8).
 *
 *   WF1  Rover from dog: TL1 with dog semibold; three rows in the JSON Schema's order, slug, breed, name, the names in
 *        mono, the values as stored, no row for the field the JSON Schema does not name; no X128; the page's order
 *   WF2  Rover from word: TL2 with word; Name "dog: Rover", Description "Not set"; X128 under the card; the page's
 *        order with X128; no X129; on the open page, from=dog changes the tier and the rows with no new read
 *   WF3  TL3 for a word seen from a concept whose JSON Schema the Explorer cannot use; Name and Description from the
 *        section word; X128
 *   WF4  the concept header of dog from concept header: TL1; six rows, five objects in mono, then the description
 *   WF5  value forms at Tier 2: a number, true and null as JSON in body text; a list one item under another, an object
 *        item in mono; an object and an empty list in mono; text with its line break; "Not set" for an empty string and
 *        for a field the section lacks; no field the JSON Schema does not name
 *   WF6  X247 in place of the rows, its concept semibold; no X128, no X129
 *   WF7  the concept header of dog from word: TL2; Names "dog (singular) · dogs (plural)", Description "Dog is a
 *        concept."; X128
 *   WF8  tapestry protocol from tapestry, and the concept header of physics glossary entry: "Not set" twice, no X129;
 *        X128 as a link to Advanced (story tapestry-explorer-nodes #4 made it one)
 *   WF9  the record from relationship: TL2, Name its full name, X129 under the rows and above X128, its key in mono and
 *        its concept semibold; Biscuit from animal: TL1, X129 in place of the rows, no X128, no X247
 *   WF10 TL4 at once, while the check of another concept is held; grocery list: TL4, X133, no check read
 *   WF11 TL6 while the mark reads: Name and Description over three still skeleton rows, no TL3, no X128, the tier line's
 *        node kept from TL6 to TL1; TL7 when the check fails: X128 stays, X36 with "Try again", which repeats the check
 *        alone, then the tier line and the rows follow the marks; the record at TL6 shows no X129 until its mark arrives
 *   WF12 the fields read: X85 "Reading this word's fields…" a render after its region stood empty, over three skeleton
 *        rows, while the tier line follows the mark; the region stays mounted; X43 with "Try again", which repeats that
 *        read alone; a 401 or a 403 goes to the gate; at Tier 1, X128 waits for the read, and a failed read shows none
 *   WF13 no page shows TL8, TL9, "Show Tier 2" or "Show Tier 3"
 *   WF14 the tier name carries no hint: no button, link or title in the tier line, the tier name plain, its concept
 *        semibold, a row of its own on every kind of word's page
 *   WF15 explorer.css: the field list stacks label over value under 1024 px; the new rules colour by tokens alone, so
 *        Light and Dark hold; "Not set" muted; the card no wider than --container-prose
 *   WF16 the fields read: a GET whose query is node, then pov=everyone, once per word; none for a page that is no word,
 *        a key that names nothing, or a failed page read; WordFields.jsx exists, reads through readAll.js, and spells no
 *        Explorer address
 *
 * EXPECTED NOW (story 6, pre-implementation): every test FAILS at its first check. WF1 to WF14 open a word's page and
 * find no tier line (no element with role="status" and the class explorer-tier-line; ADR 0006 Decision 6). WF15 finds
 * no rule naming explorer-field-list inside @media (max-width: 1023px). WF16 finds no WordFields.jsx.
 * The checks past that first one were run, while this suite was written, against a throwaway stand-in page outside the
 * repository (all 16 passed, and story 5's 18 with it) and against forty broken copies of it (each break failed the
 * tests that name it). One break passed: a tier taken from one passing row of a concept with two JSON Schema nodes. No
 * word here has such a concept; the pure module's suite covers that rule (plan, FL4 and FL7).
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORD_FIELDS = path.join(EXPLORER, 'WordFields.jsx');
const CSS = path.join(EXPLORER, 'explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-read/0006';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const FIELDS_READ = '/api/tapestry/graph/list-node-fields';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const NODE_PATH = '/explorer/node';
/** ADR 0005 Decision 6: /explorer/node/{key}, then ?from={concept key} when a concept is named. */
const nodePath = (k, from) => `${NODE_PATH}/${k}${typeof from === 'string' && from !== '' ? `?from=${from}` : ''}`;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];

// ── the words file, read at run time ─────────────────────────────────────────────────────────────────────────────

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
    rows.set(cells[0], { line: i + 1, cells: Object.fromEntries(header.map((h, k) => [h, cells[k]])) });
  });
  wordsCache = rows;
  return rows;
}
function words(id, column = 'Exact text') {
  const r = wordsFile().get(id);
  assert(r, `the words file has no row with the id ${id}`);
  assert(column in r.cells, `the words file's row ${id} has no column "${column}"`);
  const qs = (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(qs.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return qs;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const tl = (id) => words(id, 'Line')[0];
  wCache = {
    TL1: tl('TL1'), TL2: tl('TL2'), TL3: tl('TL3'), TL4: tl('TL4'), TL6: tl('TL6'), TL7: tl('TL7'),
    // TL8's line and its button "Show Tier 2"; TL9's button "Show Tier 3" (words file §4.4).
    TL8: words('TL8', 'Line'), TL9: words('TL9', 'Line'),
    L1: words('L1')[0], X127: words('X127'), X128: words('X128')[0], X129: words('X129')[0], X247: words('X247')[0],
    X83: words('X83')[0], X93: words('X93'), X85: words('X85'), X43: words('X43')[0], X33: words('X33'), X36: words('X36')[0],
    X49: words('X49')[0], X130: words('X130'), X133: words('X133')[0], X134: words('X134')[0], T2: words('T2', 'Sentence')[0],
    // FILLS' new value (story, Open questions: the Product Owner's words; ADR 0006 Decision 8).
    wordFields: "this word's fields",
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');

// ── the fake graph of words ──────────────────────────────────────────────────────────────────────────────────────

const key = (slug) => `tk-${slug}`;
const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const nodeRow = (slug, name) => ({ address: `39999:${AUTHOR}:${slug}`, author: AUTHOR, name, own: false, tapestryKey: key(slug) });
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
/** Text A to Z without case, then as written (nameOrder). */
const byLower = (a, b) => byCodePoint(String(a).toLowerCase(), String(b).toLowerCase()) || byCodePoint(a, b);

/** A concept as the reads give it: its header's tapestryKey, its name, its key (oKey), its superset, its one JSON Schema
 *  node (none with noSchema), and the fields that JSON Schema names in the concept's section (ADR 0006 Decision 2). */
function concept(slug, name, oKey, plural, o = {}) {
  return {
    slug, tapestryKey: key(slug), name, key: oKey,
    superset: { tapestryKey: key(`${slug}-superset`), name: `superset for the concept of ${plural}` },
    schema: o.noSchema ? null : { tapestryKey: key(`${slug}-jsonSchema`), name: `JSON schema for the concept of ${plural}` },
    fields: o.fields || [],
  };
}
const CPT = {
  // The owner's JSON Schema of dog names slug, breed and name, in that order (story, Planning evidence).
  dog: concept('dog', 'dog', 'dog', 'dogs', { fields: ['slug', 'breed', 'name'] }),
  word: concept('word', 'word', 'word', 'words', { fields: ['slug', 'name', 'wordTypes'] }),
  // The JSON Schema of the concept concept header names these six in the section conceptHeader (Planning evidence).
  conceptHeader: concept('concept-header', 'concept header', 'conceptHeader', 'concept headers', { fields: ['oNames', 'oSlugs', 'oKeys', 'oTitles', 'oLabels', 'description'] }),
  graph: concept('graph', 'graph', 'graph', 'graphs'),
  tapestry: concept('tapestry', 'tapestry', 'tapestry', 'tapestries'),
  relationship: concept('relationship', 'relationship', 'relationship', 'relationships', { fields: ['relationshipType'] }),
  animal: concept('animal', 'animal', 'animal', 'animals', { fields: ['legs', 'sound'] }),
  // club's JSON Schema names no field in the section club (X247).
  club: concept('club', 'club', 'club', 'clubs', { fields: [] }),
  organization: concept('organization', 'organization', 'organization', 'organizations', { fields: ['name'] }),
  pet: concept('pet', 'pet', 'pet', 'pets', { fields: ['age', 'vaccinated', 'microchip', 'tricks', 'owner', 'toys', 'notes', 'nickname', 'collar'] }),
  note: concept('note', 'note', 'note', 'notes', { noSchema: true }),
};

// A check's parts (story 5's plan, "graph check-node"): outcome, cause, problem and findings.
const PASSES = { outcome: 'passes', cause: null, problem: null, findings: [] };
const NO_JSON = { outcome: 'fails', cause: 'no-json', problem: null, findings: [] };
const BAD_SCHEMA = { outcome: 'unchecked', cause: 'schema', problem: "the JSON schema doesn't compile: schema is invalid: data/type must be equal to one of the allowed values", findings: [] };
const failsWith = (...findings) => ({ outcome: 'fails', cause: null, problem: null, findings });
const requiredTop = (name) => ({ keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: name }, words: `\`${name}\` is required` });
// The concept word's old JSON Schema (story 5, Planning evidence): if the word types contain X, they must be X alone.
const oneType = (i, value, holds) => ({ keyword: 'const', path: 'word.wordTypes', schemaPath: `#/allOf/${i}/then/properties/word/properties/wordTypes/const`, params: { allowedValue: value }, words: '`word.wordTypes` must be equal to constant', holds });
const ifThen = (i) => ({ keyword: 'if', path: '', schemaPath: `#/allOf/${i}/if`, params: { failingKeyword: 'then' }, words: "the element's JSON must match \"then\" schema" });

const BUILT_AT = '2026-11-16T09:08:00.000Z';
const RECORD = 'superset for the concept of nostr relays IS_A_SUPERSET_OF paid nostr relays';
const NAMES = (singular, plural) => ({ singular, plural });
const MAX_NOTES = `Good dog.${NL}Likes long walks.`;

/**
 * The words the reads answer from. Each word: its node row, its concepts in B11's order, the sets of each, a check for
 * each concept with a JSON Schema node, its build date and store state, its word types, whether it is a concept header,
 * and its Tapestry JSON's sections as graph list-node-fields gives them (word, conceptHeader and its concepts' keys).
 */
function makeWords() {
  const words2 = new Map();
  const add = (slug, name, o) => {
    const wd = {
      slug, key: key(slug), node: nodeRow(slug, name), name,
      concepts: o.concepts || [], sets: o.sets || {}, checks: o.checks || {},
      built: o.built !== undefined ? o.built : true, builtAt: o.builtAt !== undefined ? o.builtAt : BUILT_AT,
      json: o.json || 'held', wordTypes: o.wordTypes === undefined ? null : o.wordTypes,
      header: !!o.header, sections: o.sections || {},
    };
    words2.set(wd.key, wd);
    return wd;
  };
  // Rover: an element of dog and of word (story, Planning evidence); passes dog's JSON Schema and fails word's old one on
  // its word types. Its section dog holds slug, name and breed, as Rover's JSON holds them, and one field dog's JSON
  // Schema does not name; its section word holds the name "dog: Rover" and no description.
  const roverTypes = ['word', 'dog', 'goldenRetriever'];
  add('rover', 'Rover', {
    concepts: [CPT.dog, CPT.word], wordTypes: roverTypes,
    checks: { [CPT.dog.tapestryKey]: PASSES, [CPT.word.tapestryKey]: failsWith(oneType(46, 'word', roverTypes), ifThen(46)) },
    sections: {
      word: { slug: 'dog-rover', name: 'dog: Rover', wordTypes: roverTypes },
      dog: { slug: 'rover', name: 'Rover', breed: 'goldenRetriever', nickname: 'Goldie' },
    },
  });
  // The concept header of dog: an element of concept header and of word; passes the first and fails the second. Its key
  // is the concept dog's own.
  const holds = ['word', 'conceptHeader'];
  const dogHeader = add('dog', 'dog', {
    concepts: [CPT.conceptHeader, CPT.word], wordTypes: holds, header: true,
    checks: { [CPT.conceptHeader.tapestryKey]: PASSES, [CPT.word.tapestryKey]: failsWith(oneType(12, 'conceptHeader', holds), ifThen(12), oneType(46, 'word', holds), ifThen(46)) },
    sections: {
      word: { slug: 'concept-header-for-the-concept-of-dogs', name: 'concept header for the concept of dogs', wordTypes: holds },
      conceptHeader: {
        oNames: NAMES('dog', 'dogs'), oSlugs: NAMES('dog', 'dogs'), oKeys: NAMES('dog', 'dogs'),
        oTitles: NAMES('Dog', 'Dogs'), oLabels: NAMES('Dog', 'Dogs'), description: 'Dog is a concept.',
      },
    },
  });
  assert(dogHeader.key === CPT.dog.tapestryKey, 'the fake: the concept header of dog is dog\'s tapestryKey');
  // tapestry protocol: an element of graph, tapestry and word, built, and the store holds nothing (RS5 on each).
  add('tapestry-protocol', 'tapestry protocol', {
    concepts: [CPT.graph, CPT.tapestry, CPT.word], json: 'missing',
    checks: { [CPT.graph.tapestryKey]: NO_JSON, [CPT.tapestry.tapestryKey]: NO_JSON, [CPT.word.tapestryKey]: NO_JSON },
  });
  // The concept header of physics glossary entry: never built, the store holds nothing (RS4 on each).
  add('physics-glossary-entry', 'physics glossary entry', {
    concepts: [CPT.conceptHeader, CPT.word], json: 'missing', built: false, builtAt: null, header: true,
    checks: { [CPT.conceptHeader.tapestryKey]: NO_JSON, [CPT.word.tapestryKey]: NO_JSON },
  });
  // The record of a relationship: its JSON holds the section word alone, and it fails relationship's JSON Schema.
  add('superset-record', RECORD, {
    concepts: [CPT.relationship, CPT.word], wordTypes: ['word', 'relationship'],
    checks: { [CPT.relationship.tapestryKey]: failsWith(requiredTop('relationship')), [CPT.word.tapestryKey]: PASSES },
    sections: { word: { slug: 'superset-record', name: RECORD, wordTypes: ['word', 'relationship'] } },
  });
  // Biscuit: passes animal's JSON Schema, which requires no section animal, and its JSON holds none.
  add('biscuit', 'Biscuit', {
    concepts: [CPT.animal, CPT.word], wordTypes: ['word', 'animal'],
    checks: { [CPT.animal.tapestryKey]: PASSES, [CPT.word.tapestryKey]: PASSES },
    sections: { word: { slug: 'animal-biscuit', name: 'animal: Biscuit', description: 'A small dog.', wordTypes: ['word', 'animal'] } },
  });
  // Westminster Kennel Club: club's JSON Schema names no field, organization's fails, word's cannot be used.
  add('kennel-club', 'Westminster Kennel Club', {
    concepts: [CPT.club, CPT.organization, CPT.word], wordTypes: ['word', 'club'],
    checks: { [CPT.club.tapestryKey]: PASSES, [CPT.organization.tapestryKey]: failsWith(requiredTop('organization')), [CPT.word.tapestryKey]: BAD_SCHEMA },
    sections: { word: { name: 'Westminster Kennel Club', description: 'A kennel club in New York.' }, club: { founded: 1877 } },
  });
  // Max: one field of each value form in the section pet, one field the JSON Schema does not name, and one it names
  // that the section lacks (collar).
  add('max', 'Max', {
    concepts: [CPT.pet], wordTypes: ['word', 'pet'],
    checks: { [CPT.pet.tapestryKey]: PASSES },
    sections: {
      word: { name: 'pet: Max' },
      pet: {
        age: 3, vaccinated: true, microchip: null, tricks: ['sit', 'roll over', { name: 'fetch', level: 2 }],
        owner: { name: 'Ann', since: 2024 }, toys: [], notes: MAX_NOTES, nickname: '', secret: 'not named',
      },
    },
  });
  // shopping note: an element of note, which has no JSON Schema node, and of word, which has one.
  add('shopping-note', 'shopping note', {
    concepts: [CPT.note, CPT.word], wordTypes: ['word', 'note'],
    checks: { [CPT.word.tapestryKey]: PASSES },
    sections: { word: { name: 'note: shopping', description: 'Milk and eggs.' }, note: { text: 'Milk and eggs.' } },
  });
  // grocery list: an element of note alone.
  add('grocery-list', 'grocery list', {
    concepts: [CPT.note], wordTypes: ['note'],
    sections: { word: { name: 'grocery list' }, note: { items: ['milk', 'eggs'] } },
  });
  // A tag node: no concept reaches it.
  add('tag-node', 'a tag node', { concepts: [], json: 'missing', built: false, builtAt: null });
  return { words: words2 };
}

const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error, input) => ({ __status: status, body: { success: false, error, code, ...(input ? { input } : {}) } });
const R500 = { __status: 500, body: { success: false, error: 'the graph did not answer', code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in first.', code: 'unauthorized' } };
const R403 = { __status: 403, body: { success: false, error: 'Only the owner and the admins.', code: 'not-allowed' } };

/** The answers of a word's four reads, in the plans' shapes. */
function pageData(wd) {
  return {
    node: wd.node, pov: POV,
    concepts: wd.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name })),
    validationNodes: wd.concepts.filter((c) => c.schema).map((c) => ({ tapestryKey: c.schema.tapestryKey, name: c.schema.name, concept: c.tapestryKey })),
  };
}
/** check-node's order (ADR 0006 Decision 3, schemaOrder): concept name, schema name, schema key, concept key. */
const schemaOrder = (a, b) => byLower(a.concept.name, b.concept.name) || byLower(a.schema.name, b.schema.name)
  || byCodePoint(a.schema.tapestryKey, b.schema.tapestryKey) || byCodePoint(a.concept.tapestryKey, b.concept.tapestryKey);
function checkData(wd) {
  const checks = wd.concepts.filter((c) => c.schema && wd.checks[c.tapestryKey]).map((c) => ({
    schema: { tapestryKey: c.schema.tapestryKey, name: c.schema.name },
    concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key },
    ...wd.checks[c.tapestryKey],
  })).sort(schemaOrder);
  return { node: wd.key, pov: POV, built: wd.built, builtAt: wd.builtAt, json: wd.json, checks };
}
function conceptsData(wd) {
  const concepts = wd.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key, sets: wd.sets[c.tapestryKey] || [c.superset] }))
    .sort((a, b) => byLower(a.name, b.name) || byCodePoint(a.tapestryKey, b.tapestryKey));
  return { node: wd.key, pov: POV, concepts, wordTypes: wd.wordTypes };
}
/** graph list-node-fields (ADR 0006 Decision 1): concepts by name; sections as stored when the JSON is held, else {};
 *  one schema for each JSON Schema node in check-node's order, its fields null where the JSON Schema cannot be used. */
function fieldsData(wd) {
  const concepts = wd.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key }))
    .sort((a, b) => byLower(a.name, b.name) || byCodePoint(a.tapestryKey, b.tapestryKey));
  const schemas = wd.concepts.filter((c) => c.schema).map((c) => ({
    schema: { tapestryKey: c.schema.tapestryKey, name: c.schema.name },
    concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key },
    fields: wd.checks[c.tapestryKey] && wd.checks[c.tapestryKey].cause === 'schema' ? null : c.fields.slice(),
  })).sort(schemaOrder);
  return { node: wd.key, pov: POV, header: wd.header, json: wd.json, concepts, sections: wd.json === 'held' ? JSON.parse(JSON.stringify(wd.sections)) : {}, schemas };
}
function defaultAnswer(G, call) {
  const k = call.query.get('node');
  // A key outside the fake's form is no tapestryKey at all: the read refuses it before any lookup, as KEY_PATTERN does.
  if (!/^tk-/.test(String(k))) return refused(400, 'invalid-input', `'node' must match pattern "^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$".`, 'node');
  const wd = G.words.get(k);
  if (!wd) return refused(404, 'unknown-node', `No node of this graph has the tapestryKey ${k}, which node names.`, 'node');
  if (call.kind === 'describeNonWord') {
    if (!wd) return refused(404, 'unknown-node', `No node of this graph has the tapestryKey ${k}, which node names.`, 'node');
    return ok({ node: wd.node, kind: wd.concepts.length ? 'word' : 'outside', workedOutName: null, pov: POV });
  }
  if (call.kind === 'page') return ok(pageData(wd));
  if (call.kind === 'check') return ok(checkData(wd));
  if (call.kind === 'concepts') return ok(conceptsData(wd));
  if (call.kind === 'fields') return ok(fieldsData(wd));
  return R500;
}
const KINDS = { 'list-validation-nodes': 'page', 'check-node': 'check', 'list-node-concepts': 'concepts', 'list-node-fields': 'fields', 'describe-non-word': 'describeNonWord' };

/** An answer the test holds until it calls release(answer). */
function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { __hold: true, promise, release: (a) => release(a) };
}
/** A queue of answers, the last one repeating; an item may be a function of the call, or null for the default. */
function seq(x) {
  const items = Array.isArray(x) ? x.slice() : [x];
  return (call) => {
    const item = items.length > 1 ? items.shift() : items[0];
    return typeof item === 'function' ? item(call) : item;
  };
}
function makeFetch(G, answers) {
  const calls = [];
  const unknown = [];
  const routes = Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, seq(v)]));
  async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : null;
    const kind = op && KINDS[op];
    if (!kind) { unknown.push(raw); throw new TypeError(`the test's fetch serves no address ${raw}`); }
    const call = { url: raw, path: u.pathname, op, kind, query: u.searchParams, method: (init && init.method) || 'GET', index: calls.length };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    const s = a && a.__status !== undefined ? a : { __status: 200, body: a };
    const response = {
      ok: s.__status >= 200 && s.__status < 300,
      status: s.__status,
      headers: { get: (k) => (/^content-type$/i.test(k) ? 'application/json; charset=utf-8' : null) },
      json: async () => JSON.parse(JSON.stringify(s.body)),
      text: async () => JSON.stringify(s.body),
    };
    response.clone = () => response;
    return response;
  }
  return { fetch, calls, unknown };
}

// ── the stand-in router (story 3's, test/tapestry-explorer-concept.test.js, as story 5 copied it) ───────────────────

const PARAM = /^:[\w-]+$/;
const joinPaths = (a, b) => `${a}/${b}`.replace(/\/\/+/g, '/');
const segsOf = (p) => p.split('/').filter(Boolean);
function flatten(routes, parents = [], base = '') {
  const out = [];
  routes.forEach((route) => {
    const own = route.path || '';
    const full = own.startsWith('/') ? own : joinPaths(base, own);
    const chain = [...parents, { route, path: full }];
    if (route.children && route.children.length) out.push(...flatten(route.children, chain, full));
    if (route.path == null && !route.index) return;
    const segs = full.split('/');
    let score = segs.length + (segs.includes('*') ? -2 : 0) + (route.index ? 2 : 0);
    for (const s of segs) if (s !== '*') score += PARAM.test(s) ? 3 : s === '' ? 1 : 10;
    out.push({ path: full, chain, score });
  });
  return out;
}
function matchRoutes(tree, pathname) {
  const branches = flatten(tree).map((b, i) => ({ ...b, i })).sort((a, b) => b.score - a.score || a.i - b.i);
  const segs = segsOf(pathname).map(decodeURIComponent);
  for (const b of branches) {
    const pat = segsOf(b.path);
    const params = {};
    let ok2 = true;
    let splat = false;
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === '*') { params['*'] = segs.slice(i).join('/'); splat = true; break; }
      if (i >= segs.length) { ok2 = false; break; }
      if (PARAM.test(pat[i])) params[pat[i].slice(1)] = segs[i];
      else if (pat[i].toLowerCase() !== segs[i].toLowerCase()) { ok2 = false; break; }
    }
    if (!ok2 || (!splat && segs.length !== pat.length)) continue;
    return b.chain.map((m) => {
      const fixed = segsOf(m.path).filter((s) => s !== '*').length;
      return { route: m.route, params, pathnameBase: `/${segs.slice(0, fixed).join('/')}`, splat: segsOf(m.path).includes('*') };
    });
  }
  return null;
}
function makeRouter(start) {
  let made = 0;
  const r = { entries: [{ path: start, key: 'default' }], at: 0, version: 0, navs: [], writes: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, key: `k${made}` };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace });
    tell();
  };
  r.back = () => { assert(r.at > 0, 'Back: there is no entry before this one'); r.at -= 1; tell(); };
  return r;
}
function routerModule(h, ref) {
  const r = ref.router;
  const ctx = () => ref.ctx || (ref.ctx = { route: ref.React.createContext(null), outlet: ref.React.createContext(undefined) });
  const useRoute = () => ref.React.useContext(ctx().route);
  const resolveTo = (to, c) => {
    const s = typeof to === 'string' ? to : `${(to && to.pathname) || ''}${(to && to.search) || ''}${(to && to.hash) || ''}`;
    if (s.startsWith('/')) return s;
    const m = c.matches[c.depth];
    assert(!m.splat, `a relative address (${show(s)}) inside the splat route ${show(m.route.path)}: give an absolute one there (plan, "The stand-in router")`);
    const [p, qs] = s.split('?');
    const out = segsOf(m.pathnameBase);
    for (const seg of p.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}${qs ? `?${qs}` : ''}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute();
    const next = c && c.matches[c.depth + 1];
    if (!next) return null;
    return h(ctx().route.Provider, { value: { matches: c.matches, depth: c.depth + 1 } },
      h(ctx().outlet.Provider, { value: props ? props.context : undefined }, elementOf(next.route)));
  }
  const press2 = (href, replace) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press2(href, props.replace);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = press2(href, props.replace);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    if (typeof own.style === 'function') own.style = own.style(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace }); }, [target]);
    return null;
  }
  const navigators = new Map();
  const module = {
    __esModule: true,
    Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => { const c = useRoute(); return { ...c.matches[c.depth].params }; },
    useLocation: () => r.location(),
    useSearchParams: () => {
      if (!ref.setSearch) {
        ref.setSearch = (next, options) => {
          const cur = new URLSearchParams(r.location().search);
          const v = typeof next === 'function' ? next(cur) : next;
          const qs = new URLSearchParams(v).toString();
          r.writes.push({ pathname: r.location().pathname, search: qs, options: options === undefined ? null : options });
          r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, options || {});
        };
      }
      return [new URLSearchParams(r.location().search), ref.setSearch];
    },
    useNavigate: () => {
      const c = useRoute();
      const base = c.matches[c.depth].pathnameBase;
      if (!navigators.has(base)) navigators.set(base, (to, opts = {}) => (typeof to === 'number' ? (to === -1 ? r.back() : assert(false, `navigate(${to})`)) : r.go(resolveTo(to, c), opts)));
      return navigators.get(base);
    },
  };
  function RouterRoot() {
    ref.React.useSyncExternalStore(r.subscribe, () => r.version);
    const matches = matchRoutes(ref.tree, r.location().pathname);
    if (!matches) { ref.unmatched.push(r.location().pathname); return null; }
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}

// ── the design system, layout and the globals ────────────────────────────────────────────────────────────────────

function attachRefs(tree) {
  for (const x of all(tree, (y) => y.props && y.props.ref)) {
    const lines = Math.max(1, Math.ceil(text(x).length / 60));
    let top = 0;
    const node = {
      scrollHeight: 20 * lines, clientHeight: 20 * Math.min(lines, 6), offsetHeight: 20 * Math.min(lines, 6), scrollWidth: 300, clientWidth: 300,
      get scrollTop() { return top; }, set scrollTop(v) { top = v; },
      scrollLeft: 0, value: x.props.value === undefined ? '' : String(x.props.value), style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      focus() {}, blur() {}, select() {}, scrollIntoView() {}, scrollTo() {}, addEventListener() {}, removeEventListener() {},
      contains: () => false, getAttribute: () => null, setAttribute() {}, removeAttribute() {},
      getBoundingClientRect: () => ({ top: 0, left: 0, right: 300, bottom: 20, width: 300, height: 20 * Math.min(lines, 6) }),
    };
    if (typeof x.props.ref === 'function') x.props.ref(node);
    else if (typeof x.props.ref === 'object') x.props.ref.current = node;
  }
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
function fakeWindow(fetch) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const win = {
    document: doc, fetch, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: NODE_PATH, search: '', hash: '', href: `https://${HOST}${NODE_PATH}` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (mq) => ({ matches: false, media: mq, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { win, doc };
}
function stubMap(h, ref) {
  function Button(props) {
    const { children, variant, ...rest } = props || {};
    return h('button', { ...rest, 'data-ds': 'Button', 'data-variant': variant || 'primary' }, children);
  }
  function Card(props) {
    const { children, ...rest } = props || {};
    return h('div', { ...rest, 'data-ds': 'Card' }, children);
  }
  const router = routerModule(h, ref);
  ref.RouterRoot = router.RouterRoot;
  ref.routerModule = router.module;
  return {
    'react-router-dom': router.module,
    'pages/explorer/ds/Button': { __esModule: true, default: Button, Button },
    'pages/explorer/ds/Card': { __esModule: true, default: Card, Card },
  };
}

// ── opening a word ───────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Mount the Explorer's routes at o.at. o.answers replaces a read's answers by kind ('page', 'check', 'concepts',
 * 'fields'): an answer, a queue, a function of the call, hold(), or null for the fake's. Each commit records its status
 * regions (p.statuses) and its tier lines with their place in the tree (p.tiers).
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), `ui/src/pages/explorer/explorerRoutes.jsx does not exist, so there are no routes to open (ADR tapestry-explorer-read/0005 Decision 6)`);
  const p = { status: [], statuses: [], tiers: [], router: makeRouter(o.at), handlerErrors: [] };
  p.G = o.graph || makeWords();
  p.f = makeFetch(p.G, o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { attachRefs(tree); p.statuses.push(statusTexts(tree)); p.tiers.push(tierSnap(tree)); } });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), `explorerRoutes.jsx exports the Explorer's child routes; got ${show(mod && Object.keys(mod))}`);
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); } };
    // The stand-in for ExplorerPage: the frame and the gate are story 1's, tested by its page suite.
    function ExplorerShell() { return h(Outlet, { context }); }
    ref.tree = [{ path: '/explorer', element: h(ExplorerShell), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
async function withPage(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `the render raised no error; got ${show(p.env.errors.map((e) => firstLine(e && e.message)))}`);
    assert(p.f.unknown.length === 0, `the page asked for an address the test does not serve: ${show(p.f.unknown)}`);
    assert(p.ref.unmatched.length === 0, `an address matched no route: ${show(p.ref.unmatched)}`);
    assert(p.handlerErrors.length === 0, `a press raised an error: ${show(p.handlerErrors.map((e) => firstLine(e && e.message)))}`);
  } finally { p.restore(); }
}
/** A word's page opened, its head standing (story 5 built it). */
async function onWord(o, where, body) {
  await withPage(o, async (p) => {
    const got = p.router.location().pathname;
    assert(got.startsWith(`${NODE_PATH}/`), `${where}: ${o.at} opens a word's page and stays under ${NODE_PATH}/; the page went to ${got}`);
    await body(p);
  });
}

// ── reading the tree (story 5's readers) ─────────────────────────────────────────────────────────────────────────

const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true');
function vtext(x, skip = null) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x) || (skip && skip(x))) return '';
  return (x.children || []).map((c) => vtext(c, skip)).join('');
}
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
function visibleAll(x, pred, out = [], hidden = false) {
  if (!x || typeof x === 'string') return out;
  const h = hidden || isHidden(x);
  if (!h && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out, h);
  return out;
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a' || x.props.href !== undefined;
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
const h1s = (tree) => visibleAll(tree, (x) => x.type === 'h1').map((x) => flat(vtext(x)));
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const buttonNamed = (scope, s) => buttonsIn(scope).find((b) => nameOf(b) === s);
const hasClass = (x, name) => isNode(x) && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const cardsIn = (scope) => all(scope, (x) => isNode(x) && x.props['data-ds'] === 'Card');
/** Each status region of a tree as [where, words]: where is the title of the card that holds it, or "page". */
function statusTexts(tree) {
  const cards = all(tree, (x) => isNode(x) && x.props['data-ds'] === 'Card');
  return all(tree, (x) => isNode(x) && x.props.role === 'status').map((x) => {
    const card = cards.filter((c) => contains(c, x)).pop();
    const h = card ? all(card, (y) => isNode(y) && /^h[1-6]$/.test(y.type))[0] : null;
    return [card ? (h ? flat(text(h)) : 'card') : 'page', flat(text(x))];
  });
}
/** Whether `caption` first stood in a status region a render after that same region stood empty (B34). */
function heldBack(p, caption, from = 0) {
  const i = p.statuses.findIndex((s, j) => j >= from && s.some(([, w]) => w === caption));
  if (i < 1) return false;
  const where = p.statuses[i].find(([, w]) => w === caption)[0];
  return p.statuses[i - 1].some(([w, ws]) => w === where && ws === '');
}
/** A card's status regions: how many it holds, whether the first stands right after the card's title, and its words. */
function cardRegion(card, title) {
  const regions = all(card, (x) => isNode(x) && x.props.role === 'status');
  const kids = (card.children || []).filter(isNode);
  const afterTitle = kids.length > 1 && kids[0].type === 'h2' && flat(text(kids[0])) === title && kids[1].props.role === 'status';
  return { count: regions.length, afterTitle, words: regions.length ? flat(text(regions[0])) : null };
}
const regionWrong = (r, want) => (r.count === 1 && r.afterTitle && r.words === want ? null : `one status region right after the h2 title, reading ${show(want)}; got ${r.count} region(s)${r.count ? `, ${r.afterTitle ? 'after the title' : 'not right after an h2 title'}, reading ${show(r.words)}` : ''}`);
/** The alert that reads `sentence`, and its Try again. */
function failure(scope, sentence) {
  const alerts = visibleAll(scope, (x) => x.props.role === 'alert' && flat(vtext(x)).includes(sentence));
  const a = alerts.find((x) => !alerts.some((y) => y !== x && contains(x, y))) || null;
  return { alert: a, retry: a ? buttonNamed(a, W().X33[0]) : null };
}
/** Each element's place in document order. */
function orderOf(tree) {
  const at = new Map();
  let i = 0;
  (function go(x) { if (!x || typeof x !== 'object') return; at.set(x, i++); for (const c of x.children || []) go(c); })(tree);
  return at;
}
/** The deepest visible elements whose words, a button's left out, are exactly `s`: one for each place they stand. */
function blocks(scope, s) {
  const hits = visibleAll(scope, (x) => !isButton(x) && flat(vtext(x, isButton)) === s);
  return hits.filter((x) => !hits.some((y) => y !== x && contains(x, y)));
}
const isMono = (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono');
/** The words of each outermost element in mono. */
function monoTexts(scope) {
  const out = [];
  (function go(x) {
    if (!x || typeof x === 'string' || isHidden(x)) return;
    if (isMono(x)) { out.push(flat(vtext(x))); return; }
    for (const c of x.children || []) go(c);
  })(scope);
  return out;
}
const isSemibold = (x) => x.type === 'strong' || x.type === 'b' || hasClass(x, 'explorer-name') || /semibold/.test(String(x.props.className || ''));
/** The words of each outermost semibold element. */
function semiboldTexts(scope) {
  const out = [];
  (function go(x) {
    if (!x || typeof x === 'string' || isHidden(x)) return;
    if (isSemibold(x)) { out.push(flat(vtext(x))); return; }
    for (const c of x.children || []) go(c);
  })(scope);
  return out;
}
/** The design system's Card that holds a heading reading `title`. */
/** A card by its title. A title with {name} (X134 since the design round of tapestry-explorer-change: "Concepts {name} is an
 *  element of") is filled with the page's own title, the word's name, so the card must name the word it stands on. */
const titled = (tree, title) => (String(title).includes('{name}') ? fill(title, { name: h1s(tree)[0] }) : title);
function wordCard(tree, title) {
  const want = titled(tree, title);
  const hits = cardsIn(tree).filter((c) => visibleAll(c, (x) => /^h[1-6]$/.test(x.type) && flat(vtext(x)) === want).length > 0);
  return hits.find((c) => !hits.some((d) => d !== c && contains(c, d))) || null;
}
async function press(p, n, what) {
  assert(n, `${what}: not on the page`);
  assert(typeof n.props.onClick === 'function', `${what} has no onClick`);
  const e = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await n.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const readCounts = (p) => Object.fromEntries(['page', 'check', 'concepts', 'fields'].map((k) => [k, reads(p, k).length]));

// ── the tier line ────────────────────────────────────────────────────────────────────────────────────────────────

const isTierLine = (x) => isNode(x) && x.props.role === 'status' && hasClass(x, 'explorer-tier-line');
/** Where an element stands in a tree: each host element on the way down, with its place among its parent's elements. */
function pathOf(tree, target) {
  let found = null;
  (function go(x, trail) {
    if (found || !x || typeof x === 'string') return;
    if (x === target) { found = trail.join('/'); return; }
    (x.children || []).filter(isNode).forEach((c, i) => go(c, trail.concat(`${c.type}#${i}`)));
  })(tree, []);
  return found;
}
function tierSnap(tree) {
  return {
    title: all(tree, (x) => isNode(x) && x.type === 'h1').map((x) => flat(text(x))),
    lines: all(tree, isTierLine).map((x) => ({ path: pathOf(tree, x), words: flat(text(x)) })),
  };
}
/** The words a tier line reads: its template from the words file with its concept's name, bold marks dropped. */
function tierWords(id, conceptName) {
  const t = W()[id];
  return plain(t.includes('{concept}') ? fill(t, { concept: conceptName }) : t);
}
/**
 * The tier line's wrongs (ADR 0006 Decision 6; plan, "The page"): one element with role="status" and the class
 * explorer-tier-line, outside every card, a caption, reading the tier's words with its concept alone semibold, and
 * holding no button, no link and no title (D58: the tier name carries no hint).
 */
function tierWrong(tree, id, conceptName) {
  const lines = all(tree, isTierLine);
  if (lines.length !== 1) return [`the page holds one tier line, an element with role="status" and the class explorer-tier-line (${ADR} Decision 6: "a caption paragraph of its own, in a status region"; plan, "The page"); got ${lines.length}`];
  const tl = lines[0];
  const out = [];
  const want = tierWords(id, conceptName);
  const got = flat(vtext(tl));
  if (got !== want) out.push(`the tier line reads ${id}: ${show(want)}; got ${show(got)}`);
  if (cardsIn(tree).some((c) => contains(c, tl))) out.push('the tier line stands on the page, a row of its own, in no card');
  const caption = hasClass(tl, 'caption') || visibleAll(tl, (y) => hasClass(y, 'caption') && flat(vtext(y)) === got).length > 0;
  if (!caption) out.push(`the tier line is a caption (${ADR} Decision 6; design guide, type: "Caption, tier line"); its classes read ${show(tl.props.className)}`);
  const bold = semiboldTexts(tl);
  const wantBold = W()[id].includes('{concept}') ? [conceptName] : [];
  if (show(bold) !== show(wantBold)) out.push(`in the tier line, ${wantBold.length ? `the concept "${conceptName}" alone is semibold` : 'nothing is semibold'}; semibold holds ${show(bold)}`);
  const controls = [...buttonsIn(tl), ...linksIn(tl)];
  const titled = all(tl, (x) => isNode(x) && (x.props.title !== undefined || x.props['aria-describedby'] !== undefined || x.props.tabIndex !== undefined));
  if (controls.length || titled.length || isLink(tl) || isButton(tl)) out.push(`the tier name carries no hint (D58): no button, link, title or focus stop in the tier line; got ${controls.length} control(s) and ${titled.length} element(s) with a title, a description or a tabIndex`);
  return out;
}
const tierLineOf = (tree) => all(tree, isTierLine)[0] || null;

// ── the fields card ──────────────────────────────────────────────────────────────────────────────────────────────

const fieldsCard = (tree) => wordCard(tree, W().L1);
/** The card's field list: its one table with the class explorer-field-list, and each visible row's th and td. */
function fieldList(card) {
  const tables = visibleAll(card, (x) => x.type === 'table');
  const table = tables.find((t) => hasClass(t, 'explorer-field-list')) || null;
  const rows = (table ? visibleAll(table, (x) => x.type === 'tr') : []).map((tr) => {
    const kids = (tr.children || []).filter(isNode);
    return { tr, kids, th: kids[0] && kids[0].type === 'th' ? kids[0] : null, td: kids[1] && kids[1].type === 'td' ? kids[1] : null, label: kids[0] ? flat(vtext(kids[0])) : null };
  });
  return { tables, table, rows, thead: table ? all(table, (x) => isNode(x) && x.type === 'thead').length : 0 };
}
// A row's value, as the test wants it (ADR 0006 Decision 5, valueOf): text in body text, JSON in mono, a list one item
// under another, or "Not set".
const T = (s) => ({ text: s });
const J = (v) => ({ json: typeof v === 'string' ? v : JSON.stringify(v) });
const L = (items) => ({ items });
const NS = { notSet: true };
/** A row the test wants: a label of the Explorer's own words (semibold) or a field name as stored (mono), and its value. */
const wordsRow = (label, value) => ({ label, kind: 'words', value });
const fieldRow = (label, value) => ({ label, kind: 'field', value });

function valueWrong(td, value, where) {
  const w = W();
  const out = [];
  const got = flat(vtext(td));
  const mono = monoTexts(td);
  if (value.notSet) {
    if (got !== w.X83) out.push(`${where}: reads "${w.X83}" (X83); got ${show(got)}`);
    const marked = hasClass(td, 'explorer-not-set') || visibleAll(td, (x) => hasClass(x, 'explorer-not-set') && flat(vtext(x)) === w.X83).length > 0;
    if (!marked) out.push(`${where}: "${w.X83}" carries the class explorer-not-set, which draws it in --text-muted (plan, "The page"; design guide, Field list)`);
    if (mono.length) out.push(`${where}: "${w.X83}" is no mono; mono holds ${show(mono)}`);
  } else if (value.text !== undefined) {
    if (got !== flat(value.text)) out.push(`${where}: reads ${show(value.text)}, as stored (B12; ${ADR} Decision 5: text as stored, a number, true, false or null as JSON, in body text); got ${show(got)}`);
    else if (value.text.includes(NL) && !vtext(td).includes(value.text)) out.push(`${where}: the text keeps its line break, as stored (${ADR} Decision 6: white-space: pre-wrap); the cell's text reads ${show(vtext(td))}`);
    if (mono.length) out.push(`${where}: ${show(value.text)} stands in body text, no mono; mono holds ${show(mono)}`);
    if (got === w.X83) out.push(`${where}: a value is shown, not "${w.X83}"`);
  } else if (value.json !== undefined) {
    if (got !== value.json || show(mono) !== show([value.json])) out.push(`${where}: reads its JSON ${show(value.json)} in mono (${ADR} Decision 5: an object or an empty list as its JSON, in mono); got ${show(got)}, mono ${show(mono)}`);
  } else if (value.items) {
    const items = visibleAll(td, (x) => x.type === 'li' || x.props.role === 'listitem');
    const outer = items.filter((x) => !items.some((y) => y !== x && contains(y, x)));
    if (outer.length !== value.items.length) {
      out.push(`${where}: a list stands one item under another, each a list item (${ADR} Decision 7: the owner chose "One under another"; design guide, Field list: "a list of values, one under another"), ${value.items.length} in all; got ${outer.length} list item(s), the cell reading ${show(got)}`);
    } else {
      value.items.forEach((it, i) => out.push(...valueWrong(outer[i], it, `${where}, item ${i + 1}`)));
    }
  }
  return out;
}
/** The card's rows against the rows the test wants, in order. */
function rowsWrong(card, want) {
  const out = [];
  const list = fieldList(card);
  if (list.tables.length > 1) out.push(`the card holds one table; got ${list.tables.length}`);
  if (want.length && !list.table) return [`the card holds a table with the class explorer-field-list (${ADR} Decision 6: "a table with no heading row"; plan, "The page"); got ${list.tables.length} table(s)${list.tables.length ? ` with classes ${show(list.tables.map((t) => t.props.className))}` : ''}`];
  if (list.thead) out.push(`the field list has no heading row (design guide, Field list); got ${list.thead} thead`);
  if (list.rows.length !== want.length) return out.concat(`${want.length} row(s), ${show(want.map((r) => r.label))}; got ${list.rows.length}: ${show(list.rows.map((r) => r.label))}`);
  list.rows.forEach((r, i) => {
    const wr = want[i];
    const where = `row ${i + 1} (${wr.label})`;
    if (!r.th || !r.td || r.kids.length !== 2) { out.push(`${where}: a th then a td; got ${show(r.kids.map((k) => k.type))}`); return; }
    if (r.th.props.scope !== 'row') out.push(`${where}: its label is a th with scope="row"; got scope ${show(r.th.props.scope)}`);
    if (r.label !== wr.label) out.push(`${where}: its label reads ${show(wr.label)}; got ${show(r.label)}`);
    const mono = monoTexts(r.th);
    if (wr.kind === 'field') {
      if (!(isMono(r.th) || show(mono) === show([wr.label]))) out.push(`${where}: a field name stands in mono, as stored (design guide, Field list); mono holds ${show(mono)}`);
    } else {
      const semibold = isSemibold(r.th) || show(semiboldTexts(r.th)) === show([wr.label]);
      if (!semibold) out.push(`${where}: a label of the Explorer's own words is semibold (design guide, Field list; plan, "The page": strong, b, explorer-name or a semibold class)`);
      if (isMono(r.th) || mono.length) out.push(`${where}: a label of the Explorer's own words is no mono`);
    }
    out.push(...valueWrong(r.td, wr.value, where));
  });
  return out;
}
/** The skeleton rows of a part: each outermost element hidden from assistive technology, an svg left out. */
function skeletonRows(scope) {
  const out = [];
  (function go(x) {
    if (!x || typeof x === 'string') return;
    if (isHidden(x) && x.type !== 'svg') { out.push(x); return; }
    (x.children || []).forEach(go);
  })(scope);
  return out;
}
/** The fields card's wrongs: the Card, its class, its h2 "Fields", its one status region right after the title reading
 *  `region`, its rows, and how many skeleton rows stand under them. */
function cardWrong(tree, want, { region = '', skeletons = 0 } = {}) {
  const w = W();
  const card = fieldsCard(tree);
  if (!card) return [`the card "${w.L1}" (L1) stands, the design system's Card with an h2 that reads it (${ADR} Decision 6)`];
  const out = [];
  if (!hasClass(card, 'explorer-fields')) out.push(`the fields card carries the class explorer-fields (plan, "The page"); its classes read ${show(card.props.className)}`);
  const r = regionWrong(cardRegion(card, w.L1), region);
  if (r) out.push(`the card holds ${r} (${ADR} Decision 6: "the status region right under it in every state")`);
  out.push(...rowsWrong(card, want));
  const sk = skeletonRows(card);
  if (sk.length !== skeletons) out.push(`${skeletons ? `${skeletons} still skeleton rows, each aria-hidden="true", under the rows (R3-PhysicsOutside)` : 'no skeleton row'}; got ${sk.length} element(s) hidden from assistive technology`);
  else if (skeletons) {
    const at = orderOf(tree);
    const last = fieldList(card).rows.slice(-1)[0];
    if (last && !sk.every((s) => at.get(s) > at.get(last.tr))) out.push('the skeleton rows stand under the rows');
  }
  return out;
}
/** X128 as it stands, or null: once, outside the fields card and after it, as a link to Advanced (Q2 held it plain until
 * queue story 17; story tapestry-explorer-nodes #4, ADR tapestry-explorer-nodes/0004 Decision 8, made it the link). */
function x128Wrong(tree, want) {
  const w = W();
  const hits = blocks(tree, w.X128);
  if (!want) return hits.length || flat(vtext(tree)).includes(w.X128) ? [`no "${w.X128}" (X128): it stands under a Tier 1 card alone, never at Tier 2 or while the mark reads (${ADR} Decision 5: advanced)`] : [];
  if (hits.length !== 1) return [`"${w.X128}" (X128) stands once under the fields card (story, Tier 1; ${ADR} Decision 6); got ${hits.length}`];
  const x = hits[0];
  const out = [];
  const card = fieldsCard(tree);
  const at = orderOf(tree);
  if (card && (contains(card, x) || at.get(x) < at.get(card))) out.push(`X128 stands under the fields card, outside it (${ADR} Decision 6, as R3-WordFails draws it)`);
  const vn = wordCard(tree, w.X130[0]);
  if (vn && at.get(x) < at.get(vn)) out.push(`X128 stands after "${w.X130[0]}", with the facts`);
  const up = [];
  (function go(y, trail) { if (!y || typeof y === 'string') return; if (y === x) { up.push(...trail); return; } (y.children || []).forEach((c) => go(c, trail.concat(y))); })(tree, []);
  const link = isLink(x) ? x : (linksIn(x).length === 1 ? linksIn(x)[0] : (up.find((y) => isLink(y)) || null));
  const href = link && link.props ? link.props.href : null;
  const u = typeof href === 'string' ? new URL(href, 'https://explorer.test') : null;
  if (!u || !/^\/explorer\/node\/[^/]+$/.test(u.pathname) || u.searchParams.get('advanced') !== 'properties' || flat(vtext(link)) !== w.X128) {
    out.push(`X128 is a link to Advanced: the node's own address with advanced=properties (story tapestry-explorer-nodes #4; ADR tapestry-explorer-nodes/0004 Decision 8); got ${show(href)}`);
  }
  if (isButton(x) || buttonsIn(x).length || up.some((y) => isButton(y))) out.push('X128 is or holds no button');
  return out;
}
/** X129 or X247, once, inside the fields card, with its parts: the key in mono and the concept semibold. */
function sentenceIn(tree, sentence, monoWant, boldWant) {
  const card = fieldsCard(tree);
  if (!card) return { wrong: ['no fields card'], el: null };
  const hits = blocks(card, plain(sentence));
  if (hits.length !== 1) return { wrong: [`the card holds "${plain(sentence)}" once; got ${hits.length}`], el: null };
  const out = [];
  const mono = monoTexts(hits[0]);
  const bold = semiboldTexts(hits[0]);
  if (show(mono) !== show(monoWant)) out.push(`in it, ${monoWant.length ? `${show(monoWant)} stands in mono` : 'nothing stands in mono'}; mono holds ${show(mono)}`);
  if (show(bold) !== show(boldWant)) out.push(`in it, ${show(boldWant)} is semibold; semibold holds ${show(bold)}`);
  return { wrong: out, el: hits[0] };
}
const x129 = (k, c) => fill(W().X129, { 'concept key': k, concept: c });
const x247 = (c) => fill(W().X247, { concept: c });
/** The order of the page (B10; ADR 0006 Decision 6): the head, the tier line, the fields card, X128 when it stands,
 *  "Validation nodes", "Which concepts it belongs to". */
function orderWrong(tree, withX128) {
  const w = W();
  const at = orderOf(tree);
  const t2 = blocks(tree, w.T2)[0];
  const tl = tierLineOf(tree);
  const card = fieldsCard(tree);
  const x = withX128 ? blocks(tree, w.X128)[0] : null;
  const vn = wordCard(tree, w.X130[0]);
  const wc = wordCard(tree, w.X134);
  const seq2 = [['T2', t2], [`"${w.X130[0]}"`, vn], ['the tier line', tl], ['"Fields"', card], ...(withX128 ? [['X128', x]] : []), [`"${w.X134}"`, wc]];
  const missing = seq2.filter(([, el]) => !el).map(([n]) => n);
  if (missing.length) return [`the page holds ${missing.join(', ')}`];
  const marks = all(tree, (y) => isNode(y) && hasClass(y, 'explorer-mark')).filter((m) => !cardsIn(tree).some((c) => contains(c, m)));
  const out = [];
  if (marks.some((m) => at.get(m) > at.get(vn))) out.push('the fail under the title belongs to the head, above the content');
  for (let i = 1; i < seq2.length; i++) if (at.get(seq2[i - 1][1]) > at.get(seq2[i][1])) out.push(`${seq2[i - 1][0]} stands above ${seq2[i][0]}`);
  return out.length ? [`the page reads ${seq2.map(([n]) => n).join(', ')}, top to bottom (B10; ${ADR} Decision 6): ${out.join('; ')}`] : [];
}
/** The words of a sentence before its first slot or bold mark, to find it whatever fills it. */
const opening = (s) => s.split(/\{|\*\*/)[0].trim();
/**
 * Every wrong of a word seen at a tier: the tier line, the card with its rows, X128, X129 and X247 where the test
 * names them and nowhere else (o.x129: [key, concept]; o.x247: concept), and the page's order.
 */
function pageWrong(tree, { tier, concept: c, rows, x128: withX128, region = '', skeletons = 0, x129: miss = null, x247: none = null }) {
  const w = W();
  const out = [
    ...tierWrong(tree, tier, c),
    ...cardWrong(tree, rows, { region, skeletons }),
    ...x128Wrong(tree, withX128),
  ];
  const card = fieldsCard(tree);
  if (card) {
    if (miss) out.push(...sentenceIn(tree, x129(miss[0], miss[1]), [miss[0]], [miss[1]]).wrong.map((s) => `X129: ${s}`));
    else if (hasTextAnywhere(tree, opening(w.X129))) out.push(`no X129 ("${opening(w.X129)}…") here (story, A missing section; ${ADR} Decision 5: noSection)`);
    if (none) out.push(...sentenceIn(tree, x247(none), [], [none]).wrong.map((s) => `X247: ${s}`));
    else if (hasTextAnywhere(tree, opening(w.X247))) out.push(`no X247 ("${opening(w.X247)}…") here (${ADR} Decision 5: none)`);
  }
  out.push(...orderWrong(tree, withX128));
  return out;
}
const tier1 = (name, description) => [wordsRow(W().X127[0], name), wordsRow(W().X127[1], description)];
const tier1Header = (names, description) => [wordsRow(W().X93[0], names), wordsRow(W().X93[2], description)];
const namesValue = (singular, plural) => T(fill(W().X93[1], { singular, plural }));

// ── WF1 to WF4: the tier line and the rows ───────────────────────────────────────────────────────────────────────

test('WF1: Rover opened from dog reads TL1 with dog semibold in a tier line of its own, between the head and the card "Fields"; the card holds three rows in the order dog\'s JSON Schema names them, slug "rover", breed "goldenRetriever", name "Rover", each name in mono and its value as stored, and no row for the field the JSON Schema does not name; no X128 at Tier 2; the page reads head, tier line, "Fields", "Validation nodes", "Which concepts it belongs to"', async () => {
  await onWord({ at: nodePath(key('rover'), CPT.dog.tapestryKey) }, 'WF1', async (p) => {
    const tree = p.env.tree;
    const wrong = pageWrong(tree, {
      tier: 'TL1', concept: 'dog', x128: false,
      rows: [fieldRow('slug', T('rover')), fieldRow('breed', T('goldenRetriever')), fieldRow('name', T('Rover'))],
    });
    assert(wrong.length === 0, `WF1: ${wrong.join('; ')} (story, Tier 2, check figure: Rover seen from dog holds three rows, slug, breed and name)`);
    assert(!flat(vtext(fieldsCard(tree))).includes('Goldie') && !flat(vtext(fieldsCard(tree))).includes('nickname'), 'WF1: a field the section holds and the JSON Schema does not name does not show (story, Tier 2)');
  });
});

test('WF2: Rover opened from word reads TL2 with word; the card shows "Name" "dog: Rover" from the section word and "Description" "Not set", then X128 under the card, a link to Advanced; no X129, since the section word is held; the page reads head, tier line, "Fields", X128, "Validation nodes", "Which concepts it belongs to"; on the open page, the address seen from dog shows TL1 and dog\'s three rows with no new read', async () => {
  const w = W();
  const rover = key('rover');
  await onWord({ at: nodePath(rover, CPT.word.tapestryKey) }, 'WF2', async (p) => {
    const wrong = pageWrong(p.env.tree, { tier: 'TL2', concept: 'word', x128: true, rows: tier1(T('dog: Rover'), NS) });
    assert(wrong.length === 0, `WF2: ${wrong.join('; ')} (story, Tier 1, check figure: Rover seen from the concept word, Name "dog: Rover", Description "Not set"; no X129, since Rover's JSON holds the section word)`);
    const before = readCounts(p);
    p.router.go(nodePath(rover, CPT.dog.tapestryKey));
    await calm(p);
    const after = pageWrong(p.env.tree, { tier: 'TL1', concept: 'dog', x128: false, rows: [fieldRow('slug', T('rover')), fieldRow('breed', T('goldenRetriever')), fieldRow('name', T('Rover'))] });
    assert(after.length === 0, `WF2: seen from dog on the open page, the tier and the rows follow (story, Tier 1: "Opening the word's address seen from another concept shows the tier of that concept"): ${after.join('; ')}`);
    assert(show(readCounts(p)) === show(before) && before.fields === 1, `WF2: the page already holds every concept's tier and fields, so the change sends no read (${ADR} Decisions 4 and 5: "queue story 9's switch needs no new read"); reads before ${show(before)}, after ${show(readCounts(p))}`);
    assert(!hasTextAnywhere(p.env.tree, w.X128), 'WF2: and X128 leaves with Tier 1');
  });
});
function hasTextAnywhere(tree, s) { return flat(vtext(tree)).includes(s); }

test('WF3: a word seen from a concept whose JSON Schema the Explorer cannot use ("Could not be checked") reads TL3, with nothing semibold; the card shows "Name" and "Description" from the section word, then X128', async () => {
  await onWord({ at: nodePath(key('kennel-club'), CPT.word.tapestryKey) }, 'WF3', async (p) => {
    const wrong = pageWrong(p.env.tree, { tier: 'TL3', concept: 'word', x128: true, rows: tier1(T('Westminster Kennel Club'), T('A kennel club in New York.')) });
    assert(wrong.length === 0, `WF3: ${wrong.join('; ')} (story, The tier line: "Could not be checked" reads TL3; ${ADR} Decision 9, case 2)`);
  });
});

test('WF4: the concept header of dog opened seen from concept header reads TL1 with concept header; the card holds six rows, oNames, oSlugs, oKeys, oTitles and oLabels, each an object as its JSON in mono, then description "Dog is a concept." as text', async () => {
  const both = (s, pl) => J({ singular: s, plural: pl });
  await onWord({ at: nodePath(CPT.dog.tapestryKey, CPT.conceptHeader.tapestryKey) }, 'WF4', async (p) => {
    const wrong = pageWrong(p.env.tree, {
      tier: 'TL1', concept: 'concept header', x128: false,
      rows: [
        fieldRow('oNames', both('dog', 'dogs')), fieldRow('oSlugs', both('dog', 'dogs')), fieldRow('oKeys', both('dog', 'dogs')),
        fieldRow('oTitles', both('Dog', 'Dogs')), fieldRow('oLabels', both('Dog', 'Dogs')), fieldRow('description', T('Dog is a concept.')),
      ],
    });
    assert(wrong.length === 0, `WF4: ${wrong.join('; ')} (story, Tier 2, check figure: the concept header of dog seen from concept header holds six, five objects in mono as {"singular":"dog","plural":"dogs"}, then description)`);
  });
});

// ── WF5 and WF6: the value forms, and a JSON Schema that names no field ──────────────────────────────────────────

test('WF5: at Tier 2 a number, true and null read as JSON in body text; a list stands one item under another, a string as stored and an object as its JSON in mono; an object and an empty list read as their JSON in mono; text keeps its line break; an empty string and a field the section lacks read "Not set" with explorer-not-set; a field the JSON Schema does not name does not show', async () => {
  await onWord({ at: nodePath(key('max'), CPT.pet.tapestryKey) }, 'WF5', async (p) => {
    const wrong = pageWrong(p.env.tree, {
      tier: 'TL1', concept: 'pet', x128: false,
      rows: [
        fieldRow('age', T('3')), fieldRow('vaccinated', T('true')), fieldRow('microchip', T('null')),
        fieldRow('tricks', L([T('sit'), T('roll over'), J({ name: 'fetch', level: 2 })])),
        fieldRow('owner', J({ name: 'Ann', since: 2024 })), fieldRow('toys', J('[]')),
        fieldRow('notes', T(MAX_NOTES)), fieldRow('nickname', NS), fieldRow('collar', NS),
      ],
    });
    assert(wrong.length === 0, `WF5: ${wrong.join('; ')} (story, Tier 2: a value's form; ${ADR} Decisions 5 and 9, case 6)`);
    assert(!hasTextAnywhere(fieldsCard(p.env.tree), 'not named') && !hasTextAnywhere(fieldsCard(p.env.tree), 'secret'), 'WF5: the field "secret", which the JSON Schema of pet does not name, does not show');
  });
});

test('WF6: a word that passes the JSON Schema of the concept it is seen from, a JSON Schema that names no field in that section, shows X247 with the concept semibold in place of the rows; no X129 and no X128', async () => {
  await onWord({ at: nodePath(key('kennel-club'), CPT.club.tapestryKey) }, 'WF6', async (p) => {
    const tree = p.env.tree;
    const wrong = pageWrong(tree, { tier: 'TL1', concept: 'club', x128: false, rows: [], x247: 'club' });
    assert(wrong.length === 0, `WF6: ${wrong.join('; ')} (story, Tier 2: X247 "in place of the rows"; ${ADR} Decisions 5 and 7)`);
    assert(!hasTextAnywhere(fieldsCard(tree), '1877'), 'WF6: none of the section\'s values shows');
  });
});

// ── WF7 and WF8: Tier 1 for a concept header, and no Tapestry JSON ──────────────────────────────────────────────

test('WF7: the concept header of dog seen from word reads TL2 with word; the card shows "Names" "dog (singular) · dogs (plural)" from the section conceptHeader and "Description" "Dog is a concept.", then X128', async () => {
  await onWord({ at: nodePath(CPT.dog.tapestryKey, CPT.word.tapestryKey) }, 'WF7', async (p) => {
    const wrong = pageWrong(p.env.tree, { tier: 'TL2', concept: 'word', x128: true, rows: tier1Header(namesValue('dog', 'dogs'), T('Dog is a concept.')) });
    assert(wrong.length === 0, `WF7: ${wrong.join('; ')} (story, Tier 1, check figure: the concept header of dog seen from the concept word; X93 through namesLine, as a concept's overview shows it)`);
  });
});

test('WF8: a word whose Tapestry LMDB holds no Tapestry JSON reads "Not set" twice and no X129: tapestry protocol from tapestry, TL2, Name and Description; the concept header of physics glossary entry from concept header, TL2, Names and Description; X128 stands as a link to Advanced', async () => {
  await onWord({ at: nodePath(key('tapestry-protocol'), CPT.tapestry.tapestryKey) }, 'WF8', async (p) => {
    const wrong = pageWrong(p.env.tree, { tier: 'TL2', concept: 'tapestry', x128: true, rows: tier1(NS, NS) });
    assert(wrong.length === 0, `WF8 (tapestry protocol): ${wrong.join('; ')} (story, Tier 1, check figure: tapestry protocol, Name "Not set", Description "Not set")`);
    assert(!hasTextAnywhere(p.env.tree, 'holds no section named'), `WF8: no X129 with no Tapestry JSON: its mark's reason already says so (story, A missing section)`);
  });
  await onWord({ at: nodePath(key('physics-glossary-entry'), CPT.conceptHeader.tapestryKey) }, 'WF8', async (p) => {
    const wrong = pageWrong(p.env.tree, { tier: 'TL2', concept: 'concept header', x128: true, rows: tier1Header(NS, NS) });
    assert(wrong.length === 0, `WF8 (physics glossary entry's header): ${wrong.join('; ')} (story, Tier 1, check figure: Names "Not set", Description "Not set")`);
    assert(!hasTextAnywhere(p.env.tree, 'holds no section named'), 'WF8: no X129');
  });
});

// ── WF9 and WF10: a missing section, and a concept with no JSON Schema ───────────────────────────────────────────

test('WF9: the record of a relationship seen from relationship reads TL2, Name its full name from the section word, Description "Not set", then X129 with relationship in mono and relationship semibold under the rows and above X128; Biscuit, which passes animal\'s JSON Schema and holds no section animal, reads TL1 with X129 in place of the rows, and no X128 and no X247', async () => {
  await onWord({ at: nodePath(key('superset-record'), CPT.relationship.tapestryKey) }, 'WF9', async (p) => {
    const tree = p.env.tree;
    const wrong = pageWrong(tree, { tier: 'TL2', concept: 'relationship', x128: true, rows: tier1(T(RECORD), NS), x129: ['relationship', 'relationship'] });
    assert(wrong.length === 0, `WF9 (the record): ${wrong.join('; ')} (story, A missing section, check figure: the record seen from relationship)`);
    const at = orderOf(tree);
    const el = sentenceIn(tree, x129('relationship', 'relationship'), ['relationship'], ['relationship']).el;
    const rows = fieldList(fieldsCard(tree)).rows;
    const x = blocks(tree, W().X128)[0];
    assert(at.get(el) > at.get(rows[rows.length - 1].tr) && at.get(el) < at.get(x), 'WF9: at Tier 1, X129 stands under Name and Description, above X128 (story, A missing section)');
  });
  await onWord({ at: nodePath(key('biscuit'), CPT.animal.tapestryKey) }, 'WF9', async (p) => {
    const wrong = pageWrong(p.env.tree, { tier: 'TL1', concept: 'animal', x128: false, rows: [], x129: ['animal', 'animal'] });
    assert(wrong.length === 0, `WF9 (Biscuit): ${wrong.join('; ')} (story, A missing section: "At Tier 2 it stands in place of the rows"; no X247 where X129 stands)`);
  });
});

test('WF10: a word seen from a concept with no JSON Schema reads TL4 at once, while the check of its other concept is still held, with Name and Description and X128; grocery list, whose one concept has no JSON Schema, reads TL4, its card "Validation nodes" holds X133, and no check read is sent', async () => {
  const w = W();
  const held = hold();
  await onWord({ at: nodePath(key('shopping-note')), answers: { check: held } }, 'WF10', async (p) => {
    assert(reads(p, 'check').length === 1, `WF10: the check of the concept word runs and is held; check reads ${reads(p, 'check').length}`);
    const wrong = pageWrong(p.env.tree, { tier: 'TL4', concept: 'note', x128: true, rows: tier1(T('note: shopping'), T('Milk and eggs.')) });
    assert(wrong.length === 0, `WF10: while the check is held, ${wrong.join('; ')} (story, Designed states: "With no JSON Schema for the concept seen from, the tier line reads TL4 at once and waits for no mark")`);
    held.release(null);
    await calm(p);
    assert(tierWrong(p.env.tree, 'TL4', 'note').length === 0, 'WF10: and TL4 stays once the marks arrive');
  });
  await onWord({ at: nodePath(key('grocery-list')) }, 'WF10', async (p) => {
    const wrong = pageWrong(p.env.tree, { tier: 'TL4', concept: 'note', x128: true, rows: tier1(T('grocery list'), NS) });
    assert(wrong.length === 0, `WF10 (grocery list): ${wrong.join('; ')} (story, A concept with no JSON Schema)`);
    const vn = wordCard(p.env.tree, w.X130[0]);
    assert(vn && blocks(vn, w.X133).length === 1 && reads(p, 'check').length === 0 && reads(p, 'fields').length === 1, `WF10: "${w.X130[0]}" holds "${w.X133}" (X133), as story 5 built, no check read is sent, and the fields read is; reads ${show(readCounts(p))}`);
  });
});

// ── WF11 and WF12: the designed states ───────────────────────────────────────────────────────────────────────────

test('WF11: while the mark of the concept seen from has not arrived, the tier line reads TL6 and the card shows "Name" and "Description" over three still skeleton rows, with no TL3 and no X128; the tier line keeps its node from TL6 to TL1; when the check fails, the tier line reads TL7, the card stays on Name and Description with X128, and "Validation nodes" holds X36 with "Try again", which repeats the check alone; then the tier line and the rows follow the marks', async () => {
  const w = W();
  const rover = nodePath(key('rover'), CPT.dog.tapestryKey);
  const three = [fieldRow('slug', T('rover')), fieldRow('breed', T('goldenRetriever')), fieldRow('name', T('Rover'))];
  const held = hold();
  await onWord({ at: rover, answers: { check: held } }, 'WF11 (TL6)', async (p) => {
    const tree = p.env.tree;
    const wrong = pageWrong(tree, { tier: 'TL6', concept: null, x128: false, rows: tier1(T('Rover'), NS), skeletons: 3 });
    assert(wrong.length === 0, `WF11: while the mark reads, ${wrong.join('; ')} (story, Designed states: TL6, Name and Description over still skeleton rows, R3-PhysicsOutside)`);
    assert(!hasTextAnywhere(tree, tierWords('TL3')), `WF11: a mark that has not arrived never gives TL3 (B34; ${ADR} Decision 4)`);
    held.release(null);
    await calm(p);
    const after = pageWrong(p.env.tree, { tier: 'TL1', concept: 'dog', x128: false, rows: three });
    assert(after.length === 0, `WF11: once the mark arrives, ${after.join('; ')}`);
    const shown = p.tiers.filter((s) => show(s.title) === show(['Rover']));
    const paths = [...new Set(shown.map((s) => (s.lines.length === 1 ? s.lines[0].path : `${s.lines.length} tier lines`)))];
    const said = shown.map((s) => (s.lines[0] ? s.lines[0].words : null));
    assert(shown.length > 1 && paths.length === 1 && said[0] === tierWords('TL6') && said[said.length - 1] === tierWords('TL1', 'dog'), `WF11: the tier line stands from the word's first render, one region in one place from TL6 to TL1, so a screen reader hears the change (${ADR} Decision 6; plan: "React keeps its node from TL6 to the tier"); places ${show(paths)}, words ${show([...new Set(said)])}`);
  });
  await onWord({ at: rover, answers: { check: [R500, null] } }, 'WF11 (TL7)', async (p) => {
    const tree = p.env.tree;
    const wrong = pageWrong(tree, { tier: 'TL7', concept: null, x128: true, rows: tier1(T('Rover'), NS) });
    assert(wrong.length === 0, `WF11: when the check fails, ${wrong.join('; ')} (story, Designed states: TL7, the card stays on Name and Description with X128)`);
    const vn = wordCard(tree, w.X130[0]);
    const f = vn ? failure(vn, w.X36) : { alert: null };
    assert(f.alert && f.retry, `WF11: "${w.X130[0]}" holds "${w.X36}" (X36) with "${w.X33[0]}", as story 5 built`);
    const before = readCounts(p);
    await press(p, f.retry, `"${w.X33[0]}"`);
    const now = readCounts(p);
    assert(now.check === before.check + 1 && now.page === before.page && now.concepts === before.concepts && now.fields === before.fields && now.fields === 1, `WF11: "Try again" repeats the check alone; reads before ${show(before)}, after ${show(now)}`);
    const after = pageWrong(p.env.tree, { tier: 'TL1', concept: 'dog', x128: false, rows: three });
    assert(after.length === 0, `WF11: when the marks arrive, the tier line and the card follow them (story, Designed states): ${after.join('; ')}`);
  });
  // Added at Review round 1 (non-blocking 1): the story's Deviation "X129 waits for the tier".
  const heldRecord = hold();
  await onWord({ at: nodePath(key('superset-record'), CPT.relationship.tapestryKey), answers: { check: heldRecord } }, 'WF11 (TL6, no section)', async (p) => {
    const wrong = pageWrong(p.env.tree, { tier: 'TL6', concept: null, x128: false, rows: tier1(T(RECORD), NS), skeletons: 3 });
    assert(wrong.length === 0, `WF11: while the mark reads on the record, which holds no section relationship, ${wrong.join('; ')} (story, Deviations: "X129 waits for the tier")`);
    heldRecord.release(null);
    await calm(p);
    const after = pageWrong(p.env.tree, { tier: 'TL2', concept: 'relationship', x128: true, rows: tier1(T(RECORD), NS), x129: ['relationship', 'relationship'] });
    assert(after.length === 0, `WF11: once the mark arrives, X129 shows under the rows: ${after.join('; ')} (story, A missing section)`);
  });
});

test('WF12: while the fields read runs, the card holds its title, then its status region reading "Reading this word\'s fields…" (X85) a render after it stood empty, over three still skeleton rows, while the tier line already follows the mark; the region stays mounted, empty, once the read lands and when it fails; a failed read shows "The Explorer could not read this word\'s fields." (X43) with "Try again", which repeats that read alone, and the tier line still follows the mark; a 401 or a 403 from it goes to the gate', async () => {
  const w = W();
  const rover = nodePath(key('rover'), CPT.dog.tapestryKey);
  const three = [fieldRow('slug', T('rover')), fieldRow('breed', T('goldenRetriever')), fieldRow('name', T('Rover'))];
  const caption = plain(fill(w.X85[3], { name: w.wordFields }));
  const held = hold();
  await onWord({ at: rover, answers: { fields: held } }, 'WF12 (reading)', async (p) => {
    const tree = p.env.tree;
    const tl = tierWrong(tree, 'TL1', 'dog');
    assert(tl.length === 0, `WF12: while the fields read runs, the tier line already follows the mark (${ADR} Decision 6, the table: the tier line reads the page read's rows and the check read's marks): ${tl.join('; ')}`);
    assert(reads(p, 'fields').length === 1, `WF12: the fields read runs and is held; fields reads ${reads(p, 'fields').length}`);
    const wrong = [...cardWrong(tree, [], { region: caption, skeletons: 3 }), ...x128Wrong(tree, false)];
    assert(wrong.length === 0, `WF12: while the fields read runs, ${wrong.join('; ')} (${ADR} Decision 6: "the title, then the status region with \\"Reading this word's fields…\\", then three still skeleton rows")`);
    assert(heldBack(p, caption), `WF12: the caption "${caption}" arrives in the card's status region a render after the region stood empty, so a screen reader hears it (B34; design guide, Skeleton with its caption); the regions read ${show(p.statuses.slice(-4))}`);
    held.release(null);
    await calm(p);
    const after = pageWrong(p.env.tree, { tier: 'TL1', concept: 'dog', x128: false, rows: three });
    assert(after.length === 0, `WF12: once the read lands, the rows show and the region stays, empty: ${after.join('; ')}`);
  });
  const again = hold();
  await onWord({ at: rover, answers: { fields: [R500, again] } }, 'WF12 (failed)', async (p) => {
    const sentence = fill(w.X43, { name: w.wordFields });
    const card = fieldsCard(p.env.tree);
    const f = card ? failure(card, sentence) : { alert: null };
    assert(f.alert && f.retry, `WF12: the card "${w.L1}" shows "${sentence}" (X43, FILLS.wordFields) with "${w.X33[0]}" (story, Open questions: the Product Owner's words; ${ADR} Decision 6)`);
    const keep = [...tierWrong(p.env.tree, 'TL1', 'dog'), ...cardWrong(p.env.tree, [])];
    assert(keep.length === 0, `WF12: the tier line still follows the mark, and the failed card keeps its region: ${keep.join('; ')}`);
    const before = readCounts(p);
    const from = p.statuses.length;
    await press(p, f.retry, `"${w.X33[0]}"`);
    const r = regionWrong(cardRegion(fieldsCard(p.env.tree), w.L1), caption);
    assert(!r && heldBack(p, caption, from), `WF12: after Try again, the card's region right after its title takes the caption "${caption}" a render after it stood empty; ${r || `the regions read ${show(p.statuses.slice(from - 1))}`}`);
    again.release(null);
    await calm(p);
    const now = readCounts(p);
    assert(now.fields === before.fields + 1 && now.page === before.page && now.check === before.check && now.concepts === before.concepts, `WF12: "Try again" repeats the fields read alone; reads before ${show(before)}, after ${show(now)}`);
    const after = pageWrong(p.env.tree, { tier: 'TL1', concept: 'dog', x128: false, rows: three });
    assert(after.length === 0, `WF12: then the rows show: ${after.join('; ')}`);
  });
  // Added at Review round 1 (non-blocking 1): the story's Deviation "X128 waits for the fields read", at Tier 1.
  const roverWord = nodePath(key('rover'), CPT.word.tapestryKey);
  const heldT1 = hold();
  await onWord({ at: roverWord, answers: { fields: heldT1 } }, 'WF12 (Tier 1, reading)', async (p) => {
    const wrong = [...tierWrong(p.env.tree, 'TL2', 'word'), ...cardWrong(p.env.tree, [], { region: caption, skeletons: 3 }), ...x128Wrong(p.env.tree, false)];
    assert(wrong.length === 0, `WF12: at Tier 1, while the fields read runs, ${wrong.join('; ')} (story, Deviations: "X128 waits for the fields read")`);
    heldT1.release(null);
    await calm(p);
    const after = pageWrong(p.env.tree, { tier: 'TL2', concept: 'word', x128: true, rows: tier1(T('dog: Rover'), NS) });
    assert(after.length === 0, `WF12: at Tier 1, once the read lands, X128 stands under the card: ${after.join('; ')}`);
  });
  await onWord({ at: roverWord, answers: { fields: R500 } }, 'WF12 (Tier 1, failed)', async (p) => {
    const wrong = [...tierWrong(p.env.tree, 'TL2', 'word'), ...x128Wrong(p.env.tree, false)];
    assert(wrong.length === 0, `WF12: at Tier 1, when the fields read fails, ${wrong.join('; ')} (story, Deviations: "X128 waits for the fields read")`);
  });
  for (const [answer, status] of [[R401, 401], [R403, 403]]) {
    await onWord({ at: rover, answers: { fields: answer } }, `WF12 (${status})`, async (p) => {
      assert(reads(p, 'fields').length >= 1, `WF12: the fields read ran; fields reads ${reads(p, 'fields').length}`);
      assert(p.status.includes(status), `WF12: a ${status} from the fields read goes to the gate: onReadStatus(${status}) (${ADR} Decision 1: "owner-and-admins"; ADR tapestry-explorer-read/0003 Decision 6); got ${show(p.status)}`);
    });
  }
});

// ── WF13 and WF14: no Tier 3, and no hint ────────────────────────────────────────────────────────────────────────

const EVERY_TIER = [
  [nodePath(key('rover'), CPT.dog.tapestryKey), 'TL1', 'dog'],
  [nodePath(key('rover'), CPT.word.tapestryKey), 'TL2', 'word'],
  [nodePath(key('kennel-club'), CPT.word.tapestryKey), 'TL3', 'word'],
  [nodePath(key('grocery-list')), 'TL4', 'note'],
  [nodePath(CPT.dog.tapestryKey, CPT.conceptHeader.tapestryKey), 'TL1', 'concept header'],
];

test('WF13: no page opens at "Tier 3, custom": no page shows TL8, TL9, "Show Tier 2" or "Show Tier 3", whichever tier its word stands at, and while the mark reads', async () => {
  const w = W();
  const tier3 = plain(w.TL8[0]).split('{')[0].trim();
  const buttons = [w.TL8[1], w.TL9[0]];
  const pages = [...EVERY_TIER.map(([at, id, c]) => ({ at, id, c, answers: {} })), { at: EVERY_TIER[0][0], id: 'TL6', c: null, answers: { check: hold() } }];
  for (const o of pages) {
    await onWord({ at: o.at, answers: o.answers }, 'WF13', async (p) => {
      const tl = tierWrong(p.env.tree, o.id, o.c);
      assert(tl.length === 0, `WF13 (${o.at}): the tier line stands, reading ${o.id}: ${tl.join('; ')}`);
      const all2 = flat(vtext(p.env.tree));
      const shown = [tier3, ...buttons].filter((s) => all2.includes(s));
      const named = buttons.filter((s) => buttonNamed(p.env.tree, s));
      assert(shown.length === 0 && named.length === 0, `WF13 (${o.at}): no "${tier3}", no "${buttons.join('" and no "')}" (story, No Tier 3; words file §4.4: "no page of the first version shows TL8, TL9 or the buttons"); got ${show([...shown, ...named])}`);
    });
  }
});

test('WF14: the tier name carries no hint: on every kind of word\'s page the tier line stands as a row of its own, holds no button, link, title or focus stop, its tier name is plain text, and its concept alone is semibold', async () => {
  for (const [at, id, c] of EVERY_TIER) {
    await onWord({ at }, 'WF14', async (p) => {
      const wrong = tierWrong(p.env.tree, id, c);
      assert(wrong.length === 0, `WF14 (${at}): ${wrong.join('; ')} (story, The tier line: "The tier name is plain text and carries no hint (D58)")`);
      const tl = tierLineOf(p.env.tree);
      const name = tierWords(id, c).split(' · ')[0];
      const wrapped = visibleAll(tl, (x) => x !== tl && flat(vtext(x)) === name && (isSemibold(x) || isMono(x) || x.type === 'abbr' || x.type === 'dfn'));
      assert(wrapped.length === 0, `WF14 (${at}): the tier name "${name}" stands as plain text, in no semibold, mono, abbr or dfn of its own`);
    });
  }
});

// ── WF15: the stylesheet ─────────────────────────────────────────────────────────────────────────────────────────

/** explorer.css as rules: { selector, media, decls }, where media is the @media prelude around the rule or null. */
function cssRules(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  (function walk(s, media) {
    let i = 0;
    while (i < s.length) {
      const open = s.indexOf('{', i);
      if (open < 0) break;
      const prelude = s.slice(i, open).split(';').pop().trim();
      let depth = 1;
      let j = open + 1;
      while (j < s.length && depth) { if (s[j] === '{') depth++; else if (s[j] === '}') depth--; j++; }
      const body = s.slice(open + 1, j - 1);
      if (prelude.startsWith('@media')) walk(body, prelude);
      else if (!prelude.startsWith('@')) {
        const decls = body.split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const k = d.indexOf(':'); return [d.slice(0, k).trim().toLowerCase(), d.slice(k + 1).trim()]; });
        out.push({ selector: prelude, media, decls });
      }
      i = j;
    }
  })(src, null);
  return out;
}
const COLOUR_PROPS = /^(color|background(-color|-image)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|outline(-color)?|box-shadow|text-shadow|fill|stroke|text-decoration(-color)?|caret-color|column-rule(-color)?|accent-color)$/;
const NAMED = ['black', 'white', 'gray', 'grey', 'silver', 'red', 'maroon', 'orange', 'yellow', 'olive', 'lime', 'green', 'teal', 'aqua', 'cyan', 'blue', 'navy', 'purple', 'fuchsia', 'magenta', 'pink', 'brown', 'gold', 'beige', 'ivory', 'tan', 'khaki', 'coral', 'salmon', 'crimson', 'indigo', 'violet', 'lightgray', 'lightgrey', 'darkgray', 'darkgrey', 'whitesmoke', 'gainsboro'];
/** A declaration's literal colour, or null: a value may name a token, var(--…), or a colour function of one token. */
function literalColour(value) {
  const rest = String(value)
    .replace(/\b(hsla?|rgba?)\(\s*var\(--[\w-]+\)\s*(\/\s*[\d.]+%?)?\s*\)/gi, ' ')
    .replace(/var\(--[\w-]+\)/g, ' ');
  const hit = rest.match(/#[0-9a-f]{3,8}\b/i) || rest.match(/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i)
    || rest.match(new RegExp(`(^|[\\s,(])(${NAMED.join('|')})(?=$|[\\s,)])`, 'i'));
  return hit ? hit[0].trim() : null;
}

test('WF15: explorer.css: under 1024 px a rule inside @media (max-width: 1023px) stacks the field list\'s label over its value; every rule that names explorer-tier-line, explorer-fields, explorer-field-list or explorer-not-set colours by var(--…) tokens alone, so Light and Dark both hold; "Not set" is --text-muted; the card is no wider than --container-prose', async () => {
  assert(fs.existsSync(CSS), 'WF15: ui/src/pages/explorer/explorer.css exists');
  const rules = cssRules(fs.readFileSync(CSS, 'utf8'));
  const narrow = rules.filter((r) => r.media && /max-width:\s*1023px/.test(r.media) && /explorer-field-list/.test(r.selector));
  assert(narrow.length > 0, `WF15: a rule inside @media (max-width: 1023px) names explorer-field-list, so in a narrow window each field's name stands above its value (story, Tier 2; R3-NarrowRover; ${ADR} Decision 6: "Under 1024 px ... each row stacks"); got none`);
  const stacks = narrow.some((r) => r.decls.some(([k, v]) => (k === 'display' && /^(block|grid)\b/.test(v)) || (k === 'flex-direction' && /^column\b/.test(v))));
  assert(stacks, `WF15: that rule stacks the label over the value (display: block or grid, or flex-direction: column); got ${show(narrow.map((r) => [r.selector, r.decls]))}`);
  const named = rules.filter((r) => /explorer-(tier-line|fields|field-list|not-set)\b/.test(r.selector));
  const literal = named.flatMap((r) => r.decls.filter(([k, v]) => COLOUR_PROPS.test(k) && literalColour(v)).map(([k, v]) => `${r.selector} { ${k}: ${v} }`));
  assert(literal.length === 0, `WF15: the new rules colour by tokens alone, so Light and Dark both hold (story, Designed states: "in Light and in Dark"; ${ADR} Implementation notes: "from the tokens in explorer-tokens.css"); literal colours: ${show(literal)}`);
  const muted = rules.some((r) => /explorer-not-set\b/.test(r.selector) && r.decls.some(([k, v]) => k === 'color' && /^var\(--text-muted\)$/.test(v)));
  assert(muted, `WF15: a rule naming explorer-not-set sets color: var(--text-muted) ("Not set" is --text-muted: ${ADR} Decision 6; design guide, Field list)`);
  const prose = rules.some((r) => /explorer-fields\b/.test(r.selector) && !r.media && r.decls.some(([k, v]) => k === 'max-width' && /^var\(--container-prose\)$/.test(v)));
  assert(prose, `WF15: a rule naming explorer-fields sets max-width: var(--container-prose) (${ADR} Decision 6: "no wider than --container-prose"; design guide, Field list)`);
});

// ── WF16: the fields read and the files ──────────────────────────────────────────────────────────────────────────

test('WF16: WordFields.jsx exists, names the fields read and reads through readAll.js, and spells no Explorer address; the fields read is a GET to list-node-fields whose query is node, then pov=everyone, and nothing else, sent once for a word; a node no concept reaches, a key that names nothing, a key that is no tapestryKey and a failed page read send none and show no tier line and no card "Fields"', async () => {
  const w = W();
  assert(fs.existsSync(WORD_FIELDS), `WF16: ui/src/pages/explorer/ holds no WordFields.jsx (${ADR} Decision 6: "A new component, ui/src/pages/explorer/WordFields.jsx, holds the tier line, the fields card and X128"; Implementation notes, Page)`);
  const src = fs.readFileSync(WORD_FIELDS, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const wrong = [];
  if (!src.includes(FIELDS_READ)) wrong.push(`WordFields.jsx names its read, ${FIELDS_READ} (${ADR} Decision 6: "It starts its own read")`);
  if (!/from\s*'\.\/readAll(\.js)?'/.test(src)) wrong.push(`WordFields.jsx reads through './readAll' (ADR tapestry-explorer-read/0003 Decision 6; story 5's useReadOne)`);
  if (/['"`]\/explorer\//.test(src)) wrong.push('WordFields.jsx spells an Explorer address, which explorerAddress.js holds');
  assert(wrong.length === 0, `WF16: ${wrong.join('; ')}`);
  await onWord({ at: nodePath(key('rover'), CPT.dog.tapestryKey) }, 'WF16', async (p) => {
    const rs = reads(p, 'fields');
    assert(rs.length === 1, `WF16: one fields read for a word; got ${rs.length}`);
    const got = [...rs[0].query.entries()];
    assert(rs[0].path === FIELDS_READ && rs[0].method === 'GET' && show(got) === show([['node', key('rover')], ['pov', 'everyone']]), `WF16: a GET to ${FIELDS_READ} whose query reads node=${key('rover')}, then pov=everyone, and nothing else (${ADR} Decisions 1 and 6; D2, D57); got ${rs[0].method} ${rs[0].path} ${show(got)}`);
  });
  const none = [
    [{ at: nodePath(key('tag-node')) }, 'a node no concept reaches', (t) => show(h1s(t)) === show(['a tag node']), false],
    [{ at: nodePath(key('missing')) }, 'a key that names no node', (t) => show(h1s(t)) === show([w.X49]), true],
    [{ at: nodePath('dog') }, 'a key that is no tapestryKey', (t) => show(h1s(t)) === show([w.X49]), true],
    [{ at: nodePath(key('rover'), CPT.dog.tapestryKey), answers: { page: R500 } }, 'a failed page read', (t) => !!failure(t, fill(w.X43, { name: 'this word' })).alert, true],
  ];
  for (const [o, what, shown, forbidFieldsCard] of none) {
    await onWord(o, 'WF16', async (p) => {
      assert(reads(p, 'page').length >= 1 && shown(p.env.tree), `WF16 (${what}): the page read ran and the page shows its state`);
      assert(reads(p, 'fields').length === 0, `WF16 (${what}): no fields read; got ${reads(p, 'fields').length}`);
      assert(all(p.env.tree, isTierLine).length === 0 && !flat(vtext(p.env.tree)).includes(w.X128) && (!forbidFieldsCard || !fieldsCard(p.env.tree)),
        `WF16 (${what}): no tier line, no X128${forbidFieldsCard ? `, and no card "${w.L1}"` : ''}`);
    });
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #6: one word's fields at its tier, rendered in Node${NL}`);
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
