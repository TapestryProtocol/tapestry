'use strict';
/**
 * tapestry-explorer-change #11: rename a concept, and delete one, from its page, rendered in Node from the outside.
 * The two controls in the concept's title row (CH12, CH13) and who sees which, the rename form (CH280 to CH283, CH303)
 * and its four outcomes (CH284 to CH291), the confirm card (CH55 to CH60, CH292), the blocked panel (CH50, CH293 to
 * CH296, CH124), the landing on the Concepts page (CH297 to CH299) and the refusals in the card's place (CH300 to
 * CH302, CH47, CH52 to CH54), and the files and looks.
 *
 * Story:   engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.md
 * ADR:     engineering-team/decisions/tapestry-explorer-change/0011-rename-and-delete-a-concept.md
 * Plan:    engineering-team/stories/tapestry-explorer-change/11-rename-and-delete-a-concept.test-plan.md
 * Drawing: product-team/guides/tapestry-explorer-wireframes-phase2/RenameDeleteConcept.dc.html (eleven states)
 *
 * Stack-free. The harness is test/tapestry-explorer-delete-node.test.js's (story 7's): the stand-in router that keeps a
 * navigation's state, the design system's Button and Card, the window, the tree readers, the recorded focus and the
 * stand-in for ExplorerPage holding the toast; with story 5's typing, leaving and aria-describedby readers, and an
 * element with the hidden attribute unseen. fetch answers, by kind, from a fake graph:
 *   - 'page', 'page-counts', 'page-placement'  GET list-concepts?concept=…  one row; the seven identity facts only
 *                                              when the page asks identity=true (ADR 0011 Decision 1)
 *   - 'names', 'counts', 'placement'           GET list-concepts           the Concepts table, after a delete
 *   - 'tapestries', 'elements', 'marks', 'core', 'sets', 'properties', 'relationships', 'resolve'   the tabs' reads
 *   - 'lookup'   GET  lookup-name               the rename form's name box, by the name lowercased
 *   - 'update'   POST update-concept            updated or unchanged, as the operation answers; the fake keeps it
 *   - 'dry'      POST delete-concept, dryRun    would-delete with the concept's parts
 *   - 'delete'   POST delete-concept            deleted; the fake drops the concept
 *
 * The fake graph's concepts, each with the identity facts list-concepts gives (ADR 0011 Decision 1):
 *   cat (tk-cat)      the assistant's; key cat, slug feline stored: Rename and Delete; the drawing's parts and 31 tags
 *   puppy             the assistant's; key stored, slug follows the name: CH281's second form
 *   kitten            the assistant's; no key in its JSON: the Plural alone, under CH303
 *   pet, kennel       the assistant's; other concepts of a name, for the box
 *   bowl              the owner's own key: Delete alone
 *   leash             no author on record: Delete alone
 *   set               firmware's: neither
 *   nostr relay       another author's: neither
 *   goal set          found by the server by its name: neither
 *   bare              a header with no superset (P6): neither
 *
 *   RD1  the page asks list-concepts with identity=true; for the owner and an admin, cat's title row holds the h1 then
 *        div.explorer-title-controls with "Rename cat" then "Delete cat…", text controls reading closed; no write and
 *        no dry run as the page opens
 *   RD2  who sees which: the owner's key and no author Delete alone; firmware, another author, name-keyed and no
 *        superset neither; a reader who may not write neither
 *   RD3  the rename form: in place under the head; .explorer-rename-form; CH280 an h2 in h4; Name and Plural filled and
 *        marked required; CH281's first form under Plural, named by its aria-describedby, the slug and key in mono;
 *        CH282's third form disabled, then Cancel; focus in Name; the control open
 *   RD4  typing: CH282's first form for a new name, its second for a new plural alone, disabled again with neither;
 *        the key line does not change
 *   RD5  Cancel closes the form, sends nothing, drops what was typed, and focus returns to "Rename cat"; Esc does
 *        not close it (design guide: "Esc does not close the form")
 *   RD6  the form and the card never stand together: opening one closes the other
 *   RD7  a concept whose slug follows its name: CH281's second form
 *   RD8  a concept whose JSON holds no concept key: CH303 over Plural, named by its aria-describedby; no Name, no CH281;
 *        focus in Plural; CH282's second form once it differs, never its first
 *   RD9  the name box: one lookup-name of=concepts for a name that differs; CH283 for one other concept or more, never
 *        the concept renamed; "Open the concept {name}"; the button stays; no lookup for the concept's own name
 *   RD10 saving: CH32 on the button and every control disabled; one JSON POST of { concept, name, plural }; Enter in
 *        Name saves too
 *   RD11 updated: the form closes; the title and the controls read the new name at once, even when the re-read fails;
 *        a quiet re-read with no reading state; the tab in view reads again; the toast CH284 with "See the change" and
 *        Close named CH153; focus on "Rename barn cat"
 *   RD12 a new plural alone: CH284's second form; letterOutOfDate: CH285 after it
 *   RD13 unchanged: CH286 with Close alone and no tick
 *   RD14 bad-name: an empty Plural reads CH287 and an empty Name CH154's first form, with no call; a bad-name answer
 *        stands its line under the input it names, aria-invalid, the 2 px edge, first in aria-describedby, focus there
 *   RD15 name-keyed: CH288 under Name, in the same way
 *   RD16 key-in-use: the panel at the top of the form, CH289's title, its sentence naming the holder and the key in mono,
 *        or its third form with the key the typed name gives; no control in it; focus in Name; the typed names stay
 *   RD17 unknown-concept: CH290 and CH291 to the Concepts page; the inputs and the filled button disabled; focus on CH291
 *   RD18 the other refusals: protected-concept CH47; a 500 and a failed fetch CH52 with Try again sending the same
 *        inputs; any other CH43, CH54 and CH53 opening its code; a 401 goes to the gate; no operation's words
 *   RD19 the confirm card: a dry run of { concept, dryRun: true }; CH55 focused; CH56; the drawing's ten rows in CH292's
 *        words, a relationship's type in mono; CH58; CH59 filled; CH60; the control open
 *   RD20 Keep, Esc and the control again close the card, delete nothing, and focus returns to "Delete cat…"
 *   RD21 past 10 rows: the first 10 and CH57; a doubled role two rows, a missing one none; a node with no name by its key
 *        cut to 8 in mono, and no row a link
 *   RD22 blocked: the panel (explorer-failure explorer-change-failure, role alert, CH50) with one row a reason in
 *        ul.explorer-blocked-reasons; the first names linked; the Elements and Sets tabs' controls; no delete button;
 *        focus on the panel
 *   RD23 deleting: CH59 and CH60 disabled; one POST of { concept }; then the Concepts page (a new entry, state focus
 *        concepts-head), cat gone from the table, the toast CH297 with "See the change" and Close named CH153, focus on
 *        the Concepts card's head (tabIndex -1)
 *   RD24 letters that stay: CH298 after CH297
 *   RD25 already gone, from the delete or the press's dry run: the Concepts page and CH299 with Close alone, no tick
 *   RD26 the card's refusals under CH50's title: shared-part CH300, no-superset CH301, too-many-relationships CH302,
 *        protected-concept CH47, CH52 with Try again, CH54 with CH53; no call ever asks withLinks
 *   RD27 the files: ConceptHead.jsx, RenameConceptForm.jsx, ConceptBlocked.jsx, useDeleteConcept.js and
 *        useConfirmDelete.js, which useDeleteWord.js now calls; DeleteControl takes words; ChangeForm takes titleAs,
 *        titleClassName and submitDisabled; ChangeFailure takes action
 *   RD28 the looks: explorer.css holds the drawing's .rdc-ctls, .rdc-place.rdc-form and .rdc-reasons values for the three
 *        new classes, and its narrow rule (max-width: 1023px), with tokens alone and no motion
 *
 * EXPECTED at Test Design: RD1 to RD26 fail at the first thing story 11 adds that the page lacks: the page read with
 * no identity=true (RD1), or "Rename cat" or "Delete cat…" not in the title row; RD2 fails where a concept should
 * show "Delete …" and passes where it shows nothing. RD27 fails at the first missing file, RD28 at the first missing
 * rule. Depends on story 15 (Loom A12.6, not yet on staging): the words CH144 (the Plural label), CH149, CH153 and
 * CH154, read lazily so a test fails at the feature first; lookup-name's of=concepts; ChangeForm's className and
 * ChangeFailure's sentence; Toast's tick.
 *
 * Story firmware-safety-switch #3, the switch and firmware's controls in the Explorer
 * (engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md; ADR
 * firmware-safety-switch/0003; plan 3-explorer-switch-and-firmware-controls.test-plan.md, "Existing suites: new cases
 * and re-aims"), adds three cases on set, firmware's concept. open() takes o.safety: the stand-in for ExplorerPage then
 * wraps its outlet in FirmwareSafetyContext.Provider with the value { ...DEFAULT_SAFETY, ...o.safety }, loading
 * FirmwareSafetyContext.jsx only then, and resafe(p, next) gives the provider a new value, as its state changes, with
 * the page kept mounted. A case with no safety value runs as before: the default context, locked. The fake's dry run
 * carries `firmware` only where a case asks for it (withFirmware).
 *   RS1  with safety off, set's title row holds "Rename set" and "Delete set…", for the owner and an admin; with no
 *        safety value, neither
 *   RS2  with safety off, Delete set…'s card, on a dry run answering firmware: true, holds CH341's second form with the
 *        concept bold, after the list and before CH58; a dry run answering firmware: false holds no CH341
 *   RS3  set's page rendered locked, then with locked false and version 1: the two controls appear in place, and no
 *        second list-concepts read is sent
 *   RS4  set's rename form, opened with safety off and typed into, stays open with what was typed when safety comes
 *        back on (locked, version 2); the title row loses its controls, and nothing is sent (ADR § 4, "An open form is
 *        never closed by a change"; guide decision 54)
 *
 * EXPECTED NOW (pre-implementation): RS1 to RS3 fail at the missing FirmwareSafetyContext.jsx, which a case that passes
 * a safety value loads. RS1's first half, set with no safety value, holds now, as RD2 does. Every RD case passes, run
 * with no safety value. RS4, added after RS1 to RS3 were built, fails at the form: ConceptHead draws the rename form
 * only while the title row shows "Rename set", so the form closes as safety comes back on.
 *
 * Story 3's review round 1 (findings 1 and 8; ADR firmware-safety-switch/0003 § 5's table, "ChangeFailure,
 * propertyFailure": CH339) re-aims RD18's "any other" sample to not-own-concept, since a firmware lock now reads its
 * lock sentence, and adds three cases. A lock panel reads, in LockLine's root (.explorer-lock-line), the sentence, then
 * CH340 only for a change sent while the page read safety off, then CH330 as a button for the owner or CH331 as text for
 * an admin; with no CH54, no CH53 and no "Try again". recheck is a spy that counts its calls.
 *   RS5  set's rename refused firmware-concept: a save sent after safety came back on (the form kept, as RS4) reads,
 *        under CH43, CH339's second form, the concept bold, then CH330, with no CH340, and recheck is not called; a save
 *        sent while the page read safety off reads CH339, then CH340, then CH330 for the owner or CH331 for an admin,
 *        and recheck is called once
 *   RS6  the confirm card's dry run refused firmware-concept, in the card's place under CH50: cat's, sent while the
 *        page read safety on, CH339's second form then CH330, with no CH340 and no recheck; set's, sent with safety
 *        off, CH339, then CH340, then CH330 for the owner or CH331 for an admin, and recheck once
 *   RS7  set's confirm card, open with safety off, closes when safety comes back on and its control goes: once safety is
 *        off again no card stands, "Delete set…" reads closed, and no second dry run is sent
 *
 * EXPECTED NOW (review round 1, before its fixes): RS5 and RS6 fail at the panel, which reads CH54 with the code under
 * CH53 and no lock line; RS7 fails at the card, which comes back with its old dry run when safety goes off again. RD18
 * passes, re-aimed.
 *
 * Story 3's review round 2 (finding 15; ADR firmware-safety-switch/0003 Amendment 2, items 1, 2 and 4) adds two cases
 * whose recheck turns the switch: relock() counts its calls and, once the re-read's round trip is over (a timer), gives
 * the safety value locked with its version raised, as FirmwareSafetyProvider does when the switch came on elsewhere, so
 * the page follows. attachRefs now clears a ref whose element left the tree, as React does.
 *   RS8  set's confirm card, its dry run refused firmware-concept while the page read safety off: the re-read answers
 *        locked and "Delete set…" goes, and the card and its lock panel still stand under CH50: CH339's second form,
 *        CH340, then CH330 for the owner or CH331 for an admin. Esc closes it; focus goes to the title (tabIndex -1),
 *        the control stays gone, and nothing is sent
 *   RS9  set's delete, sent while the page read safety off, is out when safety comes on and "Delete set…" goes: the card
 *        stays; the delete's answer decides (Amendment 2, item 2): refused firmware-concept, the card shows the same lock
 *        panel; a 500, CH52 with Try again; either stays till Esc, which closes it with focus on the title, and nothing
 *        is sent
 *   RS10 (review round 6, finding 25) set's delete, out as safety comes on and still out when it goes off again,
 *        answers a 500 with "Delete set…" drawn; safety on closes the card, moving no focus (Amendment 2, items 3 and 5).
 *        Review round 8 (finding 29) adds a last step: once safety is off again and the control is back, no card
 *        stands: the card showing the 500 was closed, not hidden (item 3)
 *   RS11 (review round 9, finding 30) set's card, reading its dry run, closes when safety comes on, moving no focus;
 *        once safety is off again, and once the held dry run answers, no card stands and no second dry run has gone:
 *        closed, not hidden (item 3)
 *   RS12 (review round 10, finding 31) set's card closes with its control while its dry run is out; safety goes off
 *        again; a press runs a new dry run, whose answer the card lists, and the old one's answer, a lock refusal, is
 *        dropped (item 3: "a later press runs a new dry run")
 *   RS13 (review round 11, finding 33) set's card, closed by the reader while its dry run is out; safety on, then off
 *        again; a press runs a new dry run once that one answers, the card lists it, and the old answer, a lock
 *        refusal, is dropped (one rule for every press)
 *   RS14 (review round 11, finding 32) a press waiting for an old dry run sends nothing once the reader has left
 *        set's page: the toast a rename of cat shows on cat's page stays, and no second dry run for set goes
 *   RS15 (review round 12, finding 35) a press that waits for the dry run out takes the toast away as it is pressed;
 *        a toast shown while it waits (a stand-in, through the harness's hand on the toast) stays once its own dry run
 *        goes, and the card lists that dry run's answer
 *   RS16 (review round 12, finding 36) set's card opened three times while the first dry run is out: one new dry run
 *        once it answers, the last press's
 *
 * EXPECTED NOW (review round 2, before its fixes): RS8 fails at the panel, which goes with its control once the page
 * follows the re-read; RS9 fails at the card, which is hidden while its delete is out once its control goes, and closed
 * when its answer comes.
 * RS10 (review round 6) passes: it pins a path the shared hook already took, which no case covered. It fails with a
 * delete's answer kept whether or not the control is drawn when it comes. Its last step (review round 8) passes too: it
 * fails with a card showing a failure hidden, not closed, when its control goes.
 * RS11 (review round 9) passes: it fails with a card reading its dry run hidden, not closed, when its control goes.
 * EXPECTED NOW (review round 10, before its fix): RS12 fails: the press takes the old dry run's answer and sends none of
 * its own, so the card shows the old lock refusal with safety off.
 * EXPECTED NOW (review round 11, before its fix): RS13 fails: the press takes the old dry run's answer, so the card
 * shows the old lock refusal; RS14 fails: once the old dry run answers, the press sends its own for set from cat's page,
 * and starting it clears cat's toast.
 * EXPECTED NOW (review round 12, before its fix): RS15 fails: the waiting press leaves the toast until its dry run
 * goes, then takes away the one shown while it waited. RS16 passes and stands as a guard: it fails when a press that a
 * later one replaced still sends once the wait ends.
 *
 * Story firmware-safety-switch #4, the load-bearing confirm
 * (engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md; ADR firmware-safety-switch/0004
 * § 1a; plan 4-load-bearing-confirm-and-restore.test-plan.md, "Existing suites: new cases and re-aims"). The press's
 * dry run now sends acceptBreaking: true, and the delete sends it only after a dry run that named loadBearing. A case
 * gives a load-bearing answer as answers: { dry: withLoadBearing('concept') }: the fake's answer with firmware true and
 * loadBearing, whatever the call sends; what the page sends is the cases' to pin. A body is compared with its keys
 * sorted (canon). Re-aimed:
 *   RD19 its body check: one dry run of { concept, dryRun: true, acceptBreaking: true }
 *   RS2  its body check: one dry run of { concept: tk-set, dryRun: true, acceptBreaking: true }
 * It adds:
 *   RDL1 the press's dry run is { concept, dryRun: true, acceptBreaking: true }
 *   RDL2 set's card, its dry run naming loadBearing concept: under CH55 the block (.explorer-load-bearing), CH342's
 *        second form with the concept bold, then CH343's first sentence, each a p; then the list, CH341's second form
 *        and CH58; the one filled button CH344, then CH60; no red
 *   RDL3 CH344 sends { concept, acceptBreaking: true } and lands on the Concepts page; a concept with no loadBearing
 *        (firmware true) sends { concept } alone from CH59
 *
 * EXPECTED NOW (story 4, pre-implementation): RD19, RS2 and RDL1 fail on the dry run's body, which lacks acceptBreaking;
 * RDL2 at the missing block; RDL3 at the missing CH344 (its second half, { concept } alone from CH59, holds now).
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
const DRAWING = path.join(ROOT, 'product-team/guides/tapestry-explorer-wireframes-phase2/RenameDeleteConcept.dc.html');
const ADR = 'ADR tapestry-explorer-change/0011';
// Story firmware-safety-switch #3: the safety context, loaded only by a case that passes a safety value.
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const SAFETY_ADR = 'ADR firmware-safety-switch/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const OWNER_KEY = 'aa'.repeat(32);
const OTHER = '9a'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
const nodePath = (k) => `/explorer/node/${k}`;
const CAT = conceptPath('tk-cat');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
/** A body as JSON with its keys sorted (story firmware-safety-switch #4), so a check of what a page sends pins its keys
 *  and values, not the order the page builds it in. */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));

// The operation's own words: no page may show them (design guide, "A refusal").
const SECRET = 'cat per design D45: run graph delete-concept --with-links';

// ── the words file, read at run time, each id when a test first needs it ─────────────────────────────────────────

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
const STORY_15 = ['CH144', 'CH149', 'CH153', 'CH154'];
/** The quoted strings of a row's words column ("Exact text", or "Words" for the W ids). */
function words(id) {
  const r = wordsFile().get(id);
  assert(r, `the words file has no row with the id ${id}${STORY_15.includes(id) ? ' (story 15, make a concept, brings it: merge staging once story 15 is on it, as ADR 0011\'s Implementation notes ask)' : ''}`);
  const cell = r.cells['Exact text'] !== undefined ? r.cells['Exact text'] : r.cells.Words;
  const q = (String(cell).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string`);
  return q;
}
const one = (id) => words(id)[0];
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), String(template));
const plain = (s) => String(s).split('**').join('');
const boldParts = (s) => String(s).split('**').filter((_, i) => i % 2 === 1);
const clean = (s) => String(s || '').trim().replace(/\s+/g, ' ');
const NAME = () => words('X127')[0];
const PLURAL = () => one('CH144');

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const nodeOf = (k, name, o = {}) => ({ tapestryKey: k, name, address: `39999:${o.author || AUTHOR}:${k}`, author: o.author || AUTHOR, own: o.own !== false });
const part = (role, key, name) => ({ role, tapestryKey: key, name, address: `39999:${AUTHOR}:${key}`, author: AUTHOR, own: true, hasLetter: false });
const relOf = (type, direction, from, to, node, tag = null) => ({ type, direction, from, to, node, properties: {}, tag });
const UNNAMED = '0a1b2c3d-0000-4000-8000-000000000001';

/** cat's parts, as the drawing's confirm card lists them. */
function catParts(plural = 'cats') {
  return [
    part('conceptHeader', 'tk-cat', 'cat'),
    part('superset', 'tk-cat-superset', `superset for the concept of ${plural}`),
    part('jsonSchema', 'tk-cat-schema', `JSON schema for the concept of ${plural}`),
    part('primaryProperty', 'tk-cat-pp', `primary property for the concept of ${plural}`),
    part('properties', 'tk-cat-props', `the set of properties for the concept of ${plural}`),
    part('propertyTreeGraph', 'tk-cat-ptg', `property tree graph for the concept of ${plural}`),
    part('conceptGraph', 'tk-cat-cg', `concept graph for the concept of ${plural}`),
    part('coreNodesGraph', 'tk-cat-cng', `core nodes graph for the concept of ${plural}`),
    part('property', 'tk-colour', 'colour'),
  ];
}
const WORD_LINK = relOf('IS_A_SUPERSET_OF', 'in', 'tk-word-superset', 'tk-cat-superset', nodeOf('tk-word-superset', 'superset for the concept of words'));

function makeGraph() {
  const concepts = new Map();
  const add = (key, singular, plural, o = {}) => {
    const c = {
      key, names: { singular, plural }, description: o.description === undefined ? `A ${singular}.` : o.description,
      author: o.author === undefined ? AUTHOR : o.author, hasSuperset: o.hasSuperset !== false,
      authorAs: o.authorAs || 'assistant', firmware: !!o.firmware, nameKeyed: !!o.nameKeyed,
      okey: o.okey || singular.replace(/\s+(\w)/g, (_, ch) => ch.toUpperCase()), slug: o.slug || singular.replace(/\s+/g, '-'),
      keyFollowsName: !!o.keyFollowsName, slugFollowsName: !!o.slugFollowsName,
      letter: false, letters: [], parts: o.parts || null, relationships: o.relationships || [], tags: o.tags || 0,
      elements: o.elements || [],
    };
    concepts.set(key, c);
    return c;
  };
  add('tk-cat', 'cat', 'cats', { okey: 'cat', slug: 'feline', parts: catParts(), relationships: [WORD_LINK], tags: 31, elements: [nodeOf('tk-tom', 'Tom'), nodeOf('tk-felix', 'Felix')] });
  add('tk-puppy', 'puppy', 'puppies', { slugFollowsName: true });
  add('tk-kitten', 'kitten', 'kittens', { keyFollowsName: true, slugFollowsName: true });
  add('tk-pet', 'pet', 'pets');
  add('tk-kennel', 'kennel', 'kennels', { okey: 'dogHouse', slug: 'dog-house' });
  add('tk-bowl', 'bowl', 'bowls', { authorAs: 'owner', author: OWNER_KEY });
  add('tk-leash', 'leash', 'leashes', { authorAs: 'none', author: null });
  add('tk-set', 'set', 'sets', { firmware: true });
  add('tk-relay', 'nostr relay', 'nostr relays', { authorAs: 'another', author: OTHER });
  add('tk-goal-set', 'goal set', 'goal sets', { nameKeyed: true });
  add('tk-bare', 'bare', 'bares', { hasSuperset: false });
  const match = (c, o = {}) => ({
    tapestryKey: c.key, name: c.names.singular, address: `39998:${c.author || AUTHOR}:${c.slug}`, author: c.author || AUTHOR, own: o.own !== false,
    kind: 'word', concepts: [], inConcept: null, names: c.names, firmware: c.firmware,
  });
  const other = { key: 'tk-pet-2', names: { singular: 'pet', plural: 'pets' }, slug: 'pet', author: OTHER, firmware: false };
  const kennel2 = { key: 'tk-kennel-2', names: { singular: 'kennel', plural: 'kennels' }, slug: 'kennel', author: OTHER, firmware: false };
  const lookups = {
    // one other concept of the name (the drawing's state 3: pet)
    pet: { total: 1, matches: [match(concepts.get('tk-pet'))], repeat: match(concepts.get('tk-pet')) },
    // two others, and cat itself among the matches, by its plural: cat is never a row
    kennel: { total: 3, matches: [match(concepts.get('tk-kennel')), match(kennel2, { own: false }), match(concepts.get('tk-cat'))], repeat: null },
    pets: { total: 2, matches: [match(concepts.get('tk-pet')), match(other, { own: false })], repeat: null },
  };
  return { concepts, lookups, changes: 0 };
}

const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph update-concept failed: ${SECRET}`, code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in as the owner or an admin to do this.', code: 'sign-in-required' } };
const THROW = { __throw: 'Failed to fetch' };
const PLACED = { reading: 'reaches-word', chain: [{ tapestryKey: 'tk-word', name: 'word' }] };

function rowOf(c, identity) {
  const row = {
    tapestryKey: c.key, name: c.names.singular, address: `39998:${c.author || AUTHOR}:${c.slug}`, author: c.author, own: c.authorAs === 'assistant' && !c.firmware,
    description: c.description, names: { ...c.names }, hasSuperset: c.hasSuperset,
  };
  if (identity) Object.assign(row, { authorAs: c.authorAs, firmware: c.firmware, nameKeyed: c.nameKeyed, key: c.okey, slug: c.slug, keyFollowsName: c.keyFollowsName, slugFollowsName: c.slugFollowsName });
  return row;
}
const counted = (c) => ({ sets: 1, properties: 1, elements: c.elements.length, leftOut: 0 });
const change = (G, op) => { G.changes += 1; return { id: `tk-change-${G.changes}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: op, changes: [] }; };
const answerConcept = (c) => ({ conceptHeader: c.key, nodes: { conceptHeader: c.key }, address: `39998:${AUTHOR}:${c.slug}`, names: { ...c.names }, slug: c.slug, key: c.okey, description: c.description, hasLetter: c.letter });

/** update-concept as the operation answers: names cleaned and lowercased; updated, or unchanged when both are held. */
function updateAnswer(G, call) {
  const b = call.body || {};
  const c = G.concepts.get(b.concept);
  if (!c) return refused(404, 'unknown-concept', { input: 'concept' });
  const name = typeof b.name === 'string' ? clean(b.name).toLowerCase() : c.names.singular;
  const plural = typeof b.plural === 'string' ? clean(b.plural).toLowerCase() : c.names.plural;
  const changed = [];
  if (name !== c.names.singular) changed.push('name');
  if (plural !== c.names.plural) changed.push('plural');
  if (!changed.length) return ok({ outcome: 'unchanged', concept: answerConcept(c), changed: [], letterOutOfDate: false, change: null });
  c.names = { singular: name, plural };
  return ok({ outcome: 'updated', concept: answerConcept(c), changed, letterOutOfDate: c.letter, change: change(G, 'graph update-concept') });
}
/** delete-concept as the operation answers: with dryRun would-delete; without it deleted, and the fake drops the concept. */
function deleteAnswer(G, call) {
  const b = call.body || {};
  const c = G.concepts.get(b.concept);
  if (!c) return refused(404, 'unknown-concept', { input: 'concept' });
  const nodes = c.parts || [part('conceptHeader', c.key, c.names.singular), part('superset', `${c.key}-superset`, `superset for the concept of ${c.names.plural}`)];
  const base = {
    concept: { conceptHeader: c.key, name: c.names.singular, slug: c.slug, key: c.okey, address: `39998:${AUTHOR}:${c.slug}` },
    nodes, missing: [], doubled: [], relationships: c.relationships, counts: { nodes: nodes.length, tags: c.tags, relationships: c.relationships.length + 9 },
    reasons: [], letters: c.letters, caches: [], deletion: null, note: SECRET,
  };
  if (b.dryRun === true) return ok({ outcome: 'would-delete', ...base, change: null });
  G.concepts.delete(c.key);
  return ok({ outcome: 'deleted', ...base, change: change(G, 'graph delete-concept') });
}
/**
 * delete-concept's answer with the fact firmware-safety-switch #3 adds to it (ADR firmware-safety-switch/0003 § 6,
 * "CH341"): `firmware`, whether the concept is one of firmware's own, on a dry run too. A case passes it as
 * answers: { dry: withFirmware(true) }; the fake's own answer leaves it out, as today's operation does.
 */
const withFirmware = (firmware) => () => (G, call) => {
  const a = deleteAnswer(G, call);
  return a.body && a.body.success ? { ...a, body: { ...a.body, data: { ...a.body.data, firmware } } } : a;
};
/**
 * Story firmware-safety-switch #4 (ADR firmware-safety-switch/0004 § 1a): delete-concept's answer for a load-bearing
 * delete with safety off, as it gives it once the call accepts: firmware true and loadBearing naming the case, on the
 * dry run and on the delete. A case passes it as answers: { dry: withLoadBearing('concept') }; the fake gives it
 * whatever the call sends, and the case pins what the page sends.
 */
const withLoadBearing = (lb) => () => (G, call) => {
  const a = deleteAnswer(G, call);
  return a.body && a.body.success ? { ...a, body: { ...a.body, data: { ...a.body.data, firmware: true, loadBearing: lb } } } : a;
};
const goneAnswer = (G) => ok({
  outcome: 'already-gone', concept: { conceptHeader: 'tk-cat', name: 'cat', slug: 'feline', key: 'cat', address: `39998:${AUTHOR}:feline` },
  nodes: [], missing: [], doubled: [], relationships: [], counts: { nodes: 0, tags: 0, relationships: 0 }, reasons: [], letters: [], caches: [], deletion: { id: 'tk-change-0' }, note: SECRET, change: null,
});
const blockedAnswer = (reasons) => ok({
  outcome: 'blocked', concept: { conceptHeader: 'tk-cat', name: 'cat', slug: 'feline', key: 'cat', address: `39998:${AUTHOR}:feline` },
  nodes: catParts(), missing: [], doubled: [], relationships: [], counts: { nodes: 9, tags: 31, relationships: 9 }, reasons, letters: [], caches: [], deletion: null, note: SECRET, change: null,
});
const reasonOf = (code, kind, count, names) => ({ code, kind, count, nodes: names.map((n, i) => nodeOf(`tk-${kind}-${i}`, n)), message: SECRET, clearedByWithLinks: kind === 'links' });

function lookupAnswer(G, call) {
  const name = clean(call.query.get('name'));
  if (!/[a-z0-9]/i.test(name)) return refused(400, 'bad-name', { input: 'name' });
  const f = G.lookups[name.toLowerCase()] || { total: 0, matches: [], repeat: null };
  return ok({ pov: POV, name, concept: null, wordKey: 'tk-word', total: f.total, matches: f.matches, repeat: f.repeat, cursor: null });
}

function defaultAnswer(G, call) {
  const q = call.query;
  const c = G.concepts.get(q.get('concept'));
  const identity = q.get('identity') === 'true';
  const list = (concepts, extra = {}) => ok({ pov: POV, kept: concepts.length, leftOut: 0, counted: !!extra.counted, concepts, cursor: null, ...extra });
  const rows = [...G.concepts.values()];
  switch (call.kind) {
    case 'page': return c ? list([rowOf(c, identity)]) : refused(404, 'unknown-node', { input: 'concept' });
    case 'page-counts': return c ? list([{ ...rowOf(c, identity), counts: counted(c) }], { counted: true }) : refused(404, 'unknown-node');
    case 'page-placement': return c ? list([{ ...rowOf(c, identity), placement: PLACED }], { word: 'tk-word' }) : refused(404, 'unknown-node');
    case 'names': return list(rows.map((x) => rowOf(x, identity)));
    case 'counts': return list(rows.map((x) => ({ ...rowOf(x, identity), counts: counted(x) })), { counted: true });
    case 'placement': return list(rows.map((x) => ({ ...rowOf(x, identity), placement: PLACED })), { word: 'tk-word' });
    case 'tapestries': return ok({ lists: q.get('lists'), pov: POV, kept: 0, leftOut: 0, unread: 0, tapestries: [], cursor: null });
    case 'elements': return c ? ok({ concept: c.key, set: null, direct: false, pov: POV, kept: c.elements.length, leftOut: 0, elements: c.elements.map((e) => ({ ...e, sets: [] })), cursor: null }) : refused(404, 'unknown-node');
    case 'marks': return ok({ concept: q.get('concept'), pov: POV, schemas: [], elements: [] });
    case 'core': return c ? ok({ concept: c.key, pov: POV, total: (c.parts || []).length, missing: [], coreNodes: (c.parts || []).filter((x) => x.role !== 'property').map((x) => ({ ...x, labels: ['ListHeader'] })), cursor: null }) : refused(404, 'unknown-node');
    case 'sets': return c ? ok({ concept: c.key, pov: POV, total: 0, sets: [], cursor: null }) : refused(404, 'unknown-node');
    case 'properties': return c ? ok({ concept: c.key, pov: POV, total: 0, properties: [], schemaFields: { read: true, withNoNode: [] }, cursor: null }) : refused(404, 'unknown-node');
    case 'relationships': return c ? ok({ concept: c.key, pov: POV, total: 0, leftOut: 0, relationships: [], cursor: null }) : refused(404, 'unknown-node');
    case 'resolve': return ok({ ref: q.get('ref'), readings: ['tapestryKey'], kind: null, pov: POV, ambiguous: false, kept: 0, leftOut: 0, candidates: [], cursor: null });
    case 'lookup': return lookupAnswer(G, call);
    case 'update': return updateAnswer(G, call);
    case 'dry': case 'delete': return deleteAnswer(G, call);
    default: return R500;
  }
}

function kindOf(op, q, method, body) {
  if (op === 'update-concept' && method === 'POST') return 'update';
  if (op === 'delete-concept' && method === 'POST') return body && body.dryRun === true ? 'dry' : 'delete';
  if (method !== 'GET') return null;
  if (op === 'list-concepts') {
    if (q.get('concept')) return q.get('counts') === 'true' ? 'page-counts' : q.get('placement') === 'true' ? 'page-placement' : 'page';
    return q.get('placement') === 'true' ? 'placement' : q.get('counts') === 'true' ? 'counts' : 'names';
  }
  return {
    'lookup-name': 'lookup', 'list-tapestries': 'tapestries', 'list-elements': 'elements', 'check-elements': 'marks',
    'list-core-nodes': 'core', 'list-sets': 'sets', 'list-properties': 'properties', 'list-concept-relationships': 'relationships', resolve: 'resolve',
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
    const kind = op && kindOf(op, u.searchParams, method, body);
    if (!kind) { unknown.push(`${method} ${raw}`); throw new TypeError(`the test's fetch serves no address ${method} ${raw}`); }
    const call = { url: raw, op, kind, query: u.searchParams, method, type: type || null, body, index: calls.length };
    calls.push(call);
    let a = routes[kind] ? routes[kind](call) : null;
    if (a && a.__hold) a = await a.promise;
    if (a === null || a === undefined) a = defaultAnswer(G, call);
    if (typeof a === 'function') a = a(G, call);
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


// ── reading the tree (story 7's, with story 5's: an element with the hidden attribute is unseen) ───────────────────

const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true'
  || x.props.hidden === true || x.props.hidden === '' || x.props.hidden === 'hidden');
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
const isNode = (x) => !!x && typeof x === 'object' && !!x.props;
const isButton = (x) => x.type === 'button' || x.props.role === 'button';
const isLink = (x) => x.type === 'a' || x.props.href !== undefined;
const isField = (x) => ['input', 'textarea', 'select'].includes(x.type);
const buttonsIn = (scope) => visibleAll(scope, isButton);
const linksIn = (scope) => visibleAll(scope, isLink);
const bolds = (scope) => visibleAll(scope, (x) => x.type === 'strong' || x.type === 'b').map((x) => flat(vtext(x)));
const nameOf = (x) => (typeof x.props['aria-label'] === 'string' && x.props['aria-label'].trim() ? x.props['aria-label'].trim() : flat(vtext(x)));
function hasText(scope, s) { return visibleAll(scope, (x) => flat(vtext(x)) === s).length > 0; }
const contains = (a, b) => all(a, (x) => x === b).length > 0;
const buttonNamed = (scope, s) => (scope ? buttonsIn(scope).find((b) => nameOf(b) === s) : undefined);
const linkNamed = (scope, s) => (scope ? linksIn(scope).find((a) => flat(vtext(a)) === s) : undefined);
const controlNamed = (scope, s) => buttonNamed(scope, s) || linkNamed(scope, s);
function pathTo(node, target, acc = []) {
  if (node === target) return [...acc, node];
  for (const c of node.children || []) {
    if (c && typeof c === 'object') { const found = pathTo(c, target, [...acc, node]); if (found) return found; }
  }
  return null;
}
const hasClass = (x, name) => !!x && !!x.props && new RegExp(`(^|\\s)${name}(\\s|$)`).test(String(x.props.className || ''));
const cardsIn = (scope) => all(scope, (x) => isNode(x) && x.props['data-ds'] === 'Card');
const order = (tree, x) => all(tree, () => true).indexOf(x);
const before = (tree, a, b) => order(tree, a) < order(tree, b);
const monoTexts = (scope) => visibleAll(scope, (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono')).map((x) => flat(vtext(x)));
const toastOf = (tree) => visibleAll(tree, (x) => x.props.role === 'status' && /Saved\.|Nothing changed\./.test(flat(vtext(x))))[0] || null;
const toastSentence = (t) => (t ? flat(vtext(visibleAll(t, (x) => x.type === 'p')[0] || { props: {}, children: [] })) : null);
const alertOf = (scope) => (scope ? visibleAll(scope, (x) => x.props.role === 'alert')[0] || null : null);
const lastFocus = (p) => p.focused[p.focused.length - 1] || null;
const isOff = (b) => !!b && (b.props.disabled === true || String(b.props['aria-disabled']) === 'true');
const rowsOf = (scope) => visibleAll(scope, (x) => x.type === 'li').map((li) => flat(vtext(li)));
const focusedOn = (p, pred) => { const f = lastFocus(p); return !!f && pred(f); };
const secretShown = (tree) => flat(vtext(tree)).includes(SECRET) || /delete-concept|update-concept|with-links/.test(flat(vtext(tree)));
/** The control a label names: a label whose text is `label`, or `label` and CH16, by htmlFor, around it, or aria-labelledby. */
function fieldNamed(scope, label) {
  if (!scope) return null;
  const want = [label, `${label} ${one('CH16')}`];
  for (const c of visibleAll(scope, isField)) {
    const id = c.props.id;
    const byFor = id ? visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0] : null;
    const around = visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0];
    const by = c.props['aria-labelledby'];
    const named = by ? visibleAll(scope, (x) => String(by).split(/\s+/).includes(x.props.id))[0] : null;
    for (const l of [byFor, around, named]) if (l && want.includes(flat(vtext(l, (x) => isField(x))))) return c;
  }
  return null;
}
function labelOf(scope, c) {
  const id = c.props.id;
  const l = (id && visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0])
    || visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0];
  return l ? flat(vtext(l, (x) => isField(x))) : null;
}
/** The elements an element's aria-describedby names, in its order. */
function describedBy(tree, el) {
  const ids = String((el && el.props['aria-describedby']) || '').split(/\s+/).filter(Boolean);
  return ids.map((id) => all(tree, (x) => isNode(x) && x.props.id === id)[0]).filter(Boolean);
}
/** The panel in a place, with its title: ChangeFailure's `.explorer-failure-title`, or a heading. */
function panelOf(scope) {
  const a = alertOf(scope);
  if (!a) return null;
  const h = visibleAll(a, (x) => hasClass(x, 'explorer-failure-title') || /^h[1-6]$/.test(x.type))[0] || null;
  return { alert: a, title: h ? flat(vtext(h)) : null, words: flat(vtext(a)) };
}
/** Try again inside an alert. */
const retryIn = (a) => (a ? buttonNamed(a, words('X33')[0]) : null);

// ── driving the page ─────────────────────────────────────────────────────────────────────────────────────────────

async function press(p, n, what) {
  assert(n, `${what}: not on the page`);
  assert(typeof n.props.onClick === 'function', `${what} has no onClick`);
  const e = { defaultPrevented: false, button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, target: {}, currentTarget: {}, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} };
  try { await n.props.onClick(e); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the input takes typing (onChange)');
  const target = { value };
  try { await input.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function key(p, node, k, what) {
  assert(node, `${what}: not on the page`);
  const target = { value: node.props.value };
  let stopped = false;
  const e = { key: k, code: k, keyCode: k === 'Enter' ? 13 : 27, target, currentTarget: target, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { stopped = true; } };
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
/** useNameLookup's pause (300 ms) and a margin. */
const PAUSE_MS = 380;
async function pause(p, ms = PAUSE_MS) { await new Promise((r) => setTimeout(r, ms)); await calm(p); return p.env.tree; }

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
 * Mount the Explorer's routes at o.at (cat's page by default) as o.role (owner by default). o.answers replaces a read's
 * or a write's answers by kind: an answer, a queue, a function of (G, call), hold(), or null for the fake's own.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist');
  const p = { status: [], router: makeRouter(o.at || CAT), handlerErrors: [], focused: [] };
  p.G = o.graph || makeGraph();
  if (o.mutate) o.mutate(p.G);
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
    const h = p.env.h;
    const { Outlet } = ref.routerModule;
    const context = { onReadStatus: (s) => { p.status.push(s); }, role: o.role === undefined ? 'owner' : o.role };
    // firmware-safety-switch #3: o.safety wraps the outlet in ExplorerPage's safety context; with none, nothing loads.
    const safety = o.safety === undefined ? null : loadSafety(p.env);
    // The stand-in for ExplorerPage: it passes the role and holds the toast.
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
    await calm(p);
    return p;
  } catch (err) {
    p.restore();
    throw err;
  }
}
/** FirmwareSafetyContext.jsx's context and default, for a case that passes a safety value (plan, "Names this plan fixes"). */
function loadSafety(env) {
  assert(fs.existsSync(SAFETY_CONTEXT), `ui/src/pages/explorer/FirmwareSafetyContext.jsx does not exist yet, so the stand-in for ExplorerPage cannot hold a safety value (${SAFETY_ADR} § 1)`);
  let mod;
  try { mod = env.load(SAFETY_CONTEXT); } catch (err) { throw new Error(`ui/src/pages/explorer/FirmwareSafetyContext.jsx did not load in the render harness, so the stand-in for ExplorerPage cannot hold a safety value (${SAFETY_ADR} § 1): ${firstLine(err.message)}`); }
  const Context = mod && mod.FirmwareSafetyContext;
  const DEFAULT_SAFETY = mod && mod.DEFAULT_SAFETY;
  assert(Context && Context.Provider, `FirmwareSafetyContext.jsx exports FirmwareSafetyContext, the React context pages read (${SAFETY_ADR} § 1); got ${show(mod && Object.keys(mod))}`);
  assert(DEFAULT_SAFETY && typeof DEFAULT_SAFETY === 'object', `FirmwareSafetyContext.jsx exports DEFAULT_SAFETY, the value with no provider (${SAFETY_ADR} § 1); got ${show(mod && Object.keys(mod))}`);
  return { Context, DEFAULT_SAFETY };
}
/** Give the safety context a new value, { ...DEFAULT_SAFETY, ...next }, as the provider's state changes, and let the page
 *  draw again. The renderer keeps every hook by its place, so the page stays mounted, as under ExplorerPage. */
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
    await new Promise((r) => setTimeout(r, PAUSE_MS));
    await calm(p);
    p.restore();
  }
}

// ── the head, the form and the card ──────────────────────────────────────────────────────────────────────────────

const calls = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const writes = (p) => p.f.calls.filter((c) => c.method !== 'GET');
const titleRow = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-title-row'))[0] || null;
const controlsBox = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-title-controls'))[0] || null;
const renameControl = (tree, c = 'cat') => buttonNamed(titleRow(tree), fill(one('CH12'), { concept: c }));
const deleteControl = (tree, c = 'cat') => buttonNamed(titleRow(tree), fill(one('CH13'), { concept: c }));
const headControls = (tree) => (titleRow(tree) ? buttonsIn(titleRow(tree)).map(nameOf).filter((n) => /^(Rename |Delete .*…$)/.test(n)) : []);
const formOf = (tree) => visibleAll(tree, (x) => x.type === 'form')[0] || null;
const renameForm = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-rename-form'))[0] || formOf(tree);
const confirmCard = (tree) => cardsIn(tree).find((c) => hasClass(c, 'explorer-confirm-card')) || null;
const nameInput = (p) => fieldNamed(renameForm(p.env.tree), NAME());
const pluralInput = (p) => fieldNamed(renameForm(p.env.tree), PLURAL());
const submitOf = (p) => { const f = renameForm(p.env.tree); return f ? buttonsIn(f).find((b) => b.props['data-ds'] === 'Button' && b.props['data-variant'] === 'primary') || null : null; };
const cancelOf = (p) => buttonNamed(renameForm(p.env.tree), one('CH27'));
const lineUnder = (tree, input) => describedBy(tree, input).map((x) => flat(vtext(x)));

async function openRename(p, c = 'cat', what = 'RD') {
  const b = renameControl(p.env.tree, c);
  assert(b, `${what}: the title row holds "${fill(one('CH12'), { concept: c })}" (CH12; ${ADR} Decisions 2 and 3); the title row reads ${show(titleRow(p.env.tree) && flat(vtext(titleRow(p.env.tree))))}`);
  await press(p, b, `"${fill(one('CH12'), { concept: c })}"`);
  const form = renameForm(p.env.tree);
  assert(form, `${what}: pressing "${fill(one('CH12'), { concept: c })}" opens the rename form in place (${ADR} Decision 4)`);
  return form;
}
async function openCard(p, c = 'cat', what = 'RD') {
  const b = deleteControl(p.env.tree, c);
  assert(b, `${what}: the title row holds "${fill(one('CH13'), { concept: c })}" (CH13; ${ADR} Decisions 2, 3 and 8); the title row reads ${show(titleRow(p.env.tree) && flat(vtext(titleRow(p.env.tree))))}`);
  await press(p, b, `"${fill(one('CH13'), { concept: c })}"`);
  return confirmCard(p.env.tree);
}
async function confirm(p, c = 'cat', what = 'RD') {
  const card = confirmCard(p.env.tree);
  const b = card && buttonNamed(card, fill(one('CH59'), { name: c }));
  assert(b, `${what}: the confirm card holds "${fill(one('CH59'), { name: c })}" (CH59)`);
  await press(p, b, `"${fill(one('CH59'), { name: c })}"`);
  return p.env.tree;
}
async function rename(p, name, plural, what = 'RD') {
  await openRename(p, 'cat', what);
  if (name !== undefined) await type(p, nameInput(p), name);
  if (plural !== undefined) await type(p, pluralInput(p), plural);
  await pause(p);
  const b = submitOf(p);
  assert(b, `${what}: the rename form has its filled button`);
  await press(p, b, 'the rename button');
  return p.env.tree;
}

// ── RD1 and RD2: who sees which control ─────────────────────────────────────────────────────────────────────────

test('RD1: the page asks list-concepts with identity; the owner and an admin see "Rename cat" then "Delete cat…" at the title row\'s end', async () => {
  for (const role of ['owner', 'admin']) {
    await withPage({ role }, async (p) => {
      const wrong = [];
      const reads = calls(p, 'page');
      if (!reads.length || reads[0].query.get('identity') !== 'true') wrong.push(`the page read asks identity=true (${ADR} Decision 1: "The page always asks identity: true"); it asked ${show(reads.map((c) => c.url))}`);
      const row = titleRow(p.env.tree);
      if (!row) wrong.push('the concept\'s head has a div.explorer-title-row');
      else {
        const kids = (row.children || []).filter(isNode);
        if (!kids[0] || kids[0].type !== 'h1' || flat(vtext(kids[0])) !== 'cat') wrong.push('the title row holds the h1 first');
        const box = controlsBox(p.env.tree);
        if (!box || kids[kids.length - 1] !== box) wrong.push('then div.explorer-title-controls, at its end');
        const rn = renameControl(p.env.tree);
        const dl = deleteControl(p.env.tree);
        if (!rn || !dl) wrong.push(`the controls "${fill(one('CH12'), { concept: 'cat' })}" (CH12) and "${fill(one('CH13'), { concept: 'cat' })}" (CH13); got ${show(headControls(p.env.tree))}`);
        else {
          if (!box || !contains(box, rn) || !contains(box, dl) || !before(p.env.tree, rn, dl)) wrong.push('Rename first, then Delete, both in the controls\' box');
          for (const c of [rn, dl]) {
            if (!hasClass(c, 'explorer-text-control') || !hasClass(c, 'body-small')) wrong.push(`${nameOf(c)} is a text control in body-small`);
            if (String(c.props['aria-expanded']) !== 'false') wrong.push(`${nameOf(c)} reads closed (aria-expanded false); got ${show(c.props['aria-expanded'])}`);
          }
        }
      }
      if (writes(p).length) wrong.push(`no write and no dry run as the page opens: the controls stand from the page read's facts (${ADR} Decision 2, "before any press"); got ${show(writes(p).map((c) => c.op))}`);
      assert(wrong.length === 0, `RD1 as ${role} (${ADR} Decisions 1 to 3): ${wrong.join('; ')}`);
    });
  }
});

test('RD2: the owner\'s key and no author show Delete alone; firmware, another author, name-keyed, no superset and a reader who may not write show neither', async () => {
  const cases = [
    ['the owner\'s own key', { at: conceptPath('tk-bowl') }, 'bowl', [false, true]],
    ['no author on record', { at: conceptPath('tk-leash') }, 'leash', [false, true]],
    ['firmware\'s concept', { at: conceptPath('tk-set') }, 'set', [false, false]],
    ['another author\'s', { at: conceptPath('tk-relay') }, 'nostr relay', [false, false]],
    ['a concept the server finds by its name', { at: conceptPath('tk-goal-set') }, 'goal set', [false, false]],
    ['a header with no superset', { at: conceptPath('tk-bare') }, 'bare', [false, false]],
    ['a signed-in reader who may not write', { role: 'signed-in' }, 'cat', [false, false]],
    ['a reader with no role', { role: null }, 'cat', [false, false]],
  ];
  const wrong = [];
  for (const [what, o, c, [rn, dl]] of cases) {
    await withPage(o, async (p) => {
      if (!visibleAll(p.env.tree, (x) => x.type === 'h1' && flat(vtext(x)) === c).length) { wrong.push(`${what}: the page shows ${c}'s head`); return; }
      const got = headControls(p.env.tree);
      const want = [...(rn ? [fill(one('CH12'), { concept: c })] : []), ...(dl ? [fill(one('CH13'), { concept: c })] : [])];
      if (show(got) !== show(want)) wrong.push(`${what}: ${want.length ? show(want) : 'no control'}; got ${show(got)}`);
      if (writes(p).length) wrong.push(`${what}: no write as the page opens`);
    });
  }
  assert(wrong.length === 0, `RD2 (${ADR} Decision 2's table): ${wrong.join('; ')}`);
});

// ── RD3 to RD9: the rename form ──────────────────────────────────────────────────────────────────────────────────

test('RD3: the rename form opens in place with CH280, Name and Plural filled, CH281 under Plural, the disabled CH282 and Cancel, focus in Name', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const form = await openRename(p, 'cat', 'RD3');
    if (!hasClass(form, 'explorer-rename-form')) wrong.push('the form carries explorer-rename-form, the drawing\'s .rdc-place.rdc-form');
    const title = visibleAll(form, (x) => /^h[1-6]$/.test(x.type))[0];
    const t = fill(one('CH280'), { concept: 'cat' });
    if (!title || flat(vtext(title)) !== t || title.type !== 'h2' || !hasClass(title, 'h4')) wrong.push(`its title "${t}" (CH280) is an h2 in h4 (the drawing's #rdc-form-t); got ${show(title && [title.type, title.props.className, flat(vtext(title))])}`);
    const n = nameInput(p);
    const pl = pluralInput(p);
    if (!n || n.props.value !== 'cat') wrong.push(`Name (X127, with CH16) is filled with cat; got ${show(n && n.props.value)}`);
    else if (labelOf(form, n) !== `${NAME()} ${one('CH16')}`) wrong.push(`Name is marked required (CH16); its label reads ${show(labelOf(form, n))}`);
    if (!pl || pl.props.value !== 'cats') wrong.push(`Plural (CH144, with CH16) is filled with cats; got ${show(pl && pl.props.value)}`);
    const line = plain(fill(words('CH281')[0], { slug: 'feline', key: 'cat', concept: 'cat' }));
    if (pl) {
      const under = lineUnder(p.env.tree, pl);
      if (!under.includes(line)) wrong.push(`Plural names CH281's first form by its aria-describedby: ${show(line)}; it names ${show(under)}`);
      const lineNode = describedBy(p.env.tree, pl).find((x) => flat(vtext(x)) === line);
      if (lineNode && !(monoTexts(lineNode).includes('feline') && monoTexts(lineNode).includes('cat'))) wrong.push(`the slug feline and the key cat stand in mono; got ${show(monoTexts(lineNode))}`);
      if (lineNode && !before(p.env.tree, pl, lineNode)) wrong.push('the line stands under Plural');
    }
    const b = submitOf(p);
    if (!b || nameOf(b) !== fill(words('CH282')[2], { concept: 'cat' }) || !isOff(b)) wrong.push(`the filled button reads "${fill(words('CH282')[2], { concept: 'cat' })}" (CH282's third form), disabled while nothing differs; got ${show(b && [nameOf(b), isOff(b)])}`);
    const cancel = cancelOf(p);
    if (!cancel || isOff(cancel)) wrong.push(`"${one('CH27')}" (CH27) stands, enabled`);
    else if (b && !before(p.env.tree, b, cancel)) wrong.push('the filled button, then Cancel');
    if (!n || !focusedOn(p, (f) => f.type === 'input' && f.props.value === 'cat' && f.props.id === n.props.id)) wrong.push('focus goes to Name');
    const rn = renameControl(p.env.tree);
    if (!rn || String(rn.props['aria-expanded']) !== 'true' || !hasClass(rn, 'explorer-control-open')) wrong.push('"Rename cat" reads open (aria-expanded true, explorer-control-open)');
    const head = visibleAll(p.env.tree, (x) => hasClass(x, 'explorer-head'))[0];
    const tabs = visibleAll(p.env.tree, (x) => x.type === 'nav' && hasClass(x, 'explorer-tabs'))[0];
    if (!head || !tabs || !before(p.env.tree, head, tabs) || !before(p.env.tree, tabs, form)) wrong.push('the form stands at the top of the content, after the title block and the tabs of the left column (ADR tapestry-explorer-finish/0010 Decision 2)');
    if (writes(p).length) wrong.push('opening the form sends nothing');
    assert(wrong.length === 0, `RD3 (${ADR} Decisions 3 and 4): ${wrong.join('; ')}`);
  });
});

test('RD4: the filled button reads CH282 by what differs, and the key line stays as it was while the reader types', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openRename(p, 'cat', 'RD4');
    const line = () => (pluralInput(p) ? lineUnder(p.env.tree, pluralInput(p)) : []);
    const first = line();
    const f = words('CH282');
    const steps = [
      [() => type(p, nameInput(p), 'barn cat'), fill(f[0], { concept: 'cat', name: 'barn cat' }), false],
      [() => type(p, pluralInput(p), 'barn cats'), fill(f[0], { concept: 'cat', name: 'barn cat' }), false],
      [() => type(p, nameInput(p), ' Cat '), fill(f[1], { concept: 'cat', plural: 'barn cats' }), false],
      [() => type(p, pluralInput(p), 'CATS'), fill(f[2], { concept: 'cat' }), true],
    ];
    for (const [step, want, off] of steps) {
      await step();
      const b = submitOf(p);
      if (!b || nameOf(b) !== want || isOff(b) !== off) wrong.push(`want "${want}"${off ? ', disabled' : ''}; got ${show(b && [nameOf(b), isOff(b)])}`);
      if (show(line()) !== show(first)) wrong.push(`the key line stays ${show(first)}; got ${show(line())}`);
    }
    if (writes(p).length) wrong.push('typing sends nothing');
    assert(wrong.length === 0, `RD4 (${ADR} Decision 4: renameDiff, renameLabel, keyLine; guide, "The rename form"): ${wrong.join('; ')}`);
  });
});

test('RD5: Cancel closes the form, sends nothing and drops what was typed, and focus returns to "Rename cat"; Esc does not close the form', async () => {
  const wrong = [];
  // Esc does not close a form, so a reader cannot lose typed text by one key (design guide, the keyboard rule, and
  // "Renaming and deleting a concept": "Esc does not close the form; in the confirm card it keeps the concept").
  // Corrected at Implementation: the first form of RD5 asked Esc to close it.
  await withPage({}, async (p) => {
    await openRename(p, 'cat', 'RD5');
    await type(p, nameInput(p), 'barn cat');
    await key(p, nameInput(p), 'Escape', 'Name');
    if (!formOf(p.env.tree)) wrong.push('Esc: the form stays open');
    else if (!nameInput(p) || nameInput(p).props.value !== 'barn cat') wrong.push('Esc: what was typed stays');
    if (writes(p).length) wrong.push('Esc: nothing is sent');
  });
  for (const how of ['Cancel']) {
    await withPage({}, async (p) => {
      await openRename(p, 'cat', 'RD5');
      await type(p, nameInput(p), 'barn cat');
      await press(p, cancelOf(p), `"${one('CH27')}"`);
      if (formOf(p.env.tree)) wrong.push(`${how}: the form closes`);
      if (!focusedOn(p, (f) => f.type === 'button' && nameOf(f) === fill(one('CH12'), { concept: 'cat' }))) wrong.push(`${how}: focus returns to "Rename cat"`);
      const rn = renameControl(p.env.tree);
      if (!rn || String(rn.props['aria-expanded']) !== 'false') wrong.push(`${how}: the control reads closed`);
      await openRename(p, 'cat', 'RD5');
      if (!nameInput(p) || nameInput(p).props.value !== 'cat') wrong.push(`${how}: opened again, Name reads cat, not what was typed`);
      if (writes(p).length) wrong.push(`${how}: nothing is sent`);
    });
  }
  assert(wrong.length === 0, `RD5 (${ADR} Decision 4: "Cancel closes it and returns focus to Rename {concept}"; design guide: "Esc does not close the form"): ${wrong.join('; ')}`);
});

test('RD6: the rename form and the confirm card never stand together; opening one closes the other and drops what was typed', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openRename(p, 'cat', 'RD6');
    await type(p, nameInput(p), 'barn cat');
    const card = await openCard(p, 'cat', 'RD6');
    if (!card) wrong.push('Delete opens the confirm card');
    if (formOf(p.env.tree)) wrong.push('the form closes as the card opens');
    const rn = renameControl(p.env.tree);
    if (!rn || String(rn.props['aria-expanded']) !== 'false') wrong.push('Rename reads closed once the card stands');
    await openRename(p, 'cat', 'RD6');
    if (confirmCard(p.env.tree)) wrong.push('the card closes as the form opens');
    if (!nameInput(p) || nameInput(p).props.value !== 'cat') wrong.push('the form opens fresh, Name reading cat');
    const dl = deleteControl(p.env.tree);
    if (!dl || String(dl.props['aria-expanded']) !== 'false') wrong.push('Delete reads closed once the form stands');
    if (calls(p, 'delete').length || calls(p, 'update').length) wrong.push('nothing is written');
    assert(wrong.length === 0, `RD6 (${ADR} Decision 3: "the rename form or the confirm card, never both"): ${wrong.join('; ')}`);
  });
});

test('RD7: a concept whose slug follows its name reads CH281\'s second form under Plural', async () => {
  await withPage({ at: conceptPath('tk-puppy') }, async (p) => {
    await openRename(p, 'puppy', 'RD7');
    const pl = pluralInput(p);
    const want = plain(fill(words('CH281')[1], { key: 'puppy', concept: 'puppy', slug: 'puppy' }));
    const got = pl ? lineUnder(p.env.tree, pl) : [];
    assert(got.includes(want), `RD7 (${ADR} Decision 4; owner decision 1): Plural names ${show(want)}; it names ${show(got)}`);
  });
});

test('RD8: a concept whose JSON holds no concept key is offered its Plural alone, under CH303, never CH282\'s first form', async () => {
  await withPage({ at: conceptPath('tk-kitten') }, async (p) => {
    const wrong = [];
    const form = await openRename(p, 'kitten', 'RD8');
    const want = plain(fill(one('CH303'), { concept: 'kitten', key: 'kitten' }));
    const line = visibleAll(form, (x) => x.type === 'p' && flat(vtext(x)) === want)[0];
    const pl = pluralInput(p);
    if (!line) wrong.push(`the line ${show(want)} (CH303) stands in the form`);
    if (!pl) wrong.push('Plural stands');
    if (line && pl) {
      if (!before(p.env.tree, line, pl)) wrong.push('CH303 stands over Plural');
      if (!describedBy(p.env.tree, pl).includes(line)) wrong.push('Plural names CH303 through aria-describedby');
      if (!monoTexts(line).includes('kitten')) wrong.push('the key kitten stands in mono');
    }
    if (fieldNamed(form, NAME())) wrong.push('no Name input');
    for (const f of words('CH281')) if (flat(vtext(form)).includes(plain(fill(f, { key: 'kitten', slug: 'kitten', concept: 'kitten' })))) wrong.push('no form of CH281');
    if (!pl || !focusedOn(p, (f) => f.type === 'input' && f.props.id === pl.props.id)) wrong.push('focus goes to Plural');
    const b = submitOf(p);
    if (!b || nameOf(b) !== fill(words('CH282')[2], { concept: 'kitten' }) || !isOff(b)) wrong.push(`the button reads "${fill(words('CH282')[2], { concept: 'kitten' })}", disabled; got ${show(b && [nameOf(b), isOff(b)])}`);
    if (pl) {
      await type(p, pluralInput(p), 'kits');
      const b2 = submitOf(p);
      if (!b2 || nameOf(b2) !== fill(words('CH282')[1], { concept: 'kitten', plural: 'kits' }) || isOff(b2)) wrong.push(`then "${fill(words('CH282')[1], { concept: 'kitten', plural: 'kits' })}"; got ${show(b2 && nameOf(b2))}`);
      await press(p, b2, 'the button');
      const u = calls(p, 'update');
      if (u.length !== 1 || u[0].body.concept !== 'tk-kitten' || u[0].body.plural !== 'kits' || (u[0].body.name !== undefined && u[0].body.name !== 'kitten')) wrong.push(`one update-concept with the plural, the singular unchanged; got ${show(u.map((c) => c.body))}`);
    }
    if (calls(p, 'lookup').length) wrong.push('no name box read: there is no Name');
    assert(wrong.length === 0, `RD8 (${ADR}, owner decision 1; CH303): ${wrong.join('; ')}`);
  });
});

test('RD9: the name box lists every other concept of the typed name under CH283, never cat, and blocks nothing', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openRename(p, 'cat', 'RD9');
    await type(p, nameInput(p), 'Cat');
    await pause(p);
    if (calls(p, 'lookup').length) wrong.push('no lookup for the concept\'s own name, case aside');
    await type(p, nameInput(p), 'pet');
    await pause(p);
    const l = calls(p, 'lookup');
    const q = l[0] && Object.fromEntries([...l[0].query.entries()]);
    if (l.length !== 1 || !q || q.name !== 'pet' || q.of !== 'concepts' || q.pov !== 'everyone' || 'concept' in q) wrong.push(`one lookup-name { name: pet, of: concepts, pov: everyone }, no concept (${ADR} Decision 5); got ${show(l.map((c) => c.url))}`);
    const n = nameInput(p);
    const box = n ? describedBy(p.env.tree, n).find((x) => flat(vtext(x)).includes(plain(fill(words('CH283')[0], { name: 'pet', concept: 'cat' })))) : null;
    if (!box) wrong.push(`Name names the box through aria-describedby, reading "${plain(fill(words('CH283')[0], { name: 'pet', concept: 'cat' }))}" (CH283); it names ${show(n && lineUnder(p.env.tree, n))}`);
    else {
      const open = linkNamed(box, fill(one('CH149'), { name: 'pet' })) || linksIn(box).find((a) => String(a.props.href).startsWith(conceptPath('tk-pet')));
      if (!open || !String(open.props.href).startsWith(conceptPath('tk-pet'))) wrong.push(`pet's row opens it, "${fill(one('CH149'), { name: 'pet' })}" (CH149)`);
    }
    const b = submitOf(p);
    if (!b || isOff(b) || nameOf(b) !== fill(words('CH282')[0], { concept: 'cat', name: 'pet' })) wrong.push(`the button stays, "${fill(words('CH282')[0], { concept: 'cat', name: 'pet' })}": the box blocks nothing (decision 46)`);
    await type(p, nameInput(p), 'kennel');
    await pause(p);
    const n2 = nameInput(p);
    const many = plain(fill(words('CH283')[1], { n: 2, name: 'kennel', concept: 'cat' }));
    const box2 = n2 ? describedBy(p.env.tree, n2).find((x) => flat(vtext(x)).includes(many)) : null;
    if (!box2) wrong.push(`two others: "${many}", cat not counted; Name names ${show(n2 && lineUnder(p.env.tree, n2))}`);
    else if (linksIn(box2).some((a) => String(a.props.href).startsWith(conceptPath('tk-cat')))) wrong.push('cat is never a row of its own box');
    await type(p, nameInput(p), 'barn cat');
    await pause(p);
    if (visibleAll(renameForm(p.env.tree), (x) => /Another concept|other concepts of this graph/.test(flat(vtext(x)))).length) wrong.push('no match, no box');
    assert(wrong.length === 0, `RD9 (${ADR} Decision 5; decision 46): ${wrong.join('; ')}`);
  });
});

// ── RD10 to RD18: the rename's answers ───────────────────────────────────────────────────────────────────────────

test('RD10: saving disables every control and reads CH32; one JSON POST of { concept, name, plural }; Enter in Name saves too', async () => {
  const h = hold();
  await withPage({ answers: { update: h } }, async (p) => {
    const wrong = [];
    await openRename(p, 'cat', 'RD10');
    await type(p, nameInput(p), 'barn cat');
    await type(p, pluralInput(p), 'barn cats');
    await pause(p);
    await press(p, submitOf(p), 'the rename button');
    const b = submitOf(p);
    if (!b || !nameOf(b).startsWith(words('CH32')[0].split('{')[0])) wrong.push(`the button reads CH32's first form while it saves; got ${show(b && nameOf(b))}`);
    const f = renameForm(p.env.tree);
    const live = f ? [...visibleAll(f, isField), ...buttonsIn(f)].filter((x) => !isOff(x) && !(x.props.readOnly === true)) : [];
    if (live.length) wrong.push(`every input and button of the form is disabled; still live: ${show(live.map((x) => x.type + ':' + nameOf(x)))}`);
    const u = calls(p, 'update');
    if (u.length !== 1) wrong.push(`one update-concept; got ${u.length}`);
    else {
      if (u[0].method !== 'POST' || !/application\/json/.test(String(u[0].type))) wrong.push(`a POST of JSON; got ${u[0].method} ${show(u[0].type)}`);
      if (show(u[0].body) !== show({ concept: 'tk-cat', name: 'barn cat', plural: 'barn cats' })) wrong.push(`{ concept, name, plural } as typed; got ${show(u[0].body)}`);
    }
    h.release(null);
    await calm(p);
    assert(wrong.length === 0, `RD10 (${ADR} Decisions 4 and 6): ${wrong.join('; ')}`);
  });
  await withPage({}, async (p) => {
    await openRename(p, 'cat', 'RD10');
    await type(p, nameInput(p), 'barn cat');
    await key(p, nameInput(p), 'Enter', 'Name');
    const u = calls(p, 'update');
    assert(u.length === 1 && show(u[0].body) === show({ concept: 'tk-cat', name: 'barn cat', plural: 'cats' }), `RD10: Enter in Name sends { concept, name, plural }, both always sent (${ADR} Decision 4); got ${show(u.map((c) => c.body))}`);
  });
  await withPage({}, async (p) => {
    await openRename(p, 'cat', 'RD10');
    await type(p, pluralInput(p), 'kitties');
    await key(p, pluralInput(p), 'Enter', 'Plural');
    const u = calls(p, 'update');
    assert(u.length === 1 && show(u[0].body) === show({ concept: 'tk-cat', name: 'cat', plural: 'kitties' }), `RD10: Enter in Plural sends { concept, name, plural } (story AC "The form": "Enter in an input presses the filled button"); got ${show(u.map((c) => c.body))}`);
  });
});

test('RD11: renamed, the title and controls read the new name at once; a quiet re-read; the tab in view reads again; the toast; focus on "Rename barn cat"', async () => {
  for (const reread of ['answers', 'fails']) {
    const h = hold();
    await withPage({ answers: { page: [null, reread === 'fails' ? R500 : h] } }, async (p) => {
      const wrong = [];
      const countsBefore = calls(p, 'page-counts').length;
      const pagesBefore = calls(p, 'page').length;
      const bars = [];
      const stop = setInterval(() => { if (!visibleAll(p.env.tree, (x) => x.type === 'h1').length) bars.push(true); }, 1);
      await rename(p, 'barn cat', 'barn cats', 'RD11');
      clearInterval(stop);
      if (formOf(p.env.tree)) wrong.push(`${reread}: the form closes`);
      const h1 = visibleAll(p.env.tree, (x) => x.type === 'h1')[0];
      if (!h1 || flat(vtext(h1)) !== 'barn cat') wrong.push(`${reread}: the title reads barn cat at once (${ADR} Decision 6, step 2); got ${show(h1 && flat(vtext(h1)))}`);
      if (!renameControl(p.env.tree, 'barn cat') || !deleteControl(p.env.tree, 'barn cat')) wrong.push(`${reread}: the controls read barn cat; got ${show(headControls(p.env.tree))}`);
      if (calls(p, 'page').length <= pagesBefore) wrong.push(`${reread}: the page reads list-concepts again`);
      if (bars.length) wrong.push(`${reread}: the head stays drawn while it reads again: the outcome never goes back to reading`);
      if (reread === 'answers') { h.release(null); await calm(p); }
      if (calls(p, 'page-counts').length <= countsBefore) wrong.push(`${reread}: the Overview in view reads again (version remounts the outlet)`);
      if (!flat(vtext(p.env.tree, (x) => x.props.role === 'status')).includes('barn cats')) wrong.push(`${reread}: the Overview's "Names" row reads the new plural, barn cats`);
      const t = toastOf(p.env.tree);
      const want = plain(fill(words('CH284')[0], { old: 'cat', concept: 'barn cat', plural: 'barn cats' }));
      if (!t || toastSentence(t) !== want) wrong.push(`${reread}: the toast reads ${show(want)}; got ${show(t && flat(vtext(t)))}`);
      else {
        for (const b of boldParts(words('CH284')[0]).map((x) => fill(x, { old: 'cat', concept: 'barn cat' }))) if (!bolds(t).includes(b)) wrong.push(`${reread}: "${b}" in bold`);
        const see = linkNamed(t, one('CH34'));
        if (!see || !String(see.props.href).startsWith(nodePath('tk-change-1'))) wrong.push(`${reread}: "${one('CH34')}" opens the change entry; got ${show(see && see.props.href)}`);
        const close = buttonsIn(t).find((b) => flat(vtext(b)) === words('CH64')[0]);
        if (!close || close.props['aria-label'] !== fill(one('CH153'), { concept: 'barn cat' })) wrong.push(`${reread}: "Close" is named "${fill(one('CH153'), { concept: 'barn cat' })}" (CH153); got ${show(close && close.props['aria-label'])}`);
        if (!all(t, (x) => isNode(x) && x.type === 'svg').length) wrong.push(`${reread}: the toast keeps its tick`);
      }
      if (!focusedOn(p, (f) => f.type === 'button' && nameOf(f) === fill(one('CH12'), { concept: 'barn cat' }))) wrong.push(`${reread}: focus returns to "Rename barn cat"`);
      if (secretShown(p.env.tree)) wrong.push(`${reread}: none of the operation's words`);
      assert(wrong.length === 0, `RD11 (${ADR} Decision 6, "updated"): ${wrong.join('; ')}`);
    });
  }
  // On the Core nodes tab, the tab reads again too.
  await withPage({ at: conceptPath('tk-cat', 'core') }, async (p) => {
    const before2 = calls(p, 'core').length;
    await rename(p, 'barn cat', 'barn cats', 'RD11');
    assert(before2 > 0 && calls(p, 'core').length > before2, `RD11: on the Core nodes tab, list-core-nodes is read again after the rename (${ADR} Decision 6, step 4); reads before ${before2}, after ${calls(p, 'core').length}`);
  });
});

test('RD12: a new plural alone reads CH284\'s second form; an out-of-date letter adds CH285', async () => {
  const wrong = [];
  await withPage({}, async (p) => {
    await rename(p, undefined, 'kitties', 'RD12');
    const want = plain(fill(words('CH284')[1], { concept: 'cat', plural: 'kitties' }));
    if (toastSentence(toastOf(p.env.tree)) !== want) wrong.push(`a new plural: ${show(want)}; got ${show(toastSentence(toastOf(p.env.tree)))}`);
  });
  await withPage({ mutate: (G) => { G.concepts.get('tk-cat').letter = true; } }, async (p) => {
    await rename(p, 'barn cat', 'barn cats', 'RD12');
    const want = `${plain(fill(words('CH284')[0], { old: 'cat', concept: 'barn cat', plural: 'barn cats' }))} ${plain(fill(one('CH285'), { concept: 'barn cat' }))}`;
    if (toastSentence(toastOf(p.env.tree)) !== want) wrong.push(`letterOutOfDate: ${show(want)}; got ${show(toastSentence(toastOf(p.env.tree)))}`);
  });
  assert(wrong.length === 0, `RD12 (${ADR} Decision 6, step 5): ${wrong.join('; ')}`);
});

test('RD13: unchanged reads CH286 with Close alone and no tick; focus returns to the control', async () => {
  // A route's answer is called with the call; a function it returns is then called with (G, call) (makeFetch).
  // Corrected at Implementation: the first form took the graph as its first argument and threw.
  const answer = () => (G) => ok({ outcome: 'unchanged', concept: answerConcept(G.concepts.get('tk-cat')), changed: [], letterOutOfDate: false, change: null });
  await withPage({ answers: { update: answer } }, async (p) => {
    const wrong = [];
    await rename(p, 'Barn Cat', undefined, 'RD13');
    const t = toastOf(p.env.tree);
    const want = plain(fill(one('CH286'), { concept: 'cat', plural: 'cats' }));
    if (!t || toastSentence(t) !== want) wrong.push(`the toast reads ${show(want)}; got ${show(t && flat(vtext(t)))}`);
    else {
      if (linksIn(t).length || buttonsIn(t).map((b) => flat(vtext(b))).join() !== words('CH64')[0]) wrong.push('Close alone');
      if (all(t, (x) => isNode(x) && x.type === 'svg').length) wrong.push('no tick (owner decision 3)');
    }
    if (formOf(p.env.tree)) wrong.push('the form closes');
    if (!focusedOn(p, (f) => f.type === 'button' && nameOf(f) === fill(one('CH12'), { concept: 'cat' }))) wrong.push('focus returns to "Rename cat"');
    assert(wrong.length === 0, `RD13 (${ADR} Decision 6, "unchanged"): ${wrong.join('; ')}`);
  });
});

/** The checks a line under an input gets (story 15's): aria-invalid, the 2 px edge, first in aria-describedby, focus. */
function lineWrong(p, input, want, what) {
  const out = [];
  if (!input) return [`${what}: the input stands`];
  const under = describedBy(p.env.tree, input);
  if (!under.length || flat(vtext(under[0])) !== want) out.push(`${what}: ${show(want)} stands first in the input's aria-describedby; it names ${show(under.map((x) => flat(vtext(x))))}`);
  if (String(input.props['aria-invalid']) !== 'true') out.push(`${what}: aria-invalid`);
  if (!hasClass(input, 'explorer-input-invalid')) out.push(`${what}: the 2 px edge (explorer-input-invalid)`);
  if (!focusedOn(p, (f) => f.type === input.type && f.props.id === input.props.id)) out.push(`${what}: focus goes to the input`);
  if (alertOf(renameForm(p.env.tree))) out.push(`${what}: no panel`);
  return out;
}

test('RD14: an empty Plural or Name stands its line with no call; bad-name from the operation stands under the input it names', async () => {
  const wrong = [];
  await withPage({}, async (p) => {
    await rename(p, undefined, '   ', 'RD14');
    if (calls(p, 'update').length) wrong.push('an empty Plural sends nothing');
    wrong.push(...lineWrong(p, pluralInput(p), plain(one('CH287')), 'an empty Plural'));
  });
  await withPage({}, async (p) => {
    await rename(p, ' ', undefined, 'RD14');
    if (calls(p, 'update').length) wrong.push('an empty Name sends nothing');
    wrong.push(...lineWrong(p, nameInput(p), plain(words('CH154')[0]), 'an empty Name'));
  });
  await withPage({ answers: { update: refused(400, 'bad-name', { input: 'name' }) } }, async (p) => {
    await rename(p, '!!!', undefined, 'RD14');
    const n = nameInput(p);
    const first = n ? describedBy(p.env.tree, n)[0] : null;
    const said = first ? flat(vtext(first)) : '';
    const lead = plain(words('CH154')[0]).split(':')[0];
    if (!said.startsWith(`${lead}:`) || said === plain(words('CH154')[0])) wrong.push(`bad-name on Name: a CH154 line under Name; got ${show(said)}`);
    if (n && (String(n.props['aria-invalid']) !== 'true' || !hasClass(n, 'explorer-input-invalid'))) wrong.push('bad-name on Name: aria-invalid and the 2 px edge');
    if (!n || n.props.value !== '!!!') wrong.push('what was typed stays');
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
  });
  assert(wrong.length === 0, `RD14 (${ADR} Decisions 4 and 6, "bad-name"): ${wrong.join('; ')}`);
});

test('RD15: name-keyed stands CH288 under Name, with the name as typed', async () => {
  await withPage({ answers: { update: refused(409, 'name-keyed', { input: 'name' }) } }, async (p) => {
    await rename(p, 'goal set', undefined, 'RD15');
    const wrong = lineWrong(p, nameInput(p), plain(fill(one('CH288'), { name: 'goal set' })), 'name-keyed');
    assert(wrong.length === 0, `RD15 (${ADR} Decision 6, "name-keyed"): ${wrong.join('; ')}`);
  });
});

test('RD16: key-in-use stands its panel at the top of the form, naming the holder and the key, or the key the name gives; no control; focus in Name', async () => {
  const wrong = [];
  const HOLDER = { tapestryKey: 'tk-kennel', name: 'kennel', key: 'dogHouse' };
  for (const [what, extra, sentence] of [
    ['with a holder', { input: 'name', holder: HOLDER }, () => plain(fill(words('CH289')[1], { holder: 'kennel', key: 'dogHouse', name: 'dog house', concept: 'cat' }))],
    ['with none', { input: 'name' }, () => plain(fill(words('CH289')[2], { key: 'dogHouse', name: 'dog house', concept: 'cat' }))],
  ]) {
    await withPage({ answers: { update: refused(409, 'key-in-use', extra) } }, async (p) => {
      await rename(p, 'dog house', undefined, 'RD16');
      const form = renameForm(p.env.tree);
      const panel = panelOf(form);
      const title = fill(words('CH289')[0], { concept: 'cat' });
      if (!panel || panel.title !== title) { wrong.push(`${what}: a panel in the form titled "${title}"; got ${show(panel && panel.words)}`); return; }
      if (!panel.words.includes(sentence())) wrong.push(`${what}: it reads ${show(sentence())}; got ${show(panel.words)}`);
      if (!monoTexts(panel.alert).includes('dogHouse')) wrong.push(`${what}: the key dogHouse in mono`);
      if (buttonsIn(panel.alert).length || linksIn(panel.alert).length) wrong.push(`${what}: no control in the panel`);
      const n = nameInput(p);
      if (!n || !before(p.env.tree, panel.alert, n)) wrong.push(`${what}: the panel stands at the top of the form, over Name`);
      if (!n || !focusedOn(p, (f) => f.type === 'input' && f.props.id === n.props.id)) wrong.push(`${what}: focus goes to Name`);
      if (!n || n.props.value !== 'dog house') wrong.push(`${what}: what was typed stays`);
      if (secretShown(p.env.tree)) wrong.push(`${what}: none of the operation's words`);
    });
  }
  assert(wrong.length === 0, `RD16 (${ADR} Decisions 6 and 7, "key-in-use"): ${wrong.join('; ')}`);
});

test('RD17: unknown-concept stands CH290 with CH291 to the Concepts page; the inputs and the filled button disabled; focus on CH291', async () => {
  await withPage({ answers: { update: refused(404, 'unknown-concept', { input: 'concept' }) } }, async (p) => {
    const wrong = [];
    await rename(p, 'barn cat', undefined, 'RD17');
    const panel = panelOf(renameForm(p.env.tree) || p.env.tree);
    const title = fill(words('CH290')[0], { concept: 'cat' });
    if (!panel || panel.title !== title) wrong.push(`a panel titled "${title}"; got ${show(panel && panel.words)}`);
    else {
      if (!panel.words.includes(plain(fill(words('CH290')[1], { concept: 'cat' })))) wrong.push('it reads CH290\'s sentence');
      const go = controlNamed(panel.alert, one('CH291'));
      if (!go) wrong.push(`"${one('CH291')}" (CH291) follows it`);
      else {
        if (!hasClass(go, 'explorer-text-control')) wrong.push('CH291 is a text control');
        if (go.props.href !== undefined && !String(go.props.href).startsWith(CONCEPTS)) wrong.push(`CH291 opens the Concepts page; got ${show(go.props.href)}`);
        if (go.props.href === undefined) { await press(p, go, 'CH291'); if (p.router.location().pathname !== CONCEPTS) wrong.push(`CH291 opens ${CONCEPTS}; at ${p.router.here()}`); }
        else if (!focusedOn(p, (f) => nameOf(f) === one('CH291'))) wrong.push('focus goes to CH291');
      }
    }
    const f = renameForm(p.env.tree);
    if (f) {
      if (visibleAll(f, isField).some((x) => !isOff(x) && x.props.readOnly !== true)) wrong.push('the inputs are disabled');
      if (!isOff(submitOf(p))) wrong.push('the filled button is disabled');
    }
    assert(wrong.length === 0, `RD17 (${ADR} Decision 6, "unknown-concept"): ${wrong.join('; ')}`);
  });
});

test('RD18: protected-concept reads CH47; a 500 and a failed fetch CH52 with Try again; any other CH43, CH54 and CH53; a 401 goes to the gate', async () => {
  const wrong = [];
  await withPage({ role: 'admin', answers: { update: refused(403, 'protected-concept', { concepts: ['tk-cat'] }) } }, async (p) => {
    await rename(p, 'barn cat', undefined, 'RD18');
    const panel = panelOf(renameForm(p.env.tree));
    if (!panel || !panel.words.includes(plain(fill(one('CH47'), { concept: 'cat' })))) wrong.push(`protected-concept: CH47 with cat; got ${show(panel && panel.words)}`);
    if (panel && retryIn(panel.alert)) wrong.push('protected-concept: no Try again');
  });
  for (const [what, bad] of [['a 500', R500], ['a failed fetch', THROW]]) {
    await withPage({ answers: { update: [bad, null] } }, async (p) => {
      await rename(p, 'barn cat', 'barn cats', 'RD18');
      const panel = panelOf(renameForm(p.env.tree));
      if (!panel || panel.title !== one('CH506') || !panel.words.includes(one('CH52'))) { wrong.push(`${what}: CH506 and CH52; got ${show(panel && panel.words)}`); return; }
      if (retryIn(panel.alert)) wrong.push(`${what}: no Try again`);
      const reloadBtn = buttonNamed(panel.alert, one('CH507'));
      if (!reloadBtn) { wrong.push(`${what}: Reload`); return; }
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try {
        await press(p, reloadBtn, 'Reload');
      } finally {
        global.window.location.reload = prevReload;
      }
      if (reloads !== 1 || calls(p, 'update').length !== 1) wrong.push(`${what}: Reload reloads with no second update; reloads=${reloads} updates=${calls(p, 'update').length}`);
    });
  }
  // Not a firmware lock: since firmware-safety-switch #3's review round 1, a lock refusal reads its lock sentence (RS5).
  await withPage({ answers: { update: refused(409, 'not-own-concept', { input: 'concept' }) } }, async (p) => {
    await rename(p, 'barn cat', undefined, 'RD18');
    const panel = panelOf(renameForm(p.env.tree));
    if (!panel || !panel.words.includes(one('CH54'))) { wrong.push(`any other: CH54; got ${show(panel && panel.words)}`); return; }
    if (panel.title !== fill(one('CH43'), { concept: 'cat', name: 'cat' }) && !panel.words.includes(fill(one('CH43'), { concept: 'cat', name: 'cat' }))) wrong.push(`any other: CH43's title; got ${show(panel.title)}`);
    const more = buttonNamed(panel.alert, words('CH53')[0]);
    if (!more) { wrong.push(`any other: "${words('CH53')[0]}"`); return; }
    await press(p, more, 'CH53');
    const after = panelOf(renameForm(p.env.tree));
    if (!after || !monoTexts(after.alert).includes('not-own-concept')) wrong.push('any other: its code in mono, alone');
    if (secretShown(p.env.tree)) wrong.push('any other: none of the operation\'s words');
  });
  await withPage({ answers: { update: R401 } }, async (p) => {
    await rename(p, 'barn cat', undefined, 'RD18');
    if (!p.status.includes(401)) wrong.push(`a 401 goes to the gate; onReadStatus got ${show(p.status)}`);
  });
  assert(wrong.length === 0, `RD18 (${ADR} Decision 6, "held", "unreached", "Any other"): ${wrong.join('; ')}`);
});

// ── RD19 to RD22: the confirm card and the blocked panel ─────────────────────────────────────────────────────────

const DRAWN = () => {
  const r = words('CH292');
  const row = (i, name) => fill(r[0], { role: r[i], name });
  return [
    row(1, 'superset for the concept of cats'), row(2, 'JSON schema for the concept of cats'), row(3, 'primary property for the concept of cats'),
    row(4, 'the set of properties for the concept of cats'), row(5, 'property tree graph for the concept of cats'), row(6, 'concept graph for the concept of cats'),
    row(7, 'core nodes graph for the concept of cats'), 'superset for the concept of words IS_A_SUPERSET_OF superset for the concept of cats', row(8, 'colour'),
    fill(words('CH142')[1] || words('CH142')[0], { n: 31 }),
  ];
};

test('RD19: the confirm card lists the drawing\'s ten rows from a dry run of { concept, dryRun: true }, under its focused title', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const card = await openCard(p, 'cat', 'RD19');
    const d = calls(p, 'dry');
    // Re-aimed by story firmware-safety-switch #4 (ADR 0004 § 1a): the press's dry run accepts.
    if (d.length !== 1 || d[0].method !== 'POST' || canon(d[0].body) !== canon({ concept: 'tk-cat', dryRun: true, acceptBreaking: true })) wrong.push(`one dry run, a POST of { concept, dryRun: true, acceptBreaking: true } (story firmware-safety-switch #4); got ${show(d.map((c) => c.body))}`);
    assert(card, `RD19: the press opens a card with the class explorer-confirm-card (${ADR} Decision 8)`);
    const title = visibleAll(card, (x) => /^h[1-6]$/.test(x.type))[0];
    if (!title || title.type !== 'h2' || flat(vtext(title)) !== fill(one('CH55'), { name: 'cat' })) wrong.push(`its title "${fill(one('CH55'), { name: 'cat' })}" (CH55), an h2`);
    if (!focusedOn(p, (f) => f.type === 'h2' && flat(vtext(f)) === fill(one('CH55'), { name: 'cat' }))) wrong.push('focus goes to the title');
    if (!hasText(card, fill(one('CH56'), { name: 'cat' }))) wrong.push('CH56 leads the list');
    const want = DRAWN();
    if (show(rowsOf(card)) !== show(want)) wrong.push(`the rows: want ${show(want)}; got ${show(rowsOf(card))}`);
    if (!monoTexts(card).includes('IS_A_SUPERSET_OF')) wrong.push('the type in mono');
    if (linksIn(visibleAll(card, (x) => hasClass(x, 'explorer-confirm-list'))[0] || { props: {}, children: [] }).length) wrong.push('no row is a link');
    if (!hasText(card, one('CH58'))) wrong.push('CH58 follows the list');
    const del = buttonNamed(card, fill(one('CH59'), { name: 'cat' }));
    if (!del || del.props['data-variant'] !== 'primary') wrong.push('CH59, the filled button');
    if (!buttonNamed(card, fill(one('CH60'), { name: 'cat' }))) wrong.push('CH60, the text control');
    const dl = deleteControl(p.env.tree);
    if (!dl || String(dl.props['aria-expanded']) !== 'true' || !hasClass(dl, 'explorer-control-open')) wrong.push('"Delete cat…" reads open');
    if (calls(p, 'delete').length) wrong.push('nothing is deleted');
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `RD19 (${ADR} Decision 8; decision 47; the drawing's confirm card): ${wrong.join('; ')}`);
  });
});

test('RD20: Keep, Esc and the control again close the card, delete nothing, and focus returns to "Delete cat…"', async () => {
  const wrong = [];
  for (const how of ['Keep', 'Esc', 'the control']) {
    await withPage({}, async (p) => {
      const card = await openCard(p, 'cat', 'RD20');
      if (!card) { wrong.push(`${how}: the card opens`); return; }
      if (how === 'Keep') await press(p, buttonNamed(card, fill(one('CH60'), { name: 'cat' })), 'Keep');
      else if (how === 'Esc') await key(p, visibleAll(card, (x) => x.type === 'h2')[0], 'Escape', 'the card');
      else await press(p, deleteControl(p.env.tree), 'the control');
      if (confirmCard(p.env.tree)) wrong.push(`${how}: the card closes`);
      if (calls(p, 'delete').length) wrong.push(`${how}: nothing is deleted`);
      if (!focusedOn(p, (f) => f.type === 'button' && nameOf(f) === fill(one('CH13'), { concept: 'cat' }))) wrong.push(`${how}: focus returns to "Delete cat…"`);
    });
  }
  assert(wrong.length === 0, `RD20 (${ADR} Decision 8, story 7's frame): ${wrong.join('; ')}`);
});

test('RD21: past 10 rows the first 10 and CH57; a doubled role two rows, a missing one none; a node with no name by its key cut to 8', async () => {
  const mutate = (G) => {
    const c = G.concepts.get('tk-cat');
    c.parts = [...catParts().filter((x) => x.role !== 'propertyTreeGraph'), part('conceptGraph', UNNAMED, null)];
    c.relationships = Array.from({ length: 6 }, (_, i) => relOf('KNOWS', 'out', 'tk-cat', `tk-n${i}`, nodeOf(`tk-n${i}`, `Pup ${i + 1}`)));
  };
  await withPage({ mutate }, async (p) => {
    const wrong = [];
    const card = await openCard(p, 'cat', 'RD21');
    const r = words('CH292');
    const row = (i, name) => fill(r[0], { role: r[i], name });
    const want = [
      row(1, 'superset for the concept of cats'), row(2, 'JSON schema for the concept of cats'), row(3, 'primary property for the concept of cats'),
      row(4, 'the set of properties for the concept of cats'), row(6, 'concept graph for the concept of cats'), row(6, `${UNNAMED.slice(0, 8)}…`),
      row(7, 'core nodes graph for the concept of cats'), 'cat KNOWS Pup 1', 'cat KNOWS Pup 2', 'cat KNOWS Pup 3',
    ];
    const more = fill(one('CH57'), { n: 5 });
    // Story 7's CH57 line stands as the list's last li (ADR 0011 Decision 8 keeps the card's frame as it stands), so it
    // is read apart from the rows. Corrected at Implementation: the first form counted it as an eleventh row.
    const rows = card ? rowsOf(card).filter((r) => r !== more) : null;
    if (!card || show(rows) !== show(want)) wrong.push(`the first ten rows: want ${show(want)}; got ${show(rows)}`);
    if (!card || !hasText(card, more)) wrong.push(`"${more}" (CH57): three more relationships, the property and the tags`);
    if (card && !monoTexts(card).includes(`${UNNAMED.slice(0, 8)}…`)) wrong.push('the key cut to 8 in mono');
    assert(wrong.length === 0, `RD21 (${ADR} Decision 8, conceptDeleteRows): ${wrong.join('; ')}`);
  });
});

test('RD22: blocked shows CH50\'s panel with one row a reason, the first names linked, the Elements tab\'s control, and no delete button', async () => {
  const reasons = [
    reasonOf('not-empty', 'elements', 3, ['Tom', 'Felix', 'Max']),
    reasonOf('in-use', 'listed', 1, ['the farm']),
    reasonOf('still-linked', 'links', 2, ['the barn', 'Rover']),
  ];
  await withPage({ answers: { dry: blockedAnswer(reasons) } }, async (p) => {
    const wrong = [];
    await openCard(p, 'cat', 'RD22');
    const panel = panelOf(p.env.tree);
    if (!panel || panel.title !== fill(words('CH50')[0], { name: 'cat' })) { assert(false, `RD22 (${ADR} Decision 9): a panel titled "${fill(words('CH50')[0], { name: 'cat' })}"; got ${show(panel && panel.words)}`); }
    if (!hasClass(panel.alert, 'explorer-failure') || !hasClass(panel.alert, 'explorer-change-failure')) wrong.push('the panel is story 7\'s explorer-failure explorer-change-failure');
    if (words('CH50')[1] && !panel.words.includes(plain(fill(words('CH50')[1], { name: 'cat' })))) wrong.push('CH50\'s sentence');
    const list = visibleAll(panel.alert, (x) => x.type === 'ul' && hasClass(x, 'explorer-blocked-reasons'))[0];
    const want = [
      plain(fill(words('CH293')[0], { concept: 'cat', count: fill(words('X94')[2], { n: 3 }), first: 'Tom and Felix' })),
      plain(fill(words('CH295')[7], { concept: 'cat', first: 'the farm' })),
      plain(fill(words('CH296')[0], { concept: 'cat', n: 2, first: 'the barn and Rover' })),
    ];
    const lis = list ? visibleAll(list, (x) => x.type === 'li') : [];
    if (!list || lis.length !== 3) wrong.push(`ul.explorer-blocked-reasons with three rows; got ${show(lis.map((x) => flat(vtext(x))))}`);
    else {
      lis.forEach((li, i) => { if (!flat(vtext(li)).startsWith(want[i])) wrong.push(`row ${i + 1} reads ${show(want[i])}; got ${show(flat(vtext(li)))}`); });
      const tom = linkNamed(lis[0], 'Tom');
      if (!tom || !String(tom.props.href).startsWith(nodePath('tk-elements-0'))) wrong.push('Tom is a link to its page');
      if (!linkNamed(lis[0], 'Felix')) wrong.push('Felix is a link too');
      if (linkNamed(lis[0], 'Max')) wrong.push('only the first two are named');
      const tab = controlNamed(lis[0], fill(words('CH294')[0], { concept: 'cat' }));
      if (!tab || !String(tab.props.href || '').startsWith(conceptPath('tk-cat', 'elements'))) wrong.push(`"${fill(words('CH294')[0], { concept: 'cat' })}" (CH294) opens the Elements tab; got ${show(tab && tab.props.href)}`);
      if (controlNamed(lis[1], fill(words('CH294')[0], { concept: 'cat' })) || controlNamed(lis[2], fill(words('CH294')[1], { concept: 'cat' }))) wrong.push('the other rows have no tab control');
      if (!bolds(lis[0]).includes('cat')) wrong.push('cat in bold');
    }
    if (buttonsIn(p.env.tree).some((b) => nameOf(b) === fill(one('CH59'), { name: 'cat' }))) wrong.push('no delete button');
    if (!focusedOn(p, (f) => f.props.role === 'alert' || hasClass(f, 'explorer-confirm-place') || hasClass(f, 'explorer-failure'))) wrong.push('focus goes to the panel');
    if (calls(p, 'delete').length) wrong.push('nothing is deleted');
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `RD22 (${ADR} Decision 9): ${wrong.join('; ')}`);
  });
});

// Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decisions 5 and 9): a node with Atoms can't be deleted.
const CH369 = "{name} has Atoms. A node with Atoms can't be deleted yet.";
test('RD22b [node-reduction-verdict #2, AC9]: deleting a concept one of whose own nodes has Atoms is blocked with CH369 naming that node, under CH50, and no delete button', async () => {
  const name = 'superset for the concept of cats';
  await withPage({ answers: { dry: blockedAnswer([reasonOf('has-atoms', 'atoms', 1, [name])]) } }, async (p) => {
    await openCard(p, 'cat', 'RD22b');
    const panel = panelOf(p.env.tree);
    assert(panel && panel.title === fill(words('CH50')[0], { name: 'cat' }) && panel.words.includes(fill(CH369, { name })), `RD22b (ADR node-reduction-verdict/0002 Decisions 5 and 9): "${fill(CH369, { name })}" under "${fill(words('CH50')[0], { name: 'cat' })}"; got ${show(panel && panel.words)}`);
    assert(!buttonsIn(p.env.tree).some((b) => nameOf(b) === fill(one('CH59'), { name: 'cat' })) && !secretShown(p.env.tree) && !calls(p, 'delete').length, 'RD22b: no delete button, none of the operation\'s words, and nothing deleted');
    assert(!panel.words.includes(plain(fill(words('CH50')[1], { name: 'cat' }))), 'RD22b: not CH50\'s "says how to clear that block", since nothing clears this one yet');
  });
});

// ── RD23 to RD26: the delete's answers ───────────────────────────────────────────────────────────────────────────

const conceptsHead = (tree) => visibleAll(tree, (x) => (hasClass(x, 'explorer-lead') || /^h[1-6]$/.test(x.type)) && x.props.tabIndex === -1)[0] || null;

test('RD23: deleting disables the card; deleted opens the Concepts page without cat, with the toast CH297, focus on the text under the Concepts title', async () => {
  const h = hold();
  await withPage({ answers: { delete: h } }, async (p) => {
    const wrong = [];
    await openCard(p, 'cat', 'RD23');
    await confirm(p, 'cat', 'RD23');
    const card = confirmCard(p.env.tree);
    if (!isOff(card && buttonNamed(card, fill(one('CH59'), { name: 'cat' }))) || !isOff(card && buttonNamed(card, fill(one('CH60'), { name: 'cat' })))) wrong.push('while the delete goes, CH59 and CH60 are disabled');
    const d = calls(p, 'delete');
    if (d.length !== 1 || show(d[0].body) !== show({ concept: 'tk-cat' })) wrong.push(`one POST of { concept }; got ${show(d.map((c) => c.body))}`);
    h.release(null);
    await calm(p);
    await calm(p);
    if (p.router.location().pathname !== CONCEPTS) wrong.push(`the Explorer opens the Concepts page; it is at ${p.router.here()}`);
    const nav = p.router.navs[p.router.navs.length - 1];
    if (!nav || nav.replace || !nav.state || nav.state.focus !== 'concepts-head') wrong.push(`a new entry with state { focus: 'concepts-head' }; got ${show(nav)}`);
    const names = visibleAll(p.env.tree, (x) => x.type === 'a' && String(x.props.href || '').startsWith('/explorer/concept/')).map((a) => flat(vtext(a)));
    if (names.includes('cat')) wrong.push('the Concepts table no longer lists cat');
    const t = toastOf(p.env.tree);
    const want = plain(fill(one('CH297'), { concept: 'cat' }));
    if (!t || toastSentence(t) !== want) wrong.push(`the toast reads ${show(want)}; got ${show(t && flat(vtext(t)))}`);
    else {
      const see = linkNamed(t, one('CH34'));
      if (!see || !String(see.props.href).startsWith(nodePath('tk-change-1'))) wrong.push('"See the change" opens the change entry');
      const close = buttonsIn(t).find((b) => flat(vtext(b)) === words('CH64')[0]);
      if (!close || close.props['aria-label'] !== fill(one('CH153'), { concept: 'cat' })) wrong.push(`Close is named "${fill(one('CH153'), { concept: 'cat' })}" (CH153); got ${show(close && close.props['aria-label'])}`);
    }
    const head = conceptsHead(p.env.tree);
    if (!head) wrong.push('the text under the Concepts title takes focus (tabIndex -1)');
    else if (!focusedOn(p, (f) => f.props.tabIndex === -1 && flat(vtext(f)) === flat(vtext(head)))) wrong.push('focus goes to the text under the Concepts title');
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `RD23 (${ADR} Decision 10, "deleted"): ${wrong.join('; ')}`);
  });
});

test('RD24: when letters stay, CH298 follows CH297 in the toast', async () => {
  await withPage({ mutate: (G) => { G.concepts.get('tk-cat').letters = [{ address: `39998:${AUTHOR}:feline`, says: 'cat' }]; } }, async (p) => {
    await openCard(p, 'cat', 'RD24');
    await confirm(p, 'cat', 'RD24');
    await calm(p);
    const want = `${plain(fill(one('CH297'), { concept: 'cat' }))} ${plain(fill(one('CH298'), { concept: 'cat' }))}`;
    const got = toastSentence(toastOf(p.env.tree));
    assert(got === want, `RD24 (${ADR} Decision 10): the toast reads ${show(want)}; got ${show(got)}`);
  });
});

test('RD25: already gone, from the delete or from the press\'s dry run: the Concepts page and CH299 with Close alone, no tick', async () => {
  const wrong = [];
  for (const [how, answers] of [['the delete', { delete: goneAnswer }], ['the press\'s dry run', { dry: goneAnswer }]]) {
    await withPage({ answers }, async (p) => {
      await openCard(p, 'cat', 'RD25');
      if (how === 'the delete') await confirm(p, 'cat', 'RD25');
      await calm(p);
      if (p.router.location().pathname !== CONCEPTS) wrong.push(`${how}: the Concepts page; at ${p.router.here()}`);
      const t = toastOf(p.env.tree);
      if (!t || toastSentence(t) !== plain(fill(one('CH299'), { concept: 'cat' }))) { wrong.push(`${how}: CH299; got ${show(t && flat(vtext(t)))}`); return; }
      if (linksIn(t).length || buttonsIn(t).map((b) => flat(vtext(b))).join() !== words('CH64')[0]) wrong.push(`${how}: Close alone`);
      if (all(t, (x) => isNode(x) && x.type === 'svg').length) wrong.push(`${how}: no tick`);
    });
  }
  assert(wrong.length === 0, `RD25 (${ADR} Decision 10, "gone"): ${wrong.join('; ')}`);
});

test('RD26: the refusals stand in the card\'s place under CH50\'s title: CH300, CH301, CH302, CH47, CH52 with Try again, CH54 with CH53; never withLinks', async () => {
  const wrong = [];
  const title = fill(words('CH50')[0], { name: 'cat' });
  const cases = [
    ['shared-part', refused(409, 'shared-part', { input: 'concept' }), () => one('CH300')],
    ['no-superset', refused(409, 'no-superset', { input: 'concept' }), () => one('CH301')],
    ['too-many-relationships', refused(409, 'too-many-relationships', { input: 'concept' }), () => one('CH302')],
    ['protected-concept', refused(403, 'protected-concept', { concepts: ['tk-cat'] }), () => one('CH47')],
  ];
  for (const [where, slot] of [['the delete', 'delete'], ['the press\'s dry run', 'dry']]) {
    for (const [code, answer, sentence] of cases) {
      await withPage({ role: 'admin', answers: { [slot]: answer } }, async (p) => {
        await openCard(p, 'cat', 'RD26');
        if (slot === 'delete') await confirm(p, 'cat', 'RD26');
        const panel = panelOf(p.env.tree);
        const want = plain(fill(sentence(), { concept: 'cat' }));
        if (!panel || panel.title !== title || !panel.words.includes(want)) wrong.push(`${code} on ${where}: "${title}" with ${show(want)}; got ${show(panel && panel.words)}`);
        if (panel && retryIn(panel.alert)) wrong.push(`${code} on ${where}: no Try again`);
        if (p.router.location().pathname !== CAT) wrong.push(`${code} on ${where}: the page stays`);
        if (secretShown(p.env.tree)) wrong.push(`${code} on ${where}: none of the operation's words`);
      });
    }
  }
  for (const [what, bad] of [['a 500', R500], ['a failed fetch', THROW]]) {
    await withPage({ answers: { delete: [bad, null] } }, async (p) => {
      await openCard(p, 'cat', 'RD26');
      await confirm(p, 'cat', 'RD26');
      const panel = panelOf(p.env.tree);
      if (!panel || panel.title !== one('CH506') || !panel.words.includes(one('CH52'))) { wrong.push(`${what}: CH52 under "${one('CH506')}"; got ${show(panel && panel.words)}`); return; }
      if (retryIn(panel.alert)) wrong.push(`${what}: no Try again`);
      const reloadBtn = buttonNamed(panel.alert, one('CH507'));
      if (!reloadBtn) { wrong.push(`${what}: Reload`); return; }
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try {
        await press(p, reloadBtn, 'Reload');
      } finally {
        global.window.location.reload = prevReload;
      }
      if (reloads !== 1 || calls(p, 'delete').length !== 1) wrong.push(`${what}: Reload reloads with no second delete; reloads=${reloads} deletes=${calls(p, 'delete').length}`);
    });
  }
  await withPage({ answers: { delete: refused(409, 'not-empty', { input: 'concept' }) } }, async (p) => {
    await openCard(p, 'cat', 'RD26');
    await confirm(p, 'cat', 'RD26');
    const panel = panelOf(p.env.tree);
    if (!panel || panel.title !== title || !panel.words.includes(one('CH54'))) { wrong.push(`any other: CH54; got ${show(panel && panel.words)}`); return; }
    const more = buttonNamed(panel.alert, words('CH53')[0]);
    if (!more) { wrong.push(`any other: "${words('CH53')[0]}"`); return; }
    await press(p, more, 'CH53');
    if (!monoTexts(panelOf(p.env.tree).alert).includes('not-empty')) wrong.push('any other: its code in mono');
    if (p.f.calls.some((c) => c.body && c.body.withLinks !== undefined)) wrong.push('no call asks withLinks');
  });
  assert(wrong.length === 0, `RD26 (${ADR} Decision 10, "Refused"): ${wrong.join('; ')}`);
});

// ── RD27 and RD28: the files and the looks ───────────────────────────────────────────────────────────────────────

const codeOf = (file) => fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

test('RD27: the new files stand; useDeleteWord.js calls useConfirmDelete; DeleteControl takes words; ChangeForm and ChangeFailure take their new props', () => {
  const wrong = [];
  const at = (f) => path.join(EXPLORER, f);
  for (const f of ['ConceptHead.jsx', 'RenameConceptForm.jsx', 'ConceptBlocked.jsx', 'useDeleteConcept.js', 'useConfirmDelete.js']) if (!fs.existsSync(at(f))) wrong.push(`ui/src/pages/explorer/${f} exists`);
  if (!wrong.length) {
    if (!/from\s+['"]\.\/useConfirmDelete['"]/.test(codeOf(at('useDeleteWord.js')))) wrong.push('useDeleteWord.js calls useConfirmDelete (the state machine moved, not copied)');
    if (!/from\s+['"]\.\/useConfirmDelete['"]/.test(codeOf(at('useDeleteConcept.js')))) wrong.push('useDeleteConcept.js calls useConfirmDelete');
    if (!/\/api\/tapestry\/graph\/delete-concept/.test(codeOf(at('useDeleteConcept.js')))) wrong.push('useDeleteConcept.js posts to delete-concept');
    if (!/ConceptHead/.test(codeOf(at('ConceptPage.jsx')))) wrong.push('ConceptPage draws ConceptHead');
    if (!/from\s+['"]\.\/ChangeForm['"]/.test(codeOf(at('RenameConceptForm.jsx')))) wrong.push('RenameConceptForm sits on ChangeForm');
    if (!/useNameLookup/.test(codeOf(at('RenameConceptForm.jsx')))) wrong.push('RenameConceptForm reads the name box through useNameLookup');
  }
  const cd = codeOf(at('ConfirmDelete.jsx'));
  if (!/function DeleteControl\s*\(\s*\{[^}]*\bwords\b/.test(cd)) wrong.push('DeleteControl takes words');
  if (!/\blistRows\b/.test(cd) || !/\bblockedLines\b/.test(cd) || !/\brefusedSentence\b/.test(cd)) wrong.push('ConfirmDelete takes listRows, blockedLines and refusedSentence');
  const cf = codeOf(at('ChangeForm.jsx'));
  for (const prop of ['titleAs', 'titleClassName', 'submitDisabled']) if (!new RegExp(`\\b${prop}\\b`).test(cf)) wrong.push(`ChangeForm takes ${prop}`);
  if (!/\baction\b/.test(codeOf(at('ChangeFailure.jsx')))) wrong.push('ChangeFailure takes action');
  for (const f of ['ConceptsTable.jsx', 'TapestryConceptsTable.jsx']) if (!/concepts-head/.test(codeOf(at(f)))) wrong.push(`${f} focuses its head on state focus concepts-head`);
  assert(wrong.length === 0, `RD27 (${ADR} Decisions 3, 4, 6, 8 and 10; Implementation notes): ${wrong.join('; ')}`);
});

/** A rule's body in a CSS text: the first rule whose selector list holds `sel`, from `from` on. */
function ruleOf(css, sel, from = 0) {
  const re = new RegExp(`(^|[},])\\s*([^{}]*?(?:^|[\\s,])${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])[^{}]*)\\{([^}]*)\\}`, 'gm');
  re.lastIndex = from;
  const m = re.exec(css);
  return m ? m[3] : null;
}
const decls = (body) => Object.fromEntries(String(body || '').split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const i = d.indexOf(':'); return [d.slice(0, i).trim(), d.slice(i + 1).replace(/\s+/g, ' ').trim()]; }));
/** The narrow block: the text of each @media (max-width: 1023px) block of a CSS text, joined. */
function narrowOf(css) {
  const out = [];
  let i = css.indexOf('@media (max-width: 1023px)');
  while (i >= 0) {
    let depth = 0;
    let j = css.indexOf('{', i);
    const start = j;
    for (; j < css.length; j++) { if (css[j] === '{') depth++; else if (css[j] === '}') { depth--; if (!depth) break; } }
    out.push(css.slice(start + 1, j));
    i = css.indexOf('@media (max-width: 1023px)', j);
  }
  return out.join('\n');
}

test('RD28: explorer.css draws the three new classes to the drawing\'s values, its narrow rule included, with tokens alone and no motion', () => {
  const css = fs.readFileSync(CSS, 'utf8');
  const drawing = fs.readFileSync(DRAWING, 'utf8');
  const lineOf = (s) => drawing.split(NL).findIndex((l) => l.includes(s)) + 1;
  const wrong = [];
  // Each pair: the shared class, the drawing's rule it takes (RenameDeleteConcept.dc.html, the line cited), and the
  // declarations it must hold, value for value.
  const pairs = [
    ['.explorer-title-controls', '.rdc-ctls{', 35, ['display', 'flex-wrap', 'align-items', 'gap', 'margin-inline-start']],
    ['.explorer-rename-form', '.rdc-place{', 39, ['box-sizing', 'max-width', 'padding', 'display', 'flex-direction']],
    ['.explorer-rename-form', '.rdc-form{', 40, ['gap']],
    ['.explorer-blocked-reasons', '.rdc-reasons{', 63, ['list-style', 'margin', 'padding', 'display', 'flex-direction']],
    ['.explorer-blocked-reasons > li', '.rdc-reasons > li{', 64, ['display', 'grid-template-columns', 'align-items', 'gap', 'padding']],
  ];
  for (const [mine, theirs, line, props] of pairs) {
    if (lineOf(theirs) !== line) wrong.push(`the drawing's ${theirs.slice(0, -1)} stands at line ${line} (the plan cites it there); it is at ${lineOf(theirs)}`);
    const want = decls(ruleOf(drawing, theirs.slice(0, -1)));
    const got = decls(ruleOf(css, mine));
    if (!Object.keys(got).length) { wrong.push(`explorer.css has a rule for ${mine} (the drawing's ${theirs.slice(0, -1)}, line ${line})`); continue; }
    for (const p of props) if (got[p] !== want[p]) wrong.push(`${mine} { ${p}: ${want[p]} } as the drawing's line ${line}; got ${show(got[p])}`);
  }
  const li = decls(ruleOf(css, '.explorer-blocked-reasons > li'));
  if (Object.keys(li).length && li['min-height'] !== 'var(--control-h)' && li['min-height'] !== '44px') wrong.push(`.explorer-blocked-reasons > li is 44 px high (the drawing's line 64; var(--control-h), as story 7's rows); got ${show(li['min-height'])}`);
  if (Object.keys(li).length && !/var\(--tone-red-border\)/.test(li['border-top'] || '')) wrong.push(`.explorer-blocked-reasons > li has the red hairline over it (the drawing's line 64); got ${show(li['border-top'])}`);
  // The narrow rule: the drawing's lines 73 to 78.
  if (lineOf('@media (max-width: 1023px)') !== 73) wrong.push(`the drawing's narrow rule opens at line 73; it is at ${lineOf('@media (max-width: 1023px)')}`);
  const narrow = narrowOf(css);
  const ctlsNarrow = decls(ruleOf(narrow, '.explorer-title-controls'));
  if (ctlsNarrow['margin-inline-start'] !== 'calc(-1 * var(--space-2))') wrong.push(`under 1024 px, .explorer-title-controls { margin-inline-start: calc(-1 * var(--space-2)) } (the drawing's line 75); got ${show(ctlsNarrow['margin-inline-start'])}`);
  const liNarrow = decls(ruleOf(narrow, '.explorer-blocked-reasons > li'));
  if (liNarrow['grid-template-columns'] !== 'minmax(0,1fr)' && liNarrow['grid-template-columns'] !== 'minmax(0, 1fr)') wrong.push(`under 1024 px, .explorer-blocked-reasons > li takes one column (the drawing's line 77); got ${show(liNarrow['grid-template-columns'])}`);
  const rowNarrow = decls(ruleOf(narrow, '.explorer-title-row'));
  if (rowNarrow['flex-direction'] !== 'column') wrong.push('under 1024 px the title row stands in a column (the drawing\'s line 74)');
  // Tokens alone, no motion, in the story's own rules.
  const mine = ['.explorer-title-controls', '.explorer-rename-form', '.explorer-blocked-reasons'].map((s) => ruleOf(css, s) || '').join(';');
  const colors = mine.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\((?!var\()/g) || [];
  if (colors.length) wrong.push(`the new rules use tokens alone; got ${show(colors)}`);
  if (/transition|animation/.test(mine)) wrong.push('no motion in the new rules');
  assert(wrong.length === 0, `RD28 (${ADR} Decision 12; RenameDeleteConcept.dc.html lines 33 to 78): ${wrong.join('; ')}`);
});

// ── RS1 to RS3: firmware's concept follows the safety switch (story firmware-safety-switch #3) ──────────────────────

/** The deepest visible element whose words are `s`. */
function textNode(scope, s) {
  const hits = scope ? visibleAll(scope, (x) => flat(vtext(x)) === s) : [];
  return hits.find((x) => !hits.some((y) => y !== x && contains(x, y))) || null;
}
const FIRMWARE_SET = conceptPath('tk-set');
const setControls = () => [fill(one('CH12'), { concept: 'set' }), fill(one('CH13'), { concept: 'set' })];

test('RS1: with safety off, firmware\'s concept shows "Rename set" and "Delete set…" on its title row, for the owner and an admin; with no safety value it shows neither', async () => {
  const wrong = [];
  const want = setControls();
  // The guard, as RD2 holds it: with no safety value (the default context, locked), firmware's concept shows neither.
  await withPage({ at: FIRMWARE_SET }, async (p) => {
    const row = calls(p, 'page')[0];
    if (!visibleAll(p.env.tree, (x) => x.type === 'h1' && flat(vtext(x)) === 'set').length) wrong.push('with no safety value: the page shows set\'s head');
    if (!row || row.query.get('identity') !== 'true') wrong.push('with no safety value: the page read asks identity=true, so the row carries firmware and authorAs');
    if (headControls(p.env.tree).length) wrong.push(`with no safety value (locked): no control; got ${show(headControls(p.env.tree))}`);
  });
  for (const role of ['owner', 'admin']) {
    await withPage({ at: FIRMWARE_SET, role, safety: unlocked(role) }, async (p) => {
      if (!visibleAll(p.env.tree, (x) => x.type === 'h1' && flat(vtext(x)) === 'set').length) { wrong.push(`${role}, safety off: the page shows set's head`); return; }
      const got = headControls(p.env.tree);
      if (show(got) !== show(want)) wrong.push(`${role}, safety off: ${show(want)} (CH12, CH13), the controls an own concept shows; got ${show(got)}`);
      const box = controlsBox(p.env.tree);
      if (got.length && (!box || !renameControl(p.env.tree, 'set') || !contains(box, renameControl(p.env.tree, 'set')))) wrong.push(`${role}, safety off: the controls stand in div.explorer-title-controls, as cat's do`);
      if (writes(p).length) wrong.push(`${role}, safety off: no write as the page opens; got ${show(writes(p).map((c) => c.op))}`);
    });
  }
  assert(wrong.length === 0, `RS1 (story AC-6; ${SAFETY_ADR} § 3, conceptControls(role, row, locked): firmware's row with authorAs assistant, unlocked, gives rename and delete): ${wrong.join('; ')}`);
});

test('RS2: with safety off, the confirm card for deleting firmware\'s concept holds CH341\'s second form, the concept bold, after the list and before CH58; a dry run answering firmware: false holds no CH341', async () => {
  const wrong = [];
  const [forNode, forConcept] = words('CH341');
  const sentence = plain(fill(forConcept, { concept: 'set' }));
  const anyForm = [sentence, plain(fill(forNode, { name: 'set' }))];
  for (const firmware of [true, false]) {
    await withPage({ at: FIRMWARE_SET, safety: unlocked('owner'), answers: { dry: withFirmware(firmware) } }, async (p) => {
      const what = `firmware: ${firmware}`;
      const card = await openCard(p, 'set', `RS2 (${what})`);
      const d = calls(p, 'dry');
      // Re-aimed by story firmware-safety-switch #4 (ADR 0004 § 1a): the press's dry run accepts.
      if (d.length !== 1 || canon(d[0].body) !== canon({ concept: 'tk-set', dryRun: true, acceptBreaking: true })) wrong.push(`${what}: one dry run of { concept: tk-set, dryRun: true, acceptBreaking: true } (story firmware-safety-switch #4); got ${show(d.map((c) => c.body))}`);
      if (!card) { wrong.push(`${what}: the press opens the confirm card, explorer-confirm-card`); return; }
      const words58 = textNode(card, one('CH58'));
      if (!words58) wrong.push(`${what}: CH58 stands in the card`);
      if (!firmware) {
        if (anyForm.some((s) => flat(vtext(card)).includes(s))) wrong.push(`${what}: no CH341, since the dry run says the concept is not firmware's own; got ${show(flat(vtext(card)))}`);
        return;
      }
      const line = textNode(card, sentence);
      if (!line) { wrong.push(`${what}: the card holds CH341's second form, for a concept: ${show(sentence)}; got ${show(flat(vtext(card)))}`); return; }
      // The concept form holds the node form word for word, so look for the node form in what is left once the concept form is taken out.
      if (flat(vtext(card)).split(sentence).join('').includes(anyForm[1])) wrong.push(`${what}: not CH341's first form, which is for a node or a set`);
      const want = boldParts(fill(forConcept, { concept: 'set' }));
      if (show(bolds(line)) !== show(want)) wrong.push(`${what}: the concept is bold in CH341, as the words file marks it: ${show(want)}; got ${show(bolds(line))}`);
      const items = visibleAll(card, (x) => x.type === 'li');
      if (!items.length) wrong.push(`${what}: the card lists what goes (set's superset at least)`);
      else if (!before(p.env.tree, items[items.length - 1], line)) wrong.push(`${what}: CH341 stands after the list`);
      if (words58 && !before(p.env.tree, line, words58)) wrong.push(`${what}: CH341 stands before CH58`);
      if (calls(p, 'delete').length) wrong.push(`${what}: nothing is deleted before CH59`);
    });
  }
  assert(wrong.length === 0, `RS2 (story AC-7; ${SAFETY_ADR} § 6, "CH341": the confirm card reads the dry run's firmware): ${wrong.join('; ')}`);
});

test('RS3: firmware\'s concept rendered locked, then with locked false and version 1, gains "Rename set" and "Delete set…" in place, with no second list-concepts read', async () => {
  await withPage({ at: FIRMWARE_SET, safety: { role: 'owner' } }, async (p) => {
    const wrong = [];
    assert(visibleAll(p.env.tree, (x) => x.type === 'h1' && flat(vtext(x)) === 'set').length, 'RS3: the page shows set\'s head (the path under test ran)');
    if (headControls(p.env.tree).length) wrong.push(`locked (version 0): no control; got ${show(headControls(p.env.tree))}`);
    const listReads = () => p.f.calls.filter((c) => c.op === 'list-concepts').length;
    const readsBefore = listReads();
    await resafe(p, unlocked('owner', { version: 1 }));
    const got = headControls(p.env.tree);
    if (show(got) !== show(setControls())) wrong.push(`after the switch turns off: ${show(setControls())} (CH12, CH13), with no reload; got ${show(got)}`);
    if (listReads() !== readsBefore) wrong.push(`no second list-concepts read: the title row combines the row's firmware fact with locked on the client (${SAFETY_ADR} § 3); got ${listReads() - readsBefore} more`);
    if (!visibleAll(p.env.tree, (x) => x.type === 'h1' && flat(vtext(x)) === 'set').length) wrong.push('the page stays drawn, with no reading state');
    if (writes(p).length) wrong.push(`no write; got ${show(writes(p).map((c) => c.op))}`);
    assert(wrong.length === 0, `RS3 (story AC-5; ${SAFETY_ADR} § 1, the context's locked and version, and § 3): ${wrong.join('; ')}`);
  });
});

test('RS4: set\'s rename form, opened with safety off and typed into, stays open with what was typed when safety comes back on', async () => {
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1 }) }, async (p) => {
    const wrong = [];
    await openRename(p, 'set', 'RS4');
    await type(p, nameInput(p), 'collection');
    await type(p, pluralInput(p), 'collections');
    assert(nameInput(p) && nameInput(p).props.value === 'collection', `RS4: Name takes the typing (the path under test ran); got ${show(nameInput(p) && nameInput(p).props.value)}`);
    await resafe(p, { role: 'owner', version: 2 });
    if (!renameForm(p.env.tree)) wrong.push('the rename form stays open when safety comes back on');
    else {
      if (!nameInput(p) || nameInput(p).props.value !== 'collection') wrong.push(`Name keeps what was typed, collection; got ${show(nameInput(p) && nameInput(p).props.value)}`);
      if (!pluralInput(p) || pluralInput(p).props.value !== 'collections') wrong.push(`Plural keeps what was typed, collections; got ${show(pluralInput(p) && pluralInput(p).props.value)}`);
    }
    if (headControls(p.env.tree).length) wrong.push(`the title row loses its controls, as for firmware's concept with safety on (guide, "With safety off", P5); got ${show(headControls(p.env.tree))}`);
    if (writes(p).length) wrong.push(`nothing is sent; got ${show(writes(p).map((c) => c.op))}`);
    assert(wrong.length === 0, `RS4 (story AC-5; ${SAFETY_ADR} § 4, "An open form is never closed by a change"; guide decision 54): ${wrong.join('; ')}`);
  });
});

// ── RS5 to RS7: a lock that refuses, and a card that closes with its control (story 3's review round 1) ─────────────

/** A spy for the context's recheck: a function that counts its calls. */
function spy() { const f = () => { f.calls += 1; }; f.calls = 0; return f; }
const squash = (s) => String(s).replace(/\s+/g, '');
const LOCK_CONCEPT = refused(409, 'firmware-concept', { input: 'concept' });
/**
 * What is wrong with a lock refusal's panel, or null (ADR firmware-safety-switch/0003 §§ 5 and 6; guide, "A lock that
 * refuses"): in LockLine's root, the sentence `template` filled with `values`, then CH340 only when `ch340`, then CH330
 * as the line's one control, a button type="button", for the owner, or CH331 as text for an admin, and nothing else; its
 * bold as the words file marks it; and no CH54, no CH53 and no "Try again" in the panel.
 */
function lockPanelWrong(alert, template, values, { role = 'owner', ch340 = false } = {}) {
  if (!alert) return 'no panel with the role alert';
  const sentence = plain(fill(template, values));
  const lines = visibleAll(alert, (x) => hasClass(x, 'explorer-lock-line'));
  const line = lines.find((x) => squash(vtext(x)).startsWith(squash(sentence)));
  if (!line) return `a lock line (.explorer-lock-line, ${SAFETY_ADR} § 6) reading ${show(sentence)}; lock lines here: ${show(lines.map((x) => flat(vtext(x))))}; the panel reads ${show(flat(vtext(alert)))}`;
  const out = [];
  const parts = [sentence, ...(ch340 ? [one('CH340')] : []), role === 'admin' ? one('CH331') : one('CH330')];
  if (squash(vtext(line)) !== parts.map(squash).join('')) out.push(`the lock line reads the sentence${ch340 ? ', then CH340' : ''}, then ${role === 'admin' ? 'CH331' : 'CH330'}, and nothing else: ${show(parts.join(' '))}; got ${show(flat(vtext(line)))}`);
  const bs = buttonsIn(line);
  if (role === 'admin' && bs.length) out.push(`an admin's CH331 is plain text, with no control; got ${show(bs.map(nameOf))}`);
  if (role !== 'admin' && (bs.length !== 1 || nameOf(bs[0]) !== one('CH330') || bs[0].props.type !== 'button')) out.push(`the owner's CH330 is the line's one control, a button type="button"; got ${show(bs.map((b) => [b.props.type, nameOf(b)]))}`);
  const bold = boldParts(fill(template, values));
  if (show(bolds(line)) !== show(bold)) out.push(`the sentence's bold as the words file marks it: ${show(bold)}; got ${show(bolds(line))}`);
  if (flat(vtext(alert)).includes(one('CH54'))) out.push('no CH54: the lock sentence stands in its place');
  if (buttonNamed(alert, words('CH53')[0])) out.push(`no "${words('CH53')[0]}" (CH53)`);
  if (retryIn(alert)) out.push(`no "${words('X33')[0]}": the same change would be refused the same way (${SAFETY_ADR} § 5)`);
  return out.length ? out.join('; ') : null;
}
/** Type a new name into the open rename form and press its filled button. */
async function saveRename(p, what) {
  await type(p, nameInput(p), 'collection');
  await pause(p);
  const b = submitOf(p);
  assert(b, `${what}: the rename form has its filled button`);
  await press(p, b, 'the rename button');
  return p.env.tree;
}

test('RS5: set\'s rename refused firmware-concept reads CH339\'s second form under CH43, then CH330, with CH340 and a recheck only for a save sent while the page read safety off', async () => {
  const wrong = [];
  const forConcept = words('CH339')[1];
  const values = { concept: 'set' };
  const lockWrong = (p, what, o) => {
    if (calls(p, 'update').length !== 1) wrong.push(`${what}: guard: the save went, once; got ${calls(p, 'update').length}`);
    const panel = panelOf(renameForm(p.env.tree));
    if (!panel) { wrong.push(`${what}: the refusal stands in the form, role alert; the form reads ${show(renameForm(p.env.tree) && flat(vtext(renameForm(p.env.tree))))}`); return; }
    if (panel.title !== one('CH43')) wrong.push(`${what}: under its own title, "${one('CH43')}" (CH43); got ${show(panel.title)}`);
    const lw = lockPanelWrong(panel.alert, forConcept, values, o);
    if (lw) wrong.push(`${what}: CH339's second form${o.ch340 ? ', then CH340' : ''}, then ${o.role === 'admin' ? 'CH331' : 'CH330'}: ${lw}`);
  };
  // Decision 54: the form, opened with safety off and kept as safety comes back on (RS4), sends its save while the page
  // reads safety on.
  const recheck = spy();
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1, recheck }), answers: { update: LOCK_CONCEPT } }, async (p) => {
    await openRename(p, 'set', 'RS5');
    await resafe(p, { role: 'owner', version: 2, recheck });
    assert(renameForm(p.env.tree), 'RS5: guard: the rename form stays open as safety comes back on (RS4)');
    const before = recheck.calls;
    await saveRename(p, 'RS5');
    lockWrong(p, 'sent locked', { role: 'owner', ch340: false });
    if (recheck.calls !== before) wrong.push(`sent locked: no recheck: a lock refusal while the page reads safety on is expected (${SAFETY_ADR} § 5); it called ${recheck.calls - before} time(s)`);
  });
  // A save sent while the page read safety off: the switch has moved since, elsewhere.
  for (const role of ['owner', 'admin']) {
    const recheck2 = spy();
    await withPage({ at: FIRMWARE_SET, role, safety: unlocked(role, { recheck: recheck2 }), answers: { update: LOCK_CONCEPT } }, async (p) => {
      await openRename(p, 'set', 'RS5');
      const before = recheck2.calls;
      await saveRename(p, 'RS5');
      lockWrong(p, `sent unlocked, ${role}`, { role, ch340: true });
      if (recheck2.calls - before !== 1) wrong.push(`sent unlocked, ${role}: recheck once: the page had read safety off, so it reads the switch again (${SAFETY_ADR} § 5); it called ${recheck2.calls - before} time(s)`);
    });
  }
  assert(wrong.length === 0, `RS5 (story AC-12; ${SAFETY_ADR} § 5, "ChangeFailure ... firmware-concept: CH339"; guide decision 54): ${wrong.join('; ')}`);
});

test('RS6: the confirm card\'s dry run refused firmware-concept reads, under CH50, CH339\'s second form then CH330, with CH340 and a recheck only for a dry run sent while the page read safety off', async () => {
  const wrong = [];
  const forConcept = words('CH339')[1];
  const lockWrong = (p, what, c, o) => {
    const panel = panelOf(p.env.tree);
    if (!panel) { wrong.push(`${what}: the refusal stands in the card's place, role alert; the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`); return; }
    if (panel.title !== fill(one('CH50'), { name: c })) wrong.push(`${what}: under the card's title, "${fill(one('CH50'), { name: c })}" (CH50); got ${show(panel.title)}`);
    const lw = lockPanelWrong(panel.alert, forConcept, { concept: c }, o);
    if (lw) wrong.push(`${what}: CH339's second form${o.ch340 ? ', then CH340' : ''}, then ${o.role === 'admin' ? 'CH331' : 'CH330'}: ${lw}`);
    if (calls(p, 'delete').length) wrong.push(`${what}: nothing is deleted`);
  };
  // cat shows "Delete cat…" with safety on; its dry run meets a lock the page did not know of, sent while it read safety on.
  const recheck = spy();
  await withPage({ safety: { role: 'owner', recheck }, answers: { dry: LOCK_CONCEPT } }, async (p) => {
    const before = recheck.calls;
    await openCard(p, 'cat', 'RS6');
    if (calls(p, 'dry').length !== 1) wrong.push(`sent locked: guard: the press sent one dry run; got ${calls(p, 'dry').length}`);
    lockWrong(p, 'sent locked', 'cat', { role: 'owner', ch340: false });
    if (recheck.calls !== before) wrong.push(`sent locked: no recheck (${SAFETY_ADR} § 5); it called ${recheck.calls - before} time(s)`);
  });
  for (const role of ['owner', 'admin']) {
    const recheck2 = spy();
    await withPage({ at: FIRMWARE_SET, role, safety: unlocked(role, { recheck: recheck2 }), answers: { dry: LOCK_CONCEPT } }, async (p) => {
      const before = recheck2.calls;
      await openCard(p, 'set', 'RS6');
      lockWrong(p, `sent unlocked, ${role}`, 'set', { role, ch340: true });
      if (recheck2.calls - before !== 1) wrong.push(`sent unlocked, ${role}: recheck once (${SAFETY_ADR} § 5); it called ${recheck2.calls - before} time(s)`);
    });
  }
  assert(wrong.length === 0, `RS6 (story AC-12; ${SAFETY_ADR} § 5, "ChangeFailure ... firmware-concept: CH339"): ${wrong.join('; ')}`);
});

test('RS7: set\'s confirm card, open with safety off, closes when safety comes back on and its control goes: once safety is off again no card stands, "Delete set…" reads closed, and no second dry run is sent', async () => {
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1 }) }, async (p) => {
    const wrong = [];
    const card = await openCard(p, 'set', 'RS7');
    assert(card && rowsOf(card).length > 0, `RS7: guard: the press opens the confirm card and it lists set's parts; got ${show(card && flat(vtext(card)))}`);
    await resafe(p, { role: 'owner', version: 2 });
    if (confirmCard(p.env.tree)) wrong.push('the card goes with its control as safety comes back on');
    await resafe(p, unlocked('owner', { version: 3 }));
    const after = confirmCard(p.env.tree);
    if (after) wrong.push(`no card stands once safety is off again: it closed with its control, as a word's does (${SAFETY_ADR} § 4, useDeleteWord), and holds no old dry run; got ${show(flat(vtext(after)))}`);
    const dl = deleteControl(p.env.tree, 'set');
    if (!dl) wrong.push(`guard: "${fill(one('CH13'), { concept: 'set' })}" is back once safety is off again`);
    else if (String(dl.props['aria-expanded']) !== 'false') wrong.push(`"${fill(one('CH13'), { concept: 'set' })}" reads closed (aria-expanded false); got ${show(dl.props['aria-expanded'])}`);
    if (calls(p, 'dry').length !== 1) wrong.push(`no second dry run; got ${calls(p, 'dry').length}`);
    if (calls(p, 'delete').length) wrong.push('nothing is deleted');
    assert(wrong.length === 0, `RS7 (story AC-5; ${SAFETY_ADR} § 4, a confirm card follows its control, as useDeleteWord's does): ${wrong.join('; ')}`);
  });
});

// ── RS8 and RS9: a card that shows a lock refusal stays (story 3's review round 2, finding 15) ───────────────────────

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
const pageTitle = (tree) => (titleRow(tree) ? visibleAll(titleRow(tree), (x) => x.type === 'h1')[0] || null : null);
/**
 * What is wrong once the kept card's lock panel stands and the reader presses Esc in it, or null (Amendment 2, item 4):
 * the card closes, focus goes to the concept's title, which takes it (tabIndex -1), "Delete {c}…" stays gone, and
 * nothing is sent.
 */
async function escToTitle(p, c, panel) {
  const out = [];
  const sent = writes(p).length;
  const focused = p.focused.length;
  await key(p, panel.alert, 'Escape', 'Esc in the lock panel');
  if (panelOf(p.env.tree) || confirmCard(p.env.tree)) out.push('Esc closes the card');
  const t = pageTitle(p.env.tree);
  if (!t || t.props.tabIndex !== -1) out.push(`the title takes focus (tabIndex -1); got ${show(t && t.props.tabIndex)}`);
  if (p.focused.length === focused || !focusedOn(p, (f) => f.type === 'h1' && flat(vtext(f)) === c)) out.push(`focus goes to the title, "${c}", as "${fill(one('CH13'), { concept: c })}" is not drawn; got ${show(lastFocus(p) && [lastFocus(p).type, flat(vtext(lastFocus(p)))])}`);
  if (deleteControl(p.env.tree, c)) out.push(`"${fill(one('CH13'), { concept: c })}" stays gone`);
  if (writes(p).length !== sent) out.push(`nothing is sent; got ${show(writes(p).slice(sent).map((x) => x.kind))}`);
  return out.length ? out.join('; ') : null;
}

test('RS8: set\'s confirm card, its dry run refused firmware-concept while the page read safety off, keeps its lock panel when the re-read answers locked and "Delete set…" goes; Esc closes it, focus goes to the title, and nothing is sent', async () => {
  const wrong = [];
  const forConcept = words('CH339')[1];
  for (const role of ['owner', 'admin']) {
    const recheck = relock(role);
    await withPage({ at: FIRMWARE_SET, role, safety: unlocked(role, { version: 1, recheck }), answers: { dry: LOCK_CONCEPT } }, async (p) => {
      recheck.p = p;
      await openCard(p, 'set', `RS8 ${role}`);
      await calm(p);
      assert(calls(p, 'dry').length === 1, `RS8 ${role}: guard: the press sent one dry run; got ${calls(p, 'dry').length}`);
      assert(recheck.calls === 1, `RS8 ${role}: guard: the refusal, sent while the page read safety off, calls recheck once (${SAFETY_ADR} § 5); got ${recheck.calls}`);
      assert(!deleteControl(p.env.tree, 'set'), `RS8 ${role}: guard: the re-read answers locked (version 2) and the page follows, so "${fill(one('CH13'), { concept: 'set' })}" goes; the title row reads ${show(titleRow(p.env.tree) && flat(vtext(titleRow(p.env.tree))))}`);
      const panel = panelOf(p.env.tree);
      if (!panel) { wrong.push(`${role}: the card and its lock panel still stand once its control has gone, until the reader closes it (${SAFETY_ADR} Amendment 2, item 1); the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`); return; }
      if (panel.title !== fill(one('CH50'), { name: 'set' })) wrong.push(`${role}: under the card's title, "${fill(one('CH50'), { name: 'set' })}" (CH50); got ${show(panel.title)}`);
      const lw = lockPanelWrong(panel.alert, forConcept, { concept: 'set' }, { role, ch340: true });
      if (lw) wrong.push(`${role}: CH339's second form, then CH340, then ${role === 'admin' ? 'CH331' : 'CH330'}: ${lw}`);
      const ew = await escToTitle(p, 'set', panel);
      if (ew) wrong.push(`${role}: ${ew}`);
      if (calls(p, 'delete').length) wrong.push(`${role}: nothing is deleted`);
    });
  }
  assert(wrong.length === 0, `RS8 (story AC-12; ${SAFETY_ADR} Amendment 2, items 1 and 4; guide, "A lock that refuses"): ${wrong.join('; ')}`);
});

test('RS9: set\'s delete, sent while the page read safety off, is out when safety comes on and "Delete set…" goes: the card stays, and the panel its answer brings, a lock refusal or a 500, stands till Esc, which puts focus on the title', async () => {
  const wrong = [];
  const answers = [
    { what: 'refused firmware-concept', answer: LOCK_CONCEPT },
    { what: 'a 500', answer: R500 },
  ];
  for (const v of answers) {
    const h = hold();
    const recheck = relock('owner', 3);
    await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1, recheck }), answers: { delete: h } }, async (p) => {
      recheck.p = p;
      const card = await openCard(p, 'set', `RS9 ${v.what}`);
      assert(card && rowsOf(card).length > 0, `RS9 ${v.what}: guard: the press opens the confirm card and it lists set's parts; got ${show(card && flat(vtext(card)))}`);
      await confirm(p, 'set', `RS9 ${v.what}`);
      assert(calls(p, 'delete').length === 1, `RS9 ${v.what}: guard: "${fill(one('CH59'), { name: 'set' })}" sent the delete, once; got ${calls(p, 'delete').length}`);
      await resafe(p, { role: 'owner', version: 2, recheck });
      assert(!deleteControl(p.env.tree, 'set'), `RS9 ${v.what}: guard: safety comes on (version 2) and "${fill(one('CH13'), { concept: 'set' })}" goes`);
      if (!confirmCard(p.env.tree)) wrong.push(`${v.what}: the card stays while its delete is out, as its control goes (${SAFETY_ADR} Amendment 2, item 2)`);
      h.release(v.answer);
      await calm(p);
      await calm(p);
      const panel = panelOf(p.env.tree);
      if (!panel) { wrong.push(`${v.what}: the delete's answer decides, and its panel stands in the card's place, with the control gone (${SAFETY_ADR} Amendment 2, items 1 and 2); the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`); return; }
      if (!panel || panel.title !== (v.answer === LOCK_CONCEPT ? fill(one('CH50'), { name: 'set' }) : one('CH506'))) wrong.push(`${v.what}: under expected title; got ${show(panel && panel.title)}`);
      if (v.answer === LOCK_CONCEPT) {
        const lw = lockPanelWrong(panel.alert, words('CH339')[1], { concept: 'set' }, { role: 'owner', ch340: true });
        if (lw) wrong.push(`${v.what}: CH339's second form, then CH340, then CH330: ${lw}`);
      } else if (!panel.words.includes(one('CH52')) || !buttonNamed(panel.alert, one('CH507')) || retryIn(panel.alert)) wrong.push(`${v.what}: CH52 with "${one('CH507')}" and no "${words('X33')[0]}"; got ${show(panel.words)}`);
      const ew = await escToTitle(p, 'set', panel);
      if (ew) wrong.push(`${v.what}: ${ew}`);
      if (calls(p, 'delete').length !== 1) wrong.push(`${v.what}: one delete in all; got ${calls(p, 'delete').length}`);
    });
  }
  assert(wrong.length === 0, `RS9 (story AC-12; ${SAFETY_ADR} Amendment 2, items 1, 2 and 4): ${wrong.join('; ')}`);
});

test('RS10: set\'s delete, out as safety comes on and still out when it goes off again, answers a 500 with "Delete set…" drawn: safety on closes the card and moves no focus; once safety is off again no card stands', async () => {
  const wrong = [];
  const h = hold();
  const recheck = () => {};
  const locked = (version) => ({ role: 'owner', locked: true, on: true, version, recheck });
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1, recheck }), answers: { delete: h } }, async (p) => {
    await openCard(p, 'set', 'RS10');
    await confirm(p, 'set', 'RS10');
    assert(calls(p, 'delete').length === 1, `RS10: guard: "${fill(one('CH59'), { name: 'set' })}" sent the delete, once; got ${calls(p, 'delete').length}`);
    await resafe(p, locked(2));
    assert(!deleteControl(p.env.tree, 'set') && confirmCard(p.env.tree), `RS10: guard: safety comes on, "${fill(one('CH13'), { concept: 'set' })}" goes, and the card stays while its delete is out`);
    await resafe(p, unlocked('owner', { version: 3, recheck }));
    h.release(R500);
    await calm(p);
    await calm(p);
    const panel = panelOf(p.env.tree);
    assert(panel && panel.words.includes(one('CH52')) && deleteControl(p.env.tree, 'set'), `RS10: guard: the 500 (CH52) stands with the control drawn; got ${show(panel && panel.words)}`);
    const before = p.focused.length;
    await resafe(p, locked(4));
    if (deleteControl(p.env.tree, 'set')) wrong.push(`guard: "${fill(one('CH13'), { concept: 'set' })}" goes once safety is on`);
    if (confirmCard(p.env.tree) || panelOf(p.env.tree)) wrong.push(`the card, whose delete was still out when its control came back, is no longer kept, so its answer met with the control drawn closes with the control (${SAFETY_ADR} Amendment 2, items 3 and 5; review round 6, finding 25)`);
    if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2, item 3); it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
    await resafe(p, unlocked('owner', { version: 5, recheck }));
    await calm(p);
    await calm(p);
    if (!deleteControl(p.env.tree, 'set')) wrong.push(`guard: "${fill(one('CH13'), { concept: 'set' })}" comes back once safety is off again`);
    const back = confirmCard(p.env.tree) || (panelOf(p.env.tree) && panelOf(p.env.tree).alert);
    if (back) wrong.push(`with the control back, no card stands: the card showing the 500 was closed, not hidden (${SAFETY_ADR} Amendment 2, item 3; review round 8, finding 29); got ${show(flat(vtext(back)).slice(0, 120))}`);
    if (calls(p, 'delete').length !== 1) wrong.push(`one delete in all; got ${calls(p, 'delete').length}`);
  });
  assert(wrong.length === 0, `RS10 (${SAFETY_ADR} Amendment 2, items 3 and 5; review rounds 6 and 8, findings 25 and 29): ${wrong.join('; ')}`);
});

test('RS11: set\'s confirm card, reading its dry run, closes when safety comes on and its control goes, moving no focus; once safety is off again, and once the dry run answers, no card stands and no second dry run has gone', async () => {
  const wrong = [];
  const h = hold();
  const recheck = () => {};
  const locked = (version) => ({ role: 'owner', locked: true, on: true, version, recheck });
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1, recheck }), answers: { dry: h } }, async (p) => {
    await openCard(p, 'set', 'RS11');
    await calm(p);
    const card = confirmCard(p.env.tree);
    assert(card && !buttonNamed(card, fill(one('CH59'), { name: 'set' })) && rowsOf(card).length === 0, `RS11: guard: the card stands reading its dry run, with no list and no "${fill(one('CH59'), { name: 'set' })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 120))}`);
    const before = p.focused.length;
    await resafe(p, locked(2));
    await calm(p);
    if (deleteControl(p.env.tree, 'set')) wrong.push(`guard: "${fill(one('CH13'), { concept: 'set' })}" goes once safety is on`);
    if (confirmCard(p.env.tree) || panelOf(p.env.tree)) wrong.push(`the card, reading its dry run, closes with its control (${SAFETY_ADR} Amendment 2, item 3)`);
    if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2, item 3); it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
    await resafe(p, unlocked('owner', { version: 3, recheck }));
    await calm(p);
    if (!deleteControl(p.env.tree, 'set')) wrong.push(`guard: "${fill(one('CH13'), { concept: 'set' })}" is back once safety is off again`);
    const back = confirmCard(p.env.tree) || (panelOf(p.env.tree) && panelOf(p.env.tree).alert);
    if (back) wrong.push(`with the control back, no card stands: the card reading its dry run was closed, not hidden (${SAFETY_ADR} Amendment 2, item 3; review round 9, finding 30); got ${show(flat(vtext(back)).slice(0, 120))}`);
    h.release(null);
    await calm(p);
    await calm(p);
    const late = confirmCard(p.env.tree) || (panelOf(p.env.tree) && panelOf(p.env.tree).alert);
    if (late) wrong.push(`when the dry run answers, still no card stands: the closed card takes no answer (review round 9, finding 30); got ${show(flat(vtext(late)).slice(0, 120))}`);
    if (calls(p, 'dry').length !== 1) wrong.push(`no second dry run until a press; got ${calls(p, 'dry').length}`);
    if (calls(p, 'delete').length) wrong.push('nothing is deleted');
  });
  assert(wrong.length === 0, `RS11 (${SAFETY_ADR} Amendment 2, item 3; review round 9, finding 30): ${wrong.join('; ')}`);
});

test('RS12: set\'s card, closed with its control while its dry run was out: a press once safety is off again runs a new dry run, whose answer the card lists; the old one\'s answer, a lock refusal, is dropped', async () => {
  const wrong = [];
  const h = hold();
  const recheck = () => {};
  const locked = (version) => ({ role: 'owner', locked: true, on: true, version, recheck });
  // The card's first dry run is held; the next answers as the graph does.
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1, recheck }), answers: { dry: [h, null] } }, async (p) => {
    await openCard(p, 'set', 'RS12');
    await calm(p);
    await resafe(p, locked(2));
    await calm(p);
    assert(!deleteControl(p.env.tree, 'set') && !confirmCard(p.env.tree), `RS12: guard: safety comes on, "${fill(one('CH13'), { concept: 'set' })}" goes, and the card, reading its dry run, closes with it`);
    await resafe(p, unlocked('owner', { version: 3, recheck }));
    await calm(p);
    assert(deleteControl(p.env.tree, 'set') && !confirmCard(p.env.tree) && calls(p, 'dry').length === 1, `RS12: guard: safety goes off again, the control is back, no card stands, and the first dry run is still the only one; got ${calls(p, 'dry').length}`);
    await press(p, deleteControl(p.env.tree, 'set'), `"${fill(one('CH13'), { concept: 'set' })}"`);
    await calm(p);
    const reading = confirmCard(p.env.tree);
    if (!reading || rowsOf(reading).length || panelOf(p.env.tree)) wrong.push(`the press opens the card reading, with no list and no panel, while the old dry run is out; got ${show(reading && flat(vtext(reading)).slice(0, 120))}`);
    h.release(LOCK_CONCEPT);
    await calm(p);
    await calm(p);
    await calm(p);
    if (calls(p, 'dry').length !== 2) wrong.push(`the press runs a new dry run: the card closed with its control, so the old one belongs to a page that has changed (${SAFETY_ADR} Amendment 2, item 3: "a later press runs a new dry run"; review round 10, finding 31); got ${calls(p, 'dry').length} dry runs in all`);
    const pan = panelOf(p.env.tree);
    if (pan) wrong.push(`the old dry run's answer, a lock refusal, is dropped: no panel stands with safety off (review round 10, finding 31); got ${show(pan.words.slice(0, 160))}`);
    const card = confirmCard(p.env.tree);
    if (!card || !rowsOf(card).length || !buttonNamed(card, fill(one('CH59'), { name: 'set' }))) wrong.push(`the card lists the new dry run's answer, with "${fill(one('CH59'), { name: 'set' })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 160))}`);
    if (calls(p, 'delete').length) wrong.push('nothing is deleted');
  });
  assert(wrong.length === 0, `RS12 (${SAFETY_ADR} Amendment 2, item 3; review round 10, finding 31): ${wrong.join('; ')}`);
});

test('RS13: set\'s card, closed by the reader while its dry run is out: after safety comes on and goes off again, a press runs a new dry run once that one answers, and the card lists the new answer; the old one\'s, a lock refusal, is dropped', async () => {
  const wrong = [];
  const h = hold();
  const recheck = () => {};
  const locked = (version) => ({ role: 'owner', locked: true, on: true, version, recheck });
  // The card's first dry run is held; the next answers as the graph does.
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1, recheck }), answers: { dry: [h, null] } }, async (p) => {
    await openCard(p, 'set', 'RS13');
    await calm(p);
    await press(p, deleteControl(p.env.tree, 'set'), `"${fill(one('CH13'), { concept: 'set' })}", to close`);
    await calm(p);
    assert(!confirmCard(p.env.tree), 'RS13: guard: the control again closes the card, its dry run still out');
    await resafe(p, locked(2));
    await calm(p);
    await resafe(p, unlocked('owner', { version: 3, recheck }));
    await calm(p);
    assert(deleteControl(p.env.tree, 'set') && !confirmCard(p.env.tree) && calls(p, 'dry').length === 1, `RS13: guard: safety comes on and goes off again, the control is back, no card stands, and the first dry run is still the only one; got ${calls(p, 'dry').length}`);
    await press(p, deleteControl(p.env.tree, 'set'), `"${fill(one('CH13'), { concept: 'set' })}"`);
    await calm(p);
    const reading = confirmCard(p.env.tree);
    if (!reading || rowsOf(reading).length || panelOf(p.env.tree)) wrong.push(`the press opens the card reading, with no list and no panel, while the old dry run is out; got ${show(reading && flat(vtext(reading)).slice(0, 120))}`);
    h.release(LOCK_CONCEPT);
    await calm(p);
    await calm(p);
    await calm(p);
    if (calls(p, 'dry').length !== 2) wrong.push(`once the old dry run answers, the press runs its own, so the card never lists an answer sent before it opened (one rule for every press; review round 11, finding 33); got ${calls(p, 'dry').length} dry runs in all`);
    const pan = panelOf(p.env.tree);
    if (pan) wrong.push(`the old dry run's answer, a lock refusal, is dropped: no panel stands with safety off (review round 11, finding 33); got ${show(pan.words.slice(0, 160))}`);
    const card = confirmCard(p.env.tree);
    if (!card || !rowsOf(card).length || !buttonNamed(card, fill(one('CH59'), { name: 'set' }))) wrong.push(`the card lists the new dry run's answer, with "${fill(one('CH59'), { name: 'set' })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 160))}`);
    if (calls(p, 'delete').length) wrong.push('nothing is deleted');
  });
  assert(wrong.length === 0, `RS13 (${SAFETY_ADR} Amendment 2, item 3; review round 11, finding 33): ${wrong.join('; ')}`);
});

test('RS14: a press waiting for an old dry run sends nothing once the reader has left set\'s page: the toast on cat\'s page stays, and no second dry run for set goes', async () => {
  const wrong = [];
  const h = hold();
  const recheck = () => {};
  const locked = (version) => ({ role: 'owner', locked: true, on: true, version, recheck });
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1, recheck }), answers: { dry: [h, null] } }, async (p) => {
    await openCard(p, 'set', 'RS14');
    await calm(p);
    await resafe(p, locked(2));
    await calm(p);
    await resafe(p, unlocked('owner', { version: 3, recheck }));
    await calm(p);
    assert(deleteControl(p.env.tree, 'set') && !confirmCard(p.env.tree), 'RS14: guard: the card closed with its control, which is back once safety is off again');
    await press(p, deleteControl(p.env.tree, 'set'), `"${fill(one('CH13'), { concept: 'set' })}"`);
    await calm(p);
    assert(confirmCard(p.env.tree) && calls(p, 'dry').length === 1, `RS14: guard: the press opens the card, which waits for the old dry run; got ${calls(p, 'dry').length} dry runs`);
    p.router.go(CAT);
    await calm(p);
    await rename(p, 'barn cat', undefined, 'RS14');
    await calm(p);
    await calm(p);
    const before = toastOf(p.env.tree);
    assert(before, 'RS14: guard: on cat\'s page, the rename shows its toast');
    const words = flat(vtext(before));
    h.release(null);
    await calm(p);
    await calm(p);
    await calm(p);
    const sets = calls(p, 'dry').filter((c) => c.body && c.body.concept === 'tk-set');
    if (sets.length !== 1) wrong.push(`the press sends nothing once its page has gone: one dry run for set in all (review round 11, finding 32); got ${show(sets.map((c) => c.body))}`);
    const after = toastOf(p.env.tree);
    if (!after || flat(vtext(after)) !== words) wrong.push(`the toast on cat's page stays until the reader closes it, makes another change or leaves (guide, the toast; review round 11, finding 32); got ${show(after && flat(vtext(after)).slice(0, 120))}`);
    if (calls(p, 'delete').length) wrong.push('nothing is deleted');
  });
  assert(wrong.length === 0, `RS14 (review round 11, finding 32): ${wrong.join('; ')}`);
});

/** A toast standing in for a change made elsewhere on the page (review round 12, finding 35). */
const standIn = (p, what) => { p.toaster.show({ template: `**Saved.** ${what}, a stand-in for another change.`, name: 'set' }); };

test('RS15: a press that waits for the dry run out takes the toast away as it is pressed, and a toast shown while it waits stays: its own dry run, sent once the old one answers, keeps it', async () => {
  const wrong = [];
  const h = hold();
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1, recheck: () => {} }), answers: { dry: [h, null] } }, async (p) => {
    await openCard(p, 'set', 'RS15');
    await press(p, deleteControl(p.env.tree, 'set'), `"${fill(one('CH13'), { concept: 'set' })}", to close`);
    assert(!confirmCard(p.env.tree) && calls(p, 'dry').length === 1, 'RS15: guard: the control again closes the card, its dry run still out');
    standIn(p, 'First');
    await calm(p);
    assert(toastOf(p.env.tree), 'RS15: guard: the stand-in toast shows');
    await press(p, deleteControl(p.env.tree, 'set'), `"${fill(one('CH13'), { concept: 'set' })}", again`);
    await calm(p);
    assert(confirmCard(p.env.tree) && calls(p, 'dry').length === 1, `RS15: guard: the press opens the card, which waits for the old dry run; got ${calls(p, 'dry').length} dry runs`);
    const first = toastOf(p.env.tree);
    if (first) wrong.push(`the press is the next change, so it takes the toast away as it is pressed, as a press with no dry run out does (guide, the toast; review round 12, finding 35); got ${show(flat(vtext(first)).slice(0, 120))}`);
    standIn(p, 'Second');
    await calm(p);
    const words = toastOf(p.env.tree) && flat(vtext(toastOf(p.env.tree)));
    assert(words, 'RS15: guard: a toast shown while the press waits shows');
    h.release(null);
    await calm(p);
    await calm(p);
    await calm(p);
    if (calls(p, 'dry').length !== 2) wrong.push(`once the old dry run answers, the press sends its own; got ${calls(p, 'dry').length} dry runs in all`);
    const after = toastOf(p.env.tree);
    if (!after || flat(vtext(after)) !== words) wrong.push(`the toast shown while the press waited stays once its dry run goes: the press took the toast away already (review round 12, finding 35); got ${show(after && flat(vtext(after)).slice(0, 120))}`);
    const card = confirmCard(p.env.tree);
    if (!card || !rowsOf(card).length || !buttonNamed(card, fill(one('CH59'), { name: 'set' }))) wrong.push(`the card lists its own dry run's answer, with "${fill(one('CH59'), { name: 'set' })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 160))}`);
    if (calls(p, 'delete').length) wrong.push('nothing is deleted');
  });
  assert(wrong.length === 0, `RS15 (review round 12, finding 35): ${wrong.join('; ')}`);
});

test('RS16: set\'s card opened three times while the first dry run is out: once it answers, one new dry run goes, the last press\'s, and the card lists its answer', async () => {
  const wrong = [];
  const h = hold();
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner', { version: 1, recheck: () => {} }), answers: { dry: [h, null] } }, async (p) => {
    await openCard(p, 'set', 'RS16');
    for (const step of ['to close', 'to open again', 'to close again', 'to open a third time']) {
      await press(p, deleteControl(p.env.tree, 'set'), `"${fill(one('CH13'), { concept: 'set' })}", ${step}`);
      await calm(p);
    }
    assert(confirmCard(p.env.tree) && calls(p, 'dry').length === 1, `RS16: guard: the card stands again, and the first dry run is still the only one; got ${calls(p, 'dry').length}`);
    h.release(null);
    await calm(p);
    await calm(p);
    await calm(p);
    await calm(p);
    if (calls(p, 'dry').length !== 2) wrong.push(`once the first dry run answers, only the last press sends its own; a press that a later one replaced while it waited sends nothing (review round 12, finding 36); got ${calls(p, 'dry').length} dry runs in all`);
    const card = confirmCard(p.env.tree);
    if (!card || !rowsOf(card).length || !buttonNamed(card, fill(one('CH59'), { name: 'set' }))) wrong.push(`the card lists the new dry run's answer, with "${fill(one('CH59'), { name: 'set' })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 160))}`);
    if (panelOf(p.env.tree)) wrong.push(`no panel; got ${show(panelOf(p.env.tree).words.slice(0, 160))}`);
  });
  assert(wrong.length === 0, `RS16 (review round 12, finding 36): ${wrong.join('; ')}`);
});

// ── RDL1 to RDL3: the load-bearing confirm (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 1a) ──────

const LB_ADR = 'ADR firmware-safety-switch/0004';
const blockOf = (scope) => (scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-load-bearing'))[0] || null : null);
const filledIn = (scope) => buttonsIn(scope).filter((b) => b.props['data-ds'] === 'Button' && b.props['data-variant'] === 'primary');

test('RDL1: the press\'s dry run sends { concept, dryRun: true, acceptBreaking: true }', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openCard(p, 'cat', 'RDL1');
    const d = calls(p, 'dry');
    const want = { concept: 'tk-cat', dryRun: true, acceptBreaking: true };
    if (d.length !== 1) wrong.push(`guard: the press sends one dry run; got ${d.length}`);
    else if (canon(d[0].body) !== canon(want)) wrong.push(`the dry run sends ${show(want)}; got ${show(d[0].body)}`);
    if (calls(p, 'delete').length) wrong.push('nothing is deleted');
    assert(wrong.length === 0, `RDL1 (story AC-1; ${LB_ADR} § 1a): ${wrong.join('; ')}`);
  });
});

test('RDL2: a dry run naming loadBearing concept: under CH55 the block, CH342\'s second form with the concept bold, then CH343\'s first sentence; the list, CH341 and CH58; the filled "Delete set anyway", then Keep', async () => {
  const wrong = [];
  const c = 'set';
  const filled342 = fill(words('CH342')[1], { concept: c });
  const filled343 = fill(words('CH343')[0], { concept: c });
  const lines = [plain(filled342), plain(filled343)];
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner'), answers: { dry: withLoadBearing('concept') } }, async (p) => {
    const card = await openCard(p, c, 'RDL2');
    if (!card) { wrong.push(`the press opens the confirm card (explorer-confirm-card); the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`); return; }
    const title = visibleAll(card, (x) => /^h[1-6]$/.test(x.type) && flat(vtext(x)) === fill(one('CH55'), { name: c }))[0] || null;
    if (!title) wrong.push(`the title "${fill(one('CH55'), { name: c })}" (CH55)`);
    const block = blockOf(card);
    if (!block) { wrong.push(`the load-bearing block (.explorer-load-bearing) under the title, reading ${show(lines)}; the card reads ${show(flat(vtext(card)))}`); return; }
    const ps = visibleAll(block, (x) => x.type === 'p');
    if (show(ps.map((x) => flat(vtext(x)))) !== show(lines)) wrong.push(`the block's lines, each a p, in order: ${show(lines)}; got ${show(ps.map((x) => flat(vtext(x))))}`);
    const wantBold = [...boldParts(filled342), ...boldParts(filled343)];
    if (show(bolds(block)) !== show(wantBold)) wrong.push(`the concept stands bold where the words file marks it: ${show(wantBold)}; got ${show(bolds(block))}`);
    if (title && !before(p.env.tree, title, block)) wrong.push('the block stands under the title');
    const lead = textNode(card, fill(one('CH56'), { name: c }));
    const list = visibleAll(card, (x) => x.type === 'ul')[0] || null;
    if (!lead || !list) wrong.push(`the list follows, led by "${fill(one('CH56'), { name: c })}" (CH56)`);
    else if (!(before(p.env.tree, block, lead) && before(p.env.tree, lead, list))) wrong.push('the block stands before CH56 and the list');
    const ch341 = textNode(card, plain(fill(words('CH341')[1], { concept: c })));
    const ch58 = textNode(card, one('CH58'));
    if (!ch341) wrong.push(`CH341's second form, for a concept, after the list; the card reads ${show(flat(vtext(card)))}`);
    else if (list && !before(p.env.tree, list, ch341)) wrong.push('CH341 stands after the list');
    if (!ch58) wrong.push('CH58');
    else if (ch341 && !before(p.env.tree, ch341, ch58)) wrong.push('CH58 follows CH341');
    const anyway = fill(one('CH344'), { name: c });
    const filled = filledIn(card);
    if (filled.length !== 1 || nameOf(filled[0]) !== anyway) wrong.push(`the card's one filled button reads "${anyway}" (CH344); got ${show(filled.map(nameOf))}`);
    if (buttonNamed(card, fill(one('CH59'), { name: c }))) wrong.push(`no "${fill(one('CH59'), { name: c })}" (CH59): CH344 stands in its place`);
    const keep = buttonNamed(card, fill(one('CH60'), { name: c }));
    if (!keep) wrong.push(`"${fill(one('CH60'), { name: c })}" (CH60)`);
    else if (filled[0] && !before(p.env.tree, filled[0], keep)) wrong.push('CH60 follows CH344');
    if (all(card, (x) => isNode(x) && (hasClass(x, 'explorer-failure') || /destructive|danger/.test(String(x.props.className || '')))).length || alertOf(p.env.tree)) wrong.push('no red and no alert');
    if (calls(p, 'delete').length) wrong.push('nothing is deleted before CH344');
  });
  assert(wrong.length === 0, `RDL2 (story AC-1 and AC-12; ${LB_ADR} § 1a; guide, "Story 4: the load-bearing confirm"): ${wrong.join('; ')}`);
});

test('RDL3: "Delete set anyway" sends { concept, acceptBreaking: true } and lands on the Concepts page; a concept with no loadBearing sends { concept } alone', async () => {
  const wrong = [];
  const c = 'set';
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner'), answers: { dry: withLoadBearing('concept'), delete: withLoadBearing('concept') } }, async (p) => {
    const card = await openCard(p, c, 'RDL3');
    const anyway = fill(one('CH344'), { name: c });
    const b = card && buttonNamed(card, anyway);
    if (!b) { wrong.push(`the confirm card holds "${anyway}" (CH344); its buttons: ${show(card ? buttonsIn(card).map(nameOf) : null)}`); return; }
    await press(p, b, `"${anyway}"`);
    await calm(p);
    const d = calls(p, 'delete');
    if (d.length !== 1 || canon(d[0].body) !== canon({ concept: 'tk-set', acceptBreaking: true })) wrong.push(`CH344 sends one delete of { concept, acceptBreaking: true }, since its dry run named loadBearing; got ${show(d.map((x) => x.body))}`);
    if (p.router.location().pathname !== CONCEPTS) wrong.push(`deleted: the Explorer opens the Concepts page, as any concept's delete; it is at ${p.router.here()}`);
  });
  await withPage({ at: FIRMWARE_SET, safety: unlocked('owner'), answers: { dry: withFirmware(true) } }, async (p) => {
    await openCard(p, c, 'RDL3');
    await confirm(p, c, 'RDL3 (no loadBearing)');
    const d = calls(p, 'delete');
    if (d.length !== 1 || canon(d[0].body) !== canon({ concept: 'tk-set' }) || Object.prototype.hasOwnProperty.call(d[0].body || {}, 'acceptBreaking')) wrong.push(`with no loadBearing, CH59 sends { concept } alone, no acceptBreaking key; got ${show(d.map((x) => x.body))}`);
  });
  assert(wrong.length === 0, `RDL3 (story AC-2 and AC-5; ${LB_ADR} § 1a): ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #11: rename a concept, and delete one${NL}`);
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
