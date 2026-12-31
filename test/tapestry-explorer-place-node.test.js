'use strict';
/**
 * tapestry-explorer-change #19: place a word in a concept, and take it out, on the word's page, rendered in Node from the
 * outside. The card "Concepts {name} is an element of" (X134): "Add {name} to a concept" (CH5) at its head and on the
 * last concept's line, "Remove {name} from {concept}" (CH6) on each other line, the last concept's sentence (CH241), the
 * add card (CH220 to CH234, CH143, CH72, CH73), the take-out (CH236 to CH240) and its panels (CH48, CH336, CH243, CH244), the
 * shared refusals (CH43, CH47, CH52 to CH54, X33), and the looks pinned to the drawing PlaceInConcept.dc.html.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/19-place-a-node.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0019-place-a-node.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/19-place-a-node.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-delete-node.test.js's (the stand-in router that keeps a navigation's
 * state, the design system's Button and Card, the window, the tree readers, the recorded focus and the stand-in for
 * ExplorerPage with its toast), copied as each page suite copies it. fetch answers, by kind:
 *   - 'word'         GET  list-validation-nodes   the word's head: node, its concepts (word aside), place
 *   - 'nodeConcepts' GET  list-node-concepts      the card's read: concepts by name with key and sets, takesMemberships
 *   - 'fields'       GET  list-node-fields        no fields
 *   - 'nonWord', 'advanced', 'part'               as the delete suite serves them
 *   - 'dry'          POST delete-node, dryRun     would-delete for an own word, so "Delete {name}…" shows
 *   - 'chooser'      GET  list-concepts           every concept, with takes when asked
 *   - 'sets'         GET  list-sets               a concept's superset and sets, by tapestryKey as list-sets orders them
 *   - 'describe'     GET  describe-concept        cat's JSON Schema: coat (text) and indoor (yes or no), both required
 *   - 'add'          POST add-to-concept          added, or already-element; the fake records the membership
 *   - 'remove'       POST remove-from-concept     removed, with a section-removed for the concept, or already-removed
 *   - 'moves'        GET  list-element-moves      no set to leave (move-an-element's read, story 10); PL21 serves
 *                                                 movesOf: from house cats, cat's other sets
 *   - 'move'         POST move-element            moved, as the fake then holds Rover (PL21 alone)
 *   - 'section'      GET  describe-section        what the operation answers for the fake: yes with the section the fake
 *                                                 holds, no-section, reserved-key, not-its-concept or made-elsewhere
 *                                                 (edit-a-word's read, story 20)
 *   - 'edits'        GET  lifecycle/firmware-edits   nothing listed (story firmware-safety-switch #4): a word's page asks it
 *                                                 for the owner on any word of its own, so the fake answers it empty
 *
 * Rover is one of the instance's own words, an element of dog (its section holds breed), and in some tests of cat too,
 * directly in house cats (its section holds coat). Rex is another author's word in dog. Fido is a graph rule's element
 * (the operations refuse it: takesMemberships false), and dog's superset a superset. The concepts that take elements are
 * breed, cat, dog, farm and pet; word and set take none.
 *
 *   PL1  the owner and an admin: CH5 at the right end of the card's head; CH6 on each line, at its right end, after its
 *        text, named in full; no CH241; nothing sent
 *   PL2  no control for a reader who may not write, a reader with no role, a node the operations refuse, or a superset;
 *        no list-concepts read and nothing sent; the card itself is drawn
 *   PL3  the last concept: no CH6; CH241 under the line's text, dog bold, "word"; CH5 then CH14; no red; nothing sent;
 *        another author's word: CH5 alone; a word line beside it: no control, and dog still the last
 *   PL4  the add card: under the head and above the lines; CH220; CH222 over CH223, focused; the filled button disabled
 *        in CH229's second form; Cancel; the opener open; one list-concepts read, takes and everyone; another author's
 *        word adds CH221
 *   PL5  the concept chooser: breed, cat, farm and pet, each with its key cut to 8 in mono; CH30's filter; CH224; CH226
 *        when nothing matches; X85 over still bars while it reads; X43 with Try again, which reads again; CH225 and Cancel
 *        alone when nothing is left
 *   PL6  choosing: the button reads the concept; CH227 over the superset; list-sets for it; CH228; CH229 enabled; the
 *        set chooser lists the superset first with "superset", then by name, under CH143; a set chosen changes CH228;
 *        another concept resets the set; while list-sets reads, the filled button is enabled
 *   PL7  Cancel and the opener again close the card at once, send nothing, and return focus to the opener
 *   PL8  adding: one POST { node, concept } (set only when not the superset; no fields, no tolerate); CH230; every
 *        control of the card disabled, the head's CH5 and the lines' controls aria-disabled, presses ignored
 *   PL9  added: the card closes; both reads again, the page drawn while they read; cat's line with its set, both lines
 *        CH6; the kind line K6; the toast CH72, See the change, Close named CH64, no Open, the tick; focus on the opener
 *   PL10 added from CH241's CH5: that control opened it; once dog is no longer the last, focus goes to the card's title
 *   PL11 already-element: the card closes, reads again; CH235 with Close alone, named CH240; no tick; focus on the opener
 *   PL12 fields: describe-concept for cat; CH43 and CH73 in the card; CH231 over cat's fields, each problem under its
 *        input (aria-invalid, aria-describedby); focus on the first; concept and set stay; no "Add anyway"; the next add
 *        sends the fields typed; another concept clears them
 *   PL13 the add's other refusals: name-in-use with holder (CH232, CH233 with the key in mono, CH234 to the holder;
 *        focus on the panel's title), without holder (CH54, CH53); held (CH47); unreached (CH52, Try again sends the
 *        same add); any other code (CH54, CH53 opening the code alone); a 401 to the gate; the choices stay; no page shows
 *        the operation's words
 *   PL14 taking out: nothing asked; one POST { node, concept }; CH236, aria-disabled and focusable; the card's other
 *        controls aria-disabled, presses ignored
 *   PL15 removed: cat's line goes; dog shows CH241; K5; the toast CH237 then CH238 with the field in mono, See the
 *        change, Close, the tick; CH237 alone when no field went; CH238's many form; focus on the card's title
 *   PL16 already-removed: reads again; CH239 with Close alone, named CH240; no tick; focus on the card's title
 *   PL17 firmware-membership and author-claim: the panel under the lines and above the word types, CH48's title, CH336
 *        followed by CH330 (no CH340) or CH243; no way on; that line's CH6 goes for the visit, through a re-read; focus
 *        on the panel's title; Rover stays in cat
 *   PL18 other-concept (CH244, its CH6 sends the other take-out), last-concept (CH48, CH5 and CH14, the card reads
 *        again), held (CH47), unreached (CH52, Try again sends the same take-out), any other code (CH54, CH53); each
 *        keeps the line's CH6; the panel goes when the next change starts
 *   PL19 a move in two steps: dog alone, then cat added from CH241's CH5, then dog taken out: cat alone, with CH241
 *   PL20 the files: explorer.css carries PlaceInConcept.dc.html's rules (lines cited) as .explorer-place-*, its narrow
 *        block under max-width: 1023px with the .explorer-place-text fix, tokens alone and no motion; Chooser.jsx exports
 *        ChooserCard; PickButton.jsx and ConceptFieldInputs.jsx exist; ChangeFailure takes sentence and ways; Toast takes
 *        tick and ChangeForm className [story 15]
 *
 * Review 2 (engineering-team/reviews/tapestry-explorer-change/19-place-a-node.md, Blocking 1 and R2.1) adds:
 *   PL21 one busy state across add, take-out and move: while a move goes the add card's concept button, set button,
 *        filled button and Cancel are off and its filled button sends no add; the add refusal's Try again is
 *        aria-disabled and sends nothing; the take-out panel's Try again is aria-disabled and sends nothing; and while
 *        a take-out or an add goes the move panel's Try again is aria-disabled and sends no move
 *
 * Story firmware-safety-switch #3 (ADR firmware-safety-switch/0003; plan
 * engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.test-plan.md) re-aims PL17 and
 * adds one case. The harness gains `safety`: a case that passes it renders the outlet inside
 * FirmwareSafetyContext.Provider with { ...DEFAULT_SAFETY, ...safety }, loading FirmwareSafetyContext.jsx only then, and
 * setSafety(p, values) renders it again with those values on top. A case with no safety value runs as before, under the
 * context's default (locked). "Followed by" is the plan's: after a lock sentence, in LockLine's root
 * (.explorer-lock-line), CH340 only where a case says so, then CH330 as a button for the owner, or CH331 as text for an
 * admin.
 *   PL17 (re-aimed) firmware-membership reads CH336 in the retired sentence's place, followed by CH330, with no CH340
 *        (the take-out went while the page read safety on)
 *   PS1  a change of firmware safety (version 1) drops the firmware-membership refusal, so cat's line shows CH6 again;
 *        an author-claim refusal stays for the visit, through the page's quiet re-read
 *
 * Story 15 (ADR tapestry-explorer-change/0015, merging to staging first) brings Toast's tick, ChangeForm's className,
 * Refusal's holder and answerOf's holder: PL11's and PL16's "no tick", PL13's holder panel and PL20's last two checks
 * depend on it, and pass once it lands (or once this branch makes the same edits, ADR 0019 Decision 15).
 *
 * EXPECTED at Test Design: PL1, PL3 to PL19 fail at the first missing control ("Add Rover to a concept" is not in the
 * card's head, or the last concept's sentence is not on the page); PL2 passes where it asks that nothing shows, as no
 * control shows today, and stands to catch a control shown to the wrong reader; PL20 at the first missing CSS rule.
 *
 * EXPECTED NOW (pre-implementation, story firmware-safety-switch #3): PL17 and PS1 fail at "FirmwareSafetyContext.jsx
 * does not exist", since each passes a safety value. Once it exists, PL17 fails at the firmware-membership panel, which
 * still reads the retired sentence, with no lock line; PS1 fails because cat's CH6 stays gone after the version change,
 * and the page does not read itself again. PL1 to PL16 and PL18 to PL21 pass: they pass no safety value.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const { headingWords } = require('./helpers/sortHeading');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const TOAST_CONTEXT = path.join(EXPLORER, 'ToastContext.jsx');
const CSS = path.join(EXPLORER, 'explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const DRAWING = path.join(ROOT, 'product-team/guides/tapestry-explorer-wireframes-phase2/PlaceInConcept.dc.html');
const ADR = 'ADR tapestry-explorer-change/0019';
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const ADR_SAFETY = 'ADR firmware-safety-switch/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const EDITS_PATH = '/api/tapestry/lifecycle/firmware-edits';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const OTHER = '9a'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const nodePath = (k) => `/explorer/node/${k}`;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];

// The operation's own words: no page may show them (design guide, "A refusal").
const SECRET = 'Rover per design D9: run graph remove-from-concept with the change log';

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
    CH5: one('CH5'), CH6: one('CH6'), CH14: one('CH14'), CH27: one('CH27'), CH30: one('CH30'), CH34: one('CH34'), CH43: one('CH43'),
    CH47: one('CH47'), CH48: words('CH48').slice(0, 2), CH52: one('CH52'), CH53: words('CH53'), CH54: one('CH54'), CH64: words('CH64'),
    CH72: one('CH72'), CH73: words('CH73'), CH143: one('CH143'),
    // firmware-safety-switch #3: the take-out's lock sentence and what follows a lock sentence.
    CH330: one('CH330'), CH331: one('CH331'), CH336: one('CH336'), CH340: one('CH340'),
    X33: words('X33'), X43: one('X43'), X85: words('X85'), X134: one('X134'), X183: words('X183'),
    K5: words('K5', 'Kind line')[0], K6: words('K6', 'Kind line')[0],
  };
  // CH242 retired with firmware-safety-switch #3 and holds no string; CH336 stands in its place (ADR firmware-safety-switch/0003 Amendment 1).
  for (let n = 220; n <= 244; n++) if (n !== 242) wCache[`CH${n}`] = n === 229 || n === 238 ? words(`CH${n}`) : one(`CH${n}`);
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('').split('`').join('');
const cut8 = (s) => `${s.slice(0, 8)}…`;
const R = (s, o = {}) => fill(s, { name: 'Rover', ...o });

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const nodeOf = (k, name, o = {}) => ({ tapestryKey: k, name, address: `39999:${o.author || AUTHOR}:${k}`, author: o.author || AUTHOR, own: o.own !== false });
const setRef = (k, name) => ({ tapestryKey: k, name });
function conceptOf(slug, name, o = {}) {
  const k = `tk-${slug}`;
  const plural = o.plural || `${name}s`;
  return { tapestryKey: k, name, key: o.key || name, plural, takes: o.takes !== false, superset: setRef(`${k}-superset`, `superset for the concept of ${plural}`), sets: o.sets || [] };
}
const HOUSE = setRef('tk-house-cats', 'house cats');
const BARN = setRef('tk-barn-cats', 'barn cats');

function makeGraph() {
  const concepts = new Map();
  for (const c of [
    conceptOf('breed', 'breed'), conceptOf('cat', 'cat', { sets: [HOUSE, BARN] }), conceptOf('dog', 'dog'), conceptOf('farm', 'farm'),
    conceptOf('pet', 'pet'), conceptOf('word', 'word', { takes: false }), conceptOf('set-concept', 'set', { key: 'set', takes: false }),
  ]) concepts.set(c.tapestryKey, c);
  const wordsMap = new Map();
  const add = (k, name, o = {}) => {
    const wd = {
      key: k, name, node: nodeOf(k, name, o), takes: o.takes !== false,
      place: o.place === undefined ? { as: 'element', concept: { tapestryKey: 'tk-dog', name: 'dog' } } : o.place,
      in: (o.in || ['tk-dog']).slice(), sets: new Map(Object.entries(o.sets || {})), sections: { ...(o.sections || {}) },
    };
    wordsMap.set(k, wd);
    return wd;
  };
  add('tk-rover', 'Rover', { sections: { 'tk-dog': { name: 'Rover', slug: 'rover', breed: 'golden' } } });
  add('tk-rex', 'Rex', { author: OTHER, own: false });
  add('tk-fido', 'Fido', { takes: false });
  add('tk-dog-superset', 'superset for the concept of dogs', { takes: false, place: { as: 'superset', concept: { tapestryKey: 'tk-dog', name: 'dog' } } });
  return { concepts, words: wordsMap, changes: 0 };
}
/** Rover in dog and in cat, directly in house cats, its cat section holding coat. */
function twoGraph() {
  const G = makeGraph();
  const r = G.words.get('tk-rover');
  r.in = ['tk-dog', 'tk-cat'];
  r.sets.set('tk-cat', [HOUSE]);
  r.sections['tk-cat'] = { name: 'Rover', slug: 'rover', coat: 'tabby' };
  return G;
}
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph remove-from-concept failed: ${SECRET}`, code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in as the owner or an admin to do this.', code: 'sign-in-required' } };
const THROW = { __throw: 'Failed to fetch' };
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const setsOf = (G, wd, c) => wd.sets.get(c.tapestryKey) || [c.superset];
const conceptRow = (c, takes) => ({ ...nodeOf(c.tapestryKey, c.name), address: `39998:${AUTHOR}:${c.key}`, description: null, names: { singular: c.name, plural: c.plural }, hasSuperset: true, ...(takes ? { takes: c.takes } : {}) });
const setRow = (s, superset) => ({ ...nodeOf(s.tapestryKey, s.name), superset, inside: [], elements: 0 });
const prop = (name, type, o = {}) => ({ property: `tk-p-${name}`, name, path: [name], type, required: !!o.required, description: null, marked: null, enumerates: null });
const CAT_SCHEMA = {
  type: 'object', required: ['cat'],
  properties: { cat: { type: 'object', required: ['name', 'slug', 'coat', 'indoor'], properties: { name: { type: 'string' }, slug: { type: 'string' }, coat: { type: 'string' }, indoor: { type: 'boolean' } } } },
};
const CAT_PROPS = [prop('name', 'string', { required: true }), prop('slug', 'string', { required: true }), prop('coat', 'string', { required: true }), prop('indoor', 'boolean', { required: true })];
const problem = (keyword, field, params) => ({ concept: 'tk-cat', path: field, message: SECRET, field, keyword, schemaPath: `#/properties/${field.split('.').join('/properties/')}/${keyword}`, params });
const CAT_FIELDS = refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: [problem('required', 'cat.coat', { missingProperty: 'coat' }), problem('required', 'cat.indoor', { missingProperty: 'indoor' })] });

function changeOf(G, operation, changes) {
  G.changes += 1;
  return { id: `tk-change-${G.changes}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation, changes };
}
function addAnswer(G, call) {
  const b = call.body || {};
  const wd = G.words.get(b.node);
  const c = G.concepts.get(b.concept);
  if (!wd || !c) return refused(404, 'unknown-node');
  const base = { node: b.node, concept: b.concept, set: b.set || null, kept: 'json-tag', concepts: [], tolerated: [], differs: [], copies: [], skipped: [], letterOutOfDate: false, cacheOutOfDate: false };
  if (wd.in.includes(b.concept)) return ok({ outcome: 'already-element', ...base, change: null });
  wd.in.push(b.concept);
  if (b.set) wd.sets.set(b.concept, [c.sets.find((s) => s.tapestryKey === b.set) || setRef(b.set, b.set)]);
  wd.sections[b.concept] = { name: wd.name, slug: wd.name.toLowerCase(), ...(b.fields || {}) };
  return ok({ outcome: 'added', ...base, change: changeOf(G, 'graph add-to-concept', [{ change: 'membership-added', node: b.node, concept: b.concept }]) });
}
function removeAnswer(G, call) {
  const b = call.body || {};
  const wd = G.words.get(b.node);
  const c = G.concepts.get(b.concept);
  if (!wd || !c) return refused(404, 'unknown-node');
  const base = { node: b.node, concept: b.concept, set: null, kept: 'json-tag' };
  if (!wd.in.includes(b.concept)) return ok({ outcome: 'already-removed', ...base, left: [], change: null });
  wd.in = wd.in.filter((x) => x !== b.concept);
  wd.sets.delete(b.concept);
  const was = wd.sections[b.concept] || { name: wd.name, slug: wd.name.toLowerCase() };
  delete wd.sections[b.concept];
  return ok({
    outcome: 'removed', ...base, left: [{ concept: b.concept, key: c.key }],
    change: changeOf(G, 'graph remove-from-concept', [
      { change: 'membership-removed', type: 'HAS_ELEMENT', from: c.superset.tapestryKey, to: b.node, node: b.node, concept: b.concept },
      { change: 'section-removed', node: b.node, concept: b.concept, field: c.key, was, now: null },
    ]),
  });
}

// graph describe-section, which an owner's word page reads since edit-a-word (tapestry-explorer-change #20, ADR
// tapestry-explorer-change/0020 Decisions 3 and 4), answered in describe-section.js's order for the fake's graph: a
// node the operations refuse (Fido, the superset: takesMemberships false) is made-elsewhere; another author's word is
// kept beside, so a new name is not-own-node; the word concept's key is reserved; a concept the word is not in is
// not-its-concept; then the section the fake holds for the concept (the json tag's, which add-to-concept and
// remove-from-concept keep as 'json-tag') is yes, else no-section. list-node-fields above reads the store, which the
// fake leaves missing, so the two may differ as they may on an instance.
function sectionAnswer(G, node, concept) {
  const wd = G.words.get(node);
  if (!wd) return refused(404, 'unknown-node', { input: 'node' });
  const c = G.concepts.get(concept);
  if (!c) return refused(404, 'unknown-concept', { input: 'concept' });
  const beside = !wd.node.own;
  const answer = (fields, rename, section = null) => ok({
    node: { tapestryKey: wd.key, name: wd.name, address: wd.node.address, author: wd.node.author, own: wd.node.own },
    concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key }, keptIn: beside ? 'beside' : 'json-tag', whose: beside ? 'author' : 'own',
    fields, rename, section: fields === 'yes' ? section : null, firmwareEnumerated: [],
  });
  if (!wd.takes) return answer('made-elsewhere', 'made-elsewhere');
  const rename = beside ? 'not-own-node' : 'yes';
  if (c.key === 'word') return answer('reserved-key', beside ? rename : 'reserved-key');
  if (!wd.in.includes(c.tapestryKey)) return answer('not-its-concept', beside ? rename : 'not-its-concept');
  const section = wd.sections[c.tapestryKey];
  return section ? answer('yes', rename, { ...section }) : answer('no-section', rename);
}

// graph move-element, for PL21: moved, the fake then holding the word directly in the set it went to.
function moveAnswer(G, call) {
  const b = call.body || {};
  const wd = G.words.get(b.node);
  const c = [...G.concepts.values()].find((x) => [x.superset, ...x.sets].some((t) => t.tapestryKey === b.to));
  if (!wd || !c) return refused(404, 'unknown-node', { input: 'to' });
  wd.sets.set(c.tapestryKey, [[c.superset, ...c.sets].find((t) => t.tapestryKey === b.to)]);
  return ok({ outcome: 'moved', node: wd.node, from: b.from, to: b.to, concept: c.tapestryKey, kept: 'json-tag', concepts: [], letters: [], letterOutOfDate: false, cacheOutOfDate: false, change: changeOf(G, 'graph move-element', []) });
}
// graph list-element-moves with a set to leave, for PL21: each set that holds the word directly may go to each other set
// of its concept, so in twoGraph Rover may leave house cats (for cat's superset or barn cats), and dog has none.
const movesOf = (G) => (call) => {
  const wd = G.words.get(call.query.get('node'));
  if (!wd) return refused(404, 'unknown-node', { input: 'node' });
  return ok({
    node: wd.key, refused: null,
    concepts: wd.in.map((k) => G.concepts.get(k)).filter((c) => c.takes).map((c) => ({
      concept: c.tapestryKey, superset: c.superset.tapestryKey,
      moves: setsOf(G, wd, c).map((from) => ({
        from: from.tapestryKey, refused: null, author: null,
        to: [c.superset, ...c.sets].filter((t) => t.tapestryKey !== from.tapestryKey).map((t) => ({ tapestryKey: t.tapestryKey, name: t.name, superset: t === c.superset })),
      })),
    })),
  });
};

function defaultAnswer(G, call) {
  const q = call.query;
  if (call.kind === 'edits') return ok({ count: 0, nodes: 0, relationships: 0, first: [], more: 0, wouldAdd: 0 });
  if (['word', 'nodeConcepts', 'fields', 'nonWord', 'advanced'].includes(call.kind)) {
    const k = q.get('node');
    const wd = G.words.get(k);
    if (!wd) return refused(404, 'unknown-node');
    const cs = wd.in.map((x) => G.concepts.get(x));
    if (call.kind === 'word') return ok({ node: wd.node, pov: POV, concepts: cs.filter((c) => c.key !== 'word').map((c) => ({ tapestryKey: c.tapestryKey, name: c.name })), validationNodes: [], place: wd.place, relationshipRecord: false, tapestry: false });
    if (call.kind === 'nodeConcepts') return ok({ node: k, pov: POV, concepts: cs.slice().sort(byName).map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key, sets: setsOf(G, wd, c) })), wordTypes: null, takesMemberships: wd.takes });
    if (call.kind === 'fields') return ok({ node: k, pov: POV, header: false, json: 'missing', concepts: cs.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name, key: c.key })), sections: {}, schemas: [] });
    if (call.kind === 'nonWord') return ok({ node: wd.node, kind: 'word', workedOutName: null, pov: POV });
    return R500;
  }
  if (call.kind === 'dry') {
    const wd = G.words.get(call.body && call.body.node);
    if (!wd || !wd.node.own) return refused(403, 'not-own-node', { input: 'node' });
    return ok({ outcome: 'would-delete', node: { ...wd.node, hasLetter: false }, concepts: [], relationships: [], tags: 0, letterRemains: false, cacheRemains: false, deletion: null, reasons: [], note: SECRET, change: null });
  }
  if (call.kind === 'chooser') {
    const takes = q.get('takes') === 'true';
    const rows = [...G.concepts.values()].sort(byName).map((c) => conceptRow(c, takes));
    return ok({ pov: POV, kept: rows.length, leftOut: 0, counted: false, concepts: rows, cursor: null });
  }
  if (call.kind === 'sets') {
    const c = G.concepts.get(q.get('concept'));
    if (!c) return refused(404, 'unknown-node');
    const sets = [setRow(c.superset, true), ...c.sets.map((s) => setRow(s, false))].sort((a, b) => (a.tapestryKey < b.tapestryKey ? -1 : 1));
    return ok({ concept: c.tapestryKey, pov: POV, total: sets.length, sets, cursor: null });
  }
  if (call.kind === 'describe') {
    const c = G.concepts.get(q.get('concept'));
    if (!c) return refused(404, 'unknown-node');
    const cat = c.tapestryKey === 'tk-cat';
    return ok({
      concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.key, slug: c.key, names: { singular: c.name, plural: c.plural }, description: null },
      author: AUTHOR, own: true, firmware: false, pov: POV,
      schema: { node: `${c.tapestryKey}-schema`, document: cat ? CAT_SCHEMA : { type: 'object', properties: {} }, problem: null },
      properties: cat ? CAT_PROPS : [], treeInLine: true, superset: c.superset, sets: c.sets, under: [], elements: { count: 0, first: [] }, fieldsUsed: [], problems: [],
    });
  }
  // Story tapestry-explorer-change #10 (ADR tapestry-explorer-change/0010 Decision 2): a writer's word page reads
  // list-element-moves; here no set may be left, so the card draws no move control (as story 7's suite serves it).
  if (call.kind === 'moves') return ok({ node: q.get('node'), refused: null, concepts: [] });
  if (call.kind === 'section') return sectionAnswer(G, q.get('node'), q.get('concept'));
  if (call.kind === 'add') return addAnswer(G, call);
  if (call.kind === 'remove') return removeAnswer(G, call);
  if (call.kind === 'move') return moveAnswer(G, call);
  return R500;
}

function kindOf(op, q, method, body) {
  if (op === 'lifecycle/firmware-edits') return method === 'GET' ? 'edits' : null;
  if (method === 'POST') {
    if (op === 'delete-node') return body && body.dryRun === true ? 'dry' : 'delete';
    return { 'add-to-concept': 'add', 'remove-from-concept': 'remove', 'move-element': 'move' }[op] || null;
  }
  if (method !== 'GET') return null;
  if (op === 'list-concepts') return q.get('concept') ? null : 'chooser';
  return {
    'list-validation-nodes': 'word', 'list-node-concepts': 'nodeConcepts', 'list-node-fields': 'fields', 'describe-non-word': 'nonWord',
    'describe-properties': 'advanced', 'describe-part': 'part', 'list-sets': 'sets', 'describe-concept': 'describe',
    'list-element-moves': 'moves', 'describe-section': 'section',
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
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length) : u.pathname === EDITS_PATH ? 'lifecycle/firmware-edits' : null;
    const headers = (init && init.headers) || {};
    const type = typeof headers.get === 'function' ? headers.get('Content-Type') : (headers['Content-Type'] || headers['content-type']);
    let body = null;
    if (init && typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch { body = init.body; } }
    const kind = op && kindOf(op, u.searchParams, method, body);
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

/**
 * Mount the Explorer's routes at o.at (Rover's page by default) as o.role (owner by default). o.answers replaces a
 * read's or the write's answers by kind: an answer, a queue, a function of the call, hold(), or null for the fake's.
 * o.safety (story firmware-safety-switch #3) wraps the outlet in FirmwareSafetyContext.Provider, its value
 * { ...DEFAULT_SAFETY, ...o.safety }; setSafety(p, values) renders it again with those values on top.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist');
  assert(fs.existsSync(TOAST_CONTEXT), `ui/src/pages/explorer/ToastContext.jsx does not exist, so the stand-in for ExplorerPage cannot hold the toast as ExplorerPage does (ADR tapestry-explorer-change/0004 Decision 9)`);
  const p = { status: [], router: makeRouter(o.at || nodePath('tk-rover')), handlerErrors: [], focused: [] };
  p.G = o.graph || makeGraph();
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
    let toast;
    try { toast = p.env.load(TOAST_CONTEXT); } catch (err) { throw new Error(`ToastContext.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const ToastProvider = toast && (toast.ToastProvider || toast.default);
    assert(typeof ToastProvider === 'function', `ToastContext.jsx exports ToastProvider (ADR tapestry-explorer-change/0004 Decision 9); got ${show(toast && Object.keys(toast))}`);
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); }, role: o.role === undefined ? 'owner' : o.role };
    // Story firmware-safety-switch #3: the safety context round the outlet, only for a case that passes a value.
    const safe = o.safety ? safetyStandIn(p, o.safety) : (kids) => kids;
    // The stand-in for ExplorerPage: the gate is story tapestry-explorer-read #1's; this passes the role and holds the toast.
    function ExplorerShell() { return h(ToastProvider, null, safe(h(Outlet, { context }))); }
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


// ── reading the control, the card, the toast and the panels ──────────────────────────────────────────────────────

const toastOf = (tree) => visibleAll(tree, (x) => x.props.role === 'status' && /Saved\.|Nothing changed\./.test(flat(vtext(x))))[0] || null;
const alertOf = (scope) => visibleAll(scope, (x) => x.props.role === 'alert')[0] || null;
const lastFocus = (p) => p.focused[p.focused.length - 1] || null;
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
const monoTexts = (scope) => visibleAll(scope, (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono')).map((x) => flat(vtext(x)));

async function key(p, node, k, what) {
  assert(node, `${what}: not on the page`);
  const target = { value: node.props.value };
  const e = { key: k, code: k, keyCode: k === 'Enter' ? 13 : 27, target, currentTarget: target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  // The key goes to the node, then up through each ancestor that listens, as it bubbles in a browser.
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
const order = (tree, x) => all(tree, () => true).indexOf(x);

// ── reading the card, its lines, the add card, the toast and the panels ─────────────────────────────────────────────

// The page's own name, from its h1: Rover on Rover's page, Rex on Rex's (fixed during implementation: the helpers
// filled Rover always, so on Rex's page they found nothing).
const nameOn = (tree) => (tree && h1s(tree)[0]) || 'Rover';
const CARD_TITLE = (tree) => fill(W().X134, { name: nameOn(tree) });
const addName = (tree) => fill(W().CH5, { name: nameOn(tree) });
const cardOfConcepts = (tree) => {
  const h = titleIn(tree, CARD_TITLE(tree));
  return h ? cardsIn(tree).filter((c) => contains(c, h)).pop() || null : null;
};
const headOf = (tree) => { const c = cardOfConcepts(tree); return c ? visibleAll(c, (x) => hasClass(x, 'explorer-change-head'))[0] || null : null; };
const headAdd = (tree) => { const h = headOf(tree); return h ? buttonNamed(h, addName(tree)) : null; };
const linesOf = (tree) => { const c = cardOfConcepts(tree); return c ? visibleAll(c, (x) => hasClass(x, 'explorer-place-line')) : []; };
const lineOf = (tree, concept) => linesOf(tree).find((l) => flat(vtext(l)).startsWith(`An element of the concept ${concept}`)) || null;
const removeOf = (tree, concept) => { const l = lineOf(tree, concept); return l ? buttonNamed(l, R(W().CH6, { concept })) : null; };
const sayOf = (line) => (line ? visibleAll(line, (x) => hasClass(x, 'explorer-place-say'))[0] || null : null);
const waysOf = (scope) => (scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-place-ways'))[0] || null : null);
const formOf = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-place-form'))[0] || null;
const picks = (tree) => { const f = formOf(tree); return f ? visibleAll(f, (x) => hasClass(x, 'explorer-place-pick')) : []; };
const pickButton = (pick) => (pick ? buttonsIn(pick).filter((b) => !visibleAll(pick, (x) => hasClass(x, 'explorer-chooser')).some((c) => contains(c, b)))[0] || null : null);
const conceptPick = (tree) => picks(tree).find((p) => strings(p).includes(W().CH222)) || null;
const setPick = (tree) => picks(tree).find((p) => strings(p).includes(R(W().CH227))) || null;
const chooserIn = (pick) => (pick ? visibleAll(pick, (x) => hasClass(x, 'explorer-chooser'))[0] || null : null);
const chooserRows = (pick) => { const c = chooserIn(pick); return c ? buttonsIn(c).filter((b) => all(c, (x) => !!x && !!x.props && hasClass(x, 'explorer-chooser-rows')).some((r) => contains(r, b))) : []; };
const rowNamed = (pick, name) => chooserRows(pick).find((b) => strings(b)[0] === name) || null;
const filledOf = (scope) => (scope ? buttonsIn(scope).find((b) => b.props['data-ds'] === 'Button' && b.props['data-variant'] === 'primary') || null : null);
const filledAll = (tree) => buttonsIn(tree).filter((b) => b.props['data-ds'] === 'Button' && b.props['data-variant'] === 'primary');
const cancelOf = (tree) => { const f = formOf(tree); return f ? buttonNamed(f, W().CH27) : null; };
const kindText = (tree) => { const p = visibleAll(tree, (x) => x.type === 'p' && all(x, (y) => !!y && !!y.props && hasClass(y, 'explorer-kind-word')).length > 0)[0]; return p ? flat(vtext(p)) : null; };
const wordTypes = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-word-types'))[0] || null;
const cardAlert = (tree) => { const c = cardOfConcepts(tree); const f = formOf(tree); return c ? visibleAll(c, (x) => x.props.role === 'alert' && !(f && contains(f, x)))[0] || null : null; };
const formAlert = (tree) => { const f = formOf(tree); return f ? visibleAll(f, (x) => x.props.role === 'alert')[0] || null : null; };
const panelTitle = (a) => { const h = a ? visibleAll(a, (x) => hasClass(x, 'explorer-failure-title') || /^h[1-6]$/.test(x.type))[0] : null; return h ? flat(vtext(h)) : null; };
const adds = (p) => p.f.calls.filter((c) => c.kind === 'add');
const removes = (p) => p.f.calls.filter((c) => c.kind === 'remove');
const writes = (p) => p.f.calls.filter((c) => c.kind === 'add' || c.kind === 'remove');
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const ticks = (scope) => (scope ? all(scope, (x) => !!x && typeof x === 'object' && x.type === 'svg').length : 0);
const placeControls = (tree) => buttonsIn(cardOfConcepts(tree) || { props: {}, children: [] }).filter((b) => [/^Add .* to a concept$/, /^Remove .* from /, /^Delete .*…$/].some((re) => re.test(nameOf(b))));
const focusedOn = (p, type, words2) => { const f = lastFocus(p); return !!f && f.type === type && flat(vtext(f)) === words2; };
const focusedText = (p) => { const f = lastFocus(p); return f ? `${f.type} ${show(flat(vtext(f)))}` : 'nothing'; };
const secretShown = (tree) => flat(vtext(tree)).includes(SECRET) || /add-to-concept|remove-from-concept/.test(flat(vtext(tree)));
const ariaOff = (b) => !!b && String(b.props['aria-disabled']) === 'true';
/** The lock line whose words start with `sentence`: LockLine's root, .explorer-lock-line (plan, "Names this plan fixes"). */
const lockLineOf = (scope, sentence) => (scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-lock-line')).find((x) => squash(vtext(x)).startsWith(squash(plain(sentence)))) || null : null);
/**
 * Whether `scope` holds `sentence` followed as the plan's "What 'followed by' means" says (ADR firmware-safety-switch/0003 § 6): in
 * LockLine's root, in reading order, the sentence, then CH340 only when `ch340`, then CH330 as a button type="button"
 * for the owner, or CH331 as text for an admin, and nothing else. Null when it does; else what is wrong.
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

async function openAdd(p, what) {
  const b = headAdd(p.env.tree);
  assert(b, `${what}: the card's head holds "${addName(p.env.tree)}" (CH5); the card reads ${show(cardOfConcepts(p.env.tree) && flat(vtext(cardOfConcepts(p.env.tree))).slice(0, 200))}`);
  await press(p, b, `"${addName(p.env.tree)}"`);
  assert(formOf(p.env.tree), `${what}: pressing CH5 opens the add card (a form with the class explorer-place-form, ${ADR} Decision 6)`);
  return formOf(p.env.tree);
}
async function choose(p, conceptName, what, setName = null) {
  const cb = pickButton(conceptPick(p.env.tree));
  assert(cb, `${what}: the add card holds the concept button under "${W().CH222}" (CH222)`);
  await press(p, cb, 'the concept button');
  const row = rowNamed(conceptPick(p.env.tree), conceptName);
  assert(row, `${what}: the concept chooser lists ${conceptName}; it lists ${show(chooserRows(conceptPick(p.env.tree)).map((b) => strings(b)[0]))}`);
  await press(p, row, `the row ${conceptName}`);
  if (setName) {
    const sb = pickButton(setPick(p.env.tree));
    assert(sb, `${what}: the add card holds the set button under "${R(W().CH227)}" (CH227)`);
    await press(p, sb, 'the set button');
    const srow = rowNamed(setPick(p.env.tree), setName);
    assert(srow, `${what}: the set chooser lists ${setName}; it lists ${show(chooserRows(setPick(p.env.tree)).map((b) => strings(b)[0]))}`);
    await press(p, srow, `the set ${setName}`);
  }
  return formOf(p.env.tree);
}
async function addTo(p, conceptName, what, setName = null) {
  await openAdd(p, what);
  await choose(p, conceptName, what, setName);
  const b = filledOf(formOf(p.env.tree));
  assert(b, `${what}: the add card's filled button stands once ${conceptName} is chosen`);
  await press(p, b, `"${R(W().CH229[0], { concept: conceptName })}"`);
  return p.env.tree;
}
async function takeOut(p, concept, what) {
  const b = removeOf(p.env.tree, concept);
  assert(b, `${what}: ${concept}'s line holds "${R(W().CH6, { concept })}" (CH6); the lines read ${show(linesOf(p.env.tree).map((l) => flat(vtext(l))))}`);
  await press(p, b, `"${R(W().CH6, { concept })}"`);
  return p.env.tree;
}
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the input takes typing (onChange)');
  const target = { value, checked: value === true };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(p);
  return p.env.tree;
}

// ── PL1 to PL3: who sees what, and the last concept ─────────────────────────────────────────────────────────────

test('PL1: the owner and an admin see CH5 at the right end of the card\'s head and CH6 on each line, named in full; nothing is sent', async () => {
  for (const role of ['owner', 'admin']) {
    await withPage({ role, graph: twoGraph() }, async (p) => {
      const wrong = [];
      const card = cardOfConcepts(p.env.tree);
      assert(card, `PL1 as ${role}: the card "${CARD_TITLE()}" (X134) stands`);
      const head = headOf(p.env.tree);
      const b = headAdd(p.env.tree);
      if (!head) wrong.push('the card\'s head is an explorer-change-head row holding its title and CH5');
      else if (!titleIn(head, CARD_TITLE())) wrong.push('the head holds the card\'s title');
      if (!b) wrong.push(`the head holds "${R(W().CH5)}" (CH5); the card reads ${show(flat(vtext(card)).slice(0, 200))}`);
      else {
        const kids = (head.children || []).filter((x) => x && typeof x === 'object');
        if (kids[kids.length - 1] !== b) wrong.push('CH5 is the head\'s last child, at its right end');
        if (!hasClass(b, 'explorer-text-control')) wrong.push('CH5 is a text control');
        if (String(b.props['aria-expanded']) !== 'false') wrong.push(`CH5 reads closed (aria-expanded false); got ${show(b.props['aria-expanded'])}`);
      }
      for (const concept of ['dog', 'cat']) {
        const line = lineOf(p.env.tree, concept);
        const rb = removeOf(p.env.tree, concept);
        if (!line) { wrong.push(`${concept} has a line (explorer-place-line) in the card`); continue; }
        if (!rb) { wrong.push(`${concept}'s line holds "${R(W().CH6, { concept })}" (CH6)`); continue; }
        if (!hasClass(rb, 'explorer-text-control')) wrong.push(`${concept}'s CH6 is a text control`);
        if (nameOf(rb) !== R(W().CH6, { concept })) wrong.push(`${concept}'s CH6 is named "${R(W().CH6, { concept })}" in full; got ${show(nameOf(rb))}`);
        const textBlock = visibleAll(line, (x) => hasClass(x, 'explorer-place-text'))[0];
        if (!textBlock || contains(textBlock, rb) || order(line, textBlock) > order(line, rb)) wrong.push(`${concept}'s CH6 stands after the line's text block (explorer-place-text), at its right end`);
        if (sayOf(line)) wrong.push(`${concept}'s line holds no CH241: Rover is in two concepts`);
      }
      if (flat(vtext(card)).includes(plain(R(W().CH241, { concept: 'dog', kind: 'word' })))) wrong.push('no CH241');
      if (writes(p).length) wrong.push(`nothing is sent; got ${show(writes(p).map((c) => c.kind))}`);
      assert(wrong.length === 0, `PL1 as ${role} (${ADR} Decisions 1 and 9; story criterion 1): ${wrong.join('; ')}`);
    });
  }
});

test('PL2: no control for a reader who may not write, a reader with no role, a node the operations refuse, or a superset; nothing read for it and nothing sent', async () => {
  const cases = [
    { what: 'a signed-in reader who may not write', o: { role: 'signed-in', graph: twoGraph() }, card: true },
    { what: 'a reader with no role', o: { role: null, graph: twoGraph() }, card: true },
    { what: 'a graph rule\'s element (takesMemberships false)', o: { at: nodePath('tk-fido') }, card: false, name: 'Fido' },
    { what: 'a superset (place superset)', o: { at: nodePath('tk-dog-superset') }, card: false },
  ];
  const wrong = [];
  for (const c of cases) {
    await withPage(c.o, async (p) => {
      if (c.card) {
        const card = cardOfConcepts(p.env.tree);
        if (!card || !flat(vtext(card)).includes('An element of the concept dog')) { wrong.push(`${c.what}: the card and its lines are drawn, so the absence below is the controls'`); return; }
      }
      const shown = buttonsIn(p.env.tree).filter((b) => /^Add .* to a concept$|^Remove .* from /.test(nameOf(b)));
      if (shown.length) wrong.push(`${c.what}: no CH5 or CH6, not even disabled; got ${show(shown.map(nameOf))}`);
      if (formOf(p.env.tree)) wrong.push(`${c.what}: no add card`);
      if (reads(p, 'chooser').length) wrong.push(`${c.what}: no list-concepts read`);
      if (writes(p).length) wrong.push(`${c.what}: nothing sent`);
      if (c.card && reads(p, 'nodeConcepts').length !== 1) wrong.push(`${c.what}: the card's read ran once`);
    });
  }
  assert(wrong.length === 0, `PL2 (${ADR} Decision 1; story criterion 1): ${wrong.join('; ')}`);
});

test('PL3: the last concept\'s line holds CH241, not CH6, with CH5 then CH14; another author\'s word has CH5 alone; a word line beside it has no control', async () => {
  const wrong = [];
  await withPage({}, async (p) => {
    const line = lineOf(p.env.tree, 'dog');
    assert(line, `PL3: dog has a line (explorer-place-line); the card reads ${show(cardOfConcepts(p.env.tree) && flat(vtext(cardOfConcepts(p.env.tree))).slice(0, 200))}`);
    if (removeOf(p.env.tree, 'dog')) wrong.push('dog\'s line has no CH6: it is Rover\'s last concept');
    const say = sayOf(line);
    const want = plain(R(W().CH241, { concept: 'dog', kind: 'word' }));
    if (!say) wrong.push('under the line\'s text stands CH241, in explorer-place-say');
    else {
      if (!flat(vtext(say)).startsWith(want)) wrong.push(`CH241 reads ${show(want)}; got ${show(flat(vtext(say)))}`);
      if (bolds(say).filter((b) => b === 'dog').length !== 2) wrong.push(`dog stands in bold, twice; got ${show(bolds(say))}`);
      if (visibleAll(say, (x) => x.props.role === 'alert' || hasClass(x, 'explorer-failure')).length) wrong.push('CH241 is a plain line, not a panel: no alert and no red (design decision 35)');
      const ways = waysOf(say);
      const names = ways ? buttonsIn(ways).map(nameOf) : [];
      if (show(names) !== show([R(W().CH5), R(W().CH14)])) wrong.push(`under it, CH5 then CH14 (explorer-place-ways); got ${show(names)}`);
      const add = ways && buttonNamed(ways, R(W().CH5));
      if (add && String(add.props['aria-expanded']) !== 'false') wrong.push('its CH5 reads closed');
    }
    if (!headAdd(p.env.tree)) wrong.push('the head still holds CH5');
    if (writes(p).length) wrong.push('no write is sent from this line');
  });
  await withPage({ at: nodePath('tk-rex') }, async (p) => {
    const say = sayOf(lineOf(p.env.tree, 'dog'));
    const names = say && waysOf(say) ? buttonsIn(waysOf(say)).map(nameOf) : null;
    if (show(names) !== show([fill(W().CH5, { name: 'Rex' })])) wrong.push(`another author's word (Rex): CH241 with CH5 alone, since the title row has no "Delete Rex…"; got ${show(names)}`);
  });
  const G = makeGraph();
  G.words.get('tk-rover').in = ['tk-dog', 'tk-word'];
  await withPage({ graph: G, answers: { word: () => ok({ node: nodeOf('tk-rover', 'Rover'), pov: POV, concepts: [{ tapestryKey: 'tk-dog', name: 'dog' }, { tapestryKey: 'tk-word', name: 'word' }], validationNodes: [], place: { as: 'element', concept: { tapestryKey: 'tk-dog', name: 'dog' } }, relationshipRecord: false, tapestry: false }) } }, async (p) => {
    const wl = lineOf(p.env.tree, 'word');
    if (!wl) wrong.push('with word in both reads, word has a line');
    else if (buttonsIn(wl).some((b) => /^Remove |^Add /.test(nameOf(b)))) wrong.push('word\'s line has no control (a reserved key)');
    if (!sayOf(lineOf(p.env.tree, 'dog'))) wrong.push('with word beside it, dog is still the last concept, with CH241');
  });
  assert(wrong.length === 0, `PL3 (${ADR} Decisions 1 and 11; design decision 35; story criteria 1 and 7): ${wrong.join('; ')}`);
});

test('PL3b [node-reduction-verdict #2, AC10]: Rover is a value too: the line of tapestry value, a concept that doesn\'t count, has no control, dog\'s line reads CH241 as Rover\'s last concept, and the add card names dog alone as Rover\'s concept', async () => {
  const wrong = [];
  const value = { tapestryKey: 'tk-tapestry-value', name: 'tapestry value', key: 'tapestryValue' };
  const ref = ({ tapestryKey, name }) => ({ tapestryKey, name });
  const dog = { tapestryKey: 'tk-dog', name: 'dog', key: 'dog' };
  const nodeConcepts = () => ok({ node: 'tk-rover', pov: POV, concepts: [{ ...dog, counts: true, sets: [] }, { ...value, counts: false, sets: [] }], wordTypes: null, takesMemberships: true });
  const word = () => ok({ node: nodeOf('tk-rover', 'Rover'), pov: POV, concepts: [ref(dog), ref(value)], validationNodes: [], place: { as: 'element', concept: ref(dog) } });
  await withPage({ answers: { word, nodeConcepts } }, async (p) => {
    const line = lineOf(p.env.tree, 'tapestry value');
    if (!line) wrong.push('tapestry value has a line');
    else if (buttonsIn(line).some((b) => /^Remove |^Add /.test(nameOf(b)))) wrong.push(`its line has no control; got ${show(buttonsIn(line).map(nameOf))}`);
    const say = sayOf(lineOf(p.env.tree, 'dog'));
    if (!say || !flat(vtext(say)).startsWith(plain(R(W().CH241, { concept: 'dog', kind: 'word' })))) wrong.push(`dog's line reads CH241; got ${show(say && flat(vtext(say)))}`);
    if (removeOf(p.env.tree, 'dog')) wrong.push('and has no CH6');
    await openAdd(p, 'PL3b');
    await choose(p, 'cat', 'PL3b');
    const add = plain(R(W().CH228, { concept: 'cat', set: 'superset for the concept of cats', current: 'dog' }));
    if (!hasText(formOf(p.env.tree), add)) wrong.push(`the add card reads ${show(add)}; got ${show(flat(vtext(formOf(p.env.tree))))}`);
  });
  assert(wrong.length === 0, `PL3b (ADR node-reduction-verdict/0002 Amendment 1, point 8): ${wrong.join('; ')}`);
});

// ── PL4 to PL7: the add card ─────────────────────────────────────────────────────────────────────────────────────

test('PL4: the add card opens under the head and above the lines: CH220, CH222 over CH223 with focus, the filled button disabled in CH229\'s second form, Cancel; one list-concepts read', async () => {
  const wrong = [];
  await withPage({}, async (p) => {
    const form = await openAdd(p, 'PL4');
    const b = headAdd(p.env.tree);
    if (!b || String(b.props['aria-expanded']) !== 'true') wrong.push(`the head's CH5 reads open (aria-expanded true); got ${show(b && b.props['aria-expanded'])}`);
    const t = titleIn(form, R(W().CH220));
    if (!t || t.type !== 'h3') wrong.push(`the card's title is CH220, an h3; got ${show(t && t.type)}`);
    if (flat(vtext(form)).includes(plain(R(W().CH221, { 'public key': cut8(AUTHOR) })).slice(0, 20))) wrong.push('no CH221 for the instance\'s own word');
    const pick = conceptPick(p.env.tree);
    const cb = pickButton(pick);
    if (!cb || flat(vtext(cb)) !== W().CH223) wrong.push(`under "${W().CH222}" (CH222), a button reading "${W().CH223}" (CH223); got ${show(cb && flat(vtext(cb)))}`);
    else if (!hasClass(cb, 'explorer-chooser-button')) wrong.push('the concept button is the secondary chooser button (explorer-chooser-button)');
    if (!focusedOn(p, 'button', W().CH223)) wrong.push(`focus goes to the concept button; got ${focusedText(p)}`);
    if (setPick(p.env.tree)) wrong.push('no set button before a concept is chosen');
    const fb = filledOf(form);
    if (!fb || flat(vtext(fb)) !== R(W().CH229[1]) || fb.props.disabled !== true) wrong.push(`the filled button reads "${R(W().CH229[1])}" (CH229's second form) and is disabled; got ${show(fb && flat(vtext(fb)))} disabled ${show(fb && fb.props.disabled)}`);
    if (filledAll(p.env.tree).length !== 1) wrong.push(`the page's one filled button; got ${filledAll(p.env.tree).length}`);
    if (!cancelOf(p.env.tree)) wrong.push(`"${W().CH27}" (CH27) follows`);
    const card = cardOfConcepts(p.env.tree);
    const line = lineOf(p.env.tree, 'dog');
    if (!card || !contains(card, form) || !line || !(order(card, headOf(p.env.tree)) < order(card, form) && order(card, form) < order(card, line))) wrong.push('the add card stands in the card, under its head and above the lines (design decision 33)');
    const lc = reads(p, 'chooser');
    if (lc.length !== 1) wrong.push(`one list-concepts read when the card opens; got ${lc.length}`);
    else if (lc[0].query.get('takes') !== 'true' || lc[0].query.get('pov') !== 'everyone') wrong.push(`it reads with takes=true and pov=everyone; got ${lc[0].url}`);
    if (writes(p).length) wrong.push('nothing is sent');
  });
  await withPage({ at: nodePath('tk-rex') }, async (p) => {
    const form = await openAdd(p, 'PL4 (Rex)');
    const want = plain(fill(W().CH221, { name: 'Rex', 'public key': cut8(OTHER) }));
    if (!hasText(form, want)) wrong.push(`another author's word: CH221 under the title, ${show(want)}; the card reads ${show(flat(vtext(form)).slice(0, 300))}`);
  });
  assert(wrong.length === 0, `PL4 (${ADR} Decision 6; design decision 33; story criterion 2): ${wrong.join('; ')}`);
});

test('PL5: the concept chooser lists the concepts Rover may join, keys in mono, with its filter and captions, its reading and failed states, and CH225 when none is left', async () => {
  const wrong = [];
  await withPage({}, async (p) => {
    await openAdd(p, 'PL5');
    await press(p, pickButton(conceptPick(p.env.tree)), 'the concept button');
    const pick = conceptPick(p.env.tree);
    const ch = chooserIn(pick);
    assert(ch, 'PL5: pressing the concept button opens the chooser (explorer-chooser)');
    const names = chooserRows(pick).map((b) => strings(b)[0]);
    if (show(names) !== show(['breed', 'cat', 'farm', 'pet'])) wrong.push(`breed, cat, farm and pet: not dog (Rover's), not word or set (they take no element); got ${show(names)}`);
    const cat = rowNamed(pick, 'cat');
    if (cat && !monoTexts(cat).some((t) => t.startsWith('tk-cat'.slice(0, 8)))) wrong.push(`each row shows its key cut to 8, in mono; got ${show(monoTexts(cat))}`);
    if (!inputLabelled(p.env.tree, W().CH30)) wrong.push(`the filter is labelled "${W().CH30}" (CH30)`);
    if (!hasText(ch, plain(R(W().CH224)))) wrong.push(`the caption CH224: ${show(plain(R(W().CH224)))}`);
    await type(p, inputLabelled(p.env.tree, W().CH30), 'zzz');
    const after = conceptPick(p.env.tree);
    if (chooserRows(after).length) wrong.push('a filter that matches nothing lists nothing');
    if (!hasText(chooserIn(after), plain(fill(W().CH226, { words: 'zzz' })))) wrong.push(`CH226 in the caption's place: ${show(plain(fill(W().CH226, { words: 'zzz' })))}`);
    await type(p, inputLabelled(p.env.tree, W().CH30), 'ca');
    if (show(chooserRows(conceptPick(p.env.tree)).map((b) => strings(b)[0])) !== show(['cat'])) wrong.push('the filter keeps the names that match');
  });
  const h = hold();
  await withPage({ answers: { chooser: h } }, async (p) => {
    await openAdd(p, 'PL5 (reading)');
    await press(p, pickButton(conceptPick(p.env.tree)), 'the concept button');
    const ch = chooserIn(conceptPick(p.env.tree));
    if (!ch || !flat(vtext(ch, isHidden)).includes(W().X85[0]) || hiddenBars(ch).length === 0) wrong.push(`while list-concepts reads: "${W().X85[0]}" (X85) over still bars`);
    h.release(null);
    await calm(p);
  });
  await withPage({ answers: { chooser: [R500, null] } }, async (p) => {
    await openAdd(p, 'PL5 (failed)');
    await press(p, pickButton(conceptPick(p.env.tree)), 'the concept button');
    const ch = chooserIn(conceptPick(p.env.tree));
    const retry = ch && buttonNamed(ch, W().X33[0]);
    if (!ch || !flat(vtext(ch)).includes(W().X43.split('{name}')[0].trim()) || !retry) wrong.push(`a failed read: X43 with "${W().X33[0]}" (X33)`);
    else {
      await press(p, retry, 'Try again');
      if (reads(p, 'chooser').length !== 2) wrong.push(`Try again reads list-concepts again; got ${reads(p, 'chooser').length} reads`);
      if (!rowNamed(conceptPick(p.env.tree), 'cat')) wrong.push('after Try again, the chooser lists');
    }
  });
  const G = makeGraph();
  G.words.get('tk-rover').in = ['tk-breed', 'tk-cat', 'tk-dog', 'tk-farm', 'tk-pet'];
  await withPage({ graph: G }, async (p) => {
    const form = await openAdd(p, 'PL5 (none left)');
    if (!hasText(form, R(W().CH225))) wrong.push(`with every concept taken, CH225 stands: ${show(R(W().CH225))}`);
    if (pickButton(conceptPick(p.env.tree))) wrong.push('no concept button');
    if (filledOf(form)) wrong.push('no filled button');
    if (!cancelOf(p.env.tree)) wrong.push('Cancel alone');
  });
  assert(wrong.length === 0, `PL5 (${ADR} Decision 6; design decision 34; story criterion 2): ${wrong.join('; ')}`);
});

test('PL6: choosing a concept shows its superset, CH228 and CH229; the set chooser lists the superset first; a set or another concept changes the line', async () => {
  const wrong = [];
  await withPage({}, async (p) => {
    await openAdd(p, 'PL6');
    await choose(p, 'cat', 'PL6');
    const cb = pickButton(conceptPick(p.env.tree));
    if (!cb || flat(vtext(cb)) !== 'cat') wrong.push(`the concept button reads cat; got ${show(cb && flat(vtext(cb)))}`);
    if (!focusedOn(p, 'button', 'cat')) wrong.push(`choosing returns focus to the concept button; got ${focusedText(p)}`);
    if (chooserIn(conceptPick(p.env.tree))) wrong.push('choosing closes the chooser');
    const sp = setPick(p.env.tree);
    const sb = pickButton(sp);
    if (!sb || flat(vtext(sb)) !== 'superset for the concept of cats') wrong.push(`under "${R(W().CH227)}" (CH227), the set button reads cat's superset, chosen at once; got ${show(sb && flat(vtext(sb)))}`);
    const ls = reads(p, 'sets');
    if (ls.length !== 1 || ls[0].query.get('concept') !== 'tk-cat' || ls[0].query.get('pov') !== 'everyone') wrong.push(`list-sets is read for cat, pov everyone; got ${show(ls.map((c) => c.url))}`);
    const form = formOf(p.env.tree);
    const line = plain(R(W().CH228, { concept: 'cat', set: 'superset for the concept of cats', current: 'dog' }));
    if (!hasText(form, line)) wrong.push(`the line CH228: ${show(line)}`);
    const fb = filledOf(form);
    if (!fb || flat(vtext(fb)) !== R(W().CH229[0], { concept: 'cat' }) || fb.props.disabled === true) wrong.push(`the filled button reads "${R(W().CH229[0], { concept: 'cat' })}", enabled; got ${show(fb && flat(vtext(fb)))}`);
    await press(p, sb, 'the set button');
    const rows = chooserRows(setPick(p.env.tree));
    const names = rows.map((b) => strings(b)[0]);
    if (show(names) !== show(['superset for the concept of cats', 'barn cats', 'house cats'])) wrong.push(`the superset first, then the sets by name; got ${show(names)}`);
    if (rows[0] && !strings(rows[0]).includes(W().X183[1])) wrong.push(`the superset's row carries "${W().X183[1]}" (X183)`);
    if (!hasText(chooserIn(setPick(p.env.tree)), plain(fill(W().CH143, { concept: 'cat' })))) wrong.push(`the caption CH143: ${show(plain(fill(W().CH143, { concept: 'cat' })))}`);
    await press(p, rowNamed(setPick(p.env.tree), 'house cats'), 'house cats');
    if (flat(vtext(pickButton(setPick(p.env.tree)))) !== 'house cats') wrong.push('the set button reads house cats');
    if (!hasText(formOf(p.env.tree), plain(R(W().CH228, { concept: 'cat', set: 'house cats', current: 'dog' })))) wrong.push('CH228 names house cats');
    await choose(p, 'pet', 'PL6 (another concept)');
    if (flat(vtext(pickButton(setPick(p.env.tree)))) !== 'superset for the concept of pets') wrong.push('another concept resets the set to its superset');
  });
  const h = hold();
  await withPage({ answers: { sets: h } }, async (p) => {
    await openAdd(p, 'PL6 (sets reading)');
    await choose(p, 'cat', 'PL6 (sets reading)');
    const sb = pickButton(setPick(p.env.tree));
    if (!sb || hiddenBars(sb).length === 0) wrong.push('while list-sets reads, the set button shows still bars');
    const fb = filledOf(formOf(p.env.tree));
    if (!fb || fb.props.disabled === true) wrong.push('while list-sets reads, the filled button is enabled: an add with no set goes under the superset');
    h.release(null);
    await calm(p);
  });
  assert(wrong.length === 0, `PL6 (${ADR} Decision 6; story criterion 2): ${wrong.join('; ')}`);
});

test('PL7: Cancel and the opener again close the add card at once, send nothing, and return focus to the opener', async () => {
  const wrong = [];
  for (const how of ['Cancel', 'the opener']) {
    await withPage({}, async (p) => {
      await openAdd(p, `PL7 (${how})`);
      await choose(p, 'cat', `PL7 (${how})`);
      await press(p, how === 'Cancel' ? cancelOf(p.env.tree) : headAdd(p.env.tree), how);
      if (formOf(p.env.tree)) wrong.push(`${how}: the card closes`);
      if (!focusedOn(p, 'button', R(W().CH5))) wrong.push(`${how}: focus returns to CH5; got ${focusedText(p)}`);
      const b = headAdd(p.env.tree);
      if (!b || String(b.props['aria-expanded']) !== 'false') wrong.push(`${how}: CH5 reads closed`);
      if (writes(p).length) wrong.push(`${how}: nothing is sent`);
    });
  }
  assert(wrong.length === 0, `PL7 (${ADR} Decision 6; guide decision 4; story criterion 2): ${wrong.join('; ')}`);
});

// ── PL8 to PL13: adding ──────────────────────────────────────────────────────────────────────────────────────────

test('PL8: adding sends one POST of { node, concept } (and set when not the superset), reads CH230, and disables the card while it goes', async () => {
  const wrong = [];
  const h = hold();
  await withPage({ answers: { add: h } }, async (p) => {
    await addTo(p, 'cat', 'PL8');
    const a = adds(p);
    if (a.length !== 1) wrong.push(`one add; got ${a.length}`);
    else {
      if (!/application\/json/.test(String(a[0].type))) wrong.push('a POST of JSON');
      if (show(a[0].body) !== show({ node: 'tk-rover', concept: 'tk-cat' })) wrong.push(`the body is { node, concept }: no set for the superset, no fields, no tolerate; got ${show(a[0].body)}`);
    }
    const form = formOf(p.env.tree);
    const fb = filledOf(form);
    if (!fb || flat(vtext(fb)) !== R(W().CH230, { concept: 'cat' }) || fb.props.disabled !== true) wrong.push(`the filled button reads "${R(W().CH230, { concept: 'cat' })}", disabled; got ${show(fb && flat(vtext(fb)))}`);
    for (const [what, b] of [['the concept button', pickButton(conceptPick(p.env.tree))], ['the set button', pickButton(setPick(p.env.tree))], ['Cancel', cancelOf(p.env.tree)]]) {
      if (!b || !(b.props.disabled === true || ariaOff(b))) wrong.push(`${what} is disabled while the add goes`);
    }
    if (!ariaOff(headAdd(p.env.tree))) wrong.push('the head\'s CH5 takes aria-disabled while the add goes');
    const ways = waysOf(sayOf(lineOf(p.env.tree, 'dog')));
    if (!ways || !buttonsIn(ways).every(ariaOff)) wrong.push('the last line\'s controls take aria-disabled while the add goes');
    await press(p, headAdd(p.env.tree), 'CH5 while the add goes');
    if (!formOf(p.env.tree)) wrong.push('a press on CH5 while the add goes is ignored: the card stays');
    if (adds(p).length !== 1) wrong.push('nothing more is sent');
    h.release(null);
    await calm(p);
  });
  await withPage({}, async (p) => {
    await addTo(p, 'cat', 'PL8 (house cats)', 'house cats');
    const a = adds(p);
    if (a.length !== 1 || show(a[0].body) !== show({ node: 'tk-rover', concept: 'tk-cat', set: 'tk-house-cats' })) wrong.push(`with house cats chosen, the body carries set; got ${show(a.map((c) => c.body))}`);
  });
  assert(wrong.length === 0, `PL8 (${ADR} Decision 6; story criterion 3): ${wrong.join('; ')}`);
});

test('PL9: added: the card closes, both reads run again with the page drawn, the lines and the kind line follow, the toast CH72, and focus returns to the opener', async () => {
  const h = hold();
  await withPage({ graph: makeGraph(), answers: { word: [null, h] } }, async (p) => {
    const wrong = [];
    const before = { word: reads(p, 'word').length, nc: reads(p, 'nodeConcepts').length };
    await addTo(p, 'cat', 'PL9');
    if (formOf(p.env.tree)) wrong.push('the card closes');
    if (reads(p, 'word').length !== before.word + 1) wrong.push(`the page read runs again; got ${reads(p, 'word').length - before.word} more`);
    if (!h1s(p.env.tree).includes('Rover') || !cardOfConcepts(p.env.tree)) wrong.push('while the page reads again, the page stays drawn (no blank page)');
    h.release(null);
    await calm(p);
    if (reads(p, 'nodeConcepts').length !== before.nc + 1) wrong.push(`the card's read runs again; got ${reads(p, 'nodeConcepts').length - before.nc} more`);
    const cat = lineOf(p.env.tree, 'cat');
    if (!cat || !flat(vtext(cat)).includes('superset for the concept of cats')) wrong.push(`cat's line stands, with the set Rover is directly in; got ${show(cat && flat(vtext(cat)))}`);
    if (!removeOf(p.env.tree, 'dog') || !removeOf(p.env.tree, 'cat')) wrong.push('both lines carry CH6');
    if (sayOf(lineOf(p.env.tree, 'dog'))) wrong.push('CH241 goes: dog is no longer the last');
    if (kindText(p.env.tree) !== plain(fill(W().K6, { n: '2' }))) wrong.push(`the kind line reads K6, ${show(plain(fill(W().K6, { n: '2' })))}; got ${show(kindText(p.env.tree))}`);
    const t = toastOf(p.env.tree);
    if (!t) wrong.push('a toast (role status)');
    else {
      const want = plain(R(W().CH72, { concept: 'cat' }));
      if (!flat(vtext(t)).startsWith(want)) wrong.push(`the toast reads ${show(want)}; got ${show(flat(vtext(t)))}`);
      const see = linkNamed(t, W().CH34);
      if (!see || !String(see.props.href).startsWith(nodePath('tk-change-1'))) wrong.push(`"${W().CH34}" opens the change entry; got ${show(see && see.props.href)}`);
      const close = buttonNamed(t, R(W().CH64[1]));
      if (!close || flat(vtext(close)) !== W().CH64[0]) wrong.push(`"Close" named "${R(W().CH64[1])}" (CH64)`);
      if (linksIn(t).some((a) => /^Open /.test(flat(vtext(a))))) wrong.push('no "Open Rover": the reader is on Rover\'s page');
      if (ticks(t) !== 1) wrong.push('the toast draws its tick');
    }
    if (!focusedOn(p, 'button', R(W().CH5))) wrong.push(`focus returns to the opener, the head's CH5; got ${focusedText(p)}`);
    assert(wrong.length === 0, `PL9 (${ADR} Decisions 5 and 6; design decision 37; story criterion 3): ${wrong.join('; ')}`);
  });
});

test('PL10: added from the last line\'s CH5: that control opened the card; once dog is no longer the last, focus goes to the card\'s title', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const ways = waysOf(sayOf(lineOf(p.env.tree, 'dog')));
    const opener = ways && buttonNamed(ways, R(W().CH5));
    assert(opener, 'PL10: dog\'s line holds CH241\'s CH5');
    await press(p, opener, 'CH241\'s CH5');
    if (!formOf(p.env.tree)) wrong.push('it opens the add card');
    const again = waysOf(sayOf(lineOf(p.env.tree, 'dog')));
    const b = again && buttonNamed(again, R(W().CH5));
    if (!b || String(b.props['aria-expanded']) !== 'true') wrong.push('the control that opened it reads open');
    if (String(headAdd(p.env.tree) && headAdd(p.env.tree).props['aria-expanded']) !== 'false') wrong.push('the head\'s CH5 stays closed');
    await choose(p, 'cat', 'PL10');
    await press(p, filledOf(formOf(p.env.tree)), 'the filled button');
    const title = titleIn(cardOfConcepts(p.env.tree), CARD_TITLE());
    if (!title || title.type !== 'h2' || title.props.tabIndex !== -1) wrong.push('the card\'s title is an h2 that takes focus (tabIndex -1)');
    if (!focusedOn(p, 'h2', CARD_TITLE())) wrong.push(`the opener is gone, so focus goes to the card's title; got ${focusedText(p)}`);
    assert(wrong.length === 0, `PL10 (${ADR} Decisions 5 and 11; design decision 37): ${wrong.join('; ')}`);
  });
});

test('PL11: already-element: the card closes and reads again; CH235 with Close alone, named CH240, and no tick', async () => {
  const G = makeGraph();
  await withPage({ graph: G, answers: { add: (call) => { G.words.get('tk-rover').in.push('tk-cat'); return addAnswer(G, call); } } }, async (p) => {
    const wrong = [];
    const nc = reads(p, 'nodeConcepts').length;
    await addTo(p, 'cat', 'PL11');
    if (formOf(p.env.tree)) wrong.push('the card closes');
    if (reads(p, 'nodeConcepts').length !== nc + 1) wrong.push('the card reads again');
    const t = toastOf(p.env.tree);
    if (!t) wrong.push('a toast');
    else {
      const want = plain(R(W().CH235, { concept: 'cat' }));
      if (flat(vtext(t)) !== `${want} ${W().CH64[0]}` && !flat(vtext(t)).startsWith(want)) wrong.push(`the toast reads ${show(want)}; got ${show(flat(vtext(t)))}`);
      if (linkNamed(t, W().CH34)) wrong.push('no "See the change": nothing changed');
      const close = buttonsIn(t);
      if (close.length !== 1 || nameOf(close[0]) !== R(W().CH240)) wrong.push(`"Close" alone, named "${R(W().CH240)}" (CH240); got ${show(close.map(nameOf))}`);
      if (ticks(t) !== 0) wrong.push('no tick on a "Nothing changed" toast (owner decision 3) [story 15: Toast\'s tick]');
    }
    if (!focusedOn(p, 'button', R(W().CH5))) wrong.push(`focus returns to the opener; got ${focusedText(p)}`);
    assert(wrong.length === 0, `PL11 (${ADR} Decisions 6 and 13; story criterion 3): ${wrong.join('; ')}`);
  });
});

test('PL12: fields that need a change: CH43 and CH73 in the card, cat\'s fields under CH231 with each problem under its input, focus on the first; the next add sends them', async () => {
  await withPage({ answers: { add: [CAT_FIELDS, null] } }, async (p) => {
    const wrong = [];
    await addTo(p, 'cat', 'PL12', 'house cats');
    const form = formOf(p.env.tree);
    assert(form, 'PL12: the add card stays open');
    const d = reads(p, 'describe');
    if (d.length !== 1 || d[0].query.get('concept') !== 'tk-cat' || d[0].query.get('pov') !== 'everyone') wrong.push(`describe-concept is read for cat, pov everyone; got ${show(d.map((c) => c.url))}`);
    const a = formAlert(p.env.tree);
    if (!a || panelTitle(a) !== W().CH43 || !flat(vtext(a)).includes(plain(R(W().CH73[0], { n: 2, concept: 'cat' })))) wrong.push(`the panel CH43 with CH73's form for 2 fields; got ${show(a && flat(vtext(a)))}`);
    if (!hasText(form, plain(R(W().CH231, { concept: 'cat' })))) wrong.push(`the caption CH231: ${show(plain(R(W().CH231, { concept: 'cat' })))}`);
    // FieldInput's own marks: a text input carries aria-invalid and aria-describedby; a yes-or-no field's radios carry
    // aria-invalid and its fieldset aria-describedby.
    const coatIn = visibleAll(form, (x) => x.type === 'input' && x.props.type === 'text' && String(x.props['aria-invalid']) === 'true');
    const indoorSet = visibleAll(form, (x) => x.type === 'fieldset' && visibleAll(x, (y) => y.type === 'input' && y.props.type === 'radio' && String(y.props['aria-invalid']) === 'true').length > 0);
    if (coatIn.length !== 1) wrong.push(`coat stands as one text input with aria-invalid; got ${coatIn.length}`);
    if (indoorSet.length !== 1) wrong.push(`indoor stands as one yes-or-no fieldset whose radios carry aria-invalid; got ${indoorSet.length}`);
    for (const x of [...coatIn, ...indoorSet]) {
      const ids = String(x.props['aria-describedby'] || '').split(/\s+/).filter(Boolean);
      const lines = visibleAll(form, (y) => ids.includes(y.props.id));
      if (!lines.some((l) => flat(vtext(l)).startsWith('Needs a change:'))) wrong.push(`${x.type} ${show(x.props.id)}: aria-describedby names its "Needs a change" line (CH45)`);
    }
    const f = lastFocus(p);
    if (!f || !['input', 'fieldset'].includes(f.type) || String(f.props['aria-invalid']) !== 'true') wrong.push(`focus goes to the first input with a problem; got ${focusedText(p)}`);
    if (flat(vtext(pickButton(conceptPick(p.env.tree)))) !== 'cat' || flat(vtext(pickButton(setPick(p.env.tree)))) !== 'house cats') wrong.push('the concept and the set stay chosen');
    if (buttonsIn(form).some((b) => /anyway/i.test(nameOf(b)))) wrong.push('no "Add anyway"');
    const coat = visibleAll(form, (x) => x.type === 'input' && String(x.props['aria-invalid']) === 'true' && x.props.type !== 'radio')[0];
    if (!coat) wrong.push('coat is a text input');
    else {
      await type(p, coat, 'tabby');
      await press(p, filledOf(formOf(p.env.tree)), 'the filled button again');
      const sent = adds(p);
      if (sent.length !== 2 || show(sent[1].body) !== show({ node: 'tk-rover', concept: 'tk-cat', set: 'tk-house-cats', fields: { coat: 'tabby' } })) wrong.push(`the next add sends the fields typed, nothing made up for indoor; got ${show(sent.map((c) => c.body))}`);
    }
    assert(wrong.length === 0, `PL12 (${ADR} Decision 7; story criterion 4): ${wrong.join('; ')}`);
  });
  await withPage({ answers: { add: CAT_FIELDS } }, async (p) => {
    await addTo(p, 'cat', 'PL12 (another concept)');
    await choose(p, 'pet', 'PL12 (another concept)');
    const form = formOf(p.env.tree);
    assert(!formAlert(p.env.tree) && !hasText(form, plain(R(W().CH231, { concept: 'cat' }))), `PL12 (${ADR} Decision 6): choosing another concept clears the fields and the panel of an earlier refusal`);
  });
});

test('PL13: the add\'s other refusals: name-in-use names the other element and opens it; held, unreached and any other code read as the shared panels; a 401 goes to the gate; the choices stay', async () => {
  const wrong = [];
  const holder = { tapestryKey: '51e0a7c9-0000-4000-8000-000000000001', name: 'Rover', key: null };
  const cases = [
    { what: 'name-in-use with holder [story 15: holder]', answer: refused(409, 'name-in-use', { input: 'node', holder }), title: R(W().CH232, { concept: 'cat' }), sentence: plain(R(W().CH233, { concept: 'cat', key: cut8(holder.tapestryKey) })), link: R(W().CH234) },
    { what: 'name-in-use without holder', answer: refused(409, 'name-in-use', { input: 'node' }), title: W().CH43, sentence: W().CH54, code: 'name-in-use' },
    { what: 'protected-concept', answer: refused(403, 'protected-concept', { concepts: ['tk-cat'] }), title: W().CH43, sentence: plain(fill(W().CH47, { concept: 'cat' })) },
    { what: 'a 500', answer: R500, title: words('CH506')[0], sentence: W().CH52, retry: true },
    { what: 'a failed fetch', answer: THROW, title: words('CH506')[0], sentence: W().CH52, retry: true },
    { what: 'made-elsewhere', answer: refused(409, 'made-elsewhere', { input: 'concept' }), title: W().CH43, sentence: W().CH54, code: 'made-elsewhere' },
  ];
  for (const c of cases) {
    await withPage({ answers: { add: [c.answer, null] } }, async (p) => {
      await addTo(p, 'cat', `PL13 (${c.what})`, 'house cats');
      const a = formAlert(p.env.tree);
      if (!a) { wrong.push(`${c.what}: a panel (role alert) at the top of the add card`); return; }
      if (panelTitle(a) !== c.title) wrong.push(`${c.what}: titled ${show(c.title)}; got ${show(panelTitle(a))}`);
      if (!flat(vtext(a)).includes(c.sentence)) wrong.push(`${c.what}: reads ${show(c.sentence)}; got ${show(flat(vtext(a)))}`);
      if (c.link) {
        if (!monoTexts(a).includes(cut8(holder.tapestryKey))) wrong.push(`${c.what}: the holder's key, cut to 8, in mono; got ${show(monoTexts(a))}`);
        const l = linkNamed(a, c.link);
        if (!l || !String(l.props.href).startsWith(nodePath(holder.tapestryKey))) wrong.push(`${c.what}: "${c.link}" (CH234) opens the other element; got ${show(l && l.props.href)}`);
        const ft = lastFocus(p);
        if (!ft || flat(vtext(ft)) !== c.title) wrong.push(`${c.what}: focus moves to the panel's title; got ${focusedText(p)}`);
      }
      // Checked before Try again: a retry the fake answers added closes the card (Decision 6), so the choices are read while
      // the refusal stands (fixed during implementation).
      if (flat(vtext(pickButton(conceptPick(p.env.tree)))) !== 'cat' || flat(vtext(pickButton(setPick(p.env.tree)))) !== 'house cats') wrong.push(`${c.what}: the concept and the set stay chosen`);
      if (c.code) {
        const det = buttonNamed(a, W().CH53[0]);
        if (!det) wrong.push(`${c.what}: "${W().CH53[0]}" (CH53)`);
        else { await press(p, det, 'CH53'); const a2 = formAlert(p.env.tree); if (!a2 || !monoTexts(a2).includes(c.code)) wrong.push(`${c.what}: CH53 opens the code alone, ${c.code}`); }
      }
      if (c.retry) {
        if (buttonNamed(a, W().X33[0])) wrong.push(`${c.what}: no "${W().X33[0]}"`);
        const reloadBtn = buttonNamed(a, words('CH507')[0]);
        if (!reloadBtn) wrong.push(`${c.what}: "${words('CH507')[0]}" (CH507)`);
        else {
          let reloads = 0;
          const prevReload = global.window.location.reload;
          global.window.location.reload = () => { reloads += 1; };
          try {
            await press(p, reloadBtn, 'Reload');
          } finally {
            global.window.location.reload = prevReload;
          }
          if (reloads !== 1 || adds(p).length !== 1) wrong.push(`${c.what}: Reload reloads with no second add; reloads=${reloads} adds=${adds(p).length}`);
        }
      }
      if (secretShown(p.env.tree)) wrong.push(`${c.what}: no page shows the operation's words or its name`);
    });
  }
  await withPage({ answers: { add: R401 } }, async (p) => {
    await addTo(p, 'cat', 'PL13 (401)');
    if (!p.status.includes(401)) wrong.push(`a 401 goes to the gate (onReadStatus 401); got ${show(p.status)}`);
  });
  assert(wrong.length === 0, `PL13 (${ADR} Decision 8; story criterion 5): ${wrong.join('; ')}`);
});

// ── PL14 to PL18: taking out ─────────────────────────────────────────────────────────────────────────────────────

test('PL14: taking out asks nothing, sends one POST of { node, concept }, and reads CH236 while it goes, the card\'s other controls aria-disabled', async () => {
  const h = hold();
  await withPage({ graph: twoGraph(), answers: { remove: h } }, async (p) => {
    const wrong = [];
    await takeOut(p, 'cat', 'PL14');
    const r = removes(p);
    if (r.length !== 1) wrong.push(`one take-out on the first press, nothing asked first; got ${r.length}`);
    else {
      if (!/application\/json/.test(String(r[0].type))) wrong.push('a POST of JSON');
      if (show(r[0].body) !== show({ node: 'tk-rover', concept: 'tk-cat' })) wrong.push(`the body is { node, concept }, no set; got ${show(r[0].body)}`);
    }
    const line = lineOf(p.env.tree, 'cat');
    const going = line && buttonNamed(line, R(W().CH236, { concept: 'cat' }));
    if (!going) wrong.push(`cat's control reads "${R(W().CH236, { concept: 'cat' })}" (CH236); the line reads ${show(line && flat(vtext(line)))}`);
    else {
      if (!ariaOff(going)) wrong.push('it takes aria-disabled');
      if (going.props.disabled === true) wrong.push('it stays focusable: aria-disabled, not disabled');
    }
    if (!ariaOff(headAdd(p.env.tree))) wrong.push('the head\'s CH5 takes aria-disabled');
    const dog = removeOf(p.env.tree, 'dog');
    if (!ariaOff(dog)) wrong.push('dog\'s CH6 takes aria-disabled');
    if (dog) await press(p, dog, 'dog\'s CH6 while the take-out goes');
    await press(p, headAdd(p.env.tree), 'CH5 while the take-out goes');
    if (removes(p).length !== 1 || formOf(p.env.tree)) wrong.push('presses on the card\'s other controls are ignored');
    if (cardsIn(p.env.tree).some((c) => hasClass(c, 'explorer-confirm-card'))) wrong.push('no confirm card');
    h.release(null);
    await calm(p);
    assert(wrong.length === 0, `PL14 (${ADR} Decision 9; story criterion 6): ${wrong.join('; ')}`);
  });
});

test('PL15: removed: the line goes, dog shows CH241, the kind line follows, the toast CH237 with CH238 naming the field in mono, and focus goes to the card\'s title', async () => {
  const wrong = [];
  await withPage({ graph: twoGraph() }, async (p) => {
    const nc = reads(p, 'nodeConcepts').length;
    const wd = reads(p, 'word').length;
    await takeOut(p, 'cat', 'PL15');
    if (reads(p, 'nodeConcepts').length !== nc + 1 || reads(p, 'word').length !== wd + 1) wrong.push('both reads run again');
    if (lineOf(p.env.tree, 'cat')) wrong.push('cat\'s line goes');
    if (!sayOf(lineOf(p.env.tree, 'dog'))) wrong.push('dog is the last concept now: CH241');
    if (kindText(p.env.tree) !== plain(fill(W().K5, { concept: 'dog' }))) wrong.push(`the kind line reads K5, ${show(plain(fill(W().K5, { concept: 'dog' })))}; got ${show(kindText(p.env.tree))}`);
    const t = toastOf(p.env.tree);
    const want = `${plain(R(W().CH237, { concept: 'cat' }))} ${plain(R(W().CH238[1], { concept: 'cat', field: 'coat' }))}`;
    if (!t || !flat(vtext(t)).startsWith(want)) wrong.push(`the toast reads ${show(want)}; got ${show(t && flat(vtext(t)))}`);
    if (t && !monoTexts(t).includes('coat')) wrong.push(`coat stands in mono; got ${show(monoTexts(t))}`);
    if (t && !linkNamed(t, W().CH34)) wrong.push('"See the change"');
    if (t && !buttonNamed(t, R(W().CH64[1]))) wrong.push('"Close" named CH64');
    if (t && ticks(t) !== 1) wrong.push('the tick');
    if (!focusedOn(p, 'h2', CARD_TITLE())) wrong.push(`focus goes to the card's title; got ${focusedText(p)}`);
  });
  const G = twoGraph();
  G.words.get('tk-rover').sections['tk-cat'] = { name: 'Rover', slug: 'rover' };
  await withPage({ graph: G }, async (p) => {
    await takeOut(p, 'cat', 'PL15 (no field)');
    const t = toastOf(p.env.tree);
    const want = plain(R(W().CH237, { concept: 'cat' }));
    if (!t || !flat(vtext(t)).startsWith(want) || flat(vtext(t)).includes('went too')) wrong.push(`with only name and slug, CH237 alone; got ${show(t && flat(vtext(t)))}`);
  });
  const G2 = twoGraph();
  G2.words.get('tk-rover').sections['tk-cat'] = { name: 'Rover', slug: 'rover', coat: 'tabby', indoor: true };
  await withPage({ graph: G2 }, async (p) => {
    await takeOut(p, 'cat', 'PL15 (two fields)');
    const t = toastOf(p.env.tree);
    const want = plain(R(W().CH238[0], { concept: 'cat', fields: 'coat and indoor' }));
    if (!t || !flat(vtext(t)).includes(want)) wrong.push(`two fields: CH238's many form, ${show(want)}; got ${show(t && flat(vtext(t)))}`);
  });
  assert(wrong.length === 0, `PL15 (${ADR} Decisions 5, 9 and 13; design decisions 36 and 37; story criteria 6 and 7): ${wrong.join('; ')}`);
});

test('PL16: already-removed: the card reads again; CH239 with Close alone, named CH240, and no tick; focus on the card\'s title', async () => {
  const G = twoGraph();
  await withPage({ graph: G, answers: { remove: (call) => { G.words.get('tk-rover').in = ['tk-dog']; return removeAnswer(G, call); } } }, async (p) => {
    const wrong = [];
    const nc = reads(p, 'nodeConcepts').length;
    await takeOut(p, 'cat', 'PL16');
    if (reads(p, 'nodeConcepts').length !== nc + 1) wrong.push('the card reads again');
    const t = toastOf(p.env.tree);
    const want = plain(R(W().CH239, { concept: 'cat' }));
    if (!t || !flat(vtext(t)).startsWith(want)) wrong.push(`the toast reads ${show(want)}; got ${show(t && flat(vtext(t)))}`);
    if (t && linkNamed(t, W().CH34)) wrong.push('no "See the change"');
    if (t && (buttonsIn(t).length !== 1 || nameOf(buttonsIn(t)[0]) !== R(W().CH240))) wrong.push(`Close alone, named CH240; got ${show(buttonsIn(t).map(nameOf))}`);
    if (t && ticks(t) !== 0) wrong.push('no tick [story 15: Toast\'s tick]');
    if (!focusedOn(p, 'h2', CARD_TITLE())) wrong.push(`focus goes to the card's title; got ${focusedText(p)}`);
    assert(wrong.length === 0, `PL16 (${ADR} Decisions 9 and 13; story criterion 6): ${wrong.join('; ')}`);
  });
});

test('PL17: firmware-membership and author-claim: the panel under the lines with CH48\'s title and CH336 followed by CH330, or CH243, no way on, and that line\'s CH6 gone for the visit', async () => {
  const wrong = [];
  // firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 5 and § 6): firmware-membership reads CH336 in the retired sentence's
  // place, followed by CH330 for the owner. The take-out goes while the page reads safety on (the context's default,
  // locked, with the owner's role for LockLine), so no CH340 (the ADR's sub-choice 3).
  const cases = [
    ['firmware-membership', refused(409, 'firmware-membership', { input: 'node' }), plain(R(W().CH336, { concept: 'cat' })), { role: 'owner' }],
    ['author-claim', refused(409, 'author-claim', { input: 'node', author: OTHER }), plain(R(W().CH243, { concept: 'cat', author: cut8(OTHER) })), null],
  ];
  for (const [code, answer, sentence, safety] of cases) {
    await withPage({ graph: twoGraph(), answers: { remove: [answer, null] }, ...(safety ? { safety } : {}) }, async (p) => {
      await takeOut(p, 'cat', `PL17 (${code})`);
      const a = cardAlert(p.env.tree);
      if (!a) { wrong.push(`${code}: a panel (role alert) in the card`); return; }
      if (panelTitle(a) !== R(W().CH48[0], { concept: 'cat' })) wrong.push(`${code}: titled CH48's title; got ${show(panelTitle(a))}`);
      if (!flat(vtext(a)).includes(sentence)) wrong.push(`${code}: reads ${show(sentence)}; got ${show(flat(vtext(a)))}`);
      if (safety) {
        const lw = lockLineWrong(a, sentence);
        if (lw) wrong.push(`${code}: ${lw}`);
        if (squash(vtext(a)).includes(squash(W().CH340))) wrong.push(`${code}: no CH340: the take-out went while the page read safety on (${ADR_SAFETY}, sub-choice 3)`);
        const ways = buttonsIn(a).filter((b) => nameOf(b) !== W().CH330);
        if (ways.length || linksIn(a).length) wrong.push(`${code}: no way on, CH330 aside; got ${show([...ways, ...linksIn(a)].map(nameOf))}`);
      } else if (buttonsIn(a).length || linksIn(a).length) wrong.push(`${code}: no way on`);
      const card = cardOfConcepts(p.env.tree);
      const last = linesOf(p.env.tree).pop();
      const types = wordTypes(p.env.tree);
      if (!last || !types || !(order(card, last) < order(card, a) && order(card, a) < order(card, types))) wrong.push(`${code}: the panel stands under the lines and above the word types`);
      const ft = lastFocus(p);
      if (!ft || flat(vtext(ft)) !== R(W().CH48[0], { concept: 'cat' })) wrong.push(`${code}: focus moves to the panel's title; got ${focusedText(p)}`);
      if (!lineOf(p.env.tree, 'cat')) wrong.push(`${code}: Rover stays in cat`);
      if (removeOf(p.env.tree, 'cat')) wrong.push(`${code}: cat's line shows no CH6 from now on`);
      if (sayOf(lineOf(p.env.tree, 'cat'))) wrong.push(`${code}: and no CH241 in its place`);
      if (!removeOf(p.env.tree, 'dog')) wrong.push(`${code}: dog keeps its CH6`);
      await addTo(p, 'pet', `PL17 (${code}, a re-read)`);
      if (!lineOf(p.env.tree, 'pet')) wrong.push(`${code}: guard: the add of pet read the card again`);
      if (removeOf(p.env.tree, 'cat')) wrong.push(`${code}: cat's CH6 stays gone through a re-read, for the visit`);
      if (cardAlert(p.env.tree)) wrong.push(`${code}: the panel goes when the next change starts`);
    });
  }
  await withPage({ graph: twoGraph() }, async (p) => {
    if (!removeOf(p.env.tree, 'cat')) wrong.push('a new visit (a reload) brings cat\'s CH6 back');
  });
  assert(wrong.length === 0, `PL17 (${ADR} Decisions 1 and 10; story criterion 8; CH336 and its lock line, ${ADR_SAFETY} § 5 and § 6): ${wrong.join('; ')}`);
});

test('PL18: other-concept, last-concept, held, unreached and any other code each read as Decision 10\'s table, and keep the line\'s CH6', async () => {
  const wrong = [];
  const other = { tapestryKey: 'tk-dog', name: 'dog' };
  const via = { tapestryKey: 'tk-house-cats', name: 'house cats' };
  await withPage({ graph: twoGraph(), answers: { remove: [refused(409, 'other-concept', { input: 'concept', other, via }), null] } }, async (p) => {
    await takeOut(p, 'cat', 'PL18 (other-concept)');
    const a = cardAlert(p.env.tree);
    const sentence = plain(R(W().CH244, { concept: 'cat', other: 'dog', set: 'house cats' }));
    if (!a || panelTitle(a) !== R(W().CH48[0], { concept: 'cat' }) || !flat(vtext(a)).includes(sentence)) wrong.push(`other-concept: CH48's title and CH244, ${show(sentence)}; got ${show(a && flat(vtext(a)))}`);
    const way = a && buttonNamed(a, R(W().CH6, { concept: 'dog' }));
    if (!way) wrong.push('other-concept: its way on is "Remove Rover from dog" (CH6)');
    if (!removeOf(p.env.tree, 'cat')) wrong.push('other-concept: cat keeps its CH6');
    if (way) {
      await press(p, way, 'the panel\'s CH6');
      const r = removes(p);
      if (r.length !== 2 || show(r[1].body) !== show({ node: 'tk-rover', concept: 'tk-dog' })) wrong.push(`other-concept: the panel's CH6 presses dog's take-out; got ${show(r.map((c) => c.body))}`);
    }
  });
  const G = twoGraph();
  await withPage({ graph: G, answers: { remove: [() => { G.words.get('tk-rover').in = ['tk-cat']; return refused(409, 'last-concept', { rule: 'node-has-a-concept' }); }, null] } }, async (p) => {
    const nc = reads(p, 'nodeConcepts').length;
    await takeOut(p, 'cat', 'PL18 (last-concept)');
    const a = cardAlert(p.env.tree);
    const sentence = plain(R(W().CH48[1], { concept: 'cat', kind: 'word' }));
    if (!a || panelTitle(a) !== R(W().CH48[0], { concept: 'cat' }) || !flat(vtext(a)).includes(sentence)) wrong.push(`last-concept: CH48 as Refused draws it, ${show(sentence)}; got ${show(a && flat(vtext(a)))}`);
    const names = a ? buttonsIn(a).map(nameOf) : [];
    if (show(names) !== show([R(W().CH5), R(W().CH14)])) wrong.push(`last-concept: CH5 then CH14; got ${show(names)}`);
    if (reads(p, 'nodeConcepts').length !== nc + 1) wrong.push('last-concept: the card reads the graph again');
    if (lineOf(p.env.tree, 'dog')) wrong.push('last-concept: after the re-read, dog\'s line is gone');
    if (!sayOf(lineOf(p.env.tree, 'cat'))) wrong.push('last-concept: cat is the last now, with CH241');
    const add = a && buttonNamed(a, R(W().CH5));
    if (add) { await press(p, add, 'the panel\'s CH5'); if (!formOf(p.env.tree)) wrong.push('last-concept: the panel\'s CH5 opens the add card'); }
  });
  const shared = [
    ['protected-concept', refused(403, 'protected-concept', { concepts: ['tk-cat'] }), W().CH43, plain(fill(W().CH47, { concept: 'cat' })), null],
    ['a 500', R500, words('CH506')[0], W().CH52, 'retry'],
    ['a failed fetch', THROW, words('CH506')[0], W().CH52, 'retry'],
    ['reserved-key', refused(409, 'reserved-key', { input: 'concept' }), W().CH43, W().CH54, 'code'],
    ['other-concept without other', refused(409, 'other-concept', { input: 'concept' }), W().CH43, W().CH54, 'code'],
  ];
  for (const [what, answer, title, sentence, way] of shared) {
    await withPage({ graph: twoGraph(), answers: { remove: [answer, null] } }, async (p) => {
      await takeOut(p, 'cat', `PL18 (${what})`);
      const a = cardAlert(p.env.tree);
      if (!a || panelTitle(a) !== title || !flat(vtext(a)).includes(sentence)) { wrong.push(`${what}: titled ${show(title)}, reading ${show(sentence)}; got ${show(a && flat(vtext(a)))}`); return; }
      if (!removeOf(p.env.tree, 'cat')) wrong.push(`${what}: cat keeps its CH6`);
      if (way === 'retry') {
        if (buttonNamed(a, W().X33[0])) wrong.push(`${what}: no "Try again"`);
        const reloadBtn = buttonNamed(a, words('CH507')[0]);
        if (!reloadBtn) wrong.push(`${what}: "Reload"`);
        else {
          let reloads = 0;
          const prevReload = global.window.location.reload;
          global.window.location.reload = () => { reloads += 1; };
          try {
            await press(p, reloadBtn, 'Reload');
          } finally {
            global.window.location.reload = prevReload;
          }
          if (reloads !== 1 || removes(p).length !== 1) wrong.push(`${what}: Reload reloads with no second take-out; reloads=${reloads} removes=${removes(p).length}`);
        }
      }
      if (way === 'code') {
        const det = buttonNamed(a, W().CH53[0]);
        if (!det) wrong.push(`${what}: CH53`);
        else { await press(p, det, 'CH53'); const a2 = cardAlert(p.env.tree); if (!a2 || !monoTexts(a2).includes(answer.body.code)) wrong.push(`${what}: CH53 opens the code alone`); }
      }
      if (secretShown(p.env.tree)) wrong.push(`${what}: no page shows the operation's words or its name`);
    });
  }
  await withPage({ graph: twoGraph(), answers: { remove: [refused(409, 'reserved-key', { input: 'concept' }), null] } }, async (p) => {
    await takeOut(p, 'cat', 'PL18 (the next change)');
    await openAdd(p, 'PL18 (the next change)');
    if (cardAlert(p.env.tree)) wrong.push('the panel goes when the next change starts (the add card opening)');
  });
  assert(wrong.length === 0, `PL18 (${ADR} Decisions 10 and 11; story criteria 7 and 8): ${wrong.join('; ')}`);
});

// ── PL19: a move in two steps ────────────────────────────────────────────────────────────────────────────────────

test('PL19: a move in two steps: Rover in dog alone, added to cat from CH241\'s CH5, then taken out of dog, is in cat alone with CH241', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await press(p, buttonNamed(waysOf(sayOf(lineOf(p.env.tree, 'dog'))), R(W().CH5)), 'CH241\'s CH5');
    await choose(p, 'cat', 'PL19');
    await press(p, filledOf(formOf(p.env.tree)), 'the filled button');
    if (!removeOf(p.env.tree, 'dog') || !removeOf(p.env.tree, 'cat')) wrong.push('after the add, both lines carry CH6');
    await takeOut(p, 'dog', 'PL19');
    if (lineOf(p.env.tree, 'dog') || !lineOf(p.env.tree, 'cat')) wrong.push('cat alone');
    if (!sayOf(lineOf(p.env.tree, 'cat'))) wrong.push('cat, the last, with CH241');
    if (kindText(p.env.tree) !== plain(fill(W().K5, { concept: 'cat' }))) wrong.push(`the kind line reads K5 with cat; got ${show(kindText(p.env.tree))}`);
    const w = writes(p);
    if (show(w.map((c) => c.kind)) !== show(['add', 'remove'])) wrong.push(`an add, then a take-out; got ${show(w.map((c) => c.kind))}`);
    assert(wrong.length === 0, `PL19 (story criterion 9; guide decision 20): ${wrong.join('; ')}`);
  });
});

// ── PL20: the files ──────────────────────────────────────────────────────────────────────────────────────────────

/** The body of the rule whose selector list is exactly `sel` (with or without the .explorer scope), outside or inside a
 *  @media block. */
function ruleBody(css, sel) {
  for (const s of [`.explorer ${sel}`, sel]) {
    const re = new RegExp(`(^|[}\\s;])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}\\s*\\{([^}]*)\\}`, 'm');
    const m = css.match(re);
    if (m) return m[2];
  }
  return null;
}
/** Every @media (max-width: 1023px) block's content. */
function narrowBlocks(css) {
  const out = [];
  const re = /@media\s*\(max-width:\s*1023px\)\s*\{/g;
  let m;
  while ((m = re.exec(css))) {
    let depth = 1;
    let i = re.lastIndex;
    for (; i < css.length && depth; i++) { if (css[i] === '{') depth++; else if (css[i] === '}') depth--; }
    out.push(css.slice(re.lastIndex, i - 1));
  }
  return out;
}
const decl = (body, prop2, value) => !!body && new RegExp(`(^|;|\\s)${prop2}\\s*:\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}\\s*(;|$)`).test(body.trim());

test('PL20: explorer.css carries PlaceInConcept.dc.html\'s rules as .explorer-place-*, its narrow block with the text fix, tokens alone and no motion; the shared pieces the ADR names', () => {
  const css = fs.readFileSync(CSS, 'utf8');
  const drawing = fs.readFileSync(DRAWING, 'utf8');
  const wrong = [];
  // The drawing's own rules, each pinned to its line in PlaceInConcept.dc.html's <style> block.
  const pins = [
    ['.pc-line', 28, '.explorer-place-line', [['display', 'flex'], ['flex-wrap', 'wrap'], ['align-items', 'center'], ['gap', '0 var(--space-2)'], ['padding-right', 'var(--space-4)']]],
    ['.pc-text', 29, '.explorer-place-text', [['flex', '1 1 320px'], ['display', 'flex'], ['flex-wrap', 'wrap'], ['gap', '0 var(--space-2)']]],
    ['.pc-say', 31, '.explorer-place-say', [['flex', '1 1 100%'], ['max-width', 'var(--container-prose)'], ['margin-top', 'var(--space-1)']]],
    ['.pc-ways', 33, '.explorer-place-ways', [['display', 'flex'], ['flex-wrap', 'wrap'], ['align-items', 'center'], ['gap', '0 var(--space-2)']]],
    ['.pc-add', 35, '.explorer-place-form', [['margin-right', 'var(--space-4)'], ['padding', 'var(--space-4)'], ['border', '1px solid hsl(var(--border))'], ['border-radius', 'var(--radius-lg)'], ['gap', 'var(--space-4)']]],
    ['.pc-pick', 36, '.explorer-place-pick', [['max-width', '480px']]],
  ];
  const lines = drawing.split(NL);
  for (const [pc, at, built, props] of pins) {
    if (!lines[at - 1] || !lines[at - 1].startsWith(`${pc}{`)) { wrong.push(`guard: PlaceInConcept.dc.html line ${at} is the rule ${pc}; got ${show(lines[at - 1])}`); continue; }
    const body = ruleBody(css, built);
    if (!body) { wrong.push(`explorer.css has a rule for ${built} (the drawing's ${pc}, line ${at})`); continue; }
    for (const [k, v] of props) if (!decl(body, k, v)) wrong.push(`${built} { ${k}: ${v} } as the drawing's ${pc} (line ${at})`);
  }
  if (!lines[36] || !lines[36].includes('max-height:352px')) wrong.push(`guard: PlaceInConcept.dc.html line 37 is .pc-list with max-height:352px; got ${show(lines[36])}`);
  if (!/\.explorer-place-pick[^{]*\.explorer-chooser-rows\s*\{[^}]*max-height:\s*352px/.test(css)) wrong.push('the place chooser\'s list scrolls at 352 px, scoped over .explorer-chooser-rows (the drawing\'s .pc-list, line 37)');
  if (!/\.explorer-place-[\w-]*\[aria-expanded="true"\][^{]*\{[^}]*hsl\(var\(--foreground\)\)[^}]*font-weight|\[aria-expanded="true"\]\.explorer-place-[\w-]*[^{]*\{[^}]*hsl\(var\(--foreground\)\)[^}]*font-weight|\.explorer-place[\w-]*[^{]*\[aria-expanded="true"\][^{]*\{[^}]*hsl\(var\(--foreground\)\)[^}]*font-weight/.test(css)) wrong.push('the open opener takes the body colour and semibold under .explorer-place-* on [aria-expanded="true"] (the drawing\'s .tc[aria-pressed="true"], line 17)');
  // The narrow block: line 49 of the drawing, the Explorer's one narrow rule.
  if (!lines[48] || !lines[48].startsWith('@media (max-width:1023px){.pc-line{flex-direction:column;align-items:flex-start}.pc-text{flex:none;width:100%}')) wrong.push(`guard: PlaceInConcept.dc.html line 49 is its narrow block with the .pc-text fix; got ${show(lines[48])}`);
  const narrow = narrowBlocks(css).find((b) => /\.explorer-place-line/.test(b)) || null;
  if (!narrow) wrong.push('a @media (max-width: 1023px) block holds the .explorer-place-* narrow rules');
  else {
    const nLine = ruleBody(narrow, '.explorer-place-line');
    if (!decl(nLine, 'flex-direction', 'column') || !decl(nLine, 'align-items', 'flex-start')) wrong.push(`under 1024 px, .explorer-place-line is a column, flush at the left; got ${show(nLine)}`);
    const nText = ruleBody(narrow, '.explorer-place-text');
    if (!decl(nText, 'flex', 'none') || !decl(nText, 'width', '100%')) wrong.push(`under 1024 px, .explorer-place-text { flex: none; width: 100% }, else it stands 320 px tall (${ADR} Decision 13, the narrow-width fix); got ${show(nText)}`);
    const nSay = ruleBody(narrow, '.explorer-place-say');
    if (!decl(nSay, 'flex', 'none') || !decl(nSay, 'width', '100%')) wrong.push(`under 1024 px, .explorer-place-say { flex: none; width: 100% }; got ${show(nSay)}`);
    if (!/padding-left:\s*0/.test(narrow)) wrong.push('under 1024 px, a line\'s control falls flush at its left edge (padding-left: 0)');
  }
  const at = css.indexOf('.explorer-place-');
  const block = at < 0 ? '' : css.slice(at);
  const colors = block.match(/#[0-9a-fA-F]{3,8}\b|rgba?\((?!var\()|hsla?\((?!var\()/g) || [];
  if (colors.length) wrong.push(`the place block uses tokens alone; got ${show(colors)}`);
  if (/transition|animation/.test(block)) wrong.push('no motion in the place block');
  const src = (f) => (fs.existsSync(path.join(EXPLORER, f)) ? fs.readFileSync(path.join(EXPLORER, f), 'utf8') : '');
  if (!/export\s+(function|const)\s+ChooserCard\b/.test(src('Chooser.jsx'))) wrong.push('Chooser.jsx exports ChooserCard');
  for (const f of ['PickButton.jsx', 'ConceptFieldInputs.jsx']) if (!fs.existsSync(path.join(EXPLORER, f))) wrong.push(`${f} exists`);
  if (!/function ChangeFailure\(\{[^}]*\bsentence\b[^}]*\bways\b|function ChangeFailure\(\{[^}]*\bways\b[^}]*\bsentence\b/.test(src('ChangeFailure.jsx'))) wrong.push('ChangeFailure takes sentence and ways');
  if (!/function Toast\(\{[^}]*\btick\b|\btick\b[^;\n]*=\s*toast/.test(src('Toast.jsx'))) wrong.push('Toast takes tick [story 15]');
  if (!/function ChangeForm\(\{[^}]*\bclassName\b/.test(src('ChangeForm.jsx'))) wrong.push('ChangeForm takes className [story 15]');
  assert(wrong.length === 0, `PL20 (${ADR} Decisions 6, 10 and 13; PlaceInConcept.dc.html's <style>, lines 13 to 50): ${wrong.join('; ')}`);
});

// ── PL21: one busy state across add, take-out and move (review 2) ─────────────────────────────────────────────────

const moveWords = (id) => words(id)[0];
const moveCardOf = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-move-element'))[0] || null;
const movePanelOf = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-move-element-failure'))[0] || null;
const moves = (p) => p.f.calls.filter((c) => c.kind === 'move');
/** A page over twoGraph whose moves read is movesOf that graph, with the other answers given. */
const withMoves = (answers) => { const G = twoGraph(); return { graph: G, answers: { moves: movesOf(G), ...answers } }; };
/** Move Rover out of `from` to `to`: its control (CH127), the move card's chooser (CH129), then the filled CH131. */
async function moveTo(p, from, to, what) {
  const name = R(moveWords('CH127'), { set: from });
  const control = buttonNamed(cardOfConcepts(p.env.tree), name);
  assert(control, `${what}: the card holds "${name}" (CH127, story 10); its buttons: ${show(buttonsIn(cardOfConcepts(p.env.tree)).map(nameOf))}`);
  await press(p, control, `"${name}"`);
  const cb = visibleAll(moveCardOf(p.env.tree), (x) => hasClass(x, 'explorer-chooser-button'))[0];
  assert(cb, `${what}: the move card holds the chooser button "${moveWords('CH129')}" (CH129)`);
  await press(p, cb, `"${moveWords('CH129')}"`);
  const row = visibleAll(moveCardOf(p.env.tree), (x) => hasClass(x, 'explorer-chooser-row')).find((x) => flat(vtext(x, (y) => hasClass(y, 'explorer-chooser-key') || hasClass(y, 'caption'))) === to);
  assert(row, `${what}: the move card's chooser lists ${to}`);
  await press(p, row, to);
  const filled = buttonNamed(moveCardOf(p.env.tree), R(moveWords('CH131'), { to }));
  assert(filled, `${what}: the move card holds the filled "${R(moveWords('CH131'), { to })}" (CH131)`);
  await press(p, filled, 'the move card\'s filled button');
  return p.env.tree;
}

test('PL21: one busy state: while a move goes the add card is off and sends no add, its refusal\'s Try again too; the take-out and move panels\' Try again wait while any change goes', async () => {
  const wrong = [];
  const addCard = (tree) => [['the concept button', pickButton(conceptPick(tree))], ['the set button', pickButton(setPick(tree))], ['the filled button', filledOf(formOf(tree))], ['Cancel', cancelOf(tree)]];
  // 1. The add card, open with farm chosen, while a move goes (Blocking 1).
  const h1 = hold();
  await withPage(withMoves({ move: h1 }), async (p) => {
    await openAdd(p, 'PL21 (add card)');
    await choose(p, 'farm', 'PL21 (add card)');
    assert(addCard(p.env.tree).every(([, b]) => b && !isOff(b)), `PL21 (add card): before the move, the add card's controls are live; got ${show(addCard(p.env.tree).map(([w, b]) => [w, !!b && isOff(b)]))}`);
    await moveTo(p, 'house cats', 'barn cats', 'PL21 (add card)');
    assert(moves(p).length === 1 && formOf(p.env.tree), 'PL21 (add card): one move-element is out, and the add card is still open');
    for (const [what, b] of addCard(p.env.tree)) if (!b || !isOff(b)) wrong.push(`add card: ${what} is disabled or aria-disabled while a move goes`);
    await press(p, filledOf(formOf(p.env.tree)), `"${R(W().CH229[0], { concept: 'farm' })}" while a move goes`);
    if (adds(p).length) wrong.push(`add card: "${R(W().CH229[0], { concept: 'farm' })}" pressed while a move goes sends no add-to-concept; got ${adds(p).length}`);
    h1.release(null);
    await calm(p);
    if (formOf(p.env.tree) && isOff(filledOf(formOf(p.env.tree)))) wrong.push('add card: once the move is in, its filled button is live again');
  });
  // 2. The add refusal (unreached, CH52) shows Reload and no Try again while a move goes.
  const h2 = hold();
  await withPage(withMoves({ move: h2, add: [R500, null] }), async (p) => {
    await openAdd(p, 'PL21 (add refusal)');
    await choose(p, 'farm', 'PL21 (add refusal)');
    await press(p, filledOf(formOf(p.env.tree)), 'the add card\'s filled button');
    assert(formAlert(p.env.tree) && buttonNamed(formAlert(p.env.tree), words('CH507')[0]) && !buttonNamed(formAlert(p.env.tree), W().X33[0]), `PL21 (add refusal): a 500 shows "${words('CH507')[0]}" and no "${W().X33[0]}"`);
    await moveTo(p, 'house cats', 'barn cats', 'PL21 (add refusal)');
    const r = formAlert(p.env.tree) && buttonNamed(formAlert(p.env.tree), words('CH507')[0]);
    if (!r || buttonNamed(formAlert(p.env.tree), W().X33[0])) wrong.push('add refusal: shows Reload and no Try again while a move goes');
    else {
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try { await press(p, r, 'Reload'); } finally { global.window.location.reload = prevReload; }
      if (reloads !== 1 || adds(p).length !== 1) wrong.push(`add refusal: Reload sends no extra add; reloads=${reloads} adds=${adds(p).length}`);
    }
    h2.release(null);
    await calm(p);
  });
  // 3. The take-out panel (unreached, CH52) shows Reload and no Try again while a move goes.
  const h3 = hold();
  await withPage(withMoves({ move: h3, remove: [R500, null] }), async (p) => {
    await takeOut(p, 'dog', 'PL21 (take-out panel)');
    assert(cardAlert(p.env.tree) && buttonNamed(cardAlert(p.env.tree), words('CH507')[0]) && !buttonNamed(cardAlert(p.env.tree), W().X33[0]), `PL21 (take-out panel): a 500 shows "${words('CH507')[0]}" and no "${W().X33[0]}"`);
    await moveTo(p, 'house cats', 'barn cats', 'PL21 (take-out panel)');
    const r = cardAlert(p.env.tree) && buttonNamed(cardAlert(p.env.tree), words('CH507')[0]);
    if (!r || buttonNamed(cardAlert(p.env.tree), W().X33[0])) wrong.push('take-out panel: shows Reload and no Try again while a move goes');
    else {
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try { await press(p, r, 'Reload'); } finally { global.window.location.reload = prevReload; }
      if (reloads !== 1 || removes(p).length !== 1) wrong.push(`take-out panel: Reload sends no extra remove; reloads=${reloads} removes=${removes(p).length}`);
    }
    h3.release(null);
    await calm(p);
  });
  // 4. The move panel (unreached, CH52) shows Reload and no Try again while a take-out or add goes.
  for (const by of ['take-out', 'add']) {
    const h4 = hold();
    const answers = { move: [R500, null], ...(by === 'take-out' ? { remove: h4 } : { add: h4 }) };
    await withPage(withMoves(answers), async (p) => {
      if (by === 'add') { await openAdd(p, 'PL21 (move panel)'); await choose(p, 'farm', 'PL21 (move panel)'); }
      await moveTo(p, 'house cats', 'barn cats', `PL21 (move panel, ${by})`);
      assert(movePanelOf(p.env.tree) && buttonNamed(movePanelOf(p.env.tree), words('CH507')[0]) && !buttonNamed(movePanelOf(p.env.tree), W().X33[0]), `PL21 (move panel, ${by}): a 500 shows "${words('CH507')[0]}" and no "${W().X33[0]}"`);
      if (by === 'take-out') await takeOut(p, 'dog', 'PL21 (move panel)');
      else await press(p, filledOf(formOf(p.env.tree)), 'the add card\'s filled button');
      assert((by === 'take-out' ? removes(p) : adds(p)).length === 1, `PL21 (move panel, ${by}): the ${by} is out`);
      const r = movePanelOf(p.env.tree) && buttonNamed(movePanelOf(p.env.tree), words('CH507')[0]);
      if (!r || buttonNamed(movePanelOf(p.env.tree), W().X33[0])) wrong.push(`move panel: shows Reload and no Try again while ${by === 'add' ? 'an' : 'a'} ${by} goes`);
      else {
        let reloads = 0;
        const prevReload = global.window.location.reload;
        global.window.location.reload = () => { reloads += 1; };
        try { await press(p, r, 'Reload'); } finally { global.window.location.reload = prevReload; }
        if (reloads !== 1 || moves(p).length !== 1) wrong.push(`move panel: Reload sends no extra move; reloads=${reloads} moves=${moves(p).length}`);
      }
      h4.release(null);
      await calm(p);
    });
  }
  assert(wrong.length === 0, `PL21 (review 2 Blocking 1 and R2.1; story Deviation 15; ${ADR} Decision 6; ADR tapestry-explorer-change/0010 Decision 6): ${wrong.join('; ')}`);
});

// ── PS1: the page follows a change of the switch (story firmware-safety-switch #3) ──────────────────────────────────

test('PS1: a change of firmware safety (version 1) drops the firmware-membership refusal, so cat\'s line shows CH6 again; an author-claim refusal stays for the visit', async () => {
  const wrong = [];
  await withPage({ graph: twoGraph(), answers: { remove: [refused(409, 'firmware-membership', { input: 'node' }), null] }, safety: { role: 'owner' } }, async (p) => {
    await takeOut(p, 'cat', 'PS1 (firmware-membership)');
    assert(!removeOf(p.env.tree, 'cat'), 'PS1: guard: the firmware-membership refusal took cat\'s CH6 away for the visit, as PL17 has it');
    await setSafety(p, { locked: false, on: false, version: 1 });
    const cat = lineOf(p.env.tree, 'cat');
    if (!cat) wrong.push('firmware-membership: Rover is still in cat');
    else if (!removeOf(p.env.tree, 'cat')) wrong.push(`firmware-membership: once version rises, cat's line shows "${R(W().CH6, { concept: 'cat' })}" (CH6) again (${ADR_SAFETY} § 4: WordPage drops every entry whose code is in LOCK_CODES from placing.refused); cat's line reads ${show(flat(vtext(cat)))}`);
  });
  await withPage({ graph: twoGraph(), answers: { remove: [refused(409, 'author-claim', { input: 'node', author: OTHER }), null] }, safety: { role: 'owner' } }, async (p) => {
    await takeOut(p, 'cat', 'PS1 (author-claim)');
    assert(!removeOf(p.env.tree, 'cat'), 'PS1: guard: the author-claim refusal took cat\'s CH6 away for the visit, as PL17 has it');
    const before = reads(p, 'word').length;
    await setSafety(p, { locked: false, on: false, version: 1 });
    if (reads(p, 'word').length <= before) wrong.push(`author-claim: the path under test ran: once version rises, the page reads itself again quietly (list-validation-nodes; ${ADR_SAFETY} § 4: WordPage calls refreshWord()); got ${reads(p, 'word').length - before} more`);
    else if (removeOf(p.env.tree, 'cat')) wrong.push(`author-claim: cat's CH6 stays gone for the visit, since author-claim is not one of LOCK_CODES (${ADR_SAFETY} § 4: only those entries drop)`);
  });
  assert(wrong.length === 0, `PS1 (story AC-5; ${ADR_SAFETY} § 4): ${wrong.join('; ')}`);
});

// An answer the graph gives when it can't confirm a commit: the change may be there or not.
const UNKNOWN_WORDS = 'The write commit could not be confirmed, so the change may or may not be saved. Look in graph history before you try again.';
const UNKNOWN = { __status: 500, body: { success: false, code: 'outcome-unknown', error: UNKNOWN_WORDS } };
/** What is wrong with the panel of such an answer: its title, its sentence, and no "Try again". */
function unknownWrong(panel, retry) {
  if (!panel) return ['a failure panel'];
  const words = flat(vtext(panel));
  return [
    ...(words.includes('Outcome unknown') && words.includes(UNKNOWN_WORDS) ? [] : [`titled "Outcome unknown", with the graph's sentence; got ${show(words)}`]),
    ...(buttonNamed(panel, retry) ? ['no "Try again"'] : []),
  ];
}

test('PL22: an add or a take-out whose commit is not confirmed: the panel says so, with no Try again, and the card reads the word again, showing what the graph holds', async () => {
  const wrong = [];
  for (const saved of [true, false]) {
    const G = twoGraph();
    await withPage({ graph: G, answers: { remove: () => { if (saved) G.words.get('tk-rover').in = ['tk-dog']; return UNKNOWN; } } }, async (p) => {
      const what = `take-out, ${saved ? 'saved' : 'not saved'}`;
      const nc = reads(p, 'nodeConcepts').length;
      await takeOut(p, 'cat', `PL22 (${what})`);
      for (const w of unknownWrong(cardAlert(p.env.tree), W().X33[0])) wrong.push(`${what}: ${w}`);
      if (reads(p, 'nodeConcepts').length !== nc + 1) wrong.push(`${what}: the card reads again`);
      if (!!lineOf(p.env.tree, 'cat') === saved) wrong.push(`${what}: cat's line ${saved ? 'is gone' : 'stays'}`);
      if (removes(p).length !== 1) wrong.push(`${what}: one POST`);
    });
    const A = makeGraph();
    await withPage({ graph: A, answers: { add: () => { if (saved) A.words.get('tk-rover').in = ['tk-dog', 'tk-cat']; return UNKNOWN; } } }, async (p) => {
      const what = `add, ${saved ? 'saved' : 'not saved'}`;
      const nc = reads(p, 'nodeConcepts').length;
      await addTo(p, 'cat', `PL22 (${what})`);
      for (const w of unknownWrong(formAlert(p.env.tree), W().X33[0])) wrong.push(`${what}: ${w}`);
      if (reads(p, 'nodeConcepts').length !== nc + 1) wrong.push(`${what}: the card reads again`);
      if (!!lineOf(p.env.tree, 'cat') !== saved) wrong.push(`${what}: cat's line ${saved ? 'shows' : 'does not show'}`);
    });
  }
  assert(wrong.length === 0, `PL22: ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #19: place a word in a concept, and take it out (the page)${NL}`);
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
