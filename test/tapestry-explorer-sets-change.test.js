'use strict';
/**
 * tapestry-explorer-change #9: make a set, put it under another set, take it out, and delete an empty one, from a
 * concept's Sets tab, rendered in Node from the outside. Who sees "New set" (CH10), "Change where {name} sits" (CH110)
 * and "Delete {name}…" (CH111), and on which rows; the form of a new set (CH103 to CH109) with its set chooser (CH104,
 * CH143); the card "Where {name} sits" (CH112 to CH121); delete (CH55 to CH60, CH50, CH122 to CH126, CH140); and the
 * looks in source.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/9-sets.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0009-sets.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/9-sets.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-relationships-change.test.js's (the stand-in router that keeps a
 * navigation's state, the design system's Button and Card, the window, the tree readers, the recorded focus and the
 * stand-in for ExplorerPage with its toast), copied as each page suite copies it, with its fake graph replaced. fetch
 * answers, by kind:
 *   - 'page'     GET  list-concepts with concept     the concept dog, tk-dog
 *   - 'sets'     GET  list-sets                      every set a walk from dog's superset reaches, by tapestryKey
 *   - 'links'    GET  list-set-links                 the same rows' facts: kind, core, deleteRefused, links
 *   - 'create'   POST create-set                     created under the parent, or already-exists for a name it holds
 *   - 'link'     POST link-set                       linked, or already-linked
 *   - 'unlink'   POST unlink-set                     unlinked (reached or not), already-unlinked, or the refusals
 *   - 'dry'      POST delete-set, dryRun true        would-delete, blocked, or deleteRefused's code
 *   - 'delete'   POST delete-set                     deleted, or already-gone
 *
 * dog's superset, dogs (tk-dogs), holds working dogs (3 elements), show dogs, firmware breeds (a link firmware made;
 * delete-set refuses firmware-node), peer pack (another author's set whose letter claims its link; not-own-node) and
 * dog cards (a card set, kind other). working dogs holds herding dogs (empty), show dogs (so show dogs sits in two
 * sets) and puppies' superset, another concept's (core), which holds tiny dogs.
 *
 *   ST1  the owner and an admin: the head row, tabIndex -1, CP4 at its left and CH10, a text control, as its last
 *        child; one read of list-set-links; CH110 then CH111 in the row's last cell, explorer-set-controls, after
 *        "Preview", on working dogs, herding dogs and show dogs; CH110 alone on firmware breeds and peer pack; nothing
 *        on dogs, dog cards, puppies' superset or tiny dogs
 *   ST2  a signed-in reader and a reader with no role: no CH10, no row control, no links read; while the links read is
 *        out, and after it failed, CH10 and no row control; the controls come once it answers
 *   ST3  the form: under the head, above the table; CH103; focus in Name; CH10 not drawn; Name with CH16; CH17 with
 *        the slug in mono; Description a text area; CH104 reading dogs; the filled CH105, then Cancel; Cancel sends
 *        nothing and focus returns to CH10
 *   ST4  the set chooser: CH30's filter; dogs first with "superset", then the concept's own sets by name, each with
 *        its key cut to 8 in mono; none of dog cards, puppies' superset or tiny dogs; CH143; the filter narrows; a
 *        choice closes it and the button reads and is named CH104 then the choice; Esc closes it
 *   ST5  making: one JSON POST of create-set { parent, name } and description when typed; CH32's "Making {name}…" with
 *        the form's controls disabled; created: the form closes, both reads again, the row shows, focus on CH10, the
 *        toast CH106 with "Open {name}", "See the change" and "Close"; already-exists: CH107 with "Open {name}" and
 *        "Close" alone
 *   ST6  an empty name sends nothing; bad-name CH108 and bad-description CH109 under their fields with aria-invalid,
 *        aria-describedby and focus; held CH47 naming dog; a 500 and a failed fetch CH52 with Try again, which sends
 *        the same body; unreached-parent CH54; a 401 to the gate; never the operation's words
 *   ST7  CH110 opens the card in a row of its own under the row, one cell across, titled CH112 (an h3), which takes
 *        focus; CH110 open; one line per holder, a link, with CH113 where the facts allow; firmware breeds' and peer
 *        pack's lines with none; CH114; CH110 again closes it and focus returns; one row card at a time
 *   ST8  CH114's chooser leaves out the set and its holders; a choice sends link-set { set, parent } at once; while it
 *        goes the card's controls are aria-disabled and a second press sends nothing; linked: both reads again, the
 *        card stays open with the new line, CH115 with "See the change" and "Close", focus still on CH114, which was
 *        never disabled; already-linked: CH159 with "Close" alone
 *   ST9  CH113 sends unlink-set { set, parent } at once; unlinked and reached: CH116; unlinked and not reached: CH117
 *        with "Delete {name}…" before "See the change", the row stays with X148 and its controls, and the toast's
 *        control opens the delete confirm; focus on the card's title after each take-out; the card reads X148 for a set
 *        in no set, open or opened again; already-unlinked: CH160 with "Close" alone
 *   ST10 refused, the card is the panel alone (role alert, focused), CH118: not-empty CH119 with "3 elements and 3 sets"
 *        and CH114; firmware-link CH333 (CH120's place since firmware-safety-switch #3), followed by CH330 for the owner
 *        and CH331 for an admin, and peer-link CH121, after which that line has no CH113; held CH47; a 500 CH52 with Try
 *        again; another code CH54; a 401 to the gate; a later success takes the panel away
 *   ST11 CH111 sends one dry run { set, dryRun: true } (story firmware-safety-switch #4 re-aims it: { set, dryRun: true,
 *        acceptBreaking: true }) and opens the confirm in the row under it: an h3 CH55, focused;
 *        CH111 open; CH56, the parent link and CH142; past 10 rows CH57; CH58; CH59 and CH60; CH60 and Esc close it
 *        and focus returns to CH111
 *   ST12 blocked: the panel titled CH50 with its sentence, one line per code in order, counts added up (CH122 to
 *        CH125, each in its form for more than one, and for one), no delete button
 *   ST13 CH59 sends { set } alone; deleted: the card closes, both reads again, the row is gone, CH126 with "See the
 *        change" and "Close", focus on the head row; already-gone: CH140 with "Close" alone; refused: CH50's title
 *        over CH54, CH52 with Try again, or CH47
 *   ST14 explorer.css's rules for the head row, the controls cell, the where card (a hairline border, --radius-lg,
 *        gap --space-3, lines of 44 px between hairlines) and the narrow rule (the controls cell across the row from
 *        its start, an empty one not drawn), tokens only and no motion; the four new files; ExplorerTable draws no extra cell or row for a table that passes neither
 *        rowEnd nor rowAfter
 *   ST15 the table's class for the narrow rule; the controls after the row's links and "Preview" in the tab order;
 *        focus kept on the head row when the tab reads again; a refused panel gone once its card closes
 *   ST16 a second CH111 while a dry run is out: nothing more is sent until the first answers, then the second row's
 *        dry run goes and its card reads its own answer (review 1)
 *
 * EXPECTED at Test Design: ST1 and ST3 to ST13 fail at the first missing control ("New set" is not on the page, or a
 * row has no "Change where {name} sits"); ST2's reader cases pass as guards and its writer cases fail; ST14 and ST15
 * at the first missing CSS rule or file.
 *
 * Story firmware-safety-switch #3, the switch and firmware's controls in the Explorer
 * (engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md; ADR
 * firmware-safety-switch/0003; plan 3-explorer-switch-and-firmware-controls.test-plan.md), re-aims ST10's firmware-link:
 * CH120 retires, and CH333 stands in its place, followed by CH330 as a button for the owner or CH331 as text for an
 * admin. open() takes o.safety: the stand-in for ExplorerPage then wraps its outlet in FirmwareSafetyContext.Provider
 * with the value { ...DEFAULT_SAFETY, ...o.safety }, loading FirmwareSafetyContext.jsx only then, and p.setSafety(next)
 * gives the provider a new value, as its state changes. A case with no safety value runs as before: the default context
 * is locked, today's Explorer. It adds:
 *   SS1  a take-out refused firmware-link: sent while the page read safety off, CH333, then CH340, then CH330 as a
 *        button, and recheck() called once; sent while it read safety on, CH333 and CH330, no CH340 and no recheck()
 *   SS2  version 1 reads list-set-links again, and a line hidden after a firmware-link refusal takes CH113 again once
 *        the new read answers firmware false
 *   SS3  CH111 on one of firmware's own sets, whose dry run answers would-delete with firmware true: CH341's first form
 *        after the list and before CH58; with firmware false, no CH341
 *   SS4  a dry run refused load-bearing: "{name} is not deleted" (CH50) over CH54, load-bearing under CH53, nothing
 *        deleted (re-aimed by story 4, below: that panel goes)
 *
 * EXPECTED NOW (pre-implementation): ST10 (its firmware-link part), SS1 and SS2 fail at the missing
 * FirmwareSafetyContext.jsx, which a case that passes a safety value loads; SS3 fails at the missing CH341. SS4 passes
 * now, as a guard: a set's refused dry run already shows CH54 under CH50 (ADR firmware-safety-switch/0003, finding 3).
 * Every other case passes, run with no safety value.
 *
 * Story 3's review round 1 (finding 1; ADR firmware-safety-switch/0003 § 5's table, "ChangeFailure": CH339) adds:
 *   SS5  firmware breeds' dry run refused firmware-node: in the card's place under CH50, CH339's first form, then CH340
 *        only for a dry run sent while the page read safety off, then CH330 as a button for the owner or CH331 as text
 *        for an admin, in the lock line; no CH54, no CH53 and no "Try again"; recheck() called once for a dry run sent
 *        while the page read safety off, and never for one sent while it read safety on
 *
 * EXPECTED NOW (review round 1, before its fixes): SS5 fails at the panel, which reads CH54 with the code under CH53.
 *
 * Story 3's review round 2 (findings 15 and 16; ADR firmware-safety-switch/0003 Amendment 2) adds two cases whose
 * switch really moves: the safety value turns locked with its version raised, and the tab follows, reading
 * list-set-links again, which then answers deleteRefused firmware-node for firmware breeds:
 *   SS6  firmware breeds' dry run, sent while the page read safety off, refused firmware-node; recheck() turns safety on
 *        (version 2) and "Delete firmware breeds…" goes; the card's panel still stands, CH339's first form, then CH340,
 *        then CH330 for the owner or CH331 for an admin; Esc closes it, focus goes to the head row, nothing is sent
 *   SS7  firmware breeds' card, open with safety off and listing what goes, closes when safety comes on (version 2) and
 *        its control goes; once safety is off again (version 3) no card stands, CH111 reads closed (aria-expanded
 *        false), no second dry run has gone, and a press sends a new one
 *   SS8  firmware breeds' delete, out when safety comes on (version 2) and its control goes: the card stays until the
 *        answer, which decides (Amendment 2 item 2): a 500's panel, CH50 over CH52, stands until Esc, which puts focus
 *        on the head row; deleted closes the card with CH126 and focus on the head row
 *   SS9  (review round 4, nit 20) firmware breeds' delete, out when safety comes on, answers a 500 while its control is
 *        gone; safety goes off and on again: the 500's panel still stands, until Esc puts focus on the head row
 *        (Amendment 2 item 2: a panel the held delete's answer brings stays until Esc)
 *   SS10 (review round 5, finding 22) after SS9's kept 500 panel, safety off: working dogs' card opens, then firmware
 *        breeds' again, asking to confirm; safety on closes it, moving no focus (item 5: a new card starts unkept)
 *   SS11 (review round 5, finding 23) after SS9's kept 500 panel, safety off: Try again sends a new delete, whose 500
 *        is met with the control drawn; safety on closes the card, moving no focus (item 5: a new send starts unkept)
 *   SS12 (review round 5, finding 24's rule) a 500 met with the control drawn; Try again; safety on while the retry is
 *        out keeps the card; the retry's 500 then stands until Esc (items 2 and 5)
 *   SS13 (review round 6, finding 25) firmware breeds' delete, out when safety comes on, still out when it goes off
 *        again, answers a 500 with the control drawn; safety on closes the card, moving no focus (items 3 and 5).
 *        Review round 9 (finding 30) adds a last step: once safety is off again and the control is back, no card
 *        stands: the card showing the 500 was closed, not hidden (item 3)
 *   SS14 (review round 6, finding 25) after SS9's kept 500 panel, Try again with the control still gone; its 500
 *        stands, and stays through safety off and on, until Esc puts focus on the head row (items 2, 4 and 5)
 *   SS15 (review round 9, finding 30) firmware breeds' card, reading its dry run, closes when safety comes on, moving
 *        no focus; once safety is off again, and once the held dry run answers, no card stands and no second dry run
 *        has gone: closed, not hidden (item 3)
 *   SS16 (review round 10, finding 31) firmware breeds' card closes with its control while its dry run is out; safety
 *        goes off again; a press runs a new dry run, whose answer the card lists, and the old one's answer, a lock
 *        refusal, is dropped (item 3: "a later press runs a new dry run")
 *   SS17 (review round 12, finding 35) a CH111 that waits for another row's dry run takes the toast away as it is
 *        pressed; a toast shown while it waits (a stand-in) stays once its own dry run goes
 *   SS18 (review round 12, finding 37) a CH111 waiting for another row's dry run sends nothing once the reader has
 *        left for dog's Overview, and the toast there stays
 *
 * EXPECTED NOW (review round 2, before its fixes): SS6 fails at the panel, gone once the re-read answered; SS7 fails at
 * the card, which comes back holding its first dry run's list when safety goes off again; SS8 fails at the card, hidden
 * while its delete is out.
 * EXPECTED NOW (review round 4, before its fix): SS9 fails at the panel, which closes when safety comes on again,
 * since the card stopped being kept when its control came back.
 * EXPECTED NOW (review round 5, before its fix): SS10 fails at the card, which stays asking to confirm with its control
 * gone; SS11 at the card, which stays showing the retry's 500. SS12 passes and stands as a guard.
 * SS13 and SS14 (review round 6) pass: they pin paths the code already took, which no case covered. SS13 fails with
 * the kept mark left standing when the control comes back, SS14 with a send made while the control is gone left unkept.
 * SS13's last step and SS15 (review round 9) pass too: they fail with a card showing a failure, or reading its dry
 * run, hidden rather than closed when its control goes.
 * SS16 (review round 10) passes and stands as a guard: the Sets tab already waits for the old dry run, then sends its own.
 * EXPECTED NOW (review round 12, before its fix): SS17 fails: the waiting press leaves the toast until its dry run goes,
 * then takes away the one shown while it waited. SS18 fails: herding dogs' dry run goes from dog's Overview, and
 * starting it takes the toast there away.
 *
 * Story firmware-safety-switch #4, the load-bearing confirm
 * (engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md; ADR firmware-safety-switch/0004
 * § 1a; plan 4-load-bearing-confirm-and-restore.test-plan.md, "Existing suites: new cases and re-aims"). The row's dry
 * run now sends acceptBreaking: true, and the delete sends it only after a dry run that named loadBearing.
 * firmwareSetAnswer(G, lb) answers firmware breeds' dry run and delete as delete-set gives them with safety off once the
 * call accepts: firmware true, and loadBearing when lb names a case, whatever the call sends; the cases pin what the
 * page sends. acceptingOnly(G, lb) answers as the operation does for a load-bearing set: refused load-bearing unless the
 * call sends acceptBreaking: true. A body is compared with its keys sorted (canon). Re-aimed:
 *   ST11 its body check: one POST of delete-set { set, dryRun: true, acceptBreaking: true }
 *   SS4  story 3's load-bearing panel goes: a load-bearing set's press, answered as acceptingOnly answers, reaches the
 *        confirm card, with no "{name} is not deleted" panel, no CH54 and no load-bearing code
 * It adds:
 *   SSL1 the row's dry run is { set, dryRun: true, acceptBreaking: true }; loadBearing fields-set: under the h3 CH55 the
 *        block (.explorer-load-bearing), CH342's first form then CH343's third sentence, each a p; the list, CH341 and
 *        CH58; the one filled button CH344, then CH60; no red
 *   SSL2 loadBearing relays-set: CH343's fourth sentence
 *   SSL3 CH344 sends { set, acceptBreaking: true }; deleted closes the card with CH126
 *   SSL4 another of firmware's sets (firmware true, no loadBearing): no block, CH59, and the delete is { set } with no
 *        acceptBreaking key
 *   SSL5 (review round 1, finding 4) a dry run naming a loadBearing case the card has no words for, answered as
 *        acceptingOnly answers: no block, CH59, and the delete is { set } with no acceptBreaking, so it meets the
 *        refusal: CH54 under CH50
 *
 * EXPECTED NOW (story 4, pre-implementation): ST11 and SSL1 fail on the dry run's body, which lacks acceptBreaking
 * (SSL1 at the missing block too); SS4 at the refusal panel, which still stands since the dry run does not accept;
 * SSL2 at the missing block; SSL3 at the missing CH344. SSL4 passes now: it pins today's behaviour.
 * EXPECTED NOW (review round 1, before its fixes): SSL5 fails at the delete's body, which carries acceptBreaking for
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
const ADR = 'ADR tapestry-explorer-change/0009';
// Story firmware-safety-switch #3: the safety context, loaded only by a case that passes a safety value.
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const SAFETY_ADR = 'ADR firmware-safety-switch/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const PEER = '9a410c3d'.padEnd(64, '7');
const CONCEPTS = '/explorer/concepts';
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
const nodePath = (k) => `/explorer/node/${k}`;
// The Sets table's own address: the bare Sets path opens the Tree view (ADR concept-sets-workspace/0003 Decisions 1 and 2).
const SETS = `${conceptPath('tk-dog', 'sets')}?view=table`;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
/** A body as JSON with its keys sorted (story firmware-safety-switch #4), so a check of what a page sends pins its keys
 *  and values, not the order the page builds it in. */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));

// The operation's own words: no page may show them (design guide, "A refusal").
const SECRET = 'IS_A_SUPERSET_OF per design D9: run graph unlink-set with the change log';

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
    X177: words('X177'), CP4: words('CP4', 'Caption')[0], CH10: one('CH10'), CH16: one('CH16'), CH17: words('CH17'), CH27: one('CH27'), CH30: one('CH30'),
    CH32: words('CH32'), CH34: one('CH34'), CH36: one('CH36'), CH43: one('CH43'), CH47: one('CH47'), CH50: words('CH50'),
    CH52: one('CH52'), CH53: words('CH53'), CH54: one('CH54'), CH55: one('CH55'), CH56: one('CH56'), CH57: one('CH57'),
    CH58: one('CH58'), CH59: one('CH59'), CH60: one('CH60'), CH64: words('CH64'), CH140: one('CH140'), CH142: words('CH142'),
    CH143: one('CH143'), W6: words('W6', 'Words'), X33: words('X33'), X84: one('X84'), X94: words('X94'), X127: words('X127'),
    X148: one('X148'), X183: words('X183'),
  };
  // CH120 retires with firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 7): CH333 stands in its place.
  for (let n = 103; n <= 126; n++) if (n !== 120) wCache[`CH${n}`] = one(`CH${n}`);
  wCache.CH159 = one('CH159');
  wCache.CH160 = one('CH160');
  for (const id of ['CH330', 'CH331', 'CH333', 'CH340']) wCache[id] = one(id);
  wCache.CH341 = words('CH341');
  // firmware-safety-switch #4: the load-bearing block and its button.
  wCache.CH342 = words('CH342');
  wCache.CH343 = words('CH343');
  wCache.CH344 = one('CH344');
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('').split('`').join('');
const cut8 = (s) => `${String(s).slice(0, 8)}…`;

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const ROOT_SET = 'tk-dogs';

function makeGraph() {
  const sets = new Map();
  const add = (k, name, parents, o = {}) => {
    sets.set(k, {
      key: k, name, parents: parents.slice(), elements: o.elements || 0, author: o.author || AUTHOR, kind: o.kind || 'set',
      core: o.core === true, refused: o.refused === undefined ? null : o.refused,
      firmware: new Set(o.firmware || []), peer: new Map(o.peer || []),
    });
  };
  add(ROOT_SET, 'dogs', [], { kind: 'superset', core: true, refused: 'not-a-set' });
  add('tk-working', 'working dogs', [ROOT_SET], { elements: 3 });
  add('tk-herding', 'herding dogs', ['tk-working']);
  add('tk-show', 'show dogs', [ROOT_SET, 'tk-working'], { elements: 1 });
  add('tk-fw', 'firmware breeds', [ROOT_SET], { refused: 'firmware-node', firmware: [ROOT_SET] });
  add('tk-peer', 'peer pack', [ROOT_SET], { author: PEER, refused: 'not-own-node', peer: [[ROOT_SET, PEER]] });
  add('tk-card', 'dog cards', [ROOT_SET], { kind: 'other', refused: 'not-a-set' });
  add('tk-puppies', 'superset for the concept of puppies', ['tk-working'], { kind: 'superset', core: true, refused: 'not-a-set' });
  add('tk-tiny', 'tiny dogs', ['tk-puppies']);
  return { sets, changes: 0, made: 0 };
}
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph unlink-set failed: ${SECRET}`, code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in as the owner or an admin to do this.', code: 'sign-in-required' } };
const THROW = { __throw: 'Failed to fetch' };
// The operations' refusal of a write firmware's own code depends on, with safety off (ADR firmware-safety-switch/0002).
const LOAD_BEARING = { __status: 409, body: { success: false, code: 'load-bearing', input: 'acceptBreaking' } };

const byKey = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byNameOf = (G) => (a, b) => String(G.sets.get(a).name).localeCompare(String(G.sets.get(b).name), 'en', { sensitivity: 'base' });
/** The keys a walk down from dog's superset reaches, through every set (list-sets' setsWalk). */
function reached(G) {
  const seen = new Set([ROOT_SET]);
  const queue = [ROOT_SET];
  while (queue.length) {
    const k = queue.shift();
    for (const s of G.sets.values()) if (s.parents.includes(k) && !seen.has(s.key)) { seen.add(s.key); queue.push(s.key); }
  }
  return [...seen].filter((k) => G.sets.has(k)).sort(byKey);
}
const childrenOf = (G, k) => [...G.sets.values()].filter((s) => s.parents.includes(k));
function setRowOf(G, k) {
  const s = G.sets.get(k);
  return {
    tapestryKey: k, name: s.name, address: `39999:${s.author}:${k}`, author: s.author, own: s.author === AUTHOR, superset: k === ROOT_SET,
    inside: s.parents.filter((p) => G.sets.has(p)).sort(byNameOf(G)).map((p) => ({ tapestryKey: p, name: G.sets.get(p).name })),
    elements: s.elements,
  };
}
function linkRowOf(G, k) {
  const s = G.sets.get(k);
  return {
    tapestryKey: k, kind: s.kind, core: s.core, deleteRefused: s.refused, linkRefused: G.linkRefused || null,
    links: s.parents.filter((p) => G.sets.has(p)).sort(byKey).map((p) => ({ parent: p, firmware: s.firmware.has(p), peer: s.peer.get(p) || null })),
  };
}
function changeEntry(G, op, changes) {
  G.changes += 1;
  return { id: `tk-change-${G.changes}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: `graph ${op}`, changes, note: SECRET };
}
const describeSet = (G, k) => { const s = G.sets.get(k); return { tapestryKey: k, address: `39999:${s.author}:${k}`, name: s.name, slug: String(s.name).toLowerCase().replace(/[^a-z0-9]+/g, '-'), description: null, parents: s.parents.slice(), hasLetter: false }; };

function createAnswer(G, b) {
  const name = typeof b.name === 'string' ? b.name.trim().replace(/\s+/g, ' ') : '';
  if (!/[\p{L}\p{N}]/u.test(name)) return refused(400, 'bad-name', { input: 'name' });
  if (!G.sets.has(b.parent)) return refused(404, 'unknown-node', { input: 'parent' });
  const same = childrenOf(G, b.parent).find((s) => s.author === AUTHOR && s.name.toLowerCase() === name.toLowerCase());
  const empty = { threads: [], concepts: [], differs: [], copies: [], skipped: [] };
  if (same) return ok({ outcome: 'already-exists', set: describeSet(G, same.key), ...empty, change: null });
  G.made += 1;
  const k = `tk-made-${G.made}`;
  G.sets.set(k, { key: k, name, parents: [b.parent], elements: 0, author: AUTHOR, kind: 'set', core: false, refused: null, firmware: new Set(), peer: new Map() });
  return ok({ outcome: 'created', set: describeSet(G, k), ...empty, change: changeEntry(G, 'create-set', [{ change: 'set-created', set: k }]) });
}
function linkAnswer(G, b) {
  for (const end of ['set', 'parent']) if (!G.sets.has(b[end])) return refused(404, 'unknown-node', { input: end });
  const link = { set: b.set, parent: b.parent };
  const s = G.sets.get(b.set);
  if (s.parents.includes(b.parent)) return ok({ link, outcome: 'already-linked', concepts: [], loop: null, note: null, change: null });
  s.parents.push(b.parent);
  return ok({ link, outcome: 'linked', concepts: [], loop: null, note: null, change: changeEntry(G, 'link-set', [{ change: 'set-linked', from: b.parent, to: b.set }]) });
}
function unlinkAnswer(G, b) {
  for (const end of ['set', 'parent']) if (!G.sets.has(b[end])) return refused(404, 'unknown-node', { input: end });
  const link = { set: b.set, parent: b.parent };
  const s = G.sets.get(b.set);
  if (!s.parents.includes(b.parent)) return ok({ link, outcome: 'already-unlinked', reached: s.parents.length > 0, wordLink: null, note: null, letters: [] });
  if (s.firmware.has(b.parent)) return refused(409, 'firmware-link', { input: 'parent' });
  if (s.peer.has(b.parent)) return refused(409, 'peer-link', { input: 'parent' });
  const rest = s.parents.filter((p) => p !== b.parent);
  if (!rest.length && (s.elements > 0 || childrenOf(G, b.set).length > 0)) return refused(409, 'not-empty', { input: 'set' });
  s.parents = rest;
  return ok({ link, outcome: 'unlinked', reached: rest.length > 0, wordLink: null, note: null, letters: [], change: changeEntry(G, 'unlink-set', [{ change: 'set-unlinked', from: b.parent, to: b.set }]) });
}
function dryAnswer(G, b) {
  const s = G.sets.get(b.set);
  if (!s) return ok({ set: { tapestryKey: b.set, name: null, address: null, parents: [] }, outcome: 'already-gone', change: null });
  if (s.refused) return refused(409, s.refused, { input: 'set' });
  const kids = childrenOf(G, b.set).length;
  if (s.elements || kids) {
    const reasons = [];
    if (s.elements) reasons.push({ code: 'not-empty', kind: 'elements', count: s.elements, nodes: [], message: SECRET, clearedByWithLinks: false });
    if (kids) reasons.push({ code: 'not-empty', kind: 'sets', count: kids, nodes: [], message: SECRET, clearedByWithLinks: false });
    return ok({ set: describeSet(G, b.set), outcome: 'blocked', reasons });
  }
  const relationships = s.parents.map((p) => ({ type: 'IS_A_SUPERSET_OF', direction: 'in', from: p, to: b.set, node: { tapestryKey: p, name: G.sets.get(p).name }, properties: {}, tag: null }));
  return ok({ set: describeSet(G, b.set), outcome: 'would-delete', relationships, counts: { nodes: 1, tags: 3, relationships: relationships.length } });
}
function deleteAnswer(G, b) {
  const a = dryAnswer(G, b);
  if (a.__status !== 200 || a.body.data.outcome !== 'would-delete') return a;
  G.sets.delete(b.set);
  return ok({ set: a.body.data.set, outcome: 'deleted', counts: a.body.data.counts, change: changeEntry(G, 'delete-set', [{ change: 'set-deleted', set: b.set }]) });
}

function defaultAnswer(G, call) {
  const q = call.query;
  if (call.kind === 'page') {
    return q.get('concept') === 'tk-dog'
      ? ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [{ tapestryKey: 'tk-dog', name: 'dog', address: `39998:${AUTHOR}:dog`, author: AUTHOR, own: true, description: null, names: { singular: 'dog', plural: 'dogs' }, hasSuperset: true, ...(G.atomsOnly ? { atomsOnly: true } : {}) }], cursor: null })
      : refused(404, 'unknown-node');
  }
  if (call.kind === 'sets' || call.kind === 'links') {
    if (q.get('concept') !== 'tk-dog') return refused(404, 'unknown-node', { input: 'concept' });
    const keys = reached(G);
    if (call.kind === 'sets') return ok({ concept: 'tk-dog', pov: POV, total: keys.length, sets: keys.map((k) => setRowOf(G, k)), cursor: null });
    return ok({ concept: 'tk-dog', total: keys.length, sets: keys.map((k) => linkRowOf(G, k)), cursor: null });
  }
  if (call.kind === 'tapestries') return ok({ pov: POV, kept: 0, leftOut: 0, tapestries: [], cursor: null });
  if (call.kind === 'create') return createAnswer(G, call.body || {});
  if (call.kind === 'link') return linkAnswer(G, call.body || {});
  if (call.kind === 'unlink') return unlinkAnswer(G, call.body || {});
  if (call.kind === 'dry') return dryAnswer(G, call.body || {});
  if (call.kind === 'delete') return deleteAnswer(G, call.body || {});
  return R500;
}

function kindOf(op, q, method, body) {
  if (method === 'POST') {
    if (op === 'delete-set') return body && body.dryRun === true ? 'dry' : 'delete';
    return { 'create-set': 'create', 'link-set': 'link', 'unlink-set': 'unlink' }[op] || null;
  }
  if (method !== 'GET') return null;
  if (op === 'list-concepts' && q.get('concept')) return 'page';
  // list-tapestries: dog's Overview, where SS18 leaves the Sets tab for (review round 12, finding 37).
  return { 'list-sets': 'sets', 'list-set-links': 'links', 'list-tapestries': 'tapestries' }[op] || null;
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
/** A node's place in the tree, depth first: an earlier node stands higher on the page. -1 when it is not there. */
function order(tree, target) {
  let i = 0;
  let at = -1;
  (function go(x) {
    if (at >= 0 || !x || typeof x !== 'object') return;
    if (x === target) { at = i; return; }
    i += 1;
    for (const c of x.children || []) go(c);
  })(tree);
  return at;
}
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
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist');
  assert(fs.existsSync(TOAST_CONTEXT), `ui/src/pages/explorer/ToastContext.jsx does not exist, so the stand-in for ExplorerPage cannot hold the toast as ExplorerPage does (ADR tapestry-explorer-change/0004 Decision 9)`);
  const p = { status: [], router: makeRouter(o.at || SETS), handlerErrors: [], focused: [] };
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
/** A counting function, for the context's recheck. */
function spy() { const f = (...args) => { f.calls.push(args); }; f.calls = []; return f; }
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

// ── reading the tab, the form, the choosers, the toast and the panels ────────────────────────────────────────────

const toastOf = (tree) => visibleAll(tree, (x) => x.props.role === 'status' && /Saved\.|Nothing changed\./.test(flat(vtext(x))))[0] || null;
const alertOf = (scope) => visibleAll(scope, (x) => x.props.role === 'alert')[0] || null;
const lastFocus = (p) => p.focused[p.focused.length - 1] || null;
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
const monoTexts = (scope) => visibleAll(scope, (x) => x.type === 'code' || hasClass(x, 'mono') || hasClass(x, 'explorer-mono')).map((x) => flat(vtext(x)));
const wait = async (p, ms) => { await new Promise((r) => setTimeout(r, ms)); await calm(p); return p.env.tree; };
const PAUSE = 360;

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
  await calm(p);
  return p.env.tree;
}
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the box takes typing (onChange)');
  const target = { value };
  try { await input.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
async function pick(p, radio, what) {
  assert(radio && typeof radio.props.onChange === 'function', `${what}: the radio button takes a choice (onChange)`);
  const target = { checked: true, value: radio.props.value };
  try { await radio.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}


const kinds = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const writes = (p) => p.f.calls.filter((c) => ['create', 'link', 'unlink', 'dry', 'delete'].includes(c.kind));
const isHead = (x) => hasClass(x, 'explorer-tab-head');
const headRow = (tree) => visibleAll(tree, isHead)[0] || null;
const isCH10 = (x) => isButton(x) && flat(vtext(x)) === W().CH10;
/** "New set", which the view puts in the head's slot; the harness draws what a portal holds at the portal's own place. */
const newSetControl = (tree) => { const at = headRow(tree) && visibleAll(tree, (x) => x.type === 'portal-stand-in' && !!x.props.into).find((x) => buttonsIn(x).some(isCH10)); return at ? buttonsIn(at).find(isCH10) : null; };
const whereOf = (tree, name) => buttonNamed(tree, fill(W().CH110, { name }));
const deleteOf = (tree, name) => buttonNamed(tree, fill(W().CH111, { name }));
const rowNamed = (tree, name) => bodyRows(tree).find((r) => r.name === name) || null;
const whereCard = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-set-where'))[0] || null;
const confirmCard = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-confirm-card') || hasClass(x, 'explorer-confirm-place'))[0] || null;
const formOf = (tree) => visibleAll(tree, (x) => x.type === 'form' && hasClass(x, 'explorer-change-form'))[0] || null;
const chooserButtons = (scope) => visibleAll(scope, (x) => isButton(x) && hasClass(x, 'explorer-chooser-button'));
const floatingCard = (tree) => visibleAll(tree, (x) => hasClass(x, 'explorer-chooser'))[0] || null;
const chooserRows = (card) => visibleAll(card, (x) => isButton(x) && hasClass(x, 'explorer-chooser-row'));
const filterOf = (card) => inputLabelled(card, W().CH30);
/** A chooser button's accessible name: its aria-labelledby parts joined (ChooserFrame's), else its own words. */
const chooserName = (tree, b) => {
  const ids = String((b && b.props['aria-labelledby']) || '').split(/\s+/).filter(Boolean);
  if (!ids.length) return b ? nameOf(b) : null;
  return ids.map((id) => { const n = all(tree, (x) => x.props && x.props.id === id)[0]; return n ? flat(text(n)) : ''; }).join(' ');
};
const filled = (scope) => visibleAll(scope, (x) => x.props['data-ds'] === 'Button' && x.props['data-variant'] === 'primary');
const secretShown = (tree) => flat(vtext(tree)).includes(SECRET) || /graph (create|link|unlink|delete)-set/.test(flat(vtext(tree)));
const focusedOn = (p, pred) => { const f = lastFocus(p); return !!f && pred(f); };
const isField = (x) => ['input', 'textarea', 'select'].includes(x.type);
function fieldNamed(scope, label) {
  const want = [label, `${label} ${W().CH16}`];
  for (const c of visibleAll(scope, isField)) {
    const id = c.props.id;
    const byFor = id ? visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0] : null;
    const around = visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0];
    for (const l of [byFor, around]) if (l && want.includes(flat(vtext(l, (x) => isField(x))))) return c;
  }
  return null;
}
function labelOf(scope, c) {
  const id = c.props.id;
  const l = (id && visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0]) || visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0];
  return l ? flat(vtext(l, (x) => isField(x))) : null;
}
function panelOf(scope) {
  const a = alertOf(scope);
  if (!a) return null;
  const h = visibleAll(a, (x) => hasClass(x, 'explorer-failure-title') || /^h[1-6]$/.test(x.type))[0] || null;
  return { alert: a, title: h ? flat(vtext(h)) : null, words: flat(vtext(a)) };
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
/** The text node that reads `s`: the deepest visible element whose words are `s`. */
function textNode(scope, s) {
  const hits = visibleAll(scope, (x) => flat(vtext(x)) === s);
  return hits.find((x) => !hits.some((y) => y !== x && contains(x, y))) || null;
}
/** The row a node lives in, and the row after it. */
function rowAndNext(tree, node) {
  const trs = visibleAll(tree, (x) => x.type === 'tr');
  const i = trs.findIndex((tr) => contains(tr, node));
  return { row: trs[i] || null, next: trs[i + 1] || null, index: i };
}
const cellsOf = (tr) => (tr.children || []).filter((x) => x && typeof x === 'object');
const toastButtons = (tree) => { const t = toastOf(tree); return t ? [...buttonsIn(t), ...linksIn(t)].map((x) => nameOf(x)) : null; };
const toastWords = (tree) => { const t = toastOf(tree); return t ? flat(vtext(t, (x) => isButton(x) || isLink(x))) : null; };

async function openForm(p, what) {
  const c = newSetControl(p.env.tree);
  assert(c, `${what}: the head row holds "${W().CH10}" (CH10); the tab reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`);
  await press(p, c, `"${W().CH10}"`);
  const form = formOf(p.env.tree);
  assert(form, `${what}: pressing "${W().CH10}" opens the form of a new set (${ADR} Decision 5)`);
  return form;
}
async function typeName(p, value) {
  const box = fieldNamed(formOf(p.env.tree), W().X127[0]);
  assert(box, `the form has a box labelled "${W().X127[0]} ${W().CH16}"`);
  return type(p, box, value);
}
async function openWhere(p, name, what) {
  const b = whereOf(p.env.tree, name);
  assert(b, `${what}: the row ${name} has "${fill(W().CH110, { name })}" (CH110); the row's controls are ${show(rowNamed(p.env.tree, name) && buttonsIn(rowNamed(p.env.tree, name).node).map(nameOf))}`);
  await press(p, b, `"${fill(W().CH110, { name })}"`);
  const card = whereCard(p.env.tree);
  assert(card, `${what}: pressing CH110 opens the card "${fill(W().CH112, { name })}" (${ADR} Decision 4)`);
  return card;
}
async function openDelete(p, name, what) {
  const b = deleteOf(p.env.tree, name);
  assert(b, `${what}: the row ${name} has "${fill(W().CH111, { name })}" (CH111)`);
  await press(p, b, `"${fill(W().CH111, { name })}"`);
  return p.env.tree;
}
const takeOut = (tree, name, parent) => { const c = whereCard(tree); return c ? buttonNamed(c, fill(W().CH113, { name, parent })) : null; };
const OWN = ['working dogs', 'herding dogs', 'show dogs'];

// ── ST1 and ST2: who sees the controls ─────────────────────────────────────────────────────────────────────────

test('ST1: the owner and an admin see CH10 at the head row\'s end, CH110 and CH111 on the concept\'s own sets, CH110 alone where delete-set refuses, nothing elsewhere', async () => {
  for (const role of ['owner', 'admin']) {
    await withPage({ role, at: SETS }, async (p) => {
      const wrong = [];
      const head = headRow(p.env.tree);
      if (!head) wrong.push('the caption line is the head row (explorer-tab-head)');
      else {
        if (String(head.props.tabIndex) !== '-1') wrong.push(`the head row takes focus from code (tabIndex -1); got ${show(head.props.tabIndex)}`);
        if (!flat(vtext(head)).startsWith(`${W().X177[2]}${plain(fill(W().CP4, { concept: 'dog' }))}`)) wrong.push(`the head row holds the tab's name and CP4 at its left; got ${show(flat(vtext(head)))}`);
        const kids = cellsOf(head);
        const c = newSetControl(p.env.tree);
        if (!c) wrong.push(`the head row holds "${W().CH10}" (CH10)`);
        else {
          if (!hasClass(kids[kids.length - 1], 'explorer-tab-head-slot')) wrong.push('the head row ends with the place CH10 stands in');
          if (c.props['data-ds'] !== 'Button') wrong.push('CH10 is the filled Button (ADR tapestry-explorer-finish/0010 Decision 4)');
        }
      }
      const l = kinds(p, 'links');
      if (l.length !== 1 || (l[0] && l[0].query.get('concept') !== 'tk-dog')) wrong.push(`one read of list-set-links for tk-dog; got ${show(l.map((c) => c.url))}`);
      for (const name of [...OWN, 'firmware breeds', 'peer pack']) {
        const r = rowNamed(p.env.tree, name);
        const wh = whereOf(p.env.tree, name);
        const del = deleteOf(p.env.tree, name);
        const wantDelete = OWN.includes(name);
        if (!r || !wh) { wrong.push(`the row ${name} ends with "${fill(W().CH110, { name })}"; got ${show(r && buttonsIn(r.node).map(nameOf))}`); continue; }
        if (wantDelete !== !!del) wrong.push(`${name}: ${wantDelete ? 'has' : 'has no'} "${fill(W().CH111, { name })}"`);
        const cells = cellsOf(r.node);
        const last = cells[cells.length - 1];
        if (!hasClass(last, 'explorer-set-controls') || !hasClass(last, 'explorer-cell-control')) wrong.push(`${name}: the controls stand in the row's last cell, explorer-cell-control explorer-set-controls`);
        else {
          const bs = buttonsIn(last);
          if (bs[0] !== wh || (wantDelete && bs[1] !== del)) wrong.push(`${name}: CH110 comes before CH111`);
          for (const b of bs) if (!hasClass(b, 'explorer-text-control')) wrong.push(`${name}: ${nameOf(b)} is a text control`);
        }
        if (!isPreviewCell(cells[cells.length - 2])) wrong.push(`${name}: the controls cell comes after "Preview"`);
      }
      for (const name of ['dogs', 'dog cards', 'superset for the concept of puppies', 'tiny dogs']) {
        const r = rowNamed(p.env.tree, name);
        if (!r) { wrong.push(`the row ${name} shows`); continue; }
        const named = buttonsIn(r.node).map(nameOf).filter((n) => n.startsWith('Change where') || n.startsWith('Delete'));
        if (named.length) wrong.push(`the row ${name} takes no control; got ${show(named)}`);
        const cells = cellsOf(r.node);
        if (!hasClass(cells[cells.length - 1], 'explorer-set-controls')) wrong.push(`${name}: an empty controls cell keeps the row's cells in line`);
      }
      if (writes(p).length) wrong.push('nothing is sent');
      assert(wrong.length === 0, `ST1 as ${role} (${ADR} Decisions 2 and 3): ${wrong.join('; ')}`);
    });
  }
});

test('ST1b [node-reduction-verdict #2, AC3]: where no set goes under the concept (linkRefused, as for atom and tapestry value) there is no CH10, and a set\'s card "Where {name} sits" has no CH114; its take-out stays', async () => {
  for (const linkRefused of ['made-elsewhere', null]) {
    const G = makeGraph();
    G.linkRefused = linkRefused;
    await withPage({ at: SETS, graph: G }, async (p) => {
      assert(rowNamed(p.env.tree, 'show dogs'), 'guard: the table shows');
      assert(!!newSetControl(p.env.tree) === (linkRefused === null), `ST1b (${linkRefused}): "${W().CH10}" ${linkRefused ? 'doesn\'t show' : 'shows'} (ADR node-reduction-verdict/0002 Amendment 1, point 4)`);
      await openWhere(p, 'show dogs', 'ST1b');
      const has = (b) => buttonsIn(whereCard(p.env.tree)).map(nameOf).some((n) => n.startsWith(b));
      assert(has('Take show dogs out of'), `ST1b (${linkRefused}): its take-out stands`);
      assert(has(fill(W().CH114, { name: 'show dogs' })) === (linkRefused === null), `ST1b (${linkRefused}): CH114 ${linkRefused ? 'doesn\'t show' : 'shows'}; got ${show(buttonsIn(whereCard(p.env.tree)).map(nameOf))}`);
    });
  }
});

test('ST1c [node-reduction-verdict #2, AC3]: on atom and tapestry value, which the page\'s own read tells apart (atomsOnly), CH10 never shows: not while the links read is out, nor when it fails, nor once it is in', async () => {
  const wrong = [];
  const world = () => { const G = makeGraph(); G.atomsOnly = true; G.linkRefused = 'made-elsewhere'; return G; };
  const h = hold();
  await withPage({ at: SETS, graph: world(), answers: { links: h } }, async (p) => {
    if (!rowNamed(p.env.tree, 'working dogs')) wrong.push('guard: the table shows');
    if (newSetControl(p.env.tree)) wrong.push('no CH10 while the links read is out');
    h.release(null);
    await calm(p);
    if (newSetControl(p.env.tree)) wrong.push('no CH10 once it is in');
  });
  for (const fail of [R500, THROW]) await withPage({ at: SETS, graph: world(), answers: { links: fail } }, async (p) => { if (!rowNamed(p.env.tree, 'working dogs') || newSetControl(p.env.tree)) wrong.push(`the table, and no CH10, after ${show(fail.__throw || fail.__status)}`); });
  assert(wrong.length === 0, `ST1c (ADR node-reduction-verdict/0002 Amendment 2, point 3): ${wrong.join('; ')}`);
});

test('ST2: no control and no links read for a reader who may not write; no row control while the links read is out or failed, CH10 all the same', async () => {
  const wrong = [];
  for (const role of ['signed-in', null]) {
    await withPage({ role, at: SETS }, async (p) => {
      if (!rowNamed(p.env.tree, 'working dogs')) { wrong.push(`${show(role)}: the table shows`); return; }
      if (buttonNamed(p.env.tree, W().CH10)) wrong.push(`${show(role)}: no "${W().CH10}"`);
      if (buttonsIn(p.env.tree).some((b) => /^(Change where|Delete) /.test(nameOf(b)))) wrong.push(`${show(role)}: no row control`);
      if (kinds(p, 'links').length) wrong.push(`${show(role)}: no read of list-set-links`);
    });
  }
  const h = hold();
  await withPage({ at: SETS, answers: { links: h } }, async (p) => {
    if (!newSetControl(p.env.tree)) wrong.push('while the links read is out, CH10 shows');
    if (whereOf(p.env.tree, 'working dogs') || deleteOf(p.env.tree, 'working dogs')) wrong.push('while the links read is out, no row control');
    h.release(null);
    await calm(p);
    if (!whereOf(p.env.tree, 'working dogs') || !deleteOf(p.env.tree, 'working dogs')) wrong.push('once the links read answers, the rows take their controls');
  });
  for (const fail of [R500, THROW]) {
    await withPage({ at: SETS, answers: { links: fail } }, async (p) => {
      if (!newSetControl(p.env.tree)) wrong.push(`after ${show(fail.__throw || fail.__status)}, CH10 shows`);
      if (buttonsIn(p.env.tree).some((b) => /^(Change where|Delete) /.test(nameOf(b)))) wrong.push(`after ${show(fail.__throw || fail.__status)}, no row control`);
      if (!rowNamed(p.env.tree, 'working dogs')) wrong.push('the table shows as before');
    });
  }
  assert(wrong.length === 0, `ST2 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

// ── ST3 to ST6: a new set ────────────────────────────────────────────────────────────────────────────────────────

test('ST3: the form of a new set: under the head, CH103, focus in Name, CH16, CH17 with the slug, Description, CH104 on dogs, CH105, Cancel', async () => {
  await withPage({ at: SETS }, async (p) => {
    const wrong = [];
    const form = await openForm(p, 'ST3');
    if (newSetControl(p.env.tree)) wrong.push('CH10 is not drawn while the form is open');
    const head = headRow(p.env.tree);
    const table = visibleAll(p.env.tree, (x) => x.type === 'table')[0];
    if (!(order(p.env.tree, head) < order(p.env.tree, form) && order(p.env.tree, form) < order(p.env.tree, table))) wrong.push('the form stands under the head, above the table');
    if (!titleIn(form, fill(W().CH103, { concept: 'dog' }))) wrong.push(`the form is titled "${fill(W().CH103, { concept: 'dog' })}" (CH103)`);
    const nameBox = fieldNamed(form, W().X127[0]);
    if (!nameBox || nameBox.type !== 'input') wrong.push(`an input labelled "${W().X127[0]} ${W().CH16}"`);
    else {
      if (labelOf(form, nameBox) !== `${W().X127[0]} ${W().CH16}`) wrong.push(`Name says it is required: "${W().X127[0]} ${W().CH16}"; got ${show(labelOf(form, nameBox))}`);
      if (!(nameBox.props.autoFocus === true || focusedOn(p, (f) => f.type === 'input' && f.props.id === nameBox.props.id))) wrong.push('focus goes to Name');
    }
    const desc = fieldNamed(form, W().X127[1]);
    if (!desc || desc.type !== 'textarea') wrong.push(`Description is a text area labelled "${W().X127[1]}"; got ${show(desc && desc.type)}`);
    await typeName(p, '  Guard   dogs ');
    const f2 = formOf(p.env.tree);
    const slugLine = plain(fill(W().CH17[0], { slug: 'guard-dogs' }));
    if (!hasText(f2, slugLine)) wrong.push(`CH17 reads "${slugLine}"`);
    if (!monoTexts(f2).includes('guard-dogs')) wrong.push(`the slug stands in mono; got ${show(monoTexts(f2))}`);
    const chooser = chooserButtons(f2)[0];
    if (!chooser || flat(vtext(chooser)) !== 'dogs' || chooserName(p.env.tree, chooser) !== `${W().CH104} dogs`) wrong.push(`the chooser reads the superset, dogs, and is named "${W().CH104} dogs"; got ${show(chooser && [flat(vtext(chooser)), chooserName(p.env.tree, chooser)])}`);
    const make = filled(f2);
    if (make.length !== 1 || flat(vtext(make[0])) !== fill(W().CH105, { name: 'Guard dogs' })) wrong.push(`the filled button reads "${fill(W().CH105, { name: 'Guard dogs' })}" (CH105); got ${show(make.map((b) => flat(vtext(b))))}`);
    const cancel = buttonNamed(f2, W().CH27);
    if (!cancel) wrong.push(`"${W().CH27}" (CH27) follows`);
    else {
      if (make[0] && order(f2, make[0]) > order(f2, cancel)) wrong.push('CH105 comes before Cancel');
      await press(p, cancel, '"Cancel"');
      if (formOf(p.env.tree)) wrong.push('Cancel closes the form');
      if (writes(p).length) wrong.push('Cancel sends nothing');
      if (!focusedOn(p, isCH10)) wrong.push('focus returns to CH10');
    }
    assert(wrong.length === 0, `ST3 (${ADR} Decision 5): ${wrong.join('; ')}`);
  });
});

test('ST4: the set chooser: CH30, dogs first with "superset", the concept\'s own sets by name with keys cut to 8, CH143, the filter, a choice, Esc', async () => {
  await withPage({ at: SETS }, async (p) => {
    const wrong = [];
    await openForm(p, 'ST4');
    const button = chooserButtons(formOf(p.env.tree))[0];
    assert(button, 'ST4: the form has the set chooser\'s button');
    await press(p, button, 'the set chooser');
    const card = floatingCard(p.env.tree);
    assert(card, `ST4: the chooser opens (${ADR} Decision 6)`);
    if (!filterOf(card)) wrong.push(`the filter box is labelled "${W().CH30}" (CH30)`);
    const rows = chooserRows(card);
    const names = rows.map((r) => strings(r)[0]);
    const want = ['dogs', 'firmware breeds', 'herding dogs', 'peer pack', 'show dogs', 'working dogs'];
    if (show(names) !== show(want)) wrong.push(`the rows: the superset, then the concept's own sets by name; got ${show(names)}`);
    if (rows[0] && !strings(rows[0]).includes(W().X183[1])) wrong.push(`the superset's row carries "${W().X183[1]}" (X183)`);
    const working = rows.find((r) => strings(r)[0] === 'working dogs');
    if (working && !monoTexts(working).includes('tk-working'.slice(0, 8))) wrong.push(`each row shows its key cut to 8 in mono, as every chooser does; got ${show(monoTexts(working))}`);
    if (!flat(vtext(card)).includes(plain(fill(W().CH143, { concept: 'dog' })))) wrong.push('CH143 names the concept');
    if (!bolds(card).includes('dog')) wrong.push('CH143 sets the concept in bold');
    await type(p, filterOf(card), 'Dogs');
    const narrowed = chooserRows(floatingCard(p.env.tree)).map((r) => strings(r)[0]);
    if (show(narrowed) !== show(['dogs', 'herding dogs', 'show dogs', 'working dogs'])) wrong.push(`the filter narrows by name, case aside; got ${show(narrowed)}`);
    const herding = chooserRows(floatingCard(p.env.tree)).find((r) => strings(r)[0] === 'herding dogs');
    await press(p, herding, 'the row herding dogs');
    if (floatingCard(p.env.tree)) wrong.push('a choice closes the chooser');
    const b2 = chooserButtons(formOf(p.env.tree))[0];
    if (!b2 || flat(vtext(b2)) !== 'herding dogs' || chooserName(p.env.tree, b2) !== `${W().CH104} herding dogs`) wrong.push(`the button reads herding dogs and is named "${W().CH104} herding dogs"; got ${show(b2 && [flat(vtext(b2)), chooserName(p.env.tree, b2)])}`);
    if (!focusedOn(p, (f) => f === b2 || hasClass(f, 'explorer-chooser-button'))) wrong.push('focus returns to the chooser\'s button');
    await press(p, b2, 'the set chooser again');
    await key(p, filterOf(floatingCard(p.env.tree)), 'Escape', 'the filter box');
    if (floatingCard(p.env.tree)) wrong.push('Esc closes the chooser');
    if (!formOf(p.env.tree)) wrong.push('Esc in the chooser leaves the form open');
    if (writes(p).length) wrong.push('the chooser sends nothing');
    assert(wrong.length === 0, `ST4 (${ADR} Decision 6): ${wrong.join('; ')}`);
  });
});

test('ST5: making a set: one POST, CH32 while it goes, created with CH106 and its links, already-exists with CH107', async () => {
  const wrong = [];
  const h = hold();
  await withPage({ at: SETS, answers: { create: h } }, async (p) => {
    await openForm(p, 'ST5');
    await typeName(p, 'Guard dogs');
    await type(p, fieldNamed(formOf(p.env.tree), W().X127[1]), 'Dogs that keep watch');
    const sets0 = kinds(p, 'sets').length;
    const links0 = kinds(p, 'links').length;
    await press(p, filled(formOf(p.env.tree))[0], 'CH105');
    const posts = kinds(p, 'create');
    if (posts.length !== 1) wrong.push(`one POST of create-set; got ${posts.length}`);
    else {
      if (show(posts[0].body) !== show({ parent: 'tk-dogs', name: 'Guard dogs', description: 'Dogs that keep watch' })) wrong.push(`its body is { parent, name, description }; got ${show(posts[0].body)}`);
      if (!/application\/json/.test(String(posts[0].type))) wrong.push(`it is sent as JSON; got ${show(posts[0].type)}`);
    }
    const f = formOf(p.env.tree);
    if (!f || !hasText(f, fill(W().CH32[1], { name: 'Guard dogs' }))) wrong.push(`"${fill(W().CH32[1], { name: 'Guard dogs' })}" (CH32) while it goes`);
    if (f && visibleAll(f, (x) => isButton(x) || isField(x)).some((x) => !(x.props.disabled === true || String(x.props['aria-disabled']) === 'true'))) wrong.push('every control of the form is disabled while it goes');
    h.release(null);
    await calm(p);
    if (formOf(p.env.tree)) wrong.push('created: the form closes');
    if (kinds(p, 'sets').length !== sets0 + 1 || kinds(p, 'links').length !== links0 + 1) wrong.push(`created: list-sets and list-set-links read again, once each; got ${kinds(p, 'sets').length - sets0} and ${kinds(p, 'links').length - links0}`);
    if (!rowNamed(p.env.tree, 'Guard dogs')) wrong.push('created: the new set\'s row shows');
    if (!focusedOn(p, isCH10)) wrong.push('created: focus returns to CH10');
    const want = plain(fill(W().CH106, { name: 'Guard dogs', parent: 'dogs' }));
    if (toastWords(p.env.tree) !== want) wrong.push(`created: the toast reads "${want}"; got ${show(toastWords(p.env.tree))}`);
    if (toastOf(p.env.tree) && !bolds(toastOf(p.env.tree)).includes('Saved.')) wrong.push('"Saved." stands in bold');
    const open = toastOf(p.env.tree) && linkNamed(toastOf(p.env.tree), fill(W().CH36, { name: 'Guard dogs' }));
    if (!open || open.props.href !== nodePath('tk-made-1')) wrong.push(`"${fill(W().CH36, { name: 'Guard dogs' })}" links to the new set's page; got ${show(open && open.props.href)}`);
    const names = toastButtons(p.env.tree) || [];
    if (!names.includes(W().CH34)) wrong.push(`"${W().CH34}" (CH34) is in the toast; got ${show(names)}`);
    if (!names.includes(fill(W().CH64[1], { name: 'Guard dogs' }))) wrong.push(`"Close" is named "${fill(W().CH64[1], { name: 'Guard dogs' })}"; got ${show(names)}`);
  });
  await withPage({ at: SETS }, async (p) => {
    await openForm(p, 'ST5');
    await typeName(p, 'Working dogs');
    await press(p, filled(formOf(p.env.tree))[0], 'CH105');
    const want = plain(fill(W().CH107, { name: 'working dogs', parent: 'dogs' }));
    if (formOf(p.env.tree)) wrong.push('already-exists: the form closes');
    if (toastWords(p.env.tree) !== want) wrong.push(`already-exists: the toast reads "${want}"; got ${show(toastWords(p.env.tree))}`);
    const names = toastButtons(p.env.tree) || [];
    if (names.includes(W().CH34)) wrong.push('already-exists: no "See the change"');
    const open = toastOf(p.env.tree) && linkNamed(toastOf(p.env.tree), fill(W().CH36, { name: 'working dogs' }));
    if (!open || open.props.href !== nodePath('tk-working')) wrong.push(`already-exists: "Open working dogs" links to that set; got ${show(open && open.props.href)}`);
  });
  assert(wrong.length === 0, `ST5 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

test('ST6: a new set refused: an empty name sends nothing; CH108 and CH109 under their fields; CH47, CH52 with Try again, CH54, the gate', async () => {
  const wrong = [];
  await withPage({ at: SETS }, async (p) => {
    await openForm(p, 'ST6');
    await typeName(p, '   ');
    await press(p, filled(formOf(p.env.tree))[0], 'CH105');
    if (kinds(p, 'create').length) wrong.push('an empty name sends nothing');
    const box = fieldNamed(formOf(p.env.tree), W().X127[0]);
    if (!box || String(box.props['aria-invalid']) !== 'true') wrong.push('an empty name stands as a problem under Name (aria-invalid)');
  });
  for (const [code, input, id, label] of [['bad-name', 'name', 'CH108', W().X127[0]], ['bad-description', 'description', 'CH109', W().X127[1]]]) {
    await withPage({ at: SETS, answers: { create: refused(400, code, { input }) } }, async (p) => {
      await openForm(p, 'ST6');
      await typeName(p, 'Guard dogs');
      await press(p, filled(formOf(p.env.tree))[0], 'CH105');
      const f = formOf(p.env.tree);
      const box = f && fieldNamed(f, label);
      const line = plain(W()[id]);
      const lineNode = f && visibleAll(f, (x) => flat(vtext(x)) === line && x.props.id)[0];
      if (!box || String(box.props['aria-invalid']) !== 'true') wrong.push(`${code}: the field ${label} is aria-invalid`);
      if (!lineNode) wrong.push(`${code}: "${line}" (${id}) stands under ${label}, with an id`);
      else if (box && !String(box.props['aria-describedby'] || '').split(/\s+/).includes(lineNode.props.id)) wrong.push(`${code}: ${label} is described by ${id}`);
      if (box && !focusedOn(p, (x) => x.props.id === box.props.id)) wrong.push(`${code}: focus goes to ${label}`);
      if (secretShown(p.env.tree)) wrong.push(`${code}: none of the operation's words`);
    });
  }
  const top = async (answer, what, want, retry) => {
    await withPage({ at: SETS, answers: { create: [answer, null] } }, async (p) => {
      await openForm(p, 'ST6');
      await typeName(p, 'Guard dogs');
      await press(p, filled(formOf(p.env.tree))[0], 'CH105');
      const f = formOf(p.env.tree);
      const panel = f && panelOf(f);
      const wantTitle = retry ? words('CH506')[0] : W().CH43;
      if (!panel || panel.title !== wantTitle || !panel.words.includes(want)) { wrong.push(`${what}: the form's top reads "${wantTitle}" over "${want}"; got ${show(panel && panel.words)}`); return; }
      if (panel && order(f, panel.alert) > order(f, fieldNamed(f, W().X127[0]))) wrong.push(`${what}: the panel stands at the form's top`);
      if (secretShown(p.env.tree)) wrong.push(`${what}: none of the operation's words`);
      if (retry) {
        if (buttonNamed(panel.alert, W().X33[0])) { wrong.push(`${what}: no "Try again"`); return; }
        const reloadBtn = buttonNamed(panel.alert, words('CH507')[0]);
        if (!reloadBtn) { wrong.push(`${what}: "Reload"`); return; }
        let reloads = 0;
        const prevReload = global.window.location.reload;
        global.window.location.reload = () => { reloads += 1; };
        try { await press(p, reloadBtn, 'Reload'); } finally { global.window.location.reload = prevReload; }
        if (reloads !== 1 || kinds(p, 'create').length !== 1) wrong.push(`${what}: Reload reloads with no second create; reloads=${reloads} creates=${kinds(p, 'create').length}`);
      }
    });
  };
  await top(refused(409, 'protected-concept', { concepts: ['tk-dog'] }), 'held', plain(fill(W().CH47, { concept: 'dog' })), false);
  await top(R500, 'a 500', W().CH52, true);
  await top(THROW, 'a failed fetch', W().CH52, true);
  await top(refused(409, 'unreached-parent', { input: 'parent' }), 'unreached-parent', W().CH54, false);
  await withPage({ at: SETS, answers: { create: R401 } }, async (p) => {
    await openForm(p, 'ST6');
    await typeName(p, 'Guard dogs');
    await press(p, filled(formOf(p.env.tree))[0], 'CH105');
    if (!p.status.includes(401)) wrong.push(`a 401 goes to the gate (onReadStatus 401); got ${show(p.status)}`);
  });
  assert(wrong.length === 0, `ST6 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

// ── ST7 to ST10: where a set sits ────────────────────────────────────────────────────────────────────────────────

test('ST7: the where card: a row of its own under the row, CH112 an h3 with focus, one line per holder with CH113 where allowed, CH114, one card at a time', async () => {
  await withPage({ at: SETS }, async (p) => {
    const wrong = [];
    const card = await openWhere(p, 'show dogs', 'ST7');
    const control = whereOf(p.env.tree, 'show dogs');
    if (!control || String(control.props['aria-expanded']) !== 'true' || !hasClass(control, 'explorer-control-open')) wrong.push('CH110 reads as open (aria-expanded, explorer-control-open)');
    const { next } = rowAndNext(p.env.tree, control);
    const cell = next && cellsOf(next)[0];
    if (!next || !contains(next, card) || cellsOf(next).length !== 1) wrong.push('the card stands in a row of its own under the row, in one cell');
    else if (!(Number(cell.props.colSpan) >= 4)) wrong.push(`the cell spans every column; got colSpan ${show(cell.props.colSpan)}`);
    const title = titleIn(card, fill(W().CH112, { name: 'show dogs' }));
    if (!title || title.type !== 'h3' || String(title.props.tabIndex) !== '-1') wrong.push(`the title "${fill(W().CH112, { name: 'show dogs' })}" (CH112) is an h3 with tabIndex -1`);
    if (!focusedOn(p, (f) => f === title || (f.type === 'h3' && flat(vtext(f)) === fill(W().CH112, { name: 'show dogs' })))) wrong.push('the title takes focus');
    const lines = visibleAll(card, (x) => x.type === 'li');
    const holderNames = lines.map((li) => { const a = linksIn(li)[0]; return a ? flat(vtext(a)) : null; });
    if (show(holderNames) !== show(['dogs', 'working dogs'])) wrong.push(`one line per holder, its name a link; got ${show(holderNames)}`);
    for (const parent of ['dogs', 'working dogs']) {
      const b = takeOut(p.env.tree, 'show dogs', parent);
      if (!b) wrong.push(`the line ${parent} ends with "${fill(W().CH113, { name: 'show dogs', parent })}" (CH113)`);
      else if (!hasClass(b, 'explorer-text-control')) wrong.push('CH113 is a text control');
    }
    const put = buttonNamed(card, fill(W().CH114, { name: 'show dogs' }));
    if (!put) wrong.push(`"${fill(W().CH114, { name: 'show dogs' })}" (CH114) stands under the list`);
    else if (lines.length && order(card, put) < order(card, lines[lines.length - 1])) wrong.push('CH114 comes after the lines');
    await press(p, whereOf(p.env.tree, 'show dogs'), 'CH110 again');
    if (whereCard(p.env.tree)) wrong.push('CH110 again closes the card');
    if (!focusedOn(p, (f) => isButton(f) && nameOf(f) === fill(W().CH110, { name: 'show dogs' }))) wrong.push('focus returns to CH110');
    for (const name of ['firmware breeds', 'peer pack']) {
      await openWhere(p, name, 'ST7');
      const c = whereCard(p.env.tree);
      if (!c || !linkNamed(c, 'dogs')) wrong.push(`${name}: its line names dogs`);
      if (takeOut(p.env.tree, name, 'dogs')) wrong.push(`${name}: its line has no CH113, since ${name === 'peer pack' ? 'a peer' : 'firmware'} made the link`);
    }
    await openWhere(p, 'working dogs', 'ST7');
    await press(p, deleteOf(p.env.tree, 'herding dogs'), 'CH111 on herding dogs');
    if (whereCard(p.env.tree)) wrong.push('opening another row\'s card closes the first');
    if (!confirmCard(p.env.tree)) wrong.push('the delete confirm opens in its place');
    assert(wrong.length === 0, `ST7 (${ADR} Decisions 3 and 4): ${wrong.join('; ')}`);
  });
});

test('ST8: putting a set in another set: CH114\'s chooser, one link-set at once, the card\'s controls off while it goes, focus kept, CH115; already-linked CH159', async () => {
  const wrong = [];
  const h = hold();
  await withPage({ at: SETS, answers: { link: h } }, async (p) => {
    const card = await openWhere(p, 'herding dogs', 'ST8');
    const put = buttonNamed(card, fill(W().CH114, { name: 'herding dogs' }));
    assert(put, 'ST8: CH114');
    await press(p, put, 'CH114');
    const fc = floatingCard(p.env.tree);
    const names = fc ? chooserRows(fc).map((r) => strings(r)[0]) : null;
    if (show(names) !== show(['dogs', 'firmware breeds', 'peer pack', 'show dogs'])) wrong.push(`the chooser leaves out the set and the sets it sits in; got ${show(names)}`);
    const show2 = fc && chooserRows(fc).find((r) => strings(r)[0] === 'show dogs');
    const sets0 = kinds(p, 'sets').length;
    await press(p, show2, 'the row show dogs');
    const posts = kinds(p, 'link');
    if (posts.length !== 1 || show(posts[0] && posts[0].body) !== show({ set: 'tk-herding', parent: 'tk-show' })) wrong.push(`a choice sends one link-set { set, parent } at once; got ${show(posts.map((c) => c.body))}`);
    const c2 = whereCard(p.env.tree);
    const live = c2 ? [...buttonsIn(c2)].filter((b) => !(b.props.disabled === true || String(b.props['aria-disabled']) === 'true')) : [];
    if (!c2 || live.length) wrong.push(`while it goes every control of the card is aria-disabled; got ${show(live.map(nameOf))}`);
    const putNow = c2 && buttonNamed(c2, fill(W().CH114, { name: 'herding dogs' }));
    if (!putNow || putNow.props.disabled === true || String(putNow.props['aria-disabled']) !== 'true') wrong.push(`while it goes CH114 is aria-disabled, not disabled, so it keeps focus; got ${show(putNow && { disabled: putNow.props.disabled, aria: putNow.props['aria-disabled'] })}`);
    if (!focusedOn(p, (f) => isButton(f) && hasClass(f, 'explorer-chooser-button') && nameOf(f) === fill(W().CH114, { name: 'herding dogs' }))) wrong.push(`the choice puts focus back on CH114; got ${show(lastFocus(p) && flat(vtext(lastFocus(p))))}`);
    const focusCalls = p.focused.length;
    const again = c2 && takeOut(p.env.tree, 'herding dogs', 'working dogs');
    if (again) await press(p, again, 'CH113 while the link goes');
    if (kinds(p, 'unlink').length) wrong.push('a second press while a change goes sends nothing');
    h.release(null);
    await calm(p);
    if (kinds(p, 'sets').length !== sets0 + 1) wrong.push('linked: the tab reads again');
    const c3 = whereCard(p.env.tree);
    if (!c3 || !linkNamed(c3, 'show dogs')) wrong.push('linked: the card stays open, with the new line');
    const want = plain(fill(W().CH115, { name: 'herding dogs', parent: 'show dogs' }));
    if (toastWords(p.env.tree) !== want) wrong.push(`linked: the toast reads "${want}"; got ${show(toastWords(p.env.tree))}`);
    const tb = toastButtons(p.env.tree) || [];
    if (!tb.includes(W().CH34) || !tb.some((n) => n === W().CH64[0] || n.startsWith(W().CH64[0]))) wrong.push(`linked: "See the change" and "Close"; got ${show(tb)}`);
    if (p.focused.length !== focusCalls) wrong.push(`linked: focus stays on CH114, moved by nothing; got ${show(p.focused.slice(focusCalls).map((f) => flat(vtext(f))))}`);
  });
  await withPage({ at: SETS, answers: { link: ok({ link: { set: 'tk-herding', parent: 'tk-show' }, outcome: 'already-linked', concepts: [], loop: null, note: null, change: null }) } }, async (p) => {
    const card = await openWhere(p, 'herding dogs', 'ST8');
    await press(p, buttonNamed(card, fill(W().CH114, { name: 'herding dogs' })), 'CH114');
    await press(p, chooserRows(floatingCard(p.env.tree)).find((r) => strings(r)[0] === 'show dogs'), 'the row show dogs');
    const want = plain(fill(W().CH159, { name: 'herding dogs', parent: 'show dogs' }));
    if (toastWords(p.env.tree) !== want) wrong.push(`already-linked: the toast reads "${want}" (CH159); got ${show(toastWords(p.env.tree))}`);
    const tb = toastButtons(p.env.tree) || [];
    if (tb.length !== 1 || !tb[0].startsWith(W().CH64[0])) wrong.push(`already-linked: "Close" alone; got ${show(tb)}`);
    if (kinds(p, 'sets').length < 2) wrong.push('already-linked: the tab reads again');
  });
  assert(wrong.length === 0, `ST8 (${ADR} Decision 4): ${wrong.join('; ')}`);
});

test('ST9: taking a set out: one unlink-set at once; CH116; CH117 with "Delete {name}…" for a set left in no set, which stays as a stray and whose card reads X148; focus on the title; already-unlinked CH160', async () => {
  const wrong = [];
  await withPage({ at: SETS }, async (p) => {
    await openWhere(p, 'show dogs', 'ST9');
    await press(p, takeOut(p.env.tree, 'show dogs', 'working dogs'), 'CH113');
    const posts = kinds(p, 'unlink');
    if (posts.length !== 1 || show(posts[0].body) !== show({ set: 'tk-show', parent: 'tk-working' })) wrong.push(`CH113 sends one unlink-set { set, parent }, asking nothing; got ${show(posts.map((c) => c.body))}`);
    const want = plain(fill(W().CH116, { name: 'show dogs', parent: 'working dogs' }));
    if (toastWords(p.env.tree) !== want) wrong.push(`reached: the toast reads "${want}"; got ${show(toastWords(p.env.tree))}`);
    const c = whereCard(p.env.tree);
    if (!c || linkNamed(c, 'working dogs')) wrong.push('the card stays open without the line taken out');
    const title = fill(W().CH112, { name: 'show dogs' });
    if (!focusedOn(p, (f) => f.type === 'h3' && flat(vtext(f)) === title)) wrong.push(`after the take-out focus is on the card's title "${title}", the line it was on gone; got ${show(lastFocus(p) && flat(vtext(lastFocus(p))))}`);
  });
  await withPage({ at: SETS }, async (p) => {
    await openWhere(p, 'herding dogs', 'ST9');
    await press(p, takeOut(p.env.tree, 'herding dogs', 'working dogs'), 'CH113');
    const want = plain(fill(W().CH117, { name: 'herding dogs', parent: 'working dogs' }));
    if (toastWords(p.env.tree) !== want) wrong.push(`not reached: the toast reads "${want}"; got ${show(toastWords(p.env.tree))}`);
    const t = toastOf(p.env.tree);
    const del = t && buttonNamed(t, fill(W().CH111, { name: 'herding dogs' }));
    const see = t && [...buttonsIn(t), ...linksIn(t)].find((x) => nameOf(x) === W().CH34);
    if (!del) wrong.push(`the toast holds "${fill(W().CH111, { name: 'herding dogs' })}"`);
    else if (see && order(t, del) > order(t, see)) wrong.push('"Delete {name}…" comes before "See the change"');
    const lines = (tree) => { const c = whereCard(tree); return c ? visibleAll(c, (x) => x.type === 'li').map((li) => flat(vtext(li))) : null; };
    if (show(lines(p.env.tree)) !== show([W().X148])) wrong.push(`the card, open, has one line "${W().X148}" (X148); got ${show(lines(p.env.tree))}`);
    if (!focusedOn(p, (f) => f.type === 'h3' && flat(vtext(f)) === fill(W().CH112, { name: 'herding dogs' }))) wrong.push('after the take-out focus is on the card\'s title');
    const r = rowNamed(p.env.tree, 'herding dogs');
    if (!r) wrong.push('the row stays, though list-sets lists it no more');
    else {
      if (!r.text.includes(W().X148)) wrong.push(`its "Sits inside" reads "${W().X148}"; got ${show(r.text)}`);
      if (!whereOf(p.env.tree, 'herding dogs') || !deleteOf(p.env.tree, 'herding dogs')) wrong.push('the stray keeps its controls');
    }
    if (whereOf(p.env.tree, 'herding dogs')) {
      await press(p, whereOf(p.env.tree, 'herding dogs'), 'CH110, closing');
      await press(p, whereOf(p.env.tree, 'herding dogs'), 'CH110, opening again');
      if (show(lines(p.env.tree)) !== show([W().X148])) wrong.push(`the card opened again on the stray has one line "${W().X148}"; got ${show(lines(p.env.tree))}`);
    }
    if (del) {
      await press(p, del, 'the toast\'s CH111');
      const dry = kinds(p, 'dry');
      if (dry.length !== 1 || dry[0].body.set !== 'tk-herding') wrong.push(`the toast's control sends the dry run for herding dogs; got ${show(dry.map((c) => c.body))}`);
      if (!confirmCard(p.env.tree)) wrong.push('and opens the delete confirm on the row');
    }
  });
  await withPage({ at: SETS, answers: { unlink: ok({ link: { set: 'tk-show', parent: 'tk-dogs' }, outcome: 'already-unlinked', reached: true, wordLink: null, note: null, letters: [] }) } }, async (p) => {
    await openWhere(p, 'show dogs', 'ST9');
    await press(p, takeOut(p.env.tree, 'show dogs', 'dogs'), 'CH113');
    const want = plain(fill(W().CH160, { name: 'show dogs', parent: 'dogs' }));
    if (toastWords(p.env.tree) !== want) wrong.push(`already-unlinked: the toast reads "${want}" (CH160); got ${show(toastWords(p.env.tree))}`);
    const tb = toastButtons(p.env.tree) || [];
    if (tb.length !== 1 || !tb[0].startsWith(W().CH64[0])) wrong.push(`already-unlinked: "Close" alone; got ${show(tb)}`);
  });
  assert(wrong.length === 0, `ST9 (${ADR} Decisions 4 and 7): ${wrong.join('; ')}`);
});

test('ST10: a refused take-out turns the card into the panel CH118: CH119 with the counts, CH333 with its lock line, CH121 and their lines\' controls gone, CH47, CH52, CH54, the gate', async () => {
  const wrong = [];
  // A page that does not open (a safety value whose module is missing) is one wrong among the rest, so each refusal
  // below still runs (firmware-safety-switch #3).
  const refusedCard = async ({ graph, safety, role, ...answers }, name, parent, what, check) => {
    try {
      await withPage({ at: SETS, graph, answers, safety, role }, async (p) => {
        await openWhere(p, name, what);
        const b = takeOut(p.env.tree, name, parent);
        if (!b) { wrong.push(`${what}: CH113 on ${parent}`); return; }
        await press(p, b, 'CH113');
        const card = whereCard(p.env.tree) || p.env.tree;
        const panel = panelOf(card);
        const wantTitle = what === 'a 500' || what === 'a retry out' ? words('CH506')[0] : fill(W().CH118, { name });
        if (!panel || panel.title !== wantTitle) { wrong.push(`${what}: the panel is titled "${wantTitle}"; got ${show(panel && panel.words)}`); return; }
        if (!focusedOn(p, (f) => f === panel.alert || contains(panel.alert, f) || (f.props && hasClass(f, 'explorer-set-where')))) wrong.push(`${what}: the panel takes focus`);
        if (secretShown(p.env.tree)) wrong.push(`${what}: none of the operation's words`);
        await check(p, panel);
      });
    } catch (err) { wrong.push(`${what}: ${firstLine(err.message)}`); }
  };
  await refusedCard({ unlink: refused(409, 'not-empty', { input: 'set' }) }, 'working dogs', 'dogs', 'not-empty', async (p, panel) => {
    // working dogs holds 3 elements, and three rows sit inside it: herding dogs, show dogs and puppies' superset.
    const want = fill(W().CH119, { parent: 'dogs', name: 'working dogs', count: `${fill(W().X94[2], { n: 3 })} and ${fill(W().X94[0], { n: 3 })}` });
    if (!panel.words.includes(want)) wrong.push(`not-empty: "${want}" (CH119); got ${show(panel.words)}`);
    if (!buttonNamed(panel.alert, fill(W().CH114, { name: 'working dogs' }))) wrong.push('not-empty: CH114 is its way on');
  });
  // Re-aimed by firmware-safety-switch #3: CH120 retires, and CH333 stands in its place, followed by CH330 for the owner
  // or CH331 for an admin. The safety value is the default, locked, given the role LockLine reads.
  for (const role of ['owner', 'admin']) {
    const what = `firmware-link as ${role}`;
    await refusedCard({ safety: { role }, role, unlink: refused(409, 'firmware-link') }, 'show dogs', 'dogs', what, async (p, panel) => {
      const lock = followWrong(panel.alert, fill(W().CH333, { name: 'show dogs', parent: 'dogs' }), { role, sentOff: false });
      if (lock) wrong.push(`${what}: CH333 in CH120's place (${SAFETY_ADR} § 5): ${lock}`);
      await press(p, whereOf(p.env.tree, 'show dogs'), 'CH110 to close');
      if (panelOf(p.env.tree)) wrong.push(`${what}: the panel goes once the card closes`);
      await openWhere(p, 'show dogs', what);
      if (takeOut(p.env.tree, 'show dogs', 'dogs')) wrong.push(`${what}: that line shows no CH113 from then on`);
      if (!takeOut(p.env.tree, 'show dogs', 'working dogs')) wrong.push(`${what}: the other line keeps its CH113`);
    });
  }
  // The links read said no peer claims the link; the operation, reading the letters again, finds that one does.
  const peered = makeGraph();
  peered.sets.get('tk-show').author = PEER;
  await refusedCard({ graph: peered, unlink: refused(409, 'peer-link') }, 'show dogs', 'dogs', 'peer-link', async (p, panel) => {
    const want = fill(W().CH121, { author: cut8(PEER), name: 'show dogs', parent: 'dogs' });
    if (!panel.words.includes(want)) wrong.push(`peer-link: "${want}" (CH121), the author cut to 8; got ${show(panel.words)}`);
  });
  await refusedCard({ unlink: refused(409, 'protected-concept', { concepts: ['tk-dog'] }) }, 'show dogs', 'dogs', 'held', async (p, panel) => {
    if (!panel.words.includes(plain(fill(W().CH47, { concept: 'dog' })))) wrong.push(`held: CH47 naming dog; got ${show(panel.words)}`);
  });
  await refusedCard({ unlink: [R500, null] }, 'show dogs', 'dogs', 'a 500', async (p, panel) => {
    if (!panel.words.includes(W().CH52)) wrong.push(`a 500: CH52; got ${show(panel.words)}`);
    if (buttonNamed(panel.alert, W().X33[0])) wrong.push('a 500: no Try again');
    const reloadBtn = buttonNamed(panel.alert, words('CH507')[0]);
    if (!reloadBtn) { wrong.push('a 500: Reload'); return; }
    let reloads = 0;
    const prevReload = global.window.location.reload;
    global.window.location.reload = () => { reloads += 1; };
    try { await press(p, reloadBtn, 'Reload'); } finally { global.window.location.reload = prevReload; }
    if (reloads !== 1 || kinds(p, 'unlink').length !== 1) wrong.push(`Reload reloads with no second unlink; reloads=${reloads} unlinks=${kinds(p, 'unlink').length}`);
  });
  await refusedCard({ unlink: refused(409, 'word-link') }, 'show dogs', 'dogs', 'another code', async (p, panel) => {
    if (!panel.words.includes(W().CH54)) wrong.push(`another code: CH54; got ${show(panel.words)}`);
    if (!buttonNamed(panel.alert, W().CH53[0])) wrong.push('another code: CH53');
  });
  await withPage({ at: SETS, answers: { unlink: R401 } }, async (p) => {
    await openWhere(p, 'show dogs', 'ST10');
    await press(p, takeOut(p.env.tree, 'show dogs', 'dogs'), 'CH113');
    if (!p.status.includes(401)) wrong.push(`a 401 goes to the gate; got ${show(p.status)}`);
  });
  // unreached shows Reload and no Try again (never resends a write).
  await refusedCard({ unlink: [R500, null] }, 'show dogs', 'dogs', 'a retry out', async (p, panel) => {
    if (buttonNamed(panel.alert, W().X33[0]) || !buttonNamed(panel.alert, words('CH507')[0])) {
      wrong.push('unreached shows Reload and no Try again');
    }
  });
  assert(wrong.length === 0, `ST10 (${ADR} Decisions 4 and 8): ${wrong.join('; ')}`);
});

// ── ST11 to ST13: delete ─────────────────────────────────────────────────────────────────────────────────────────

test('ST11: CH111 sends the dry run and opens the confirm under the row: an h3 CH55 with focus, CH56, the rows, CH57, CH58, CH59 and CH60', async () => {
  const wrong = [];
  await withPage({ at: SETS }, async (p) => {
    await openDelete(p, 'herding dogs', 'ST11');
    const dry = kinds(p, 'dry');
    // Re-aimed by story firmware-safety-switch #4 (ADR 0004 § 1a): the row's dry run accepts.
    if (dry.length !== 1 || canon(dry[0].body) !== canon({ set: 'tk-herding', dryRun: true, acceptBreaking: true })) wrong.push(`one POST of delete-set { set, dryRun: true, acceptBreaking: true } (story firmware-safety-switch #4); got ${show(dry.map((c) => c.body))}`);
    const control = deleteOf(p.env.tree, 'herding dogs');
    if (!control || String(control.props['aria-expanded']) !== 'true') wrong.push('CH111 reads as open');
    const card = confirmCard(p.env.tree);
    const { next } = control ? rowAndNext(p.env.tree, control) : {};
    if (!card || !next || !contains(next, card)) wrong.push('the confirm stands in the row under the row');
    const title = card && titleIn(card, fill(W().CH55, { name: 'herding dogs' }));
    if (!title || title.type !== 'h3') wrong.push(`the title "${fill(W().CH55, { name: 'herding dogs' })}" (CH55) is an h3`);
    if (!focusedOn(p, (f) => f.type === 'h3' && flat(vtext(f)) === fill(W().CH55, { name: 'herding dogs' }))) wrong.push('the title takes focus');
    if (card) {
      if (!hasText(card, fill(W().CH56, { name: 'herding dogs' }))) wrong.push('CH56');
      const items = visibleAll(card, (x) => x.type === 'li').map((li) => flat(vtext(li)));
      const want = ['working dogs IS_A_SUPERSET_OF herding dogs', W().CH142[1].replace('{n}', '3')];
      if (show(items) !== show(want)) wrong.push(`the rows: the parent link and the tags; got ${show(items)}`);
      if (!monoTexts(card).includes('IS_A_SUPERSET_OF')) wrong.push('the type stands in mono');
      if (!hasText(card, W().CH58)) wrong.push('CH58');
      const del = filled(card)[0];
      if (!del || flat(vtext(del)) !== fill(W().CH59, { name: 'herding dogs' })) wrong.push('CH59, filled');
      const keep = buttonNamed(card, fill(W().CH60, { name: 'herding dogs' }));
      if (!keep) wrong.push('CH60');
      else {
        await press(p, keep, 'CH60');
        if (confirmCard(p.env.tree)) wrong.push('CH60 closes the confirm');
        if (!focusedOn(p, (f) => isButton(f) && nameOf(f) === fill(W().CH111, { name: 'herding dogs' }))) wrong.push('focus returns to CH111');
      }
    }
    await openDelete(p, 'herding dogs', 'ST11');
    const h3 = titleIn(confirmCard(p.env.tree), fill(W().CH55, { name: 'herding dogs' }));
    await key(p, h3, 'Escape', 'the confirm');
    if (confirmCard(p.env.tree)) wrong.push('Esc closes the confirm');
    if (kinds(p, 'delete').length) wrong.push('nothing is deleted');
  });
  const many = ok({ set: { tapestryKey: 'tk-herding' }, outcome: 'would-delete', counts: { nodes: 1, tags: 0, relationships: 12 },
    relationships: Array.from({ length: 12 }, (_, i) => ({ type: 'HAS_ELEMENT', direction: 'out', from: 'tk-herding', to: `tk-e${i}`, node: { tapestryKey: `tk-e${i}`, name: `pup ${i}` }, properties: {}, tag: null })) });
  await withPage({ at: SETS, answers: { dry: many } }, async (p) => {
    await openDelete(p, 'herding dogs', 'ST11');
    const card = confirmCard(p.env.tree);
    const items = card ? visibleAll(card, (x) => x.type === 'li').map((li) => flat(vtext(li))) : [];
    if (items.length !== 11 || items[10] !== fill(W().CH57, { n: 2 })) wrong.push(`past 10 rows, CH57 counts the rest; got ${show(items.slice(9))}`);
  });
  assert(wrong.length === 0, `ST11 (${ADR} Decision 9): ${wrong.join('; ')}`);
});

test('ST12: a blocked delete lists one line per code, in order, its counts added up, under CH50, with no delete button', async () => {
  const R = (code, kind, count) => ({ code, kind, count, nodes: [], message: SECRET, clearedByWithLinks: kind === 'links' });
  const reasons = [R('still-linked', 'links', 2), R('claimed', 'letters', 1), R('in-use', 'enumerates', 1), R('not-empty', 'sets', 1), R('not-empty', 'elements', 2), R('still-linked', 'links', 1), R('in-use', 'field-value', 1)];
  await withPage({ at: SETS, answers: { dry: ok({ set: { tapestryKey: 'tk-herding' }, outcome: 'blocked', reasons }) } }, async (p) => {
    const wrong = [];
    await openDelete(p, 'herding dogs', 'ST12');
    const panel = panelOf(p.env.tree);
    const name = 'herding dogs';
    if (!panel || panel.title !== fill(W().CH50[0], { name })) { assert(false, `ST12: the panel is titled "${fill(W().CH50[0], { name })}"; got ${show(panel && panel.words)}`); }
    if (!panel.words.includes(fill(W().CH50[1], { name }))) wrong.push('CH50\'s sentence');
    const items = visibleAll(panel.alert, (x) => x.type === 'li').map((li) => flat(vtext(li)));
    const want = [
      fill(W().CH122, { name, count: `${fill(W().X94[2], { n: 2 })} and ${W().W6[0]}` }),
      fill(words('CH123')[1], { name, count: 2 }),
      fill(W().CH124, { name }),
      fill(words('CH125')[1], { name, count: 3 }),
    ];
    if (show(items) !== show(want)) wrong.push(`the lines: ${show(want)}; got ${show(items)}`);
    if (buttonsIn(p.env.tree).some((b) => flat(vtext(b)) === fill(W().CH59, { name }))) wrong.push('no delete button');
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `ST12 (${ADR} Decisions 8 and 9): ${wrong.join('; ')}`);
  });
  // One field and one relationship: CH123's and CH125's forms for one (review 1).
  const ones = [R('in-use', 'field-value', 1), R('still-linked', 'links', 1)];
  await withPage({ at: SETS, answers: { dry: ok({ set: { tapestryKey: 'tk-herding' }, outcome: 'blocked', reasons: ones }) } }, async (p) => {
    await openDelete(p, 'herding dogs', 'ST12');
    const panel = panelOf(p.env.tree);
    const name = 'herding dogs';
    const items = panel ? visibleAll(panel.alert, (x) => x.type === 'li').map((li) => flat(vtext(li))) : null;
    const want = [fill(words('CH123')[0], { name }), fill(words('CH125')[0], { name })];
    assert(show(items) === show(want), `ST12 (${ADR} Decision 8): a count of one reads ${show(want)}; got ${show(items)}`);
  });
});

// Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decisions 5 and 9): a node with Atoms can't be deleted.
const CH369 = "{name} has Atoms. A node with Atoms can't be deleted yet.";
test('ST12b [node-reduction-verdict #2, AC9]: deleting a set that has Atoms is blocked with CH369 under CH50, and no delete button', async () => {
  const name = 'herding dogs';
  const reasons = [{ code: 'has-atoms', kind: 'atoms', count: 1, nodes: [{ tapestryKey: 'tk-herding', name }], message: SECRET, clearedByWithLinks: false }];
  await withPage({ at: SETS, answers: { dry: ok({ set: { tapestryKey: 'tk-herding' }, outcome: 'blocked', reasons }) } }, async (p) => {
    await openDelete(p, name, 'ST12b');
    const panel = panelOf(p.env.tree);
    assert(panel && panel.title === fill(W().CH50[0], { name }) && panel.words.includes(fill(CH369, { name })), `ST12b (ADR node-reduction-verdict/0002 Decisions 5 and 9): "${fill(CH369, { name })}" under "${fill(W().CH50[0], { name })}"; got ${show(panel && panel.words)}`);
    assert(!buttonsIn(p.env.tree).some((b) => flat(vtext(b)) === fill(W().CH59, { name })) && !secretShown(p.env.tree), 'ST12b: no delete button, and none of the operation\'s words');
    assert(!panel.words.includes(fill(W().CH50[1], { name })), 'ST12b: not CH50\'s "says how to clear that block", since nothing clears this one yet');
  });
});

test('ST13: deleting: { set } alone; deleted with CH126 and focus on the head row; already-gone with CH140; refusals under CH50\'s title', async () => {
  const wrong = [];
  await withPage({ at: SETS }, async (p) => {
    await openDelete(p, 'herding dogs', 'ST13');
    const sets0 = kinds(p, 'sets').length;
    await press(p, filled(confirmCard(p.env.tree))[0], 'CH59');
    const posts = kinds(p, 'delete');
    if (posts.length !== 1 || show(posts[0].body) !== show({ set: 'tk-herding' })) wrong.push(`CH59 sends { set } alone, no withLinks, no dryRun; got ${show(posts.map((c) => c.body))}`);
    if (confirmCard(p.env.tree)) wrong.push('deleted: the card closes');
    if (kinds(p, 'sets').length !== sets0 + 1) wrong.push('deleted: the tab reads again');
    if (rowNamed(p.env.tree, 'herding dogs')) wrong.push('deleted: the row is gone');
    const want = plain(fill(W().CH126, { name: 'herding dogs' }));
    if (toastWords(p.env.tree) !== want) wrong.push(`deleted: the toast reads "${want}"; got ${show(toastWords(p.env.tree))}`);
    if (!(toastButtons(p.env.tree) || []).includes(W().CH34)) wrong.push('deleted: "See the change"');
    if (!focusedOn(p, isHead)) wrong.push('deleted: focus moves to the head row');
  });
  await withPage({ at: SETS, answers: { delete: ok({ set: { tapestryKey: 'tk-herding', name: null, address: null, parents: [] }, outcome: 'already-gone', change: null }) } }, async (p) => {
    await openDelete(p, 'herding dogs', 'ST13');
    await press(p, filled(confirmCard(p.env.tree))[0], 'CH59');
    const want = fill(W().CH140, { name: 'herding dogs' });
    if (toastWords(p.env.tree) !== want) wrong.push(`already-gone: the toast reads "${want}"; got ${show(toastWords(p.env.tree))}`);
    if ((toastButtons(p.env.tree) || []).includes(W().CH34)) wrong.push('already-gone: no "See the change"');
  });
  const refusedAt = async (answers, what, want, retry) => {
    await withPage({ at: SETS, answers }, async (p) => {
      await openDelete(p, 'herding dogs', 'ST13');
      if (!answers.dry) await press(p, filled(confirmCard(p.env.tree))[0], 'CH59');
      const panel = panelOf(p.env.tree);
      const wantTitle = retry ? words('CH506')[0] : fill(W().CH50[0], { name: 'herding dogs' });
      if (!panel || panel.title !== wantTitle || !panel.words.includes(want)) { wrong.push(`${what}: "${wantTitle}" over "${want}"; got ${show(panel && panel.words)}`); return; }
      if (retry && (!buttonNamed(panel.alert, words('CH507')[0]) || buttonNamed(panel.alert, W().X33[0]))) wrong.push(`${what}: Reload and no Try again`);
      if (secretShown(p.env.tree)) wrong.push(`${what}: none of the operation's words`);
    });
  };
  await refusedAt({ dry: refused(409, 'still-linked') }, 'a refused dry run', W().CH54, false);
  await refusedAt({ delete: R500 }, 'a 500', W().CH52, true);
  await refusedAt({ delete: refused(409, 'protected-concept', { concepts: ['tk-dog'] }) }, 'held', plain(fill(W().CH47, { concept: 'dog' })), false);
  assert(wrong.length === 0, `ST13 (${ADR} Decision 9): ${wrong.join('; ')}`);
});

// ── ST14 and ST15: the looks, and the rest ───────────────────────────────────────────────────────────────────────

/** Every rule of a style sheet whose selector names `cls`, with the media query it stands in (null for none). */
function rulesFor(css, cls) {
  const out = [];
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const walk = (body, media) => {
    let i = 0;
    while (i < body.length) {
      const open = body.indexOf('{', i);
      if (open < 0) break;
      const sel = body.slice(i, open).trim();
      let depth = 1;
      let j = open + 1;
      while (j < body.length && depth) { if (body[j] === '{') depth += 1; else if (body[j] === '}') depth -= 1; j += 1; }
      const inner = body.slice(open + 1, j - 1);
      if (sel.startsWith('@media')) walk(inner, sel);
      else if (sel.includes(cls)) out.push({ sel, body: inner, media });
      i = j;
    }
  };
  walk(src, null);
  return out;
}

test('ST14: explorer.css holds the head row, the controls cell, the where card and the narrow rule, tokens only and no motion; the new files; ExplorerTable as before for other tables', async () => {
  const wrong = [];
  const css = fs.readFileSync(CSS, 'utf8');
  const head = rulesFor(css, '.explorer-tab-head');
  if (!head.length) wrong.push('a rule for .explorer-tab-head');
  if (!head.some((r) => /justify-content:\s*space-between/.test(r.body))) wrong.push('CH10 stands at the head row\'s right end (justify-content: space-between)');
  const ctl = rulesFor(css, '.explorer-set-controls');
  if (!ctl.some((r) => !r.media && /white-space:\s*nowrap/.test(r.body))) wrong.push('.explorer-set-controls keeps its controls on one line (white-space: nowrap)');
  const narrow = ctl.filter((r) => r.media && /max-width:\s*1023px/.test(r.media) && r.sel.includes('.explorer-sets-change-table'));
  if (!narrow.length) wrong.push('under 1024 px, in .explorer-sets-change-table, a rule moves the controls cell under the row\'s text');
  const where = rulesFor(css, '.explorer-set-where');
  if (!where.some((r) => /max-width:\s*var\(--container-prose\)/.test(r.body))) wrong.push('.explorer-set-where keeps to max-width: var(--container-prose)');
  // The card as the drawing has it (states 4 and 5; review 1): a hairline border, --radius-lg, gap --space-3, lines of
  // 44 px between hairlines.
  const card = where.filter((r) => !r.media && /^\.explorer \.explorer-set-where$/.test(r.sel));
  const cardBody = card.map((r) => r.body).join(';');
  if (!/border:\s*var\(--line-1\)\s+solid\s+var\(--border-hairline\)/.test(cardBody)) wrong.push('.explorer-set-where has a hairline border (var(--line-1) solid var(--border-hairline))');
  if (!/border-radius:\s*var\(--radius-lg\)/.test(cardBody)) wrong.push('.explorer-set-where has border-radius: var(--radius-lg)');
  if (!/(^|[;\s])gap:\s*var\(--space-3\)/.test(cardBody)) wrong.push('.explorer-set-where has gap: var(--space-3)');
  if (!/padding:\s*var\(--space-4\)/.test(cardBody)) wrong.push('.explorer-set-where has padding: var(--space-4)');
  const line = rulesFor(css, '.explorer-set-where-line').filter((r) => !r.media && /^\.explorer \.explorer-set-where-line$/.test(r.sel)).map((r) => r.body).join(';');
  if (!/min-height:\s*var\(--control-h\)/.test(line)) wrong.push('.explorer-set-where-line is at least 44 px high (min-height: var(--control-h))');
  if (!/border-bottom:\s*var\(--line-1\)\s+solid\s+var\(--border-hairline\)/.test(line)) wrong.push('.explorer-set-where-line has a hairline under it');
  if (!rulesFor(css, '.explorer-set-where-line:first-child').some((r) => /border-top:\s*var\(--line-1\)\s+solid\s+var\(--border-hairline\)/.test(r.body))) wrong.push('the first line has a hairline over it');
  // The narrow rule's contents (review 1): the controls cell across the row from its start; an empty one not drawn.
  const narrowCell = narrow.filter((r) => /td\.explorer-set-controls$/.test(r.sel)).map((r) => r.body).join(';');
  if (!/grid-column:\s*1\s*\/\s*-1/.test(narrowCell) || !/justify-self:\s*start/.test(narrowCell)) wrong.push(`under 1024 px the controls cell spans the row (grid-column: 1 / -1) from its start (justify-self: start); got ${show(narrowCell)}`);
  if (!narrow.some((r) => /td\.explorer-set-controls:empty$/.test(r.sel) && /display:\s*none/.test(r.body))) wrong.push('under 1024 px an empty controls cell is not drawn (td.explorer-set-controls:empty { display: none })');
  const ours = [...head, ...ctl, ...where, ...rulesFor(css, '.explorer-sets-change-table')];
  for (const r of ours) {
    if (/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(r.body)) wrong.push(`${r.sel}: no color of its own (tokens only)`);
    if (/transition|animation/.test(r.body)) wrong.push(`${r.sel}: no motion`);
  }
  for (const f of ['NewSetForm.jsx', 'SetChooser.jsx', 'SetWhere.jsx', 'useSetLinks.js']) if (!fs.existsSync(path.join(EXPLORER, f))) wrong.push(`ui/src/pages/explorer/${f} exists`);
  // A table that passes neither rowEnd nor rowAfter draws as before: the concept's Elements tab, for a reader.
  await withPage({ role: null, at: SETS }, async (p) => {
    const r = rowNamed(p.env.tree, 'working dogs');
    if (r && hasClass(cellsOf(r.node)[cellsOf(r.node).length - 1], 'explorer-set-controls')) wrong.push('for a reader the Sets table draws no controls cell');
    const trs = visibleAll(p.env.tree, (x) => x.type === 'tr').filter((tr) => all(tr, isDataCell).length > 0);
    if (trs.length !== bodyRows(p.env.tree).length) wrong.push('no row of its own under any row');
  });
  assert(wrong.length === 0, `ST14 (${ADR} Decision 11): ${wrong.join('; ')}`);
});

test('ST15: the table\'s class for the narrow rule; the controls after the links and "Preview" in the tab order; focus kept on the head row; no panel after its card closes', async () => {
  await withPage({ at: SETS }, async (p) => {
    const wrong = [];
    const table = visibleAll(p.env.tree, (x) => x.type === 'table')[0];
    if (!table || !hasClass(table, 'explorer-sets-change-table')) wrong.push('the Sets table takes explorer-sets-change-table for a writer');
    const r = rowNamed(p.env.tree, 'show dogs');
    if (r) {
      const tab = visibleAll(r.node, (x) => isButton(x) || isLink(x)).map(nameOf);
      const iPreview = tab.findIndex((n) => /^Preview/.test(n));
      const iWhere = tab.indexOf(fill(W().CH110, { name: 'show dogs' }));
      const iLast = Math.max(...['show dogs', 'dogs', 'working dogs'].map((n) => tab.indexOf(n)));
      if (!(iLast < iPreview && iPreview < iWhere)) wrong.push(`the row's links, then "Preview", then the controls; got ${show(tab)}`);
    }
    await openDelete(p, 'herding dogs', 'ST15');
    await press(p, filled(confirmCard(p.env.tree))[0], 'CH59');
    const before = p.focused.length;
    await calm(p);
    if (!focusedOn(p, isHead)) wrong.push('focus stays on the head row after the tab reads again');
    if (p.focused.length > before && !focusedOn(p, isHead)) wrong.push('nothing takes focus from the head row');
    assert(wrong.length === 0, `ST15 (${ADR} Decision 3): ${wrong.join('; ')}`);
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

test('ST17: a take-out or a delete whose commit is not confirmed: the panel says so, with no Try again; the tab is read again, or one more dry run looks', async () => {
  const wrong = [];
  for (const saved of [true, false]) {
    const G = makeGraph();
    await withPage({ at: SETS, graph: G, answers: { unlink: () => { if (saved) G.sets.get('tk-show').parents = G.sets.get('tk-show').parents.filter((k) => k !== 'tk-dogs'); return UNKNOWN; } } }, async (p) => {
      const what = `take-out, ${saved ? 'saved' : 'not saved'}`;
      await openWhere(p, 'show dogs', what);
      const n = kinds(p, 'sets').length;
      await press(p, takeOut(p.env.tree, 'show dogs', 'dogs'), 'CH113');
      const panel = panelOf(whereCard(p.env.tree) || p.env.tree);
      for (const w of unknownWrong(panel && panel.alert, W().X33[0])) wrong.push(`${what}: ${w}`);
      if (kinds(p, 'sets').length !== n + 1) wrong.push(`${what}: the tab is read again`);
      await press(p, whereOf(p.env.tree, 'show dogs'), 'CH110 to close');
      await openWhere(p, 'show dogs', what);
      if (!!takeOut(p.env.tree, 'show dogs', 'dogs') === saved) wrong.push(`${what}: the card's line for dogs ${saved ? 'is gone' : 'stays'}`);
    });
    const L = makeGraph();
    await withPage({ at: SETS, graph: L, answers: { unlink: () => { if (saved) L.sets.get('tk-herding').parents = []; return UNKNOWN; } } }, async (p) => {
      const what = `the last set's take-out, ${saved ? 'saved' : 'not saved'}`;
      const holder = L.sets.get(L.sets.get('tk-herding').parents[0]).name;
      await openWhere(p, 'herding dogs', what);
      await press(p, takeOut(p.env.tree, 'herding dogs', holder), 'CH113');
      if (!rowNamed(p.env.tree, 'herding dogs')) wrong.push(`${what}: the row stays`);
      const panel = panelOf(whereCard(p.env.tree) || p.env.tree);
      for (const w of unknownWrong(panel && panel.alert, W().X33[0])) wrong.push(`${what}: ${w}`);
    });
    const D = makeGraph();
    await withPage({ at: SETS, graph: D, answers: { delete: () => { if (saved) D.sets.delete('tk-herding'); return UNKNOWN; } } }, async (p) => {
      const what = `delete, ${saved ? 'saved' : 'not saved'}`;
      await openDelete(p, 'herding dogs', what);
      const n = kinds(p, 'dry').length;
      await press(p, filled(confirmCard(p.env.tree))[0], 'CH59');
      if (kinds(p, 'dry').length !== n + 1) wrong.push(`${what}: one more dry run`);
      if (kinds(p, 'delete').length !== 1) wrong.push(`${what}: one delete`);
      if (saved) {
        if (rowNamed(p.env.tree, 'herding dogs')) wrong.push(`${what}: the row is gone`);
        if (toastWords(p.env.tree) !== fill(W().CH140, { name: 'herding dogs' })) wrong.push(`${what}: the toast CH140; got ${show(toastWords(p.env.tree))}`);
      } else {
        const panel = panelOf(p.env.tree);
        for (const w of unknownWrong(panel && panel.alert, W().X33[0])) wrong.push(`${what}: ${w}`);
      }
    });
  }
  assert(wrong.length === 0, `ST17: ${wrong.join('; ')}`);
});

// ── runner ──
test('ST16: a second CH111 while a dry run is out sends nothing more until the first answers, then the second row\'s dry run goes and its card reads its own answer', async () => {
  const wrong = [];
  const h = hold();
  await withPage({ at: SETS, answers: { dry: [h, null] } }, async (p) => {
    await openDelete(p, 'show dogs', 'ST16');
    await openDelete(p, 'herding dogs', 'ST16');
    const held = kinds(p, 'dry').map((c) => c.body.set);
    if (show(held) !== show(['tk-show'])) wrong.push(`while the first dry run is out nothing more is sent; got ${show(held)}`);
    h.release(ok({ set: { tapestryKey: 'tk-show' }, outcome: 'blocked', reasons: [{ code: 'not-empty', kind: 'elements', count: 1, nodes: [], message: SECRET, clearedByWithLinks: false }] }));
    await wait(p, 20);
    const sent = kinds(p, 'dry').map((c) => c.body.set);
    if (show(sent) !== show(['tk-show', 'tk-herding'])) wrong.push(`once it answers, herding dogs' dry run goes; got ${show(sent)}`);
    const card = confirmCard(p.env.tree);
    const text = card ? flat(vtext(card)) : '';
    if (!text.includes(W().CH56.replace('{name}', 'herding dogs'))) wrong.push(`herding dogs' card reads its own answer, "${fill(W().CH56, { name: 'herding dogs' })}"; got ${show(text)}`);
    if (panelOf(p.env.tree)) wrong.push('show dogs\' answer, come late, shows no panel');
  });
  assert(wrong.length === 0, `ST16 (${ADR} Decision 9; review 1): ${wrong.join('; ')}`);
});

// ── SS1 to SS4: firmware safety (firmware-safety-switch #3, ADR firmware-safety-switch/0003) ────────────────────────

test('SS1: a take-out refused firmware-link: sent while the page read safety off, CH333, CH340 and CH330, and the switch is read again; sent while it read safety on, CH333 and CH330 alone', async () => {
  const wrong = [];
  for (const sentOff of [true, false]) {
    const what = sentOff ? 'sent unlocked' : 'sent locked';
    const recheck = spy();
    const safety = sentOff ? unlocked('owner', { recheck }) : { role: 'owner', recheck };
    try {
      // The links read lets show dogs leave dogs; the switch came on elsewhere, so the operation refuses firmware-link.
      await withPage({ at: SETS, safety, answers: { unlink: refused(409, 'firmware-link', { input: 'parent' }) } }, async (p) => {
        await openWhere(p, 'show dogs', `SS1 ${what}`);
        const b = takeOut(p.env.tree, 'show dogs', 'dogs');
        if (!b) { wrong.push(`${what}: CH113 on dogs`); return; }
        await press(p, b, 'CH113');
        if (kinds(p, 'unlink').length !== 1) wrong.push(`${what}: guard: the take-out sent one unlink-set; got ${kinds(p, 'unlink').length}`);
        const panel = panelOf(whereCard(p.env.tree) || p.env.tree);
        if (!panel || panel.title !== fill(W().CH118, { name: 'show dogs' })) { wrong.push(`${what}: the panel titled "${fill(W().CH118, { name: 'show dogs' })}" (CH118); got ${show(panel && panel.words)}`); return; }
        const lock = followWrong(panel.alert, fill(W().CH333, { name: 'show dogs', parent: 'dogs' }), { role: 'owner', sentOff });
        if (lock) wrong.push(`${what}: ${lock}`);
        const want = sentOff ? 1 : 0;
        if (recheck.calls.length !== want) wrong.push(`${what}: recheck() is called ${sentOff ? 'once: the page had read safety off, so the switch has moved since' : 'never: a refusal while the page reads safety on is expected'}; got ${recheck.calls.length}`);
      });
    } catch (err) { wrong.push(`${what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `SS1 (${SAFETY_ADR} § 5 and sub-choice 3; AC-12): ${wrong.join('; ')}`);
});

test('SS2: a change of the switch reads list-set-links again, and a line hidden after a firmware-link refusal takes CH113 again once the new read answers firmware false', async () => {
  const wrong = [];
  try {
    await withPage({ at: SETS, safety: { role: 'owner' }, answers: { unlink: refused(409, 'firmware-link', { input: 'parent' }) } }, async (p) => {
      if (kinds(p, 'links').length !== 1) wrong.push(`guard: one read of list-set-links as the tab opens; got ${kinds(p, 'links').length}`);
      await openWhere(p, 'show dogs', 'SS2');
      await press(p, takeOut(p.env.tree, 'show dogs', 'dogs'), 'CH113');
      await press(p, whereOf(p.env.tree, 'show dogs'), 'CH110 to close');
      await openWhere(p, 'show dogs', 'SS2');
      if (takeOut(p.env.tree, 'show dogs', 'dogs')) wrong.push('guard: after the firmware-link refusal, that line shows no CH113 (ST10)');
      const before = kinds(p, 'links').length;
      await resafe(p, unlocked('owner', { version: 1 }));
      const more = kinds(p, 'links').length - before;
      if (more !== 1) wrong.push(`version 1 reads list-set-links again, once (useSafetyFollow, ${SAFETY_ADR} § 4); got ${more} more`);
      // The where card is no form, so the case does not hold it open: it opens it again if the change closed it.
      if (!whereCard(p.env.tree)) await openWhere(p, 'show dogs', 'SS2 after the change');
      if (!takeOut(p.env.tree, 'show dogs', 'dogs')) wrong.push(`the line takes "${fill(W().CH113, { name: 'show dogs', parent: 'dogs' })}" (CH113) again: the new read answers firmware false, and the change dropped the refusal from refusedLinks (${SAFETY_ADR} § 4)`);
      if (!takeOut(p.env.tree, 'show dogs', 'working dogs')) wrong.push('the other line keeps its CH113');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS2 (${SAFETY_ADR} § 4; AC-5): ${wrong.join('; ')}`);
});

/** A graph whose firmware breeds the delete may reach, as list-set-links answers with safety off (no deleteRefused). */
function safetyOffGraph() {
  const G = makeGraph();
  G.sets.get('tk-fw').refused = null;
  return G;
}

test('SS3: CH111 on one of firmware\'s own sets whose dry run answers would-delete with firmware true: CH341\'s first form after the list and before CH58', async () => {
  const wrong = [];
  for (const firmware of [true, false]) {
    const G = safetyOffGraph();
    const dry = (call) => { const a = dryAnswer(G, call.body); return a.__status === 200 ? { ...a, body: { ...a.body, data: { ...a.body.data, firmware } } } : a; };
    await withPage({ at: SETS, graph: G, answers: { dry } }, async (p) => {
      const what = `firmware ${firmware}`;
      await openDelete(p, 'firmware breeds', `SS3 ${what}`);
      const card = confirmCard(p.env.tree);
      if (!card) { wrong.push(`${what}: the confirm card opens`); return; }
      const lis = visibleAll(card, (x) => x.type === 'li');
      if (!lis.length || !hasText(card, W().CH58)) { wrong.push(`${what}: guard: the card lists what goes, then CH58; got ${show(flat(vtext(card)))}`); return; }
      const want = fill(W().CH341[0], { name: 'firmware breeds' });
      const line = textNode(card, want);
      if (!firmware) {
        if (flat(vtext(card)).includes(want)) wrong.push(`${what}: no CH341`);
        return;
      }
      if (!line) wrong.push(`${what}: the card holds "${want}" (CH341, its form for a set); got ${show(flat(vtext(card)))}`);
      else if (!(order(card, lis[lis.length - 1]) < order(card, line) && order(card, line) < order(card, textNode(card, W().CH58)))) wrong.push(`${what}: CH341 stands after the list and before CH58`);
      if (kinds(p, 'delete').length) wrong.push(`${what}: nothing is deleted`);
    });
  }
  assert(wrong.length === 0, `SS3 (${SAFETY_ADR} § 6; AC-7): ${wrong.join('; ')}`);
});

/**
 * Story firmware-safety-switch #4 (ADR firmware-safety-switch/0004 § 1a): firmware breeds' dry run and delete as delete-set
 * answers them with safety off once the call accepts: firmware true, and loadBearing when `lb` names a case, whatever
 * the call sends. A case gives it for both kinds: answers: { dry: a, delete: a }.
 */
const firmwareSetAnswer = (G, lb) => (call) => {
  const a = (call.kind === 'dry' ? dryAnswer : deleteAnswer)(G, call.body || {});
  return a.__status === 200 ? { ...a, body: { ...a.body, data: { ...a.body.data, firmware: true, ...(lb ? { loadBearing: lb } : {}) } } } : a;
};
/** A load-bearing set as the operation answers it (ADR firmware-safety-switch/0002 § 3 and 0004 § 1a): refused load-bearing
 *  unless the call sends acceptBreaking: true; accepted, firmwareSetAnswer's answer. */
const acceptingOnly = (G, lb) => (call) => (call.body && call.body.acceptBreaking === true
  ? firmwareSetAnswer(G, lb)(call)
  : refused(409, 'load-bearing', { input: 'acceptBreaking', loadBearing: lb }));

// Re-aimed by story firmware-safety-switch #4 (plan, "SS4, re-aimed: story 3's load-bearing panel goes"): the row's dry run
// now accepts, so a load-bearing set reaches the confirm card. Story 3's form of this case pinned the refusal panel, CH54
// with the code load-bearing under CH53, that a dry run refused load-bearing showed.
test('SS4: a load-bearing set\'s press reaches the confirm card, not story 3\'s refusal: no "{name} is not deleted", no CH54, no load-bearing code', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const G = safetyOffGraph();
  await withPage({ at: SETS, graph: G, safety: unlocked('owner'), answers: { dry: acceptingOnly(G, 'fields-set') } }, async (p) => {
    await openDelete(p, name, 'SS4');
    if (kinds(p, 'dry').length !== 1) wrong.push(`guard: the press sends one dry run; got ${kinds(p, 'dry').length}`);
    const panel = panelOf(p.env.tree);
    if (panel) wrong.push(`no refusal panel: story 3's "${fill(W().CH50[0], { name })}" (CH50) over CH54, with load-bearing under CH53, goes, since the press's dry run accepts (ADR firmware-safety-switch/0004 § 1a); got ${show(panel.words)}`);
    const card = confirmCard(p.env.tree);
    if (!card || !titleIn(card, fill(W().CH55, { name }))) wrong.push(`the confirm card asks, titled "${fill(W().CH55, { name })}" (CH55); got ${show(card && flat(vtext(card)))}`);
    if (kinds(p, 'delete').length) wrong.push('nothing is deleted');
  });
  assert(wrong.length === 0, `SS4 (re-aimed by story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 1a): ${wrong.join('; ')}`);
});

test('SS5: a set\'s dry run refused firmware-node reads, under CH50, CH339\'s first form then CH330, with CH340 and a recheck only for a dry run sent while the page read safety off', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const sentence = fill(words('CH339')[0], { name });
  const variants = [
    { what: 'sent locked', role: 'owner', sentOff: false },
    { what: 'sent unlocked, owner', role: 'owner', sentOff: true },
    { what: 'sent unlocked, admin', role: 'admin', sentOff: true },
  ];
  for (const v of variants) {
    const recheck = spy();
    const safety = v.sentOff ? unlocked(v.role, { recheck }) : { role: v.role, recheck };
    try {
      // list-set-links lets delete-set take firmware breeds; the switch came on elsewhere, so its dry run meets the lock.
      await withPage({ at: SETS, graph: safetyOffGraph(), role: v.role, safety, answers: { dry: refused(409, 'firmware-node', { input: 'set' }) } }, async (p) => {
        await openDelete(p, name, `SS5 ${v.what}`);
        if (kinds(p, 'dry').length !== 1) wrong.push(`${v.what}: guard: the press sent one dry run; got ${kinds(p, 'dry').length}`);
        const panel = panelOf(p.env.tree);
        if (!panel || panel.title !== fill(W().CH50[0], { name })) { wrong.push(`${v.what}: the refusal in the card's place, under "${fill(W().CH50[0], { name })}" (CH50); got ${show(panel && panel.words)}`); return; }
        const lock = followWrong(panel.alert, sentence, { role: v.role, sentOff: v.sentOff });
        if (lock) wrong.push(`${v.what}: ${lock}`);
        if (panel.words.includes(W().CH54)) wrong.push(`${v.what}: no CH54: the lock sentence stands in its place`);
        if (buttonNamed(panel.alert, W().CH53[0])) wrong.push(`${v.what}: no "${W().CH53[0]}" (CH53)`);
        if (buttonNamed(panel.alert, W().X33[0])) wrong.push(`${v.what}: no "${W().X33[0]}": the same change would be refused the same way (${SAFETY_ADR} § 5)`);
        const want = v.sentOff ? 1 : 0;
        if (recheck.calls.length !== want) wrong.push(`${v.what}: recheck() is called ${v.sentOff ? 'once: the page had read safety off' : 'never: a refusal while the page reads safety on is expected'}; got ${recheck.calls.length}`);
        if (kinds(p, 'delete').length) wrong.push(`${v.what}: nothing is deleted`);
      });
    } catch (err) { wrong.push(`${v.what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `SS5 (story AC-12; ${SAFETY_ADR} § 5, "ChangeFailure ... firmware-node: CH339"): ${wrong.join('; ')}`);
});

// ── SS6 and SS7: a lock refusal's card stays, and any other card closes with its control (review round 2) ─────────

/** Safety read on, as FirmwareSafetyProvider's re-read answers once the switch is on: locked, at `version`. */
const lockedAt = (role, version) => ({ role, locked: true, on: true, version });

test('SS6: firmware breeds\' dry run refused firmware-node while the page read safety off; the re-read turns safety on and "Delete firmware breeds…" goes, but the panel stands, CH339 then CH340 then CH330 or CH331, until Esc, which puts focus on the head row', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const sentence = fill(words('CH339')[0], { name });
  for (const role of ['owner', 'admin']) {
    const G = safetyOffGraph();
    let page = null;
    // recheck() does what FirmwareSafetyProvider's re-read does: the switch is on, so the value turns locked at version
    // 2, and list-set-links, read again as the tab follows, refuses firmware breeds' delete.
    const recheck = () => {
      recheck.calls.push([]);
      G.sets.get('tk-fw').refused = 'firmware-node';
      page.setSafety(lockedAt(role, 2));
    };
    recheck.calls = [];
    try {
      await withPage({ at: SETS, graph: G, role, safety: unlocked(role, { recheck, version: 1 }), answers: { dry: refused(409, 'firmware-node', { input: 'set' }) } }, async (p) => {
        page = p;
        await openDelete(p, name, `SS6 ${role}`);
        await calm(p);
        await calm(p);
        if (recheck.calls.length !== 1) wrong.push(`${role}: guard: recheck() is called once, since the page had read safety off; got ${recheck.calls.length}`);
        if (kinds(p, 'links').length !== 2) wrong.push(`${role}: guard: the tab follows the new version and reads list-set-links again; got ${kinds(p, 'links').length} reads`);
        if (deleteOf(p.env.tree, name)) wrong.push(`${role}: guard: "${fill(W().CH111, { name })}" goes once the new read refuses the delete`);
        const panel = panelOf(p.env.tree);
        if (!panel || panel.title !== fill(W().CH50[0], { name })) { wrong.push(`${role}: the card's panel still stands under "${fill(W().CH50[0], { name })}" (CH50) after the re-read answers and the control goes (${SAFETY_ADR} Amendment 2 item 1); got ${show(panel && panel.words)}`); return; }
        const lock = followWrong(panel.alert, sentence, { role, sentOff: true });
        if (lock) wrong.push(`${role}: ${lock}`);
        const place = confirmCard(p.env.tree);
        await key(p, place, 'Escape', 'the panel\'s place');
        if (confirmCard(p.env.tree) || panelOf(p.env.tree)) wrong.push(`${role}: Esc closes the card`);
        if (!focusedOn(p, isHead)) wrong.push(`${role}: focus goes to the head row, since "${fill(W().CH111, { name })}" is not drawn (${SAFETY_ADR} Amendment 2 item 4); got ${show(lastFocus(p) && { type: lastFocus(p).type, className: lastFocus(p).props.className })}`);
        if (writes(p).length !== 1 || kinds(p, 'delete').length) wrong.push(`${role}: nothing is sent after the one dry run; got ${show(writes(p).map((c) => c.kind))}`);
      });
    } catch (err) { wrong.push(`${role}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `SS6 (story AC-12; ${SAFETY_ADR} Amendment 2 items 1 and 4; guide, "A lock that refuses"): ${wrong.join('; ')}`);
});

test('SS7: firmware breeds\' card, open with safety off, closes when safety comes on and its control goes: once safety is off again no card stands, CH111 reads closed, no second dry run has gone, and a press sends a new one', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const G = safetyOffGraph();
  try {
    await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }) }, async (p) => {
      await openDelete(p, name, 'SS7');
      const card = confirmCard(p.env.tree);
      if (!card || !hasText(card, W().CH58)) { wrong.push(`guard: the press opens the confirm card, which lists what goes, then CH58; got ${show(card && flat(vtext(card)))}`); return; }
      G.sets.get('tk-fw').refused = 'firmware-node';
      await resafe(p, lockedAt('owner', 2));
      await calm(p);
      if (deleteOf(p.env.tree, name)) wrong.push(`guard: "${fill(W().CH111, { name })}" goes once safety is on and the new read refuses the delete`);
      if (confirmCard(p.env.tree)) wrong.push('the card goes with its control as safety comes on');
      G.sets.get('tk-fw').refused = null;
      await resafe(p, unlocked('owner', { version: 3 }));
      await calm(p);
      const after = confirmCard(p.env.tree);
      if (after) wrong.push(`no card stands once safety is off again: it closed with its control and holds no old dry run (${SAFETY_ADR} Amendment 2 item 3); got ${show(flat(vtext(after)))}`);
      const control = deleteOf(p.env.tree, name);
      if (!control) { wrong.push(`guard: "${fill(W().CH111, { name })}" is back once safety is off again`); return; }
      if (String(control.props['aria-expanded']) !== 'false') wrong.push(`"${fill(W().CH111, { name })}" reads closed (aria-expanded false); got ${show(control.props['aria-expanded'])}`);
      if (kinds(p, 'dry').length !== 1) wrong.push(`no second dry run until a press; got ${kinds(p, 'dry').length}`);
      await press(p, control, `"${fill(W().CH111, { name })}"`);
      if (kinds(p, 'dry').length !== 2) wrong.push(`a press sends a new dry run; got ${kinds(p, 'dry').length} in all`);
      const again = confirmCard(p.env.tree);
      if (!again || !hasText(again, W().CH58)) wrong.push(`the press opens the card on the new dry run's answer; got ${show(again && flat(vtext(again)))}`);
      if (kinds(p, 'delete').length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS7 (story AC-5; ${SAFETY_ADR} Amendment 2 item 3; review round 2, finding 16): ${wrong.join('; ')}`);
});

test('SS8: firmware breeds\' delete, out when safety comes on and its control goes: the card stays until the answer, which decides: a 500\'s panel stands until Esc puts focus on the head row; deleted closes the card with CH126', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const gone = ok({ set: { tapestryKey: 'tk-fw', name, address: null, parents: [] }, outcome: 'deleted', counts: { nodes: 1, tags: 3, relationships: 1 }, change: null });
  for (const what of ['a 500', 'deleted']) {
    const G = safetyOffGraph();
    const out = hold();
    try {
      await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }), answers: { delete: out } }, async (p) => {
        await openDelete(p, name, `SS8 ${what}`);
        const del = confirmCard(p.env.tree) && filled(confirmCard(p.env.tree))[0];
        if (!del) { wrong.push(`${what}: guard: the confirm card offers "${fill(W().CH59, { name })}" (CH59)`); return; }
        await press(p, del, 'CH59');
        if (kinds(p, 'delete').length !== 1) wrong.push(`${what}: guard: CH59 sends the delete; got ${kinds(p, 'delete').length}`);
        G.sets.get('tk-fw').refused = 'firmware-node';
        await resafe(p, lockedAt('owner', 2));
        await calm(p);
        if (deleteOf(p.env.tree, name)) wrong.push(`${what}: guard: "${fill(W().CH111, { name })}" goes once safety is on`);
        if (!confirmCard(p.env.tree)) wrong.push(`${what}: the card stays while its delete is out (${SAFETY_ADR} Amendment 2 item 2)`);
        if (what === 'deleted') G.sets.delete('tk-fw');
        out.release(what === 'deleted' ? gone : R500);
        await calm(p);
        await calm(p);
        if (what === 'deleted') {
          if (confirmCard(p.env.tree)) wrong.push('deleted: the card closes');
          const want = plain(fill(W().CH126, { name }));
          if (toastWords(p.env.tree) !== want) wrong.push(`deleted: the toast reads "${want}"; got ${show(toastWords(p.env.tree))}`);
          if (!focusedOn(p, isHead)) wrong.push('deleted: focus moves to the head row');
          return;
        }
        const panel = panelOf(p.env.tree);
        if (!panel || panel.title !== words('CH506')[0] || !panel.words.includes(W().CH52) || !buttonNamed(panel.alert, words('CH507')[0]) || buttonNamed(panel.alert, W().X33[0])) { wrong.push(`${what}: the answer's panel stands, "${words('CH506')[0]}" over "${W().CH52}" (CH52) with Reload and no Try again; got ${show(panel && panel.words)}`); return; }
        await key(p, confirmCard(p.env.tree), 'Escape', 'the panel\'s place');
        if (confirmCard(p.env.tree)) wrong.push(`${what}: Esc closes the card`);
        if (!focusedOn(p, isHead)) wrong.push(`${what}: focus goes to the head row, since "${fill(W().CH111, { name })}" is not drawn (${SAFETY_ADR} Amendment 2 item 4)`);
        if (kinds(p, 'delete').length !== 1) wrong.push(`${what}: nothing more is sent; got ${kinds(p, 'delete').length} deletes`);
      });
    } catch (err) { wrong.push(`${what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `SS8 (${SAFETY_ADR} Amendment 2 items 2 and 4; review round 2, finding 17's rule): ${wrong.join('; ')}`);
});

test('SS9: firmware breeds\' delete, held as safety came on, answers a 500 while its control is gone; safety goes off and on again, and the 500\'s panel still stands until Esc puts focus on the head row', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const G = safetyOffGraph();
  const out = hold();
  try {
    await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }), answers: { delete: out } }, async (p) => {
      await openDelete(p, name, 'SS9');
      const del = confirmCard(p.env.tree) && filled(confirmCard(p.env.tree))[0];
      if (!del) { wrong.push(`guard: the confirm card offers "${fill(W().CH59, { name })}" (CH59)`); return; }
      await press(p, del, 'CH59');
      G.sets.get('tk-fw').refused = 'firmware-node';
      await resafe(p, lockedAt('owner', 2));
      await calm(p);
      if (deleteOf(p.env.tree, name)) wrong.push(`guard: "${fill(W().CH111, { name })}" goes once safety is on`);
      out.release(R500);
      await calm(p);
      await calm(p);
      const first = panelOf(p.env.tree);
      if (!first || !first.words.includes(W().CH52)) { wrong.push(`guard: the 500's panel (CH52) stands though the control has gone; got ${show(first && first.words)}`); return; }
      // Safety goes off again: the control comes back under the panel.
      G.sets.get('tk-fw').refused = null;
      await resafe(p, unlocked('owner', { version: 3 }));
      await calm(p);
      if (!deleteOf(p.env.tree, name)) wrong.push(`guard: "${fill(W().CH111, { name })}" is back once safety is off again`);
      // And on again: the panel the held delete's answer brought still stands, until Esc.
      G.sets.get('tk-fw').refused = 'firmware-node';
      await resafe(p, lockedAt('owner', 4));
      await calm(p);
      if (deleteOf(p.env.tree, name)) wrong.push(`guard: "${fill(W().CH111, { name })}" goes again once safety is on again`);
      const panel = panelOf(p.env.tree);
      if (!panel || !panel.words.includes(W().CH52)) { wrong.push(`the 500's panel still stands once safety is on again: a panel the held delete's answer brought stays until Esc (${SAFETY_ADR} Amendment 2 item 2; review round 4, nit 20); got ${show(panel && panel.words)}`); return; }
      await key(p, confirmCard(p.env.tree), 'Escape', 'the panel\'s place');
      if (confirmCard(p.env.tree)) wrong.push('Esc closes the card');
      if (!focusedOn(p, isHead)) wrong.push(`focus goes to the head row, since "${fill(W().CH111, { name })}" is not drawn (${SAFETY_ADR} Amendment 2 item 4)`);
      if (kinds(p, 'delete').length !== 1) wrong.push(`nothing more is sent; got ${kinds(p, 'delete').length} deletes`);
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS9 (${SAFETY_ADR} Amendment 2 items 2 and 4; review round 4, nit 20): ${wrong.join('; ')}`);
});

// ── SS10 to SS12: a card is kept for one send (review round 5; ADR firmware-safety-switch/0003 Amendment 2 item 5) ──
const FB = 'firmware breeds';
const heldPanel = async (p, G, out, tag) => {
  await openDelete(p, FB, tag);
  const del = confirmCard(p.env.tree) && filled(confirmCard(p.env.tree))[0];
  assert(del, `${tag}: guard: the confirm card offers "${fill(W().CH59, { name: FB })}" (CH59)`);
  await press(p, del, 'CH59');
  G.sets.get('tk-fw').refused = 'firmware-node';
  await resafe(p, lockedAt('owner', 2));
  await calm(p);
  out.release(R500);
  await calm(p);
  await calm(p);
  const pan = panelOf(p.env.tree);
  assert(pan && pan.words.includes(W().CH52) && !deleteOf(p.env.tree, FB), `${tag}: guard: the held delete's 500 panel (CH52) stands with the control gone`);
};
const safetyOff = async (p, G, version) => { G.sets.get('tk-fw').refused = null; await resafe(p, unlocked('owner', { version })); await calm(p); };
const safetyOn = async (p, G, version) => { G.sets.get('tk-fw').refused = 'firmware-node'; await resafe(p, lockedAt('owner', version)); await calm(p); };

test('SS10: after a kept 500 panel and safety off, working dogs\' card opens, then firmware breeds\' again, asking to confirm: safety on closes it and moves no focus', async () => {
  const wrong = [];
  const G = safetyOffGraph();
  const out = hold();
  try {
    await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }), answers: { delete: out } }, async (p) => {
      await heldPanel(p, G, out, 'SS10');
      await safetyOff(p, G, 3);
      await openDelete(p, 'working dogs', 'SS10 working dogs');
      await calm(p);
      await openDelete(p, FB, 'SS10 firmware breeds again');
      await calm(p);
      if (!buttonNamed(p.env.tree, fill(W().CH59, { name: FB }))) { wrong.push(`guard: firmware breeds' card, opened again, asks to confirm with "${fill(W().CH59, { name: FB })}" (CH59)`); return; }
      const before = p.focused.length;
      await safetyOn(p, G, 4);
      if (deleteOf(p.env.tree, FB)) wrong.push(`guard: "${fill(W().CH111, { name: FB })}" goes once safety is on`);
      if (confirmCard(p.env.tree)) wrong.push(`the card, opened afresh and asking to confirm, closes with its control: a new card starts unkept (${SAFETY_ADR} Amendment 2 items 3 and 5; review round 5, finding 22); got ${show(flat(vtext(confirmCard(p.env.tree))).slice(0, 80))}`);
      if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2 item 3); it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
      if (kinds(p, 'delete').length !== 1) wrong.push(`guard: one delete; got ${kinds(p, 'delete').length}`);
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS10 (${SAFETY_ADR} Amendment 2 items 3 and 5; review round 5, finding 22): ${wrong.join('; ')}`);
});

test('SS11: after a kept 500 panel and safety off, the panel shows CH506, CH52 and Reload (no Try again), Reload sends no second delete, and the kept panel stays through safety toggle until Esc', async () => {
  const wrong = [];
  const G = safetyOffGraph();
  const out = hold();
  try {
    await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }), answers: { delete: [out] } }, async (p) => {
      await heldPanel(p, G, out, 'SS11');
      await safetyOff(p, G, 3);
      const pan = panelOf(p.env.tree);
      const reloadBtn = pan && buttonNamed(pan.alert, words('CH507')[0]);
      if (!pan || pan.title !== words('CH506')[0] || !reloadBtn || buttonNamed(pan.alert, W().X33[0]) || !deleteOf(p.env.tree, FB)) { wrong.push(`with safety off, the panel offers "${words('CH507')[0]}" and no "${W().X33[0]}"`); return; }
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try { await press(p, reloadBtn, words('CH507')[0]); } finally { global.window.location.reload = prevReload; }
      if (reloads !== 1 || kinds(p, 'delete').length !== 1) wrong.push(`Reload reloads with no second delete; reloads=${reloads} deletes=${kinds(p, 'delete').length}`);
      await safetyOn(p, G, 4);
      if (!panelOf(p.env.tree)) wrong.push('the kept 500 panel stays through safety off/on until Esc');
      else {
        await key(p, confirmCard(p.env.tree), 'Escape', 'SS11: the panel\'s place');
        if (confirmCard(p.env.tree)) wrong.push('Esc closes the card');
      }
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS11 (${SAFETY_ADR} Amendment 2 items 2, 4 and 5; review round 5, finding 23): ${wrong.join('; ')}`);
});

test('SS12: a 500 met with the control drawn shows CH506, CH52 and Reload (no Try again), Reload sends no second delete, and safety on closes the unkept card', async () => {
  const wrong = [];
  const G = safetyOffGraph();
  try {
    await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }), answers: { delete: [R500] } }, async (p) => {
      await openDelete(p, FB, 'SS12');
      await press(p, filled(confirmCard(p.env.tree))[0], 'CH59');
      await calm(p);
      await calm(p);
      const pan = panelOf(p.env.tree);
      const reloadBtn = pan && buttonNamed(pan.alert, words('CH507')[0]);
      if (!pan || pan.title !== words('CH506')[0] || !reloadBtn || buttonNamed(pan.alert, W().X33[0])) { wrong.push(`the 500's panel offers "${words('CH507')[0]}" and no "${W().X33[0]}"`); return; }
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try { await press(p, reloadBtn, words('CH507')[0]); } finally { global.window.location.reload = prevReload; }
      if (reloads !== 1 || kinds(p, 'delete').length !== 1) wrong.push(`Reload reloads with no second delete; reloads=${reloads} deletes=${kinds(p, 'delete').length}`);
      const before = p.focused.length;
      await safetyOn(p, G, 2);
      if (confirmCard(p.env.tree)) wrong.push('safety on closes the unkept card showing the 500');
      if (p.focused.length !== before) wrong.push(`the close moves no focus; it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS12 (${SAFETY_ADR} Amendment 2 item 3): ${wrong.join('; ')}`);
});

test('SS13: firmware breeds\' delete, out as safety comes on and still out when it goes off, answers a 500 with the control drawn: safety on closes the card and moves no focus; once safety is off again no card stands', async () => {
  const wrong = [];
  const G = safetyOffGraph();
  const out = hold();
  try {
    await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }), answers: { delete: out } }, async (p) => {
      await openDelete(p, FB, 'SS13');
      await press(p, filled(confirmCard(p.env.tree))[0], 'CH59');
      await safetyOn(p, G, 2);
      if (!confirmCard(p.env.tree) || deleteOf(p.env.tree, FB)) { wrong.push('guard: the card stays while its delete is out, its control gone'); return; }
      await safetyOff(p, G, 3);
      out.release(R500);
      await calm(p);
      await calm(p);
      const pan = panelOf(p.env.tree);
      if (!pan || !pan.words.includes(W().CH52) || !deleteOf(p.env.tree, FB)) { wrong.push(`guard: the 500 (CH52) stands with the control drawn; got ${show(pan && pan.words)}`); return; }
      const before = p.focused.length;
      await safetyOn(p, G, 4);
      if (confirmCard(p.env.tree)) wrong.push(`the card, whose delete was still out when its control came back, is no longer kept, so its answer met with the control drawn closes with the control (${SAFETY_ADR} Amendment 2 items 3 and 5; review round 6, finding 25)`);
      if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2 item 3); it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
      await safetyOff(p, G, 5);
      if (!deleteOf(p.env.tree, FB)) wrong.push(`guard: "${fill(W().CH111, { name: FB })}" is back once safety is off again`);
      const back = confirmCard(p.env.tree);
      if (back) wrong.push(`with the control back, no card stands: the card showing the 500 was closed, not hidden (${SAFETY_ADR} Amendment 2 item 3; review round 9, finding 30); got ${show(flat(vtext(back)).slice(0, 120))}`);
      if (kinds(p, 'delete').length !== 1) wrong.push(`guard: one delete; got ${kinds(p, 'delete').length}`);
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS13 (${SAFETY_ADR} Amendment 2 items 3 and 5; review rounds 6 and 9, findings 25 and 30): ${wrong.join('; ')}`);
});

test('SS14: after a kept 500 panel with the control gone, it shows CH506, CH52 and Reload (no Try again), Reload sends no second delete, and it stays through safety off and on until Esc puts focus on the head row', async () => {
  const wrong = [];
  const G = safetyOffGraph();
  const out = hold();
  try {
    await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }), answers: { delete: [out] } }, async (p) => {
      await heldPanel(p, G, out, 'SS14');
      const pan = panelOf(p.env.tree);
      const reloadBtn = pan && buttonNamed(pan.alert, words('CH507')[0]);
      if (!pan || pan.title !== words('CH506')[0] || !reloadBtn || buttonNamed(pan.alert, W().X33[0])) { wrong.push(`the kept panel offers "${words('CH507')[0]}" and no "${W().X33[0]}"`); return; }
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try { await press(p, reloadBtn, words('CH507')[0]); } finally { global.window.location.reload = prevReload; }
      if (reloads !== 1 || kinds(p, 'delete').length !== 1) wrong.push(`Reload reloads with no second delete; reloads=${reloads} deletes=${kinds(p, 'delete').length}`);
      await safetyOff(p, G, 3);
      if (!deleteOf(p.env.tree, FB)) wrong.push(`guard: "${fill(W().CH111, { name: FB })}" is back once safety is off`);
      const before = p.focused.length;
      await safetyOn(p, G, 4);
      if (!panelOf(p.env.tree)) wrong.push(`the kept send's panel stays until Esc, through safety off and on (${SAFETY_ADR} Amendment 2 item 5; review round 4, nit 20)`);
      if (p.focused.length !== before) wrong.push(`nothing moves focus meanwhile; it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
      if (confirmCard(p.env.tree)) {
        await key(p, confirmCard(p.env.tree), 'Escape', 'SS14: the panel\'s place');
        if (confirmCard(p.env.tree)) wrong.push('Esc closes the card');
        if (!focusedOn(p, isHead)) wrong.push(`focus goes to the head row (${SAFETY_ADR} Amendment 2 item 4)`);
      }
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS14 (${SAFETY_ADR} Amendment 2 items 2, 4 and 5; review round 6, finding 25): ${wrong.join('; ')}`);
});

test('SS15: firmware breeds\' card, reading its dry run, closes when safety comes on and its control goes, moving no focus; once safety is off again, and once the dry run answers, no card stands and no second dry run has gone', async () => {
  const wrong = [];
  const G = safetyOffGraph();
  const dry = hold();
  try {
    await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }), answers: { dry } }, async (p) => {
      await openDelete(p, FB, 'SS15');
      await calm(p);
      const card = confirmCard(p.env.tree);
      if (!card || buttonNamed(card, fill(W().CH59, { name: FB })) || hasText(card, W().CH58)) { wrong.push(`guard: the card stands reading its dry run, with no list and no "${fill(W().CH59, { name: FB })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 120))}`); return; }
      const before = p.focused.length;
      await safetyOn(p, G, 2);
      if (deleteOf(p.env.tree, FB)) wrong.push(`guard: "${fill(W().CH111, { name: FB })}" goes once safety is on`);
      if (confirmCard(p.env.tree)) wrong.push(`the card, reading its dry run, closes with its control (${SAFETY_ADR} Amendment 2 item 3)`);
      if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2 item 3); it moved to ${show(p.focused.slice(before).map((f) => flat(vtext(f)).slice(0, 40)))}`);
      await safetyOff(p, G, 3);
      if (!deleteOf(p.env.tree, FB)) wrong.push(`guard: "${fill(W().CH111, { name: FB })}" is back once safety is off again`);
      const back = confirmCard(p.env.tree);
      if (back) wrong.push(`with the control back, no card stands: the card reading its dry run was closed, not hidden (${SAFETY_ADR} Amendment 2 item 3; review round 9, finding 30); got ${show(flat(vtext(back)).slice(0, 120))}`);
      dry.release(null);
      await calm(p);
      await calm(p);
      const late = confirmCard(p.env.tree);
      if (late) wrong.push(`when the dry run answers, still no card stands: the closed card takes no answer (review round 9, finding 30); got ${show(flat(vtext(late)).slice(0, 120))}`);
      if (kinds(p, 'dry').length !== 1) wrong.push(`no second dry run until a press; got ${kinds(p, 'dry').length}`);
      if (kinds(p, 'delete').length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS15 (${SAFETY_ADR} Amendment 2 item 3; review round 9, finding 30): ${wrong.join('; ')}`);
});

test('SS16: firmware breeds\' card, closed with its control while its dry run was out: a press once safety is off again runs a new dry run, whose answer the card lists; the old one\'s answer, a lock refusal, is dropped', async () => {
  const wrong = [];
  const G = safetyOffGraph();
  const h = hold();
  try {
    // The card's first dry run is held; the next answers as the graph does.
    await withPage({ at: SETS, graph: G, safety: unlocked('owner', { version: 1 }), answers: { dry: [h, null] } }, async (p) => {
      await openDelete(p, FB, 'SS16');
      await calm(p);
      await safetyOn(p, G, 2);
      if (deleteOf(p.env.tree, FB) || confirmCard(p.env.tree)) { wrong.push(`guard: safety comes on, "${fill(W().CH111, { name: FB })}" goes, and the card, reading its dry run, closes with it`); return; }
      await safetyOff(p, G, 3);
      if (!deleteOf(p.env.tree, FB) || confirmCard(p.env.tree) || kinds(p, 'dry').length !== 1) { wrong.push(`guard: safety goes off again, the control is back, no card stands, and the first dry run is still the only one; got ${kinds(p, 'dry').length}`); return; }
      await press(p, deleteOf(p.env.tree, FB), `"${fill(W().CH111, { name: FB })}"`);
      await calm(p);
      const reading = confirmCard(p.env.tree);
      if (!reading || hasText(reading, W().CH58) || panelOf(p.env.tree)) wrong.push(`the press opens the card reading, with no list and no panel, while the old dry run is out; got ${show(reading && flat(vtext(reading)).slice(0, 120))}`);
      h.release(refused(409, 'firmware-node', { input: 'set' }));
      await calm(p);
      await calm(p);
      await calm(p);
      if (kinds(p, 'dry').length !== 2) wrong.push(`the press runs a new dry run (${SAFETY_ADR} Amendment 2 item 3: "a later press runs a new dry run"; review round 10, finding 31); got ${kinds(p, 'dry').length} dry runs in all`);
      const pan = panelOf(p.env.tree);
      if (pan) wrong.push(`the old dry run's answer, a lock refusal, is dropped: no panel stands with safety off (review round 10, finding 31); got ${show(pan.words.slice(0, 160))}`);
      const card = confirmCard(p.env.tree);
      if (!card || !hasText(card, W().CH58) || !buttonNamed(card, fill(W().CH59, { name: FB }))) wrong.push(`the card lists the new dry run's answer, then CH58, with "${fill(W().CH59, { name: FB })}" (CH59); got ${show(card && flat(vtext(card)).slice(0, 160))}`);
      if (kinds(p, 'delete').length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS16 (${SAFETY_ADR} Amendment 2 item 3; review round 10, finding 31): ${wrong.join('; ')}`);
});

/** A toast standing in for a change made elsewhere (review round 12, findings 35 and 37). */
const standIn = (p, what) => { p.toaster.show({ template: `**Saved.** ${what}, a stand-in for another change.`, name: 'dog' }); };

test('SS17: a CH111 that waits for another row\'s dry run takes the toast away as it is pressed, and a toast shown while it waits stays: its own dry run, sent once the other answers, keeps it', async () => {
  const wrong = [];
  const h = hold();
  try {
    await withPage({ at: SETS, answers: { dry: [h, null] } }, async (p) => {
      await openDelete(p, 'show dogs', 'SS17');
      standIn(p, 'First');
      await calm(p);
      if (!toastOf(p.env.tree)) { wrong.push('guard: the stand-in toast shows'); return; }
      await openDelete(p, 'herding dogs', 'SS17');
      await calm(p);
      if (show(kinds(p, 'dry').map((c) => c.body.set)) !== show(['tk-show'])) { wrong.push(`guard: herding dogs' press waits for show dogs' dry run; got ${show(kinds(p, 'dry').map((c) => c.body.set))}`); return; }
      const first = toastOf(p.env.tree);
      if (first) wrong.push(`the press is the next change, so it takes the toast away as it is pressed, as a press with no dry run out does (guide, the toast; review round 12, finding 35); got ${show(flat(vtext(first)).slice(0, 120))}`);
      standIn(p, 'Second');
      await calm(p);
      const words = toastOf(p.env.tree) && flat(vtext(toastOf(p.env.tree)));
      if (!words) { wrong.push('guard: a toast shown while the press waits shows'); return; }
      h.release(null);
      await wait(p, 20);
      const sent = kinds(p, 'dry').map((c) => c.body.set);
      if (show(sent) !== show(['tk-show', 'tk-herding'])) wrong.push(`once show dogs' dry run answers, herding dogs' goes; got ${show(sent)}`);
      const after = toastOf(p.env.tree);
      if (!after || flat(vtext(after)) !== words) wrong.push(`the toast shown while the press waited stays once its dry run goes: the press took the toast away already (review round 12, finding 35); got ${show(after && flat(vtext(after)).slice(0, 120))}`);
      const card = confirmCard(p.env.tree);
      if (!card || !flat(vtext(card)).includes(fill(W().CH56, { name: 'herding dogs' }))) wrong.push(`herding dogs' card reads its own answer, "${fill(W().CH56, { name: 'herding dogs' })}"; got ${show(card && flat(vtext(card)).slice(0, 160))}`);
      if (kinds(p, 'delete').length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS17 (review round 12, finding 35): ${wrong.join('; ')}`);
});

test('SS18: a CH111 waiting for another row\'s dry run sends nothing once the reader has left the Sets tab: no dry run for herding dogs goes, and the toast where the reader is stays', async () => {
  const wrong = [];
  const h = hold();
  try {
    await withPage({ at: SETS, answers: { dry: [h, null] } }, async (p) => {
      await openDelete(p, 'show dogs', 'SS18');
      await openDelete(p, 'herding dogs', 'SS18');
      await calm(p);
      if (show(kinds(p, 'dry').map((c) => c.body.set)) !== show(['tk-show'])) { wrong.push(`guard: herding dogs' press waits for show dogs' dry run; got ${show(kinds(p, 'dry').map((c) => c.body.set))}`); return; }
      p.router.go(conceptPath('tk-dog'));
      await calm(p);
      await calm(p);
      standIn(p, 'On the Overview');
      await calm(p);
      const words = toastOf(p.env.tree) && flat(vtext(toastOf(p.env.tree)));
      if (!words) { wrong.push('guard: on dog\'s Overview, the stand-in toast shows'); return; }
      h.release(null);
      await wait(p, 20);
      const sent = kinds(p, 'dry').map((c) => c.body.set);
      if (show(sent) !== show(['tk-show'])) wrong.push(`the press sends nothing once its tab has gone (review round 12, finding 37); got ${show(sent)}`);
      const after = toastOf(p.env.tree);
      if (!after || flat(vtext(after)) !== words) wrong.push(`the toast where the reader is stays (guide, the toast; review round 12, finding 37); got ${show(after && flat(vtext(after)).slice(0, 120))}`);
      if (kinds(p, 'delete').length) wrong.push('nothing is deleted');
    });
  } catch (err) { wrong.push(firstLine(err.message)); }
  assert(wrong.length === 0, `SS18 (review round 12, finding 37): ${wrong.join('; ')}`);
});

// ── SSL1 to SSL4: the load-bearing confirm (story firmware-safety-switch #4; ADR firmware-safety-switch/0004 § 1a) ──────

const LB_ADR = 'ADR firmware-safety-switch/0004';
const blockOf = (scope) => (scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-load-bearing'))[0] || null : null);
/**
 * What is wrong with a set's load-bearing confirm card, or null (guide, "Story 4: the load-bearing confirm"): the h3 CH55;
 * then the block (.explorer-load-bearing), each of its lines a p, reading `lines` in order; then the list, led by CH56;
 * CH341's first form and CH58; the card's one filled button reading CH344, with no CH59, then CH60; no red, no alert.
 */
function setLoadBearingWrong(p, card, name, lines) {
  if (!card) return `the confirm card opens; the tab reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`;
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
  const anyway = fill(W().CH344, { name });
  const f = filled(card);
  if (f.length !== 1 || nameOf(f[0]) !== anyway) out.push(`the card's one filled button reads "${anyway}" (CH344); got ${show(f.map(nameOf))}`);
  if (buttonNamed(card, fill(W().CH59, { name }))) out.push(`no "${fill(W().CH59, { name })}" (CH59): CH344 stands in its place`);
  const keep = buttonNamed(card, fill(W().CH60, { name }));
  if (!keep) out.push(`"${fill(W().CH60, { name })}" (CH60)`);
  else if (f[0] && !(order(card, f[0]) < order(card, keep))) out.push('CH60 follows CH344');
  if (all(card, (x) => !!x && typeof x === 'object' && !!x.props && (hasClass(x, 'explorer-failure') || /destructive|danger/.test(String(x.props.className || '')))).length || alertOf(p.env.tree)) out.push('no red and no alert');
  return out.length ? out.join('; ') : null;
}

test('SSL1: the row\'s dry run sends { set, dryRun: true, acceptBreaking: true }; loadBearing fields-set gives the block, CH342 then CH343\'s third sentence, and the filled "Delete firmware breeds anyway"', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const G = safetyOffGraph();
  const a = firmwareSetAnswer(G, 'fields-set');
  await withPage({ at: SETS, graph: G, safety: unlocked('owner'), answers: { dry: a, delete: a } }, async (p) => {
    await openDelete(p, name, 'SSL1');
    const d = kinds(p, 'dry');
    const want = { set: 'tk-fw', dryRun: true, acceptBreaking: true };
    if (d.length !== 1) wrong.push(`guard: the press sends one dry run; got ${d.length}`);
    else if (canon(d[0].body) !== canon(want)) wrong.push(`the row's dry run sends ${show(want)}; got ${show(d[0].body)}`);
    const w = setLoadBearingWrong(p, confirmCard(p.env.tree), name, [plain(fill(W().CH342[0], { name })), plain(fill(W().CH343[2], { name }))]);
    if (w) wrong.push(w);
    if (kinds(p, 'delete').length) wrong.push('nothing is deleted before CH344');
  });
  assert(wrong.length === 0, `SSL1 (story AC-1 and AC-12; ${LB_ADR} § 1a; guide, "Story 4: the load-bearing confirm"): ${wrong.join('; ')}`);
});

test('SSL2: loadBearing relays-set gives CH342 then CH343\'s fourth sentence, and the filled "Delete firmware breeds anyway"', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const G = safetyOffGraph();
  const a = firmwareSetAnswer(G, 'relays-set');
  await withPage({ at: SETS, graph: G, safety: unlocked('admin'), role: 'admin', answers: { dry: a, delete: a } }, async (p) => {
    await openDelete(p, name, 'SSL2');
    const w = setLoadBearingWrong(p, confirmCard(p.env.tree), name, [plain(fill(W().CH342[0], { name })), plain(fill(W().CH343[3], { name }))]);
    if (w) wrong.push(w);
    if (kinds(p, 'delete').length) wrong.push('nothing is deleted before CH344');
  });
  assert(wrong.length === 0, `SSL2 (story AC-1; ${LB_ADR} § 1a): ${wrong.join('; ')}`);
});

test('SSL3: "Delete firmware breeds anyway" sends { set, acceptBreaking: true }; deleted closes the card with CH126', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const G = safetyOffGraph();
  const a = firmwareSetAnswer(G, 'fields-set');
  await withPage({ at: SETS, graph: G, safety: unlocked('owner'), answers: { dry: a, delete: a } }, async (p) => {
    await openDelete(p, name, 'SSL3');
    const card = confirmCard(p.env.tree);
    const anyway = fill(W().CH344, { name });
    const b = card && buttonNamed(card, anyway);
    if (!b) { wrong.push(`the confirm card holds "${anyway}" (CH344); its buttons: ${show(card ? buttonsIn(card).map(nameOf) : null)}`); return; }
    await press(p, b, `"${anyway}"`);
    const posts = kinds(p, 'delete');
    if (posts.length !== 1 || canon(posts[0].body) !== canon({ set: 'tk-fw', acceptBreaking: true })) wrong.push(`CH344 sends one delete of { set, acceptBreaking: true }, since its dry run named loadBearing; got ${show(posts.map((c) => c.body))}`);
    if (confirmCard(p.env.tree)) wrong.push('deleted: the card closes');
    const want = plain(fill(W().CH126, { name }));
    if (toastWords(p.env.tree) !== want) wrong.push(`deleted: the toast reads "${want}" (CH126), as any set's delete; got ${show(toastWords(p.env.tree))}`);
  });
  assert(wrong.length === 0, `SSL3 (story AC-2; ${LB_ADR} § 1a): ${wrong.join('; ')}`);
});

test('SSL4: another of firmware\'s sets, with no loadBearing: no block and "Delete firmware breeds"; the delete is { set } with no acceptBreaking', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const G = safetyOffGraph();
  const a = firmwareSetAnswer(G, null);
  await withPage({ at: SETS, graph: G, safety: unlocked('owner'), answers: { dry: a, delete: a } }, async (p) => {
    await openDelete(p, name, 'SSL4');
    const card = confirmCard(p.env.tree);
    if (!card || !textNode(card, fill(W().CH341[0], { name }))) { wrong.push(`guard: the confirm card lists the delete, with CH341 (firmware true); got ${show(card && flat(vtext(card)))}`); return; }
    if (blockOf(card)) wrong.push('no load-bearing block (.explorer-load-bearing)');
    if (flat(vtext(card)).includes(plain(fill(W().CH342[0], { name })))) wrong.push('no CH342');
    if (buttonNamed(card, fill(W().CH344, { name }))) wrong.push(`no "${fill(W().CH344, { name })}" (CH344)`);
    const f = filled(card);
    if (f.length !== 1 || nameOf(f[0]) !== fill(W().CH59, { name })) { wrong.push(`the filled button reads "${fill(W().CH59, { name })}" (CH59); got ${show(f.map(nameOf))}`); return; }
    await press(p, f[0], 'CH59');
    const posts = kinds(p, 'delete');
    if (posts.length !== 1 || canon(posts[0].body) !== canon({ set: 'tk-fw' }) || Object.prototype.hasOwnProperty.call(posts[0].body || {}, 'acceptBreaking')) wrong.push(`CH59 sends { set } with no acceptBreaking key: its dry run named no loadBearing; got ${show(posts.map((c) => c.body))}`);
  });
  assert(wrong.length === 0, `SSL4 (story AC-5; ${LB_ADR} § 1a): ${wrong.join('; ')}`);
});

test('SSL5: a dry run naming a loadBearing case the card has no words for: no block and "Delete firmware breeds"; the delete is { set } with no acceptBreaking, and meets the refusal: CH54 under CH50', async () => {
  const wrong = [];
  const name = 'firmware breeds';
  const G = safetyOffGraph();
  const a = acceptingOnly(G, 'something-new');
  await withPage({ at: SETS, graph: G, safety: unlocked('owner'), answers: { dry: a, delete: a } }, async (p) => {
    await openDelete(p, name, 'SSL5');
    const card = confirmCard(p.env.tree);
    if (!card || !textNode(card, fill(W().CH341[0], { name }))) { wrong.push(`guard: the confirm card lists the delete, with CH341 (firmware true); got ${show(card && flat(vtext(card)))}`); return; }
    if (blockOf(card)) wrong.push('no load-bearing block: the card has no words for the case');
    const f = filled(card);
    if (f.length !== 1 || nameOf(f[0]) !== fill(W().CH59, { name })) { wrong.push(`the filled button reads "${fill(W().CH59, { name })}" (CH59); got ${show(f.map(nameOf))}`); return; }
    await press(p, f[0], 'CH59');
    const posts = kinds(p, 'delete');
    if (posts.length !== 1 || canon(posts[0].body) !== canon({ set: 'tk-fw' }) || Object.prototype.hasOwnProperty.call(posts[0].body || {}, 'acceptBreaking')) wrong.push(`CH59 sends { set } with no acceptBreaking key: the Explorer accepts only a case its card words; got ${show(posts.map((c) => c.body))}`);
    const panel = panelOf(p.env.tree);
    if (!panel || panel.title !== fill(W().CH50[0], { name }) || !panel.words.includes(W().CH54)) wrong.push(`the refusal stands in the card's place: CH54 under "${fill(W().CH50[0], { name })}" (CH50); got ${show(panel && panel.words)}`);
  });
  assert(wrong.length === 0, `SSL5 (${LB_ADR} § 1a; review round 1, finding 4): ${wrong.join('; ')}`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #9: sets${NL}`);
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
