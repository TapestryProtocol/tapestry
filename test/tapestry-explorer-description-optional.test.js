'use strict';
/**
 * tapestry-explorer-change #6: make a required description optional. In the form of a new element of a concept whose
 * JSON Schema requires `description`, the line under the Description input reads CH18 and then the text control CH19,
 * which calls graph update-property with { property, required: false } on the concept's description property, asking
 * nothing first. CH70 (another author's concept, or the owner's key) and CH71 (a firmware concept; CH332 and its lock
 * line since firmware-safety-switch #3) stand in the control's place where update-property would refuse every time.
 * Rendered in Node from the outside.
 *
 * Story: engineering-team/stories/tapestry-explorer-change/6-make-a-required-description-optional.md
 * ADR:   engineering-team/decisions/tapestry-explorer-change/0006-make-a-required-description-optional.md
 * Plan:  engineering-team/stories/tapestry-explorer-change/6-make-a-required-description-optional.test-plan.md
 *
 * Stack-free. The harness is test/tapestry-explorer-name-taken.test.js's (story 5's, itself story 4's with the hidden
 * attribute counted as unseen and the lookup's pause waited out), copied as each page suite copies it, with these
 * changes: graph lookup-name finds no match unless a test gives one (DO16), so the form is story 4's; the fake graph's
 * concepts are built from
 * a few facts each (whether the JSON Schema requires a description, whether a description property node stands,
 * firmware or not, and who made the concept), and describe-concept answers from those facts; fetch also answers
 * describe-properties ('author', GET) with the concept's author on record, and update-property ('update', POST), which
 * takes description out of the concept's required fields, so the re-read after it shows the new JSON Schema.
 *
 * The fake graph, from the guide's drawing (DescriptionOptional): dog, whose JSON Schema requires name, slug, weight and
 * description, made by this instance's assistant, with Bella, Daisy and Max (Max another author's); its fields in path
 * order description, breed (a chooser over breed's elements), born, weight and goodBoy. Two firmware fixtures (ADR
 * 0006 Decision 3 and Implementation notes: no live graph has either case): json data type, whose JSON Schema requires
 * a description and which has a description property node (CH332, CH71 before firmware-safety-switch #3); and property
 * tree graph, whose JSON Schema requires a description with no description property node (no Description input, so no
 * offer). A test changes who made dog
 * through makeGraph({ dog: { author } }): the owner's own key (CH70 reads "The instance's owner", design decision 12),
 * another author's key (CH70 reads the key cut to 8), or none (CH18 alone, owner's approval 2026-12-15).
 *
 *   DO1  the offer: the Description input's aria-describedby names one line reading CH18, the concept bold, then CH19,
 *        a text control (explorer-text-control, type button) right after the input in the tab order; the note in
 *        .explorer-field-note, the input not marked invalid; one describe-properties read, of the concept's header
 *   DO2  the author read: while it is out CH18 stands alone and the control joins it when it answers; a failed read,
 *        and a concept with no author recorded, leave CH18 alone; a 401 goes to the gate
 *   DO3  no line, no "· required" and no author read for a concept that does not require a description; no
 *        Description input and no offer for a concept whose JSON Schema requires one with no description property node
 *   DO4  CH70 in the control's place, no control: "The instance's owner" for the owner's key, the key cut to 8 for
 *        another author, in mono (review 1)
 *   DO5  CH332 (CH71's place since firmware-safety-switch #3) in the control's place, followed by CH330 for the owner
 *        and CH331 for an admin, in the lock line; no offer, for a firmware concept
 *   DO6  pressed: asks nothing; one JSON POST of update-property, { property, required: false }; while it goes the
 *        control reads CH65, aria-disabled and not disabled, ignores presses, focus stays; "Make {name}" and "Cancel"
 *        disabled, the button keeping its label; the inputs open
 *   DO7  updated: "· required" goes, the line goes, typed values stay, the fields keep their order, the form re-reads
 *        describe-concept, focus moves to Description; the toast CH66 with "See the change" to the change entry and
 *        Close named CH67; making the element then sends no description and CH35 replaces the toast
 *   DO8  unchanged: the same redraw, and the toast CH68 with Close alone
 *   DO9  a failed re-read: the page still agrees with the operation (description not required), fields kept
 *   DO10 after a blank description is refused: CH45 takes CH18's place and CH19 follows; pressed, the description's
 *        line and aria-invalid go, the panel recounts (CH44 for 2, then CH44one), weight's line stays, focus goes to
 *        Description; with no problem left the panel goes, and Make then sends no description
 *   DO11 refused by a rule: CH69 over CH47 (protected-concept) or CH54 with "Show the technical details" opening the
 *        code alone; the panel at the top of the form; the control goes for the form's life (CH18 alone, and after a
 *        blank refusal CH45 alone); still required; focus to Description; none of the operation's words
 *   DO12 unreached: CH69 over CH52 with "Try again", which sends the same change; the control stays; a 401 goes to
 *        the gate
 *   DO13 one panel: the offer's refusal replaces the fields panel, the problem lines under the inputs stay, and the
 *        next Make clears it
 *   DO14 while an element is being made, the offer control is disabled with the form's other controls
 *   DO15 the files and the looks: useDescriptionOffer.js names update-property and describe-properties; explorer.css
 *        holds .explorer-field-note (tokens only, no motion, nothing red) and puts it on a line of its own under
 *        1024 px; the text control's 44 px and muted aria-disabled rules stand; only the Word page's Fields card pads
 *        its notes, so the form's line has no padding (review 1)
 *   DO16 beside story 5's box: the offer shows only once the fields do ("Make a new {name}" chosen), and while it goes
 *        the box's "Add this {name} to {concept}" is disabled too (ADR 0006 Decision 4, and Decision 10 points 1 and 5)
 *
 * EXPECTED at Test Design: DO1, DO2, DO4 to DO14 and DO16 fail at the first
 * thing story 6 adds that the page lacks (the describe-properties read, the line under the Description input, or the
 * control); DO3 passes today, as a guard: it fails only if the build reads describe-properties, or shows a line, where
 * it should not (each case also checks that the form drew its fields); DO15 at the missing useDescriptionOffer.js and the
 * missing .explorer-field-note rules.
 *
 * Story firmware-safety-switch #3, the switch and firmware's controls in the Explorer
 * (engineering-team/stories/firmware-safety-switch/3-explorer-switch-and-firmware-controls.md; ADR
 * firmware-safety-switch/0003; plan 3-explorer-switch-and-firmware-controls.test-plan.md, "Existing suites: new cases
 * and re-aims"), retires CH71, re-aims DO5 (above) and adds one case on json data type, the firmware fixture. open()
 * takes o.safety: the stand-in for ExplorerPage then wraps its outlet in FirmwareSafetyContext.Provider with the value
 * { ...DEFAULT_SAFETY, ...o.safety }, loading FirmwareSafetyContext.jsx only then. A case with no safety value runs as
 * before: the default context, locked. DO5 passes { role }, still locked, since LockLine reads the role from the
 * context.
 *   DO-S1 with safety off, json data type's line reads CH18 and then the offer CH19, a usable button, for the owner and
 *        an admin, with no CH332, no lock line and no CH330
 *
 * EXPECTED NOW (pre-implementation): DO5 and DO-S1 fail at the missing FirmwareSafetyContext.jsx, which a case that
 * passes a safety value loads. Every other case passes, run with no safety value.
 *
 * Story 3's review round 1 (finding 1; ADR firmware-safety-switch/0003 § 5's table, "ChangeFailure": CH339) adds:
 *   DO-S2 the offer refused firmware-concept: the panel at the top of the form, under CH69, reads CH339's second form,
 *        then CH340 only for an offer sent while the page read safety off, then CH330 as a button for the owner or CH331
 *        as text for an admin, in the lock line; no CH54, no CH53 and no "Try again"; recheck (a spy) called once for
 *        an offer sent while the page read safety off (json data type), and never for one sent while it read safety on
 *        (dog, whose offer stands with safety on)
 *
 * EXPECTED NOW (review round 1, before its fixes): DO-S2 fails at the panel, which reads CH54 with the code under CH53.
 */

const fs = require('fs');
const path = require('path');
const { jsxEnv, all, text } = require('./helpers/jsxRender');
const { headingWords } = require('./helpers/sortHeading');

const ROOT = path.resolve(__dirname, '..');
const EXPLORER = path.join(ROOT, 'ui/src/pages/explorer');
const ROUTES = path.join(EXPLORER, 'explorerRoutes.jsx');
const TOAST_CONTEXT = path.join(EXPLORER, 'ToastContext.jsx');
const WORDS_MD = path.join(ROOT, 'product-team/guides/tapestry-explorer-design-words.md');
const ADR = 'ADR tapestry-explorer-change/0004';
const ADR6 = 'ADR tapestry-explorer-change/0006';
// Story firmware-safety-switch #3: the safety context, loaded only by a case that passes a safety value.
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const SAFETY_ADR = 'ADR firmware-safety-switch/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
const NL = String.fromCharCode(10);
const AUTHOR = '3c'.repeat(32);
const CONCEPTS = '/explorer/concepts';
const conceptPath = (k, tab) => `/explorer/concept/${k}${tab && tab !== 'overview' ? `/${tab}` : ''}`;
const DOG = conceptPath('tk-dog', 'elements');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const firstLine = (s) => String(s).split(NL)[0];
// The operation's own words, which no page shows (story 4's AC7).
const SECRET = 'description per design D9: run graph update-property --required false';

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
  const ch44 = words('CH44')[1];
  wCache = {
    CH1: one('CH1'), CH15: words('CH15'), CH16: one('CH16'), CH17: words('CH17'), CH26: words('CH26'), CH27: one('CH27'),
    CH28: one('CH28'), CH30: one('CH30'), CH31: one('CH31'), CH32: words('CH32'), CH34: one('CH34'), CH35: one('CH35'),
    CH36: one('CH36'), CH37: one('CH37'), CH43: one('CH43'), CH44: ch44, CH45: one('CH45'), CH47: one('CH47'),
    CH52: one('CH52'), CH53: words('CH53'), CH54: one('CH54'), CH63: one('CH63'), CH64: words('CH64'), CH506: one('CH506'), CH507: one('CH507'),
    CH44one: ch44.replace('{n} fields do not fit', '1 field does not fit').replace('Under each of those fields is', 'Under that field is').replace('Change the {n} fields', 'Change the field'),
    X33: words('X33'), X76: one('X76'), X107: one('X107'), X108: one('X108'), X118: words('X118'), X127: words('X127'), X177: words('X177'),
    // Story 6's words. CH18 is its row's first quoted string, the wording of 2026-12-15 (the second is the wording it
    // replaced). X201's second value is the owner, as CH70's {author}.
    CH18: one('CH18'), CH19: one('CH19'), CH65: one('CH65'), CH66: one('CH66'), CH67: one('CH67'), CH68: one('CH68'),
    // CH71 retires with firmware-safety-switch #3 (ADR firmware-safety-switch/0003 § 7): CH332 stands in its place,
    // followed by CH330 for the owner or CH331 for an admin (CH340 follows a refusal's lock sentence alone).
    CH69: one('CH69'), CH70: one('CH70'), CH332: one('CH332'), X201: words('X201'),
    CH330: one('CH330'), CH331: one('CH331'), CH340: one('CH340'),
    // Story 5's box, for DO16: "Add this {name} to {concept}" and CH41's control "Make a new {name}".
    CH40: one('CH40'), CH41: words('CH41'),
  };
  return wCache;
}
const fill = (template, values) => Object.entries(values).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), template);
const plain = (s) => String(s).split('**').join('');
const boldParts = (s) => String(s).split('**').filter((_, i) => i % 2 === 1);


// ── the fake graph ───────────────────────────────────────────────────────────────────────────────────────────────

const POV = { name: 'everyone', observer: null, cutoff: null, scored: null };
// AUTHOR is the instance's assistant in this fake. The owner's key and another author's are fixtures: the code under
// test never sees a key it could compare by itself, only describe-properties' `as` (ADR 0006 Decision 1).
const OWNER_KEY = '5d'.repeat(32);
const OTHER = `9a410c3d${'0'.repeat(56)}`;
const AS = { assistant: { as: 'assistant', pubkey: AUTHOR }, owner: { as: 'owner', pubkey: OWNER_KEY }, another: { as: 'another', pubkey: OTHER }, none: { as: 'none', pubkey: null } };
const nodeOf = (k, name, kind = 39999, author = AUTHOR) => ({ tapestryKey: k, name, address: `${kind}:${author}:${k}`, author, own: author === AUTHOR });
/** A property node as describe-concept lists it. Its tapestryKey is `<concept>-p-<name>`, so dog's description is tk-dog-p-description. */
const prop = (c, name, type, o = {}) => ({ property: `${c}-p-${name}`, name, path: [name], type, required: !!o.required, description: null, marked: null, enumerates: o.enumerates || null });
const DESC_KEY = 'tk-dog-p-description';

/** The fields of a concept's JSON Schema section, and which it requires, from the concept's facts. */
function sectionOf(c) {
  const properties = { name: { type: 'string' }, slug: { type: 'string' }, description: { type: 'string' } };
  const required = ['name', 'slug'];
  if (c.key === 'tk-dog') {
    Object.assign(properties, { breed: { type: 'string' }, born: { type: 'string', format: 'date' }, weight: { type: 'number', examples: [30] }, goodBoy: { type: 'boolean' } });
    required.push('weight');
  }
  if (c.requires) required.push('description');
  return { type: 'object', required, properties };
}
const schemaOf = (c) => ({ type: 'object', required: [c.oKey], properties: { [c.oKey]: sectionOf(c) } });
/** Its property nodes in path order: name, slug, description when the concept has that node, then dog's own. */
function propsOf(c) {
  const s = sectionOf(c);
  const req = (n) => s.required.includes(n);
  const out = [prop(c.key, 'name', 'string', { required: true }), prop(c.key, 'slug', 'string', { required: true })];
  if (c.descProp) out.push(prop(c.key, 'description', 'string', { required: req('description') }));
  if (c.key === 'tk-dog') {
    out.push(
      prop(c.key, 'breed', 'string', { enumerates: { superset: 'tk-breed-superset', concept: 'tk-breed' } }),
      prop(c.key, 'born', 'string'), prop(c.key, 'weight', 'number', { required: req('weight') }), prop(c.key, 'goodBoy', 'boolean'),
    );
  }
  return out;
}

/**
 * The fake graph. Each concept carries its facts: requires (its JSON Schema requires description), descProp (it has a
 * description property node), firmware, and author (describe-properties' { as, pubkey }). o.dog overrides dog's.
 */
function makeGraph(o = {}) {
  const concepts = new Map();
  const concept = (k, name, oKey, plural, facts = {}) => {
    const c = {
      key: k, name, oKey, names: { singular: name, plural }, superset: { tapestryKey: `${k}-superset`, name: `superset for the concept of ${plural}` },
      elements: [], requires: false, descProp: true, firmware: false, author: AS.assistant, ...facts,
    };
    concepts.set(k, c);
    return c;
  };
  // dog, as the DescriptionOptional drawing has it: Bella, Daisy and Max, Max another author's.
  const dog = concept('tk-dog', 'dog', 'dog', 'dogs', { requires: true, ...(o.dog || {}) });
  dog.elements.push(
    { ...nodeOf('7d1e4b90-0000-4000-8000-000000000001', 'Bella'), sets: [dog.superset] },
    { ...nodeOf('c2a85f13-0000-4000-8000-000000000002', 'Daisy'), sets: [dog.superset] },
    { ...nodeOf('4f60b2d8-0000-4000-8000-000000000003', 'Max', 39999, OTHER), sets: [dog.superset] },
  );
  const breed = concept('tk-breed', 'breed', 'breed', 'breeds');
  breed.elements.push({ ...nodeOf('tk-beagle-0001', 'Beagle'), sets: [breed.superset] }, { ...nodeOf('tk-golden-0002', 'Golden Retriever'), sets: [breed.superset] });
  // Firmware fixtures (ADR 0006 Decision 3): no live graph has a firmware concept that requires a description and has
  // a description property node, so json data type is given one here; property tree graph keeps the live shape.
  const jdt = concept('tk-json-data-type', 'json data type', 'jsonDataType', 'json data types', { requires: true, firmware: true });
  jdt.elements.push({ ...nodeOf('tk-jdt-string', 'string'), sets: [jdt.superset] });
  const ptg = concept('tk-property-tree-graph', 'property tree graph', 'propertyTreeGraph', 'property tree graphs', { requires: true, descProp: false, firmware: true });
  ptg.elements.push({ ...nodeOf('tk-ptg-dog', 'property tree graph for the concept of dogs'), sets: [ptg.superset] });
  return { concepts, made: 0, updates: 0 };
}
const rowOf = (c) => ({ ...nodeOf(c.key, c.name, 39998), description: null, names: c.names, hasSuperset: true });
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `graph update-property failed: ${SECRET}`, code: 'failed' } };
const R401 = { __status: 401, body: { success: false, error: 'Sign in as the owner or an admin to do this.', code: 'sign-in-required' } };
const THROW = { __throw: 'Failed to fetch' };
const problem = (keyword, field, params, extra = {}) => ({ concept: 'tk-dog', path: field, message: SECRET, field, keyword, schemaPath: `#/properties/${field.split('.').join('/properties/')}/${keyword}`, params, ...extra });

/** The element create-element made, as it answers: the fake adds it to dog's elements, so the table's next read has it. */
function created(G, call) {
  const name = String(call.body.name).trim().replace(/\s+/g, ' ');
  G.made += 1;
  const k = `tk-made-${G.made}`;
  const dog = G.concepts.get('tk-dog');
  dog.elements.push({ ...nodeOf(k, name), sets: [dog.superset] });
  return ok({
    outcome: 'created',
    element: { tapestryKey: k, address: `39999:${AUTHOR}:${k}`, name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), concept: 'tk-dog', parents: [dog.superset.tapestryKey], hasLetter: false },
    concepts: [{ concept: 'tk-dog', key: 'dog', fits: true, problems: [], problem: null, waiting: false }],
    differs: [], copies: [], skipped: [], note: 'kept here',
    change: { id: `tk-change-${G.made}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph create-element', changes: [] },
  });
}

/** update-property's answer: { required: false } on a description property takes description out of its concept's
 *  required fields (updated, with a change entry), or finds it out already (unchanged, change null). */
function updateAnswer(G, call) {
  const b = call.body || {};
  const c = [...G.concepts.values()].find((x) => x.descProp && b.property === `${x.key}-p-description`);
  if (!c) return refused(404, 'unknown-property', { input: 'property' });
  G.updates += 1;
  const was = c.requires;
  if (b.required === false) c.requires = false;
  const outcome = was && !c.requires ? 'updated' : 'unchanged';
  return ok({
    outcome,
    property: { tapestryKey: b.property, name: 'description', path: ['description'], type: 'string', required: c.requires },
    changed: outcome === 'updated' ? ['required'] : [], caughtUp: null, filledIn: [], elements: { before: null, after: null },
    letterOutOfDate: false, cacheOutOfDate: false, propertiesSet: null,
    change: outcome === 'updated' ? { id: `tk-change-optional-${G.updates}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph update-property', changes: [] } : null,
  });
}

function defaultAnswer(G, call) {
  const q = call.query;
  const c = G.concepts.get(q.get('concept'));
  if (call.kind === 'page') return c ? ok({ pov: POV, kept: 1, leftOut: 0, counted: false, concepts: [rowOf(c)], cursor: null }) : refused(404, 'unknown-node');
  if (call.kind === 'elements' || call.kind === 'choices') {
    if (!c) return refused(404, 'unknown-node');
    return ok({ concept: c.key, set: null, direct: false, pov: POV, kept: c.elements.length, leftOut: 0, elements: c.elements.slice(), cursor: null });
  }
  if (call.kind === 'marks') return ok({ concept: q.get('concept'), pov: POV, schemas: [], elements: [] });
  if (call.kind === 'describe') {
    if (!c || c.key === 'tk-breed') return refused(404, 'unknown-node');
    return ok({
      concept: { tapestryKey: c.key, name: c.name, key: c.oKey, slug: c.oKey, names: c.names, description: null, conceptHeader: c.key },
      author: c.author.pubkey, own: c.author.as !== 'another', firmware: c.firmware, pov: POV,
      schema: { node: `${c.key}-schema`, document: schemaOf(c), problem: null },
      properties: propsOf(c), treeInLine: c.descProp, superset: c.superset, sets: [], under: [], elements: { count: c.elements.length, first: [] }, fieldsUsed: [], problems: [],
    });
  }
  if (call.kind === 'author') {
    const h = G.concepts.get(q.get('node'));
    if (!h) return refused(404, 'unknown-node', { input: 'node' });
    return ok({ node: nodeOf(h.key, h.name, 39998, h.author.pubkey || AUTHOR), labels: ['NostrEvent', 'ConceptHeader'], author: { ...h.author }, tags: { total: 0, items: [] }, properties: [], neo4jId: `4:fake:${h.key}` });
  }
  if (call.kind === 'create') return created(G, call);
  if (call.kind === 'update') return updateAnswer(G, call);
  // Story 5: graph lookup-name finds no node of the typed name, so the form is story 4's.
  if (call.kind === 'lookup') return ok({ pov: POV, name: q.get('name'), concept: q.get('concept'), wordKey: 'tk-word', total: 0, matches: [], repeat: null, cursor: null });
  return R500;
}

function kindOf(op, q, method) {
  if (op === 'list-concepts' && q.get('concept')) return 'page';
  if (op === 'list-elements') return q.get('concept') === 'tk-breed' ? 'choices' : 'elements';
  if (op === 'create-element' && method === 'POST') return 'create';
  if (op === 'update-property' && method === 'POST') return 'update';
  if (op === 'lookup-name' && method === 'GET') return 'lookup';
  if (op === 'describe-properties' && method === 'GET') return 'author';
  return { 'check-elements': 'marks', 'describe-concept': 'describe' }[op] || null;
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
    const kind = op && kindOf(op, u.searchParams, method);
    if (!kind) { unknown.push(`${method} ${raw}`); throw new TypeError(`the test's fetch serves no address ${method} ${raw}`); }
    const headers = (init && init.headers) || {};
    const type = typeof headers.get === 'function' ? headers.get('Content-Type') : (headers['Content-Type'] || headers['content-type']);
    let body = null;
    if (init && typeof init.body === 'string') { try { body = JSON.parse(init.body); } catch { body = init.body; } }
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

// ── the stand-in router (test/tapestry-explorer-marks.test.js's) ─────────────────────────────────────────────────────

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
  const r = { entries: [{ path: start, key: 'default' }], at: 0, version: 0, navs: [], writes: [], listeners: new Set() };
  r.subscribe = (fn) => { r.listeners.add(fn); return () => r.listeners.delete(fn); };
  const tell = () => { r.version += 1; for (const fn of [...r.listeners]) fn(); };
  r.location = () => {
    const e = r.entries[r.at];
    const u = new URL(e.path, `https://${HOST}`);
    return { pathname: u.pathname, search: u.search, hash: u.hash, state: null, key: e.key };
  };
  r.here = () => { const l = r.location(); return `${l.pathname}${l.search}`; };
  r.go = (to, opts = {}) => {
    const u = new URL(to, `https://${HOST}`);
    const target = `${u.pathname}${u.search}${u.hash}`;
    made += 1;
    const entry = { path: target, key: `k${made}` };
    if (opts.replace) r.entries[r.at] = entry;
    else { r.entries = r.entries.slice(0, r.at + 1); r.entries.push(entry); r.at += 1; }
    r.navs.push({ to: target, replace: !!opts.replace });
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
  const press = (href, replace) => (e) => {
    if (e && e.defaultPrevented) return;
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    r.go(href, { replace: replace !== undefined ? replace : r.here() === href });
  };
  const LINK_ONLY = ['to', 'replace', 'state', 'reloadDocument', 'preventScrollReset', 'relative', 'viewTransition', 'prefetch', 'discover', 'end', 'caseSensitive'];
  const rest = (props) => Object.fromEntries(Object.entries(props).filter(([k]) => !LINK_ONLY.includes(k) && k !== 'children' && k !== 'onClick'));
  function Link(props) {
    const href = resolveTo(props.to, useRoute());
    const go = press(href, props.replace);
    return h('a', { ...rest(props), href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, props.children);
  }
  function NavLink(props) {
    const href = resolveTo(props.to, useRoute());
    const cur = r.location().pathname.toLowerCase();
    const to = href.split('?')[0].toLowerCase();
    const isActive = cur === to || (!props.end && cur.startsWith(to) && cur.charAt(to.length) === '/');
    const state = { isActive, isPending: false, isTransitioning: false };
    const go = press(href, props.replace);
    const own = rest(props);
    if (typeof own.className === 'function') own.className = own.className(state);
    if (typeof own.style === 'function') own.style = own.style(state);
    own['aria-current'] = isActive ? (props['aria-current'] || 'page') : undefined;
    const children = typeof props.children === 'function' ? props.children(state) : props.children;
    return h('a', { ...own, href, onClick: (e) => { if (props.onClick) props.onClick(e); go(e); } }, children);
  }
  function Navigate({ to, replace }) {
    const target = resolveTo(to, useRoute());
    ref.React.useEffect(() => { r.go(target, { replace: !!replace }); }, [target]);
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

// Story 5: an element with the hidden attribute is neither shown nor heard, as the fields region is until "Make a new
// {name}" is chosen (ADR tapestry-explorer-change/0005 Decision 5: a wrapper with hidden, not unmounted).
const isHidden = (x) => !!x && typeof x !== 'string' && (x.props['aria-hidden'] === true || x.props['aria-hidden'] === 'true'
  || x.props.hidden === true || x.props.hidden === '' || x.props.hidden === 'hidden');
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
  return { alert: a, retry: a ? buttonNamed(a, W().X33) : null };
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
async function type(p, input, value) {
  assert(input && typeof input.props.onChange === 'function', 'the box takes typing (onChange)');
  const target = { value };
  await input.props.onChange({ target, currentTarget: target, preventDefault() {} });
  await calm(p);
  return p.env.tree;
}
async function enter(p, value) {
  let box = inputLabelled(p.env.tree, W().X76);
  assert(box, `"${W().X76}" stands with its label`);
  if (typeof box.props.onChange === 'function') { await type(p, box, value); box = inputLabelled(p.env.tree, W().X76); }
  const target = { value };
  const k = { key: 'Enter', code: 'Enter', keyCode: 13, target, currentTarget: target, preventDefault() {}, stopPropagation() {} };
  if (typeof box.props.onKeyDown === 'function') await box.props.onKeyDown(k);
  else {
    const form = visibleAll(p.env.tree, (x) => x.type === 'form' && contains(x, box))[0];
    assert(form && typeof form.props.onSubmit === 'function', `"${W().X76}" acts on Enter`);
    await form.props.onSubmit({ preventDefault() {}, stopPropagation() {}, target: { elements: { 0: target } } });
  }
  await calm(p);
  return p.env.tree;
}
const reads = (p, kind) => p.f.calls.filter((c) => c.kind === kind);
const queryOf = (c) => Object.fromEntries([...c.query.entries()].filter(([k]) => k !== 'cursor').sort());
const sameQuery = (c, want) => show(queryOf(c)) === show(Object.fromEntries(Object.entries(want).sort()));

// ── focus, opening dog's Elements tab ────────────────────────────────────────────────────────────────────────────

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
 * Mount the Explorer's routes at o.at (dog's Elements tab by default) as o.role (owner by default). o.answers replaces a
 * read's or the write's answers by kind: an answer, a queue, a function of the call, hold(), or null for the fake's.
 */
async function open(o = {}) {
  assert(fs.existsSync(ROUTES), 'ui/src/pages/explorer/explorerRoutes.jsx does not exist');
  assert(fs.existsSync(TOAST_CONTEXT), `ui/src/pages/explorer/ToastContext.jsx does not exist yet, so the stand-in for ExplorerPage cannot hold the toast as ExplorerPage does (${ADR} Decision 9)`);
  const p = { status: [], router: makeRouter(o.at || DOG), handlerErrors: [], focused: [], formStatuses: [] };
  p.G = o.graph || makeGraph();
  p.f = makeFetch(p.G, o.answers || {});
  const { win, doc } = fakeWindow(p.f.fetch);
  p.restore = install({ window: win, document: doc, fetch: p.f.fetch, ResizeObserver: win.ResizeObserver });
  try {
    const ref = { router: p.router, unmatched: [] };
    p.ref = ref;
    p.env = jsxEnv({ stubs: (h) => stubMap(h, ref), onCommit: (tree) => { attachRefs(p, tree); p.formStatuses.push(formStatuses(tree)); } });
    ref.React = p.env.React;
    let mod;
    try { mod = p.env.load(ROUTES); } catch (err) { throw new Error(`explorerRoutes.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const routes = mod && (Array.isArray(mod.default) ? mod.default : mod.explorerRoutes);
    assert(Array.isArray(routes), 'explorerRoutes.jsx exports the Explorer\'s child routes');
    let toast;
    try { toast = p.env.load(TOAST_CONTEXT); } catch (err) { throw new Error(`ToastContext.jsx did not load in the render harness: ${firstLine(err.message)}`); }
    const ToastProvider = toast && (toast.ToastProvider || toast.default);
    assert(typeof ToastProvider === 'function', `ToastContext.jsx exports ToastProvider (${ADR} Decision 9); got ${show(toast && Object.keys(toast))}`);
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
    // Story 5: a lookup the form scheduled fires LOOKUP_PAUSE after the last keystroke; let it land before the globals go.
    let pause = 0;
    try { pause = Number(require(path.join(ROOT, 'src/lib/explorerChange.js')).LOOKUP_PAUSE) || 0; } catch { pause = 0; }
    if (pause > 0) { await new Promise((r) => setTimeout(r, pause + 50)); await calm(p); }
    p.restore();
  }
}

// ── reading the form, the toast and the panels ───────────────────────────────────────────────────────────────────

const tableCard = (tree) => cardsIn(tree).find((c) => hasClass(c, 'explorer-table-card')) || null;
const formOf = (tree) => visibleAll(tree, (x) => x.type === 'form')[0] || null;
const isField = (x) => ['input', 'textarea', 'select'].includes(x.type) || (x.type === 'button' && x.props['aria-labelledby'] !== undefined);
/** The control a label names: a label whose text is `label`, or `label` and CH16, by htmlFor, around it, or aria-labelledby. */
function fieldNamed(scope, label) {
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
/** The Yes and No of a yes-or-no field: a fieldset whose legend is the field's name, holding two radio inputs. */
function radiosOf(scope, field) {
  const set = visibleAll(scope, (x) => x.type === 'fieldset' && visibleAll(x, (y) => y.type === 'legend' && flat(vtext(y)) === field).length > 0)[0];
  if (!set) return null;
  const out = {};
  for (const r of visibleAll(set, (x) => x.type === 'input' && x.props.type === 'radio')) {
    const l = labelOf(set, r) || flat(vtext(visibleAll(set, (x) => x.type === 'label' && contains(x, r))[0] || ''));
    out[l] = r;
  }
  return out;
}
const toastOf = (tree) => visibleAll(tree, (x) => x.props.role === 'status' && /Saved\.|Nothing changed\./.test(flat(vtext(x))))[0] || null;
const alertOf = (scope) => visibleAll(scope, (x) => x.props.role === 'alert')[0] || null;
const lastFocus = (p) => p.focused[p.focused.length - 1] || null;
const isOff = (b) => b.props.disabled === true || String(b.props['aria-disabled']) === 'true';
const posts = (p) => p.f.calls.filter((c) => c.kind === 'create');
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
async function choose(p, radio, what) {
  assert(radio && typeof radio.props.onChange === 'function', `${what}: the radio button takes a choice (onChange)`);
  const target = { checked: true, value: radio.props.value };
  try { await radio.props.onChange({ target, currentTarget: target, preventDefault() {} }); } catch (err) { p.handlerErrors.push(err); }
  await calm(p);
  return p.env.tree;
}
/** Open the form, as the owner presses "New element". */
async function openForm(p) {
  const b = buttonNamed(tableCard(p.env.tree) || p.env.tree, W().CH1);
  assert(b, `the Elements card's head holds "${W().CH1}" (CH1) for ${show(p.status)}`);
  await press(p, b, `"${W().CH1}"`);
  const form = formOf(p.env.tree);
  assert(form, `pressing "${W().CH1}" opens a form in place (${ADR} Decision 2; guide, "The edit form")`);
  return form;
}
async function typeIn(p, label, value) {
  const c = fieldNamed(formOf(p.env.tree), label);
  assert(c, `the form has an input labelled "${label}"`);
  return type(p, c, value);
}
const makeButton = (p, name) => buttonNamed(formOf(p.env.tree), fill(W().CH26[0], { name }));

// ── reading the Description input and its line ───────────────────────────────────────────────────────────────────

/** The form's status regions at each render (story 5's harness keeps them; nothing here reads them). */
function formStatuses(tree) {
  const f = formOf(tree);
  return f ? visibleAll(f, (x) => x.props.role === 'status').map((x) => flat(text(x))) : null;
}
/** The elements an element's aria-describedby names. */
function describedBy(tree, el) {
  const ids = String((el && el.props['aria-describedby']) || '').split(/\s+/).filter(Boolean);
  return ids.map((id) => all(tree, (x) => !!x && typeof x === 'object' && !!x.props && x.props.id === id)[0]).filter(Boolean);
}
const DESC = 'description';
const nameInput = (p) => fieldNamed(formOf(p.env.tree), W().X127[0]);
const descInput = (p) => fieldNamed(formOf(p.env.tree), DESC);
/** The line under the Description input: everything its aria-describedby names. */
const descLine = (p) => describedBy(p.env.tree, descInput(p));
const lineText = (p) => descLine(p).map((x) => flat(vtext(x))).join(' ');
/** The offer's control: a button inside the line the Description input names. */
const offerControl = (p) => descLine(p).flatMap((x) => buttonsIn(x))[0] || null;
const lineBolds = (p) => descLine(p).flatMap((x) => bolds(x));
/** The line under the Description input as one scope, for the lock line's readers (firmware-safety-switch #3). */
const lineScope = (p) => ({ type: '#line', props: {}, children: descLine(p) });
/** LockLine's root in a scope (plan, "Names this plan fixes"). */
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
const authorReads = (p) => reads(p, 'author');
const updates = (p) => p.f.calls.filter((c) => c.kind === 'update');
/** A word filled with { concept } (dog unless given) and its bold marks taken out. */
const ch = (id, values = {}) => plain(fill(W()[id], { concept: 'dog', ...values }));
/** CH45 for a required description, as story 4's problemLine words it (guide, "How the Explorer words a problem"). */
const CH45_DESCRIPTION = 'Needs a change: the JSON Schema of the concept dog requires description.';
/** "The instance's owner": X201's second value with its first letter made a capital, since it opens CH70. */
const ownerWords = () => { const s = W().X201[1]; return s.charAt(0).toUpperCase() + s.slice(1); };
/** Every field label of the form in order, "· required" left out: Name, then each field's. */
function fieldOrder(p) {
  const f = formOf(p.env.tree);
  return visibleAll(f, (x) => (x.type === 'label' || x.type === 'legend') && hasClass(x, 'explorer-field-label'))
    .map((x) => flat(vtext(x)).replace(` ${W().CH16}`, ''));
}
const isFocusable = (x) => ['input', 'textarea', 'select', 'a', 'button'].includes(x.type);
async function pressOffer(p) {
  const ch19 = fill(W().CH19, { concept: 'dog' });
  assert(offerControl(p), `the offer "${ch19}" (CH19) stands in the line under the Description input (story AC1; ${ADR6} Decision 7); the line reads ${show(lineText(p))}`);
  return press(p, offerControl(p), `"${ch19}"`);
}
const refusedFields = (...ps) => refused(400, 'invalid-fields', { rule: 'element-fits-schema', problems: ps });
const REQ_DESC = () => problem('required', 'dog.description', { missingProperty: 'description' });
const REQ_WEIGHT = () => problem('required', 'dog.weight', { missingProperty: 'weight' });
/** Open dog's form and type Rover's name. */
async function openRover(p) {
  await openForm(p);
  await typeIn(p, W().X127[0], 'Rover');
}

// ── DO1 to DO5: where the offer stands ───────────────────────────────────────────────────────────────────────────

test('DO1: for a concept whose JSON Schema requires a description, the Description input\'s line reads CH18 and then the text control CH19, right after the input in the tab order', async () => {
  await withPage({}, async (p) => {
    const w = W();
    await openForm(p);
    const form = formOf(p.env.tree);
    const d = descInput(p);
    assert(d && d.type === 'textarea', `DO1: the form has the Description input, a text area labelled "${DESC} ${w.CH16}" (story 4)`);
    assert(labelOf(form, d) === `${DESC} ${w.CH16}`, `DO1: its label carries "${w.CH16}" (CH16); got ${show(labelOf(form, d))}`);
    const a = authorReads(p);
    assert(a.length === 1 && sameQuery(a[0], { node: 'tk-dog' }), `DO1: the form reads describe-properties once, of the concept's header, { node: tk-dog } (${ADR6} Decision 1); got ${show(a.map(queryOf))}`);
    const line = descLine(p);
    assert(line.length > 0, `DO1: the Description input names its line by aria-describedby (story AC1; ${ADR6} Decision 7); its aria-describedby is ${show(d.props['aria-describedby'])}`);
    const want = `${ch('CH18')} ${fill(w.CH19, { concept: 'dog' })}`;
    assert(squash(lineText(p)) === squash(want), `DO1: the line reads "${want}": CH18, then CH19, nothing else; got ${show(lineText(p))}`);
    assert(lineBolds(p).includes('dog'), `DO1: dog is bold in CH18; got bold ${show(lineBolds(p))}`);
    const t = lineText(p);
    assert(t.indexOf('requires that each element') < t.indexOf(fill(w.CH19, { concept: 'dog' })), 'DO1: CH19 follows CH18 on the line');
    const c = offerControl(p);
    assert(c && flat(vtext(c)) === fill(w.CH19, { concept: 'dog' }), `DO1: the line holds the control "${fill(w.CH19, { concept: 'dog' })}" (CH19); got ${show(c && flat(vtext(c)))}`);
    assert(c.type === 'button' && c.props.type === 'button' && c.props['data-ds'] !== 'Button', 'DO1: the control is a native button of type button (Enter and Space press it; it never submits the form), not the filled Button');
    assert(hasClass(c, 'explorer-text-control'), `DO1: the control is an explorer-text-control: 44 px, --text-link, the 2 px focus outline (${ADR6} Decision 9); got class ${show(c.props.className)}`);
    assert(!isOff(c), 'DO1: the control can be pressed');
    assert(line.some((x) => hasClass(x, 'explorer-field-note')) || line.some((x) => visibleAll(x, (y) => hasClass(y, 'explorer-field-note')).length > 0), `DO1: CH18 stands in .explorer-field-note, in the body colour (${ADR6} Decisions 7 and 9)`);
    assert(String(d.props['aria-invalid']) !== 'true' && !hasClass(d, 'explorer-input-invalid'), 'DO1: the input is not marked invalid: the note is not a problem, and nothing is red');
    assert(!t.includes('Needs a change'), 'DO1: no problem line before a refusal');
    const focusables = visibleAll(form, isFocusable);
    const i = focusables.indexOf(d);
    assert(i >= 0 && focusables[i + 1] === c, `DO1: CH19 stands in the tab order right after the Description input (guide, "Keyboard, focus, narrow width"); after it comes ${show(focusables[i + 1] && (flat(vtext(focusables[i + 1])) || focusables[i + 1].type))}`);
    assert(updates(p).length === 0, 'DO1: nothing is sent before the press');
  });
});

test('DO2: while the author read is out CH18 stands alone and the control joins it on the answer; a failed read or no author recorded leaves CH18 alone; a 401 goes to the gate', async () => {
  const w = W();
  const ch19 = fill(w.CH19, { concept: 'dog' });
  const held = hold();
  await withPage({ answers: { author: held } }, async (p) => {
    await openForm(p);
    assert(authorReads(p).length === 1, 'DO2: the author read has gone');
    assert(squash(lineText(p)) === squash(ch('CH18')) && !offerControl(p), `DO2: while describe-properties is out, CH18 stands alone, with no control (${ADR6} Option A); got ${show(lineText(p))}`);
    held.release(null);
    await calm(p);
    assert(offerControl(p) && flat(vtext(offerControl(p))) === ch19, `DO2: the control joins CH18 when the answer comes; got ${show(lineText(p))}`);
  });
  for (const [what, answer] of [['a 500', R500], ['no answer', THROW], ['an unknown node', refused(404, 'unknown-node')]]) {
    await withPage({ answers: { author: answer } }, async (p) => {
      await openForm(p);
      assert(authorReads(p).length === 1, `DO2 (${what}): the author read went`);
      assert(squash(lineText(p)) === squash(ch('CH18')) && !offerControl(p), `DO2 (${what}): a failed read leaves the author unknown, so CH18 stands alone (${ADR6} Decision 1); got ${show(lineText(p))}`);
      assert(p.status.length === 0, `DO2 (${what}): only a 401 or a 403 goes to the gate; got ${show(p.status)}`);
    });
  }
  await withPage({ graph: makeGraph({ dog: { author: AS.none } }) }, async (p) => {
    await openForm(p);
    assert(authorReads(p).length === 1, 'DO2 (no author recorded): the author read went');
    assert(squash(lineText(p)) === squash(ch('CH18')) && !offerControl(p), `DO2 (no author recorded): CH18 alone, since CH70 has no author to name (${ADR6} Consequences, approved by the owner); got ${show(lineText(p))}`);
  });
  await withPage({ answers: { author: R401 } }, async (p) => {
    await openForm(p);
    assert(p.status.includes(401), `DO2: a 401 on the author read goes to the gate through onReadStatus, as every read's does; got ${show(p.status)}`);
  });
});

test('DO3: no line, no "· required" and no author read for a concept that does not require a description; no Description input and no offer where the JSON Schema requires one with no description property node', async () => {
  const w = W();
  const offerWords = /requires that each element have a description|Make the description optional|comes with the firmware|made the concept/;
  await withPage({ graph: makeGraph({ dog: { requires: false } }) }, async (p) => {
    await openForm(p);
    const form = formOf(p.env.tree);
    const d = descInput(p);
    assert(d, 'DO3: the form has the Description input');
    assert(labelOf(form, d) === DESC, `DO3: its label has no "${w.CH16}"; got ${show(labelOf(form, d))}`);
    assert(fieldNamed(form, 'weight'), 'DO3: the form drew its fields');
    assert(describedBy(p.env.tree, d).length === 0, `DO3: the input names no line; its aria-describedby is ${show(d.props['aria-describedby'])}`);
    assert(!offerWords.test(flat(vtext(p.env.tree))), 'DO3: neither CH18 nor CH19 shows');
    assert(authorReads(p).length === 0, `DO3: no describe-properties read: only a concept that requires a description reads more (${ADR6} Decision 1); got ${authorReads(p).length}`);
  });
  await withPage({ at: conceptPath('tk-property-tree-graph', 'elements') }, async (p) => {
    await openForm(p);
    assert(reads(p, 'describe').length === 1, 'DO3 (no description property node): the form read describe-concept');
    assert(nameInput(p), 'DO3 (no description property node): the form shows Name');
    assert(!descInput(p), `DO3 (no description property node): there is no Description input, since the form builds its inputs from the property nodes (${ADR6} Decision 3)`);
    assert(!offerWords.test(flat(vtext(p.env.tree))), 'DO3 (no description property node): no CH18, CH19, CH70 or CH332 (CH71 until firmware-safety-switch #3)');
    assert(authorReads(p).length === 0, 'DO3 (no description property node): no describe-properties read');
  });
});

test('DO4: for a concept this instance did not make, CH70 stands in the control\'s place, naming "The instance\'s owner" or the key cut to 8; there is no control', async () => {
  const w = W();
  for (const [what, author, who] of [['the owner\'s own key', AS.owner, ownerWords()], ['another author', AS.another, `${OTHER.slice(0, 8)}…`]]) {
    await withPage({ graph: makeGraph({ dog: { author } }) }, async (p) => {
      await openForm(p);
      const ch70 = plain(fill(w.CH70, { author: who, concept: 'dog' }));
      assert(squash(lineText(p)) === squash(`${ch('CH18')} ${ch70}`), `DO4 (${what}): the line reads "${ch('CH18')} ${ch70}" (CH18, CH70; design decision 12 for the owner's key); got ${show(lineText(p))}`);
      assert(!offerControl(p), `DO4 (${what}): no control: update-property would refuse it every time (not-own-concept)`);
      assert(buttonsIn(formOf(p.env.tree)).every((b) => flat(vtext(b)) !== fill(w.CH19, { concept: 'dog' })), `DO4 (${what}): no "${fill(w.CH19, { concept: 'dog' })}" anywhere in the form`);
      assert(lineBolds(p).filter((b) => b === 'dog').length >= 3, `DO4 (${what}): dog is bold in CH18 and twice in CH70; got ${show(lineBolds(p))}`);
      // The drawing sets the cut key in mono (DescriptionOptional.dc.html, <span class="mono">); "The instance's owner"
      // stays in the sans face (review 1, non-blocking 3).
      const monos = descLine(p).flatMap((x) => monoTexts(x));
      const wantMono = author === AS.another ? [who] : [];
      assert(show(monos) === show(wantMono), `DO4 (${what}): in CH70 the key cut to 8 is mono and "The instance's owner" is not, as the drawing sets it; got mono ${show(monos)}`);
    });
  }
});

test('DO5: for a concept that comes with the firmware, CH332 (in CH71\'s place) stands in the control\'s place, followed by CH330 for the owner or CH331 for an admin, with no offer', async () => {
  const w = W();
  const concept = 'json data type';
  // With safety on (the default value, locked), the lock line takes CH71's place (firmware-safety-switch #3, AC-9); the
  // role is in the safety value, since LockLine reads it there.
  for (const role of ['owner', 'admin']) {
    await withPage({ at: conceptPath('tk-json-data-type', 'elements'), role, safety: { role } }, async (p) => {
      await openForm(p);
      const a = authorReads(p);
      assert(a.length === 1 && sameQuery(a[0], { node: 'tk-json-data-type' }), `DO5 (${role}): the author read went, for the firmware concept's header; got ${show(a.map(queryOf))}`);
      const sentence = ch('CH332', { concept });
      const follow = role === 'owner' ? w.CH330 : w.CH331;
      const want = `${ch('CH18', { concept })} ${sentence} ${follow}`;
      assert(squash(lineText(p)) === squash(want), `DO5 (${role}): the line reads "${want}" (CH18, then CH332 in CH71's place, then ${role === 'owner' ? 'CH330' : 'CH331'}; ${SAFETY_ADR} § 3, descriptionOffer and the lock line); got ${show(lineText(p))}`);
      const f = followWrong(lineScope(p), sentence, { role, sentOff: false });
      assert(!f, `DO5 (${role}): CH332, followed by ${role === 'owner' ? 'CH330' : 'CH331'} (plan, "What 'followed by' means"): ${f}`);
      const others = descLine(p).flatMap((x) => buttonsIn(x)).filter((b) => nameOf(b) !== w.CH330);
      assert(others.length === 0, `DO5 (${role}): no offer control: update-property would refuse it every time while safety is on (firmware-concept); the line's controls are ${show(others.map(nameOf))}`);
      assert(!flat(vtext(p.env.tree)).includes(fill(w.CH19, { concept })), `DO5 (${role}): no CH19 anywhere`);
      const b = bolds(lockLineOf(lineScope(p)) || lineScope(p)).filter((x) => x === concept);
      assert(b.length === 2, `DO5 (${role}): json data type is bold twice in CH332, as the words file marks it; got ${show(lineBolds(p))}`);
    });
  }
});

test('DO-S1: with safety off, a concept that comes with the firmware shows the offer CH19 in CH332\'s place, for the owner and an admin', async () => {
  const w = W();
  const concept = 'json data type';
  for (const role of ['owner', 'admin']) {
    await withPage({ at: conceptPath('tk-json-data-type', 'elements'), role, safety: unlocked(role) }, async (p) => {
      await openForm(p);
      const offer = fill(w.CH19, { concept });
      const want = `${ch('CH18', { concept })} ${offer}`;
      assert(squash(lineText(p)) === squash(want), `DO-S1 (${role}): the line reads "${want}": CH18, then the offer CH19, as for the instance's own concept (story firmware-safety-switch #3 AC-6; ${SAFETY_ADR} § 3, descriptionOffer({ firmware: true, locked: false }) gives the offer); got ${show(lineText(p))}`);
      const c = offerControl(p);
      assert(c && flat(vtext(c)) === offer && c.type === 'button' && c.props.type === 'button' && !isOff(c), `DO-S1 (${role}): the line holds the offer "${offer}" (CH19), a usable button of type button; got ${show(c && [flat(vtext(c)), c.props.type, isOff(c)])}`);
      assert(!lockLineOf(lineScope(p)) && !flat(vtext(p.env.tree)).includes(ch('CH332', { concept })), `DO-S1 (${role}): no CH332 and no lock line, since safety is off`);
      assert(!buttonNamed(formOf(p.env.tree) || p.env.tree, w.CH330), `DO-S1 (${role}): no "${w.CH330}" (CH330)`);
      assert(updates(p).length === 0, `DO-S1 (${role}): nothing is sent before the press`);
    });
  }
});

/** A spy for the context's recheck: a function that counts its calls. */
function spy() { const f = () => { f.calls += 1; }; f.calls = 0; return f; }

test('DO-S2: the offer refused firmware-concept reads, under CH69, CH339\'s second form then CH330, with CH340 and a recheck only for an offer sent while the page read safety off', async () => {
  const w = W();
  const wrong = [];
  const lock = refused(409, 'firmware-concept', { input: 'concept' });
  const variants = [
    // dog's offer stands with safety on; the graph's answer says dog came with a firmware install since the page read it.
    { what: 'sent locked', role: 'owner', sentOff: false, at: undefined, concept: 'dog' },
    { what: 'sent unlocked, owner', role: 'owner', sentOff: true, at: conceptPath('tk-json-data-type', 'elements'), concept: 'json data type' },
    { what: 'sent unlocked, admin', role: 'admin', sentOff: true, at: conceptPath('tk-json-data-type', 'elements'), concept: 'json data type' },
  ];
  for (const v of variants) {
    const recheck = spy();
    const safety = v.sentOff ? unlocked(v.role, { recheck }) : { role: v.role, recheck };
    try {
      await withPage({ ...(v.at ? { at: v.at } : {}), role: v.role, safety, answers: { update: lock } }, async (p) => {
        await openForm(p);
        const before = recheck.calls;
        await pressOffer(p);
        if (updates(p).length !== 1) wrong.push(`${v.what}: guard: the offer sent one update-property; got ${updates(p).length}`);
        const a = alertOf(formOf(p.env.tree));
        if (!a) { wrong.push(`${v.what}: a failure panel with the role alert, at the top of the form`); return; }
        if (!hasText(a, ch('CH69', { concept: v.concept }))) wrong.push(`${v.what}: under the offer's own title, "${ch('CH69', { concept: v.concept })}" (CH69); got ${show(flat(vtext(a)))}`);
        const f = followWrong(a, plain(fill(words('CH339')[1], { concept: v.concept })), { role: v.role, sentOff: v.sentOff });
        if (f) wrong.push(`${v.what}: ${f}`);
        if (flat(vtext(a)).includes(w.CH54)) wrong.push(`${v.what}: no CH54: the lock sentence stands in its place`);
        if (buttonNamed(a, w.CH53[0])) wrong.push(`${v.what}: no "${w.CH53[0]}" (CH53)`);
        if (buttonNamed(a, w.X33[0])) wrong.push(`${v.what}: no "${w.X33[0]}": the same change would be refused the same way (${SAFETY_ADR} § 5)`);
        const want = v.sentOff ? 1 : 0;
        if (recheck.calls - before !== want) wrong.push(`${v.what}: recheck ${v.sentOff ? 'once: the page had read safety off' : 'never: a lock refusal while the page reads safety on is expected'} (${SAFETY_ADR} § 5); it called ${recheck.calls - before} time(s)`);
      });
    } catch (err) { wrong.push(`${v.what}: ${firstLine(err.message)}`); }
  }
  assert(wrong.length === 0, `DO-S2 (story AC-12; ${SAFETY_ADR} § 5, "ChangeFailure ... firmware-concept: CH339"): ${wrong.join('; ')}`);
});

// ── DO6 to DO9: pressing the offer, and made optional ────────────────────────────────────────────────────────────

test('DO6: pressing CH19 asks nothing and sends update-property { property, required: false }; while it goes the control reads CH65 and stays focusable, Make and Cancel are disabled, and the inputs stay open', async () => {
  const held = hold();
  await withPage({ answers: { update: held } }, async (p) => {
    const w = W();
    await openRover(p);
    await typeIn(p, DESC, 'A good');
    const focusedBefore = p.focused.length;
    const c0 = offerControl(p);
    assert(c0, 'DO6: the offer stands');
    await pressOffer(p);
    const u = updates(p);
    assert(u.length === 1, `DO6: the first press sends the change at once, asking nothing first (design decision 10); got ${u.length} POST(s) to update-property`);
    assert(/^application\/json/.test(String(u[0].type)), `DO6: Content-Type application/json; got ${show(u[0].type)}`);
    assert(show(u[0].body) === show({ property: DESC_KEY, required: false }), `DO6: the body is { property: <the description property's tapestryKey>, required: false }, nothing else (${ADR6} Decision 4); got ${show(u[0].body)}`);
    assert(visibleAll(p.env.tree, (x) => x.props.role === 'dialog' || x.props.role === 'alertdialog').length === 0, 'DO6: no question, no dialog');
    const c = offerControl(p);
    const ch65 = fill(w.CH65, { concept: 'dog' });
    assert(c && flat(vtext(c)) === ch65, `DO6: the control reads "${ch65}" (CH65) while the change goes; got ${show(c && flat(vtext(c)))}`);
    assert(String(c.props['aria-disabled']) === 'true' && c.props.disabled !== true, `DO6: it is aria-disabled, never disabled, so focus stays on it (${ADR6} Decision 4); got aria-disabled ${show(c.props['aria-disabled'])}, disabled ${show(c.props.disabled)}`);
    assert(p.focused.length === focusedBefore, `DO6: nothing takes focus from the control while the change goes; got focus() on ${show(p.focused.slice(focusedBefore).map((x) => x.props.id || x.type))}`);
    await press(p, c, `"${ch65}"`);
    assert(updates(p).length === 1, 'DO6: the control ignores presses while the change goes');
    const form = formOf(p.env.tree);
    const make = makeButton(p, 'Rover');
    assert(make && make.props.disabled === true, `DO6: "${fill(w.CH26[0], { name: 'Rover' })}" is disabled and keeps its label: it is not making anything`);
    assert(!hasText(form, fill(w.CH32[1], { name: 'Rover' })), `DO6: the filled button does not read "${fill(w.CH32[1], { name: 'Rover' })}"`);
    const cancel = buttonNamed(form, w.CH27);
    assert(cancel && cancel.props.disabled === true, `DO6: "${w.CH27}" is disabled`);
    const open = [w.X127[0], DESC, 'weight', 'born'].map((l) => [l, fieldNamed(form, l)]);
    const shut = open.filter(([, x]) => !x || x.props.disabled === true).map(([l]) => l);
    const radios = Object.values(radiosOf(form, 'goodBoy') || {});
    assert(shut.length === 0 && radios.length === 2 && radios.every((r) => r.props.disabled !== true), `DO6: the inputs stay open to typing; closed or missing: ${show(shut)}, goodBoy's radios ${radios.length}`);
    held.release(null);
    await calm(p);
  });
});

test('DO7: updated: "· required" and the line go, typed values and field order stay, focus moves to Description, and the toast reads CH66 with "See the change" and Close named CH67; Make then sends no description', async () => {
  await withPage({}, async (p) => {
    const w = W();
    await openRover(p);
    await typeIn(p, DESC, 'A good dog');
    await typeIn(p, 'weight', '30');
    const order = fieldOrder(p);
    assert(show(order.slice(0, 3)) === show([w.X127[0], DESC, 'weight']), `DO7: the form opened with Name, then description and weight, the fields it requires (story 4's order); got ${show(order)}`);
    const describes = reads(p, 'describe').length;
    await pressOffer(p);
    const form = formOf(p.env.tree);
    assert(form, 'DO7: the form stays open');
    const again = reads(p, 'describe');
    assert(again.length === describes + 1 && sameQuery(again[again.length - 1], { concept: 'tk-dog', pov: 'everyone' }), `DO7: the form reads describe-concept again, once, with its own query (${ADR6} Decision 5); got ${again.length - describes} more`);
    const d = descInput(p);
    assert(d && labelOf(form, d) === DESC, `DO7: "${w.CH16}" goes from the Description label; got ${show(d && labelOf(form, d))}`);
    assert(!/requires that each element have a description|Make the description optional|Making the description optional/.test(flat(vtext(form))), `DO7: the line under Description goes, CH18 and the control with it; the form reads ${show(flat(vtext(form)).slice(0, 400))}`);
    assert(describedBy(p.env.tree, d).every((x) => !flat(vtext(x)).trim()), 'DO7: the input names no line with words in it');
    assert(nameInput(p).props.value === 'Rover' && d.props.value === 'A good dog' && fieldNamed(form, 'weight').props.value === '30', `DO7: what the reader typed stays; got name ${show(nameInput(p).props.value)}, description ${show(d.props.value)}, weight ${show(fieldNamed(form, 'weight').props.value)}`);
    assert(show(fieldOrder(p)) === show(order), `DO7: the fields keep the order the form opened with (${ADR6} Decision 5, keepOrder); was ${show(order)}, now ${show(fieldOrder(p))}`);
    assert(lastFocus(p) && lastFocus(p).props.id === d.props.id, `DO7: focus moves to the Description input; got ${show(lastFocus(p) && (lastFocus(p).props.id || lastFocus(p).type))}`);
    const t = toastOf(p.env.tree);
    const want = ch('CH66');
    assert(t && flat(vtext(t)).startsWith(want), `DO7: the toast reads "${want}" (CH66); got ${show(t && flat(vtext(t)))}`);
    const b = bolds(t);
    assert(b.includes('Saved.') && b.filter((x) => x === 'dog').length === 2, `DO7: "Saved." and dog, twice, are bold; got ${show(b)}`);
    const links = linksIn(t);
    assert(links.length === 1 && flat(vtext(links[0])) === w.CH34 && /\/explorer\/node\/tk-change-optional-1(\/|\?|$)/.test(links[0].props.href), `DO7: the toast's one link is "${w.CH34}" (CH34), opening the change entry update-property recorded; got ${show(links.map((a) => [flat(vtext(a)), a.props.href]))}`);
    const close = buttonsIn(t).find((x) => flat(vtext(x)) === w.CH64[0]);
    assert(close && close.props['aria-label'] === fill(w.CH67, { concept: 'dog' }), `DO7: "${w.CH64[0]}" is named "${fill(w.CH67, { concept: 'dog' })}" (CH67); got ${show(close && close.props['aria-label'])}`);
    assert(!isOff(makeButton(p, 'Rover')) && !isOff(buttonNamed(form, w.CH27)), 'DO7: Make and Cancel can be pressed again');
    // Now the element can be made without a description.
    await typeIn(p, DESC, '');
    await press(p, makeButton(p, 'Rover'), '"Make Rover"');
    const sent = posts(p);
    assert(sent.length === 1 && sent[0].body && sent[0].body.fields && !('description' in sent[0].body.fields), `DO7: Make sends create-element with no description; got ${show(sent.map((c) => c.body))}`);
    const t2 = toastOf(p.env.tree);
    assert(t2 && flat(vtext(t2)).startsWith(plain(fill(w.CH35, { name: 'Rover' }))) && !flat(vtext(p.env.tree)).includes(want), `DO7: CH35 replaces CH66, one toast at a time; got ${show(t2 && flat(vtext(t2)))}`);
  });
});

test('DO8: unchanged (the description was already optional): the form redraws the same way and the toast reads CH68 with Close alone', async () => {
  const G = makeGraph();
  // Another reader made the description optional after this form read dog: the graph holds it already.
  const elsewhere = () => { G.concepts.get('tk-dog').requires = false; return null; };
  await withPage({ graph: G, answers: { update: elsewhere } }, async (p) => {
    const w = W();
    await openRover(p);
    const describes = reads(p, 'describe').length;
    await pressOffer(p);
    assert(updates(p).length === 1, 'DO8: the change was sent');
    assert(reads(p, 'describe').length === describes + 1, 'DO8: the form reads describe-concept again all the same');
    const form = formOf(p.env.tree);
    const d = descInput(p);
    assert(d && labelOf(form, d) === DESC && !/requires that each element have a description|Make the description optional/.test(flat(vtext(form))), 'DO8: "· required" and the line go');
    const t = toastOf(p.env.tree);
    assert(t && flat(vtext(t)).startsWith(ch('CH68')), `DO8: the toast reads "${ch('CH68')}" (CH68); got ${show(t && flat(vtext(t)))}`);
    assert(linksIn(t).length === 0, `DO8: no "See the change": nothing changed, so no change entry; got ${show(linksIn(t).map((a) => flat(vtext(a))))}`);
    const close = buttonsIn(t);
    assert(close.length === 1 && flat(vtext(close[0])) === w.CH64[0] && close[0].props['aria-label'] === fill(w.CH67, { concept: 'dog' }), `DO8: "${w.CH64[0]}" alone, named CH67; got ${show(close.map((x) => [flat(vtext(x)), x.props['aria-label']]))}`);
    assert(!alertOf(form), 'DO8: it is not a failure');
    assert(lastFocus(p) && lastFocus(p).props.id === d.props.id, 'DO8: focus moves to the Description input');
  });
});

test('DO9: when the re-read fails, the page still agrees with the operation: the description is no longer required and the fields stay', async () => {
  await withPage({ answers: { describe: [null, R500] } }, async (p) => {
    const w = W();
    await openRover(p);
    await typeIn(p, 'weight', '30');
    await pressOffer(p);
    assert(reads(p, 'describe').length === 2, 'DO9: the re-read went, and failed');
    const form = formOf(p.env.tree);
    const d = descInput(p);
    assert(d && labelOf(form, d) === DESC, `DO9: the Description input stands without "${w.CH16}" (${ADR6} Decision 5, notRequired); got ${show(d && labelOf(form, d))}`);
    assert(!/requires that each element have a description|Make the description optional/.test(flat(vtext(form))), 'DO9: the line goes');
    assert(fieldNamed(form, 'weight') && fieldNamed(form, 'weight').props.value === '30' && nameInput(p).props.value === 'Rover', 'DO9: the fields stay, with what was typed: nothing falls back to the skeleton');
    assert(!alertOf(form), 'DO9: no failure panel: the change was made');
    const t = toastOf(p.env.tree);
    assert(t && flat(vtext(t)).startsWith(ch('CH66')), `DO9: the toast reads CH66; got ${show(t && flat(vtext(t)))}`);
  });
});

// ── DO10: after a blank description is refused ───────────────────────────────────────────────────────────────────

test('DO10: after a blank description is refused, CH45 takes CH18\'s place and CH19 follows; pressed, the panel recounts, weight\'s line stays, focus goes to Description, and with no problem left the panel goes', async () => {
  const w = W();
  const ch19 = fill(w.CH19, { concept: 'dog' });
  await withPage({ answers: { create: refusedFields(REQ_DESC(), REQ_WEIGHT()) } }, async (p) => {
    await openRover(p);
    await press(p, makeButton(p, 'Rover'), '"Make Rover"');
    assert(posts(p).length === 1, 'DO10: create-element was sent with the description blank');
    let form = formOf(p.env.tree);
    let d = descInput(p);
    assert(String(d.props['aria-invalid']) === 'true', 'DO10: the Description input carries aria-invalid, as story 4 has it');
    assert(squash(lineText(p)) === squash(`${CH45_DESCRIPTION} ${ch19}`), `DO10: the line reads "${CH45_DESCRIPTION} ${ch19}": CH45 in CH18's place, then CH19 (story AC4); got ${show(lineText(p))}`);
    assert(!lineText(p).includes(ch('CH18')), 'DO10: CH18 goes: the problem line already says what the JSON Schema requires');
    const many = plain(fill(w.CH44, { n: 2, concept: 'dog', name: 'Rover' }));
    let a = alertOf(form);
    assert(a && hasText(a, w.CH43) && flat(vtext(a)).includes(many), `DO10: the panel reads "${w.CH43}" and "${many}", as story 4 sets it; got ${show(a && flat(vtext(a)))}`);
    const ctl = offerControl(p);
    assert(ctl && flat(vtext(ctl)) === ch19, 'DO10: the control stands at the end of the problem line');
    await pressOffer(p);
    form = formOf(p.env.tree);
    d = descInput(p);
    assert(String(d.props['aria-invalid']) !== 'true', 'DO10: the Description input is no longer marked invalid');
    assert(describedBy(p.env.tree, d).every((x) => !/Needs a change|Make the description optional/.test(flat(vtext(x)))), `DO10: the problem line and the control go from under Description; got ${show(lineText(p))}`);
    assert(labelOf(form, d) === DESC, `DO10: "${w.CH16}" goes from the label`);
    a = alertOf(form);
    const one = plain(fill(w.CH44one, { concept: 'dog', name: 'Rover' }));
    assert(a && hasText(a, w.CH43) && flat(vtext(a)).includes(one) && !flat(vtext(a)).includes(many), `DO10: the panel counts again: "${one}" (CH44, one field); got ${show(a && flat(vtext(a)))}`);
    const weight = fieldNamed(form, 'weight');
    const wl = describedBy(p.env.tree, weight).map((x) => flat(vtext(x))).join(' ');
    assert(String(weight.props['aria-invalid']) === 'true' && wl.includes('requires weight.'), `DO10: weight's problem line stays as the operation reported it; got ${show(wl)}`);
    assert(lastFocus(p) && lastFocus(p).props.id === d.props.id, `DO10: focus moves to the Description input, not to the first problem left (${ADR6} Decision 5); got ${show(lastFocus(p) && lastFocus(p).props.id)}`);
  });
  await withPage({ answers: { create: [refusedFields(REQ_DESC()), null] } }, async (p) => {
    await openRover(p);
    await press(p, makeButton(p, 'Rover'), '"Make Rover"');
    assert(alertOf(formOf(p.env.tree)), 'DO10 (one problem): the panel shows');
    await pressOffer(p);
    const form = formOf(p.env.tree);
    assert(!alertOf(form) && !hasText(form, w.CH43), 'DO10 (one problem): with no problem left, the panel goes');
    assert(lastFocus(p) && lastFocus(p).props.id === descInput(p).props.id, 'DO10 (one problem): focus moves to the Description input');
    await press(p, makeButton(p, 'Rover'), '"Make Rover", again');
    const sent = posts(p);
    assert(sent.length === 2 && !('description' in ((sent[1].body && sent[1].body.fields) || {})), `DO10 (one problem): Make sends create-element again, still with no description; got ${show(sent.map((c) => c.body))}`);
    const t = toastOf(p.env.tree);
    assert(t && flat(vtext(t)).startsWith(plain(fill(w.CH35, { name: 'Rover' }))), `DO10 (one problem): and the element is made (CH35); got ${show(t && flat(vtext(t)))}`);
  });
});

// ── DO11 to DO13: refused ────────────────────────────────────────────────────────────────────────────────────────

test('DO11: refused by a rule, the panel at the top of the form reads CH69 over CH47 or CH54; the control goes for the form\'s life, the description stays required, and focus goes to Description', async () => {
  const w = W();
  await withPage({ answers: { update: refused(403, 'protected-concept'), create: refusedFields(REQ_DESC()) } }, async (p) => {
    await openRover(p);
    await pressOffer(p);
    const form = formOf(p.env.tree);
    const a = alertOf(form);
    assert(a, 'DO11 (protected-concept): a failure panel with the role alert');
    assert(hasText(a, ch('CH69')) && bolds(a).includes('dog'), `DO11 (protected-concept): its title is "${ch('CH69')}" (CH69), dog bold; got ${show(flat(vtext(a)))}`);
    assert(!hasText(a, w.CH43), `DO11 (protected-concept): not "${w.CH43}": the element was not being made`);
    assert(flat(vtext(a)).includes(ch('CH47')), `DO11 (protected-concept): its sentence is CH47; got ${show(flat(vtext(a)))}`);
    assert(!buttonNamed(a, w.X33[0]), `DO11 (protected-concept): no "${w.X33[0]}"`);
    const order = all(form, () => true);
    assert(order.indexOf(a) < order.indexOf(nameInput(p)), 'DO11: the panel stands at the top of the form, above Name');
    assert(squash(lineText(p)) === squash(ch('CH18')) && !offerControl(p), `DO11 (protected-concept): the control goes and CH18 stands alone; got ${show(lineText(p))}`);
    assert(labelOf(form, descInput(p)) === `${DESC} ${w.CH16}`, 'DO11: the description is still required');
    assert(lastFocus(p) && lastFocus(p).props.id === descInput(p).props.id, 'DO11: focus moves to the Description input');
    assert(!flat(vtext(p.env.tree)).includes(SECRET), 'DO11: none of the operation\'s own words reach the page');
    // For the rest of the form's life: a blank description refused shows CH45 with no control after it.
    await press(p, makeButton(p, 'Rover'), '"Make Rover"');
    assert(squash(lineText(p)) === squash(CH45_DESCRIPTION) && !offerControl(p), `DO11: after a refusal by a rule the control stays gone, even after a blank description is refused; got ${show(lineText(p))}`);
  });
  await withPage({ answers: { update: refused(409, 'tangled-tree') } }, async (p) => {
    await openRover(p);
    await pressOffer(p);
    const a = alertOf(formOf(p.env.tree));
    assert(a && hasText(a, ch('CH69')) && flat(vtext(a)).includes(w.CH54), `DO11 (another code): CH69 over CH54; got ${show(a && flat(vtext(a)))}`);
    const details = buttonNamed(a, w.CH53[0]);
    assert(details, `DO11 (another code): with "${w.CH53[0]}" (CH53)`);
    await press(p, details, `"${w.CH53[0]}"`);
    const a2 = alertOf(formOf(p.env.tree));
    assert(show(monoTexts(a2)) === show(['tangled-tree']), `DO11 (another code): it opens the refusal's code alone; got ${show(monoTexts(a2))}`);
    assert(squash(lineText(p)) === squash(ch('CH18')) && !offerControl(p), 'DO11 (another code): the control goes');
    assert(!flat(vtext(p.env.tree)).includes(SECRET), 'DO11 (another code): none of the operation\'s own words reach the page');
  });
});

test('DO12: when the Explorer could not reach the graph, the panel reads CH69 over CH52 with "Try again", which sends the same change; the control stays; a 401 goes to the gate', async () => {
  const w = W();
  for (const [what, failure] of [['a 500', R500], ['no answer', THROW]]) {
    await withPage({ answers: { update: [failure, null] } }, async (p) => {
      await openRover(p);
      await pressOffer(p);
      const a = alertOf(formOf(p.env.tree));
      assert(a && hasText(a, w.CH506) && flat(vtext(a)).includes(w.CH52), `DO12 (${what}): CH506 over CH52; got ${show(a && flat(vtext(a)))}`);
      const c = offerControl(p);
      assert(c && flat(vtext(c)) === fill(w.CH19, { concept: 'dog' }) && String(c.props['aria-disabled']) !== 'true', `DO12 (${what}): the control stays, reading CH19 again; got ${show(c && flat(vtext(c)))}`);
      assert(!buttonNamed(a, w.X33[0]), `DO12 (${what}): no "${w.X33[0]}" (X33)`);
      const reloadBtn = buttonNamed(a, w.CH507);
      assert(reloadBtn, `DO12 (${what}): with "${w.CH507}" (CH507)`);
      let reloads = 0;
      const prevReload = global.window.location.reload;
      global.window.location.reload = () => { reloads += 1; };
      try {
        await press(p, reloadBtn, `"${w.CH507}"`);
      } finally {
        global.window.location.reload = prevReload;
      }
      assert(reloads === 1 && updates(p).length === 1, `DO12 (${what}): "${w.CH507}" reloads with no second update; reloads=${reloads} updates=${updates(p).length}`);
    });
  }
  await withPage({ answers: { update: R401 } }, async (p) => {
    await openRover(p);
    await pressOffer(p);
    assert(updates(p).length === 1 && p.status.includes(401), `DO12: a 401 on update-property goes to the gate through onReadStatus; got ${show(p.status)}`);
  });
});

test('DO13: one panel to a form: the offer\'s refusal replaces the fields panel, the problem lines under the inputs stay, and the next Make clears it', async () => {
  const w = W();
  const two = refusedFields(REQ_DESC(), REQ_WEIGHT());
  await withPage({ answers: { create: two, update: refused(403, 'protected-concept') } }, async (p) => {
    await openRover(p);
    await press(p, makeButton(p, 'Rover'), '"Make Rover"');
    assert(hasText(alertOf(formOf(p.env.tree)), w.CH43), 'DO13: the fields panel shows first');
    await pressOffer(p);
    let form = formOf(p.env.tree);
    let alerts = visibleAll(form, (x) => x.props.role === 'alert');
    assert(alerts.length === 1, `DO13: one panel in the form; got ${alerts.length}`);
    assert(hasText(alerts[0], ch('CH69')) && !hasText(alerts[0], w.CH43) && !flat(vtext(alerts[0])).includes('fields do not fit'), `DO13: the offer's panel replaced the fields panel; got ${show(flat(vtext(alerts[0])))}`);
    const d = descInput(p);
    const weight = fieldNamed(form, 'weight');
    const wl = describedBy(p.env.tree, weight).map((x) => flat(vtext(x))).join(' ');
    assert(String(d.props['aria-invalid']) === 'true' && squash(lineText(p)) === squash(CH45_DESCRIPTION), `DO13: the description's problem line stays (the control gone after the refusal); got ${show(lineText(p))}`);
    assert(String(weight.props['aria-invalid']) === 'true' && wl.includes('requires weight.'), `DO13: weight's problem line stays; got ${show(wl)}`);
    await press(p, makeButton(p, 'Rover'), '"Make Rover", again');
    form = formOf(p.env.tree);
    alerts = visibleAll(form, (x) => x.props.role === 'alert');
    assert(posts(p).length === 2 && alerts.length === 1 && hasText(alerts[0], w.CH43) && !hasText(alerts[0], ch('CH69')), `DO13: Make clears the offer's panel, and its own answer's panel shows; got ${show(alerts.map((x) => flat(vtext(x))))}`);
  });
});

// ── DO14 and DO15 ────────────────────────────────────────────────────────────────────────────────────────────────

test('DO14: while an element is being made, the offer control is disabled with the form\'s other controls', async () => {
  const held = hold();
  await withPage({ answers: { create: held } }, async (p) => {
    await openRover(p);
    assert(offerControl(p) && !isOff(offerControl(p)), 'DO14: the offer stands before Make');
    await press(p, makeButton(p, 'Rover'), '"Make Rover"');
    assert(posts(p).length === 1, 'DO14: create-element is on its way');
    const c = offerControl(p);
    // A browser fires no click on a disabled button (this harness's press would), so the attribute is the check.
    assert(c && c.props.disabled === true, `DO14: the offer control is disabled while create-element goes (${ADR6} Decision 4); got disabled ${show(c && c.props.disabled)}`);
    held.release(null);
    await calm(p);
  });
});

test('DO15: useDescriptionOffer.js sends the offer; explorer.css holds .explorer-field-note in tokens, with no motion and nothing red, on a line of its own under 1024 px; the text control keeps 44 px and its muted unavailable state', () => {
  const src = (f) => fs.readFileSync(path.join(EXPLORER, f), 'utf8');
  const wrong = [];
  const HOOK = 'useDescriptionOffer.js';
  if (!fs.existsSync(path.join(EXPLORER, HOOK))) wrong.push(`ui/src/pages/explorer/${HOOK} does not exist (${ADR6} Decision 4, the hook that holds everything the offer does)`);
  else {
    const hook = src(HOOK);
    if (!hook.includes('/api/tapestry/graph/update-property')) wrong.push(`${HOOK} sends /api/tapestry/graph/update-property`);
    if (!hook.includes('/api/tapestry/graph/describe-properties')) wrong.push(`${HOOK} reads /api/tapestry/graph/describe-properties`);
    if (!/useChange/.test(hook)) wrong.push(`${HOOK} sends through useChange, the one file that may POST`);
  }
  // Comments out first, so a rule's selector is only its selector.
  const css = src('explorer.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  css.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => { rules.push({ sel: sel.trim(), body }); return m; });
  const note = rules.filter((r) => /explorer-field-note/.test(r.sel));
  if (!note.length) wrong.push('explorer.css has no .explorer-field-note rule');
  const noteText = note.map((r) => `${r.sel}{${r.body}}`).join('\n');
  if (/transition|animation/.test(noteText)) wrong.push('the note has no motion');
  if (/destructive|danger|\bred\b|#[0-9a-f]{3,8}\b|rgba?\(\s*\d|hsla?\(\s*\d/i.test(noteText)) wrong.push('the note uses tokens only and nothing red (no --destructive, no colour literal), so Light and Dark follow');
  const narrow = [...css.matchAll(/@media[^{]*max-width:\s*1023px[^{]*\{/g)].some((m) => {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    while (i < css.length && depth > 0) { if (css[i] === '{') depth += 1; else if (css[i] === '}') depth -= 1; i += 1; }
    return /explorer-field-note/.test(css.slice(start, i));
  });
  // The Word page's Fields card pads its notes (story tapestry-explorer-read #6); that padding stays inside the card,
  // and nothing outside it pads the form's line, which sits flush under the input as the drawing's .ln (review 1,
  // blocking 1).
  const noteSels = (r) => r.sel.split(',').map((x) => x.trim()).filter((x) => /\.explorer-field-note$/.test(x));
  const padded = (r) => /(^|;)\s*padding(-[a-z]+)?\s*:\s*(?!0\s*(;|$))/.test(r.body.trim());
  const leaks = rules.filter((r) => padded(r) && noteSels(r).some((x) => !/\.explorer-fields\b/.test(x)));
  if (leaks.length) wrong.push(`no rule outside the Fields card pads .explorer-field-note, so the form's line starts at the input's left edge with nothing under it; got ${leaks.map((r) => r.sel).join(' | ')}`);
  const cardNote = rules.some((r) => noteSels(r).some((x) => /\.explorer-fields\b/.test(x)) && /padding:\s*0 var\(--space-4\) var\(--space-4\)/.test(r.body));
  if (!cardNote) wrong.push('the Word page\'s Fields card keeps its notes\' padding: a rule under .explorer-fields gives .explorer-field-note padding: 0 var(--space-4) var(--space-4)');
  if (!narrow) wrong.push(`under 1024 px the control takes a line of its own: a max-width: 1023px media rule names .explorer-field-note (${ADR6} Decision 9)`);
  const tc = rules.filter((r) => /\.explorer-text-control\b/.test(r.sel));
  if (!tc.some((r) => /^\.explorer \.explorer-text-control$/.test(r.sel) && /height:\s*var\(--control-h\)/.test(r.body))) wrong.push('the text control stays 44 px high (height: var(--control-h))');
  if (!tc.some((r) => /\[aria-disabled="true"\]/.test(r.sel) && /color:\s*var\(--text-muted\)/.test(r.body))) wrong.push('the text control takes --text-muted when aria-disabled is true (CH65)');
  assert(wrong.length === 0, `DO15 (story AC6; ${ADR6} Decisions 4 and 9): ${wrong.join('; ')}`);
});

// ── DO16: beside story 5's box ───────────────────────────────────────────────────────────────────────────────────

test('DO16: beside story 5\'s box, the offer shows only once the fields do, and while it goes the box\'s "Add this {name} to {concept}" is disabled too', async () => {
  const w = W();
  const K_PET_BUDDY = '5e6f7a8b-0000-4000-8000-000000000002';
  // graph lookup-name finds one Buddy, the instance's own, in pet: the box offers to add it to dog, or a new Buddy.
  const buddy = { tapestryKey: K_PET_BUDDY, name: 'Buddy', address: `39999:${AUTHOR}:${K_PET_BUDDY}`, author: AUTHOR, own: true, kind: 'word', concepts: [{ tapestryKey: 'tk-pet', name: 'pet' }], inConcept: false };
  const lookup = (call) => ok({ pov: POV, name: call.query.get('name'), concept: call.query.get('concept'), wordKey: 'tk-word', total: 1, matches: [buddy], repeat: null, cursor: null });
  const held = hold();
  await withPage({ answers: { lookup, update: held } }, async (p) => {
    await openForm(p);
    await typeIn(p, w.X127[0], 'Buddy');
    await new Promise((r) => setTimeout(r, 380));
    await calm(p);
    const addText = fill(w.CH40, { name: 'Buddy', concept: 'dog' });
    const add = () => buttonsIn(formOf(p.env.tree)).find((b) => flat(vtext(b)) === addText) || null;
    assert(add(), `DO16: story 5's box shows "${addText}" (CH40) for the Buddy in pet`);
    assert(!descInput(p) && !offerControl(p), `DO16: while the box waits for a choice, the fields are hidden, and the offer with them (${ADR6} Decision 10, point 5)`);
    const makeNew = buttonsIn(formOf(p.env.tree)).find((b) => flat(vtext(b)) === fill(w.CH41[2], { name: 'Buddy' }));
    await press(p, makeNew, `"${fill(w.CH41[2], { name: 'Buddy' })}"`);
    assert(descInput(p) && offerControl(p), `DO16: choosing "${fill(w.CH41[2], { name: 'Buddy' })}" shows the fields, and the offer under Description`);
    assert(!isOff(add()), `DO16: before the offer is pressed, "${addText}" can be pressed`);
    await pressOffer(p);
    assert(updates(p).length === 1, 'DO16: the offer was sent');
    assert(add() && isOff(add()), `DO16: while the offer goes, "${addText}" is disabled too: add-to-concept checks the fields against a JSON Schema that is changing (${ADR6} Decision 4, and Decision 10, point 1)`);
    held.release(null);
    await calm(p);
    assert(add() && !isOff(add()), `DO16: once the change is answered, "${addText}" can be pressed again`);
  });
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-change #6: make a required description optional${NL}`);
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
