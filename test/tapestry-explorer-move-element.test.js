'use strict';
/**
 * tapestry-explorer-change #10: move an element from one set of a concept to another, from the card "Concepts {name} is
 * an element of" on a word's page, rendered in Node from the outside. Who sees "Move {name} to another set" (CH11, its
 * accessible name CH127) and beside which sets; the move card (CH128 to CH131, CH27) with its set chooser (CH129, CH30,
 * X183, CH143); moved and already moved (CH132, CH133, CH34, CH64); refused (CH134 to CH136, CH47, CH52 to CH54, X33);
 * a press while a call is out; and the looks in source.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/10-move-an-element.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0010-move-an-element.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/10-move-an-element.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-delete-node.test.js's (the stand-in router that keeps a navigation's
 * state, the design system's Button and Card, the window, the tree readers, the recorded focus and the stand-in for
 * ExplorerPage with its toast), copied as each page suite copies it, with its fake graph replaced. fetch answers, by kind:
 *   - 'word'         GET  list-validation-nodes   Rover's head: node, concepts (dog, pet, word), place
 *   - 'nodeConcepts' GET  list-node-concepts      Rover's concepts and the sets that hold it directly, as the fake holds them
 *   - 'fields'       GET  list-node-fields        no fields
 *   - 'dry'          POST delete-node, dryRun     refused firmware-node, so story 7's control stays away
 *   - 'moves'        GET  list-element-moves      for each of Rover's sets, the refusal or the sets it can go to
 *   - 'section'      GET  describe-section        no-section for dog and pet (no sections), reserved-key for word (edit-a-word's read)
 *   - 'move'         POST move-element            moved, already-moved, or not-in-from, as the fake holds Rover
 *   - 'lookup'       GET  lookup-nodes            the name of a concept a held refusal names that no line is (review 1)
 *
 * Rover, one of the instance's own words, is an element of dog, pet and word. In dog it is directly in firmware breeds
 * (a membership firmware made: the read refuses it firmware-membership), kennel (nowhere to go), show dogs and working
 * dogs; dog's superset is dogs, and herding dogs is its other set. In pet it is directly in pet's superset, pets, and
 * can go to lap pets. word's line is a reserved concept's, which the read leaves out. Each recorded change takes the next
 * id, tk-change-1, tk-change-2.
 *
 *   MV1  the owner and an admin: one read of list-element-moves with the node; each line's controls after its sentence,
 *        one for each set the read lets Rover leave, in the line's order, CH11 named CH127: show dogs then working dogs
 *        on dog's line, pets on pet's; none on word's line, which draws no controls element at all
 *   MV2  a signed-in reader and a reader with no role: no control and no moves read; while the moves read is out, after
 *        it failed, and when it refuses the node: the lines as before, with no control
 *   MV3  the card: under its line, titled CH128 (an h3); the control open (aria-expanded, explorer-control-open); focus
 *        on CH129's button; only Cancel before a choice; the control again closes it with focus back; another control
 *        closes the first card and opens its own; Cancel closes, sends nothing, focus back
 *   MV4  the chooser: CH30's filter; dogs first with "superset", then the sets by name, each key cut to 8 in mono; the
 *        set it leaves left out; CH143 with dog in bold; Esc closes it with focus on its button; Esc with no chooser open
 *        leaves the card open; a choice: the button reads the set, CH130, the filled CH131, then Cancel
 *   MV5  moving: one JSON POST of move-element { node, from, to }; while it goes every control of the card and every
 *        move control is aria-disabled, never disabled, and a second press sends nothing; moved: the card closes, both
 *        reads run again, the lines stay while they do, the new line, the toast CH132 with "See the change" and Close
 *        (CH64), focus on the card's head; already-moved: CH133 with Close alone
 *   MV6  refused, the card is the panel alone (role alert, focused), titled CH134: firmware-membership CH334 (CH135's
 *        place since firmware-safety-switch #3), followed by CH330 for the owner, and author-claim CH136 (the author
 *        cut to 8), after which that set's control is gone and the other stays;
 *        protected-concept CH47 with dog; a 500 and a failed fetch CH52 with Try again, which sends the same body;
 *        another code CH54 with CH53; a 401 to the gate; the control stays open while the panel shows, and closes it;
 *        never the operation's words
 *   MV7  a press while a call is out (stories 7 and 9's trap): the filled button pressed again, and Try again pressed
 *        again, send nothing more; the held answer is the one shown, never CH52; another set's control does nothing
 *        until the answer is in, then opens its card
 *   MV8  explorer.css: the line's rule, the card's (a hairline edge, --radius-lg, --space-4 padding, --space-3 gap), and
 *        the narrow rule under 1024 px (the sentence across, the controls at the left edge, 44 px), tokens only and no
 *        motion; MoveElement.jsx and useElementMoves.js exist
 *   MV9  a line's controls follow its links in the tab order; the card stands after them in its line
 *
 * Review 1 (engineering-team/reviews/tapestry-explorer-change/10-move-an-element.md) adds:
 *   MV10 a held refusal naming a concept no line is: while its lookup-nodes read is out, the card's buttons and every
 *        control stay aria-disabled, the filled button and another set's control do nothing, focus stays; then the
 *        panel CH134 with CH47 naming that concept, focused, one move sent and nothing else open (Blocking 1)
 *   MV11 the filled button pressed twice before the page draws again: one move, and the controls stay held until its
 *        answer shows (go's own check of the press already out)
 *   MV12 a refusal shown while the read after a move is still out stands, with its focus, once that read lands
 * MV7 now checks that Try again carries aria-disabled while its retry is out (Blocking 2).
 *
 * EXPECTED at Test Design: MV1 and MV3 to MV7 fail at the first missing control ("Move Rover out of show dogs to another
 * set" is not on the page); MV2's reader cases pass as guards and its writer cases fail; MV8 at the first missing CSS
 * rule or file; MV9 at the missing control.
 *
 * Story firmware-safety-switch #3, the switch and firmware's controls in the Explorer
 * (engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md; ADR
 * firmware-safety-switch/0003; plan 3-explorer-switch-and-firmware-controls.test-plan.md), re-aims MV6's
 * firmware-membership: CH135 retires, and CH334 stands in its place, followed by CH330 as a button for the owner.
 * open() takes o.safety: the stand-in for ExplorerPage then wraps its outlet in FirmwareSafetyContext.Provider with the
 * value { ...DEFAULT_SAFETY, ...o.safety }, loading FirmwareSafetyContext.jsx only then, and p.setSafety(next) gives the
 * provider a new value, as its state changes. A case with no safety value runs as before: the default context is
 * locked, today's Explorer. It adds:
 *   MS1  version 1 reads list-element-moves again, and the control hidden after a firmware-membership refusal shows
 *        again once the new read answers no refusal
 *   MS2  with safety off, a membership firmware made whose moves answer no refusal: the control shows, the move goes
 *        through, and the card shows the new set
 *
 * EXPECTED NOW (pre-implementation): MV6 (its firmware-membership part), MS1 and MS2 fail at the missing
 * FirmwareSafetyContext.jsx, which a case that passes a safety value loads. Once it loads, MV6 fails at CH334 and MS1
 * at the missing re-read; MS2 then passes as a guard, since the move follows list-element-moves already (ADR
 * firmware-safety-switch/0003, branch 8). Every other case passes, run with no safety value.
 *
 * Story firmware-safety-switch #4 (Loom A12.15.d), a membership's way back
 * (engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md; ADR
 * firmware-safety-switch/0004 § 5c and Amendment 1 items 1 and 2; plan 4-load-bearing-confirm-and-restore.test-plan.md;
 * design guide, "Story 4: a membership's way back", decisions 73 and 76; words CH355, CH356). The fake fetch now also
 * serves /api/tapestry/lifecycle/ and one more kind:
 *   - 'edits'        GET  lifecycle/firmware-edits   for ?node=tk-rover, a missing HAS_ELEMENT into Rover from each set
 *                                                    firmware puts it in (G.firmware) that does not hold it now, with
 *                                                    from.concept; empty by default, so every case above reads as before
 * makeGraph(o) takes o.lines (Rover's concepts, dog, pet and word by default), o.into (more sets that hold Rover),
 * o.takes (list-node-concepts answers takesMemberships true, so the card's place controls and CH241 show) and o.firmware.
 * The fake also holds the concept relationship type, with its superset "relationship types" and the sets "core
 * relationship types", "class relationship types" and "symmetric relationship types", and breed with "working breeds".
 * In these cases Rover stands for one of firmware's words: firmware puts it in "class relationship types", and this
 * graph moved it to "core relationship types". WordConcepts gets the edits answer through the page's own read (the
 * fake's 'edits' kind), as its prop `firmwareEdits`, so the read's wiring is tested with it.
 *   MB1  for the owner, safety off: CH355 under relationship type's line, a p in that line after its sentence, naming
 *        "class relationship types"; then "Move it back" (CH356), a button type="button" named CH356's second string,
 *        reading as closed; with takesMemberships and relationship type the one concept, CH355 stands before CH241
 *   MB2  the press opens the move card in that line for "core relationship types" (CH128), with "class relationship
 *        types" chosen: CH129's button reads it, CH130 and the filled CH131 for it; CH356 reads as open; focus as the
 *        move card's, on CH129's button; Cancel closes it, sends nothing, and focus goes back to CH356
 *   MB3  CH131 sends move-element { node, from: core's key, to: class's key }; moved: the toast CH132, list-node-concepts
 *        and the edits read go again, and with the new edits answer empty CH355 and CH356 are gone
 *   MB4  a line holding Rover directly in two sets of relationship type: CH355, and no CH356
 *   MB5  no CH355 for an admin (no edits read), nor for the owner when the edits read answers nothing or fails
 *   MB6  the default context (safety on): CH355 and CH356 still show for the owner
 *   MB7  a take-out (a missing membership from a set of breed, which is none of Rover's lines) shows nothing in this card
 *   MB8  (review round 1, finding 11) list-element-moves does not offer firmware's set from the set Rover sits in (it
 *        offers only another set, or refuses the move): CH355 still stands, and no "Move it back" (CH356)
 *
 * EXPECTED NOW (Test Design, story 4): no Explorer file reads lifecycle firmware-edits, and WordConcepts takes no
 * firmwareEdits. MB1 to MB4 and MB6 fail at the missing CH355 ("relationship type's line holds ... (CH355)"), each
 * stopping there so later cases still run, and each message counts the edits reads sent: 0. MB5 and
 * MB7 pass now: they ask that nothing show, each paired with a guard that relationship type's line is drawn. Every case
 * above (MV1 to MV12, MS1, MS2) passes as before: the edits read answers empty for them, and today's page sends none.
 * EXPECTED NOW (review round 1): MB8 passes: it pins the existing check that list-element-moves offers firmware's set.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const TOAST_CONTEXT = path.join(EXPLORER, 'ToastContext.jsx');
const CSS = path.join(EXPLORER, 'explorer.css');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-change/0010';
// Story firmware-safety-switch #3: the safety context, loaded only by a case that passes a safety value.
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const SAFETY_ADR = 'ADR firmware-safety-switch/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
// Story firmware-safety-switch #4: the page's edits read (plan, "The pages").
const LIFECYCLE_API = '/api/tapestry/lifecycle/';
const EDITS_PATH = '/api/tapestry/lifecycle/firmware-edits';
const RESTORE_ADR = 'ADR firmware-safety-switch/0004';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
const nodePath = (k) => `/explorer/node/${k}`;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];

// The operation's own words: no page may show them (design guide, "A refusal").
const SECRET = 'Rover per design D9: run graph move-element with the change log';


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
    CH11: one('CH11'), CH27: one('CH27'), CH30: one('CH30'), CH34: one('CH34'), CH43: one('CH43'), CH47: one('CH47'),
    CH52: one('CH52'), CH53: words('CH53'), CH54: one('CH54'), CH64: words('CH64'), CH143: one('CH143'),
    X33: words('X33'), X134: one('X134'), X135: one('X135'), X183: words('X183'),
  };
  // CH135 retires with firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 7): CH334 stands in its place.
  for (let n = 127; n <= 136; n++) if (n !== 135) wCache[`CH${n}`] = one(`CH${n}`);
  for (const id of ['CH330', 'CH331', 'CH334', 'CH340']) wCache[id] = one(id);
  // Story firmware-safety-switch #4: the way back (CH355, CH356) and the last concept's line it stands before (CH241).
  wCache.CH241 = one('CH241');
  wCache.CH355 = one('CH355');
  wCache.CH356 = words('CH356');
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');
const cut8 = (s) => `${String(s).slice(0, 8)}…`;

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ROVER = { tapestryKey: 'tk-rover', name: 'Rover', address: `39999:${AUTHOR}:rover`, author: AUTHOR, own: true };
const DOG_C = { tapestryKey: 'tk-dog', name: 'dog', key: 'dog' };
const PET_C = { tapestryKey: 'tk-pet', name: 'pet', key: 'pet' };
const WORD_C = { tapestryKey: 'tk-word', name: 'word', key: 'word' };
// Story firmware-safety-switch #4: relationship type, whose sets firmware puts its words in, and breed, which is none
// of Rover's lines (a membership into it that is missing is a take-out, the restore's, not the card's).
const REL_C = { tapestryKey: 'tk-reltype', name: 'relationship type', key: 'relationshipType' };
const BREED_C = { tapestryKey: 'tk-breed', name: 'breed', key: 'breed' };
const SETS = [
  ['tk-dogs-superset', 'dogs', DOG_C, true], ['tk-working', 'working dogs', DOG_C], ['tk-herding', 'herding dogs', DOG_C],
  ['tk-show-dogs', 'show dogs', DOG_C], ['tk-fw-breeds', 'firmware breeds', DOG_C], ['tk-kennel', 'kennel', DOG_C],
  ['tk-pets-superset', 'pets', PET_C, true], ['tk-lap-pets', 'lap pets', PET_C],
  ['tk-words-superset', 'words', WORD_C, true],
  ['tk-reltypes-superset', 'relationship types', REL_C, true], ['tk-core-rt', 'core relationship types', REL_C],
  ['tk-class-rt', 'class relationship types', REL_C], ['tk-symmetric-rt', 'symmetric relationship types', REL_C],
  ['tk-breeds-superset', 'breeds', BREED_C, true], ['tk-working-breeds', 'working breeds', BREED_C],
];
/** The sets the read lets nothing leave (firmware's) or offers nowhere from (kennel), and offers as no to. */
const FIXED = { 'tk-fw-breeds': 'firmware-membership' };
const STUCK = ['tk-kennel'];

/**
 * Rover's graph. With no options it is the one every MV and MS case reads. Story firmware-safety-switch #4's cases pass:
 * o.lines, Rover's concepts in the page read's order (dog, pet and word by default); o.into, more sets that hold Rover
 * directly; o.takes, list-node-concepts' takesMemberships true; o.firmware, the sets firmware puts Rover in directly,
 * which the edits read lists as a missing membership while they don't hold it.
 */
function makeGraph(o = {}) {
  const sets = new Map(SETS.map(([key, name, concept, superset]) => [key, { key, name, concept, superset: superset === true }]));
  const into = new Set(['tk-fw-breeds', 'tk-kennel', 'tk-show-dogs', 'tk-working', 'tk-pets-superset', 'tk-words-superset', ...(o.into || [])]);
  return { sets, into, changes: 0, lines: o.lines || [DOG_C, PET_C, WORD_C], takes: o.takes === true, firmware: o.firmware || [] };
}
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph move-element failed: ${SECRET}`, code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in as the owner or an admin to do this.', code: 'sign-in-required' } };
const THROW = { __throw: 'Failed to fetch' };

const byName = (a, b) => (a.superset !== b.superset ? (a.superset ? -1 : 1) : a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
const setsOf = (G, concept) => [...G.sets.values()].filter((s) => s.concept.tapestryKey === concept).sort(byName);
const holding = (G, concept) => setsOf(G, concept).filter((s) => G.into.has(s.key));
function conceptsAnswer(G) {
  return G.lines.map((c) => ({ ...c, sets: holding(G, c.tapestryKey).map((s) => ({ tapestryKey: s.key, name: s.name })) }));
}
function movesAnswer(G) {
  return {
    node: 'tk-rover',
    refused: null,
    concepts: G.lines.filter((c) => c !== WORD_C).map((c) => ({
      concept: c.tapestryKey,
      superset: setsOf(G, c.tapestryKey).find((s) => s.superset).key,
      moves: holding(G, c.tapestryKey).map((s) => {
        if (FIXED[s.key]) return { from: s.key, refused: FIXED[s.key], author: null, to: [] };
        const to = STUCK.includes(s.key) ? [] : setsOf(G, c.tapestryKey).filter((t) => t.key !== s.key && !FIXED[t.key] && !STUCK.includes(t.key));
        return { from: s.key, refused: null, author: null, to: to.map((t) => ({ tapestryKey: t.key, name: t.name, superset: t.superset })) };
      }),
    })),
  };
}
function moveAnswer(G, b) {
  for (const end of ['node', 'from', 'to']) if (end === 'node' ? b.node !== 'tk-rover' : !G.sets.has(b[end])) return refused(404, 'unknown-node', { input: end });
  const base = { node: ROVER, from: b.from, to: b.to, concept: G.sets.get(b.to).concept.tapestryKey, kept: 'json-tag', concepts: [], letters: [], letterOutOfDate: false, cacheOutOfDate: false };
  if (!G.into.has(b.from) && G.into.has(b.to)) return ok({ outcome: 'already-moved', ...base, change: null });
  if (!G.into.has(b.from)) return refused(409, 'not-in-from', { input: 'from' });
  G.into.delete(b.from);
  G.into.add(b.to);
  G.changes += 1;
  return ok({ outcome: 'moved', ...base, note: SECRET, change: { id: `tk-change-${G.changes}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph move-element', changes: [] } });
}

// graph describe-section, which an owner's word page reads since edit-a-word (tapestry-explorer-change #20, ADR
// tapestry-explorer-change/0020 Decisions 3 and 4). Rover's fields read above answers sections {}, so for dog, pet and
// relationship type the answer is no-section, and word's key is reserved: no "Edit Rover's fields" control and no line
// in its place.
function sectionAnswer(G, concept) {
  const c = G.lines.find((x) => x.tapestryKey === concept);
  if (!c) return refused(404, 'unknown-concept', { input: 'concept' });
  const code = c === WORD_C ? 'reserved-key' : null;
  return ok({ node: ROVER, concept: c, keptIn: 'json-tag', whose: 'own', fields: code || 'no-section', rename: code || 'yes', section: null });
}

// lifecycle firmware-edits for Rover (story firmware-safety-switch #4; plan, "Item shapes"; ADR 0004 Amendment 1 item
// 1): one relationship item, differs missing, for each set firmware puts Rover in that does not hold it now. A move
// back puts Rover in it again, so the read then lists nothing (the plan's FR9).
const EDIT_LAST = { at: '2026-12-20T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph move-element', entry: 'tk-change-7' };
function editsAnswer(G) {
  const first = G.firmware.filter((k) => !G.into.has(k)).map((k) => {
    const s = G.sets.get(k);
    return {
      kind: 'relationship', type: 'HAS_ELEMENT',
      from: { address: `39999:${AUTHOR}:${k}`, tapestryKey: k, name: s.name, concept: { tapestryKey: s.concept.tapestryKey, name: s.concept.name } },
      to: { address: ROVER.address, tapestryKey: ROVER.tapestryKey, name: ROVER.name },
      differs: 'missing', last: EDIT_LAST,
    };
  });
  return { count: first.length, nodes: 0, relationships: first.length, first, more: 0, wouldAdd: 0 };
}

function defaultAnswer(G, call) {
  const q = call.query;
  if (['word', 'nodeConcepts', 'fields', 'moves', 'section', 'edits'].includes(call.kind) && q.get('node') !== 'tk-rover') return refused(404, 'unknown-node', { input: 'node' });
  if (call.kind === 'word') return ok({ node: ROVER, pov: POV, concepts: G.lines.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name })), validationNodes: [], place: { as: 'element', concept: { tapestryKey: 'tk-dog', name: 'dog' } }, relationshipRecord: false, tapestry: false });
  if (call.kind === 'nodeConcepts') return ok({ node: 'tk-rover', pov: POV, concepts: conceptsAnswer(G), wordTypes: null, ...(G.takes ? { takesMemberships: true } : {}) });
  if (call.kind === 'fields') return ok({ node: 'tk-rover', pov: POV, header: false, json: 'missing', concepts: G.lines, sections: {}, schemas: [] });
  if (call.kind === 'dry') return refused(409, 'firmware-node', { input: 'node' });
  if (call.kind === 'moves') return ok(movesAnswer(G));
  if (call.kind === 'section') return sectionAnswer(G, q.get('concept'));
  if (call.kind === 'move') return moveAnswer(G, call.body || {});
  if (call.kind === 'edits') return ok(editsAnswer(G));
  return R500;
}

function kindOf(op, q, method, body) {
  // Story firmware-safety-switch #4 (plan, "The pages"): the page's edits read, a GET.
  if (op === 'lifecycle/firmware-edits') return method === 'GET' ? 'edits' : null;
  if (method === 'POST') {
    if (op === 'delete-node') return body && body.dryRun === true ? 'dry' : null;
    return op === 'move-element' ? 'move' : null;
  }
  if (method !== 'GET') return null;
  return {
    'list-validation-nodes': 'word', 'list-node-concepts': 'nodeConcepts', 'list-node-fields': 'fields', 'list-element-moves': 'moves',
    'lookup-nodes': 'lookup', 'describe-section': 'section',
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
    // A graph operation by its name; a lifecycle one as lifecycle/<name> (story firmware-safety-switch #4).
    const op = u.pathname.startsWith(GRAPH_API) ? u.pathname.slice(GRAPH_API.length)
      : u.pathname.startsWith(LIFECYCLE_API) ? `lifecycle/${u.pathname.slice(LIFECYCLE_API.length)}` : null;
    const headers = (init && init.headers) || {};
    const type = typeof headers.get === 'function' ? headers.get('Content-Type') : (headers['Content-Type'] || headers['content-type']);
    let body = null;
    if (init && typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch { body = init.body; } }
    const kind = op && kindOf(op, u.searchParams, method, body);
    if (!kind) { unknown.push(`${method} ${raw}`); throw new TypeError(`the test's fetch serves no address ${method} ${raw}`); }
    const call = { url: raw, pathname: u.pathname, op, kind, query: u.searchParams, method, type: type || null, body, index: calls.length };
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
    return { node: c, term: outsideButtons(c), button: bs[bs.length - 1] || null, sort: c.props['aria-sort'] };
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
    // firmware-safety-switch #3: o.safety wraps the outlet in ExplorerPage's safety context; with none, nothing loads.
    const safety = o.safety === undefined ? null : loadSafety(p.env);
    // The stand-in for ExplorerPage: the gate is story tapestry-explorer-read #1's; this passes the role and holds the toast.
    function ExplorerShell() {
      if (!safety) return h(ToastProvider, null, h(Outlet, { context }));
      const [value, setValue] = ref.React.useState(() => ({ ...safety.DEFAULT_SAFETY, ...o.safety }));
      p.setSafety = (next) => setValue({ ...safety.DEFAULT_SAFETY, ...next });
      return h(ToastProvider, null, h(safety.Context.Provider, { value }, h(Outlet, { context })));
    }
    ref.tree = [{ path: '/explorer', element: h(ExplorerShell), children: routes }];
    await p.env.mount(h(ref.RouterRoot));
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
/** FirmwareSafetyContext.jsx's context and default, for a case that passes a safety value (plan, "Names this plan fixes"). */
function loadSafety(env) {
  let mod;
  try { mod = env.load(SAFETY_CONTEXT); } catch (err) { throw new Error(`ui/src/pages/explorer/FirmwareSafetyContext.jsx did not load in the render harness, so the stand-in for ExplorerPage cannot hold a safety value (${SAFETY_ADR} § 1): ${firstLine(err.message)}`); }
  const Context = mod && mod.FirmwareSafetyContext;
  const DEFAULT_SAFETY = mod && mod.DEFAULT_SAFETY;
  assert(Context && Context.Provider, `FirmwareSafetyContext.jsx exports FirmwareSafetyContext, the React context pages read (${SAFETY_ADR} § 1); got ${show(mod && Object.keys(mod))}`);
  assert(DEFAULT_SAFETY && typeof DEFAULT_SAFETY === 'object', `FirmwareSafetyContext.jsx exports DEFAULT_SAFETY, the value with no provider (${SAFETY_ADR} § 1); got ${show(mod && Object.keys(mod))}`);
  return { Context, DEFAULT_SAFETY };
}
/** Give the safety context a new value, { ...DEFAULT_SAFETY, ...next }, as the provider's state changes, and let the page
 *  draw again. */
async function resafe(p, next) {
  assert(typeof p.setSafety === 'function', 'the case passed a safety value, so the stand-in can give it a new one');
  p.setSafety(next);
  await calm(p);
  return p.env.tree;
}
/** "Unlocked" in the plan: safety read off, for this role. */
const unlocked = (role, more = {}) => ({ locked: false, on: false, role, ...more });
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

// ── reading the card, its lines, the move card and the toast ─────────────────────────────────────────────────────

const R = 'Rover';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const conceptsCard = (tree) => cardsIn(tree).find((c) => titleIn(c, fill(W().X134, { name: R }))) || null;
const lineOf = (tree, concept) => { const c = conceptsCard(tree); return c ? visibleAll(c, (x) => x.type === 'li' && bolds(x)[0] === concept)[0] || null : null; };
const CONTROL = () => new RegExp(`^${fill(W().CH127, { name: R, set: '\u0000' }).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace('\u0000', '(.+)')}$`);
const controlsIn = (scope) => (scope ? buttonsIn(scope).filter((b) => CONTROL().test(nameOf(b))) : []);
const controlSets = (scope) => controlsIn(scope).map((b) => nameOf(b).match(CONTROL())[1]);
const controlFor = (tree, set) => controlsIn(conceptsCard(tree)).find((b) => nameOf(b) === fill(W().CH127, { name: R, set })) || null;
const moveCard = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-move-element'))[0] || null;
const chooserButton = (scope) => (scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-chooser-button'))[0] || null : null);
const chooserOf = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-chooser'))[0] || null;
const chooserRows = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-chooser-row'));
const moveCalls = (p) => p.f.calls.filter((c) => c.kind === 'move');
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const focusedOn = (p, pred) => { const f = lastFocus(p); return !!f && pred(f); };
const focusIs = (type, words) => (f) => f.type === type && flat(vtext(f)) === words;
const focusNamed = (words) => (f) => isButton(f) && nameOf(f) === words;
const secretShown = (tree) => flat(vtext(tree)).includes(SECRET) || /move-element|D9\b/.test(flat(vtext(tree)));
const orderOf = (tree, target) => all(tree, () => true).indexOf(target);
const sentenceOf = (tree, concept) => { const l = lineOf(tree, concept); return l ? flat(vtext(l, (x) => isButton(x) || hasClass(x, 'explorer-move-element'))) : null; };

/** Press a line's control for `set`. */
async function openMove(p, set, what) {
  const c = controlFor(p.env.tree, set);
  assert(c, `${what}: the card holds "${fill(W().CH127, { name: R, set })}" (CH127); its controls: ${show(controlSets(conceptsCard(p.env.tree)))}`);
  await press(p, c, `"${fill(W().CH127, { name: R, set })}"`);
  return moveCard(p.env.tree);
}
/** Open the chooser of the open card and choose `name`. */
async function choose(p, name, what) {
  const b = chooserButton(moveCard(p.env.tree));
  assert(b, `${what}: the move card holds the chooser button`);
  await press(p, b, `"${W().CH129}"`);
  const row = chooserRows(p.env.tree).find((x) => flat(vtext(x, (y) => hasClass(y, 'explorer-chooser-key') || hasClass(y, 'caption'))) === name);
  assert(row, `${what}: the chooser lists ${name}; it lists ${show(chooserRows(p.env.tree).map((x) => flat(vtext(x))))}`);
  await press(p, row, name);
  return moveCard(p.env.tree);
}
const filled = (tree, to) => { const c = moveCard(tree); return c ? buttonNamed(c, fill(W().CH131, { name: R, to })) : null; };
async function moveTo(p, from, to, what) {
  await openMove(p, from, what);
  await choose(p, to, what);
  const b = filled(p.env.tree, to);
  assert(b, `${what}: the card holds the filled "${fill(W().CH131, { name: R, to })}" (CH131)`);
  await press(p, b, 'the filled button');
  return p.env.tree;
}
/** The panel in the card's place: its alert, title and words. */
function panelOf(tree) {
  const a = alertOf(tree);
  if (!a) return null;
  const t = visibleAll(a, (x) => hasClass(x, 'explorer-failure-title'))[0] || null;
  return { alert: a, title: t ? flat(vtext(t)) : null, words: flat(vtext(a)) };
}
/**
 * What is wrong with a lock sentence and what follows it in `scope`, or null (plan, "What 'followed by' means"; ADR
 * firmware-safety-switch/0003 § 1 lockFollow and § 6 LockLine): the sentence, then CH340 only when the page had read
 * safety off when the change was sent, then for the owner CH330 as a button type="button", or for an admin CH331 as
 * text, all inside the lock line (explorer-lock-line).
 */
function followWrong(scope, sentence, { role, sentOff }) {
  if (!scope) return 'no panel';
  const words = flat(vtext(scope));
  const at = words.indexOf(sentence);
  if (at < 0) return `the lock sentence "${sentence}"; got ${show(words)}`;
  const out = [];
  const after = words.slice(at + sentence.length);
  const line = visibleAll(scope, (x) => hasClass(x, 'explorer-lock-line'))[0] || null;
  if (!line || !flat(vtext(line)).includes(sentence)) out.push('the sentence and what follows it stand in the lock line (explorer-lock-line)');
  const iOff = after.indexOf(W().CH340);
  if (sentOff && iOff < 0) out.push(`"${W().CH340}" (CH340) follows the sentence, since the page had read safety off when the change was sent`);
  if (!sentOff && words.includes(W().CH340)) out.push(`no "${W().CH340}" (CH340), since the page read safety on when the change was sent`);
  const open = buttonNamed(scope, W().CH330);
  if (role === 'owner') {
    const iOpen = after.indexOf(W().CH330);
    if (!open || open.props.type !== 'button') out.push(`"${W().CH330}" (CH330) follows for the owner, a button type="button"; got ${show(open && open.props.type)}`);
    else if (iOpen < 0 || (sentOff && iOff >= 0 && iOpen < iOff)) out.push(`CH330 comes after the sentence${sentOff ? ' and CH340' : ''}`);
    else if (line && !contains(line, open)) out.push('CH330 stands in the lock line');
    if (words.includes(W().CH331)) out.push(`no "${W().CH331}" (CH331) for the owner`);
  } else {
    const iOnly = after.indexOf(W().CH331);
    if (iOnly < 0 || (sentOff && iOff >= 0 && iOnly < iOff)) out.push(`"${W().CH331}" (CH331) follows the sentence${sentOff ? ' and CH340' : ''} for an admin`);
    if (buttonNamed(scope, W().CH331)) out.push('CH331 is plain text, not a control');
    if (open) out.push(`no "${W().CH330}" (CH330) for an admin`);
  }
  return out.length ? out.join('; ') : null;
}

// ── MV1 and MV2: who sees the controls ─────────────────────────────────────────────────────────────────────────

test('MV1: the owner and an admin see one control for each set the read lets Rover leave, after the line\'s sentence, in the line\'s order', async () => {
  for (const role of ['owner', 'admin']) {
    await withPage({ role }, async (p) => {
      const wrong = [];
      const m = reads(p, 'moves');
      if (m.length !== 1) wrong.push(`one read of list-element-moves; got ${m.length}`);
      else if (m[0].method !== 'GET' || m[0].query.get('node') !== 'tk-rover' || [...m[0].query.keys()].length !== 1) wrong.push(`it reads { node } alone; got ${m[0].url}`);
      const dog = lineOf(p.env.tree, 'dog');
      const pet = lineOf(p.env.tree, 'pet');
      const word = lineOf(p.env.tree, 'word');
      if (!dog || !pet || !word) wrong.push(`a line for dog, pet and word; got ${show([!!dog, !!pet, !!word])}`);
      else {
        if (!same(controlSets(dog), ['show dogs', 'working dogs'])) wrong.push(`dog's line: show dogs then working dogs, the line's order; firmware breeds (firmware's) and kennel (nowhere to go) have none; got ${show(controlSets(dog))}`);
        if (!same(controlSets(pet), ['pets'])) wrong.push(`pet's line: one, for its superset; got ${show(controlSets(pet))}`);
        if (controlSets(word).length) wrong.push(`word's line has no control; got ${show(controlSets(word))}`);
        if (visibleAll(word, (x) => hasClass(x, 'explorer-concept-controls')).length) wrong.push('word\'s line draws no controls element, so it takes no room');
        for (const b of controlsIn(dog)) {
          if (flat(vtext(b)) !== fill(W().CH11, { name: R })) wrong.push(`each control reads "${fill(W().CH11, { name: R })}" (CH11); got ${show(flat(vtext(b)))}`);
          if (!hasClass(b, 'explorer-text-control')) wrong.push('each is a text control');
          if (b.props.disabled === true || String(b.props['aria-expanded']) !== 'false') wrong.push(`each is enabled and reads as closed; got ${show({ disabled: b.props.disabled, expanded: b.props['aria-expanded'] })}`);
        }
        const want = plain(fill(W().X135, { concept: 'dog', sets: 'firmware breeds, kennel, show dogs and working dogs' }));
        if (sentenceOf(p.env.tree, 'dog') !== want) wrong.push(`the line's sentence is as before; got ${show(sentenceOf(p.env.tree, 'dog'))}, want ${show(want)}`);
        const s = visibleAll(dog, (x) => hasClass(x, 'explorer-concept-sentence'))[0];
        const ctl = visibleAll(dog, (x) => hasClass(x, 'explorer-concept-controls'))[0];
        if (!s || !ctl || orderOf(dog, s) > orderOf(dog, ctl)) wrong.push('the sentence (explorer-concept-sentence) stands before the controls (explorer-concept-controls)');
        if (!hasClass(dog, 'explorer-concept-line')) wrong.push('the line is explorer-concept-line');
      }
      if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
      assert(wrong.length === 0, `MV1 as ${role} (${ADR} Decisions 2 and 3): ${wrong.join('; ')}`);
    });
  }
});

test('MV2: no control and no moves read for a reader who may not write; no control while the moves read is out, after it failed, or when it refuses the node', async () => {
  for (const role of ['signed-in', null]) {
    await withPage({ role }, async (p) => {
      assert(lineOf(p.env.tree, 'dog'), `guard: the card draws its lines for ${show(role)}`);
      assert(controlsIn(conceptsCard(p.env.tree)).length === 0, `MV2: a reader ${show(role)} sees no control, not even a disabled one`);
      assert(reads(p, 'moves').length === 0, `MV2: no list-element-moves for a reader ${show(role)} (${ADR} Decision 2); got ${reads(p, 'moves').length}`);
    });
  }
  const h = hold();
  await withPage({ answers: { moves: h } }, async (p) => {
    assert(lineOf(p.env.tree, 'dog') && controlsIn(conceptsCard(p.env.tree)).length === 0, 'MV2: while the moves read is out, the lines and no control');
    h.release(null);
    await calm(p);
    assert(controlsIn(conceptsCard(p.env.tree)).length === 3, `MV2: once it answers, the controls come; got ${show(controlSets(conceptsCard(p.env.tree)))}`);
  });
  for (const [what, answer] of [['a 500', R500], ['a failed fetch', THROW], ['the node refused', ok({ node: 'tk-rover', refused: 'made-elsewhere', concepts: [] })]]) {
    await withPage({ answers: { moves: answer } }, async (p) => {
      const card = conceptsCard(p.env.tree);
      assert(lineOf(p.env.tree, 'dog') && controlsIn(card).length === 0, `MV2: after ${what}, the lines and no control`);
      assert(!alertOf(card), `MV2: after ${what}, no failure panel in the card: the card reads as it does for a reader`);
    });
  }
});

// ── MV3 and MV4: the card and its chooser ────────────────────────────────────────────────────────────────────────

test('MV3: the control opens the card under its line, titled CH128, focus on CH129; only Cancel before a choice; the control again, another control and Cancel each close it', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const card = await openMove(p, 'show dogs', 'MV3');
    if (!card) wrong.push('a card .explorer-move-element opens');
    else {
      const dog = lineOf(p.env.tree, 'dog');
      if (!contains(dog, card)) wrong.push('the card stands in dog\'s line, under its sentence and controls');
      const title = titleIn(card, fill(W().CH128, { name: R, set: 'show dogs' }));
      if (!title || title.type !== 'h3') wrong.push(`its title, an h3, reads "${fill(W().CH128, { name: R, set: 'show dogs' })}" (CH128)`);
      const c = controlFor(p.env.tree, 'show dogs');
      if (!c || String(c.props['aria-expanded']) !== 'true' || !hasClass(c, 'explorer-control-open')) wrong.push(`the control reads as open: aria-expanded true and explorer-control-open; got ${show(c && { e: c.props['aria-expanded'], cls: c.props.className })}`);
      const b = chooserButton(card);
      if (!b || flat(vtext(b)) !== W().CH129 || b.props['data-variant'] === 'primary') wrong.push(`the chooser's button reads "${W().CH129}" (CH129); got ${show(b && flat(vtext(b)))}`);
      if (!focusedOn(p, (f) => hasClass(f, 'explorer-chooser-button'))) wrong.push(`focus on CH129's button; got ${show(lastFocus(p) && lastFocus(p).props.className)}`);
      const names = buttonsIn(card).map(nameOf);
      if (!same(names.filter((n) => n !== W().CH129), [W().CH27])) wrong.push(`before a choice only "${W().CH27}" stands after it; got ${show(names)}`);
      if (flat(vtext(card)).includes(fill(W().CH130, { name: R, set: 'show dogs', to: '\u0000', concept: 'dog' }).split('\u0000')[0])) wrong.push('no CH130 line before a choice');
    }
    await press(p, controlFor(p.env.tree, 'show dogs'), 'the control again');
    if (moveCard(p.env.tree)) wrong.push('the control again closes the card');
    if (!focusedOn(p, focusNamed(fill(W().CH127, { name: R, set: 'show dogs' })))) wrong.push('focus returns to the control');
    await openMove(p, 'show dogs', 'MV3');
    await openMove(p, 'working dogs', 'MV3');
    const cards = visibleAll(p.env.tree, (x) => hasClass(x, 'explorer-move-element'));
    if (cards.length !== 1 || !titleIn(cards[0], fill(W().CH128, { name: R, set: 'working dogs' }))) wrong.push(`one card at a time: working dogs' opens and show dogs' closes; got ${cards.length} card(s)`);
    if (String(controlFor(p.env.tree, 'show dogs').props['aria-expanded']) !== 'false') wrong.push('show dogs\' control reads as closed again');
    const cancel = buttonNamed(moveCard(p.env.tree), W().CH27);
    await press(p, cancel, 'Cancel');
    if (moveCard(p.env.tree)) wrong.push('Cancel closes the card at once');
    if (!focusedOn(p, focusNamed(fill(W().CH127, { name: R, set: 'working dogs' })))) wrong.push('focus returns to the control after Cancel');
    if (moveCalls(p).length) wrong.push('nothing is sent');
    assert(wrong.length === 0, `MV3 (${ADR} Decisions 3 and 4): ${wrong.join('; ')}`);
  });
});

test('MV4: the set chooser lists the superset first, then the sets by name, less the set Rover leaves; Esc closes it; a choice brings CH130, the filled CH131 and Cancel', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openMove(p, 'show dogs', 'MV4');
    await press(p, chooserButton(moveCard(p.env.tree)), 'the chooser button');
    const ch = chooserOf(p.env.tree);
    if (!ch || !inputLabelled(ch, W().CH30)) wrong.push(`the chooser opens with its filter, "${W().CH30}" (CH30)`);
    const rows = chooserRows(p.env.tree).map((r) => ({ name: flat(vtext(r, (y) => hasClass(y, 'explorer-chooser-key') || hasClass(y, 'caption'))), cap: visibleAll(r, (y) => hasClass(y, 'caption')).map((y) => flat(vtext(y))), key: monoTexts(r) }));
    const want = [
      { name: 'dogs', cap: [W().X183[1]], key: ['tk-dogs-'] },
      { name: 'herding dogs', cap: [], key: ['tk-herdi'] },
      { name: 'working dogs', cap: [], key: ['tk-worki'] },
    ];
    if (!same(rows, want)) wrong.push(`the rows: the superset first with "superset", then by name, each key cut to 8 in mono; show dogs, firmware breeds and kennel left out; got ${show(rows)}`);
    const cap = ch && visibleAll(ch, (x) => hasClass(x, 'explorer-chooser-caption'))[0];
    if (!cap || flat(vtext(cap)) !== plain(fill(W().CH143, { concept: 'dog' })) || !bolds(cap).includes('dog')) wrong.push(`the caption CH143 with dog in bold; got ${show(cap && flat(vtext(cap)))}`);
    const filter = ch && visibleAll(ch, (x) => x.type === 'input')[0];
    await key(p, filter, 'Escape', 'the filter');
    if (chooserOf(p.env.tree)) wrong.push('Esc closes the chooser');
    if (!moveCard(p.env.tree)) wrong.push('and not the card');
    if (!focusedOn(p, (f) => hasClass(f, 'explorer-chooser-button'))) wrong.push('focus returns to the chooser\'s button');
    await key(p, chooserButton(moveCard(p.env.tree)), 'Escape', 'the chooser button');
    if (!moveCard(p.env.tree)) wrong.push('with no chooser open, Esc leaves the card open');
    const card = await choose(p, 'dogs', 'MV4');
    const b = chooserButton(card);
    if (!b || flat(vtext(b)) !== 'dogs') wrong.push(`the button reads the set chosen; got ${show(b && flat(vtext(b)))}`);
    const line = fill(W().CH130, { name: R, set: 'show dogs', to: 'dogs', concept: 'dog' });
    if (!hasText(card, line)) wrong.push(`the line "${line}" (CH130)`);
    const names = buttonsIn(card).map(nameOf);
    const go = filled(p.env.tree, 'dogs');
    if (!go || go.props['data-variant'] !== 'primary') wrong.push(`the filled "${fill(W().CH131, { name: R, to: 'dogs' })}" (CH131)`);
    if (names[names.length - 1] !== W().CH27 || names.indexOf(fill(W().CH131, { name: R, to: 'dogs' })) !== names.length - 2) wrong.push(`the filled button, then Cancel, last; got ${show(names)}`);
    const t = visibleAll(card, (x) => hasText(x, line) && x.type === 'p')[0];
    if (!t || orderOf(card, t) < orderOf(card, b)) wrong.push('CH130 stands under the chooser');
    if (moveCalls(p).length) wrong.push('a choice sends nothing');
    assert(wrong.length === 0, `MV4 (${ADR} Decision 4): ${wrong.join('; ')}`);
  });
});

// ── MV5: moving ───────────────────────────────────────────────────────────────────────────────────────────────

test('MV5: moving sends one move-element and holds every control aria-disabled; moved closes the card, reads again keeping the lines, toasts CH132 and focuses the card\'s head; already-moved toasts CH133', async () => {
  const h = hold();
  const again = hold();
  await withPage({ answers: { move: h, nodeConcepts: [null, again, null] } }, async (p) => {
    const wrong = [];
    await moveTo(p, 'show dogs', 'dogs', 'MV5');
    const calls = moveCalls(p);
    if (calls.length !== 1) wrong.push(`one move-element; got ${calls.length}`);
    else {
      const c = calls[0];
      if (c.method !== 'POST' || !/^application\/json/.test(String(c.type)) || show(c.body) !== show({ node: 'tk-rover', from: 'tk-show-dogs', to: 'tk-dogs-superset' })) wrong.push(`a JSON POST of { node, from, to } alone; got ${c.method} ${c.type} ${show(c.body)}`);
    }
    const card = moveCard(p.env.tree);
    const controls = [...buttonsIn(card), ...controlsIn(conceptsCard(p.env.tree))];
    for (const b of controls) {
      if (b.props.disabled === true) wrong.push(`${show(nameOf(b))} carries disabled; it must be aria-disabled alone, so focus stays`);
      else if (String(b.props['aria-disabled']) !== 'true') wrong.push(`${show(nameOf(b))} is aria-disabled while the move goes`);
    }
    await press(p, filled(p.env.tree, 'dogs'), 'the filled button again');
    await press(p, buttonNamed(moveCard(p.env.tree), W().CH27), 'Cancel while it goes');
    if (moveCalls(p).length !== 1) wrong.push(`a second press sends nothing; got ${moveCalls(p).length} calls`);
    if (!moveCard(p.env.tree)) wrong.push('Cancel while the move goes leaves the card open');
    const readsBefore = reads(p, 'nodeConcepts').length;
    const movesBefore = reads(p, 'moves').length;
    h.release(null);
    await calm(p);
    if (moveCard(p.env.tree)) wrong.push('moved: the card closes');
    if (reads(p, 'nodeConcepts').length !== readsBefore + 1) wrong.push(`the card reads list-node-concepts again; got ${reads(p, 'nodeConcepts').length - readsBefore} more`);
    if (reads(p, 'moves').length !== movesBefore + 1) wrong.push(`and list-element-moves again; got ${reads(p, 'moves').length - movesBefore} more`);
    if (!lineOf(p.env.tree, 'dog') || sentenceOf(p.env.tree, 'dog').indexOf('show dogs') < 0) wrong.push('while the card reads again, its lines stay as they were');
    const head = titleIn(conceptsCard(p.env.tree), fill(W().X134, { name: R }));
    if (!head || head.props.tabIndex !== -1 || !focusedOn(p, focusIs('h2', fill(W().X134, { name: R })))) wrong.push(`focus moves to the card's head, an h2 with tabIndex -1; got ${show(lastFocus(p) && [lastFocus(p).type, flat(vtext(lastFocus(p)))])}`);
    const t = toastOf(p.env.tree);
    const words = plain(fill(W().CH132, { name: R, set: 'show dogs', to: 'dogs' }));
    if (!t) wrong.push('a toast, role status');
    else {
      if (flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) !== words) wrong.push(`the toast reads "${words}" (CH132); got ${show(flat(vtext(t)))}`);
      if (!bolds(t).includes('Saved.')) wrong.push('"Saved." in bold');
      const see = linkNamed(t, W().CH34);
      if (!see || !String(see.props.href).startsWith(nodePath('tk-change-1'))) wrong.push(`"${W().CH34}" opens the change entry; got ${show(see && see.props.href)}`);
      const close = buttonsIn(t).find((b) => flat(vtext(b)) === W().CH64[0]);
      if (!close || close.props['aria-label'] !== fill(W().CH64[1], { name: R })) wrong.push(`"Close" has CH64's accessible name; got ${show(close && close.props['aria-label'])}`);
    }
    again.release(null);
    await calm(p);
    const want = plain(fill(W().X135, { concept: 'dog', sets: 'dogs, firmware breeds, kennel and working dogs' }));
    if (sentenceOf(p.env.tree, 'dog') !== want) wrong.push(`the new line; got ${show(sentenceOf(p.env.tree, 'dog'))}`);
    if (!same(controlSets(lineOf(p.env.tree, 'dog')), ['dogs', 'working dogs'])) wrong.push(`the new controls; got ${show(controlSets(lineOf(p.env.tree, 'dog')))}`);
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `MV5 moved (${ADR} Decisions 5 and 6): ${wrong.join('; ')}`);
  });
  await withPage({ answers: { move: (call) => ok({ outcome: 'already-moved', node: ROVER, from: call.body.from, to: call.body.to, concept: 'tk-dog', kept: 'json-tag', concepts: [], letters: [], letterOutOfDate: false, cacheOutOfDate: false, change: null }) } }, async (p) => {
    await moveTo(p, 'working dogs', 'herding dogs', 'MV5');
    const t = toastOf(p.env.tree);
    const words = fill(W().CH133, { name: R, to: 'herding dogs' });
    assert(t && flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) === plain(words), `MV5 already-moved: the toast "${words}" (CH133); got ${show(t && flat(vtext(t)))}`);
    assert(!linkNamed(t, W().CH34) && buttonsIn(t).map((b) => flat(vtext(b))).join() === W().CH64[0], `MV5 already-moved: "Close" alone; got ${show(buttonsIn(t).map((b) => flat(vtext(b))))}`);
    assert(!moveCard(p.env.tree) && focusedOn(p, focusIs('h2', fill(W().X134, { name: R }))), 'MV5 already-moved: the card closes and focus moves to the card\'s head');
  });
});

// ── MV6: refused ────────────────────────────────────────────────────────────────────────────────────────────────

test('MV6: a refusal turns the card into the panel, titled CH134 and focused: CH334 with its lock line, CH136, CH47, CH52 with Try again, CH54 with CH53; the two that would repeat take that set\'s control away; a 401 goes to the gate', async () => {
  const title = fill(W().CH134, { name: R, set: 'show dogs' });
  const cases = [
    // Re-aimed by firmware-safety-switch #3: CH135 retires, and CH334 stands in its place, followed by CH330 for the
    // owner. The safety value is the default, locked, given the role LockLine reads.
    ['firmware-membership', refused(409, 'firmware-membership', { input: 'node' }), fill(W().CH334, { name: R, set: 'show dogs' }), true, { role: 'owner' }],
    ['author-claim', refused(409, 'author-claim', { input: 'node' }), fill(W().CH136, { name: R, set: 'show dogs', author: cut8(AUTHOR) }), true],
    ['protected-concept', refused(409, 'protected-concept', { concepts: ['tk-dog'] }), plain(fill(W().CH47, { concept: 'dog' })), false],
    ['another code', refused(409, 'not-in-from', { input: 'from' }), W().CH54, false],
  ];
  // A case whose page does not open (a safety value whose module is missing) is told at the end, so the rest still run.
  const failed = [];
  for (const [what, answer, sentence, gone, safety] of cases) {
    try { await withPage({ answers: { move: answer }, safety }, async (p) => {
      const wrong = [];
      await moveTo(p, 'show dogs', 'dogs', `MV6 ${what}`);
      const panel = panelOf(p.env.tree);
      if (!panel) wrong.push('a panel, role alert');
      else {
        if (panel.title !== title) wrong.push(`titled "${title}" (CH134); got ${show(panel.title)}`);
        if (panel.words.indexOf(sentence) < 0) wrong.push(`it reads "${sentence}"; got ${show(panel.words)}`);
        else if (safety) {
          const lock = followWrong(panel.alert, sentence, { role: safety.role, sentOff: false });
          if (lock) wrong.push(`CH334 in CH135's place (${SAFETY_ADR} § 5): ${lock}`);
        }
        if (!focusedOn(p, (f) => contains(f, panel.alert) || f === panel.alert || (f.props.tabIndex === -1 && flat(vtext(f)).includes(title)))) wrong.push('the panel takes focus');
        const card = moveCard(p.env.tree);
        if (card && titleIn(card, fill(W().CH128, { name: R, set: 'show dogs' }))) wrong.push('the panel stands alone in the card\'s place');
        if (what === 'another code') {
          const d = buttonsIn(panel.alert).find((b) => flat(vtext(b)) === W().CH53[0]);
          if (!d) wrong.push(`"${W().CH53[0]}" (CH53)`);
          else {
            await press(p, d, 'CH53');
            if (!monoTexts(alertOf(p.env.tree)).includes('not-in-from')) wrong.push('it opens the code alone, in mono');
          }
        }
      }
      const c = controlFor(p.env.tree, 'show dogs');
      if (gone && c) wrong.push('the set\'s control no longer shows, since the same press would be refused again');
      if (gone && !controlFor(p.env.tree, 'working dogs')) wrong.push('working dogs\' control stays');
      if (!gone) {
        if (!c || String(c.props['aria-expanded']) !== 'true') wrong.push('the control stays, open, while the panel shows');
        else {
          await press(p, c, 'the control');
          if (alertOf(conceptsCard(p.env.tree))) wrong.push('pressing it closes the panel');
        }
      }
      if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
      assert(wrong.length === 0, `MV6 ${what} (${ADR} Decision 6): ${wrong.join('; ')}`);
    }); } catch (err) { failed.push(`MV6 ${what}: ${firstLine(err.message)}`); }
  }
  await withPage({ answers: { move: [R500, THROW, null] } }, async (p) => {
    const wrong = [];
    await moveTo(p, 'show dogs', 'dogs', 'MV6 unreached');
    let f = failure(p.env.tree, W().CH52);
    if (!f.alert || panelOf(p.env.tree).title !== title || !f.retry) wrong.push(`a 500: CH52 under CH134's title, with "${W().X33[0]}"`);
    await press(p, f.retry, 'Try again');
    f = failure(p.env.tree, W().CH52);
    if (!f.alert || !f.retry) wrong.push('a failed fetch: CH52 with Try again');
    await press(p, f.retry, 'Try again');
    const calls = moveCalls(p);
    if (calls.length !== 3 || !calls.every((c) => show(c.body) === show(calls[0].body))) wrong.push(`Try again sends the same body each time; got ${show(calls.map((c) => c.body))}`);
    if (alertOf(conceptsCard(p.env.tree)) || !toastOf(p.env.tree)) wrong.push('the third goes: the panel goes and the toast shows');
    assert(wrong.length === 0, `MV6 unreached: ${wrong.join('; ')}`);
  });
  await withPage({ answers: { move: R401 } }, async (p) => {
    await moveTo(p, 'show dogs', 'dogs', 'MV6 401');
    assert(p.status.includes(401), `MV6: a 401 goes to the gate (onReadStatus); got ${show(p.status)}`);
  });
  assert(failed.length === 0, failed.join(' | '));
});

// ── MV7: a press while a call is out ───────────────────────────────────────────────────────────────────────────

test('MV7: while a move is out, pressing the filled button, Try again or another set\'s control sends nothing more and loses no answer; the answer held is the one shown', async () => {
  const h = hold();
  await withPage({ answers: { move: h } }, async (p) => {
    const wrong = [];
    await moveTo(p, 'show dogs', 'dogs', 'MV7');
    await press(p, filled(p.env.tree, 'dogs'), 'the filled button, second');
    await press(p, filled(p.env.tree, 'dogs'), 'the filled button, third');
    await press(p, controlFor(p.env.tree, 'working dogs'), 'working dogs\' control while it goes');
    if (moveCalls(p).length !== 1) wrong.push(`one call while the first is out; got ${moveCalls(p).length}`);
    if (!moveCard(p.env.tree) || !titleIn(moveCard(p.env.tree), fill(W().CH128, { name: R, set: 'show dogs' }))) wrong.push('show dogs\' card stays open while its move is out');
    if (failure(p.env.tree, W().CH52).alert) wrong.push('a press while the call is out never shows CH52');
    h.release(null);
    await calm(p);
    if (failure(p.env.tree, W().CH52).alert) wrong.push('the answer held is moved: no CH52');
    const t = toastOf(p.env.tree);
    if (!t || flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) !== plain(fill(W().CH132, { name: R, set: 'show dogs', to: 'dogs' }))) wrong.push(`the held answer's toast, CH132; got ${show(t && flat(vtext(t)))}`);
    await openMove(p, 'working dogs', 'MV7');
    if (!moveCard(p.env.tree) || !titleIn(moveCard(p.env.tree), fill(W().CH128, { name: R, set: 'working dogs' }))) wrong.push('once the answer is in, working dogs\' control opens its card');
    assert(wrong.length === 0, `MV7 (${ADR} Decision 5; the trap of stories 7 and 9): ${wrong.join('; ')}`);
  });
  const second = hold();
  await withPage({ answers: { move: [R500, second, null] } }, async (p) => {
    const wrong = [];
    await moveTo(p, 'show dogs', 'dogs', 'MV7 retry');
    const f = failure(p.env.tree, W().CH52);
    assert(f.retry, 'MV7 guard: a 500 gives CH52 with Try again');
    await press(p, f.retry, 'Try again');
    const again = failure(p.env.tree, W().CH52).retry;
    if (again) {
      if (again.props.disabled === true) wrong.push('Try again never carries disabled while it goes, so focus stays');
      if (String(again.props['aria-disabled']) !== 'true') wrong.push(`Try again carries aria-disabled="true" while its retry is out; got ${show(again.props['aria-disabled'])}`);
      await press(p, again, 'Try again, second');
    }
    if (moveCalls(p).length !== 2) wrong.push(`Try again pressed twice while its call is out sends one; got ${moveCalls(p).length} in all`);
    second.release(null);
    await calm(p);
    if (failure(p.env.tree, W().CH52).alert) wrong.push('the held answer is moved: the panel goes, not CH52');
    if (!toastOf(p.env.tree)) wrong.push('and the toast shows');
    if (moveCalls(p).length !== 2) wrong.push(`and nothing more is sent after it; got ${moveCalls(p).length}`);
    assert(wrong.length === 0, `MV7 retry: ${wrong.join('; ')}`);
  });
});

// ── MV8 and MV9: the files, the looks and the tab order ────────────────────────────────────────────────────────

/** Each rule of a CSS text as { media, selector, body }: a rule inside @media carries the media's query. */
function cssRules(css) {
  const out = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const re = /@media([^{]+)\{((?:[^{}]*\{[^{}]*\})*)\s*\}|([^{}@]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(clean))) {
    if (m[1]) {
      const inner = /([^{}]+)\{([^{}]*)\}/g;
      let n;
      while ((n = inner.exec(m[2]))) out.push({ media: m[1].trim(), selector: n[1].trim(), body: n[2] });
    } else out.push({ media: null, selector: m[3].trim(), body: m[4] });
  }
  return out;
}
const decls = (body) => Object.fromEntries(body.split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const i = d.indexOf(':'); return [d.slice(0, i).trim(), d.slice(i + 1).trim().replace(/\s+/g, ' ')]; }));
const bare = (s) => s.trim().replace(/^\.explorer\s+/, '');
const ruleFor = (rules, sel, media = null) => rules.filter((r) => r.selector.split(',').map(bare).includes(sel) && (media === null ? r.media === null : r.media && r.media.replace(/\s+/g, '').includes(media))).reduce((o, r) => ({ ...o, ...decls(r.body) }), null);

test('MV8: explorer.css draws the line, the card and the narrow rule with tokens alone and no motion; MoveElement.jsx and useElementMoves.js exist', () => {
  const wrong = [];
  for (const f of ['MoveElement.jsx', 'useElementMoves.js']) if (!fs.existsSync(path.join(EXPLORER, f))) wrong.push(`ui/src/pages/explorer/${f} exists`);
  const rules = cssRules(fs.readFileSync(CSS, 'utf8'));
  const want = (sel, media, props) => {
    const got = ruleFor(rules, sel, media);
    if (!got) { wrong.push(`a rule for ${sel}${media ? ` inside @media ${media}` : ''}`); return; }
    for (const [k, v] of Object.entries(props)) {
      const g = got[k];
      if (v instanceof RegExp ? !v.test(String(g)) : g !== v) wrong.push(`${sel}${media ? ` (${media})` : ''} ${k}: ${v}; got ${show(g)}`);
    }
  };
  want('.explorer-concept-line', null, { display: 'flex', 'flex-wrap': 'wrap', 'align-items': /^(baseline|center)$/, gap: '0 var(--space-2)' });
  want('.explorer-concept-sentence', null, { flex: '1 1 320px', 'min-width': '0' });
  want('.explorer-concept-controls', null, { display: 'flex', 'flex-wrap': 'wrap', gap: /^var\(--space-\d\)/ });
  want('.explorer-move-element', null, {
    'box-sizing': 'border-box', 'flex-basis': '100%', border: 'var(--line-1) solid var(--border-hairline)', 'border-radius': 'var(--radius-lg)',
    padding: 'var(--space-4)', display: 'flex', 'flex-direction': 'column', gap: 'var(--space-3)', 'max-width': 'var(--container-prose)',
  });
  want('.explorer-concept-sentence', '(max-width:1023px)', { 'flex-basis': '100%' });
  want('.explorer-concept-controls', '(max-width:1023px)', { 'justify-content': 'flex-start' });
  want('.explorer-concept-controls .explorer-text-control', '(max-width:1023px)', { 'min-height': 'var(--control-h)' });
  const ours = rules.filter((r) => /explorer-(concept-line|concept-sentence|concept-controls|move-element)/.test(r.selector));
  for (const r of ours) {
    if (/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(r.body)) wrong.push(`${r.selector} holds a color of its own`);
    if (/\b(transition|animation)\b/.test(r.body)) wrong.push(`${r.selector} moves`);
    for (const [k, v] of Object.entries(decls(r.body))) if (/\d+px/.test(v) && !(k === 'flex' && v === '1 1 320px')) wrong.push(`${r.selector} ${k}: ${v} is a length, not a token`);
  }
  assert(wrong.length === 0, `MV8 (${ADR} Decision 8): ${wrong.join('; ')}`);
});

test('MV9: a line\'s controls follow its links in the tab order, and the card stands after them in its line', async () => {
  await withPage({}, async (p) => {
    const dog = lineOf(p.env.tree, 'dog');
    assert(dog, 'MV9 guard: dog\'s line');
    const links = linksIn(dog);
    const controls = controlsIn(dog);
    assert(links.length === 4 && controls.length === 2, `MV9: dog's line holds its four links and two controls; got ${links.length} and ${controls.length}`);
    const at = (x) => orderOf(dog, x);
    assert(Math.max(...links.map(at)) < Math.min(...controls.map(at)), 'MV9: every link stands before every control');
    await openMove(p, 'show dogs', 'MV9');
    const line = lineOf(p.env.tree, 'dog');
    const card = moveCard(p.env.tree);
    assert(card && contains(line, card) && orderOf(line, card) > Math.max(...controlsIn(line).map((x) => orderOf(line, x))), 'MV9: the card stands in the line, after its controls');
  });
});

// ── MV10 to MV12: review 1 ─────────────────────────────────────────────────────────────────────────────────────

const OTHER_HELD = () => refused(409, 'protected-concept', { concepts: ['tk-other'] });
const OTHER_FOUND = () => ok({ pov: POV, nodes: [{ tapestryKey: 'tk-other', exists: true, name: 'other', workedOutName: null, kind: 'concept' }] });
const panelFocused = (p, panel, title) => focusedOn(p, (f) => f === panel.alert || contains(f, panel.alert) || (f.props.tabIndex === -1 && flat(vtext(f)).includes(title)));
const heldOff = (p) => {
  const card = moveCard(p.env.tree);
  return [...(card ? buttonsIn(card) : []), ...controlsIn(conceptsCard(p.env.tree))];
};

test('MV10: a held refusal naming a concept no line is: while its lookup is out nothing is live and a press does nothing; then its panel alone, focused, after one move', async () => {
  const look = hold();
  await withPage({ answers: { move: OTHER_HELD(), lookup: look } }, async (p) => {
    const wrong = [];
    await moveTo(p, 'show dogs', 'dogs', 'MV10');
    if (reads(p, 'lookup').length !== 1) wrong.push(`guard: the held concept is looked up once; got ${reads(p, 'lookup').length}`);
    const live = heldOff(p).filter((b) => String(b.props['aria-disabled']) !== 'true').map(nameOf);
    if (live.length) wrong.push(`while the lookup is out every control and the card's buttons are aria-disabled; live: ${show(live)}`);
    const before = lastFocus(p);
    const b = filled(p.env.tree, 'dogs');
    if (b) await press(p, b, 'the filled button during the lookup');
    await press(p, controlFor(p.env.tree, 'working dogs'), 'working dogs\' control during the lookup');
    if (moveCalls(p).length !== 1) wrong.push(`no second move goes; got ${moveCalls(p).length}`);
    const cards = visibleAll(p.env.tree, (x) => hasClass(x, 'explorer-move-element'));
    if (cards.length !== 1 || !titleIn(cards[0], fill(W().CH128, { name: R, set: 'show dogs' }))) wrong.push(`show dogs' card stays the one open; got ${cards.length} card(s)`);
    if (String(controlFor(p.env.tree, 'working dogs').props['aria-expanded']) !== 'false') wrong.push('working dogs\' control stays closed');
    if (lastFocus(p) !== before) wrong.push('focus stays where it was');
    look.release(OTHER_FOUND());
    await calm(p);
    const panel = panelOf(p.env.tree);
    if (!panel || panel.title !== fill(W().CH134, { name: R, set: 'show dogs' })) wrong.push(`then the panel, titled CH134; got ${show(panel && panel.title)}`);
    else if (panel.words.indexOf(plain(fill(W().CH47, { concept: 'other' }))) < 0) wrong.push(`CH47 names the concept looked up; got ${show(panel.words)}`);
    if (moveCard(p.env.tree)) wrong.push('the panel stands alone in the card\'s place');
    if (visibleAll(p.env.tree, (x) => hasClass(x, 'explorer-move-element')).length) wrong.push('no other card is open');
    if (!panel || !panelFocused(p, panel, fill(W().CH134, { name: R, set: 'show dogs' }))) wrong.push('the panel takes focus');
    if (moveCalls(p).length !== 1 || toastOf(p.env.tree)) wrong.push(`one move in all, and no toast; got ${moveCalls(p).length}, toast ${!!toastOf(p.env.tree)}`);
    if (controlsIn(conceptsCard(p.env.tree)).some((c) => String(c.props['aria-disabled']) === 'true')) wrong.push('once the panel shows, the controls are live again');
    assert(wrong.length === 0, `MV10 (review 1, Blocking 1; ${ADR} Decision 5): ${wrong.join('; ')}`);
  });
});

test('MV11: the filled button pressed twice before the page draws again sends one move, and the controls stay held until its answer shows', async () => {
  const h = hold();
  await withPage({ answers: { move: h } }, async (p) => {
    const wrong = [];
    await openMove(p, 'show dogs', 'MV11');
    await choose(p, 'dogs', 'MV11');
    const b = filled(p.env.tree, 'dogs');
    assert(b, 'MV11 guard: the filled button');
    const e = { preventDefault() {}, stopPropagation() {} };
    b.props.onClick(e);
    b.props.onClick(e);
    await calm(p);
    if (moveCalls(p).length !== 1) wrong.push(`one move; got ${moveCalls(p).length}`);
    const live = heldOff(p).filter((x) => String(x.props['aria-disabled']) !== 'true').map(nameOf);
    if (live.length) wrong.push(`while the first is out, everything stays aria-disabled; live: ${show(live)}`);
    await press(p, controlFor(p.env.tree, 'working dogs'), 'working dogs\' control');
    if (!moveCard(p.env.tree) || !titleIn(moveCard(p.env.tree), fill(W().CH128, { name: R, set: 'show dogs' }))) wrong.push('another control opens nothing while the first is out');
    h.release(null);
    await calm(p);
    if (!toastOf(p.env.tree) || moveCalls(p).length !== 1) wrong.push(`the one move's toast; got toast ${!!toastOf(p.env.tree)}, ${moveCalls(p).length} moves`);
    assert(wrong.length === 0, `MV11 (${ADR} Decision 5): ${wrong.join('; ')}`);
  });
});

test('MV12: a refusal shown while the read after a move is out stands, focused, once that read lands', async () => {
  const again = hold();
  await withPage({ answers: { move: [null, refused(409, 'not-in-from', { input: 'from' })], nodeConcepts: [null, again, null] } }, async (p) => {
    const wrong = [];
    await moveTo(p, 'show dogs', 'dogs', 'MV12');
    if (!toastOf(p.env.tree)) wrong.push('guard: the first move moved');
    await moveTo(p, 'working dogs', 'herding dogs', 'MV12');
    let panel = panelOf(p.env.tree);
    if (!panel || panel.title !== fill(W().CH134, { name: R, set: 'working dogs' })) wrong.push(`guard: the second move's panel; got ${show(panel && panel.title)}`);
    again.release(null);
    await calm(p);
    panel = panelOf(p.env.tree);
    if (!panel || panel.title !== fill(W().CH134, { name: R, set: 'working dogs' })) wrong.push(`the panel stands once the read lands; got ${show(panel && panel.title)}`);
    else if (!panelFocused(p, panel, fill(W().CH134, { name: R, set: 'working dogs' }))) wrong.push('and keeps its focus');
    if (String((controlFor(p.env.tree, 'working dogs') || { props: {} }).props['aria-expanded']) !== 'true') wrong.push('working dogs\' control still reads as open');
    assert(wrong.length === 0, `MV12 (review 1, Non-blocking 7): ${wrong.join('; ')}`);
  });
});

// ── MS1 and MS2: firmware safety (firmware-safety-switch #3, ADR firmware-safety-switch/0003) ───────────────────────

test('MS1: a change of the switch reads list-element-moves again, and the control hidden after a firmware-membership refusal shows again once the new read answers no refusal', async () => {
  const wrong = [];
  try {
    await withPage({ safety: { role: 'owner' }, answers: { move: refused(409, 'firmware-membership', { input: 'node' }) } }, async (p) => {
      if (reads(p, 'moves').length !== 1) wrong.push(`guard: one read of list-element-moves as the page opens; got ${reads(p, 'moves').length}`);
      await moveTo(p, 'show dogs', 'dogs', 'MS1');
      if (controlFor(p.env.tree, 'show dogs')) wrong.push('guard: after the firmware-membership refusal, show dogs\' control is gone (MV6)');
      const before = reads(p, 'moves').length;
      await resafe(p, unlocked('owner', { version: 1 }));
      const more = reads(p, 'moves').length - before;
      if (more !== 1) wrong.push(`version 1 reads list-element-moves again, once (useSafetyFollow, ${SAFETY_ADR} § 4); got ${more} more`);
      if (!controlFor(p.env.tree, 'show dogs')) wrong.push(`"${fill(W().CH127, { name: R, set: 'show dogs' })}" (CH127) shows again: the new read answers no refusal, and the change dropped the refusal from the card's memory (${SAFETY_ADR} § 4); the controls: ${show(controlSets(conceptsCard(p.env.tree)))}`);
      if (!controlFor(p.env.tree, 'working dogs')) wrong.push('working dogs\' control stays');
      if (moveCalls(p).length !== 1) wrong.push(`the change sends no move; got ${moveCalls(p).length}`);
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `MS1 (${SAFETY_ADR} § 4; AC-5): ${wrong.join('; ')}`);
});

test('MS2: with safety off, a membership firmware made whose moves answer no refusal: the move control shows, the move goes through, and the card shows the new set', async () => {
  const wrong = [];
  const G = makeGraph();
  // With safety off, list-element-moves refuses firmware breeds' membership no more, and offers where it may go.
  const fwFree = () => {
    const a = movesAnswer(G);
    const setTo = (k) => ({ tapestryKey: k, name: G.sets.get(k).name, superset: G.sets.get(k).superset });
    a.concepts = a.concepts.map((c) => ({ ...c, moves: c.moves.map((m) => (m.from === 'tk-fw-breeds' ? { from: m.from, refused: null, author: null, to: [setTo('tk-dogs-superset'), setTo('tk-herding')] } : m)) }));
    return ok(a);
  };
  try {
    await withPage({ graph: G, safety: unlocked('owner'), answers: { moves: fwFree } }, async (p) => {
      const c = controlFor(p.env.tree, 'firmware breeds');
      if (!c) { wrong.push(`the card holds "${fill(W().CH127, { name: R, set: 'firmware breeds' })}" (CH127); its controls: ${show(controlSets(conceptsCard(p.env.tree)))}`); return; }
      await moveTo(p, 'firmware breeds', 'dogs', 'MS2');
      const calls = moveCalls(p);
      if (calls.length !== 1 || show(calls[0].body) !== show({ node: 'tk-rover', from: 'tk-fw-breeds', to: 'tk-dogs-superset' })) wrong.push(`one move-element { node, from, to }; got ${show(calls.map((x) => x.body))}`);
      if (panelOf(p.env.tree)) wrong.push(`no refusal; got ${show(panelOf(p.env.tree).words)}`);
      const t = toastOf(p.env.tree);
      const said = plain(fill(W().CH132, { name: R, set: 'firmware breeds', to: 'dogs' }));
      if (!t || flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) !== said) wrong.push(`the toast "${said}" (CH132), as for the instance's own membership; got ${show(t && flat(vtext(t)))}`);
      const want = plain(fill(W().X135, { concept: 'dog', sets: 'dogs, kennel, show dogs and working dogs' }));
      if (sentenceOf(p.env.tree, 'dog') !== want) wrong.push(`dog's line shows the new set; got ${show(sentenceOf(p.env.tree, 'dog'))}, want ${show(want)}`);
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `MS2 (${SAFETY_ADR}, branch 8 follows the server; AC-6): ${wrong.join('; ')}`);
});

// ── MB1 to MB7: a membership's way back (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 5c) ─────

const REL = 'relationship type';
const CORE = 'core relationship types';
const CLASS = 'class relationship types';
/** Rover directly in relationship type's core set, where firmware puts it in the class set: a moved membership. */
const movedGraph = (o = {}) => makeGraph({ lines: [DOG_C, PET_C, WORD_C, REL_C], into: ['tk-core-rt'], firmware: ['tk-class-rt'], ...o });
const wayBack = (set = CLASS) => fill(W().CH355, { name: R, set });
const backLabel = (set = CLASS) => fill(W().CH356[1], { name: R, set });
/** The deepest visible element in `scope` whose words are `s`. */
function deepest(scope, s) {
  const hits = scope ? visibleAll(scope, (x) => flat(vtext(x)) === s) : [];
  return hits.find((x) => !hits.some((y) => y !== x && contains(x, y))) || null;
}
/** CH355's paragraph in `scope`: a p whose words, its buttons aside, are CH355's for `set`. */
const wayBackLine = (scope, set = CLASS) => (scope ? visibleAll(scope, (x) => x.type === 'p' && flat(vtext(x, isButton)) === wayBack(set))[0] || null : null);
/** "Move it back" (CH356): the button named CH356's second string for `set`. */
const backControl = (scope, set = CLASS) => (scope ? buttonsIn(scope).find((b) => nameOf(b) === backLabel(set)) || null : null);
/** Whether the card shows any of the way back: CH355's words for any set, or a control reading CH356. */
function wayBackShown(tree) {
  const card = conceptsCard(tree);
  if (!card) return false;
  const tail = W().CH355.split('{set}').pop().trim();
  return flat(vtext(card)).includes(tail) || buttonsIn(card).some((b) => flat(vtext(b)) === W().CH356[0]);
}
const editsSent = (p) => reads(p, 'edits').length;
/** Wait for CH355 in relationship type's line, and stop the case there, saying so, when it never comes. */
async function wayBackShows(p, what, set = CLASS) {
  for (let i = 0; i < 10 && !wayBackLine(lineOf(p.env.tree, REL), set); i += 1) await calm(p);
  const line = lineOf(p.env.tree, REL);
  assert(line, `${what}: guard: the card draws relationship type's line`);
  const l = wayBackLine(line, set);
  assert(l, `${what}: relationship type's line holds "${wayBack(set)}" (CH355), for the owner, once the edits read lists the membership firmware makes into ${set}; the line reads ${show(flat(vtext(line)))}; edits reads sent: ${editsSent(p)}`);
  return l;
}

test('MB1: for the owner, CH355 stands in relationship type\'s line naming firmware\'s set, followed by "Move it back" (CH356); with CH241 under the line, CH355 comes first', async () => {
  const wrong = [];
  try {
    await withPage({ graph: movedGraph(), safety: unlocked('owner') }, async (p) => {
      const l = await wayBackShows(p, 'MB1');
      const line = lineOf(p.env.tree, REL);
      const ps = visibleAll(line, (x) => x.type === 'p');
      if (ps[0] === l || !(orderOf(line, ps[0]) < orderOf(line, l))) wrong.push('CH355 is a p under the line\'s sentence (X135), not in its place');
      const b = backControl(line);
      if (!b) wrong.push(`"${W().CH356[0]}" (CH356) follows CH355, named "${backLabel()}"; the line's controls: ${show(buttonsIn(line).map(nameOf))}`);
      else {
        if (flat(vtext(b)) !== W().CH356[0]) wrong.push(`the control reads "${W().CH356[0]}"; got ${show(flat(vtext(b)))}`);
        if (b.props.type !== 'button') wrong.push(`a button type="button"; got ${show(b.props.type)}`);
        if (String(b.props['aria-expanded']) !== 'false') wrong.push(`it reads as closed (aria-expanded false); got ${show(b.props['aria-expanded'])}`);
        if (orderOf(line, b) < orderOf(line, l)) wrong.push('CH356 follows CH355');
      }
      for (const other of ['dog', 'pet', 'word']) if (wayBackLine(lineOf(p.env.tree, other))) wrong.push(`no CH355 on ${other}'s line`);
      const e = reads(p, 'edits');
      if (e.length !== 1 || e[0].pathname !== EDITS_PATH || e[0].query.get('node') !== 'tk-rover') wrong.push(`the page reads ${EDITS_PATH}?node=tk-rover once; got ${show(e.map((x) => x.url))}`);
      if (moveCalls(p).length) wrong.push('nothing is moved');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  // Relationship type the one concept (word aside), with takesMemberships: its line is the last, so CH241 shows under it.
  try {
    await withPage({ graph: movedGraph({ lines: [REL_C, WORD_C], takes: true }), safety: unlocked('owner') }, async (p) => {
      await calm(p);
      const say = deepest(lineOf(p.env.tree, REL), plain(fill(W().CH241, { name: R, concept: REL, kind: 'word' })));
      assert(say, `MB1 with CH241: guard: relationship type is Rover's one concept, so its line holds CH241; the line reads ${show(lineOf(p.env.tree, REL) && flat(vtext(lineOf(p.env.tree, REL))))}`);
      const l = await wayBackShows(p, 'MB1 with CH241');
      const line = lineOf(p.env.tree, REL);
      const said = deepest(line, plain(fill(W().CH241, { name: R, concept: REL, kind: 'word' })));
      if (!said || !(orderOf(line, l) < orderOf(line, said))) wrong.push('with CH241: CH355 stands before CH241, since it is about the line\'s set');
      const b = backControl(line);
      if (!b || !said || !(orderOf(line, b) < orderOf(line, said))) wrong.push('with CH241: "Move it back" follows CH355, before CH241');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `MB1 (story AC-11; ${RESTORE_ADR} § 5c; guide, "Story 4: a membership's way back"): ${wrong.join('; ')}`);
});

test('MB2: "Move it back" opens the move card in the line for core relationship types, with class relationship types chosen: CH128, CH129\'s button, CH130, the filled CH131; Cancel closes it and sends nothing', async () => {
  await withPage({ graph: movedGraph(), safety: unlocked('owner') }, async (p) => {
    const wrong = [];
    await wayBackShows(p, 'MB2');
    const b = backControl(lineOf(p.env.tree, REL));
    assert(b, `MB2: "${W().CH356[0]}" (CH356), named "${backLabel()}", follows CH355`);
    await press(p, b, `"${W().CH356[0]}"`);
    const card = moveCard(p.env.tree);
    assert(card, 'MB2: the press opens the move card (.explorer-move-element)');
    if (!contains(lineOf(p.env.tree, REL), card)) wrong.push('the card stands in relationship type\'s line');
    if (!titleIn(card, fill(W().CH128, { name: R, set: CORE }))) wrong.push(`its title reads "${fill(W().CH128, { name: R, set: CORE })}" (CH128), for the set Rover sits in now`);
    const chooser = chooserButton(card);
    if (!chooser || flat(vtext(chooser)) !== CLASS) wrong.push(`firmware's set is already chosen: CH129's button reads "${CLASS}"; got ${show(chooser && flat(vtext(chooser)))}`);
    const says = fill(W().CH130, { name: R, set: CORE, to: CLASS, concept: REL });
    if (!hasText(card, says)) wrong.push(`"${says}" (CH130)`);
    const go = filled(p.env.tree, CLASS);
    if (!go || go.props['data-variant'] !== 'primary') wrong.push(`the filled "${fill(W().CH131, { name: R, to: CLASS })}" (CH131)`);
    const again = backControl(lineOf(p.env.tree, REL));
    if (!again || String(again.props['aria-expanded']) !== 'true') wrong.push(`"${W().CH356[0]}" reads as open (aria-expanded true); got ${show(again && again.props['aria-expanded'])}`);
    if (!focusedOn(p, (f) => hasClass(f, 'explorer-chooser-button'))) wrong.push(`focus moves as the move card's does, to CH129's button; got ${show(lastFocus(p) && [lastFocus(p).type, flat(vtext(lastFocus(p)))])}`);
    if (moveCalls(p).length) wrong.push('opening the card sends nothing');
    await press(p, buttonNamed(card, W().CH27), `"${W().CH27}"`);
    if (moveCard(p.env.tree)) wrong.push('Cancel closes the card');
    if (moveCalls(p).length) wrong.push('Cancel sends nothing');
    if (!focusedOn(p, focusNamed(backLabel()))) wrong.push(`after Cancel focus goes back to "${W().CH356[0]}", as the move card's does to its opener`);
    assert(wrong.length === 0, `MB2 (story AC-11, AC-12; guide decision 73): ${wrong.join('; ')}`);
  });
});

test('MB3: CH131 sends move-element { node, from: core, to: class }; moved: the toast CH132, both the concepts read and the edits read go again, and with the edits answer empty CH355 and CH356 are gone', async () => {
  await withPage({ graph: movedGraph(), safety: unlocked('owner') }, async (p) => {
    const wrong = [];
    await wayBackShows(p, 'MB3');
    const b = backControl(lineOf(p.env.tree, REL));
    assert(b, `MB3: "${W().CH356[0]}" (CH356) follows CH355`);
    await press(p, b, `"${W().CH356[0]}"`);
    const go = filled(p.env.tree, CLASS);
    assert(go, `MB3: the move card holds the filled "${fill(W().CH131, { name: R, to: CLASS })}" (CH131)`);
    const concepts0 = reads(p, 'nodeConcepts').length;
    const edits0 = editsSent(p);
    await press(p, go, 'the filled button');
    for (let i = 0; i < 6 && wayBackShown(p.env.tree); i += 1) await calm(p);
    const m = moveCalls(p);
    if (m.length !== 1 || !same(m[0].body, { node: 'tk-rover', from: 'tk-core-rt', to: 'tk-class-rt' })) wrong.push(`one move-element { node, from: core's key, to: class's key }; got ${show(m.map((x) => x.body))}`);
    const t = toastOf(p.env.tree);
    const words = plain(fill(W().CH132, { name: R, set: CORE, to: CLASS }));
    if (!t || flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) !== words) wrong.push(`the toast reads "${words}" (CH132); got ${show(t && flat(vtext(t)))}`);
    if (reads(p, 'nodeConcepts').length <= concepts0) wrong.push('the card reads list-node-concepts again');
    if (editsSent(p) <= edits0) wrong.push('the page asks the edits read again');
    if (wayBackShown(p.env.tree)) wrong.push(`with the new edits answer empty, CH355 and CH356 are gone; the line reads ${show(lineOf(p.env.tree, REL) && flat(vtext(lineOf(p.env.tree, REL))))}`);
    if (moveCard(p.env.tree)) wrong.push('the move card closes');
    assert(wrong.length === 0, `MB3 (story AC-11; guide, "Moved back"): ${wrong.join('; ')}`);
  });
});

test('MB4: a line holding Rover directly in two sets of relationship type shows CH355 and no "Move it back"', async () => {
  await withPage({ graph: movedGraph({ into: ['tk-core-rt', 'tk-symmetric-rt'] }), safety: unlocked('owner') }, async (p) => {
    const wrong = [];
    await wayBackShows(p, 'MB4');
    const line = lineOf(p.env.tree, REL);
    if (backControl(line) || buttonsIn(line).some((b) => flat(vtext(b)) === W().CH356[0])) wrong.push(`no "${W().CH356[0]}" (CH356) when Rover sits directly in two of the concept's sets`);
    assert(wrong.length === 0, `MB4 (story AC-11; guide, "More than one set to leave"): ${wrong.join('; ')}`);
  });
});

test('MB5: no CH355 for an admin, who sends no edits read, nor for the owner when the edits read answers nothing or fails', async () => {
  const wrong = [];
  const variants = [
    { what: 'an admin', o: { role: 'admin', graph: movedGraph(), safety: unlocked('admin') }, read: false },
    { what: 'the owner, the edits read answering nothing', o: { graph: movedGraph({ firmware: [] }), safety: unlocked('owner') } },
    { what: 'the owner, the edits read answering 500', o: { graph: movedGraph(), safety: unlocked('owner'), answers: { edits: R500 } } },
    { what: 'the owner, the edits read thrown', o: { graph: movedGraph(), safety: unlocked('owner'), answers: { edits: THROW } } },
  ];
  for (const v of variants) {
    try {
      await withPage(v.o, async (p) => {
        await calm(p);
        await calm(p);
        assert(lineOf(p.env.tree, REL), `MB5 ${v.what}: guard: the card draws relationship type's line`);
        if (wayBackShown(p.env.tree)) wrong.push(`${v.what}: no CH355 and no CH356`);
        if (v.read === false && editsSent(p)) wrong.push(`${v.what}: no edits read; got ${editsSent(p)}`);
        if (alertOf(conceptsCard(p.env.tree))) wrong.push(`${v.what}: no failure panel in the card (decision 76)`);
      });
    } catch (err) { wrong.push(`${v.what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `MB5 (story AC-7; guide decision 76): ${wrong.join('; ')}`);
});

test('MB6: with the default context (safety on), CH355 and "Move it back" still show for the owner', async () => {
  await withPage({ graph: movedGraph() }, async (p) => {
    await wayBackShows(p, 'MB6');
    const b = backControl(lineOf(p.env.tree, REL));
    assert(b, `MB6: "${W().CH356[0]}" (CH356) shows with safety on: a move back takes out the instance's own link, which no lock holds (story AC-11)`);
  });
});

test('MB7: a take-out, a missing membership from a set of a concept that is none of Rover\'s lines, shows nothing in this card', async () => {
  await withPage({ graph: movedGraph({ firmware: ['tk-working-breeds'] }), safety: unlocked('owner') }, async (p) => {
    const wrong = [];
    await calm(p);
    await calm(p);
    assert(lineOf(p.env.tree, REL), 'MB7: guard: the card draws relationship type\'s line');
    if (wayBackShown(p.env.tree)) wrong.push('no CH355 and no CH356: the take-out is the restore\'s (decision 74)');
    if (flat(vtext(conceptsCard(p.env.tree))).includes('working breeds')) wrong.push('the card names no set of breed');
    assert(wrong.length === 0, `MB7 (story AC-11; ${RESTORE_ADR} § 5c): ${wrong.join('; ')}`);
  });
});

test('MB8: when list-element-moves does not offer firmware\'s set from the set Rover sits in, CH355 still stands and no "Move it back" shows', async () => {
  const wrong = [];
  // The read as the fake gives it, with core relationship types' move changed: `change` takes that move and gives it back.
  // `served` counts the reads this answered, so a case whose fake threw (and whose read the page took as failed) fails.
  let served = 0;
  const movesWith = (G, change) => (call) => {
    if (call.query.get('node') !== 'tk-rover') return null;
    const data = movesAnswer(G);
    const changed = { ...data, concepts: data.concepts.map((c) => ({ ...c, moves: c.moves.map((m) => (m.from === 'tk-core-rt' ? change(m) : m)) })) };
    served += 1;
    return ok(changed);
  };
  const CLAIMANT = '9a'.repeat(32);
  const variants = [
    ['offering only symmetric relationship types', (m) => ({ ...m, to: m.to.filter((t) => t.tapestryKey !== 'tk-class-rt') })],
    ['refusing the move (author-claim)', (m) => ({ ...m, refused: 'author-claim', author: CLAIMANT, to: [] })],
  ];
  for (const [what, change] of variants) {
    try {
      const G = movedGraph();
      served = 0;
      await withPage({ graph: G, safety: unlocked('owner'), answers: { moves: movesWith(G, change) } }, async (p) => {
        await wayBackShows(p, `MB8 ${what}`);
        assert(served > 0 && reads(p, 'moves').length === served, `guard: list-element-moves was answered by the case's fake; served ${served} of ${reads(p, 'moves').length}`);
        const line = lineOf(p.env.tree, REL);
        if (backControl(line) || buttonsIn(line).some((b) => flat(vtext(b)) === W().CH356[0])) wrong.push(`${what}: no "${W().CH356[0]}" (CH356): the move it would open is not on offer`);
        if (moveCalls(p).length) wrong.push(`${what}: nothing is moved`);
      });
    } catch (err) { wrong.push(`${what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `MB8 (story AC-11; ${RESTORE_ADR} § 5c: the move back shows only where list-element-moves offers the move to firmware's set; review round 1, finding 11): ${wrong.join('; ')}`);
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

test('MV13: a move whose commit is not confirmed: the panel says so, with no Try again, and the card reads both reads again', async () => {
  const wrong = [];
  await withPage({ answers: { move: UNKNOWN } }, async (p) => {
    const counts = () => ['nodeConcepts', 'moves'].map((k) => reads(p, k).length);
    const before = counts();
    await moveTo(p, 'show dogs', 'dogs', 'MV13');
    const panel = panelOf(p.env.tree);
    for (const w of unknownWrong(panel && panel.alert, W().X33[0])) wrong.push(w);
    if (show(counts()) !== show(before.map((n) => n + 1))) wrong.push(`both reads run again; got ${show(before)} then ${show(counts())}`);
    if (reads(p, 'move').length !== 1) wrong.push('one POST');
  });
  assert(wrong.length === 0, `MV13: ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #10: move an element from one set of a concept to another${NL}`);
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
