'use strict';
/**
 * tapestry-explorer-change #16: a property's values from a concept, on a concept's Properties tab, rendered in Node
 * from the outside. The row's control ("Choose a concept" CH200, "Stop taking values from {source}" CH201), the chooser
 * card (CH202, CH203), the sends (CH204, CH205), the toasts (CH206 to CH211), the panel at the top of the card (CH212 to
 * CH218), the change card's lock on a row with a source (CH219) and its enumerated-field panel (CH310), focus, one open
 * thing, the narrow order, and the files and looks.
 *
 * Story:   engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.md
 * ADR:     engineering-team/decisions/tapestry-explorer-change/0016-a-propertys-values-from-a-concept.md
 * Plan:    engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.test-plan.md
 * Drawing: product-team/guides/tapestry-explorer-wireframes-phase2/Properties.dc.html (states 14 to 17 are this story's)
 *
 * Stack-free. The harness is test/tapestry-explorer-properties.test.js's (story 18's), copied as each page suite copies
 * them, with its fake graph grown by what this story reads and sends. fetch answers, by kind, story 18's ('page',
 * 'properties', 'facts', 'author', 'add', 'update', 'dry', 'remove', 'elements', 'marks') and:
 *   - 'facts' now gives each property holdsReference (ADR Decision 3): 'one' for text, 'list' for a list of text, else
 *     null;
 *   - 'concepts'     GET  list-concepts with no concept   the chooser's rows, each with asSource (ADR Decision 4)
 *   - 'enumerate'    POST enumerate                     enumerated (values.forProperty from G.forProperty), or
 *                                                       already-enumerated when the property has that source
 *   - 'unenumerate'  POST unenumerate                   unenumerated, or not-enumerated when it has none
 *
 * dog (tk-dog) is story 18's, with two more rows: coat (text, no source: the drawing's coat) and age (a whole number).
 * Its rows: breed (text, its values from dog breed), microchip (another author's node), name (marked, required, no
 * source), owner (a group) with phone and email (text) under it, toys (a list of text, no source), stray (outside the
 * writes' tree), coat, age. The chooser's rows: cat, coat color, dog, dog breed, hair color (asSource null); graph
 * context and word (reserved-source); loner and twin (no-superset). Concept keys are 36 characters, so the chooser's
 * cut to 8 shows.
 *
 *   VP1  the owner and an admin, on dog: "Choose a concept" under "No concept" on coat, toys, name, phone and email;
 *        "Stop taking values from dog breed" under breed's link; none on the primary property, owner, age, microchip and
 *        stray; each with CH200's or CH201's accessible name, a text control, one copy, in the values cell
 *        (explorer-cell-control, .explorer-property-stack, .explorer-property-text first)
 *   VP2  no values control for any other reader, on firmware's concept, on another author's, while the facts read is
 *        out, or after it failed; firmware's concept reads CH335 (CH162's place since firmware-safety-switch #3)
 *   VP3  "Choose a concept" opens the chooser card in a row of its own under coat's (state 15): an h4 CH202, the
 *        filter box focused, the read list-concepts?pov=everyone&limit=200 made on opening and not before, the rows whose
 *        asSource is null in the read's order, each its name and key cut to 8 in mono, CH203 under them; the control
 *        aria-expanded and explorer-control-open
 *   VP4  the filter keeps the rows whose name holds the text, case aside
 *   VP5  Esc in the chooser and the control again close it, send nothing, and focus returns to "Choose a concept"
 *   VP6  choosing: the card closes; CH204 with aria-disabled, inert, and Change and Delete inert, while it goes; one
 *        POST { property, source }; then the re-read, breed-like row (state 16), focus on CH201, the toast CH206 with
 *        CH208 in its three forms (none for 0), CH209 to the Elements tab (no choice), "See the change", Close
 *   VP7  already-enumerated: the toast CH207, naming the answer's source, Close alone; focus on CH201
 *   VP8  stopping: CH205 with aria-disabled while it goes; one POST { property }; unenumerated CH210 with "See the
 *        change", focus on CH200; not-enumerated CH211
 *   VP9  a refused choice: the panel at the top of the card (state 17), role alert, after the caption's lines and before
 *        the table, titled CH212, reading by code CH214 (keywords in mono), CH215, CH216, CH217, CH218, CH47, CH192,
 *        CH51; re-reads where ADR Decision 9 says; focus back on the control
 *   VP10 a refused stop is titled CH213; unreached reads CH52 with Try again resending the same call; any other code
 *        CH43 with CH54; the panel goes on the next send and when a card opens
 *   VP11 no page shows an operation's own words, a design number or a command name
 *   VP12 one open thing: the chooser closes the add form and a change card, and they close it
 *   VP13 the change card on breed: the type as plain text with CH219, no CH168 radios; Required and Description open;
 *        on coat, an enumerated-field refusal reads CH310 under CH190, naming the source, and re-reads
 *   VP14 the values control stands after the field name and before the sixth column, and after the copy under the
 *        name, so the tab order is the guide's at both widths
 *   VP15 the files, props and looks: ConceptChooserCard.jsx, ChooserShell's inline, explorer.css to Properties.dc.html
 *        (cited by line) with the four chooser rules scoped to .explorer-chooser-inline and the floating ones unchanged;
 *        no motion; nothing red
 *
 * EXPECTED at Test Design: VP1 at the missing values controls; VP2 passes today and stays a guard (it fails only if
 * the build shows a values control where criterion 1 says none); VP3 to VP12 at the first values control ("Choose a
 * concept" on coat, or "Stop taking values from dog breed" on breed); VP13 at the CH168 radios breed's card still
 * shows; VP14 at the missing control; VP15 at the missing file, prop and CSS rules (the floating chooser's rules and
 * the drawing's cited lines all hold).
 *
 * Story firmware-safety-switch #3, the switch and firmware's controls in the Explorer
 * (engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md; ADR
 * firmware-safety-switch/0003; plan 3-explorer-switch-and-firmware-controls.test-plan.md, "Existing suites: new cases
 * and re-aims"), retires CH162 and re-aims VP2: on firmware's concept, with no safety value (the default, locked), the
 * card reads CH335 in CH162's place. Only the sentence: the plan asks the line that follows it in
 * tapestry-explorer-properties PP2. open() takes o.safety, as the other page suites do: the stand-in for ExplorerPage
 * then wraps its outlet in FirmwareSafetyContext.Provider with the value { ...DEFAULT_SAFETY, ...o.safety }, loading
 * FirmwareSafetyContext.jsx only then. No case here passes one yet.
 *
 * EXPECTED NOW (pre-implementation): VP2 fails at firmware's concept, which reads CH162 where CH335 stands. Every other
 * case passes.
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
const DRAWING = path.join(ROOT, 'product-team/guides/tapestry-explorer-wireframes-phase2/Properties.dc.html');
const ADR = 'ADR tapestry-explorer-change/0016';
// Story firmware-safety-switch #3: the safety context, loaded only by a case that passes a safety value.
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const SAFETY_ADR = 'ADR firmware-safety-switch/0003';
const STORY18 = 'ADR tapestry-explorer-change/0018';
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
    CH43: one('CH43'), CH47: one('CH47'), CH50: words('CH50'), CH51: one('CH51'), CH52: one('CH52'), CH53: words('CH53'), CH506: one('CH506'), CH507: one('CH507'),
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
    CH200: words('CH200'), CH201: words('CH201'), CH202: one('CH202'), CH203: one('CH203'), CH204: one('CH204'), CH205: one('CH205'),
    CH206: one('CH206'), CH207: one('CH207'), CH208: words('CH208'), CH209: one('CH209'), CH210: one('CH210'), CH211: one('CH211'),
    CH212: one('CH212'), CH213: one('CH213'), CH214: one('CH214'), CH215: one('CH215'), CH216: one('CH216'), CH217: one('CH217'),
    CH218: one('CH218'), X43: one('X43'), X84: one('X84'),
    // ADR 0016's "Decisions for the owner" 3 and 4, approved as drafted; the words file holds them once the Implementer
    // adds them (test/tapestry-explorer-change-lib.test.js CW12 holds the file to the same text).
    CH219: '{property} takes its values from **{source}**, so it stays {type}. Stop taking values from **{source}** first to change what {property} holds.',
    CH310: '{property} takes its values from **{source}**, chosen by another change while this page was open, so it must hold text or a list of text. Stop taking values from **{source}** first, then change what {property} holds.',
    CH208atLeast: 'At least {n} elements of **{concept}** hold a value of {property} that names no element of **{source}**. No element changed.',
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
    { path: ['coat'], type: 'string' },
    { path: ['age'], type: 'integer' },
  ]);
  concept('tk-cat', 'cat', 'cat', AS.another, false, [{ path: ['breed'], type: 'string', author: OTHER, own: false }]);
  concept('tk-rel', 'relationship type', 'relationshipType', AS.assistant, true, [{ path: ['alias'], type: 'string', required: true }]);
  concept('tk-mine', 'kennel', 'kennel', AS.owner, false, [{ path: ['size'], type: 'integer' }]);
  concept('tk-nobody', 'barn', 'barn', AS.none, false, [{ path: ['roof'], type: 'string' }]);
  concept('tk-bird', 'bird', 'bird', AS.assistant, false, [{ path: ['wings'], type: 'integer' }]);
  return { concepts, changes: 0, report: report(), hold: 3, forProperty: 0, beyond: false, chooser: CHOOSER.slice() };
}
/** list-concepts' rows for the chooser, in its order (by name), each with asSource (ADR 0016 Decision 4). */
const choiceRow = (k, name, asSource) => ({ tapestryKey: k, name, address: `39998:${AUTHOR}:${name.replace(/ /g, '')}`, author: AUTHOR, own: true, names: { singular: name, plural: null }, hasSuperset: asSource !== 'no-superset', description: null, asSource });
const CHOOSER = [
  choiceRow('3f2a9c01-0000-4000-8000-00000000c001', 'cat', null),
  choiceRow('7b14e0d2-0000-4000-8000-00000000c002', 'coat color', null),
  choiceRow('5e0c8b3a-0000-4000-8000-00000000c003', 'dog', null),
  choiceRow('9c03a6f4-0000-4000-8000-00000000c004', 'dog breed', null),
  choiceRow('6d1e2f30-0000-4000-8000-00000000c005', 'graph context', 'reserved-source'),
  choiceRow('b81f4c6e-0000-4000-8000-00000000c006', 'hair color', null),
  choiceRow('4a5b6c7d-0000-4000-8000-00000000c007', 'loner', 'no-superset'),
  choiceRow('8e9f0a1b-0000-4000-8000-00000000c008', 'twin', 'no-superset'),
  choiceRow('c2d3e4f5-0000-4000-8000-00000000c009', 'word', 'reserved-source'),
];
const COAT_COLOR = CHOOSER[1];
const HAIR_COLOR = CHOOSER[5];
const holdsOf = (p) => (p.type === 'string' ? 'one' : p.type === 'array' && p.itemsType === 'string' ? 'list' : null);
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

function enumerateAnswer(G, call) {
  const b = call.body || {};
  const c = [...G.concepts.values()].find((x) => propOf(x, b.property));
  if (!c) return refused(404, 'unknown-property', { input: 'property' });
  const p = propOf(c, b.property);
  const src = G.chooser.find((r) => r.tapestryKey === b.source);
  if (!src) return refused(404, 'unknown-concept', { input: 'source' });
  const base = { property: answerProp(c, p), source: { concept: src.tapestryKey, name: src.name, superset: `${src.tapestryKey}-superset` }, allowed: { count: 4, elements: [], more: false }, caughtUp: CAUGHT0, filledIn: [], elements: G.report, letterOutOfDate: false, cacheOutOfDate: false };
  const values = { judged: 3, notAllowed: { count: G.forProperty, elements: [] }, limit: 10000, beyond: G.beyond, forProperty: { field: `${c.oKey}.${p.path.join('.')}`, count: G.forProperty } };
  if (p.source && p.source.tapestryKey === src.tapestryKey) return ok({ outcome: 'already-enumerated', ...base, values, change: null });
  p.enumerates = { superset: `${src.tapestryKey}-superset`, concept: src.tapestryKey };
  p.source = { tapestryKey: src.tapestryKey, name: src.name };
  return ok({ outcome: 'enumerated', ...base, values, change: change(G, 'enumerate') });
}
function unenumerateAnswer(G, call) {
  const b = call.body || {};
  const c = [...G.concepts.values()].find((x) => propOf(x, b.property));
  if (!c) return refused(404, 'unknown-property', { input: 'property' });
  const p = propOf(c, b.property);
  if (!p.source) return ok({ outcome: 'not-enumerated', property: answerProp(c, p), source: null, change: null });
  const source = { concept: p.source.tapestryKey, name: p.source.name, superset: p.enumerates.superset };
  p.source = null;
  p.enumerates = null;
  return ok({ outcome: 'unenumerated', property: answerProp(c, p), source, change: change(G, 'unenumerate') });
}
function defaultAnswer(G, call) {
  const q = call.query;
  if (call.kind === 'concepts') return ok({ pov: POV, kept: G.chooser.length, leftOut: 0, counted: false, concepts: G.chooser.map((r) => ({ ...r })), cursor: null });
  if (call.kind === 'enumerate') return enumerateAnswer(G, call);
  if (call.kind === 'unenumerate') return unenumerateAnswer(G, call);
  const c = G.concepts.get(q.get('concept') || q.get('node'));
  if (call.kind === 'page') return c ? ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [rowOfConcept(c)], cursor: null }) : refused(404, 'unknown-node');
  if (call.kind === 'properties') {
    if (!c) return refused(404, 'unknown-node', { input: 'concept' });
    const rows = c.props.map((p) => listRow(c, p));
    return ok({ concept: c.key, pov: POV, total: rows.length, properties: rows, schemaFields: { read: true, withNoNode: c.withNoNode.slice() }, cursor: null });
  }
  if (call.kind === 'facts') {
    if (!c) return refused(404, 'unknown-node');
    const props = c.props.filter((p) => !p.primary && !p.outside).map((p) => ({ property: p.key, name: p.name, path: p.path, type: p.type, required: p.required, description: p.description, marked: p.marked, enumerates: p.enumerates, holdsReference: holdsOf(p) }));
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
    if (op === 'enumerate') return 'enumerate';
    if (op === 'unenumerate') return 'unenumerate';
    return null;
  }
  if (op === 'list-concepts' && q.get('concept')) return 'page';
  if (op === 'list-concepts') return 'concepts';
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

// ── focus, opening dog's Properties tab ──────────────────────────────────────────────────────────────────────────

/**
 * Give each ref a node; focus() records the element it was given to, in p.focused. Its offsetParent is null inside the
 * copy of a row's controls the window hides: .explorer-property-under when wide, .explorer-property-controls-col when
 * p.narrow (ADR Decision 6: focus goes to whichever copy is shown, the one with an offsetParent).
 */
function attachRefs(p, tree) {
  const hiddenBy = p.narrow ? 'explorer-property-controls-col' : 'explorer-property-under';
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
  return [SECRET, 'graph add-property', 'graph update-property', 'graph remove-property', 'graph enumerate', 'graph unenumerate', 'unenumerate'].filter((w) => s.includes(w))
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

// ── reading the CSS (story 18's) ─────────────────────────────────────────────────────────────────────────────────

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

// ── this story's readers ─────────────────────────────────────────────────────────────────────────────────────────

const chooseName = (property, concept = 'dog') => fill(W().CH200[1], { property, concept });
const stopName = (property, source, concept = 'dog') => fill(W().CH201[1], { property, concept, source });
const isValuesName = (property) => (n) => n === chooseName(property) || (n.startsWith('Stop taking values from ') && n.endsWith(` for ${property}, a property of dog`));
/** The values controls of a row: "Choose a concept" or "Stop taking values from {source}", by accessible name. */
const valuesControls = (tree, property) => { const r = rowNamed(tree, property); return r ? buttonsIn(r.node).filter((b) => isValuesName(property)(nameOf(b))) : []; };
const valuesControl = (tree, property) => valuesControls(tree, property)[0] || null;
const chooserOf = (tree, property) => formTitled(tree, said(W().CH202, { property }));
const filterOf = (card) => (card ? visibleAll(card, (x) => x.type === 'input')[0] || null : null);
/** The chooser's rows: each button in its list, as [name, key] from its two parts. */
function choiceRows(card) {
  if (!card) return [];
  const ul = visibleAll(card, (x) => x.type === 'ul')[0];
  return ul ? buttonsIn(ul) : [];
}
const choiceNamed = (card, name) => choiceRows(card).find((b) => strings(b)[0] === name) || null;
const topFailure = (tree) => { const c = tableCard(tree); return c ? visibleAll(c, (x) => hasClass(x, 'explorer-properties-failure'))[0] || null : null; };
const posts = (p, kind) => p.f.calls.filter((c) => c.kind === kind);

async function openChooser(p, property, what) {
  const b = valuesControl(p.env.tree, property);
  assert(b && nameOf(b) === chooseName(property), `${what}: ${property}'s row holds "${W().CH200[0]}", named "${chooseName(property)}" (CH200); the row reads ${show(rowNamed(p.env.tree, property) && rowNamed(p.env.tree, property).text)}`);
  await press(p, b, `"${chooseName(property)}"`);
  const card = chooserOf(p.env.tree, property);
  assert(card, `${what}: "${W().CH200[0]}" opens the card titled "${said(W().CH202, { property })}" (CH202)`);
  return card;
}
async function chooseIn(p, property, name, what) {
  const row = choiceNamed(chooserOf(p.env.tree, property), name);
  assert(row, `${what}: the chooser lists ${name}`);
  return press(p, row, `the chooser's row ${name}`);
}
async function stopOn(p, property, source, what) {
  const b = valuesControl(p.env.tree, property);
  assert(b && nameOf(b) === stopName(property, source), `${what}: ${property}'s row holds "${fill(W().CH201[0], { source })}", named "${stopName(property, source)}" (CH201)`);
  return press(p, b, `"${stopName(property, source)}"`);
}

// ── VP1 and VP2: who sees what (criterion 1; Decision 6) ─────────────────────────────────────────────────────────

test('VP1: the owner and an admin see "Choose a concept" on text and lists of text with no source, "Stop taking values from dog breed" on breed, none on the rest; one text control in the values cell', async () => {
  for (const role of ['owner', 'admin']) {
    await withPage({ role }, async (p) => {
      const wrong = [];
      const tree = p.env.tree;
      assert(rowNamed(tree, 'coat') && rowNamed(tree, 'breed'), `VP1 (${role}): dog's Properties tab shows coat's and breed's rows (the path under test ran)`);
      for (const prop of ['coat', 'toys', 'name', 'phone', 'email']) {
        const c = valuesControls(tree, prop);
        if (c.length !== 1 || nameOf(c[0]) !== chooseName(prop) || flat(vtext(c[0])) !== W().CH200[0]) wrong.push(`${prop}: one "${W().CH200[0]}" named "${chooseName(prop)}" (CH200); got ${show(c.map((b) => [flat(vtext(b)), nameOf(b)]))}`);
      }
      const s = valuesControls(tree, 'breed');
      if (s.length !== 1 || nameOf(s[0]) !== stopName('breed', 'dog breed') || flat(vtext(s[0])) !== fill(W().CH201[0], { source: 'dog breed' })) wrong.push(`breed: one "${fill(W().CH201[0], { source: 'dog breed' })}" named "${stopName('breed', 'dog breed')}" (CH201); got ${show(s.map((b) => [flat(vtext(b)), nameOf(b)]))}`);
      for (const prop of ['dog', 'owner', 'age', 'microchip', 'stray']) {
        const r = rowNamed(tree, prop);
        const any = r ? buttonsIn(r.node).filter((b) => /^(Choose a concept|Stop taking values)/.test(nameOf(b)) || /^(Choose a concept|Stop taking values)/.test(flat(vtext(b)))) : [];
        if (any.length) wrong.push(`${prop}: no values control (${prop === 'dog' ? 'the primary property' : prop === 'owner' ? 'a group' : prop === 'age' ? 'a whole number' : prop === 'microchip' ? 'another author\'s node' : 'outside the writes\' tree'}); got ${show(any.map(nameOf))}`);
      }
      const coat = valuesControl(tree, 'coat');
      if (coat) {
        const up = pathTo(tree, coat) || [];
        const cell = up.filter((y) => isDataCell(y)).pop();
        if (!cell || !hasClass(cell, 'explorer-cell-control') || hasClass(cell, 'explorer-property-controls-col')) wrong.push('the control stands in the "Takes its values from" cell, td.explorer-cell-control, not the sixth column');
        const stack = up.find((y) => hasClass(y, 'explorer-property-stack'));
        if (!stack) wrong.push('the cell holds .explorer-property-stack (drawing lines 319 to 324)');
        else {
          const txt = visibleAll(stack, (x) => hasClass(x, 'explorer-property-text'))[0];
          if (!txt || flat(vtext(txt)) !== W().X118[2] || order(tree, txt) > order(tree, coat)) wrong.push(`the stack holds "${W().X118[2]}" (X118) in .explorer-property-text, then the control`);
        }
        if (coat.props['data-ds'] === 'Button' || !hasClass(coat, 'explorer-text-control')) wrong.push('a text control, explorer-text-control, not the filled Button');
        if (coat.props['aria-expanded'] !== false && coat.props['aria-expanded'] !== 'false') wrong.push('"Choose a concept" has aria-expanded false while its card is shut');
      }
      const breed = valuesControl(tree, 'breed');
      const link = breed && (pathTo(tree, breed) || []).find((y) => hasClass(y, 'explorer-property-stack'));
      if (breed && (!link || !linkNamed(link, 'dog breed'))) wrong.push('breed\'s stack keeps the link to dog breed, then the control (drawing lines 261 to 265)');
      assert(wrong.length === 0, `VP1 (${role}; story AC1; ADR 0016 Decision 6): ${wrong.join('; ')}`);
    });
  }
});

test('VP2: no values control for any other reader, on firmware\'s concept, on another author\'s, while the facts read is out, or after it failed', async () => {
  const none = (p) => buttonsIn(tableCard(p.env.tree) || p.env.tree).filter((b) => /^(Choose a concept|Stop taking values)/.test(nameOf(b)));
  const wrong = [];
  for (const role of ['signed-in', 'refused', null]) {
    await withPage({ role }, async (p) => {
      assert(rowNamed(p.env.tree, 'coat'), `VP2 (${role}): the table shows coat's row`);
      if (none(p).length) wrong.push(`${role}: none; got ${show(none(p).map(nameOf))}`);
    });
  }
  for (const k of ['tk-rel', 'tk-cat']) {
    await withPage({ at: conceptPath(k, 'properties') }, async (p) => {
      assert(propRows(p.env.tree).length, `VP2 (${k}): the table shows its rows`);
      if (none(p).length) wrong.push(`${k === 'tk-rel' ? 'firmware\'s concept' : 'another author\'s concept'}: none; got ${show(none(p).map(nameOf))}`);
      // Firmware's concept, with safety on (the default value, locked), says why in CH335, in CH162's place
      // (firmware-safety-switch #3, AC-9; ADR firmware-safety-switch/0003 § 3).
      const ch335 = said(W().CH335, { concept: 'relationship type' });
      if (k === 'tk-rel' && !flat(vtext(tableCard(p.env.tree) || p.env.tree)).includes(ch335)) wrong.push(`firmware's concept: CH335 under the caption, in CH162's place (${SAFETY_ADR} § 3): ${show(ch335)}; got the lines ${show(notesOf(p.env.tree))}`);
    });
  }
  const h = hold();
  await withPage({ answers: { facts: h } }, async (p) => {
    if (none(p).length) wrong.push('while describe-concept is out: none');
    h.release(null);
    await calm(p);
  });
  await withPage({ answers: { facts: R500 } }, async (p) => {
    if (none(p).length) wrong.push('after describe-concept failed: none');
  });
  assert(wrong.length === 0, `VP2 (story AC1; ADR 0016 Decision 6; CH335: story firmware-safety-switch #3 AC-9): ${wrong.join('; ')}`);
});

// ── VP3 to VP5: the chooser card (criterion 2; Decision 7) ───────────────────────────────────────────────────────

test('VP3: "Choose a concept" opens the chooser card under coat\'s row: CH202, the filter box focused, list-concepts read on opening, the rows enumerate takes with their keys cut to 8 in mono, CH203', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    if (posts(p, 'concepts').length) wrong.push(`no list-concepts read before the card opens; got ${posts(p, 'concepts').length}`);
    const card = await openChooser(p, 'coat', 'VP3');
    const tree = p.env.tree;
    const reads1 = posts(p, 'concepts');
    if (reads1.length !== 1 || !sameQuery(reads1[0], { pov: 'everyone', limit: '200' })) wrong.push(`one read, list-concepts?pov=everyone&limit=200; got ${show(reads1.map((c) => queryOf(c)))}`);
    const h4 = visibleAll(card, (x) => x.type === 'h4')[0];
    if (!h4 || flat(vtext(h4)) !== said(W().CH202, { property: 'coat' })) wrong.push(`the title is an h4 reading CH202; got ${show(h4 && h4.type)}`);
    if (card.type !== 'section' || !hasClass(card, 'explorer-row-card-box') || !hasClass(card, 'explorer-row-chooser') || !card.props['aria-labelledby']) wrong.push('a section.explorer-row-card-box.explorer-row-chooser, aria-labelledby its title');
    const coat = rowNamed(tree, 'coat');
    const tr = cardRowOf(tree, card);
    if (!tr || rowAfter(tree, coat.node) !== tr) wrong.push('the card stands in a tr.explorer-row-card right after coat\'s row');
    const box = filterOf(card);
    if (!box || !focusedOn(p, (x) => x.type === 'input' && x.props.id === box.props.id)) wrong.push('focus goes to the filter box');
    const rows = choiceRows(card).map((b) => strings(b));
    const want = CHOOSER.filter((r) => r.asSource === null).map((r) => [r.name, cut8(r.tapestryKey)]);
    if (show(rows.map((r) => [r[0], r[1]])) !== show(want.map((r) => [r[0], r[1].slice(0, 8)])) && show(rows.map((r) => [r[0], r[1]])) !== show(want)) wrong.push(`the rows whose asSource is null, in the read's order, each its name then its key cut to 8; got ${show(rows)}`);
    const keys = monoTexts({ props: {}, children: choiceRows(card) });
    if (keys.length !== want.length) wrong.push(`each key in mono; got ${show(keys)}`);
    const cap = visibleAll(card, (x) => hasClass(x, 'explorer-chooser-caption'))[0];
    if (!cap || flat(vtext(cap)) !== said(W().CH203, { property: 'coat' })) wrong.push(`CH203 under the rows; got ${show(cap && flat(vtext(cap)))}`);
    if (cap && bolds(cap).join('|') !== 'word') wrong.push('CH203\'s **word** in bold (boldWords)');
    const shell = visibleAll(card, (x) => hasClass(x, 'explorer-chooser'))[0];
    if (!shell || !hasClass(shell, 'explorer-chooser-inline')) wrong.push('the shell is .explorer-chooser.explorer-chooser-inline (ChooserShell inline)');
    const ctl = valuesControl(tree, 'coat');
    if (!ctl || (ctl.props['aria-expanded'] !== true && ctl.props['aria-expanded'] !== 'true') || !hasClass(ctl, 'explorer-control-open')) wrong.push('"Choose a concept" is aria-expanded and explorer-control-open while its card is open');
    assert(wrong.length === 0, `VP3 (story AC2; ADR 0016 Decision 7; drawing lines 329 to 349): ${wrong.join('; ')}`);
  });
});

test('VP4: the filter keeps the rows whose name holds the text, case aside', async () => {
  await withPage({}, async (p) => {
    await openChooser(p, 'coat', 'VP4');
    await type(p, filterOf(chooserOf(p.env.tree, 'coat')), 'COLOR');
    const got = choiceRows(chooserOf(p.env.tree, 'coat')).map((b) => strings(b)[0]);
    assert(show(got) === show(['coat color', 'hair color']), `VP4 (ADR 0016 Decision 7, "The filter"): "COLOR" keeps coat color and hair color; got ${show(got)}`);
  });
});

test('VP5: Esc in the chooser and the control again close it, send nothing, and focus returns to "Choose a concept"', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openChooser(p, 'coat', 'VP5');
    await key(p, filterOf(chooserOf(p.env.tree, 'coat')), 'Escape', 'the filter box');
    if (chooserOf(p.env.tree, 'coat')) wrong.push('Esc closes the card');
    if (!focusedOn(p, isNamed(chooseName('coat')))) wrong.push('Esc returns focus to "Choose a concept"');
    await openChooser(p, 'coat', 'VP5, again');
    await press(p, valuesControl(p.env.tree, 'coat'), 'the control again');
    if (chooserOf(p.env.tree, 'coat')) wrong.push('the control again closes the card');
    if (posts(p, 'enumerate').length) wrong.push('nothing is sent');
    assert(wrong.length === 0, `VP5 (ADR 0016 Decision 7, "Esc"): ${wrong.join('; ')}`);
  });
});

// ── VP6 to VP8: sending and the answers (criteria 2 to 4; Decision 8) ────────────────────────────────────────────

test('VP6: choosing coat color: CH204 inert while it goes, one POST { property, source }, the re-read, the stop control focused, the toast CH206 with CH208\'s forms, CH209, "See the change" and Close', async () => {
  const h = hold();
  const G0 = makeGraph();
  await withPage({ graph: G0, answers: { enumerate: h } }, async (p) => {
    const wrong = [];
    await openChooser(p, 'coat', 'VP6');
    const props0 = reads(p, 'properties').length;
    await chooseIn(p, 'coat', 'coat color', 'VP6');
    if (chooserOf(p.env.tree, 'coat')) wrong.push('choosing closes the card');
    const going = valuesControl(p.env.tree, 'coat') || buttonsIn(rowNamed(p.env.tree, 'coat').node).find((b) => flat(vtext(b)) === fill(W().CH204, { source: 'coat color' }));
    if (!going || flat(vtext(going)) !== fill(W().CH204, { source: 'coat color' }) || String(going.props['aria-disabled']) !== 'true' || going.props.disabled === true) wrong.push(`while it goes the control reads "${fill(W().CH204, { source: 'coat color' })}" (CH204), aria-disabled, not disabled (focus stays); got ${show(going && [flat(vtext(going)), going.props['aria-disabled'], going.props.disabled])}`);
    if (going) await press(p, going, 'the control while it goes');
    const ch = shownCopy(p, changeControls(p.env.tree, 'coat'));
    if (ch) await press(p, ch, 'Change coat while it goes');
    if (changeCardOf(p.env.tree, 'coat') || chooserOf(p.env.tree, 'coat')) wrong.push('while it goes, the row\'s presses open nothing');
    const sent = posts(p, 'enumerate');
    if (sent.length !== 1 || show(sent[0].body) !== show({ property: 'tk-dog-p-coat', source: COAT_COLOR.tapestryKey }) || !/json/i.test(String(sent[0].type))) wrong.push(`one JSON POST { property, source }; got ${show(sent.map((c) => c.body))}`);
    h.release(null);
    await calm(p);
    if (reads(p, 'properties').length <= props0) wrong.push('the tab reads again after the answer');
    const stop = valuesControl(p.env.tree, 'coat');
    if (!stop || nameOf(stop) !== stopName('coat', 'coat color')) wrong.push(`coat's row now reads coat color with "${fill(W().CH201[0], { source: 'coat color' })}" (drawing state 16); got ${show(stop && nameOf(stop))}`);
    if (!focusedOn(p, isNamed(stopName('coat', 'coat color')))) wrong.push('focus goes to "Stop taking values from coat color"');
    toastCheck(p, { sentence: said(W().CH206, { property: 'coat', source: 'coat color' }), change: 'tk-change-1', close: 'coat', tick: true, wrong, what: 'enumerated' });
    const t = toastOf(p.env.tree);
    if (t && linkNamed(t, said(W().CH209, { concept: 'dog' }))) wrong.push('no CH209 when no element holds a value the link does not allow');
    assert(wrong.length === 0, `VP6 (story AC2; ADR 0016 Decision 8): ${wrong.join('; ')}`);
  });
  for (const [count, beyond, form] of [[2, false, 0], [1, false, 1], [12000, true, 'atLeast']]) {
    const G = makeGraph();
    G.forProperty = count;
    G.beyond = beyond;
    await withPage({ graph: G }, async (p) => {
      const wrong = [];
      await openChooser(p, 'coat', `VP6 (${count})`);
      await chooseIn(p, 'coat', 'coat color', `VP6 (${count})`);
      const t = toastOf(p.env.tree);
      const v = { n: count.toLocaleString('en-US'), concept: 'dog', property: 'coat', source: 'coat color' };
      const more = said(form === 'atLeast' ? W().CH208atLeast : W().CH208[form], v);
      const want = `${said(W().CH206, { property: 'coat', source: 'coat color' })} ${more}`;
      if (!t || toastWords(t) !== want) wrong.push(`the toast's paragraph reads ${show(want)}; got ${show(t && toastWords(t))}`);
      const link = t && linkNamed(t, said(W().CH209, { concept: 'dog' }));
      if (!link) wrong.push(`the link "${said(W().CH209, { concept: 'dog' })}" (CH209)`);
      else {
        const u = new URL(String(link.props.href), `https://${HOST}`);
        if (u.pathname !== conceptPath('tk-dog', 'elements') || u.searchParams.has('choice')) wrong.push(`CH209 opens dog's Elements tab with no choice pressed; got ${link.props.href}`);
        const see = linkNamed(t, W().CH34);
        if (!see || order(p.env.tree, link) > order(p.env.tree, see)) wrong.push(`CH209 before "${W().CH34}"`);
      }
      // Each of CH187's forms in full: a prefix such as "2 elements o" is CH208's too (fixed after the build).
      if (t && W().CH187.some((form) => toastWords(t).includes(said(form, { n: count.toLocaleString('en-US'), concept: 'dog' })))) wrong.push('never CH187: the schema did not change');
      assert(wrong.length === 0, `VP6 (${count}${beyond ? ', beyond' : ''}; story AC3; ADR 0016 Decision 8; owner decision 4): ${wrong.join('; ')}`);
    });
  }
});

test('VP7: already-enumerated: the toast CH207 names the answer\'s source, with Close alone; focus on the stop control', async () => {
  const G = makeGraph();
  const twice = (call) => { enumerateAnswer(G, call); const a = enumerateAnswer(G, call); a.body.data.source.name = 'coat color'; return a; };
  await withPage({ graph: G, answers: { enumerate: twice } }, async (p) => {
    const wrong = [];
    await openChooser(p, 'coat', 'VP7');
    await chooseIn(p, 'coat', 'coat color', 'VP7');
    toastCheck(p, { sentence: said(W().CH207, { property: 'coat', source: 'coat color' }), change: null, close: 'coat', tick: false, wrong, what: 'already-enumerated' });
    if (!focusedOn(p, isNamed(stopName('coat', 'coat color')))) wrong.push('focus goes to "Stop taking values from coat color"');
    assert(wrong.length === 0, `VP7 (ADR 0016 Decision 8): ${wrong.join('; ')}`);
  });
});

test('VP8: stopping dog breed on breed: CH205 inert while it goes, one POST { property }, unenumerated CH210 and focus on "Choose a concept"; not-enumerated CH211', async () => {
  const h = hold();
  await withPage({ answers: { unenumerate: h } }, async (p) => {
    const wrong = [];
    await stopOn(p, 'breed', 'dog breed', 'VP8');
    const going = buttonsIn(rowNamed(p.env.tree, 'breed').node).find((b) => flat(vtext(b)) === fill(W().CH205, { source: 'dog breed' }));
    if (!going || String(going.props['aria-disabled']) !== 'true') wrong.push(`while it goes the control reads "${fill(W().CH205, { source: 'dog breed' })}" (CH205), aria-disabled`);
    if (going) await press(p, going, 'the control while it goes');
    const sent = posts(p, 'unenumerate');
    if (sent.length !== 1 || show(sent[0].body) !== show({ property: 'tk-dog-p-breed' })) wrong.push(`one POST { property }; got ${show(sent.map((c) => c.body))}`);
    h.release(null);
    await calm(p);
    toastCheck(p, { sentence: said(W().CH210, { property: 'breed', source: 'dog breed', concept: 'dog' }), change: 'tk-change-1', close: 'breed', tick: true, wrong, what: 'unenumerated' });
    if (!focusedOn(p, isNamed(chooseName('breed')))) wrong.push('focus goes to "Choose a concept" on breed');
    assert(wrong.length === 0, `VP8 (story AC4; ADR 0016 Decision 8): ${wrong.join('; ')}`);
  });
  const G = makeGraph();
  const twice = (call) => { unenumerateAnswer(G, call); return unenumerateAnswer(G, call); };
  await withPage({ graph: G, answers: { unenumerate: twice } }, async (p) => {
    const wrong = [];
    await stopOn(p, 'breed', 'dog breed', 'VP8 (not-enumerated)');
    toastCheck(p, { sentence: said(W().CH211, { property: 'breed' }), change: null, close: 'breed', tick: false, wrong, what: 'not-enumerated' });
    if (!focusedOn(p, isNamed(chooseName('breed')))) wrong.push('focus goes to "Choose a concept" on breed');
    assert(wrong.length === 0, `VP8 (not-enumerated; ADR 0016 Decision 8): ${wrong.join('; ')}`);
  });
});

// ── VP9 and VP10: refused (criterion 5; Decision 9) ──────────────────────────────────────────────────────────────

test('VP9: a refused choice reads in the panel at the top of the card: CH212, then the sentence by code; re-reads where Decision 9 says; focus back on the control', async () => {
  const cases = [
    ['refuses-references', () => refused(409, 'refuses-references', { input: 'property', keywords: ['enum'] }), () => said(W().CH214, { concept: 'dog', property: 'coat', keywords: 'enum' }), false, ['enum']],
    ['enumerated-elsewhere', (G) => (call) => { const c = G.concepts.get('tk-dog'); const pc = propOf(c, 'tk-dog-p-coat'); pc.source = { tapestryKey: HAIR_COLOR.tapestryKey, name: 'hair color' }; pc.enumerates = { superset: `${HAIR_COLOR.tapestryKey}-superset`, concept: HAIR_COLOR.tapestryKey }; return refused(409, 'enumerated-elsewhere', { input: 'property', node: { tapestryKey: HAIR_COLOR.tapestryKey, name: 'hair color', author: null } }); }, () => said(W().CH215, { property: 'coat', other: 'hair color' }), true, []],
    ['not-enumerable', () => refused(409, 'not-enumerable', { input: 'property', holds: 'number' }), () => said(W().CH216, { property: 'coat', type: W().X117[1] }), true, []],
    ['reserved-source', () => refused(409, 'reserved-source', { input: 'source' }), () => said(W().CH217, { property: 'coat', source: 'coat color' }), true, []],
    ['no-superset', () => refused(409, 'no-superset', { input: 'source' }), () => said(W().CH218, { property: 'coat', source: 'coat color' }), true, []],
    ['protected-concept', () => refused(403, 'protected-concept', { concepts: ['tk-dog'] }), () => said(W().CH47, { concept: 'dog' }), false, []],
    ['marked-field', () => refused(409, 'marked-field', { node: { tapestryKey: 'tk-dog-p-coat', name: 'coat', author: null } }), () => said(W().CH192, { property: 'coat', concept: 'dog' }), true, []],
    ['not-own-node', () => refused(409, 'not-own-node', { node: { tapestryKey: 'tk-dog-p-coat', name: 'coat', author: OTHER } }), () => fill(W().CH51, { name: 'coat', 'public key': cut8(OTHER) }), true, []],
  ];
  for (const [what, answer, sentence, reread, mono] of cases) {
    const G = makeGraph();
    await withPage({ graph: G, role: what === 'protected-concept' ? 'admin' : 'owner', answers: { enumerate: answer(G) } }, async (p) => {
      const wrong = [];
      await openChooser(p, 'coat', `VP9 (${what})`);
      const props0 = reads(p, 'properties').length;
      await chooseIn(p, 'coat', 'coat color', `VP9 (${what})`);
      const box = topFailure(p.env.tree);
      const pan = box ? panelOf(box) : null;
      if (!box || !pan) wrong.push('an alert in .explorer-properties-failure at the top of the Properties card');
      else {
        if (pan.title !== said(W().CH212, { property: 'coat', source: 'coat color' })) wrong.push(`titled CH212; got ${show(pan.title)}`);
        if (!pan.words.includes(sentence())) wrong.push(`reads ${show(sentence())}; got ${show(pan.words)}`);
        for (const m of mono) if (!monoTexts(pan.alert).includes(m)) wrong.push(`${m} in mono`);
        const table = visibleAll(tableCard(p.env.tree), (x) => x.type === 'table')[0];
        const note = visibleAll(tableCard(p.env.tree), (x) => hasClass(x, 'explorer-properties-note')).pop();
        if (!table || order(p.env.tree, box) > order(p.env.tree, table)) wrong.push('before the table');
        if (!note || order(p.env.tree, note) > order(p.env.tree, box)) wrong.push('after the caption\'s lines (.explorer-properties-note, CH164 on dog)');
      }
      if ((reads(p, 'properties').length > props0) !== reread) wrong.push(reread ? 'the tab reads again' : 'no re-read');
      if (!focusedOn(p, (x) => isValuesName('coat')(nameOf(x)))) wrong.push(`focus returns to coat's values control; got ${show(lastFocus(p) && nameOf(lastFocus(p)))}`);
      if (what === 'enumerated-elsewhere') {
        const s = valuesControl(p.env.tree, 'coat');
        if (!s || nameOf(s) !== stopName('coat', 'hair color')) wrong.push(`coat's row now reads hair color with its stop control (drawing state 17); got ${show(s && nameOf(s))}`);
      }
      if (leaked(p.env.tree).length) wrong.push(`no operation's own words; got ${show(leaked(p.env.tree))}`);
      assert(wrong.length === 0, `VP9 (${what}; story AC5; ADR 0016 Decision 9; owner decision 5): ${wrong.join('; ')}`);
    });
  }
});

test('VP10: a refused stop is titled CH213; unreached reads CH52 with Try again resending the same call; any other code CH43 with CH54; the panel goes on the next send and when a card opens', async () => {
  const wrong = [];
  await withPage({ answers: { unenumerate: refused(409, 'not-own-node', { node: { tapestryKey: 'tk-dog-p-breed', name: 'breed', author: OTHER } }) } }, async (p) => {
    await stopOn(p, 'breed', 'dog breed', 'VP10');
    const pan = topFailure(p.env.tree) && panelOf(topFailure(p.env.tree));
    if (!pan || pan.title !== said(W().CH213, { property: 'breed', source: 'dog breed' })) wrong.push(`a refused stop is titled CH213; got ${show(pan && pan.title)}`);
    else if (!pan.words.includes(fill(W().CH51, { name: 'breed', 'public key': cut8(OTHER) }))) wrong.push(`not-own-node reads CH51; got ${show(pan.words)}`);
    await openChange(p, 'breed', 'VP10');
    if (topFailure(p.env.tree)) wrong.push('the panel goes when a card opens');
  });
  await withPage({ answers: { unenumerate: [R500, null] } }, async (p) => {
    await stopOn(p, 'breed', 'dog breed', 'VP10 (unreached)');
    const box = topFailure(p.env.tree);
    const pan = box && panelOf(box);
    const reloadBtn = box && buttonNamed(box, W().CH507);
    if (!pan || pan.title !== W().CH506 || !pan.words.includes(W().CH52) || !reloadBtn || buttonNamed(box, W().X33[0])) {
      wrong.push(`unreached reads CH506 and CH52 with "${W().CH507}" and no "${W().X33[0]}" in the top panel; got ${show(pan)}`);
    } else {
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try {
        await press(p, reloadBtn, 'Reload');
      } finally {
        global.window.location.reload = prevReload;
      }
      const sent = posts(p, 'unenumerate');
      if (reloads !== 1 || sent.length !== 1) wrong.push(`Reload calls reload once with no second request; reloads=${reloads} sent=${sent.length}`);
    }
  });
  await withPage({ answers: { enumerate: refused(409, 'tangled-tree') } }, async (p) => {
    await openChooser(p, 'coat', 'VP10 (another code)');
    await chooseIn(p, 'coat', 'coat color', 'VP10 (another code)');
    const pan = topFailure(p.env.tree) && panelOf(topFailure(p.env.tree));
    if (!pan || pan.title !== W().CH43 || !pan.words.includes(W().CH54)) wrong.push(`any other code: CH43 as title, CH54; got ${show(pan && [pan.title, pan.words])}`);
  });
  assert(wrong.length === 0, `VP10 (story AC5; ADR 0016 Decision 9): ${wrong.join('; ')}`);
});

test('VP11: no page shows an operation\'s own words, a design number or a command name, through a choice, a stop and their refusals', async () => {
  const wrong = [];
  for (const [what, answers, go] of [
    ['enumerated', {}, async (p) => { await openChooser(p, 'coat', 'VP11'); await chooseIn(p, 'coat', 'coat color', 'VP11'); }],
    ['unenumerated', {}, async (p) => stopOn(p, 'breed', 'dog breed', 'VP11')],
    ['refused, another code', { enumerate: refused(409, 'tangled-tree') }, async (p) => { await openChooser(p, 'coat', 'VP11'); await chooseIn(p, 'coat', 'coat color', 'VP11'); }],
    ['failed', { unenumerate: R500 }, async (p) => stopOn(p, 'breed', 'dog breed', 'VP11')],
  ]) {
    await withPage({ answers }, async (p) => {
      await go(p);
      if (leaked(p.env.tree).length) wrong.push(`${what}: ${show(leaked(p.env.tree))}`);
    });
  }
  assert(wrong.length === 0, `VP11 (the design guide, "A refusal"): ${wrong.join('; ')}`);
});

// ── VP12 to VP14: one open thing, the change card, the order (Decisions 7, 10 and 6) ─────────────────────────────

test('VP12: one open thing: the chooser closes the add form and a change card, and they close it, asking nothing', async () => {
  await withPage({}, async (p) => {
    const wrong = [];
    await openAdd(p, 'VP12');
    await openChooser(p, 'coat', 'VP12');
    if (addFormOf(p.env.tree)) wrong.push('opening the chooser closes the add form');
    await openChange(p, 'breed', 'VP12');
    if (chooserOf(p.env.tree, 'coat')) wrong.push('opening a change card closes the chooser');
    await openChooser(p, 'toys', 'VP12');
    if (changeCardOf(p.env.tree, 'breed')) wrong.push('opening the chooser closes a change card');
    await openAdd(p, 'VP12');
    if (chooserOf(p.env.tree, 'toys')) wrong.push('opening the add form closes the chooser');
    assert(wrong.length === 0, `VP12 (ADR 0016 Decision 7; ${STORY18} Decision 6): ${wrong.join('; ')}`);
  });
});

test('VP13: breed\'s change card shows its type as plain text with CH219, no CH168 radios, Required and Description open; coat\'s enumerated-field refusal reads CH310 under CH190 and re-reads', async () => {
  const wrong = [];
  await withPage({}, async (p) => {
    const card = await openChange(p, 'breed', 'VP13');
    if (typeRadios(card)) wrong.push('no CH168 radio buttons on a row with a source');
    const line = said(W().CH219, { property: 'breed', source: 'dog breed', type: W().X117[0] });
    if (!flat(vtext(card)).includes(line)) wrong.push(`the card reads ${show(line)} (CH219, owner decision 3)`);
    if (!flat(vtext(card)).includes(W().X117[0])) wrong.push(`the type as plain text, "${W().X117[0]}"`);
    if (!reqRadios(card) || !descInput(card)) wrong.push('Required and Description stay open');
  });
  const node = { tapestryKey: HAIR_COLOR.tapestryKey, name: 'hair color', author: null };
  await withPage({ answers: { update: refused(409, 'enumerated-field', { input: 'type', node }) } }, async (p) => {
    const card = await openChange(p, 'coat', 'VP13 (enumerated-field)');
    await choose(p, typeRadios(card)[W().X117[1]], 'number');
    const props0 = reads(p, 'properties').length;
    await save(p, 'coat', 'VP13');
    const pan = panelOf(changeCardOf(p.env.tree, 'coat'));
    if (!pan || pan.title !== said(W().CH190, { property: 'coat' })) wrong.push(`the card's panel titled CH190; got ${show(pan && pan.title)}`);
    else if (!pan.words.includes(said(W().CH310, { property: 'coat', source: 'hair color' }))) wrong.push(`it reads CH310 naming hair color; got ${show(pan.words)}`);
    if (reads(p, 'properties').length <= props0) wrong.push('the tab reads again');
  });
  assert(wrong.length === 0, `VP13 (ADR 0016 Decision 10; owner decision 3): ${wrong.join('; ')}`);
});

test('VP14: the values control stands after the field name and the copy under it, and before the sixth column, so the tab order is the guide\'s at both widths', async () => {
  for (const narrow of [false, true]) {
    await withPage({ narrow }, async (p) => {
      const wrong = [];
      const tree = p.env.tree;
      const v = valuesControl(tree, 'coat');
      assert(v, `VP14 (${narrow ? 'narrow' : 'wide'}): coat's row holds "${W().CH200[0]}"`);
      const row = rowNamed(tree, 'coat');
      const name = linksIn(row.cells[0])[0] || row.cells[0];
      const under = changeControls(tree, 'coat').find((b) => within(tree, b, 'explorer-property-under'));
      const col = changeControls(tree, 'coat').find((b) => within(tree, b, 'explorer-property-controls-col'));
      if (!(order(tree, name) < order(tree, v))) wrong.push('after the field name');
      if (!under || !(order(tree, under) < order(tree, v))) wrong.push('after the copy of Change and Delete under the name (narrow: name, Change, Delete, then the values control)');
      if (!col || !(order(tree, v) < order(tree, col))) wrong.push('before the sixth column\'s Change (wide: name, values control, Change, Delete)');
      if (valuesControls(tree, 'coat').length !== 1) wrong.push('one copy at every width');
      await openChooser(p, 'coat', 'VP14');
      await chooseIn(p, 'coat', 'coat color', 'VP14');
      if (!focusedOn(p, (x) => nameOf(x) === stopName('coat', 'coat color') && (pathTo(p.env.tree, x) || []).every((y) => !hasClass(y, narrow ? 'explorer-property-controls-col' : 'explorer-property-under')))) wrong.push('focus lands on the one copy, which the window shows');
      assert(wrong.length === 0, `VP14 (${narrow ? 'under 1024 px' : 'wide'}; story AC6; ADR 0016 Decision 6, "The control"): ${wrong.join('; ')}`);
    });
  }
});

// ── VP15: the files and the looks (criterion 6; Decision 12) ────────────────────────────────────────────────────

/**
 * The floating chooser's own value: from a rule whose selector is `.explorer .<last>` alone, as explorer.css writes the
 * shared chooser (story 8). A rule scoped to a card that holds a chooser (.explorer-chooser-inline, story 19's
 * .explorer-place-pick, any later one) is that card's, not the floating chooser's (changed when story 16 merged story 19).
 */
function floatingValue(rules, last, prop) {
  let v = null;
  for (const r of rules) {
    if (r.media !== null) continue;
    const hit = selectorsOf(r).some((s) => s === `.explorer .${last}`);
    if (!hit) continue;
    const d = r.body.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`));
    if (d) v = d[1].trim().replace(/\s+/g, ' ');
  }
  return v;
}

test('VP15: the files and props the ADR names, and explorer.css drawn to Properties.dc.html\'s CSS, the chooser\'s four rules scoped to .explorer-chooser-inline', () => {
  const src = (f) => (fs.existsSync(path.join(EXPLORER, f)) ? fs.readFileSync(path.join(EXPLORER, f), 'utf8') : null);
  const code = (f) => (src(f) || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const wrong = [];
  if (src('ConceptChooserCard.jsx') === null) wrong.push('ui/src/pages/explorer/ConceptChooserCard.jsx exists');
  else for (const piece of ['ChooserShell', 'inline', 'sourceChoices', 'h4', 'explorer-row-chooser', 'explorer-row-card-box', 'CH202', 'CH203']) if (!code('ConceptChooserCard.jsx').includes(piece)) wrong.push(`ConceptChooserCard.jsx uses ${piece}`);
  if (!/\binline\b/.test((code('Chooser.jsx').match(/function ChooserShell\(\{[^}]*\}/) || [''])[0])) wrong.push('ChooserShell takes inline');
  if (!/explorer-chooser-inline/.test(code('Chooser.jsx'))) wrong.push('ChooserShell draws .explorer-chooser-inline when inline');
  const table = code('PropertiesTable.jsx');
  for (const piece of ['/api/tapestry/graph/enumerate', '/api/tapestry/graph/unenumerate', 'ConceptChooserCard', 'explorer-properties-failure', 'CH204', 'CH205', 'propertyToast', 'propertyFailure']) if (!table.includes(piece)) wrong.push(`PropertiesTable.jsx uses ${piece}`);
  if (!/CH219/.test(code('ChangePropertyCard.jsx'))) wrong.push('ChangePropertyCard.jsx draws CH219');

  const rules = rulesOf(fs.readFileSync(CSS, 'utf8'));
  const I = 'explorer-chooser-inline';
  const want = [
    [{ last: ['explorer-row-chooser'] }, 'gap', ['var(--space-2)'], 'line 332 (the chooser\'s .pp-box)'],
    [{ last: ['explorer-properties-failure'] }, 'margin', ['0 var(--space-4) var(--space-4)'], 'line 60 (.pp-panel-top)'],
    [{ last: ['explorer-chooser-rows'], within: [I] }, 'max-height', ['352px'], 'line 65 (.pp-choices)'],
    [{ last: ['explorer-chooser-rows'], within: [I] }, 'margin', ['0'], 'line 65'],
    [{ last: ['explorer-chooser-row'], within: [I] }, 'gap', ['var(--space-3)'], 'line 66 (.pp-choice)'],
    [{ last: ['explorer-chooser-key'], within: [I] }, 'color', ['var(--text-body)', 'hsl(var(--foreground))'], 'lines 336 to 344'],
    [{ last: ['explorer-chooser-caption'], within: [I] }, 'margin', ['var(--space-2) 0 0'], 'line 347'],
    [{ last: [I] }, 'position', ['static'], 'Decision 12: the inline shell takes no position'],
    [{ last: [I] }, 'width', ['auto', '100%'], 'Decision 12: no width of its own'],
    [{ last: [I] }, 'padding', ['0'], 'Decision 12: no padding'],
    [{ last: [I] }, 'border', ['0', 'none'], 'Decision 12: no border'],
    [{ last: [I] }, 'box-shadow', ['none'], 'Decision 12: no shadow'],
  ];
  for (const [w, prop, values, cite] of want) {
    const got = valueFor(rules, w, prop);
    if (!values.includes(got)) wrong.push(`${show(w)} { ${prop}: ${values.join(' or ')} }, as Properties.dc.html ${cite}; got ${show(got)}`);
  }
  for (const [last, prop, value] of [['explorer-chooser-rows', 'max-height', '264px'], ['explorer-chooser-rows', 'margin', 'var(--space-2) 0'], ['explorer-chooser-row', 'gap', 'var(--space-2)'], ['explorer-chooser-key', 'color', 'var(--text-muted)'], ['explorer-chooser-caption', 'margin', '0'], ['explorer-chooser', 'position', 'absolute'], ['explorer-chooser', 'width', '400px']]) {
    if (floatingValue(rules, last, prop) !== value) wrong.push(`the floating .${last} keeps { ${prop}: ${value} } (Decision 12: "leaves the floating chooser as it is"); got ${show(floatingValue(rules, last, prop))}`);
  }
  if (!rules.some((r) => !r.media && /\.explorer-text-control\[aria-disabled="true"\]/.test(r.sel))) wrong.push('.explorer-text-control[aria-disabled="true"] stands (drawing line 17)');
  const own = rules.filter((r) => /explorer-row-chooser|explorer-chooser-inline|explorer-properties-failure/.test(r.sel));
  if (own.some((r) => /transition|animation/.test(r.body))) wrong.push('no motion');
  const red = own.filter((r) => /destructive|tone-red|#[0-9a-f]{3,6}\b|rgb\((?!var\()/i.test(r.body));
  if (red.length) wrong.push(`nothing red and no colour literal in the new rules (the failure panel's red is the shared panel's): ${red.map((r) => r.sel).join(', ')}`);
  const drawing = fs.readFileSync(DRAWING, 'utf8').split(NL);
  for (const [n, s] of [
    [17, '.tc:disabled,.tc[aria-disabled="true"]{color:hsl(var(--muted-foreground));cursor:default}'],
    [60, '.pp-panel-top{margin:0 var(--space-4) var(--space-4)}'],
    [65, '.pp-choices{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;max-height:352px;overflow-y:auto}'],
    [66, '.pp-choice{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3)'],
    [332, '<section aria-labelledby="pp-cc-t" class="pp-box" style="gap: var(--space-2);">'],
    [333, '<h4 id="pp-cc-t" class="body"'],
    [337, 'style="color: hsl(var(--foreground));"'],
    [347, '<p class="caption" style="margin: var(--space-2) 0 0;">'],
  ]) if (!String(drawing[n - 1]).includes(s)) wrong.push(`Properties.dc.html line ${n} no longer holds ${show(s)}`);
  assert(wrong.length === 0, `VP15 (story AC6; ADR 0016 Decisions 7 and 12, Implementation notes "Page"): ${wrong.join('; ')}`);
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #16: a property's values from a concept${NL}`);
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
