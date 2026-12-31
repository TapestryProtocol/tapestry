'use strict';
/**
 * firmware-safety-switch #4 (Loom A12.15.d): "Restore firmware's version…" on a word's page, rendered in Node from the
 * outside. The page's read of lifecycle firmware-edits and who sends it, the control CH348 in the title row, the
 * restore's confirm card (CH349 to CH352, CH357, CH358), the restore through seed-firmware and its toast (CH353, CH64),
 * the failure panel (CH43, CH52 with X33, CH54 with CH53), and the restore card beside the delete card (CH14, CH55).
 *
 * Story: engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.md
 * ADR:   engineering-team/decisions/firmware-safety-switch/0004-load-bearing-confirm-and-restore.md (with Amendment 1, as
 *        the plan states it: items 1 to 3)
 * Plan:  engineering-team/stories/firmware-safety-switch/4-load-bearing-confirm-and-restore.test-plan.md
 * Design: product-team/guides/tapestry-explorer-design-guide.md, "Firmware safety, and firmware's own items (A12.15)":
 *        'Story 4: "Restore firmware's version"'; decisions 74 to 76. Words: CH341 to CH358, read at run time.
 *
 * Stack-free. The harness is test/tapestry-explorer-delete-node.test.js's (the stand-in router that keeps a navigation's
 * state, the design system's Button and Card, the window, the tree readers, the recorded focus, the stand-in for
 * ExplorerPage with its toast, and o.safety, which wraps the outlet in FirmwareSafetyContext.Provider with
 * { ...DEFAULT_SAFETY, ...o.safety }), copied as each page suite copies it, with two changes: the fake fetch serves
 * /api/tapestry/lifecycle/ as well as /api/tapestry/graph/, and the fake graph holds each word's edits answer. fetch
 * answers, by kind, the delete-node suite's kinds and two more:
 *   - 'word'         GET  list-validation-nodes     the word's head: node (with own), concepts, place
 *   - 'nodeConcepts' GET  list-node-concepts        the word's concepts
 *   - 'fields'       GET  list-node-fields          no fields
 *   - 'nonWord'      GET  describe-non-word         a node outside every concept (kind 'outside')
 *   - 'section'      GET  describe-section          no-section
 *   - 'moves'        GET  list-element-moves        no moves
 *   - 'dry'          POST delete-node, dryRun true  refused firmware-node for Fido (safety on), would-delete for Rover
 *   - 'delete'       POST delete-node               deleted
 *   - 'edits'        GET  lifecycle/firmware-edits  { count, nodes, relationships, first, more, wouldAdd } for ?node=,
 *                                                   as the fake graph holds it (empty for a word it holds none for)
 *   - 'seed'         POST lifecycle/seed-firmware   seed-firmware's answer; a take naming Fido clears Fido's edits
 *
 * Rover is one of the instance's own words (own: true): the edits read lists nothing for it. Fido is one of firmware's
 * own words (own: true too: the page's head can't tell them apart, Amendment 1 item 2), an element of dog; the edits
 * answer lists it when a test sets it so: its node item, a moved membership (HAS_ELEMENT from "firmware dogs", a set of
 * dog, which the page's concepts hold) and a taken-out one (HAS_ELEMENT from "working breeds", a set of breed, which
 * they don't). Rex is another author's word (own: false). "stray node" stands outside every concept.
 *
 *   RF1  for the owner on a word of its own (Fido, and Rover), one GET of /api/tapestry/lifecycle/firmware-edits with
 *        { node } alone, sent once the page read has answered and not while it is out
 *   RF2  an answer listing Fido's node item: CH348 in the title row, a button type="button" with aria-expanded false,
 *        before "Delete Fido…" (Fido's check answering would-delete, safety off); none while the read is out
 *   RF2b (review round 1, finding 18) "Delete Fido…" stands in the title row's controls group (explorer-title-controls),
 *        the row's last child, before the edits read answers and after: CH348 joins that group, so the delete control
 *        never changes parent (a move would remount it and drop focus held on it); the group wraps under 1024 px
 *   RF3a no control, and no panel or skeleton (decision 76), when the answer lists nothing (Rover; Fido) and when the
 *        read throws or answers 500; the read is sent in each
 *   RF3b no control and no read for an admin, on a word with own false, and on a page outside every concept
 *   RF4  the press opens the card at the top of the content: its h2 CH349 focused, with tabIndex -1; CH350;
 *        the filled CH351, then CH352; the control aria-expanded true; no red; nothing sent
 *   RF5  CH352, Esc and the control again each close the card, send nothing, and put focus back on the control
 *   RF6  CH351 sends one JSON POST of { take: [Fido's key] } to lifecycle/seed-firmware, with no takeRelationships key;
 *        while it is out the button reads CH351's second form and both buttons are disabled; on 200 the card closes,
 *        the page read and the edits read go again, the toast reads CH353 with "Close" alone (CH353's second string
 *        its accessible name), the control is gone, and focus is on the page's h1
 *   RF7  a taken-out membership: CH357's first form in the card; the POST adds takeRelationships [{ type, from, to }]
 *        by tapestryKey; the moved membership listed beside it is in neither
 *   RF8  wouldAdd 2: CH358's second form, after CH350; wouldAdd 1: its first; wouldAdd 0: neither
 *   RF9  the failure panel in the card's place, titled CH43: a thrown fetch and a 500 read CH52 with "Try again", which
 *        sends the same body again; 409 busy reads CH54 with CH53, which opens the code busy; the control stays and
 *        the page is not read again
 *   RF10 opening the restore card closes the delete card, and opening the delete card closes the restore card
 *   RF11 with the default context (safety on, Fido's check refused firmware-node), the control shows for the owner
 *   RF12 no node item, only a taken-out membership (decision 74): the control shows, and the card holds CH350 and CH357
 *   RF10b (review round 1, finding 2) while the delete is sending, pressing CH348 does nothing: no restore card opens,
 *        the delete card stays, nothing more is sent, and CH348 reads closed; once the delete has answered, the press
 *        opens the restore card and closes the delete card, as RF10
 *   RF13 (review round 1, finding 5) a restore answered 200 after the reader left the page: CH353's toast shows where the
 *        reader is, with no focus move and no read of Fido's page or edits, as a delete's toast (DN15)
 *   RF14 (review round 1, finding 11) a restore refused after its card closed (the delete card opened while it went):
 *        no failure panel; the delete card stands as it was; the next CH348 opens the card at its confirm
 *
 * EXPECTED NOW (Test Design, before Implementation): no Explorer file reads lifecycle firmware-edits or sends
 * seed-firmware, and WORDS lacks CH342 to CH358. RF1, RF2 and RF3a fail at the edits read, which the page never sends
 * ("one GET ... got 0", "the page sends the edits read ... got none"); RF2, RF4 to RF12 fail at the missing control
 * ("the title row holds "Restore firmware's version…" (CH348)"), each case stopping there so later cases still run.
 * RF3b passes now: it asks that nothing be sent and nothing shown for an admin, a word with own false and a page
 * outside every concept, each paired with a guard that the page drew its head.
 * EXPECTED NOW (review round 1, before its fixes): RF10b fails at "the restore card does not open", since the press
 * opens it beside the sending delete card; RF13 fails at the toast, which a restore answered after the page has gone
 * never shows. RF14 passes now: it pins that no panel shows (finding 11).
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
const ADR = 'ADR firmware-safety-switch/0004';
// Story firmware-safety-switch #3: the safety context, loaded only by a case that passes a safety value.
const SAFETY_CONTEXT = path.join(EXPLORER, 'FirmwareSafetyContext.jsx');
const SAFETY_ADR = 'ADR firmware-safety-switch/0003';
const HOST = 'home.tapestry.example';
const GRAPH_API = '/api/tapestry/graph/';
// Story firmware-safety-switch #4: the edits read and the restore (plan, "Names this plan fixes", "The pages").
const LIFECYCLE_API = '/api/tapestry/lifecycle/';
const EDITS_PATH = '/api/tapestry/lifecycle/firmware-edits';
const SEED_PATH = '/api/tapestry/lifecycle/seed-firmware';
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

// The operation's own words: no page may show them (design guide, "A refusal").
const SECRET = 'Fido per design D9: run lifecycle seed-firmware with take';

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
    CH14: one('CH14'), CH34: one('CH34'), CH47: one('CH47'), CH50: words('CH50'), CH52: one('CH52'), CH53: words('CH53'), CH506: one('CH506'), CH507: one('CH507'),
    CH54: one('CH54'), CH55: one('CH55'), CH56: one('CH56'), CH57: one('CH57'), CH58: one('CH58'), CH59: one('CH59'),
    CH60: one('CH60'), CH64: words('CH64'), CH137: words('CH137'), CH138: one('CH138'), CH139: one('CH139'), CH140: one('CH140'),
    CH142: words('CH142'), CH341: words('CH341'),
    X33: words('X33'), X177: words('X177'),
    // Story firmware-safety-switch #4: CH43 titles the restore's failure panel; CH348 to CH358 (design words § 4.9).
    CH43: one('CH43'), CH348: one('CH348'), CH349: one('CH349'), CH350: one('CH350'), CH351: words('CH351'),
    CH352: one('CH352'), CH353: words('CH353'), CH357: words('CH357'), CH358: words('CH358'),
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

// Story firmware-safety-switch #4: the sets the edits answer names. "firmware dogs" is a set of dog, one of Fido's
// concepts, so its missing membership is a move (ADR 0004 § 5c); "working breeds" is a set of breed, which Fido is no
// longer in, so its missing membership is a take-out the restore brings back (decision 74).
const BREED_C = { tapestryKey: 'tk-breed', name: 'breed' };
const FW_DOGS = { tapestryKey: 'tk-fw-dogs', name: 'firmware dogs', concept: DOG_C };
const WORKING_BREEDS = { tapestryKey: 'tk-working-breeds', name: 'working breeds', concept: BREED_C };
const HERDING_BREEDS = { tapestryKey: 'tk-herding-breeds', name: 'herding breeds', concept: BREED_C };

function makeGraph() {
  const words2 = new Map();
  const add = (k, name, o = {}) => {
    const wd = {
      key: k, name, node: nodeOf(k, name, o), concepts: o.concepts || [DOG_C],
      place: o.place === undefined ? { as: 'element', concept: DOG_C } : o.place,
      rels: o.rels || [], tags: o.tags || 0, letter: !!o.letter, outside: o.outside === true,
    };
    words2.set(k, wd);
    return wd;
  };
  add('tk-rover', 'Rover', {
    rels: [rel('LIVES_ON', 'out', nodeOf('tk-farm', 'the farm')), rel('CHILD_OF', 'out', nodeOf('tk-bella', 'Bella')), rel('FRIEND_OF', 'in', nodeOf('tk-max', 'Max'))],
    tags: 1,
  });
  add('tk-rex', 'Rex', { author: OTHER, own: false });
  add('tk-fido', 'Fido');
  add('tk-dog-superset', DOG_SUPERSET.name, { place: { as: 'superset', concept: DOG_C } });
  // A node outside every concept: its page read answers no concepts, so the page reads describe-non-word.
  add('tk-stray', 'stray node', { concepts: [], place: null, outside: true });
  const dog = { key: 'tk-dog', name: 'dog', names: { singular: 'dog', plural: 'dogs' }, superset: DOG_SUPERSET };
  // edits: node key → the edits read's data for ?node=; a word with none answers the empty read.
  return { words: words2, dog, gone: new Set(), deleted: 0, edits: new Map(), seeded: 0 };
}
const ok = (data) => ({ __status: 200, body: { success: true, data } });
const refused = (status, code, extra = {}) => ({ __status: status, body: { success: false, error: SECRET, code, ...extra } });
const R500 = { __status: 500, body: { success: false, error: `lifecycle seed-firmware failed: ${SECRET}`, code: 'failed' } };
const THROW = { __throw: 'Failed to fetch' };
const answerNode = (wd) => ({ ...wd.node, hasLetter: wd.letter });
const CONCEPTS_WERE = [{ concept: 'tk-dog', name: 'dog', address: `39998:${AUTHOR}:dog` }];

// ── the edits read's answer (plan, "Item shapes"; ADR 0004 Amendment 1 item 1) ──────────────────────────────────────

const LAST = { at: '2026-12-20T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph update-node', entry: 'tk-change-7' };
const addressOf = (k) => `39999:${AUTHOR}:${k}`;
/** A node item: the word's own JSON or name differs from what firmware installed. */
const nodeItem = (wd) => ({ kind: 'node', address: wd.node.address, tapestryKey: wd.key, name: wd.name, differs: ['json'], last: LAST });
/** A relationship item into the word: HAS_ELEMENT from `set`, whose concept the from end carries. */
const relItem = (set, wd, differs = 'missing') => ({
  kind: 'relationship', type: 'HAS_ELEMENT',
  from: { address: addressOf(set.tapestryKey), tapestryKey: set.tapestryKey, name: set.name, concept: set.concept ? { tapestryKey: set.concept.tapestryKey, name: set.concept.name } : null },
  to: { address: wd.node.address, tapestryKey: wd.key, name: wd.name },
  differs, last: { ...LAST, operation: differs === 'missing' ? 'graph remove-from-concept' : 'graph update-node' },
});
/** The read's data: { count, nodes, relationships, first, more, wouldAdd }. */
function editsData(items, wouldAdd = 0) {
  const nodes = items.filter((i) => i.kind === 'node').length;
  return { count: items.length, nodes, relationships: items.length - nodes, first: items, more: 0, wouldAdd };
}
/** Set what the edits read answers for Fido, and return the graph. */
function withFidoEdits(G, items, wouldAdd = 0) {
  G.edits.set('tk-fido', editsData(items, wouldAdd));
  return G;
}
const fidoOf = (G) => G.words.get('tk-fido');
/** seed-firmware's answer to a take: Fido updated, with its change entry. */
function seedAnswer(G, call) {
  const take = call.body && Array.isArray(call.body.take) ? call.body.take : [];
  for (const k of take) G.edits.delete(k);
  G.seeded += 1;
  const nodes = take.map((k) => ({ outcome: 'updated', tapestryKey: k, address: addressOf(k), role: 'element', file: 'concepts/dog.json' }));
  return ok({
    version: '1.0.0', source: { kind: 'files', digest: 'd'.repeat(64), files: [] }, nodes, counts: { added: 0, updated: nodes.length, kept: 0, unchanged: 40 },
    relationships: { added: [], removed: [], changed: [], kept: [], unchanged: 60, others: 0 }, letterOutOfDate: [], cacheOutOfDate: 0,
    rulesCheck: { findings: 0, rules: [], judged: 0, first: [], more: 0, leftOut: [] },
    change: { id: `tk-change-seed-${G.seeded}`, at: '2026-12-21T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'lifecycle seed-firmware', changes: [] },
    note: SECRET,
  });
}

/** delete-node's answer for a word, as it gives it: with dryRun would-delete, without it deleted (the fake drops it). */
function deleteAnswer(G, call) {
  const k = call.body && call.body.node;
  const wd = G.words.get(k);
  if (!wd) return refused(404, 'unknown-node');
  if (G.gone.has(k)) return ok({ outcome: 'already-gone', node: answerNode(wd), concepts: CONCEPTS_WERE, relationships: [], tags: 0, letterRemains: wd.letter, cacheRemains: false, deletion: { id: 'tk-change-0' }, reasons: [], note: SECRET });
  // Fido is firmware's: with safety on, its check is refused (story 3); RF2 and RF10 give the answer with safety off.
  if (k === 'tk-fido') return refused(409, 'firmware-node', { input: 'node' });
  if (k === 'tk-rex') return refused(403, 'not-own-node', { input: 'node' });
  const base = { node: answerNode(wd), concepts: CONCEPTS_WERE, relationships: wd.rels, tags: wd.tags, letterRemains: wd.letter, cacheRemains: false, deletion: null, reasons: [], note: SECRET };
  if (call.body.dryRun === true) return ok({ outcome: 'would-delete', ...base, change: null });
  G.gone.add(k);
  G.deleted += 1;
  return ok({ outcome: 'deleted', ...base, change: { id: `tk-change-${G.deleted}`, at: '2026-12-15T12:00:00.000Z', by: { role: 'owner', pubkey: AUTHOR }, operation: 'graph delete-node', changes: [] } });
}
/** Fido's check as delete-node answers it with safety off: would-delete, one of firmware's own. */
const fidoWouldDelete = (G) => (call) => {
  const wd = G.words.get(call.body.node);
  return ok({ outcome: 'would-delete', node: answerNode(wd), concepts: CONCEPTS_WERE, relationships: wd.rels, tags: wd.tags, letterRemains: false, cacheRemains: false, deletion: null, reasons: [], note: SECRET, change: null, firmware: true });
};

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
    if (call.kind === 'nonWord') {
      if (wd.outside) return ok({ node: wd.node, kind: 'outside', workedOutName: null, pov: POV, outside: { isHeader: false, names: null, description: null } });
      return ok({ node: wd.node, kind: 'word', workedOutName: null, pov: POV });
    }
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
  // sections {}), so its honest answer is no-section: no edit control and no reason line.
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
  // Story firmware-safety-switch #4: the edits read, for one node, as the graph holds it now; and the restore.
  if (call.kind === 'edits') return ok(G.edits.get(q.get('node')) || editsData([], 0));
  if (call.kind === 'seed') return seedAnswer(G, call);
  return R500;
}

function kindOf(op, q, method, body) {
  // Story firmware-safety-switch #4 (plan, "The pages"): the edits read is a GET, the restore a POST.
  if (op === 'lifecycle/firmware-edits') return method === 'GET' ? 'edits' : null;
  if (op === 'lifecycle/seed-firmware') return method === 'POST' ? 'seed' : null;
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
const secretShown = (tree) => flat(vtext(tree)).includes(SECRET) || /delete-node|seed-firmware|firmware-edits/.test(flat(vtext(tree)));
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

// ── story 4: reading the restore's control, card, panel and toast ──────────────────────────────────────────────────

/** The text node that reads `s`: the deepest visible element whose words are `s`. */
function textNode(scope, s) {
  const hits = visibleAll(scope, (x) => flat(vtext(x)) === s);
  return hits.find((x) => !hits.some((y) => y !== x && contains(x, y))) || null;
}
/** Let the page draw again till `cond` holds, a few rounds at most: the page read, then the edits read, each answer. */
async function until(p, cond, rounds = 12) {
  for (let i = 0; i < rounds && !cond(); i += 1) await calm(p);
  return cond();
}
const wordReads = (p) => p.f.calls.filter((c) => c.kind === 'word').length;
const editsReads = (p) => p.f.calls.filter((c) => c.kind === 'edits');
const seeds = (p) => p.f.calls.filter((c) => c.kind === 'seed');
const posts = (p) => p.f.calls.filter((c) => c.method !== 'GET');
const tabsOf = (tree) => visibleAll(tree, (x) => x.type === 'nav' && hasClass(x, 'explorer-tabs'))[0] || null;
const titleRowWords = (tree) => show(titleRow(tree) && flat(vtext(titleRow(tree))));
/** "Restore firmware's version…" (CH348) in the title row, and anywhere on the page. */
const restoreControl = (tree) => { const row = titleRow(tree); return row ? buttonNamed(row, W().CH348) : null; };
const restoreControls = (tree) => buttonsIn(tree).filter((b) => nameOf(b) === W().CH348);
const restoreTitleText = (name) => fill(W().CH349, { name });
const restoreTitle = (tree, name) => titleIn(tree, restoreTitleText(name));
/** The restore's card: the nearest part over its title (CH349) that holds "Keep this version" (CH352), else cardOf's. */
function restoreCard(tree, name) {
  const t = restoreTitle(tree, name);
  if (!t) return null;
  const up = pathTo(tree, t) || [];
  for (let i = up.length - 2; i >= 0; i -= 1) if (buttonsIn(up[i]).some((b) => nameOf(b) === W().CH352)) return up[i];
  return cardOf(tree, restoreTitleText(name));
}
const restoreButton = (tree, name, form = 0) => { const c = restoreCard(tree, name); return c ? buttonNamed(c, fill(W().CH351[form], { name })) : null; };
const keepButton = (tree, name) => { const c = restoreCard(tree, name); return c ? buttonNamed(c, W().CH352) : null; };
const deleteTitle = (tree, name) => titleIn(tree, fill(W().CH55, { name }));
const boldOf = (s) => ((String(s).match(/\*\*(.+?)\*\*/) || [])[1] || null);
/** The toast after a restore: the status region holding CH353's bold words. */
const restoredToast = (tree) => { const b = boldOf(W().CH353[0]); return b ? visibleAll(tree, (x) => x.props.role === 'status' && flat(vtext(x)).includes(b))[0] || null : null; };
const redIn = (scope) => all(scope, (x) => !!x && !!x.props && (hasClass(x, 'explorer-failure') || /destructive|danger/.test(String(x.props.className || '')))).length > 0;
/** JSON with every object's keys sorted, so two bodies compare whatever order their keys were written in. */
function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])]));
  return v;
}
const sameBody = (a, b) => show(canon(a)) === show(canon(b));
/** A variant's failure, labelled once: the message as it stands when it already names the variant. */
const caught = (label, err) => (String(err && err.message).includes(label) ? firstLine(err.message) : `${label}: ${firstLine(err && err.message)}`);

/** Wait for "Restore firmware's version…" in the title row, and stop the case there, saying so, when it never comes. */
async function restoreShows(p, what, name = 'Fido') {
  await until(p, () => !!restoreControl(p.env.tree));
  const c = restoreControl(p.env.tree);
  assert(c, `${what}: the title row holds "${W().CH348}" (CH348) once the edits read lists ${name}; the title row reads ${titleRowWords(p.env.tree)}; edits reads sent: ${editsReads(p).length}`);
  return c;
}
async function openRestore(p, what, name = 'Fido') {
  const c = await restoreShows(p, what, name);
  await press(p, c, `"${W().CH348}"`);
  return restoreCard(p.env.tree, name);
}
/** Press "Restore {name}" (CH351), stopping the case, saying so, when the card holds none. */
async function sendRestore(p, what, name = 'Fido') {
  const b = restoreButton(p.env.tree, name, 0);
  assert(b, `${what}: the restore's card holds the filled "${fill(W().CH351[0], { name })}" (CH351); the card reads ${show(restoreCard(p.env.tree, name) && flat(vtext(restoreCard(p.env.tree, name))))}`);
  await press(p, b, `"${fill(W().CH351[0], { name })}"`);
  return p.env.tree;
}
/** A graph whose edits read lists Fido's own node item, and the items given after it. */
const fidoChanged = (more = [], wouldAdd = 0) => { const G = makeGraph(); return withFidoEdits(G, [nodeItem(fidoOf(G)), ...more.map((f) => f(fidoOf(G)))], wouldAdd); };
const movedIn = (wd) => relItem(FW_DOGS, wd);
const takenOut = (wd) => relItem(WORKING_BREEDS, wd);
const FIDO = nodePath('tk-fido');

// ── RF1 to RF3: the read, and who sees the control ─────────────────────────────────────────────────────────────

test('RF1: for the owner on a word of its own (Fido, and Rover), one GET of lifecycle firmware-edits with { node } alone, sent once the page read has answered and not while it is out', async () => {
  const wrong = [];
  for (const [k, name] of [['tk-fido', 'Fido'], ['tk-rover', 'Rover']]) {
    const h = hold();
    try {
      await withPage({ at: nodePath(k), answers: { word: h } }, async (p) => {
        await calm(p);
        if (editsReads(p).length) wrong.push(`${name}: no edits read while the page read is out; got ${editsReads(p).length}`);
        h.release(null);
        await until(p, () => editsReads(p).length > 0, 6);
        await calm(p);
        assert(titleRow(p.env.tree) && pageTitleIs(p.env.tree, name), `RF1 ${name}: guard: the page read answers and the word's head shows "${name}"`);
        const e = editsReads(p);
        if (e.length !== 1) { wrong.push(`${name}: one GET of ${EDITS_PATH}?node=${k} once the page read has answered (Amendment 1 item 2: any word whose head reads own true); got ${e.length}`); return; }
        const c = e[0];
        if (c.method !== 'GET' || c.pathname !== EDITS_PATH) wrong.push(`${name}: a GET of ${EDITS_PATH}; got ${c.method} ${c.pathname}`);
        if (c.query.get('node') !== k || show([...c.query.keys()]) !== show(['node'])) wrong.push(`${name}: it reads { node: ${k} } alone; got ${c.url}`);
        const w = p.f.calls.find((x) => x.kind === 'word');
        if (!w || c.index < w.index) wrong.push(`${name}: it goes after the page read`);
      });
    } catch (err) { wrong.push(caught(name, err)); }
  }
  assert(wrong.length === 0, `RF1 (${ADR} § 3a, Amendment 1 item 2; plan, "The pages"): ${wrong.join('; ')}`);
});

/** Whether the head's h1 reads `name`. */
function pageTitleIs(tree, name) { return h1s(tree).includes(name); }

test('RF2: an answer listing Fido\'s node item shows "Restore firmware\'s version…" in the title row, a button type="button" reading as closed, before "Delete Fido…"; none while the read is out', async () => {
  const G = fidoChanged();
  const h = hold();
  await withPage({ at: FIDO, graph: G, safety: unlocked('owner'), answers: { dry: fidoWouldDelete(G), edits: h } }, async (p) => {
    const wrong = [];
    assert(await until(p, () => !!controlOf(p.env.tree, 'Fido')), `RF2: guard: Fido's check answers would-delete (safety off), so "${fill(W().CH14, { name: 'Fido' })}" shows; the title row reads ${titleRowWords(p.env.tree)}`);
    if (restoreControls(p.env.tree).length) wrong.push(`while the edits read is out, no "${W().CH348}" (decision 76)`);
    if (editsReads(p).length !== 1) wrong.push(`the page sends the edits read for the owner on Fido, once; got ${editsReads(p).length}`);
    h.release(null);
    await until(p, () => !!restoreControl(p.env.tree), 6);
    const c = restoreControl(p.env.tree);
    if (!c) wrong.push(`the title row holds "${W().CH348}" (CH348) once the answer lists Fido's node item; it reads ${titleRowWords(p.env.tree)}`);
    else {
      if (c.props.type !== 'button') wrong.push(`the control is a button type="button"; got ${show(c.props.type)}`);
      if (String(c.props['aria-expanded']) !== 'false') wrong.push(`the control reads as closed (aria-expanded false); got ${show(c.props['aria-expanded'])}`);
      const del = controlOf(p.env.tree, 'Fido');
      if (!del) wrong.push(`"${fill(W().CH14, { name: 'Fido' })}" still stands`);
      else if (!(order(titleRow(p.env.tree), c) < order(titleRow(p.env.tree), del))) wrong.push(`"${W().CH348}" stands before "${fill(W().CH14, { name: 'Fido' })}" in the title row (decision 58)`);
    }
    if (posts(p).some((x) => x.kind === 'seed')) wrong.push('nothing is restored');
    assert(wrong.length === 0, `RF2 (story AC-7; ${ADR} Explorer notes; guide, 'Story 4: "Restore firmware's version"'): ${wrong.join('; ')}`);
  });
});

/** The element under `root` whose children hold `target`. */
function parentOf(root, target) {
  for (const c of (root && root.children) || []) {
    if (c === target) return root;
    if (c && typeof c === 'object') { const f = parentOf(c, target); if (f) return f; }
  }
  return null;
}

test('RF2b: "Delete Fido…" stands in the title row\'s controls group, its last child, before the edits read answers and after, and the restore control joins that group', async () => {
  const G = fidoChanged();
  const h = hold();
  await withPage({ at: FIDO, graph: G, safety: unlocked('owner'), answers: { dry: fidoWouldDelete(G), edits: h } }, async (p) => {
    const wrong = [];
    assert(await until(p, () => !!controlOf(p.env.tree, 'Fido')), `RF2b: guard: Fido's check answers would-delete (safety off), so "${fill(W().CH14, { name: 'Fido' })}" shows; the title row reads ${titleRowWords(p.env.tree)}`);
    const groupOf = (x) => { const g = parentOf(titleRow(p.env.tree), x); return g && hasClass(g, 'explorer-title-controls') ? g : null; };
    const lastKid = () => { const kids = (titleRow(p.env.tree).children || []).filter((x) => x && typeof x === 'object'); return kids[kids.length - 1] || null; };
    const before = groupOf(controlOf(p.env.tree, 'Fido'));
    if (!before) wrong.push(`while the edits read is out, "${fill(W().CH14, { name: 'Fido' })}" stands in the title row's controls group (explorer-title-controls)`);
    else if (lastKid() !== before) wrong.push('while the edits read is out, the group is the title row\'s last child');
    h.release(null);
    await until(p, () => !!restoreControl(p.env.tree), 6);
    const c = restoreControl(p.env.tree);
    const del = controlOf(p.env.tree, 'Fido');
    if (!c || !del) wrong.push(`guard: the answer lists Fido's node item, so "${W().CH348}" and "${fill(W().CH14, { name: 'Fido' })}" both stand; the title row reads ${titleRowWords(p.env.tree)}`);
    else {
      const g = groupOf(del);
      if (!g) wrong.push(`after the answer, "${fill(W().CH14, { name: 'Fido' })}" still stands in the controls group, so it never changes parent`);
      else {
        if (groupOf(c) !== g) wrong.push(`"${W().CH348}" stands in the same group`);
        if (lastKid() !== g) wrong.push('the group is still the title row\'s last child');
      }
    }
    assert(wrong.length === 0, `RF2b (review round 1, finding 18; guide, 'Story 4: "Restore firmware's version"'; FirmwareSafety.dc.html's .fs-ctls): ${wrong.join('; ')}`);
  });
});

/** What is wrong when no control should stand: a control, a panel, a skeleton in the title row, or a move to the gate. */
function quietWrong(p, what) {
  const out = [];
  if (restoreControls(p.env.tree).length) out.push(`${what}: no "${W().CH348}"`);
  const a = alertOf(p.env.tree);
  if (a) out.push(`${what}: no panel (decision 76); got ${show(flat(vtext(a)).slice(0, 160))}`);
  const row = titleRow(p.env.tree);
  if (row && hiddenBars(row).length) out.push(`${what}: no skeleton in the title row (decision 76)`);
  if (p.status.length) out.push(`${what}: the page does not go to the gate; onReadStatus got ${show(p.status)}`);
  if (secretShown(p.env.tree)) out.push(`${what}: none of the operation's words`);
  return out;
}

test('RF3a: no control, and no panel or skeleton, when the edits read lists nothing (Rover; Fido) or throws or answers 500; the page sends the read in each', async () => {
  const wrong = [];
  const listed = () => fidoChanged();
  const cases = [
    { what: 'Rover, the instance\'s own word, which the read lists nothing for', at: nodePath('tk-rover'), name: 'Rover', G: makeGraph() },
    { what: 'Fido, with an answer that lists nothing', at: FIDO, name: 'Fido', G: makeGraph() },
    { what: 'Fido, with the read thrown', at: FIDO, name: 'Fido', G: listed(), answers: { edits: THROW } },
    { what: 'Fido, with the read answering 500', at: FIDO, name: 'Fido', G: listed(), answers: { edits: R500 } },
  ];
  for (const c of cases) {
    try {
      await withPage({ at: c.at, graph: c.G, answers: c.answers || {} }, async (p) => {
        await until(p, () => editsReads(p).length > 0, 6);
        await calm(p);
        assert(titleRow(p.env.tree) && pageTitleIs(p.env.tree, c.name), `RF3a ${c.what}: guard: the word's head shows "${c.name}"`);
        if (editsReads(p).length !== 1) wrong.push(`${c.what}: the page sends the edits read once, so the missing control is its answer's doing; got ${editsReads(p).length}`);
        wrong.push(...quietWrong(p, c.what));
      });
    } catch (err) { wrong.push(caught(c.what, err)); }
  }
  assert(wrong.length === 0, `RF3a (story AC-7; guide decision 76): ${wrong.join('; ')}`);
});

test('RF3b: no control and no edits read for an admin, on a word with own false, and on a page outside every concept', async () => {
  const wrong = [];
  const G1 = fidoChanged();
  const G2 = makeGraph();
  G2.edits.set('tk-rex', editsData([nodeItem(G2.words.get('tk-rex'))]));
  const G3 = makeGraph();
  G3.edits.set('tk-stray', editsData([nodeItem(G3.words.get('tk-stray'))]));
  const cases = [
    { what: 'an admin on Fido', o: { role: 'admin', at: FIDO, graph: G1 }, name: 'Fido' },
    { what: 'Rex, another author\'s word (own false)', o: { at: nodePath('tk-rex'), graph: G2 }, name: 'Rex' },
    { what: 'a node outside every concept (describe-non-word)', o: { at: nodePath('tk-stray'), graph: G3 }, name: 'stray node' },
  ];
  for (const c of cases) {
    try {
      await withPage(c.o, async (p) => {
        await calm(p);
        await calm(p);
        assert(pageTitleIs(p.env.tree, c.name), `RF3b ${c.what}: guard: the page shows its head, "${c.name}"; its h1s: ${show(h1s(p.env.tree))}`);
        if (editsReads(p).length) wrong.push(`${c.what}: no edits read (Amendment 1 item 2); got ${editsReads(p).length}`);
        wrong.push(...quietWrong(p, c.what));
      });
    } catch (err) { wrong.push(caught(c.what, err)); }
  }
  assert(wrong.length === 0, `RF3b (story AC-7; ${ADR} Amendment 1 item 2): ${wrong.join('; ')}`);
});

// ── RF4 and RF5: the card ──────────────────────────────────────────────────────────────────────────────────────

test('RF4: the press opens the card at the top of the content: its h2 CH349 focused, CH350, the filled CH351 then CH352, the control open, no red, and nothing sent', async () => {
  await withPage({ at: FIDO, graph: fidoChanged() }, async (p) => {
    const wrong = [];
    const before = posts(p).length;
    const card = await openRestore(p, 'RF4');
    const c = restoreControl(p.env.tree);
    if (!c || String(c.props['aria-expanded']) !== 'true') wrong.push(`the control reads as open (aria-expanded true); got ${show(c && c.props['aria-expanded'])}`);
    const title = restoreTitle(p.env.tree, 'Fido');
    assert(card && title, `RF4: pressing "${W().CH348}" opens the card titled "${restoreTitleText('Fido')}" (CH349); the page reads ${show(flat(vtext(p.env.tree)).slice(0, 200))}`);
    if (title.type !== 'h2') wrong.push(`the title is an h2; got ${title.type}`);
    if (title.props.tabIndex !== -1) wrong.push('the title takes focus (tabIndex -1)');
    if (!focusedOn(p, 'h2', restoreTitleText('Fido'))) wrong.push(`focus goes to the card's title; got ${show(lastFocus(p) && [lastFocus(p).type, flat(vtext(lastFocus(p)))])}`);
    const sentence = fill(W().CH350, { name: 'Fido' });
    if (!hasText(card, sentence)) wrong.push(`"${sentence}" (CH350) under the title`);
    const go = buttonNamed(card, fill(W().CH351[0], { name: 'Fido' }));
    const keep = buttonNamed(card, W().CH352);
    if (!go || go.props['data-ds'] !== 'Button' || go.props['data-variant'] !== 'primary') wrong.push(`"${fill(W().CH351[0], { name: 'Fido' })}" (CH351) is the design system's filled button`);
    if (!keep) wrong.push(`"${W().CH352}" (CH352)`);
    else if (go && !(order(card, go) < order(card, keep))) wrong.push('CH352 follows CH351');
    if (redIn(card) || alertOf(p.env.tree)) wrong.push('no red and no alert');
    const row = titleRow(p.env.tree);
    const tabs = tabsOf(p.env.tree);
    if (!row || !tabs || !(order(p.env.tree, row) < order(p.env.tree, tabs) && order(p.env.tree, tabs) < order(p.env.tree, card))) wrong.push('the card stands at the top of the content, after the title row and the tabs of the left column (ADR tapestry-explorer-finish/0010 Decision 2)');
    if (posts(p).length !== before) wrong.push(`opening the card sends nothing; got ${show(posts(p).slice(before).map((x) => x.kind))}`);
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `RF4 (story AC-8, AC-12; guide, 'Story 4: "Restore firmware's version"', the confirm): ${wrong.join('; ')}`);
  });
});

test('RF5: "Keep this version", Esc and the control again each close the card, send nothing, and put focus back on the control', async () => {
  const wrong = [];
  const ways = {
    'Keep this version': async (p) => press(p, keepButton(p.env.tree, 'Fido'), `"${W().CH352}"`),
    Esc: async (p) => key(p, restoreTitle(p.env.tree, 'Fido'), 'Escape', 'the card\'s title'),
    'the control again': async (p) => press(p, restoreControl(p.env.tree), 'the control'),
  };
  for (const [how, act] of Object.entries(ways)) {
    try {
      await withPage({ at: FIDO, graph: fidoChanged() }, async (p) => {
        const card = await openRestore(p, `RF5 ${how}`);
        assert(card, `RF5 ${how}: the card opens, titled "${restoreTitleText('Fido')}" (CH349)`);
        const before = posts(p).length;
        await act(p);
        if (restoreTitle(p.env.tree, 'Fido')) wrong.push(`${how} closes the card`);
        const c = restoreControl(p.env.tree);
        if (!c) wrong.push(`${how}: the control stands again`);
        else {
          if (String(c.props['aria-expanded']) !== 'false') wrong.push(`${how}: the control reads as closed`);
          if (!focusedOn(p, 'button', W().CH348)) wrong.push(`${how}: focus goes back to the control; got ${show(lastFocus(p) && [lastFocus(p).type, flat(vtext(lastFocus(p)))])}`);
        }
        if (posts(p).length !== before) wrong.push(`${how} sends nothing; got ${show(posts(p).slice(before).map((x) => x.kind))}`);
      });
    } catch (err) { wrong.push(caught(how, err)); }
  }
  assert(wrong.length === 0, `RF5 (story AC-8; guide, "Esc keeps"): ${wrong.join('; ')}`);
});

// ── RF6 to RF8: the restore and what else comes back ───────────────────────────────────────────────────────────

test('RF6: "Restore Fido" sends one JSON POST of { take: [Fido\'s key] }; while it is out the card is disabled and reads CH351\'s second form; on 200 the card closes, both reads go again, CH353 toasts with Close alone, the control goes and focus is on the h1', async () => {
  const h = hold();
  await withPage({ at: FIDO, graph: fidoChanged(), answers: { seed: h } }, async (p) => {
    const wrong = [];
    await openRestore(p, 'RF6');
    const reads0 = wordReads(p);
    const edits0 = editsReads(p).length;
    await sendRestore(p, 'RF6');
    const s = seeds(p);
    if (s.length !== 1) wrong.push(`one POST of seed-firmware; got ${s.length}`);
    else {
      const c = s[0];
      if (c.method !== 'POST' || c.pathname !== SEED_PATH || !/application\/json/.test(String(c.type))) wrong.push(`a JSON POST to ${SEED_PATH}; got ${c.method} ${c.pathname} ${show(c.type)}`);
      if (!sameBody(c.body, { take: ['tk-fido'] })) wrong.push(`it sends { take: ["tk-fido"] } alone, with no takeRelationships key when there is no relationship to take (Amendment 1 item 3); got ${show(c.body)}`);
    }
    const going = restoreButton(p.env.tree, 'Fido', 1);
    const keep = keepButton(p.env.tree, 'Fido');
    if (!going) wrong.push(`while it goes the button reads "${fill(W().CH351[1], { name: 'Fido' })}" (CH351's second form)`);
    if (!going || !isOff(going) || !keep || !isOff(keep)) wrong.push('while it goes both buttons are disabled');
    h.release(null);
    await until(p, () => !restoreTitle(p.env.tree, 'Fido') && !restoreControl(p.env.tree) && !!restoredToast(p.env.tree), 8);
    if (restoreTitle(p.env.tree, 'Fido')) wrong.push('restored: the card closes');
    if (wordReads(p) <= reads0) wrong.push('the page reads the node again');
    if (editsReads(p).length <= edits0) wrong.push('the edits read goes again');
    if (restoreControls(p.env.tree).length) wrong.push(`with the new edits answer empty, "${W().CH348}" is gone`);
    const t = restoredToast(p.env.tree);
    const words = plain(fill(W().CH353[0], { name: 'Fido' }));
    if (!t) wrong.push(`a toast, role status, reading "${words}" (CH353)`);
    else {
      const sentence = flat(vtext(visibleAll(t, (x) => x.type === 'p')[0]));
      if (sentence !== words) wrong.push(`the toast reads "${words}" (CH353); got ${show(sentence)}`);
      if (!bolds(t).includes(boldOf(W().CH353[0]))) wrong.push(`"${boldOf(W().CH353[0])}" in bold`);
      const bs = buttonsIn(t);
      if (linksIn(t).length || bs.length !== 1 || flat(vtext(bs[0])) !== W().CH64[0]) wrong.push(`"${W().CH64[0]}" alone; got ${show([...linksIn(t), ...bs].map((x) => flat(vtext(x))))}`);
      else if (bs[0].props['aria-label'] !== fill(W().CH353[1], { name: 'Fido' })) wrong.push(`"Close" is named "${fill(W().CH353[1], { name: 'Fido' })}" (CH353's second string); got ${show(bs[0].props['aria-label'])}`);
    }
    if (!focusedOn(p, 'h1', 'Fido')) wrong.push(`focus goes to the page's title, the h1; got ${show(lastFocus(p) && [lastFocus(p).type, flat(vtext(lastFocus(p)))])}`);
    if (seeds(p).length !== 1) wrong.push(`one restore in all; got ${seeds(p).length}`);
    if (secretShown(p.env.tree)) wrong.push('none of the operation\'s words');
    assert(wrong.length === 0, `RF6 (story AC-9, AC-12; ${ADR} § 4a, Amendment 1 item 3): ${wrong.join('; ')}`);
  });
});

test('RF7: a taken-out membership: the card holds CH357\'s first form, and the POST adds takeRelationships [{ type, from, to }]; the moved membership beside it is in neither', async () => {
  await withPage({ at: FIDO, graph: fidoChanged([movedIn, takenOut]) }, async (p) => {
    const wrong = [];
    const card = await openRestore(p, 'RF7');
    assert(card, `RF7: the card opens, titled "${restoreTitleText('Fido')}" (CH349)`);
    const line = fill(W().CH357[0], { name: 'Fido', set: WORKING_BREEDS.name });
    if (!hasText(card, line)) wrong.push(`"${line}" (CH357) in the card; it reads ${show(flat(vtext(card)))}`);
    if (flat(vtext(card)).includes(FW_DOGS.name)) wrong.push(`the moved membership (${FW_DOGS.name}, a set of dog, which Fido is still in) is not the restore's: the card does not name it`);
    await sendRestore(p, 'RF7');
    const s = seeds(p);
    const want = { take: ['tk-fido'], takeRelationships: [{ type: 'HAS_ELEMENT', from: WORKING_BREEDS.tapestryKey, to: 'tk-fido' }] };
    if (s.length !== 1) wrong.push(`one POST of seed-firmware; got ${s.length}`);
    else if (!sameBody(s[0].body, want)) wrong.push(`it sends ${show(want)}: the take-out's relationship by tapestryKeys, and not the moved one (${ADR} § 5c; Amendment 1 item 3); got ${show(s[0].body)}`);
    assert(wrong.length === 0, `RF7 (story AC-9, AC-11; guide decision 74): ${wrong.join('; ')}`);
  });
});

test('RF8: wouldAdd 2 gives CH358\'s second form after CH350 (and after CH357); wouldAdd 1 its first; wouldAdd 0 neither', async () => {
  const wrong = [];
  const lead = W().CH358[1].split('{count}')[0].trim();
  const variants = [
    { what: 'wouldAdd 2, with a taken-out membership', G: fidoChanged([takenOut], 2), want: fill(W().CH358[1], { count: 2 }), withSet: true },
    { what: 'wouldAdd 1', G: fidoChanged([], 1), want: W().CH358[0] },
    { what: 'wouldAdd 0', G: fidoChanged([], 0), want: null },
  ];
  for (const v of variants) {
    try {
      await withPage({ at: FIDO, graph: v.G }, async (p) => {
        const card = await openRestore(p, `RF8 ${v.what}`);
        assert(card, `RF8 ${v.what}: the card opens, titled "${restoreTitleText('Fido')}" (CH349)`);
        const text = flat(vtext(card));
        if (!v.want) {
          if (text.includes(lead)) wrong.push(`${v.what}: no CH358 line; got ${show(text)}`);
          return;
        }
        const line = textNode(card, v.want);
        const sentence = textNode(card, fill(W().CH350, { name: 'Fido' }));
        if (!line) { wrong.push(`${v.what}: "${v.want}" (CH358); the card reads ${show(text)}`); return; }
        if (!sentence || !(order(card, sentence) < order(card, line))) wrong.push(`${v.what}: CH358 stands after CH350`);
        if (v.withSet) {
          const set = textNode(card, fill(W().CH357[0], { name: 'Fido', set: WORKING_BREEDS.name }));
          if (!set || !(order(card, set) < order(card, line))) wrong.push(`${v.what}: CH357 stands before CH358`);
        }
      });
    } catch (err) { wrong.push(caught(v.what, err)); }
  }
  assert(wrong.length === 0, `RF8 (story AC-8; guide decision 75): ${wrong.join('; ')}`);
});

// ── RF9: refused ───────────────────────────────────────────────────────────────────────────────────────────────

test('RF9: a refused restore stands as a failure panel in the card\'s place, titled CH43: CH52 with Try again for a thrown fetch and a 500, CH54 with CH53 for busy; the control stays and the page is not read again', async () => {
  const wrong = [];
  const variants = [
    { what: 'a thrown fetch', seed: [THROW, null], retry: true },
    { what: 'a 500', seed: [R500, null], retry: true },
    { what: '409 busy', seed: refused(409, 'busy'), code: 'busy' },
  ];
  for (const v of variants) {
    try {
      await withPage({ at: FIDO, graph: fidoChanged(), answers: { seed: v.seed } }, async (p) => {
        await openRestore(p, `RF9 ${v.what}`);
        const reads0 = wordReads(p);
        await sendRestore(p, `RF9 ${v.what}`);
        await calm(p);
        const panel = panelOf(p.env.tree);
        if (!panel) { wrong.push(`${v.what}: a failure panel, role alert, in the card's place; the page reads ${show(flat(vtext(p.env.tree)).slice(0, 200))}`); return; }
        if (panel.title !== (v.retry ? W().CH506 : W().CH43)) wrong.push(`${v.what}: titled "${v.retry ? W().CH506 : W().CH43}"; got ${show(panel.title)}`);
        const row = titleRow(p.env.tree);
        const tabs = tabsOf(p.env.tree);
        if (!row || !tabs || !(order(p.env.tree, tabs) < order(p.env.tree, panel.alert))) wrong.push(`${v.what}: the panel stands in the card's place, at the top of the content`);
        if (!restoreControl(p.env.tree)) wrong.push(`${v.what}: "${W().CH348}" stays`);
        if (wordReads(p) !== reads0) wrong.push(`${v.what}: the page is not read again; got ${wordReads(p) - reads0} more`);
        if (secretShown(p.env.tree)) wrong.push(`${v.what}: none of the operation's words`);
        if (v.retry) {
          if (!panel.words.includes(W().CH52)) wrong.push(`${v.what}: "${W().CH52}" (CH52); got ${show(panel.words)}`);
          if (buttonNamed(panel.alert, W().X33[0])) wrong.push(`${v.what}: no "${W().X33[0]}" (X33)`);
          const reloadBtn = buttonNamed(panel.alert, W().CH507);
          if (!reloadBtn) { wrong.push(`${v.what}: "${W().CH507}" (CH507)`); return; }
          let reloads = 0;
          const prevReload = global.window.location.reload;
          global.window.location.reload = () => { reloads += 1; };
          try {
            await press(p, reloadBtn, `"${W().CH507}"`);
          } finally {
            global.window.location.reload = prevReload;
          }
          if (reloads !== 1 || seeds(p).length !== 1) wrong.push(`${v.what}: Reload calls reload once with no second restore; reloads=${reloads} seeds=${seeds(p).length}`);
        } else {
          if (!panel.words.includes(W().CH54)) wrong.push(`${v.what}: "${W().CH54}" (CH54); got ${show(panel.words)}`);
          const more = buttonNamed(panel.alert, W().CH53[0]);
          if (!more) { wrong.push(`${v.what}: "${W().CH53[0]}" (CH53)`); return; }
          await press(p, more, `"${W().CH53[0]}"`);
          const after = panelOf(p.env.tree);
          if (!after || !monoTexts(after.alert).includes(v.code)) wrong.push(`${v.what}: CH53 opens the code ${v.code} in mono; got ${show(after && monoTexts(after.alert))}`);
          if (seeds(p).length !== 1) wrong.push(`${v.what}: nothing more is sent; got ${seeds(p).length} restores`);
        }
      });
    } catch (err) { wrong.push(caught(v.what, err)); }
  }
  assert(wrong.length === 0, `RF9 (story AC-10; guide, 'Story 4: "Restore firmware's version"', Refused): ${wrong.join('; ')}`);
});

// ── RF10 to RF12: beside the delete card, with safety on, and for a take-out alone ───────────────────────────────

test('RF10: opening the restore card closes the delete card, and opening the delete card closes the restore card', async () => {
  const G = fidoChanged();
  await withPage({ at: FIDO, graph: G, safety: unlocked('owner'), answers: { dry: fidoWouldDelete(G) } }, async (p) => {
    const wrong = [];
    assert(await until(p, () => !!controlOf(p.env.tree, 'Fido')), `RF10: guard: Fido's check answers would-delete (safety off), so "${fill(W().CH14, { name: 'Fido' })}" shows`);
    await restoreShows(p, 'RF10');
    await press(p, controlOf(p.env.tree, 'Fido'), `"${fill(W().CH14, { name: 'Fido' })}"`);
    assert(deleteTitle(p.env.tree, 'Fido'), `RF10: guard: "${fill(W().CH14, { name: 'Fido' })}" opens the delete card, titled "${fill(W().CH55, { name: 'Fido' })}" (CH55)`);
    await press(p, restoreControl(p.env.tree), `"${W().CH348}"`);
    if (!restoreTitle(p.env.tree, 'Fido')) wrong.push('the restore card opens');
    if (deleteTitle(p.env.tree, 'Fido')) wrong.push('opening the restore card closes the delete card');
    await press(p, controlOf(p.env.tree, 'Fido'), `"${fill(W().CH14, { name: 'Fido' })}"`);
    if (!deleteTitle(p.env.tree, 'Fido')) wrong.push('the delete card opens again');
    if (restoreTitle(p.env.tree, 'Fido')) wrong.push('opening the delete card closes the restore card');
    if (seeds(p).length || p.f.calls.some((c) => c.kind === 'delete')) wrong.push('nothing is restored or deleted');
    assert(wrong.length === 0, `RF10 (story AC-8; ${ADR} Explorer notes; guide, "The restore's card and the delete's card never stand together"): ${wrong.join('; ')}`);
  });
});

test('RF11: with the default context (safety on), "Restore firmware\'s version…" shows for the owner as in RF2', async () => {
  await withPage({ at: FIDO, graph: fidoChanged() }, async (p) => {
    const wrong = [];
    const c = await restoreShows(p, 'RF11');
    if (c.props.type !== 'button') wrong.push(`a button type="button"; got ${show(c.props.type)}`);
    if (String(c.props['aria-expanded']) !== 'false') wrong.push(`reading as closed; got ${show(c.props['aria-expanded'])}`);
    if (controlOf(p.env.tree, 'Fido')) wrong.push(`guard: with safety on Fido's check is refused, so "${fill(W().CH14, { name: 'Fido' })}" does not show`);
    assert(wrong.length === 0, `RF11 (story AC-7: with safety on or off): ${wrong.join('; ')}`);
  });
});

test('RF12: no node item, only a taken-out membership (decision 74): the control shows, and the card holds CH350 and CH357', async () => {
  const G = makeGraph();
  withFidoEdits(G, [takenOut(fidoOf(G))]);
  await withPage({ at: FIDO, graph: G }, async (p) => {
    const wrong = [];
    const card = await openRestore(p, 'RF12');
    assert(card, `RF12: the card opens, titled "${restoreTitleText('Fido')}" (CH349)`);
    const sentence = fill(W().CH350, { name: 'Fido' });
    const line = fill(W().CH357[0], { name: 'Fido', set: WORKING_BREEDS.name });
    if (!hasText(card, sentence)) wrong.push(`"${sentence}" (CH350)`);
    if (!hasText(card, line)) wrong.push(`"${line}" (CH357)`);
    await sendRestore(p, 'RF12');
    const s = seeds(p);
    const want = { take: ['tk-fido'], takeRelationships: [{ type: 'HAS_ELEMENT', from: WORKING_BREEDS.tapestryKey, to: 'tk-fido' }] };
    if (s.length !== 1 || !sameBody(s[0].body, want)) wrong.push(`the restore sends ${show(want)}: take is always the node (Amendment 1 item 3); got ${show(s.map((x) => x.body))}`);
    assert(wrong.length === 0, `RF12 (story AC-7 as decision 74 widens it; ${ADR} Amendment 1 item 3): ${wrong.join('; ')}`);
  });
});

// ── RF10b, RF13 and RF14: review round 1 (findings 2, 5 and 11) ──────────────────────────────────────────────────

test('RF10b: while the delete is sending, "Restore firmware\'s version…" does nothing: no restore card, the delete card stays, nothing is sent; once the delete has answered, the press opens the restore card as RF10', async () => {
  const G = fidoChanged();
  const h = hold();
  await withPage({ at: FIDO, graph: G, safety: unlocked('owner'), answers: { dry: fidoWouldDelete(G), delete: h } }, async (p) => {
    const wrong = [];
    assert(await until(p, () => !!controlOf(p.env.tree, 'Fido')), `RF10b: guard: Fido's check answers would-delete (safety off), so "${fill(W().CH14, { name: 'Fido' })}" shows`);
    await restoreShows(p, 'RF10b');
    await openCard(p, 'Fido', 'RF10b');
    assert(deleteTitle(p.env.tree, 'Fido'), `RF10b: guard: "${fill(W().CH14, { name: 'Fido' })}" opens the delete card, titled "${fill(W().CH55, { name: 'Fido' })}" (CH55)`);
    await confirm(p, 'Fido', 'RF10b');
    assert(deletes(p).length === 1, `RF10b: guard: "${fill(W().CH59, { name: 'Fido' })}" sends the delete, held out; got ${deletes(p).length}`);
    const sent = posts(p).length;
    await press(p, restoreControl(p.env.tree), `"${W().CH348}"`);
    if (restoreTitle(p.env.tree, 'Fido')) wrong.push('while the delete is sending, the restore card does not open: the two cards never stand together');
    if (!deleteTitle(p.env.tree, 'Fido')) wrong.push('the delete card stays while its delete is out');
    if (posts(p).length !== sent) wrong.push(`the press sends nothing; got ${show(posts(p).slice(sent).map((c) => c.kind))}`);
    const c = restoreControl(p.env.tree);
    if (!c || String(c.props['aria-expanded']) !== 'false') wrong.push(`"${W().CH348}" still reads as closed; got ${show(c && c.props['aria-expanded'])}`);
    h.release(R500);
    await calm(p);
    assert(panelOf(p.env.tree), `RF10b: guard: the delete's 500 stands as a panel in the delete card's place; the page reads ${show(flat(vtext(p.env.tree)).slice(0, 300))}`);
    await press(p, restoreControl(p.env.tree), `"${W().CH348}"`);
    if (!restoreTitle(p.env.tree, 'Fido')) wrong.push('once the delete has answered, the press opens the restore card');
    if (deleteTitle(p.env.tree, 'Fido') || panelOf(p.env.tree)) wrong.push('once the delete has answered, opening the restore card closes the delete card and its panel');
    if (seeds(p).length) wrong.push('nothing is restored');
    assert(wrong.length === 0, `RF10b (story AC-8; guide, "The restore's card and the delete's card never stand together"; review round 1, finding 2): ${wrong.join('; ')}`);
  });
});

test('RF13: a restore answered after the reader left the page still shows CH353\'s toast where the reader is, with no focus move and no read of the page or the edits', async () => {
  const h = hold();
  await withPage({ at: FIDO, graph: fidoChanged(), answers: { seed: h } }, async (p) => {
    const wrong = [];
    await openRestore(p, 'RF13');
    await sendRestore(p, 'RF13');
    assert(seeds(p).length === 1, `RF13: guard: one restore, held out; got ${seeds(p).length}`);
    p.router.go(nodePath('tk-rex'));
    await calm(p);
    const at = p.router.here();
    const fidoReads = () => p.f.calls.filter((c) => (c.kind === 'word' || c.kind === 'edits') && c.query.get('node') === 'tk-fido').length;
    const reads0 = fidoReads();
    const focused0 = p.focused.length;
    h.release(null);
    await calm(p);
    await calm(p);
    if (p.router.here() !== at) wrong.push(`the Explorer stays where the reader went (${at}); it is at ${p.router.here()}`);
    const t = restoredToast(p.env.tree);
    const words = plain(fill(W().CH353[0], { name: 'Fido' }));
    if (!t || flat(vtext(visibleAll(t, (x) => x.type === 'p')[0])) !== words) wrong.push(`the toast reads "${words}" (CH353) where the reader is, as a delete's does; got ${show(t && flat(vtext(t)))}`);
    else {
      const bs = buttonsIn(t);
      if (bs.length !== 1 || bs[0].props['aria-label'] !== fill(W().CH353[1], { name: 'Fido' })) wrong.push(`"${W().CH64[0]}" alone, named "${fill(W().CH353[1], { name: 'Fido' })}"; got ${show(bs.map((b) => [flat(vtext(b)), b.props['aria-label']]))}`);
    }
    if (p.focused.length !== focused0) wrong.push(`no focus move; got ${show(p.focused.slice(focused0).map((x) => [x.type, flat(vtext(x))]))}`);
    if (fidoReads() !== reads0) wrong.push(`no read of Fido's page or edits; got ${fidoReads() - reads0} more`);
    assert(wrong.length === 0, `RF13 (story AC-9; tapestry-explorer-change ADR 0007 Decision 6, as a delete's toast; review round 1, finding 5): ${wrong.join('; ')}`);
  });
});

test('RF14: a restore refused after its card closed (the delete card opened while it went) shows no panel; the delete card stands as it was; the next press opens the card at its confirm', async () => {
  const G = fidoChanged();
  const h = hold();
  await withPage({ at: FIDO, graph: G, safety: unlocked('owner'), answers: { dry: fidoWouldDelete(G), seed: h } }, async (p) => {
    const wrong = [];
    assert(await until(p, () => !!controlOf(p.env.tree, 'Fido')), `RF14: guard: Fido's check answers would-delete (safety off), so "${fill(W().CH14, { name: 'Fido' })}" shows`);
    await openRestore(p, 'RF14');
    await sendRestore(p, 'RF14');
    await press(p, controlOf(p.env.tree, 'Fido'), `"${fill(W().CH14, { name: 'Fido' })}"`);
    assert(deleteTitle(p.env.tree, 'Fido') && !restoreTitle(p.env.tree, 'Fido'), 'RF14: guard: opening the delete card closes the restore card while the restore is out');
    const focused0 = p.focused.length;
    h.release(R500);
    await calm(p);
    if (panelOf(p.env.tree)) wrong.push(`a refusal answered after its card closed shows no panel; got ${show(panelOf(p.env.tree).words)}`);
    if (!deleteTitle(p.env.tree, 'Fido')) wrong.push('the delete card stands as it was');
    if (restoreTitle(p.env.tree, 'Fido')) wrong.push('the restore card does not open again');
    if (p.focused.length !== focused0) wrong.push(`no focus move; got ${show(p.focused.slice(focused0).map((x) => [x.type, flat(vtext(x))]))}`);
    await press(p, restoreControl(p.env.tree), `"${W().CH348}"`);
    const go = restoreButton(p.env.tree, 'Fido', 0);
    if (!go || isOff(go)) wrong.push(`the next press opens the card at its confirm: "${fill(W().CH351[0], { name: 'Fido' })}", enabled`);
    if (panelOf(p.env.tree)) wrong.push('and with no panel');
    if (seeds(p).length !== 1) wrong.push(`one restore in all; got ${seeds(p).length}`);
    assert(wrong.length === 0, `RF14 (story AC-10; guide, 'Story 4: "Restore firmware's version"', Refused; review round 1, finding 11): ${wrong.join('; ')}`);
  });
});

// ── runner ──
async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}firmware-safety-switch #4: "Restore firmware's version…" on a word's page${NL}`);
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
