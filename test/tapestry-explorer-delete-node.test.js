'use strict';
/**
 * tapestry-explorer-change #7: delete a word from its page, saying first what goes with it, rendered in Node from the
 * outside. The control "Delete {name}…" (CH14) and who sees it, the confirm card (CH55 to CH60) from delete-node's dry
 * run, the blocked panel (CH50, CH137), the delete and the concept's page after it with its toast (CH138 to CH140, CH34,
 * CH64), and the other refusals (CH47, CH52 to CH54, X33).
 *
 * Story: engineering-team/stories/tapestry-explorer-change/7-delete-a-node.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0007-delete-a-node.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/7-delete-a-node.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-new-element.test.js's (the stand-in router, the design system's
 * Button and Card, the window, the tree readers, the recorded focus and the stand-in for ExplorerPage with its toast),
 * copied as each page suite copies it, with one change: the stand-in router keeps the state a navigation gives, so the
 * concept's page reads the focus target the delete leaves (ADR 0007 Decision 6). fetch answers, by kind:
 *   - 'word'         GET  list-validation-nodes     the word's head: node, concepts, place (no JSON Schema node)
 *   - 'nodeConcepts' GET  list-node-concepts        the word's concepts
 *   - 'fields'       GET  list-node-fields          no fields
 *   - 'nonWord'      GET  describe-non-word         a node outside every concept
 *   - 'advanced'     GET  describe-properties       a node's Neo4j properties, for its Advanced (refused here)
 *   - 'part'         GET  describe-part             a concept part's tab (refused here)
 *   - 'conceptPage'  GET  list-concepts?concept=…   dog's row, on the concept's page after the delete
 *   - 'elements'     GET  list-elements             dog's elements: Rover goes once it is deleted
 *   - 'marks'        GET  check-elements            no JSON Schema node, so no marks
 *   - 'section'      GET  describe-section          no-section: this fake's words hold no sections (tapestry-explorer-change #20)
 *   - 'dry'          POST delete-node, dryRun true  would-delete with what the fake holds, or any answer a test gives
 *   - 'delete'       POST delete-node, no dryRun    deleted, or any answer a test gives
 *   - 'edits'        GET  /api/tapestry/lifecycle/firmware-edits?node=…   nothing listed ({ count: 0, … }); the read
 *                                                  story firmware-safety-switch #4's word page sends for the owner on a
 *                                                  word of its own; no case asserts on it, it keeps the page served
 *
 * Rover is one of the instance's own words, an element of dog, with three relationships (LIVES_ON the farm, CHILD_OF
 * Bella, and Max FRIEND_OF Rover) and one tag, as the ConfirmDelete drawing has it. Biscuit has twelve relationships
 * and two tags. Rex is another author's word, Fido one of firmware's own elements (its dry run is refused), and dog's
 * superset a set.
 *
 *   DN1  the owner and an admin see "Delete Rover…" at the title row's end once the page's dry run answers would-delete,
 *        and not while it is out; one dry run, a POST of { node, dryRun: true } as JSON (story firmware-safety-switch #4
 *        re-aims the body: { node, dryRun: true, acceptBreaking: true }; review round 1, finding 18: the end of the row's
 *        controls group, the row's last child, counts as its end)
 *   DN2  no control and no dry run for a reader who may not write, another author's word, a set, or Advanced; no
 *        control when the dry run is refused, fails, or answers already-gone
 *   DN3  the confirm card: a fresh dry run; the control open (aria-expanded, body color and semibold); CH55 focused;
 *        CH56, one row for each relationship with its type in mono, then the tags row; CH58; the filled CH59 and the
 *        text control CH60; no red; it stands between the head and the tabs
 *   DN4  Keep, Esc and the control again close the card, send nothing, and focus returns to the control
 *   DN5  while the press's dry run is out the card shows its title over still bars, and no list and no delete button
 *   DN6  past 10 rows: the first 10 and "and 3 more"; a tag's relationship by the tag's type in a square tag; a node
 *        with no name by its key cut to 8
 *   DN7  blocked: the control shows; the card is a failure panel, CH50's title and sentence, one CH137 row in its form
 *        for more, with "3 nodes" and the first two names, and no delete button
 *   DN13 blocked by one node: the one CH137 row is its form for one node, with that node's name and no count
 *   DN14 the card opened, closed and opened again while the first press's dry run is out: no failure panel, no second
 *        dry run while it is out, and the card lists once that dry run answers. Story firmware-safety-switch #3 (review
 *        round 11, findings 33 and 34) sets one rule for every press: once the first dry run answers, the reopened card
 *        sends its own, so it never lists an answer sent before it opened; DN14 now counts three dry runs then
 *   DN15 the reader leaves the page while the delete is out: no move to dog's Elements tab and no focus move there;
 *        the toast CH138 shows where the reader is
 *   DN8  deleting: CH59 and CH60 disabled; one POST of { node }; then dog's Elements tab, the toast CH138 with "See the
 *        change" to the change entry and Close with CH64's accessible name; focus on the Elements card's head
 *   DN9  letterRemains: CH139 follows CH138 in the toast's sentence
 *   DN10 already gone, from the delete or from the press's dry run: dog's page and CH140 with Close alone
 *   DN11 the other refusals: protected-concept reads CH47 with the concept; a 500 and a failed fetch read CH52 with
 *        "Try again", which sends the same call; any other reads CH54 with CH53 opening its code alone; each titled
 *        CH50's title; a 401 goes to the gate; no page shows the operation's words
 *   DN12 the files: explorer.css holds the control's place, its open look, the card, the list and the actions, with no
 *        color of its own; useChange takes keepToast; ToastProvider's show takes a path
 *
 * EXPECTED at Test Design: DN1 to DN11 fail at the first missing control ("Delete Rover…" is not on the page) or, for
 * DN2, pass where they ask for nothing but fail where they ask that no dry run was sent only once a page sends one;
 * DN12 at the first missing CSS rule.
 *
 * Story firmware-safety-switch #3, the switch and firmware's controls in the Explorer
 * (engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md; ADR
 * firmware-safety-switch/0003; plan 3-explorer-switch-and-firmware-controls.test-plan.md). open() takes o.safety: the
 * stand-in for ExplorerPage then wraps its outlet in FirmwareSafetyContext.Provider with the value
 * { ...DEFAULT_SAFETY, ...o.safety }, loading FirmwareSafetyContext.jsx only then, and p.setSafety(next) gives the
 * provider a new value, as its state changes. A case with no safety value runs as before: the default context is
 * locked, today's Explorer. Fido, firmware's own element, answers here as it would with safety off. It adds:
 *   DS1  a check refused load-bearing shows "Delete Fido…" (CH14); pressing it shows the card's refusal panel, titled
 *        CH50, with CH54 and load-bearing under CH53; nothing is deleted (re-aimed by story 4, below: no control)
 *   DS2  a dry run answering would-delete with firmware true: CH341's first form after the list and before CH58; with
 *        firmware false, no CH341
 *   DS3  version 1 sends the check again, and a card open on Rover, one of the instance's own words, stays open when
 *        the new check still shows CH14
 *
 * EXPECTED NOW (pre-implementation): DS1 fails at the missing CH14 (deleteShown hides the control for a refused
 * check); DS2 at the missing CH341; DS3 at the missing FirmwareSafetyContext.jsx, which a case that passes a safety
 * value loads. Every other case passes, run with no safety value.
 *
 * Story 3's review round 1 (finding 1; ADR firmware-safety-switch/0003 § 5's table, "ChangeFailure": CH339) adds:
 *   DS4  Fido's check answers would-delete, so "Delete Fido…" shows, and the card's dry run is refused firmware-node: in
 *        the card's place under CH50, in LockLine's root (.explorer-lock-line), CH339's first form, then CH340 only for
 *        a dry run sent while the page read safety off, then CH330 as a button for the owner or CH331 as text for an
 *        admin; no CH54, no CH53 and no "Try again"; recheck (a spy) is called once for a dry run sent while the page
 *        read safety off, and never for one sent while it read safety on
 *
 * EXPECTED NOW (review round 1, before its fixes): DS4 fails at the panel, which reads CH54 with the code under CH53
 * and no lock line.
 *
 * Story 3's review round 2 (finding 15; ADR firmware-safety-switch/0003 Amendment 2, items 1, 2 and 4) adds two cases
 * whose recheck turns the switch: relock() counts its calls and, once the re-read's round trip is over (a timer), gives
 * the safety value locked with its version raised, as FirmwareSafetyProvider does when the switch came on elsewhere. The
 * word's page follows by reading the word again (refreshWord, ADR § 4), which sends the check again, and the new check,
 * refused firmware-node, hides "Delete Fido…". attachRefs now clears a ref whose element left the tree, as React does.
 *   DS5  Fido's card, its dry run refused firmware-node while the page read safety off: after the re-read, the word read
 *        again and the new check, "Delete Fido…" has gone, and the card and its lock panel still stand under CH50:
 *        CH339's first form, CH340, then CH330 for the owner or CH331 for an admin. Esc closes it; focus goes to the
 *        word's title (tabIndex -1), the control stays gone, and nothing is sent
 *   DS6  Fido's delete, sent while the page read safety off, is out when safety comes on and the new check hides
 *        "Delete Fido…": the card stays; the delete's answer decides (Amendment 2, item 2): refused firmware-node, the
 *        card shows the same lock panel; a 500, CH52 with Try again; either stays till Esc, which closes it with focus on
 *        the title, and nothing is sent
 *   DS7  (review round 7, finding 27) Fido's card, asking to confirm, closes when safety comes on and the new check
 *        hides "Delete Fido…", moving no focus; when safety goes off again and the control comes back, no card stands:
 *        closed, not hidden (Amendment 2, item 3)
 *   DS8  (review round 8, finding 29) DS7 for a card showing a failure: Fido's card, its dry run met with a 500 while
 *        safety is off, shows CH52 with Try again; it closes when safety comes on and the new check hides "Delete Fido…",
 *        moving no focus; when safety goes off again and the control comes back, no card stands (Amendment 2, item 3)
 *   DS9  (review round 9, finding 30) DS7 for a card reading its dry run: Fido's card, its dry run held, closes when
 *        safety comes on and the new check hides "Delete Fido…", moving no focus; once safety is off again and the
 *        control is back, and once the held dry run answers, no card stands (Amendment 2, item 3)
 *   DS10 (review round 10, finding 31) Fido's card closes with its control while its dry run is out; safety goes off
 *        again; a press runs a new dry run, whose answer the card lists, and the old one's answer, a lock refusal, is
 *        dropped (item 3: "a later press runs a new dry run")
 *   DS11 (review round 11, finding 33) Fido's card, closed by the reader while its dry run is out; safety on, then
 *        off again; a press runs a new dry run once that one answers, the card lists it, and the old answer, a lock
 *        refusal, is dropped
 *   DS12 (review round 11, finding 32) a press waiting for an old dry run sends nothing once the reader has left
 *        Fido's page for Rex's
 *   DS13 (review round 12, finding 35) DN14's path on Rover: the press that waits takes the toast away as it is
 *        pressed; a toast shown while it waits (a stand-in) stays once its own dry run goes
 *   DS14 (review round 12, finding 36) Rover's card opened three times while the first press's dry run is out: one
 *        new dry run once it answers, the last press's
 *
 * EXPECTED NOW (review round 2, before its fixes): DS5 fails at the panel, which the new check closes with its control;
 * DS6 fails at the card, which is hidden while its delete is out once the new check hides its control, and closed when
 * its answer comes.
 * DS7 (review round 7) passes: it pins the word page's close, which no case covered. It fails with the card hidden, not
 * closed, when the new check hides its control.
 * DS8 (review round 8) passes too: it fails with a card showing a failure hidden, not closed, when the new check hides
 * its control.
 * DS9 (review round 9) passes: it fails with a card reading its dry run hidden, not closed, when the new check hides its
 * control.
 * EXPECTED NOW (review round 10, before its fix): DS10 fails: the press takes the old dry run's answer and sends none of
 * its own, so the card shows the old lock refusal with safety off.
 * EXPECTED NOW (review round 11, before its fix): DN14 fails at its new count: the reopened card takes the first dry
 * run's answer and sends none of its own. DS11 and DS12 pass and stand as guards: round 10's fix already closes a
 * word's card through closeWithControl whether or not it is open, and the page's cleanup closes the card when the
 * reader leaves.
 * EXPECTED NOW (review round 12, before its fix): DS13 fails: the waiting press leaves the toast until its dry run goes,
 * then takes away the one shown while it waited. DS14 passes and stands as a guard: it fails when a press that a later
 * one replaced still sends once the wait ends.
 *
 * Story firmware-safety-switch #4, the load-bearing confirm
 * (engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md; ADR firmware-safety-switch/0004
 * § 1a; plan 4-load-bearing-confirm-and-restore.test-plan.md, "Existing suites: new cases and re-aims"). The check and
 * the press's dry run now send acceptBreaking: true, and the delete sends it only after a dry run that named
 * loadBearing. The fake gains a word setting: openFido(lb) gives a graph whose Fido answers delete-node as it does with
 * safety off (would-delete, firmware true) and, when lb names a case, carries loadBearing on its dry run and its delete,
 * whatever the call sends (the plan: "Its fake answers 'dry' with loadBearing when a test sets it"); what the page sends
 * is pinned by the cases. A body is compared with its keys sorted (canon), so no case pins the order a page builds it
 * in. The fake also serves GET /api/tapestry/lifecycle/firmware-edits ('edits', nothing listed), the read story 4's word
 * page sends for the owner (ADR 0004 Amendment 1, item 2), so this suite's pages stay served once it does. Re-aimed:
 *   DN1  its body check: { node, dryRun: true, acceptBreaking: true }
 *   DS3  its body check: the check sent again is { node, dryRun: true, acceptBreaking: true }
 *   DS1  a check refused load-bearing shows no "Delete Fido…": the check accepts, so such a refusal is no longer how a
 *        load-bearing delete arrives (plan RL13)
 * It adds:
 *   DNL1 the check's dry run and the press's dry run are each POST { node, dryRun: true, acceptBreaking: true }
 *   DNL2 a would-delete with loadBearing relationship-type and firmware true, for the owner and an admin with safety
 *        off: CH55, then the block (.explorer-load-bearing) holding CH342's first form and CH343's second sentence, each
 *        a p, then the list, CH341 and CH58; the one filled button reads CH344, then CH60; no red
 *   DNL3 CH344 sends one POST { node, acceptBreaking: true }; deleted shows what DN8 shows
 *   DNL4 a would-delete with no loadBearing (firmware true): no block, no CH342, CH59; the delete is { node } with no
 *        acceptBreaking key
 *   DNL5 Keep and Esc on DNL2's card close it, send nothing and delete nothing
 *   DNL6 after DNL2's CH344, a lock refusal (firmware-node, sent with safety read off) shows story 3's lock panel under
 *        CH50; a 500 shows CH52 with "Try again", which resends { node, acceptBreaking: true }
 *   DNL7 (review round 1, finding 4) a would-delete naming a loadBearing case the card has no words for: no block,
 *        CH59, and the delete is { node } with no acceptBreaking, so it meets the operation's refusal: CH54 under CH50,
 *        with CH53 opening the code load-bearing. The Explorer accepts only a breaking change its card words
 *
 * EXPECTED NOW (story 4, pre-implementation): DN1, DS3 and DNL1 fail on the dry run's body, which lacks acceptBreaking;
 * DS1 fails at "Delete Fido…", which deleteShown still shows for a load-bearing refusal; DNL2 fails at the missing
 * block; DNL3 and DNL6 at the missing CH344. DNL4 and DNL5 pass now: they pin today's behaviour (no block, CH59, a
 * delete of { node } alone; Keep and Esc).
 * EXPECTED NOW (review round 1, before its fixes): DNL7 fails at the delete's body, which carries acceptBreaking for
 * any loadBearing string.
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
const ADR = 'ADR tapestry-explorer-change/0007';
// Story firmware-safety-switch #3: the safety context, loaded only by a case that passes a safety value.
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const SAFETY_ADR = 'ADR firmware-safety-switch/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const OTHER = '9a'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
const nodePath = (k) => `/explorer/node/${k}`;
const DOG = conceptPath('tk-dog', 'elements');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
/** A body as JSON with its keys sorted (story firmware-safety-switch #4), so a check of what a page sends pins its keys
 *  and values, not the order the page builds it in. */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));

// The operation's own words: no page may show them (design guide, "A refusal").
const SECRET = 'Rover per design D9: run graph delete-node with the change log';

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
    CH14: one('CH14'), CH34: one('CH34'), CH47: one('CH47'), CH50: words('CH50'), CH52: one('CH52'), CH53: words('CH53'),
    CH54: one('CH54'), CH55: one('CH55'), CH56: one('CH56'), CH57: one('CH57'), CH58: one('CH58'), CH59: one('CH59'),
    CH60: one('CH60'), CH64: words('CH64'), CH137: words('CH137'), CH138: one('CH138'), CH139: one('CH139'), CH140: one('CH140'),
    CH142: words('CH142'), CH341: words('CH341'),
    // firmware-safety-switch #4: the load-bearing block and its button.
    CH342: words('CH342'), CH343: words('CH343'), CH344: one('CH344'),
    X33: words('X33'), X177: words('X177'),
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const nodeOf = (k, name, o = {}) => ({ tapestryKey: k, name, address: `39999:${o.author || AUTHOR}:${k}`, author: o.author || AUTHOR, own: o.own !== false });
const DOG_C = { tapestryKey: 'tk-dog', name: 'dog' };
const DOG_SUPERSET = { tapestryKey: 'tk-dog-superset', name: 'superset for the concept of dogs' };
const rel = (type, direction, node, tag = null) => ({ type, direction, from: 'f', to: 't', node, properties: {}, tag });
const UNNAMED = '0a1b2c3d-0000-4000-8000-000000000001';

function makeGraph() {
  const words2 = new Map();
  const add = (k, name, o = {}) => {
    const wd = {
      key: k, name, node: nodeOf(k, name, o), concepts: o.concepts || [DOG_C],
      place: o.place === undefined ? { as: 'element', concept: DOG_C } : o.place,
      rels: o.rels || [], tags: o.tags || 0, letter: !!o.letter,
    };
    words2.set(k, wd);
    return wd;
  };
  add('tk-rover', 'Rover', {
    rels: [rel('LIVES_ON', 'out', nodeOf('tk-farm', 'the farm')), rel('CHILD_OF', 'out', nodeOf('tk-bella', 'Bella')), rel('FRIEND_OF', 'in', nodeOf('tk-max', 'Max'))],
    tags: 1,
  });
  add('tk-biscuit', 'Biscuit', {
    rels: [
      rel('REFERENCES', 'out', nodeOf('tk-max', 'Max'), { key: 'tk-tag-pet', type: 'pet' }),
      rel('CITES', 'out', nodeOf(UNNAMED, null)),
      ...Array.from({ length: 10 }, (_, i) => rel('KNOWS', 'out', nodeOf(`tk-n${i}`, `Pup ${i + 1}`))),
    ],
    tags: 2,
  });
  add('tk-rex', 'Rex', { author: OTHER, own: false });
  add('tk-fido', 'Fido');
  add('tk-dog-superset', DOG_SUPERSET.name, { place: { as: 'superset', concept: DOG_C } });
  const dog = { key: 'tk-dog', name: 'dog', names: { singular: 'dog', plural: 'dogs' }, superset: DOG_SUPERSET };
  return { words: words2, dog, gone: new Set(), deleted: 0 };
}
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph delete-node failed: ${SECRET}`, code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in as the owner or an admin to do this.', code: 'sign-in-required' } };
const THROW = { __throw: 'Failed to fetch' };
// The operations' refusal of a write firmware's own code depends on, with safety off (ADR firmware-safety-switch/0002).
const LOAD_BEARING = { __status: 409, body: { success: false, code: 'load-bearing', input: 'acceptBreaking' } };
const answerNode = (wd) => ({ ...wd.node, hasLetter: wd.letter });
const CONCEPTS_WERE = [{ concept: 'tk-dog', name: 'dog', address: `39998:${AUTHOR}:dog` }];

/** delete-node's answer for a word, as it gives it: with dryRun would-delete, without it deleted (the fake drops it). */
function deleteAnswer(G, call) {
  const k = call.body && call.body.node;
  const wd = G.words.get(k);
  if (!wd) return refused(404, 'unknown-node');
  if (G.gone.has(k)) return ok({ outcome: 'already-gone', node: answerNode(wd), concepts: CONCEPTS_WERE, relationships: [], tags: 0, letterRemains: wd.letter, cacheRemains: false, deletion: { id: 'tk-change-0' }, reasons: [], note: SECRET });
  if (k === 'tk-fido' && !wd.safetyOff) return refused(409, 'firmware-node', { input: 'node' });
  if (k === 'tk-rex') return refused(403, 'not-own-node', { input: 'node' });
  const base = { node: answerNode(wd), concepts: CONCEPTS_WERE, relationships: wd.rels, tags: wd.tags, letterRemains: wd.letter, cacheRemains: false, deletion: null, reasons: [], note: SECRET };
  // firmware-safety-switch #4 (openFido): with safety off, firmware's own, and the load-bearing case a test sets.
  if (wd.firmware) base.firmware = true;
  if (wd.loadBearing) base.loadBearing = wd.loadBearing;
  if (call.body.dryRun === true) return ok({ outcome: 'would-delete', ...base, change: null });
  G.gone.add(k);
  G.deleted += 1;
  return ok({ outcome: 'deleted', ...base, change: { id: `tk-change-${G.deleted}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph delete-node', changes: [] } });
}
const blockedBy = (nodes) => ok({
  outcome: 'blocked', node: nodeOf('tk-rover', 'Rover'), concepts: CONCEPTS_WERE, relationships: [], tags: 0, letterRemains: false, cacheRemains: false, deletion: null,
  reasons: [{ code: 'holds-elements', kind: 'elements-through', count: nodes.length, nodes, message: SECRET, clearedByWithLinks: false }],
  note: SECRET, change: null,
});
const BLOCKED = blockedBy([nodeOf('tk-max', 'Max'), nodeOf('tk-bella', 'Bella'), nodeOf('tk-spot', 'Spot')]);
const BLOCKED_BY_ONE = blockedBy([nodeOf('tk-max', 'Max')]);
const gone = (G) => ok({ outcome: 'already-gone', node: answerNode(G.words.get('tk-rover')), concepts: CONCEPTS_WERE, relationships: [], tags: 0, letterRemains: false, cacheRemains: false, deletion: { id: 'tk-change-0' }, reasons: [], note: SECRET });

function defaultAnswer(G, call) {
  const q = call.query;
  if (['word', 'nodeConcepts', 'fields', 'nonWord', 'advanced'].includes(call.kind)) {
    const k = q.get('node');
    const wd = G.words.get(k);
    if (!wd || G.gone.has(k)) return refused(404, 'unknown-node');
    const concepts = wd.concepts.map((c) => ({ tapestryKey: c.tapestryKey, name: c.name }));
    if (call.kind === 'word') return ok({ node: wd.node, pov: POV, concepts, validationNodes: [], place: wd.place, relationshipRecord: false, tapestry: false });
    if (call.kind === 'nodeConcepts') return ok({ node: k, pov: POV, concepts: concepts.map((c) => ({ ...c, key: c.name, sets: [DOG_SUPERSET] })), wordTypes: null });
    if (call.kind === 'fields') return ok({ node: k, pov: POV, header: false, json: 'missing', concepts: concepts.map((c) => ({ ...c, key: c.name })), sections: {}, schemas: [] });
    if (call.kind === 'nonWord') return ok({ node: wd.node, kind: 'word', workedOutName: null, pov: POV });
    return R500;
  }
  if (call.kind === 'conceptPage') {
    const d = G.dog;
    return q.get('concept') === 'tk-dog' ? ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [{ ...nodeOf('tk-dog', 'dog'), address: `39998:${AUTHOR}:dog`, description: null, names: d.names, hasSuperset: true }], cursor: null }) : refused(404, 'unknown-node');
  }
  if (call.kind === 'elements') {
    const elements = [...G.words.values()].filter((w) => w.place && w.place.as === 'element' && !G.gone.has(w.key)).map((w) => ({ ...w.node, sets: [DOG_SUPERSET] }));
    return ok({ concept: 'tk-dog', set: null, direct: false, pov: POV, kept: elements.length, leftOut: 0, elements, cursor: null });
  }
  if (call.kind === 'marks') return ok({ concept: q.get('concept'), pov: POV, schemas: [], elements: [] });
  // graph describe-section, which an owner's word page reads since tapestry-explorer-change #20 (ADR
  // tapestry-explorer-change/0020 Decision 4). This fake's words hold no sections (the fields read above answers
  // sections {}), so its honest answer is no-section: no edit control and no reason line, leaving the delete's card alone.
  if (call.kind === 'section') {
    const k = q.get('node');
    const wd = G.words.get(k);
    if (!wd || G.gone.has(k)) return refused(404, 'unknown-node');
    const c = wd.concepts.find((x) => x.tapestryKey === q.get('concept'));
    if (!c) return refused(404, 'unknown-concept');
    return ok({ node: wd.node, concept: { tapestryKey: c.tapestryKey, name: c.name, key: c.name }, keptIn: 'json-tag', whose: 'own', fields: 'no-section', rename: 'yes', section: null });
  }
  // Story tapestry-explorer-change #10 (ADR tapestry-explorer-change/0010 Decision 2): a writer's word page reads
  // list-element-moves; here no set may be left, so the card draws no move control.
  if (call.kind === 'moves') return ok({ node: q.get('node'), refused: null, concepts: [] });
  if (call.kind === 'dry' || call.kind === 'delete') return deleteAnswer(G, call);
  // Story firmware-safety-switch #4 (ADR 0004 Amendment 1, item 2): lifecycle firmware-edits, which a word's page sends
  // for the owner on a word of its own. This fake's graph holds no firmware edit: nothing listed.
  if (call.kind === 'edits') return ok({ count: 0, nodes: 0, relationships: 0, first: [], more: 0, wouldAdd: 0 });
  return R500;
}

const EDITS_PATH = '/api/tapestry/lifecycle/firmware-edits';
function kindOf(op, q, method, body) {
  if (op === 'delete-node' && method === 'POST') return body && body.dryRun === true ? 'dry' : 'delete';
  if (method !== 'GET') return null;
  if (op === 'list-concepts' && q.get('concept')) return 'conceptPage';
  return {
    'list-validation-nodes': 'word', 'list-node-concepts': 'nodeConcepts', 'list-node-fields': 'fields', 'describe-non-word': 'nonWord',
    'describe-properties': 'advanced', 'describe-part': 'part', 'list-elements': 'elements', 'check-elements': 'marks',
    'describe-section': 'section',
    'list-element-moves': 'moves',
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
  // Review round 2 of firmware-safety-switch #3 (finding 15), as round 1 did in the properties suite: a ref whose element
  // left the tree is cleared first, as React clears it in a browser: an object ref's current goes to null, and a callback
  // ref is called with null. Without this, a control no longer drawn keeps its node, and focus sent to it could not be
  // seen to go nowhere.
  const now = all(tree, (y) => y.props && y.props.ref).map((y) => y.props.ref);
  const still = new Set(now);
  for (const r of p.refsHeld || []) {
    if (still.has(r)) continue;
    if (typeof r === 'function') r(null);
    else if (r && typeof r === 'object') r.current = null;
  }
  p.refsHeld = now;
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
    // A hand on the toast, standing in for a change made elsewhere on the page: p.toaster.show(toast) (story
    // firmware-safety-switch #3, review round 12, finding 35). It draws nothing.
    function ToastHand() { p.toaster = toast.useToast(); return null; }
    function ExplorerShell() {
      if (!safety) return h(ToastProvider, null, h(ToastHand), h(Outlet, { context }));
      const [value, setValue] = ref.React.useState(() => ({ ...safety.DEFAULT_SAFETY, ...o.safety }));
      p.setSafety = (next) => setValue({ ...safety.DEFAULT_SAFETY, ...next });
      return h(ToastProvider, null, h(ToastHand), h(safety.Context.Provider, { value }, h(Outlet, { context })));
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

// ── reading the form, the toast and the panels ───────────────────────────────────────────────────────────────────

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
const titleRow = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-title-row'))[0] || null;
const controlOf = (tree, name = 'Rover') => { const row = titleRow(tree); return row ? buttonNamed(row, fill(W().CH14, { name })) : null; };
const deleteControls = (tree) => buttonsIn(tree).filter((b) => /^Delete .*…$/.test(nameOf(b)));
const confirmCard = (tree) => cardsIn(tree).find((c) => hasClass(c, 'explorer-confirm-card')) || null;
const dries = (p) => p.f.calls.filter((c) => c.kind === 'dry');
const deletes = (p) => p.f.calls.filter((c) => c.kind === 'delete');
const deleteCalls = (p) => p.f.calls.filter((c) => c.op === 'delete-node');
const rowsOf = (scope) => visibleAll(scope, (x) => x.type === 'li').map((li) => flat(vtext(li)));
const order = (tree, x) => all(tree, () => true).indexOf(x);
// Focus is read by what the focused element is, as story 4's suite reads it: each commit gives the tree new nodes.
const focusedOn = (p, type, words) => { const f = lastFocus(p); return !!f && f.type === type && flat(vtext(f)) === words; };
const secretShown = (tree) => flat(vtext(tree)).includes(SECRET) || flat(vtext(tree)).includes('delete-node');
/** The alert in the card's place, with its title: ChangeFailure's `.explorer-failure-title`, or a heading. */
function panelOf(tree) {
  const a = alertOf(tree);
  if (!a) return null;
  const h = visibleAll(a, (x) => hasClass(x, 'explorer-failure-title') || /^h[1-6]$/.test(x.type))[0] || null;
  return { alert: a, title: h ? flat(vtext(h)) : null, words: flat(vtext(a)) };
}
async function openCard(p, name = 'Rover', what = 'DN') {
  const c = controlOf(p.env.tree, name);
  assert(c, `${what}: the title row holds "${fill(W().CH14, { name })}" (CH14); its words: ${show(titleRow(p.env.tree) && flat(vtext(titleRow(p.env.tree))))}`);
  await press(p, c, `"${fill(W().CH14, { name })}"`);
  return confirmCard(p.env.tree);
}
async function confirm(p, name = 'Rover', what = 'DN') {
  const card = confirmCard(p.env.tree);
  const b = card && buttonNamed(card, fill(W().CH59, { name }));
  assert(b, `${what}: the confirm card holds "${fill(W().CH59, { name })}" (CH59)`);
  await press(p, b, `"${fill(W().CH59, { name })}"`);
  return p.env.tree;
}

// ── DN1 and DN2: who sees the control ───────────────────────────────────────────────────────────────────────────

test('DN1: the owner and an admin see "Delete Rover…" at the title row\'s end once the page\'s dry run answers, and not before', async () => {
  for (const role of ['owner', 'admin']) {
    const h = hold();
    await withPage({ role, answers: { dry: h } }, async (p) => {
      const wrong = [];
      if (!titleRow(p.env.tree)) wrong.push('the word\'s head has its title row');
      if (deleteControls(p.env.tree).length) wrong.push('while the dry run is out, no control shows');
      h.release(null);
      await calm(p);
      const c = controlOf(p.env.tree);
      if (!c) wrong.push(`the title row holds "${fill(W().CH14, { name: 'Rover' })}" (CH14); it reads ${show(titleRow(p.env.tree) && flat(vtext(titleRow(p.env.tree))))}`);
      else {
        const kids = (titleRow(p.env.tree).children || []).filter((x) => x && typeof x === 'object');
        // At its right end: the row's last child, or the last of the row's controls group, itself the row's last child
        // (review round 1, finding 18: the word's title controls stand in one group, as a concept's do).
        const last = kids[kids.length - 1];
        const group = last && last !== c && hasClass(last, 'explorer-title-controls') ? (last.children || []).filter((x) => x && typeof x === 'object') : null;
        if (last !== c && !(group && group[group.length - 1] === c)) wrong.push('the control is at the title row\'s right end: its last child, or the last of its controls group (explorer-title-controls)');
        if (!hasClass(c, 'explorer-text-control')) wrong.push('the control is a text control (explorer-text-control)');
        if (String(c.props['aria-expanded']) !== 'false') wrong.push(`the control reads as closed (aria-expanded false); got ${show(c.props['aria-expanded'])}`);
      }
      const d = dries(p);
      if (d.length !== 1) wrong.push(`one dry run when the page opens; got ${d.length}`);
      else {
        if (d[0].method !== 'POST' || !/application\/json/.test(String(d[0].type))) wrong.push(`the dry run is a POST of JSON; got ${d[0].method} ${show(d[0].type)}`);
        // Re-aimed by story firmware-safety-switch #4 (ADR 0004 § 1a): the check accepts.
        if (canon(d[0].body) !== canon({ node: 'tk-rover', dryRun: true, acceptBreaking: true })) wrong.push(`the dry run sends { node, dryRun: true, acceptBreaking: true } (story firmware-safety-switch #4); got ${show(d[0].body)}`);
      }
      if (deletes(p).length) wrong.push('nothing is deleted');
      assert(wrong.length === 0, `DN1 as ${role} (${ADR} Decisions 1 and 2): ${wrong.join('; ')}`);
    });
  }
});

test('DN2: no control and no dry run where the page knows the answer; no control where the dry run refuses, fails or finds the word gone', async () => {
  const cases = [
    { what: 'a signed-in reader who may not write', o: { role: 'signed-in' }, call: false },
    { what: 'a reader with no role', o: { role: null }, call: false },
    { what: 'another author\'s word', o: { at: nodePath('tk-rex') }, call: false, name: 'Rex' },
    { what: 'a superset', o: { at: nodePath('tk-dog-superset') }, call: false, name: DOG_SUPERSET.name },
    { what: 'Rover\'s Advanced', o: { at: `${nodePath('tk-rover')}?advanced=properties` }, call: false },
    { what: 'one of firmware\'s own elements (firmware-node)', o: { at: nodePath('tk-fido') }, call: true, name: 'Fido' },
    { what: 'a dry run that fails (500)', o: { answers: { dry: R500 } }, call: true },
    { what: 'a dry run the Explorer cannot send', o: { answers: { dry: THROW } }, call: true },
    { what: 'a word already deleted (already-gone)', o: { answers: { dry: (call) => gone(makeGraph()) } }, call: true },
  ];
  const wrong = [];
  for (const c of cases) {
    await withPage(c.o, async (p) => {
      if (!titleRow(p.env.tree)) { wrong.push(`${c.what}: the page shows the word's head`); return; }
      if (deleteControls(p.env.tree).length) wrong.push(`${c.what}: no control; got ${show(deleteControls(p.env.tree).map(nameOf))}`);
      if (!c.call && deleteCalls(p).length) wrong.push(`${c.what}: no call to delete-node at all; got ${deleteCalls(p).length}`);
      if (c.call && dries(p).length !== 1) wrong.push(`${c.what}: the page asks the dry run once; got ${dries(p).length}`);
      if (deletes(p).length) wrong.push(`${c.what}: nothing is deleted`);
      if (secretShown(p.env.tree)) wrong.push(`${c.what}: the page shows the operation's words`);
    });
  }
  assert(wrong.length === 0, `DN2 (${ADR} Decision 1): ${wrong.join('; ')}`);
});

// ── DN3 to DN6: the confirm card ─────────────────────────────────────────────────────────────────────────────────

test('DN3: the confirm card lists what a fresh dry run returns, under its focused title, with one filled button and Keep', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const card = await openCard(p, 'Rover', 'DN3');
    if (dries(p).length !== 2) wrong.push(`pressing the control sends a fresh dry run; got ${dries(p).length} dry runs in all`);
    const c = controlOf(p.env.tree);
    if (!c || String(c.props['aria-expanded']) !== 'true') wrong.push(`the control reads as open (aria-expanded true); got ${show(c && c.props['aria-expanded'])}`);
    if (c && !hasClass(c, 'explorer-control-open')) wrong.push('the open control carries explorer-control-open (the body color and semibold)');
    assert(card, `DN3: pressing the control opens a card with the class explorer-confirm-card (${ADR} Decision 2)`);
    const title = titleIn(card, fill(W().CH55, { name: 'Rover' }));
    if (!title) wrong.push(`the card's title reads "${fill(W().CH55, { name: 'Rover' })}" (CH55)`);
    else {
      if (title.type !== 'h2') wrong.push(`the title is an h2; got ${title.type}`);
      if (title.props.tabIndex !== -1) wrong.push('the title takes focus (tabIndex -1)');
      if (!focusedOn(p, 'h2', fill(W().CH55, { name: 'Rover' }))) wrong.push('focus goes to the card\'s title');
    }
    if (!hasText(card, fill(W().CH56, { name: 'Rover' }))) wrong.push(`"${fill(W().CH56, { name: 'Rover' })}" (CH56) leads the list`);
    const want = ['Rover LIVES_ON the farm', 'Rover CHILD_OF Bella', 'Max FRIEND_OF Rover', W().CH142[0]];
    if (show(rowsOf(card)) !== show(want)) wrong.push(`the rows, as the dry run gives them: want ${show(want)}, got ${show(rowsOf(card))}`);
    for (const t of ['LIVES_ON', 'CHILD_OF', 'FRIEND_OF']) if (!monoTexts(card).includes(t)) wrong.push(`${t} stands in mono`);
    if (!hasText(card, W().CH58)) wrong.push(`"${W().CH58}" (CH58) follows the list`);
    const del = buttonNamed(card, fill(W().CH59, { name: 'Rover' }));
    const keep = buttonNamed(card, fill(W().CH60, { name: 'Rover' }));
    if (!del || del.props['data-ds'] !== 'Button' || del.props['data-variant'] !== 'primary') wrong.push(`"${fill(W().CH59, { name: 'Rover' })}" (CH59) is the design system's filled button`);
    const filled = buttonsIn(p.env.tree).filter((b) => b.props['data-ds'] === 'Button' && b.props['data-variant'] === 'primary');
    if (filled.length !== 1) wrong.push(`CH59 is the page's one filled button; got ${filled.length}`);
    if (!keep || !hasClass(keep, 'explorer-text-control')) wrong.push(`"${fill(W().CH60, { name: 'Rover' })}" (CH60) is a text control`);
    if (all(card, (x) => !!x && !!x.props && (hasClass(x, 'explorer-failure') || /destructive|danger/.test(String(x.props.className || '')))).length) wrong.push('the card uses no red');
    if (alertOf(p.env.tree)) wrong.push('no alert stands while the card lists');
    const head = visibleAll(p.env.tree, (x) => hasClass(x, 'explorer-head'))[0];
    const tabs = visibleAll(p.env.tree, (x) => x.type === 'nav' && hasClass(x, 'explorer-tabs'))[0];
    if (!head || !tabs || !(order(p.env.tree, head) < order(p.env.tree, tabs) && order(p.env.tree, tabs) < order(p.env.tree, card))) wrong.push('the card stands at the top of the content, after the head and the tabs of the left column (ADR tapestry-explorer-finish/0010 Decision 2)');
    if (deletes(p).length) wrong.push('nothing is deleted');
    if (secretShown(p.env.tree)) wrong.push('the card shows none of the operation\'s words');
    assert(wrong.length === 0, `DN3 (${ADR} Decisions 2 and 3; guide, "Confirm before a destructive change"): ${wrong.join('; ')}`);
  });
});

test('DN4: Keep, Esc and the control again each close the card, send nothing, and return focus to the control', async () => {
  const wrong = [];
  const ways = {
    Keep: async (p) => press(p, buttonNamed(confirmCard(p.env.tree), fill(W().CH60, { name: 'Rover' })), `"${fill(W().CH60, { name: 'Rover' })}"`),
    Esc: async (p) => key(p, titleIn(confirmCard(p.env.tree), fill(W().CH55, { name: 'Rover' })), 'Escape', 'the card\'s title'),
    'the control': async (p) => press(p, controlOf(p.env.tree), 'the control'),
  };
  for (const [how, act] of Object.entries(ways)) {
    await withPage({}, async (p) => {
      const card = await openCard(p, 'Rover', 'DN4');
      if (!card) { wrong.push(`${how}: the card opens`); return; }
      const before = p.f.calls.length;
      await act(p);
      if (confirmCard(p.env.tree)) wrong.push(`${how} closes the card`);
      const c = controlOf(p.env.tree);
      if (!c) wrong.push(`${how}: the control stands again`);
      else {
        if (String(c.props['aria-expanded']) !== 'false') wrong.push(`${how}: the control reads as closed`);
        if (hasClass(c, 'explorer-control-open')) wrong.push(`${how}: the control loses its open look`);
        if (!focusedOn(p, 'button', fill(W().CH14, { name: 'Rover' }))) wrong.push(`${how}: focus returns to the control`);
      }
      if (p.f.calls.length !== before) wrong.push(`${how} sends nothing; got ${show(p.f.calls.slice(before).map((x) => x.kind))}`);
    });
  }
  assert(wrong.length === 0, `DN4 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

test('DN5: while the press\'s dry run is out the card shows its title over still bars, with no list and no delete button', async () => {
  const h = hold();
  await withPage({ answers: { dry: [null, h] } }, async (p) => {
    const wrong = [];
    const card = await openCard(p, 'Rover', 'DN5');
    if (!card) wrong.push('the card opens at once');
    else {
      if (!titleIn(card, fill(W().CH55, { name: 'Rover' }))) wrong.push('its title stands');
      if (hiddenBars(card).length < 1) wrong.push('still bars, hidden from assistive technology, stand under it');
      if (hasText(card, fill(W().CH56, { name: 'Rover' }))) wrong.push('no list yet');
      if (buttonNamed(card, fill(W().CH59, { name: 'Rover' }))) wrong.push('no delete button yet');
    }
    h.release(null);
    await calm(p);
    const after = confirmCard(p.env.tree);
    if (!after || rowsOf(after).length !== 4) wrong.push(`the answer fills the list; got ${show(after && rowsOf(after))}`);
    assert(wrong.length === 0, `DN5 (${ADR} Decision 2): ${wrong.join('; ')}`);
  });
});

test('DN6: past 10 rows the card lists the first 10 and "and 3 more"; a tag\'s relationship by its type, a node with no name by its key', async () => {
  await withPage({ at: nodePath('tk-biscuit') }, async (p) => {
    const wrong = [];
    const card = await openCard(p, 'Biscuit', 'DN6');
    assert(card, 'DN6: the card opens');
    const rows = rowsOf(card);
    const more = fill(W().CH57, { n: 3 });
    if (rows.length !== 11 || rows[10] !== more) wrong.push(`10 rows, then "${more}" (CH57); got ${show(rows)}`);
    if (rows[0] !== 'pet REFERENCES Max') wrong.push(`a tag's relationship runs from the tag, by its type; got ${show(rows[0])}`);
    const tagEnd = visibleAll(card, (x) => hasClass(x, 'explorer-square-tag'))[0];
    if (!tagEnd || flat(vtext(tagEnd)) !== 'pet') wrong.push('the tag\'s type stands in a square tag');
    const cut = `${UNNAMED.slice(0, 8)}…`;
    if (rows[1] !== `Biscuit CITES ${cut}`) wrong.push(`a node with no name reads its key cut to 8; got ${show(rows[1])}`);
    if (!monoTexts(card).includes(cut)) wrong.push('the key stands in mono');
    if (rows[9] !== 'Biscuit KNOWS Pup 8') wrong.push(`the rows keep the answer's order; got ${show(rows[9])}`);
    if (rows.includes(fill(W().CH142[1], { n: 2 }))) wrong.push('the tags row is past the tenth, so it is counted in "and 3 more"');
    assert(wrong.length === 0, `DN6 (${ADR} Decision 3): ${wrong.join('; ')}`);
  });
});

// ── DN7: blocked ─────────────────────────────────────────────────────────────────────────────────────────────────

test('DN7: blocked: the control shows, and the card is a failure panel with CH50 and one CH137 row, and no delete button', async () => {
  await withPage({ answers: { dry: BLOCKED } }, async (p) => {
    const wrong = [];
    if (!controlOf(p.env.tree)) wrong.push('a blocked dry run shows the control');
    else await openCard(p, 'Rover', 'DN7');
    const panel = panelOf(p.env.tree);
    if (!panel) wrong.push('the card is a failure panel, role alert');
    else {
      if (panel.title !== fill(W().CH50[0], { name: 'Rover' })) wrong.push(`titled "${fill(W().CH50[0], { name: 'Rover' })}"; got ${show(panel.title)}`);
      if (!panel.words.includes(fill(W().CH50[1], { name: 'Rover' }))) wrong.push(`with "${fill(W().CH50[1], { name: 'Rover' })}"`);
      const row = fill(W().CH137[1], { count: '3 nodes', name: 'Rover', first: 'Max and Bella' });
      if (show(rowsOf(panel.alert)) !== show([row])) wrong.push(`one row, "${row}"; got ${show(rowsOf(panel.alert))}`);
      if (!hasClass(panel.alert, 'explorer-failure')) wrong.push('the panel has the failure look');
    }
    if (buttonsIn(p.env.tree).some((b) => [fill(W().CH59, { name: 'Rover' }), fill(W().CH60, { name: 'Rover' })].includes(nameOf(b)))) wrong.push('no delete button and no Keep');
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    if (deletes(p).length) wrong.push('nothing is deleted');
    assert(wrong.length === 0, `DN7 (${ADR} Decision 4): ${wrong.join('; ')}`);
  });
});

// Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decisions 5 and 9): a node with Atoms can't be deleted.
const CH369 = "{name} has Atoms. A node with Atoms can't be deleted yet.";
test('DN14 [node-reduction-verdict #2, AC9]: a word with Atoms: the card is a failure panel with CH50 and CH369, from a blocked dry run, and from a delete refused has-atoms meanwhile; no delete button, no "Try again", and the word stays', async () => {
  const wrong = [];
  const title = fill(W().CH50[0], { name: 'Rover' });
  const says = fill(CH369, { name: 'Rover' });
  const reasons = [{ code: 'has-atoms', kind: 'atoms', count: 1, nodes: [nodeOf('tk-rover', 'Rover')], message: SECRET, clearedByWithLinks: false }];
  const dry = ok({ outcome: 'blocked', node: nodeOf('tk-rover', 'Rover'), concepts: CONCEPTS_WERE, relationships: [], tags: 0, letterRemains: false, cacheRemains: false, deletion: null, reasons, note: SECRET, change: null });
  for (const [what, answers, press1] of [['the dry run', { dry }, false], ['the delete', { delete: refused(409, 'has-atoms', { node: { tapestryKey: 'tk-rover', name: 'Rover', author: null } }) }, true]]) {
    await withPage({ answers }, async (p) => {
      if (!controlOf(p.env.tree)) { wrong.push(`${what}: the control shows`); return; }
      await openCard(p, 'Rover', 'DN14');
      if (press1) await confirm(p, 'Rover', 'DN14');
      const panel = panelOf(p.env.tree);
      if (!panel || panel.title !== title || !panel.words.includes(says)) wrong.push(`${what}: a panel titled "${title}" reading "${says}"; got ${show(panel && panel.words)}`);
      if (panel && [W().CH54, fill(W().CH50[1], { name: 'Rover' })].some((x) => panel.words.includes(x))) wrong.push(`${what}: neither CH54 nor CH50's "says how to clear that block", since nothing clears this one yet`);
      if (buttonsIn(p.env.tree).some((b) => [fill(W().CH59, { name: 'Rover' }), W().X33[0]].includes(nameOf(b)))) wrong.push(`${what}: no delete button and no "Try again"`);
      if (secretShown(p.env.tree)) wrong.push(`${what}: none of the operation's words`);
      if (p.router.location().pathname !== nodePath('tk-rover') || deletes(p).length !== (press1 ? 1 : 0)) wrong.push(`${what}: the page stays, and nothing more is sent`);
    });
  }
  assert(wrong.length === 0, `DN14 (ADR node-reduction-verdict/0002 Decisions 5 and 9): ${wrong.join('; ')}`);
});

test('DN13: blocked by one node: the one CH137 row is its form for one node, with that node\'s name', async () => {
  await withPage({ answers: { dry: BLOCKED_BY_ONE } }, async (p) => {
    const wrong = [];
    if (!controlOf(p.env.tree)) wrong.push('a blocked dry run shows the control');
    else await openCard(p, 'Rover', 'DN13');
    const panel = panelOf(p.env.tree);
    if (!panel) wrong.push('the card is a failure panel, role alert');
    else {
      if (panel.title !== fill(W().CH50[0], { name: 'Rover' })) wrong.push(`titled "${fill(W().CH50[0], { name: 'Rover' })}"; got ${show(panel.title)}`);
      const row = fill(W().CH137[0], { first: 'Max', name: 'Rover' });
      if (show(rowsOf(panel.alert)) !== show([row])) wrong.push(`one row, "${row}"; got ${show(rowsOf(panel.alert))}`);
      if (rowsOf(panel.alert).some((r) => r.includes('1 node'))) wrong.push('no "1 node" count');
    }
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    if (deletes(p).length) wrong.push('nothing is deleted');
    assert(wrong.length === 0, `DN13 (${ADR} Decision 4): ${wrong.join('; ')}`);
  });
});

// ── DN8 to DN10: the delete ─────────────────────────────────────────────────────────────────────────────────────

test('DN8: deleting disables the card; deleted opens dog\'s Elements tab with the toast, and focus on the Elements card\'s head', async () => {
  const h = hold();
  await withPage({ answers: { delete: h } }, async (p) => {
    const wrong = [];
    await openCard(p, 'Rover', 'DN8');
    await confirm(p, 'Rover', 'DN8');
    const card = confirmCard(p.env.tree);
    const del = card && buttonNamed(card, fill(W().CH59, { name: 'Rover' }));
    const keep = card && buttonNamed(card, fill(W().CH60, { name: 'Rover' }));
    if (!del || !isOff(del) || !keep || !isOff(keep)) wrong.push('while the delete goes, CH59 and CH60 are disabled');
    const d = deletes(p);
    if (d.length !== 1) wrong.push(`one delete; got ${d.length}`);
    else if (d[0].method !== 'POST' || show(d[0].body) !== show({ node: 'tk-rover' })) wrong.push(`the delete is a POST of { node }; got ${d[0].method} ${show(d[0].body)}`);
    h.release(null);
    await calm(p);
    if (p.router.location().pathname !== DOG) wrong.push(`the Explorer opens dog's Elements tab; it is at ${p.router.here()}`);
    const nav = p.router.navs[p.router.navs.length - 1];
    if (!nav || nav.replace) wrong.push('the move adds an entry, so Back reaches the word\'s address');
    const t = toastOf(p.env.tree);
    if (!t) wrong.push('a toast, role status');
    else {
      if (flat(vtext(t)).indexOf(plain(fill(W().CH138, { name: 'Rover' }))) !== 0 || flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) !== plain(fill(W().CH138, { name: 'Rover' }))) wrong.push(`the toast reads "${plain(fill(W().CH138, { name: 'Rover' }))}"; got ${show(flat(vtext(t)))}`);
      if (!bolds(t).includes('Saved.')) wrong.push('"Saved." in bold');
      const see = linkNamed(t, W().CH34);
      if (!see || !String(see.props.href).startsWith(nodePath('tk-change-1'))) wrong.push(`"${W().CH34}" opens the change entry; got ${show(see && see.props.href)}`);
      const close = buttonsIn(t).find((b) => flat(vtext(b)) === W().CH64[0]);
      if (!close || close.props['aria-label'] !== fill(W().CH64[1], { name: 'Rover' })) wrong.push(`"Close" has CH64's accessible name; got ${show(close && close.props['aria-label'])}`);
    }
    const f = lastFocus(p);
    if (!f || !hasClass(f, 'explorer-tab-head') || f.props.tabIndex !== -1) wrong.push(`focus moves to the Elements card's head; got ${show(f && f.props.className)}`);
    if (bodyRows(p.env.tree).some((r) => r.name === 'Rover')) wrong.push('the Elements table no longer lists Rover');
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `DN8 (${ADR} Decisions 5 and 6): ${wrong.join('; ')}`);
  });
});

test('DN9: when the word\'s letter stays where it was sent, CH139 follows CH138 in the toast\'s sentence', async () => {
  const G = makeGraph();
  G.words.get('tk-rover').letter = true;
  await withPage({ graph: G }, async (p) => {
    await openCard(p, 'Rover', 'DN9');
    await confirm(p, 'Rover', 'DN9');
    const t = toastOf(p.env.tree);
    const want = `${plain(fill(W().CH138, { name: 'Rover' }))} ${fill(W().CH139, { name: 'Rover' })}`;
    const got = t ? flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) : null;
    assert(got === want, `DN9 (${ADR} Decision 6): the toast reads ${show(want)}; got ${show(got)}`);
  });
});

test('DN10: already gone, from the delete or from the press\'s dry run: dog\'s page and CH140 with Close alone', async () => {
  const wrong = [];
  const ways = { 'the delete': { delete: (call) => gone(makeGraph()) }, 'the press\'s dry run': { dry: [null, (call) => gone(makeGraph())] } };
  for (const [how, answers] of Object.entries(ways)) {
    await withPage({ answers }, async (p) => {
      await openCard(p, 'Rover', 'DN10');
      if (how === 'the delete') await confirm(p, 'Rover', 'DN10');
      if (p.router.location().pathname !== DOG) wrong.push(`${how}: the Explorer opens dog's Elements tab; it is at ${p.router.here()}`);
      const t = toastOf(p.env.tree);
      if (!t) { wrong.push(`${how}: a toast`); return; }
      const sentence = flat(vtext(visibleAll(t, (x) => x.type === 'p')[0]));
      if (sentence !== fill(W().CH140, { name: 'Rover' })) wrong.push(`${how}: the toast reads "${fill(W().CH140, { name: 'Rover' })}"; got ${show(sentence)}`);
      if (linksIn(t).length || buttonsIn(t).map((b) => flat(vtext(b))).join() !== W().CH64[0]) wrong.push(`${how}: Close alone`);
    });
  }
  assert(wrong.length === 0, `DN10 (${ADR} Decision 6): ${wrong.join('; ')}`);
});

// ── DN11: the other refusals ─────────────────────────────────────────────────────────────────────────────────────

test('DN11: the other refusals stand in the card\'s place under CH50\'s title: CH47, CH52 with Try again, CH54 with its code; a 401 goes to the gate', async () => {
  const wrong = [];
  const title = fill(W().CH50[0], { name: 'Rover' });
  // protected-concept: CH47, with the concept it names.
  await withPage({ role: 'admin', answers: { delete: refused(403, 'protected-concept', { concepts: ['tk-dog'] }) } }, async (p) => {
    await openCard(p, 'Rover', 'DN11');
    await confirm(p, 'Rover', 'DN11');
    const panel = panelOf(p.env.tree);
    if (!panel || panel.title !== title) wrong.push(`protected-concept: a panel titled "${title}"; got ${show(panel && panel.title)}`);
    else {
      if (!panel.words.includes(plain(fill(W().CH47, { concept: 'dog' })))) wrong.push(`protected-concept: CH47 with dog; got ${show(panel.words)}`);
      if (buttonNamed(panel.alert, W().X33[0])) wrong.push('protected-concept: no "Try again"');
    }
    if (p.router.location().pathname !== nodePath('tk-rover')) wrong.push('protected-concept: the page stays');
    if (secretShown(p.env.tree)) wrong.push('protected-concept: none of the operation\'s words');
  });
  // A 500 and a failed fetch: CH52 with Try again, which sends the same call again.
  for (const [what, bad] of [['a 500', R500], ['a failed fetch', THROW]]) {
    await withPage({ answers: { delete: [bad, null] } }, async (p) => {
      await openCard(p, 'Rover', 'DN11');
      await confirm(p, 'Rover', 'DN11');
      const f = failure(p.env.tree, W().CH52);
      const panel = panelOf(p.env.tree);
      if (!f.alert || !panel || panel.title !== words('CH506')[0]) { wrong.push(`${what}: CH52 under "${words('CH506')[0]}"; got ${show(panel && panel.words)}`); return; }
      if (f.retry) { wrong.push(`${what}: no "Try again"`); return; }
      const reloadBtn = buttonNamed(panel.alert, words('CH507')[0]);
      if (!reloadBtn) { wrong.push(`${what}: "${words('CH507')[0]}"`); return; }
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try {
        await press(p, reloadBtn, `"${words('CH507')[0]}"`);
      } finally {
        global.window.location.reload = prevReload;
      }
      if (reloads !== 1 || deletes(p).length !== 1) wrong.push(`${what}: Reload calls reload once with no second delete; reloads=${reloads} deletes=${deletes(p).length}`);
    });
  }
  // A 500 on the press's dry run: CH509 under CH50 with Try again, which sends the dry run again.
  await withPage({ answers: { dry: [null, R500, null] } }, async (p) => {
    await openCard(p, 'Rover', 'DN11');
    const f = failure(p.env.tree, words('CH509')[0]);
    const panel = panelOf(p.env.tree);
    if (!f.alert || !panel || panel.title !== title) { wrong.push(`a dry run's 500: CH509 under "${title}"; got ${show(panel && panel.words)}`); return; }
    if (buttonNamed(panel.alert, words('CH507')[0])) { wrong.push('a dry run\'s 500: no "Reload"'); return; }
    if (!f.retry) { wrong.push('a dry run\'s 500: CH509 with "Try again"'); return; }
    await press(p, f.retry, '"Try again"');
    if (dries(p).length !== 3) wrong.push(`a dry run's 500: Try again sends the dry run again; got ${dries(p).length} dry runs`);
    const card = confirmCard(p.env.tree);
    if (!card || rowsOf(card).length !== 4) wrong.push('a dry run\'s 500: then the card lists');
  });
  // Any other: CH54, and CH53 opening its code alone.
  for (const [what, answers, code] of [['holds-elements on the delete', { delete: refused(409, 'holds-elements', { input: 'node' }) }, 'holds-elements'], ['too-many-relationships on the press\'s dry run', { dry: [null, refused(409, 'too-many-relationships', { input: 'node' })] }, 'too-many-relationships']]) {
    await withPage({ answers }, async (p) => {
      await openCard(p, 'Rover', 'DN11');
      if (answers.delete) await confirm(p, 'Rover', 'DN11');
      const panel = panelOf(p.env.tree);
      if (!panel || panel.title !== title || !panel.words.includes(W().CH54)) { wrong.push(`${what}: CH54 under "${title}"; got ${show(panel && panel.words)}`); return; }
      const more = buttonNamed(panel.alert, W().CH53[0]);
      if (!more) { wrong.push(`${what}: "${W().CH53[0]}"`); return; }
      await press(p, more, `"${W().CH53[0]}"`);
      const after = panelOf(p.env.tree);
      if (!after || !monoTexts(after.alert).includes(code)) wrong.push(`${what}: the details show ${code} in mono; got ${show(after && monoTexts(after.alert))}`);
      if (buttonsIn(p.env.tree).some((b) => nameOf(b) === fill(W().CH59, { name: 'Rover' }))) wrong.push(`${what}: no delete button`);
      if (secretShown(p.env.tree)) wrong.push(`${what}: none of the operation's words`);
    });
  }
  // A 401: the gate.
  await withPage({ answers: { delete: R401 } }, async (p) => {
    await openCard(p, 'Rover', 'DN11');
    await confirm(p, 'Rover', 'DN11');
    if (!p.status.includes(401)) wrong.push(`a 401 goes to the gate; onReadStatus got ${show(p.status)}`);
  });
  assert(wrong.length === 0, `DN11 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

// ── DN14 and DN15: answers that come late ──────────────────────────────────────────────────────────────────────

test('DN14: opened, closed and opened again while the first press\'s dry run is out, the card waits for it, then sends its own and lists', async () => {
  const h = hold();
  await withPage({ answers: { dry: [null, h, null] } }, async (p) => {
    const wrong = [];
    await openCard(p, 'Rover', 'DN14');
    await press(p, controlOf(p.env.tree), 'the control, to close');
    if (confirmCard(p.env.tree)) wrong.push('the control closes the card');
    await press(p, controlOf(p.env.tree), 'the control, to open again');
    const panel = panelOf(p.env.tree);
    if (panel) wrong.push(`while the first dry run is out, no failure panel; got ${show(panel.words)}`);
    if (!confirmCard(p.env.tree)) wrong.push('the card stands again');
    else if (hasText(confirmCard(p.env.tree), fill(W().CH56, { name: 'Rover' }))) wrong.push('no list yet');
    if (dries(p).length !== 2) wrong.push(`the reopened card sends no dry run of its own while one is out: two dry runs, the page's and the first press's; got ${dries(p).length}`);
    h.release(null);
    await calm(p);
    await calm(p);
    if (dries(p).length !== 3) wrong.push(`once the first dry run answers, the reopened card sends its own, so it never lists an answer sent before it opened (firmware-safety-switch #3, review round 11, findings 33 and 34): three dry runs; got ${dries(p).length}`);
    if (panelOf(p.env.tree)) wrong.push(`once the dry run answers, still no failure panel; got ${show(panelOf(p.env.tree).words)}`);
    const card = confirmCard(p.env.tree);
    const want = ['Rover LIVES_ON the farm', 'Rover CHILD_OF Bella', 'Max FRIEND_OF Rover', W().CH142[0]];
    if (!card || show(rowsOf(card)) !== show(want)) wrong.push(`the card lists ${show(want)}; got ${show(card && rowsOf(card))}`);
    if (!card || !buttonNamed(card, fill(W().CH59, { name: 'Rover' }))) wrong.push(`with "${fill(W().CH59, { name: 'Rover' })}"`);
    if (hasText(p.env.tree, fill(W().CH52, { name: 'Rover' })) || flat(vtext(p.env.tree)).includes(W().CH52)) wrong.push('CH52 never shows');
    assert(wrong.length === 0, `DN14 (${ADR} Decision 2; review 1, blocking 1): ${wrong.join('; ')}`);
  });
});

test('DN15: the reader leaves the page while the delete is out: no move and no focus move; the toast shows where they are', async () => {
  const h = hold();
  await withPage({ answers: { delete: h } }, async (p) => {
    const wrong = [];
    await openCard(p, 'Rover', 'DN15');
    await confirm(p, 'Rover', 'DN15');
    p.router.go(nodePath('tk-rex'));
    await calm(p);
    const at = p.router.here();
    const focusedBefore = p.focused.length;
    h.release(null);
    await calm(p);
    if (p.router.here() !== at) wrong.push(`the Explorer stays where the reader went (${at}); it is at ${p.router.here()}`);
    if (p.router.location().pathname === DOG) wrong.push('no move to dog\'s Elements tab');
    if (p.focused.slice(focusedBefore).some((x) => hasClass(x, 'explorer-tab-head'))) wrong.push('no focus move to the Elements card\'s head');
    const t = toastOf(p.env.tree);
    if (!t || flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) !== plain(fill(W().CH138, { name: 'Rover' }))) wrong.push(`the toast reads "${plain(fill(W().CH138, { name: 'Rover' }))}" where the reader is; got ${show(t && flat(vtext(t)))}`);
    if (deletes(p).length !== 1) wrong.push(`one delete; got ${deletes(p).length}`);
    assert(wrong.length === 0, `DN15 (${ADR} Decision 6; review 1, non-blocking 1): ${wrong.join('; ')}`);
  });
});

// ── DN12: the files ──────────────────────────────────────────────────────────────────────────────────────────────

test('DN12: explorer.css places the control and draws the card with tokens alone; useChange takes keepToast; show takes a path', () => {
  const css = fs.readFileSync(CSS, 'utf8');
  const wrong = [];
  const rule = (sel) => {
    const at = css.indexOf(`${sel} {`) >= 0 ? css.indexOf(`${sel} {`) : css.indexOf(`${sel}{`);
    return at < 0 ? null : css.slice(at, css.indexOf('}', at) + 1);
  };
  const want = [
    ['.explorer-title-row > .explorer-delete-control', /margin-inline-start:\s*auto/],
    ['.explorer-text-control.explorer-control-open', /hsl\(var\(--foreground\)\)[\s\S]*font-weight/],
    ['.explorer-confirm-card', /max-width:\s*var\(--container-prose\)[\s\S]*padding:\s*var\(--space-6\)/],
    ['.explorer-confirm-list li', /min-height:\s*var\(--control-h\)/],
    ['.explorer-confirm-actions', /flex-wrap:\s*wrap/],
  ];
  for (const [sel, re] of want) {
    const r = rule(`.explorer ${sel}`) || rule(sel);
    if (!r) wrong.push(`explorer.css has no rule for ${sel}`);
    else if (!re.test(r)) wrong.push(`${sel}: ${re}; got ${show(r)}`);
  }
  // The delete block is appended at the file's end, from the control's rule on (ADR 0007 Decision 9).
  const at = css.indexOf('.explorer-delete-control');
  const block = at < 0 ? '' : css.slice(at);
  const colors = block.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\((?!var\()/g) || [];
  if (colors.length) wrong.push(`the delete block uses tokens alone; got ${show(colors)}`);
  if (/transition|animation/.test(block)) wrong.push('no motion in the delete block');
  const uc = fs.readFileSync(path.join(EXPLORER, 'useChange.js'), 'utf8');
  if (!/keepToast/.test(uc)) wrong.push('useChange takes keepToast, so a check leaves the toast');
  const tc = fs.readFileSync(TOAST_CONTEXT, 'utf8');
  if (!/show\s*=\s*useCallback\(\(t,\s*\{\s*path/.test(tc)) wrong.push('ToastProvider\'s show takes { path }, so a toast lives through its navigation');
  if (!fs.existsSync(path.join(EXPLORER, 'ConfirmDelete.jsx'))) wrong.push('ConfirmDelete.jsx holds the card, for A12.11 and A12.13 to reuse');
  assert(wrong.length === 0, `DN12 (${ADR} Decisions 6, 8 and 9): ${wrong.join('; ')}`);
});

// ── DS1 to DS3: firmware safety (firmware-safety-switch #3, ADR firmware-safety-switch/0003) ────────────────────────

/** The text node that reads `s`: the deepest visible element whose words are `s`. */
function textNode(scope, s) {
  const hits = visibleAll(scope, (x) => flat(vtext(x)) === s);
  return hits.find((x) => !hits.some((y) => y !== x && contains(x, y))) || null;
}

// Re-aimed by story firmware-safety-switch #4 (plan, "DS1, re-aimed"; RL13): the check now sends acceptBreaking, so a
// load-bearing delete answers would-delete with loadBearing, and a load-bearing refusal of the check no longer shows the
// control. Story 3's form of this case pinned the control and the CH54 panel its press showed.
test('DS1: a check refused load-bearing shows no "Delete Fido…": the check accepts, so such a refusal no longer opens a card', async () => {
  const name = 'Fido';
  await withPage({ at: nodePath('tk-fido'), answers: { dry: LOAD_BEARING } }, async (p) => {
    const wrong = [];
    if (!titleRow(p.env.tree)) wrong.push('guard: the page shows the word\'s head');
    if (dries(p).length !== 1) wrong.push(`guard: the page sends its check once, and it answers; got ${dries(p).length}`);
    if (controlOf(p.env.tree, name) || deleteControls(p.env.tree).length) wrong.push(`no "${fill(W().CH14, { name })}" (CH14): deleteShown answers false for a load-bearing refusal now that the check accepts (ADR firmware-safety-switch/0004 § 1a; plan RL13); the title row reads ${show(titleRow(p.env.tree) && flat(vtext(titleRow(p.env.tree))))}`);
    if (confirmCard(p.env.tree) || panelOf(p.env.tree)) wrong.push('no card and no panel stand');
    if (deletes(p).length) wrong.push('nothing is deleted');
    assert(wrong.length === 0, `DS1 (re-aimed by story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 1a): ${wrong.join('; ')}`);
  });
});

test('DS2: a dry run answering would-delete with firmware true: the card holds CH341\'s first form after the list and before CH58; with firmware false, none', async () => {
  const wrong = [];
  const name = 'Fido';
  for (const firmware of [true, false]) {
    const what = `firmware ${firmware}`;
    const G = makeGraph();
    const fido = G.words.get('tk-fido');
    fido.rels = [rel('LIVES_ON', 'out', nodeOf('tk-farm', 'the farm'))];
    fido.tags = 1;
    // Fido's dry run as delete-node gives it with safety off: would-delete, and whether it is one of firmware's own.
    const dry = (call) => {
      const wd = G.words.get(call.body.node);
      return ok({ outcome: 'would-delete', node: answerNode(wd), concepts: CONCEPTS_WERE, relationships: wd.rels, tags: wd.tags, letterRemains: false, cacheRemains: false, deletion: null, reasons: [], note: SECRET, change: null, firmware });
    };
    await withPage({ at: nodePath('tk-fido'), graph: G, answers: { dry } }, async (p) => {
      const card = await openCard(p, name, `DS2 ${what}`);
      if (!card) { wrong.push(`${what}: the confirm card opens`); return; }
      const lis = visibleAll(card, (x) => x.type === 'li');
      if (!lis.length || !hasText(card, W().CH58)) { wrong.push(`${what}: guard: the card lists what goes, then CH58; got ${show(flat(vtext(card)))}`); return; }
      const want = fill(W().CH341[0], { name });
      if (!firmware) {
        if (flat(vtext(card)).includes(want)) wrong.push(`${what}: no CH341`);
        return;
      }
      const line = textNode(card, want);
      if (!line) wrong.push(`${what}: the card holds "${want}" (CH341, its form for a node); got ${show(flat(vtext(card)))}`);
      else if (!(order(card, lis[lis.length - 1]) < order(card, line) && order(card, line) < order(card, textNode(card, W().CH58)))) wrong.push(`${what}: CH341 stands after the list and before CH58`);
      if (deletes(p).length) wrong.push(`${what}: nothing is deleted`);
    });
  }
  assert(wrong.length === 0, `DS2 (${SAFETY_ADR} § 6; AC-7): ${wrong.join('; ')}`);
});

test('DS3: a change of the switch sends the check again, and a card open on one of the instance\'s own words stays open when the new check still shows "Delete Rover…"', async () => {
  const wrong = [];
  try {
    await withPage({ safety: { role: 'owner' } }, async (p) => {
      if (dries(p).length !== 1) wrong.push(`guard: the page sends its check once as it opens; got ${dries(p).length}`);
      const card = await openCard(p, 'Rover', 'DS3');
      if (!card || rowsOf(card).length !== 4) wrong.push(`guard: the card opens and lists; got ${show(card && rowsOf(card))}`);
      const before = dries(p).length;
      await resafe(p, unlocked('owner', { version: 1 }));
      const sent = dries(p).slice(before);
      if (!sent.length) wrong.push(`version 1 sends delete-node's check again (the page reads the word again, ${SAFETY_ADR} § 4); got no dry run`);
      // Re-aimed by story firmware-safety-switch #4 (ADR 0004 § 1a): the check accepts.
      else if (sent.some((c) => canon(c.body) !== canon({ node: 'tk-rover', dryRun: true, acceptBreaking: true }))) wrong.push(`the check sends { node, dryRun: true, acceptBreaking: true } (story firmware-safety-switch #4); got ${show(sent.map((c) => c.body))}`);
      const after = confirmCard(p.env.tree);
      if (!after || !titleIn(after, fill(W().CH55, { name: 'Rover' }))) wrong.push(`the card stays open, titled "${fill(W().CH55, { name: 'Rover' })}" (CH55): the new check still shows CH14 (${SAFETY_ADR} § 4)`);
      if (!controlOf(p.env.tree)) wrong.push(`"${fill(W().CH14, { name: 'Rover' })}" (CH14) stays`);
      if (deletes(p).length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `DS3 (${SAFETY_ADR} § 4; AC-5): ${wrong.join('; ')}`);
});

// ── DS4: a lock that refuses the card's dry run (story 3's review round 1, finding 1) ─────────────────────────────────

/** A spy for the context's recheck: a function that counts its calls. */
function spy() { const f = () => { f.calls += 1; }; f.calls = 0; return f; }
/**
 * What is wrong with a lock refusal's panel, or null (ADR firmware-safety-switch/0003 §§ 5 and 6; guide, "A lock that
 * refuses"): in LockLine's root, `sentence`, then CH340 only when `ch340`, then CH330 as the line's one control, a button
 * type="button", for the owner, or CH331 as text for an admin, and nothing else; and no CH54, no CH53 and no "Try again".
 */
function lockPanelWrong(alert, sentence, { role = 'owner', ch340 = false } = {}) {
  if (!alert) return 'no panel with the role alert';
  const lines = visibleAll(alert, (x) => hasClass(x, 'explorer-lock-line'));
  const line = lines.find((x) => squash(vtext(x)).startsWith(squash(sentence)));
  if (!line) return `a lock line (.explorer-lock-line, ${SAFETY_ADR} § 6) reading ${show(sentence)}; lock lines here: ${show(lines.map((x) => flat(vtext(x))))}; the panel reads ${show(flat(vtext(alert)))}`;
  const out = [];
  const [ch330, ch331, ch340w] = [words('CH330')[0], words('CH331')[0], words('CH340')[0]];
  const parts = [sentence, ...(ch340 ? [ch340w] : []), role === 'admin' ? ch331 : ch330];
  if (squash(vtext(line)) !== parts.map(squash).join('')) out.push(`the lock line reads the sentence${ch340 ? ', then CH340' : ''}, then ${role === 'admin' ? 'CH331' : 'CH330'}, and nothing else: ${show(parts.join(' '))}; got ${show(flat(vtext(line)))}`);
  const bs = buttonsIn(line);
  if (role === 'admin' && bs.length) out.push(`an admin's CH331 is plain text, with no control; got ${show(bs.map(nameOf))}`);
  if (role !== 'admin' && (bs.length !== 1 || nameOf(bs[0]) !== ch330 || bs[0].props.type !== 'button')) out.push(`the owner's CH330 is the line's one control, a button type="button"; got ${show(bs.map((b) => [b.props.type, nameOf(b)]))}`);
  if (flat(vtext(alert)).includes(W().CH54)) out.push('no CH54: the lock sentence stands in its place');
  if (buttonNamed(alert, W().CH53[0])) out.push(`no "${W().CH53[0]}" (CH53)`);
  if (buttonNamed(alert, W().X33[0])) out.push(`no "${W().X33[0]}": the same change would be refused the same way (${SAFETY_ADR} § 5)`);
  return out.length ? out.join('; ') : null;
}

test('DS4: the card\'s dry run refused firmware-node reads, under CH50, CH339\'s first form then CH330, with CH340 and a recheck only for a dry run sent while the page read safety off', async () => {
  const wrong = [];
  const name = 'Fido';
  const sentence = fill(words('CH339')[0], { name });
  const lock = refused(409, 'firmware-node', { input: 'node' });
  const variants = [
    { what: 'sent locked', role: 'owner', unlocked: false },
    { what: 'sent unlocked, owner', role: 'owner', unlocked: true },
    { what: 'sent unlocked, admin', role: 'admin', unlocked: true },
  ];
  for (const v of variants) {
    const G = makeGraph();
    // The page's check answers would-delete, so "Delete Fido…" shows; the switch then came on elsewhere, so the card's
    // dry run meets the lock.
    const check = (call) => {
      const wd = G.words.get(call.body.node);
      return ok({ outcome: 'would-delete', node: answerNode(wd), concepts: CONCEPTS_WERE, relationships: wd.rels, tags: wd.tags, letterRemains: false, cacheRemains: false, deletion: null, reasons: [], note: SECRET, change: null, firmware: true });
    };
    const recheck = spy();
    const safety = v.unlocked ? unlocked(v.role, { recheck }) : { role: v.role, recheck };
    try {
      await withPage({ at: nodePath('tk-fido'), graph: G, role: v.role, safety, answers: { dry: [check, lock] } }, async (p) => {
        const before = recheck.calls;
        await openCard(p, name, `DS4 ${v.what}`);
        if (dries(p).length !== 2) wrong.push(`${v.what}: guard: the check, then the card's dry run; got ${dries(p).length} dry runs`);
        const panel = panelOf(p.env.tree);
        if (!panel) { wrong.push(`${v.what}: the refusal stands in the card's place, role alert; the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`); return; }
        if (panel.title !== fill(W().CH50[0], { name })) wrong.push(`${v.what}: under the card's title, "${fill(W().CH50[0], { name })}" (CH50); got ${show(panel.title)}`);
        const lw = lockPanelWrong(panel.alert, sentence, { role: v.role, ch340: v.unlocked });
        if (lw) wrong.push(`${v.what}: CH339's first form${v.unlocked ? ', then CH340' : ''}, then ${v.role === 'admin' ? 'CH331' : 'CH330'}: ${lw}`);
        const want = v.unlocked ? 1 : 0;
        if (recheck.calls - before !== want) wrong.push(`${v.what}: recheck ${v.unlocked ? 'once: the page had read safety off' : 'never: a lock refusal while the page reads safety on is expected'} (${SAFETY_ADR} § 5); it called ${recheck.calls - before} time(s)`);
        if (deletes(p).length) wrong.push(`${v.what}: nothing is deleted`);
      });
    } catch (err) { wrong.push(`${v.what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `DS4 (story AC-12; ${SAFETY_ADR} § 5, "ChangeFailure ... firmware-node: CH339"): ${wrong.join('; ')}`);
});

// ── DS5 and DS6: a card that shows a lock refusal stays (story 3's review round 2, finding 15) ───────────────────────

/**
 * A recheck that turns the switch, as FirmwareSafetyProvider's re-read does when safety came on elsewhere (review round 2,
 * finding 15): it counts its calls and, once the re-read's round trip is over (a timer), gives the safety value locked
 * with `version`, so the page follows. The case sets `p` once the page is open.
 */
function relock(role, version = 2) {
  const f = () => {
    f.calls += 1;
    setTimeout(() => { if (f.p) f.p.setSafety({ role, version, recheck: f }); }, 0);
  };
  f.calls = 0;
  f.p = null;
  return f;
}
/** Let the page draw again till `cond` holds, a few rounds at most: a re-read of the word, then its check, each answer. */
async function until(p, cond, rounds = 12) {
  for (let i = 0; i < rounds && !cond(); i += 1) await calm(p);
  return cond();
}
const wordReads = (p) => p.f.calls.filter((c) => c.kind === 'word').length;
const pageTitle = (tree) => (titleRow(tree) ? visibleAll(titleRow(tree), (x) => x.type === 'h1')[0] || null : null);
/** Fido's check as delete-node answers it with safety off: would-delete, one of firmware's own. */
const fidoWouldDelete = (G) => (call) => {
  const wd = G.words.get(call.body.node);
  return ok({ outcome: 'would-delete', node: answerNode(wd), concepts: CONCEPTS_WERE, relationships: wd.rels, tags: wd.tags, letterRemains: false, cacheRemains: false, deletion: null, reasons: [], note: SECRET, change: null, firmware: true });
};
/**
 * What is wrong once the kept card's lock panel stands and the reader presses Esc in it, or null (Amendment 2, item 4):
 * the card closes, focus goes to the word's title, which takes it (tabIndex -1), "Delete {name}…" stays gone, and nothing
 * is sent.
 */
async function escToTitle(p, name, panel) {
  const out = [];
  const sent = p.f.calls.filter((c) => c.method !== 'GET').length;
  const focused = p.focused.length;
  await key(p, panel.alert, 'Escape', 'Esc in the lock panel');
  if (panelOf(p.env.tree) || confirmCard(p.env.tree)) out.push('Esc closes the card');
  const t = pageTitle(p.env.tree);
  if (!t || t.props.tabIndex !== -1) out.push(`the title takes focus (tabIndex -1); got ${show(t && t.props.tabIndex)}`);
  if (p.focused.length === focused || !focusedOn(p, 'h1', name)) out.push(`focus goes to the title, "${name}", as "${fill(W().CH14, { name })}" is not drawn; got ${show(lastFocus(p) && [lastFocus(p).type, flat(vtext(lastFocus(p)))])}`);
  if (controlOf(p.env.tree, name)) out.push(`"${fill(W().CH14, { name })}" stays gone`);
  const now = p.f.calls.filter((c) => c.method !== 'GET');
  if (now.length !== sent) out.push(`nothing is sent; got ${show(now.slice(sent).map((c) => c.kind))}`);
  return out.length ? out.join('; ') : null;
}

test('DS5: Fido\'s card, its dry run refused firmware-node while the page read safety off, keeps its lock panel when the re-read answers locked, the word is read again and the new check hides "Delete Fido…"; Esc closes it, focus goes to the title', async () => {
  const wrong = [];
  const name = 'Fido';
  const sentence = fill(words('CH339')[0], { name });
  const lock = refused(409, 'firmware-node', { input: 'node' });
  for (const role of ['owner', 'admin']) {
    const G = makeGraph();
    const recheck = relock(role);
    try {
      // The check answers would-delete, so "Delete Fido…" shows; every dry run after it meets the lock: the card's, and
      // the check the word's re-read sends.
      await withPage({ at: nodePath('tk-fido'), graph: G, role, safety: unlocked(role, { version: 1, recheck }), answers: { dry: [fidoWouldDelete(G), lock] } }, async (p) => {
        recheck.p = p;
        const reads = wordReads(p);
        await openCard(p, name, `DS5 ${role}`);
        const followed = await until(p, () => dries(p).length >= 3 && !controlOf(p.env.tree, name));
        assert(recheck.calls === 1, `DS5 ${role}: guard: the refusal, sent while the page read safety off, calls recheck once (${SAFETY_ADR} § 5); got ${recheck.calls}`);
        assert(followed && wordReads(p) > reads, `DS5 ${role}: guard: the re-read answers locked (version 2), the page reads the word again and sends the check again, which hides "${fill(W().CH14, { name })}" (${SAFETY_ADR} § 4); got ${dries(p).length} dry runs, ${wordReads(p) - reads} word read(s) more, the title row ${show(titleRow(p.env.tree) && flat(vtext(titleRow(p.env.tree))))}`);
        const panel = panelOf(p.env.tree);
        if (!panel) { wrong.push(`${role}: the card and its lock panel still stand once the new check has hidden its control, until the reader closes it (${SAFETY_ADR} Amendment 2, item 1); the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`); return; }
        if (panel.title !== fill(W().CH50[0], { name })) wrong.push(`${role}: under the card's title, "${fill(W().CH50[0], { name })}" (CH50); got ${show(panel.title)}`);
        const lw = lockPanelWrong(panel.alert, sentence, { role, ch340: true });
        if (lw) wrong.push(`${role}: CH339's first form, then CH340, then ${role === 'admin' ? 'CH331' : 'CH330'}: ${lw}`);
        const ew = await escToTitle(p, name, panel);
        if (ew) wrong.push(`${role}: ${ew}`);
        if (deletes(p).length) wrong.push(`${role}: nothing is deleted`);
      });
    } catch (err) { wrong.push(`${role}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `DS5 (story AC-12; ${SAFETY_ADR} Amendment 2, items 1 and 4; guide, "A lock that refuses"): ${wrong.join('; ')}`);
});

test('DS6: Fido\'s delete, sent while the page read safety off, is out when safety comes on and the new check hides "Delete Fido…": the card stays, and the panel its answer brings, a lock refusal or a 500, stands till Esc, which puts focus on the title', async () => {
  const wrong = [];
  const name = 'Fido';
  const lock = refused(409, 'firmware-node', { input: 'node' });
  const answers = [
    { what: 'refused firmware-node', answer: lock },
    { what: 'a 500', answer: R500 },
  ];
  for (const v of answers) {
    const G = makeGraph();
    const h = hold();
    const recheck = relock('owner', 3);
    try {
      // The check and the card's dry run answer would-delete; the check the word's re-read sends meets the lock.
      await withPage({ at: nodePath('tk-fido'), graph: G, safety: unlocked('owner', { version: 1, recheck }), answers: { dry: [fidoWouldDelete(G), fidoWouldDelete(G), lock], delete: h } }, async (p) => {
        recheck.p = p;
        const card = await openCard(p, name, `DS6 ${v.what}`);
        assert(card && buttonNamed(card, fill(W().CH59, { name })), `DS6 ${v.what}: guard: the press opens the confirm card, with "${fill(W().CH59, { name })}" (CH59); got ${show(card && flat(vtext(card)))}`);
        await confirm(p, name, `DS6 ${v.what}`);
        assert(deletes(p).length === 1, `DS6 ${v.what}: guard: "${fill(W().CH59, { name })}" sent the delete, once; got ${deletes(p).length}`);
        await resafe(p, { role: 'owner', version: 2, recheck });
        const followed = await until(p, () => dries(p).length >= 3 && !controlOf(p.env.tree, name));
        assert(followed, `DS6 ${v.what}: guard: safety comes on (version 2), the page reads the word again and the new check hides "${fill(W().CH14, { name })}"; got ${dries(p).length} dry runs, the title row ${show(titleRow(p.env.tree) && flat(vtext(titleRow(p.env.tree))))}`);
        if (!confirmCard(p.env.tree)) wrong.push(`${v.what}: the card stays while its delete is out, as the new check hides its control (${SAFETY_ADR} Amendment 2, item 2)`);
        h.release(v.answer);
        await until(p, () => !!panelOf(p.env.tree), 4);
        const panel = panelOf(p.env.tree);
        if (!panel) { wrong.push(`${v.what}: the delete's answer decides, and its panel stands in the card's place, with the control gone (${SAFETY_ADR} Amendment 2, items 1 and 2); the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`); return; }
        if (panel.title !== (v.answer === lock ? fill(W().CH50[0], { name }) : words('CH506')[0])) wrong.push(`${v.what}: under expected title; got ${show(panel.title)}`);
        if (v.answer === lock) {
          const lw = lockPanelWrong(panel.alert, fill(words('CH339')[0], { name }), { role: 'owner', ch340: true });
          if (lw) wrong.push(`${v.what}: CH339's first form, then CH340, then CH330: ${lw}`);
        } else if (!panel.words.includes(W().CH52) || !buttonNamed(panel.alert, words('CH507')[0]) || buttonNamed(panel.alert, W().X33[0])) wrong.push(`${v.what}: CH52 with "${words('CH507')[0]}" and no "${W().X33[0]}"; got ${show(panel.words)}`);
        const ew = await escToTitle(p, name, panel);
        if (ew) wrong.push(`${v.what}: ${ew}`);
        if (deletes(p).length !== 1) wrong.push(`${v.what}: one delete in all; got ${deletes(p).length}`);
      });
    } catch (err) { wrong.push(`${v.what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `DS6 (story AC-12; ${SAFETY_ADR} Amendment 2, items 1, 2 and 4): ${wrong.join('; ')}`);
});

test('DS7: Fido\'s card, asking to confirm, closes when safety comes on and the new check hides "Delete Fido…", moving no focus; when safety goes off again and the control comes back, no card stands', async () => {
  const wrong = [];
  const name = 'Fido';
  const G = makeGraph();
  const state = { on: false };
  const lock = refused(409, 'firmware-node', { input: 'node' });
  const recheck = () => {};
  try {
    await withPage({ at: nodePath('tk-fido'), graph: G, safety: unlocked('owner', { version: 1, recheck }), answers: { dry: (call) => (state.on ? lock : fidoWouldDelete(G)(call)) } }, async (p) => {
      assert(await until(p, () => !!controlOf(p.env.tree, name)), `DS7: guard: Fido's check answers would-delete with safety off, so "${fill(W().CH14, { name })}" (CH14) shows`);
      const card = await openCard(p, name, 'DS7');
      await calm(p);
      assert(card && titleIn(confirmCard(p.env.tree), fill(W().CH55, { name })) && buttonNamed(confirmCard(p.env.tree), fill(W().CH59, { name })), `DS7: guard: the card asks to confirm, titled "${fill(W().CH55, { name })}" (CH55) with "${fill(W().CH59, { name })}" (CH59); got ${show(confirmCard(p.env.tree) && flat(vtext(confirmCard(p.env.tree))).slice(0, 120))}`);
      const before = p.focused.length;
      state.on = true;
      await resafe(p, { role: 'owner', locked: true, on: true, version: 2, recheck });
      assert(await until(p, () => !controlOf(p.env.tree, name)), `DS7: guard: safety comes on, the new check is refused firmware-node, and "${fill(W().CH14, { name })}" goes`);
      if (confirmCard(p.env.tree) || panelOf(p.env.tree)) wrong.push(`the card, asking to confirm, closes with its control (${SAFETY_ADR} Amendment 2, item 3)`);
      if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2, item 3); it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
      state.on = false;
      await resafe(p, unlocked('owner', { version: 3, recheck }));
      assert(await until(p, () => !!controlOf(p.env.tree, name)), `DS7: guard: safety goes off again and "${fill(W().CH14, { name })}" comes back`);
      await calm(p);
      if (confirmCard(p.env.tree) || panelOf(p.env.tree)) wrong.push(`with the control back, no card stands: the card was closed, not hidden (${SAFETY_ADR} Amendment 2, item 3; review round 7, finding 27); got ${show(flat(vtext(confirmCard(p.env.tree) || panelOf(p.env.tree).alert)).slice(0, 120))}`);
      if (deletes(p).length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `DS7 (${SAFETY_ADR} Amendment 2, item 3; review round 7, finding 27): ${wrong.join('; ')}`);
});

test('DS8: Fido\'s card, showing the 500 its dry run met, closes when safety comes on and the new check hides "Delete Fido…", moving no focus; when safety goes off again and the control comes back, no card stands', async () => {
  const wrong = [];
  const name = 'Fido';
  const G = makeGraph();
  const state = { on: false, n: 0 };
  const lock = refused(409, 'firmware-node', { input: 'node' });
  const recheck = () => {};
  // The page's check answers would-delete and the card's dry run, the second, a 500; with safety on every check meets
  // the lock; off again, would-delete.
  const dry = (call) => {
    const i = state.n++;
    if (state.on) return lock;
    return i === 1 ? R500 : fidoWouldDelete(G)(call);
  };
  try {
    await withPage({ at: nodePath('tk-fido'), graph: G, safety: unlocked('owner', { version: 1, recheck }), answers: { dry } }, async (p) => {
      assert(await until(p, () => !!controlOf(p.env.tree, name)), `DS8: guard: Fido's check answers would-delete with safety off, so "${fill(W().CH14, { name })}" (CH14) shows`);
      await openCard(p, name, 'DS8');
      await until(p, () => !!panelOf(p.env.tree), 4);
      const panel = panelOf(p.env.tree);
      assert(panel && panel.title === fill(W().CH50[0], { name }) && panel.words.includes(words('CH509')[0]) && buttonNamed(panel.alert, W().X33[0]) && !buttonNamed(panel.alert, words('CH507')[0]) && !!controlOf(p.env.tree, name), `DS8: guard: the card's dry run meets a 500, so the card shows CH50 + CH509 with "${W().X33[0]}", the control drawn; got ${show(panel && panel.words)}`);
      const before = p.focused.length;
      state.on = true;
      await resafe(p, { role: 'owner', locked: true, on: true, version: 2, recheck });
      assert(await until(p, () => !controlOf(p.env.tree, name)), `DS8: guard: safety comes on, the new check is refused firmware-node, and "${fill(W().CH14, { name })}" goes`);
      if (confirmCard(p.env.tree) || panelOf(p.env.tree)) wrong.push(`the card, showing a failure, closes with its control (${SAFETY_ADR} Amendment 2, item 3)`);
      if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2, item 3); it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
      state.on = false;
      await resafe(p, unlocked('owner', { version: 3, recheck }));
      assert(await until(p, () => !!controlOf(p.env.tree, name)), `DS8: guard: safety goes off again and "${fill(W().CH14, { name })}" comes back`);
      await calm(p);
      const back = confirmCard(p.env.tree) || (panelOf(p.env.tree) && panelOf(p.env.tree).alert);
      if (back) wrong.push(`with the control back, no card stands: the card showing the 500 was closed, not hidden (${SAFETY_ADR} Amendment 2, item 3; review round 8, finding 29); got ${show(flat(vtext(back)).slice(0, 120))}`);
      if (deletes(p).length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `DS8 (${SAFETY_ADR} Amendment 2, item 3; review round 8, finding 29): ${wrong.join('; ')}`);
});

test('DS9: Fido\'s card, reading its dry run, closes when safety comes on and the new check hides "Delete Fido…", moving no focus; once safety is off again and the control is back, and once the dry run answers, no card stands', async () => {
  const wrong = [];
  const name = 'Fido';
  const G = makeGraph();
  const state = { on: false, n: 0 };
  const lock = refused(409, 'firmware-node', { input: 'node' });
  const recheck = () => {};
  const h = hold();
  // The page's check answers would-delete and the card's dry run, the second, is held; with safety on every check meets
  // the lock; off again, would-delete.
  const dry = (call) => {
    const i = state.n++;
    if (state.on) return lock;
    return i === 1 ? h : fidoWouldDelete(G)(call);
  };
  try {
    await withPage({ at: nodePath('tk-fido'), graph: G, safety: unlocked('owner', { version: 1, recheck }), answers: { dry } }, async (p) => {
      assert(await until(p, () => !!controlOf(p.env.tree, name)), `DS9: guard: Fido's check answers would-delete with safety off, so "${fill(W().CH14, { name })}" (CH14) shows`);
      await openCard(p, name, 'DS9');
      await calm(p);
      const card = confirmCard(p.env.tree);
      assert(card && titleIn(card, fill(W().CH55, { name })) && !buttonNamed(card, fill(W().CH59, { name })) && !hasText(card, fill(W().CH56, { name })), `DS9: guard: the card stands reading its dry run, titled "${fill(W().CH55, { name })}" (CH55), with no list and no "${fill(W().CH59, { name })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 120))}`);
      const before = p.focused.length;
      state.on = true;
      await resafe(p, { role: 'owner', locked: true, on: true, version: 2, recheck });
      assert(await until(p, () => !controlOf(p.env.tree, name)), `DS9: guard: safety comes on, the new check is refused firmware-node, and "${fill(W().CH14, { name })}" goes`);
      if (confirmCard(p.env.tree) || panelOf(p.env.tree)) wrong.push(`the card, reading its dry run, closes with its control (${SAFETY_ADR} Amendment 2, item 3)`);
      if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2, item 3); it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
      state.on = false;
      await resafe(p, unlocked('owner', { version: 3, recheck }));
      assert(await until(p, () => !!controlOf(p.env.tree, name)), `DS9: guard: safety goes off again and "${fill(W().CH14, { name })}" comes back`);
      await calm(p);
      const back = confirmCard(p.env.tree) || (panelOf(p.env.tree) && panelOf(p.env.tree).alert);
      if (back) wrong.push(`with the control back, no card stands: the card reading its dry run was closed, not hidden (${SAFETY_ADR} Amendment 2, item 3; review round 9, finding 30); got ${show(flat(vtext(back)).slice(0, 120))}`);
      h.release(null);
      await calm(p);
      await calm(p);
      const late = confirmCard(p.env.tree) || (panelOf(p.env.tree) && panelOf(p.env.tree).alert);
      if (late) wrong.push(`when the dry run answers, still no card stands: the closed card takes no answer (review round 9, finding 30); got ${show(flat(vtext(late)).slice(0, 120))}`);
      if (deletes(p).length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `DS9 (${SAFETY_ADR} Amendment 2, item 3; review round 9, finding 30): ${wrong.join('; ')}`);
});

test('DS10: Fido\'s card, closed with its control while its dry run was out: a press once safety is off again runs a new dry run, whose answer the card lists; the old one\'s answer, a lock refusal, is dropped', async () => {
  const wrong = [];
  const name = 'Fido';
  const G = makeGraph();
  const state = { on: false, n: 0 };
  const lock = refused(409, 'firmware-node', { input: 'node' });
  const recheck = () => {};
  const h = hold();
  // The page's check answers would-delete and the card's dry run, the second, is held; with safety on every check meets
  // the lock; off again, every dry run answers would-delete.
  const dry = (call) => {
    const i = state.n++;
    if (state.on) return lock;
    return i === 1 ? h : fidoWouldDelete(G)(call);
  };
  try {
    await withPage({ at: nodePath('tk-fido'), graph: G, safety: unlocked('owner', { version: 1, recheck }), answers: { dry } }, async (p) => {
      assert(await until(p, () => !!controlOf(p.env.tree, name)), `DS10: guard: Fido's check answers would-delete with safety off, so "${fill(W().CH14, { name })}" (CH14) shows`);
      await openCard(p, name, 'DS10');
      await calm(p);
      state.on = true;
      await resafe(p, { role: 'owner', locked: true, on: true, version: 2, recheck });
      assert(await until(p, () => !controlOf(p.env.tree, name)) && !confirmCard(p.env.tree), `DS10: guard: safety comes on, the new check hides "${fill(W().CH14, { name })}", and the card, reading its dry run, closes with it`);
      state.on = false;
      await resafe(p, unlocked('owner', { version: 3, recheck }));
      assert(await until(p, () => !!controlOf(p.env.tree, name)) && !confirmCard(p.env.tree), `DS10: guard: safety goes off again, the control is back and no card stands`);
      await calm(p);
      const sent = dries(p).length;
      await press(p, controlOf(p.env.tree, name), `"${fill(W().CH14, { name })}"`);
      await calm(p);
      const reading = confirmCard(p.env.tree);
      if (!reading || buttonNamed(reading, fill(W().CH59, { name })) || panelOf(p.env.tree)) wrong.push(`the press opens the card reading, with no list and no panel, while the old dry run is out; got ${show(reading && flat(vtext(reading)).slice(0, 120))}`);
      h.release(lock);
      await until(p, () => dries(p).length > sent && !!confirmCard(p.env.tree) && !!buttonNamed(confirmCard(p.env.tree), fill(W().CH59, { name })), 6);
      await calm(p);
      if (dries(p).length <= sent) wrong.push(`the press runs a new dry run: the card closed with its control, so the old one belongs to a page that has changed (${SAFETY_ADR} Amendment 2, item 3: "a later press runs a new dry run"; review round 10, finding 31); got no dry run after the press`);
      const pan = panelOf(p.env.tree);
      if (pan) wrong.push(`the old dry run's answer, a lock refusal, is dropped: no panel stands with safety off (review round 10, finding 31); got ${show(pan.words.slice(0, 160))}`);
      const card = confirmCard(p.env.tree);
      if (!card || !buttonNamed(card, fill(W().CH59, { name }))) wrong.push(`the card lists the new dry run's answer, with "${fill(W().CH59, { name })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 160))}`);
      if (deletes(p).length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `DS10 (${SAFETY_ADR} Amendment 2, item 3; review round 10, finding 31): ${wrong.join('; ')}`);
});

/** DS10's page: the check answers would-delete, the card's first dry run (the second call) is held, every dry run meets
 * the lock while safety is on, and every other one answers would-delete. */
function heldFido(h) {
  const G = makeGraph();
  const state = { on: false, n: 0 };
  const lock = refused(409, 'firmware-node', { input: 'node' });
  const dry = (call) => {
    const i = state.n++;
    if (state.on) return lock;
    return i === 1 ? h : fidoWouldDelete(G)(call);
  };
  return { G, state, lock, dry };
}

test('DS11: Fido\'s card, closed by the reader while its dry run is out: after safety comes on and goes off again, a press runs a new dry run once that one answers, and the card lists the new answer; the old one\'s, a lock refusal, is dropped', async () => {
  const wrong = [];
  const name = 'Fido';
  const h = hold();
  const f = heldFido(h);
  const recheck = () => {};
  try {
    await withPage({ at: nodePath('tk-fido'), graph: f.G, safety: unlocked('owner', { version: 1, recheck }), answers: { dry: f.dry } }, async (p) => {
      assert(await until(p, () => !!controlOf(p.env.tree, name)), `DS11: guard: "${fill(W().CH14, { name })}" (CH14) shows`);
      await openCard(p, name, 'DS11');
      await calm(p);
      await press(p, controlOf(p.env.tree, name), `"${fill(W().CH14, { name })}", to close`);
      await calm(p);
      assert(!confirmCard(p.env.tree), 'DS11: guard: the control again closes the card, its dry run still out');
      f.state.on = true;
      await resafe(p, { role: 'owner', locked: true, on: true, version: 2, recheck });
      assert(await until(p, () => !controlOf(p.env.tree, name)), `DS11: guard: safety comes on and the new check hides "${fill(W().CH14, { name })}"`);
      f.state.on = false;
      await resafe(p, unlocked('owner', { version: 3, recheck }));
      assert(await until(p, () => !!controlOf(p.env.tree, name)) && !confirmCard(p.env.tree), 'DS11: guard: safety goes off again, the control is back and no card stands');
      await calm(p);
      const sent = dries(p).length;
      await press(p, controlOf(p.env.tree, name), `"${fill(W().CH14, { name })}"`);
      await calm(p);
      const reading = confirmCard(p.env.tree);
      if (!reading || buttonNamed(reading, fill(W().CH59, { name })) || panelOf(p.env.tree)) wrong.push(`the press opens the card reading, with no list and no panel, while the old dry run is out; got ${show(reading && flat(vtext(reading)).slice(0, 120))}`);
      h.release(f.lock);
      await until(p, () => dries(p).length > sent && !!confirmCard(p.env.tree) && !!buttonNamed(confirmCard(p.env.tree), fill(W().CH59, { name })), 6);
      await calm(p);
      if (dries(p).length !== sent + 1) wrong.push(`once the old dry run answers, the press runs its own (one rule for every press; review round 11, finding 33); got ${dries(p).length - sent} dry runs after the press`);
      const pan = panelOf(p.env.tree);
      if (pan) wrong.push(`the old dry run's answer, a lock refusal, is dropped: no panel stands with safety off; got ${show(pan.words.slice(0, 160))}`);
      const card = confirmCard(p.env.tree);
      if (!card || !buttonNamed(card, fill(W().CH59, { name }))) wrong.push(`the card lists the new dry run's answer, with "${fill(W().CH59, { name })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 160))}`);
      if (deletes(p).length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `DS11 (${SAFETY_ADR} Amendment 2, item 3; review round 11, finding 33): ${wrong.join('; ')}`);
});

test('DS12: a press waiting for an old dry run sends nothing once the reader has left Fido\'s page: no second dry run for Fido goes', async () => {
  const wrong = [];
  const name = 'Fido';
  const h = hold();
  const f = heldFido(h);
  const recheck = () => {};
  try {
    await withPage({ at: nodePath('tk-fido'), graph: f.G, safety: unlocked('owner', { version: 1, recheck }), answers: { dry: f.dry } }, async (p) => {
      assert(await until(p, () => !!controlOf(p.env.tree, name)), `DS12: guard: "${fill(W().CH14, { name })}" (CH14) shows`);
      await openCard(p, name, 'DS12');
      await calm(p);
      f.state.on = true;
      await resafe(p, { role: 'owner', locked: true, on: true, version: 2, recheck });
      assert(await until(p, () => !controlOf(p.env.tree, name)) && !confirmCard(p.env.tree), 'DS12: guard: safety comes on, the new check hides the control, and the card closes with it');
      f.state.on = false;
      await resafe(p, unlocked('owner', { version: 3, recheck }));
      assert(await until(p, () => !!controlOf(p.env.tree, name)), 'DS12: guard: safety goes off again and the control is back');
      await calm(p);
      await press(p, controlOf(p.env.tree, name), `"${fill(W().CH14, { name })}"`);
      await calm(p);
      assert(confirmCard(p.env.tree), 'DS12: guard: the press opens the card, which waits for the old dry run');
      const fidos = () => dries(p).filter((c) => c.body && c.body.node === 'tk-fido').length;
      const before = fidos();
      p.router.go(nodePath('tk-rex'));
      await calm(p);
      h.release(null);
      await calm(p);
      await calm(p);
      await calm(p);
      if (fidos() !== before) wrong.push(`the press sends nothing once its page has gone (review round 11, finding 32); got ${fidos() - before} dry runs for Fido after leaving`);
      if (deletes(p).length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `DS12 (review round 11, finding 32): ${wrong.join('; ')}`);
});

test('DS13: a press that waits for the dry run out takes the toast away as it is pressed, and a toast shown while it waits stays: its own dry run, sent once the old one answers, keeps it', async () => {
  const wrong = [];
  const h = hold();
  const standIn = (p, what) => { p.toaster.show({ template: `**Saved.** ${what}, a stand-in for another change.`, name: 'Rover' }); };
  await withPage({ answers: { dry: [null, h, null] } }, async (p) => {
    await openCard(p, 'Rover', 'DS13');
    await press(p, controlOf(p.env.tree), 'the control, to close');
    assert(!confirmCard(p.env.tree) && dries(p).length === 2, 'DS13: guard: the control again closes the card, its dry run still out');
    standIn(p, 'First');
    await calm(p);
    assert(toastOf(p.env.tree), 'DS13: guard: the stand-in toast shows');
    await press(p, controlOf(p.env.tree), 'the control, to open again');
    await calm(p);
    assert(confirmCard(p.env.tree) && dries(p).length === 2, `DS13: guard: the press opens the card, which waits for the old dry run; got ${dries(p).length} dry runs`);
    const first = toastOf(p.env.tree);
    if (first) wrong.push(`the press is the next change, so it takes the toast away as it is pressed, as a press with no dry run out does (guide, the toast; review round 12, finding 35); got ${show(flat(vtext(first)).slice(0, 120))}`);
    standIn(p, 'Second');
    await calm(p);
    const words = toastOf(p.env.tree) && flat(vtext(toastOf(p.env.tree)));
    assert(words, 'DS13: guard: a toast shown while the press waits shows');
    h.release(null);
    await calm(p);
    await calm(p);
    await calm(p);
    if (dries(p).length !== 3) wrong.push(`once the old dry run answers, the press sends its own; got ${dries(p).length} dry runs in all, the page's check included`);
    const after = toastOf(p.env.tree);
    if (!after || flat(vtext(after)) !== words) wrong.push(`the toast shown while the press waited stays once its dry run goes: the press took the toast away already (review round 12, finding 35); got ${show(after && flat(vtext(after)).slice(0, 120))}`);
    const card = confirmCard(p.env.tree);
    if (!card || !buttonNamed(card, fill(W().CH59, { name: 'Rover' }))) wrong.push(`the card lists its own dry run's answer, with "${fill(W().CH59, { name: 'Rover' })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 160))}`);
    if (deletes(p).length) wrong.push('nothing is deleted');
  });
  assert(wrong.length === 0, `DS13 (review round 12, finding 35): ${wrong.join('; ')}`);
});

test('DS14: Rover\'s card opened three times while the first press\'s dry run is out: once it answers, one new dry run goes, the last press\'s, and the card lists its answer', async () => {
  const wrong = [];
  const h = hold();
  await withPage({ answers: { dry: [null, h, null] } }, async (p) => {
    await openCard(p, 'Rover', 'DS14');
    for (const step of ['to close', 'to open again', 'to close again', 'to open a third time']) {
      await press(p, controlOf(p.env.tree), `the control, ${step}`);
      await calm(p);
    }
    assert(confirmCard(p.env.tree) && dries(p).length === 2, `DS14: guard: the card stands again, and the page's check and the first press's dry run are still the only ones; got ${dries(p).length}`);
    h.release(null);
    await calm(p);
    await calm(p);
    await calm(p);
    await calm(p);
    if (dries(p).length !== 3) wrong.push(`once the first dry run answers, only the last press sends its own; a press that a later one replaced while it waited sends nothing (review round 12, finding 36); got ${dries(p).length} dry runs in all, the page's check included`);
    const card = confirmCard(p.env.tree);
    if (!card || !buttonNamed(card, fill(W().CH59, { name: 'Rover' }))) wrong.push(`the card lists the new dry run's answer, with "${fill(W().CH59, { name: 'Rover' })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 160))}`);
    if (panelOf(p.env.tree)) wrong.push(`no panel; got ${show(panelOf(p.env.tree).words.slice(0, 160))}`);
  });
  assert(wrong.length === 0, `DS14 (review round 12, finding 36): ${wrong.join('; ')}`);
});

// ── DNL1 to DNL6: the load-bearing confirm (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 1a) ──────

const LB_ADR = 'ADR firmware-safety-switch/0004';
/**
 * A graph whose Fido answers delete-node as it does with safety off: would-delete, one of firmware's own (firmware true),
 * with one relationship and one tag; with `lb`, loadBearing naming that case on its dry run and on its delete (plan:
 * "Its fake answers 'dry' with loadBearing when a test sets it"). What the page sends is the cases' to pin.
 */
function openFido(lb = null) {
  const G = makeGraph();
  const fido = G.words.get('tk-fido');
  fido.safetyOff = true;
  fido.firmware = true;
  fido.loadBearing = lb;
  fido.rels = [rel('LIVES_ON', 'out', nodeOf('tk-farm', 'the farm'))];
  fido.tags = 1;
  return G;
}
/** The load-bearing block of a confirm card: its root carries explorer-load-bearing (plan, "The pages"). */
const blockOf = (scope) => (scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-load-bearing'))[0] || null : null);
const filledIn = (scope) => buttonsIn(scope).filter((b) => b.props['data-ds'] === 'Button' && b.props['data-variant'] === 'primary');
/**
 * What is wrong with a load-bearing confirm card, or null (ADR 0004 § 1a; guide, "Story 4: the load-bearing confirm"):
 * the title CH55; then the block (.explorer-load-bearing), each of its lines a p, reading `lines` in order; then the list,
 * led by CH56; then CH341's first form and CH58; the card's one filled button reading CH344, with no CH59, then CH60;
 * no red, and no alert.
 */
function loadBearingCardWrong(p, card, name, lines) {
  const out = [];
  const title = titleIn(card, fill(W().CH55, { name }));
  if (!title) out.push(`the title "${fill(W().CH55, { name })}" (CH55)`);
  const block = blockOf(card);
  if (!block) return [...out, `the load-bearing block (.explorer-load-bearing) under the title, reading ${show(lines)}; the card reads ${show(flat(vtext(card)))}`].join('; ');
  const ps = visibleAll(block, (x) => x.type === 'p').map((x) => flat(vtext(x)));
  if (show(ps) !== show(lines)) out.push(`the block's lines, each a p, in order: ${show(lines)}; got ${show(ps)}`);
  if (title && !(order(card, title) < order(card, block))) out.push('the block stands under the title');
  const lead = textNode(card, fill(W().CH56, { name }));
  const list = visibleAll(card, (x) => x.type === 'ul')[0] || null;
  if (!lead || !list) out.push(`the list follows the block, led by "${fill(W().CH56, { name })}" (CH56)`);
  else if (!(order(card, block) < order(card, lead) && order(card, lead) < order(card, list))) out.push('the block stands before CH56 and the list');
  const ch341 = textNode(card, fill(W().CH341[0], { name }));
  const ch58 = textNode(card, W().CH58);
  if (!ch341) out.push(`"${fill(W().CH341[0], { name })}" (CH341) after the list`);
  else if (list && !(order(card, list) < order(card, ch341))) out.push('CH341 stands after the list');
  if (!ch58) out.push(`"${W().CH58}" (CH58)`);
  else if (ch341 && !(order(card, ch341) < order(card, ch58))) out.push('CH58 follows CH341');
  const filled = filledIn(card);
  const anyway = fill(W().CH344, { name });
  if (filled.length !== 1 || nameOf(filled[0]) !== anyway) out.push(`the card's one filled button reads "${anyway}" (CH344); got ${show(filled.map(nameOf))}`);
  if (buttonNamed(card, fill(W().CH59, { name }))) out.push(`no "${fill(W().CH59, { name })}" (CH59): CH344 stands in its place`);
  const keep = buttonNamed(card, fill(W().CH60, { name }));
  if (!keep) out.push(`"${fill(W().CH60, { name })}" (CH60)`);
  else if (filled[0] && !(order(card, filled[0]) < order(card, keep))) out.push('CH60 follows CH344');
  if (all(card, (x) => !!x && !!x.props && (hasClass(x, 'explorer-failure') || /destructive|danger/.test(String(x.props.className || '')))).length) out.push('no red: no failure or destructive class in the card');
  if (alertOf(p.env.tree)) out.push('no alert stands');
  return out.length ? out.join('; ') : null;
}

test('DNL1: the check\'s dry run and the press\'s dry run each send { node, dryRun: true, acceptBreaking: true }', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const want = { node: 'tk-rover', dryRun: true, acceptBreaking: true };
    const check = dries(p);
    if (check.length !== 1) wrong.push(`guard: the page sends its check once; got ${check.length}`);
    else if (canon(check[0].body) !== canon(want)) wrong.push(`the check sends ${show(want)}; got ${show(check[0].body)}`);
    await openCard(p, 'Rover', 'DNL1');
    const d = dries(p);
    if (d.length !== 2) wrong.push(`guard: the press sends one dry run of its own; got ${d.length} dry runs in all`);
    else if (canon(d[1].body) !== canon(want)) wrong.push(`the press's dry run sends ${show(want)}; got ${show(d[1].body)}`);
    if (deletes(p).length) wrong.push('nothing is deleted');
    assert(wrong.length === 0, `DNL1 (story AC-1; ${LB_ADR} § 1a: a dry run writes nothing, so accepting in it commits to nothing): ${wrong.join('; ')}`);
  });
});

test('DNL2: a would-delete naming loadBearing relationship-type: under CH55 the block, CH342 then CH343\'s second sentence, then the list, CH341 and CH58; the filled "Delete Fido anyway", then Keep; no red', async () => {
  const wrong = [];
  const name = 'Fido';
  const lines = [plain(fill(W().CH342[0], { name })), plain(fill(W().CH343[1], { name }))];
  for (const role of ['owner', 'admin']) {
    try {
      await withPage({ at: nodePath('tk-fido'), graph: openFido('relationship-type'), role, safety: unlocked(role) }, async (p) => {
        const card = await openCard(p, name, `DNL2 ${role}`);
        if (!card) { wrong.push(`${role}: the press opens the confirm card (explorer-confirm-card); the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`); return; }
        const w = loadBearingCardWrong(p, card, name, lines);
        if (w) wrong.push(`${role}: ${w}`);
        if (deletes(p).length) wrong.push(`${role}: nothing is deleted before CH344`);
      });
    } catch (err) { wrong.push(`${role}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `DNL2 (story AC-1 and AC-12; ${LB_ADR} § 1a; guide, "Story 4: the load-bearing confirm"): ${wrong.join('; ')}`);
});

test('DNL3: "Delete Fido anyway" sends one POST of { node, acceptBreaking: true }; deleted opens dog\'s Elements tab with CH138\'s toast and focus on its head, as DN8 shows', async () => {
  const name = 'Fido';
  await withPage({ at: nodePath('tk-fido'), graph: openFido('relationship-type'), safety: unlocked('owner') }, async (p) => {
    const wrong = [];
    const card = await openCard(p, name, 'DNL3');
    const anyway = fill(W().CH344, { name });
    const b = card && buttonNamed(card, anyway);
    assert(b, `DNL3 (story AC-2): the confirm card holds "${anyway}" (CH344); its buttons: ${show(card ? buttonsIn(card).map(nameOf) : null)}`);
    await press(p, b, `"${anyway}"`);
    const d = deletes(p);
    if (d.length !== 1) wrong.push(`one delete; got ${d.length}`);
    else if (d[0].method !== 'POST' || canon(d[0].body) !== canon({ node: 'tk-fido', acceptBreaking: true })) wrong.push(`the delete is a POST of { node, acceptBreaking: true }, since its dry run named loadBearing; got ${d[0].method} ${show(d[0].body)}`);
    if (p.router.location().pathname !== DOG) wrong.push(`the Explorer opens dog's Elements tab; it is at ${p.router.here()}`);
    const t = toastOf(p.env.tree);
    const sentence = t ? flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) : null;
    if (sentence !== plain(fill(W().CH138, { name }))) wrong.push(`the toast reads "${plain(fill(W().CH138, { name }))}" (CH138), as any delete's; got ${show(t && flat(vtext(t)))}`);
    const f = lastFocus(p);
    if (!f || !hasClass(f, 'explorer-tab-head') || f.props.tabIndex !== -1) wrong.push(`focus moves to the Elements card's head; got ${show(f && f.props.className)}`);
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `DNL3 (story AC-2; ${LB_ADR} § 1a): ${wrong.join('; ')}`);
  });
});

test('DNL4: a would-delete with no loadBearing, for one of firmware\'s own: no block and "Delete Fido"; the delete is { node } with no acceptBreaking', async () => {
  const name = 'Fido';
  await withPage({ at: nodePath('tk-fido'), graph: openFido(null), safety: unlocked('owner') }, async (p) => {
    const wrong = [];
    const card = await openCard(p, name, 'DNL4');
    assert(card && textNode(card, fill(W().CH341[0], { name })), `DNL4: guard: the confirm card lists Fido's delete, with CH341 (firmware true); the card reads ${show(card && flat(vtext(card)))}`);
    if (blockOf(card)) wrong.push('no load-bearing block (.explorer-load-bearing)');
    const text = flat(vtext(card));
    for (const s of [plain(fill(W().CH342[0], { name })), plain(fill(W().CH342[1], { concept: name }))]) if (text.includes(s)) wrong.push(`no CH342 (${show(s)})`);
    if (buttonNamed(card, fill(W().CH344, { name }))) wrong.push(`no "${fill(W().CH344, { name })}" (CH344)`);
    const del = buttonNamed(card, fill(W().CH59, { name }));
    if (!del) wrong.push(`"${fill(W().CH59, { name })}" (CH59) on the filled button`);
    else {
      await press(p, del, `"${fill(W().CH59, { name })}"`);
      const d = deletes(p);
      if (d.length !== 1) wrong.push(`one delete; got ${d.length}`);
      else if (canon(d[0].body) !== canon({ node: 'tk-fido' }) || Object.prototype.hasOwnProperty.call(d[0].body || {}, 'acceptBreaking')) wrong.push(`the delete is { node } with no acceptBreaking key: its dry run named no loadBearing (${LB_ADR} § 1a); got ${show(d[0].body)}`);
    }
    assert(wrong.length === 0, `DNL4 (story AC-5; ${LB_ADR} § 1a): ${wrong.join('; ')}`);
  });
});

test('DNL5: Keep and Esc on a load-bearing card each close it, send nothing and delete nothing', async () => {
  const wrong = [];
  const name = 'Fido';
  const ways = {
    Keep: async (p) => press(p, buttonNamed(confirmCard(p.env.tree), fill(W().CH60, { name })), `"${fill(W().CH60, { name })}"`),
    Esc: async (p) => key(p, titleIn(confirmCard(p.env.tree), fill(W().CH55, { name })), 'Escape', 'the card\'s title'),
  };
  for (const [how, act] of Object.entries(ways)) {
    try {
      await withPage({ at: nodePath('tk-fido'), graph: openFido('relationship-type'), safety: unlocked('owner') }, async (p) => {
        const card = await openCard(p, name, `DNL5 ${how}`);
        if (!card || !titleIn(card, fill(W().CH55, { name }))) { wrong.push(`${how}: guard: the card opens, titled "${fill(W().CH55, { name })}" (CH55)`); return; }
        const before = p.f.calls.length;
        await act(p);
        if (confirmCard(p.env.tree)) wrong.push(`${how} closes the card`);
        const c = controlOf(p.env.tree, name);
        if (!c || String(c.props['aria-expanded']) !== 'false') wrong.push(`${how}: "${fill(W().CH14, { name })}" stands again, reading closed`);
        if (p.f.calls.length !== before) wrong.push(`${how} sends nothing; got ${show(p.f.calls.slice(before).map((x) => x.kind))}`);
        if (deletes(p).length) wrong.push(`${how}: nothing is deleted`);
      });
    } catch (err) { wrong.push(`${how}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `DNL5 (story AC-2): ${wrong.join('; ')}`);
});

test('DNL6: after "Delete Fido anyway", a lock refusal shows story 3\'s lock panel under CH50; a 500 shows CH52 with "Try again", which resends { node, acceptBreaking: true }', async () => {
  const wrong = [];
  const name = 'Fido';
  const lock = refused(409, 'firmware-node', { input: 'node' });
  for (const [what, answer] of [['refused firmware-node', lock], ['a 500', R500]]) {
    try {
      await withPage({ at: nodePath('tk-fido'), graph: openFido('relationship-type'), safety: unlocked('owner', { recheck: spy() }), answers: { delete: [answer, null] } }, async (p) => {
        const card = await openCard(p, name, `DNL6 ${what}`);
        const anyway = fill(W().CH344, { name });
        const b = card && buttonNamed(card, anyway);
        if (!b) { wrong.push(`${what}: the card holds "${anyway}" (CH344); its buttons: ${show(card ? buttonsIn(card).map(nameOf) : null)}`); return; }
        await press(p, b, `"${anyway}"`);
        const panel = panelOf(p.env.tree);
        if (!panel || panel.title !== (answer === lock ? fill(W().CH50[0], { name }) : words('CH506')[0])) { wrong.push(`${what}: a panel in the card's place under expected title; got ${show(panel && panel.words)}`); return; }
        if (answer === lock) {
          const lw = lockPanelWrong(panel.alert, fill(words('CH339')[0], { name }), { role: 'owner', ch340: true });
          if (lw) wrong.push(`${what}: CH339's first form, then CH340, then CH330 (story 3's lock panel): ${lw}`);
          if (deletes(p).length !== 1) wrong.push(`${what}: one delete in all; got ${deletes(p).length}`);
        } else {
          const f = failure(p.env.tree, W().CH52);
          const reloadBtn = buttonNamed(panel.alert, words('CH507')[0]);
          if (!f.alert || f.retry || !reloadBtn) { wrong.push(`${what}: CH52 with "${words('CH507')[0]}" and no "${W().X33[0]}"; got ${show(panel.words)}`); return; }
          let reloads = 0;
          const prevReload = global.window.location.reload;
          global.window.location.reload = () => { reloads += 1; };
          try {
            await press(p, reloadBtn, `"${words('CH507')[0]}"`);
          } finally {
            global.window.location.reload = prevReload;
          }
          if (reloads !== 1 || deletes(p).length !== 1) wrong.push(`${what}: Reload calls reload once with no second delete; reloads=${reloads} deletes=${deletes(p).length}`);
        }
      });
    } catch (err) { wrong.push(`${what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `DNL6 (story AC-6; ${LB_ADR} § 1a; ${SAFETY_ADR} § 5): ${wrong.join('; ')}`);
});

test('DNL7: a would-delete naming a loadBearing case the card has no words for: no block and "Delete Fido"; the delete is { node } with no acceptBreaking, and meets the refusal: CH54 under CH50, with CH53 opening load-bearing', async () => {
  const name = 'Fido';
  // The operation as it answers a load-bearing node: refused load-bearing unless the call sends acceptBreaking: true.
  const refusing = (call) => (call.body && call.body.acceptBreaking === true ? null : refused(409, 'load-bearing', { input: 'acceptBreaking', loadBearing: 'something-new' }));
  await withPage({ at: nodePath('tk-fido'), graph: openFido('something-new'), safety: unlocked('owner'), answers: { delete: refusing } }, async (p) => {
    const wrong = [];
    const card = await openCard(p, name, 'DNL7');
    assert(card && textNode(card, fill(W().CH341[0], { name })), `DNL7: guard: the confirm card lists Fido's delete, with CH341 (firmware true); the card reads ${show(card && flat(vtext(card)))}`);
    if (blockOf(card)) wrong.push('no load-bearing block: the card has no words for the case');
    if (buttonNamed(card, fill(W().CH344, { name }))) wrong.push(`no "${fill(W().CH344, { name })}" (CH344)`);
    const del = buttonNamed(card, fill(W().CH59, { name }));
    if (!del) { wrong.push(`"${fill(W().CH59, { name })}" (CH59) on the filled button`); assert(false, `DNL7: ${wrong.join('; ')}`); }
    await press(p, del, `"${fill(W().CH59, { name })}"`);
    const d = deletes(p);
    if (d.length !== 1) wrong.push(`one delete; got ${d.length}`);
    else if (canon(d[0].body) !== canon({ node: 'tk-fido' }) || Object.prototype.hasOwnProperty.call(d[0].body || {}, 'acceptBreaking')) wrong.push(`the delete is { node } with no acceptBreaking key: the Explorer accepts only a case its card words (${LB_ADR} § 1a); got ${show(d[0].body)}`);
    const panel = panelOf(p.env.tree);
    if (!panel || panel.title !== fill(W().CH50[0], { name }) || !panel.words.includes(W().CH54)) wrong.push(`the refusal stands in the card's place: CH54 under "${fill(W().CH50[0], { name })}" (CH50); got ${show(panel && panel.words)}`);
    else {
      const more = buttonNamed(panel.alert, W().CH53[0]);
      if (!more) wrong.push(`"${W().CH53[0]}" (CH53)`);
      else {
        await press(p, more, `"${W().CH53[0]}"`);
        const after = panelOf(p.env.tree);
        if (!after || !monoTexts(after.alert).includes('load-bearing')) wrong.push(`CH53 opens the code load-bearing in mono; got ${show(after && monoTexts(after.alert))}`);
      }
    }
    if (p.f.calls.some((c) => c.kind === 'delete' && c.body && c.body.acceptBreaking === true)) wrong.push('nothing is deleted: no delete accepts');
    assert(wrong.length === 0, `DNL7 (${LB_ADR} § 1a; guide decision 7, a refusal with no words of its own; review round 1, finding 4): ${wrong.join('; ')}`);
  });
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

test('DN16: a delete whose commit is not confirmed: the panel says so, with no Try again, and one more dry run looks: Rover gone, dog\'s page and CH140; Rover still there, the panel stands', async () => {
  const wrong = [];
  for (const saved of [true, false]) {
    const what = saved ? 'saved' : 'not saved';
    const G = makeGraph();
    const wait = hold();
    await withPage({ graph: G, answers: { delete: () => { if (saved) G.gone.add('tk-rover'); return UNKNOWN; }, dry: [null, null, wait] } }, async (p) => {
      await openCard(p, 'Rover', 'DN16');
      const drys = () => p.f.calls.filter((c) => c.kind === 'dry').length;
      const before = drys();
      await confirm(p, 'Rover', 'DN16');
      const panel = panelOf(p.env.tree);
      for (const w of unknownWrong(panel && panel.alert, W().X33[0])) wrong.push(`${what}: ${w}`);
      if (drys() !== before + 1) wrong.push(`${what}: one more dry run; got ${drys() - before}`);
      wait.release();
      await p.env.settle();
      if (deletes(p).length !== 1) wrong.push(`${what}: one delete; got ${deletes(p).length}`);
      const t = toastOf(p.env.tree);
      if (saved) {
        if (p.router.location().pathname !== DOG) wrong.push(`${what}: the Explorer opens dog's Elements tab; it is at ${p.router.here()}`);
        if (!t || !flat(vtext(t)).includes(fill(W().CH140, { name: 'Rover' }))) wrong.push(`${what}: the toast CH140; got ${show(t && flat(vtext(t)))}`);
      } else {
        if (p.router.location().pathname !== nodePath('tk-rover')) wrong.push(`${what}: the page stays`);
        const after = panelOf(p.env.tree);
        for (const w of unknownWrong(after && after.alert, W().X33[0])) wrong.push(`${what}, after the look: ${w}`);
        if (t) wrong.push(`${what}: no toast`);
      }
    });
  }
  assert(wrong.length === 0, `DN16: ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #7: delete a node, saying first what goes with it${NL}`);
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
