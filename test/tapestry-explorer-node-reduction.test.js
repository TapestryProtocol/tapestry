'use strict';
/**
 * node-reduction #1: a word's readiness checklist on Advanced, "Node reduction", rendered in Node via
 * test/helpers/jsxRender.js. Covers the checklist in the placeholder's place, its one read (graph
 * check-reduction-readiness with node and pov=everyone), "Checking…" while it reads and "Check again", the first row, the
 * heading and one entry per JSON Schema node with its name as a link and its concept, the six rows of each entry with
 * the word page's marks and a one-line reason, the folds, and every state: failure with "Try again", not found, the
 * refusal, and a node that isn't a word.
 *
 *   Story: engineering-team/stories/node-reduction/1-readiness-checklist.md
 *   ADR:   engineering-team/decisions/node-reduction/0001-readiness-checklist.md (Decisions 5 to 8, Amendment 1)
 *   Plan:  engineering-team/stories/node-reduction/1-readiness-checklist.test-plan.md (RP1-RP13)
 *
 * Story node-reduction-verdict #1 adds the answer at the top, the group "This node's data" and the two property tree
 * rows, which were placeholders:
 *
 *   Story: engineering-team/stories/node-reduction-verdict/1-can-this-word-be-reduced.md
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0001-can-this-word-be-reduced.md (Decisions 6 and 7,
 *          Amendment 1)
 *   Plan:  engineering-team/stories/node-reduction-verdict/1-can-this-word-be-reduced.test-plan.md (RP6, RP7, RP16-RP19)
 *
 * Story node-reduction-verdict #2 adds a sixth row to that group and the section "Its Atoms", with the button that makes
 * them, the tab's first change to the graph:
 *
 *   Story: engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.md
 *   ADR:   engineering-team/decisions/node-reduction-verdict/0002-create-a-words-atoms.md (Decisions 4, 8 and 9)
 *   Plan:  engineering-team/stories/node-reduction-verdict/2-create-a-words-atoms.test-plan.md (RP17, RP20 to RP29)
 *
 * Stack-free. The harness (router, window, fetch) is test/tapestry-explorer-advanced.test.js's. Words already in the
 * words file come from product-team/guides/tapestry-explorer-design-words.md; the new ones, X270 to X282, from ADR
 * Decision 7's table, which test/tapestry-explorer-reduction-lib.test.js RX1 holds the guide and the words file to, so
 * these tests fail on the tab, not on a missing guide row. Reason sentences come from explorerWord.js's reasonsOf and
 * sentenceOf, as the word page's are.
 *
 *   RP1  [AC1] the checklist stands in the placeholder's place; the tab sends one read, graph check-reduction-readiness
 *        with node and pov=everyone, and no other read beyond the page's own; every request is a GET
 *   RP2  [AC1] while the read runs, "Checking…" (X104), then the checklist
 *   RP3  [AC1] "Check again" (X280) sends the read again and shows the new answer; it is disabled while the read runs
 *   RP4  [AC2] the first row: X270 with the mark of its outcome and its line (X272, X274), none on a pass
 *   RP5  [AC3] X273 as a heading with the count; one entry per JSON Schema node, in the answer's order, its name a link
 *        to its page (X84 when it has none) and its concept's name as plain text; with none, X274 and no entry
 *   RP6  [AC4, AC5] six rows per entry in AC4's order, labelled X275, each with the word page's mark (W3) and, unless
 *        it passes, its one-line reason (X276, X277 with the problem in mono, X272, X278, X282, X291, X292)
 *   RP7  [verdict AC3, AC4] rows 5 and 6 are checked: with every row passing they read "Passes" with no reason, and
 *        the placeholder sentence is gone
 *   RP8  [AC5] a failing row 4 folds its findings under "Show details", closed at first; open, reasonsOf's sentence;
 *        no fold on a row that passes or could not be checked
 *   RP9  [AC5] a failing row 3 folds each own check that doesn't pass: its JSON Schema node as a link, its concept,
 *        reasonsOf's sentence; a check that passes isn't listed
 *   RP10 [AC6] a failed read shows the failure panel (X43) with "Try again", which reads again
 *   RP11 [AC6] a node gone since the page opened shows the not-found card; 401 and 403 go to the gate
 *   RP12 [AC1] a node that isn't a word has no tab row and no checklist on ?advanced=reduction
 *   RP13 NodeReductionTab.jsx exists, and AdvancedPage.jsx renders it in place of the placeholder
 *   RP14 [AC2; Amendment 1, point 1] a relationship record with no JSON document: the first row could not be checked
 *        with the word page's RS9, and row 4 reads X278 naming the first row
 *   RP15 [AC5; Amendment 1, point 5] a row 3 that could not be checked for cause checks, with nothing failing, folds
 *        too, closed at first; open, each own check that doesn't pass, with its link, its concept and its sentence
 *
 *   RP16 [verdict AC1] the answer comes first: its sentence with its mark, above the first row, for each outcome
 *   RP17 [verdict AC2, AC5] under the first row the heading "This node's data" and its six rows, with their marks and
 *        reasons, above the JSON Schemas; with no Tapestry JSON, rows 2 to 5 name the first row
 *   RP18 [verdict AC2, AC4, AC5] "Show details" on a data row and on row 6, closed at first; open, one line a field
 *   RP19 [verdict AC5] "Check again" brings the new answer, data rows and property tree rows
 *
 *   RP20 [Atoms AC1, AC5] a word that can be reduced and has none: "Its Atoms", "It has no Atoms yet." and the button; no
 *        button for a reader who may not change the graph, no section for a word that can't be reduced and has none
 *   RP21 [Atoms AC5] a word with Atoms: how many, and the two results, passing, with no button; an answer from before the
 *        Atoms leaves the section out
 *   RP22 [Atoms AC6] results that don't pass: how many fields differ, each field in its words, Atoms with no field, and
 *        how many JSON Schemas the rebuilt JSON fails; the section stays though the word can't be reduced now
 *   RP23 [Atoms AC1] the button asks first: one dry run, then a card with its counts and what can't be undone; no change
 *   RP24 [Atoms AC1] "Cancel" closes the card and sends nothing
 *   RP25 [Atoms AC1, AC5] "Create its Atoms" sends one change, says so in a toast, and the tab reads again
 *   RP26 [Atoms AC7] Atoms made elsewhere meanwhile: no second change, no toast, and the tab reads again
 *   RP27 [Atoms AC8, AC11] refused, from the dry run or the change: a panel with why, in the tab's words; no toast
 *   RP28 [Atoms AC1] no answer: "Try again" sends the same call; a 401 goes to the gate
 *   RP29 [Atoms AC10] an Atom's Advanced has no "Node reduction" and sends no checklist read
 *
 * EXPECTED before story node-reduction-verdict #2 is built: RP17 to RP28 FAIL, since the tab draws five data rows
 * and no section. RP29 fails since an Atom is a word to the page.
 *
 * EXPECTED before story node-reduction-verdict #1 (pre-implementation): RP6, RP7 and RP16 to RP19 FAIL, since the tab
 * draws no answer and no data rows, and still draws rows 5 and 6 as placeholders. The rest pass: step 1's rows keep
 * their words and results (AC5).
 *
 * EXPECTED before story node-reduction #1 (pre-implementation): RP1 to RP11 and RP13 to RP15 FAIL, since the tab still shows the placeholder sentence
 * and reads nothing, and NodeReductionTab.jsx does not exist. RP12 passes today: the non-word path is unchanged, and
 * the story keeps it so.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR node-reduction/0001';
const NL = String.fromCharCode(10);
const HOST = 'home.tapestry.example';
const ORIGIN = `https://${HOST}`;
const ASSISTANT = 'a7173e2c'.repeat(8);
const READ = 'check-reduction-readiness';
const CREATE = 'create-atoms';
/** The placeholder tab's sentence, X269 until this story retired it (ADR Decision 7). */
const PLACEHOLDER = 'Node reduction is not built yet. This tab is a placeholder.';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const isNode = (x) => x && typeof x === 'object' && 'type' in x;

let wc = null;
function words(id) {
  if (!wc) {
    const rows = new Map();
    let hdr = null;
    fs.readFileSync(WORDS_MD, 'utf8').split(NL).forEach((l) => {
      if (!l.startsWith('|')) { hdr = null; return; }
      const c = l.split('|').slice(1, -1).map((s) => s.trim());
      if (c[0] === 'Id') { hdr = c; return; }
      if (!hdr || /^-+$/.test(c[0])) return;
      rows.set(c[0], Object.fromEntries(hdr.map((h, i) => [h, c[i]])));
    });
    wc = rows;
  }
  const r = wc.get(id);
  const raw = r && (r['Exact text'] ?? r['Kind line'] ?? r.Sentence ?? r['Accessible name'] ?? r.Words);
  assert(raw !== undefined, `test bug: the words file lacks ${id}`);
  return (String(raw).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
}
/** ADR node-reduction/0001 Decision 7's table, as the owner approved it. */
const T = {
  X270: "This node's Tapestry JSON is in the Tapestry LMDB and fits each of its JSON Schemas",
  X271: ['The Tapestry LMDB holds no Tapestry JSON for this node.', "The Tapestry LMDB holds something for this node that can't be read as JSON."],
  X272: ['It fails {n} of its {m} JSON Schemas.', '{n} of its {m} JSON Schemas could not be checked.'],
  X273: 'JSON Schemas with a validation thread to this node · {n}',
  X274: 'No JSON Schema has a validation thread to this node.',
  X275: ['Its Tapestry JSON is in the Tapestry LMDB', 'It is a usable JSON Schema', 'It fits its own JSON Schemas', 'This node fits it', 'It has a property tree', 'Its property tree and it match'],
  X276: ['The Tapestry LMDB holds no Tapestry JSON for this JSON Schema.', "The Tapestry LMDB holds something for this JSON Schema that can't be read as JSON."],
  X277: ['Its Tapestry JSON has no jsonSchema section.', "Its jsonSchema section can't be used as a JSON Schema: {problem}"],
  X278: 'Could not be checked until “{row}” passes.',
  X280: 'Check again',
  X281: 'No JSON Schema has a validation thread to it.',
  X282: "This node's Tapestry JSON doesn't fit it.",
};
/** ADR node-reduction-verdict/0001 Decision 7's table, as the owner approved it; test/tapestry-explorer-reduction-lib.test.js RX1 holds the guide to it. */
const VERDICT_ADR = 'ADR node-reduction-verdict/0001';
Object.assign(T, {
  X283: ['This node can be reduced.', "This node can't be reduced yet. {n} of {m} checks don't pass.", "This node can't be reduced yet. 1 of {m} checks doesn't pass."],
  X284: "This node's data",
  X285: ["It isn't part of a concept's own structure", 'Every field has a property node', 'No field is a list', 'No value is too long to be a key', 'Every value can be a value node', 'Its nostr facts have a place'],
  X287: ['{n} fields have no property node.', '1 field has no property node.'],
  X288: ['{n} fields are lists.', '1 field is a list.'],
  X290: 'Not checked yet, and not counted above.',
  X291: ['No primary property is joined to it.', 'More than one primary property is joined to it.'],
  X292: ['{n} fields differ.', '1 field differs.', 'It has no section for its own concept.'],
  X293: ['{field}: only in the JSON Schema', '{field}: only in the property tree', '{field}: {type} in the JSON Schema, {type} in the property tree'],
});
/** ADR node-reduction-verdict/0002 Decision 9's table, as the owner approved it; RX1 holds the guide to X295 to X300, and CW13 of test/tapestry-explorer-change-lib.test.js to CH360 to CH369. */
const ATOMS_ADR = 'ADR node-reduction-verdict/0002';
Object.assign(T, {
  X296: ['Its Atoms', 'Its Atoms · {n}'],
  X297: 'It has no Atoms yet.',
  X298: ["The JSON rebuilt from its Atoms matches this node's data", 'The rebuilt JSON fits each of its JSON Schemas'],
  X299: ['{field}: only in this node', '{field}: only in its Atoms', '{field}: its Atom holds another value, or none'],
  X300: ["{n} of its Atoms don't say which field they hold.", "1 of its Atoms doesn't say which field it holds."],
  CH360: 'Create its Atoms…',
  CH361: 'Create the Atoms of {name}?',
  CH362: ['Atoms to make: {n}', 'Value nodes to make: {n}', 'Values that already have a node: {n}'],
  CH363: "{name} stays as it is. Its Atoms can't be taken out again yet, and a node with Atoms can't be deleted.",
  CH364: 'Create its Atoms',
  CH365: '{name} has its Atoms.',
  CH366: 'The Atoms of {name} are not created',
  CH367: "This instance isn't ready for Atoms. It is missing: {missing}.",
  CH368: "{name} can't be reduced now. Check again to see why.",
});
/** Step 1's placeholder sentence for the two property tree rows, X279 until this story retired it. */
const NOT_WORKED_OUT = 'Not checked yet. This check is still to be worked out.';
let wCache = null;
function W() {
  if (wCache) return wCache;
  const one = (id) => words(id)[0];
  wCache = {
    L4: one('L4'), W3: words('W3'), X33: words('X33'), X43: one('X43'), X49: one('X49'), X84: one('X84'), X104: words('X104'),
    X196: one('X196'), X198: words('X198'), X199: words('X199'), CH27: one('CH27'), CH47: one('CH47'), CH52: one('CH52'), CH53: words('CH53'), CH54: one('CH54'), CH506: one('CH506'), CH507: one('CH507'), CH509: one('CH509'),
  };
  return wCache;
}
const fill = (tmpl, vals) => tmpl.replace(/\{([^{}]+)\}/g, (_, k) => String(vals[k]));
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const K = {
  rover: uuid(1),
  dog: uuid(2),
  animal: uuid(3),
  word: uuid(4),
  jsonSchema: uuid(5),
  schemaDog: uuid(11),
  schemaAnimal: uuid(12),
  schemaWord: uuid(13),
  ownFail: uuid(21),
  ownPass: uuid(22),
  ownUnchecked: uuid(23),
  strict: uuid(6),
  outside: uuid(501),
  atom: uuid(502),
  atomConcept: uuid(503),
  missing: uuid(999),
};
const ELEMENT_ID = (n) => `4:48890623-5340-4776-a924-86eff079a7b4:${n}`;

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, error = code) => ({ __status: status, body: { success: false, code, error } });
const R500 = refused(500, 'failed', 'failed');
const R401 = refused(401, 'unauthorized', 'sign in');
const R403 = refused(403, 'not-allowed', 'forbidden');
const R404 = refused(404, 'unknown-node', 'No node in this graph has this tapestryKey.');
const nodeObj = (key, name, author = ASSISTANT) => ({ tapestryKey: key, name, address: `39999:${author}:${key}`, author, own: author === ASSISTANT });

// ── graph check-reduction-readiness' answers, by hand (ADR Decision 1) ────────────────────────────────────────────

const CONCEPT = {
  dog: { tapestryKey: K.dog, name: 'dog', key: 'dog' },
  animal: { tapestryKey: K.animal, name: 'animal', key: 'animal' },
  word: { tapestryKey: K.word, name: 'word', key: 'word' },
  jsonSchema: { tapestryKey: K.jsonSchema, name: 'json schema', key: 'jsonSchema' },
  strict: { tapestryKey: K.strict, name: 'strict json schema', key: 'strictJsonSchema' },
};
const NAMES = { dog: 'JSON schema for the concept of dogs', animal: 'JSON schema for the concept of animals', own: 'JSON schema for the concept of schema nodes', ownPass: 'a second JSON schema for schema nodes', ownUnchecked: 'a JSON schema with no Tapestry JSON' };
const PROBLEM = "the JSON schema doesn't compile: schema is invalid: data/type must be equal to one of the allowed values";
/** Spot lacks dog.coat: RS2's sentence. */
const DOG_FAIL = {
  schema: { tapestryKey: K.schemaDog, name: NAMES.dog }, concept: CONCEPT.dog, outcome: 'fails', cause: null, problem: null, olderWordSchema: false,
  findings: [{ keyword: 'required', path: 'dog', schemaPath: '#/properties/dog/required', params: { missingProperty: 'coat' }, words: '`dog.coat` is required' }],
};
/** The word JSON Schema node's own check against json schema's JSON Schema: no graphContext, RS3's sentence. */
const OWN_FAIL = {
  schema: { tapestryKey: K.ownFail, name: NAMES.own }, concept: CONCEPT.jsonSchema, outcome: 'fails', cause: null, problem: null, olderWordSchema: false,
  findings: [{ keyword: 'required', path: '', schemaPath: '#/required', params: { missingProperty: 'graphContext' }, words: '`graphContext` is required' }],
};
const OWN_PASS = { schema: { tapestryKey: K.ownPass, name: NAMES.ownPass }, concept: CONCEPT.jsonSchema, outcome: 'passes', cause: null, problem: null, olderWordSchema: false, findings: [] };
const DOG_PASS = { ...DOG_FAIL, outcome: 'passes', findings: [] };
/** An own check that could not be checked: its JSON Schema node has no Tapestry JSON (cause schema, RS11's sentence). */
const OWN_UNCHECKED = {
  schema: { tapestryKey: K.ownUnchecked, name: NAMES.ownUnchecked }, concept: CONCEPT.strict, outcome: 'unchecked', cause: 'schema', olderWordSchema: false, findings: [],
  problem: `its JSON schema node (${K.ownUnchecked}) has no Tapestry JSON`,
};
const PASS1 = { outcome: 'passes', cause: null };
const PASS2 = { outcome: 'passes', cause: null, problem: null };
const BLOCKED2 = { outcome: 'unchecked', cause: 'blocked', problem: null };

const TREE_PASS = { outcome: 'passes', cause: null, primaryProperties: [uuid(31)] };
const TREE_NONE = { outcome: 'fails', cause: 'none', primaryProperties: [] };
const MATCH_PASS = { outcome: 'passes', cause: null, blockedBy: null, unreadable: 0, differences: [] };
const matchBlocked = (by) => ({ outcome: 'unchecked', cause: 'blocked', blockedBy: by, unreadable: 0, differences: [] });
const DIFFERENCES = [{ path: 'dog.age', only: null, schemaType: 'number', treeType: 'string' }, { path: 'dog.coat', only: 'schema', schemaType: 'string', treeType: null }];
const MATCH_DIFFERS = { outcome: 'fails', cause: 'differs', blockedBy: null, unreadable: 0, differences: DIFFERENCES };
const NOSTR = { outcome: 'unchecked', cause: 'not-worked-out' };
const AN_ELEMENT = { outcome: 'passes', cause: null, as: 'element', concept: { tapestryKey: K.dog, name: 'dog' } };
/** Every data row passes; two of them fail; the first row stops four. */
const DATA_PASS = { structure: AN_ELEMENT, propertyNodes: { outcome: 'passes', cause: null, fields: [], unreadable: 0 }, noLists: { outcome: 'passes', cause: null, fields: [] }, keyLengths: { outcome: 'passes', cause: null, fields: [] }, textValues: { outcome: 'passes', causes: [] }, nostrFacts: NOSTR };
const DATA_FAIL = { ...DATA_PASS, propertyNodes: { outcome: 'fails', cause: 'no-node', fields: ['dog.nickname', 'dog.tags'], unreadable: 0 }, noLists: { outcome: 'fails', cause: 'lists', fields: ['dog.tags'] } };
const DATA_BLOCKED = { ...DATA_PASS, propertyNodes: { outcome: 'unchecked', cause: 'blocked', fields: [], unreadable: 0 }, noLists: { outcome: 'unchecked', cause: 'blocked', fields: [] }, keyLengths: { outcome: 'unchecked', cause: 'blocked', fields: [] }, textValues: { outcome: 'unchecked', causes: [{ cause: 'blocked', fields: [] }] } };
const NO_ATOMS = { count: 0, match: null, fits: null };
/** The answer's own roll-up over its rows (ADR node-reduction-verdict/0001 Decision 2), so a hand answer can't disagree with itself. */
function rolled(answer) {
  const rows = [answer.word, answer.data.structure, answer.data.propertyNodes, answer.data.noLists, answer.data.keyLengths, answer.data.textValues,
    ...answer.schemas.flatMap((e) => [e.tapestryJson, e.usable, e.ownSchemas, e.nodeFits, e.propertyTree, e.propertyTreeMatch])].map((r) => r.outcome);
  return { atoms: NO_ATOMS, ...answer, reducible: { outcome: rows.includes('fails') ? 'fails' : rows.includes('unchecked') ? 'unchecked' : 'passes', notPassing: rows.filter((o) => o !== 'passes').length, total: rows.length } };
}

/** Three entries: dog's every row runs and row 4 fails; animal's row 1 fails; the unnamed word schema's row 2 fails. */
const A_MAIN = rolled({
  node: K.rover, pov: POV, json: 'held', data: DATA_FAIL,
  word: { outcome: 'fails', cause: 'schemas', failing: 1, unchecked: 2, total: 3 },
  schemas: [
    {
      tapestryKey: K.schemaDog, name: NAMES.dog, concept: CONCEPT.dog,
      tapestryJson: PASS1, usable: PASS2,
      ownSchemas: { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 1, checks: [OWN_PASS] },
      nodeFits: { outcome: 'fails', cause: null, blockedBy: null, check: DOG_FAIL },
      propertyTree: TREE_PASS, propertyTreeMatch: MATCH_DIFFERS,
    },
    {
      tapestryKey: K.schemaAnimal, name: NAMES.animal, concept: CONCEPT.animal,
      tapestryJson: { outcome: 'fails', cause: 'missing' }, usable: BLOCKED2,
      ownSchemas: { outcome: 'unchecked', cause: 'blocked', failing: 0, unchecked: 0, total: 0, checks: [] },
      nodeFits: { outcome: 'unchecked', cause: 'blocked', blockedBy: 'tapestryJson', check: null },
      propertyTree: TREE_NONE, propertyTreeMatch: matchBlocked('tapestryJson'),
    },
    {
      tapestryKey: K.schemaWord, name: null, concept: CONCEPT.word,
      tapestryJson: PASS1, usable: { outcome: 'fails', cause: 'no-compile', problem: PROBLEM },
      ownSchemas: { outcome: 'fails', cause: 'checks', failing: 1, unchecked: 0, total: 2, checks: [OWN_PASS, OWN_FAIL] },
      nodeFits: { outcome: 'unchecked', cause: 'blocked', blockedBy: 'usable', check: null },
      propertyTree: TREE_PASS, propertyTreeMatch: matchBlocked('usable'),
    },
  ],
});
/** No JSON Schema node. */
const A_NONE = rolled({ node: K.rover, pov: POV, json: 'held', data: DATA_PASS, word: { outcome: 'unchecked', cause: 'no-schemas', failing: 0, unchecked: 0, total: 0 }, schemas: [] });
/** One entry whose every row passes. */
const A_PASS = rolled({
  node: K.rover, pov: POV, json: 'held', data: DATA_PASS, word: { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 1 },
  schemas: [{
    tapestryKey: K.schemaDog, name: NAMES.dog, concept: CONCEPT.dog, tapestryJson: PASS1, usable: PASS2,
    ownSchemas: { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 1, checks: [OWN_PASS] },
    nodeFits: { outcome: 'passes', cause: null, blockedBy: null, check: DOG_PASS },
    propertyTree: TREE_PASS, propertyTreeMatch: MATCH_PASS,
  }],
});

/** Amendment 1, point 1: a relationship record with no JSON document; row 4 is blocked by word. */
const A_NODOC = rolled({
  node: K.rover, pov: POV, json: 'missing', data: DATA_BLOCKED, word: { outcome: 'unchecked', cause: 'no-document', failing: 0, unchecked: 1, total: 1 },
  schemas: [{
    tapestryKey: K.schemaDog, name: NAMES.dog, concept: CONCEPT.dog, tapestryJson: PASS1, usable: PASS2,
    ownSchemas: { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 1, checks: [OWN_PASS] },
    nodeFits: { outcome: 'unchecked', cause: 'blocked', blockedBy: 'word', check: null },
    propertyTree: TREE_PASS, propertyTreeMatch: MATCH_PASS,
  }],
});
/** Amendment 1, point 5: row 3 could not be checked for cause checks, with nothing failing. */
const A_OWN_UNCHECKED = rolled({
  node: K.rover, pov: POV, json: 'held', data: DATA_PASS, word: { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 1 },
  schemas: [{
    tapestryKey: K.schemaDog, name: NAMES.dog, concept: CONCEPT.dog, tapestryJson: PASS1, usable: PASS2,
    ownSchemas: { outcome: 'unchecked', cause: 'checks', failing: 0, unchecked: 1, total: 2, checks: [OWN_PASS, OWN_UNCHECKED] },
    nodeFits: { outcome: 'passes', cause: null, blockedBy: null, check: DOG_PASS },
    propertyTree: TREE_PASS, propertyTreeMatch: MATCH_PASS,
  }],
});

/** Every row passes, and it has nine Atoms that match: what the tab reads once they are made. */
const FITS_PASS = { outcome: 'passes', cause: null, failing: 0, unchecked: 0, total: 2, checks: [] };
const MATCHES = { outcome: 'passes', cause: null, unplaced: 0, differences: [] };
const A_WITH = { ...A_PASS, atoms: { count: 9, match: MATCHES, fits: FITS_PASS } };
/** graph create-atoms' answers: a dry run's, and the change's (ADR node-reduction-verdict/0002 Decision 1; the plan, "Names this plan fixes"). */
const WOULD = { outcome: 'would-create', atoms: 9, values: { made: 6, shared: 2 }, match: MATCHES, change: null };
const CREATED = { ...WOULD, outcome: 'created', change: { id: uuid(701), at: '2026-12-22T10:00:00.000Z' } };
/** An Atom as every read gives it: a key and nothing else. */
const ATOM_NODE = { tapestryKey: K.atom, name: null, address: null, author: null, own: true };

/** reasonsOf's sentences for a check, as the word page words them. */
function sentencesOf(check) {
  const EW = require(path.join(ROOT, 'src/lib/explorerWord.js'));
  const { WORDS } = require(path.join(ROOT, 'src/lib/explorerWords.js'));
  return EW.reasonsOf(check, null, WORDS).map((r) => EW.sentenceOf(r, WORDS).map((p) => p.text).join(''));
}

function propertiesOf(key) {
  const p = (name, value, type) => ({ name, value, type });
  const S = 'STRING NOT NULL';
  const answers = {
    [K.rover]: {
      node: nodeObj(K.rover, 'Rover'), labels: ['TapestryNode', 'NostrEvent', 'ListItem'], author: { as: 'assistant', pubkey: ASSISTANT },
      tags: { total: 0, items: [] }, properties: [p('name', 'Rover', S), p('tapestryKey', K.rover, S)], neo4jId: ELEMENT_ID(11),
    },
    [K.outside]: {
      node: nodeObj(K.outside, 'Stray Item'), labels: ['TapestryNode', 'ListItem'], author: { as: 'assistant', pubkey: ASSISTANT }, tags: { total: 0, items: [] },
      properties: [p('name', 'Stray Item', S), p('tapestryKey', K.outside, S)], neo4jId: ELEMENT_ID(60),
    },
    [K.atom]: {
      node: ATOM_NODE, labels: ['TapestryNode', 'Atom'], author: { as: 'none', pubkey: null }, tags: { total: 0, items: [] },
      properties: [p('tapestryKey', K.atom, S)], neo4jId: ELEMENT_ID(61),
    },
  };
  return answers[key] ? ok(answers[key]) : R404;
}

function makeFetch(overrides = {}) {
  const calls = [];
  const counts = {};
  const next = async (kind, fn) => {
    const ov = overrides[kind];
    if (ov !== undefined) {
      const idx = counts[kind] || 0;
      counts[kind] = idx + 1;
      const val = Array.isArray(ov) ? ov[Math.min(idx, ov.length - 1)] : ov;
      if (val && typeof val.then === 'function') {
        const res = await val;
        if (res !== undefined && res !== null) return res;
      } else if (typeof val === 'function') {
        const res = val(calls[calls.length - 1].query, calls[calls.length - 1].body);
        if (res !== undefined && res !== null) return res;
      } else if (val !== null) return val;
    }
    return fn(calls[calls.length - 1].query, calls[calls.length - 1].body);
  };

  const concept = (key, name) => ({ tapestryKey: key, name });
  function validationNodes(q) {
    const node = q.get('node');
    if (node === K.rover) {
      return ok({
        node: nodeObj(K.rover, 'Rover'), pov: POV,
        concepts: [concept(K.dog, 'dog'), concept(K.animal, 'animal')], validationNodes: [],
        place: { as: 'element', concept: concept(K.dog, 'dog') },
      });
    }
    if (node === K.missing) return R404;
    if (node === K.atom) return ok({ node: ATOM_NODE, pov: POV, concepts: [concept(K.atomConcept, 'atom')], validationNodes: [], place: { as: 'element', concept: concept(K.atomConcept, 'atom') }, isWord: false });
    return ok({ node: nodeObj(node, node === K.outside ? 'Stray Item' : null), pov: POV, concepts: [], validationNodes: [], place: null });
  }
  function describeNonWord(q) {
    const node = q.get('node');
    const base = (key, kind, workedOutName, extra) => ok({ node: nodeObj(key, kind === 'outside' ? 'Stray Item' : null), kind, workedOutName, pov: POV, ...extra });
    if (node === K.outside) return base(K.outside, 'outside', null, { outside: { isHeader: false, names: null, description: null } });
    if (node === K.rover) return base(node, 'word', null, {});
    if (node === K.atom) return ok({ node: ATOM_NODE, kind: 'atom', workedOutName: null, pov: POV });
    return R404;
  }

  const handlers = {
    'list-validation-nodes': validationNodes,
    'describe-non-word': describeNonWord,
    'describe-properties': (q) => propertiesOf(q.get('node')),
    'describe-part': (q) => ok({ node: nodeObj(q.get('node'), null), pov: POV, role: null, concept: null }),
    'lookup-nodes': (q) => ok({ pov: POV, nodes: q.getAll('nodes').map((k) => ({ tapestryKey: k, exists: k === K.rover, name: k === K.rover ? 'Rover' : null, workedOutName: null, kind: k === K.rover ? 'word' : null })) }),
    'list-relationships': (q) => ok({ node: nodeObj(q.get('node'), null), type: q.get('type'), direction: 'in', pov: POV, kept: 0, leftOut: 0, tagsLeftOut: 0, relationships: [], cursor: null }),
    'list-node-relationships': (q) => ok({ node: nodeObj(q.get('node'), null), pov: POV, relationships: [], cursor: null, kept: 0, leftOut: 0, tags: 0 }),
    'list-node-fields': (q) => ok({ node: q.get('node'), pov: POV, header: false, json: 'missing', concepts: [], sections: {}, schemas: [], enumerated: [] }),
    'list-node-concepts': (q) => ok({ node: q.get('node'), pov: POV, concepts: [], wordTypes: null }),
    'check-node': (q) => ok({ node: q.get('node'), pov: POV, checks: [] }),
    'list-node-links': (q) => ok({ node: q.get('node'), pov: POV, targets: [] }),
    resolve: (q) => ok({ candidate: { tapestryKey: q.get('node'), name: 'Rover' } }),
    [READ]: (q) => (q.get('node') === K.rover ? ok(A_MAIN) : R404),
    [CREATE]: (q, sent) => ok(sent && sent.dryRun === true ? WOULD : CREATED),
  };

  async function fetch(url, init = {}) {
    const u = new URL(url, ORIGIN);
    const parts = u.pathname.split('/').filter(Boolean);
    const kind = parts[parts.length - 1];
    calls.push({ kind, path: u.pathname, method: init.method || 'GET', query: u.searchParams, body: init.body ? JSON.parse(init.body) : null });
    const raw = await next(kind, handlers[kind] || (() => refused(404, 'unknown')));
    return { status: raw.__status, ok: raw.__status >= 200 && raw.__status < 300, json: async () => JSON.parse(JSON.stringify(raw.body)) };
  }
  return { fetch, calls };
}

// ── the page: test/tapestry-explorer-advanced.test.js's router, window and fetch ─────────────────────────────────────

function hold() {
  let resolve;
  const p = new Promise((r) => { resolve = r; });
  p.release = (v) => resolve(v);
  return p;
}

const segsOf = (p) => String(p || '/').split('/').filter(Boolean);
function matchRoute(pattern, segs, i) {
  if (pattern === '*') return { matched: true, params: { '*': segs.slice(i).join('/') }, used: segs.length - i };
  const p = segsOf(pattern);
  if (i + p.length > segs.length) return null;
  const params = {};
  for (let j = 0; j < p.length; j += 1) {
    if (p[j].startsWith(':')) params[p[j].slice(1)] = decodeURIComponent(segs[i + j]);
    else if (p[j] !== segs[i + j]) return null;
  }
  return { matched: true, params, used: p.length };
}
function matchRoutes(tree, pathname, i = 0, parents = []) {
  const segs = segsOf(pathname);
  for (const r of tree) {
    if (r.index) { if (i === segs.length) return [...parents, { route: r, params: {}, pathnameBase: pathname }]; continue; }
    const m = matchRoute(r.path, segs, i);
    if (!m) continue;
    const base = `/${segs.slice(0, i + m.used).join('/')}`;
    const entry = { route: r, params: m.params, pathnameBase: base };
    if (r.children) { const sub = matchRoutes(r.children, pathname, i + m.used, [...parents, entry]); if (sub) return sub; }
    else if (i + m.used === segs.length || r.path === '*') return [...parents, entry];
  }
  return null;
}
function makeRouter(start) {
  let made = 0;
  const r = { entries: [{ path: start, state: null, key: 'default' }], at: 0, version: 0, listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: e.state || null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, state: opts.state || null, key: `k${made}` };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    tell();
  };
  r.back = () => { if (r.at > 0) { r.at -= 1; tell(); } };
  return r;
}
function routerModule(h, ref) {
  const r = ref.router;
  const ctx = () => ref.ctx || (ref.ctx = { route: ref.React.createContext(null), outlet: ref.React.createContext(undefined) });
  const useRoute = () => ref.React.useContext(ctx().route);
  const resolveTo = (to, c) => {
    const s = typeof to === 'string' ? to : `${(to && to.pathname) || ''}${(to && to.search) || ''}`;
    if (s.startsWith('/')) return s;
    const m = c.matches[c.depth];
    const out = segsOf(m.pathnameBase);
    for (const seg of s.split('/')) { if (seg === '..') out.pop(); else if (seg && seg !== '.') out.push(seg); }
    return `/${out.join('/')}`;
  };
  const elementOf = (route) => (route.element !== undefined ? route.element : route.Component ? h(route.Component) : h(Outlet));
  function Outlet(props) {
    const c = useRoute();
    const next = c && c.matches[c.depth + 1];
    if (!next) return null;
    return h(ctx().route.Provider, { value: { matches: c.matches, depth: c.depth + 1 } },
      h(ctx().outlet.Provider, { value: props ? props.context : undefined }, elementOf(next.route)));
  }
  const press2 = (href, replace, state) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href, state });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'end'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press2(href, props.replace, props.state);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname === href.split('?')[0];
    const cls = typeof props.className === 'function' ? props.className({ isActive: cur }) : props.className;
    const go = press2(href, props.replace, props.state);
    return h('a', {
      ...rest(props), className: cls, 'aria-current': cur ? 'page' : undefined, href,
      onClick: (e) => { if (props.onClick) props.onClick(e); go(e); },
    }, props.children);
  }
  function Navigate({ to, replace, state }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace, state }); }, [target]);
    return null;
  }
  const module = {
    __esModule: true, Outlet, Link, NavLink, Navigate,
    useOutletContext: () => ref.React.useContext(ctx().outlet),
    useParams: () => ({ ...useRoute().matches[useRoute().depth].params }),
    useLocation: () => r.location(),
    useSearchParams: () => [new URLSearchParams(r.location().search), (next, opts) => {
      const qs = new URLSearchParams(typeof next === 'function' ? next(new URLSearchParams(r.location().search)) : next).toString();
      r.go(`${r.location().pathname}${qs ? `?${qs}` : ''}`, opts || {});
    }],
    useNavigate: () => (to, opts = {}) => r.go(resolveTo(to, useRoute()), opts),
  };
  function RouterRoot() {
    ref.React.useSyncExternalStore(r.subscribe, () => r.version);
    const matches = matchRoutes(ref.tree, r.location().pathname);
    if (!matches) return null;
    return h(ctx().route.Provider, { value: { matches, depth: 0 } }, elementOf(matches[0].route));
  }
  return { module, RouterRoot };
}
function install(vals) {
  const saved = Object.fromEntries(Object.keys(vals).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  for (const [k, v] of Object.entries(vals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  return () => { for (const [k, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } };
}
async function calm(p) {
  await p.env.settle();
  await new Promise((r) => setTimeout(r, 2));
  await p.env.settle();
}
/** A clipboard that records each write and answers as the test says ('ok' or 'refuse'). */
function makeClipboard() {
  const cb = { writes: [], mode: 'ok' };
  cb.writeText = (s) => { cb.writes.push(s); return cb.mode === 'ok' ? Promise.resolve() : Promise.reject(new Error('NotAllowedError')); };
  return cb;
}
/** setTimeout that parks every timer of a second or more until the test fires it, and runs the rest. */
function makeTimers() {
  const realSet = setTimeout;
  const realClear = clearTimeout;
  const t = { parked: new Map(), next: 1 };
  t.setTimeout = (fn, ms, ...args) => {
    if (Number(ms) >= 1000) { const id = `parked-${t.next++}`; t.parked.set(id, { fn, ms: Number(ms), args }); return id; }
    return realSet(fn, ms, ...args);
  };
  t.clearTimeout = (id) => { if (t.parked.has(id)) t.parked.delete(id); else realClear(id); };
  t.fire = (ms) => {
    const due = [...t.parked.entries()].filter(([, x]) => x.ms === ms);
    for (const [id, x] of due) { t.parked.delete(id); x.fn(...x.args); }
    return due.length;
  };
  return t;
}
function fakeWindow(fetch, clipboard, timers) {
  const doc = {
    documentElement: { clientWidth: 1280, clientHeight: 900, classList: { add() {}, remove() {}, contains: () => false }, style: {} },
    body: { style: {}, classList: { add() {}, remove() {}, contains: () => false }, appendChild() {}, removeChild() {} },
    activeElement: null, addEventListener() {}, removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  };
  const navigator = { clipboard, userAgent: 'node' };
  const win = {
    document: doc, fetch, navigator, innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
    location: { host: HOST, hostname: HOST, origin: ORIGIN, pathname: '/explorer', search: '', hash: '', href: `${ORIGIN}/explorer` },
    history: { length: 1, state: null, pushState() {}, replaceState() {} },
    matchMedia: (mq) => ({ matches: false, media: mq, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {}, removeEventListener() {}, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout,
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 0), cancelAnimationFrame: (t) => clearTimeout(t),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
  };
  return { doc, win, navigator };
}
async function open(o = {}) {
  const p = { status: [], router: makeRouter(o.at), focused: [], how: [] };
  // Each ref gets a node whose focus() records the element it was given to.
  const attachRefs = (tree) => all(tree, (x) => isNode(x) && x.props && x.props.ref).forEach((x) => {
    const node = { focus(how) { p.focused.push(x); p.how.push(how || null); }, contains: () => false };
    if (typeof x.props.ref === 'function') x.props.ref(node); else x.props.ref.current = node;
  });
  p.f = makeFetch(o.answers || {});
  p.clipboard = makeClipboard();
  p.timers = makeTimers();
  const { win, doc, navigator } = fakeWindow(p.f.fetch, o.noClipboard ? undefined : p.clipboard, p.timers);
  // The window's address follows the router, so a page that reads window.location reads where it is.
  p.router.subscribe(() => { const l = p.router.location(); win.location.pathname = l.pathname; win.location.search = l.search; win.location.href = `${ORIGIN}${l.pathname}${l.search}`; });
  { const l = p.router.location(); win.location.pathname = l.pathname; win.location.search = l.search; win.location.href = `${ORIGIN}${l.pathname}${l.search}`; }
  p.restore = install({ window: win, document: doc, navigator, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver, setTimeout: p.timers.setTimeout, clearTimeout: p.timers.clearTimeout });
  try {
    const ref = { router: p.router };
    p.env = jsxEnv({
      onCommit: attachRefs,
      stubs: (h) => {
        const router = routerModule(h, ref);
        return {
          'react-router-dom': router.module,
          'pages/explorer/ds/Button': { __esModule: true, Button: (pr) => h('button', pr, pr.children) },
          'pages/explorer/ds/Card': { __esModule: true, Card: (pr) => h('div', { ...pr, 'data-ds': 'Card' }, pr.children) },
        };
      },
    });
    ref.React = p.env.React;
    const mod = p.env.load(ROUTES);
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    const trailMod = p.env.load(path.join(EXPLORER, 'useTrail.js'));
    const Trail = p.env.load(path.join(EXPLORER, 'Trail.jsx')).default;
    const router = routerModule(p.env.h, ref);
    const { Outlet } = router.module;
    const context = { onReadStatus: (s) => { p.status.push(s); }, role: o.role === undefined ? 'owner' : o.role };
    const { ToastProvider } = p.env.load(path.join(EXPLORER, 'ToastContext.jsx'));
    function Shell() {
      const t = trailMod.useTrail({ active: true, onReadStatus: context.onReadStatus });
      return p.env.h('div', { className: 'explorer' },
        p.env.h(Trail, { items: t.items, onMore: t.onMore }),
        p.env.h(trailMod.TrailContext.Provider, { value: t.links }, p.env.h(ToastProvider, null, p.env.h(Outlet, { context }))));
    }
    ref.tree = [{ path: '/explorer', element: p.env.h(Shell), children: routes }];
    await p.env.mount(p.env.h(router.RouterRoot));
    await calm(p);
    return p;
  } catch (err) { p.restore(); throw err; }
}
async function withPage(o, body) {
  const p = await open(o);
  try {
    await body(p);
    assert(p.env.errors.length === 0, `the render raised no error; got ${show(p.env.errors.map((e) => String(e && e.message).split(NL)[0]))}`);
  } finally { p.restore(); }
}
// ── reading the tree ───────────────────────────────────────────────────────────────────────────────────────────────

const press = async (p, el, what) => {
  assert(el && el.props && typeof el.props.onClick === 'function', `test: ${what} is there to press`);
  el.props.onClick({ defaultPrevented: false, preventDefault() {}, stopPropagation() {} });
  await calm(p);
};
const body = (p) => flat(text(p.env.tree));
const cls = (x) => String((x && x.props && x.props.className) || '');
const hasClass = (x, c) => cls(x).split(/\s+/).includes(c);
const linksNamed = (tree, label) => all(tree, (x) => isNode(x) && x.type === 'a' && flat(text(x)) === label);
const buttonsNamed = (tree, label) => all(tree, (x) => isNode(x) && x.type === 'button' && flat(text(x)) === label);
const navs = (tree) => all(tree, (x) => isNode(x) && x.type === 'nav');
const navNamed = (tree, label) => navs(tree).find((n) => n.props['aria-label'] === label) || null;
const qOf = (href) => new URL(href, ORIGIN).searchParams;
const pathOf = (href) => new URL(href, ORIGIN).pathname;
const squeeze = (s) => String(s || '').replace(/\s+/g, '');
const advancedAddress = (key, extra = {}) => {
  const q = new URLSearchParams();
  q.set('advanced', extra.tab || 'properties');
  return `/explorer/node/${key}?${q.toString()}`;
};
const AT = advancedAddress(K.rover, { tab: 'reduction' });
const reads = (p) => p.f.calls.filter((c) => c.kind === READ);

/** The first mark inside `x` (Mark.jsx: a span with explorer-mark and explorer-mark-<mark>, W3 as its word). */
function markIn(x) {
  const m = all(x, (y) => isNode(y) && hasClass(y, 'explorer-mark'))[0];
  if (!m) return null;
  const kind = ['passes', 'fails', 'unchecked'].find((k) => hasClass(m, `explorer-mark-${k}`)) || null;
  return { kind, word: flat(text(m)) };
}
/** The checklist's first row: the smallest part outside every list of rows that holds X270 and a mark. */
function firstRow(tree) {
  const inLists = new Set(all(tree, (x) => isNode(x) && (x.type === 'ol' || x.type === 'ul')).flatMap((l) => all(l, isNode)));
  const hits = all(tree, (x) => isNode(x) && !inLists.has(x) && flat(text(x)).includes(T.X270) && markIn(x) !== null);
  hits.sort((a, b) => flat(text(a)).length - flat(text(b)).length);
  return hits[0] || null;
}
/**
 * The entries: each ordered list of six rows (ADR Decision 6, "an ordered list of its six rows") but the word's own data rows, its rows, the
 * smallest part that holds it and a link outside it (the entry), and that link, the JSON Schema node's name.
 */
function entriesOf(tree) {
  const ols = all(tree, (x) => isNode(x) && x.type === 'ol' && [].concat(x.children || []).filter((c) => isNode(c) && c.type === 'li').length === 6 && !flat(text(x)).includes(T.X285[0]));
  return ols.map((ol) => {
    const inOl = new Set(all(ol, isNode));
    const outsideLinks = (x) => all(x, (y) => isNode(y) && y.type === 'a' && !inOl.has(y));
    const holders = all(tree, (x) => isNode(x) && x !== ol && all(x, (y) => y === ol).length > 0 && outsideLinks(x).length > 0);
    holders.sort((a, b) => all(a, isNode).length - all(b, isNode).length);
    const box = holders[0] || null;
    return { ol, rows: [].concat(ol.children || []).filter((c) => isNode(c) && c.type === 'li'), box, link: box ? outsideLinks(box)[0] : null, inOl };
  });
}
/** A row's mark, label and line: the line null when the row shows only its mark and its label. */
function rowIs(where, row, { mark, label, line }) {
  const w = W();
  const m = markIn(row);
  const word = w.W3[['passes', 'fails', 'unchecked'].indexOf(mark)];
  assert(m && m.kind === mark && m.word === word, `${where}: the mark is the word page's "${word}" (explorer-mark-${mark}; ${ADR} Decision 8, story AC5); got ${show(m)}`);
  const t = flat(text(row));
  assert(t.includes(label), `${where}: the row is labelled "${label}" (X275; story AC4); got ${show(t)}`);
  if (line === null) {
    assert(squeeze(t) === squeeze(`${word}${label}`), `${where}: a row that passes shows its mark and its label, and no reason (${ADR} Decision 6); got ${show(t)}`);
  } else {
    assert(t.includes(line), `${where}: a row that doesn't pass says why in one line, "${line}" (story AC5; ${ADR} Decision 7); got ${show(t)}`);
  }
}
/** The answer at the top: the smallest part that holds its sentence and a mark. */
function answerOf(tree, sentence) {
  const hits = all(tree, (x) => isNode(x) && flat(text(x)).includes(sentence) && markIn(x) !== null);
  hits.sort((a, b) => flat(text(a)).length - flat(text(b)).length);
  return hits[0] || null;
}
/** The rows of "This node's data": the one list of six rows, in the order drawn. */
function dataRowsOf(tree) {
  const items = (l) => [].concat(l.children || []).filter((c) => isNode(c) && c.type === 'li');
  const lists = all(tree, (x) => isNode(x) && (x.type === 'ol' || x.type === 'ul') && items(x).length === 6 && flat(text(x)).includes(T.X285[0]));
  return lists.length === 1 ? items(lists[0]) : [];
}
const foldOf = (row) => buttonsNamed(row, W().X33[1])[0] || null;

// ── RP tests ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('RP1 [AC1]: on a word\'s ?advanced=reduction, "Node reduction" is the tab in view and the checklist stands in the placeholder\'s place; the tab sends one read, graph check-reduction-readiness with node and pov=everyone, and no other read beyond the page\'s own; every request is a GET', async () => {
  const w = W();
  let own = null;
  await withPage({ at: advancedAddress(K.rover) }, async (p) => {
    assert(p.f.calls.some((c) => c.kind === 'describe-properties'), 'test bug: "Neo4j properties" reads describe-properties');
    own = new Set(p.f.calls.map((c) => c.kind).filter((k) => k !== 'describe-properties'));
  });
  await withPage({ at: AT }, async (p) => {
    const tabs = navNamed(p.env.tree, fill(w.L4, { name: 'Rover' }));
    const cur = tabs ? linksNamed(tabs, w.X198[2]) : [];
    assert(cur.length === 1 && cur[0].props['aria-current'] === 'page', `RP1: "${w.X198[2]}" is the tab in view (story AC1); got ${show(cur.map((a) => a.props))}`);
    assert(!body(p).includes(PLACEHOLDER), `RP1: the placeholder sentence is gone (${ADR} Decision 7)`);
    assert(firstRow(p.env.tree), `RP1: the checklist shows, its first row "${T.X270}" with a mark (story AC1, AC2); body ${show(body(p)).slice(0, 400)}`);
    const r = reads(p);
    assert(r.length === 1 && r[0].path === `/api/tapestry/graph/${READ}`, `RP1: the tab reads graph ${READ} once when it opens (${ADR} Decision 6); sent ${show(p.f.calls.map((c) => c.kind))}`);
    assert(r[0].query.get('node') === K.rover && r[0].query.get('pov') === 'everyone' && show([...r[0].query.keys()].sort()) === show(['node', 'pov']),
      `RP1: with node, the word's key, and pov=everyone, as every Explorer read (D2); got ${r[0].query.toString()}`);
    const extra = [...new Set(p.f.calls.map((c) => c.kind))].filter((k) => !own.has(k));
    assert(show(extra) === show([READ]), `RP1: the checklist's read is the only one the tab adds to the page's own (${ADR} Decision 6); added ${show(extra)}`);
    assert(p.f.calls.every((c) => c.method === 'GET'), `RP1: opening the tab changes nothing: every request is a GET (story AC1); got ${show(p.f.calls.filter((c) => c.method !== 'GET').map((c) => c.kind))}`);
  });
});

test('RP2 [AC1]: while the checks run, the tab reads "Checking…" (X104) and shows no row; then the checklist, and "Checking…" is gone', async () => {
  const w = W();
  const h = hold();
  await withPage({ at: AT, answers: { [READ]: [h, null] } }, async (p) => {
    assert(reads(p).length === 1, `RP2: the read has gone out; sent ${show(p.f.calls.map((c) => c.kind))}`);
    assert(body(p).includes(w.X104[0]) && !firstRow(p.env.tree), `RP2: while it runs, "${w.X104[0]}" and no checklist yet (story AC1; ${ADR} Decision 6, "Reading")`);
    h.release(null);
    await calm(p);
    assert(firstRow(p.env.tree) && !body(p).includes(w.X104[0]), `RP2: once it answers, the checklist, and "${w.X104[0]}" is gone`);
  });
});

test('RP3 [AC1]: "Check again" (X280) sends the read again, with the same node and pov, and shows its answer; while that read runs the button is disabled and "Checking…" shows; no request writes', async () => {
  const w = W();
  const h = hold();
  await withPage({ at: AT, answers: { [READ]: [ok(A_MAIN), h, null] } }, async (p) => {
    const before = markIn(firstRow(p.env.tree));
    assert(before && before.kind === 'fails', `RP3: the checklist shows first, its first row failing (story AC1, AC2); got ${show(before)}`);
    const again = buttonsNamed(p.env.tree, T.X280);
    assert(again.length === 1 && !again[0].props.disabled, `RP3: one "${T.X280}" button, enabled once the checks are in (story AC1; ${ADR} Decision 6); got ${show(again.map((b) => b.props))}`);
    await press(p, again[0], `"${T.X280}"`);
    const r = reads(p);
    assert(r.length === 2 && r[1].query.toString() === r[0].query.toString(), `RP3: "${T.X280}" sends the read again, as it was; sent ${show(r.map((c) => c.query.toString()))}`);
    const during = buttonsNamed(p.env.tree, T.X280);
    assert(during.length === 1 && during[0].props.disabled === true, `RP3: "${T.X280}" is disabled while the read runs (${ADR} Decision 6); got ${show(during.map((b) => b.props))}`);
    assert(body(p).includes(w.X104[0]), `RP3: "${w.X104[0]}" while the checks run again`);
    h.release(ok(A_PASS));
    await calm(p);
    const after = markIn(firstRow(p.env.tree));
    assert(after && after.kind === 'passes', `RP3: the new answer shows: its first row passes; got ${show(after)}`);
    assert(!buttonsNamed(p.env.tree, T.X280)[0].props.disabled, `RP3: "${T.X280}" is enabled again`);
    assert(p.f.calls.every((c) => c.method === 'GET'), 'RP3: checking again changes nothing: every request is a GET (story AC1)');
  });
});

test('RP4 [AC2]: the first row reads X270 with the mark of its outcome: fails with X272 ("It fails 1 of its 3 JSON Schemas."), could not be checked with X274 when no JSON Schema has a validation thread, and passes with no reason', async () => {
  await withPage({ at: AT }, async (p) => {
    rowIs('RP4 (fails)', firstRow(p.env.tree), { mark: 'fails', label: T.X270, line: fill(T.X272[0], { n: 1, m: 3 }) });
  });
  await withPage({ at: AT, answers: { [READ]: ok(A_NONE) } }, async (p) => {
    rowIs('RP4 (none)', firstRow(p.env.tree), { mark: 'unchecked', label: T.X270, line: T.X274 });
  });
  await withPage({ at: AT, answers: { [READ]: ok(A_PASS) } }, async (p) => {
    rowIs('RP4 (passes)', firstRow(p.env.tree), { mark: 'passes', label: T.X270, line: null });
  });
});

test('RP5 [AC3]: below the first row, X273 as a heading with the count; then one entry for each JSON Schema node in the answer\'s order, its name a link to its own page (X84 for the one with no name) and its concept\'s name as plain text; with none, the heading with 0 and X274 in place of the entries', async () => {
  const w = W();
  await withPage({ at: AT }, async (p) => {
    const h2 = all(p.env.tree, (x) => isNode(x) && x.type === 'h2').map((x) => flat(text(x)));
    assert(h2.includes(fill(T.X273, { n: 3 })), `RP5: the heading "${fill(T.X273, { n: 3 })}" as an h2 (${ADR} Decision 6); h2s ${show(h2)}`);
    const entries = entriesOf(p.env.tree);
    assert(entries.length === 3, `RP5: one entry for each of the three JSON Schema nodes, each with an ordered list of six rows (story AC3, AC4); got ${entries.length}`);
    const want = [[NAMES.dog, K.schemaDog, 'dog'], [w.X84, K.schemaWord, 'word'], [NAMES.animal, K.schemaAnimal, 'animal']];
    const order = [0, 2, 1];
    entries.forEach((e, i) => {
      const [name, key, conceptName] = want[order[i]];
      assert(e.link && flat(text(e.link)) === name && pathOf(e.link.props.href) === `/explorer/node/${key}`,
        `RP5: entry ${i + 1} names its JSON Schema node "${name}" as a link to /explorer/node/${key}, in the answer's order; got ${show(e.link && { text: flat(text(e.link)), href: e.link.props.href })}`);
      const plain = all(e.box, (y) => isNode(y) && !e.inOl.has(y) && y.type !== 'a' && flat(text(y)) === conceptName);
      assert(plain.length > 0 && !all(e.box, (y) => isNode(y) && y.type === 'a' && flat(text(y)) === conceptName).length,
        `RP5: entry ${i + 1} names the concept it is the JSON Schema for, "${conceptName}", as plain text (story AC3); got ${show(flat(text(e.box)).slice(0, 200))}`);
    });
  });
  await withPage({ at: AT, answers: { [READ]: ok(A_NONE) } }, async (p) => {
    const h2 = all(p.env.tree, (x) => isNode(x) && x.type === 'h2').map((x) => flat(text(x)));
    assert(h2.includes(fill(T.X273, { n: 0 })), `RP5: with none, the heading reads "${fill(T.X273, { n: 0 })}"; h2s ${show(h2)}`);
    assert(entriesOf(p.env.tree).length === 0, 'RP5: and there is no entry');
    assert(body(p).split(T.X274).length - 1 === 2, `RP5: X274 "${T.X274}" stands in the list, as well as in the first row's reason (story AC3; ${ADR} Decision 7); body ${show(body(p)).slice(0, 400)}`);
  });
});

test('RP6 [AC4, AC5]: each entry has six rows in AC4\'s order, labelled by X275, each with the word page\'s mark and, unless it passes, its reason in one line: X282 for a fail of row 4, X276 for row 1, X278 naming the row that blocks, X277 with the compile\'s problem in mono, X272 for row 3, X291 and X292 for the property tree\'s rows', async () => {
  await withPage({ at: AT }, async (p) => {
    const entries = entriesOf(p.env.tree);
    assert(entries.length === 3, `RP6: three entries; got ${entries.length}`);
    const blocked = (row) => fill(T.X278, { row });
    const want = [
      [['passes', null], ['passes', null], ['passes', null], ['fails', T.X282], ['passes', null], ['fails', fill(T.X292[0], { n: 2 })]],
      [['fails', T.X276[0]], ['unchecked', blocked(T.X275[0])], ['unchecked', blocked(T.X275[0])], ['unchecked', blocked(T.X275[0])], ['fails', T.X291[0]], ['unchecked', blocked(T.X275[0])]],
      [['passes', null], ['fails', fill(T.X277[1], { problem: PROBLEM })], ['fails', fill(T.X272[0], { n: 1, m: 2 })], ['unchecked', blocked(T.X275[1])], ['passes', null], ['unchecked', blocked(T.X275[1])]],
    ];
    entries.forEach((e, i) => {
      e.rows.forEach((row, j) => rowIs(`RP6 (entry ${i + 1}, row ${j + 1})`, row, { mark: want[i][j][0], label: T.X275[j], line: want[i][j][1] }));
    });
    const mono = all(entries[2].rows[1], (x) => isNode(x) && hasClass(x, 'mono') && flat(text(x)) === PROBLEM);
    assert(mono.length >= 1, `RP6: X277's {problem} is the compile's own words, in mono (${ADR} Decision 7); got ${show(flat(text(entries[2].rows[1])))}`);
  });
});

test('RP7 [verdict AC3, AC4]: rows 5 and 6, the property tree\'s, are checked: when every row passes they read "Passes" with no reason, as the other four do, and step 1\'s placeholder sentence is nowhere on the tab', async () => {
  for (const [label, answers] of [['every row passes', { [READ]: ok(A_PASS) }], ['some rows fail', {}]]) {
    await withPage({ at: AT, answers }, async (p) => {
      const entries = entriesOf(p.env.tree);
      assert(entries.length >= 1, `RP7 (${label}): the entries show`);
      assert(!body(p).includes(NOT_WORKED_OUT), `RP7 (${label}): "${NOT_WORKED_OUT}" is gone (${VERDICT_ADR} Decision 6: "The placeholder rows go")`);
      if (label === 'every row passes') entries[0].rows.forEach((row, j) => rowIs(`RP7 (row ${j + 1} passes)`, row, { mark: 'passes', label: T.X275[j], line: null }));
    });
  }
});

test('RP8 [AC5]: a failing "This node fits it" folds its findings under "Show details", closed at first (aria-expanded false, the sentence hidden); open, it shows reasonsOf\'s sentence; a row that passes or could not be checked has no fold', async () => {
  const w = W();
  const [sentence] = sentencesOf(DOG_FAIL);
  assert(typeof sentence === 'string' && sentence.length > 0, `test bug: reasonsOf words Rover's missing coat; got ${show(sentence)}`);
  await withPage({ at: AT }, async (p) => {
    const [dog, animal] = entriesOf(p.env.tree);
    assert(dog && animal, 'RP8: the entries show');
    const row4 = dog.rows[3];
    const fold = foldOf(row4);
    assert(fold && fold.props['aria-expanded'] === false, `RP8: row 4 has "${w.X33[1]}", the word page's words, with aria-expanded false (story AC5; ${ADR} Decision 6); got ${show(fold && fold.props)}`);
    assert(!flat(text(row4)).includes(sentence), `RP8: closed at first: "${sentence}" doesn't show yet`);
    await press(p, fold, `"${w.X33[1]}"`);
    const open = entriesOf(p.env.tree)[0].rows[3];
    assert(foldOf(open) && foldOf(open).props['aria-expanded'] === true && flat(text(open)).includes(sentence),
      `RP8: open, aria-expanded true and reasonsOf's sentence "${sentence}" under the row (${ADR} Decision 6); got ${show(flat(text(open)))}`);
    for (const [where, row] of [['dog, row 1', dog.rows[0]], ['dog, row 3', dog.rows[2]], ['animal, row 2', animal.rows[1]], ['animal, row 3, blocked, with no checks', animal.rows[2]], ['animal, row 4', animal.rows[3]], ['dog, row 5', dog.rows[4]]]) {
      assert(!foldOf(row), `RP8 (${where}): a row that passes or could not be checked has no "${w.X33[1]}"`);
    }
  });
});

test('RP9 [AC5]: a failing "It fits its own JSON Schemas" folds, closed at first; open, each own check that doesn\'t pass shows its JSON Schema node as a link to its page, its concept and reasonsOf\'s sentence; an own check that passes isn\'t listed', async () => {
  const w = W();
  const [sentence] = sentencesOf(OWN_FAIL);
  await withPage({ at: AT }, async (p) => {
    const third = entriesOf(p.env.tree)[2];
    assert(third, 'RP9: the third entry shows');
    const row3 = third.rows[2];
    const fold = foldOf(row3);
    assert(fold && fold.props['aria-expanded'] === false, `RP9: row 3 has "${w.X33[1]}" with aria-expanded false (story AC5); got ${show(fold && fold.props)}`);
    assert(!linksNamed(row3, NAMES.own).length && !flat(text(row3)).includes(sentence), 'RP9: closed at first: no own check shows');
    await press(p, fold, `"${w.X33[1]}" of row 3`);
    const open = entriesOf(p.env.tree)[2].rows[2];
    const link = linksNamed(open, NAMES.own)[0];
    assert(link && pathOf(link.props.href) === `/explorer/node/${K.ownFail}`, `RP9: the failing own check's JSON Schema node, "${NAMES.own}", is a link to its page (${ADR} Decision 6); got ${show(link && link.props.href)}`);
    const t = flat(text(open));
    assert(t.includes(CONCEPT.jsonSchema.name) && t.includes(sentence), `RP9: with its concept "${CONCEPT.jsonSchema.name}" and reasonsOf's sentence "${sentence}"; got ${show(t)}`);
    assert(!linksNamed(open, NAMES.ownPass).length && !t.includes(NAMES.ownPass), `RP9: the own check that passes, "${NAMES.ownPass}", isn't listed; got ${show(t)}`);
  });
});

test('RP14 [AC2; Amendment 1, point 1]: for a relationship record with no JSON document, the first row could not be checked, its line the word page\'s RS9, and "This node fits it" could not be checked, with X278 naming the first row', async () => {
  const RS9 = words('RS9')[0];
  assert(RS9 === 'This word holds no JSON document.', `test bug: the guide's RS9 is ${show(RS9)}`);
  await withPage({ at: AT, answers: { [READ]: ok(A_NODOC) } }, async (p) => {
    rowIs('RP14 (first row)', firstRow(p.env.tree), { mark: 'unchecked', label: T.X270, line: RS9 });
    const [e] = entriesOf(p.env.tree);
    assert(e, 'RP14: the entry shows');
    rowIs('RP14 (row 4)', e.rows[3], { mark: 'unchecked', label: T.X275[3], line: fill(T.X278, { row: T.X270 }) });
  });
});

test('RP15 [AC5; Amendment 1, point 5]: a row 3 that could not be checked for cause checks, with nothing failing, reads X272\'s second string and folds under "Show details", closed at first; open, each own check that doesn\'t pass shows its JSON Schema node as a link, its concept and reasonsOf\'s sentence, and the one that passes isn\'t listed', async () => {
  const w = W();
  const [sentence] = sentencesOf(OWN_UNCHECKED);
  assert(typeof sentence === 'string' && sentence.length > 0, `test bug: reasonsOf words an own check with no usable schema; got ${show(sentence)}`);
  await withPage({ at: AT, answers: { [READ]: ok(A_OWN_UNCHECKED) } }, async (p) => {
    const [e] = entriesOf(p.env.tree);
    assert(e, 'RP15: the entry shows');
    rowIs('RP15 (row 3)', e.rows[2], { mark: 'unchecked', label: T.X275[2], line: fill(T.X272[1], { n: 1, m: 2 }) });
    const fold = foldOf(e.rows[2]);
    assert(fold && fold.props['aria-expanded'] === false, `RP15: row 3 has "${w.X33[1]}" with aria-expanded false, though it doesn't fail (${ADR} Amendment 1, point 5); got ${show(fold && fold.props)}`);
    assert(!linksNamed(e.rows[2], NAMES.ownUnchecked).length && !flat(text(e.rows[2])).includes(sentence), 'RP15: closed at first: no own check shows');
    await press(p, fold, `"${w.X33[1]}" of row 3`);
    const open = entriesOf(p.env.tree)[0].rows[2];
    const link = linksNamed(open, NAMES.ownUnchecked)[0];
    assert(link && pathOf(link.props.href) === `/explorer/node/${K.ownUnchecked}`, `RP15: the own check that could not be checked, "${NAMES.ownUnchecked}", is a link to its page; got ${show(link && link.props.href)}`);
    const t = flat(text(open));
    assert(t.includes(CONCEPT.strict.name) && t.includes(sentence), `RP15: with its concept "${CONCEPT.strict.name}" and reasonsOf's sentence "${sentence}"; got ${show(t)}`);
    assert(!t.includes(NAMES.ownPass), `RP15: the own check that passes, "${NAMES.ownPass}", isn't listed; got ${show(t)}`);
  });
});

test('RP10 [AC6]: a read that fails shows the Explorer\'s failure panel, X43 for this node, with "Try again", which reads again and shows the checklist', async () => {
  const w = W();
  await withPage({ at: AT, answers: { [READ]: [R500, null] } }, async (p) => {
    const failed = fill(w.X43, { name: 'this node' });
    assert(body(p).includes(failed) && !firstRow(p.env.tree), `RP10: a failed read shows "${failed}" (X43) and no checklist (story AC6; ${ADR} Decision 6); body ${show(body(p)).slice(0, 300)}`);
    const tryAgain = buttonsNamed(p.env.tree, w.X33[0]);
    assert(tryAgain.length === 1, `RP10: with "${w.X33[0]}"; got ${tryAgain.length}`);
    await press(p, tryAgain[0], `"${w.X33[0]}"`);
    assert(reads(p).length === 2 && firstRow(p.env.tree), `RP10: "${w.X33[0]}" reads again, and the checklist shows; sent ${show(reads(p).length)}`);
  });
});

test('RP11 [AC6]: a node gone since the page opened (404 unknown-node) shows the not-found card; a 401 or a 403 goes to the sign-in gate; neither shows the checklist', async () => {
  const w = W();
  await withPage({ at: AT, answers: { [READ]: R404 } }, async (p) => {
    assert(reads(p).length === 1, 'RP11: the read went out');
    assert(body(p).includes(w.X49) && !firstRow(p.env.tree), `RP11: a 404 unknown-node shows the not-found card (X49 "${w.X49}") and no checklist`);
  });
  for (const [r, s] of [[R401, 401], [R403, 403]]) {
    await withPage({ at: AT, answers: { [READ]: r } }, async (p) => {
      assert(reads(p).length === 1, `RP11 (${s}): the read went out`);
      assert(p.status.includes(s), `RP11: a ${s} goes to the gate (onReadStatus); got ${show(p.status)}`);
      assert(!firstRow(p.env.tree), `RP11: and nothing of the checklist shows (${s})`);
    });
  }
});

test('RP12 [AC1]: a node that isn\'t a word has no tab row on ?advanced=reduction; it shows "Neo4j properties" and sends no checklist read', async () => {
  const w = W();
  await withPage({ at: advancedAddress(K.outside, { tab: 'reduction' }) }, async (p) => {
    const kinds = p.f.calls.map((c) => c.kind);
    assert(kinds.includes('describe-properties') && body(p).includes(w.X199[0]), `RP12: "Neo4j properties" shows (the page ran); sent ${show(kinds)}`);
    assert(!navs(p.env.tree).some((n) => String(n.props['aria-label'] || '').startsWith(fill(w.L4, { name: '' }))) && !body(p).includes(w.X198[2]), 'RP12: no tab row and no "Node reduction" for a node that is not a word (story AC1)');
    assert(!kinds.includes(READ) && !firstRow(p.env.tree) && !body(p).includes(PLACEHOLDER), `RP12: and no checklist read, no checklist; sent ${show(kinds)}`);
  });
});

test('RP16 [verdict AC1]: the answer comes first, its sentence beside its mark and above the first row: "This node can be reduced." with "Passes" when every row passes; how many checks don\'t pass with "Fails" when any fails; the same sentence with "Could not be checked" when none fails, in its own words for one', async () => {
  const w = W();
  assert(A_MAIN.reducible.outcome === 'fails' && A_NONE.reducible.notPassing === 1 && A_NONE.reducible.outcome === 'unchecked' && A_PASS.reducible.outcome === 'passes', `test bug: the hand answers' roll-ups are ${show([A_MAIN, A_NONE, A_PASS].map((x) => x.reducible))}`);
  const n = A_MAIN.reducible.notPassing;
  for (const [label, answers, mark, sentence] of [
    ['every row passes', { [READ]: ok(A_PASS) }, 'passes', T.X283[0]],
    ['some rows fail', {}, 'fails', fill(T.X283[1], { n, m: A_MAIN.reducible.total })],
    ['one could not be checked', { [READ]: ok(A_NONE) }, 'unchecked', fill(T.X283[2], { m: A_NONE.reducible.total })],
  ]) {
    await withPage({ at: AT, answers }, async (p) => {
      const t = body(p);
      assert(t.includes(sentence), `RP16 (${label}): the tab reads "${sentence}" (story AC1; ${VERDICT_ADR} Decision 6); body ${show(t.slice(0, 500))}`);
      const m = markIn(answerOf(p.env.tree, sentence));
      const word = w.W3[['passes', 'fails', 'unchecked'].indexOf(mark)];
      assert(m && m.kind === mark && m.word === word, `RP16 (${label}): with the mark "${word}"; got ${show(m)}`);
      assert(t.indexOf(sentence) < t.indexOf(T.X270) && t.split(sentence).length === 2, `RP16 (${label}): once, above the first row (story AC1: "The answer comes first"); body ${show(t.slice(0, 500))}`);
    });
  }
});

test('RP17 [verdict AC2, AC5]: under the first row, the heading "This node\'s data" and six rows labelled X285, each with its mark and, unless it passes, its reason, the nostr facts always "Could not be checked" with X290; then the JSON Schemas; with no Tapestry JSON the middle four could not be checked and name the first row', async () => {
  await withPage({ at: AT }, async (p) => {
    const t = body(p);
    const h2 = all(p.env.tree, (x) => isNode(x) && x.type === 'h2').map((x) => flat(text(x)));
    assert(h2.includes(T.X284), `RP17: the heading "${T.X284}" as an h2, as the JSON Schemas' is (${VERDICT_ADR} Decision 6); h2s ${show(h2)}`);
    assert(t.indexOf(T.X270) < t.indexOf(T.X284) && t.indexOf(T.X284) < t.indexOf(fill(T.X273, { n: 3 })), 'RP17: it stands under the first row and above the JSON Schemas (story AC2)');
    const rows = dataRowsOf(p.env.tree);
    assert(rows.length === 6, `RP17: one list of six rows (${ATOMS_ADR} Decision 9); got ${rows.length}`);
    const want = [['passes', null], ['fails', fill(T.X287[0], { n: 2 })], ['fails', T.X288[1]], ['passes', null], ['passes', null], ['unchecked', T.X290]];
    rows.forEach((row, i) => rowIs(`RP17 (row ${i + 1})`, row, { mark: want[i][0], label: T.X285[i], line: want[i][1] }));
  });
  await withPage({ at: AT, answers: { [READ]: ok(A_NODOC) } }, async (p) => {
    const rows = dataRowsOf(p.env.tree);
    assert(rows.length === 6, `RP17 (no Tapestry JSON): the six rows still stand; got ${rows.length}`);
    rowIs('RP17 (no Tapestry JSON, row 1)', rows[0], { mark: 'passes', label: T.X285[0], line: null });
    for (const i of [1, 2, 3, 4]) rowIs(`RP17 (no Tapestry JSON, row ${i + 1})`, rows[i], { mark: 'unchecked', label: T.X285[i], line: fill(T.X278, { row: T.X270 }) });
  });
});

test('RP18 [verdict AC2, AC4, AC5]: a data row that names fields, and "Its property tree and it match" when fields differ, fold them under "Show details", closed at first; open, one line for each, the field in mono; a row that names nothing has no fold', async () => {
  const w = W();
  const lines = [T.X293[2].replace('{field}', 'dog.age').replace('{type}', 'number').replace('{type}', 'string'), fill(T.X293[0], { field: 'dog.coat' })];
  await withPage({ at: AT }, async (p) => {
    const data = () => dataRowsOf(p.env.tree);
    const row6 = () => entriesOf(p.env.tree)[0].rows[5];
    assert(data().length === 6, `RP18: the six data rows show; got ${data().length}`);
    for (const [label, at, want, fields] of [['"Every field has a property node"', () => data()[1], ['dog.nickname', 'dog.tags'], ['dog.nickname', 'dog.tags']], ['"Its property tree and it match"', row6, lines, ['dog.age', 'dog.coat']]]) {
      const fold = foldOf(at());
      assert(fold && fold.props['aria-expanded'] === false, `RP18: ${label} has "${w.X33[1]}" with aria-expanded false (story AC5; ${VERDICT_ADR} Decision 6); got ${show(fold && fold.props)}`);
      assert(want.every((l) => !flat(text(at())).includes(l)), `RP18: ${label}: closed at first, nothing listed; got ${show(flat(text(at())))}`);
      await press(p, fold, `"${w.X33[1]}" of ${label}`);
      const open = at();
      const items = all(open, (x) => isNode(x) && x.type === 'li' && x !== open).map((x) => flat(text(x)));
      assert(foldOf(open).props['aria-expanded'] === true && show(items) === show(want), `RP18: ${label}: open, one line for each, ${show(want)}; got ${show(items)}`);
      for (const f of fields) assert(all(open, (x) => isNode(x) && hasClass(x, 'mono') && flat(text(x)) === f).length >= 1, `RP18: ${label}: the field ${f} in mono`);
    }
    for (const [label, row] of [['a data row that passes', data()[0]], ['the nostr facts row', data()[5]], ['row 5, which passes', entriesOf(p.env.tree)[0].rows[4]], ['row 6, blocked', entriesOf(p.env.tree)[1].rows[5]]]) {
      assert(!foldOf(row), `RP18: ${label} has no "${w.X33[1]}"`);
    }
  });
});

test('RP19 [verdict AC5]: "Check again" runs the new checks too: the answer, the data rows and the property tree rows are the new read\'s, and nothing is written', async () => {
  await withPage({ at: AT, answers: { [READ]: [ok(A_MAIN), ok(A_PASS)] } }, async (p) => {
    assert(!body(p).includes(T.X283[0]) && dataRowsOf(p.env.tree).length === 6, `RP19: first, the word can't be reduced, and its data rows show; body ${show(body(p).slice(0, 400))}`);
    await press(p, buttonsNamed(p.env.tree, T.X280)[0], `"${T.X280}"`);
    assert(body(p).includes(T.X283[0]), `RP19: then "${T.X283[0]}"; body ${show(body(p).slice(0, 400))}`);
    dataRowsOf(p.env.tree).slice(0, 5).forEach((row, i) => rowIs(`RP19 (data row ${i + 1})`, row, { mark: 'passes', label: T.X285[i], line: null }));
    entriesOf(p.env.tree)[0].rows.slice(4).forEach((row, i) => rowIs(`RP19 (row ${i + 5})`, row, { mark: 'passes', label: T.X275[i + 4], line: null }));
    assert(reads(p).length === 2 && p.f.calls.every((c) => c.method === 'GET'), 'RP19: one more read, and every request is a GET (story AC6)');
  });
});

// ── RP20 to RP29: "Its Atoms" (story node-reduction-verdict #2) ──────────────────────────────────────────────────

const h2s = (tree) => all(tree, (x) => isNode(x) && x.type === 'h2').map((x) => flat(text(x)));
/** The section's heading as shown, or null with no section. */
const atomsHeading = (tree) => h2s(tree).find((t) => t === T.X296[0] || t.startsWith(`${T.X296[0]} ·`)) || null;
const createButton = (tree) => buttonsNamed(tree, T.CH360)[0] || null;
const posts = (p) => p.f.calls.filter((c) => c.method !== 'GET');
const sentTo = (p) => posts(p).map((c) => [c.path, c.body]);
const DRY = [`/api/tapestry/graph/${CREATE}`, { node: K.rover, dryRun: true }];
const GO = [`/api/tapestry/graph/${CREATE}`, { node: K.rover }];
const toasts = (tree) => all(tree, (x) => isNode(x) && hasClass(x, 'explorer-toast-text')).map((x) => flat(text(x)));
const alerts = (tree) => all(tree, (x) => isNode(x) && x.props && x.props.role === 'alert').map((x) => ({ node: x, words: flat(text(x)) }));
/** The smallest part that holds a result's label and a mark. */
const result = (p, i) => answerOf(p.env.tree, T.X298[i]);
const withAtoms = (match, fits, base = A_PASS) => ok({ ...base, atoms: { count: 9, match: { ...MATCHES, ...match }, fits: { ...FITS_PASS, ...fits } } });
const CARD = () => fill(T.CH361, { name: 'Rover' });
/** The page with the card open: the word can be reduced, and the button was pressed. */
async function onCard(o, where, body2) {
  await withPage({ at: AT, ...o, answers: { [READ]: ok(A_PASS), ...o.answers } }, async (p) => {
    assert(createButton(p.env.tree), `${where}: a word that can be reduced and has no Atoms shows "${T.CH360}" (${ATOMS_ADR} Decision 8); h2s ${show(h2s(p.env.tree))}`);
    await press(p, createButton(p.env.tree), `"${T.CH360}"`);
    await body2(p);
  });
}

test('RP20 [Atoms AC1, AC5]: a word that can be reduced and has no Atoms shows the heading "Its Atoms" under the answer, "It has no Atoms yet." and, for the owner and an admin, "Create its Atoms…"; for another reader no button; a word that can\'t be reduced and has none shows no section', async () => {
  for (const [role, may] of [['owner', true], ['admin', true], ['guest', false]]) {
    await withPage({ at: AT, role, answers: { [READ]: ok(A_PASS) } }, async (p) => {
      const t = body(p);
      assert(atomsHeading(p.env.tree) === T.X296[0], `RP20 (${role}): the heading "${T.X296[0]}" (${ATOMS_ADR} Decisions 8 and 9); h2s ${show(h2s(p.env.tree))}`);
      assert(t.includes(T.X297) && t.indexOf(T.X283[0]) < t.indexOf(T.X297) && t.indexOf(T.X297) < t.indexOf(T.X270), `RP20 (${role}): "${T.X297}", under the answer`);
      assert(!!createButton(p.env.tree) === may, `RP20 (${role}): the button "${T.CH360}" ${may ? 'shows' : 'doesn\'t show'}`);
      assert(posts(p).length === 0, `RP20 (${role}): opening the tab changes nothing`);
    });
  }
  await withPage({ at: AT }, async (p) => {
    assert(firstRow(p.env.tree) && A_MAIN.reducible.outcome === 'fails', 'RP20: guard: the checklist of a word that can\'t be reduced');
    assert(atomsHeading(p.env.tree) === null && !createButton(p.env.tree), 'RP20: it has no Atoms, so no section');
  });
});

test('RP21 [Atoms AC5]: a word with nine Atoms reads "Its Atoms · 9" and the two results, each "Passes" with no reason; no "It has no Atoms yet." and no button', async () => {
  await withPage({ at: AT, answers: { [READ]: ok(A_WITH) } }, async (p) => {
    assert(atomsHeading(p.env.tree) === fill(T.X296[1], { n: 9 }), `RP21: "${fill(T.X296[1], { n: 9 })}" (${ATOMS_ADR} Decision 9); h2s ${show(h2s(p.env.tree))}`);
    [0, 1].forEach((i) => { assert(result(p, i), `RP21: the result "${T.X298[i]}" with its mark`); rowIs(`RP21 (result ${i + 1})`, result(p, i), { mark: 'passes', label: T.X298[i], line: null }); });
    assert(!body(p).includes(T.X297) && !createButton(p.env.tree), `RP21: no "${T.X297}" and no "${T.CH360}"`);
  });
});

test('RP22 [Atoms AC6]: when the Atoms and the word differ, the first result fails with how many fields, each under "Show details" in its own words with the field in mono, and says how many Atoms don\'t say their field; the second says how many JSON Schemas it fails, or could not be checked; one is worded as one; the section stays on a word that can\'t be reduced any more', async () => {
  const w = W();
  const differences = [{ path: 'dog.age', only: 'atoms' }, { path: 'dog.coat', only: 'word' }, { path: 'dog.name', only: null }];
  const lines = [fill(T.X299[1], { field: 'dog.age' }), fill(T.X299[0], { field: 'dog.coat' }), fill(T.X299[2], { field: 'dog.name' })];
  const three = withAtoms({ outcome: 'fails', cause: 'differs', unplaced: 2, differences }, { outcome: 'fails', cause: 'schemas', failing: 1, unchecked: 1, total: 2 }, A_MAIN);
  await withPage({ at: AT, answers: { [READ]: three } }, async (p) => {
    assert(atomsHeading(p.env.tree) === fill(T.X296[1], { n: 9 }), `RP22: the word can't be reduced now, and its Atoms still show; h2s ${show(h2s(p.env.tree))}`);
    assert(!createButton(p.env.tree), 'RP22: with no button');
    assert(body(p).includes(fill(T.X283[1], { n: A_MAIN.reducible.notPassing, m: A_MAIN.reducible.total })), 'RP22: the answer counts the checks alone, not the Atoms\' two results');
    assert(foldOf(result(p, 0)) && !foldOf(result(p, 1)), 'RP22: the fields fold under the first result, not the second');
    rowIs('RP22 (matches)', result(p, 0), { mark: 'fails', label: T.X298[0], line: fill(T.X292[0], { n: 3 }) });
    rowIs('RP22 (fits)', result(p, 1), { mark: 'fails', label: T.X298[1], line: fill(T.X272[0], { n: 1, m: 2 }) });
    const holder = () => all(p.env.tree, (x) => isNode(x) && flat(text(x)).includes(T.X298[0]) && foldOf(x)).sort((a, b) => flat(text(a)).length - flat(text(b)).length)[0];
    assert(holder() && foldOf(holder()).props['aria-expanded'] === false && !body(p).includes(lines[0]), `RP22: the fields stand under "${w.X33[1]}", closed at first`);
    await press(p, foldOf(holder()), `"${w.X33[1]}" of the first result`);
    const items = all(holder(), (x) => isNode(x) && x.type === 'li').map((x) => flat(text(x)));
    assert(show(items.filter((l) => l.startsWith('dog.'))) === show(lines), `RP22: open, a line for each, ${show(lines)} (${ATOMS_ADR} Decision 9, X299); got ${show(items)}`);
    for (const { path: f } of differences) assert(all(holder(), (x) => isNode(x) && hasClass(x, 'mono') && flat(text(x)) === f).length >= 1, `RP22: ${f} in mono`);
    assert(body(p).includes(fill(T.X300[0], { n: 2 })), `RP22: "${fill(T.X300[0], { n: 2 })}"; body ${show(body(p).slice(-900))}`);
  });
  await withPage({ at: AT, answers: { [READ]: withAtoms({ outcome: 'fails', cause: 'differs', unplaced: 1, differences: differences.slice(1, 2) }, { outcome: 'unchecked', cause: 'schemas', unchecked: 1 }) } }, async (p) => {
    rowIs('RP22 (one field)', result(p, 0), { mark: 'fails', label: T.X298[0], line: T.X292[1] });
    rowIs('RP22 (one not checked)', result(p, 1), { mark: 'unchecked', label: T.X298[1], line: fill(T.X272[1], { n: 1, m: 2 }) });
    if (!body(p).includes(T.X300[1])) await press(p, all(p.env.tree, (x) => isNode(x) && flat(text(x)).includes(T.X298[0]) && foldOf(x)).map(foldOf).pop(), 'the fold');
    assert(body(p).includes(T.X300[1]), `RP22: "${T.X300[1]}"`);
  });
  const stopped = { outcome: 'unchecked', cause: 'blocked' };
  await withPage({ at: AT, answers: { [READ]: withAtoms(stopped, { ...stopped, total: 0 }, A_NODOC) } }, async (p) => {
    [0, 1].forEach((i) => rowIs(`RP22 (no Tapestry JSON, result ${i + 1})`, result(p, i), { mark: 'unchecked', label: T.X298[i], line: fill(T.X278, { row: T.X270 }) }));
  });
});

test('RP23 [Atoms AC1]: "Create its Atoms…" asks first: it sends one dry run, and a card reads "Create the Atoms of Rover?" with the dry run\'s three counts, that Rover stays as it is and what can\'t be undone, "Create its Atoms" and "Cancel"; until the counts are in it can\'t be confirmed; nothing is made', async () => {
  const w = W();
  const h = hold();
  await onCard({ answers: { [CREATE]: [h, null] } }, 'RP23', async (p) => {
    assert(show(sentTo(p)) === show([DRY]), `RP23: one POST, ${show(DRY)} (${ATOMS_ADR} Decision 8: "The card shows the dry run's counts"); sent ${show(sentTo(p))}`);
    const early = buttonsNamed(p.env.tree, T.CH364)[0];
    assert(body(p).includes(CARD()) && (!early || early.props.disabled === true) && !body(p).includes(fill(T.CH362[0], { n: 9 })), `RP23: "${CARD()}" stands at once, with no counts and nothing to confirm yet`);
    h.release(null);
    await calm(p);
    const t = body(p);
    for (const line of [CARD(), fill(T.CH362[0], { n: 9 }), fill(T.CH362[1], { n: 6 }), fill(T.CH362[2], { n: 2 }), fill(T.CH363, { name: 'Rover' })]) assert(t.includes(line), `RP23: the card reads "${line}" (${ATOMS_ADR} Decision 9); body ${show(t.slice(-900))}`);
    const [yes, no] = [buttonsNamed(p.env.tree, T.CH364), buttonsNamed(p.env.tree, w.CH27)];
    assert(yes.length === 1 && !yes[0].props.disabled && no.length === 1, `RP23: "${T.CH364}" and "${w.CH27}"; got ${yes.length} and ${no.length}`);
    assert(posts(p).length === 1 && toasts(p.env.tree).length === 0 && reads(p).length === 1, 'RP23: nothing is made: one POST, the dry run, no toast, no new read');
  });
});

test('RP24 [Atoms AC1]: "Cancel" closes the card: nothing more is sent, and "Create its Atoms…" is there to press again', async () => {
  const w = W();
  await onCard({}, 'RP24', async (p) => {
    await press(p, buttonsNamed(p.env.tree, w.CH27)[0], `"${w.CH27}"`);
    assert(!body(p).includes(CARD()) && createButton(p.env.tree), 'RP24: the card is gone and the button stands');
    assert(show(sentTo(p)) === show([DRY]), `RP24: only the dry run was sent; got ${show(sentTo(p))}`);
  });
  const h = hold();
  await onCard({ answers: { [CREATE]: [h, null] } }, 'RP24', async (p) => {
    await press(p, buttonsNamed(p.env.tree, w.CH27)[0], `"${w.CH27}"`);
    h.release(null);
    await calm(p);
    assert(!body(p).includes(CARD()) && createButton(p.env.tree) && alerts(p.env.tree).length === 0, 'RP24: a dry run that answers after "Cancel" opens nothing');
  });
});

test('RP25 [Atoms AC1, AC5]: "Create its Atoms" sends one change, with the node alone, and can\'t be pressed twice; made, a toast reads "Rover has its Atoms.", the card goes, and the tab reads again and shows them', async () => {
  const h = hold();
  await onCard({ answers: { [READ]: [ok(A_PASS), ok(A_WITH)], [CREATE]: [null, h, null] } }, 'RP25', async (p) => {
    await press(p, buttonsNamed(p.env.tree, T.CH364)[0], `"${T.CH364}"`);
    const during = buttonsNamed(p.env.tree, T.CH364)[0];
    assert(!during || during.props.disabled === true, `RP25: while it is made, "${T.CH364}" can't be pressed again`);
    assert(show(sentTo(p)) === show([DRY, GO]), `RP25: the change is ${show(GO)}; sent ${show(sentTo(p))}`);
    h.release(null);
    await calm(p);
    assert(show(toasts(p.env.tree)) === show([fill(T.CH365, { name: 'Rover' })]), `RP25: the toast "${fill(T.CH365, { name: 'Rover' })}" (${ATOMS_ADR} Decision 9, CH365); got ${show(toasts(p.env.tree))}`);
    assert(reads(p).length === 2 && atomsHeading(p.env.tree) === fill(T.X296[1], { n: 9 }), `RP25: the tab reads again and shows them; ${reads(p).length} reads, h2s ${show(h2s(p.env.tree))}`);
    assert(!body(p).includes(CARD()) && posts(p).length === 2, 'RP25: the card is gone, and nothing more was sent');
  });
});

test('RP26 [Atoms AC7]: when the dry run, or the change, finds that Rover has its Atoms already, the card goes, no toast says they were made, and the tab reads again and shows them', async () => {
  const already = ok({ outcome: 'already-atomized', atoms: 9, values: { made: 0, shared: 0 }, match: MATCHES, change: null });
  for (const [label, answers, sent] of [['the dry run', [already], [DRY]], ['the change', [null, already], [DRY, GO]]]) {
    await onCard({ answers: { [READ]: [ok(A_PASS), ok(A_WITH)], [CREATE]: answers } }, `RP26 (${label})`, async (p) => {
      if (sent.length === 2) await press(p, buttonsNamed(p.env.tree, T.CH364)[0], `"${T.CH364}"`);
      assert(show(sentTo(p)) === show(sent), `RP26 (${label}): sent ${show(sentTo(p))}`);
      assert(!body(p).includes(CARD()) && toasts(p.env.tree).length === 0, `RP26 (${label}): no card and no toast; toasts ${show(toasts(p.env.tree))}`);
      assert(reads(p).length === 2 && atomsHeading(p.env.tree) === fill(T.X296[1], { n: 9 }), `RP26 (${label}): the tab reads again; ${reads(p).length} reads, h2s ${show(h2s(p.env.tree))}`);
    });
  }
});

test('RP27 [Atoms AC8, AC11]: refused, by the dry run or by the change, a panel reads "The Atoms of Rover are not created" and why: what this instance is missing, that Rover can\'t be reduced now, that a concept is protected, or that it was refused, with the code under the technical details; never the operation\'s words, and no toast', async () => {
  const w = W();
  const SECRET = 'per design D9, run graph create-atoms';
  const no = (status, code, extra = {}) => ({ __status: status, body: { success: false, code, error: SECRET, ...extra } });
  const missing = ['the concept "tapestry value"', 'the relationship type "has tapestry value"'];
  const plain = (x) => x.replace(/\*\*/g, '');
  for (const [label, refusal, says] of [
    ['not-ready', no(409, 'not-ready', { missing }), (t) => { const [a, z] = T.CH367.split('{missing}'); const at = t.indexOf(a); return at >= 0 && missing.every((m) => t.indexOf(m) > at) && t.indexOf(missing[0]) < t.indexOf(missing[1]) && t.slice(t.indexOf(missing[1]) + missing[1].length).startsWith(z); }],
    ['not-reducible', no(409, 'not-reducible', { problems: [{ path: 'data.noLists', message: SECRET }] }), (t) => t.includes(fill(T.CH368, { name: 'Rover' }))],
    ['protected-concept', no(403, 'protected-concept', { concepts: [K.dog] }), (t) => t.includes(plain(fill([].concat(w.CH47)[0], { concept: 'dog' })))],
    ['another code', no(409, 'atoms-would-differ'), (t) => t.includes(w.CH54) && t.includes(w.CH53[0])],
  ]) {
    for (const [when, answers] of [['the dry run', [refusal]], ['the change', [null, refusal]]]) {
      await onCard({ answers: { [CREATE]: answers } }, `RP27 (${label})`, async (p) => {
        const at = `RP27 (${label}, ${when})`;
        if (when === 'the change') await press(p, buttonsNamed(p.env.tree, T.CH364)[0], `"${T.CH364}"`);
        const a = alerts(p.env.tree);
        assert(a.length === 1 && a[0].words.includes(fill(T.CH366, { name: 'Rover' })), `${at}: a panel titled "${fill(T.CH366, { name: 'Rover' })}" (${ATOMS_ADR} Decision 9, CH366); got ${show(a.map((x) => x.words))}`);
        assert(says(a[0].words), `${at}: it says why (CH367, CH368, CH47 or CH54); got ${show(a[0].words)}`);
        assert(!body(p).includes(SECRET) && toasts(p.env.tree).length === 0 && posts(p).length === answers.length, `${at}: not the operation's words, no toast, nothing sent again`);
      });
    }
  }
});

test('RP28 [Atoms AC1]: a dry run or a change that gets no answer shows the same title with "Try again", which sends that call again; a 401 goes to the gate', async () => {
  const w = W();
  await onCard({ answers: { [CREATE]: [R500, null] } }, 'RP28', async (p) => {
    const [a] = alerts(p.env.tree);
    assert(a && a.words.includes(fill(T.CH366, { name: 'Rover' })) && a.words.includes(w.CH509), `RP28 (the dry run): "${fill(T.CH366, { name: 'Rover' })}" with "${w.CH509}"; got ${show(a && a.words)}`);
    assert(!buttonsNamed(a.node, w.CH507).length, `RP28 (the dry run): no "${w.CH507}" (CH507)`);
    await press(p, buttonsNamed(a.node, w.X33[0])[0], `"${w.X33[0]}"`);
    assert(show(sentTo(p)) === show([DRY, DRY]), `RP28 (the dry run): "${w.X33[0]}" sends the dry run again; sent ${show(sentTo(p))}`);
  });
  await onCard({ answers: { [CREATE]: [null, R500, null] } }, 'RP28', async (p) => {
    await press(p, buttonsNamed(p.env.tree, T.CH364)[0], `"${T.CH364}"`);
    const [a] = alerts(p.env.tree);
    assert(a && a.words.includes(w.CH506) && a.words.includes(w.CH52), `RP28 (the change): "${w.CH506}" with "${w.CH52}"; got ${show(a && a.words)}`);
    assert(!buttonsNamed(a.node, w.X33[0]).length, `RP28 (the change): no "${w.X33[0]}" (X33)`);
    const reloadBtn = buttonsNamed(a.node, w.CH507)[0];
    assert(reloadBtn, `RP28 (the change): "${w.CH507}" (CH507)`);
    let reloads = 0;
    const prevReload = global.window.location.reload;
    global.window.location.reload = () => { reloads += 1; };
    try {
      await press(p, reloadBtn, `"${w.CH507}"`);
    } finally {
      global.window.location.reload = prevReload;
    }
    assert(reloads === 1 && show(sentTo(p)) === show([DRY, GO]), `RP28 (the change): "${w.CH507}" reloads with no extra request; reloads=${reloads} sent=${show(sentTo(p))}`);
  });
  await onCard({ answers: { [CREATE]: [refused(401, 'sign-in-required', 'sign in')] } }, 'RP28', async (p) => { assert(p.status.includes(401), `RP28: a 401 goes to the gate; got ${show(p.status)}`); });
});

test('RP29 [Atoms AC10]: an Atom is not a word: its Advanced shows its Neo4j properties with no tab row and no "Node reduction", and sends no checklist read, though the concept atom holds it', async () => {
  const w = W();
  await withPage({ at: advancedAddress(K.atom, { tab: 'reduction' }) }, async (p) => {
    const kinds = p.f.calls.map((c) => c.kind);
    assert(kinds.includes('describe-properties') && body(p).includes(w.X199[0]), `RP29: "Neo4j properties" shows (the page ran); sent ${show(kinds)}`);
    assert(!body(p).includes(w.X198[2]) && !kinds.includes(READ) && !firstRow(p.env.tree), `RP29: no "${w.X198[2]}" and no checklist read (${ATOMS_ADR} Decision 8); sent ${show(kinds)}`);
  });
});

test('RP30 [Atoms review round 1]: Advanced says "Advanced. This is the node as the graph stores it." on Node reduction, which can change the graph, and still adds "The Explorer only reads." on its other tabs', async () => {
  const only = W().X196;
  const line = 'Advanced. This is the node as the graph stores it.';
  assert(only === `${line} The Explorer only reads.`, `guard: X196; got ${show(only)}`);
  await withPage({ at: AT }, async (p) => {
    assert(body(p).includes(line) && !body(p).includes('The Explorer only reads'), `RP30: X301 alone (${ATOMS_ADR} Amendment 1, point 9); body ${show(body(p).slice(0, 400))}`);
  });
  for (const tab of ['properties', 'stored']) await withPage({ at: advancedAddress(K.rover, { tab }) }, async (p) => { assert(body(p).includes(only), `RP30: X196 on ${tab}`); });
});

test('RP31 [Atoms review round 1]: once Rover\'s Atoms are made, or found there already, focus goes to the heading "Its Atoms · 9" when the tab has read again, and not to a button that goes; opened with them there, the tab takes no focus', async () => {
  const already = ok({ outcome: 'already-atomized', atoms: 9, values: { made: 0, shared: 0 }, match: MATCHES, change: null });
  const heading = fill(T.X296[1], { n: 9 });
  for (const [label, answers] of [['made', [null, null]], ['there already', [null, already]]]) {
    await onCard({ answers: { [READ]: [ok(A_PASS), ok(A_WITH)], [CREATE]: answers } }, `RP31 (${label})`, async (p) => {
      p.focused.length = 0;
      await press(p, buttonsNamed(p.env.tree, T.CH364)[0], `"${T.CH364}"`);
      assert(atomsHeading(p.env.tree) === heading, 'guard: the tab has read again');
      const on = p.focused.map((x) => `${x.type} ${flat(text(x))}`);
      assert(show(on) === show([`h2 ${heading}`]) && String(p.focused[0].props.tabIndex) === '-1', `RP31 (${label}): focus goes once, to "${heading}", which takes it from code; got ${show(on)}`);
    });
  }
  await withPage({ at: AT, answers: { [READ]: ok(A_WITH) } }, async (p) => { assert(p.focused.length === 0, `RP31: no focus moves as the tab opens; got ${show(p.focused.map((x) => flat(text(x))))}`); });
});

test('RP32 [Atoms review round 2]: after the Atoms are made, focus goes to their heading that once: "Check again" reads again and keeps it', async () => {
  await onCard({ answers: { [READ]: [ok(A_PASS), ok(A_WITH), ok(A_WITH)], [CREATE]: [null, null] } }, 'RP32', async (p) => {
    await press(p, buttonsNamed(p.env.tree, T.CH364)[0], `"${T.CH364}"`);
    assert(p.focused.length > 0, 'RP32: guard: focus went to the heading');
    p.focused.length = 0;
    await press(p, buttonsNamed(p.env.tree, T.X280)[0], `"${T.X280}"`);
    assert(reads(p).length === 3 && p.focused.every((x) => flat(text(x)) === T.X280), `RP32: a third read, and focus goes nowhere but "${T.X280}"; got ${reads(p).length} reads and ${show(p.focused.map((x) => flat(text(x))))}`);
  });
});

test('RP33 [Atoms review round 2]: "Check again" with the card open closes the card and keeps the focus: a browser takes it from a button that is disabled, so it is given back once the answer is in, unless it is somewhere else by then, and the page doesn\'t scroll to it, so the answer stays in view. It never goes to "Create its Atoms…", which the new answer may take away; "Cancel" does give it back to that button', async () => {
  for (const elsewhere of [false, true]) {
    const h = hold();
    await onCard({ answers: { [READ]: [ok(A_PASS), h] } }, 'RP33', async (p) => {
      p.focused.length = 0;
      p.how.length = 0;
      await press(p, buttonsNamed(p.env.tree, T.X280)[0], `"${T.X280}"`);
      assert(!body(p).includes(CARD()) && reads(p).length === 2 && p.focused.length === 0, 'RP33: guard: the card is closed, the tab reads again, and no focus moves yet');
      document.activeElement = elsewhere ? { tagName: 'A' } : document.body;
      h.release(ok(A_WITH));
      await calm(p);
      document.activeElement = null;
      const on = p.focused.map((x) => flat(text(x)));
      assert(show(on) === show(elsewhere ? [] : [T.X280]), `RP33: ${elsewhere ? 'focus is on a link by then, and stays' : `focus is on "${T.X280}" again`} (${ATOMS_ADR} Amendment 2, point 9); got ${show(on)}`);
      assert(p.how.every((h) => h && h.preventScroll === true), `RP33: and it is given without scrolling; got ${show(p.how)}`);
    });
  }
  // A press that is over takes no focus later: the Atoms made after it send it to their heading alone.
  const [second, last] = [hold(), hold()];
  await onCard({ answers: { [READ]: [ok(A_PASS), second, last] } }, 'RP33', async (p) => {
    await press(p, buttonsNamed(p.env.tree, T.X280)[0], `"${T.X280}"`);
    second.release(ok(A_PASS));
    await calm(p);
    await press(p, createButton(p.env.tree), `"${T.CH360}"`);
    p.focused.length = 0;
    await press(p, buttonsNamed(p.env.tree, T.CH364)[0], `"${T.CH364}"`);
    last.release(ok(A_WITH));
    await calm(p);
    const on = p.focused.map((x) => flat(text(x)));
    assert(reads(p).length === 3 && on.length === 1 && on[0] !== T.X280, `RP33: once made, focus goes to the heading alone; got ${reads(p).length} reads and ${show(on)}`);
  });
  await onCard({}, 'RP33', async (p) => {
    p.focused.length = 0;
    await press(p, buttonsNamed(p.env.tree, W().CH27)[0], `"${W().CH27}"`);
    assert(show(p.focused.map((x) => flat(text(x)))) === show([T.CH360]), `RP33: Cancel gives focus back to "${T.CH360}"; got ${show(p.focused.map((x) => flat(text(x))))}`);
  });
});

test('RP13: ui/src/pages/explorer/NodeReductionTab.jsx exists, and AdvancedPage.jsx renders it for "reduction" in place of the placeholder, which no longer reads X269', () => {
  const tab = path.join(EXPLORER, 'NodeReductionTab.jsx');
  assert(fs.existsSync(tab), `RP13: ui/src/pages/explorer/NodeReductionTab.jsx does not exist yet (${ADR} Decision 6)`);
  const page = fs.readFileSync(path.join(EXPLORER, 'AdvancedPage.jsx'), 'utf8');
  assert(/NodeReductionTab/.test(page), `RP13: AdvancedPage.jsx renders NodeReductionTab (${ADR} Decision 6)`);
  assert(!/X269/.test(page) && !/function NodeReduction\s*\(/.test(page), `RP13: AdvancedPage.jsx no longer holds the placeholder card or X269 (${ADR} Implementation notes)`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}node-reduction #1 and node-reduction-verdict #1 and #2: Node reduction UI tests${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass += 1;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail += 1;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };
if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
