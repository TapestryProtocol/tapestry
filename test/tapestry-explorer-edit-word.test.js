'use strict';
/**
 * tapestry-explorer-change #20: edit a word's fields on its page, rendered in Node from the outside. Who sees "Edit
 * {name}'s fields" (CH3) and the sentence in its place (CH250, CH337), the form in place (CH15, CH16, CH17, CH26 to CH28),
 * a value from another concept (CH255 to CH257, the chooser's CH30 and CH31), what a save sends, saving (CH32), saved and
 * shown at once with no reload (CH33, CH34, CH37, CH64), the line when the stored JSON could not be built (CH258), fields
 * that need a change and "Save anyway" (CH43 to CH46), the refusals (CH47, CH49, CH51 to CH54, CH254), another author's
 * word and firmware's (CH21, CH22, CH252, CH338), "Seen from", and the looks.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/20-edit-a-word.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0020-edit-a-word.md (Decisions 4 to 10)
 * Plan:  engineering-team/stories/tapestry-explorer-change/20-edit-a-word.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-delete-node.test.js's (the stand-in router keeping a navigation's
 * state, the design system's Button and Card, the window, the tree readers and the recorded focus), copied as each page
 * suite copies it, with two additions in the stand-in for ExplorerPage: a TrailContext whose `here` records each report,
 * so the trail's name is read (ADR 0020 Decision 7), and, when a test asks, the Explorer's PanelsProvider with a probe
 * that reads usePanels(), so the list panel's `renames` is read. A third (story firmware-safety-switch #3): when a test
 * passes `safety`, FirmwareSafetyContext.Provider round the outlet.
 *
 * The fake graph keeps two copies of each word, as the instance does: the graph's (its json tag, what describe-section
 * and update-node read and write) and the stored Tapestry JSON (what list-node-fields and check-node read). update-node
 * applies a change to the graph's copy and then, as its afterCommit does, brings the stored copy in line, unless the test
 * says the refresh kept or failed (cacheOutOfDate true). fetch answers, by kind:
 *   - 'word'          GET  list-validation-nodes   the word's head: its node (the graph's name), concepts, JSON Schema
 *                                                  nodes and place
 *   - 'check'         GET  check-node              passes, unless the stored dog section's weight is not a number
 *   - 'nodeConcepts'  GET  list-node-concepts      its concepts
 *   - 'fields'        GET  list-node-fields        the stored copy's sections, the JSON Schema's fields
 *   - 'links'         GET  list-node-links         the names of the keys the stored sections link to
 *   - 'section'       GET  describe-section        the graph's copy: whose, keptIn, fields, rename, section
 *   - 'describe'      GET  describe-concept        dog's (or pet's) properties and JSON Schema
 *   - 'moves'         GET  list-element-moves      each concept's superset row, with nowhere to go (move-an-element's read)
 *   - 'choices'       GET  list-elements (breed)   breed's elements: Beagle, Collie, golden retriever
 *   - 'lookup'        GET  lookup-nodes            the names of the keys asked
 *   - 'conceptRow'    GET  list-concepts?concept   one concept's row (the chooser's concept name)
 *   - 'dry'           POST delete-node, dryRun     refused, so story 7's control stays away
 *   - 'update'        POST update-node             updated or unchanged as the fake applies it, or any answer a test gives
 *   - 'edits'         GET  /api/tapestry/lifecycle/firmware-edits?node=…   nothing listed ({ count: 0, … }); the read
 *                                                  story firmware-safety-switch #4's word page sends for the owner on a
 *                                                  word of its own; no case asserts on it, it keeps the page served
 *
 * The words, every one read at run time from product-team/guides/tapestry-explorer-design-words.md:
 *   Rover   (tk-rover)  the instance's own, an element of dog, as EditWord.dc.html draws him: slug rover, name Rover, a
 *                       description, breed golden retriever (a link by key to an element of breed), birthday 2021-04-02,
 *                       weight 31.5, goodBoy Yes, toys a list (read-only)
 *   Rex     (tk-rex)    another author's (9a410c3d…), the owner's dog section kept beside it; its breed plain text (X142)
 *   Ace     (tk-ace)    another author's, its dog section the letter's alone (CH250)
 *   Fido    (tk-fido)   firmware's own, its dog section firmware's file's alone (CH337)
 *   Bella   (tk-bella)  firmware's own, the owner's dog section kept beside it (CH252, CH338)
 *   Pal     (tk-pal)    a person node with the owner's dog section beside (no control: owner decision 4)
 *   Spot    (tk-spot)   the instance's own, with no dog section (X129 stays, no control)
 *   Max     (tk-max)    the instance's own, an element of dog and of pet ("Seen from")
 *
 * Tests marked [story 15] read the panel's sentence through ChangeFailure's `sentence`, which story 15 ("Make a
 * concept", branch A12.6-make-a-concept, not yet on staging) adds; ADR 0020 Decision 8 says story 20 adds it with 15's
 * name and shape if 15 has not landed.
 *
 *   EP1  the owner and an admin see CH3 at the right end of the Fields card's head once describe-section answers fields
 *        yes, and not while it is out; one read, a GET of { node, concept } for the concept seen from
 *   EP2  any other reader: no control, not a disabled one, and no describe-section read
 *   EP3  in CH3's place: CH250 on another author's section the letter holds, CH337 followed by CH330 on firmware's, the
 *        key and the concept key in mono; nothing on a person node, a word with no section (X129 stays) or a failed read
 *   EP4  the form, in place: the title CH15 in the h4 look, the card's own table, one row per field in the ADR's order,
 *        each field name in mono, "required" (CH16) under name and weight, the slug and CH17, a text area, a date with
 *        CH28, a decimal number, Yes and No, a list read-only, each input holding the graph's value; focus on the first
 *        input; CH26 and CH27; no modal, no navigation; none of story 15's four classes
 *   EP5  a value from another concept: the button named by the field name, CH255 and its value; X145 while the names
 *        read; the chooser (CH30, CH31) over breed's elements; choosing; "Clear breed" (CH256) and CH257; no "tapestry:"
 *        and no raw key shown
 *   EP6  what a save sends: only what changed, as JSON to update-node; an emptied input sends null; nothing changed sends
 *        fields {} and gets CH37 with Close alone
 *   EP7  saving: CH32 on the filled button, every control disabled
 *   EP8  saved, shown at once: the form closes, focus on CH3, the toast CH33 with CH34 and CH64; the card shows the saved
 *        values, the chosen element's name as a link and "Not set"; no reading state and no navigation while the page
 *        reads again; the mark judges the saved JSON
 *   EP9  a rename: the slug row follows; the title, the trail and the list panel show the new name; the address stays
 *   EP10 CH258 when the stored copy could not be built: both its forms, between the card's head and its table, named by
 *        CH3's aria-describedby; the card reads the stored copy; a later save that builds it takes the line away
 *   EP11 [story 15] fields that need a change: CH43, CH44's edit form (and its one-field form), CH46; each line under its
 *        input with aria-invalid and aria-describedby; focus on the first; "Save anyway" resends with tolerate, then
 *        CH33 and the word's Fails mark
 *   EP12 bad-name: CH254 under the Name input, aria-invalid and aria-describedby, focus on it, no panel
 *   EP13 [story 15] name-in-use: "{name} keeps its name" and CH49, the concept named from the refusal's concepts
 *   EP14 [story 15] the other refusals: CH51, CH47, CH52 with "Try again" (which resends), CH54 with CH53 opening the code
 *        alone; everything typed stays; no operation's words
 *   EP15 another author's word and firmware's: CH21 or CH252 under the title, the name plain with CH22, or with CH338
 *        followed by CH330, X142's plain text on the button, focus on the first input, no name sent
 *   EP16 Cancel throws the changes away and focus returns to CH3; Esc leaves the form open; Enter in a one-line input saves
 *   EP17 "Seen from" changed with the form open closes it, asking nothing and sending nothing; the read is sent again for
 *        the new concept
 *   EP18 the files: explorer.css's edit block, built to EditWord.dc.html's CSS (lines cited), tokens only, no motion,
 *        the narrow rule at max-width 1023px, none of story 15's four classes; ChangeForm's layout, FieldControl,
 *        EditWordFields.jsx, ChangeFailure's onSaveAnyway, PanelsContext's renamed, useReadOne's again
 *
 * Story firmware-safety-switch #3 (ADR firmware-safety-switch/0003; plan
 * engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md) re-aims EP3 and
 * EP15 and adds three cases. A case that passes `safety` renders the outlet inside FirmwareSafetyContext.Provider with
 * { ...DEFAULT_SAFETY, ...safety }, loading FirmwareSafetyContext.jsx only then, and setSafety(p, values) renders it
 * again with those values on top. A case with no safety value runs as before, under the context's default (locked).
 * "Unlocked" is { locked: false, on: false, role: 'owner' }. offGraph() answers describe-section as the server does
 * with safety off: Fido's and Bella's fields and rename say yes, and whose stays 'firmware', a fact (ADR
 * firmware-safety-switch/0002 § 4). "Followed by" is the plan's: after a lock sentence, in LockLine's root
 * (.explorer-lock-line), CH340 only where a case says so, then CH330 as a button for the owner. recheck is a spy that
 * counts its calls.
 *   EP3  (re-aimed) Fido: CH337 in the retired sentence's place, followed by CH330
 *   EP15 (re-aimed) Bella: CH338 under the plain name in the retired line's place, followed by CH330; CH252 stays
 *   ES1  one of firmware's elements, unlocked, describe-section answering whose firmware, rename yes, fields yes: CH3 and
 *        no CH337 on the card; the edit has no CH252, no CH338 and no CH337, and the name is an input (Bella and Fido)
 *   ES2  an edit of Fido opened unlocked stays open, with what was typed, when safety comes on (version 1); its save,
 *        refused firmware-node, reads CH339's first form followed by CH330, with no CH340, and recheck is not called;
 *        the same refusal on a save sent while unlocked reads CH339, then CH340, then CH330, and recheck is called once
 *   ES3  a change of firmware safety (version 1) sends describe-section again, and the card follows its answer; a new
 *        value with the same version sends nothing
 *   ES4  (review round 1, finding 2) an edit of Bella opened while locked follows safety going off (version 1): no CH252,
 *        no CH338 and no CH330, the name becomes an input holding Bella, what was typed stays, and no focus moves;
 *        back on (version 2), the name stays an input holding what was typed into it. Decision 54 keeps the answer the
 *        edit holds only where the live one would close something
 *
 * EXPECTED at Test Design: every test fails at the first missing piece: EP1, EP3 to EP17 at "Edit Rover's fields" (CH3)
 * not on the page, or the line CH250 not there; EP2 passes today where it asks for nothing (no control is shown, and no
 * describe-section read is sent) and holds the rule once a page sends the read; EP18 at the first missing CSS rule.
 *
 * EXPECTED NOW (pre-implementation, story firmware-safety-switch #3): EP3, EP15 and ES1 to ES3 fail at
 * "FirmwareSafetyContext.jsx does not exist", since each passes a safety value. Once it exists: EP3 fails at Fido's
 * lock line, as the card still reads the retired sentence; EP15 at Bella's lock line under the name, for the same
 * reason; ES1 at CH252, still under the title with safety off; ES2 at the refusal's panel, which still reads CH54 with
 * no lock line and no recheck; ES3 at describe-section, not read again when version rises. ES2's first half (the form
 * stays open) and ES3's guard (a value that keeps its version reads nothing) pass today. EP1, EP2, EP4 to EP14 and EP16
 * to EP18 pass: they pass no safety value.
 *
 * EXPECTED NOW (review round 1, before its fix): ES4 fails at CH252, still under the title once safety goes off, since
 * the edit keeps the answer it opened with.
 *
 * Story firmware-safety-switch #4, the load-bearing edit card
 * (engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md; ADR firmware-safety-switch/0004
 * § 2a; plan 4-load-bearing-confirm-and-restore.test-plan.md, "Existing suites: new cases and re-aims"). The fake gains
 * the concept relationship type (tk-reltype, section key relationshipType: slug, name, description, alias, category)
 * and one of firmware's relationship types, "is a superset of" (tk-superset-of; slug is-a-superset-of, which follows
 * its name; alias IS_A_SUPERSET_OF), locked as Fido is and unlocked by offGraph(). A case gives update-node's
 * load-bearing refusal as lbRefusal(fields): 409, input acceptBreaking, loadBearing relationship-type, and `fields`. The
 * fake also serves GET /api/tapestry/lifecycle/firmware-edits ('edits', nothing listed), the read story 4's word page
 * sends for the owner (ADR 0004 Amendment 1, item 2), so this suite's pages stay served once it does. A body is
 * compared with its keys sorted (canon). Each case runs on "is a superset of" with safety off. It adds:
 *   EWL1 a save changing the alias, refused load-bearing with fields ['alias']: no toast and no failure panel; the card
 *        (.explorer-load-bearing-edit, no role="alert") in the form, before its fields; its title CH345 with alias,
 *        tabIndex -1 and focused; CH345's alias sentence with the old and new alias in mono; the filled CH346, then
 *        CH347; no red; the form keeps what was typed
 *   EWL2 CH346 sends the last body with acceptBreaking: true, its other fields with it; updated shows CH33's toast
 *   EWL3 CH347 sends nothing and closes the card; what was typed stays; focus goes to the alias input; the next Save
 *        sends again without acceptBreaking. Esc on the card does the same (review round 1, finding 11)
 *   EWL4 a rename with a new alias, refused for ['slug', 'alias']: CH354's title with "slug and alias", CH345's slug
 *        sentence then its alias sentence, CH354's button, then CH347
 *   EWL5 after CH346: a lock refusal (firmware-node) shows story 3's lock panel under CH43; a 500 the usual panel with
 *        CH52; name-in-use CH49; and no card shows again
 *   EWL6 a refusal other than load-bearing shows the usual panel; a description change saves with no card and no
 *        acceptBreaking
 *   EWL7 (review round 1, finding 1) typing a new alias with the card up closes the card and sends nothing; the next
 *        Save sends what the form holds, the new alias with the description, with no acceptBreaking; refused again,
 *        the card asks again, naming the new alias, and its CH346 sends that body with acceptBreaking: true
 *
 * EXPECTED NOW (story 4, pre-implementation): EWL1 to EWL5 fail at the card, since the refusal shows today's panel
 * (CH43 over CH54). EWL6 passes now, as a guard.
 * EXPECTED NOW (review round 1, before its fixes): EWL7 fails at "typing ... closes the card", since typing leaves the
 * card up. EWL3's Esc half passes now: it pins the card's existing Esc (finding 11).
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const TOAST_CONTEXT = path.join(EXPLORER, 'ToastContext.jsx');
const TRAIL = path.join(EXPLORER, 'useTrail.js');
const PANELS = path.join(EXPLORER, 'PanelsContext.jsx');
const CSS = path.join(EXPLORER, 'explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-change/0020';
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const ADR_SAFETY = 'ADR firmware-safety-switch/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const OTHER = `9a410c3d${'e'.repeat(56)}`;
const FIRMWARE = 'dd'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const nodePath = (k) => `/explorer/node/${k}`;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
/** A body as JSON with its keys sorted (story firmware-safety-switch #4), so a check of what a page sends pins its keys
 *  and values, not the order the page builds it in. */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));

// The operation's own words: no page may show them (design guide, "A refusal").
const SECRET = 'Rover per design D4: run graph update-node with tolerate';

// ── the words file, read at run time ─────────────────────────────────────────────────────────────────────────────

let rowsCache = null;
function wordsFile() {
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
function words(id, column = 'Exact text') {
  const r = wordsFile().get(id);
  assert(r, `the words file has no row with the id ${id}`);
  const q = (String(r.cells[column]).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return q;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const one = (id) => words(id)[0];
  wCache = {
    CH3: one('CH3'), CH15: words('CH15'), CH16: words('CH16'), CH17: words('CH17'), CH21: one('CH21'), CH22: one('CH22'),
    CH26: words('CH26'), CH27: one('CH27'), CH28: one('CH28'), CH30: one('CH30'), CH31: one('CH31'), CH32: words('CH32'),
    CH33: one('CH33'), CH34: one('CH34'), CH37: one('CH37'), CH43: one('CH43'), CH44: words('CH44'),
    CH44oneEdit: words('CH44', 'Fill slots')[0], CH45: one('CH45'), CH46: one('CH46'), CH47: one('CH47'), CH49: words('CH49'),
    CH51: one('CH51'), CH52: one('CH52'), CH53: words('CH53'), CH54: one('CH54'), CH64: words('CH64'), CH506: one('CH506'), CH507: one('CH507'),
    // firmware-safety-switch #3: CH337 and CH338 in the retired lines' places, the lock sentences and what follows them.
    CH250: one('CH250'), CH337: one('CH337'), CH252: one('CH252'), CH338: one('CH338'), CH254: one('CH254'),
    CH330: one('CH330'), CH331: one('CH331'), CH339: words('CH339'), CH340: one('CH340'),
    CH255: one('CH255'), CH256: one('CH256'), CH257: one('CH257'), CH258: words('CH258'),
    // firmware-safety-switch #4: the load-bearing edit card.
    CH345: words('CH345'), CH346: one('CH346'), CH347: one('CH347'), CH354: words('CH354'),
    X33: words('X33'), X83: one('X83'), X118: words('X118'), X129: one('X129'), X145: one('X145'), X177: words('X177'),
    L1: one('L1'),
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');
const short = (k) => `${k.slice(0, 8)}…`;

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const clone = (x) => JSON.parse(JSON.stringify(x));
const slugOf = (n) => String(n).trim().replace(/\s+/g, ' ').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const concept = (k, name, key, plural, fields, schema) => ({
  tapestryKey: k, name, key, names: { singular: name, plural },
  superset: { tapestryKey: `${k}-superset`, name: `superset for the concept of ${plural}` },
  schema: { tapestryKey: `${k}-schema`, name: `JSON schema for the concept of ${plural}` }, fields, document: schema,
});
const prop = (name, type, o = {}) => ({ property: `tk-p-${name}`, name, path: [name], type, required: !!o.required, description: null, marked: null, enumerates: o.enumerates || null });
const DOG_FIELDS = ['slug', 'name', 'description', 'breed', 'birthday', 'weight', 'goodBoy', 'toys'];
const DOG = concept('tk-dog', 'dog', 'dog', 'dogs', DOG_FIELDS, {
  type: 'object', required: ['dog'],
  properties: {
    dog: {
      type: 'object', required: ['name', 'slug', 'weight'],
      properties: {
        slug: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, breed: { type: 'string' },
        birthday: { type: 'string', format: 'date' }, weight: { type: 'number', examples: [30] }, goodBoy: { type: 'boolean' },
        toys: { type: 'array', items: { type: 'string' } },
      },
    },
  },
});
DOG.properties = [
  prop('name', 'string', { required: true }), prop('slug', 'string', { required: true }), prop('description', 'string'),
  prop('breed', 'string', { enumerates: { superset: 'tk-breed-superset', concept: 'tk-breed' } }),
  prop('birthday', 'string'), prop('weight', 'number', { required: true }), prop('goodBoy', 'boolean'), prop('toys', 'array'),
];
const PET = concept('tk-pet', 'pet', 'pet', 'pets', ['slug', 'name', 'nickname'], {
  type: 'object', required: ['pet'],
  properties: { pet: { type: 'object', required: ['name', 'slug'], properties: { slug: { type: 'string' }, name: { type: 'string' }, nickname: { type: 'string' } } } },
});
PET.properties = [prop('name', 'string', { required: true }), prop('slug', 'string', { required: true }), prop('nickname', 'string')];
// Story firmware-safety-switch #4: the concept relationship type, whose elements' slug, alias and category firmware's
// code reads (ADR firmware-safety-switch/0004 § 2a), and one of firmware's relationship types, its slug following its name.
const REL_TYPE = concept('tk-reltype', 'relationship type', 'relationshipType', 'relationship types', ['slug', 'name', 'description', 'alias', 'category'], {
  type: 'object', required: ['relationshipType'],
  properties: {
    relationshipType: {
      type: 'object', required: ['name', 'slug'],
      properties: { slug: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' }, alias: { type: 'string' }, category: { type: 'string' } },
    },
  },
});
REL_TYPE.properties = [prop('name', 'string', { required: true }), prop('slug', 'string', { required: true }), prop('description', 'string'), prop('alias', 'string'), prop('category', 'string')];
const SUPERSET_OF = { name: 'is a superset of', slug: 'is-a-superset-of', description: 'Links a superset to a set it holds.', alias: 'IS_A_SUPERSET_OF', category: 'setHierarchy' };
const CONCEPT_BY_KEY = new Map([[DOG.tapestryKey, DOG], [PET.tapestryKey, PET], [REL_TYPE.tapestryKey, REL_TYPE]]);
// breed's elements carry keys in a tapestryKey's form, so a value tapestry:<key> reads as a link (src/lib/explorerLinks.js).
const GOLDEN = '0f6b1c2d-0000-4000-8000-00000000a001';
const BEAGLE = '1a2b3c4d-0000-4000-8000-00000000a002';
const COLLIE = '2b3c4d5e-0000-4000-8000-00000000a003';
const NAMES = new Map([[GOLDEN, 'golden retriever'], [BEAGLE, 'Beagle'], [COLLIE, 'Collie'], ['tk-breed', 'breed'], ['tk-dog', 'dog'], ['tk-pet', 'pet']]);
const BREEDS = [[BEAGLE, 'Beagle'], [COLLIE, 'Collie'], [GOLDEN, 'golden retriever']];
const ROVER_DOG = {
  name: 'Rover', slug: 'rover', description: 'A golden retriever who lives on the farm.', breed: `tapestry:${GOLDEN}`,
  birthday: '2021-04-02', weight: 31.5, goodBoy: true, toys: ['ball', 'rope'],
};

/** describe-section's own answers for a word: its whose, keptIn, and its codes for each concept (Decision 3). */
function makeGraph() {
  const words2 = new Map();
  const add = (k, name, o) => {
    const wd = {
      key: k, name, author: o.author === undefined ? AUTHOR : o.author, own: o.own !== false, concepts: o.concepts || [DOG],
      whose: o.whose || 'own', keptIn: o.keptIn || 'json-tag', codes: o.codes || {}, graph: clone(o.sections || {}), stored: null,
    };
    wd.stored = clone(o.stored || wd.graph);
    words2.set(k, wd);
    return wd;
  };
  add('tk-rover', 'Rover', { sections: { dog: ROVER_DOG } });
  add('tk-rex', 'Rex', { author: OTHER, own: false, whose: 'author', keptIn: 'beside', codes: { rename: 'not-own-node' }, sections: { dog: { name: 'Rex', slug: 'rex', description: 'A dog from down the road.', breed: 'some mutt', weight: 20 } } });
  add('tk-ace', 'Ace', { author: OTHER, own: false, whose: 'author', keptIn: 'beside', codes: { fields: 'not-own-node', rename: 'not-own-node' }, sections: { dog: { name: 'Ace', slug: 'ace', weight: 12 } } });
  add('tk-fido', 'Fido', { author: FIRMWARE, whose: 'firmware', keptIn: 'beside', codes: { fields: 'firmware-node', rename: 'firmware-node' }, sections: { dog: { name: 'Fido', slug: 'fido', weight: 9 } } });
  add('tk-bella', 'Bella', { author: FIRMWARE, whose: 'firmware', keptIn: 'beside', codes: { rename: 'firmware-node' }, sections: { dog: { name: 'Bella', slug: 'bella', description: 'Firmware\'s own dog.', weight: 22 } } });
  add('tk-pal', 'Pal', { author: OTHER, own: false, whose: 'person', keptIn: 'beside', codes: { rename: 'person-node' }, sections: { dog: { name: 'Pal', slug: 'pal', weight: 70 } } });
  add('tk-spot', 'Spot', { codes: { fields: 'no-section' }, sections: {} });
  add('tk-max', 'Max', { concepts: [DOG, PET], sections: { dog: { name: 'Max', slug: 'max', weight: 25 }, pet: { name: 'Max', slug: 'max', nickname: 'Maxie' } } });
  // firmware-safety-switch #4: one of firmware's relationship types, locked as Fido is; offGraph() unlocks it.
  add('tk-superset-of', SUPERSET_OF.name, { author: FIRMWARE, whose: 'firmware', keptIn: 'beside', concepts: [REL_TYPE], codes: { fields: 'firmware-node', rename: 'firmware-node' }, sections: { relationshipType: SUPERSET_OF } });
  return { words: words2, refresh: {}, changes: 0, updates: [] };
}
/**
 * Story firmware-safety-switch #3: describe-section as it answers with safety off (ADR firmware-safety-switch/0002 § 4:
 * rename and fields follow the switch; whose stays a fact). Fido's and Bella's codes go, so both answer fields yes and
 * rename yes, still whose 'firmware'. lockedCodes puts makeGraph's back, as the server answers once safety is on again.
 */
const FIRMWARE_WORDS = ['tk-fido', 'tk-bella', 'tk-superset-of'];
function unlockedCodes(G) { for (const k of FIRMWARE_WORDS) G.words.get(k).codes = {}; return G; }
function lockedCodes(G) { const L = makeGraph(); for (const k of FIRMWARE_WORDS) G.words.get(k).codes = { ...L.words.get(k).codes }; return G; }
const offGraph = () => unlockedCodes(makeGraph());
const UNLOCKED = { locked: false, on: false, role: 'owner' };
/** A spy for the context's recheck: a function that counts its calls. */
function spy() { const f = () => { f.calls += 1; }; f.calls = 0; return f; }
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph update-node failed: ${SECRET}`, code: 'failed' } };
const THROW = { __throw: 'Failed to fetch' };
const problem = (keyword, field, params) => ({ concept: 'tk-dog', path: field, message: SECRET, field, keyword, schemaPath: `#/properties/${field.split('.').join('/properties/')}/${keyword}`, params });

const nodeOf = (wd) => ({ tapestryKey: wd.key, name: wd.name, address: `39999:${wd.author || AUTHOR}:${wd.key}`, author: wd.author, own: wd.own });
const conceptRef = (c) => ({ tapestryKey: c.tapestryKey, name: c.name });
function pageData(wd) {
  return {
    node: nodeOf(wd), pov: POV, concepts: wd.concepts.map(conceptRef),
    validationNodes: wd.concepts.map((c) => ({ tapestryKey: c.schema.tapestryKey, name: c.schema.name, concept: c.tapestryKey })),
    place: { as: 'element', concept: conceptRef(wd.concepts[0]) }, relationshipRecord: false, tapestry: false,
  };
}
/** The stored dog section fails dog's JSON Schema when its weight is not a number (after "Save anyway"). */
function checkOf(wd, c) {
  const s = wd.stored[c.key];
  const fails = s && s.weight !== undefined && typeof s.weight !== 'number';
  return {
    schema: { tapestryKey: c.schema.tapestryKey, name: c.schema.name }, concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key },
    outcome: fails ? 'fails' : 'passes', cause: null, problem: null,
    findings: fails ? [{ keyword: 'type', path: `${c.key}.weight`, schemaPath: `#/properties/${c.key}/properties/weight/type`, params: { type: 'number' }, words: `\`${c.key}.weight\` must be number` }] : [],
  };
}
const checkData = (wd) => ({ node: wd.key, pov: POV, built: true, builtAt: '2026-12-15T09:00:00.000Z', json: 'held', checks: wd.concepts.map((c) => checkOf(wd, c)) });
const conceptsData = (wd) => ({ node: wd.key, pov: POV, concepts: wd.concepts.map((c) => ({ ...conceptRef(c), key: c.key, sets: [c.superset] })), wordTypes: null });
function fieldsData(wd) {
  return {
    node: wd.key, pov: POV, header: false, json: 'held', concepts: wd.concepts.map((c) => ({ ...conceptRef(c), key: c.key })),
    sections: clone(wd.stored),
    schemas: wd.concepts.map((c) => ({ schema: { tapestryKey: c.schema.tapestryKey, name: c.schema.name }, concept: { ...conceptRef(c), key: c.key }, fields: c.fields.slice() })),
  };
}
const linkKeys = (sections) => [...new Set(JSON.stringify(sections).match(/tapestry:[A-Za-z0-9-]+/g) || [])].map((s) => s.slice('tapestry:'.length));
const linksData = (wd) => ({ node: wd.key, pov: POV, targets: linkKeys(wd.stored).sort().map((k) => ({ tapestryKey: k, exists: NAMES.has(k), name: NAMES.get(k) || null, workedOutName: null, concepts: ['tk-breed'] })) });
function sectionData(wd, conceptKey) {
  const c = CONCEPT_BY_KEY.get(conceptKey);
  if (!c) return refused(404, 'unknown-concept', { input: 'concept' });
  const inIt = wd.concepts.includes(c);
  const fields = !inIt ? 'not-its-concept' : wd.codes.fields || (wd.graph[c.key] ? 'yes' : 'no-section');
  const rename = !inIt ? 'not-its-concept' : wd.codes.rename || 'yes';
  return ok({
    node: nodeOf(wd), concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key }, keptIn: wd.keptIn, whose: wd.whose,
    fields, rename, section: fields === 'yes' ? clone(wd.graph[c.key]) : null,
  });
}
// graph list-element-moves, which a writer's word page reads since move-an-element (tapestry-explorer-change #10, ADR
// tapestry-explorer-change/0010 Decision 2). Every concept of this fake holds one set, its superset, and each word sits
// in it directly, so each concept's one row has nowhere to go: `to` is empty and the page draws no move control. With
// no `to` the page draws nothing whatever a row's from-refusal is, so the stand-in leaves refused null.
const movesData = (wd) => ({
  node: wd.key, refused: null,
  concepts: wd.concepts.map((c) => ({ concept: c.tapestryKey, superset: c.superset.tapestryKey, moves: [{ from: c.superset.tapestryKey, refused: null, author: null, to: [] }] })),
});
function describeData(c) {
  return ok({
    concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key, slug: c.key, names: c.names, description: null },
    author: AUTHOR, own: true, firmware: false, pov: POV,
    schema: { node: c.schema.tapestryKey, document: clone(c.document), problem: null },
    properties: clone(c.properties), treeInLine: true, superset: c.superset, sets: [], under: [], elements: { count: 0, first: [] }, fieldsUsed: [], problems: [],
  });
}
const elementRow = ([k, name]) => ({ tapestryKey: k, name, address: `39999:${AUTHOR}:${k}`, author: AUTHOR, own: true, sets: [{ tapestryKey: 'tk-breed-superset', name: 'superset for the concept of breeds' }] });

/** update-node as the fake applies it: the graph's copy changes; then the stored copy is built again unless told not. */
function update(G, call) {
  const b = call.body || {};
  const wd = G.words.get(b.node);
  if (!wd) return refused(404, 'unknown-node', { input: 'node' });
  const c = CONCEPT_BY_KEY.get(b.concept);
  if (!c || !wd.concepts.includes(c)) return refused(409, 'not-its-concept', { input: 'concept' });
  const before = clone(wd.graph[c.key] || {});
  const next = clone(before);
  let name = wd.name;
  const changed = [];
  if (typeof b.name === 'string') {
    const n = b.name.trim().replace(/\s+/g, ' ');
    if (n !== wd.name) {
      if (next.slug === slugOf(wd.name)) next.slug = slugOf(n);
      next.name = n;
      name = n;
      changed.push('name');
    }
  }
  for (const [f, v] of Object.entries(b.fields || {})) {
    if (v === null) { if (f in next) { delete next[f]; changed.push(`fields.${f}`); } } else if (show(next[f]) !== show(v)) { next[f] = v; changed.push(`fields.${f}`); }
  }
  if (b.tolerate !== true) {
    const problems = [];
    if (next.weight !== undefined && typeof next.weight !== 'number') problems.push(problem('type', `${c.key}.weight`, { type: 'number' }));
    if (next.weight === undefined && c === DOG) problems.push(problem('required', `${c.key}.weight`, { missingProperty: 'weight' }));
    if (problems.length) return refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems });
  }
  wd.graph[c.key] = next;
  wd.name = name;
  const updated = changed.length > 0;
  if (updated) G.changes += 1;
  const mode = G.refresh[wd.key] || G.refresh.all || 'refreshed';
  if (mode === 'refreshed') wd.stored = clone(wd.graph);
  return ok({
    outcome: updated ? 'updated' : 'unchanged', node: nodeOf(wd), changed: changed.sort(),
    concepts: [{ concept: c.tapestryKey, key: c.key, fits: true, problems: [], problem: null, waiting: false }],
    tolerated: [], copies: [], skipped: [], letterOutOfDate: false, cacheOutOfDate: mode !== 'refreshed', note: SECRET,
    change: updated ? { id: `tk-change-${G.changes}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph update-node', changes: [] } : null,
  });
}

function defaultAnswer(G, call) {
  const q = call.query;
  if (['word', 'check', 'nodeConcepts', 'fields', 'links', 'section', 'nonWord', 'moves'].includes(call.kind)) {
    const wd = G.words.get(q.get('node'));
    if (!wd) return refused(404, 'unknown-node', { input: 'node' });
    if (call.kind === 'word') return ok(pageData(wd));
    if (call.kind === 'check') return ok(checkData(wd));
    if (call.kind === 'nodeConcepts') return ok(conceptsData(wd));
    if (call.kind === 'fields') return ok(fieldsData(wd));
    if (call.kind === 'links') return ok(linksData(wd));
    if (call.kind === 'section') return sectionData(wd, q.get('concept'));
    if (call.kind === 'moves') return ok(movesData(wd));
    return ok({ node: nodeOf(wd), kind: 'word', workedOutName: null, pov: POV });
  }
  if (call.kind === 'describe') {
    const c = CONCEPT_BY_KEY.get(q.get('concept'));
    return c ? describeData(c) : refused(404, 'unknown-node');
  }
  if (call.kind === 'choices') return ok({ concept: 'tk-breed', set: null, direct: false, pov: POV, kept: 3, leftOut: 0, elements: BREEDS.map(elementRow), cursor: null });
  if (call.kind === 'lookup') {
    const asked = [];
    for (const v of q.getAll('nodes')) {
      let list = null;
      try { list = JSON.parse(v); } catch { list = null; }
      asked.push(...(Array.isArray(list) ? list : String(v).split(',')));
    }
    return ok({ pov: POV, nodes: asked.map((k) => ({ tapestryKey: k, exists: NAMES.has(k), name: NAMES.get(k) || null, workedOutName: null, kind: NAMES.has(k) ? 'word' : null })) });
  }
  if (call.kind === 'conceptRow') {
    const k = q.get('concept');
    return NAMES.has(k) ? ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [{ tapestryKey: k, name: NAMES.get(k), address: `39998:${AUTHOR}:${k}`, author: AUTHOR, own: true, description: null, names: { singular: NAMES.get(k), plural: `${NAMES.get(k)}s` }, hasSuperset: true }], cursor: null }) : refused(404, 'unknown-node');
  }
  if (call.kind === 'dry') return refused(409, 'firmware-node', { input: 'node' });
  if (call.kind === 'update') return update(G, call);
  // Story firmware-safety-switch #4 (ADR 0004 Amendment 1, item 2): lifecycle firmware-edits, which a word's page sends
  // for the owner on a word of its own. This fake's graph holds no firmware edit: nothing listed.
  if (call.kind === 'edits') return ok({ count: 0, nodes: 0, relationships: 0, first: [], more: 0, wouldAdd: 0 });
  return R500;
}

const EDITS_PATH = '/api/tapestry/lifecycle/firmware-edits';

function kindOf(op, q, method, body) {
  if (method === 'POST') return { 'update-node': 'update', 'delete-node': body && body.dryRun === true ? 'dry' : null }[op] || null;
  if (method !== 'GET') return null;
  if (op === 'list-concepts' && q.get('concept')) return 'conceptRow';
  if (op === 'list-elements') return q.get('concept') === 'tk-breed' ? 'choices' : null;
  return {
    'list-validation-nodes': 'word', 'check-node': 'check', 'list-node-concepts': 'nodeConcepts', 'list-node-fields': 'fields',
    'list-node-links': 'links', 'describe-section': 'section', 'describe-concept': 'describe', 'lookup-nodes': 'lookup',
    'describe-non-word': 'nonWord', 'list-element-moves': 'moves',
  }[op] || null;
}

function hold() {
  let release;
  const promise = new Promise((r) => { release = r; });
  return { __hold: true, promise, release: (a) => release(a) };
}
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
  const f = { calls, unknown };
  f.fetch = async function fetch(input, init) {
    const raw = typeof input === 'string' ? input : (input && input.url) || String(input);
    const u = new URL(raw, `https://${HOST}`);
    const method = String((init && init.method) || 'GET').toUpperCase();
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : null;
    const headers = (init && init.headers) || {};
    const type = typeof headers.get === 'function' ? headers.get('Content-Type') : (headers['Content-Type'] || headers['content-type']);
    let body = null;
    if (init && typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch { body = init.body; } }
    const kind = u.pathname === EDITS_PATH && method === 'GET' ? 'edits' : op && kindOf(op, u.searchParams, method, body);
    if (!kind) { unknown.push(`${method} ${raw}`); throw new TypeError(`the test's fetch serves no address ${method} ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method, type: type || null, body, index: calls.length };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    if (typeof a === 'function') a = a(call);
    if (a && a.__throw) throw new TypeError(a.__throw);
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
  };
  return f;
}

// ── the stand-in router (test/tapestry-explorer-new-element.test.js's, keeping a navigation's state) ──────────────────

const PARAM = /^:[\w-]+$/;
const joinPaths = (a, b) => `${a}/${b}`.replace(/\/\/+/g, '/');
const segsOf = (p) => p.split('/').filter(Boolean);
/** Every branch of the route tree, as React Router's flattenRoutes builds them: a route with no path and no index none. */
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
  const r = { entries: [{ path: start, key: 'default', state: null }], at: 0, version: 0, navs: [], writes: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state === undefined ? null : e.state, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, key: `k${made}`, state: opts.state === undefined ? null : opts.state };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace, state: entry.state });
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
    const [p, q] = s.split('?');
    const out = segsOf(m.pathnameBase);
    for (const seg of p.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}${q ? `?${q}` : ''}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute();
    const next = c && c.matches[c.depth + 1];
    if (!next) return null;
    return h(ctx().route.Provider, { value: { matches: c.matches, depth: c.depth + 1 } },
      h(ctx().outlet.Provider, { value: props ? props.context : undefined }, elementOf(next.route)));
  }
  const press = (href, replace, state) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href, state });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press(href, props.replace, props.state);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = press(href, props.replace, props.state);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    if (typeof own.style === 'function') own.style = own.style(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace, state }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]);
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


// ── the design system and the globals (test/tapestry-explorer-marks.test.js's) ───────────────────────────────────────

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
    location: { host: HOST, hostname: HOST, origin: `https://${HOST}`, pathname: CONCEPTS, search: '', hash: '', href: `https://${HOST}${CONCEPTS}` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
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


// ── reading the tree (test/tapestry-explorer-marks.test.js's) ────────────────────────────────────────────────────────

// ── reading the tree ─────────────────────────────────────────────────────────────────────────────────────────────

const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true');
function vtext(x, skip = null) {
  if (x === null || x === undefined) return '';
  if (typeof x === 'string') return x;
  if (isHidden(x) || (skip && skip(x))) return '';
  return (x.children || []).map((c) => vtext(c, skip)).join('');
}
const flat = (s) => String(s).replace(/\s+/g, ' ').trim();
const squash = (s) => String(s).replace(/\s+/g, '');
function visibleAll(x, pred, out = [], hidden = false) {
  if (!x || typeof x === 'string') return out;
  const h = hidden || isHidden(x);
  if (!h && pred(x)) out.push(x);
  for (const c of x.children || []) visibleAll(c, pred, out, h);
  return out;
}
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a' || x.props.href !== undefined;
const isRow = (x) => x.type === 'tr' || x.props.role === 'row';
const isPreviewCell = (x) => /(^|\s)(explorer-col-preview|explorer-cell-preview)(\s|$)/.test(String((x && x.props && x.props.className) || ''));
const isCell = (x) => !isPreviewCell(x) && (['td', 'th'].includes(x.type) || ['cell', 'gridcell', 'rowheader', 'columnheader'].includes(x.props.role));
const isDataCell = (x) => !isPreviewCell(x) && ((x.type === 'td' && !x.props.role) || x.props.role === 'cell' || x.props.role === 'gridcell');
const isHeadCell = (x) => !isPreviewCell(x) && (x.props.role === 'columnheader' || (x.type === 'th' && x.props.scope === 'col'));
const outsideButtons = (x) => flat(vtext(x, isButton));
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const bolds = (scope) => visibleAll(scope, (x) => x.type === 'strong' || x.type === 'b').map((x) => flat(vtext(x)));
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
function hasText(scope, s) { return visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0; }
const h1s = (tree) => visibleAll(tree, (x) => x.type === 'h1').map((x) => flat(vtext(x)));
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const buttonNamed = (scope, s) => buttonsIn(scope).find((b) => nameOf(b) === s);
const linkNamed = (scope, s) => linksIn(scope).find((a) => flat(vtext(a)) === s);
function pathTo(node, target, acc = []) {
  if (node === target) return [...acc, node];
  for (const c of node.children || []) {
    if (c && typeof c === 'object') { const found = pathTo(c, target, [...acc, node]); if (found) return found; }
  }
  return null;
}
/** The part a title heads: the nearest ancestor of the title that holds more than the title's own words. */
function cardOf(tree, title) {
  const hits = visibleAll(tree, (x) => flat(vtext(x)) === title);
  const deepest = hits.find((x) => !hits.some((y) => y !== x && contains(x, y)));
  if (!deepest) return null;
  const up = pathTo(tree, deepest);
  for (let i = up.length - 2; i >= 0; i--) {
    if (flat(vtext(up[i])) !== title || all(up[i], isHidden).length > 0) return up[i];
  }
  return null;
}
/** The visible strings of a part, in order, each trimmed. */
function strings(scope) {
  const out = [];
  (function go(x) {
    if (x === null || x === undefined) return;
    if (typeof x === 'string') { if (x.trim()) out.push(x.trim()); return; }
    if (isHidden(x)) return;
    for (const c of x.children || []) go(c);
  })(scope);
  return out;
}
/** The still bars of a part: each empty element hidden from assistive technology, or under one that is. */
function hiddenBars(scope) {
  const out = [];
  (function go(x, hidden) {
    if (!x || typeof x === 'string') return;
    const h = hidden || isHidden(x);
    const kids = x.children || [];
    if (h && !kids.some((c) => typeof c !== 'string' || c.trim()) && !['br', 'img', 'input'].includes(x.type)) out.push(x);
    kids.forEach((c) => go(c, h));
  })(scope, false);
  return out;
}
/** Each status region of a tree as [where, words]: where is the title of the card that holds it, or "page" outside any
 *  card, so a region keeps its name from one render to the next while other regions come and go (corrected in the
 *  fix round: the first form compared the regions by count). */
function statusTexts(tree) {
  const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
  const cards = all(tree, (x) => isNode(x) && x.props['data-ds'] === 'Card');
  return all(tree, (x) => isNode(x) && x.props.role === 'status').map((x) => {
    const card = cards.filter((c) => contains(c, x)).pop();
    const h = card ? all(card, (y) => isNode(y) && /^h[1-6]$/.test(y.type))[0] : null;
    return [card ? (h ? flat(text(h)) : 'card') : 'page', flat(text(x))];
  });
}
/** Whether `caption` first stood in a status region, at render `from` or later, a render after that same region stood
 *  empty, so a screen reader hears it (B34; the tables do the same, ElementsTable.jsx). */
function heldBack(p, caption, from = 0) {
  const i = p.statuses.findIndex((s, j) => j >= from && s.some(([, words]) => words === caption));
  if (i < 1) return false;
  const where = p.statuses[i].find(([, words]) => words === caption)[0];
  return p.statuses[i - 1].some(([w, words]) => w === where && words === '');
}
/** A card's status regions: how many it holds, whether the first stands right after the card's title, and its words.
 *  A region that keeps its place keeps its node, so a caption that arrives later lands in a region that already stood
 *  (review round 2, Non-blocking 1; the tables' regions do the same, ElementsTable.jsx). */
function cardRegion(card, title) {
  const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
  const regions = all(card, (x) => isNode(x) && x.props.role === 'status');
  const kids = (card.children || []).filter(isNode);
  const afterTitle = kids.length > 1 && /^h[1-6]$/.test(kids[0].type) && flat(text(kids[0])) === title && kids[1].props.role === 'status';
  return { count: regions.length, afterTitle, words: regions.length ? flat(text(regions[0])) : null };
}
const regionWrong = (r, want) => (r.count === 1 && r.afterTitle && r.words === want ? null : `one status region right after the title, reading ${show(want)}; got ${r.count} region(s)${r.count ? `, ${r.afterTitle ? 'after the title' : 'not right after the title'}, reading ${show(r.words)}` : ''}`);
/** A card's title element: the heading whose words are `title`. */
const titleIn = (scope, title) => visibleAll(scope, (x) => /^h[1-6]$/.test(x.type) && flat(vtext(x)) === title)[0] || null;
const hasClass = (x, name) => !!x && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const cardsIn = (scope) => all(scope, (x) => !!x && typeof x === 'object' && !!x.props && x.props['data-ds'] === 'Card');

/** The alert that reads `sentence`, and its Try again. */
function failure(tree, sentence) {
  const alerts = visibleAll(tree, (x) => x.props.role === 'alert' && flat(vtext(x)).includes(sentence));
  const a = alerts.find((x) => !alerts.some((y) => y !== x && contains(x, y))) || null;
  return { alert: a, retry: a ? buttonNamed(a, W().X33[0]) : null };
}
function bodyRows(tree) {
  return visibleAll(tree, isRow).filter((r) => all(r, isDataCell).length > 0).map((r) => {
    const cells = all(r, isCell);
    // The wrapper carries props, as every node strings() reads does (corrected at Implementation, story #3's Deviations).
    const own = cells.length ? strings({ props: {}, children: [cells[0]] }).filter((s) => !buttonsIn(cells[0]).some((b) => flat(vtext(b)) === s)) : [];
    return { node: r, cells, name: own[0] || '', nameStrings: own, text: cells.map((c) => flat(vtext(c))) };
  });
}
function headings(tree) {
  return visibleAll(tree, isHeadCell).map((c) => {
    const bs = buttonsIn(c);
    return { node: c, term: headingWords(c) ?? outsideButtons(c), button: bs[bs.length - 1] || null, sort: c.props['aria-sort'] };
  });
}
const heading = (tree, term) => headings(tree).find((x) => x.term === term);
function inputLabelled(tree, labelText) {
  const inputs = visibleAll(tree, (x) => x.type === 'input');
  const labels = visibleAll(tree, (x) => x.type === 'label');
  for (const input of inputs) {
    const id = input.props.id;
    const byFor = labels.find((l) => id && (l.props.htmlFor === id || l.props.for === id));
    const around = labels.find((l) => contains(l, input));
    const by = input.props['aria-labelledby'];
    const named = by ? visibleAll(tree, (x) => String(by).split(/\s+/).includes(x.props.id))[0] : null;
    for (const l of [byFor, around, named]) if (l && flat(vtext(l, (x) => x.type === 'input')) === labelText) return input;
  }
  return null;
}
const tabsNav = (tree) => visibleAll(tree, (x) => x.type === 'nav' || x.props.role === 'navigation')
  .find((x) => linksIn(x).some((a) => W().X177.slice(0, 3).includes(flat(vtext(a))))) || null;

/** Press as a browser does: the handler with an event a link's default can be prevented on. */
async function press(p, n, what) {
  assert(n, `${what}: not on the page`);
  assert(typeof n.props.onClick === 'function', `${what} has no onClick`);
  const e = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await n.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function back(p) { p.router.back(); await calm(p); return p.env.tree; }

// ── focus, opening a word's page ────────────────────────────────────────────────────────────────────────────────

/** Give each ref a node; focus() records the element it was given to, in p.focused. */
function attachRefs(p, tree) {
  for (const x of all(tree, (y) => y.props && y.props.ref)) {
    const node = {
      scrollHeight: 20, clientHeight: 20, offsetHeight: 20, scrollWidth: 300, clientWidth: 300, scrollTop: 0, scrollLeft: 0,
      value: x.props.value === undefined ? '' : String(x.props.value), style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      focus() { p.focused.push(x); }, blur() {}, select() {}, scrollIntoView() {}, scrollTo() {}, addEventListener() {}, removeEventListener() {},
      contains: () => false, getAttribute: () => null, setAttribute() {}, removeAttribute() {},
      getBoundingClientRect: () => ({ top: 0, left: 0, right: 300, bottom: 20, width: 300, height: 20 }),
    };
    if (typeof x.props.ref === 'function') x.props.ref(node);
    else if (typeof x.props.ref === 'object') x.props.ref.current = node;
  }
}


// ── opening a word's page ─────────────────────────────────────────────────────────────────────────────────────────

const { addressOf } = require(path.join(ROOT, 'src/lib/explorerTrail.js'));
const { ADVANCED_TABS } = require(path.join(ROOT, 'src/lib/explorerAddress.js'));
const { headingWords } = require('./helpers/sortHeading');

/**
 * Mount the Explorer's routes at o.at (Rover's page by default) as o.role (owner by default). o.answers replaces a
 * read's or the write's answers by kind: an answer, a queue, a function of the call, hold(), or null for the fake's.
 * o.panels wraps the outlet in the Explorer's PanelsProvider, with a probe that keeps usePanels()'s value in p.panels.
 * o.safety (story firmware-safety-switch #3) wraps the outlet in FirmwareSafetyContext.Provider, its value
 * { ...DEFAULT_SAFETY, ...o.safety }; setSafety(p, values) renders it again with those values on top.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist');
  const p = { status: [], router: makeRouter(o.at || nodePath('tk-rover')), handlerErrors: [], focused: [], heres: [], panels: null };
  p.G = o.graph || makeGraph();
  if (o.refresh) p.G.refresh = { ...o.refresh };
  p.f = makeFetch(p.G, o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => attachRefs(p, tree) });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), 'explorerRoutes.jsx exports the Explorer\'s child routes');
    const toast = p.env.load(TOAST_CONTEXT);
    const ToastProvider = toast && (toast.ToastProvider || toast.default);
    assert(typeof ToastProvider === 'function', `ToastContext.jsx exports ToastProvider; got ${show(toast && Object.keys(toast))}`);
    const { TrailContext } = p.env.load(TRAIL);
    assert(TrailContext, 'useTrail.js exports TrailContext');
    // The trail's links as a page rendered alone builds them (useTrail.js's PLAIN), and a here that records each report.
    const trail = {
      link: (target) => ({ to: addressOf(target, []), state: undefined }),
      tab: (t, conceptKey) => addressOf({ concept: conceptKey, tab: t }, []),
      nodeTab: (t, nodeKey, from) => addressOf({ node: nodeKey, from, tab: t }, []),
      advanced: (nodeKey, from, t = ADVANCED_TABS[0]) => addressOf({ node: nodeKey, from, advanced: t }, []),
      here: (x) => { p.heres.push(x); },
    };
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); }, role: o.role === undefined ? 'owner' : o.role };
    let inner = (kids) => h(TrailContext.Provider, { value: trail }, kids);
    if (o.panels) {
      const P = p.env.load(PANELS);
      assert(typeof P.PanelsProvider === 'function' && typeof P.usePanels === 'function', 'PanelsContext.jsx exports PanelsProvider and usePanels');
      function Probe() { p.panels = P.usePanels(); return null; }
      const wrap = inner;
      inner = (kids) => h(P.PanelsProvider, null, h(Probe), wrap(kids));
    }
    // Story firmware-safety-switch #3: the safety context round the outlet, only for a case that passes a value.
    const safe = o.safety ? safetyStandIn(p, o.safety) : (kids) => kids;
    function ExplorerShell() { return h(ToastProvider, null, inner(safe(h(Outlet, { context })))); }
    ref.tree = [{ path: '/explorer', element: h(ExplorerShell), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
/**
 * Story firmware-safety-switch #3: the stand-in for ExplorerPage's FirmwareSafetyProvider. FirmwareSafetyContext.jsx is
 * loaded here, and only here, so a case that passes no safety value never needs it. The value is held in state, so
 * setSafety renders the page again with a new value, as a change of the switch does.
 */
function safetyStandIn(p, safety) {
  assert(fs.existsSync(SAFETY_CONTEXT), `ui/src/pages/explorer/FirmwareSafetyContext.jsx does not exist (${ADR_SAFETY} § 1: the Explorer's one safety state, its context and DEFAULT_SAFETY)`);
  let S;
  try { S = p.env.load(SAFETY_CONTEXT); } catch (err) { throw new Error(`FirmwareSafetyContext.jsx did not load in the render harness: ${firstLine(err.message)}`); }
  const Ctx = S && S.FirmwareSafetyContext;
  assert(Ctx && Ctx.Provider && S.DEFAULT_SAFETY && typeof S.DEFAULT_SAFETY === 'object', `FirmwareSafetyContext.jsx exports FirmwareSafetyContext and DEFAULT_SAFETY (plan, "Names this plan fixes"); it exports ${show(S && Object.keys(S))}`);
  const { h, React } = p.env;
  function SafetyStandIn({ children }) {
    const [value, setValue] = React.useState(() => ({ ...S.DEFAULT_SAFETY, ...safety }));
    p.setSafetyValue = setValue;
    return h(Ctx.Provider, { value }, children);
  }
  return (kids) => h(SafetyStandIn, null, kids);
}
/** Render the page again with a new safety value: the one it holds, with `values` on top. */
async function setSafety(p, values) {
  assert(typeof p.setSafetyValue === 'function', 'setSafety: the page was opened with no safety value');
  p.setSafetyValue((v) => ({ ...v, ...values }));
  await calm(p);
  return p.env.tree;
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
  } finally {
    p.restore();
  }
}

// ── reading the card, the form, the toast and the panels ─────────────────────────────────────────────────────────

const fieldsCard = (tree) => cardsIn(tree).find((c) => hasClass(c, 'explorer-fields')) || null;
const editForm = (tree) => visibleAll(tree, (x) => x.type === 'form' && hasClass(x, 'explorer-edit-form'))[0] || null;
const anyForm = (tree) => visibleAll(tree, (x) => x.type === 'form')[0] || null;
const editControl = (tree, name = 'Rover') => { const c = fieldsCard(tree); return c ? buttonNamed(c, fill(W().CH3, { name })) : null; };
const toastOf = (tree) => visibleAll(tree, (x) => x.props.role === 'status' && /Saved\.|Nothing changed\./.test(flat(vtext(x))))[0] || null;
const alertOf = (scope) => visibleAll(scope, (x) => x.props.role === 'alert')[0] || null;
const lastFocus = (p) => p.focused[p.focused.length - 1] || null;
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
const monoTexts = (scope) => visibleAll(scope, (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono')).map((x) => flat(vtext(x)));
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const updates = (p) => p.f.calls.filter((c) => c.kind === 'update');
const byId = (scope, id) => visibleAll(scope, (x) => x.props.id === id)[0] || null;
const isControl = (x) => ['input', 'textarea', 'select', 'button'].includes(x.type);
const SHARED_15 = ['explorer-change-form', 'explorer-change-fields', 'explorer-change-title'];

async function key(p, node, k, what) {
  assert(node, `${what}: not on the page`);
  const target = { value: node.props.value };
  const e = { key: k, code: k, keyCode: k === 'Enter' ? 13 : 27, target, currentTarget: target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  let stopped = false;
  e.stopPropagation = () => { stopped = true; };
  const chain = (pathTo(p.env.tree, node) || [node]).slice().reverse();
  for (const x of chain) {
    if (stopped) break;
    if (typeof x.props.onKeyDown === 'function') { try { await x.props.onKeyDown(e); } catch (err) { p.handlerErrors.push(err); } }
  }
  // A browser submits a form on Enter in a one-line input, never in a text area.
  if (k === 'Enter' && node.type === 'input' && !e.defaultPrevented) {
    const form = visibleAll(p.env.tree, (x) => x.type === 'form' && contains(x, node))[0];
    if (form && typeof form.props.onSubmit === 'function') { try { await form.props.onSubmit({ preventDefault() {}, stopPropagation() {}, target: {} }); } catch (err) { p.handlerErrors.push(err); } }
  }
  await calm(p);
  return p.env.tree;
}
async function type(p, input, value, what) {
  assert(input && typeof input.props.onChange === 'function', `${what}: the input takes typing (onChange)`);
  const target = { value };
  try { await input.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function choose(p, radio, what) {
  assert(radio && typeof radio.props.onChange === 'function', `${what}: the radio button takes a choice (onChange)`);
  const target = { checked: true, value: radio.props.value };
  try { await radio.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}

/** The form's rows: each tr's field name (the th's mono text), its caption lines, its td, and the controls in it. */
function formRows(form) {
  const table = visibleAll(form, (x) => x.type === 'table')[0];
  if (!table) return [];
  return visibleAll(table, (x) => x.type === 'tr').map((tr) => {
    const th = visibleAll(tr, (x) => x.type === 'th')[0] || null;
    const td = visibleAll(tr, (x) => x.type === 'td')[0] || null;
    const name = th ? (monoTexts(th)[0] || '') : '';
    return { tr, th, td, field: name, thText: th ? flat(vtext(th)) : '', controls: td ? visibleAll(td, isControl) : [] };
  });
}
const rowFor = (form, field) => formRows(form).find((r) => r.field === field) || null;
/** The control a field's row holds: an input or text area its label names by htmlFor, else the row's first control. */
function controlFor(form, field) {
  const r = rowFor(form, field);
  if (!r) return null;
  const labelled = r.th ? visibleAll(r.th, (x) => x.type === 'label')[0] : null;
  const forId = labelled && (labelled.props.htmlFor || labelled.props.for);
  if (forId) { const c = byId(form, forId); if (c) return c; }
  return r.controls.find((c) => c.type !== 'button' || c.props['aria-labelledby'] !== undefined) || r.controls[0] || null;
}
const radiosIn = (form, field) => {
  const r = rowFor(form, field);
  const out = {};
  if (!r) return out;
  for (const x of visibleAll(r.td || r.tr, (y) => y.type === 'input' && y.props.type === 'radio')) {
    const l = visibleAll(r.tr, (y) => y.type === 'label' && (contains(y, x) || (x.props.id && (y.props.htmlFor === x.props.id || y.props.for === x.props.id))))[0];
    out[l ? flat(vtext(l, (z) => z.type === 'input')) : x.props.value] = x;
  }
  return out;
};
const inputValue = (c) => (c ? (c.props.value !== undefined ? String(c.props.value) : (c.props.defaultValue !== undefined ? String(c.props.defaultValue) : flat(vtext(c)))) : null);

/** Open the edit, as the owner presses CH3. */
async function openEdit(p, name = 'Rover', what = 'EP') {
  const c = editControl(p.env.tree, name);
  assert(c, `${what}: the Fields card holds "${fill(W().CH3, { name })}" (CH3); the card reads ${show(fieldsCard(p.env.tree) && flat(vtext(fieldsCard(p.env.tree))).slice(0, 200))}`);
  await press(p, c, `"${fill(W().CH3, { name })}"`);
  const form = editForm(p.env.tree);
  assert(form, `${what}: pressing CH3 opens the edit in place: a form with the class explorer-edit-form (${ADR} Decision 9); forms on the page: ${show(visibleAll(p.env.tree, (x) => x.type === 'form').map((x) => x.props.className))}`);
  return form;
}
const saveButton = (p, name = 'Rover') => { const f = editForm(p.env.tree); return f ? buttonNamed(f, fill(W().CH26[2], { name })) : null; };
async function save(p, name = 'Rover', what = 'EP') {
  const b = saveButton(p, name);
  assert(b, `${what}: the form's filled button reads "${fill(W().CH26[2], { name })}" (CH26)`);
  await press(p, b, `"${fill(W().CH26[2], { name })}"`);
  return p.env.tree;
}
const focusedOn = (p, type2, words2) => { const f = lastFocus(p); return !!f && f.type === type2 && flat(vtext(f)) === words2; };
const secretShown = (tree) => flat(vtext(tree)).includes(SECRET) || /update-node/.test(flat(vtext(tree)));
/** The alert in the form, with its title: ChangeFailure's `.explorer-failure-title`, or a heading. */
function panelOf(scope) {
  const a = alertOf(scope);
  if (!a) return null;
  const h = visibleAll(a, (x) => hasClass(x, 'explorer-failure-title') || /^h[1-6]$/.test(x.type))[0] || null;
  return { alert: a, title: h ? flat(vtext(h)) : null, words: flat(vtext(a)) };
}
/** The lock line whose words start with `sentence`: LockLine's root, .explorer-lock-line (plan, "Names this plan fixes"). */
const lockLineOf = (scope, sentence) => (scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-lock-line')).find((x) => squash(vtext(x)).startsWith(squash(plain(sentence)))) || null : null);
/**
 * Whether `scope` holds `sentence` followed as the plan's "What 'followed by' means" says (ADR firmware-safety-switch/0003
 * § 6): in LockLine's root, in reading order, the sentence, then CH340 only when `ch340`, then CH330 as a button
 * type="button" for the owner, or CH331 as text for an admin, and nothing else. Null when it does; else what is wrong.
 */
function lockLineWrong(scope, sentence, { role = 'owner', ch340 = false } = {}) {
  const w = W();
  const line = lockLineOf(scope, sentence);
  if (!line) return `a lock line (.explorer-lock-line, ${ADR_SAFETY} § 6) reading ${show(plain(sentence))}; lock lines here: ${show(scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-lock-line')).map((x) => flat(vtext(x))) : [])}; the part reads ${show(scope && flat(vtext(scope)))}`;
  const follow = role === 'admin' ? w.CH331 : w.CH330;
  const parts = [plain(sentence), ...(ch340 ? [w.CH340] : []), follow];
  if (squash(vtext(line)) !== parts.map(squash).join('')) return `the lock line reads the sentence${ch340 ? ', then CH340' : ''}, then ${role === 'admin' ? 'CH331' : 'CH330'}, and nothing else: ${show(parts.join(' '))}; got ${show(flat(vtext(line)))}`;
  const bs = buttonsIn(line);
  if (role === 'admin') return bs.length ? `an admin's CH331 is plain text, with no control; got ${show(bs.map(nameOf))}` : null;
  if (bs.length !== 1 || nameOf(bs[0]) !== w.CH330 || bs[0].type !== 'button' || bs[0].props.type !== 'button') return `the owner's CH330 is the line's one control, a button type="button" reading ${show(w.CH330)}; got ${show(bs.map((b) => [b.type, b.props.type, nameOf(b)]))}`;
  return null;
}

// ── EP1 to EP3: who sees "Edit", and the sentence in its place ───────────────────────────────────────────────────

test('EP1: the owner and an admin see CH3 at the right end of the Fields card\'s head once describe-section answers, and not before', async () => {
  for (const role of ['owner', 'admin']) {
    const h = hold();
    await withPage({ role, answers: { section: h } }, async (p) => {
      assert(fieldsCard(p.env.tree), `EP1 (${role}): the Fields card is on the page`);
      assert(!editControl(p.env.tree), `EP1 (${role}): no "${fill(W().CH3, { name: 'Rover' })}" while describe-section is out (${ADR} Decision 4: "{ control: false } ... while the read is out")`);
      h.release(null);
      await calm(p);
      const c = editControl(p.env.tree);
      assert(c, `EP1 (${role}): the Fields card shows "${fill(W().CH3, { name: 'Rover' })}" (CH3) once describe-section answers fields yes`);
      const head = visibleAll(fieldsCard(p.env.tree), (x) => hasClass(x, 'explorer-fields-head'))[0];
      assert(head && contains(head, c) && visibleAll(head, (x) => x.type === 'h2' && flat(vtext(x)) === W().L1).length === 1, `EP1 (${role}): CH3 stands in the card's head, .explorer-fields-head, beside the h2 "${W().L1}" (${ADR} Decision 9; EditWord.dc.html:95)`);
      const kids = (head.children || []).filter((x) => x && typeof x === 'object');
      assert(kids[kids.length - 1] === c || contains(kids[kids.length - 1], c), `EP1 (${role}): CH3 is the head's last part, at its right end`);
      assert(hasClass(c, 'explorer-text-control'), `EP1 (${role}): CH3 is a text control (.explorer-text-control, EditWord.dc.html:15's .tc); got ${show(c.props.className)}`);
      const r = reads(p, 'section');
      assert(r.length === 1 && r[0].method === 'GET' && r[0].query.get('node') === 'tk-rover' && r[0].query.get('concept') === 'tk-dog',
        `EP1 (${role}): one describe-section read, a GET of node tk-rover and concept tk-dog, the concept seen from; got ${show(r.map((x) => x.url))}`);
    });
  }
});

test('EP2: any other reader sees no control, not even a disabled one, and the page sends no describe-section read', async () => {
  for (const role of [null, 'reader', 'stranger']) {
    await withPage({ role }, async (p) => {
      assert(fieldsCard(p.env.tree), `EP2 (${show(role)}): the Fields card is on the page`);
      const any = buttonsIn(p.env.tree).filter((b) => /fields$/.test(nameOf(b)) && /^Edit /.test(nameOf(b)));
      assert(any.length === 0, `EP2 (${show(role)}): no "Edit Rover's fields", disabled or not (story AC1); got ${show(any.map(nameOf))}`);
      assert(reads(p, 'section').length === 0, `EP2 (${show(role)}): no describe-section read for a reader who may not write (${ADR} Decision 4: "The read is sent only when canChange('owner-and-admins', role) holds"); got ${reads(p, 'section').length}`);
    });
  }
});

test('EP3: CH250, or CH337 followed by CH330, in CH3\'s place when the section stays the author\'s or firmware\'s; nothing for a person node, a word with no section, or a failed read', async () => {
  const w = W();
  // firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 3 and § 6): Fido's line is CH337, in the retired
  // sentence's place, followed by CH330 for the owner; the page reads safety on (the context's default, locked, with
  // the owner's role for LockLine).
  const cases = [
    ['tk-ace', 'Ace', fill(w.CH250, { 'public key': short(OTHER), name: 'Ace', 'concept key': 'dog' }), [short(OTHER), 'dog'], 'another author\'s word, its dog section the letter\'s alone', null],
    ['tk-fido', 'Fido', fill(w.CH337, { name: 'Fido', 'concept key': 'dog' }), ['dog'], 'firmware\'s own element, its dog section the file\'s alone', { role: 'owner' }],
  ];
  for (const [k, name, want, monos, what, safety] of cases) {
    await withPage({ at: nodePath(k), ...(safety ? { safety } : {}) }, async (p) => {
      const card = fieldsCard(p.env.tree);
      assert(card && !editControl(p.env.tree, name), `EP3 (${what}): no "${fill(w.CH3, { name })}"`);
      let line;
      if (safety) {
        const lw = lockLineWrong(card, want);
        assert(!lw, `EP3 (${what}): the card says why, then what follows (${ADR_SAFETY} § 3 and § 6): ${lw}`);
        line = lockLineOf(card, want);
        const up = pathTo(card, line) || [line];
        assert(up.some((x) => hasClass(x, 'explorer-fields-why')) && !up.some((x) => hasClass(x, 'explorer-field-note')), `EP3: the line keeps its look, .explorer-fields-why on the lock line or on what holds it in the card, not .explorer-field-note (${ADR} Decision 9); got ${show(up.map((x) => x.props.className).filter(Boolean))}`);
      } else {
        line = visibleAll(card, (x) => x.type === 'p' && flat(vtext(x)) === want)[0];
        assert(line, `EP3 (${what}): the card says why: "${want}" (${ADR} Decision 4); the card reads ${show(flat(vtext(card)).slice(0, 300))}`);
        assert(hasClass(line, 'explorer-fields-why') && !hasClass(line, 'explorer-field-note'), `EP3: the line takes .explorer-fields-why, not .explorer-field-note (${ADR} Decision 9); got ${show(line.props.className)}`);
      }
      for (const m of monos) assert(monoTexts(line).includes(m), `EP3 (${what}): "${m}" is in mono; mono parts: ${show(monoTexts(line))}`);
      const table = visibleAll(card, (x) => x.type === 'table')[0];
      assert(table && all(card, () => true).indexOf(line) < all(card, () => true).indexOf(table), 'EP3: the line stands under the card\'s head, above its table (EditWord.dc.html:100)');
    });
  }
  for (const [k, name, what, extra] of [['tk-pal', 'Pal', 'a person node with the owner\'s section (owner decision 4)', null], ['tk-spot', 'Spot', 'a word with no dog section', 'X129'], ['tk-rover', 'Rover', 'a describe-section read that failed', 'failed']]) {
    await withPage({ at: nodePath(k), answers: extra === 'failed' ? { section: R500 } : {} }, async (p) => {
      const card = fieldsCard(p.env.tree);
      assert(card && !editControl(p.env.tree, name), `EP3 (${what}): no "${fill(w.CH3, { name })}"`);
      const why = visibleAll(card, (x) => hasClass(x, 'explorer-fields-why'));
      assert(why.length === 0, `EP3 (${what}): no sentence in CH3's place; got ${show(why.map((x) => flat(vtext(x))))}`);
      if (extra === 'X129') {
        const x129 = plain(fill(w.X129, { 'concept key': 'dog', concept: 'dog' }));
        assert(flat(vtext(card)).includes(x129), `EP3: the card keeps X129, "${x129}"`);
      }
      assert(reads(p, 'section').length === 1, `EP3 (${what}): the path under test ran: describe-section was read once; got ${reads(p, 'section').length}`);
    });
  }
});

// ── EP4 and EP5: the form ────────────────────────────────────────────────────────────────────────────────────────

test('EP4: the form opens in place: CH15, the card\'s table, its rows, captions and inputs holding the graph\'s values; focus on the first input', async () => {
  await withPage({}, async (p) => {
    const w = W();
    const navs = p.router.navs.length;
    const form = await openEdit(p, 'Rover', 'EP4');
    const card = fieldsCard(p.env.tree);
    assert(card && contains(card, form), `EP4: the form stands in the Fields card, in place of its reading rows (${ADR} Decision 9; story AC2: no modal and no other page)`);
    assert(p.router.navs.length === navs, 'EP4: opening the form moves to no other page');
    assert(!visibleAll(p.env.tree, (x) => x.props.role === 'dialog' || x.props['aria-modal'] !== undefined).length, 'EP4: no modal');
    const head = visibleAll(form, (x) => hasClass(x, 'explorer-edit-head'))[0];
    const title = head && visibleAll(head, (x) => x.type === 'h2')[0];
    assert(title && flat(vtext(title)) === fill(w.CH15[1], { name: 'Rover' }) && hasClass(title, 'h4'), `EP4: the head .explorer-edit-head holds the h2 "${fill(w.CH15[1], { name: 'Rover' })}" (CH15) in the h4 look (EditWord.dc.html:117-118); got ${show(title && [flat(vtext(title)), title.props.className])}`);
    const table = visibleAll(form, (x) => x.type === 'table')[0];
    assert(table && hasClass(table, 'explorer-field-list') && hasClass(table, 'explorer-edit-table'), `EP4: the rows are the card's own table, table.explorer-field-list.explorer-edit-table (${ADR} Decision 9); got ${show(table && table.props.className)}`);
    const rows = formRows(form);
    const order = rows.map((r) => r.field);
    assert(show(order) === show(DOG_FIELDS), `EP4 (${ADR} Decision 5): the rows, slug, name, description, then the JSON Schema's fields in its order; got ${show(order)}`);
    for (const r of rows) assert(r.th && r.th.props.scope === 'row', `EP4: ${r.field}'s name stands in a th scope="row" (${ADR} Decision 9, EditRow)`);
    const required = fill(w.CH16[1], {});
    for (const f of ['name', 'weight']) assert(visibleAll(rowFor(form, f).th, (x) => flat(vtext(x)) === required).length > 0, `EP4: "${required}" (CH16's edit form) stands under ${f}'s name; its th reads ${show(rowFor(form, f).thText)}`);
    for (const f of ['description', 'breed', 'birthday', 'goodBoy']) assert(!rowFor(form, f).thText.includes(required) || f === 'breed', `EP4: ${f} is not required, so no "${required}"; got ${show(rowFor(form, f).thText)}`);
    assert(!flat(vtext(form)).includes(w.CH16[0]), `EP4: the edit's caption is CH16's second form, never "${w.CH16[0]}"`);
    const slug = rowFor(form, 'slug');
    assert(slug.controls.length === 0 && flat(vtext(slug.td)) === `rover ${w.CH17[1]}`, `EP4: the slug has no input; its row reads "rover ${w.CH17[1]}" (CH17); got ${show(flat(vtext(slug.td)))}`);
    const name = controlFor(form, 'name');
    assert(name && name.type === 'input' && inputValue(name) === 'Rover', `EP4: name is an input holding "Rover"; got ${show(name && [name.type, inputValue(name)])}`);
    const desc = controlFor(form, 'description');
    assert(desc && desc.type === 'textarea' && inputValue(desc) === ROVER_DOG.description, `EP4: description is a text area holding the graph's value; got ${show(desc && [desc.type, inputValue(desc)])}`);
    const bday = controlFor(form, 'birthday');
    assert(bday && bday.type === 'input' && inputValue(bday) === '2021-04-02', `EP4: birthday is an input holding 2021-04-02; got ${show(bday && inputValue(bday))}`);
    assert(flat(vtext(rowFor(form, 'birthday').td)).includes(w.CH28), `EP4: "${w.CH28}" (CH28) stands under the date`);
    const weight = controlFor(form, 'weight');
    assert(weight && inputValue(weight) === '31.5' && weight.props.inputMode === 'decimal', `EP4: weight holds "31.5" with inputMode decimal (EditWord.dc.html:156; story owner decision 5); got ${show(weight && [inputValue(weight), weight.props.inputMode])}`);
    const yn = radiosIn(form, 'goodBoy');
    assert(yn[w.X118[0]] && yn[w.X118[1]] && yn[w.X118[0]].props.checked === true && yn[w.X118[1]].props.checked !== true, `EP4: goodBoy takes "${w.X118[0]}" and "${w.X118[1]}", Yes checked; got ${show(Object.keys(yn))}`);
    const toys = rowFor(form, 'toys');
    assert(toys.controls.length === 0 && /ball/.test(flat(vtext(toys.td))) && /rope/.test(flat(vtext(toys.td))), `EP4: toys, a list, stays as the card reads it, with no input; got ${show(flat(vtext(toys.td)))}`);
    for (const r of rows) assert(monoTexts(r.th).includes(r.field), `EP4: ${r.field}'s name is in mono`);
    const fname = lastFocus(p);
    assert(fname && fname.type === 'input' && fname.props.id === name.props.id, `EP4 (story AC2): focus moves to the first input, name; got ${show(fname && [fname.type, fname.props.id])}`);
    const foot = visibleAll(form, (x) => hasClass(x, 'explorer-edit-foot'))[0];
    assert(foot && buttonNamed(foot, fill(w.CH26[2], { name: 'Rover' })) && buttonNamed(foot, w.CH27), `EP4: the foot .explorer-edit-foot holds "${fill(w.CH26[2], { name: 'Rover' })}" (CH26) and "${w.CH27}" (CH27)`);
    assert(reads(p, 'describe').length === 1 && reads(p, 'describe')[0].query.get('concept') === 'tk-dog', `EP4: describe-concept is read once, for dog, when the form opens (${ADR} Decision 5); got ${show(reads(p, 'describe').map((c) => c.url))}`);
    for (const c of SHARED_15) assert(all(form, (x) => !!x && typeof x === 'object' && !!x.props && hasClass(x, c)).length === 0 && !hasClass(form, c), `EP4 (${ADR} Decision 9; guide decision 38): the edit uses none of story 15's shared classes; it uses ${c}`);
    assert(!flat(vtext(form)).includes('tapestry:') && !flat(vtext(form)).includes(GOLDEN.slice(0, 8)), 'EP4: no "tapestry:" and no raw key shows in the form');
  });
});

test('EP5: a value from another concept: its button, CH255, the chooser, a choice, "Clear breed" and CH257', async () => {
  const w = W();
  const lk = hold();
  await withPage({ answers: { lookup: lk } }, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP5');
    let row = rowFor(form, 'breed');
    let b = row && row.controls.find((c) => c.type === 'button' && c.props['aria-labelledby']);
    assert(b, 'EP5: breed\'s input is a button labelled by aria-labelledby (EditWord.dc.html:150)');
    const reading = fill(w.X145, { '8 characters': GOLDEN.slice(0, 8) });
    assert(flat(vtext(b)) === reading, `EP5 (${ADR} Decision 5): while lookup-nodes is out, the button reads "${reading}" (X145); got ${show(flat(vtext(b)))}`);
    lk.release(null);
    await calm(p);
    form = editForm(p.env.tree);
    row = rowFor(form, 'breed');
    b = row.controls.find((c) => c.type === 'button' && c.props['aria-labelledby']);
    const ids = String(b.props['aria-labelledby']).split(/\s+/);
    const parts = ids.map((id) => byId(p.env.tree, id)).map((x) => (x ? flat(vtext(x)) : null));
    const caption = fill(w.CH255, { concept: 'breed' });
    assert(ids.length === 3 && show(parts) === show(['breed', caption, 'golden retriever']), `EP5 (${ADR} Decision 5): aria-labelledby names the field name, the caption "${caption}" (CH255) and the value; got ${show(parts)}`);
    assert(reads(p, 'lookup').length >= 1, 'EP5: the names are read with lookup-nodes once the form opens');
    const clear = buttonNamed(row.td, fill(w.CH256, { field: 'breed' }));
    assert(clear, `EP5: "${fill(w.CH256, { field: 'breed' })}" (CH256) stands after the button, breed being optional and holding a value`);
    const pair = visibleAll(row.td, (x) => contains(x, b) && contains(x, clear) && x !== row.td)[0];
    assert(pair && /explorer-edit/.test(String(pair.props.className)), `EP5: the button and "Clear breed" stand in one pair (EditWord.dc.html:30's .ew-pair, an .explorer-edit-* class); got ${show(pair && pair.props.className)}`);
    await press(p, b, 'breed\'s button');
    const choices = reads(p, 'choices');
    assert(choices.length === 1 && choices[0].query.get('limit') === '200', `EP5: the chooser reads breed's elements (list-elements, limit 200); got ${show(choices.map((c) => c.url))}`);
    assert(hasText(p.env.tree, w.CH30) && flat(vtext(p.env.tree)).includes(plain(fill(w.CH31, { concept: 'breed' }))), `EP5: the chooser has "${w.CH30}" (CH30) and its caption CH31`);
    const beagle = buttonsIn(p.env.tree).find((x) => flat(vtext(x)).startsWith('Beagle'));
    await press(p, beagle, 'the chooser\'s row Beagle');
    form = editForm(p.env.tree);
    row = rowFor(form, 'breed');
    b = row.controls.find((c) => c.type === 'button' && c.props['aria-labelledby']);
    assert(b && flat(vtext(b)) === 'Beagle', `EP5: after the choice the button reads "Beagle"; got ${show(b && flat(vtext(b)))}`);
    await press(p, buttonNamed(row.td, fill(w.CH256, { field: 'breed' })), '"Clear breed"');
    form = editForm(p.env.tree);
    row = rowFor(form, 'breed');
    b = row.controls.find((c) => c.type === 'button' && c.props['aria-labelledby']);
    assert(b && flat(vtext(b)) === fill(w.CH257, { concept: 'breed' }), `EP5: cleared, the button reads "${fill(w.CH257, { concept: 'breed' })}" (CH257); got ${show(b && flat(vtext(b)))}`);
    assert(!buttonNamed(row.td, fill(w.CH256, { field: 'breed' })), 'EP5: "Clear breed" goes once the field holds no value');
    const f = lastFocus(p);
    assert(f && f.type === 'button' && f.props['aria-labelledby'] === b.props['aria-labelledby'], `EP5 (${ADR} Decision 5): "Clear" moves focus to the button; got ${show(f && [f.type, flat(vtext(f))])}`);
    assert(updates(p).length === 0, 'EP5: choosing and clearing send nothing');
    assert(!flat(vtext(form)).includes('tapestry:'), 'EP5: no "tapestry:" shows');
  });
});

// ── EP6 to EP10: saving ──────────────────────────────────────────────────────────────────────────────────────────

test('EP6: a save sends only what changed; an emptied input sends null; nothing changed sends fields {} and reads CH37', async () => {
  const w = W();
  await withPage({}, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP6');
    await type(p, controlFor(form, 'description'), 'A golden retriever who lives in town.', 'description');
    form = editForm(p.env.tree);
    await type(p, controlFor(form, 'weight'), '32.5', 'weight');
    form = editForm(p.env.tree);
    await type(p, controlFor(form, 'birthday'), '', 'birthday');
    await save(p, 'Rover', 'EP6');
    const u = updates(p);
    assert(u.length === 1 && u[0].method === 'POST' && /application\/json/.test(String(u[0].type)), `EP6: one POST to update-node, as JSON; got ${show(u.map((c) => [c.method, c.type]))}`);
    const want = { node: 'tk-rover', concept: 'tk-dog', fields: { description: 'A golden retriever who lives in town.', weight: 32.5, birthday: null } };
    const got = u[0].body;
    const sortKeys = (o) => Object.fromEntries(Object.keys(o || {}).sort().map((k) => [k, o[k]]));
    assert(got && got.node === want.node && got.concept === want.concept && show(sortKeys(got.fields)) === show(sortKeys(want.fields)) && Object.keys(got).sort().join() === 'concept,fields,node',
      `EP6 (${ADR} Decision 6): only the changed fields, the emptied birthday as null, no name and no tolerate; got ${show(got)}`);
  });
  await withPage({}, async (p) => {
    await openEdit(p, 'Rover', 'EP6');
    await save(p, 'Rover', 'EP6');
    const u = updates(p);
    assert(u.length === 1 && show(u[0].body) === show({ node: 'tk-rover', concept: 'tk-dog', fields: {} }), `EP6 (${ADR} Decision 6): nothing changed sends { node, concept, fields: {} }; got ${show(u.map((c) => c.body))}`);
    assert(!editForm(p.env.tree), 'EP6: unchanged closes the form');
    const t = toastOf(p.env.tree);
    assert(t && flat(vtext(t)).includes(fill(w.CH37, { name: 'Rover' })), `EP6: the toast reads "${fill(w.CH37, { name: 'Rover' })}" (CH37); got ${show(t && flat(vtext(t)))}`);
    assert(t && !linksIn(t).some((a) => flat(vtext(a)) === w.CH34) && buttonsIn(t).length === 1 && flat(vtext(buttonsIn(t)[0])) === w.CH64[0], `EP6: CH37's toast has "${w.CH64[0]}" alone; got ${show(t && [linksIn(t).map((a) => flat(vtext(a))), buttonsIn(t).map(nameOf)])}`);
    assert(focusedOn(p, 'button', fill(w.CH3, { name: 'Rover' })), `EP6: focus returns to CH3; got ${show(lastFocus(p) && flat(vtext(lastFocus(p))))}`);
  });
});

test('EP7: while the save is out the filled button reads CH32 and every control of the form is disabled', async () => {
  const w = W();
  const h = hold();
  await withPage({ answers: { update: h } }, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP7');
    await type(p, controlFor(form, 'description'), 'A busy dog.', 'description');
    await save(p, 'Rover', 'EP7');
    form = editForm(p.env.tree);
    assert(form, 'EP7: the form stays while the save is out');
    const saving = fill(w.CH32[0], { name: 'Rover' });
    assert(buttonNamed(form, saving), `EP7: the filled button reads "${saving}" (CH32); buttons: ${show(buttonsIn(form).map(nameOf))}`);
    const on = visibleAll(form, isControl).filter((c) => !isOff(c));
    assert(on.length === 0, `EP7 (story AC4): every control of the form is disabled; still on: ${show(on.map((c) => [c.type, c.props.id || nameOf(c)]))}`);
    h.release(null);
    await calm(p);
  });
});

test('EP8: saved and shown at once: the form closes, CH33 with CH34 and CH64, the card shows the saved values with no reload', async () => {
  const w = W();
  const fieldsHold = hold();
  let fieldReads = 0;
  const fields = (call) => { fieldReads += 1; return fieldReads === 2 ? fieldsHold : null; };
  await withPage({ answers: { fields } }, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP8');
    const at = p.router.here();
    const navs = p.router.navs.length;
    await type(p, controlFor(form, 'description'), 'A golden retriever who lives in town.', 'description');
    form = editForm(p.env.tree);
    await type(p, controlFor(form, 'birthday'), '', 'birthday');
    form = editForm(p.env.tree);
    await press(p, rowFor(form, 'breed').controls.find((c) => c.type === 'button' && c.props['aria-labelledby']), 'breed\'s button');
    await press(p, buttonsIn(p.env.tree).find((x) => flat(vtext(x)).startsWith('Beagle')), 'Beagle');
    const checksBefore = reads(p, 'check').length;
    const sectionsBefore = reads(p, 'section').length;
    await save(p, 'Rover', 'EP8');
    assert(!editForm(p.env.tree), 'EP8: updated closes the form');
    // The page reads again quietly: while the card's read is out, the title and the old rows stay, with no skeleton.
    assert(h1s(p.env.tree).includes('Rover'), `EP8 (${ADR} Decision 7): the page does not go back to its reading state; titles: ${show(h1s(p.env.tree))}`);
    const card = fieldsCard(p.env.tree);
    assert(card && visibleAll(card, (x) => x.type === 'table').length === 1 && all(card, (x) => !!x && typeof x === 'object' && !!x.props && hasClass(x, 'explorer-skeleton-row')).length === 0,
      'EP8: while the card reads again it keeps its table and shows no skeleton rows (useReadOne\'s again keeps the old value)');
    fieldsHold.release(null);
    await calm(p);
    const t = toastOf(p.env.tree);
    assert(t && t.props.role === 'status' && plain(flat(vtext(t))).includes(plain(fill(w.CH33, { name: 'Rover' }))), `EP8: the toast, role status, reads "${plain(fill(w.CH33, { name: 'Rover' }))}" (CH33); got ${show(t && flat(vtext(t)))}`);
    assert(bolds(t).includes('Saved.'), 'EP8: "Saved." is bold');
    const see = t && linksIn(t).find((a) => flat(vtext(a)) === w.CH34);
    assert(see && String(see.props.href).includes('tk-change-1'), `EP8: "${w.CH34}" (CH34) opens the change entry update-node recorded; got ${show(see && see.props.href)}`);
    const close = t && buttonsIn(t).find((b) => nameOf(b) === fill(w.CH64[1], { name: 'Rover' }));
    assert(close && flat(vtext(close)) === w.CH64[0], `EP8: "${w.CH64[0]}" with the accessible name "${fill(w.CH64[1], { name: 'Rover' })}" (CH64)`);
    assert(focusedOn(p, 'button', fill(w.CH3, { name: 'Rover' })), `EP8 (story AC4): focus returns to CH3; got ${show(lastFocus(p) && flat(vtext(lastFocus(p))))}`);
    const after = fieldsCard(p.env.tree);
    const rowText = (f) => { const r = bodyRows(after).find((x) => x.cells[0] && flat(vtext(x.cells[0])) === f); return r ? r.text[1] : null; };
    assert(rowText('description') === 'A golden retriever who lives in town.', `EP8: the card shows the saved description; got ${show(rowText('description'))}`);
    assert(rowText('birthday') === w.X83, `EP8: the emptied birthday reads "${w.X83}" (X83); got ${show(rowText('birthday'))}`);
    const breedRow = bodyRows(after).find((x) => x.cells[0] && flat(vtext(x.cells[0])) === 'breed');
    assert(breedRow && linksIn(breedRow.cells[1]).some((a) => flat(vtext(a)) === 'Beagle'), `EP8: breed shows the chosen element's name as a link (B12); got ${show(breedRow && breedRow.text)}`);
    assert(p.router.here() === at && p.router.navs.length === navs, `EP8: no navigation and no reload: the address stays ${at}; navigations ${show(p.router.navs.slice(navs))}`);
    assert(reads(p, 'check').length > checksBefore, 'EP8: the mark is judged again, on the saved JSON (check-node read again)');
    assert(reads(p, 'section').length > sectionsBefore, `EP8 (${ADR} Decision 4): describe-section is read again after the save`);
    assert(!secretShown(p.env.tree), 'EP8: none of the operation\'s own words reach the page');
  });
});

test('EP9: a rename: the slug row follows; the title, the trail and the list panel show the new name; the address stays', async () => {
  const w = W();
  await withPage({ panels: true }, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP9');
    const at = p.router.here();
    await type(p, controlFor(form, 'name'), 'Rover Two', 'name');
    form = editForm(p.env.tree);
    const slug = rowFor(form, 'slug');
    assert(slug && flat(vtext(slug.td)).startsWith('rover-two'), `EP9 (story AC2; ${ADR} Decision 5): during a rename the slug row shows the slug the save will leave, rover-two; got ${show(slug && flat(vtext(slug.td)))}`);
    const b = buttonsIn(form).find((x) => /^Save /.test(nameOf(x)));
    await press(p, b, 'the filled button');
    const u = updates(p);
    assert(u.length === 1 && u[0].body.name === 'Rover Two', `EP9: the save sends name "Rover Two"; got ${show(u.map((c) => c.body))}`);
    assert(h1s(p.env.tree).includes('Rover Two'), `EP9: the title reads "Rover Two"; titles: ${show(h1s(p.env.tree))}`);
    const last = p.heres[p.heres.length - 1];
    assert(last && last.key === 'tk-rover' && last.name === 'Rover Two', `EP9: the trail is told the new name (here); last report ${show(last)}`);
    assert(p.panels && p.panels.renames && typeof p.panels.renames.get === 'function' && p.panels.renames.get('tk-rover') === 'Rover Two',
      `EP9 (${ADR} Decision 7): PanelsContext's renames holds the new name for the list panel; usePanels() gives ${show(p.panels && Object.keys(p.panels))}`);
    assert(p.router.here() === at, `EP9: the address stays ${at}; now ${p.router.here()}`);
    const t = toastOf(p.env.tree);
    assert(t && plain(flat(vtext(t))).includes(plain(fill(w.CH33, { name: 'Rover Two' }))), `EP9: the toast names the saved name; got ${show(t && flat(vtext(t)))}`);
    assert(editControl(p.env.tree, 'Rover Two'), `EP9: the control now reads "${fill(w.CH3, { name: 'Rover Two' })}"`);
  });
});

test('EP10: CH258 when the stored copy could not be built: its two forms, between the head and the table, named by CH3; gone after a save that builds it', async () => {
  const w = W();
  await withPage({ refresh: { all: 'kept' } }, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP10');
    await type(p, controlFor(form, 'description'), 'A dog the cache did not take.', 'description');
    await save(p, 'Rover', 'EP10');
    const t = toastOf(p.env.tree);
    assert(t && plain(flat(vtext(t))).includes(plain(fill(w.CH33, { name: 'Rover' }))), `EP10 (${ADR} Decision 7): the toast still reads CH33, which is true; got ${show(t && flat(vtext(t)))}`);
    const card = fieldsCard(p.env.tree);
    const want = fill(w.CH258[0], { name: 'Rover' });
    const line = card && visibleAll(card, (x) => x.type === 'p' && flat(vtext(x)) === want)[0];
    assert(line, `EP10 (CH258, owner decision 2): the card reads "${want}"; the card reads ${show(card && flat(vtext(card)).slice(0, 400))}`);
    const control = editControl(p.env.tree);
    assert(control && line.props.id && control.props['aria-describedby'] === line.props.id, `EP10 (EditWord.dc.html:98): CH3 names the line by aria-describedby; got ${show(control && control.props['aria-describedby'])} for the line's id ${show(line.props.id)}`);
    const table = visibleAll(card, (x) => x.type === 'table')[0];
    const head = visibleAll(card, (x) => hasClass(x, 'explorer-fields-head'))[0];
    const at = (x) => all(card, () => true).indexOf(x);
    assert(head && table && at(head) < at(line) && at(line) < at(table), 'EP10: the line stands between the card\'s head and its table (EditWord.dc.html:101)');
    assert(hasClass(line, 'explorer-fields-why'), `EP10: the line has CH250's look, .explorer-fields-why (EditWord.dc.html:101 draws it as line 100); got ${show(line.props.className)}`);
    const rowsNow = bodyRows(card).map((r) => r.text.join(' | '));
    assert(rowsNow.some((r) => r.includes(ROVER_DOG.description)), `EP10: the card reads the stored copy, from before the change; got ${show(rowsNow)}`);
  });
  await withPage({ refresh: { all: 'kept' } }, async (p) => {
    await openEdit(p, 'Rover', 'EP10');
    await save(p, 'Rover', 'EP10');
    const want = fill(w.CH258[1], { name: 'Rover' });
    assert(visibleAll(fieldsCard(p.env.tree), (x) => x.type === 'p' && flat(vtext(x)) === want).length === 1, `EP10: after a save that changed nothing, the line reads CH258's second form, "${want}"`);
  });
  await withPage({ refresh: { all: 'kept' } }, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP10');
    await type(p, controlFor(form, 'description'), 'Kept once.', 'description');
    await save(p, 'Rover', 'EP10');
    p.G.refresh = { all: 'refreshed' };
    form = await openEdit(p, 'Rover', 'EP10');
    await type(p, controlFor(form, 'description'), 'Built at last.', 'description');
    await save(p, 'Rover', 'EP10');
    const card = fieldsCard(p.env.tree);
    assert(!flat(vtext(card)).includes(fill(w.CH258[0], { name: 'Rover' }).slice(0, 40)), 'EP10: a later save that builds the word takes the line away');
    assert(editControl(p.env.tree) && !editControl(p.env.tree).props['aria-describedby'], 'EP10: CH3 names no line once it is gone');
  });
});

// ── EP11 to EP14: problems and refusals ──────────────────────────────────────────────────────────────────────────

test('EP11 [story 15]: fields that need a change: CH43, CH44 (edit form), CH46; lines under inputs; "Save anyway" resends with tolerate, then CH33 and the Fails mark', async () => {
  const w = W();
  const two = refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: [problem('type', 'dog.weight', { type: 'number' }), problem('format', 'dog.birthday', { format: 'date' })] });
  await withPage({ answers: { update: [two, null] } }, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP11');
    await type(p, controlFor(form, 'weight'), 'about 30', 'weight');
    form = editForm(p.env.tree);
    await type(p, controlFor(form, 'birthday'), 'June 2021', 'birthday');
    await save(p, 'Rover', 'EP11');
    form = editForm(p.env.tree);
    assert(form, 'EP11: the form stays open');
    const panel = panelOf(form);
    const want = plain(fill(w.CH44[0], { n: 2, concept: 'dog', name: 'Rover' }));
    assert(panel && panel.words.includes(w.CH43) && panel.words.includes(want), `EP11 (story AC6): an alert at the top of the form, "${w.CH43}" (CH43) and "${want}" (CH44, its edit form); got ${show(panel && panel.words)}`);
    assert(bolds(panel.alert).includes('dog'), 'EP11: the concept is bold in CH44');
    const anyway = buttonNamed(panel.alert, w.CH46);
    assert(anyway, `EP11: the panel holds "${w.CH46}" (CH46)`);
    const lead = plain(w.CH45.split('{')[0]).trim();
    for (const f of ['weight', 'birthday']) {
      const c = controlFor(form, f);
      const line = c && byId(form, c.props['aria-describedby']);
      assert(c && String(c.props['aria-invalid']) === 'true' && line && flat(vtext(line)).startsWith(lead), `EP11: ${f} carries aria-invalid and names its "${lead}" line by aria-describedby; got ${show(c && [c.props['aria-invalid'], line && flat(vtext(line))])}`);
    }
    const f0 = lastFocus(p);
    assert(f0 && f0.props.id === controlFor(form, 'birthday').props.id, `EP11: focus moves to the first input with a problem, birthday (before weight in the form); got ${show(f0 && f0.props.id)}`);
    assert(inputValue(controlFor(form, 'weight')) === 'about 30', 'EP11: everything typed stays');
    await press(p, anyway, `"${w.CH46}"`);
    const u = updates(p);
    assert(u.length === 2 && u[1].body.tolerate === true && show(u[1].body.fields) === show(u[0].body.fields), `EP11 (${ADR} Decision 8): "Save anyway" resends the same change with tolerate: true; got ${show(u.map((c) => c.body))}`);
    assert(!editForm(p.env.tree), 'EP11: the form closes');
    const t = toastOf(p.env.tree);
    assert(t && plain(flat(vtext(t))).includes(plain(fill(w.CH33, { name: 'Rover' }))), 'EP11: the toast reads CH33');
    assert(visibleAll(p.env.tree, (x) => hasClass(x, 'explorer-title-fail')).length === 1, 'EP11 (story AC6): the word shows its Fails mark for dog, judged on the saved JSON');
  });
  const one = refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: [problem('type', 'dog.weight', { type: 'number' })] });
  await withPage({ answers: { update: one } }, async (p) => {
    const form = await openEdit(p, 'Rover', 'EP11');
    await type(p, controlFor(form, 'weight'), 'about 30', 'weight');
    await save(p, 'Rover', 'EP11');
    const panel = panelOf(editForm(p.env.tree));
    const want = plain(fill(w.CH44oneEdit, { concept: 'dog', name: 'Rover' }));
    assert(panel && panel.words.includes(want), `EP11 (owner decision 3): one field reads CH44's one-field edit form, "${want}"; got ${show(panel && panel.words)}`);
  });
});

test('EP12: bad-name: CH254 under the Name input, aria-invalid and aria-describedby, focus on it, no panel', async () => {
  const w = W();
  await withPage({ answers: { update: refused(400, 'bad-name', { input: 'name' }) } }, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP12');
    await type(p, controlFor(form, 'name'), '!!!', 'name');
    const b = buttonsIn(editForm(p.env.tree)).find((x) => /^Save /.test(nameOf(x)));
    await press(p, b, 'the filled button');
    form = editForm(p.env.tree);
    const name = controlFor(form, 'name');
    const line = name && byId(form, name.props['aria-describedby']);
    assert(name && String(name.props['aria-invalid']) === 'true' && line && flat(vtext(line)) === plain(w.CH254), `EP12 (${ADR} Decision 8): "${plain(w.CH254)}" (CH254) stands under Name, named by its aria-describedby; got ${show(line && flat(vtext(line)))}`);
    assert(bolds(line).includes('Needs a change:'), 'EP12: "Needs a change:" is bold');
    assert(lastFocus(p) && lastFocus(p).props.id === name.props.id, 'EP12: focus moves to Name');
    assert(!alertOf(form) && !buttonNamed(form, w.CH46), 'EP12: no panel and no "Save anyway"');
    assert(inputValue(name) === '!!!', 'EP12: what was typed stays');
  });
});

test('EP13 [story 15]: name-in-use: "{name} keeps its name" and CH49, the concept named from the refusal\'s concepts', async () => {
  const w = W();
  await withPage({ answers: { update: refused(409, 'name-in-use', { input: 'name', concepts: ['tk-dog'] }) } }, async (p) => {
    const form = await openEdit(p, 'Rover', 'EP13');
    await type(p, controlFor(form, 'name'), 'Lucky', 'name');
    await press(p, buttonsIn(editForm(p.env.tree)).find((x) => /^Save /.test(nameOf(x))), 'the filled button');
    const panel = panelOf(editForm(p.env.tree));
    const title = fill(w.CH49[0], { name: 'Rover' });
    const sentence = plain(fill(w.CH49[1], { concept: 'dog', 'new name': 'Lucky' }));
    assert(panel && panel.title === title && panel.words.includes(sentence), `EP13 (${ADR} Decision 8): the panel's title "${title}" and sentence "${sentence}" (CH49); got ${show(panel)}`);
    assert(bolds(panel.alert).includes('dog'), 'EP13: the concept is bold');
    assert(!secretShown(p.env.tree), 'EP13: none of the operation\'s words');
  });
});

test('EP14 [story 15]: the other refusals: CH51, CH47, CH52 with "Try again", CH54 with CH53; everything typed stays', async () => {
  const w = W();
  const cases = [
    ['not-own-node', refused(409, 'not-own-node', { input: 'node' }), plain(fill(w.CH51, { name: 'Rover', 'public key': short(AUTHOR) })), false],
    ['protected-concept', refused(403, 'protected-concept', { concepts: ['tk-dog'] }), plain(fill(w.CH47, { concept: 'dog' })), false],
    ['a 500', R500, w.CH52, true],
    ['a failed fetch', THROW, w.CH52, true],
    ['made-elsewhere', refused(409, 'made-elsewhere', { input: 'node' }), w.CH54, false],
  ];
  for (const [what, answer, sentence, retry] of cases) {
    await withPage({ answers: { update: [answer, null] } }, async (p) => {
      let form = await openEdit(p, 'Rover', 'EP14');
      await type(p, controlFor(form, 'description'), 'Typed before the refusal.', 'description');
      await save(p, 'Rover', 'EP14');
      form = editForm(p.env.tree);
      const panel = panelOf(form);
      const wantTitle = retry ? w.CH506 : w.CH43;
      assert(panel && panel.title === wantTitle && panel.words.includes(sentence), `EP14 (${what}): the panel titled "${wantTitle}" reads "${sentence}"; got ${show(panel)}`);
      assert(inputValue(controlFor(form, 'description')) === 'Typed before the refusal.', `EP14 (${what}): everything typed stays`);
      assert(!secretShown(p.env.tree), `EP14 (${what}): no operation's own words`);
      const again = buttonNamed(panel.alert, w.X33[0]);
      assert(!again, `EP14 (${what}): "${w.X33[0]}" never stands`);
      if (retry) {
        const reloadBtn = buttonNamed(panel.alert, w.CH507);
        assert(reloadBtn, `EP14 (${what}): "${w.CH507}" (CH507) stands`);
        let reloads = 0;
        const prevReload = global.window.location.reload;
        global.window.location.reload = () => { reloads += 1; };
        try {
          await press(p, reloadBtn, `"${w.CH507}"`);
        } finally {
          global.window.location.reload = prevReload;
        }
        assert(reloads === 1 && updates(p).length === 1, `EP14 (${what}): "${w.CH507}" reloads with no second call; reloads=${reloads} updates=${updates(p).length}`);
      }
      if (what === 'made-elsewhere') {
        const d = buttonNamed(panel.alert, w.CH53[0]);
        assert(d, `EP14: "${w.CH53[0]}" (CH53) stands under CH54`);
        await press(p, d, `"${w.CH53[0]}"`);
        const opened = panelOf(editForm(p.env.tree));
        assert(opened.words.includes('made-elsewhere') && !opened.words.includes(SECRET), 'EP14: the disclosure opens the refusal\'s code alone');
      }
    });
  }
});

// ── EP15 to EP17: another author's word, Cancel and keys, "Seen from" ──────────────────────────────────────────────

test('EP15: another author\'s word and firmware\'s: CH21 or CH252, the name plain with CH22, or with CH338 followed by CH330, X142\'s text on the button, no name sent', async () => {
  const w = W();
  // firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 3 and § 6): Bella's line under the name is CH338, in
  // the retired line's place, followed by CH330 for the owner; CH252 stays while the page reads safety on (the
  // context's default, locked, with the owner's role for LockLine).
  const cases = [
    ['tk-rex', 'Rex', fill(w.CH21, { name: 'Rex', 'public key': short(OTHER) }), fill(w.CH22, { name: 'Rex', 'public key': short(OTHER) }), [short(OTHER)], null],
    ['tk-bella', 'Bella', fill(w.CH252, { name: 'Bella' }), fill(w.CH338, { name: 'Bella' }), [], { role: 'owner' }],
  ];
  for (const [k, name, sentence, nameLine, monos, safety] of cases) {
    await withPage({ at: nodePath(k), ...(safety ? { safety } : {}) }, async (p) => {
      let form = await openEdit(p, name, 'EP15');
      const head = visibleAll(form, (x) => hasClass(x, 'explorer-edit-head'))[0];
      assert(head && flat(vtext(head)).includes(sentence), `EP15 (${name}): under the title, "${sentence}"; the head reads ${show(head && flat(vtext(head)))}`);
      for (const m of monos) assert(monoTexts(head).includes(m), `EP15 (${name}): the key is in mono`);
      const row = rowFor(form, 'name');
      if (safety) {
        const inputs = row ? row.controls.filter((c) => !(c.type === 'button' && nameOf(c) === w.CH330)) : null;
        assert(row && inputs.length === 0 && flat(vtext(row.td)).startsWith(name), `EP15 (${name}): the name is plain text, with no input; got ${show(row && [flat(vtext(row.td)), inputs.map((c) => c.type)])}`);
        const lw = lockLineWrong(row.td, nameLine);
        assert(!lw, `EP15 (${name}): under the name, "${nameLine}" (CH338), then what follows (${ADR_SAFETY} § 3 and § 6): ${lw}`);
      } else {
        assert(row && row.controls.length === 0 && flat(vtext(row.td)).startsWith(name) && flat(vtext(row.td)).includes(nameLine), `EP15 (${name}): the name is plain text with "${nameLine}" under it; got ${show(row && flat(vtext(row.td)))}`);
      }
      const first = lastFocus(p);
      assert(first && first.props.id === controlFor(form, 'description').props.id, `EP15 (${name}): focus moves to the first input, description; got ${show(first && [first.type, first.props.id])}`);
      if (k === 'tk-rex') {
        const b = rowFor(form, 'breed').controls.find((c) => c.type === 'button' && c.props['aria-labelledby']);
        assert(b && flat(vtext(b)) === 'some mutt', `EP15 (story AC3, X142): breed's plain text reads on its button until an element is chosen; got ${show(b && flat(vtext(b)))}`);
      }
      await type(p, controlFor(form, 'description'), 'The owner\'s words.', 'description');
      await save(p, name, 'EP15');
      const u = updates(p);
      assert(u.length === 1 && !('name' in u[0].body) && u[0].body.fields.description === 'The owner\'s words.', `EP15 (${name}): the save sends no name; got ${show(u.map((c) => c.body))}`);
    });
  }
});

test('EP16: Cancel throws the changes away and focus returns to CH3; Esc leaves the form open; Enter in a one-line input saves', async () => {
  const w = W();
  await withPage({}, async (p) => {
    let form = await openEdit(p, 'Rover', 'EP16');
    await type(p, controlFor(form, 'description'), 'Thrown away.', 'description');
    form = editForm(p.env.tree);
    await key(p, controlFor(form, 'description'), 'Escape', 'description');
    assert(editForm(p.env.tree), 'EP16 (story AC2): Esc does not close the form');
    await press(p, buttonNamed(editForm(p.env.tree), w.CH27), `"${w.CH27}"`);
    assert(!editForm(p.env.tree) && updates(p).length === 0, 'EP16: Cancel closes the form at once, sending nothing');
    assert(focusedOn(p, 'button', fill(w.CH3, { name: 'Rover' })), 'EP16: focus returns to CH3');
    form = await openEdit(p, 'Rover', 'EP16');
    assert(inputValue(controlFor(form, 'description')) === ROVER_DOG.description, 'EP16: the changes were thrown away: the form opens again with the graph\'s values');
    await type(p, controlFor(form, 'weight'), '33', 'weight');
    await key(p, controlFor(editForm(p.env.tree), 'weight'), 'Enter', 'weight');
    const u = updates(p);
    assert(u.length === 1 && u[0].body.fields.weight === 33, `EP16: Enter in a one-line input presses the filled button; got ${show(u.map((c) => c.body))}`);
  });
});

test('EP17: "Seen from" changed with the form open closes it, asking nothing and sending nothing; the read goes again for the new concept', async () => {
  await withPage({ at: nodePath('tk-max') }, async (p) => {
    await openEdit(p, 'Max', 'EP17');
    const sw = buttonsIn(p.env.tree).find((b) => /^Seen from: /.test(nameOf(b)));
    assert(sw, 'EP17: Max, an element of dog and pet, has the "Seen from" switch');
    await press(p, sw, 'the switch');
    const pet = buttonsIn(p.env.tree).find((b) => hasClass(b, 'explorer-seen-item') && flat(vtext(b)) === 'pet');
    const focusBefore = p.focused.length;
    await press(p, pet, 'pet in the switch');
    assert(!editForm(p.env.tree), `EP17 (${ADR} Decision 9; guide decision 40): the form closes`);
    assert(updates(p).length === 0, 'EP17: nothing is sent');
    assert(!visibleAll(p.env.tree, (x) => x.props.role === 'alertdialog' || x.props.role === 'dialog').length, 'EP17: nothing is asked');
    const r = reads(p, 'section');
    assert(r.length >= 2 && r[r.length - 1].query.get('concept') === 'tk-pet', `EP17: describe-section is read again for pet; got ${show(r.map((c) => c.query.get('concept')))}`);
    const moved = p.focused.slice(focusBefore).filter((x) => /fields$/.test(flat(vtext(x))));
    assert(moved.length === 0, 'EP17: focus is not moved to CH3: it stays on the switch');
  });
});

// ── ES1 to ES3: firmware's elements follow firmware safety (story firmware-safety-switch #3) ────────────────────────

test('ES1: one of firmware\'s elements with safety off: CH3 and no CH337 on the card; the edit has no CH252, no CH338 and no CH337, and the name is an input', async () => {
  const w = W();
  for (const [k, name] of [['tk-bella', 'Bella'], ['tk-fido', 'Fido']]) {
    await withPage({ at: nodePath(k), graph: offGraph(), safety: UNLOCKED }, async (p) => {
      const wrong = [];
      const card = fieldsCard(p.env.tree);
      const w337 = fill(w.CH337, { name, 'concept key': 'dog' });
      assert(card && editControl(p.env.tree, name), `ES1 (${name}): guard: describe-section answers fields yes, as it does with safety off, so the card shows "${fill(w.CH3, { name })}" (CH3); the card reads ${show(card && flat(vtext(card)).slice(0, 300))}`);
      if (squash(vtext(card)).includes(squash(w337))) wrong.push('no CH337 on the card');
      const form = await openEdit(p, name, 'ES1');
      const text = squash(vtext(form));
      const head = visibleAll(form, (x) => hasClass(x, 'explorer-edit-head'))[0];
      if (text.includes(squash(fill(w.CH252, { name })))) wrong.push(`no CH252 under the title: it stands only while the page reads safety on (${ADR_SAFETY} § 3; guide decision 55); the head reads ${show(head && flat(vtext(head)))}`);
      if (text.includes(squash(fill(w.CH338, { name })))) wrong.push('no CH338 under the name');
      if (text.includes(squash(w337))) wrong.push('no CH337 in the form');
      const n = controlFor(form, 'name');
      if (!n || n.type !== 'input' || inputValue(n) !== name || n.props.disabled === true || n.props.readOnly === true) wrong.push(`the name is an input holding ${show(name)}, as for the instance's own element; got ${show(n && [n.type, inputValue(n), n.props.disabled, n.props.readOnly])}`);
      assert(wrong.length === 0, `ES1 (${name}; story AC-6; ${ADR_SAFETY} § 3): ${wrong.join('; ')}`);
    });
  }
});

test('ES2: an edit opened with safety off stays open, with what was typed, when safety comes on; its save meets the lock: CH339 and CH330, with CH340 and a recheck only for a save sent while off', async () => {
  const w = W();
  const typed = 'Typed while safety was off.';
  const sentence = fill(w.CH339[0], { name: 'Fido' });
  const lock = refused(409, 'firmware-node', { input: 'node' });
  const refusalWrong = (p, wrong, ch340) => {
    if (updates(p).length !== 1) wrong.push(`guard: the save went, once; got ${updates(p).length}`);
    const panel = panelOf(editForm(p.env.tree));
    if (!panel) { wrong.push(`the refusal stands in the form, role alert; the form reads ${show(editForm(p.env.tree) && flat(vtext(editForm(p.env.tree))).slice(0, 300))}`); return; }
    if (panel.title !== w.CH43) wrong.push(`under its own title, "${w.CH43}" (CH43); got ${show(panel.title)}`);
    const lw = lockLineWrong(panel.alert, sentence, { ch340 });
    if (lw) wrong.push(`CH339's first form${ch340 ? ', then CH340' : ''}, then CH330 (${ADR_SAFETY} § 5): ${lw}`);
  };
  // Decision 54: the form stays open when safety comes on, and its save, sent while the page reads safety on, meets the
  // lock. The fake answers describe-section as the server does once safety is on again. Its delete check is refused
  // firmware-node whatever the codes, so the page's own check, sent while it read safety off, may call recheck too:
  // count only the calls the save makes.
  const recheck = spy();
  const G = offGraph();
  await withPage({ at: nodePath('tk-fido'), graph: G, answers: { update: lock }, safety: { ...UNLOCKED, recheck } }, async (p) => {
    let form = await openEdit(p, 'Fido', 'ES2');
    await type(p, controlFor(form, 'description'), typed, 'description');
    lockedCodes(G);
    await setSafety(p, { locked: true, on: true, version: 1 });
    form = editForm(p.env.tree);
    assert(form, `ES2 (decision 54; ${ADR_SAFETY} § 4: an open form is never closed by a change): the edit stays open when safety comes on, with version 1; the card reads ${show(fieldsCard(p.env.tree) && flat(vtext(fieldsCard(p.env.tree))).slice(0, 300))}`);
    assert(inputValue(controlFor(form, 'description')) === typed, `ES2 (decision 54): what was typed stays: description holds ${show(typed)}; got ${show(inputValue(controlFor(form, 'description')))}`);
    const before = recheck.calls;
    await save(p, 'Fido', 'ES2');
    const wrong = [];
    refusalWrong(p, wrong, false);
    if (squash(vtext(p.env.tree)).includes(squash(w.CH340))) wrong.push(`no CH340: the save went while the page read safety on (${ADR_SAFETY}, sub-choice 3)`);
    if (recheck.calls !== before) wrong.push(`the save calls no recheck: a lock refusal while the page reads safety on is expected (${ADR_SAFETY} § 5); it called ${recheck.calls - before} time(s)`);
    assert(wrong.length === 0, `ES2 (a save sent after safety came on; story AC-12): ${wrong.join('; ')}`);
  });
  // The same refusal on a save sent while the page read safety off: the switch has moved since, elsewhere.
  const recheck2 = spy();
  await withPage({ at: nodePath('tk-fido'), graph: offGraph(), answers: { update: lock }, safety: { ...UNLOCKED, recheck: recheck2 } }, async (p) => {
    const form = await openEdit(p, 'Fido', 'ES2');
    await type(p, controlFor(form, 'description'), typed, 'description');
    const before2 = recheck2.calls;
    await save(p, 'Fido', 'ES2');
    const wrong = [];
    refusalWrong(p, wrong, true);
    if (recheck2.calls - before2 !== 1) wrong.push(`the save calls recheck once: the page had read safety off, so it reads the switch again (${ADR_SAFETY} § 5); it called ${recheck2.calls - before2} time(s)`);
    assert(wrong.length === 0, `ES2 (a save sent while the page read safety off; story AC-12): ${wrong.join('; ')}`);
  });
});

test('ES3: a change of firmware safety (version 1) sends describe-section again, and the card follows its answer; a new value with the same version sends nothing', async () => {
  const w = W();
  const G = makeGraph();
  await withPage({ at: nodePath('tk-fido'), graph: G, safety: { role: 'owner' } }, async (p) => {
    const first = reads(p, 'section').length;
    assert(first === 1, `ES3: guard: one describe-section read as the page opens; got ${first}`);
    await setSafety(p, {});
    assert(reads(p, 'section').length === first, `ES3: a new value with the same version sends nothing: the page follows a rising version alone (${ADR_SAFETY} § 1, useSafetyFollow); got ${reads(p, 'section').length - first} more`);
    unlockedCodes(G);
    await setSafety(p, { locked: false, on: false, version: 1 });
    const more = reads(p, 'section').length - first;
    assert(more >= 1, `ES3 (story AC-5; ${ADR_SAFETY} § 4: WordPage calls refreshWord(), which reads describe-section again): once version rises, describe-section is read again; got ${more} more`);
    const card = fieldsCard(p.env.tree);
    const w337 = fill(w.CH337, { name: 'Fido', 'concept key': 'dog' });
    assert(card && editControl(p.env.tree, 'Fido') && !squash(vtext(card)).includes(squash(w337)), `ES3 (story AC-5): the card follows the new answer, fields yes: "${fill(w.CH3, { name: 'Fido' })}" (CH3) in CH337's place, with no reload; the card reads ${show(card && flat(vtext(card)).slice(0, 300))}`);
  });
});

test('ES4: an edit opened with safety on follows safety going off: no CH252, no CH338 and no CH330, the name becomes an input, what was typed stays, and focus stays put', async () => {
  const w = W();
  const typed = 'Typed while safety was on.';
  const G = makeGraph();
  await withPage({ at: nodePath('tk-bella'), graph: G, safety: { role: 'owner' } }, async (p) => {
    let form = await openEdit(p, 'Bella', 'ES4');
    const text0 = squash(vtext(form));
    const row0 = rowFor(form, 'name');
    const inputs0 = row0 ? row0.controls.filter((c) => !(c.type === 'button' && nameOf(c) === w.CH330)) : null;
    assert(text0.includes(squash(fill(w.CH252, { name: 'Bella' }))) && !lockLineWrong(row0 && row0.td, fill(w.CH338, { name: 'Bella' })) && inputs0 && inputs0.length === 0, `ES4: guard: opened while the page reads safety on, Bella's edit holds CH252, CH338 followed by CH330, and a plain name; the form reads ${show(flat(vtext(form)).slice(0, 300))}`);
    await type(p, controlFor(form, 'description'), typed, 'description');
    const focusBefore = p.focused.length;
    unlockedCodes(G);
    await setSafety(p, { locked: false, on: false, version: 1 });
    form = editForm(p.env.tree);
    assert(form, `ES4 (decision 54): the edit stays open when safety goes off; the card reads ${show(fieldsCard(p.env.tree) && flat(vtext(fieldsCard(p.env.tree))).slice(0, 300))}`);
    const wrong = [];
    const text = squash(vtext(form));
    if (text.includes(squash(fill(w.CH252, { name: 'Bella' })))) wrong.push(`no CH252 under the title: with safety off it is the form of the instance's own element (decision 55; ${ADR_SAFETY} § 3)`);
    if (text.includes(squash(fill(w.CH338, { name: 'Bella' })))) wrong.push('no CH338 under the name');
    if (buttonsIn(form).some((b) => nameOf(b) === w.CH330)) wrong.push(`no "${w.CH330}" (CH330) in the form`);
    const n = controlFor(form, 'name');
    if (!n || n.type !== 'input' || inputValue(n) !== 'Bella' || n.props.disabled === true || n.props.readOnly === true) wrong.push(`the name is an input holding "Bella", as for the instance's own element; got ${show(n && [n.type, inputValue(n), n.props.disabled, n.props.readOnly])}`);
    if (inputValue(controlFor(form, 'description')) !== typed) wrong.push(`what was typed stays: description holds ${show(typed)}; got ${show(inputValue(controlFor(form, 'description')))}`);
    if (p.focused.length !== focusBefore) wrong.push(`the change moves no focus: it stays where the owner pressed the switch; it moved to ${show(p.focused.slice(focusBefore).map((x) => [x.type, x.props.id]))}`);
    assert(wrong.length === 0, `ES4 (story AC-5; the guide's table: "the form of the instance's own element"; ${ADR_SAFETY} § 4, decision 54 keeps a form only from what would close it): ${wrong.join('; ')}`);
    // And back on: the new answer would take the name's input away, so the form keeps the one it holds (decision 54).
    await type(p, controlFor(form, 'name'), 'Bella Two', 'name');
    lockedCodes(G);
    await setSafety(p, { locked: true, on: true, version: 2 });
    form = editForm(p.env.tree);
    const n2 = form && controlFor(form, 'name');
    assert(n2 && n2.type === 'input' && inputValue(n2) === 'Bella Two' && inputValue(controlFor(form, 'description')) === typed, `ES4 (decision 54; ${ADR_SAFETY} § 4): safety coming back on closes nothing in the form: the name stays an input holding "Bella Two", and description what was typed; got ${show(n2 && [n2.type, inputValue(n2)])}, the form reads ${show(form && flat(vtext(form)).slice(0, 300))}`);
  });
});

// ── EP18: the files ──────────────────────────────────────────────────────────────────────────────────────────────

/** The CSS's rules, innermost first: [{ selector, body, media }], media the @media condition a rule sits in, or null. */
function cssRules(css) {
  const out = [];
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  const walk = (end, media) => {
    while (i < end) {
      const open2 = src.indexOf('{', i);
      if (open2 < 0 || open2 >= end) { i = end; return; }
      const head = src.slice(i, open2).trim();
      if (head.startsWith('@media')) {
        let depth = 1;
        let j = open2 + 1;
        while (j < src.length && depth) { if (src[j] === '{') depth += 1; else if (src[j] === '}') depth -= 1; j += 1; }
        i = open2 + 1;
        walk(j - 1, head);
        i = j;
        continue;
      }
      const close = src.indexOf('}', open2);
      out.push({ selector: head.split(';').pop().trim(), body: src.slice(open2 + 1, close), media });
      i = close + 1;
    }
  };
  walk(src.length, null);
  return out;
}

test('EP18: explorer.css\'s edit block is built to EditWord.dc.html\'s CSS, tokens only, narrow at max-width 1023px; the pieces the ADR names exist', () => {
  const css = fs.readFileSync(CSS, 'utf8');
  const rules = cssRules(css);
  const wrong = [];
  const find = (re, media = null) => rules.filter((r) => re.test(r.selector) && (media === null ? !r.media : r.media && media.test(r.media)));
  const want = (what, re, bodyRes, media = null) => {
    const rs = find(re, media);
    if (!rs.length) { wrong.push(`no rule for ${what}`); return; }
    const body = rs.map((r) => r.body).join(';');
    for (const b of bodyRes) if (!b.test(body)) wrong.push(`${what}: ${b} (got ${show(body.replace(/\s+/g, ' ').trim())})`);
  };
  // EditWord.dc.html:95: the reading head with CH3.
  want('.explorer-fields-head (EditWord.dc.html:95)', /\.explorer-fields-head\b(?![-\w])/, [/padding:\s*var\(--space-2\)\s+var\(--space-2\)\s+var\(--space-2\)\s+var\(--space-4\)/, /display:\s*flex/, /justify-content:\s*space-between/, /align-items:\s*center/]);
  // EditWord.dc.html:100-101: the CH250 line (and CH337's, in the place firmware-safety-switch #3 retired), and CH258's.
  want('.explorer-fields-why (EditWord.dc.html:100)', /\.explorer-fields-why\b/, [/margin:\s*0\b/, /padding:\s*0\s+var\(--space-4\)\s+var\(--space-3\)/]);
  // EditWord.dc.html:117: the edit's head.
  want('.explorer-edit-head (EditWord.dc.html:117)', /\.explorer-edit-head\b/, [/padding:\s*var\(--space-4\)/, /flex-direction:\s*column/, /gap:\s*var\(--space-2\)/]);
  // EditWord.dc.html:22-23: the inputs, .inp, and a field with a problem.
  want('the edit\'s inputs (EditWord.dc.html:22, .inp)', /\.explorer-edit-form\s+\.explorer-input\b|\.explorer-edit-form\s+input\b/, [/width:\s*100%/, /min-height:\s*(44px|var\(--control-h\))/, /padding:\s*0\s+var\(--space-3\)/, /border:\s*1px\s+solid\s+hsl\(var\(--muted-foreground\)\)/, /border-radius:\s*var\(--radius-md\)/, /background:\s*hsl\(var\(--card\)\)/]);
  want('an input with a problem (EditWord.dc.html:23)', /\.explorer-edit-form[^{]*\[aria-invalid="?true"?\]/, [/border:\s*2px\s+solid\s+hsl\(var\(--foreground\)\)/]);
  // EditWord.dc.html:148: the text area's own padding.
  want('the edit\'s text area (EditWord.dc.html:148)', /\.explorer-edit-form\s+(\.explorer-textarea|textarea)\b/, [/padding:\s*var\(--space-2\)\s+var\(--space-3\)/]);
  // EditWord.dc.html:30-31: the button and "Clear" pair, and the lines.
  const pair = rules.filter((r) => /\.explorer-edit-[\w-]+/.test(r.selector) && !r.media && /flex-wrap:\s*wrap/.test(r.body) && /gap:\s*var\(--space-2\)/.test(r.body) && /align-items:\s*center/.test(r.body));
  if (!pair.length) wrong.push('no .explorer-edit-* rule draws the pair (EditWord.dc.html:30: flex, wrap, centred, gap --space-2)');
  const line = rules.filter((r) => /\.explorer-edit-[\w-]+/.test(r.selector) && !r.media && /margin:\s*var\(--space-1\)\s+0\s+0/.test(r.body));
  if (!line.length) wrong.push('no .explorer-edit-* rule draws a line under an input (EditWord.dc.html:31: margin --space-1 0 0)');
  // EditWord.dc.html:180: the foot.
  want('.explorer-edit-foot (EditWord.dc.html:180)', /\.explorer-edit-foot\b/, [/padding:\s*var\(--space-2\)\s+var\(--space-4\)\s+var\(--space-4\)/, /border-top:\s*1px\s+solid\s+hsl\(var\(--border\)\)/]);
  // EditWord.dc.html:123/129 and FieldProblems.dc.html:64: the panel's margin, already on .explorer-fields .explorer-failure.
  want('the failure panel in the card (EditWord.dc.html:123; FieldProblems.dc.html:64)', /\.explorer-fields\s+\.explorer-failure\b/, [/margin:\s*0\s+var\(--space-4\)\s+var\(--space-4\)/]);
  // ADR 0020 Decision 9: the table's cells wrap.
  want('.explorer-edit-table cells', /\.explorer-edit-table\s+(th|td)/, [/white-space:\s*normal/]);
  // EditWord.dc.html:40-45: under 1024 px the rows stack and the pair stands in a column.
  const narrow = rules.filter((r) => r.media && /max-width:\s*1023px/.test(r.media) && /explorer-edit/.test(r.selector));
  if (!narrow.length) wrong.push('no .explorer-edit-* rule under @media (max-width: 1023px) (EditWord.dc.html:40)');
  else if (!narrow.some((r) => /flex-direction:\s*column/.test(r.body) && /align-items:\s*stretch/.test(r.body))) wrong.push('under 1023px the pair stands in a column, stretched (EditWord.dc.html:43)');
  // The block: tokens only, no motion, none of story 15's four classes.
  const block = rules.filter((r) => /explorer-edit-|explorer-fields-head|explorer-fields-why/.test(r.selector));
  const colors = block.map((r) => r.body).join(';').match(/#[0-9a-fA-F]{3,8}\b|rgba?\((?!var\()|hsla?\((?!var\()/g) || [];
  if (colors.length) wrong.push(`the edit block uses tokens alone; got ${show(colors)}`);
  if (block.some((r) => /transition|animation/.test(r.body))) wrong.push('no motion in the edit block');
  const shared = block.filter((r) => /explorer-change-form|explorer-change-fields|explorer-change-title|explorer-change-failure/.test(r.selector));
  if (shared.length) wrong.push(`the edit block hangs no rule off story 15's four shared classes; got ${show(shared.map((r) => r.selector))}`);
  // The pieces the ADR names (Decision 9, Implementation notes).
  const src = (f) => (fs.existsSync(path.join(EXPLORER, f)) ? fs.readFileSync(path.join(EXPLORER, f), 'utf8') : '');
  if (!fs.existsSync(path.join(EXPLORER, 'EditWordFields.jsx'))) wrong.push('EditWordFields.jsx holds the edit (Decision 9)');
  if (!/layout/.test(src('ChangeForm.jsx')) || !/explorer-edit-form/.test(src('ChangeForm.jsx'))) wrong.push('ChangeForm.jsx takes layout, its table layout a form.explorer-edit-form');
  if (!/export\s+(function|const)\s+FieldControl\b|export\s*\{[^}]*\bFieldControl\b/.test(src('FieldInput.jsx'))) wrong.push('FieldInput.jsx exports FieldControl');
  if (!/onSaveAnyway/.test(src('ChangeFailure.jsx'))) wrong.push('ChangeFailure.jsx takes onSaveAnyway');
  if (!/\bsentence\b/.test(src('ChangeFailure.jsx'))) wrong.push('ChangeFailure.jsx takes sentence (story 15\'s; this story adds it if 15 has not landed)');
  if (!/renamed/.test(src('PanelsContext.jsx')) || !/renames/.test(src('ListPanel.jsx'))) wrong.push('PanelsContext gains renamed, and ListPanel shows renames');
  if (!/\bagain\b/.test(src('readAll.js'))) wrong.push('useReadOne takes again');
  if (!/export\s+(function|const)\s+Value\b|export\s*\{[^}]*\bValue\b/.test(src('WordFields.jsx'))) wrong.push('WordFields.jsx exports Value');
  assert(wrong.length === 0, `EP18 (${ADR} Decision 9; EditWord.dc.html's CSS): ${wrong.join('; ')}`);
});

// ── EWL1 to EWL6: the load-bearing edit card (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 2a) ────

const LB_ADR = 'ADR firmware-safety-switch/0004';
const RT = SUPERSET_OF.name;
const RT_AT = nodePath('tk-superset-of');
const OLD_ALIAS = SUPERSET_OF.alias;
const NEW_ALIAS = 'IS_SUPERSET_OF';
const TYPED_DESC = 'Typed with the alias.';
/** update-node's load-bearing refusal, as story 4's server gives it (plan, "The refusal"). */
const lbRefusal = (fields) => refused(409, 'load-bearing', { input: 'acceptBreaking', loadBearing: 'relationship-type', fields });
/** The load-bearing edit card: its root carries explorer-load-bearing-edit (plan, "The pages"). */
const lbCard = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-load-bearing-edit'))[0] || null;
const ord = (tree, x) => all(tree, () => true).indexOf(x);
/** The deepest visible element whose words are `s`. */
function deepest(scope, s) {
  const hits = visibleAll(scope, (x) => flat(vtext(x)) === s);
  return hits.find((x) => !hits.some((y) => y !== x && contains(x, y))) || null;
}
const isFilled = (b) => !!b && b.props['data-ds'] === 'Button' && b.props['data-variant'] === 'primary';
const redIn = (scope) => all(scope, (x) => !!x && typeof x === 'object' && !!x.props && (hasClass(x, 'explorer-failure') || /destructive|danger/.test(String(x.props.className || '')))).length > 0;
const alertsIn = (scope) => all(scope, (x) => !!x && typeof x === 'object' && !!x.props && x.props.role === 'alert').length;
/** Open "is a superset of"'s edit, type each { field: value } in order, and save. */
async function saveTyped(p, typed, what) {
  await openEdit(p, RT, what);
  for (const [field, value] of Object.entries(typed)) {
    const form = editForm(p.env.tree);
    const c = controlFor(form, field);
    assert(c, `${what}: guard: the form has an input for ${field}; its rows: ${show(formRows(form).map((r) => r.field))}`);
    await type(p, c, value, field);
  }
  await save(p, RT, what);
  return p.env.tree;
}
const ON_RT = (answers) => ({ at: RT_AT, graph: offGraph(), safety: UNLOCKED, answers });
const formWords = (p) => show(editForm(p.env.tree) && flat(vtext(editForm(p.env.tree))).slice(0, 400));

test('EWL1: a save of the alias refused load-bearing: no toast and no panel; the card in the form, CH345\'s title focused, its alias sentence with the old and new alias in mono, the filled CH346 then CH347; no red; what was typed stays', async () => {
  const w = W();
  await withPage(ON_RT({ update: [lbRefusal(['alias']), null] }), async (p) => {
    const wrong = [];
    await saveTyped(p, { description: TYPED_DESC, alias: NEW_ALIAS }, 'EWL1');
    const form = editForm(p.env.tree);
    assert(form, `EWL1: guard: the form stays open after the refusal; the card reads ${show(fieldsCard(p.env.tree) && flat(vtext(fieldsCard(p.env.tree))).slice(0, 300))}`);
    if (updates(p).length !== 1) wrong.push(`guard: the save went once; got ${updates(p).length}`);
    if (toastOf(p.env.tree)) wrong.push('no toast');
    if (alertsIn(form)) wrong.push(`no failure panel and no role="alert" in the form; got ${show(flat(vtext(alertOf(form))))}`);
    const card = lbCard(p.env.tree);
    if (!card) wrong.push(`the load-bearing card (.explorer-load-bearing-edit) stands at the form's top, in the panel's place; the form reads ${formWords(p)}`);
    else {
      if (!contains(form, card)) wrong.push('the card stands inside the edit form');
      const table = visibleAll(form, (x) => x.type === 'table')[0];
      if (table && !(ord(form, card) < ord(form, table))) wrong.push('the card stands at the form\'s top, before its fields');
      if (card.props.role === 'alert' || alertsIn(card)) wrong.push('the card has no role="alert"');
      const titleText = fill(w.CH345[0], { field: 'alias', name: RT });
      const title = deepest(card, titleText);
      if (!title) wrong.push(`its title "${titleText}" (CH345); the card reads ${show(flat(vtext(card)))}`);
      else {
        if (title.props.tabIndex !== -1) wrong.push(`the title takes focus (tabIndex -1); got ${show(title.props.tabIndex)}`);
        const f = lastFocus(p);
        if (!f || flat(vtext(f)) !== titleText) wrong.push(`focus moves to the card's title; got ${show(f && [f.type, flat(vtext(f))])}`);
      }
      const sentence = plain(fill(w.CH345[2], { name: RT, old: OLD_ALIAS, new: NEW_ALIAS }));
      if (!deepest(card, sentence)) wrong.push(`CH345's sentence for the alias: ${show(sentence)}; the card reads ${show(flat(vtext(card)))}`);
      const mono = monoTexts(card);
      if (!mono.includes(OLD_ALIAS) || !mono.includes(NEW_ALIAS)) wrong.push(`the alias the graph holds and the one typed stand in mono; got ${show(mono)}`);
      const go = buttonNamed(card, fill(w.CH346, { field: 'alias' }));
      const keep = buttonNamed(card, w.CH347);
      if (!isFilled(go)) wrong.push(`"${fill(w.CH346, { field: 'alias' })}" (CH346), the design system's filled button`);
      if (!keep) wrong.push(`"${w.CH347}" (CH347)`);
      else if (go && !(ord(card, go) < ord(card, keep))) wrong.push('CH347 follows CH346');
      if (redIn(card)) wrong.push('no red: no failure or destructive class in the card');
    }
    const after = editForm(p.env.tree);
    if (inputValue(controlFor(after, 'alias')) !== NEW_ALIAS || inputValue(controlFor(after, 'description')) !== TYPED_DESC) wrong.push(`the form keeps what was typed; alias ${show(inputValue(controlFor(after, 'alias')))}, description ${show(inputValue(controlFor(after, 'description')))}`);
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `EWL1 (story AC-3 and AC-12; ${LB_ADR} § 2a; guide, "Story 4: the load-bearing confirm", an edit): ${wrong.join('; ')}`);
  });
});

test('EWL2: "Change the alias anyway" sends the last body again with acceptBreaking: true, its other fields with it; updated shows CH33\'s toast', async () => {
  const w = W();
  await withPage(ON_RT({ update: [lbRefusal(['alias']), null] }), async (p) => {
    const wrong = [];
    await saveTyped(p, { description: TYPED_DESC, alias: NEW_ALIAS }, 'EWL2');
    const card = lbCard(p.env.tree);
    const go = card && buttonNamed(card, fill(w.CH346, { field: 'alias' }));
    assert(go, `EWL2 (story AC-4): the card holds "${fill(w.CH346, { field: 'alias' })}" (CH346); the form reads ${formWords(p)}`);
    await press(p, go, `"${fill(w.CH346, { field: 'alias' })}"`);
    const u = updates(p);
    if (u.length !== 2) wrong.push(`one save more; got ${u.length} in all`);
    else {
      if (canon(u[1].body) !== canon({ ...u[0].body, acceptBreaking: true })) wrong.push(`it sends the last body with acceptBreaking: true: ${show({ ...u[0].body, acceptBreaking: true })}; got ${show(u[1].body)}`);
      const fields = (u[1].body && u[1].body.fields) || {};
      if (fields.alias !== NEW_ALIAS || fields.description !== TYPED_DESC) wrong.push(`everything the form holds goes with it, the description included; got ${show(fields)}`);
    }
    const t = toastOf(p.env.tree);
    if (!t || !plain(flat(vtext(t))).includes(plain(fill(w.CH33, { name: RT })))) wrong.push(`updated: the toast reads "${plain(fill(w.CH33, { name: RT }))}" (CH33), as any save's; got ${show(t && flat(vtext(t)))}`);
    if (editForm(p.env.tree)) wrong.push('updated: the form closes');
    if (lbCard(p.env.tree)) wrong.push('updated: no card stands');
    assert(wrong.length === 0, `EWL2 (story AC-4; ${LB_ADR} § 2a: "Change … anyway" re-sends the last body with acceptBreaking, as "Save anyway" re-sends with tolerate): ${wrong.join('; ')}`);
  });
});

test('EWL3: "Keep editing" and Esc each send nothing and close the card; what was typed stays, focus goes to the alias input, and the next Save sends again without acceptBreaking', async () => {
  const w = W();
  const wrong = [];
  // Esc on the card keeps, as "Keep editing" does (guide, "Esc in either card keeps"; review round 1, finding 11).
  const ways = {
    'Keep editing': async (p, card) => {
      const keep = buttonNamed(card, w.CH347);
      assert(keep, `the card holds "${w.CH347}" (CH347); the form reads ${formWords(p)}`);
      await press(p, keep, `"${w.CH347}"`);
    },
    Esc: async (p, card) => {
      const title = deepest(card, fill(w.CH345[0], { field: 'alias', name: RT }));
      assert(title, `the card's title "${fill(w.CH345[0], { field: 'alias', name: RT })}" (CH345); the card reads ${show(flat(vtext(card)))}`);
      await key(p, title, 'Escape', 'the card\'s title');
    },
  };
  for (const [how, act] of Object.entries(ways)) {
    try {
      await withPage(ON_RT({ update: [lbRefusal(['alias']), null] }), async (p) => {
        await saveTyped(p, { description: TYPED_DESC, alias: NEW_ALIAS }, `EWL3 ${how}`);
        const card = lbCard(p.env.tree);
        assert(card, `the load-bearing card stands after the refusal; the form reads ${formWords(p)}`);
        const sent = p.f.calls.filter((c) => c.method !== 'GET').length;
        await act(p, card);
        if (p.f.calls.filter((c) => c.method !== 'GET').length !== sent) wrong.push(`${how} sends nothing`);
        if (lbCard(p.env.tree)) wrong.push(`${how} closes the card`);
        const form = editForm(p.env.tree);
        if (!form) { wrong.push(`${how}: the form stays open`); return; }
        const alias = controlFor(form, 'alias');
        if (inputValue(alias) !== NEW_ALIAS || inputValue(controlFor(form, 'description')) !== TYPED_DESC) wrong.push(`${how}: what was typed stays; alias ${show(inputValue(alias))}`);
        const f = lastFocus(p);
        if (!f || !alias || f.type !== alias.type || f.props.id !== alias.props.id) wrong.push(`${how}: focus goes to the alias input, the first field the refusal names; got ${show(f && [f.type, f.props.id, flat(vtext(f))])}`);
        await save(p, RT, `EWL3 ${how}`);
        const u = updates(p);
        if (u.length !== 2) wrong.push(`${how}: the next Save sends again; got ${u.length} saves in all`);
        else if (Object.prototype.hasOwnProperty.call(u[1].body || {}, 'acceptBreaking')) wrong.push(`${how}: the next Save sends no acceptBreaking; got ${show(u[1].body)}`);
      });
    } catch (err) { wrong.push(`${how}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `EWL3 (story AC-4 and AC-12; ${LB_ADR} § 2a; guide, "Esc in either card keeps"): ${wrong.join('; ')}`);
});

test('EWL4: a rename with a new alias, refused for slug and alias: CH354\'s title with "slug and alias", CH345\'s slug sentence then its alias sentence, CH354\'s button, then CH347', async () => {
  const w = W();
  const NEW_NAME = 'is superset of';
  // The slug the form shows for the new name: the section's slug follows the name (EP9's rule; explorerChange.editSlug).
  const NEW_SLUG = 'is-superset-of';
  await withPage(ON_RT({ update: [lbRefusal(['slug', 'alias']), null] }), async (p) => {
    const wrong = [];
    await saveTyped(p, { name: NEW_NAME, alias: NEW_ALIAS }, 'EWL4');
    const card = lbCard(p.env.tree);
    if (!card) { wrong.push(`the load-bearing card (.explorer-load-bearing-edit) stands at the form's top; the form reads ${formWords(p)}`); assert(false, `EWL4 (story AC-3; guide decision 72): ${wrong.join('; ')}`); }
    const fields = 'slug and alias';
    const titleText = fill(w.CH354[0], { fields, name: RT });
    const title = deepest(card, titleText);
    if (!title) wrong.push(`its title "${titleText}" (CH354); the card reads ${show(flat(vtext(card)))}`);
    const slugLine = deepest(card, plain(fill(w.CH345[1], { name: RT, old: SUPERSET_OF.slug, new: NEW_SLUG })));
    const aliasLine = deepest(card, plain(fill(w.CH345[2], { name: RT, old: OLD_ALIAS, new: NEW_ALIAS })));
    if (!slugLine) wrong.push(`CH345's slug sentence, with ${SUPERSET_OF.slug} and ${NEW_SLUG}: ${show(plain(fill(w.CH345[1], { name: RT, old: SUPERSET_OF.slug, new: NEW_SLUG })))}`);
    if (!aliasLine) wrong.push(`CH345's alias sentence: ${show(plain(fill(w.CH345[2], { name: RT, old: OLD_ALIAS, new: NEW_ALIAS })))}`);
    if (slugLine && aliasLine && !(ord(card, slugLine) < ord(card, aliasLine))) wrong.push('the slug\'s sentence comes first, in the order slug, alias, category');
    if (title && slugLine && !(ord(card, title) < ord(card, slugLine))) wrong.push('the sentences stand under the title');
    const go = buttonNamed(card, fill(w.CH354[1], { fields }));
    const keep = buttonNamed(card, w.CH347);
    if (!isFilled(go)) wrong.push(`"${fill(w.CH354[1], { fields })}" (CH354), the filled button`);
    if (buttonNamed(card, fill(w.CH346, { field: 'slug' })) || buttonNamed(card, fill(w.CH346, { field: 'alias' }))) wrong.push('no CH346: one card, one button for both fields');
    if (!keep) wrong.push(`"${w.CH347}" (CH347)`);
    else if (go && !(ord(card, go) < ord(card, keep))) wrong.push('CH347 follows the filled button');
    assert(wrong.length === 0, `EWL4 (story AC-3; ${LB_ADR} § 2a; guide decision 72): ${wrong.join('; ')}`);
  });
});

test('EWL5: after "Change the alias anyway", a lock refusal shows story 3\'s lock panel, a 500 the usual panel with CH52, name-in-use CH49; no card shows again', async () => {
  const w = W();
  const wrong = [];
  const variants = [
    ['refused firmware-node', refused(409, 'firmware-node', { input: 'node' }), (panel) => {
      if (panel.title !== w.CH43) return `under "${w.CH43}" (CH43); got ${show(panel.title)}`;
      return lockLineWrong(panel.alert, fill(w.CH339[0], { name: RT }), { ch340: true });
    }],
    ['a 500', R500, (panel) => (panel.title === w.CH506 && panel.words.includes(w.CH52) ? null : `"${w.CH506}" (CH506) over "${w.CH52}" (CH52); got ${show(panel.words)}`)],
    ['name-in-use', refused(409, 'name-in-use', { input: 'name', concepts: ['tk-reltype'] }), (panel) => {
      const title = fill(w.CH49[0], { name: RT });
      const sentence = plain(fill(w.CH49[1], { concept: REL_TYPE.name, 'new name': RT }));
      return panel.title === title && panel.words.includes(sentence) ? null : `"${title}" over "${sentence}" (CH49); got ${show(panel)}`;
    }],
  ];
  for (const [what, answer, check] of variants) {
    try {
      await withPage(ON_RT({ update: [lbRefusal(['alias']), answer] }), async (p) => {
        await saveTyped(p, { alias: NEW_ALIAS }, `EWL5 ${what}`);
        const card = lbCard(p.env.tree);
        const go = card && buttonNamed(card, fill(w.CH346, { field: 'alias' }));
        if (!go) { wrong.push(`${what}: the card holds "${fill(w.CH346, { field: 'alias' })}" (CH346); the form reads ${formWords(p)}`); return; }
        await press(p, go, `"${fill(w.CH346, { field: 'alias' })}"`);
        if (updates(p).length !== 2) wrong.push(`${what}: guard: CH346 sent the save again; got ${updates(p).length} saves`);
        const panel = panelOf(editForm(p.env.tree));
        if (!panel) { wrong.push(`${what}: the panel that refusal shows today stands in the form; the form reads ${formWords(p)}`); return; }
        const c = check(panel);
        if (c) wrong.push(`${what}: ${c}`);
        if (lbCard(p.env.tree)) wrong.push(`${what}: no load-bearing card shows again`);
      });
    } catch (err) { wrong.push(`${what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `EWL5 (story AC-6; ${LB_ADR} § 2a; ${ADR_SAFETY} § 5): ${wrong.join('; ')}`);
});

test('EWL6: a refusal other than load-bearing shows the usual panel, and a description change saves with no card and no acceptBreaking', async () => {
  const w = W();
  const wrong = [];
  await withPage(ON_RT({ update: refused(409, 'made-elsewhere', { input: 'node' }) }), async (p) => {
    await saveTyped(p, { alias: NEW_ALIAS }, 'EWL6');
    if (updates(p).length !== 1) wrong.push(`made-elsewhere: guard: the save went once; got ${updates(p).length}`);
    const panel = panelOf(editForm(p.env.tree));
    if (!panel || panel.title !== w.CH43 || !panel.words.includes(w.CH54)) wrong.push(`made-elsewhere: "${w.CH43}" (CH43) over "${w.CH54}" (CH54), as today; got ${show(panel && panel.words)}`);
    if (lbCard(p.env.tree)) wrong.push('made-elsewhere: no load-bearing card');
  });
  await withPage(ON_RT({}), async (p) => {
    await saveTyped(p, { description: TYPED_DESC }, 'EWL6');
    const u = updates(p);
    if (u.length !== 1) wrong.push(`a description change: guard: the save went once; got ${u.length}`);
    else if (Object.prototype.hasOwnProperty.call(u[0].body || {}, 'acceptBreaking')) wrong.push(`a description change sends no acceptBreaking; got ${show(u[0].body)}`);
    const t = toastOf(p.env.tree);
    if (!t || !plain(flat(vtext(t))).includes(plain(fill(w.CH33, { name: RT })))) wrong.push(`a description change saves: CH33's toast; got ${show(t && flat(vtext(t)))}`);
    if (lbCard(p.env.tree)) wrong.push('a description change: no load-bearing card');
  });
  assert(wrong.length === 0, `EWL6 (story AC-5; a guard): ${wrong.join('; ')}`);
});

test('EWL7: typing a new alias with the card up closes the card and sends nothing; the next Save sends what the form holds with no acceptBreaking, and the card that asks again names the new alias', async () => {
  const w = W();
  const NEWER = 'IS_A_PARENT_OF';
  await withPage(ON_RT({ update: [lbRefusal(['alias']), lbRefusal(['alias']), null] }), async (p) => {
    const wrong = [];
    await saveTyped(p, { description: TYPED_DESC, alias: NEW_ALIAS }, 'EWL7');
    assert(lbCard(p.env.tree), `EWL7: guard: the load-bearing card stands after the refusal; the form reads ${formWords(p)}`);
    const sent = p.f.calls.filter((c) => c.method !== 'GET').length;
    await type(p, controlFor(editForm(p.env.tree), 'alias'), NEWER, 'alias');
    if (lbCard(p.env.tree)) wrong.push(`typing a new alias with the card up closes the card, so the next Save sends what the form holds and asks again; the card still reads ${show(flat(vtext(lbCard(p.env.tree))))}`);
    if (p.f.calls.filter((c) => c.method !== 'GET').length !== sent) wrong.push('typing sends nothing');
    const form = editForm(p.env.tree);
    if (!form) { wrong.push('the form stays open'); assert(false, `EWL7: ${wrong.join('; ')}`); }
    if (inputValue(controlFor(form, 'alias')) !== NEWER || inputValue(controlFor(form, 'description')) !== TYPED_DESC) wrong.push(`the form holds what was typed; alias ${show(inputValue(controlFor(form, 'alias')))}, description ${show(inputValue(controlFor(form, 'description')))}`);
    await save(p, RT, 'EWL7');
    const u = updates(p);
    if (u.length !== 2) wrong.push(`the next Save sends; got ${u.length} saves in all`);
    else {
      const fields = (u[1].body && u[1].body.fields) || {};
      if (fields.alias !== NEWER || fields.description !== TYPED_DESC) wrong.push(`the next Save sends what the form holds, the alias ${NEWER} with the description; got ${show(fields)}`);
      if (Object.prototype.hasOwnProperty.call(u[1].body || {}, 'acceptBreaking')) wrong.push(`the next Save sends no acceptBreaking: no card has named ${NEWER} yet; got ${show(u[1].body)}`);
    }
    const card = lbCard(p.env.tree);
    const sentence = plain(fill(w.CH345[2], { name: RT, old: OLD_ALIAS, new: NEWER }));
    const go = card && buttonNamed(card, fill(w.CH346, { field: 'alias' }));
    if (!card || !deepest(card, sentence) || !go) wrong.push(`refused again, the card asks again: CH345's alias sentence naming ${NEWER}, ${show(sentence)}, and "${fill(w.CH346, { field: 'alias' })}"; the form reads ${formWords(p)}`);
    else {
      await press(p, go, `"${fill(w.CH346, { field: 'alias' })}"`);
      const u2 = updates(p);
      if (u2.length !== 3 || canon(u2[2].body) !== canon({ ...u2[1].body, acceptBreaking: true })) wrong.push(`CH346 sends that body with acceptBreaking: true; got ${show(u2.slice(1).map((c) => c.body))}`);
    }
    assert(wrong.length === 0, `EWL7 (story AC-4; guide decision 72: the filled button saves everything the form holds; review round 1, finding 1): ${wrong.join('; ')}`);
  });
});

test('ES5: WordFields shows the installed-firmware record\'s own reason with no Edit control and no safety-switch link (safety on and off), while another firmware node keeps CH337 and CH330', async () => {
  const w = W();
  const RECORD_WHY = 'This node is the record of the firmware installed here. It changes only when firmware is installed.';
  for (const [label, fieldsCode, safety] of [
    ['record with safety on', 'firmware-node', { role: 'owner', locked: true, on: true }],
    ['record with safety off', 'firmware-record', { role: 'owner', locked: false, on: false }],
  ]) {
    const G = makeGraph();
    const fidoSec = sectionData(G.words.get('tk-fido'), 'tk-dog').body.data;
    const recAnswer = {
      ...fidoSec,
      installedRecord: true,
      fields: fieldsCode,
      rename: fieldsCode,
      section: null,
    };
    await withPage({ at: nodePath('tk-fido'), graph: G, answers: { section: ok(recAnswer) }, safety }, async (p) => {
      const card = fieldsCard(p.env.tree);
      assert(card, `ES5 (${label}): fields card mounted`);
      assert(!editControl(p.env.tree, 'Fido'), `ES5 (${label}): no Edit control shown for the record`);
      const txt = squash(vtext(card));
      assert(txt.includes(squash(RECORD_WHY)), `ES5 (${label}): card must show installed-record sentence ${show(RECORD_WHY)}; got ${show(txt.slice(0, 400))}`);
      assert(!txt.includes(squash(w.CH330)), `ES5 (${label}): card must NOT show switch link "${w.CH330}" (CH330); got ${show(txt.slice(0, 400))}`);
      assert(!buttonsIn(card).some((b) => nameOf(b) === w.CH330), `ES5 (${label}): no CH330 button in fields card`);
    });
  }

  // Ordinary firmware node (installedRecord: false) still shows CH337 + CH330 with safety on.
  const G2 = makeGraph();
  const fidoSec2 = { ...sectionData(G2.words.get('tk-fido'), 'tk-dog').body.data, installedRecord: false };
  await withPage({ at: nodePath('tk-fido'), graph: G2, answers: { section: ok(fidoSec2) }, safety: { role: 'owner', locked: true, on: true } }, async (p) => {
    const card = fieldsCard(p.env.tree);
    const txt = squash(vtext(card));
    const want337 = fill(w.CH337, { name: 'Fido', 'concept key': 'dog' });
    assert(txt.includes(squash(want337)) && buttonsIn(card).some((b) => nameOf(b) === w.CH330),
      `ES5 (other firmware node): keeps CH337 and CH330 button; got ${show(txt.slice(0, 400))}`);
  });
});

// ── runner ──
// ── a property that names the format of its values (story graph-operations-first-slice #136, AC5; ADR
// graph-operations-first-slice/0136 Decision 9 and Amendment 1, items 3 and 4) ──

/** The fake where dog's breed names the format breed.slug, and Rover's breed is `held`. */
function readableBreed(held) {
  const G = makeGraph();
  const rover = G.words.get('tk-rover');
  rover.graph.dog.breed = held;
  rover.stored = clone(rover.graph);
  const answers = {
    describe: (call) => {
      const a = clone(defaultAnswer(G, call));
      const breed = a.body.data.properties.find((x) => x.name === 'breed');
      if (breed) breed.enumerates.format = 'breed.slug';
      return a;
    },
    choices: (call) => {
      const a = clone(defaultAnswer(G, call));
      if (call.query.get('valuesFor')) for (const e of a.body.data.elements) e.value = slugOf(e.name);
      return a;
    },
  };
  return { graph: G, answers };
}
const breedButton = (p) => { const row = rowFor(editForm(p.env.tree), 'breed'); return row && row.controls.find((c) => c.type === 'button' && c.props['aria-labelledby']); };

test('EP19 [graph-operations-first-slice #136]: a saved readable value shows as its element\'s name, and a choice saves the readable value', async () => {
  await withPage(readableBreed('golden-retriever'), async (p) => {
    await openEdit(p, 'Rover', 'EP19');
    await calm(p);
    assert(breedButton(p) && flat(vtext(breedButton(p))) === 'golden retriever', `EP19: "golden-retriever" shows as its element's name; got ${show(breedButton(p) && flat(vtext(breedButton(p))))}`);
    await press(p, breedButton(p), 'breed\'s button');
    const asked = reads(p, 'choices');
    assert(asked.length && asked.every((c) => c.query.get('valuesFor') === 'tk-p-breed'), `EP19: the values are asked for with valuesFor; got ${show(asked.map((c) => c.url))}`);
    await press(p, buttonsIn(p.env.tree).find((x) => flat(vtext(x)).startsWith('Beagle')), 'Beagle');
    assert(flat(vtext(breedButton(p))) === 'Beagle', 'EP19: the button reads the choice');
    await save(p, 'Rover', 'EP19');
    assert(updates(p).length === 1 && show(updates(p)[0].body.fields) === show({ breed: 'beagle' }), `EP19: only breed is sent, as its readable value; got ${show(updates(p).map((c) => c.body))}`);
  });
});

test('EP21 [graph-operations-first-slice #136]: an element that doesn\'t count from the owner\'s point of view gives a saved value no name, and isn\'t offered', async () => {
  const x = readableBreed('golden-retriever');
  const choices = x.answers.choices;
  x.answers.choices = (call) => {
    const a = choices(call);
    // What list-elements answers: the stranger's element, first in key order, only when everyone's are asked for.
    if (call.query.get('pov') === 'everyone') a.body.data.elements.unshift({ ...elementRow(['tk-0-stranger', 'Buy my coins']), own: false, value: 'golden-retriever' });
    return a;
  };
  await withPage(x, async (p) => {
    await openEdit(p, 'Rover', 'EP21');
    await calm(p);
    assert(breedButton(p) && flat(vtext(breedButton(p))) === 'golden retriever', `EP21: the counted element's name; got ${show(breedButton(p) && flat(vtext(breedButton(p))))}`);
    await press(p, breedButton(p), 'breed\'s button');
    assert(!buttonsIn(p.env.tree).some((b) => flat(vtext(b)).startsWith('Buy my coins')), 'EP21: a stranger\'s element isn\'t offered');
    assert(reads(p, 'choices').every((c) => c.query.get('pov') === 'owner'), `EP21: asked from the owner's point of view; got ${show(reads(p, 'choices').map((c) => c.url))}`);
  });
});

test('EP22 [graph-operations-first-slice #136]: a list\'s saved readable values show as their elements\' names, and a save sends readable values', async () => {
  const x = readableBreed('golden-retriever');
  const rover = x.graph.words.get('tk-rover');
  rover.graph.dog.toys = ['golden-retriever', 'beagle'];
  rover.stored = clone(rover.graph);
  const describe = x.answers.describe;
  x.answers.describe = (call) => {
    const a = describe(call);
    const toys = a.body.data.properties.find((q) => q.name === 'toys');
    if (toys) Object.assign(toys, { holdsReference: 'list', enumerates: { superset: 'tk-breed-superset', concept: 'tk-breed', format: 'breed.slug' } });
    return a;
  };
  await withPage(x, async (p) => {
    await openEdit(p, 'Rover', 'EP22');
    await calm(p);
    const chosen = () => all(rowFor(editForm(p.env.tree), 'toys').td, (n) => n.type === 'li').map((n) => flat(vtext(n)));
    assert(chosen().length === 2 && /^golden retriever/.test(chosen()[0]) && /^Beagle/.test(chosen()[1]), `EP22: by name, in order; got ${show(chosen())}`);
    const add = rowFor(editForm(p.env.tree), 'toys').controls.filter((c) => c.type === 'button').pop();
    await press(p, add, 'toys\' chooser button');
    await press(p, buttonsIn(p.env.tree).find((b) => flat(vtext(b)).startsWith('Collie')), 'Collie');
    await save(p, 'Rover', 'EP22');
    assert(updates(p).length === 1 && show(updates(p)[0].body.fields) === show({ toys: ['golden-retriever', 'beagle', 'collie'] }), `EP22: the readable values are sent; got ${show(updates(p).map((c) => c.body))}`);
  });
});

test('EP20 [graph-operations-first-slice #136]: a rename refused value-in-use says how many words use the name, the first three by name, and keeps what was typed', async () => {
  const names = ['Clover', 'Thumper', 'Hazel', 'Pip', 'Bun'];
  const cases = [
    [5, '5 words still use the name it has now: Clover, Thumper, Hazel and 2 more. One graph batch can rename it and change them together.'],
    [1, '1 word still uses the name it has now: Clover. One graph batch can rename it and change that word together.'],
  ];
  for (const [n, sentence] of cases) {
    const nodes = names.slice(0, n).map((name, i) => ({ tapestryKey: `tk-holder-${i}`, name }));
    await withPage({ answers: { update: refused(409, 'value-in-use', { property: 'tk-p-breed', holders: n, nodes }) } }, async (p) => {
      const form = await openEdit(p, 'Rover', 'EP20');
      await type(p, controlFor(form, 'name'), 'Lucky', 'name');
      await press(p, buttonsIn(editForm(p.env.tree)).find((x) => /^Save /.test(nameOf(x))), 'the filled button');
      const panel = panelOf(editForm(p.env.tree));
      assert(panel && panel.title === 'Rover keeps its name' && panel.words.includes(sentence), `EP20 (${n}): the panel reads "Rover keeps its name" and "${sentence}" (CH455); got ${show(panel)}`);
      assert(controlFor(editForm(p.env.tree), 'name').props.value === 'Lucky', 'EP20: what was typed stays');
      assert(!secretShown(p.env.tree), 'EP20: none of the operation\'s words');
    });
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #20: edit a word's fields on its page${NL}`);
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
