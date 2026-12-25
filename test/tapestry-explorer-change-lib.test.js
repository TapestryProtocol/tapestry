'use strict';
/**
 * tapestry-explorer-change #4: the rules every change in the Explorer shares, from the outside. src/lib/explorerChange.js
 * (who sees a change control, the form's fields, the slug, the fields sent, what an operation's answer means, each
 * problem's "Needs a change" line and where it stands) and the story's words in src/lib/explorerWords.js.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/4-make-a-new-element.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0004-make-a-new-element-and-the-shared-change-pieces.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/4-make-a-new-element.test-plan.md
 *
 * Stack-free. Every expected string is read at run time from product-team/guides/tapestry-explorer-design-words.md or,
 * for the problem lines, from the guide's table "How the Explorer words a problem"
 * (product-team/guides/tapestry-explorer-design-guide.md); the limit words the guide leaves to "in words" are the plan's
 * (section "Words the plan pins").
 *
 *   CL1  explorerChange.js is plain CommonJS with no require, exports the ADR's functions, and the alias
 *        @tapestry/explorerChange stands in ui/vite.config.js
 *   CL2  canChange: owner-and-admins for the owner and an admin; owner-only for the owner alone; nobody else, and
 *        nothing for an access it does not know
 *   CL3  slugOf equals src/lib/dtag.js's slug after the name is trimmed and its white space folded, for every name tried
 *   CL4  formFields: one entry per top-level field but name and slug; the input each type gives; required from the
 *        section's required list; required fields first, then path order; no input for an object or a list; a field
 *        whose values are a concept's elements is a chooser; description and first example from the field's schema
 *   CL5  formFields with no usable JSON Schema: the properties alone, none required
 *   CL6  fieldsOf: an empty input is left out; a number in full becomes a number, else stays text; Yes and No are true
 *        and false, no answer left out; a chooser's value is sent as given
 *   CL7  answerOf: done, gate, fields, held, unreached and refused, as the ADR's table sorts them; no kind carries the
 *        operation's error text
 *   CL8  problemLine for required, type, enum and const, format, the limits, and a value an enumerated field does not
 *        allow, each the guide's sentence with the concept in bold
 *   CL9  problemLine adds the field's first example, else its description; a keyword with no rule gives the guide's
 *        fallback line and says it has no rule
 *   CL10 problemTargets: each problem under its field's input; name and slug under Name; a field with no input, or a
 *        problem outside the section, in the panel
 *   CW1  WORDS holds every CH string the story shows, equal to the words file's, with X127's "Name" and X118's Yes and
 *        No already there. Re-aimed by story tapestry-explorer-change #20 (ADR tapestry-explorer-change/0020 Decision
 *        10): CH16 is held to both its forms, ["· required", "required"], so CW1 fails until WORDS.CH16 takes them
 *   CW2  CH44one is CH44's form for a new element, said of one field (ADR 0001 Decision 7)
 *   CW3  the problem lines stand beside WORDS as PROBLEM_LINES, each equal to the guide's table, so the words test W2
 *        holds every WORDS id to the words file (ADR 0001 Decision 7, as the plan places it)
 *
 * EXPECTED at Test Design: every test fails. CL1 to CL10 at the missing src/lib/explorerChange.js; CW1 to CW3 at the
 * first CH id WORDS lacks.
 *
 * Story tapestry-explorer-change #5, "The name is taken" (ADR tapestry-explorer-change/0005 Decisions 2, 3 and 7; plan
 * engineering-team/stories/tapestry-explorer-change/5-the-name-is-taken.test-plan.md) adds:
 *   CL11 LOOKUP_PAUSE is 300 ms, the Nodes filter's FILTER_PAUSE, so the Explorer has one feel for "stops typing"
 *   CL12 nameKey: the name trimmed, white space folded as cleanName folds it, lowercased; null when empty
 *   CL13 matchLine: a row's second line, '{kind} · made by {who} · {key}': K5 with this concept's name for a node in
 *        it, else K5 or K6 over its concepts other than word; K24 for a placeholder, K27 for an outside node; "you"
 *        when it is the instance's own, else the author cut to 8 and "…"; the key cut to 8 and "…"
 *   CL14 nameBox: null with nothing to show; CH38 for one match or several, "words" or "nodes", "word" or "node";
 *        rows in this concept first, then the rest, each by name then key, no key twice; Open (CH39) and Add (CH40);
 *        the new row (CH41); more past the rows
 *   CL15 nameBox when taken: CH42, the repeat first with Open, no new row, and the repeat counted once
 *   CW4  WORDS holds CH38 [many, one], CH39, CH40, CH41 [title, line, control, chosen], CH42, CH72 and CH73 [many,
 *        one], equal to the words file, and CH39line, the row line's frame quoted from the NameTaken drawing
 * EXPECTED at Test Design for story 5: CL11 to CL15 fail at the first function explorerChange.js does not export yet
 * (LOOKUP_PAUSE, nameKey, matchLine, nameBox); CW4 at the first id WORDS lacks (CH38). CL1 to CW3 pass as before.
 *
 * Story tapestry-explorer-change #6, "Make a required description optional" (ADR tapestry-explorer-change/0006
 * Decisions 1, 2, 5 and 8; plan engineering-team/stories/tapestry-explorer-change/6-make-a-required-description-optional.test-plan.md)
 * adds:
 *   CL16 descriptionOffer: null with no required Description entry (not required, no description property node);
 *        then, in update-property's order, gone, the author (unknown or none: alone; owner or another: not-own),
 *        firmware, no key (alone), else offer with the top-level description property's tapestryKey
 *   CL17 authorWords: "The instance's owner" (X201's second value with a capital), or the key cut by cutPubkey
 *   CL18 notRequired: a copy with the field out of the section's required list; the answer given untouched
 *   CL19 withoutRequired: only the section's required problem on description goes; nothing given is changed
 *   CL20 keepOrder: the order the form opened with; a new field last; a field gone stays gone
 *   CW5  WORDS holds CH18 (its 2026-12-15 wording), CH19 and CH65 to CH71 equal to the words file, and no CH20
 * EXPECTED at Test Design for story 6: CL16 to CL20 fail at the first function explorerChange.js does not export yet
 * (descriptionOffer, authorWords, notRequired, withoutRequired, keepOrder); CW5 at the first id WORDS lacks (CH18).
 *
 * Story tapestry-explorer-change #7, "Delete a node, saying first what goes with it" (ADR tapestry-explorer-change/0007
 * Decisions 1 and 3 to 7; plan engineering-team/stories/tapestry-explorer-change/7-delete-a-node.test-plan.md) adds:
 *   CL21 deleteAsks: true only for a writer on an own word whose place is an element; every other case false
 *   CL22 deleteShown: true only for a done answer of would-delete or blocked
 *   CL23 deleteRows: each relationship in order, its ends by direction (the word, a node by name and key, a tag by its
 *        type), then the tags row; past DELETE_ROWS_SHOWN (10) rows the rest is counted in `more`
 *   CL24 blockedFills: for one node, its name alone for CH137's first form; for more, "{n} nodes" and the first two
 *        nodes' names joined by " and ", for its second; a key cut to 8 for a node with no name
 *   CL25 deleteOutcome: confirm, blocked, deleted (with the first concept, letterRemains and change), gone, gate, held,
 *        unreached and refused, never the operation's own words
 *   CL26 answerOf keeps a protected-concept refusal's concepts on held, and gives { kind: 'held' } as before without them
 *   CW6  WORDS holds CH14, CH50, CH55 to CH60, CH137 (both its forms) to CH140 and CH142 (its two forms without the
 *        tags' names) equal to the words file
 * EXPECTED at Test Design for story 7: CL21 to CL25 fail at the first function explorerChange.js does not export yet
 * (deleteAsks, deleteShown, deleteRows, blockedFills, deleteOutcome); CL26 at held carrying no concepts; CW6 at the first
 * id WORDS lacks (CH14).
 *
 * Story tapestry-explorer-change #8, "Add and remove a relationship, and move one of its ends" (ADR
 * tapestry-explorer-change/0008 Decisions 2 and 4 to 10; plan
 * engineering-team/stories/tapestry-explorer-change/8-relationships.test-plan.md) adds:
 *   CL27 relationshipControls: takes(type) for a type list-relationship-types answers, reserved(type) for one it
 *        reserves, its types and the concept's key; null for an answer with no lists
 *   CL28 relationshipEnds: the word's name at its end; the other by name, worked-out name, or key cut to 8 and "…"
 *   CL29 newRelationship: CH80 ("out") runs from the word, CH81 ("in") to it; inputs { from, to, type } alone
 *   CL30 moveSteps: the removal of the row, then its addition with the other end moved; the word keeps its end
 *   CL31 relationshipOutcome: added, there, removed, gone, moved (with moveChange's entry), gate, held, unreached and
 *        refused (with its input and step), never the operation's own words
 *   CL32 lostEnd: unknown-node naming the other node's end; in a batch, only the add step's
 *   CL33 heldConcept: the first protected concept the page knows by name, else null
 *   CL34 propertyNames: the property names A to Z
 *   CL35 graphChoices: the first 10 rows, how many more, and whether none matches
 *   CL36 fillRuns: a template as runs, bold, mono for backticks and mono slots, a list in a mono slot joined by "and"
 *   CL37 answerOf keeps a refusal's input and step ({ index, op }) when it gives them; as before when it does not
 *   CW7  WORDS holds CH8, CH9 (the control and its accessible name), CH74 to CH94, CH95 (the same), CH96 to CH102 and
 *        CH141 equal to the words file
 * EXPECTED at Test Design for story 8: CL27 to CL36 fail at the first function explorerChange.js does not export yet
 * (relationshipControls, relationshipEnds, newRelationship, moveSteps, relationshipOutcome, lostEnd, heldConcept,
 * propertyNames, graphChoices, fillRuns); CL37 at the input answerOf leaves out; CW7 at the first id WORDS lacks (CH8).
 *
 * Story tapestry-explorer-change #18, "A concept's properties: add, change and remove one" (ADR
 * tapestry-explorer-change/0018 Decision 13; plan engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.test-plan.md)
 * adds:
 *   CW10 WORDS holds CH161 to CH195 equal to the words file: CH195, CH161, CH164, CH171, CH172, CH178, CH183 and CH187
 *        as lists of their forms in its order, every other row as its one string
 * Its functions are tested in test/tapestry-explorer-properties-lib.test.js (PL1 to PL12).
 * EXPECTED at Test Design for story 18: CW10 (first CW8, then CW9) at the first id WORDS lacks (CH160, now CH195).
 *
 * Story tapestry-explorer-change #9, "Make a set, put it under another set, take it out, and delete an empty one" (ADR
 * tapestry-explorer-change/0009 Decisions 2 and 4 to 10; plan
 * engineering-team/stories/tapestry-explorer-change/9-sets.test-plan.md) adds:
 *   CL38 setPlaces: the concept's own sets by a walk from its superset through own sets, from list-set-links' facts;
 *        CH110 on each, CH111 where delete-set takes it, the take-out lines firmware and peers leave free; null with no
 *        facts; a stray keeps its controls
 *   CL39 setChoices: the superset first, then the concept's own sets by name, less what it is told and strays
 *   CL40 setOutcome over create-set's, link-set's and unlink-set's answers: created, exists, linked, unlinked, left,
 *        same, gate, held, unreached and refused with its input, never the operation's words
 *   CL41 holdsWords: W6 and X94's words, the elements first, joined by "and"; null for nothing
 *   CL42 setBlockedLines: one line a code, in the order not-empty, in-use, claimed, still-linked, counts added up
 *   CL43 setOutcome over delete-set's answers; setDeleteRows: deleteRows over the relationships and counts.tags
 *   CL44 strayRows: a set the read lists no more kept, less the parent it left; let go once the read lists it again
 *   CW8  WORDS holds CH10, CH103 to CH126, CH143, CH159 and CH160 equal to the words file (CH159 and CH160, and
 *        CH123's and CH125's forms for one, came with review 1)
 * EXPECTED at Test Design for story 9: CL38 to CL44 fail at the first function explorerChange.js does not export yet
 * (setPlaces, setChoices, setOutcome, holdsWords, setBlockedLines, setDeleteRows, strayRows); CW8 at the first id
 * WORDS lacks (CH10).
 *
 * Story tapestry-explorer-change #16, "A property's values from a concept" (ADR tapestry-explorer-change/0016 Decision
 * 13 and owner decisions 3 to 5; plan engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.test-plan.md)
 * adds:
 *   CW11 WORDS holds CH200 to CH218 equal to the words file: CH200, CH201 and CH208 as lists of their forms in its
 *        order, every other row as its one string
 *   CW12 the words file holds CH219, CH310 and CH208's "at least" form as ADR 0016's owner gate approved them, and WORDS
 *        holds CH219 and CH310 equal to it; the guide names CH219 and CH310, and its re-read list names
 *        enumerated-elsewhere (owner decision 5)
 * Its functions are tested in test/tapestry-explorer-values-lib.test.js (VL1 to VL11).
 * EXPECTED at Test Design for story 16: CW11 at the first id WORDS lacks (CH200); CW12 at the words file with no CH219.
 *
 * Story tapestry-explorer-change #10, "Move an element from one set of a concept to another" (ADR
 * tapestry-explorer-change/0010 Decisions 2 and 5 to 7; plan
 * engineering-team/stories/tapestry-explorer-change/10-move-an-element.test-plan.md) adds:
 *   CL45 moveControls: one control for each set of a line the read lets the word leave with somewhere to go, in the
 *        line's order; none for a refused link, nowhere to go, a set gone after a refusal, a set with no key, a concept
 *        the read leaves out; null with no read or a refused node
 *   CL46 moveOutcome over move-element's answers: moved, same, gate, held, unreached and refused with its code and input
 *   CL47 moveSentence: CH135 and CH136 (the author cut to 8), filled; null for the rest, which ChangeFailure words
 *   CW9  WORDS holds CH11 and CH127 to CH136 equal to the words file
 * EXPECTED at Test Design for story 10: CL45 to CL47 fail at the first function explorerChange.js does not export yet
 * (moveControls, moveOutcome, moveSentence); CW9 at the first id WORDS lacks (CH11).
 *
 * Story firmware-safety-switch #3, "The switch and firmware's controls in the Explorer" (ADR
 * firmware-safety-switch/0003 § 7; plan engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md,
 * "Existing suites: new cases and re-aims") retires CH71, CH120, CH135 and CH162, and re-aims:
 *   CW5  CH332 in CH71's place, and no CH71 in WORDS
 *   CW8  CH333 in CH120's place, and no CH120 in WORDS
 *   CW9  CH334 in CH135's place, and no CH135 in WORDS
 *   CW10 CH335 in CH162's place, and no CH162 in WORDS
 *   CL47 moveSentence gives CH334 for firmware-membership
 * Its functions are tested in test/tapestry-explorer-firmware-safety-lib.test.js (FL1 to FL12, FB1 to FB6, FW1 to FW3).
 * EXPECTED NOW (pre-implementation): CW5 fails at WORDS with no CH332 and still holding CH71; CW8 at WORDS with no
 * CH333 and still holding CH120; CW9 at WORDS with no CH334 and still holding CH135; CW10 at WORDS still holding CH162
 * and with no CH335; CL47 at moveSentence still giving the retiring sentence for firmware-membership. Every other case
 * passes now.
 *
 * Story 3's review round 1 (finding 1; ADR firmware-safety-switch/0003 § 5: useChange gives a lock refusal
 * `lock: { code, sentOff }`, and the confirm card's panel draws CH339 with CH340 only when sentOff) adds:
 *   CL48 deleteOutcome, conceptDeleteOutcome and setOutcome keep a refusal's lock as it came, so the card's panel can
 *        read sentOff; a refusal with no lock gives none, as before
 * propertyFailure needs no case: for a lock code it gives no sentence, and ChangeFailure draws the lock sentence.
 * EXPECTED NOW (review round 1, before its fixes): CL48 fails at deleteOutcome, which drops the lock.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LIB = path.join(ROOT, 'src/lib/explorerChange.js');
const WORDS_JS = path.join(ROOT, 'src/lib/explorerWords.js');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const GUIDE_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-guide.md');
const VITE = path.join(ROOT, 'ui/vite.config.js');
const ADR = 'ADR tapestry-explorer-change/0004';
const ADR_FS3 = 'ADR firmware-safety-switch/0003';
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);

function lib(what) {
  assert(fs.existsSync(LIB), `${what}: src/lib/explorerChange.js does not exist yet (${ADR}, Implementation notes, "Shared rules")`);
  delete require.cache[require.resolve(LIB)];
  return require(LIB);
}
function fn(mod, name, what, adr = ADR) {
  assert(typeof mod[name] === 'function', `${what}: explorerChange.js exports no function ${name} (${adr})`);
  return mod[name];
}
function wordsModule() {
  delete require.cache[require.resolve(WORDS_JS)];
  return require(WORDS_JS);
}

// ── the words file and the guide, read at run time ───────────────────────────────────────────────────────────────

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

/** The guide's table "How the Explorer words a problem": its rows, keyword cell to line cell. */
function guideTable() {
  const md = fs.readFileSync(GUIDE_MD, 'utf8');
  const at = md.indexOf('#### How the Explorer words a problem');
  assert(at >= 0, 'the design guide has the section "How the Explorer words a problem"');
  const rows = [];
  for (const line of md.slice(at).split(NL).slice(1)) {
    if (line.startsWith('#')) break;
    if (!line.startsWith('|')) continue;
    const cells = line.split('|').slice(1, -1).map((s) => s.trim());
    if (/^-+$/.test(cells[0]) || cells[0] === 'Keyword that failed') continue;
    rows.push({ keyword: cells[0], line: cells[1], from: cells[2] });
  }
  return rows;
}
const guideRow = (re) => { const r = guideTable().find((x) => re.test(x.keyword)); assert(r, `the guide's table has a row for ${re}`); return r; };

// The guide writes each line after its first with "…", standing for "the JSON Schema of the concept **{concept}**".
const LEAD = 'the JSON Schema of the concept **{concept}**';
const fill = (t, v) => Object.entries(v).reduce((s, [k, x]) => s.split(`{${k}}`).join(String(x)), t);

// ── the fixtures ─────────────────────────────────────────────────────────────────────────────────────────────────

const prop = (name, type, o = {}) => ({
  property: `tk-p-${name}`, name, path: o.path || [name], type, required: !!o.required, description: o.description || null, marked: null,
  enumerates: o.enumerates || null,
});
// dog's properties, in path order as describe-concept gives them, and its wrapped JSON Schema.
const DOG_PROPS = [
  prop('name', 'string'), prop('slug', 'string'), prop('description', 'string'),
  prop('breed', 'string', { enumerates: { superset: 'tk-breed-superset', concept: 'tk-breed' } }),
  prop('born', 'string'), prop('weight', 'number'), prop('legs', 'integer'), prop('goodBoy', 'boolean'),
  prop('address', 'object'), prop('city', 'string', { path: ['address', 'city'] }), prop('toys', 'array'),
  prop('color', 'string'), prop('home', 'string', { enumerates: { superset: 'tk-kennels', concept: null } }),
];
const DOG_SCHEMA = {
  type: 'object',
  required: ['dog'],
  properties: {
    dog: {
      type: 'object',
      required: ['name', 'slug', 'weight', 'breed'],
      properties: {
        name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' },
        breed: { type: 'string', description: 'Which breed the dog is.' },
        born: { type: 'string', format: 'date' },
        weight: { type: 'number', examples: [30, 12.5], description: 'In kilograms.' },
        legs: { type: 'integer' }, goodBoy: { type: 'boolean' },
        address: { type: 'object', properties: { city: { type: 'string' } } },
        toys: { type: 'array', items: { type: 'string' } },
        color: { type: 'string', enum: ['black', 'brown'] },
        home: { type: 'string' },
      },
    },
  },
};

// ── CL1 to CL10 ──────────────────────────────────────────────────────────────────────────────────────────────────

const EXPORTS = ['canChange', 'formFields', 'slugOf', 'fieldsOf', 'answerOf', 'problemLine', 'problemTargets'];

test('CL1: explorerChange.js is plain CommonJS with no require, exports the ADR\'s functions, and the alias @tapestry/explorerChange stands in ui/vite.config.js', () => {
  const m = lib('CL1');
  const missing = EXPORTS.filter((k) => typeof m[k] !== 'function');
  assert(missing.length === 0, `CL1: explorerChange.js exports ${show(missing)} as functions (${ADR}, Implementation notes); got ${show(Object.keys(m))}`);
  const code = fs.readFileSync(LIB, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert(/\bmodule\.exports\b/.test(code), 'CL1: explorerChange.js uses module.exports');
  assert(!/\brequire\s*\(/.test(code), 'CL1: explorerChange.js holds no require(): it is pure, as every src/lib/explorer*.js is');
  assert(!/^\s*(export|import)\b/m.test(code), 'CL1: explorerChange.js holds no ES import or export');
  const vite = fs.readFileSync(VITE, 'utf8');
  assert(/'@tapestry\/explorerChange'\s*:/.test(vite) && /src\/lib\/explorerChange\.js/.test(vite), `CL1: ui/vite.config.js aliases @tapestry/explorerChange to src/lib/explorerChange.js (${ADR}, Implementation notes)`);
});

test('CL2: canChange: owner-and-admins for the owner and an admin; owner-only for the owner alone; nobody else', () => {
  const canChange = fn(lib('CL2'), 'canChange', 'CL2');
  const cases = [
    ['owner-and-admins', 'owner', true], ['owner-and-admins', 'admin', true],
    ['owner-and-admins', 'signed-in', false], ['owner-and-admins', 'refused', false], ['owner-and-admins', null, false], ['owner-and-admins', undefined, false],
    ['owner-only', 'owner', true], ['owner-only', 'admin', false], ['owner-only', 'signed-in', false],
    ['anyone', 'owner', false], [undefined, 'owner', false],
  ];
  const wrong = cases.filter(([a, r, want]) => canChange(a, r) !== want).map(([a, r, want]) => `canChange(${show(a)}, ${show(r)}) should be ${want}`);
  assert(wrong.length === 0, `CL2 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

test('CL3: slugOf equals dtag.slug after the name is trimmed and its white space folded, for every name tried', () => {
  const slugOf = fn(lib('CL3'), 'slugOf', 'CL3');
  const dtag = require(path.join(ROOT, 'src/lib/dtag.js'));
  const names = ['Rover', 'Big Rover', '  Big   Rover  ', 'Crème Brûlée', 'R2-D2', 'Ünïcödé dog', 'a\tb\nc', '', '!!!', 'Mr. Bigglesworth III', 'ÅNGSTRÖM_Unit', '42'];
  const wrong = [];
  for (const n of names) {
    const want = dtag.slug(n.trim().replace(/\s+/g, ' '));
    if (slugOf(n) !== want) wrong.push(`slugOf(${show(n)}) is ${show(slugOf(n))}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CL3: the form's slug line must show the slug create-element will make (${ADR} Decision 5): ${wrong.join('; ')}`);
});

test('CL4: formFields gives one entry per top-level field but name and slug, its input, required and order, chooser and hints', () => {
  const formFields = fn(lib('CL4'), 'formFields', 'CL4');
  const got = formFields(DOG_PROPS, DOG_SCHEMA, 'dog');
  assert(Array.isArray(got), `CL4: formFields gives a list; got ${show(got)}`);
  const by = Object.fromEntries(got.map((e) => [e.field, e]));
  const fields = got.map((e) => e.field);
  // Required fields first (weight and breed, in path order: breed before weight), then the rest in path order.
  const want = ['breed', 'weight', 'description', 'born', 'legs', 'goodBoy', 'color', 'home'];
  assert(show(fields) === show(want), `CL4: the fields, required first then path order, with no name, slug, object, list or nested field (${ADR} Decision 3); want ${show(want)}, got ${show(fields)}`);
  const inputs = { breed: 'chooser', weight: 'number', description: 'textarea', born: 'date', legs: 'integer', goodBoy: 'yesno', color: 'text', home: 'text' };
  const wrongInput = Object.entries(inputs).filter(([f, i]) => !by[f] || by[f].input !== i).map(([f, i]) => `${f} should be ${i}, got ${show(by[f] && by[f].input)}`);
  assert(wrongInput.length === 0, `CL4: each field's input follows what it holds (guide, "The edit form"): ${wrongInput.join('; ')}`);
  const req = Object.fromEntries(got.map((e) => [e.field, e.required]));
  assert(req.breed === true && req.weight === true && req.description === false && req.born === false, `CL4: required comes from the section's required list; got ${show(req)}`);
  assert(by.breed.enumerates && by.breed.enumerates.concept === 'tk-breed', `CL4: the chooser knows the concept whose elements it lists; got ${show(by.breed.enumerates)}`);
  assert(by.home.input === 'text', 'CL4: a field whose values come from a set, not a concept, gets a text input (Decision 4)');
  assert(by.weight.examples && by.weight.examples[0] === 30 && by.weight.description === 'In kilograms.', `CL4: a field's description and examples come from its JSON Schema entry; got ${show(by.weight)}`);
  assert(by.breed.description === 'Which breed the dog is.', `CL4: breed's description; got ${show(by.breed.description)}`);
  assert(got.every((e) => e.label === e.field), `CL4: each input's label is its field's name; got ${show(got.map((e) => e.label))}`);
});

test('CL5: formFields with no usable JSON Schema gives the properties alone, none required', () => {
  const formFields = fn(lib('CL5'), 'formFields', 'CL5');
  for (const schema of [null, undefined, 'not a schema', { type: 'object' }, { type: 'object', properties: { cat: { type: 'object' } } }]) {
    const got = formFields(DOG_PROPS, schema, 'dog');
    assert(Array.isArray(got) && got.length === 8, `CL5: with the schema ${show(schema)}, the eight top-level fields still show; got ${show(got && got.map((e) => e.field))}`);
    assert(got.every((e) => e.required === false), `CL5: with the schema ${show(schema)}, nothing is marked required (story, open question; guide's reading); got ${show(got.filter((e) => e.required).map((e) => e.field))}`);
    const born = got.find((e) => e.field === 'born');
    assert(born && born.input === 'text', `CL5: with no schema there is no format, so born is a text input; got ${show(born)}`);
  }
});

test('CL6: fieldsOf leaves an empty input out, sends numbers and yes or no as values, keeps a chooser\'s value', () => {
  const m = lib('CL6');
  const entries = fn(m, 'formFields', 'CL6')(DOG_PROPS, DOG_SCHEMA, 'dog');
  const fieldsOf = fn(m, 'fieldsOf', 'CL6');
  const sent = fieldsOf(entries, { breed: 'tapestry:tk-beagle', weight: '30.5', legs: '4', description: '', born: '   ', goodBoy: 'yes', color: 'black' });
  const want = { breed: 'tapestry:tk-beagle', weight: 30.5, legs: 4, goodBoy: true, color: 'black' };
  assert(show(sent) === show(want), `CL6: ${show(sent)} should be ${show(want)}: empty and blank inputs left out, nothing made up (${ADR} Decision 5)`);
  const text = fieldsOf(entries, { weight: 'heavy', legs: '4 legs', goodBoy: 'no' });
  assert(text.weight === 'heavy' && text.legs === '4 legs' && text.goodBoy === false, `CL6: text that is not a number in full is sent as text, so the operation's type problem words it; No is false; got ${show(text)}`);
  const none = fieldsOf(entries, {});
  assert(show(none) === '{}', `CL6: no answer to Yes or No, and nothing typed, sends no field; got ${show(none)}`);
  const inf = fieldsOf(entries, { weight: 'Infinity', legs: '1e3' });
  assert(inf.weight === 'Infinity' && inf.legs === 1000, `CL6: only a finite number becomes a number; got ${show(inf)}`);
});

test('CL7: answerOf sorts an answer into done, gate, fields, held, unreached or refused, never carrying the error text', () => {
  const answerOf = fn(lib('CL7'), 'answerOf', 'CL7');
  const SECRET = 'Rover is still an element of dog per design D9: run graph add-to-concept';
  const problems = [{ concept: 'tk-dog', path: 'dog', message: '`dog.weight` is required', field: 'dog.weight', keyword: 'required', schemaPath: '#/properties/dog/required', params: { missingProperty: 'weight' } }];
  const cases = [
    [200, { success: true, data: { outcome: 'created' } }, null, { kind: 'done' }],
    [401, { success: false, error: SECRET, code: 'sign-in-required' }, null, { kind: 'gate', status: 401 }],
    [403, { success: false, error: SECRET, code: 'not-allowed' }, null, { kind: 'gate', status: 403 }],
    [400, { success: false, error: SECRET, code: 'invalid-fields', rule: 'element-fits-schema', problems }, null, { kind: 'fields', code: 'invalid-fields' }],
    [400, { success: false, error: SECRET, code: 'value-not-allowed', rule: 'enumerated-value-allowed', problems }, null, { kind: 'fields', code: 'value-not-allowed' }],
    [400, { success: false, error: SECRET, code: 'invalid-fields' }, null, { kind: 'refused', code: 'invalid-fields' }],
    [403, { success: false, error: SECRET, code: 'protected-concept' }, null, { kind: 'held' }],
    [0, null, 'Failed to fetch', { kind: 'unreached' }],
    [500, { success: false, error: SECRET, code: 'failed' }, null, { kind: 'unreached' }],
    [502, null, null, { kind: 'unreached' }],
    [504, { success: false, error: 'timeout' }, null, { kind: 'unreached' }],
    [409, { success: false, error: SECRET, code: 'no-superset' }, null, { kind: 'refused', code: 'no-superset' }],
    [400, { success: false, error: SECRET, code: 'bad-name', input: 'name' }, null, { kind: 'refused', code: 'bad-name' }],
  ];
  const wrong = [];
  for (const [status, body, net, want] of cases) {
    const got = answerOf(status, body, net);
    for (const [k, v] of Object.entries(want)) if (!got || got[k] !== v) wrong.push(`answerOf(${status}, ${body ? body.code || 'success' : 'none'}) should have ${k} ${show(v)}; got ${show(got)}`);
    if (got && JSON.stringify(got).includes(SECRET)) wrong.push(`answerOf(${status}, ${body && body.code}) carries the operation's error text, which no page shows`);
  }
  const done = answerOf(200, { success: true, data: { outcome: 'created', element: { name: 'Rover' } } }, null);
  if (!done || !done.data || done.data.outcome !== 'created') wrong.push(`done carries the answer's data; got ${show(done)}`);
  const fields = answerOf(400, { success: false, error: SECRET, code: 'invalid-fields', problems }, null);
  if (!fields || !Array.isArray(fields.problems) || fields.problems.length !== 1 || fields.problems[0].keyword !== 'required') wrong.push(`fields carries the problems; got ${show(fields)}`);
  assert(wrong.length === 0, `CL7 (${ADR} Decision 6): ${wrong.join('; ')}`);
});

// A problem as the operations now report it (ADR 0001 Decision 7).
const P = (keyword, field, params, extra = {}) => ({ concept: 'tk-dog', path: field.split('.').slice(0, -1).join('.') || field, message: 'the operation\'s words', field, keyword, schemaPath: `#/properties/${field.split('.').join('/properties/')}/${keyword}`, params, ...extra });
const ctxFor = (entries, field, o = {}) => ({ concept: 'dog', entry: entries.find((e) => e.field === field) || null, sectionKey: 'dog', ...o });
const noHint = (e) => (e ? { ...e, examples: null, description: null } : e);

test('CL8: problemLine words required, type, enum, const, format, the limits and a value not allowed by the guide\'s rule', () => {
  const m = lib('CL8');
  const problemLine = fn(m, 'problemLine', 'CL8');
  const entries = fn(m, 'formFields', 'CL8')(DOG_PROPS, DOG_SCHEMA, 'dog').map(noHint);
  const lead = (rest) => `${fill(LEAD, { concept: 'dog' })} ${rest}`;
  const requiredLine = fill(guideRow(/`required`/).line.match(/"([^"]+)"/)[1], { concept: 'dog', field: 'weight' });
  const cases = [
    [P('required', 'dog.weight', { missingProperty: 'weight' }), 'weight', requiredLine],
    [P('type', 'dog.weight', { type: 'number' }), 'weight', lead('requires a number here.')],
    [P('type', 'dog.legs', { type: 'integer' }), 'legs', lead('requires a number here.')],
    [P('type', 'dog.color', { type: 'string' }), 'color', lead('requires text here.')],
    [P('type', 'dog.goodBoy', { type: 'boolean' }), 'goodBoy', lead('requires yes or no here.')],
    [P('type', 'dog.color', { type: 'array' }), 'color', lead('requires a list here.')],
    [P('enum', 'dog.color', { allowedValues: ['black', 'brown'] }, { holds: 'blue' }), 'color', lead('requires one of: black, brown.')],
    [P('const', 'dog.color', { allowedValue: 'black' }, { holds: 'blue' }), 'color', lead('requires one of: black.')],
    [P('format', 'dog.born', { format: 'date' }), 'born', lead('requires a date here, in the form 2021-04-02.')],
    [P('format', 'dog.born', { format: 'date-time' }), 'born', lead('requires a date and time here, in the form 2021-04-02T09:30:00Z.')],
    [P('format', 'dog.color', { format: 'email' }), 'color', lead('requires an email address here, in the form name@example.com.')],
    [P('format', 'dog.color', { format: 'uri' }), 'color', lead('requires a web address here, in the form https://example.com.')],
    [P('minLength', 'dog.color', { limit: 3 }), 'color', lead('requires at least 3 characters here.')],
    [P('maxLength', 'dog.color', { limit: 1 }), 'color', lead('requires at most 1 character here.')],
    [P('minimum', 'dog.weight', { comparison: '>=', limit: 0 }), 'weight', lead('requires a number of at least 0 here.')],
    [P('maximum', 'dog.weight', { comparison: '<=', limit: 90 }), 'weight', lead('requires a number of at most 90 here.')],
    [P('exclusiveMinimum', 'dog.weight', { comparison: '>', limit: 0 }), 'weight', lead('requires a number above 0 here.')],
    [P('exclusiveMaximum', 'dog.weight', { comparison: '<', limit: 90 }), 'weight', lead('requires a number below 90 here.')],
    [P('multipleOf', 'dog.legs', { multipleOf: 2 }), 'legs', lead('requires a multiple of 2 here.')],
    [P('pattern', 'dog.color', { pattern: '^[a-z]+$' }), 'color', lead('requires text that matches the pattern ^[a-z]+$ here.')],
    [P('minItems', 'dog.color', { limit: 2 }), 'color', lead('requires at least 2 items here.')],
    [P('maxItems', 'dog.color', { limit: 1 }), 'color', lead('requires at most 1 item here.')],
  ];
  const wrong = [];
  for (const [problem, field, want] of cases) {
    const got = problemLine(problem, ctxFor(entries, field));
    if (!got || got.known !== true || got.line !== want) wrong.push(`${problem.keyword} ${show(problem.params)}: want ${show(want)} (known), got ${show(got)}`);
  }
  // A value an enumerated field does not allow: the guide's second form of the enum row, named by the source concept.
  const enumLine = guideRow(/`enum`/).line.match(/"([^"]+)"[^"]*"([^"]+)"/);
  assert(enumLine, 'CL8: the guide\'s enum row holds its two sentences');
  const vna = problemLine({ concept: 'tk-dog', path: 'dog.breed', message: 'x', field: 'dog.breed', keyword: null, schemaPath: null, params: { values: ['golden'], reasons: ['not-a-reference'] } }, ctxFor(entries, 'breed', { source: 'breed' }));
  const wantVna = fill(enumLine[2], { value: 'golden', concept: 'breed' });
  if (!vna || vna.known !== true || vna.line !== wantVna) wrong.push(`a value not allowed: want ${show(wantVna)}, got ${show(vna)}`);
  assert(wrong.length === 0, `CL8 (${ADR} Decision 7; guide, "How the Explorer words a problem"; plan, "Words the plan pins"): ${wrong.join('; ')}`);
});

test('CL9: problemLine adds the first example, else the description; a keyword with no rule gives the guide\'s fallback line', () => {
  const m = lib('CL9');
  const problemLine = fn(m, 'problemLine', 'CL9');
  const entries = fn(m, 'formFields', 'CL9')(DOG_PROPS, DOG_SCHEMA, 'dog');
  const typeLine = `${fill(LEAD, { concept: 'dog' })} requires a number here.`;
  const ex = problemLine(P('type', 'dog.weight', { type: 'number' }), ctxFor(entries, 'weight'));
  assert(ex && ex.line === `${typeLine} For example: 30.`, `CL9: weight's first example follows the line, "For example: {first example}." (guide's table, "any keyword"); got ${show(ex)}`);
  const desc = problemLine(P('required', 'dog.breed', { missingProperty: 'breed' }), ctxFor(entries, 'breed'));
  assert(desc && desc.line.endsWith(' Which breed the dog is.'), `CL9: with no example, the field's own description follows the line; got ${show(desc)}`);
  const fallback = guideTable().find((r) => /no rule for/.test(r.keyword));
  assert(fallback, 'CL9: the guide\'s table has the row for a keyword the Explorer has no rule for');
  const want = fill(fallback.line.match(/"([^"]+)"/)[1], { field: 'dog.color' });
  const odd = problemLine(P('propertyNames', 'dog.color', { propertyName: 'X' }), ctxFor(entries.map(noHint), 'color'));
  assert(odd && odd.known === false && odd.line === want, `CL9: an unruled keyword reads ${show(want)} and says it has no rule (known false), so the page adds "Show the technical details"; got ${show(odd)}`);
  const fmt = problemLine(P('format', 'dog.color', { format: 'ipv4' }), ctxFor(entries.map(noHint), 'color'));
  assert(fmt && fmt.known === false, `CL9: a format outside the fixed table has no rule either; got ${show(fmt)}`);
});

test('CL10: problemTargets puts each problem under its input, name and slug under Name, the rest in the panel', () => {
  const m = lib('CL10');
  const entries = fn(m, 'formFields', 'CL10')(DOG_PROPS, DOG_SCHEMA, 'dog');
  const problemTargets = fn(m, 'problemTargets', 'CL10');
  const ps = [
    P('type', 'dog.weight', { type: 'number' }),
    P('required', 'dog.breed', { missingProperty: 'breed' }),
    P('type', 'dog.weight', { type: 'number' }, { message: 'second' }),
    P('pattern', 'dog.slug', { pattern: '^x' }),
    P('type', 'dog.name', { type: 'string' }),
    P('type', 'dog.address', { type: 'object' }),
    P('contains', 'word.wordTypes', { minContains: 1 }),
  ];
  const t = problemTargets(ps, entries, 'dog');
  assert(t && t.fields && Array.isArray(t.name) && Array.isArray(t.panel), `CL10: problemTargets gives { fields, name, panel }; got ${show(t)}`);
  assert((t.fields.weight || []).length === 2 && (t.fields.breed || []).length === 1, `CL10: weight's two problems and breed's one stand under their inputs; got ${show(Object.fromEntries(Object.entries(t.fields).map(([k, v]) => [k, v.length])))}`);
  assert(t.name.length === 2, `CL10: problems at dog.name and dog.slug stand under Name, which the name gives; got ${t.name.length}`);
  assert(t.panel.length === 2 && t.panel.some((p) => p.field === 'dog.address') && t.panel.some((p) => p.field === 'word.wordTypes'), `CL10: a field with no input and a problem outside the section stand in the panel; got ${show(t.panel.map((p) => p.field))}`);
});

// ── CW1 to CW3: the words ────────────────────────────────────────────────────────────────────────────────────────

const ONE = (id) => words(id)[0];
const CH_WANT = () => ({
  CH1: ONE('CH1'), CH15: words('CH15'), CH16: words('CH16') /* re-aimed by story tapestry-explorer-change #20, ADR 0020 Decision 10: both its forms */, CH17: words('CH17'), CH26: words('CH26'), CH27: ONE('CH27'),
  CH28: ONE('CH28'), CH30: ONE('CH30'), CH31: ONE('CH31'), CH32: words('CH32'), CH34: ONE('CH34'), CH35: ONE('CH35'),
  CH36: ONE('CH36'), CH37: ONE('CH37'), CH43: ONE('CH43'), CH44: words('CH44'), CH45: ONE('CH45'), CH47: words('CH47'),
  CH52: words('CH52'), CH53: words('CH53'), CH54: ONE('CH54'), CH63: ONE('CH63'), CH64: words('CH64'),
});
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

test('CW1: WORDS holds every CH string the story shows, equal to the words file\'s, with X127\'s "Name" and X118\'s Yes and No', () => {
  const { WORDS } = wordsModule();
  const wrong = [];
  for (const [id, want] of Object.entries(CH_WANT())) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)} (words file line ${wordsRows().get(id).line})`);
  }
  assert(WORDS.X127 && WORDS.X127[0] === 'Name', `CW1: the Name input's label is X127's "Name"; got ${show(WORDS.X127)}`);
  assert(WORDS.X118 && WORDS.X118[0] === 'Yes' && WORDS.X118[1] === 'No', `CW1: the radio buttons read X118's "Yes" and "No"; got ${show(WORDS.X118)}`);
  assert(wrong.length === 0, `CW1 (${ADR} Decision 10): ${wrong.join('; ')}`);
});

test('CW2: CH44one is CH44\'s form for a new element, said of one field', () => {
  const { WORDS } = wordsModule();
  const many = words('CH44')[1];
  const want = many
    .replace('{n} fields do not fit', '1 field does not fit')
    .replace('Under each of those fields is', 'Under that field is')
    .replace('Change the {n} fields', 'Change the field');
  assert(want !== many && !want.includes('{n}'), `CW2: the derivation found CH44's new-element form; it reads ${show(many)}`);
  assert(WORDS.CH44one === want, `CW2: WORDS.CH44one reads ${show(want)} (${ADR} Decision 7, approved at the design gate); got ${show(WORDS.CH44one)}`);
});

test('CW3: the problem lines stand beside WORDS as PROBLEM_LINES, each equal to the guide\'s table', () => {
  const W = wordsModule();
  assert(W.PROBLEM_LINES && typeof W.PROBLEM_LINES === 'object', `CW3: explorerWords.js exports PROBLEM_LINES beside WORDS, as SHOW_DETAILS stands beside it, so the words test W2 holds every WORDS id to the words file; got ${show(Object.keys(W))}`);
  const L = W.PROBLEM_LINES;
  const lineOf = (re) => guideRow(re).line.match(/"([^"]+)"/g).map((s) => s.slice(1, -1));
  const wrong = [];
  if (L.required !== lineOf(/`required`/)[0]) wrong.push(`required is ${show(L.required)}, want ${show(lineOf(/`required`/)[0])}`);
  const enumLines = lineOf(/`enum`/);
  if (L.enumerated !== enumLines[1]) wrong.push(`enumerated is ${show(L.enumerated)}, want ${show(enumLines[1])}`);
  const fb = guideTable().find((r) => /no rule for/.test(r.keyword)).line.match(/"([^"]+)"/)[1];
  if (L.fallback !== fb) wrong.push(`fallback is ${show(L.fallback)}, want ${show(fb)}`);
  const ex = guideTable().find((r) => /^any keyword/.test(r.keyword)).line.match(/"([^"]+)"/)[1];
  if (L.example !== ex) wrong.push(`example is ${show(L.example)}, want ${show(ex)}`);
  assert(wrong.length === 0, `CW3: ${wrong.join('; ')}`);
});

// ── CL11 to CL15 and CW4: the name is taken (story 5) ────────────────────────────────────────────────────────────

const ADR5 = 'ADR tapestry-explorer-change/0005';
const DRAWING = path.join(ROOT, 'product-team/guides/tapestry-explorer-wireframes-phase2/NameTaken.dc.html');
/** Parts [{ text, bold }] (or a string) as one string, bold between "**", so words and bold are compared at once. */
const md = (x) => {
  if (typeof x === 'string') return x;
  if (!Array.isArray(x)) return show(x);
  return x.map((p) => (p && p.bold ? `**${p.text}**` : String(p && p.text))).join('').split('****').join('');
};
const OTHER_AUTHOR = `9a410c3d${'0'.repeat(56)}`;
const OWN_AUTHOR = `3c${'3c'.repeat(31)}`;
const KEY_DOG_ROVER = '0a1b2c3d-0000-4000-8000-000000000001';
const KEY_PET_ROVER = '5e6f7a8b-0000-4000-8000-000000000002';
const C_DOG = { tapestryKey: 'tk-dog', name: 'dog' };
const C_PET = { tapestryKey: 'tk-pet', name: 'pet' };
const C_CAT = { tapestryKey: 'tk-cat', name: 'cat' };
const C_WORD = { tapestryKey: 'tk-word', name: 'word' };
const CTX = { conceptKey: 'tk-dog', conceptName: 'dog', wordKey: 'tk-word' };
const match = (key, name, o = {}) => ({
  tapestryKey: key, name, address: `39999:${o.own === false ? OTHER_AUTHOR : OWN_AUTHOR}:${name.toLowerCase()}`,
  author: o.own === false ? OTHER_AUTHOR : OWN_AUTHOR, own: o.own !== false, kind: o.kind || 'word',
  concepts: o.concepts || [], inConcept: o.inConcept === undefined ? o.concepts && o.concepts.some((c) => c.tapestryKey === 'tk-dog') : o.inConcept,
});
const answerOf5 = (o) => ({ pov: { name: 'everyone' }, name: o.name || 'Rover', concept: 'tk-dog', wordKey: 'tk-word', total: o.total, matches: o.matches, repeat: o.repeat || null, cursor: null });
const cut = (s) => `${s.slice(0, 8)}…`;
// The row line's frame (ADR 0005 Decision 3): it has no id in the words file, so it is quoted from the drawing.
const FRAME = '{kind} · made by {who} · {key}';
const lineWant = (kind, who, key) => fill(FRAME, { kind, who, key: cut(key) });
const W5 = () => {
  const k5 = words('K5', 'Kind line')[0];
  const ch38 = words('CH38');
  return { K5: k5, K6: words('K6', 'Kind line')[0], K24: words('K24', 'Kind line')[0], K27: words('K27', 'Kind line')[0], CH38many: ch38[0], CH38one: ch38[ch38.length - 1], CH39: ONE('CH39'), CH40: ONE('CH40'), CH41: words('CH41'), CH42: ONE('CH42') };
};

test('CL11: LOOKUP_PAUSE is 300 ms, the Nodes filter\'s pause', () => {
  const m = lib('CL11');
  const nodes = require(path.join(ROOT, 'src/lib/explorerNodes.js'));
  assert(m.LOOKUP_PAUSE === 300 && m.LOOKUP_PAUSE === nodes.FILTER_PAUSE, `CL11: explorerChange.LOOKUP_PAUSE is ${nodes.FILTER_PAUSE} ms, explorerNodes.FILTER_PAUSE, so the Explorer has one feel for "stops typing" (${ADR5} Decision 2); got ${show(m.LOOKUP_PAUSE)}`);
});

test('CL12: nameKey trims, folds white space as cleanName folds it, lowercases, and is null when empty', () => {
  const nameKey = fn(lib('CL12'), 'nameKey', 'CL12', ADR5);
  const cases = [['Rover', 'rover'], ['  Rover  ', 'rover'], ['Big   Rover', 'big rover'], ['ROVER\t', 'rover'], ['a\tb\nc', 'a b c'], ['Crème Brûlée', 'crème brûlée'], ['', null], ['   ', null], [undefined, null], [null, null]];
  const wrong = cases.filter(([n, want]) => nameKey(n) !== want).map(([n, want]) => `nameKey(${show(n)}) is ${show(nameKey(n))}, want ${show(want)}`);
  assert(wrong.length === 0, `CL12 (${ADR5} Decision 2): ${wrong.join('; ')}`);
});

test('CL13: matchLine gives a row\'s line: its kind seen from this concept, who made it, its key cut to 8', () => {
  const matchLine = fn(lib('CL13'), 'matchLine', 'CL13', ADR5);
  const { WORDS } = wordsModule();
  const w = W5();
  const cases = [
    ['a word in this concept, made by another author', match(KEY_DOG_ROVER, 'Rover', { own: false, concepts: [C_DOG] }),
      lineWant(fill(w.K5, { concept: 'dog' }), cut(OTHER_AUTHOR), KEY_DOG_ROVER)],
    ['a word in this concept and another: seen from this one', match(KEY_DOG_ROVER, 'Rover', { concepts: [C_PET, C_DOG] }),
      lineWant(fill(w.K5, { concept: 'dog' }), 'you', KEY_DOG_ROVER)],
    ['a word in one other concept, the instance\'s own', match(KEY_PET_ROVER, 'Rover', { concepts: [C_PET] }),
      lineWant(fill(w.K5, { concept: 'pet' }), 'you', KEY_PET_ROVER)],
    ['a word in another concept and in word: word is left out', match(KEY_PET_ROVER, 'Rover', { concepts: [C_WORD, C_PET] }),
      lineWant(fill(w.K5, { concept: 'pet' }), 'you', KEY_PET_ROVER)],
    ['a word in two other concepts and in word', match(KEY_PET_ROVER, 'Rover', { own: false, concepts: [C_WORD, C_PET, C_CAT] }),
      lineWant(fill(w.K6, { n: 2 }), cut(OTHER_AUTHOR), KEY_PET_ROVER)],
    ['a placeholder', match(KEY_PET_ROVER, 'Rover', { kind: 'placeholder', own: false }),
      lineWant(w.K24, cut(OTHER_AUTHOR), KEY_PET_ROVER)],
    ['a node outside every concept', match(KEY_PET_ROVER, 'Rover', { kind: 'outside' }),
      lineWant(w.K27, 'you', KEY_PET_ROVER)],
  ];
  const wrong = [];
  for (const [what, m, want] of cases) {
    let got;
    try { got = md(matchLine(m, CTX, WORDS)); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`${what}: want ${show(want)}, got ${show(got)}`);
  }
  // The drawing's own row, read from the drawing (NameTaken: "Word · an element of dog · made by 9a410c3d… · 0a1b2c3d…").
  const drawn = fs.readFileSync(DRAWING, 'utf8').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
  const first = md(matchLine(match(KEY_DOG_ROVER, 'Rover', { own: false, concepts: [C_DOG] }), CTX, WORDS)).split('**').join('');
  if (!drawn.includes(first)) wrong.push(`the drawing's first row reads ${show(first)}; the drawing does not hold it`);
  // The drawing sets the author cut to 8 and the key in mono; "you" stays in the line's type (review 1 of story 5).
  const monos = (m) => { try { return matchLine(m, CTX, WORDS).filter((x) => x && x.mono).map((x) => x.text); } catch (err) { return `threw ${err.message}`; } };
  const otherMono = monos(match(KEY_DOG_ROVER, 'Rover', { own: false, concepts: [C_DOG] }));
  if (show(otherMono) !== show([cut(OTHER_AUTHOR), cut(KEY_DOG_ROVER)])) wrong.push(`another author's line: the parts marked mono are its author and key, ${show([cut(OTHER_AUTHOR), cut(KEY_DOG_ROVER)])}; got ${show(otherMono)}`);
  const ownMono = monos(match(KEY_PET_ROVER, 'Rover', { concepts: [C_PET] }));
  if (show(ownMono) !== show([cut(KEY_PET_ROVER)])) wrong.push(`the instance's own line: only the key is mono, "you" is not; got ${show(ownMono)}`);
  assert(wrong.length === 0, `CL13 (${ADR5} Decision 3, matchLine; bold between "**"): ${wrong.join('; ')}`);
});

test('CL14: nameBox: nothing to show is null; CH38 for one or several; rows in this concept first, by name then key; Open, Add, the new row, and more', () => {
  const m = lib('CL14');
  const nameBox = fn(m, 'nameBox', 'CL14', ADR5);
  const matchLine = fn(m, 'matchLine', 'CL14', ADR5);
  const { WORDS } = wordsModule();
  const w = W5();
  const box = (a, typed = 'Rover') => nameBox(a, { conceptKey: 'tk-dog', conceptName: 'dog', typed }, WORDS);
  const wrong = [];
  for (const [what, a] of [['no answer', null], ['no match', answerOf5({ total: 0, matches: [] })]]) {
    const got = box(a);
    if (got !== null) wrong.push(`${what}: null, so the form stays as story 4 has it; got ${show(got)}`);
  }
  // Two words, as the NameTaken drawing has them: another author's Rover in dog, and the owner's in pet.
  const dogRover = match(KEY_DOG_ROVER, 'Rover', { own: false, concepts: [C_DOG] });
  const petRover = match(KEY_PET_ROVER, 'Rover', { concepts: [C_PET] });
  const two = box(answerOf5({ total: 2, matches: [petRover, dogRover] }));
  if (!two) wrong.push('two words: a box');
  else {
    if (two.taken !== false) wrong.push(`two words: not taken; got ${show(two.taken)}`);
    const first = fill(w.CH38many, { n: 2, words: 'words', name: 'Rover' });
    if (md(two.first) !== first) wrong.push(`two words: first reads ${show(first)} (CH38); got ${show(md(two.first))}`);
    const rows = two.rows || [];
    if (show(rows.map((r) => r.key)) !== show([KEY_DOG_ROVER, KEY_PET_ROVER])) wrong.push(`two words: the row in this concept comes first; got ${show(rows.map((r) => r.key))}`);
    const [r0, r1] = rows;
    if (!r0 || r0.control !== 'open' || r0.controlText !== fill(w.CH39, { name: 'Rover' }) || r0.name !== 'Rover') wrong.push(`two words: dog's Rover offers "${fill(w.CH39, { name: 'Rover' })}" (CH39); got ${show(r0)}`);
    if (!r1 || r1.control !== 'add' || r1.controlText !== fill(w.CH40, { name: 'Rover', concept: 'dog' })) wrong.push(`two words: pet's Rover offers "${fill(w.CH40, { name: 'Rover', concept: 'dog' })}" (CH40); got ${show(r1)}`);
    if (r0 && md(r0.line) !== md(matchLine(dogRover, CTX, WORDS))) wrong.push(`two words: a row's line is matchLine's; got ${show(md(r0.line))}`);
    if (two.more !== 0) wrong.push(`two words: nothing more; got ${show(two.more)}`);
    const n = two.newRow || {};
    const want = { title: fill(w.CH41[0], { name: 'Rover' }), line: fill(w.CH41[1], { concept: 'dog' }), control: fill(w.CH41[2], { name: 'Rover' }), chosen: fill(w.CH41[3], { name: 'Rover' }) };
    const gotNew = { title: md(n.title), line: md(n.line), control: md(n.control), chosen: md(n.chosen) };
    if (show(gotNew) !== show(want)) wrong.push(`two words: newRow is CH41's { title, line, control, chosen } (plan, "Function shapes"); want ${show(want)}, got ${show(gotNew)}`);
  }
  const one = (kind, word) => {
    const b = box(answerOf5({ total: 1, matches: [match(KEY_PET_ROVER, 'Rover', { kind, concepts: kind === 'word' ? [C_PET] : [] })] }));
    const want = fill(w.CH38one, { word, name: 'Rover' });
    if (!b || md(b.first) !== want) wrong.push(`one ${kind}: first reads ${show(want)} (CH38, one); got ${show(b && md(b.first))}`);
  };
  one('word', 'word');
  one('outside', 'node');
  one('placeholder', 'node');
  const mixed = box(answerOf5({ total: 2, matches: [petRover, match(KEY_DOG_ROVER, 'Rover', { kind: 'placeholder' })] }));
  const mixedWant = fill(w.CH38many, { n: 2, words: 'nodes', name: 'Rover' });
  if (!mixed || md(mixed.first) !== mixedWant) wrong.push(`a word and a placeholder: "nodes"; want ${show(mixedWant)}, got ${show(mixed && md(mixed.first))}`);
  // Order: in this concept first, then the rest; each group by name by code point, then by key; no key twice.
  const k = (n) => `00000000-0000-4000-8000-00000000000${n}`;
  const order = box(answerOf5({ total: 5, matches: [
    match(k(5), 'rover', { concepts: [C_PET] }), match(k(4), 'Rover', { concepts: [C_PET] }),
    match(k(3), 'rover', { concepts: [C_DOG] }), match(k(2), 'Rover', { concepts: [C_DOG] }), match(k(1), 'Rover', { concepts: [C_DOG] }),
    match(k(1), 'Rover', { concepts: [C_DOG] }),
  ] }));
  const wantOrder = [k(1), k(2), k(3), k(4), k(5)];
  if (!order || show(order.rows.map((r) => r.key)) !== show(wantOrder)) wrong.push(`order: in this concept first (Rover then rover by code point, then by key), then the rest the same way, no key twice; want ${show(wantOrder)}, got ${show(order && order.rows.map((r) => r.key))}`);
  const many = box(answerOf5({ total: 52, matches: Array.from({ length: 50 }, (_, i) => match(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, 'Rover', { concepts: [C_PET] })) }));
  if (!many || many.more !== 2 || many.rows.length !== 50) wrong.push(`52 matches, 50 on the page: 50 rows and 2 more (X82); got ${show(many && { rows: many.rows.length, more: many.more })}`);
  if (many && md(many.first) !== fill(w.CH38many, { n: 52, words: 'words', name: 'Rover' })) wrong.push(`52 matches: CH38 counts the total; got ${show(md(many.first))}`);
  assert(wrong.length === 0, `CL14 (${ADR5} Decision 3, nameBox): ${wrong.join('; ')}`);
});

test('CL15: nameBox when taken: CH42, the repeat first with Open, no new row, and the repeat counted once', () => {
  const nameBox = fn(lib('CL15'), 'nameBox', 'CL15', ADR5);
  const { WORDS } = wordsModule();
  const w = W5();
  const box = (a) => nameBox(a, { conceptKey: 'tk-dog', conceptName: 'dog', typed: 'Rover' }, WORDS);
  const own = match('ffffffff-0000-4000-8000-000000000009', 'Rover', { concepts: [C_DOG] });
  const pet = match(KEY_PET_ROVER, 'Rover', { concepts: [C_PET] });
  const wrong = [];
  const t = box(answerOf5({ total: 2, matches: [pet, own], repeat: own }));
  const ch42 = fill(w.CH42, { name: 'Rover', concept: 'dog' });
  if (!t) wrong.push('taken: a box');
  else {
    if (t.taken !== true) wrong.push(`taken is true; got ${show(t.taken)}`);
    if (md(t.first) !== ch42) wrong.push(`first reads ${show(ch42)} (CH42), dog in bold; got ${show(md(t.first))}`);
    if (!t.rows.length || t.rows[0].key !== own.tapestryKey || t.rows[0].control !== 'open' || t.rows[0].controlText !== fill(w.CH39, { name: 'Rover' })) wrong.push(`the repeat's row comes first and offers "${fill(w.CH39, { name: 'Rover' })}" (CH39); got ${show(t.rows[0])}`);
    if (show(t.rows.map((r) => r.key)) !== show([own.tapestryKey, KEY_PET_ROVER])) wrong.push(`the repeat is listed once, the rest after it; got ${show(t.rows.map((r) => r.key))}`);
    if (t.rows[1] && t.rows[1].control !== 'add') wrong.push(`the other Rover still offers Add; got ${show(t.rows[1])}`);
    if (t.newRow !== null) wrong.push(`no third choice: newRow is null; got ${show(t.newRow)}`);
    if (t.more !== 0) wrong.push(`nothing more; got ${show(t.more)}`);
  }
  // The repeat at the address the name gives, under another name: no match is named Rover, yet the box shows it.
  // CH42 names it by its own name, "Rover!", not the typed one (owner's decision at review 1 of story 5).
  const odie = match('ffffffff-0000-4000-8000-00000000000a', 'Rover!', { concepts: [C_DOG] });
  const alone = box(answerOf5({ total: 0, matches: [], repeat: odie }));
  const ch42own = fill(w.CH42, { name: 'Rover!', concept: 'dog' });
  if (!alone || alone.taken !== true || md(alone.first) !== ch42own || alone.rows.length !== 1 || alone.rows[0].key !== odie.tapestryKey || alone.more !== 0) {
    wrong.push(`a repeat that no match holds: taken, CH42 with the repeat's own name (${show(ch42own)}), its one row, nothing more; got ${show(alone && { taken: alone.taken, first: md(alone.first), rows: alone.rows.map((r) => r.key), more: alone.more })}`);
  }
  // The repeat outside the matches the point of view kept: it is counted, so more stays right.
  const beside = box(answerOf5({ total: 1, matches: [pet], repeat: odie }));
  if (!beside || beside.rows.length !== 2 || beside.more !== 0) wrong.push(`a repeat beside one match: two rows, nothing more ({n} is total plus one); got ${show(beside && { rows: beside.rows.map((r) => r.key), more: beside.more })}`);
  assert(wrong.length === 0, `CL15 (${ADR5} Decisions 3 and 5; story AC5): ${wrong.join('; ')}`);
});

test('CW4: WORDS holds CH38 to CH42, CH72 and CH73 as the words file gives them, and CH39line as the drawing gives it', () => {
  const { WORDS } = wordsModule();
  const ch38 = words('CH38');
  const want = {
    CH38: [ch38[0], ch38[ch38.length - 1]], CH39: ONE('CH39'), CH40: ONE('CH40'), CH41: words('CH41'), CH42: ONE('CH42'),
    CH72: ONE('CH72'), CH73: words('CH73'), CH39line: FRAME,
  };
  const wrong = [];
  for (const [id, v] of Object.entries(want)) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], v)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(v)}`);
  }
  if (want.CH41.length !== 4 || want.CH73.length !== 2) wrong.push(`the words file's CH41 holds four strings and CH73 two; got ${want.CH41.length} and ${want.CH73.length}`);
  const drawn = fs.readFileSync(DRAWING, 'utf8').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
  if (!drawn.includes('· made by 9a410c3d… · 0a1b2c3d…')) wrong.push('the NameTaken drawing no longer writes a row line as "{kind} · made by {who} · {key}"');
  assert(wrong.length === 0, `CW4 (${ADR5} Decision 3, "The new words", and Decision 7): ${wrong.join('; ')}`);
});

// ── CL16 to CL20 and CW5: a required description, made optional (story 6) ────────────────────────────────────────

const ADR6 = 'ADR tapestry-explorer-change/0006';
const clone = (x) => JSON.parse(JSON.stringify(x));
// dog's JSON Schema as a concept made before the owner's ruling has it: description required, with weight and breed.
const DOG_SCHEMA_REQ = (() => { const s = clone(DOG_SCHEMA); s.properties.dog.required = ['name', 'slug', 'weight', 'breed', 'description']; return s; })();
const DOG_PROPS_REQ = DOG_PROPS.map((p) => (p.name === 'description' ? { ...p, required: true } : p));
const AUTHOR_AS = (as) => ({ as, pubkey: { assistant: OWN_AUTHOR, owner: `5d${'5d'.repeat(31)}`, another: OTHER_AUTHOR, none: null }[as] });

test('CL16: descriptionOffer follows update-property\'s order: null with no required Description entry; then gone, the author (unknown, none, owner, another), firmware and the key; else the offer with the property', () => {
  const m = lib('CL16');
  const descriptionOffer = fn(m, 'descriptionOffer', 'CL16', ADR6);
  const formFields = fn(m, 'formFields', 'CL16');
  const required = formFields(DOG_PROPS_REQ, DOG_SCHEMA_REQ, 'dog');
  assert(required.some((e) => e.field === 'description' && e.required), 'CL16: the fixture\'s description entry is required');
  const facts = (o = {}) => ({ entries: required, properties: DOG_PROPS_REQ, firmware: false, author: AUTHOR_AS('assistant'), gone: false, ...o });
  const showOf = (o) => { const r = descriptionOffer(facts(o)); return r && r.show; };
  const wrong = [];
  // null: the form shows no line at all.
  const notRequired = formFields(DOG_PROPS, DOG_SCHEMA, 'dog');
  const noProp = DOG_PROPS_REQ.filter((p) => p.name !== 'description');
  for (const [what, o] of [
    ['a description that is not required', { entries: notRequired, properties: DOG_PROPS }],
    ['no description property node, so no Description input (Decision 3)', { entries: formFields(noProp, DOG_SCHEMA_REQ, 'dog'), properties: noProp }],
    ['no entries', { entries: [] }],
  ]) {
    const got = descriptionOffer(facts(o));
    if (got !== null) wrong.push(`${what}: null; got ${show(got)}`);
  }
  // The order of Decision 2, which is update-property's: gone, then the author, then firmware, then the key.
  const cases = [
    ['the offer', {}, 'offer'],
    ['author not known yet', { author: null }, 'alone'],
    ['author undefined', { author: undefined }, 'alone'],
    ['no author recorded (as none)', { author: AUTHOR_AS('none') }, 'alone'],
    ['made with the owner\'s own key (design decision 12)', { author: AUTHOR_AS('owner') }, 'not-own'],
    ['another author', { author: AUTHOR_AS('another') }, 'not-own'],
    ['firmware, made by the assistant', { firmware: true }, 'firmware'],
    ['firmware, made by another author: the author is checked first', { firmware: true, author: AUTHOR_AS('another') }, 'not-own'],
    ['firmware, made with the owner\'s key: the author first', { firmware: true, author: AUTHOR_AS('owner') }, 'not-own'],
    ['no tapestryKey on the description property', { properties: DOG_PROPS_REQ.map((p) => (p.name === 'description' ? { ...p, property: null } : p)) }, 'alone'],
    ['gone (a refusal by a rule came)', { gone: true }, 'alone'],
    ['gone wins over another author', { gone: true, author: AUTHOR_AS('another') }, 'alone'],
    ['gone wins over firmware', { gone: true, firmware: true }, 'alone'],
  ];
  for (const [what, o, want] of cases) {
    let got;
    try { got = showOf(o); } catch (err) { got = `threw ${err.message}`; }
    if (got !== want) wrong.push(`${what}: show ${show(want)}; got ${show(got)}`);
  }
  const offer = descriptionOffer(facts());
  if (!offer || offer.property !== 'tk-p-description') wrong.push(`the offer carries the description property's tapestryKey, which update-property takes; got ${show(offer)}`);
  // Only a top-level description property counts (Decision 1: path length 1).
  const nested = DOG_PROPS_REQ.map((p) => (p.name === 'description' ? { ...p, property: 'tk-p-nested', path: ['address', 'description'] } : p)).concat([{ ...DOG_PROPS_REQ.find((p) => p.name === 'description') }]);
  const fromTop = descriptionOffer(facts({ properties: nested }));
  if (!fromTop || fromTop.property !== 'tk-p-description') wrong.push(`the key is the top-level description property's, not a nested one's; got ${show(fromTop)}`);
  assert(wrong.length === 0, `CL16 (${ADR6} Decisions 1 to 3, descriptionOffer): ${wrong.join('; ')}`);
});

test('CL17: authorWords gives CH70\'s {author}: "The instance\'s owner" for the owner, the key cut to 8 and "…" for another author', () => {
  const authorWords = fn(lib('CL17'), 'authorWords', 'CL17', ADR6);
  const { WORDS } = wordsModule();
  const nonWord = require(path.join(ROOT, 'src/lib/explorerNonWord.js'));
  const x201 = words('X201');
  const owner = x201[1].charAt(0).toUpperCase() + x201[1].slice(1);
  const wrong = [];
  const o = authorWords(AUTHOR_AS('owner'), WORDS);
  if (o !== owner) wrong.push(`the owner: ${show(owner)}, X201's second value with a capital, since it opens CH70; got ${show(o)}`);
  if (owner !== 'The instance\'s owner') wrong.push(`the words file's X201 no longer reads "the instance's owner" second; got ${show(x201)}`);
  const a = authorWords(AUTHOR_AS('another'), WORDS);
  if (a !== nonWord.cutPubkey(OTHER_AUTHOR) || a !== '9a410c3d…') wrong.push(`another author: the key cut as explorerNonWord.cutPubkey cuts it, "9a410c3d…"; got ${show(a)}`);
  assert(wrong.length === 0, `CL17 (${ADR6} Decision 2, authorWords): ${wrong.join('; ')}`);
});

test('CL18: notRequired takes the field out of the section\'s required list in a copy, never touching the answer it was given', () => {
  const m = lib('CL18');
  const notRequired = fn(m, 'notRequired', 'CL18', ADR6);
  const formFields = fn(m, 'formFields', 'CL18');
  const data = { concept: { tapestryKey: 'tk-dog', name: 'dog', key: 'dog' }, schema: { node: 'tk-dog-schema', document: clone(DOG_SCHEMA_REQ), problem: null }, properties: clone(DOG_PROPS_REQ), problems: [] };
  const before = JSON.stringify(data);
  const out = notRequired(data, 'dog', 'description');
  const wrong = [];
  if (JSON.stringify(data) !== before) wrong.push('the answer given was changed: notRequired must return a copy');
  if (!out || out === data) wrong.push(`a new object; got ${out === data ? 'the same object' : show(out)}`);
  else {
    const req = out.schema && out.schema.document && out.schema.document.properties.dog.required;
    if (show(req) !== show(['name', 'slug', 'weight', 'breed'])) wrong.push(`the section's required list loses description and keeps the rest in order; got ${show(req)}`);
    if (show(out.schema.document.required) !== show(['dog'])) wrong.push(`the wrapper's own required list stays; got ${show(out.schema.document.required)}`);
    const e = formFields(out.properties, out.schema.document, 'dog');
    const by = Object.fromEntries(e.map((x) => [x.field, x.required]));
    if (by.description !== false || by.weight !== true || by.breed !== true) wrong.push(`the form drawn from the copy has description not required, weight and breed still required; got ${show(by)}`);
    if (out.concept.name !== 'dog' || (out.properties || []).length !== DOG_PROPS_REQ.length) wrong.push('everything else in the answer stays');
  }
  let odd;
  try { odd = notRequired({ ...data, schema: { node: null, document: null, problem: 'no-schema' } }, 'dog', 'description'); } catch (err) { odd = `threw ${err.message}`; }
  if (!odd || typeof odd !== 'object') wrong.push(`an answer with no JSON Schema comes back as it is, without throwing; got ${show(odd)}`);
  assert(wrong.length === 0, `CL18 (${ADR6} Decision 5, notRequired): ${wrong.join('; ')}`);
});

test('CL19: withoutRequired drops only the description\'s required problem in the section, and changes nothing it was given', () => {
  const withoutRequired = fn(lib('CL19'), 'withoutRequired', 'CL19', ADR6);
  const drop = P('required', 'dog.description', { missingProperty: 'description' });
  const keep = [
    P('required', 'dog.weight', { missingProperty: 'weight' }),
    P('type', 'dog.description', { type: 'string' }),
    P('required', 'word.description', { missingProperty: 'description' }),
    P('minLength', 'dog.description', { limit: 3 }),
  ];
  const given = [keep[0], drop, keep[1], keep[2], keep[3]];
  const before = JSON.stringify(given);
  const out = withoutRequired(given, 'dog', 'description');
  const wrong = [];
  if (JSON.stringify(given) !== before) wrong.push('the list given was changed');
  if (!Array.isArray(out) || out.length !== 4 || out.some((p, i) => JSON.stringify(p) !== JSON.stringify(keep[i]))) wrong.push(`only dog.description's required problem goes; the rest stay in order; got ${show(out && out.map((p) => `${p.keyword} ${p.field}`))}`);
  const none = withoutRequired([drop], 'dog', 'description');
  if (!Array.isArray(none) || none.length !== 0) wrong.push(`with only that problem, nothing is left; got ${show(none)}`);
  const empty = withoutRequired([], 'dog', 'description');
  if (!Array.isArray(empty) || empty.length !== 0) wrong.push(`no problems give none; got ${show(empty)}`);
  assert(wrong.length === 0, `CL19 (${ADR6} Decision 5, withoutRequired): ${wrong.join('; ')}`);
});

test('CL20: keepOrder orders the new entries by the order the form opened with, a field not seen before last', () => {
  const m = lib('CL20');
  const keepOrder = fn(m, 'keepOrder', 'CL20', ADR6);
  const formFields = fn(m, 'formFields', 'CL20');
  const first = formFields(DOG_PROPS_REQ, DOG_SCHEMA_REQ, 'dog');
  const next = formFields(DOG_PROPS, DOG_SCHEMA, 'dog');
  const fields = (es) => (es || []).map((e) => e.field);
  const wrong = [];
  if (show(fields(first).slice(0, 3)) !== show(['description', 'breed', 'weight']) || fields(next)[0] !== 'breed') wrong.push(`the fixture: required first, so description leads while required and moves down after; got ${show(fields(first))} and ${show(fields(next))}`);
  const nextBefore = JSON.stringify(next);
  const kept = keepOrder(first, next);
  if (show(fields(kept)) !== show(fields(first))) wrong.push(`the fields keep the order the form opened with; want ${show(fields(first))}, got ${show(fields(kept))}`);
  const d = (kept || []).find((e) => e.field === 'description');
  if (!d || d.required !== false) wrong.push(`each entry is the new one: description is no longer required; got ${show(d)}`);
  if (JSON.stringify(next) !== nextBefore) wrong.push('the entries given were changed');
  const extra = { ...next[0], field: 'size', label: 'size' };
  const withNew = keepOrder(first, [next[0], extra, ...next.slice(1)]);
  if (show(fields(withNew)) !== show([...fields(first), 'size'])) wrong.push(`a field not seen before goes last; got ${show(fields(withNew))}`);
  const fewer = keepOrder(first, next.filter((e) => e.field !== 'born'));
  if (show(fields(fewer)) !== show(fields(first).filter((f) => f !== 'born'))) wrong.push(`a field that went is not put back; got ${show(fields(fewer))}`);
  const fresh = keepOrder([], next);
  if (show(fields(fresh)) !== show(fields(next))) wrong.push(`with no earlier order, the entries stay as given; got ${show(fields(fresh))}`);
  assert(wrong.length === 0, `CL20 (${ADR6} Decision 5, keepOrder; approved by the owner 2026-12-15): ${wrong.join('; ')}`);
});

test('CW5: WORDS holds CH18, CH19, CH65 to CH70 and CH332 (in CH71\'s place) as the words file gives them, and no CH20 or CH71, which are retired', () => {
  const { WORDS } = wordsModule();
  // Story firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 7) retires CH71; CH332 stands in its place.
  const ids = ['CH18', 'CH19', 'CH65', 'CH66', 'CH67', 'CH68', 'CH69', 'CH70', 'CH332'];
  const wrong = [];
  for (const id of ids) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    // CH18's row also quotes the wording it replaced; the string the page shows is the first, of 2026-12-15.
    const want = ONE(id);
    if (!same(WORDS[id], want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)} (words file line ${wordsRows().get(id).line})`);
  }
  if (ONE('CH18').startsWith('The concept **')) wrong.push('the words file\'s CH18 no longer leads with its 2026-12-15 wording');
  if ('CH20' in WORDS) wrong.push(`WORDS holds CH20, which is retired (${ADR6} Decision 8)`);
  if ('CH71' in WORDS) wrong.push(`WORDS holds CH71, which is retired (${ADR_FS3} § 7)`);
  assert(wrong.length === 0, `CW5 (${ADR6} Decision 8; ${ADR_FS3} § 7): ${wrong.join('; ')}`);
});


// ── CL21 to CL26 and CW6: deleting a node (story tapestry-explorer-change #7; ADR tapestry-explorer-change/0007) ──

const ADR7 = 'ADR tapestry-explorer-change/0007';
const SECRET = 'Rover is still an element of dog per design D9: run graph delete-node --with-links';
const ownWord = (o = {}) => ({
  node: { tapestryKey: 'tk-rover', name: 'Rover', address: 'a', author: 'x', own: true, ...(o.node || {}) },
  concepts: [{ tapestryKey: 'tk-dog', name: 'dog' }],
  place: o.place === undefined ? { as: 'element', concept: { tapestryKey: 'tk-dog', name: 'dog' } } : o.place,
});

test('CL21: deleteAsks is true only for a writer on one of the instance\'s own words whose place is an element', () => {
  const deleteAsks = fn(lib('CL21'), 'deleteAsks', 'CL21', ADR7);
  const wrong = [];
  for (const role of ['owner', 'admin']) if (deleteAsks(role, ownWord()) !== true) wrong.push(`${role} on an own element: true`);
  for (const role of ['signed-in', 'refused', null, undefined, 'guest']) if (deleteAsks(role, ownWord()) !== false) wrong.push(`role ${show(role)}: false`);
  if (deleteAsks('owner', ownWord({ node: { own: false } })) !== false) wrong.push('another author\'s word: false');
  for (const as of ['conceptHeader', 'jsonSchema', 'primaryProperty', 'properties', 'propertyTreeGraph', 'coreNodesGraph', 'conceptGraph', 'superset', 'set', 'property']) {
    if (deleteAsks('owner', ownWord({ place: { as, concept: { tapestryKey: 'tk-dog', name: 'dog' } } })) !== false) wrong.push(`place ${as}: false`);
  }
  if (deleteAsks('owner', ownWord({ place: null })) !== false) wrong.push('no place: false');
  if (deleteAsks('owner', null) !== false || deleteAsks('owner', {}) !== false) wrong.push('no answer: false');
  assert(wrong.length === 0, `CL21 (${ADR7} Decision 1): ${wrong.join('; ')}`);
});

test('CL22: deleteShown is true only for a done answer whose outcome is would-delete or blocked', () => {
  const deleteShown = fn(lib('CL22'), 'deleteShown', 'CL22', ADR7);
  const wrong = [];
  for (const outcome of ['would-delete', 'blocked']) if (deleteShown({ kind: 'done', data: { outcome } }) !== true) wrong.push(`${outcome}: true`);
  for (const outcome of ['already-gone', 'deleted', undefined]) if (deleteShown({ kind: 'done', data: { outcome } }) !== false) wrong.push(`${show(outcome)}: false`);
  for (const a of [{ kind: 'refused', code: 'firmware-node' }, { kind: 'held' }, { kind: 'unreached' }, { kind: 'gate', status: 401 }, { kind: 'done', data: null }, null]) {
    if (deleteShown(a) !== false) wrong.push(`${show(a)}: false`);
  }
  assert(wrong.length === 0, `CL22 (${ADR7} Decision 1): ${wrong.join('; ')}`);
});

const rel = (type, direction, node, tag = null) => ({ type, direction, from: 'f', to: 't', node, properties: {}, tag });
const nd = (key, name) => ({ tapestryKey: key, name, address: null, author: null, own: true });

test('CL23: deleteRows lists each relationship by its ends in the answer\'s order, then the tags row, ten at most with the rest counted', () => {
  const m = lib('CL23');
  const deleteRows = fn(m, 'deleteRows', 'CL23', ADR7);
  const wrong = [];
  if (m.DELETE_ROWS_SHOWN !== 10) wrong.push(`DELETE_ROWS_SHOWN is 10 (the guide: "Past 10 rows"); got ${show(m.DELETE_ROWS_SHOWN)}`);
  const data = {
    outcome: 'would-delete',
    relationships: [
      rel('LIVES_ON', 'out', nd('tk-farm', 'the farm')),
      rel('FRIEND_OF', 'in', nd('tk-max', 'Max')),
      rel('REFERENCES', 'out', nd('tk-far-away-0000', null), { key: 'tk-tag-a', type: 'a' }),
      rel('REFERENCES', 'in', nd('tk-citer', 'Citer'), { key: 'tk-tag-e', type: 'e' }),
    ],
    tags: 6,
  };
  const got = deleteRows(data);
  const want = {
    rows: [
      { kind: 'relationship', from: { self: true }, type: 'LIVES_ON', to: { name: 'the farm', key: 'tk-farm' } },
      { kind: 'relationship', from: { name: 'Max', key: 'tk-max' }, type: 'FRIEND_OF', to: { self: true } },
      { kind: 'relationship', from: { tag: 'a' }, type: 'REFERENCES', to: { name: null, key: 'tk-far-away-0000' } },
      { kind: 'relationship', from: { name: 'Citer', key: 'tk-citer' }, type: 'REFERENCES', to: { tag: 'e' } },
      { kind: 'tags', n: 6 },
    ],
    more: 0,
  };
  if (show(got) !== show(want)) wrong.push(`the rows: want ${show(want)}, got ${show(got)}`);
  const none = deleteRows({ outcome: 'would-delete', relationships: [], tags: 0 });
  if (show(none) !== show({ rows: [], more: 0 })) wrong.push(`nothing goes with it: no rows, and no tags row for 0 tags; got ${show(none)}`);
  const many = deleteRows({ outcome: 'would-delete', relationships: Array.from({ length: 12 }, (_, i) => rel('CITES', 'out', nd(`tk-n${i}`, `N${i}`))), tags: 2 });
  if (!many || !Array.isArray(many.rows) || many.rows.length !== 10 || many.more !== 3) wrong.push(`13 rows: the first 10, and 3 more; got ${show(many && { n: many.rows && many.rows.length, more: many.more })}`);
  if (many && many.rows && many.rows[9] && many.rows[9].to && many.rows[9].to.name !== 'N9') wrong.push(`the first 10 in the answer's order; got ${show(many.rows[9])}`);
  const exact = deleteRows({ outcome: 'would-delete', relationships: Array.from({ length: 9 }, (_, i) => rel('CITES', 'out', nd(`tk-n${i}`, `N${i}`))), tags: 1 });
  if (!exact || exact.rows.length !== 10 || exact.more !== 0 || show(exact.rows[9]) !== show({ kind: 'tags', n: 1 })) wrong.push(`10 rows exactly: all of them, the tags row last, no more; got ${show(exact)}`);
  const self = deleteRows({ outcome: 'would-delete', relationships: [rel('RELATED_TO', 'out', nd('tk-rover', 'Rover'))], tags: 0, node: { tapestryKey: 'tk-rover' } });
  if (show(self.rows[0]) !== show({ kind: 'relationship', from: { self: true }, type: 'RELATED_TO', to: { name: 'Rover', key: 'tk-rover' } })) wrong.push(`a relationship to itself runs from the word to the node it names; got ${show(self.rows[0])}`);
  assert(wrong.length === 0, `CL23 (${ADR7} Decision 3): ${wrong.join('; ')}`);
});

test('CL24: blockedFills names the one node, or counts the nodes and names the first two joined by "and"; a key cut to 8 for no name', () => {
  const blockedFills = fn(lib('CL24'), 'blockedFills', 'CL24', ADR7);
  const reason = (count, nodes) => ({ code: 'holds-elements', kind: 'elements-through', count, nodes, message: SECRET, clearedByWithLinks: false });
  const wrong = [];
  const three = blockedFills(reason(3, [nd('tk-max', 'Max'), nd('tk-bella', 'Bella'), nd('tk-spot', 'Spot')]));
  if (show(three) !== show({ one: false, count: '3 nodes', first: 'Max and Bella' })) wrong.push(`three: CH137's second form, "3 nodes", "Max and Bella"; got ${show(three)}`);
  const one = blockedFills(reason(1, [nd('tk-max', 'Max')]));
  if (show(one) !== show({ one: true, count: null, first: 'Max' })) wrong.push(`one: CH137's first form, its name "Max" and no count; got ${show(one)}`);
  const oneKeyed = blockedFills(reason(1, [nd('0a1b2c3d-0000-4000-8000-000000000001', null)]));
  if (show(oneKeyed) !== show({ one: true, count: null, first: '0a1b2c3d…' })) wrong.push(`one node with no name: its key cut to 8; got ${show(oneKeyed)}`);
  const keyed = blockedFills(reason(2, [nd('0a1b2c3d-0000-4000-8000-000000000001', null), nd('tk-bella', 'Bella')]));
  if (show(keyed) !== show({ one: false, count: '2 nodes', first: '0a1b2c3d… and Bella' })) wrong.push(`a node with no name: its key cut to 8; got ${show(keyed)}`);
  const big = blockedFills(reason(1234, [nd('tk-max', 'Max'), nd('tk-bella', 'Bella')]));
  if (big.count !== '1,234 nodes') wrong.push(`the count in en-US digits; got ${show(big.count)}`);
  if (JSON.stringify([three, one, oneKeyed, keyed, big]).includes(SECRET)) wrong.push('the reason\'s message never reaches the fills');
  assert(wrong.length === 0, `CL24 (${ADR7} Decision 4): ${wrong.join('; ')}`);
});

test('CL25: deleteOutcome sorts the dry run\'s and the delete\'s answers, never carrying the operation\'s words', () => {
  const deleteOutcome = fn(lib('CL25'), 'deleteOutcome', 'CL25', ADR7);
  const concepts = [{ concept: 'tk-dog', name: 'dog', address: 'x' }, { concept: 'tk-pet', name: 'pet', address: 'y' }];
  const reason = { code: 'holds-elements', kind: 'elements-through', count: 1, nodes: [nd('tk-max', 'Max')], message: SECRET, clearedByWithLinks: false };
  const change = { id: 'tk-change-1', at: 't', by: { role: 'owner' }, operation: 'graph delete-node', changes: [] };
  const wrong = [];
  const cases = [
    [{ kind: 'done', data: { outcome: 'would-delete', concepts, relationships: [], tags: 0, note: SECRET } }, (o) => o.kind === 'confirm' && o.data && o.data.outcome === 'would-delete'],
    [{ kind: 'done', data: { outcome: 'blocked', concepts, reasons: [reason], note: SECRET } }, (o) => o.kind === 'blocked' && o.reason && o.reason.code === 'holds-elements'],
    [{ kind: 'done', data: { outcome: 'deleted', concepts, letterRemains: true, change, note: SECRET } }, (o) => o.kind === 'deleted' && show(o.concept) === show({ concept: 'tk-dog', name: 'dog' }) && o.letterRemains === true && o.change && o.change.id === 'tk-change-1'],
    [{ kind: 'done', data: { outcome: 'deleted', concepts: [], letterRemains: false, change, note: SECRET } }, (o) => o.kind === 'deleted' && o.concept === null && o.letterRemains === false],
    [{ kind: 'done', data: { outcome: 'already-gone', concepts, note: SECRET } }, (o) => o.kind === 'gone' && show(o.concept) === show({ concept: 'tk-dog', name: 'dog' })],
    [{ kind: 'gate', status: 403 }, (o) => o.kind === 'gate' && o.status === 403],
    [{ kind: 'held', concepts: ['tk-pet'] }, (o) => o.kind === 'held' && show(o.concepts) === show(['tk-pet'])],
    [{ kind: 'unreached' }, (o) => o.kind === 'unreached'],
    [{ kind: 'refused', code: 'firmware-node' }, (o) => o.kind === 'refused' && o.code === 'firmware-node'],
    [{ kind: 'done', data: { outcome: 'something-new' } }, (o) => o.kind === 'refused'],
  ];
  for (const [a, ok] of cases) {
    const o = deleteOutcome(a);
    if (!o || !ok(o)) wrong.push(`${show(a).slice(0, 80)} → got ${show(o)}`);
    else if (o.kind !== 'confirm' && o.kind !== 'blocked' && JSON.stringify(o).includes(SECRET)) wrong.push(`${o.kind} carries the operation's note`);
  }
  assert(wrong.length === 0, `CL25 (${ADR7} Decision 5): ${wrong.join('; ')}`);
});

test('CL26: answerOf keeps a protected-concept refusal\'s concepts on held, and gives { kind: \'held\' } without them as before', () => {
  const answerOf = fn(lib('CL26'), 'answerOf', 'CL26');
  const wrong = [];
  const withList = answerOf(403, { success: false, error: SECRET, code: 'protected-concept', concepts: ['tk-dog'] }, null);
  if (show(withList) !== show({ kind: 'held', concepts: ['tk-dog'] })) wrong.push(`with concepts: { kind: 'held', concepts }; got ${show(withList)}`);
  const without = answerOf(403, { success: false, error: SECRET, code: 'protected-concept' }, null);
  if (show(without) !== show({ kind: 'held' })) wrong.push(`without: { kind: 'held' }, as CL7 has it; got ${show(without)}`);
  const notList = answerOf(403, { success: false, error: SECRET, code: 'protected-concept', concepts: 'tk-dog' }, null);
  if (show(notList) !== show({ kind: 'held' })) wrong.push(`concepts that are no list are left out; got ${show(notList)}`);
  assert(wrong.length === 0, `CL26 (${ADR7} Decision 5): ${wrong.join('; ')}`);
});

test('CW6: WORDS holds CH14, CH50, CH55 to CH60, CH137 to CH140 and CH142 as the words file gives them', () => {
  const { WORDS } = wordsModule();
  const want = {
    CH14: ONE('CH14'), CH50: words('CH50'), CH55: ONE('CH55'), CH56: ONE('CH56'), CH57: ONE('CH57'), CH58: ONE('CH58'),
    CH59: ONE('CH59'), CH60: ONE('CH60'), CH137: words('CH137'), CH138: ONE('CH138'), CH139: ONE('CH139'), CH140: ONE('CH140'),
    // CH142's row also quotes the row with the tags' names ("1 tag: pet"); the dry run gives none, so the two forms alone.
    CH142: words('CH142').slice(0, 2),
  };
  const wrong = [];
  if (words('CH50').length !== 2) wrong.push(`the words file's CH50 holds a title and a sentence; got ${show(words('CH50'))}`);
  if (words('CH137').length !== 2) wrong.push(`the words file's CH137 holds a form for one node and one for more; got ${show(words('CH137'))}`);
  if (show(words('CH142').slice(0, 2)) !== show(['1 tag', '{n} tags'])) wrong.push(`the words file's CH142 leads with "1 tag" and "{n} tags"; got ${show(words('CH142'))}`);
  for (const [id, w] of Object.entries(want)) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], w)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(w)} (words file line ${wordsRows().get(id).line})`);
  }
  if ('CH56tags' in WORDS) wrong.push('WORDS holds CH56tags, the gap CH142 replaced');
  assert(wrong.length === 0, `CW6 (${ADR7} Decision 7): ${wrong.join('; ')}`);
});

// ── story 8: add and remove a relationship, and move one of its ends (ADR 0008) ─────────────────────────────────────

const ADR8 = 'ADR tapestry-explorer-change/0008';
const SECRET8 = 'LIVES_ON per design D9: run graph remove-relationship with the change log';
const ROVER = { tapestryKey: 'tk-rover', name: 'Rover' };
const FARM = { tapestryKey: 'tk-farm', name: 'the farm', workedOutName: null };
const MAX = { tapestryKey: 'tk-max', name: 'Max', workedOutName: null };
const TYPES = {
  concept: { tapestryKey: 'tk-rt', address: '39998:ab:relationship-type', found: true },
  types: [
    { type: 'CHILD_OF', element: { tapestryKey: 'tk-child-of', name: 'child of' } },
    { type: 'LIVES_ON', element: { tapestryKey: 'tk-lives-on', name: 'lives on' } },
  ],
  reserved: ['FOLLOWS', 'HAS_ELEMENT', 'REFERENCES'],
};
const outRow = (type, node, word = 'tk-rover') => ({ type, direction: 'out', from: word, to: node.tapestryKey, node });
const inRow = (type, node, word = 'tk-rover') => ({ type, direction: 'in', from: node.tapestryKey, to: word, node });

test('CL27: relationshipControls says which rows take a control and which are reserved, from list-relationship-types\' answer', () => {
  const relationshipControls = fn(lib('CL27'), 'relationshipControls', 'CL27', ADR8);
  const wrong = [];
  const c = relationshipControls(TYPES);
  if (!c || typeof c.takes !== 'function' || typeof c.reserved !== 'function') wrong.push(`an answer gives { takes, reserved, types, conceptKey }; got ${show(c)}`);
  else {
    for (const [t, want] of [['LIVES_ON', true], ['CHILD_OF', true], ['HAS_ELEMENT', false], ['FRIEND_OF', false], ['', false]]) {
      if (c.takes(t) !== want) wrong.push(`takes(${show(t)}) is ${want}; got ${show(c.takes(t))}`);
    }
    for (const [t, want] of [['HAS_ELEMENT', true], ['FOLLOWS', true], ['LIVES_ON', false], ['FRIEND_OF', false]]) {
      if (c.reserved(t) !== want) wrong.push(`reserved(${show(t)}) is ${want}; got ${show(c.reserved(t))}`);
    }
    if (!same(c.types, TYPES.types)) wrong.push(`types is the answer's types; got ${show(c.types)}`);
    if (c.conceptKey !== 'tk-rt') wrong.push(`conceptKey is the concept's tapestryKey; got ${show(c.conceptKey)}`);
  }
  const keyless = relationshipControls({ ...TYPES, concept: { tapestryKey: null, address: 'x', found: true } });
  if (!keyless || keyless.conceptKey !== null) wrong.push(`a concept with no key gives conceptKey null; got ${show(keyless && keyless.conceptKey)}`);
  for (const bad of [null, undefined, {}, { types: 'x', reserved: [] }, { types: [], reserved: null }]) {
    if (relationshipControls(bad) !== null) wrong.push(`${show(bad)} gives null; got ${show(relationshipControls(bad))}`);
  }
  assert(wrong.length === 0, `CL27 (${ADR8} Decision 2): ${wrong.join('; ')}`);
});

test('CL28: relationshipEnds names the two ends, the word\'s name at its end, the other by name, worked-out name, or key cut to 8', () => {
  const relationshipEnds = fn(lib('CL28'), 'relationshipEnds', 'CL28', ADR8);
  const cases = [
    [outRow('LIVES_ON', FARM), { from: 'Rover', to: 'the farm', other: 'the farm' }],
    [inRow('FRIEND_OF', MAX), { from: 'Max', to: 'Rover', other: 'Max' }],
    [outRow('CITES', { tapestryKey: 'tk-n1', name: null, workedOutName: 'a farm in Kent' }), { from: 'Rover', to: 'a farm in Kent', other: 'a farm in Kent' }],
    [outRow('CITES', { tapestryKey: '0a1b2c3d-0000-4000-8000-000000000001', name: null, workedOutName: null }), { from: 'Rover', to: '0a1b2c3d…', other: '0a1b2c3d…' }],
  ];
  const wrong = [];
  for (const [row, want] of cases) {
    const got = relationshipEnds(row, 'Rover');
    if (!same(got, want)) wrong.push(`${row.direction} ${row.type}: ${show(want)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `CL28 (${ADR8} Decision 9): ${wrong.join('; ')}`);
});

test('CL29: newRelationship runs from the word for CH80 ("out") and to it for CH81 ("in"), its inputs { from, to, type } alone', () => {
  const newRelationship = fn(lib('CL29'), 'newRelationship', 'CL29', ADR8);
  const wrong = [];
  const out = newRelationship('out', ROVER, 'LIVES_ON', FARM);
  if (!same(out, { inputs: { from: 'tk-rover', to: 'tk-farm', type: 'LIVES_ON' }, from: 'Rover', to: 'the farm' })) wrong.push(`out: from Rover to the farm; got ${show(out)}`);
  const inn = newRelationship('in', ROVER, 'FRIEND_OF', MAX);
  if (!same(inn, { inputs: { from: 'tk-max', to: 'tk-rover', type: 'FRIEND_OF' }, from: 'Max', to: 'Rover' })) wrong.push(`in: from Max to Rover; got ${show(inn)}`);
  const unnamed = newRelationship('out', ROVER, 'CITES', { tapestryKey: '0a1b2c3d-0000-4000-8000-000000000001', name: null });
  if (!unnamed || unnamed.to !== '0a1b2c3d…') wrong.push(`a node with no name reads as its key cut to 8; got ${show(unnamed)}`);
  assert(wrong.length === 0, `CL29 (${ADR8} Decision 4): ${wrong.join('; ')}`);
});

test('CL30: moveSteps removes the row and adds it again with the other end moved, the word keeping its end', () => {
  const moveSteps = fn(lib('CL30'), 'moveSteps', 'CL30', ADR8);
  const cases = [
    ['an out row', outRow('LIVES_ON', FARM), 'tk-barn', { from: 'tk-rover', to: 'tk-farm' }, { from: 'tk-rover', to: 'tk-barn' }],
    ['an in row', inRow('FRIEND_OF', MAX), 'tk-bella', { from: 'tk-max', to: 'tk-rover' }, { from: 'tk-bella', to: 'tk-rover' }],
    ['a row from the word to itself', outRow('KNOWS', ROVER), 'tk-barn', { from: 'tk-rover', to: 'tk-rover' }, { from: 'tk-rover', to: 'tk-barn' }],
  ];
  const wrong = [];
  for (const [what, row, to, removed, added] of cases) {
    const got = moveSteps(row, 'tk-rover', to);
    const want = [
      { op: 'remove-relationship', inputs: { ...removed, type: row.type } },
      { op: 'add-relationship', inputs: { ...added, type: row.type } },
    ];
    if (!same(got, want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `CL30 (${ADR8} Decision 8): ${wrong.join('; ')}`);
});

test('CL31: relationshipOutcome sorts the three changes\' answers, keeping only the change\'s id and never the operation\'s words', () => {
  const m = lib('CL31');
  const relationshipOutcome = fn(m, 'relationshipOutcome', 'CL31', ADR8);
  const change = (id) => ({ id, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: 'ab' }, operation: 'graph add-relationship', changes: [], note: SECRET8 });
  const rel = { type: 'LIVES_ON', from: 'tk-rover', to: 'tk-farm' };
  const step = (index, op, data) => ({ index, op, as: null, data });
  const batch = (rm, add) => ({ steps: [step(0, 'remove-relationship', rm), step(1, 'add-relationship', add)], labels: {}, counts: { steps: 2, changed: 2, unchanged: 0 }, change: null });
  const cases = [
    ['added', { kind: 'done', data: { relationship: rel, outcome: 'added', change: change('c1') } }, { kind: 'added', change: { id: 'c1' } }],
    ['already there', { kind: 'done', data: { relationship: rel, outcome: 'already-there', change: null } }, { kind: 'there' }],
    ['removed', { kind: 'done', data: { relationship: rel, outcome: 'removed', change: change('c2') } }, { kind: 'removed', change: { id: 'c2' } }],
    ['already gone', { kind: 'done', data: { relationship: rel, outcome: 'already-gone', change: null } }, { kind: 'gone' }],
    ['moved', { kind: 'done', data: batch({ outcome: 'removed', change: change('c-rm') }, { outcome: 'added', change: change('c-add') }) }, { kind: 'moved', change: { id: 'c-add' } }],
    ['moved, the add changing nothing', { kind: 'done', data: batch({ outcome: 'removed', change: change('c-rm') }, { outcome: 'already-there', change: null }) }, { kind: 'moved', change: { id: 'c-rm' } }],
    ['moved, neither changing anything', { kind: 'done', data: batch({ outcome: 'already-gone', change: null }, { outcome: 'already-there', change: null }) }, { kind: 'moved', change: null }],
    ['a gate', { kind: 'gate', status: 401 }, { kind: 'gate', status: 401 }],
    ['held', { kind: 'held', concepts: ['tk-dog'] }, { kind: 'held', concepts: ['tk-dog'] }],
    ['held with no concepts', { kind: 'held' }, { kind: 'held' }],
    ['unreached', { kind: 'unreached' }, { kind: 'unreached' }],
    ['refused, naming the end', { kind: 'refused', code: 'unknown-node', input: 'to' }, { kind: 'refused', code: 'unknown-node', input: 'to' }],
    ['refused in a step', { kind: 'refused', code: 'unknown-node', input: 'to', step: { index: 1, op: 'add-relationship' } }, { kind: 'refused', code: 'unknown-node', input: 'to', step: { index: 1, op: 'add-relationship' } }],
    ['refused', { kind: 'refused', code: 'undeclared-type' }, { kind: 'refused', code: 'undeclared-type' }],
    ['fields', { kind: 'fields', code: 'invalid-fields', problems: [] }, { kind: 'refused', code: 'invalid-fields' }],
    ['an outcome it does not know', { kind: 'done', data: { outcome: 'created' } }, { kind: 'refused', code: null }],
    ['nothing', null, { kind: 'unreached' }],
  ];
  const wrong = [];
  for (const [what, answer, want] of cases) {
    const got = relationshipOutcome(answer);
    if (!same(got, want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
    if (JSON.stringify(got || null).includes(SECRET8)) wrong.push(`${what}: carries the operation's words`);
  }
  const moveChange = fn(m, 'moveChange', 'CL31', ADR8);
  const mc = moveChange(batch({ outcome: 'removed', change: change('c-rm') }, { outcome: 'added', change: change('c-add') }));
  if (!same(mc, { id: 'c-add' })) wrong.push(`moveChange gives the add step's change; got ${show(mc)}`);
  if (moveChange(null) !== null || moveChange({ steps: 'x' }) !== null) wrong.push('moveChange gives null for an answer with no steps');
  assert(wrong.length === 0, `CL31 (${ADR8} Decisions 6 to 8): ${wrong.join('; ')}`);
});

test('CL32: lostEnd is true only for unknown-node naming the other node\'s end, and in a batch only for the add step (index 1)', () => {
  const lostEnd = fn(lib('CL32'), 'lostEnd', 'CL32', ADR8);
  const cases = [
    [{ kind: 'refused', code: 'unknown-node', input: 'to' }, 'to', true],
    [{ kind: 'refused', code: 'unknown-node', input: 'from' }, 'from', true],
    [{ kind: 'refused', code: 'unknown-node', input: 'from' }, 'to', false],
    [{ kind: 'refused', code: 'unknown-node' }, 'to', false],
    [{ kind: 'refused', code: 'undeclared-type', input: 'to' }, 'to', false],
    [{ kind: 'refused', code: 'unknown-node', input: 'to', step: { index: 1, op: 'add-relationship' } }, 'to', true],
    [{ kind: 'refused', code: 'unknown-node', input: 'to', step: { index: 0, op: 'remove-relationship' } }, 'to', false],
    [{ kind: 'held', concepts: ['tk-dog'] }, 'to', false],
    [null, 'to', false],
  ];
  const wrong = [];
  for (const [answer, end, want] of cases) if (lostEnd(answer, end) !== want) wrong.push(`lostEnd(${show(answer)}, ${end}) is ${want}; got ${show(lostEnd(answer, end))}`);
  assert(wrong.length === 0, `CL32 (${ADR8} Decision 6): ${wrong.join('; ')}`);
});

test('CL33: heldConcept names the first protected concept the page knows, and null when it knows none', () => {
  const heldConcept = fn(lib('CL33'), 'heldConcept', 'CL33', ADR8);
  const known = [{ tapestryKey: 'tk-dog', name: 'dog' }, { tapestryKey: 'tk-place', name: 'place' }];
  const cases = [
    [{ kind: 'held', concepts: ['tk-place', 'tk-dog'] }, 'place'],
    [{ kind: 'held', concepts: ['tk-other', 'tk-dog'] }, 'dog'],
    [{ kind: 'held', concepts: ['tk-other'] }, null],
    [{ kind: 'held' }, null],
    [null, null],
  ];
  const wrong = [];
  for (const [held, want] of cases) if (heldConcept(held, known) !== want) wrong.push(`${show(held)}: ${show(want)}; got ${show(heldConcept(held, known))}`);
  if (heldConcept({ kind: 'held', concepts: ['tk-dog'] }, null) !== null) wrong.push('no known concepts gives null');
  assert(wrong.length === 0, `CL33 (${ADR8} Decision 9): ${wrong.join('; ')}`);
});

test('CL34: propertyNames gives a relationship\'s property names A to Z, and none for no properties', () => {
  const propertyNames = fn(lib('CL34'), 'propertyNames', 'CL34', ADR8);
  const cases = [
    [{ since: '2020', addedBy: 'ab' }, ['addedBy', 'since']],
    [{}, []],
    [null, []],
    [['since'], []],
  ];
  const wrong = [];
  for (const [p, want] of cases) if (!same(propertyNames(p), want)) wrong.push(`${show(p)}: ${show(want)}; got ${show(propertyNames(p))}`);
  assert(wrong.length === 0, `CL34 (${ADR8} Decision 8): ${wrong.join('; ')}`);
});

test('CL35: graphChoices gives the first 10 rows, how many more match past them, and whether none matches', () => {
  const graphChoices = fn(lib('CL35'), 'graphChoices', 'CL35', ADR8);
  const result = (i) => ({ tapestryKey: `tk-r${i}`, name: `Rover ${i}`, kind: 'word', hasSuperset: false, concepts: [{ tapestryKey: 'tk-dog', name: 'dog' }] });
  const many = Array.from({ length: 11 }, (_, i) => result(i));
  const wrong = [];
  const a = graphChoices({ total: 12, results: many.slice(0, 10) }, 'ro');
  if (!a || a.rows.length !== 10 || a.more !== 2 || a.none !== false) wrong.push(`12 matches, 10 given: 10 rows, 2 more; got ${show(a && { rows: a.rows.length, more: a.more, none: a.none })}`);
  const b = graphChoices({ total: 11, results: many }, 'ro');
  if (!b || b.rows.length !== 10 || b.more !== 1) wrong.push(`11 given: the first 10, 1 more; got ${show(b && { rows: b.rows.length, more: b.more })}`);
  const c = graphChoices({ total: 3, results: many.slice(0, 3) }, 'ro');
  if (!c || c.rows.length !== 3 || c.more !== 0 || c.none !== false) wrong.push(`3: 3 rows, none more; got ${show(c && { rows: c.rows.length, more: c.more, none: c.none })}`);
  if (!same(c && c.rows[0], result(0))) wrong.push(`a row is the result as given; got ${show(c && c.rows[0])}`);
  const d = graphChoices({ total: 0, results: [] }, 'zz');
  if (!d || d.rows.length !== 0 || d.none !== true || d.more !== 0) wrong.push(`no match: none; got ${show(d)}`);
  const e = graphChoices(null, '');
  if (!same(e, { rows: [], more: 0, none: false })) wrong.push(`no answer: no rows, nothing more, not none; got ${show(e)}`);
  assert(wrong.length === 0, `CL35 (${ADR8} Decision 5): ${wrong.join('; ')}`);
});

test('CL36: fillRuns fills a template into runs: its bold marks bold, its backticks and the values of its mono slots mono, a list joined by "and"', () => {
  const fillRuns = fn(lib('CL36'), 'fillRuns', 'CL36', ADR8);
  const wrong = [];
  const r = (text, bold = false, mono = false) => ({ text, bold, mono });
  const cases = [
    ['CH88', ['**Saved.** {from} {type} {to} was added.', { from: 'Rover', type: 'LIVES_ON', to: 'the farm' }, ['type']],
      [r('Saved.', true), r(' Rover '), r('LIVES_ON', false, true), r(' the farm was added.')]],
    ['no slot', ['Removing…', {}, []], [r('Removing…')]],
    ['a value with bold marks stays plain', ['{name} is no longer in the graph.', { name: '**Rex**' }, []], [r('**Rex** is no longer in the graph.')]],
    ['a list in a mono slot', ['This one holds {properties}, and they go with it.', { properties: ['addedBy', 'since'] }, ['properties']],
      [r('This one holds '), r('addedBy', false, true), r(' and '), r('since', false, true), r(', and they go with it.')]],
    ['a slot in bold', ['The elements of the concept **{concept}**.', { concept: 'dog' }, []], [r('The elements of the concept '), r('dog', true), r('.')]],
    ['a type first', ['{type} stays', { type: 'CITES' }, ['type']], [r('CITES', false, true), r(' stays')]],
    ['backticks as mono, as CH84 has them', ['with its type in the field `alias`.', {}, []], [r('with its type in the field '), r('alias', false, true), r('.')]],
  ];
  for (const [what, args, want] of cases) {
    const got = fillRuns(...args);
    if (!same(got, want)) wrong.push(`${what}: ${show(want)}; got ${show(got)}`);
  }
  assert(wrong.length === 0, `CL36 (${ADR8} Decision 9): ${wrong.join('; ')}`);
});

test('CL37: answerOf keeps a refusal\'s input and step when it gives them, and answers as before when it does not', () => {
  const answerOf = fn(lib('CL37'), 'answerOf', 'CL37');
  const wrong = [];
  const a = answerOf(404, { success: false, error: SECRET8, code: 'unknown-node', input: 'to' }, null);
  if (!same(a, { kind: 'refused', code: 'unknown-node', input: 'to' })) wrong.push(`with input: kept; got ${show(a)}`);
  const b = answerOf(404, { success: false, error: SECRET8, code: 'unknown-node', input: 'to', rule: 'x', step: { index: 1, op: 'add-relationship', as: null } }, null);
  if (!same(b, { kind: 'refused', code: 'unknown-node', input: 'to', step: { index: 1, op: 'add-relationship' } })) wrong.push(`with a step: { index, op } kept; got ${show(b)}`);
  const c = answerOf(409, { success: false, error: SECRET8, code: 'undeclared-type' }, null);
  if (!same(c, { kind: 'refused', code: 'undeclared-type' })) wrong.push(`with neither: as before; got ${show(c)}`);
  const d = answerOf(404, { success: false, error: SECRET8, code: 'unknown-node', input: 3, step: 'x' }, null);
  if (!same(d, { kind: 'refused', code: 'unknown-node' })) wrong.push(`an input that is no text and a step that is no object are left out; got ${show(d)}`);
  assert(wrong.length === 0, `CL37 (${ADR8} Decision 6): ${wrong.join('; ')}`);
});

test('CW7: WORDS holds CH8, CH9, CH74 to CH102 and CH141 as the words file gives them', () => {
  const { WORDS } = wordsModule();
  const want = { CH8: ONE('CH8'), CH9: words('CH9'), CH95: [ONE('CH95'), words('CH95', 'Where it stands').slice(-1)[0]], CH141: ONE('CH141') };
  for (let n = 74; n <= 102; n++) if (n !== 95) want[`CH${n}`] = ONE(`CH${n}`);
  const wrong = [];
  if (words('CH9').length !== 2) wrong.push(`the words file's CH9 holds the control and its accessible name; got ${show(words('CH9'))}`);
  if (words('CH95', 'Where it stands').slice(-1)[0] !== 'Move the end {other} of {from} {type} {to}') wrong.push(`the words file's CH95 ends its first column with its accessible name; got ${show(words('CH95', 'Where it stands'))}`);
  for (const [id, w] of Object.entries(want)) {
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], w)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(w)} (words file line ${wordsRows().get(id).line})`);
  }
  assert(wrong.length === 0, `CW7 (${ADR8} Decision 10): ${wrong.join('; ')}`);
});

// ── Story tapestry-explorer-change #18 (ADR tapestry-explorer-change/0018 Decision 13) ──

const ADR18 = 'ADR tapestry-explorer-change/0018';
// The rows with several forms are lists in the words file's order; every other row of CH161 to CH195 is its one string.
const MANY_FORMS = ['CH195', 'CH161', 'CH164', 'CH171', 'CH172', 'CH178', 'CH183', 'CH187'];

test('CW10: WORDS holds CH161 to CH195, with CH335 in CH162\'s place, as the words file gives them: a list for each row with several forms, in its order, else the one string; no CH162, which is retired', () => {
  const { WORDS } = wordsModule();
  const wrong = [];
  // Story firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 7) retires CH162; CH335 stands in its place.
  const ids = Array.from({ length: 35 }, (_, i) => `CH${161 + i}`).map((id) => (id === 'CH162' ? 'CH335' : id));
  if ('CH162' in WORDS) wrong.push(`WORDS holds CH162, which is retired (${ADR_FS3} § 7)`);
  for (const id of ids) {
    const q = words(id);
    const many = MANY_FORMS.includes(id);
    if (!many && q.length !== 1) { wrong.push(`the words file's ${id} holds ${q.length} strings where this plan reads one: ${show(q)}`); continue; }
    const want = many ? q : q[0];
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)} (words file line ${wordsRows().get(id).line})`);
  }
  // The words file's counts of forms, so a change to it shows here rather than as a page that reads wrong.
  const counts = { CH195: 2, CH161: 2, CH164: 2, CH171: 3, CH172: 2, CH178: 2, CH183: 3, CH187: 3 };
  for (const [id, c] of Object.entries(counts)) if (words(id).length !== c) wrong.push(`the words file's ${id} holds ${c} forms; got ${show(words(id))}`);
  assert(wrong.length === 0, `CW10 (${ADR18} Decision 13; ${ADR_FS3} § 7): ${wrong.join('; ')}`);
});


// ── sets (story tapestry-explorer-change #9; ADR tapestry-explorer-change/0009) ──

const ADR9 = 'ADR tapestry-explorer-change/0009';
const PEER9 = 'ee'.repeat(32);
const ref = (k, name) => ({ tapestryKey: k, name });
const setRow = (k, name, inside, o = {}) => ({ tapestryKey: k, name, address: `39999:ab:${k}`, author: o.author || 'ab', own: o.own !== false, superset: o.superset === true, inside, elements: o.elements || 0 });
const linkRow = (k, links, o = {}) => ({ tapestryKey: k, kind: o.kind || 'set', core: o.core === true, deleteRefused: o.deleteRefused === undefined ? null : o.deleteRefused, links });
const L = (parent, o = {}) => ({ parent, firmware: o.firmware === true, peer: o.peer || null, parentRefused: o.parentRefused || null });
// dog: dogs (its superset) holds working dogs, show dogs, firmware breeds, peer pack and a card set; working dogs holds
// herding dogs, show dogs and puppy's superset, which holds tiny dogs.
const SETS9 = [
  setRow('tk-dogs', 'dogs', [], { superset: true }),
  setRow('tk-working', 'working dogs', [ref('tk-dogs', 'dogs')], { elements: 3 }),
  setRow('tk-herding', 'herding dogs', [ref('tk-working', 'working dogs')]),
  setRow('tk-show', 'Show dogs', [ref('tk-dogs', 'dogs'), ref('tk-working', 'working dogs')]),
  setRow('tk-fw', 'firmware breeds', [ref('tk-dogs', 'dogs')]),
  setRow('tk-peer', 'peer pack', [ref('tk-dogs', 'dogs')], { own: false, author: PEER9 }),
  setRow('tk-card', null, [ref('tk-dogs', 'dogs')]),
  setRow('tk-puppies', 'puppies', [ref('tk-working', 'working dogs')]),
  setRow('tk-tiny', 'tiny dogs', [ref('tk-puppies', 'puppies')]),
];
const LINKS9 = [
  linkRow('tk-dogs', [], { kind: 'superset', core: true, deleteRefused: 'not-a-set' }),
  linkRow('tk-working', [L('tk-dogs')]),
  linkRow('tk-herding', [L('tk-working')]),
  linkRow('tk-show', [L('tk-dogs'), L('tk-working')]),
  linkRow('tk-fw', [L('tk-dogs', { firmware: true })], { deleteRefused: 'firmware-node' }),
  linkRow('tk-peer', [L('tk-dogs', { peer: PEER9 })], { deleteRefused: 'not-own-node' }),
  linkRow('tk-card', [L('tk-dogs')], { kind: 'other', deleteRefused: 'not-a-set' }),
  linkRow('tk-puppies', [L('tk-working')], { kind: 'superset', core: true, deleteRefused: 'not-a-set' }),
  linkRow('tk-tiny', [L('tk-puppies')]),
];

test('CL38: setPlaces gives each row its controls from list-set-links\' facts: the concept\'s own sets by a walk from its superset; Delete where delete-set takes it; the take-out lines firmware and peers leave free', () => {
  const setPlaces = fn(lib('CL38'), 'setPlaces', 'CL38', ADR9);
  const wrong = [];
  for (const none of [null, undefined, 'x', {}]) if (setPlaces(SETS9, none, 'tk-dogs') !== null) wrong.push(`no links answer (${show(none)}) gives null: no control on any row; got ${show(setPlaces(SETS9, none, 'tk-dogs'))}`);
  const p = setPlaces(SETS9, LINKS9, 'tk-dogs');
  const want = {
    'tk-dogs': { mine: false, change: false, remove: false, outOf: [] },
    'tk-working': { mine: true, change: true, remove: true, outOf: ['tk-dogs'] },
    'tk-herding': { mine: true, change: true, remove: true, outOf: ['tk-working'] },
    'tk-show': { mine: true, change: true, remove: true, outOf: ['tk-dogs', 'tk-working'] },
    'tk-fw': { mine: true, change: true, remove: false, outOf: [] },
    'tk-peer': { mine: true, change: true, remove: false, outOf: [] },
    'tk-card': { mine: false, change: false, remove: false, outOf: [] },
    'tk-puppies': { mine: false, change: false, remove: false, outOf: [] },
    'tk-tiny': { mine: false, change: false, remove: false, outOf: [] },
  };
  if (!p || typeof p !== 'object') wrong.push(`an answer gives an object keyed by tapestryKey; got ${show(p)}`);
  else for (const [k, w] of Object.entries(want)) if (!same(p[k], w)) wrong.push(`${k}: ${show(p[k])}, want ${show(w)}`);
  // A row the links read does not answer for (the graph changed between the two reads) takes no control.
  // Another superset: the walk starts at the one it is given, so puppies' tiny dogs is its own, and dogs' sets are not.
  const other = setPlaces(SETS9, LINKS9, 'tk-puppies');
  if (!other || other['tk-working'].mine !== false || other['tk-tiny'].mine !== true) wrong.push(`the walk starts at the superset it is given; got ${show(other && [other['tk-working'], other['tk-tiny']])}`);
  const short = setPlaces(SETS9, LINKS9.filter((r) => r.tapestryKey !== 'tk-working'), 'tk-dogs');
  if (!short || short['tk-working'].change !== false || short['tk-herding'].change !== false) wrong.push(`a row with no facts takes no control, and the walk does not pass it; got ${show(short && [short['tk-working'], short['tk-herding']])}`);
  // A set reached through its own concept's set and through another concept's superset alike is the concept's.
  const both = setPlaces([...SETS9.slice(0, 8), setRow('tk-tiny', 'tiny dogs', [ref('tk-puppies', 'puppies'), ref('tk-herding', 'herding dogs')])], [...LINKS9.slice(0, 8), linkRow('tk-tiny', [L('tk-herding'), L('tk-puppies')])], 'tk-dogs');
  if (!both || !both['tk-tiny'].mine) wrong.push(`tiny dogs under herding dogs too is the concept's own set; got ${show(both && both['tk-tiny'])}`);
  // A holder unlink-set refuses as a parent, a card set or a Properties Set, gives no line (review 1, NB9).
  const refusedHolder = setPlaces([SETS9[0], setRow('tk-odd', 'odd', [ref('tk-dogs', 'dogs'), ref('tk-card', null)])], [LINKS9[0], linkRow('tk-odd', [L('tk-card', { parentRefused: 'not-a-parent' }), L('tk-dogs')])], 'tk-dogs');
  if (!refusedHolder || !same(refusedHolder['tk-odd'].outOf, ['tk-dogs'])) wrong.push(`a holder with parentRefused gives no take-out line; got ${show(refusedHolder && refusedHolder['tk-odd'])}`);
  // A holder with no key gives no line.
  const keyless = setPlaces([SETS9[0], setRow('tk-odd', 'odd', [ref('tk-dogs', 'dogs'), ref(null, null)])], [LINKS9[0], linkRow('tk-odd', [L('tk-dogs'), L(null)])], 'tk-dogs');
  if (!keyless || !same(keyless['tk-odd'].outOf, ['tk-dogs'])) wrong.push(`a holder with no key gives no take-out line; got ${show(keyless && keyless['tk-odd'])}`);
  // A stray keeps the controls it had, with no line, though no holder reaches it now (Decision 7).
  const stray = setPlaces([SETS9[0], { ...setRow('tk-alone', 'alone', []), stray: true }], [LINKS9[0], linkRow('tk-alone', [])], 'tk-dogs');
  if (!stray || !same(stray['tk-alone'], { mine: true, change: true, remove: true, outOf: [] })) wrong.push(`a stray keeps CH110 and CH111, with no line; got ${show(stray && stray['tk-alone'])}`);
  assert(wrong.length === 0, `CL38 (${ADR9} Decision 2): ${wrong.join('; ')}`);
});

test('CL39: setChoices lists the superset first, then the concept\'s own sets by name without case, leaving out what it is told and every row that is not the concept\'s', () => {
  const setPlaces = fn(lib('CL39'), 'setPlaces', 'CL39', ADR9);
  const setChoices = fn(lib('CL39'), 'setChoices', 'CL39', ADR9);
  const wrong = [];
  const p = setPlaces(SETS9, LINKS9, 'tk-dogs');
  const keys = (list) => (Array.isArray(list) ? list.map((c) => c.tapestryKey) : list);
  const all = setChoices(SETS9, p);
  if (!same(keys(all), ['tk-dogs', 'tk-fw', 'tk-herding', 'tk-peer', 'tk-show', 'tk-working'])) wrong.push(`every choice: the superset, then by name; got ${show(keys(all))}`);
  if (Array.isArray(all) && !same(all[0], { tapestryKey: 'tk-dogs', name: 'dogs', superset: true })) wrong.push(`a choice is { tapestryKey, name, superset }; got ${show(all[0])}`);
  if (Array.isArray(all) && all.slice(1).some((c) => c.superset !== false)) wrong.push('only the superset\'s choice is the superset');
  const left = setChoices(SETS9, p, ['tk-show', 'tk-dogs', 'tk-working']);
  if (!same(keys(left), ['tk-fw', 'tk-herding', 'tk-peer'])) wrong.push(`leaving out show dogs and its two holders; got ${show(keys(left))}`);
  const none = setChoices(SETS9, setPlaces(SETS9, null, 'tk-dogs'));
  if (!same(keys(none), ['tk-dogs'])) wrong.push(`with no places, the superset alone; got ${show(keys(none))}`);
  const strays = setChoices([...SETS9, { ...setRow('tk-alone', 'alone', []), stray: true }], setPlaces([...SETS9, { ...setRow('tk-alone', 'alone', []), stray: true }], [...LINKS9, linkRow('tk-alone', [])], 'tk-dogs'));
  if (Array.isArray(strays) && keys(strays).includes('tk-alone')) wrong.push('a stray is never a choice (Decision 7)');
  assert(wrong.length === 0, `CL39 (${ADR9} Decision 6): ${wrong.join('; ')}`);
});

test('CL40: setOutcome reads create-set\'s, link-set\'s and unlink-set\'s answers: created, exists, linked, unlinked, left, same, gate, held, unreached and refused with its input, never the operation\'s words', () => {
  const setOutcome = fn(lib('CL40'), 'setOutcome', 'CL40', ADR9);
  const { answerOf } = lib('CL40');
  const wrong = [];
  const done = (data) => answerOf(200, { success: true, data });
  const C = { id: 'tk-change-1' };
  const cases = [
    [done({ outcome: 'created', set: { tapestryKey: 'tk-new', name: 'guard dogs', parents: ['tk-dogs'] }, change: { ...C, at: 'x' } }), { kind: 'created', set: { tapestryKey: 'tk-new', name: 'guard dogs' }, change: C }],
    [done({ outcome: 'already-exists', set: { tapestryKey: 'tk-working', name: 'working dogs', parents: [] }, change: null }), { kind: 'exists', set: { tapestryKey: 'tk-working', name: 'working dogs' } }],
    [done({ link: { set: 'a', parent: 'b' }, outcome: 'linked', concepts: [], loop: null, note: null, change: C }), { kind: 'linked', change: C }],
    [done({ outcome: 'already-linked', change: null }), { kind: 'same' }],
    [done({ outcome: 'unlinked', reached: true, change: C }), { kind: 'unlinked', change: C }],
    [done({ outcome: 'unlinked', reached: false, change: C }), { kind: 'left', change: C }],
    [done({ outcome: 'already-unlinked', reached: false, change: null }), { kind: 'same' }],
    [done({ outcome: 'linked', change: null }), { kind: 'linked', change: null }],
    [answerOf(401, { success: false, code: 'sign-in-required' }), { kind: 'gate', status: 401 }],
    [answerOf(409, { success: false, code: 'protected-concept', concepts: ['tk-dog'], error: SECRET8 }), { kind: 'held', concepts: ['tk-dog'] }],
    [answerOf(500, { success: false, error: SECRET8 }), { kind: 'unreached' }],
    [answerOf(0, null, 'Failed to fetch'), { kind: 'unreached' }],
    [answerOf(400, { success: false, code: 'bad-name', input: 'name', error: SECRET8 }), { kind: 'refused', code: 'bad-name', input: 'name' }],
    [answerOf(409, { success: false, code: 'not-empty', input: 'set', error: SECRET8 }), { kind: 'refused', code: 'not-empty', input: 'set' }],
    [answerOf(409, { success: false, code: 'firmware-link', error: SECRET8 }), { kind: 'refused', code: 'firmware-link' }],
    [answerOf(400, { success: false, code: 'invalid-fields', problems: [{ keyword: 'type' }], error: SECRET8 }), { kind: 'refused', code: 'invalid-fields' }],
    [done({ outcome: 'something-new' }), { kind: 'refused', code: null }],
  ];
  for (const [a, w] of cases) {
    const got = setOutcome(a);
    if (!same(got, w)) wrong.push(`${show(a).slice(0, 120)} reads ${show(got)}, want ${show(w)}`);
    if (show(got).includes('per design')) wrong.push('no reading carries the operation\'s words');
  }
  assert(wrong.length === 0, `CL40 (${ADR9} Decisions 4 and 5): ${wrong.join('; ')}`);
});

test('CL41: holdsWords counts what a set holds in W6 and X94\'s words, the elements first, joined by "and"; nothing for nothing', () => {
  const holdsWords = fn(lib('CL41'), 'holdsWords', 'CL41', ADR9);
  const { WORDS } = wordsModule();
  const wrong = [];
  // W6 and X94 are held to the words file by test/tapestry-explorer-lib.test.js's W2.
  const el = (n) => (n === 1 ? WORDS.W6[2] : fill(WORDS.X94[2], { n: n.toLocaleString('en-US') }));
  const st = (n) => (n === 1 ? WORDS.W6[0] : fill(WORDS.X94[0], { n: n.toLocaleString('en-US') }));
  for (const [e, s, w] of [[3, 1, `${el(3)} and ${st(1)}`], [1, 0, el(1)], [0, 2, st(2)], [1200, 1, `${el(1200)} and ${st(1)}`], [0, 0, null]]) {
    const got = holdsWords(e, s, WORDS);
    if (got !== w) wrong.push(`(${e}, ${s}) reads ${show(got)}, want ${show(w)}`);
  }
  assert(wrong.length === 0, `CL41 (${ADR9} Decision 8): ${wrong.join('; ')}`);
});

test('CL42: setBlockedLines words a blocked dry run: one line a code, in the order not-empty, in-use, claimed, still-linked, the counts of each code added up; nothing for a code it does not know', () => {
  const setBlockedLines = fn(lib('CL42'), 'setBlockedLines', 'CL42', ADR9);
  const { WORDS } = wordsModule();
  const wrong = [];
  const R = (code, kind, count) => ({ code, kind, count, nodes: [], message: SECRET8, clearedByWithLinks: kind === 'links' });
  const reasons = [
    R('still-linked', 'links', 2), R('claimed', 'letters', 1), R('in-use', 'enumerates', 1), R('not-empty', 'sets', 1),
    R('not-empty', 'elements', 2), R('still-linked', 'links', 1), R('in-use', 'field-value', 1), R('other-code', 'x', 4),
  ];
  const name = 'working dogs';
  const want = [
    fill(ONE('CH122'), { name, count: `${fill(WORDS.X94[2], { n: 2 })} and ${WORDS.W6[0]}` }),
    fill(words('CH123')[1], { name, count: 2 }),
    fill(ONE('CH124'), { name }),
    fill(words('CH125')[1], { name, count: 3 }),
  ];
  const got = setBlockedLines(reasons, name, WORDS);
  if (!same(got, want)) wrong.push(`the lines read ${show(got)}, want ${show(want)}`);
  // CH123 and CH125 have a form for one (review 1, NB4).
  const ones = setBlockedLines([R('in-use', 'field-value', 1), R('still-linked', 'links', 1)], name, WORDS);
  const wantOnes = [fill(words('CH123')[0], { name }), fill(words('CH125')[0], { name })];
  if (!same(ones, wantOnes)) wrong.push(`a count of one reads ${show(wantOnes)}; got ${show(ones)}`);
  const concepts = setBlockedLines([R('not-empty', 'concepts', 1), R('not-empty', 'sets', 1)], name, WORDS);
  if (!same(concepts, [fill(ONE('CH122'), { name, count: fill(WORDS.X94[0], { n: 2 }) })])) wrong.push(`a concept's superset in it counts as a set; got ${show(concepts)}`);
  for (const bad of [[], null, [R('other-code', 'x', 1)]]) if (!same(setBlockedLines(bad, name, WORDS), [])) wrong.push(`${show(bad)} gives no line; got ${show(setBlockedLines(bad, name, WORDS))}`);
  if (show(got).includes('per design')) wrong.push('no line carries the operation\'s words');
  assert(wrong.length === 0, `CL42 (${ADR9} Decision 8): ${wrong.join('; ')}`);
});

test('CL43: setOutcome reads delete-set\'s answers too (confirm, blocked with every reason, deleted with its change, gone); setDeleteRows lists the relationships and counts.tags', () => {
  const setOutcome = fn(lib('CL43'), 'setOutcome', 'CL43', ADR9);
  const setDeleteRows = fn(lib('CL43'), 'setDeleteRows', 'CL43', ADR9);
  const { answerOf } = lib('CL43');
  const wrong = [];
  const done = (data) => answerOf(200, { success: true, data });
  const reasons = [{ code: 'not-empty', kind: 'elements', count: 2 }, { code: 'claimed', kind: 'letters', count: 1 }];
  const would = { outcome: 'would-delete', set: { tapestryKey: 'tk-herding' }, relationships: [], counts: { nodes: 1, tags: 3, relationships: 1 } };
  const cases = [
    [done(would), { kind: 'confirm', data: would }],
    [done({ outcome: 'blocked', reasons }), { kind: 'blocked', reasons }],
    [done({ outcome: 'blocked', reasons: [] }), { kind: 'refused', code: null }],
    [done({ outcome: 'deleted', change: { id: 'tk-change-3', at: 'x' } }), { kind: 'deleted', change: { id: 'tk-change-3' } }],
    [done({ outcome: 'already-gone', change: null }), { kind: 'gone' }],
    [answerOf(409, { success: false, code: 'firmware-node', error: SECRET8 }), { kind: 'refused', code: 'firmware-node' }],
  ];
  for (const [a, w] of cases) {
    const got = setOutcome(a);
    if (!same(got, w)) wrong.push(`${show(a).slice(0, 120)} reads ${show(got)}, want ${show(w)}`);
  }
  const rel = (type, direction, node) => ({ type, direction, from: 'x', to: 'y', node, properties: {}, tag: null });
  const rows = setDeleteRows({ ...would, relationships: [rel('IS_A_SUPERSET_OF', 'in', { tapestryKey: 'tk-working', name: 'working dogs' }), rel('HAS_ELEMENT', 'out', { tapestryKey: 'tk-rex', name: null })] });
  // deleteRows' rows (story 7), with the tags from counts.tags.
  const wantRows = {
    rows: [
      { kind: 'relationship', from: { name: 'working dogs', key: 'tk-working' }, type: 'IS_A_SUPERSET_OF', to: { self: true } },
      { kind: 'relationship', from: { self: true }, type: 'HAS_ELEMENT', to: { name: null, key: 'tk-rex' } },
      { kind: 'tags', n: 3 },
    ],
    more: 0,
  };
  if (!same(rows, wantRows)) wrong.push(`setDeleteRows: ${show(rows)}, want ${show(wantRows)}`);
  const many = setDeleteRows({ ...would, counts: { tags: 0 }, relationships: Array.from({ length: 12 }, (_, i) => rel('IS_A_SUPERSET_OF', 'in', { tapestryKey: `tk-${i}`, name: `s${i}` })) });
  if (!many || many.rows.length !== 10 || many.more !== 2 || many.rows.some((r) => r.kind === 'tags')) wrong.push(`past 10 rows the rest is counted, and no tags row for none; got ${show(many && { rows: many.rows.length, more: many.more })}`);
  for (const bad of [null, {}, { relationships: 'x' }]) if (!same(setDeleteRows(bad), { rows: [], more: 0 })) wrong.push(`${show(bad)} gives no row; got ${show(setDeleteRows(bad))}`);
  assert(wrong.length === 0, `CL43 (${ADR9} Decision 9): ${wrong.join('; ')}`);
});

test('CL44: strayRows keeps a set the read lists no more, less the parent it left, and lets go of one the read lists again', () => {
  const strayRows = fn(lib('CL44'), 'strayRows', 'CL44', ADR9);
  const wrong = [];
  const row = SETS9[2];
  const link = LINKS9[2];
  const stray = { row, link, parent: 'tk-working' };
  const rows = SETS9.filter((r) => r.tapestryKey !== 'tk-herding');
  const links = LINKS9.filter((r) => r.tapestryKey !== 'tk-herding');
  const w = strayRows(rows, links, [stray]);
  const sRow = { ...row, inside: [], stray: true };
  const sLink = { ...link, links: [] };
  if (!w || !same(w.rows, [...rows, sRow]) || !same(w.links, [...links, sLink]) || !same(w.strays, [stray])) wrong.push(`a stray the read does not list is kept, without working dogs; got ${show(w && { rows: w.rows.slice(-1), links: w.links && w.links.slice(-1), strays: w.strays.length })}`);
  const back = strayRows(SETS9, LINKS9, [stray]);
  if (!back || !same(back.rows, SETS9) || !same(back.links, LINKS9) || !same(back.strays, [])) wrong.push(`a stray the read lists again goes; got ${show(back && { rows: back.rows.length, strays: back.strays.length })}`);
  const nolinks = strayRows(rows, null, [stray]);
  if (!nolinks || nolinks.links !== null || !same(nolinks.rows, [...rows, sRow])) wrong.push(`with no links answer the links stay null and the stray row stays; got ${show(nolinks && { links: nolinks.links, rows: nolinks.rows.length })}`);
  const none = strayRows(rows, links, []);
  if (!none || !same(none.rows, rows) || !same(none.links, links) || !same(none.strays, [])) wrong.push(`no stray changes nothing; got ${show(none && none.strays)}`);
  assert(wrong.length === 0, `CL44 (${ADR9} Decision 7): ${wrong.join('; ')}`);
});

test('CW8: WORDS holds CH10, CH103 to CH126 (with CH333 in CH120\'s place), CH143, CH159 and CH160 equal to the words file, and no CH120, which is retired', () => {
  const { WORDS } = wordsModule();
  // firmware-safety-switch #3: CH120 retires, and CH333 stands in its place (ADR firmware-safety-switch/0003 § 7).
  const ids = ['CH10', ...Array.from({ length: 24 }, (_, i) => `CH${103 + i}`).map((id) => (id === 'CH120' ? 'CH333' : id)), 'CH143', 'CH159', 'CH160'];
  const wrong = [];
  for (const id of ids) {
    const w = words(id);
    const want = w.length === 1 ? w[0] : w;
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)} (words file line ${wordsRows().get(id).line})`);
  }
  if ('CH120' in WORDS) wrong.push(`WORDS holds CH120, which is retired (${ADR_FS3} § 7)`);
  assert(wrong.length === 0, `CW8 (${ADR9} Decision 10): ${wrong.join('; ')}`);
});

// ── Story tapestry-explorer-change #16 (ADR tapestry-explorer-change/0016 Decision 13) ──

const ADR16 = 'ADR tapestry-explorer-change/0016';
const MANY_FORMS16 = ['CH200', 'CH201', 'CH208'];
/** ADR 0016's "Decisions for the owner", 3 and 4, approved as drafted on 2026-12-15. */
const OWNER16 = {
  CH219: '{property} takes its values from **{source}**, so it stays {type}. Stop taking values from **{source}** first to change what {property} holds.',
  CH310: '{property} takes its values from **{source}**, chosen by another change while this page was open, so it must hold text or a list of text. Stop taking values from **{source}** first, then change what {property} holds.',
  CH208atLeast: 'At least {n} elements of **{concept}** hold a value of {property} that names no element of **{source}**. No element changed.',
};

test('CW11: WORDS holds CH200 to CH218 as the words file gives them: CH200, CH201 and CH208 as lists of their forms in its order, else the one string', () => {
  const { WORDS } = wordsModule();
  const wrong = [];
  for (let n = 200; n <= 218; n++) {
    const id = `CH${n}`;
    const q = words(id);
    const many = MANY_FORMS16.includes(id);
    if (!many && q.length !== 1) { wrong.push(`the words file's ${id} holds ${q.length} strings where this plan reads one: ${show(q)}`); continue; }
    const want = many ? q : q[0];
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)} (words file line ${wordsRows().get(id).line})`);
  }
  for (const [id, c] of Object.entries({ CH200: 2, CH201: 2 })) if (words(id).length !== c) wrong.push(`the words file's ${id} holds ${c} forms (shown text, accessible name); got ${show(words(id))}`);
  assert(wrong.length === 0, `CW11 (${ADR16} Decision 13): ${wrong.join('; ')}`);
});

test('CW12: the words file holds CH219, CH310 and CH208\'s "at least" form as the owner approved them, WORDS holds CH219 and CH310, and the guide names them and re-reads on enumerated-elsewhere', () => {
  const wrong = [];
  for (const id of ['CH219', 'CH310']) {
    const r = wordsRows().get(id);
    if (!r) { wrong.push(`the words file has a row ${id}`); continue; }
    const q = quoted(r.cells['Exact text']);
    if (q.length !== 1 || q[0] !== OWNER16[id]) wrong.push(`the words file's ${id} reads ${show(OWNER16[id])}; got ${show(q)}`);
  }
  const ch208 = words('CH208');
  if (ch208.length !== 3 || ch208[2] !== OWNER16.CH208atLeast) wrong.push(`the words file's CH208 holds three forms, n, one and then ${show(OWNER16.CH208atLeast)}; got ${show(ch208)}`);
  const { WORDS } = wordsModule();
  for (const id of ['CH219', 'CH310']) if (WORDS[id] !== OWNER16[id]) wrong.push(`WORDS.${id} is ${show(OWNER16[id])}; got ${show(WORDS[id])}`);
  const guide = fs.readFileSync(GUIDE_MD, 'utf8');
  for (const id of ['CH219', 'CH310']) if (!new RegExp(`\\b${id}\\b`).test(guide)) wrong.push(`the guide names ${id} where it says what the change card shows`);
  const reread = guide.split(NL).find((l) => l.startsWith('- After a refusal by a rule that would refuse the same press again')) || '';
  if (!/`enumerated-elsewhere`/.test(reread)) wrong.push(`the guide's re-read list names \`enumerated-elsewhere\` (owner decision 5); it reads ${show(reread.slice(0, 200))}`);
  assert(wrong.length === 0, `CW12 (${ADR16} Decision 13; owner decisions 3 to 5): ${wrong.join('; ')}`);
});

// ── Story 10: move an element from one set of a concept to another ──────────────────────────────────────────────

const ADR10 = 'ADR tapestry-explorer-change/0010';
const SECRET10 = 'move-element per design D9: the operation\'s own words';
const SET = (k, name) => ({ tapestryKey: k, name });
const TO = (k, name, superset = false) => ({ tapestryKey: k, name, superset });
/** list-node-concepts' concepts for Rover, as the card reads them. */
const ROVER_CONCEPTS = [
  { tapestryKey: 'tk-dog', name: 'dog', key: 'dog', sets: [SET('tk-dogs', 'dogs'), SET('tk-fw', 'firmware breeds'), SET('tk-kennel', 'kennel'), SET('tk-show', 'show dogs'), SET(null, 'unkeyed')] },
  { tapestryKey: 'tk-pet', name: 'pet', key: 'pet', sets: [SET('tk-pets', 'pets')] },
  { tapestryKey: 'tk-word', name: 'word', key: 'word', sets: [SET('tk-words', 'words')] },
  { tapestryKey: 'tk-toy', name: 'toy', key: 'toy', sets: [] },
];
const DOG_TO = [TO('tk-working', 'working dogs'), TO('tk-show', 'show dogs')];
/** list-element-moves' answer for Rover. */
const ROVER_MOVES = {
  node: 'tk-rover',
  refused: null,
  concepts: [
    { concept: 'tk-dog', superset: 'tk-dogs', moves: [
      { from: 'tk-dogs', refused: null, author: null, to: DOG_TO },
      { from: 'tk-fw', refused: 'firmware-membership', author: null, to: [] },
      { from: 'tk-kennel', refused: null, author: null, to: [] },
      { from: 'tk-show', refused: null, author: null, to: [TO('tk-dogs', 'dogs', true), TO('tk-working', 'working dogs')] },
    ] },
    { concept: 'tk-pet', superset: 'tk-pets', moves: [{ from: 'tk-pets', refused: null, author: null, to: [TO('tk-lap', 'lap pets')] }] },
    { concept: 'tk-toy', superset: 'tk-toys', moves: [] },
  ],
};

test('CL45: moveControls: one control for each set of a line that the read lets the word leave, with somewhere to go, in the line\'s order; none for a refused link, a set with nowhere to go, a set gone after a refusal, a set with no key, a concept the read leaves out; null with no read or a refused node', () => {
  const moveControls = fn(lib('CL45'), 'moveControls', 'CL45', ADR10);
  const want = {
    'tk-dog': [{ from: SET('tk-dogs', 'dogs'), to: DOG_TO }, { from: SET('tk-show', 'show dogs'), to: [TO('tk-dogs', 'dogs', true), TO('tk-working', 'working dogs')] }],
    'tk-pet': [{ from: SET('tk-pets', 'pets'), to: [TO('tk-lap', 'lap pets')] }],
    'tk-word': [],
    'tk-toy': [],
  };
  const got = moveControls(ROVER_CONCEPTS, ROVER_MOVES, new Set());
  assert(same(got, want), `CL45 (${ADR10} Decision 2): firmware breeds is refused, kennel has nowhere to go, the unkeyed set has no key, word's line is no concept the read weighs; got ${show(got)}`);
  const gone = moveControls(ROVER_CONCEPTS, ROVER_MOVES, new Set(['tk-dog:tk-show']));
  assert(same(gone['tk-dog'], [want['tk-dog'][0]]) && same(gone['tk-pet'], want['tk-pet']), `a set gone after a refusal ("concept:from") has no control, in that concept alone; got ${show(gone)}`);
  const asList = moveControls(ROVER_CONCEPTS, ROVER_MOVES, ['tk-pet:tk-pets']);
  assert(same(asList['tk-pet'], []), `gone may be a list too; got ${show(asList)}`);
  for (const [what, answer] of [['no read', null], ['a refused node', { node: 'tk-rover', refused: 'made-elsewhere', concepts: [] }], ['an answer with no concepts', { node: 'tk-rover', refused: null }]]) {
    assert(moveControls(ROVER_CONCEPTS, answer, new Set()) === null, `${what}: null, no control at all; got ${show(moveControls(ROVER_CONCEPTS, answer, new Set()))}`);
  }
});

test('CL46: moveOutcome reads move-element\'s answers: moved with its change, same for already-moved, gate, held with its concepts, unreached, refused with its code and input; never the operation\'s words', () => {
  const moveOutcome = fn(lib('CL46'), 'moveOutcome', 'CL46', ADR10);
  const { answerOf } = lib('CL46');
  const done = (data) => answerOf(200, { success: true, data });
  const C = { id: 'tk-change-1' };
  const cases = [
    [done({ outcome: 'moved', node: {}, from: 'tk-show', to: 'tk-dogs', concept: 'tk-dog', change: { ...C, at: 'x', note: SECRET10 } }), { kind: 'moved', change: C }],
    [done({ outcome: 'moved', change: null }), { kind: 'moved', change: null }],
    [done({ outcome: 'already-moved', change: null }), { kind: 'same' }],
    [answerOf(401, { success: false, code: 'sign-in-required' }), { kind: 'gate', status: 401 }],
    [answerOf(403, { success: false, code: 'not-allowed' }), { kind: 'gate', status: 403 }],
    [answerOf(409, { success: false, code: 'protected-concept', concepts: ['tk-dog'], error: SECRET10 }), { kind: 'held', concepts: ['tk-dog'] }],
    [answerOf(500, { success: false, error: SECRET10 }), { kind: 'unreached' }],
    [answerOf(0, null, 'Failed to fetch'), { kind: 'unreached' }],
    [answerOf(409, { success: false, code: 'firmware-membership', input: 'node', error: SECRET10 }), { kind: 'refused', code: 'firmware-membership', input: 'node' }],
    [answerOf(409, { success: false, code: 'author-claim', input: 'node', error: SECRET10 }), { kind: 'refused', code: 'author-claim', input: 'node' }],
    [answerOf(409, { success: false, code: 'not-in-from', error: SECRET10 }), { kind: 'refused', code: 'not-in-from' }],
    [done({ outcome: 'something-new' }), { kind: 'refused', code: null }],
  ];
  const wrong = [];
  for (const [a, w] of cases) {
    const got = moveOutcome(a);
    if (!same(got, w)) wrong.push(`${show(a).slice(0, 120)} → ${show(got)}, want ${show(w)}`);
    if (show(got).includes(SECRET10)) wrong.push(`${show(got)} carries the operation's words`);
  }
  assert(moveOutcome(null).kind === 'unreached', 'no answer at all is unreached');
  assert(wrong.length === 0, `CL46 (${ADR10} Decision 5): ${wrong.join('; ')}`);
});

test('CL47: moveSentence: CH334 (in CH135\'s place, firmware-safety-switch #3) for firmware-membership, CH136 for author-claim with the author cut to 8 and "…", filled; null for any other outcome, which ChangeFailure words', () => {
  const moveSentence = fn(lib('CL47'), 'moveSentence', 'CL47', ADR10);
  const { WORDS } = wordsModule();
  const fills = { name: 'Rover', set: 'show dogs', author: '9a410c3d'.padEnd(64, '7') };
  const wrong = [];
  const fw = moveSentence({ kind: 'refused', code: 'firmware-membership' }, fills, WORDS);
  if (fw !== fill(ONE('CH334'), fills)) wrong.push(`firmware-membership → ${show(fw)}, want CH334 (${ADR_FS3} § 5)`);
  const claim = moveSentence({ kind: 'refused', code: 'author-claim' }, fills, WORDS);
  if (claim !== fill(ONE('CH136'), { ...fills, author: '9a410c3d…' })) wrong.push(`author-claim → ${show(claim)}`);
  for (const o of [{ kind: 'refused', code: 'not-in-from' }, { kind: 'refused', code: null }, { kind: 'held', concepts: ['tk-dog'] }, { kind: 'unreached' }]) {
    const got = moveSentence(o, fills, WORDS);
    if (got !== null) wrong.push(`${show(o)} → ${show(got)}, want null`);
  }
  assert(wrong.length === 0, `CL47 (${ADR10} Decision 6): ${wrong.join('; ')}`);
});

test('CW9: WORDS holds CH11 and CH127 to CH136 (with CH334 in CH135\'s place) equal to the words file, and no CH135, which is retired', () => {
  const { WORDS } = wordsModule();
  // firmware-safety-switch #3: CH135 retires, and CH334 stands in its place (ADR firmware-safety-switch/0003 § 7).
  const ids = ['CH11', ...Array.from({ length: 10 }, (_, i) => `CH${127 + i}`).map((id) => (id === 'CH135' ? 'CH334' : id))];
  const wrong = [];
  for (const id of ids) {
    const w = words(id);
    const want = w.length === 1 ? w[0] : w;
    if (!(id in WORDS)) { wrong.push(`WORDS has no ${id}`); continue; }
    if (!same(WORDS[id], want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)} (words file line ${wordsRows().get(id).line})`);
  }
  if ('CH135' in WORDS) wrong.push(`WORDS holds CH135, which is retired (${ADR_FS3} § 7)`);
  assert(wrong.length === 0, `CW9 (${ADR10} Decision 7): ${wrong.join('; ')}`);
});

test('CL48: deleteOutcome, conceptDeleteOutcome and setOutcome keep a firmware lock\'s lock ({ code, sentOff }) on the refusal they give; a refusal with no lock gives none', () => {
  const m = lib('CL48');
  const wrong = [];
  for (const [name, code] of [['deleteOutcome', 'firmware-node'], ['conceptDeleteOutcome', 'firmware-concept'], ['setOutcome', 'firmware-node']]) {
    const f = fn(m, name, 'CL48', ADR_FS3);
    for (const sentOff of [true, false]) {
      const lock = { code, sentOff };
      const o = f({ kind: 'refused', code, lock });
      if (!o || o.kind !== 'refused' || o.code !== code || show(o.lock) !== show(lock)) wrong.push(`${name}: a refusal with lock ${show(lock)} gives { kind: 'refused', code, lock } with that lock; got ${show(o)}`);
    }
    const none = f({ kind: 'refused', code: 'not-own-node' });
    if (!none || none.kind !== 'refused' || none.code !== 'not-own-node' || 'lock' in none) wrong.push(`${name}: a refusal with no lock gives none, as before; got ${show(none)}`);
  }
  assert(wrong.length === 0, `CL48 (${ADR_FS3} § 5: the confirm card's panel reads useChange's lock): ${wrong.join('; ')}`);
});

// ── Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decisions 5, 8 and 9) ──

const ADR_ATOMS = 'ADR node-reduction-verdict/0002';
const ATOMS_WORDS = {
  CH360: 'Create its Atoms…',
  CH361: 'Create the Atoms of {name}?',
  CH362: ['Atoms to make: {n}', 'Value nodes to make: {n}', 'Values that already have a node: {n}'],
  CH363: "{name} stays as it is. Its Atoms can't be taken out again yet, and a node with Atoms can't be deleted.",
  CH364: 'Create its Atoms',
  CH365: '{name} has its Atoms.',
  CH366: 'The Atoms of {name} are not created',
  CH367: "This instance isn't ready for Atoms. It is missing: {missing}.",
  CH368: "{name} can't be reduced now. Check again to see why.",
  CH369: "{name} has Atoms. A node with Atoms can't be deleted yet.",
};
/** A reason has-atoms as the four deletes' dry runs give it (the plan, "Names this plan fixes"). */
const atomsReason = (...names) => ({ code: 'has-atoms', kind: 'atoms', count: names.length, nodes: names.map((name, i) => ({ tapestryKey: `tk-atoms-${i}`, name })), message: SECRET8, clearedByWithLinks: false });

test('CW13: WORDS and the words file hold CH360 to CH369 exactly as ADR node-reduction-verdict/0002 Decision 9 gives them: a single string as a string, CH362 as a list', () => {
  const { WORDS } = wordsModule();
  const wrong = [];
  for (const [id, want] of Object.entries(ATOMS_WORDS)) {
    let row;
    try { row = words(id); } catch (err) { row = null; }
    if (!same(row, [].concat(want))) wrong.push(`the words file's ${id} is ${show(row)}, want ${show(want)}`);
    if (!same(WORDS[id], want)) wrong.push(`WORDS.${id} is ${show(WORDS[id])}, want ${show(want)}`);
  }
  assert(wrong.length === 0, `CW13 (${ADR_ATOMS} Decision 9): ${wrong.join('; ')}`);
});

test('CL49: answerOf keeps a refusal\'s `missing`, a list kept to its texts, as not-ready gives it; a refusal without one has none, and no other kind of answer carries it', () => {
  const answerOf = fn(lib('CL49'), 'answerOf', 'CL49', ADR_ATOMS);
  const wrong = [];
  const missing = ['the concept "atom"', 'the relationship type "has tapestry value"'];
  const a = answerOf(409, { success: false, error: SECRET8, code: 'not-ready', missing: [missing[0], 3, null, missing[1]] }, null);
  if (!a || a.kind !== 'refused' || a.code !== 'not-ready' || !same(a.missing, missing)) wrong.push(`not-ready keeps ${show(missing)}; got ${show(a)}`);
  for (const bad of [undefined, 'x', {}, []]) {
    const b = answerOf(409, { success: false, error: SECRET8, code: 'not-ready', ...(bad === undefined ? {} : { missing: bad }) }, null);
    if (!b || b.code !== 'not-ready' || (b.missing !== undefined && !same(b.missing, []))) wrong.push(`missing ${show(bad)}: none kept; got ${show(b)}`);
  }
  const done = answerOf(200, { success: true, data: { outcome: 'created' }, missing }, null);
  if (!done || done.kind !== 'done' || 'missing' in done) wrong.push(`a done answer carries none; got ${show(done)}`);
  if (show(a).includes(SECRET8)) wrong.push('it carries the operation\'s words');
  assert(wrong.length === 0, `CL49 (${ADR_ATOMS} Implementation notes, "missing kept from a refusal"): ${wrong.join('; ')}`);
});

test('CL50: a delete blocked by Atoms reads CH369: setBlockedLines with the set\'s name, ahead of every other line; conceptBlockedRows with the name of the node that has them, no control and no code; propertyFailure with the property the refusal names, else the one asked for', () => {
  const m = lib('CL50');
  const { WORDS } = wordsModule();
  const wrong = [];
  const said = (name) => fill(ATOMS_WORDS.CH369, { name });
  const link = { code: 'still-linked', kind: 'links', count: 2, nodes: [], message: SECRET8, clearedByWithLinks: true };
  const lines = fn(m, 'setBlockedLines', 'CL50', ADR_ATOMS)([link, atomsReason('working dogs')], 'working dogs', WORDS);
  const wantLines = [said('working dogs'), fill(words('CH125')[1], { name: 'working dogs', count: 2 })];
  if (!same(lines, wantLines)) wrong.push(`setBlockedLines gives ${show(wantLines)}; got ${show(lines)}`);
  for (const [names, first] of [[['superset for the concept of cats'], 'superset for the concept of cats'], [['cat', 'whiskers'], 'cat']]) {
    const [row] = fn(m, 'conceptBlockedRows', 'CL50', ADR_ATOMS)([atomsReason(...names)], 'cat', WORDS);
    const sentence = row && Object.entries({ first, ...row.values }).reduce((t, [k, v]) => t.split(`{${k}}`).join(v), String(row.template)).split('**').join('');
    if (sentence !== said(first) || row.control || row.code) wrong.push(`conceptBlockedRows, ${show(names)}: "${said(first)}", with no control and no code; got ${show(row)}`);
  }
  const failure = fn(m, 'propertyFailure', 'CL50', ADR_ATOMS);
  const ctx = { property: 'breed', concept: 'dog' };
  for (const [node, name] of [[{ tapestryKey: 'tk-colour', name: 'colour', author: null }, 'colour'], [undefined, 'breed']]) {
    const f = failure({ kind: 'refused', code: 'has-atoms', ...(node ? { node } : {}) }, 'delete', ctx, WORDS);
    if (f.sentence !== said(name) || f.title !== fill(words('CH50')[0], { name: 'breed' }) || f.tryAgain || f.details) wrong.push(`propertyFailure, ${node ? 'colour inside it' : 'no node named'}: "${said(name)}" under CH50's title; got ${show(f)}`);
  }
  assert(wrong.length === 0, `CL50 (${ADR_ATOMS} Decisions 5 and 9, CH369): ${wrong.join('; ')}`);
});

test('CL51: sectionEdit gives the installed-firmware record its own reason (never CH337) with no edit control in safety on and off, and leaves other firmware nodes unchanged', () => {
  const m = lib('CL51');
  const sectionEdit = fn(m, 'sectionEdit', 'CL51', 'ADR firmware-safety-switch/0005');
  const { WORDS } = wordsModule();
  const RECORD_WHY = 'This node is the record of the firmware installed here. It changes only when firmware is installed.';
  const flatText = (x) => (Array.isArray(x) ? x.map((p) => (p && typeof p === 'object' ? p.text : String(p))).join('') : String(x || ''));
  const base = {
    node: { tapestryKey: 'tk-rec', name: 'installed firmware', address: '39999:aa:plain', author: 'aa'.repeat(32), own: true },
    concept: { tapestryKey: 'tk-dog', name: 'dog', key: 'dog' },
    keptIn: 'beside', whose: 'firmware', section: null,
  };
  for (const [label, ans, locked] of [
    ['safety on (fields firmware-node, installedRecord true)', { ...base, installedRecord: true, fields: 'firmware-node', rename: 'firmware-node' }, true],
    ['safety off (fields firmware-record, installedRecord true)', { ...base, installedRecord: true, fields: 'firmware-record', rename: 'firmware-record' }, false],
    ['safety off (fields firmware-record alone)', { ...base, fields: 'firmware-record', rename: 'firmware-record' }, false],
  ]) {
    const got = sectionEdit(ans, WORDS, locked);
    assert(got && got.control === false && flatText(got.why) === RECORD_WHY,
      `CL51 (${label}): want control=false and why=${show(RECORD_WHY)}; got ${show(got)}`);
  }
  const otherFw = sectionEdit({ ...base, node: { ...base.node, name: 'Rover' }, installedRecord: false, fields: 'firmware-node', rename: 'firmware-node' }, WORDS, true);
  assert(otherFw && otherFw.control === false && flatText(otherFw.why) !== RECORD_WHY && /firmware safety/i.test(flatText(otherFw.why)),
    `CL51 (other firmware node): must keep CH337; got ${show(otherFw)}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #4: the rules every change shares${NL}`);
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
