'use strict';
/**
 * tapestry-explorer-change #18: a concept's properties: add, change and remove one, on a concept's Properties tab,
 * rendered in Node from the outside. Who sees the controls ("Add a property" CH7, "Change {property}" CH195, "Delete
 * {property}…" CH161, the lines CH162 to CH165), the form of a new property (CH166 to CH173), a row's change card
 * (CH176 to CH179, CH26, CH32), the confirm card from remove-property's dry run (CH55 to CH60, CH182 to CH184), the toasts
 * (CH174, CH175, CH180, CH181, CH185 to CH188, CH34, CH64), the refusals (CH189 to CH194, CH109, CH43, CH47, CH50 to
 * CH54, X33), one card at a time, focus, the narrow controls, and the files and looks.
 *
 * Story:   engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.md
 * ADR:     engineering-team/decisions/tapestry-explorer-change/0018-a-concepts-properties.md
 * Plan:    engineering-team/stories/tapestry-explorer-change/18-a-concepts-properties.test-plan.md
 * Drawing: product-team/guides/tapestry-explorer-wireframes-phase2/Properties.dc.html (states 1 to 13 are this story's)
 *
 * Stack-free. The harness is test/tapestry-explorer-delete-node.test.js's (the stand-in router keeping a navigation's
 * state, the design system's Button and Card, the window, the tree readers, the recorded focus, the stand-in for
 * ExplorerPage with its toast), with the form readers of test/tapestry-explorer-new-element.test.js, copied as each page
 * suite copies them, and one change: a ref's node has an offsetParent, null inside the copy of a row's controls the
 * window hides (.explorer-property-under when wide, .explorer-property-controls-col when o.narrow), so "focus returns
 * to the copy that is shown" can be read (ADR Decision 6). fetch answers, by kind:
 *   - 'page'        GET  list-concepts?concept=…     the concept's row
 *   - 'properties'  GET  list-properties             the concept's property nodes, with schemaFields
 *   - 'facts'       GET  describe-concept            the facts: firmware, the writes' tree with marked, the JSON Schema
 *   - 'author'      GET  describe-properties         the header's author on record ({ as, pubkey })
 *   - 'add'         POST add-property                added, or already-exists for a name and type the concept has
 *   - 'update'      POST update-property             updated, or unchanged when nothing differs
 *   - 'dry'         POST remove-property, dryRun     would-remove with the property and those under it
 *   - 'remove'      POST remove-property             removed, or already-gone
 *   - 'elements', 'marks'                            dog's Elements tab, for "Show the elements of dog that fail"
 *
 * dog (tk-dog) is this instance's own concept, as the drawing has it: dog, its primary property; breed (text, its
 * values from dog breed); microchip, another author's property node; name, a marked field (dog_name), required; owner,
 * a group with phone and email under it; toys, a list of text; stray, a property node list-properties finds that the
 * writes' tree does not (a tangled node). cat is another author's concept, relationship type firmware's, mine the
 * owner's own key's, nobody's a concept with no author on record, and bird an own concept with no group property.
 * The elements report of every write is G.report: by default no element stopped fitting.
 *
 *   PP1  the owner and an admin, on dog: CH7 at the right end of the card's head; on each row but the primary
 *        property's, another author's and the stray, "Change {property}" and "Delete {property}…" with their long
 *        accessible names; the marked field "Change name" alone; "primary property" (CH165) under dog; CH164 naming
 *        microchip; describe-concept and describe-properties read once each
 *   PP2  firmware's concept reads CH335 (CH162's place since firmware-safety-switch #3), followed by CH330 for the owner
 *        and CH331 for an admin, in the lock line; another author's CH163 with the key cut, the owner's own key's CH163
 *        with "The instance's owner", none recorded no line; no control and no CH165 on any of them
 *   PP3  any other reader sees the Phase 1 table: no control, not even a disabled one, no CH165, no line, no
 *        describe-concept and no describe-properties read, the columns' inline widths
 *   PP4  while the facts read is out, and after it fails, no control and no line; a 401 from it goes to the gate
 *   PP5  a writer's table: a sixth column with no heading and no sort after "Takes its values from", then Preview,
 *        last; each column its explorer-prop-col-<key> class and no inline width; both copies of a row's controls
 *   PP6  "Add a property" opens the form at the top of the card, above the table: CH166, focus in Name, CH7 gone; Name
 *        with CH16 and CH167; CH168's seven X117 radios, text chosen; CH169 only for a list; CH170 with No chosen;
 *        Description; CH171 only when the concept has a group, the top level chosen; CH172's disabled form, then its
 *        form with the name, then Cancel
 *   PP7  Cancel closes the form at once, sends nothing, and focus returns to CH7
 *   PP8  adding: CH173 and every control disabled; one JSON POST of addInputs' body: a list's items, a group's parent,
 *        a description only when not blank
 *   PP9  added: the form closes, both reads again (not describe-properties), the new row, focus on CH7, the toast CH174
 *        with "See the change" and Close (CH64's long form); already-exists: CH175, Close alone
 *   PP10 "Change breed" opens a card in a row of its own under breed's, spanning every column: h4 CH176, CH177, the
 *        values the graph holds, focus on the chosen radio, the control open; no Name input; a sort keeps the card
 *        under breed with what was typed
 *   PP11 saving sends only what changed, asking nothing first; updated: the card closes, both reads again, focus back
 *        on the control, the toast CH180; unchanged: CH181
 *   PP12 Save with nothing changed sends nothing: the card closes, focus back on the control, the toast CH181 (owner
 *        decision 2)
 *   PP13 what it holds cannot change: owner, a group with two under it, reads its type as text with CH178; name, a
 *        marked field, with CH179; Required and Description stay open
 *   PP14 "Delete owner…" sends the dry run and opens the confirm card under owner's row: CH55 focused, while it is out
 *        bars alone; then CH56, CH182 for phone and email, CH183, CH58, CH59 and CH60; breed's has no CH56
 *   PP15 the confirm card's CH183 in its forms for none, one and many; past 10, CH57
 *   PP16 Keep, Esc and the control again close the card, send nothing more, and focus returns to the control
 *   PP17 deleting: CH184 and both buttons disabled; one POST of { property }; removed: the card closes, both reads
 *        again, the row gone, focus on the card's head, the toast CH185; already-gone from the dry run or the delete:
 *        CH186, Close alone
 *   PP18 what a change did to the elements: after added, updated and removed, CH187 in its form for n, one and "at
 *        least", in the sentence's paragraph, then CH188 to the Elements tab with choice=fails, before "See the
 *        change"; none with a count of 0
 *   PP19 X119: the note stands while the JSON Schema names fields with no node, and goes after the first change, the
 *        fields then rows
 *   PP20 fields that need a change: bad-name CH193 and name-in-use CH194 under Name, bad-description CH109 under
 *        Description, each with explorer-input-invalid, aria-invalid, aria-describedby problem first, and focus; no
 *        panel; everything typed stays
 *   PP21 the panels: CH189 or CH190 by place with has-properties CH191, marked-field CH192 (re-reading), not-own-node
 *        CH51 naming the node (re-reading) or CH54 without one, protected-concept CH47; any other code CH43, CH54 and
 *        CH53 opening the code alone; unreached CH52 with "Try again" resending the same body
 *   PP22 the confirm card's refusals stand in its place under CH50's title: marked-field from the dry run CH192; an
 *        admin's dry run on a protected concept lists, and its delete reads CH47 (owner decision 1); any other code
 *        CH54 under CH50's title; Esc keeps
 *   PP23 one open thing at a time: the add form, a change card and a confirm card close each other, asking nothing
 *        (owner decision 6)
 *   PP24 focus returns to the copy of the control the window shows: the sixth column's when wide, the one under the
 *        field name when narrow
 *   PP25 inside a tapestry the controls show, and CH188 keeps the Elements tab's address
 *   PP26 no page shows an operation's own words, a design number or a command name
 *   PP27 the files and the looks: the new files and props; explorer.css to Properties.dc.html's CSS (cited by line) and
 *        the guide's decision 25; no motion; nothing red
 *
 * Story 15 ("Make a concept", ADR 0015) is not on staging yet. The tests that read one of its shared props are
 * marked [S15] in the plan and in their messages: PP6, PP10 and PP27 (ChangeForm's className), PP9, PP11, PP12 and
 * PP17 (the toast's tick, absent from "Nothing changed"), PP20 (answerOf's input), PP21 (ChangeFailure's sentence).
 * Whichever story is built second keeps both sets of props (ADR Decision 14).
 *
 * EXPECTED at Test Design: PP1 fails at the missing "Add a property", row controls, CH165, CH164 and the two reads; PP2
 * at the missing line under the caption; PP4 at the describe-concept read the page never makes; PP5 to PP26 at the
 * first control story 18 adds ("Add a property" or a row's control); PP27 at the missing files, props and CSS rules
 * (the drawing's cited lines all hold). PP3 passes today and stays a guard: it fails only if the build shows a writer's
 * piece to any other reader, or drops the reader's inline widths.
 *
 * Story firmware-safety-switch #3, the switch and firmware's controls in the Explorer
 * (engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md; ADR
 * firmware-safety-switch/0003; plan 3-explorer-switch-and-firmware-controls.test-plan.md, "Existing suites: new cases
 * and re-aims"), re-aims PP2's firmware line (above) and adds two cases on relationship type, firmware's concept.
 * open() takes o.safety: the stand-in for ExplorerPage then wraps its outlet in FirmwareSafetyContext.Provider with the
 * value { ...DEFAULT_SAFETY, ...o.safety }, loading FirmwareSafetyContext.jsx only then. A case with no safety value
 * runs as before: the default context, locked. PP2's firmware rows pass { role }, still locked, since LockLine reads the
 * role from the context.
 *   PS-P1 with safety off, relationship type shows "Add a property" and alias's "Change" and "Delete", for the owner and
 *        an admin, with no CH335, no lock line and no line under the caption
 *   PS-P2 the owner's "Open firmware safety" (CH330) after CH335 calls the context's openSwitch once, and sends nothing
 *   PS-P3 relationship type's add form and alias's change card, each opened with safety off and typed into, stay open
 *        with what was typed when safety comes back on (locked, version 2), and nothing is sent; alias's confirm card
 *        still follows its control and closes (ADR § 4, "An open form is never closed by a change"; guide decision 54)
 *   PS-P6 (review round 1, finding 4) relationship type's add form and alias's change card, kept open as safety comes
 *        back on, then cancelled: focus goes to the card's head, since the control is locked away; safety going off
 *        again then moves no focus
 *   PS-P7 (review round 1, finding 9) dog, firmware's for this case: its add form, kept open as safety comes back on,
 *        still asks CH171 with "Under owner" chosen, and Name keeps what was typed
 * For PS-P6, attachRefs clears a ref whose element left the tree, as React does in a browser (review round 1).
 *
 * EXPECTED NOW (pre-implementation): PP2 fails at its firmware rows, PS-P1 and PS-P2 at once, each at the missing
 * FirmwareSafetyContext.jsx, which a case that passes a safety value loads. PP2's other three concepts pass before
 * its firmware rows run. Every other case passes, run with no safety value. PS-P3, added after PS-P1 and PS-P2 were
 * built, fails at the add form and the change card: PropertiesTable draws them only while the writer's controls show,
 * so they close as safety comes back on. Its confirm-card half passes now and stays a guard.
 *
 * Story 3's review round 1 (findings 1 and 8; ADR firmware-safety-switch/0003 § 5's table, "ChangeFailure,
 * propertyFailure": CH339; § 4, a confirm card follows its control) adds two cases on relationship type. recheck is a
 * spy that records its calls.
 *   PS-P4 alias's change card, its save refused firmware-concept: under CH43, CH339's second form, then CH340 only for a
 *        save sent while the page read safety off, then CH330 as a button for the owner or CH331 as text for an admin,
 *        in the lock line; no CH54, no CH53 and no "Try again"; recheck called once for a save sent while the page read
 *        safety off, and never for one sent after safety came back on (the card kept open, as PS-P3)
 *   PS-P5 alias's confirm card, open with safety off, closes with its control as safety comes back on: once safety is off
 *        again no card stands, "Delete alias…" reads closed, and no second dry run is sent
 *
 * EXPECTED NOW (review round 1, before its fixes): PS-P4 fails at the panel, which reads CH54 with the code under CH53;
 * PS-P5 at the card, which comes back once safety is off again.
 * EXPECTED NOW (review round 1, before its fixes): PS-P6 fails at focus, which goes nowhere when the kept form closes,
 * then to CH7 or alias's control when safety goes off again; PS-P7 at CH171, gone from the kept form.
 *
 * Story 3's review round 2 (findings 15 and 17; ADR firmware-safety-switch/0003 Amendment 2) adds two cases on
 * relationship type. In them recheck moves the switch, as FirmwareSafetyProvider's re-read does (rechecks(), below): the
 * read answers on a later turn with safety on, locked, at a version one higher, and the page follows. The stand-in for
 * ExplorerPage keeps the value it holds in p.safetyNow.
 *   PS-P8 (finding 15) alias's delete dry run, sent while the page read safety off, refused firmware-concept: recheck
 *        turns safety on and "Delete alias…" goes, but the card's lock panel still stands in alias's row, under CH50's
 *        title: CH339's second form, CH340, then CH330 for the owner or CH331 for an admin; Esc closes it, focus goes to
 *        the card's head, and nothing more is sent
 *   PS-P9 (finding 17) alias's delete, held unanswered, when safety comes back on: "Delete alias…" goes and the card
 *        stays until the answer, reading CH184; a refusal firmware-concept then shows its lock panel, and removed closes
 *        the card with the toast CH185 and focus on the card's head; a 500 shows its panel (CH50's title, CH52 and Try
 *        again, no lock line), which stays until Esc, and Esc puts focus on the card's head (Amendment 2, item 2 as tightened)
 *   PS-P10 (Amendment 2, item 3) a card never kept closes with its control and moves no focus: reading its dry run,
 *        asking to confirm, or showing a 500 from its dry run when safety comes back on. Review round 9 (finding 30)
 *        adds a last step to each: once safety is off again and "Delete alias…" is back, no card stands, nor once a
 *        held dry run answers, and no second dry run has gone: the card was closed, not hidden
 *   PS-P11 (review round 3, finding 18) alias's delete, held as safety came on, then answered with a 500 after safety
 *        went off again and its control came back: when safety comes on again the card, no longer held, closes with its
 *        control and moves no focus (Amendment 2, items 2 and 3)
 *   PS-P12 (review round 4, nit 20) alias's delete, held as safety came on, answers a 500 while its control is gone;
 *        safety goes off and on again: the 500's panel still stands, until Esc puts focus on the card's head
 *        (Amendment 2, item 2: a panel the held delete's answer brings stays until Esc)
 *   PS-P13 (review round 5, finding 23) after PS-P12's kept 500 panel, safety off: Try again sends a new delete, whose
 *        500 is met with the control drawn; safety on closes the card, moving no focus (item 5: a new send starts unkept)
 *   PS-P14 (review round 5, finding 24) a 500 met with the control drawn; Try again; safety on while the retry is out
 *        keeps the card, reading CH184; the retry's 500 then stands until Esc puts focus on the card's head (items 2, 5)
 *   PS-P15 (review round 10, finding 31) alias's card closes with its control while its dry run is out; safety goes off
 *        again; a press runs a new dry run, whose answer the card lists, and the old one's answer, a lock refusal, is
 *        dropped (item 3: "a later press runs a new dry run")
 *
 * EXPECTED NOW (review round 2, before its fixes): PS-P8 fails at the panel, gone with the card once safety comes back
 * on; PS-P9 at the card, closed while its delete was out, and so at the refusal's panel and the removed answer's focus.
 * EXPECTED NOW (item 2 tightened, item 3's focus): PS-P9 fails at the 500's panel, closed on its answer; PS-P10 at the
 * card showing a 500, whose close puts focus on the card's head. Its reading and confirm halves pass and stay guards.
 * EXPECTED NOW (review round 3, before its fix): PS-P11 fails at the card, which keeps its held mark after its control
 * comes back and so stays, showing the 500, when safety comes on again.
 * EXPECTED NOW (review round 4, before its fix): PS-P12 fails at the panel, which closes when safety comes on again,
 * since round 3's fix drops the held mark whenever the control comes back.
 * EXPECTED NOW (review round 5, before its fix): PS-P13 fails at the card, which stays showing the retry's 500; PS-P14
 * at the card, which closes while its retried delete is out, since ConfirmPropertyDelete reports the retry as reading.
 * PS-P10's last step (review round 9) passes: it fails with a card reading its dry run or showing a failure hidden,
 * not closed, when its control goes.
 * PS-P15 (review round 10) passes and stands as a guard: each card sends its own dry run as it opens.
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
const DRAWING = path.join(ROOT, 'product-team/guides/tapestry-explorer-wireframes-phase2/Properties.dc.html');
const ADR = 'ADR tapestry-explorer-change/0018';
// Story firmware-safety-switch #3: the safety context, loaded only by a case that passes a safety value.
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const SAFETY_ADR = 'ADR firmware-safety-switch/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const OTHER = `9a410c3d${'0'.repeat(56)}`;
const OWNER_KEY = '5d'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
const nodePath = (k) => `/explorer/node/${k}`;
const PROPS = conceptPath('tk-dog', 'properties');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];

// The operation's own words: no page may show them (design guide, "A refusal").
const SECRET = 'breed per design D4: run graph remove-property with the change log';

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
  const cell = column in r.cells ? r.cells[column] : Object.entries(r.cells).filter(([k]) => k !== 'Id').map(([, v]) => v).join(' ');
  const q = (String(cell).match(/"[^"]*"/g) || []).map((s) => s.slice(1, -1));
  assert(q.length > 0, `the words file's row ${id} holds no quoted string in its "${column}" column`);
  return q;
}
/** A form the words file writes short, ending "…", read whole from the row's first form at the same word. */
function whole(short, full) {
  const s = String(short).replace(/\s*(…|\.\.\.)$/, '');
  const at = s.lastIndexOf(' ');
  const word = s.slice(at + 1);
  const i = full.indexOf(`, ${word} `);
  assert(at > 0 && i > 0, `the words file's short form ${show(short)} has no lead word to read on from in ${show(full)}`);
  return `${s} ${full.slice(i + word.length + 3)}`;
}
let wCache = null;
function W() {
  if (wCache) return wCache;
  const one = (id) => words(id)[0];
  wCache = {
    CH7: one('CH7'), CH16: one('CH16'), CH26: words('CH26'), CH27: one('CH27'), CH32: words('CH32'), CH34: one('CH34'),
    CH43: one('CH43'), CH47: one('CH47'), CH50: words('CH50'), CH51: one('CH51'), CH52: one('CH52'), CH53: words('CH53'),
    CH54: one('CH54'), CH55: one('CH55'), CH56: one('CH56'), CH57: one('CH57'), CH58: one('CH58'), CH59: one('CH59'),
    CH60: one('CH60'), CH64: words('CH64'), CH109: one('CH109'),
    // CH162 retires with firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 7): CH335 stands in its place.
    CH195: words('CH195'), CH161: words('CH161'), CH335: one('CH335'), CH163: one('CH163'), CH164: words('CH164'),
    CH165: one('CH165'), CH166: one('CH166'), CH167: one('CH167'), CH168: one('CH168'), CH169: one('CH169'),
    CH170: one('CH170'), CH171: words('CH171'), CH172: words('CH172'), CH173: one('CH173'), CH174: one('CH174'),
    CH175: one('CH175'), CH176: one('CH176'), CH177: one('CH177'), CH178: words('CH178'), CH179: one('CH179'),
    CH180: one('CH180'), CH181: one('CH181'), CH182: one('CH182'), CH183: words('CH183'), CH184: one('CH184'),
    CH185: one('CH185'), CH186: one('CH186'), CH187: words('CH187'), CH188: one('CH188'), CH189: one('CH189'),
    CH190: one('CH190'), CH191: one('CH191'), CH192: one('CH192'), CH193: one('CH193'), CH194: one('CH194'),
    CP5: words('CP5', 'Caption')[0], X33: words('X33'), X116: words('X116'), X117: words('X117'), X118: words('X118'),
    X119: one('X119'), X127: words('X127'), X177: words('X177'), X201: words('X201'),
    // What follows a lock sentence (firmware-safety-switch #3): CH330 for the owner, CH331 for an admin, and CH340.
    CH330: one('CH330'), CH331: one('CH331'), CH340: one('CH340'),
  };
  wCache.CH178one = whole(wCache.CH178[1], wCache.CH178[0]);
  wCache.CH183one = whole(wCache.CH183[1], wCache.CH183[0]);
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');
const said = (template, values) => plain(fill(template, values));
const cut8 = (k) => `${String(k).slice(0, 8)}…`;

// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
const AS = { assistant: { as: 'assistant', pubkey: AUTHOR }, owner: { as: 'owner', pubkey: OWNER_KEY }, another: { as: 'another', pubkey: OTHER }, none: { as: 'none', pubkey: null } };
const nodeOf = (k, name, o = {}) => ({ tapestryKey: k, name, address: `39999:${o.author || AUTHOR}:${k}`, author: o.author || AUTHOR, own: o.own !== false });
const REPORT0 = { judged: 3, notJudged: 0, stoppedFitting: { count: 0, elements: [] }, alreadyNotFitting: { count: 0, elements: [] }, stillHold: { count: 0, elements: [] }, before: { fit: 3, misfit: 0 }, limit: 10000, beyond: false };
const report = ({ stopped = 0, hold = 0, beyond = false } = {}) => ({ ...REPORT0, stoppedFitting: { count: stopped, elements: [] }, stillHold: { count: hold, elements: [] }, beyond });

/**
 * A concept: { key, name, oKey, author, firmware, props }. A prop: { key, name, path, type, itemsType, required,
 * description, marked, own, author, primary, outside, enumerates, source }. primary is the primary property, which
 * describe-concept leaves out; outside is a node the writes' tree does not hold, which describe-concept leaves out too.
 */
function makeGraph() {
  const concepts = new Map();
  const concept = (key, name, oKey, author, firmware, props, o = {}) => {
    const c = { key, name, oKey, author, firmware, props: [], withNoNode: o.withNoNode || [], made: 0 };
    c.props.push({ key: `${key}-pp`, name: oKey, path: [], type: 'object', required: false, description: null, marked: null, own: true, author: AUTHOR, primary: true, outside: false, enumerates: null, source: null });
    for (const p of props) c.props.push({ itemsType: null, required: false, description: null, marked: null, own: true, author: AUTHOR, primary: false, outside: false, enumerates: null, source: null, ...p, key: `${key}-p-${p.path.join('-')}`, name: p.path[p.path.length - 1] });
    concepts.set(key, c);
    return c;
  };
  concept('tk-dog', 'dog', 'dog', AS.assistant, false, [
    { path: ['breed'], type: 'string', description: 'The breed of the dog, as an element of dog breed.', enumerates: { superset: 'tk-dog-breed-superset', concept: 'tk-dog-breed' }, source: { tapestryKey: 'tk-dog-breed', name: 'dog breed' } },
    { path: ['microchip'], type: 'string', own: false, author: OTHER },
    { path: ['name'], type: 'string', required: true, marked: 'dog_name' },
    { path: ['owner'], type: 'object', description: 'Who looks after the dog.' },
    { path: ['owner', 'phone'], type: 'string' },
    { path: ['owner', 'email'], type: 'string' },
    { path: ['toys'], type: 'array', itemsType: 'string' },
    { path: ['stray'], type: 'string', outside: true },
  ]);
  concept('tk-cat', 'cat', 'cat', AS.another, false, [{ path: ['breed'], type: 'string', author: OTHER, own: false }]);
  concept('tk-rel', 'relationship type', 'relationshipType', AS.assistant, true, [{ path: ['alias'], type: 'string', required: true }]);
  concept('tk-mine', 'kennel', 'kennel', AS.owner, false, [{ path: ['size'], type: 'integer' }]);
  concept('tk-nobody', 'barn', 'barn', AS.none, false, [{ path: ['roof'], type: 'string' }]);
  concept('tk-bird', 'bird', 'bird', AS.assistant, false, [{ path: ['wings'], type: 'integer' }]);
  return { concepts, changes: 0, report: report(), hold: 3 };
}
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph update-property failed: ${SECRET}`, code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in as the owner or an admin to do this.', code: 'sign-in-required' } };
const THROW = { __throw: 'Failed to fetch' };
const nameOfKey = (k) => (k && k.split('-p-')[1] ? k.split('-p-')[1].split('-').pop() : null);

const rowOfConcept = (c) => ({ ...nodeOf(c.key, c.name), address: `39998:${AUTHOR}:${c.oKey}`, description: null, names: { singular: c.name, plural: `${c.name}s` }, hasSuperset: true });
const propOf = (c, key) => c.props.find((p) => p.key === key) || null;
const under = (c, p) => c.props.filter((x) => !x.primary && x.path.length > p.path.length && p.path.every((s, i) => x.path[i] === s));
function listRow(c, p) {
  const parent = p.primary ? { tapestryKey: `${c.key}-js`, name: `json schema for the concept of ${c.name}s` }
    : p.path.length === 1 ? { tapestryKey: `${c.key}-pp`, name: c.oKey } : { tapestryKey: `${c.key}-p-${p.path.slice(0, -1).join('-')}`, name: p.path[p.path.length - 2] };
  return {
    ...nodeOf(p.key, p.name, { author: p.author, own: p.own }), primary: p.primary, parents: [parent], type: p.type, required: p.required,
    description: p.description, valuesFrom: p.source ? [{ start: p.enumerates.superset, concept: p.source }] : [],
  };
}
function schemaOf(c) {
  const section = { type: 'object', required: [], properties: {} };
  for (const p of c.props.filter((x) => !x.primary)) {
    let at = section;
    for (const s of p.path.slice(0, -1)) at = at.properties[s] || (at.properties[s] = { type: 'object', properties: {} });
    const piece = { type: p.type, ...(p.description ? { description: p.description } : {}) };
    if (p.type === 'array' && p.itemsType) piece.items = { type: p.itemsType };
    if (p.type === 'object') piece.properties = at.properties[p.name] ? at.properties[p.name].properties : {};
    at.properties[p.name] = piece;
    if (p.required) { at.required = at.required || []; at.required.push(p.name); }
  }
  for (const f of c.withNoNode) section.properties[f] = { type: 'string' };
  return { type: 'object', required: [c.oKey], properties: { [c.oKey]: section } };
}
const answerProp = (c, p) => ({ property: p.key, concept: c.key, field: p.name, path: p.path, parent: p.path.length > 1 ? `${c.key}-p-${p.path.slice(0, -1).join('-')}` : null, address: `39999:${AUTHOR}:${p.key}`, type: p.type, required: p.required, description: p.description, schema: null, hasLetter: false });
const CAUGHT0 = { added: [], changed: [], removed: [] };
/** Catching up (the first write of a concept whose JSON Schema names fields with no node): each field becomes a row. */
function catchUp(c) {
  const added = c.withNoNode.map((f) => ({ key: `${c.key}-p-${f}`, name: f, path: [f], type: 'string', itemsType: null, required: false, description: null, marked: null, own: true, author: AUTHOR, primary: false, outside: false, enumerates: null, source: null }));
  c.props.push(...added);
  c.withNoNode = [];
  return { ...CAUGHT0, added: added.map((p) => answerProp(c, p)) };
}
function change(G, op) {
  G.changes += 1;
  return { id: `tk-change-${G.changes}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: `graph ${op}`, changes: [] };
}

function addAnswer(G, call) {
  const b = call.body || {};
  const c = G.concepts.get(b.concept);
  if (!c) return refused(404, 'unknown-concept', { input: 'concept' });
  const parent = b.parent ? propOf(c, b.parent) : null;
  const at = parent ? [...parent.path, String(b.name).trim()] : [String(b.name).trim()];
  const there = c.props.find((p) => !p.primary && p.path.join('.') === at.join('.'));
  if (there && there.type === b.type) {
    return ok({ outcome: 'already-exists', property: answerProp(c, there), caughtUp: CAUGHT0, filledIn: [], elements: G.report, letterOutOfDate: false, cacheOutOfDate: false, propertiesSet: null, change: null });
  }
  const caughtUp = catchUp(c);
  const p = { key: `${c.key}-p-${at.join('-')}`, name: at[at.length - 1], path: at, type: b.type, itemsType: b.schema && b.schema.items ? b.schema.items.type : null, required: b.required === true, description: b.description || null, marked: null, own: true, author: AUTHOR, primary: false, outside: false, enumerates: null, source: null };
  c.props.push(p);
  return ok({ outcome: 'added', property: answerProp(c, p), caughtUp, filledIn: [], elements: G.report, letterOutOfDate: false, cacheOutOfDate: false, propertiesSet: null, change: change(G, 'add-property') });
}
function updateAnswer(G, call) {
  const b = call.body || {};
  const c = [...G.concepts.values()].find((x) => propOf(x, b.property));
  if (!c) return refused(404, 'unknown-property', { input: 'property' });
  const p = propOf(c, b.property);
  const changed = [];
  if (b.type !== undefined && b.type !== p.type) { p.type = b.type; changed.push('type'); }
  if (b.schema && 'items' in b.schema) { const t = b.schema.items ? b.schema.items.type : null; if (t !== p.itemsType) { p.itemsType = t; changed.push('items'); } }
  if (b.required !== undefined && b.required !== p.required) { p.required = b.required; changed.push('required'); }
  if (b.description !== undefined && (b.description || null) !== p.description) { p.description = b.description || null; changed.push('description'); }
  const caughtUp = catchUp(c);
  const outcome = changed.length ? 'updated' : 'unchanged';
  return ok({ outcome, property: answerProp(c, p), changed, caughtUp, filledIn: [], elements: G.report, letterOutOfDate: false, cacheOutOfDate: false, propertiesSet: null, change: outcome === 'updated' ? change(G, 'update-property') : null });
}
function removeAnswer(G, call) {
  const b = call.body || {};
  const c = [...G.concepts.values()].find((x) => propOf(x, b.property));
  if (!c) {
    if (String(b.property).includes('-p-')) return ok({ outcome: 'already-gone', removed: [], removal: { id: 'tk-change-0', at: '2026-12-15T11:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph remove-property' }, caughtUp: CAUGHT0, filledIn: [], elements: null, letterOutOfDate: false, cacheOutOfDate: false, propertiesSet: null, change: null });
    return refused(404, 'unknown-property', { input: 'property' });
  }
  const p = propOf(c, b.property);
  if (p.marked) return refused(409, 'marked-field', { node: { tapestryKey: p.key, name: p.name, author: null } });
  const gone = [p, ...under(c, p)];
  const elements = { ...G.report, stillHold: { count: G.hold, elements: [] } };
  const data = { removed: gone.map((x) => answerProp(c, x)), removal: null, caughtUp: CAUGHT0, filledIn: [], elements, letterOutOfDate: false, cacheOutOfDate: false };
  if (b.dryRun === true) return ok({ outcome: 'would-remove', ...data, propertiesSet: null, change: null });
  c.props = c.props.filter((x) => !gone.includes(x));
  catchUp(c);
  return ok({ outcome: 'removed', ...data, propertiesSet: null, change: change(G, 'remove-property') });
}

function defaultAnswer(G, call) {
  const q = call.query;
  const c = G.concepts.get(q.get('concept') || q.get('node'));
  if (call.kind === 'page') return c ? ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [rowOfConcept(c)], cursor: null }) : refused(404, 'unknown-node');
  if (call.kind === 'properties') {
    if (!c) return refused(404, 'unknown-node', { input: 'concept' });
    const rows = c.props.map((p) => listRow(c, p));
    return ok({ concept: c.key, pov: POV, total: rows.length, properties: rows, schemaFields: { read: true, withNoNode: c.withNoNode.slice() }, cursor: null });
  }
  if (call.kind === 'facts') {
    if (!c) return refused(404, 'unknown-node');
    const props = c.props.filter((p) => !p.primary && !p.outside).map((p) => ({ property: p.key, name: p.name, path: p.path, type: p.type, required: p.required, description: p.description, marked: p.marked, enumerates: p.enumerates }));
    return ok({
      concept: { tapestryKey: c.key, name: c.name, key: c.oKey, slug: c.oKey, names: { singular: c.name, plural: `${c.name}s` }, description: null, conceptHeader: c.key },
      author: c.author.pubkey, own: c.author.as !== 'another', firmware: c.firmware, pov: POV,
      schema: { node: `${c.key}-js`, document: schemaOf(c), problem: null },
      properties: props, treeInLine: c.withNoNode.length === 0, superset: { tapestryKey: `${c.key}-superset`, name: `superset for the concept of ${c.name}s` }, sets: [], under: [], elements: { count: 3, first: [] }, fieldsUsed: [], problems: [],
    });
  }
  if (call.kind === 'author') {
    if (!c) return refused(404, 'unknown-node', { input: 'node' });
    return ok({ node: { ...nodeOf(c.key, c.name, { author: c.author.pubkey || AUTHOR }), address: `39998:${c.author.pubkey || AUTHOR}:${c.oKey}` }, labels: ['NostrEvent', 'ConceptHeader'], author: { ...c.author }, tags: { total: 0, items: [] }, properties: [], neo4jId: `4:fake:${c.key}` });
  }
  if (call.kind === 'elements') return ok({ concept: q.get('concept'), set: null, direct: false, pov: POV, kept: 0, leftOut: 0, elements: [], cursor: null });
  if (call.kind === 'marks') return ok({ concept: q.get('concept'), pov: POV, schemas: [], elements: [] });
  if (call.kind === 'add') return addAnswer(G, call);
  if (call.kind === 'update') return updateAnswer(G, call);
  if (call.kind === 'dry' || call.kind === 'remove') return removeAnswer(G, call);
  return R500;
}

function kindOf(op, q, method, body) {
  if (method === 'POST') {
    if (op === 'add-property') return 'add';
    if (op === 'update-property') return 'update';
    if (op === 'remove-property') return body && body.dryRun === true ? 'dry' : 'remove';
    return null;
  }
  if (op === 'list-concepts' && q.get('concept')) return 'page';
  return {
    'list-properties': 'properties', 'describe-concept': 'facts', 'describe-properties': 'author', 'list-elements': 'elements', 'check-elements': 'marks',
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

// ── focus, opening dog's Properties tab ──────────────────────────────────────────────────────────────────────────

/**
 * Give each ref a node; focus() records the element it was given to, in p.focused. Its offsetParent is null inside the
 * copy of a row's controls the window hides: .explorer-property-under when wide, .explorer-property-controls-col when
 * p.narrow (ADR Decision 6: focus goes to whichever copy is shown, the one with an offsetParent).
 */
function attachRefs(p, tree) {
  const hiddenBy = p.narrow ? 'explorer-property-controls-col' : 'explorer-property-under';
  // Review round 1 of firmware-safety-switch #3 (finding 4): a ref whose element left the tree is cleared first, as React
  // clears it in a browser: an object ref's current goes to null, and a callback ref is called with null. Without this, a
  // control no longer drawn keeps its node, and focus sent to it could not be seen to go nowhere.
  const now = all(tree, (y) => y.props && y.props.ref).map((y) => y.props.ref);
  const still = new Set(now);
  for (const r of p.refsHeld || []) {
    if (still.has(r)) continue;
    if (typeof r === 'function') r(null);
    else if (r && typeof r === 'object') r.current = null;
  }
  p.refsHeld = now;
  for (const x of all(tree, (y) => y.props && y.props.ref)) {
    const up = pathTo(tree, x) || [];
    const hidden = up.some((y) => y !== x && hasClass(y, hiddenBy));
    const node = {
      scrollHeight: 20, clientHeight: 20, offsetHeight: hidden ? 0 : 20, scrollWidth: 300, clientWidth: 300, scrollTop: 0, scrollLeft: 0,
      offsetParent: hidden ? null : {},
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
 * Mount the Explorer's routes at o.at (dog's Properties tab by default) as o.role (owner by default). o.answers replaces
 * a read's or a write's answers by kind: an answer, a queue, a function of the call, hold(), or null for the fake's.
 * o.narrow draws the window under 1024 px, for the refs' offsetParent.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist');
  assert(fs.existsSync(TOAST_CONTEXT), `ui/src/pages/explorer/ToastContext.jsx does not exist, so the stand-in for ExplorerPage cannot hold the toast as ExplorerPage does (ADR tapestry-explorer-change/0004 Decision 9)`);
  const p = { status: [], router: makeRouter(o.at || PROPS), handlerErrors: [], focused: [], narrow: !!o.narrow };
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
      // The value the page reads now, for rechecks() and a case's guard (story 3's review round 2).
      p.safetyNow = value;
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
  assert(fs.existsSync(SAFETY_CONTEXT), `ui/src/pages/explorer/FirmwareSafetyContext.jsx does not exist yet, so the stand-in for ExplorerPage cannot hold a safety value (${SAFETY_ADR} § 1)`);
  let mod;
  try { mod = env.load(SAFETY_CONTEXT); } catch (err) { throw new Error(`ui/src/pages/explorer/FirmwareSafetyContext.jsx did not load in the render harness, so the stand-in for ExplorerPage cannot hold a safety value (${SAFETY_ADR} § 1): ${firstLine(err.message)}`); }
  const Context = mod && mod.FirmwareSafetyContext;
  const DEFAULT_SAFETY = mod && mod.DEFAULT_SAFETY;
  assert(Context && Context.Provider, `FirmwareSafetyContext.jsx exports FirmwareSafetyContext, the React context pages read (${SAFETY_ADR} § 1); got ${show(mod && Object.keys(mod))}`);
  assert(DEFAULT_SAFETY && typeof DEFAULT_SAFETY === 'object', `FirmwareSafetyContext.jsx exports DEFAULT_SAFETY, the value with no provider (${SAFETY_ADR} § 1); got ${show(mod && Object.keys(mod))}`);
  return { Context, DEFAULT_SAFETY };
}
/** A counting function, for the context's openSwitch. */
function spy() { const f = (...args) => { f.calls.push(args); }; f.calls = []; return f; }
/**
 * The context's recheck, as FirmwareSafetyProvider's (story 3's review round 2, finding 15): it reads the switch again,
 * and the read answers on a later turn with safety on, locked, at a version one higher than the page's, so the page
 * follows. It counts its calls, as spy() does. `box.p` is the page, set by the case once it is open.
 */
function rechecks(box, role) {
  const f = (...args) => {
    f.calls.push(args);
    setTimeout(() => { const p = box.p; p.setSafety({ role, version: p.safetyNow.version + 1, recheck: f }); }, 0);
  };
  f.calls = [];
  return f;
}
/** "Unlocked" in the plan: safety read off, for this role. */
const unlocked = (role, more = {}) => ({ locked: false, on: false, role, ...more });
/** Give the safety context a new value, { ...DEFAULT_SAFETY, ...next }, as the provider's state changes, and let the page
 *  draw again. The renderer keeps every hook by its place, so the page stays mounted, as under ExplorerPage. */
async function resafe(p, next) {
  assert(typeof p.setSafety === 'function', 'the case passed a safety value, so the stand-in can give it a new one');
  p.setSafety(next);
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

// ── reading the forms (test/tapestry-explorer-new-element.test.js's) ─────────────────────────────────────────────

async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the box takes typing (onChange)');
  const target = { value };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(p);
  return p.env.tree;
}
const isField = (x) => ['input', 'textarea', 'select'].includes(x.type) || (x.type === 'button' && x.props['aria-labelledby'] !== undefined);
/** The control a label names: a label whose text is `label`, or `label` and CH16, by htmlFor, around it, or aria-labelledby. */
function fieldNamed(scope, label) {
  if (!scope) return null;
  const want = [label, `${label} ${W().CH16}`];
  const labels = visibleAll(scope, (x) => x.type === 'label' || x.props.id !== undefined);
  for (const c of visibleAll(scope, isField)) {
    if (c.props.type === 'radio') continue;
    const id = c.props.id;
    const byFor = id ? visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0] : null;
    const around = visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0];
    const by = c.props['aria-labelledby'];
    const named = by ? labels.find((x) => String(by).split(/\s+/).includes(x.props.id)) : null;
    for (const l of [byFor, around, named]) if (l && want.includes(flat(vtext(l, (x) => isField(x))))) return c;
  }
  return null;
}
/** The label text a field stands under: its label's text, CH16 included when it is there. */
function labelOf(scope, c) {
  const id = c.props.id;
  const l = (id && visibleAll(scope, (x) => x.type === 'label' && (x.props.htmlFor === id || x.props.for === id))[0])
    || visibleAll(scope, (x) => x.type === 'label' && contains(x, c))[0]
    || (c.props['aria-labelledby'] && visibleAll(scope, (x) => String(c.props['aria-labelledby']).split(/\s+/).includes(x.props.id))[0]);
  return l ? flat(vtext(l, (x) => isField(x))) : null;
}
/** The radio buttons of a group: a fieldset whose legend reads `legend`, as { label text: input }, in their order. */
function radiosOf(scope, legend) {
  if (!scope) return null;
  const set = visibleAll(scope, (x) => x.type === 'fieldset' && visibleAll(x, (y) => y.type === 'legend' && flat(vtext(y)) === legend).length > 0).pop();
  if (!set) return null;
  const out = {};
  for (const r of visibleAll(set, (x) => x.type === 'input' && x.props.type === 'radio')) {
    const l = labelOf(set, r) || flat(vtext(visibleAll(set, (x) => x.type === 'label' && contains(x, r))[0] || ''));
    out[l] = r;
  }
  return out;
}
const checkedOf = (radios) => (radios ? Object.keys(radios).find((k) => radios[k].props.checked === true) || null : null);
async function choose(p, radio, what) {
  assert(radio && typeof radio.props.onChange === 'function', `${what}: the radio button takes a choice (onChange)`);
  const target = { checked: true, value: radio.props.value };
  try { await radio.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}

// ── reading the Properties card ──────────────────────────────────────────────────────────────────────────────────

const order = (tree, x) => all(tree, () => true).indexOf(x);
/** The rows of a list: each li's words. */
const rowsOf = (scope) => visibleAll(scope, (x) => x.type === 'li').map((x) => flat(vtext(x)));
const tableCard = (tree) => cardsIn(tree).find((c) => hasClass(c, 'explorer-table-card')) || null;
const headOf = (tree) => { const c = tableCard(tree); return c ? visibleAll(c, (x) => hasClass(x, 'explorer-change-head'))[0] || null : null; };
const addControl = (tree) => { const c = tableCard(tree); return c ? buttonsIn(c).find((b) => nameOf(b) === W().CH7) || null : null; };
const propRows = (tree) => bodyRows(tree).filter((r) => !hasClass(r.node, 'explorer-row-card'));
const rowNamed = (tree, name) => propRows(tree).find((r) => r.name === name) || null;
const changeName = (property, concept = 'dog') => fill(W().CH195[1], { property, concept });
const deleteName = (property, concept = 'dog') => fill(W().CH161[1], { property, concept });
const inRow = (tree, property, nm) => { const r = rowNamed(tree, property); return r ? buttonsIn(r.node).filter((b) => nameOf(b) === nm) : []; };
const changeControls = (tree, property, concept = 'dog') => inRow(tree, property, changeName(property, concept));
const deleteControls = (tree, property, concept = 'dog') => inRow(tree, property, deleteName(property, concept));
const within = (tree, x, cls) => (pathTo(tree, x) || []).some((y) => y !== x && hasClass(y, cls));
/** The copy of a control the window shows: the sixth column's when wide, the one under the field name when narrow. */
const shownCopy = (p, btns) => btns.find((b) => within(p.env.tree, b, p.narrow ? 'explorer-property-under' : 'explorer-property-controls-col')) || null;
const rowControlsOf = (scope) => buttonsIn(scope).filter((b) => / a property of .+(…)?$/.test(nameOf(b)) && /^(Change|Delete) /.test(nameOf(b)));
const notesOf = (tree) => { const c = tableCard(tree); return c ? visibleAll(c, (x) => hasClass(x, 'explorer-properties-note')).map((x) => flat(vtext(x))) : []; };
/** LockLine's root in a scope (firmware-safety-switch #3; plan, "Names this plan fixes"). */
const lockLineOf = (scope) => (scope ? visibleAll(scope, (x) => hasClass(x, 'explorer-lock-line'))[0] || null : null);
/**
 * What is wrong with a lock sentence and what follows it in `scope`, or null (plan, "What 'followed by' means"; ADR
 * firmware-safety-switch/0003 § 1 lockFollow and § 6 LockLine): the sentence, then CH340 only when the page had read
 * safety off when the change was sent, then for the owner CH330 as a button type="button", or for an admin CH331 as
 * text, all inside the lock line (explorer-lock-line).
 */
function followWrong(scope, sentence, { role, sentOff }) {
  if (!scope) return 'no place to read';
  const words = flat(vtext(scope));
  const at = words.indexOf(sentence);
  if (at < 0) return `the lock sentence "${sentence}"; got ${show(words)}`;
  const out = [];
  const after = words.slice(at + sentence.length);
  const line = lockLineOf(scope);
  if (!line || !flat(vtext(line)).includes(sentence)) out.push('the sentence and what follows it stand in the lock line (explorer-lock-line)');
  const iOff = after.indexOf(W().CH340);
  if (sentOff && iOff < 0) out.push(`"${W().CH340}" (CH340) follows the sentence, since the page had read safety off when the change was sent`);
  if (!sentOff && words.includes(W().CH340)) out.push(`no "${W().CH340}" (CH340), since the page read safety on`);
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
/** A form or section in the card by its heading. */
function formTitled(tree, title) {
  const hits = visibleAll(tree, (x) => (x.type === 'form' || x.type === 'section') && visibleAll(x, (y) => /^h[1-6]$/.test(y.type) && flat(vtext(y)) === title).length > 0);
  return hits.length ? hits[hits.length - 1] : null;
}
const addFormOf = (tree, concept = 'dog') => formTitled(tree, said(W().CH166, { concept }));
const changeCardOf = (tree, property) => formTitled(tree, said(W().CH176, { property }));
const confirmCardOf = (tree, name) => formTitled(tree, said(W().CH55, { name }));
const cardRowOf = (tree, card) => (pathTo(tree, card) || []).filter((y) => y.type === 'tr' && hasClass(y, 'explorer-row-card')).pop() || null;
/** The row after `rowNode` among its parent's rows. */
function rowAfter(tree, rowNode) {
  const up = pathTo(tree, rowNode) || [];
  const parent = up[up.length - 2];
  if (!parent) return null;
  const kids = (parent.children || []).filter((c) => c && typeof c === 'object' && c.type === 'tr');
  return kids[kids.indexOf(rowNode) + 1] || null;
}
const headerCells = (tree) => { const t = visibleAll(tableCard(tree) || tree, (x) => x.type === 'thead')[0]; const tr = t && visibleAll(t, (x) => x.type === 'tr')[0]; return tr ? (tr.children || []).filter((c) => c && typeof c === 'object' && c.type === 'th') : []; };
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const calls = reads;
const queryOf = (c) => Object.fromEntries([...c.query.entries()].filter(([k]) => k !== 'cursor').sort());
const sameQuery = (c, want) => show(queryOf(c)) === show(Object.fromEntries(Object.entries(want).sort()));
const focusedOn = (p, pred) => { const f = lastFocus(p); return !!f && pred(f); };
const isNamed = (s) => (x) => nameOf(x) === s;
/** The alert of a scope: its title (.explorer-failure-title or a heading) and its words. */
function panelOf(scope) {
  const a = scope ? alertOf(scope) : null;
  if (!a) return null;
  const h = visibleAll(a, (x) => hasClass(x, 'explorer-failure-title') || /^h[1-6]$/.test(x.type))[0] || null;
  return { alert: a, title: h ? flat(vtext(h)) : null, words: flat(vtext(a)) };
}
const toastWords = (t) => (t ? flat(vtext(visibleAll(t, (x) => x.type === 'p')[0] || '')) : null);
const hasTick = (t) => !!t && all(t, (x) => !!x && typeof x === 'object' && !!x.props && hasClass(x, 'explorer-toast-tick')).length > 0;
const leaked = (tree) => {
  const s = flat(vtext(tree));
  return [SECRET, 'graph add-property', 'graph update-property', 'graph remove-property'].filter((w) => s.includes(w))
    .concat((s.match(/\b(CH|X|CP)\d{1,3}\b/g) || []).map((m) => `the design number ${m}`));
};

async function openAdd(p, what) {
  const b = addControl(p.env.tree);
  assert(b, `${what}: the Properties card's head holds "${W().CH7}" (CH7); the card reads ${show(tableCard(p.env.tree) && flat(vtext(tableCard(p.env.tree))).slice(0, 200))}`);
  await press(p, b, `"${W().CH7}"`);
  const form = addFormOf(p.env.tree, p.concept || 'dog');
  assert(form, `${what}: "${W().CH7}" opens the form titled "${said(W().CH166, { concept: p.concept || 'dog' })}" (CH166)`);
  return form;
}
async function openChange(p, property, what) {
  const b = shownCopy(p, changeControls(p.env.tree, property)) || changeControls(p.env.tree, property)[0];
  assert(b, `${what}: ${property}'s row holds "${fill(W().CH195[0], { property })}", named "${changeName(property)}" (CH195)`);
  await press(p, b, `"${changeName(property)}"`);
  const card = changeCardOf(p.env.tree, property);
  assert(card, `${what}: "${changeName(property)}" opens the card titled "${said(W().CH176, { property })}" (CH176)`);
  return card;
}
async function openDelete(p, property, what) {
  const b = shownCopy(p, deleteControls(p.env.tree, property)) || deleteControls(p.env.tree, property)[0];
  assert(b, `${what}: ${property}'s row holds "${fill(W().CH161[0], { property })}", named "${deleteName(property)}" (CH161)`);
  await press(p, b, `"${deleteName(property)}"`);
  const card = confirmCardOf(p.env.tree, property);
  assert(card, `${what}: "${deleteName(property)}" opens the confirm card titled "${said(W().CH55, { name: property })}" (CH55)`);
  return card;
}
const nameInput = (form) => fieldNamed(form, W().X127[0]);
const descInput = (form) => fieldNamed(form, W().X127[1]);
const typeRadios = (scope) => radiosOf(scope, W().CH168);
const itemRadios = (scope) => radiosOf(scope, W().CH169);
const reqRadios = (scope, concept = 'dog') => radiosOf(scope, said(W().CH170, { concept }));
const placeRadios = (scope) => radiosOf(scope, W().CH171[0]);
const addButton = (form, property, concept = 'dog') => buttonNamed(form, property ? fill(W().CH172[0], { property, concept }) : fill(W().CH172[1], { concept }));
async function submitAdd(p, property, what) {
  const b = addButton(addFormOf(p.env.tree), property);
  assert(b && !isOff(b), `${what}: "${fill(W().CH172[0], { property, concept: 'dog' })}" (CH172) stands, usable`);
  return press(p, b, `"${fill(W().CH172[0], { property, concept: 'dog' })}"`);
}
async function save(p, property, what) {
  const b = buttonNamed(changeCardOf(p.env.tree, property), fill(W().CH26[2], { name: property }));
  assert(b, `${what}: the card holds "${fill(W().CH26[2], { name: property })}" (CH26)`);
  return press(p, b, `"${fill(W().CH26[2], { name: property })}"`);
}
async function confirmDelete(p, property, what) {
  const b = buttonNamed(confirmCardOf(p.env.tree, property), fill(W().CH59, { name: property }));
  assert(b, `${what}: the confirm card holds "${fill(W().CH59, { name: property })}" (CH59)`);
  return press(p, b, `"${fill(W().CH59, { name: property })}"`);
}
function toastCheck(p, { sentence, change, close, tick, wrong, what }) {
  const t = toastOf(p.env.tree);
  if (!t) { wrong.push(`${what}: a toast, role status, reading ${show(sentence)}`); return null; }
  if (toastWords(t) !== sentence) wrong.push(`${what}: the toast reads ${show(sentence)}; got ${show(toastWords(t))}`);
  const see = linkNamed(t, W().CH34);
  if (change && (!see || !String(see.props.href).startsWith(nodePath(change)))) wrong.push(`${what}: "${W().CH34}" opens the change entry ${change}; got ${show(see && see.props.href)}`);
  if (!change && see) wrong.push(`${what}: no "${W().CH34}", the operation recorded nothing`);
  const c = buttonsIn(t).find((b) => flat(vtext(b)) === W().CH64[0]);
  if (!c || c.props['aria-label'] !== fill(W().CH64[1], { name: close })) wrong.push(`${what}: "Close" has CH64's accessible name for ${close}; got ${show(c && c.props['aria-label'])}`);
  // The toast's controls in screen order (tree order), buttons and links together (corrected during implementation).
  if (c && visibleAll(t, (x) => isButton(x) || isLink(x)).pop() !== c) wrong.push(`${what}: "Close" is the toast's last control`);
  if (tick !== undefined && hasTick(t) !== tick) wrong.push(`${what}: ${tick ? 'the tick' : 'no tick'} [S15: Toast's tick]`);
  return t;
}

// ── PP1 to PP5: who sees what ────────────────────────────────────────────────────────────────────────────────────

test('PP1: the owner and an admin see "Add a property" in the head, a row\'s controls but on the primary property, another author\'s and a row the writes don\'t see, the marked field\'s change alone, CH165 and CH164', async () => {
  for (const role of ['owner', 'admin']) {
    await withPage({ role }, async (p) => {
      const wrong = [];
      const tree = p.env.tree;
      assert(tableCard(tree) && rowNamed(tree, 'breed'), `PP1 (${role}): dog's Properties tab shows its table with breed's row`);
      const add = addControl(tree);
      const head = headOf(tree);
      if (!add) wrong.push(`"${W().CH7}" (CH7) in the card`);
      else {
        if (!head || !contains(head, add)) wrong.push('CH7 stands in the card\'s head row, .explorer-change-head');
        if (add.props['data-ds'] === 'Button' || isOff(add)) wrong.push('CH7 is a usable text control, not the filled Button');
        const cap = head && visibleAll(head, (x) => flat(vtext(x)) === said(W().CP5, { concept: 'dog' }))[0];
        if (!cap || order(tree, cap) > order(tree, add)) wrong.push('the head holds CP5 at its left, then CH7 at its right end');
      }
      for (const prop of ['breed', 'owner', 'phone', 'email', 'toys']) {
        const c = changeControls(tree, prop);
        const d = deleteControls(tree, prop);
        if (!c.length || c.some((b) => flat(vtext(b)) !== fill(W().CH195[0], { property: prop }))) wrong.push(`${prop}: "${fill(W().CH195[0], { property: prop })}" named "${changeName(prop)}" (CH195)`);
        if (!d.length || d.some((b) => flat(vtext(b)) !== fill(W().CH161[0], { property: prop }))) wrong.push(`${prop}: "${fill(W().CH161[0], { property: prop })}" named "${deleteName(prop)}" (CH161)`);
        if ([...c, ...d].some((b) => b.props['aria-expanded'] !== false && b.props['aria-expanded'] !== 'false')) wrong.push(`${prop}: each control has aria-expanded false while its card is shut`);
        if ([...c, ...d].some((b) => b.props['data-ds'] === 'Button')) wrong.push(`${prop}: text controls, not the filled Button`);
      }
      if (!changeControls(tree, 'name').length || deleteControls(tree, 'name').length) wrong.push('name, a marked field: "Change name" alone, no "Delete name…" (CH161: a field that is not marked)');
      for (const prop of ['dog', 'microchip', 'stray']) {
        const r = rowNamed(tree, prop);
        if (!r) wrong.push(`a row for ${prop}`);
        else if (rowControlsOf(r.node).length) wrong.push(`${prop}: no row control; got ${show(rowControlsOf(r.node).map(nameOf))}`);
      }
      const pp = rowNamed(tree, 'dog');
      if (!pp || !pp.nameStrings.includes(W().CH165)) wrong.push(`the primary property's name cell reads "${W().CH165}" (CH165) under dog; got ${show(pp && pp.nameStrings)}`);
      const line = said(W().CH164[0], { author: cut8(OTHER), property: 'microchip' });
      if (!notesOf(tree).includes(line)) wrong.push(`the line under the caption reads ${show(line)} (CH164); got ${show(notesOf(tree))}`);
      const f = reads(p, 'facts');
      const a = reads(p, 'author');
      if (f.length !== 1 || !sameQuery(f[0], { concept: 'tk-dog', pov: 'everyone' })) wrong.push(`one describe-concept read, { concept: tk-dog, pov: everyone } (${ADR} Decision 4); got ${show(f.map(queryOf))}`);
      if (a.length !== 1 || !sameQuery(a[0], { node: 'tk-dog' })) wrong.push(`one describe-properties read of the header, { node: tk-dog }; got ${show(a.map(queryOf))}`);
      assert(wrong.length === 0, `PP1 (${role}; story AC1; ${ADR} Decisions 4 to 6): ${wrong.join('; ')}`);
    });
  }
});

test('PP2: a concept the operations will not change shows one line under the caption: CH335 (in CH162\'s place) followed by CH330 for the owner or CH331 for an admin, or CH163; and no control and no CH165', async () => {
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  // Firmware's concept, with safety on (the default value, locked), takes the lock line in CH162's place
  // (firmware-safety-switch #3, AC-9); its role is in the safety value, since LockLine reads it there.
  const rel = () => said(W().CH335, { concept: 'relationship type' });
  for (const [key, name, line, role] of [
    ['tk-cat', 'cat', () => said(W().CH163, { author: cut8(OTHER), concept: 'cat' })],
    ['tk-mine', 'kennel', () => said(W().CH163, { author: cap(W().X201[1]), concept: 'kennel' })],
    ['tk-nobody', 'barn', () => null],
    ['tk-rel', 'relationship type', rel, 'owner'],
    ['tk-rel', 'relationship type', rel, 'admin'],
  ]) {
    const firmware = key === 'tk-rel';
    const who = firmware ? `${name}, ${role}` : name;
    await withPage({ at: conceptPath(key, 'properties'), ...(firmware ? { role, safety: { role } } : {}) }, async (p) => {
      const wrong = [];
      const tree = p.env.tree;
      assert(tableCard(tree) && propRows(tree).length > 0, `PP2 (${who}): its Properties tab shows its table`);
      const want = line();
      const got = notesOf(tree);
      if (firmware) {
        const card = tableCard(tree);
        const f = followWrong(card, want, { role, sentOff: false });
        if (f) wrong.push(`CH335 (in CH162's place), followed by ${role === 'owner' ? 'CH330' : 'CH331'}: ${f}`);
        const lock = lockLineOf(card);
        const others = visibleAll(card, (x) => hasClass(x, 'explorer-properties-note')).filter((n) => !lock || (!contains(n, lock) && !contains(lock, n)));
        if (others.length) wrong.push(`no line under the caption but the lock line; got ${show(others.map((n) => flat(vtext(n))))}`);
        const b = lock ? bolds(lock).filter((x) => x === name) : [];
        if (lock && b.length !== 2) wrong.push(`relationship type is bold twice in CH335, as the words file marks it; got ${show(bolds(lock))}`);
      } else {
        if (want && show(got) !== show([want])) wrong.push(`one line under the caption: ${show(want)}; got ${show(got)}`);
        if (!want && got.length) wrong.push(`no line, since no author is on record (${ADR} Decision 5, case 2); got ${show(got)}`);
      }
      if (addControl(tree)) wrong.push(`no "${W().CH7}"`);
      if (rowControlsOf(tableCard(tree)).length) wrong.push(`no row control; got ${show(rowControlsOf(tableCard(tree)).map(nameOf))}`);
      if (flat(vtext(tableCard(tree))).includes(W().CH165)) wrong.push(`no "${W().CH165}" under the primary property (the drawing's states 2 and 3)`);
      if (reads(p, 'facts').length !== 1) wrong.push(`the page asked describe-concept (the path under test ran); got ${reads(p, 'facts').length} reads`);
      const why = firmware ? `story firmware-safety-switch #3 AC-9; ${SAFETY_ADR} § 3, propertiesWriter and the lock line in CH162's place` : `story AC1; ${ADR} Decision 5`;
      assert(wrong.length === 0, `PP2 (${who}; ${why}): ${wrong.join('; ')}`);
    });
  }
});

test('PP3: any other reader sees the Phase 1 table: no control, not even a disabled one, no CH165, no line, no facts read, the inline widths', async () => {
  for (const role of ['signed-in', 'refused', null]) {
    await withPage({ role }, async (p) => {
      const wrong = [];
      const tree = p.env.tree;
      assert(rowNamed(tree, 'breed'), `PP3 (${role}): the table shows breed's row (the path under test ran)`);
      if (addControl(tree)) wrong.push(`no "${W().CH7}"`);
      const any = buttonsIn(tableCard(tree)).filter((b) => /^(Change|Delete) /.test(nameOf(b)) || nameOf(b) === W().CH7);
      if (any.length) wrong.push(`no change control, not even a disabled one; got ${show(any.map(nameOf))}`);
      if (flat(vtext(tableCard(tree))).includes(W().CH165)) wrong.push(`no "${W().CH165}"`);
      if (notesOf(tree).length) wrong.push(`no line under the caption; got ${show(notesOf(tree))}`);
      if (reads(p, 'facts').length || reads(p, 'author').length) wrong.push(`no describe-concept and no describe-properties read (${ADR} Decision 4); got ${reads(p, 'facts').length} and ${reads(p, 'author').length}`);
      const widths = headerCells(tree).filter((c) => !isPreviewCell(c)).map((c) => c.props.style && c.props.style.width);
      if (show(widths) !== show(['24%', '18%', '12%', '23%', '23%'])) wrong.push(`the five columns keep Phase 1's inline widths; got ${show(widths)}`);
      assert(wrong.length === 0, `PP3 (${role}; story AC1; ${ADR} Decisions 4 and 6): ${wrong.join('; ')}`);
    });
  }
});

test('PP4: while a facts read is out, or after it failed, no control and no line stand; a 401 from it goes to the gate', async () => {
  const h = hold();
  await withPage({ answers: { facts: h } }, async (p) => {
    const wrong = [];
    assert(rowNamed(p.env.tree, 'breed'), 'PP4: the table shows while the facts read is out');
    if (addControl(p.env.tree) || rowControlsOf(tableCard(p.env.tree)).length || notesOf(p.env.tree).length) wrong.push('while describe-concept is out: no control and no line');
    if (reads(p, 'facts').length !== 1) wrong.push(`the page asks describe-concept; got ${reads(p, 'facts').length} reads`);
    h.release(null);
    await calm(p);
    if (!addControl(p.env.tree) || !changeControls(p.env.tree, 'breed').length) wrong.push('once it answers, the controls show');
    assert(wrong.length === 0, `PP4 (held; ${ADR} Decision 4): ${wrong.join('; ')}`);
  });
  for (const [kind, answer] of [['facts', R500], ['author', R500], ['facts', THROW]]) {
    await withPage({ answers: { [kind]: answer } }, async (p) => {
      const wrong = [];
      assert(rowNamed(p.env.tree, 'breed'), `PP4 (${kind} fails): the table still shows`);
      if (reads(p, kind).length < 1) wrong.push(`the page asked ${kind === 'facts' ? 'describe-concept' : 'describe-properties'}`);
      if (addControl(p.env.tree) || rowControlsOf(tableCard(p.env.tree)).length || notesOf(p.env.tree).length) wrong.push('no control and no line');
      if (!flat(vtext(tableCard(p.env.tree))).includes('breed')) wrong.push('the table shows as today');
      assert(wrong.length === 0, `PP4 (${kind} ${answer.__status || answer.__throw}; ${ADR} Decision 4): ${wrong.join('; ')}`);
    });
  }
  await withPage({ answers: { facts: R401 } }, async (p) => {
    assert(reads(p, 'facts').length === 1 && p.status.includes(401), `PP4: a 401 from describe-concept goes to the gate through onReadStatus; got ${show(p.status)} after ${reads(p, 'facts').length} reads`);
  });
});

test('PP5: a writer\'s table: a sixth column with no heading and no sort, then Preview last; each column\'s class and no inline width; both copies of a row\'s controls', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const tree = p.env.tree;
    assert(changeControls(tree, 'breed').length, `PP5: breed's row has "${changeName('breed')}"`);
    const cells = headerCells(tree);
    const keys = ['name', 'type', 'required', 'parent', 'values'];
    const five = cells.slice(0, 5);
    if (show(five.map((c) => outsideButtons(c))) !== show(W().X116)) wrong.push(`the five headings, X116; got ${show(five.map((c) => outsideButtons(c)))}`);
    five.forEach((c, i) => {
      if (!hasClass(c, `explorer-prop-col-${keys[i]}`)) wrong.push(`the ${keys[i]} heading has the class explorer-prop-col-${keys[i]}`);
      if (c.props.style && c.props.style.width) wrong.push(`the ${keys[i]} heading has no inline width (the widths are in CSS, so the narrow rule can change them); got ${c.props.style.width}`);
    });
    const sixth = cells[5];
    if (!sixth || !hasClass(sixth, 'explorer-property-controls-col') || flat(vtext(sixth)) !== '' || buttonsIn(sixth).length || sixth.props['aria-sort'] !== undefined) wrong.push(`the sixth heading: .explorer-property-controls-col, no words, no sort; got ${show(sixth && { cls: sixth.props.className, words: flat(vtext(sixth)) })}`);
    const last = cells[cells.length - 1];
    if (cells.length !== 7 || !hasClass(last, 'explorer-col-preview')) wrong.push(`the Preview column last, seventh (owner decision 4); got ${cells.length} headings, the last ${show(last && last.props.className)}`);
    const breed = rowNamed(tree, 'breed');
    const nameCell = breed && breed.cells[0];
    if (!nameCell || !hasClass(nameCell, 'explorer-prop-col-name') || !hasClass(nameCell, 'explorer-cell-control')) wrong.push(`breed's name cell takes explorer-prop-col-name and the control padding, explorer-cell-control; got ${show(nameCell && nameCell.props.className)}`);
    const stack = nameCell && visibleAll(nameCell, (x) => hasClass(x, 'explorer-property-stack'))[0];
    const link = stack && linksIn(stack)[0];
    const under = nameCell && visibleAll(nameCell, (x) => hasClass(x, 'explorer-property-under'))[0];
    if (!stack || !link || !hasClass(link, 'explorer-property-text') || flat(vtext(link)) !== 'breed') wrong.push('the name cell is .explorer-property-stack, its link .explorer-property-text');
    if (!under || show(buttonsIn(under).map(nameOf)) !== show([changeName('breed'), deleteName('breed')])) wrong.push(`under the name, .explorer-property-under with "${changeName('breed')}" then "${deleteName('breed')}"; got ${show(under && buttonsIn(under).map(nameOf))}`);
    const ctlCell = breed && breed.cells.find((c) => hasClass(c, 'explorer-property-controls-col'));
    const ctls = ctlCell && visibleAll(ctlCell, (x) => hasClass(x, 'explorer-property-controls'))[0];
    if (!ctls || show(buttonsIn(ctls).map(nameOf)) !== show([changeName('breed'), deleteName('breed')])) wrong.push(`the sixth cell holds .explorer-property-controls with the same two; got ${show(ctls && buttonsIn(ctls).map(nameOf))}`);
    if (breed) keys.slice(1).forEach((k, i) => { if (!hasClass(breed.cells[i + 1], `explorer-prop-col-${k}`)) wrong.push(`breed's ${k} cell has explorer-prop-col-${k}`); });
    const pp = rowNamed(tree, 'dog');
    const capEl = pp && visibleAll(pp.cells[0], (x) => hasClass(x, 'explorer-property-cap'))[0];
    if (!capEl || flat(vtext(capEl)) !== W().CH165) wrong.push(`the primary property's caption is .explorer-property-cap reading "${W().CH165}"`);
    assert(wrong.length === 0, `PP5 (${ADR} Decision 6; guide decision 25): ${wrong.join('; ')}`);
  });
});

// ── PP6 to PP9: add a property ───────────────────────────────────────────────────────────────────────────────────

test('PP6: "Add a property" opens the form at the top of the card: CH166, focus in Name, CH16 and CH167, CH168 to CH171 in order and as they open, CH172, Cancel', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const form = await openAdd(p, 'PP6');
    const tree = p.env.tree;
    const table = visibleAll(tableCard(tree), (x) => x.type === 'table')[0];
    const title = visibleAll(form, (x) => /^h[1-6]$/.test(x.type))[0];
    if (!title || title.type !== 'h3') wrong.push(`the title is an h3 (ChangeForm's default); got ${title && title.type}`);
    if (!contains(tableCard(tree), form) || (table && order(tree, form) > order(tree, table)) || order(tree, headOf(tree)) > order(tree, form)) wrong.push('the form stands in the card, under its head and above the table');
    if (!hasClass(form, 'explorer-change-form') || !hasClass(form, 'explorer-property-form')) wrong.push(`the form is .explorer-change-form.explorer-property-form [S15: ChangeForm's className]; got ${show(form.props.className)}`);
    if (addControl(tree)) wrong.push(`"${W().CH7}" is gone while the form is open`);
    const name = nameInput(form);
    if (!name || labelOf(form, name) !== `${W().X127[0]} ${W().CH16}`) wrong.push(`Name with "${W().CH16}" (CH16); got ${show(name && labelOf(form, name))}`);
    if (!focusedOn(p, (f) => name && f.type === 'input' && f.props.id === name.props.id)) wrong.push('focus in Name');
    const line = visibleAll(form, (x) => hasClass(x, 'explorer-field-note') && flat(vtext(x)) === said(W().CH167, { concept: 'dog' }))[0];
    if (!line || !name || !String(name.props['aria-describedby'] || '').split(/\s+/).includes(line.props.id)) wrong.push(`under Name, CH167 in .explorer-field-note, named by its aria-describedby`);
    const types = typeRadios(form);
    if (!types || show(Object.keys(types)) !== show(W().X117)) wrong.push(`"${W().CH168}": the seven of X117 in order; got ${show(types && Object.keys(types))}`);
    else {
      if (checkedOf(types) !== W().X117[0]) wrong.push(`"${W().X117[0]}" chosen when the form opens; got ${show(checkedOf(types))}`);
      if (!monoTexts(form).includes('string') || !monoTexts(form).includes('object')) wrong.push('each stored word in mono');
    }
    if (itemRadios(form)) wrong.push(`no "${W().CH169}" until a list is chosen`);
    const req = reqRadios(form);
    if (!req || show(Object.keys(req)) !== show(W().X118.slice(0, 2)) || checkedOf(req) !== W().X118[1]) wrong.push(`"${said(W().CH170, { concept: 'dog' })}": Yes and No, No chosen; got ${show(req && { keys: Object.keys(req), on: checkedOf(req) })}`);
    const desc = descInput(form);
    if (!desc || desc.type !== 'textarea') wrong.push('Description, a text area');
    const place = placeRadios(form);
    const wantPlace = [said(W().CH171[1], { concept: 'dog' }), fill(W().CH171[2], { group: 'owner' })];
    if (!place || show(Object.keys(place)) !== show(wantPlace) || checkedOf(place) !== wantPlace[0]) wrong.push(`"${W().CH171[0]}": ${show(wantPlace)}, the top level chosen; got ${show(place && { keys: Object.keys(place), on: checkedOf(place) })}`);
    const legendAt = (s) => { const l = visibleAll(form, (x) => x.type === 'legend' && flat(vtext(x)) === s)[0]; return l ? order(tree, l) : -1; };
    const at = [name ? order(tree, name) : -1, legendAt(W().CH168), legendAt(said(W().CH170, { concept: 'dog' })), desc ? order(tree, desc) : -1, legendAt(W().CH171[0])];
    if (at.some((x) => x < 0) || at.some((x, i) => i > 0 && x < at[i - 1])) wrong.push(`the rows in the drawing's order: Name, CH168, CH170, Description, CH171; got positions ${show(at)}`);
    if (/Takes its values from|Choose a concept/.test(flat(vtext(form)))) wrong.push('the form does not ask where the values come from (owner\'s decision 5)');
    const off = addButton(form, null);
    if (!off || !isOff(off)) wrong.push(`before a name is typed, "${fill(W().CH172[1], { concept: 'dog' })}" (CH172), disabled`);
    const cancel = buttonNamed(form, W().CH27);
    if (!cancel || isOff(cancel)) wrong.push(`"${W().CH27}" usable before a name is typed`);
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat');
    const on = addButton(addFormOf(p.env.tree), 'coat');
    if (!on || isOff(on)) wrong.push(`with a name, "${fill(W().CH172[0], { property: 'coat', concept: 'dog' })}", usable`);
    await choose(p, typeRadios(addFormOf(p.env.tree))[W().X117[4]], 'list (array)');
    const items = itemRadios(addFormOf(p.env.tree));
    if (!items || show(Object.keys(items)) !== show(W().X117) || checkedOf(items) !== W().X117[0]) wrong.push(`with a list chosen, "${W().CH169}": the seven, text chosen; got ${show(items && { keys: Object.keys(items), on: checkedOf(items) })}`);
    await choose(p, typeRadios(addFormOf(p.env.tree))[W().X117[0]], 'text (string)');
    if (itemRadios(addFormOf(p.env.tree))) wrong.push(`"${W().CH169}" goes when the list is no longer chosen`);
    assert(wrong.length === 0, `PP6 (story AC2; ${ADR} Decision 7; guide decision 28): ${wrong.join('; ')}`);
  });
  await withPage({ at: conceptPath('tk-bird', 'properties') }, async (p) => {
    p.concept = 'bird';
    const form = await openAdd(p, 'PP6 (bird)');
    assert(!placeRadios(form) && typeRadios(form), `PP6: bird has no group property, so the form does not ask "${W().CH171[0]}" (${ADR} Decision 7, row 6)`);
  });
});

test('PP7: Cancel closes the form at once, sends nothing, and focus returns to "Add a property"', async () => {
  await withPage({}, async (p) => {
    await openAdd(p, 'PP7');
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat');
    await press(p, buttonNamed(addFormOf(p.env.tree), W().CH27), `"${W().CH27}"`);
    const wrong = [];
    if (addFormOf(p.env.tree)) wrong.push('the form is gone');
    if (calls(p, 'add').length) wrong.push('nothing is sent');
    if (!addControl(p.env.tree)) wrong.push(`"${W().CH7}" is back`);
    if (!focusedOn(p, isNamed(W().CH7))) wrong.push(`focus on "${W().CH7}"; got ${show(lastFocus(p) && nameOf(lastFocus(p)))}`);
    assert(wrong.length === 0, `PP7 (story AC2; design decision 4): ${wrong.join('; ')}`);
  });
});

test('PP8: adding reads CH173 with every control disabled, and sends one JSON POST of what the form holds', async () => {
  const h = hold();
  await withPage({ answers: { add: h } }, async (p) => {
    const wrong = [];
    await openAdd(p, 'PP8');
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat');
    await choose(p, typeRadios(addFormOf(p.env.tree))[W().X117[4]], 'list (array)');
    await choose(p, itemRadios(addFormOf(p.env.tree))[W().X117[2]], 'whole number (integer)');
    await choose(p, reqRadios(addFormOf(p.env.tree))[W().X118[0]], 'Yes');
    await type(p, descInput(addFormOf(p.env.tree)), 'Its fur.');
    await choose(p, placeRadios(addFormOf(p.env.tree))[fill(W().CH171[2], { group: 'owner' })], 'Under owner');
    await submitAdd(p, 'coat', 'PP8');
    const form = addFormOf(p.env.tree);
    const busy = form && buttonsIn(form).find((b) => flat(vtext(b)) === said(W().CH173, { property: 'coat', concept: 'dog' }));
    if (!busy || !isOff(busy)) wrong.push(`while it goes, the button reads "${said(W().CH173, { property: 'coat', concept: 'dog' })}" (CH173), disabled`);
    const live = form ? visibleAll(form, (x) => ['input', 'textarea', 'button'].includes(x.type)).filter((x) => !isOff(x)) : [];
    if (live.length) wrong.push(`every control of the form is disabled; still usable: ${show(live.map((x) => x.type + ' ' + (nameOf(x) || x.props.value || '')))}`);
    const a = calls(p, 'add');
    const want = { concept: 'tk-dog', name: 'coat', type: 'array', required: true, description: 'Its fur.', parent: 'tk-dog-p-owner', schema: { items: { type: 'integer' } } };
    const canon = (o) => show(Object.keys(o || {}).sort().reduce((x, k) => { x[k] = o[k]; return x; }, {}));
    if (a.length !== 1 || a[0].method !== 'POST' || !/application\/json/.test(String(a[0].type)) || canon(a[0].body) !== canon(want)) wrong.push(`one JSON POST of ${canon(want)}; got ${show(a.map((c) => [c.method, c.type, c.body]))}`);
    h.release(null);
    await calm(p);
    assert(wrong.length === 0, `PP8 (story AC2; ${ADR} Decision 7, "What is sent"): ${wrong.join('; ')}`);
  });
  await withPage({}, async (p) => {
    await openAdd(p, 'PP8 (plain)');
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat');
    await type(p, descInput(addFormOf(p.env.tree)), '   ');
    await submitAdd(p, 'coat', 'PP8 (plain)');
    const a = calls(p, 'add');
    assert(a.length === 1 && show(Object.keys(a[0].body).sort()) === show(['concept', 'name', 'required', 'type']) && a[0].body.type === 'string' && a[0].body.required === false,
      `PP8: the form as it opens sends { concept, name, type: string, required: false }, a blank description left out; got ${show(a.map((c) => c.body))}`);
  });
});

test('PP9: added closes the form, reads both again, lists the row, focuses "Add a property", and toasts CH174; already-exists toasts CH175 with Close alone', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openAdd(p, 'PP9');
    const props0 = reads(p, 'properties').length;
    const facts0 = reads(p, 'facts').length;
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat');
    await submitAdd(p, 'coat', 'PP9');
    if (addFormOf(p.env.tree)) wrong.push('the form closes');
    if (reads(p, 'properties').length !== props0 + 1 || reads(p, 'facts').length !== facts0 + 1) wrong.push(`list-properties and describe-concept read again, once each; got ${reads(p, 'properties').length - props0} and ${reads(p, 'facts').length - facts0}`);
    if (reads(p, 'author').length !== 1) wrong.push(`describe-properties is read once only; got ${reads(p, 'author').length}`);
    if (!rowNamed(p.env.tree, 'coat')) wrong.push('the table lists coat');
    if (!focusedOn(p, isNamed(W().CH7))) wrong.push(`focus on "${W().CH7}"`);
    const t = toastCheck(p, { sentence: said(W().CH174, { property: 'coat', concept: 'dog' }), change: 'tk-change-1', close: 'coat', tick: true, wrong, what: 'added' });
    if (t && !bolds(t).includes('Saved.')) wrong.push('"Saved." in bold');
    assert(wrong.length === 0, `PP9 (added; story AC2; ${ADR} Decisions 7 and 11): ${wrong.join('; ')}`);
  });
  await withPage({}, async (p) => {
    const wrong = [];
    await openAdd(p, 'PP9 (already-exists)');
    await type(p, nameInput(addFormOf(p.env.tree)), 'breed');
    await submitAdd(p, 'breed', 'PP9 (already-exists)');
    if (addFormOf(p.env.tree)) wrong.push('the form closes');
    if (!focusedOn(p, isNamed(W().CH7))) wrong.push(`focus on "${W().CH7}"`);
    toastCheck(p, { sentence: said(W().CH175, { concept: 'dog', property: 'breed' }), change: null, close: 'breed', tick: false, wrong, what: 'already-exists' });
    assert(wrong.length === 0, `PP9 (already-exists; story AC2; ${ADR} Decision 11): ${wrong.join('; ')}`);
  });
});

// ── PP10 to PP13: change a property ──────────────────────────────────────────────────────────────────────────────

test('PP10: "Change breed" opens a card in a row of its own under breed\'s, spanning every column: CH176, CH177, the values the graph holds, focus on the chosen radio', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    const card = await openChange(p, 'breed', 'PP10');
    const tree = p.env.tree;
    const tr = cardRowOf(tree, card);
    const breed = rowNamed(tree, 'breed');
    if (!tr || rowAfter(tree, breed.node) !== tr) wrong.push('the card stands in a tr.explorer-row-card right after breed\'s row');
    const td = tr && (tr.children || []).filter((c) => c && typeof c === 'object' && c.type === 'td');
    if (!td || td.length !== 1 || Number(td[0].props.colSpan) !== headerCells(tree).length) wrong.push(`its one cell spans every column, Preview included (${headerCells(tree).length}); got ${show(td && td.map((c) => c.props.colSpan))}`);
    const title = visibleAll(card, (x) => /^h[1-6]$/.test(x.type))[0];
    if (!title || title.type !== 'h4') wrong.push(`the title "${said(W().CH176, { property: 'breed' })}" is an h4; got ${title && title.type}`);
    if (!hasClass(card, 'explorer-change-form') || !hasClass(card, 'explorer-row-card-box')) wrong.push(`the card is .explorer-change-form.explorer-row-card-box [S15: ChangeForm's className]; got ${show(card.props.className)}`);
    if (!visibleAll(card, (x) => flat(vtext(x)) === said(W().CH177, { concept: 'dog', property: 'breed' })).length) wrong.push('CH177 under the title');
    const types = typeRadios(card);
    if (!types || checkedOf(types) !== W().X117[0]) wrong.push(`"${W().CH168}" with text chosen, as the graph holds it; got ${show(checkedOf(types))}`);
    if (itemRadios(card)) wrong.push(`no "${W().CH169}" for text`);
    if (checkedOf(reqRadios(card)) !== W().X118[1]) wrong.push('Required: No, as the graph holds it');
    const desc = descInput(card);
    if (!desc || desc.props.value !== 'The breed of the dog, as an element of dog breed.') wrong.push(`Description as the graph holds it; got ${show(desc && desc.props.value)}`);
    if (nameInput(card) || visibleAll(card, (x) => x.type === 'input' && x.props.value === 'breed').length) wrong.push('no Name input: no operation renames a property');
    if (!focusedOn(p, (f) => f.type === 'input' && f.props.type === 'radio' && f.props.checked === true && types && f.props.value === types[W().X117[0]].props.value)) wrong.push('focus on the chosen radio button of what it holds');
    for (const b of changeControls(tree, 'breed')) if (!(b.props['aria-expanded'] === true || b.props['aria-expanded'] === 'true') || !hasClass(b, 'explorer-control-open')) wrong.push('the control is open: aria-expanded and .explorer-control-open');
    if (!buttonNamed(card, fill(W().CH26[2], { name: 'breed' })) || !buttonNamed(card, W().CH27)) wrong.push(`"${fill(W().CH26[2], { name: 'breed' })}" (CH26) and "${W().CH27}"`);
    await type(p, descInput(changeCardOf(p.env.tree, 'breed')), 'Which breed.');
    const sort = heading(p.env.tree, W().X116[0]);
    if (sort && sort.button) await press(p, sort.button, 'the Field name sort');
    const card2 = changeCardOf(p.env.tree, 'breed');
    const breed2 = rowNamed(p.env.tree, 'breed');
    if (!card2 || rowAfter(p.env.tree, breed2.node) !== cardRowOf(p.env.tree, card2)) wrong.push('after a sort, the card still stands right under breed\'s row');
    if (!card2 || descInput(card2).props.value !== 'Which breed.') wrong.push('and what was typed stays');
    assert(wrong.length === 0, `PP10 (story AC3; ${ADR} Decisions 6 and 8; guide decision 26): ${wrong.join('; ')}`);
  });
  await withPage({}, async (p) => {
    const card = await openChange(p, 'toys', 'PP10 (toys)');
    assert(checkedOf(typeRadios(card)) === W().X117[4] && checkedOf(itemRadios(card)) === W().X117[0], `PP10: toys opens with list chosen and "${W().CH169}" at text; got ${show([checkedOf(typeRadios(card)), checkedOf(itemRadios(card))])}`);
  });
});

test('PP11: saving asks nothing and sends only what changed; updated closes the card, reads again, focuses the control and toasts CH180; unchanged toasts CH181', async () => {
  const h = hold();
  await withPage({ answers: { update: h } }, async (p) => {
    const wrong = [];
    await openChange(p, 'breed', 'PP11');
    const props0 = reads(p, 'properties').length;
    const facts0 = reads(p, 'facts').length;
    await choose(p, reqRadios(changeCardOf(p.env.tree, 'breed'))[W().X118[0]], 'Yes');
    await save(p, 'breed', 'PP11');
    const card = changeCardOf(p.env.tree, 'breed');
    const busy = card && buttonsIn(card).find((b) => flat(vtext(b)) === fill(W().CH32[0], { name: 'breed' }));
    if (!busy || !isOff(busy)) wrong.push(`while it goes, "${fill(W().CH32[0], { name: 'breed' })}" (CH32), disabled`);
    const u = calls(p, 'update');
    if (u.length !== 1 || show(u[0].body) !== show({ property: 'tk-dog-p-breed', required: true })) wrong.push(`one POST, asking nothing first, of { property, required: true } alone; got ${show(u.map((c) => c.body))}`);
    h.release(null);
    await calm(p);
    if (changeCardOf(p.env.tree, 'breed')) wrong.push('the card closes');
    if (reads(p, 'properties').length !== props0 + 1 || reads(p, 'facts').length !== facts0 + 1) wrong.push('both reads run again, once each');
    if (!focusedOn(p, isNamed(changeName('breed')))) wrong.push(`focus back on "${changeName('breed')}"`);
    toastCheck(p, { sentence: said(W().CH180, { property: 'breed', concept: 'dog' }), change: 'tk-change-1', close: 'breed', tick: true, wrong, what: 'updated' });
    assert(wrong.length === 0, `PP11 (story AC3; owner decision 3 of the story; ${ADR} Decision 8): ${wrong.join('; ')}`);
  });
  const canon = (o) => show(Object.keys(o || {}).sort().reduce((x, k) => { x[k] = o[k]; return x; }, {}));
  for (const [what, property, act, want] of [
    ['a list of whole numbers', 'breed', async (p) => { await choose(p, typeRadios(changeCardOf(p.env.tree, 'breed'))[W().X117[4]], 'list'); await choose(p, itemRadios(changeCardOf(p.env.tree, 'breed'))[W().X117[2]], 'integer'); }, { property: 'tk-dog-p-breed', type: 'array', schema: { items: { type: 'integer' } } }],
    ['toys stops being a list', 'toys', async (p) => { await choose(p, typeRadios(changeCardOf(p.env.tree, 'toys'))[W().X117[0]], 'text'); }, { property: 'tk-dog-p-toys', type: 'string', schema: { items: null } }],
    ['the description emptied', 'breed', async (p) => { await type(p, descInput(changeCardOf(p.env.tree, 'breed')), ''); }, { property: 'tk-dog-p-breed', description: '' }],
  ]) {
    await withPage({}, async (p) => {
      await openChange(p, property, `PP11 (${what})`);
      await act(p);
      await save(p, property, `PP11 (${what})`);
      const u = calls(p, 'update');
      assert(u.length === 1 && canon(u[0].body) === canon(want), `PP11 (${what}): one POST of ${canon(want)}; got ${show(u.map((c) => c.body))}`);
    });
  }
  const unchanged = (call) => ok({ outcome: 'unchanged', property: { property: call.body.property }, changed: [], caughtUp: CAUGHT0, filledIn: [], elements: REPORT0, letterOutOfDate: false, cacheOutOfDate: false, propertiesSet: null, change: null });
  await withPage({ answers: { update: unchanged } }, async (p) => {
    const wrong = [];
    await openChange(p, 'breed', 'PP11 (unchanged)');
    await choose(p, reqRadios(changeCardOf(p.env.tree, 'breed'))[W().X118[0]], 'Yes');
    await save(p, 'breed', 'PP11 (unchanged)');
    if (changeCardOf(p.env.tree, 'breed')) wrong.push('the card closes');
    toastCheck(p, { sentence: said(W().CH181, { property: 'breed', concept: 'dog' }), change: null, close: 'breed', tick: false, wrong, what: 'unchanged' });
    assert(wrong.length === 0, `PP11 (unchanged; ${ADR} Decision 11): ${wrong.join('; ')}`);
  });
});

test('PP12: Save with nothing changed sends nothing: the card closes, focus goes back to the control, and the toast reads CH181', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openChange(p, 'breed', 'PP12');
    await save(p, 'breed', 'PP12');
    if (calls(p, 'update').length) wrong.push(`nothing is sent (owner decision 2); got ${show(calls(p, 'update').map((c) => c.body))}`);
    if (changeCardOf(p.env.tree, 'breed')) wrong.push('the card closes');
    if (!focusedOn(p, isNamed(changeName('breed')))) wrong.push(`focus back on "${changeName('breed')}"`);
    toastCheck(p, { sentence: said(W().CH181, { property: 'breed', concept: 'dog' }), change: null, close: 'breed', tick: false, wrong, what: 'nothing changed' });
    assert(wrong.length === 0, `PP12 (${ADR} Decision 8, "Nothing differs"; owner decision 2): ${wrong.join('; ')}`);
  });
});

test('PP13: what it holds cannot change for a group with properties under it (CH178) or a marked field (CH179); Required and Description stay open', async () => {
  for (const [property, line, edit] of [
    ['owner', () => fill(W().CH178[0], { n: 2, property: 'owner' }), null],
    ['owner', () => fill(W().CH178one, { property: 'owner' }), (G) => { const c = G.concepts.get('tk-dog'); c.props = c.props.filter((x) => x.name !== 'email'); }],
    ['name', () => said(W().CH179, { property: 'name', concept: 'dog' }), null],
  ]) {
    const G = makeGraph();
    if (edit) edit(G);
    await withPage({ graph: G }, async (p) => {
      const wrong = [];
      const card = await openChange(p, property, `PP13 (${property})`);
      if (typeRadios(card)) wrong.push(`no radio buttons for "${W().CH168}"`);
      const s = strings(card);
      const want = property === 'owner' ? `${W().X117[5]}` : `${W().X117[0]}`;
      if (!s.includes(W().CH168) || !flat(vtext(card)).includes(want)) wrong.push(`"${W().CH168}" over the type as plain text, "${want}"`);
      const note = visibleAll(card, (x) => hasClass(x, 'explorer-field-note') && flat(vtext(x)) === line())[0];
      if (!note) wrong.push(`the line ${show(line())} in .explorer-field-note under it`);
      if (!reqRadios(card) || !descInput(card)) wrong.push('Required and Description stay open');
      if (property === 'owner' && !focusedOn(p, (f) => f.type === 'input' && f.props.type === 'radio' && f.props.checked === true)) wrong.push('focus on the chosen radio of the first group drawn, Required');
      assert(wrong.length === 0, `PP13 (${property}${edit ? ', one under it' : ''}; story AC3; ${ADR} Decisions 5 and 8): ${wrong.join('; ')}`);
    });
  }
});

// ── PP14 to PP17: delete a property ──────────────────────────────────────────────────────────────────────────────

test('PP14: "Delete owner…" sends the dry run and opens the confirm card under owner\'s row: CH55 focused, bars while it is out, then CH56, CH182, CH183, CH58, CH59 and CH60', async () => {
  const h = hold();
  await withPage({ answers: { dry: h } }, async (p) => {
    const wrong = [];
    const card = await openDelete(p, 'owner', 'PP14');
    const d = calls(p, 'dry');
    if (d.length !== 1 || d[0].method !== 'POST' || !/application\/json/.test(String(d[0].type)) || show(d[0].body) !== show({ property: 'tk-dog-p-owner', dryRun: true })) wrong.push(`one JSON POST of { property, dryRun: true }; got ${show(d.map((c) => [c.method, c.body]))}`);
    const title = titleIn(card, said(W().CH55, { name: 'owner' }));
    if (!title || title.type !== 'h4' || title.props.tabIndex !== -1) wrong.push('the title CH55 is an h4 with tabIndex -1');
    if (!focusedOn(p, (f) => /^h[1-6]$/.test(f.type) && flat(vtext(f)) === said(W().CH55, { name: 'owner' }))) wrong.push('focus on the title');
    if (!hiddenBars(card).length || visibleAll(card, (x) => x.type === 'li').length || buttonNamed(card, fill(W().CH59, { name: 'owner' }))) wrong.push('while the dry run is out: the title over still bars, no list and no delete button');
    if (!hasClass(card, 'explorer-change-form') || !hasClass(card, 'explorer-row-card-box') || !hasClass(card, 'explorer-row-confirm')) wrong.push(`the card is section.explorer-change-form.explorer-row-card-box.explorer-row-confirm; got ${show(card.props.className)}`);
    const tr = cardRowOf(p.env.tree, card);
    if (!tr || rowAfter(p.env.tree, rowNamed(p.env.tree, 'owner').node) !== tr) wrong.push('the card stands in the row after owner\'s');
    for (const b of deleteControls(p.env.tree, 'owner')) if (!(b.props['aria-expanded'] === true || b.props['aria-expanded'] === 'true') || !hasClass(b, 'explorer-control-open')) wrong.push('"Delete owner…" is open while its card is');
    h.release(null);
    await calm(p);
    const c2 = confirmCardOf(p.env.tree, 'owner');
    const s = c2 ? strings(c2).join(' ') : '';
    const list = c2 && visibleAll(c2, (x) => hasClass(x, 'explorer-confirm-list'))[0];
    const rows = list ? rowsOf(list) : [];
    const wantRows = [said(W().CH182, { name: 'phone', parent: 'owner' }), said(W().CH182, { name: 'email', parent: 'owner' })];
    if (show(rows) !== show(wantRows)) wrong.push(`the list .explorer-confirm-list: ${show(wantRows)}; got ${show(rows)}`);
    const bits = [said(W().CH55, { name: 'owner' }), said(W().CH56, { name: 'owner' }), wantRows[0], said(W().CH183[0], { n: 3, concept: 'dog', property: 'owner' }), W().CH58, fill(W().CH59, { name: 'owner' }), fill(W().CH60, { name: 'owner' })];
    // Each piece is searched for after the one before it, so CH59 "Delete owner" is not found inside the title CH55
    // "Delete owner?" (corrected during implementation). A piece out of order is then not found at all: -1.
    let from = 0;
    const at = bits.map((b) => { const i = squash(s).indexOf(squash(b), from); if (i >= 0) from = i + 1; return i; });
    if (at.some((x) => x < 0)) wrong.push(`top to bottom: ${show(bits)}; got ${show(s)}`);
    const del = c2 && buttonNamed(c2, fill(W().CH59, { name: 'owner' }));
    const keep = c2 && buttonNamed(c2, fill(W().CH60, { name: 'owner' }));
    if (!del || del.props['data-ds'] !== 'Button' || !keep || keep.props['data-ds'] === 'Button') wrong.push('CH59 the design system\'s Button, CH60 a text control');
    if (c2 && alertOf(c2)) wrong.push('no red: no alert on the card');
    assert(wrong.length === 0, `PP14 (story AC6; ${ADR} Decision 9): ${wrong.join('; ')}`);
  });
  await withPage({}, async (p) => {
    const card = await openDelete(p, 'breed', 'PP14 (breed)');
    const s = strings(card).join(' ');
    assert(!s.includes(said(W().CH56, { name: 'breed' })) && !visibleAll(card, (x) => x.type === 'li').length && s.includes(said(W().CH183[0], { n: 3, concept: 'dog', property: 'breed' })),
      `PP14: breed, with nothing under it, has no CH56 and no list, and CH183 after the title; got ${show(s)}`);
  });
});

test('PP15: the confirm card\'s CH183 in its forms for none, one and many; past 10 rows, CH57', async () => {
  for (const [n, want] of [[0, () => said(W().CH183[2], { concept: 'dog', property: 'breed' })], [1, () => said(W().CH183one, { concept: 'dog', property: 'breed' })], [1234, () => said(W().CH183[0], { n: '1,234', concept: 'dog', property: 'breed' })]]) {
    const G = makeGraph();
    G.hold = n;
    await withPage({ graph: G }, async (p) => {
      const card = await openDelete(p, 'breed', `PP15 (${n})`);
      assert(squash(strings(card).join(' ')).includes(squash(want())), `PP15 (${n} holding): ${show(want())}; got ${show(strings(card).join(' '))}`);
    });
  }
  const many = (call) => ok({ outcome: 'would-remove', removed: [{ property: call.body.property, field: 'owner', path: ['owner'] }, ...Array.from({ length: 12 }, (_, i) => ({ property: `tk-f${i}`, field: `f${i + 1}`, path: ['owner', `f${i + 1}`] }))], removal: null, caughtUp: CAUGHT0, filledIn: [], elements: report({ hold: 0 }), letterOutOfDate: false, cacheOutOfDate: false, propertiesSet: null, change: null });
  await withPage({ answers: { dry: many } }, async (p) => {
    const card = await openDelete(p, 'owner', 'PP15 (12 under)');
    const s = strings(card).join(' ');
    const listed = Array.from({ length: 12 }, (_, i) => said(W().CH182, { name: `f${i + 1}`, parent: 'owner' })).map((r) => s.includes(r));
    assert(listed.slice(0, 10).every(Boolean) && !listed[10] && !listed[11] && s.includes(fill(W().CH57, { n: 2 })), `PP15: the first ten under owner, then "${fill(W().CH57, { n: 2 })}" (CH57); got ${show(s)}`);
  });
});

test('PP16: Keep, Esc and the control again close the card, send nothing more, and focus returns to the control', async () => {
  for (const how of ['keep', 'esc', 'again']) {
    await withPage({}, async (p) => {
      const wrong = [];
      const card = await openDelete(p, 'owner', `PP16 (${how})`);
      if (how === 'keep') await press(p, buttonNamed(card, fill(W().CH60, { name: 'owner' })), `"${fill(W().CH60, { name: 'owner' })}"`);
      else if (how === 'esc') await key(p, titleIn(card, said(W().CH55, { name: 'owner' })), 'Escape', 'the card\'s title');
      else await press(p, shownCopy(p, deleteControls(p.env.tree, 'owner')), `"${deleteName('owner')}" again`);
      if (confirmCardOf(p.env.tree, 'owner')) wrong.push('the card closes');
      if (calls(p, 'dry').length !== 1 || calls(p, 'remove').length) wrong.push(`nothing more is sent; got ${calls(p, 'dry').length} dry runs and ${calls(p, 'remove').length} deletes`);
      if (!focusedOn(p, isNamed(deleteName('owner')))) wrong.push(`focus on "${deleteName('owner')}"`);
      assert(wrong.length === 0, `PP16 (${how}; story AC6): ${wrong.join('; ')}`);
    });
  }
});

test('PP17: deleting disables the card and reads CH184; removed closes it, reads again, focuses the card\'s head and toasts CH185; already-gone toasts CH186', async () => {
  const h = hold();
  await withPage({ answers: { remove: h } }, async (p) => {
    const wrong = [];
    await openDelete(p, 'owner', 'PP17');
    const props0 = reads(p, 'properties').length;
    const facts0 = reads(p, 'facts').length;
    await confirmDelete(p, 'owner', 'PP17');
    const card = confirmCardOf(p.env.tree, 'owner');
    const busy = card && buttonsIn(card).find((b) => flat(vtext(b)) === said(W().CH184, { property: 'owner' }));
    const keep = card && buttonNamed(card, fill(W().CH60, { name: 'owner' }));
    if (!busy || !isOff(busy) || !keep || !isOff(keep)) wrong.push(`while it goes, "${said(W().CH184, { property: 'owner' })}" (CH184) and CH60, both disabled`);
    const r = calls(p, 'remove');
    if (r.length !== 1 || show(r[0].body) !== show({ property: 'tk-dog-p-owner' })) wrong.push(`one POST of { property }; got ${show(r.map((c) => c.body))}`);
    h.release(null);
    await calm(p);
    if (confirmCardOf(p.env.tree, 'owner')) wrong.push('the card closes');
    if (['owner', 'phone', 'email'].some((n) => rowNamed(p.env.tree, n))) wrong.push('owner, phone and email are gone from the table');
    if (reads(p, 'properties').length !== props0 + 1 || reads(p, 'facts').length !== facts0 + 1) wrong.push('both reads run again, once each');
    if (!focusedOn(p, (f) => hasClass(f, 'explorer-change-head') && f.props.tabIndex === -1)) wrong.push(`focus on the card's head, .explorer-change-head with tabIndex -1; got ${show(lastFocus(p) && lastFocus(p).props.className)}`);
    toastCheck(p, { sentence: said(W().CH185, { property: 'owner', concept: 'dog' }), change: 'tk-change-1', close: 'owner', tick: true, wrong, what: 'removed' });
    assert(wrong.length === 0, `PP17 (removed; story AC6; ${ADR} Decision 9): ${wrong.join('; ')}`);
  });
  const goneAnswer = () => ok({ outcome: 'already-gone', removed: [], removal: { id: 'tk-change-0' }, caughtUp: CAUGHT0, filledIn: [], elements: null, letterOutOfDate: false, cacheOutOfDate: false, propertiesSet: null, change: null });
  for (const from of ['dry', 'remove']) {
    await withPage({ answers: { [from]: goneAnswer } }, async (p) => {
      const wrong = [];
      await press(p, shownCopy(p, deleteControls(p.env.tree, 'owner')), `"${deleteName('owner')}"`);
      if (from === 'remove') await confirmDelete(p, 'owner', 'PP17 (gone)');
      if (confirmCardOf(p.env.tree, 'owner')) wrong.push('the card closes');
      if (!focusedOn(p, (f) => hasClass(f, 'explorer-change-head'))) wrong.push('focus on the card\'s head');
      toastCheck(p, { sentence: said(W().CH186, { property: 'owner', concept: 'dog' }), change: null, close: 'owner', tick: false, wrong, what: `already-gone from the ${from === 'dry' ? 'dry run' : 'delete'}` });
      assert(wrong.length === 0, `PP17 (already-gone, ${from}; ${ADR} Decision 9): ${wrong.join('; ')}`);
    });
  }
});

// ── PP18 and PP19: what a change did to the elements ─────────────────────────────────────────────────────────────

test('PP18: after added, updated and removed, CH187 follows the sentence in its paragraph, in its form for n, one and "at least", then CH188 to the Elements tab with Fails, before "See the change"; nothing with 0', async () => {
  const acts = {
    added: { sentence: () => said(W().CH174, { property: 'coat', concept: 'dog' }), go: async (p) => { await openAdd(p, 'PP18'); await type(p, nameInput(addFormOf(p.env.tree)), 'coat'); await submitAdd(p, 'coat', 'PP18'); } },
    updated: { sentence: () => said(W().CH180, { property: 'breed', concept: 'dog' }), go: async (p) => { await openChange(p, 'breed', 'PP18'); await choose(p, reqRadios(changeCardOf(p.env.tree, 'breed'))[W().X118[0]], 'Yes'); await save(p, 'breed', 'PP18'); } },
    removed: { sentence: () => said(W().CH185, { property: 'owner', concept: 'dog' }), go: async (p) => { await openDelete(p, 'owner', 'PP18'); await confirmDelete(p, 'owner', 'PP18'); } },
  };
  for (const [outcome, stopped, beyond, form] of [['updated', 3, false, 0], ['updated', 1, false, 1], ['updated', 5, true, 2], ['added', 2, false, 0], ['removed', 2, false, 0], ['updated', 0, false, null]]) {
    const G = makeGraph();
    G.report = report({ stopped, beyond });
    await withPage({ graph: G }, async (p) => {
      const wrong = [];
      await acts[outcome].go(p);
      const t = toastOf(p.env.tree);
      const more = form === null ? null : said(W().CH187[form], { n: stopped, concept: 'dog' });
      const want = more ? `${acts[outcome].sentence()} ${more}` : acts[outcome].sentence();
      if (!t || toastWords(t) !== want) wrong.push(`the toast's paragraph reads ${show(want)}; got ${show(toastWords(t))}`);
      const link = t && linkNamed(t, said(W().CH188, { concept: 'dog' }));
      if (form === null) { if (link) wrong.push('no CH188 with a count of 0'); } else if (!link) wrong.push(`the link "${said(W().CH188, { concept: 'dog' })}" (CH188)`);
      else {
        const u = new URL(String(link.props.href), `https://${HOST}`);
        if (u.pathname !== conceptPath('tk-dog', 'elements') || u.searchParams.get('choice') !== 'fails') wrong.push(`CH188 opens dog's Elements tab with choice=fails; got ${link.props.href}`);
        const see = linkNamed(t, W().CH34);
        if (!see || order(p.env.tree, link) > order(p.env.tree, see)) wrong.push(`CH188 before "${W().CH34}"`);
      }
      assert(wrong.length === 0, `PP18 (${outcome}, ${stopped}${beyond ? ', beyond' : ''}; story AC4; ${ADR} Decision 11; guide decision 29): ${wrong.join('; ')}`);
    });
  }
});

test('PP19: X119 stands while the JSON Schema names fields with no node, and goes after the first change, those fields then rows', async () => {
  const G = makeGraph();
  G.concepts.get('tk-dog').withNoNode = ['size', 'coat'];
  await withPage({ graph: G }, async (p) => {
    const wrong = [];
    const note = said(W().X119, { concept: 'dog', n: 2, names: 'size, coat' });
    if (!flat(vtext(tableCard(p.env.tree))).includes(note)) wrong.push(`before: the note ${show(note)}`);
    await openChange(p, 'breed', 'PP19');
    await choose(p, reqRadios(changeCardOf(p.env.tree, 'breed'))[W().X118[0]], 'Yes');
    await save(p, 'breed', 'PP19');
    if (flat(vtext(tableCard(p.env.tree))).includes(note)) wrong.push('after the first change, the note goes');
    if (!rowNamed(p.env.tree, 'size') || !rowNamed(p.env.tree, 'coat')) wrong.push('size and coat are rows');
    assert(wrong.length === 0, `PP19 (story AC4; ${ADR} Decision 11, X119): ${wrong.join('; ')}`);
  });
});

// ── PP20 to PP22: refused ────────────────────────────────────────────────────────────────────────────────────────

test('PP20: bad-name and name-in-use stand under Name, bad-description under Description, each with the edge, aria-invalid, aria-describedby problem first, and focus; no panel; everything typed stays', async () => {
  const placeWords = words('CH194', 'Fill slots');
  for (const [code, input, typed, under, line] of [
    ['bad-name', 'name', 'coat', false, () => plain(W().CH193)],
    ['name-in-use', 'name', 'breed', false, () => said(W().CH194, { concept: 'dog', property: 'breed', place: placeWords[0] })],
    ['name-in-use', 'name', 'phone', true, () => said(W().CH194, { concept: 'dog', property: 'phone', place: fill(placeWords[1], { group: 'owner' }) })],
    ['bad-description', 'description', 'coat', false, () => plain(W().CH109)],
  ]) {
    await withPage({ answers: { add: refused(code === 'bad-name' ? 400 : 409, code, { input }) } }, async (p) => {
      const wrong = [];
      await openAdd(p, `PP20 (${code})`);
      await type(p, nameInput(addFormOf(p.env.tree)), typed);
      await choose(p, typeRadios(addFormOf(p.env.tree))[W().X117[2]], 'integer');
      await type(p, descInput(addFormOf(p.env.tree)), 'Its size.');
      if (under) await choose(p, placeRadios(addFormOf(p.env.tree))[fill(W().CH171[2], { group: 'owner' })], 'Under owner');
      await submitAdd(p, typed, `PP20 (${code})`);
      const form = addFormOf(p.env.tree);
      assert(form, `PP20 (${code}): the form stays open`);
      const field = input === 'name' ? nameInput(form) : descInput(form);
      const problem = visibleAll(form, (x) => hasClass(x, 'explorer-problem') && flat(vtext(x)) === line())[0];
      if (!problem || !visibleAll(form, (x) => hasClass(x, 'explorer-problems') && contains(x, problem)).length) wrong.push(`under ${input}, .explorer-problems .explorer-problem reading ${show(line())}`);
      if (!field || !hasClass(field, 'explorer-input-invalid') || !(field.props['aria-invalid'] === true || field.props['aria-invalid'] === 'true')) wrong.push(`${input} takes explorer-input-invalid and aria-invalid`);
      const ids = String((field && field.props['aria-describedby']) || '').split(/\s+/).filter(Boolean);
      const first = ids[0] ? visibleAll(form, (x) => x.props.id === ids[0])[0] : null;
      if (!first || !problem || !(first === problem || contains(first, problem))) wrong.push(`${input}'s aria-describedby names the problem line first; got ${show(ids)}`);
      if (!focusedOn(p, (f) => field && f.type === field.type && f.props.id === field.props.id)) wrong.push(`focus on ${input}`);
      if (alertOf(form)) wrong.push('no failure panel');
      if (nameInput(form).props.value !== typed || descInput(form).props.value !== 'Its size.') wrong.push('everything typed stays');
      assert(wrong.length === 0, `PP20 (${code}; story AC7; ${ADR} Decision 10; [S15: answerOf's input]): ${wrong.join('; ')}`);
    });
  }
  await withPage({ answers: { update: refused(409, 'bad-description', { input: 'description' }) } }, async (p) => {
    await openChange(p, 'breed', 'PP20 (change)');
    await type(p, descInput(changeCardOf(p.env.tree, 'breed')), 'Which breed.');
    await save(p, 'breed', 'PP20 (change)');
    const card = changeCardOf(p.env.tree, 'breed');
    const d = card && descInput(card);
    assert(card && d && hasClass(d, 'explorer-input-invalid') && visibleAll(card, (x) => hasClass(x, 'explorer-problem') && flat(vtext(x)) === plain(W().CH109)).length && !alertOf(card) && d.props.value === 'Which breed.',
      `PP20: bad-description on a change stands under the card's Description, CH109, no panel, the text kept; got ${show(card && strings(card))}`);
  });
  await withPage({ answers: { add: [refused(400, 'bad-name', { input: 'name' }), null] } }, async (p) => {
    await openAdd(p, 'PP20 (next send)');
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat');
    await submitAdd(p, 'coat', 'PP20 (next send)');
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat2');
    await submitAdd(p, 'coat2', 'PP20 (next send)');
    assert(!addFormOf(p.env.tree) && rowNamed(p.env.tree, 'coat2') && calls(p, 'add').length === 2, 'PP20: the next send clears the line and adds');
  });
});

test('PP21: a refusal\'s panel at the top of the form or card, titled by place: has-properties CH191, marked-field CH192, not-own-node CH51 (or CH54), protected-concept CH47, CH52 with Try again, any other CH43 with CH54 and CH53', async () => {
  const node = { tapestryKey: 'tk-dog-p-microchip', name: 'microchip', author: OTHER };
  const cases = [
    ['has-properties', refused(409, 'has-properties'), () => said(W().CH190, { property: 'breed' }), () => said(W().CH191, { property: 'breed' }), false, 'owner'],
    ['marked-field, named', refused(409, 'marked-field', { node: { tapestryKey: 'tk-dog-p-name', name: 'name', author: null } }), () => said(W().CH190, { property: 'breed' }), () => said(W().CH192, { property: 'name', concept: 'dog' }), true, 'owner'],
    ['marked-field, not named', refused(409, 'marked-field'), () => said(W().CH190, { property: 'breed' }), () => said(W().CH192, { property: 'breed', concept: 'dog' }), true, 'owner'],
    ['not-own-node, named', refused(409, 'not-own-node', { node }), () => said(W().CH190, { property: 'breed' }), () => fill(W().CH51, { name: 'microchip', 'public key': cut8(OTHER) }), true, 'owner'],
    ['not-own-node, not named', refused(409, 'not-own-node'), () => said(W().CH190, { property: 'breed' }), () => W().CH54, true, 'owner'],
    ['protected-concept', refused(403, 'protected-concept', { concepts: ['tk-dog'] }), () => said(W().CH190, { property: 'breed' }), () => said(W().CH47, { concept: 'dog' }), false, 'admin'],
    ['another code', refused(409, 'schema-too-large'), () => W().CH43, () => W().CH54, false, 'owner'],
  ];
  for (const [what, answer, title, sentence, reread, role] of cases) {
    await withPage({ role, answers: { update: answer } }, async (p) => {
      const wrong = [];
      await openChange(p, 'breed', `PP21 (${what})`);
      await type(p, descInput(changeCardOf(p.env.tree, 'breed')), 'Which breed.');
      const props0 = reads(p, 'properties').length;
      await save(p, 'breed', `PP21 (${what})`);
      const card = changeCardOf(p.env.tree, 'breed');
      const pan = panelOf(card);
      if (!pan) wrong.push('an alert in the card');
      else {
        if (pan.title !== title()) wrong.push(`titled ${show(title())}; got ${show(pan.title)}`);
        if (!pan.words.includes(plain(sentence()))) wrong.push(`reading ${show(plain(sentence()))} [S15: ChangeFailure's sentence]; got ${show(pan.words)}`);
        const firstGroup = visibleAll(card, (x) => x.type === 'fieldset')[0];
        if (firstGroup && order(p.env.tree, pan.alert) > order(p.env.tree, firstGroup)) wrong.push('the panel stands at the top of the card, above its fields');
        if (what === 'another code') {
          const det = buttonNamed(pan.alert, W().CH53[0]);
          if (!det) wrong.push(`"${W().CH53[0]}" (CH53)`);
          else {
            await press(p, det, `"${W().CH53[0]}"`);
            const codes = monoTexts(panelOf(changeCardOf(p.env.tree, 'breed')).alert);
            if (show(codes) !== show(['schema-too-large'])) wrong.push(`it opens the code alone; got ${show(codes)}`);
          }
        }
      }
      if (reread && reads(p, 'properties').length !== props0 + 1) wrong.push('the table reads the graph again, so the row\'s controls follow it');
      if (!reread && reads(p, 'properties').length !== props0) wrong.push('no read again for a refusal that would not refuse the same press again');
      if (descInput(changeCardOf(p.env.tree, 'breed')).props.value !== 'Which breed.') wrong.push('everything typed stays');
      assert(wrong.length === 0, `PP21 (${what}; story AC7; ${ADR} Decision 10): ${wrong.join('; ')}`);
    });
  }
  for (const [what, first] of [['a 500', R500], ['no answer', THROW]]) {
    await withPage({ answers: { update: [first, null] } }, async (p) => {
      const wrong = [];
      await openChange(p, 'breed', `PP21 (${what})`);
      await choose(p, reqRadios(changeCardOf(p.env.tree, 'breed'))[W().X118[0]], 'Yes');
      await save(p, 'breed', `PP21 (${what})`);
      const pan = panelOf(changeCardOf(p.env.tree, 'breed'));
      const again = pan && buttonNamed(pan.alert, W().X33[0]);
      if (!pan || pan.title !== said(W().CH190, { property: 'breed' }) || !pan.words.includes(W().CH52) || !again) wrong.push(`CH190's title, CH52 and "${W().X33[0]}"; got ${show(pan)}`);
      else {
        await press(p, again, `"${W().X33[0]}"`);
        const u = calls(p, 'update');
        if (u.length !== 2 || show(u[1].body) !== show(u[0].body)) wrong.push(`"${W().X33[0]}" sends the same call again; got ${show(u.map((c) => c.body))}`);
        if (!toastOf(p.env.tree)) wrong.push('and it lands');
      }
      assert(wrong.length === 0, `PP21 (${what}; ${ADR} Decision 10): ${wrong.join('; ')}`);
    });
  }
  await withPage({ role: 'admin', answers: { add: refused(403, 'protected-concept', { concepts: ['tk-dog'] }) } }, async (p) => {
    await openAdd(p, 'PP21 (add)');
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat');
    await submitAdd(p, 'coat', 'PP21 (add)');
    const pan = panelOf(addFormOf(p.env.tree));
    assert(pan && pan.title === said(W().CH189, { property: 'coat' }) && pan.words.includes(said(W().CH47, { concept: 'dog' })) && nameInput(addFormOf(p.env.tree)).props.value === 'coat',
      `PP21: the add form's panel is titled CH189 with the typed name, reads CH47, and Name keeps "coat"; got ${show(pan)}`);
  });
});

test('PP22: the confirm card\'s refusals stand in its place under CH50\'s title: marked-field from the dry run, an admin\'s held delete (owner decision 1), any other code; Esc keeps', async () => {
  const markedPhone = refused(409, 'marked-field', { node: { tapestryKey: 'tk-dog-p-owner-phone', name: 'phone', author: null } });
  await withPage({ answers: { dry: markedPhone } }, async (p) => {
    const wrong = [];
    const props0 = reads(p, 'properties').length;
    const control = shownCopy(p, deleteControls(p.env.tree, 'owner'));
    assert(control, `PP22: owner's row holds "${fill(W().CH161[0], { property: 'owner' })}", named "${deleteName('owner')}" (CH161)`);
    await press(p, control, `"${deleteName('owner')}"`);
    const pan = panelOf(tableCard(p.env.tree));
    if (!pan || pan.title !== fill(W().CH50[0], { name: 'owner' }) || !pan.words.includes(said(W().CH192, { property: 'phone', concept: 'dog' }))) wrong.push(`the card's place holds an alert titled "${fill(W().CH50[0], { name: 'owner' })}" with CH192 naming phone; got ${show(pan)}`);
    if (buttonsIn(tableCard(p.env.tree)).some((b) => nameOf(b) === fill(W().CH59, { name: 'owner' }))) wrong.push('no delete button');
    if (reads(p, 'properties').length !== props0 + 1) wrong.push('the table reads the graph again');
    if (pan) {
      await key(p, pan.alert, 'Escape', 'the panel');
      if (panelOf(tableCard(p.env.tree))) wrong.push('Esc in the panel keeps: it closes');
    }
    assert(wrong.length === 0, `PP22 (marked-field from the dry run; ${ADR} Decisions 9 and 10): ${wrong.join('; ')}`);
  });
  await withPage({ role: 'admin', answers: { remove: refused(403, 'protected-concept', { concepts: ['tk-dog'] }) } }, async (p) => {
    const wrong = [];
    const card = await openDelete(p, 'owner', 'PP22 (held)');
    if (!buttonNamed(card, fill(W().CH59, { name: 'owner' }))) wrong.push('an admin on a protected concept sees the dry run\'s card');
    await confirmDelete(p, 'owner', 'PP22 (held)');
    const pan = panelOf(tableCard(p.env.tree));
    if (!pan || pan.title !== fill(W().CH50[0], { name: 'owner' }) || !pan.words.includes(said(W().CH47, { concept: 'dog' }))) wrong.push(`the delete is held: "${fill(W().CH50[0], { name: 'owner' })}" with CH47; got ${show(pan)}`);
    if (!rowNamed(p.env.tree, 'owner')) wrong.push('owner stays');
    assert(wrong.length === 0, `PP22 (owner decision 1; ${ADR} Decisions 1 and 10): ${wrong.join('; ')}`);
  });
  await withPage({ answers: { remove: refused(409, 'schema-too-large') } }, async (p) => {
    await openDelete(p, 'owner', 'PP22 (other)');
    await confirmDelete(p, 'owner', 'PP22 (other)');
    const pan = panelOf(tableCard(p.env.tree));
    assert(pan && pan.title === fill(W().CH50[0], { name: 'owner' }) && pan.words.includes(W().CH54) && buttonNamed(pan.alert, W().CH53[0]),
      `PP22: any other code keeps CH50's title on the confirm card, with CH54 and CH53; got ${show(pan)}`);
  });
});

// Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decisions 5 and 9): a node with Atoms can't be deleted.
const CH369 = "{name} has Atoms. A node with Atoms can't be deleted yet.";
test('PP22b [node-reduction-verdict #2, AC9]: deleting a property that has Atoms, or one with such a property inside it, is refused with CH369 naming the one that has them, under CH50\'s title, from the dry run and from the delete', async () => {
  const no = (key, name) => refused(409, 'has-atoms', { node: { tapestryKey: key, name, author: null } });
  const title = fill(W().CH50[0], { name: 'owner' });
  for (const [what, answers, name] of [['the dry run', { dry: no('tk-dog-p-owner-phone', 'phone') }, 'phone'], ['the delete', { remove: no('tk-dog-p-owner', 'owner') }, 'owner']]) {
    await withPage({ answers }, async (p) => {
      if (answers.dry) await press(p, shownCopy(p, deleteControls(p.env.tree, 'owner')), `"${deleteName('owner')}"`);
      else { await openDelete(p, 'owner', 'PP22b'); await confirmDelete(p, 'owner', 'PP22b'); }
      const pan = panelOf(tableCard(p.env.tree));
      assert(pan && pan.title === title && pan.words.includes(fill(CH369, { name })), `PP22b (${what}; ADR node-reduction-verdict/0002 Decisions 5 and 9): "${fill(CH369, { name })}" under "${title}"; got ${show(pan)}`);
      assert(rowNamed(p.env.tree, 'owner'), `PP22b (${what}): owner stays`);
    });
  }
});

test('PP23: one open thing at a time: the add form, a change card and a confirm card close each other, asking nothing', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openAdd(p, 'PP23');
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat');
    await openChange(p, 'breed', 'PP23');
    if (addFormOf(p.env.tree)) wrong.push('opening a change card closes the add form');
    await openDelete(p, 'owner', 'PP23');
    if (changeCardOf(p.env.tree, 'breed')) wrong.push('opening a confirm card closes the change card');
    await openChange(p, 'toys', 'PP23');
    if (confirmCardOf(p.env.tree, 'owner')) wrong.push('opening a change card closes the confirm card');
    await openAdd(p, 'PP23 (again)');
    if (changeCardOf(p.env.tree, 'toys')) wrong.push('opening the add form closes the change card');
    if (calls(p, 'add').length || calls(p, 'update').length || calls(p, 'remove').length) wrong.push('nothing is sent but the one dry run');
    assert(wrong.length === 0, `PP23 (owner decision 6; ${ADR} Decision 6): ${wrong.join('; ')}`);
  });
});

test('PP24: focus returns to the copy of the control the window shows: the sixth column\'s when wide, the one under the field name when narrow', async () => {
  for (const narrow of [false, true]) {
    await withPage({ narrow }, async (p) => {
      await openChange(p, 'breed', 'PP24');
      await press(p, buttonNamed(changeCardOf(p.env.tree, 'breed'), W().CH27), `"${W().CH27}"`);
      const want = narrow ? 'explorer-property-under' : 'explorer-property-controls-col';
      assert(focusedOn(p, (f) => nameOf(f) === changeName('breed') && within(p.env.tree, f, want)), `PP24 (${narrow ? 'narrow' : 'wide'}): focus returns to "${changeName('breed')}" in .${want} (${ADR} Decision 6); got ${show(lastFocus(p) && nameOf(lastFocus(p)))}`);
    });
  }
});

test('PP25: inside a tapestry the controls show, and CH188 keeps the Elements tab\'s address with choice=fails', async () => {
  const G = makeGraph();
  G.report = report({ stopped: 2 });
  await withPage({ graph: G, at: `${PROPS}?graph=tk-tap` }, async (p) => {
    const wrong = [];
    if (!addControl(p.env.tree) || !changeControls(p.env.tree, 'breed').length) wrong.push('the controls show inside a tapestry (story open question 6)');
    else {
      await openChange(p, 'breed', 'PP25');
      await choose(p, reqRadios(changeCardOf(p.env.tree, 'breed'))[W().X118[0]], 'Yes');
      await save(p, 'breed', 'PP25');
      const t = toastOf(p.env.tree);
      const link = t && linkNamed(t, said(W().CH188, { concept: 'dog' }));
      const nav = tabsNav(p.env.tree);
      const tab = nav && linkNamed(nav, W().X177[1]);
      if (!link || !tab) wrong.push(`CH188 and the Elements tab's link; got ${show([!!link, !!tab])}`);
      else {
        const a = new URL(String(link.props.href), `https://${HOST}`);
        const b = new URL(String(tab.props.href), `https://${HOST}`);
        b.searchParams.set('choice', 'fails');
        const q = (u) => [...u.searchParams.entries()].sort();
        if (a.pathname !== b.pathname || show(q(a)) !== show(q(b))) wrong.push(`CH188 is the Elements tab's address with choice=fails: ${b.pathname}?${b.searchParams}; got ${link.props.href}`);
      }
    }
    assert(wrong.length === 0, `PP25 (${ADR} "Inside a tapestry", Decision 11): ${wrong.join('; ')}`);
  });
});

test('PP26: no page shows an operation\'s own words, a design number or a command name', async () => {
  await withPage({ answers: { add: refused(400, 'bad-name', { input: 'name' }), update: refused(409, 'schema-too-large'), dry: refused(409, 'marked-field') } }, async (p) => {
    const wrong = [];
    const check = (when) => { const l = leaked(p.env.tree); if (l.length) wrong.push(`${when}: ${show(l)}`); };
    check('the tab');
    await openAdd(p, 'PP26');
    await type(p, nameInput(addFormOf(p.env.tree)), 'coat');
    await submitAdd(p, 'coat', 'PP26');
    check('bad-name');
    await openChange(p, 'breed', 'PP26');
    await choose(p, reqRadios(changeCardOf(p.env.tree, 'breed'))[W().X118[0]], 'Yes');
    await save(p, 'breed', 'PP26');
    const pan = panelOf(changeCardOf(p.env.tree, 'breed'));
    if (pan && buttonNamed(pan.alert, W().CH53[0])) await press(p, buttonNamed(pan.alert, W().CH53[0]), 'CH53');
    check('another code, its details open');
    await press(p, shownCopy(p, deleteControls(p.env.tree, 'owner')), `"${deleteName('owner')}"`);
    check('a refused dry run');
    assert(wrong.length === 0, `PP26 (story AC7; design guide, "A refusal"): ${wrong.join('; ')}`);
  });
});

// ── PP27: the files and the looks ────────────────────────────────────────────────────────────────────────────────

function rulesOf(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const re = /@media([^{]*)\{((?:[^{}]*\{[^{}]*\})*)\s*\}|([^{}@]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(src))) {
    if (m[1] !== undefined) {
      const inner = /([^{}]+)\{([^{}]*)\}/g;
      let n;
      while ((n = inner.exec(m[2]))) out.push({ sel: n[1].trim(), body: n[2], media: m[1].trim() });
    } else out.push({ sel: m[3].trim(), body: m[4], media: null });
  }
  return out;
}
const selectorsOf = (r) => r.sel.split(',').map((s) => s.trim().replace(/\s+/g, ' '));
/**
 * The value a declaration takes for an element the selector `want` describes: the last rule whose selector's last
 * compound holds every class of want.last (and want.tag, when given), and whose selector holds each class of
 * want.within somewhere. `media` null reads rules outside every @media, else rules inside one that names it.
 */
function valueFor(rules, want, prop, media = null) {
  let v = null;
  for (const r of rules) {
    if (media === null ? r.media !== null : !(r.media && r.media.includes(media))) continue;
    const hit = selectorsOf(r).some((s) => {
      const parts = s.replace(/\s*>\s*/g, ' ').split(' ');
      const lastPart = parts[parts.length - 1];
      return (want.last || []).every((c) => new RegExp(`\\.${c}(?![\\w-])`).test(lastPart))
        && (!want.tag || new RegExp(`^${want.tag}(?![\\w-])`).test(lastPart))
        && (want.within || []).every((c) => new RegExp(`\\.${c}(?![\\w-])`).test(s));
    });
    if (!hit) continue;
    const d = r.body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`));
    if (d) v = d[1].trim().replace(/\s+/g, ' ');
  }
  return v;
}

test('PP27: the files and props the ADR names, and explorer.css drawn to Properties.dc.html\'s CSS and the guide\'s decision 25', () => {
  const src = (f) => (fs.existsSync(path.join(EXPLORER, f)) ? fs.readFileSync(path.join(EXPLORER, f), 'utf8') : null);
  const code = (f) => (src(f) || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const wrong = [];
  for (const f of ['useProperties.js', 'NewPropertyForm.jsx', 'ChangePropertyCard.jsx', 'ConfirmPropertyDelete.jsx', 'PropertyTypeChoice.jsx']) if (src(f) === null) wrong.push(`ui/src/pages/explorer/${f} exists`);
  const hook = code('useProperties.js');
  for (const r of ['list-properties', 'describe-concept', 'describe-properties']) if (src('useProperties.js') !== null && !hook.includes(`/api/tapestry/graph/${r}`)) wrong.push(`useProperties.js reads ${r}`);
  if (src('NewPropertyForm.jsx') !== null) for (const piece of ['ChangeForm', 'ChangeFailure', 'useChange', 'addInputs', 'PropertyTypeChoice', 'explorer-property-form']) if (!code('NewPropertyForm.jsx').includes(piece)) wrong.push(`NewPropertyForm.jsx uses ${piece}${piece === 'explorer-property-form' ? ' [S15: ChangeForm\'s className]' : ''}`);
  if (src('ChangePropertyCard.jsx') !== null) for (const piece of ['ChangeForm', 'ChangeFailure', 'useChange', 'changeInputs', 'PropertyTypeChoice', 'explorer-row-card-box', 'h4']) if (!code('ChangePropertyCard.jsx').includes(piece)) wrong.push(`ChangePropertyCard.jsx uses ${piece}`);
  if (src('ConfirmPropertyDelete.jsx') !== null) for (const piece of ['Bars', 'ChangeFailure', 'useChange', 'confirmRows', 'explorer-confirm-list', 'explorer-confirm-actions', 'explorer-row-confirm']) if (!code('ConfirmPropertyDelete.jsx').includes(piece)) wrong.push(`ConfirmPropertyDelete.jsx uses ${piece}`);
  const sig = (f, name) => (code(f).match(new RegExp(`function ${name}\\(\\{[^}]*\\}`)) || [''])[0];
  for (const prop of ['submitOff', 'titleTag']) if (!new RegExp(`\\b${prop}\\b`).test(sig('ChangeForm.jsx', 'ChangeForm'))) wrong.push(`ChangeForm takes ${prop}`);
  if (!/\bmore\b/.test(sig('Toast.jsx', 'Toast')) && !/\bmore\b/.test(code('Toast.jsx').match(/const \{[^}]*\} = toast/) ? code('Toast.jsx').match(/const \{[^}]*\} = toast/)[0] : '')) wrong.push('Toast takes more');
  // The shared table's contract is story 9's (sets): ExplorerTable calls rowAfter(row, colSpan) and the caller draws the
  // whole row. So PropertiesTable draws tr.explorer-row-card itself (re-aimed during implementation, after staging's
  // story 9 merged). That the card's one cell spans every column, Preview included, PP10 reads on the rendered page.
  if (!/rowAfter/.test(code('ExplorerTable.jsx'))) wrong.push('ExplorerTable takes rowAfter');
  const table = code('PropertiesTable.jsx');
  for (const piece of ['useProperties', 'propertyRows', 'propertiesWriter', 'theirsLine', 'role', 'rowAfter']) if (!table.includes(piece)) wrong.push(`PropertiesTable.jsx uses ${piece}`);
  if (!/explorer-row-card(?![\w-])/.test(table)) wrong.push('PropertiesTable draws rowAfter\'s row as tr.explorer-row-card');

  // The looks, each value cited from Properties.dc.html's CSS by line (ADR Decision 12), or the guide's decision 25.
  const rules = rulesOf(fs.readFileSync(CSS, 'utf8'));
  const M = 'max-width: 1023px';
  const want = [
    [{ last: ['explorer-properties-note'] }, 'margin', '0', null, 'line 35 (.pp-note)'],
    [{ last: ['explorer-properties-note'] }, 'padding', '0 var(--space-4) var(--space-4)', null, 'line 35'],
    [{ last: ['explorer-properties-note'] }, 'max-width', 'var(--container-prose)', null, 'line 35'],
    [{ last: ['explorer-property-text'] }, 'display', 'block', null, 'line 38 (.pp-cellc .pp-txt)'],
    [{ last: ['explorer-property-text'] }, 'padding', '10px var(--space-2) 0', null, 'line 38'],
    [{ last: ['explorer-property-stack'] }, 'display', 'flex', null, 'line 39 (.pp-stack)'],
    [{ last: ['explorer-property-stack'] }, 'flex-direction', 'column', null, 'line 39'],
    [{ last: ['explorer-property-stack'] }, 'align-items', 'flex-start', null, 'line 39'],
    [{ last: ['explorer-property-cap'] }, 'display', 'block', null, 'line 40 (.pp-cap)'],
    [{ last: ['explorer-property-cap'] }, 'padding', '0 var(--space-2)', null, 'line 40'],
    [{ last: ['explorer-property-controls'] }, 'display', 'flex', null, 'line 42 (.pp-ctls)'],
    [{ last: ['explorer-property-controls'] }, 'flex-wrap', 'wrap', null, 'line 42'],
    [{ last: ['explorer-property-controls'] }, 'justify-content', 'flex-end', null, 'line 42'],
    [{ last: ['explorer-property-under'] }, 'display', 'none', null, 'line 43 (.pp-under)'],
    [{ last: ['explorer-property-under'] }, 'display', 'flex', M, 'line 71 (under 1024 px, .pp-under)'],
    [{ last: ['explorer-property-under'] }, 'flex-wrap', 'wrap', M, 'line 71'],
    [{ last: ['explorer-property-controls-col'] }, 'display', 'none', M, 'line 70 (under 1024 px, .pp-ctl-col)'],
    [{ tag: 'td', within: ['explorer-row-card'] }, 'height', 'auto', null, 'line 47 (.pp-cardrow td)'],
    [{ tag: 'td', within: ['explorer-row-card'] }, 'padding', 'var(--space-2) var(--space-4) var(--space-4)', null, 'line 47'],
    [{ last: ['explorer-row-card-box'] }, 'margin', '0', null, `line 48 (.pp-box), with ${ADR} Decision 12's "no margin" in a row`],
    [{ last: ['explorer-row-card-box'] }, 'max-width', 'var(--container-prose)', null, 'line 48 (.pp-box)'],
    [{ last: ['explorer-property-form'] }, 'max-width', 'var(--container-prose)', null, 'line 48 (.pp-box)'],
    [{ last: ['explorer-change-radios-wrap'] }, 'flex-wrap', 'wrap', null, 'line 53 (.pp-radios)'],
    [{ last: ['explorer-change-radios-wrap'] }, 'gap', '0 var(--space-4)', null, 'line 53'],
  ];
  for (const scope of ['explorer-property-form', 'explorer-row-card-box']) {
    want.push([{ last: ['explorer-radio'], within: [scope] }, 'gap', 'var(--space-2)', null, `line 54 (.pp-radio), scoped to .${scope}`]);
    for (const [prop, value] of [['width', '16px'], ['height', '16px'], ['margin', '0'], ['accent-color', 'rgb(var(--brand-primary))']]) want.push([{ tag: 'input', within: ['explorer-radio', scope] }, prop, value, null, `line 55 (.pp-radio input), scoped to .${scope}`]);
  }
  const wide = { name: '20%', type: '16%', required: '10%', parent: '16%', values: '18%' };
  const narrow = { name: '24%', type: '18%', required: '12%', parent: '23%', values: '23%' };
  for (const k of Object.keys(wide)) {
    want.push([{ last: [`explorer-prop-col-${k}`] }, 'width', wide[k], null, 'line 252 and the guide\'s decision 25']);
    want.push([{ last: [`explorer-prop-col-${k}`] }, 'width', narrow[k], M, 'line 141 and the guide\'s decision 25 (Phase 1\'s, under 1024 px)']);
  }
  want.push([{ last: ['explorer-property-controls-col'] }, 'width', '20%', null, 'line 252 and the guide\'s decision 25']);
  for (const [w, prop, value, media, cite] of want) {
    const got = valueFor(rules, w, prop, media);
    if (got !== value) wrong.push(`${show(w)} { ${prop}: ${value} }${media ? ` inside @media (${media})` : ''}, as Properties.dc.html ${cite}; got ${show(got)}`);
  }
  // Owner decision 3: the shared rules stay as stories 4 to 6 built them.
  if (valueFor(rules, { last: ['explorer-radio'] }, 'gap') !== 'var(--space-1)' || rules.some((r) => !r.media && selectorsOf(r).includes('.explorer .explorer-radio') && /gap\s*:\s*var\(--space-2\)/.test(r.body))) wrong.push('the shared .explorer .explorer-radio keeps gap var(--space-1) (owner decision 3)');
  if (rules.some((r) => !r.media && selectorsOf(r).includes('.explorer .explorer-change-form') && /max-width/.test(r.body))) wrong.push('the shared .explorer .explorer-change-form takes no max-width (owner decision 3)');
  const own = rules.filter((r) => /explorer-propert|explorer-prop-col|explorer-row-card|explorer-row-confirm|explorer-change-radios-wrap/.test(r.sel));
  if (!own.length) wrong.push('explorer.css has the property card\'s rules');
  if (own.some((r) => /transition|animation/.test(r.body))) wrong.push('no motion');
  const red = own.filter((r) => /destructive|tone-red|#[0-9a-f]{3,6}\b|rgb\((?!var\()/i.test(r.body));
  if (red.length) wrong.push(`nothing red and no colour literal: ${red.map((r) => r.sel).join(', ')}`);
  // The drawing still draws what these values are read from.
  const drawing = fs.readFileSync(DRAWING, 'utf8').split(NL);
  for (const [n, s] of [
    [35, '.pp-note{margin:0;padding:0 var(--space-4) var(--space-4);max-width:var(--container-prose)}'],
    [38, '.pp-cellc .pp-txt{display:block;padding:10px var(--space-2) 0}'],
    [39, '.pp-stack{display:flex;flex-direction:column;align-items:flex-start}'],
    [40, '.pp-cap{display:block;padding:0 var(--space-2)}'],
    [42, '.pp-ctls{display:flex;flex-wrap:wrap;justify-content:flex-end}'],
    [43, '.pp-under{display:none}'],
    [47, '.pp-cardrow td{height:auto;padding:var(--space-2) var(--space-4) var(--space-4)}'],
    [48, '.pp-box{box-sizing:border-box;max-width:var(--container-prose)'],
    [53, '.pp-radios{display:flex;flex-wrap:wrap;gap:0 var(--space-4)}'],
    [54, '.pp-radio{display:inline-flex;align-items:center;gap:var(--space-2)'],
    [55, '.pp-radio input{width:16px;height:16px;margin:0;accent-color:rgb(var(--brand-primary))}'],
    [69, '@media (max-width: 1023px){'],
    [70, '.pp-ctl-col{display:none}'],
    [71, '.pp-under{display:flex;flex-wrap:wrap}'],
    [141, 'width: 24%;">Field name'],
    [252, 'width: 20%;">Field name'],
  ]) if (!String(drawing[n - 1]).includes(s)) wrong.push(`Properties.dc.html line ${n} no longer holds ${show(s)}`);
  assert(wrong.length === 0, `PP27 (${ADR} Decisions 6 to 12, Implementation notes; owner decisions 3 and 4): ${wrong.join('; ')}`);
});

// ── PS-P1 and PS-P2: firmware's concept follows the safety switch (story firmware-safety-switch #3) ────────────────

const REL_PROPS = conceptPath('tk-rel', 'properties');

test('PS-P1: with safety off, firmware\'s concept shows "Add a property" and its rows\' controls, for the owner and an admin, and no CH335', async () => {
  const wrong = [];
  const rel = 'relationship type';
  for (const role of ['owner', 'admin']) {
    await withPage({ at: REL_PROPS, role, safety: unlocked(role) }, async (p) => {
      const tree = p.env.tree;
      assert(tableCard(tree) && rowNamed(tree, 'alias'), `PS-P1 (${role}): relationship type's Properties tab shows its table with alias's row (the path under test ran)`);
      const add = addControl(tree);
      if (!add || isOff(add)) wrong.push(`${role}: "${W().CH7}" (CH7), usable, in the card's head`);
      else if (!headOf(tree) || !contains(headOf(tree), add)) wrong.push(`${role}: CH7 stands in the card's head row, .explorer-change-head`);
      const c = changeControls(tree, 'alias', rel);
      const d = deleteControls(tree, 'alias', rel);
      if (!c.length) wrong.push(`${role}: alias's row holds "${fill(W().CH195[0], { property: 'alias' })}" named "${changeName('alias', rel)}" (CH195)`);
      if (!d.length) wrong.push(`${role}: alias's row holds "${fill(W().CH161[0], { property: 'alias' })}" named "${deleteName('alias', rel)}" (CH161)`);
      const pp = rowNamed(tree, 'relationshipType');
      if (pp && rowControlsOf(pp.node).length) wrong.push(`${role}: no control on the primary property, as on an own concept; got ${show(rowControlsOf(pp.node).map(nameOf))}`);
      const card = tableCard(tree);
      if (flat(vtext(card)).includes(said(W().CH335, { concept: rel }))) wrong.push(`${role}: no CH335, since safety is off`);
      if (lockLineOf(card)) wrong.push(`${role}: no lock line, since safety is off; got ${show(flat(vtext(lockLineOf(card))))}`);
      if (notesOf(tree).length) wrong.push(`${role}: no line under the caption, as for an own concept whose properties are all its own; got ${show(notesOf(tree))}`);
      if (p.f.calls.some((x) => x.method !== 'GET')) wrong.push(`${role}: nothing is sent as the page opens`);
    });
  }
  assert(wrong.length === 0, `PS-P1 (story firmware-safety-switch #3 AC-6; ${SAFETY_ADR} § 3, propertiesWriter({ firmware: true, locked: false }) gives 'controls'): ${wrong.join('; ')}`);
});

test('PS-P2: the owner\'s "Open firmware safety" (CH330) after CH335 calls the safety context\'s openSwitch once, and sends nothing', async () => {
  const openSwitch = spy();
  await withPage({ at: REL_PROPS, safety: { role: 'owner', openSwitch } }, async (p) => {
    const card = tableCard(p.env.tree);
    assert(card && propRows(p.env.tree).length > 0, 'PS-P2: relationship type\'s Properties tab shows its table (the path under test ran)');
    const lock = lockLineOf(card);
    const b = buttonNamed(lock || card, W().CH330);
    assert(b, `PS-P2: the lock line under the caption holds "${W().CH330}" (CH330) for the owner (${SAFETY_ADR} § 6, LockLine); the card reads ${show(flat(vtext(card)).slice(0, 300))}`);
    assert(openSwitch.calls.length === 0, `PS-P2: openSwitch is not called before the press; got ${openSwitch.calls.length}`);
    await press(p, b, `"${W().CH330}"`);
    assert(openSwitch.calls.length === 1, `PS-P2: pressing CH330 calls openSwitch() once (${SAFETY_ADR} § 6: "CH330 is a text control that calls openSwitch()"; story AC-9); got ${openSwitch.calls.length}`);
    assert(!p.f.calls.some((x) => x.method !== 'GET'), `PS-P2: the press sends nothing; got ${show(p.f.calls.filter((x) => x.method !== 'GET').map((x) => x.op))}`);
  });
});

test('PS-P3: relationship type\'s add form and alias\'s change card, opened with safety off and typed into, stay open with what was typed when safety comes back on; the confirm card follows its control', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const relocked = { role: 'owner', version: 2 };
  // The add form.
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }) }, async (p) => {
    p.concept = rel;
    await openAdd(p, 'PS-P3 (add)');
    await type(p, nameInput(addFormOf(p.env.tree, rel)), 'symbol');
    assert(nameInput(addFormOf(p.env.tree, rel)).props.value === 'symbol', 'PS-P3 (add): Name takes the typing (the path under test ran)');
    await resafe(p, relocked);
    const form = addFormOf(p.env.tree, rel);
    if (!form) wrong.push(`add: the form titled "${said(W().CH166, { concept: rel })}" (CH166) stays open when safety comes back on`);
    else if (!nameInput(form) || nameInput(form).props.value !== 'symbol') wrong.push(`add: Name keeps what was typed, symbol; got ${show(nameInput(form) && nameInput(form).props.value)}`);
    if (p.f.calls.some((x) => x.method !== 'GET')) wrong.push('add: nothing is sent');
  });
  // alias's change card.
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }) }, async (p) => {
    const b = changeControls(p.env.tree, 'alias', rel)[0];
    assert(b, `PS-P3 (change): alias's row holds "${fill(W().CH195[0], { property: 'alias' })}" (CH195) with safety off`);
    await press(p, b, `"${changeName('alias', rel)}"`);
    assert(changeCardOf(p.env.tree, 'alias'), `PS-P3 (change): the press opens the card titled "${said(W().CH176, { property: 'alias' })}" (CH176)`);
    await type(p, descInput(changeCardOf(p.env.tree, 'alias')), 'Another name for it.');
    await resafe(p, relocked);
    const card = changeCardOf(p.env.tree, 'alias');
    if (!card) wrong.push(`change: the card titled "${said(W().CH176, { property: 'alias' })}" (CH176) stays open when safety comes back on`);
    else if (!descInput(card) || descInput(card).props.value !== 'Another name for it.') wrong.push(`change: Description keeps what was typed; got ${show(descInput(card) && descInput(card).props.value)}`);
    if (p.f.calls.some((x) => x.method !== 'GET')) wrong.push('change: nothing is sent');
  });
  // alias's confirm card follows its control, as a word's does (ADR § 4, useDeleteWord).
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }) }, async (p) => {
    const b = deleteControls(p.env.tree, 'alias', rel)[0];
    assert(b, `PS-P3 (delete): alias's row holds "${fill(W().CH161[0], { property: 'alias' })}" (CH161) with safety off`);
    await press(p, b, `"${deleteName('alias', rel)}"`);
    assert(confirmCardOf(p.env.tree, 'alias'), `PS-P3 (delete): the press opens the confirm card titled "${said(W().CH55, { name: 'alias' })}" (CH55)`);
    await resafe(p, relocked);
    if (confirmCardOf(p.env.tree, 'alias')) wrong.push('delete: the confirm card closes with its control when safety comes back on');
    if (calls(p, 'remove').length) wrong.push('delete: nothing is deleted');
  });
  assert(wrong.length === 0, `PS-P3 (story AC-5; ${SAFETY_ADR} § 4, "An open form is never closed by a change"; guide decision 54): ${wrong.join('; ')}`);
});

// ── PS-P4 and PS-P5: a lock that refuses, and a card that closes with its control (story 3's review round 1) ────────

test('PS-P4: alias\'s save refused firmware-concept reads, under CH43, CH339\'s second form then CH330, with CH340 and a recheck only for a save sent while the page read safety off', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const sentence = said(words('CH339')[1], { concept: rel });
  const lock = refused(409, 'firmware-concept', { input: 'concept' });
  const typed = 'Another name for it.';
  const lockWrong = (p, what, o) => {
    if (calls(p, 'update').length !== 1) wrong.push(`${what}: guard: the save went, once; got ${calls(p, 'update').length}`);
    const panel = panelOf(changeCardOf(p.env.tree, 'alias'));
    if (!panel) { wrong.push(`${what}: the refusal stands in the card, role alert; the card reads ${show(changeCardOf(p.env.tree, 'alias') && flat(vtext(changeCardOf(p.env.tree, 'alias'))))}`); return; }
    if (panel.title !== W().CH43) wrong.push(`${what}: under its own title, "${W().CH43}" (CH43); got ${show(panel.title)}`);
    const f = followWrong(panel.alert, sentence, o);
    if (f) wrong.push(`${what}: ${f}`);
    if (panel.words.includes(W().CH54)) wrong.push(`${what}: no CH54: the lock sentence stands in its place`);
    if (buttonNamed(panel.alert, W().CH53[0])) wrong.push(`${what}: no "${W().CH53[0]}" (CH53)`);
    if (buttonNamed(panel.alert, W().X33[0])) wrong.push(`${what}: no "${W().X33[0]}": the same change would be refused the same way (${SAFETY_ADR} § 5)`);
  };
  const openTyped = async (p, what) => {
    const b = changeControls(p.env.tree, 'alias', rel)[0];
    assert(b, `PS-P4 (${what}): alias's row holds "${fill(W().CH195[0], { property: 'alias' })}" (CH195) with safety off`);
    await press(p, b, `"${changeName('alias', rel)}"`);
    await type(p, descInput(changeCardOf(p.env.tree, 'alias')), typed);
  };
  // Decision 54: the card, opened with safety off and kept as safety comes back on (PS-P3), sends its save while the page
  // reads safety on.
  const recheck = spy();
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1, recheck }), answers: { update: lock } }, async (p) => {
    await openTyped(p, 'sent locked');
    await resafe(p, { role: 'owner', version: 2, recheck });
    assert(changeCardOf(p.env.tree, 'alias'), 'PS-P4 (sent locked): guard: the card stays open as safety comes back on (PS-P3)');
    const before = recheck.calls.length;
    await save(p, 'alias', 'PS-P4');
    lockWrong(p, 'sent locked', { role: 'owner', sentOff: false });
    if (recheck.calls.length !== before) wrong.push(`sent locked: no recheck: a lock refusal while the page reads safety on is expected (${SAFETY_ADR} § 5); it called ${recheck.calls.length - before} time(s)`);
  });
  for (const role of ['owner', 'admin']) {
    const recheck2 = spy();
    await withPage({ at: REL_PROPS, role, safety: unlocked(role, { recheck: recheck2 }), answers: { update: lock } }, async (p) => {
      await openTyped(p, `sent unlocked, ${role}`);
      const before = recheck2.calls.length;
      await save(p, 'alias', 'PS-P4');
      lockWrong(p, `sent unlocked, ${role}`, { role, sentOff: true });
      if (recheck2.calls.length - before !== 1) wrong.push(`sent unlocked, ${role}: recheck once: the page had read safety off (${SAFETY_ADR} § 5); it called ${recheck2.calls.length - before} time(s)`);
    });
  }
  assert(wrong.length === 0, `PS-P4 (story AC-12; ${SAFETY_ADR} § 5, "ChangeFailure, propertyFailure ... firmware-concept: CH339"; guide decision 54): ${wrong.join('; ')}`);
});

test('PS-P5: alias\'s confirm card, open with safety off, closes with its control as safety comes back on: once safety is off again no card stands, "Delete alias…" reads closed, and no second dry run is sent', async () => {
  const rel = 'relationship type';
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }) }, async (p) => {
    const wrong = [];
    const b = deleteControls(p.env.tree, 'alias', rel)[0];
    assert(b, `PS-P5: alias's row holds "${fill(W().CH161[0], { property: 'alias' })}" (CH161) with safety off`);
    await press(p, b, `"${deleteName('alias', rel)}"`);
    assert(confirmCardOf(p.env.tree, 'alias') && calls(p, 'dry').length === 1, `PS-P5: guard: the press sends one dry run and opens the confirm card titled "${said(W().CH55, { name: 'alias' })}" (CH55)`);
    await resafe(p, { role: 'owner', version: 2 });
    if (confirmCardOf(p.env.tree, 'alias')) wrong.push('the card goes with its control as safety comes back on');
    await resafe(p, unlocked('owner', { version: 3 }));
    const card = confirmCardOf(p.env.tree, 'alias');
    if (card) wrong.push(`no card stands once safety is off again: it closed with its control, as a word's does (${SAFETY_ADR} § 4, useDeleteWord); got ${show(flat(vtext(card)))}`);
    const back = deleteControls(p.env.tree, 'alias', rel);
    if (!back.length) wrong.push(`guard: "${deleteName('alias', rel)}" is back once safety is off again`);
    else if (back.some((x) => String(x.props['aria-expanded']) !== 'false')) wrong.push(`"${deleteName('alias', rel)}" reads closed (aria-expanded false); got ${show(back.map((x) => x.props['aria-expanded']))}`);
    if (calls(p, 'dry').length !== 1) wrong.push(`no second dry run; got ${calls(p, 'dry').length}`);
    if (calls(p, 'remove').length) wrong.push('nothing is deleted');
    assert(wrong.length === 0, `PS-P5 (story AC-5; ${SAFETY_ADR} § 4, a confirm card follows its control, as useDeleteWord's does): ${wrong.join('; ')}`);
  });
});

// ── PS-P6 and PS-P7: a kept form, closed and filled (review round 1 of firmware-safety-switch #3, findings 4 and 9) ──

test('PS-P6: a kept add form or change card closed while safety is on puts focus on the card\'s head, and nothing pulls focus when safety goes off again', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const onHead = (f) => !!f && hasClass(f, 'explorer-change-head') && f.props.tabIndex === -1;
  const seen = (f) => show(f && (nameOf(f) || f.props.className || f.type));
  const close = async (p, what, cancelIn) => {
    await resafe(p, { role: 'owner', version: 2 });
    const scope = cancelIn();
    assert(scope, `PS-P6 (${what}): guard: the form stays open when safety comes back on (PS-P3)`);
    const before = p.focused.length;
    await press(p, buttonNamed(scope, W().CH27), `"${W().CH27}"`);
    if (cancelIn()) wrong.push(`${what}: "${W().CH27}" closes it`);
    const moved = p.focused.slice(before);
    if (!moved.length || !onHead(moved[moved.length - 1])) wrong.push(`${what}: its control is locked away, so focus goes to the card's head, .explorer-change-head with tabIndex -1, as ConceptHead's title takes it; got ${moved.length ? seen(moved[moved.length - 1]) : 'no focus'}`);
    const after = p.focused.length;
    await resafe(p, unlocked('owner', { version: 3 }));
    if (!addControl(p.env.tree)) wrong.push(`${what}: guard: "${W().CH7}" is back once safety is off again`);
    if (p.focused.length !== after) wrong.push(`${what}: safety going off again moves no focus: the target was used up when the form closed, and focus stays where the owner pressed the switch; it moved to ${p.focused.slice(after).map(seen).join(', ')}`);
  };
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }) }, async (p) => {
    p.concept = rel;
    await openAdd(p, 'PS-P6 (add)');
    await type(p, nameInput(addFormOf(p.env.tree, rel)), 'symbol');
    await close(p, 'add', () => addFormOf(p.env.tree, rel));
  });
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }) }, async (p) => {
    const b = changeControls(p.env.tree, 'alias', rel)[0];
    assert(b, `PS-P6 (change): alias's row holds "${fill(W().CH195[0], { property: 'alias' })}" (CH195) with safety off`);
    await press(p, b, `"${changeName('alias', rel)}"`);
    await type(p, descInput(changeCardOf(p.env.tree, 'alias')), 'Another name for it.');
    await close(p, 'change', () => changeCardOf(p.env.tree, 'alias'));
  });
  assert(wrong.length === 0, `PS-P6 (${SAFETY_ADR} § 4 and decision 54, a form kept open; story AC-13, focus): ${wrong.join('; ')}`);
});

test('PS-P7: a kept add form keeps its "where it goes" choice (CH171) when safety comes back on', async () => {
  const G = makeGraph();
  G.concepts.get('tk-dog').firmware = true;
  await withPage({ graph: G, safety: unlocked('owner', { version: 1 }) }, async (p) => {
    const wrong = [];
    const want = [said(W().CH171[1], { concept: 'dog' }), fill(W().CH171[2], { group: 'owner' })];
    await openAdd(p, 'PS-P7');
    await type(p, nameInput(addFormOf(p.env.tree)), 'vet');
    const place0 = placeRadios(addFormOf(p.env.tree));
    assert(place0 && show(Object.keys(place0)) === show(want), `PS-P7: guard: dog, firmware's here, has the group owner, so with safety off the form asks "${W().CH171[0]}" (CH171); got ${show(place0 && Object.keys(place0))}`);
    await choose(p, place0[want[1]], 'Under owner');
    await resafe(p, { role: 'owner', version: 2 });
    const form = addFormOf(p.env.tree);
    assert(form, 'PS-P7: guard: the form stays open when safety comes back on (PS-P3)');
    const place = placeRadios(form);
    if (!place || show(Object.keys(place)) !== show(want)) wrong.push(`"${W().CH171[0]}" (CH171) still stands with ${show(want)}; got ${show(place && Object.keys(place))}`);
    else if (checkedOf(place) !== want[1]) wrong.push(`the choice stays: "${want[1]}" chosen; got ${show(checkedOf(place))}`);
    if (!nameInput(form) || nameInput(form).props.value !== 'vet') wrong.push(`Name keeps what was typed, vet; got ${show(nameInput(form) && nameInput(form).props.value)}`);
    if (p.f.calls.some((x) => x.method !== 'GET')) wrong.push('nothing is sent');
    assert(wrong.length === 0, `PS-P7 (${SAFETY_ADR} § 4 and decision 54: what an open form holds stays): ${wrong.join('; ')}`);
  });
});

// ── PS-P8 and PS-P9: a delete card that stays (story 3's review round 2, findings 15 and 17; ADR Amendment 2) ──────

/** The row card under a property's row, tr.explorer-row-card, where a confirm card and its panel stand. */
const rowCardIn = (tree) => visibleAll(tableCard(tree) || tree, (x) => x.type === 'tr' && hasClass(x, 'explorer-row-card'))[0] || null;
const onCardHead = (f) => !!f && hasClass(f, 'explorer-change-head') && f.props.tabIndex === -1;
const focusSeen = (f) => show(f && (nameOf(f) || f.props.className || f.type));

test('PS-P8: alias\'s delete dry run, refused firmware-concept while the page read safety off, keeps its lock panel when recheck turns safety on; Esc closes it and focus goes to the card\'s head', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const sentence = said(words('CH339')[1], { concept: rel });
  for (const role of ['owner', 'admin']) {
    const box = {};
    const recheck = rechecks(box, role);
    await withPage({ at: REL_PROPS, role, safety: unlocked(role, { version: 1, recheck }), answers: { dry: refused(409, 'firmware-concept', { input: 'concept' }) } }, async (p) => {
      box.p = p;
      const b = deleteControls(p.env.tree, 'alias', rel)[0];
      assert(b, `PS-P8 (${role}): alias's row holds "${fill(W().CH161[0], { property: 'alias' })}" (CH161) with safety off`);
      await press(p, b, `"${deleteName('alias', rel)}"`);
      await calm(p);
      // The dry run, sent while the page read safety off, is refused; recheck turns safety on, and the page follows.
      if (calls(p, 'dry').length !== 1) wrong.push(`${role}: guard: the press sends one dry run; got ${calls(p, 'dry').length}`);
      if (recheck.calls.length !== 1) wrong.push(`${role}: guard: recheck once, since the page read safety off (${SAFETY_ADR} § 5); got ${recheck.calls.length}`);
      if (p.safetyNow.locked !== true || !(p.safetyNow.version > 1)) wrong.push(`${role}: guard: the re-read answers locked, its version raised; got ${show({ locked: p.safetyNow.locked, version: p.safetyNow.version })}`);
      if (deleteControls(p.env.tree, 'alias', rel).length) wrong.push(`${role}: guard: the page follows safety on, so "${deleteName('alias', rel)}" goes`);
      // The card's lock panel still stands, until Esc.
      const pan = panelOf(rowCardIn(p.env.tree));
      if (!pan) {
        wrong.push(`${role}: the card's lock panel still stands in alias's row once safety is on, until Esc (${SAFETY_ADR} Amendment 2, item 1); the table card reads ${show(tableCard(p.env.tree) && flat(vtext(tableCard(p.env.tree))).slice(0, 240))}`);
      } else {
        if (pan.title !== fill(W().CH50[0], { name: 'alias' })) wrong.push(`${role}: the panel stands under "${fill(W().CH50[0], { name: 'alias' })}" (CH50); got ${show(pan.title)}`);
        const f = followWrong(pan.alert, sentence, { role, sentOff: true });
        if (f) wrong.push(`${role}: ${f}`);
        if (buttonNamed(pan.alert, W().X33[0])) wrong.push(`${role}: no "${W().X33[0]}": the same change would be refused the same way (${SAFETY_ADR} § 5)`);
        const before = p.focused.length;
        await key(p, pan.alert, 'Escape', `PS-P8 (${role}): the panel`);
        if (rowCardIn(p.env.tree)) wrong.push(`${role}: Esc closes the card`);
        const moved = p.focused.slice(before);
        if (!moved.length || !onCardHead(moved[moved.length - 1])) wrong.push(`${role}: "${deleteName('alias', rel)}" is not drawn, so focus goes to the card's head, .explorer-change-head with tabIndex -1 (${SAFETY_ADR} Amendment 2, item 4); got ${moved.length ? focusSeen(moved[moved.length - 1]) : 'no focus'}`);
      }
      if (calls(p, 'dry').length !== 1 || calls(p, 'remove').length) wrong.push(`${role}: nothing more is sent; got ${calls(p, 'dry').length} dry run(s) and ${calls(p, 'remove').length} delete(s)`);
    });
  }
  assert(wrong.length === 0, `PS-P8 (story AC-12; ${SAFETY_ADR} Amendment 2, items 1 and 4; review round 2, finding 15): ${wrong.join('; ')}`);
});

test('PS-P9: alias\'s delete, out when safety comes back on, keeps its card until the answer: a refusal firmware-concept then shows its lock panel, and removed toasts CH185 with focus on the card\'s head', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const sentence = said(words('CH339')[1], { concept: rel });
  const busyWords = said(W().CH184, { property: 'alias' });
  // The delete goes with safety off and is held; safety comes back on while it is out (the owner's switch, version 2).
  const outThenOn = async (p, what, recheck) => {
    const b = deleteControls(p.env.tree, 'alias', rel)[0];
    assert(b, `PS-P9 (${what}): alias's row holds "${fill(W().CH161[0], { property: 'alias' })}" (CH161) with safety off`);
    await press(p, b, `"${deleteName('alias', rel)}"`);
    await confirmDelete(p, 'alias', `PS-P9 (${what})`);
    const busy = buttonsIn(confirmCardOf(p.env.tree, 'alias')).find((x) => flat(vtext(x)) === busyWords);
    assert(calls(p, 'remove').length === 1 && busy, `PS-P9 (${what}): guard: the delete is out, its button reading "${busyWords}" (CH184)`);
    await resafe(p, { role: 'owner', version: 2, recheck });
    if (deleteControls(p.env.tree, 'alias', rel).length) wrong.push(`${what}: guard: "${deleteName('alias', rel)}" goes as safety comes back on`);
    const card = confirmCardOf(p.env.tree, 'alias');
    if (!card || !buttonsIn(card).some((x) => flat(vtext(x)) === busyWords)) wrong.push(`${what}: the card, its delete out, stays until the answer comes, still reading "${busyWords}" (CH184) (${SAFETY_ADR} Amendment 2, item 2)`);
  };
  {
    const h = hold();
    const box = {};
    const recheck = rechecks(box, 'owner');
    await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1, recheck }), answers: { remove: h } }, async (p) => {
      box.p = p;
      await outThenOn(p, 'refused', recheck);
      h.release(refused(409, 'firmware-concept', { input: 'concept' }));
      await calm(p);
      await calm(p);
      const pan = panelOf(rowCardIn(p.env.tree));
      if (!pan) {
        wrong.push(`refused: the refusal's lock panel stands in alias's row (${SAFETY_ADR} Amendment 2, items 1 and 2); the table card reads ${show(tableCard(p.env.tree) && flat(vtext(tableCard(p.env.tree))).slice(0, 240))}`);
      } else {
        if (pan.title !== fill(W().CH50[0], { name: 'alias' })) wrong.push(`refused: the panel stands under "${fill(W().CH50[0], { name: 'alias' })}" (CH50); got ${show(pan.title)}`);
        const f = followWrong(pan.alert, sentence, { role: 'owner', sentOff: true });
        if (f) wrong.push(`refused: ${f}`);
      }
      if (recheck.calls.length !== 1) wrong.push(`refused: recheck once, since the delete was sent while the page read safety off (${SAFETY_ADR} § 5); got ${recheck.calls.length}`);
      if (calls(p, 'remove').length !== 1) wrong.push(`refused: guard: one delete; got ${calls(p, 'remove').length}`);
    });
  }
  {
    const h = hold();
    const box = {};
    const recheck = rechecks(box, 'owner');
    await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1, recheck }), answers: { remove: h } }, async (p) => {
      box.p = p;
      await outThenOn(p, 'removed', recheck);
      h.release(null);
      await calm(p);
      if (rowCardIn(p.env.tree)) wrong.push('removed: the card closes');
      if (rowNamed(p.env.tree, 'alias')) wrong.push('removed: guard: alias is gone from the table');
      if (!onCardHead(lastFocus(p))) wrong.push(`removed: focus on the card's head, .explorer-change-head with tabIndex -1 (${SAFETY_ADR} Amendment 2, item 4; ${ADR} Decision 9); got ${focusSeen(lastFocus(p))}`);
      toastCheck(p, { sentence: said(W().CH185, { property: 'alias', concept: rel }), change: 'tk-change-1', close: 'alias', tick: true, wrong, what: 'removed' });
    });
  }
  // A failure without a lock: its panel stays until Esc, even though the control went while the delete was out.
  {
    const h = hold();
    const box = {};
    const recheck = rechecks(box, 'owner');
    await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1, recheck }), answers: { remove: h } }, async (p) => {
      box.p = p;
      await outThenOn(p, '500', recheck);
      h.release(R500);
      await calm(p);
      await calm(p);
      const pan = panelOf(rowCardIn(p.env.tree));
      if (!pan) {
        wrong.push(`500: the answer's panel stands in alias's row until Esc, even though the control went while the delete was out (${SAFETY_ADR} Amendment 2, item 2); the table card reads ${show(tableCard(p.env.tree) && flat(vtext(tableCard(p.env.tree))).slice(0, 240))}`);
      } else {
        if (pan.title !== fill(W().CH50[0], { name: 'alias' }) || !pan.words.includes(W().CH52) || !buttonNamed(pan.alert, W().X33[0])) wrong.push(`500: the panel reads "${fill(W().CH50[0], { name: 'alias' })}" (CH50) with CH52 and "${W().X33[0]}", a 500 reading as not reached; got ${show(pan)}`);
        if (lockLineOf(pan.alert)) wrong.push('500: no lock line: the answer carries no lock');
        const before = p.focused.length;
        await key(p, pan.alert, 'Escape', 'PS-P9 (500): the panel');
        if (rowCardIn(p.env.tree)) wrong.push('500: Esc closes the card');
        const moved = p.focused.slice(before);
        if (!moved.length || !onCardHead(moved[moved.length - 1])) wrong.push(`500: "${deleteName('alias', rel)}" is not drawn, so Esc puts focus on the card's head (${SAFETY_ADR} Amendment 2, item 4); got ${moved.length ? focusSeen(moved[moved.length - 1]) : 'no focus'}`);
      }
      if (recheck.calls.length !== 0) wrong.push(`500: no recheck: the answer carries no lock; got ${recheck.calls.length}`);
      if (calls(p, 'remove').length !== 1) wrong.push(`500: guard: one delete; got ${calls(p, 'remove').length}`);
    });
  }
  assert(wrong.length === 0, `PS-P9 (${SAFETY_ADR} Amendment 2, items 1, 2 and 4; review round 2, finding 17): ${wrong.join('; ')}`);
});

test('PS-P10: a confirm card never kept closes with its control and moves no focus: reading its dry run, asking to confirm, or showing a 500 from its dry run; once safety is off again no card stands', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const h = hold();
  const states = [
    ['reading', { dry: h }, (p) => !!confirmCardOf(p.env.tree, 'alias') && !buttonNamed(confirmCardOf(p.env.tree, 'alias'), fill(W().CH59, { name: 'alias' }))],
    ['confirm', {}, (p) => !!buttonNamed(confirmCardOf(p.env.tree, 'alias'), fill(W().CH59, { name: 'alias' }))],
    ['500', { dry: R500 }, (p) => { const pan = panelOf(rowCardIn(p.env.tree)); return !!pan && pan.words.includes(W().CH52); }],
  ];
  for (const [what, answers, ready] of states) {
    await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }), answers }, async (p) => {
      const b = deleteControls(p.env.tree, 'alias', rel)[0];
      assert(b, `PS-P10 (${what}): alias's row holds "${fill(W().CH161[0], { property: 'alias' })}" (CH161) with safety off`);
      await press(p, b, `"${deleteName('alias', rel)}"`);
      assert(ready(p), `PS-P10 (${what}): guard: the card stands ${what === '500' ? 'showing the dry run\'s 500 (CH52)' : what === 'reading' ? 'reading its dry run' : 'asking to confirm'}`);
      const before = p.focused.length;
      await resafe(p, { role: 'owner', version: 2 });
      if (rowCardIn(p.env.tree)) wrong.push(`${what}: the card closes with its control (${SAFETY_ADR} Amendment 2, item 3)`);
      if (p.focused.length !== before) wrong.push(`${what}: the close moves no focus, which stays where the owner flipped the switch (${SAFETY_ADR} Amendment 2, item 3); it moved to ${p.focused.slice(before).map(focusSeen).join(', ')}`);
      await resafe(p, unlocked('owner', { version: 3 }));
      await calm(p);
      if (!deleteControls(p.env.tree, 'alias', rel).length) wrong.push(`${what}: guard: "${deleteName('alias', rel)}" is back once safety is off again`);
      const back = rowCardIn(p.env.tree);
      if (back) wrong.push(`${what}: with the control back, no card stands: the card was closed, not hidden (${SAFETY_ADR} Amendment 2, item 3; review round 9, finding 30); got ${show(flat(vtext(back)).slice(0, 120))}`);
      if (what === 'reading') {
        h.release(null);
        await calm(p);
        await calm(p);
        const late = rowCardIn(p.env.tree);
        if (late) wrong.push(`${what}: when the dry run answers, still no card stands: the closed card takes no answer (review round 9, finding 30); got ${show(flat(vtext(late)).slice(0, 120))}`);
      }
      if (calls(p, 'dry').length !== 1) wrong.push(`${what}: no second dry run until a press; got ${calls(p, 'dry').length}`);
      if (calls(p, 'remove').length) wrong.push(`${what}: nothing is deleted`);
    });
  }
  assert(wrong.length === 0, `PS-P10 (${SAFETY_ADR} Amendment 2, item 3; review round 9, finding 30): ${wrong.join('; ')}`);
});

test('PS-P11: a delete held as safety came on, then answered with a 500 after its control came back, closes with its control when safety comes on again and moves no focus', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const busyWords = said(W().CH184, { property: 'alias' });
  const h = hold();
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }), answers: { remove: h } }, async (p) => {
    const b = deleteControls(p.env.tree, 'alias', rel)[0];
    assert(b, `PS-P11: alias's row holds "${fill(W().CH161[0], { property: 'alias' })}" (CH161) with safety off`);
    await press(p, b, `"${deleteName('alias', rel)}"`);
    await confirmDelete(p, 'alias', 'PS-P11');
    assert(calls(p, 'remove').length === 1, 'PS-P11: guard: the delete is out');
    // Safety comes on while the delete is out: the card is kept (Amendment 2, item 2).
    await resafe(p, { role: 'owner', version: 2 });
    const kept = confirmCardOf(p.env.tree, 'alias');
    assert(!deleteControls(p.env.tree, 'alias', rel).length && kept && buttonsIn(kept).some((x) => flat(vtext(x)) === busyWords), `PS-P11: guard: the control goes and the card, its delete out, stays reading "${busyWords}" (CH184)`);
    // Safety goes off again while the delete is still out: the control comes back, and the card stands under it.
    await resafe(p, unlocked('owner', { version: 3 }));
    assert(deleteControls(p.env.tree, 'alias', rel).length, `PS-P11: guard: "${deleteName('alias', rel)}" is back with safety off`);
    // The delete answers with a 500 while its control is drawn.
    h.release(R500);
    await calm(p);
    await calm(p);
    const pan = panelOf(rowCardIn(p.env.tree));
    assert(pan && pan.words.includes(W().CH52), `PS-P11: guard: the 500's panel (CH52) stands in alias's row; got ${show(pan)}`);
    // Safety comes on again: this card shows a failure that is not a lock, met while its control was drawn, so it is not
    // kept any more and closes with its control, moving no focus (Amendment 2, item 3).
    const before = p.focused.length;
    await resafe(p, { role: 'owner', version: 4 });
    if (deleteControls(p.env.tree, 'alias', rel).length) wrong.push(`guard: "${deleteName('alias', rel)}" goes as safety comes back on`);
    if (rowCardIn(p.env.tree)) wrong.push(`the card closes with its control: its delete answered while its control was drawn, so it is no longer held (${SAFETY_ADR} Amendment 2, items 2 and 3; review round 3, finding 18); the row card reads ${show(flat(vtext(rowCardIn(p.env.tree))).slice(0, 200))}`);
    if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2, item 3); it moved to ${p.focused.slice(before).map(focusSeen).join(', ')}`);
    if (calls(p, 'remove').length !== 1) wrong.push(`guard: one delete; got ${calls(p, 'remove').length}`);
  });
  assert(wrong.length === 0, `PS-P11 (${SAFETY_ADR} Amendment 2, items 2 and 3; review round 3, finding 18): ${wrong.join('; ')}`);
});

test('PS-P12: a delete held as safety came on, answered with a 500 while its control is gone, keeps its panel through safety going off and on again, until Esc puts focus on the card\'s head', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const h = hold();
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }), answers: { remove: h } }, async (p) => {
    const b = deleteControls(p.env.tree, 'alias', rel)[0];
    assert(b, `PS-P12: alias's row holds "${fill(W().CH161[0], { property: 'alias' })}" (CH161) with safety off`);
    await press(p, b, `"${deleteName('alias', rel)}"`);
    await confirmDelete(p, 'alias', 'PS-P12');
    await resafe(p, { role: 'owner', version: 2 });
    assert(!deleteControls(p.env.tree, 'alias', rel).length && confirmCardOf(p.env.tree, 'alias'), 'PS-P12: guard: the control goes and the card, its delete out, stays');
    h.release(R500);
    await calm(p);
    await calm(p);
    const first = panelOf(rowCardIn(p.env.tree));
    assert(first && first.words.includes(W().CH52), `PS-P12: guard: the 500's panel (CH52) stands though the control has gone; got ${show(first)}`);
    await resafe(p, unlocked('owner', { version: 3 }));
    if (!deleteControls(p.env.tree, 'alias', rel).length) wrong.push(`guard: "${deleteName('alias', rel)}" is back with safety off`);
    await resafe(p, { role: 'owner', version: 4 });
    if (deleteControls(p.env.tree, 'alias', rel).length) wrong.push(`guard: "${deleteName('alias', rel)}" goes again as safety comes back on`);
    const pan = panelOf(rowCardIn(p.env.tree));
    if (!pan || !pan.words.includes(W().CH52)) {
      wrong.push(`the 500's panel still stands once safety is on again: a panel the held delete's answer brought stays until Esc (${SAFETY_ADR} Amendment 2, item 2; review round 4, nit 20); got ${show(pan)}`);
    } else {
      const before = p.focused.length;
      await key(p, pan.alert, 'Escape', 'PS-P12: the panel');
      if (rowCardIn(p.env.tree)) wrong.push('Esc closes the card');
      const moved = p.focused.slice(before);
      if (!moved.length || !onCardHead(moved[moved.length - 1])) wrong.push(`Esc puts focus on the card's head (${SAFETY_ADR} Amendment 2, item 4); got ${moved.length ? focusSeen(moved[moved.length - 1]) : 'no focus'}`);
    }
    if (calls(p, 'remove').length !== 1) wrong.push(`guard: one delete; got ${calls(p, 'remove').length}`);
  });
  assert(wrong.length === 0, `PS-P12 (${SAFETY_ADR} Amendment 2, items 2 and 4; review round 4, nit 20): ${wrong.join('; ')}`);
});

test('PS-P13: after a kept 500 panel and safety off, Try again sends a new delete whose 500 is met with the control drawn: safety on closes the card and moves no focus', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const h = hold();
  const h2 = hold();
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }), answers: { remove: [h, h2] } }, async (p) => {
    await press(p, deleteControls(p.env.tree, 'alias', rel)[0], `"${deleteName('alias', rel)}"`);
    await confirmDelete(p, 'alias', 'PS-P13');
    await resafe(p, { role: 'owner', version: 2 });
    h.release(R500);
    await calm(p);
    await calm(p);
    assert(panelOf(rowCardIn(p.env.tree)) && !deleteControls(p.env.tree, 'alias', rel).length, 'PS-P13: guard: the held delete\'s 500 panel stands with the control gone');
    await resafe(p, unlocked('owner', { version: 3 }));
    const pan = panelOf(rowCardIn(p.env.tree));
    const again = pan && buttonNamed(pan.alert, W().X33[0]);
    assert(again && deleteControls(p.env.tree, 'alias', rel).length, `PS-P13: guard: with safety off, the panel offers "${W().X33[0]}" and the control is back`);
    await press(p, again, W().X33[0]);
    h2.release(R500);
    await calm(p);
    await calm(p);
    const pan2 = panelOf(rowCardIn(p.env.tree));
    assert(pan2 && pan2.words.includes(W().CH52) && calls(p, 'remove').length === 2, `PS-P13: guard: the retry's 500 (CH52) stands, two deletes sent; got ${show(pan2)}, ${calls(p, 'remove').length}`);
    const before = p.focused.length;
    await resafe(p, { role: 'owner', version: 4 });
    if (deleteControls(p.env.tree, 'alias', rel).length) wrong.push(`guard: "${deleteName('alias', rel)}" goes as safety comes back on`);
    if (rowCardIn(p.env.tree)) wrong.push(`the card, whose retry's failure was met with the control drawn, closes with its control: a new send starts unkept (${SAFETY_ADR} Amendment 2, items 3 and 5; review round 5, finding 23)`);
    if (p.focused.length !== before) wrong.push(`the close moves no focus (${SAFETY_ADR} Amendment 2, item 3); it moved to ${p.focused.slice(before).map(focusSeen).join(', ')}`);
  });
  assert(wrong.length === 0, `PS-P13 (${SAFETY_ADR} Amendment 2, items 3 and 5; review round 5, finding 23): ${wrong.join('; ')}`);
});

test('PS-P14: a 500 met with the control drawn, then Try again: safety on while the retry is out keeps the card, and the retry\'s 500 stands until Esc puts focus on the card\'s head', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const busyWords = said(W().CH184, { property: 'alias' });
  const h2 = hold();
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }), answers: { remove: [R500, h2] } }, async (p) => {
    await press(p, deleteControls(p.env.tree, 'alias', rel)[0], `"${deleteName('alias', rel)}"`);
    await confirmDelete(p, 'alias', 'PS-P14');
    await calm(p);
    await calm(p);
    const pan = panelOf(rowCardIn(p.env.tree));
    const again = pan && buttonNamed(pan.alert, W().X33[0]);
    assert(again, `PS-P14: guard: the 500's panel offers "${W().X33[0]}"`);
    await press(p, again, W().X33[0]);
    assert(calls(p, 'remove').length === 2, `PS-P14: guard: Try again sends the delete again; got ${calls(p, 'remove').length}`);
    await resafe(p, { role: 'owner', version: 2 });
    if (deleteControls(p.env.tree, 'alias', rel).length) wrong.push(`guard: "${deleteName('alias', rel)}" goes as safety comes back on`);
    const card = confirmCardOf(p.env.tree, 'alias');
    if (!card || !buttonsIn(card).some((x) => flat(vtext(x)) === busyWords)) wrong.push(`the card, its retried delete out, stays when its control goes, reading "${busyWords}" (CH184) (${SAFETY_ADR} Amendment 2, items 2 and 5; review round 5, finding 24); the row card reads ${show(rowCardIn(p.env.tree) && flat(vtext(rowCardIn(p.env.tree))).slice(0, 120))}`);
    h2.release(R500);
    await calm(p);
    await calm(p);
    const pan2 = panelOf(rowCardIn(p.env.tree));
    if (!pan2 || !pan2.words.includes(W().CH52)) {
      wrong.push(`the retry's 500 (CH52) stands though the control has gone (${SAFETY_ADR} Amendment 2, item 2); got ${show(pan2)}`);
    } else {
      const before = p.focused.length;
      await key(p, pan2.alert, 'Escape', 'PS-P14: the panel');
      if (rowCardIn(p.env.tree)) wrong.push('Esc closes the card');
      const moved = p.focused.slice(before);
      if (!moved.length || !onCardHead(moved[moved.length - 1])) wrong.push(`Esc puts focus on the card's head (${SAFETY_ADR} Amendment 2, item 4); got ${moved.length ? focusSeen(moved[moved.length - 1]) : 'no focus'}`);
    }
  });
  assert(wrong.length === 0, `PS-P14 (${SAFETY_ADR} Amendment 2, items 2, 4 and 5; review round 5, finding 24): ${wrong.join('; ')}`);
});

test('PS-P15: alias\'s card, closed with its control while its dry run was out: a press once safety is off again runs a new dry run, whose answer the card lists; the old one\'s answer, a lock refusal, is dropped', async () => {
  const wrong = [];
  const rel = 'relationship type';
  const h = hold();
  // The card's first dry run is held; the next answers as the graph does.
  await withPage({ at: REL_PROPS, safety: unlocked('owner', { version: 1 }), answers: { dry: [h, null] } }, async (p) => {
    await press(p, deleteControls(p.env.tree, 'alias', rel)[0], `"${deleteName('alias', rel)}"`);
    await calm(p);
    await resafe(p, { role: 'owner', version: 2 });
    await calm(p);
    assert(!deleteControls(p.env.tree, 'alias', rel).length && !rowCardIn(p.env.tree), `PS-P15: guard: safety comes on, "${deleteName('alias', rel)}" goes, and the card, reading its dry run, closes with it`);
    await resafe(p, unlocked('owner', { version: 3 }));
    await calm(p);
    assert(deleteControls(p.env.tree, 'alias', rel).length && !rowCardIn(p.env.tree) && calls(p, 'dry').length === 1, `PS-P15: guard: safety goes off again, the control is back, no card stands, and the first dry run is still the only one; got ${calls(p, 'dry').length}`);
    await press(p, deleteControls(p.env.tree, 'alias', rel)[0], `"${deleteName('alias', rel)}"`);
    h.release(refused(409, 'firmware-concept', { input: 'property' }));
    await calm(p);
    await calm(p);
    await calm(p);
    if (calls(p, 'dry').length !== 2) wrong.push(`the press runs a new dry run (${SAFETY_ADR} Amendment 2, item 3: "a later press runs a new dry run"; review round 10, finding 31); got ${calls(p, 'dry').length} dry runs in all`);
    const pan = panelOf(rowCardIn(p.env.tree));
    if (pan) wrong.push(`the old dry run's answer, a lock refusal, is dropped: no panel stands with safety off (review round 10, finding 31); got ${show(pan.words.slice(0, 160))}`);
    const card = confirmCardOf(p.env.tree, 'alias');
    if (!card || !buttonNamed(card, fill(W().CH59, { name: 'alias' }))) wrong.push(`the card lists the new dry run's answer, with "${fill(W().CH59, { name: 'alias' })}" (CH59); got ${show(rowCardIn(p.env.tree) && flat(vtext(rowCardIn(p.env.tree))).slice(0, 160))}`);
    if (calls(p, 'remove').length) wrong.push('nothing is deleted');
  });
  assert(wrong.length === 0, `PS-P15 (${SAFETY_ADR} Amendment 2, item 3; review round 10, finding 31): ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #18: a concept's properties${NL}`);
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
