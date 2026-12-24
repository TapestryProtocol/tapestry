'use strict';
/**
 * graph delete-concept — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/17-delete-concept-and-delete-set.md (AC1–AC8, AC10, AC11)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0017-delete-concept-and-delete-set.md (Decisions 1–11, 13)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/17-delete-concept-and-delete-set.test-plan.md
 *
 * Stack-free: the real catalog, every statement on the Cypher engine (graphFake { engine: 'cypher' }), over the graph
 * test/helpers/deleteConceptGraph.js makes with the real operations (it says what each concept in it is for), with the
 * harness's spy on everything that signs or reads a key. PLAIN deletes lamp, then again; MAIN deletes the rest that go;
 * DRY previews; REF holds every refusal, so its graph must end as it began; the locks, the races, the bound and a
 * keyless instance each have runs of their own.
 *
 * Where Decision 11 leaves an answer field's shape open (concept, letters, caches), a test asks only that the field
 * names the node it must name, by tapestryKey or address.
 *
 * Story graph-operations-first-slice #127 (ADR graph-operations-first-slice/0127 Decision 4; its test plan):
 *   DC57 lamp's Properties Set, a set holding lamp's tree (its primary property, shade, colour, …) before the delete (create-concept
 *        and add-property keep it so), goes with its links: none ends at a missing node, property's superset stays, and
 *        its node-deleted change keeps its IS_A_SUPERSET_OF from property's superset and its HAS_ELEMENT to each property
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const G = require('../../helpers/deleteConceptGraph');
const PG = require('../../helpers/protectedGraph');
const PSG = require('../../helpers/propertiesSetGraph');

const { ROOT, TA, OWNER, ADMIN, assert, show, tmp } = S;
const { OTHER, NOBODY, post, nodeOf, partsOf, without, diff } = G;
const { test, run } = S.makeSuite('operations: graph delete-concept');

const ROUTE = G.OP('delete-concept');
const DECL = path.join(ROOT, 'src/operations/catalog/graph/delete-concept.js');
const CORE = G.ROLES;

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/delete-concept.js does not exist yet (ADR graph-operations-first-slice/0017 Implementation notes)');
}
const del = (id, body, caller = 'owner', extra = {}) => post(id, 'delete-concept', body, caller, extra);
const get = (id, url) => ({ id, method: 'GET', url, caller: 'owner' });
const err = (body) => String(body && body.error);
const ADVICE = 'Install it first with lifecycle seed-firmware, then try again.'; // story 94 AC1
const names = (value, what) => show(value === undefined ? null : value).includes(what);
const sorted = (xs) => [...xs].sort();
const changesOf = (d, name) => (d && d.change && Array.isArray(d.change.changes) ? d.change.changes.filter((c) => c.change === name) : []);
const listOf = (x) => (Array.isArray(x) ? x : []);
/** A count in a message, as digits or as a word. */
const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const says = (text, n) => new RegExp(`\\b${n}\\b`).test(text) || (!!WORDS[n] && new RegExp(`\\b${WORDS[n]}\\b`, 'i').test(text));
/** Whether a message names this node, by its tapestryKey, its address or its name in quotes. */
const namesNode = (text, n) => text.includes(n.props.tapestryKey) || (n.props.uuid && text.includes(n.props.uuid)) || [n.props.name, n.props.tapestryValue].some((x) => x && text.includes(`"${x}"`));
/** A message names how many, the first five of `nodes` by tapestryKey, and none of the rest. */
function assertNames(text, nodes, what) {
  const byKey = [...nodes].sort((a, b) => (a.props.tapestryKey < b.props.tapestryKey ? -1 : 1));
  assert(says(text, byKey.length), `${what}: the message says how many, ${byKey.length}; got ${show(text)}`);
  for (const n of byKey.slice(0, 5)) assert(namesNode(text, n), `${what}: the message names the first five by tapestryKey, ${n.props.name} (${n.props.tapestryKey}) among them; got ${show(text)}`);
  for (const n of byKey.slice(5)) assert(!namesNode(text, n), `${what}: the message names five and no more, not ${n.props.name} (${n.props.tapestryKey}); got ${show(text)}`);
}

/**
 * The seed's installed-firmware list (story graph-operations-first-slice #110): what a harness run adds, with the
 * tapestry concept's header and superset, a firmware concept the kernel doesn't hold. What firmware made is read from
 * the list, not from the firmware files. Put in the seed, so the graph before a run holds it and the run adds none.
 */
function withList(s, p) {
  const IG = require('../../helpers/installedFirmwareGraph');
  const CG = require('../../helpers/cypherGraphFake');
  const header = nodeOf(s, p.k.tapestryHeader);
  const superset = s.rels.filter((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.from === header.eid).map((r) => s.nodes.find((n) => n.eid === r.to))[0];
  const file = path.join(tmp('delete-concept-list-'), 'state.json');
  CG.writeState(file, s);
  IG.addDefaultList(CG, file, { ta: TA, given: { nodes: [header.props.uuid, superset.props.uuid], relationships: [{ nodeFrom: { slug: header.props.uuid }, relationshipType: { slug: 'IS_THE_CONCEPT_FOR' }, nodeTo: { slug: superset.props.uuid } }] } });
  Object.assign(s, CG.readState(file));
}

// ── PLAIN: lamp deleted, then again ──
let PLAIN = null;
function plain() {
  if (PLAIN) return PLAIN;
  PLAIN = (async () => {
    const { file, p, before } = await G.fresh('delete-concept-plain');
    const key = p.made.lamp.conceptHeader;
    const a = G.runOn(file, [
      del('lamp', { concept: key }),
      del('again', { concept: key }),
      del('again-dry', { concept: key, dryRun: true }),
      del('part', { concept: p.made.lamp.nodes.superset }),
      ...partsOf(before, key).map((x, i) => get(`h-${i}`, `/api/tapestry/graph/history?node=${x.key}&limit=50`)),
      get('h-far', `/api/tapestry/graph/history?node=${p.k.supersets.property}&limit=200`),
    ], { spy: true });
    return { a, p, key, file, before, after: G.readState(file) };
  })();
  return PLAIN;
}
async function plainOk(id) {
  needDecl();
  const x = (await plain()).a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}

// ── MAIN: the other concepts that go ──
const GOES = Object.freeze({
  kite: {}, hoop: {}, yoyo: {}, quilt: {}, gong: {}, flute: {}, harp: {}, chest: {}, tray: {}, coin: {}, mouse: {}, recipe: {},
  drum: { withLinks: true }, clock: { withLinks: true },
});
const headerOf = (p, id) => (p.made[id] ? p.made[id].conceptHeader : p.k[id]);
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { file, dir, p, before } = await G.fresh('delete-concept-main', { store: true });
    const a = G.runOn(file, [
      ...Object.entries(GOES).map(([id, more]) => del(id, { concept: headerOf(p, id), ...more })),
      del('cup', { concept: headerOf(p, 'cup'), withLinks: true }, 'admin'),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], { spy: true, cli: [{ id: 'cli', argv: ['graph', 'delete-concept', '--concept', headerOf(p, 'bench')] }] });
    return { a, p, file, dir, before, after: G.readState(file) };
  })();
  return MAIN;
}
async function ok(id) {
  needDecl();
  const x = (await main()).a.req(id);
  assert(x.status === 200 && x.body.data.outcome === 'deleted', `${id} must be deleted; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}

// ── DRY: previews, over a graph that must end as it began ──
let DRY = null;
function dry() {
  if (DRY) return DRY;
  DRY = (async () => {
    const { file, p, before } = await G.fresh('delete-concept-dry', { store: true, mutate: withList });
    const preview = (id, concept, more = {}) => del(id, { concept, dryRun: true, ...more });
    const a = G.runOn(file, [
      preview('lamp', headerOf(p, 'lamp')),
      ...Object.entries(GOES).map(([id, more]) => preview(id, headerOf(p, id), more)),
      preview('drum-bare', headerOf(p, 'drum')),
      preview('attic', headerOf(p, 'attic')),
      preview('attic-links', headerOf(p, 'attic'), { withLinks: true }),
      preview('fish', headerOf(p, 'fish')),
      preview('cup', headerOf(p, 'cup')),
      preview('cup-links', headerOf(p, 'cup'), { withLinks: true }),
      preview('wheel', headerOf(p, 'wheel')),
      preview('chair', headerOf(p, 'chair')),
      preview('nobody', NOBODY),
      ...AC3.map(([id, , at]) => preview(`ac3-${id}`, at(p))),
    ], { spy: true });
    return { a, p, file, before, after: G.readState(file) };
  })();
  return DRY;
}
async function dryOk(id) {
  needDecl();
  const x = (await dry()).a.req(id);
  assert(x.status === 200, `the dry run ${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}

/** AC3's refusals: [id, code, the concept's key]. */
const AC3 = Object.freeze([
  ['relay', 'not-own-node', (p) => p.k.relay],
  ['shed', 'not-own-node', (p) => headerOf(p, 'shed')],
  ['barn', 'person-node', (p) => headerOf(p, 'barn')],
  ['silo', 'placeholder-node', (p) => headerOf(p, 'silo')],
  ['hollow', 'placeholder-node', (p) => p.node.hollowHeader],
  ['word', 'firmware-concept', (p) => p.k.word],
  ['tapestry', 'firmware-concept', (p) => p.k.tapestryHeader],
  ['goal', 'name-keyed', (p) => p.k.goal],
  ['hut', 'shared-part', (p) => headerOf(p, 'hut')],
  ['igloo', 'shared-part', (p) => headerOf(p, 'igloo')],
  ['tent', 'shared-part', (p) => headerOf(p, 'tent')],
  ['villa', 'shared-part', (p) => headerOf(p, 'villa')],
  ['lodge', 'shared-part', (p) => headerOf(p, 'lodge')],
  ['cave', 'no-superset', (p) => headerOf(p, 'cave')],
]);
/** AC4's and AC5's stops: [id, code, kind, the nodes in the way, the way on]. */
const STOPS = Object.freeze([
  ['fish', 'not-empty', 'elements', (p) => p.el.fish, /delete-node|move-element|remove-from-concept/],
  ['boat', 'not-empty', 'sets', (p) => [p.set.sloops, p.set.ferries], /delete-set|unlink-set/],
  ['tree', 'not-empty', 'concepts', (p) => [p.made.oak.nodes.superset], /unlink-set|delete-concept/],
  ['fruit', 'in-use', 'enumerates', (p) => [p.prop.base, p.prop.flavour], /unenumerate/],
  ['chair', 'in-use', 'shared-definition', (p) => [headerOf(p, 'stool'), headerOf(p, 'bench')], /graph [a-z]+-[a-z-]+|raw [a-z-]+/],
  ['purse', 'in-use', 'listed', (p) => [p.node.mapTapestry], /graph [a-z]+-[a-z-]+|raw [a-z-]+/],
  ['stamp', 'in-use', 'listed', (p) => [p.node.storedTapestry], /graph [a-z]+-[a-z-]+|raw [a-z-]+/],
  ['wheel', 'in-use', 'field-value', (p) => [p.node.corner, p.node.plaza], /update-node/],
  ['bell', 'claimed', 'letters', (p) => [p.node.bellLetter], /raw delete-node|graph [a-z]+-[a-z-]+/],
  ['rope', 'claimed', 'letters', (p) => [p.node.ropePointer, p.node.ropeHeir], /raw delete-node|graph [a-z]+-[a-z-]+/],
  ['cup', 'still-linked', 'links', (p) => p.node.cupLinked, /withLinks/],
]);

// ── REF: every refusal, over a graph that must end as it began ──
let REF = null;
function ref() {
  if (REF) return REF;
  REF = (async () => {
    const { file, p, before } = await G.fresh('delete-concept-ref', { store: true, mutate: withList });
    const lamp = headerOf(p, 'lamp');
    const lampTag = G.ownTagsOf(before, [lamp])[0].props.tapestryKey;
    const entry = before.nodes.find((n) => n.labels.includes('GraphChange')).props.tapestryKey;
    const a = G.runOn(file, [
      del('visitor', { concept: lamp }, 'visitor'),
      del('stranger', { concept: lamp }, 'stranger'),
      del('text', null, 'owner', { contentType: 'text/plain', rawBody: JSON.stringify({ concept: lamp }) }),
      ...AC3.map(([id, , at]) => del(`ac3-${id}`, { concept: at(p) })),
      ...AC3.map(([id, , at]) => del(`ac3-links-${id}`, { concept: at(p), withLinks: true })),
      ...STOPS.map(([id]) => del(`stop-${id}`, { concept: headerOf(p, id) })),
      ...STOPS.filter(([, code]) => code !== 'still-linked').map(([id]) => del(`links-${id}`, { concept: headerOf(p, id), withLinks: true })),
      del('attic', { concept: headerOf(p, 'attic') }),
      del('attic-links', { concept: headerOf(p, 'attic'), withLinks: true }),
      del('drum', { concept: headerOf(p, 'drum') }),
      del('drum-false', { concept: headerOf(p, 'drum'), withLinks: false, dryRun: false }),
      del('un-nobody', { concept: NOBODY }),
      del('un-weed', { concept: p.el.weed }),
      del('un-superset', { concept: p.made.lamp.nodes.superset }),
      del('un-element', { concept: p.el.rosemary }),
      del('un-tag', { concept: lampTag }),
      del('un-entry', { concept: entry }),
      del('in-missing', {}),
      del('in-pattern', { concept: 'lamp' }),
      del('in-links', { concept: lamp, withLinks: 'perhaps' }),
      del('in-dry', { concept: lamp, dryRun: 'perhaps' }),
      del('in-unknown', { concept: lamp, force: true }),
    ], { spy: true, cli: [{ id: 'cli-refused', argv: ['graph', 'delete-concept', '--concept', headerOf(p, 'boat')] }] });
    return { a, p, file, before, after: G.readState(file) };
  })();
  return REF;
}
async function refused(id, status, code) {
  needDecl();
  const x = (await ref()).a.req(id);
  assert(x.status === status && x.body.success === false && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body;
}

// ── the seed (it passes before the code exists: it holds the helper to what the suites say of it) ──
test('DC0: the seed is as its header says, made by the real operations on the Cypher engine', async () => {
  const p = await G.prepared();
  const s = p.state;
  const roles = (id) => partsOf(s, headerOf(p, id)).map((x) => x.role);
  for (const id of Object.keys(G.NAMES)) {
    const header = nodeOf(s, headerOf(p, id));
    assert(header && header.labels.includes('ListHeader') && header.props.pubkey === TA && header.props.id === undefined, `${id} is the assistant's own, with no letter; got ${show(header && header.props)}`);
  }
  assert(CORE.every((r) => roles('lamp').filter((x) => x === r).length === 1) && roles('lamp').filter((x) => x === 'property').length === 5, `lamp has its eight nodes and five property nodes (the two asked for, and name, slug and description, caught up); got ${show(roles('lamp'))}`);
  assert(!roles('gong').includes('propertyTreeGraph') && roles('flute').filter((x) => x === 'jsonSchema').length === 2 && roles('harp').filter((x) => x === 'superset').length === 2 && !roles('cave').includes('superset'), 'gong lacks a part, flute and harp have two of one, cave has no superset');
  const rel = (type, from, to) => s.rels.some((r) => r.type === type && r.from === nodeOf(s, from).eid && r.to === nodeOf(s, to).eid);
  assert(rel('ENUMERATES', p.made.quilt.nodes.superset, p.prop.match) && rel('ENUMERATES', p.made.toy.nodes.superset, p.prop.fabric) && rel('ENUMERATES', p.made.fruit.nodes.superset, p.prop.base), 'enumerate made quilt\'s and juice\'s links');
  assert(rel('REFERENCES', headerOf(p, 'yoyo'), headerOf(p, 'yoyo')) && rel('REFERENCES', headerOf(p, 'stool'), headerOf(p, 'chair')) && rel('REFERENCES', headerOf(p, 'hoop'), p.k.relay), 'declare-shared and wire-to-shared made theirs');
  assert(rel('HAS_ELEMENT', p.set.first, p.prop.size), 'mark-field marked kite\'s size');
  assert(!nodeOf(s, p.el.weed) && S.entriesOf(s).some((e) => e.operation === 'graph delete-node' && e.keys.includes(p.el.weed)), 'delete-node deleted Weed, with its entry');
  assert(diff(s, s) === null && G.rebuilt({ nodes: [], rels: [] }, []).nodes.length === 0, 'and the readers run');
});

// ── AC1: a concept, whole ──
test('DC1: an empty concept with properties goes whole: its header, core nodes and properties, with their tags and relationships; every other node, relationship and tag is exactly as it was', async () => {
  const d = await plainOk('lamp');
  assert(d.outcome === 'deleted', `outcome deleted; got ${show(d).slice(0, 500)}`);
  const { before, after, key } = await plain();
  const parts = partsOf(before, key);
  assert(parts.length === 13, `the path under test had 13 nodes to take; got ${parts.length}`);
  for (const x of parts) assert(!nodeOf(after, x.key), `its ${x.role} is gone`);
  const want = without(before, parts.map((x) => x.key));
  assert(want.tags.length > 13 && want.tags.every((t) => !nodeOf(after, t.props.tapestryKey)), 'and every tag of theirs');
  const why = diff(want, after);
  assert(why === null, `nothing else is deleted or changed (AC1); ${why}`);
  assert(show(after.nodes.filter((n) => !n.labels.includes('GraphChange'))) === show(want.nodes.filter((n) => !n.labels.includes('GraphChange'))), 'no node left is touched, its locks\' property among what it would show');
});

test('DC2: the answer gives each node that went with its role, the relationships that ended at other nodes, the counts, and the change entry', async () => {
  const d = await plainOk('lamp');
  const { before, key } = await plain();
  const parts = partsOf(before, key);
  const want = without(before, parts.map((x) => x.key));
  assert(names(d.concept, key), `concept names the header (Decision 11); got ${show(d.concept)}`);
  assert(Array.isArray(d.nodes) && show(sorted(d.nodes.map((n) => n.tapestryKey))) === show(sorted(parts.map((x) => x.key))), `nodes is each part, once; got ${show(listOf(d.nodes).map((n) => n.tapestryKey))}`);
  for (const x of parts) {
    const n = d.nodes.find((y) => y.tapestryKey === x.key);
    const was = nodeOf(before, x.key).props;
    assert(n.name === (was.tapestryValue || was.name) && n.address === was.uuid && n.author === was.pubkey && n.own === true && n.hasLetter === false, `${x.role}: the read conventions' five facts and hasLetter; got ${show(n)}`);
    if (x.role !== 'property') assert(n.role === x.role, `${x.key} is the ${x.role}, as coreNodesGraph's constituents name it; got ${show(n.role)}`);
    else assert(typeof n.role === 'string' && !CORE.includes(n.role), `a property's role is no core node's; got ${show(n.role)}`);
  }
  assert(show(d.missing) === '[]' && show(d.doubled) === '[]', `nothing was missing or doubled; got ${show([d.missing, d.doubled])}`);
  const outside = want.goneRels.filter((r) => !(want.gone.has(r.from) && want.gone.has(r.to)));
  assert(Array.isArray(d.relationships) && d.relationships.length === outside.length && outside.length > 0, `relationships is each one that ended at a node outside, once: ${outside.length}; got ${listOf(d.relationships).length}`);
  for (const r of outside) {
    const from = G.keyOfEid(before, r.from), to = G.keyOfEid(before, r.to);
    const hit = d.relationships.filter((x) => x.type === r.type && x.from === from && x.to === to);
    const far = want.gone.has(r.from) ? to : from;
    assert(hit.length === 1 && hit[0].direction === (far === to ? 'out' : 'in') && hit[0].node && hit[0].node.tapestryKey === far && hit[0].properties && 'tag' in hit[0], `${r.type} with ${far}, in delete-node's shape; got ${show(hit)}`);
  }
  assert(d.counts && d.counts.nodes === parts.length && d.counts.tags === want.tags.length && d.counts.relationships === want.goneRels.length, `counts: ${parts.length} nodes, ${want.tags.length} tags and ${want.goneRels.length} relationships; got ${show(d.counts)}`);
  assert(show(d.reasons) === '[]' && d.deletion === null && typeof d.note === 'string' && d.note, `no reasons, no earlier deletion, and a note; got ${show({ r: d.reasons, d: d.deletion, n: d.note })}`);
  assert(d.change && d.change.operation === 'graph delete-concept' && d.change.by.role === 'owner' && d.change.by.pubkey === OWNER, `change is the entry, by the owner; got ${show(d.change).slice(0, 200)}`);
});

// ── AC7: the entry ──
test('DC3: one entry holds one concept-deleted change and one node-deleted change for each node, as delete-node records one', async () => {
  const d = await plainOk('lamp');
  const { before, after, key, p } = await plain();
  const entries = G.entriesSince(before, after);
  assert(entries.length === 1 && entries[0].tapestryKey === d.change.id && entries[0].operation === 'graph delete-concept', `one entry for the delete, and none for its repeats; got ${show(entries.map((e) => e.operation))}`);
  const changes = entries[0].changes;
  const parts = partsOf(before, key).map((x) => x.key);
  const [head] = changes;
  assert(head.change === 'concept-deleted' && changes.filter((c) => c.change === 'concept-deleted').length === 1 && head.node === key, `the first change is concept-deleted, naming the header; got ${show(head).slice(0, 300)}`);
  assert(show(sorted(new Set([head.node, ...listOf(head.nodes)]))) === show(sorted(parts)), `its nodes are all the parts; got ${show(head.nodes)}`);
  assert(head.name === 'lamp' && head.slug === 'lamp' && !head.withLinks, `its name and slug, and no withLinks, since it took none; got ${show(head)}`);
  const gone = changes.slice(1);
  assert(gone.every((c) => c.change === 'node-deleted') && show(sorted(gone.map((c) => c.node))) === show(sorted(parts)), `then one node-deleted for each part; got ${show(gone.map((c) => [c.change, c.node]))}`);
  for (const c of gone) {
    const was = nodeOf(before, c.node);
    assert(c.was && show(c.was.labels) === show(sorted(was.labels)) && show(c.was.properties) === show(G.sortKeys(was.props)), `${c.node}: its labels sorted and every property, keys sorted; got ${show(c.was).slice(0, 300)}`);
    assert(Array.isArray(c.was.concepts) && Array.isArray(c.was.relationships) && Array.isArray(c.was.tags) && Array.isArray(c.nodes), `${c.node}: its concepts, relationships and tags, and the nodes at the other end, in delete-node's shape; got ${show(Object.keys(c.was))}`);
    assert(c.was.tags.length === G.ownTagsOf(before, [c.node]).length && c.was.tags.every((t) => Array.isArray(t.labels) && t.properties && Array.isArray(t.relationships)), `${c.node}: each of its tags whole`);
  }
  const headerWas = gone.find((c) => c.node === key).was;
  assert(headerWas.concepts.some((c) => c.concept === p.k.conceptHeader), `the header's concepts name the concept-header concept; got ${show(headerWas.concepts)}`);
});

test('DC4: each relationship is in the entry once, one between two of its nodes under the node it starts at, and the graph as it was can be rebuilt from the entry alone', async () => {
  const d = await plainOk('lamp');
  const { before, after, key, p } = await plain();
  const { changes } = d.change;
  const why = diff(G.rebuilt(after, changes), before);
  assert(why === null, `rebuilt from its entry, the graph is as it was: labels, properties, tags, relationships, each once (AC7); ${why}`);
  const of = (k) => changes.find((c) => c.change === 'node-deleted' && c.node === k).was.relationships;
  const sup = p.made.lamp.nodes.superset;
  assert(of(key).some((r) => r.type === 'IS_THE_CONCEPT_FOR' && r.direction === 'out' && r.other === sup) && !of(sup).some((r) => r.type === 'IS_THE_CONCEPT_FOR'), `the header's IS_THE_CONCEPT_FOR is under the header, where it starts; got ${show([of(key), of(sup)]).slice(0, 500)}`);
  assert(of(p.prop.colour).some((r) => r.type === 'IS_A_PROPERTY_OF' && r.other === p.prop.shade) && !of(p.prop.shade).some((r) => r.type === 'IS_A_PROPERTY_OF' && r.other === p.prop.colour), 'colour\'s IS_A_PROPERTY_OF is under colour');
});

test('DC5: graph history finds the entry by each node that went, and by the nodes at the other end', async () => {
  const d = await plainOk('lamp');
  const { a, before, key } = await plain();
  for (const [i, x] of partsOf(before, key).entries()) {
    const h = a.req(`h-${i}`).body.data;
    assert(h.entries[0] && h.entries[0].id === d.change.id, `history of its ${x.role} starts with the delete; got ${show(h.entries.map((e) => e.operation))}`);
  }
  assert(a.req('h-far').body.data.entries.some((e) => e.id === d.change.id), 'and history of firmware\'s property superset, which its properties were elements under, holds it');
});

// ── AC2: the repeat ──
test('DC6: the same call again, dry run or not, deletes nothing and answers already-gone, naming the entry that records the deletion', async () => {
  const first = await plainOk('lamp');
  for (const id of ['again', 'again-dry']) {
    const d = await plainOk(id);
    assert(d.outcome === 'already-gone' && d.change === null, `${id}: already-gone, nothing recorded; got ${show(d).slice(0, 400)}`);
    assert(d.deletion && d.deletion.id === first.change.id && d.deletion.at === first.change.at && d.deletion.operation === 'graph delete-concept' && d.deletion.by.pubkey === OWNER, `${id}: deletion names the entry, when, by whom and through what; got ${show(d.deletion)}`);
    assert(names(d.concept, (await plain()).key), `${id}: it names the concept; got ${show(d.concept)}`);
  }
});

test('DC7: a key that never named a concept is unknown-concept: one never used, a deleted element\'s, a deleted concept\'s superset\'s, and a live superset\'s, element\'s, tag\'s and change entry\'s', async () => {
  for (const id of ['un-nobody', 'un-weed', 'un-superset', 'un-element', 'un-tag', 'un-entry']) {
    const body = await refused(id, 404, 'unknown-concept');
    assert(body.input === 'concept', `${id} names the input; got ${show(body)}`);
  }
  const x = (await plain()).a.req('part');
  assert(x.status === 404 && x.body.code === 'unknown-concept', `the deleted lamp's superset is no concept, though its entry names it; got ${x.status} ${show(x.body).slice(0, 300)}`);
  const y = (await dry()).a.req('nobody');
  assert(y.status === 404 && y.body.code === 'unknown-concept', `a dry run refuses one too; got ${y.status} ${show(y.body).slice(0, 300)}`);
});

// ── what goes with a concept, and what stays ──
test('DC8: everything MAIN deletes goes whole and takes nothing else with it, and the graph before can be rebuilt from its entries', async () => {
  for (const id of Object.keys(GOES)) await ok(id);
  const { a, p, before, after } = await main();
  assert(a.req('cup').status === 200 && a.cmd('cli').code === 0, `cup and bench went too; got ${show([a.req('cup').body, a.cmd('cli').stdout]).slice(0, 500)}`);
  const ids = [...Object.keys(GOES), 'cup', 'bench'];
  const want = without(before, ids.flatMap((id) => partsOf(before, headerOf(p, id)).map((x) => x.key)));
  const why = diff(want, after);
  assert(why === null, `only their nodes, their tags and those nodes' relationships went; ${why}`);
  const entries = G.entriesSince(before, after);
  assert(entries.length === ids.length && entries.every((e) => e.changes.filter((c) => c.change === 'concept-deleted').length === 1), `one entry each, one concept-deleted in each; got ${entries.length}`);
  const back = diff(G.rebuilt(after, entries.flatMap((e) => e.changes)), before);
  assert(back === null, `rebuilt from the entries alone, the graph is as it was (AC7); ${back}`);
});

test('DC9: its superset\'s places under other concepts, its header\'s membership in another concept and its field mark go with it, with no switch', async () => {
  const d = await ok('kite');
  const { p, before, after } = await main();
  const header = headerOf(p, 'kite');
  const sup = p.made.kite.nodes.superset;
  const had = (type, from, to) => d.relationships.some((r) => r.type === type && r.from === from && r.to === to);
  assert(had('IS_A_SUPERSET_OF', p.made.toy.nodes.superset, sup) && had('IS_A_SUPERSET_OF', p.made.oak.nodes.superset, sup), `its places under toy and oak; got ${show(d.relationships.map((r) => r.type))}`);
  assert(had('HAS_ELEMENT', p.made.interest.nodes.superset, header) && had('HAS_ELEMENT', p.k.supersets['concept-header'], header), 'its memberships in interest and the concept-header concept');
  assert(had('HAS_ELEMENT', p.set.first, p.prop.size), 'and the mark on its field');
  for (const key of [p.made.toy.nodes.superset, p.made.oak.nodes.superset, p.made.interest.nodes.superset, p.set.first]) assert(nodeOf(after, key), `${nodeOf(before, key).props.name} stays`);
  assert(nodeOf(after, p.node.corner), 'and an element that names it in a field no concept limits didn\'t stop it, and stays');
  assert(!changesOf(d, 'concept-deleted')[0].withLinks, 'no plain link went, so the entry names none');
});

test('DC10: plain links of any other type stop it, and go with it when withLinks is true', async () => {
  const body = await refused('drum', 409, 'still-linked');
  const bare = await dryOk('drum-bare');
  const { p, before } = await ref();
  assert(/withLinks/.test(err(body)) && show(await refused('drum-false', 409, 'still-linked').then((b) => b.code)) === '"still-linked"', `names withLinks, and withLinks false is none; got ${show(body)}`);
  assert(bare.outcome === 'blocked' && bare.reasons.length === 1 && bare.reasons[0].code === 'still-linked' && bare.reasons[0].clearedByWithLinks === true, `its one reason is its links, which withLinks clears; got ${show(bare.reasons).slice(0, 600)}`);
  const d = await ok('drum');
  const gone = (type, from, to) => d.relationships.filter((r) => r.type === type && r.from === from && r.to === to);
  const header = headerOf(p, 'drum');
  const oak = headerOf(p, 'oak');
  assert(gone('CITES', oak, header).length === 1 && gone('DEPENDS_ON', header, oak).length === 1 && gone('CITES', p.prop.skin, p.made.oak.nodes.superset).length === 1, `the links in, out and from its property went; got ${show(d.relationships.map((r) => [r.type, r.direction]))}`);
  assert(gone('REFERENCES', p.node.drumTag, header).length === 1, 'and an own letter\'s a tag\'s REFERENCES, a plain link too');
  const { after } = await main();
  for (const key of [oak, p.made.oak.nodes.superset, p.el.letterHolder, p.node.drumTag]) assert(nodeOf(after, key), `${nodeOf(before, key).props.name || 'the tag'}, at the other end, stays`);
  assert(changesOf(d, 'concept-deleted')[0].withLinks, 'the entry says plain links were taken');
  assert(show(d.reasons) === '[]', `a delete answers no reasons; got ${show(d.reasons)}`);
});

test('DC11: its own pointers go with it, with no switch: a b to a shared definition, an INHERITS_FROM, a tag\'s reference, and a b to itself', async () => {
  const d = await ok('hoop');
  const { p, after } = await main();
  const header = headerOf(p, 'hoop');
  const tagRel = d.relationships.find((r) => r.type === 'REFERENCES' && r.to === p.node.hoopPlaceholder);
  assert(d.relationships.some((r) => r.type === 'REFERENCES' && r.from === header && r.to === p.k.relay) && d.relationships.some((r) => r.type === 'INHERITS_FROM' && r.from === header && r.to === p.k.widgets[0]), `its b and its INHERITS_FROM; got ${show(d.relationships.map((r) => r.type))}`);
  assert(tagRel && tagRel.tag && tagRel.tag.type === 'a' && tagRel.from === tagRel.tag.key, `its a tag's reference, under the tag; got ${show(tagRel)}`);
  for (const key of [p.k.relay, p.k.widgets[0], p.node.hoopPlaceholder]) assert(nodeOf(after, key), 'what they pointed at stays');
  const y = await ok('yoyo');
  assert(!y.relationships.some((r) => r.type === 'REFERENCES'), `yoyo's b to itself ended at no node outside; got ${show(y.relationships.map((r) => r.type))}`);
});

test('DC12: limits on its own fields go with it: from its own elements, and from another concept\'s', async () => {
  const d = await ok('quilt');
  const { p, after } = await main();
  assert(d.relationships.some((r) => r.type === 'ENUMERATES' && r.from === p.made.toy.nodes.superset && r.to === p.prop.fabric) && !d.relationships.some((r) => r.type === 'ENUMERATES' && r.to === p.prop.match), `fabric's, from toy, ended outside; match's, from quilt itself, didn't; got ${show(d.relationships.filter((r) => r.type === 'ENUMERATES'))}`);
  assert(nodeOf(after, p.made.toy.nodes.superset) && !nodeOf(after, p.prop.match), 'toy stays');
});

test('DC13: a concept that lacks a core node, or has two of one, goes with the parts it has, and the answer says which', async () => {
  const gong = await ok('gong');
  assert(show(gong.missing) === show(['propertyTreeGraph']) && show(gong.doubled) === '[]', `gong lacked its property tree graph; got ${show([gong.missing, gong.doubled])}`);
  const flute = await ok('flute');
  assert(show(flute.missing) === '[]' && show(flute.doubled) === show(['jsonSchema']), `flute had two JSON schemas; got ${show([flute.missing, flute.doubled])}`);
  const { p } = await main();
  const keys = flute.nodes.map((n) => n.tapestryKey);
  assert(keys.includes(p.node.fluteSchema) && keys.includes(p.made.flute.nodes.jsonSchema), 'both went');
  assert(keys.filter((x) => x === p.prop.keys).length === 1 && keys.includes(p.prop.pads), 'a property under its own primary property and its own JSON schema is its own, once, and one under its JSON schema alone is too');
  const harp = await ok('harp');
  assert(show(harp.doubled) === show(['superset']) && harp.nodes.filter((n) => n.role === 'superset').length === 2, `harp had two supersets, and both went; got ${show([harp.doubled, harp.nodes.map((n) => n.role)])}`);
});

test('DC14: JSON held in the store is kept whole in the entry, stays in the store, and the node\'s cached copy is named', async () => {
  const d = await ok('chest');
  const { p, dir } = await main();
  const tree = p.made.chest.nodes.propertyTreeGraph;
  const [, data] = p.lmdb.find(([key]) => key === tree);
  const tag = changesOf(d, 'node-deleted').find((c) => c.node === tree).was.tags.find((t) => t.properties.type === 'json');
  assert(tag && tag.properties.value === `lmdb:${tree}` && show(tag.stored) === show(data), `the entry keeps the JSON the store held; got ${show(tag).slice(0, 300)}`);
  assert(show(G.storedData(dir, tree)) === show(data), 'and the store still holds it');
  assert(names(d.caches, headerOf(p, 'chest')) && listOf(d.caches).length === 1, `caches names the one node whose cached JSON remains; got ${show(d.caches)}`);
  assert(/cache rebuild/.test(show([d.note, d.caches])), `and says cache rebuild clears it; got ${show(d.note)}`);
  const lamp = await plainOk('lamp');
  assert(show(lamp.caches) === '[]', `lamp's nodes had none; got ${show(lamp.caches)}`);
});

// ── AC8: letters and caches ──
test('DC15: each deleted node\'s letter stays and is named, with a word that importing it makes the node again: the assistant\'s letters, and the owner\'s own', async () => {
  const { p, before, after } = await main();
  for (const id of ['mouse', 'recipe']) {
    const d = await ok(id);
    for (const n of d.nodes) assert(n.hasLetter === true && names(d.letters, n.address), `${id}: letters names its ${n.role}'s letter, ${n.address}; got ${show(d.letters).slice(0, 500)}`);
    assert(/import/i.test(show([d.note, d.letters])), `${id}: it says an import makes the node again; got ${show(d.note)}`);
  }
  const m = await ok('mouse');
  assert(m.relationships.some((r) => r.type === 'AUTHORS' && r.direction === 'in' && r.node.tapestryKey === p.node.taUser) && nodeOf(after, p.node.taUser), 'its author\'s person node stays, and its AUTHORS went');
  assert((await ok('recipe')).nodes.every((n) => n.author === OWNER && n.own === true) && nodeOf(before, p.k.recipe), 'a concept under the owner\'s own key is the instance\'s own (open question 4)');
  const lamp = await plainOk('lamp');
  assert(show(lamp.letters) === '[]', `lamp had no letter; got ${show(lamp.letters)}`);
});

test('DC16: the instance\'s own relationship elements that still record a link that went are named, and another author\'s isn\'t', async () => {
  const d = await ok('clock');
  const { p, before, after } = await main();
  const [mine, theirs] = [p.node.clockRelation, p.node.clockPeerRelation].map((key) => nodeOf(before, key).props);
  assert(names(d.letters, mine.uuid) || names(d.letters, mine.tapestryKey), `letters names the assistant's relationship element; got ${show(d.letters)}`);
  assert(!names(d.letters, theirs.uuid) && !names(d.letters, theirs.tapestryKey), `and not another author's; got ${show(d.letters)}`);
  assert(nodeOf(after, p.node.clockRelation), 'the relationship element stays');
});

test('DC17: a tag another node has too stays, its HAS_TAG gone; a tag two of its own nodes share goes once', async () => {
  const d = await ok('tray');
  const { p, after } = await main();
  const toy = nodeOf(after, headerOf(p, 'toy'));
  const outTag = nodeOf(after, p.node.trayOutTag);
  assert(outTag && after.rels.some((r) => r.type === 'HAS_TAG' && r.from === toy.eid && r.to === outTag.eid), 'the tag toy has too stays, with toy\'s HAS_TAG');
  assert(d.relationships.filter((r) => r.type === 'HAS_TAG' && r.node.tapestryKey === p.node.trayOutTag).length === 1, `tray's HAS_TAG to it is a relationship that ended outside; got ${show(d.relationships.filter((r) => r.type === 'HAS_TAG'))}`);
  assert(!nodeOf(after, p.node.trayTwoTag), 'the tag only its own two nodes have goes');
  const recorded = changesOf(d, 'node-deleted').flatMap((c) => c.was.tags.map((t) => t.properties.tapestryKey)).filter((x) => x === p.node.trayTwoTag);
  assert(recorded.length === 1, `recorded once; got ${recorded.length}`);
});

test('DC18: a graph that lists an address which only starts with one of its own doesn\'t stop it', async () => {
  const d = await ok('coin');
  const { p, after } = await main();
  // Eight core nodes, and the three property nodes graph create-concept makes (story graph-operations-first-slice #132).
  assert(d.nodes.length === 11 && nodeOf(after, headerOf(p, 'purse')) && nodeOf(after, p.node.mapTapestry), 'coin went; coin purse and the tapestry that lists it stay');
});

// ── AC11: callers, the list and the docs ──
test('DC19: nothing is signed; an admin\'s delete is the admin\'s; the command deletes a concept, as the command\'s', async () => {
  await ok('kite');
  const { a, p, after } = await main();
  assert(Array.isArray(a.spy) && a.spy.length === 0 && (await plain()).a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  const ad = a.req('cup');
  assert(ad.status === 200 && ad.body.data.outcome === 'deleted' && ad.body.data.change.by.role === 'admin' && ad.body.data.change.by.pubkey === ADMIN, `the admin's delete, withLinks and all, is recorded as the admin's; got ${ad.status} ${show(ad.body).slice(0, 300)}`);
  assert(p.node.cupLinked.every((key) => nodeOf(after, key)), 'and each node it was linked with stays');
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && body.data.outcome === 'deleted' && show(body.data.change.by) === show({ role: 'local', pubkey: null }), `the command answers as the route does, its entry the command's; got ${show(body).slice(0, 300)}`);
});

test('DC20: it is listed with no guard, repeatKey [concept], its three inputs and every refusal, and has its /docs entry', async () => {
  needDecl();
  const { a } = await main();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'delete-concept');
  assert(e, `graph delete-concept is listed; problems: ${show((a.req('list').body.data || {}).problems)}`);
  assert(e.kind === 'write' && e.access === 'owner-and-admins' && show(e.guards) === '[]' && show(e.repeatKey) === show(['concept']), `a write for the owner and admins, no guard, repeatKey [concept] (Decision 1); got ${show({ kind: e.kind, access: e.access, guards: e.guards, repeatKey: e.repeatKey })}`);
  // Every write through the path takes ruling too (ADR graph-operations-first-slice/0100 Decision 2).
  // firmware-safety-switch #2 (ADR firmware-safety-switch/0002 § 3) adds acceptBreaking, an optional boolean, which
  // test/operations/graph/firmware-safety-locks.test.js L10b holds; this story's own inputs are compared without it.
  assert(show(sorted(Object.keys(PG.ownInputs(e.inputs)).filter((x) => x !== 'acceptBreaking'))) === show(['concept', 'dryRun', 'withLinks']) && e.inputs.concept.required === true && !e.inputs.withLinks.required && !e.inputs.dryRun.required && e.inputs.withLinks.schema.type === 'boolean' && e.inputs.dryRun.schema.type === 'boolean', `its inputs: concept, required, and withLinks and dryRun, booleans; got ${show(e.inputs)}`);
  const status = Object.fromEntries((e.refusals || []).map((x) => [x.code, x.status]));
  const want = { 'not-installed': 409, 'unknown-concept': 404, 'person-node': 409, 'placeholder-node': 409, 'not-own-node': 409, 'firmware-concept': 409, 'name-keyed': 409, 'shared-part': 409, 'no-superset': 409, 'too-many-relationships': 409, 'not-empty': 409, 'in-use': 409, claimed: 409, 'still-linked': 409 };
  for (const [code, st] of Object.entries(want)) assert(status[code] === st, `its refusals include ${code} (${st}); got ${show(status)}`);
  for (const code of ['missing-input', 'invalid-input', 'unknown-input', 'wrong-content-type', 'sign-in-required', 'not-allowed']) assert(code in status, `its refusals include ${code}; got ${show(Object.keys(status))}`);
  const result = ((e.result || {}).schema || {}).properties || {};
  for (const f of ['outcome', 'concept', 'nodes', 'missing', 'doubled', 'relationships', 'counts', 'reasons', 'letters', 'caches', 'deletion', 'note', 'change']) assert(f in result, `its result schema declares ${f} (Decision 11); got ${show(Object.keys(result))}`);
  assert(show(sorted(result.outcome.enum || [])) === show(['already-gone', 'blocked', 'deleted', 'would-delete']), `its four outcomes; got ${show(result.outcome)}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('delete-concept-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && show(JSON.parse(line)) === show(['post']), `/docs has POST ${ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
});

test('DC21: what others say: the catalog\'s row, the change entry\'s description, and no refusal still calls it to come', () => {
  needDecl();
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `delete-concept` |')) || '';
  for (const word of ['`concept`', '`withLinks', '`dryRun', '`not-empty`', '`in-use`', '`claimed`', '`still-linked`', '`shared-part`', '`no-superset`', '`firmware-concept`', '`name-keyed`', '`too-many-relationships`', '`already-gone`', '0017']) assert(row.includes(word), `delete-concept's §2 row names ${word}; got ${show(row)}`);
  const { CHANGE } = require(path.join(ROOT, 'src/operations/changes.js'));
  assert(/concept-deleted/.test(fs.readFileSync(path.join(ROOT, 'src/operations/changes.js'), 'utf8')) && CHANGE.properties.change, 'changes.js names concept-deleted (Implementation notes)');
  for (const f of ['delete-node.js', 'remove-from-concept.js', '_memberships.js', 'unlink-set.js']) {
    const src = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph', f), 'utf8');
    assert(!/A10\.17, to come/.test(src), `${f} no longer calls A10.17 to come (Decision 13)`);
  }
});

// ── AC3: never another's, firmware's, or one the server needs ──
test('DC22: a concept any of whose nodes isn\'t the instance\'s own is refused: another author\'s header or property, a person node, a placeholder', async () => {
  for (const [id, code] of AC3.filter(([, c]) => /-node$/.test(c))) {
    const body = await refused(`ac3-${id}`, 409, code);
    assert(body.input === 'concept', `${id}: names the input concept (Decision 2); got ${show(body)}`);
  }
  assert(err(await refused('ac3-shed', 409, 'not-own-node')).includes(OTHER) && err(await refused('ac3-relay', 409, 'not-own-node')).includes(OTHER), 'naming the author whose node it is');
});

test('DC23: a firmware concept is refused firmware-concept, and one the server finds by its name name-keyed', async () => {
  for (const id of ['word', 'tapestry']) await refused(`ac3-${id}`, 409, 'firmware-concept');
  assert(/tapestry owner goal/.test(err(await refused('ac3-goal', 409, 'name-keyed'))), 'naming it');
});

test('DC24: a part that is another concept\'s too, or isn\'t the kind of node its wiring says, is refused shared-part', async () => {
  const { p } = await ref();
  // Story #106's review, finding 6: the sentence on graph describe-concept is for a shared property alone.
  for (const id of ['hut', 'igloo']) {
    const e = err(await refused(`ac3-${id}`, 409, 'shared-part'));
    assert(namesNode(e, nodeOf(p.state, p.made.hut.nodes.conceptGraph)) && !/describe-concept/.test(e), `${id}: names the concept graph wired to both headers, and no graph describe-concept; got ${show(e)}`);
  }
  const tent = err(await refused('ac3-tent', 409, 'shared-part'));
  assert(namesNode(tent, nodeOf(p.state, p.node.tentTapestry)) && !/describe-concept/.test(tent), `tent: names the tapestry wired as a second concept graph, and no graph describe-concept; got ${show(tent)}`);
  const villa = err(await refused('ac3-villa', 409, 'shared-part'));
  // Story graph-operations-first-slice #106 (ADR 0106 Decision 12): rules check and rules repair no longer run
  // property-has-one-parent, so the refusal names graph describe-concept, which reports a tangled tree.
  assert(namesNode(villa, nodeOf(p.state, p.prop.roof)) && /graph describe-concept/.test(villa) && !/rules (check|repair)/.test(villa), `villa: names the property under two concepts, and graph describe-concept, not rules check or repair; got ${show(villa)}`);
  assert(namesNode(err(await refused('ac3-lodge', 409, 'shared-part')), nodeOf(p.state, p.node.lodgeStray)), 'lodge: names the node that isn\'t a property hanging under its primary property');
});

test('DC25: a concept with no superset is refused no-superset, naming the way to make one', async () => {
  assert(/normalize\/skeleton/.test(err(await refused('ac3-cave', 409, 'no-superset'))), 'names POST /api/normalize/skeleton (Decision 3)');
});

test('DC26: withLinks clears none of those, and a dry run stops at each', async () => {
  for (const [id, code] of AC3) {
    await refused(`ac3-links-${id}`, 409, code);
    const x = (await dry()).a.req(`ac3-${id}`);
    assert(x.status === 409 && x.body.code === code, `a dry run of ${id} is refused ${code} (AC6); got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
});

// ── AC4: what always stops it ──
for (const [n, [id, code, kind, nodesOf, way]] of STOPS.entries()) {
  test(`DC${27 + n}: ${{ fish: 'elements stop it', boat: 'sets stop it', tree: 'another concept under it stops it', fruit: 'a field whose allowed values are its elements stops it', chair: 'another concept that points at it as a shared definition, by a b or an INHERITS_FROM, stops it', purse: 'a graph element whose JSON lists one of its nodes, however deep, stops it', stamp: 'a graph element whose JSON is in the store stops it too', wheel: 'a field elsewhere whose value, or one of whose values, names one of its nodes stops it', bell: 'a tag of another author\'s letter that points at it stops it', rope: 'another author\'s header that points at it, by a b or an INHERITS_FROM, stops it', cup: 'plain links stop it until withLinks' }[id]} (${code}), naming how many, the first five and the way on`, async () => {
    const body = await refused(`stop-${id}`, 409, code);
    const { p, before } = await ref();
    assertNames(err(body), nodesOf(p).map((key) => nodeOf(before, key)), id);
    assert(way.test(err(body)), `${id}: names the way on, ${way}; got ${show(err(body))}`);
    assert(/dry ?run/i.test(err(body)), `${id}: says a dry run lists them all (Decision 7); got ${show(err(body))}`);
    if (code !== 'still-linked') await refused(`links-${id}`, 409, code);
    // the same stop, as a dry run's reason (fish, chair, wheel and cup are previewed; the rest share their reads)
    if (['fish', 'chair', 'wheel', 'cup'].includes(id)) {
      const d = await dryOk(id);
      const r = listOf(d.reasons).find((x) => x.kind === kind);
      const want = nodesOf(p).map((key) => nodeOf(before, key)).map((x) => x.props.tapestryKey).sort();
      assert(d.outcome === 'blocked' && r && r.code === code && r.count === want.length && r.clearedByWithLinks === (code === 'still-linked'), `${id}: the reason ${kind}, ${code}, counting ${want.length}; got ${show(d.reasons).slice(0, 500)}`);
      assert(show(r.nodes.map((x) => x.tapestryKey)) === show(want.slice(0, 20)) && r.nodes.every((x) => ['name', 'address', 'author', 'own'].every((f) => f in x)), `${id}: its first twenty nodes by tapestryKey, each with the read conventions' five facts; got ${show(r.nodes).slice(0, 400)}`);
      assert(typeof r.message === 'string' && way.test(r.message), `${id}: its message names the way on; got ${show(r.message)}`);
    }
  });
}

// ── Decision 5's table, the rows the seed's concepts don't reach ──
test('DC52: the table\'s other rows: what counts as under it, as another\'s letter, as a plain link and as its own place', async () => {
  needDecl();
  const CASES = [
    // [what, concept, the change, its reason's kind, or null when it would go]
    ['an element under its second superset', 'harp', (s, p, b) => b.link(b.byKey(p.node.harpSuperset), 'HAS_ELEMENT', b.byKey(p.el.rosemary)), 'elements'],
    ['a HAS_ELEMENT out of its header', 'gong', (s, p, b) => b.link(b.byKey(headerOf(p, 'gong')), 'HAS_ELEMENT', b.byKey(p.el.rosemary)), 'elements'],
    ['a REFERENCES out of its header that is no b', 'coin', (s, p, b) => s.rels.push({ eid: s.nextEid++, type: 'REFERENCES', from: b.byKey(headerOf(p, 'coin')).eid, to: b.byKey(p.k.relay).eid, props: { source: 'firmware-community' } }), 'links'],
    ['another author\'s tag that references one of its properties', 'quilt', (s, p, b) => {
      const x = b.lettered({ uuid: `39999:${OTHER}:quilter`, labels: ['ListItem'], name: 'Quilter', author: OTHER, tags: [['d', 'quilter'], ['e', 'x']] });
      b.link(b.tagsOf(x).find((t) => t.props.type === 'e'), 'REFERENCES', b.byKey(p.prop.match));
    }, 'letters'],
    ['an admin\'s letter, someone else\'s too', 'chest', (s, p, b) => {
      const x = b.lettered({ uuid: `39999:${ADMIN}:chester`, labels: ['ListItem'], name: 'Chester', author: ADMIN, tags: [['d', 'chester'], ['a', p.addr.chest]] });
      b.link(b.tagsOf(x).find((t) => t.props.type === 'a'), 'REFERENCES', b.byKey(headerOf(p, 'chest')));
    }, 'letters'],
    ['a CITES from another author\'s node, which no letter makes', 'tray', (s, p, b) => b.link(b.byKey(p.k.relay), 'CITES', b.byKey(headerOf(p, 'tray'))), 'links'],
    ['a place under another author\'s superset', 'flute', (s, p, b) => {
      const sup = b.lettered({ uuid: `39999:${OTHER}:their-superset`, labels: ['ListItem', 'Superset'], name: 'theirs', author: OTHER, tags: [['d', 'their-superset']] });
      b.link(sup, 'IS_A_SUPERSET_OF', b.byKey(p.made.flute.nodes.superset));
      b.link(sup, 'HAS_ELEMENT', b.byKey(headerOf(p, 'flute')));
    }, null],
    ['an ENUMERATES into its JSON schema, as firmware install writes one', 'kite', (s, p, b) => b.link(b.byKey(p.made.toy.nodes.superset), 'ENUMERATES', b.byKey(p.made.kite.nodes.jsonSchema)), null],
    ['an AUTHORS into its core node', 'yoyo', (s, p, b) => b.link(b.byKey(p.node.taUser), 'AUTHORS', b.byKey(p.made.yoyo.nodes.conceptGraph)), null],
  ];
  const { file, p, before } = await G.fresh('delete-concept-table', { store: true, mutate: (s, q, b) => { for (const [, , change] of CASES) change(s, q, b); } });
  const a = G.runOn(file, CASES.flatMap(([, id]) => [del(id, { concept: headerOf(p, id), dryRun: true }), del(`${id}-links`, { concept: headerOf(p, id), dryRun: true, withLinks: true })]));
  for (const [what, id, , kind] of CASES) {
    const [x, y] = [a.req(id), a.req(`${id}-links`)];
    assert(x.status === 200 && y.status === 200, `${what}: the dry runs answer; got ${show([x.body, y.body]).slice(0, 400)}`);
    const kinds = listOf(x.body.data.reasons).map((r) => r.kind);
    assert(show(kinds) === show(kind ? [kind] : []) && x.body.data.outcome === (kind ? 'blocked' : 'would-delete'), `${what}: ${kind ? `its one reason is ${kind}` : 'nothing is in the way'} (Decision 5); got ${x.body.data.outcome} ${show(x.body.data.reasons).slice(0, 400)}`);
    assert(y.body.data.outcome === (kind && kind !== 'links' ? 'blocked' : 'would-delete'), `${what}: withLinks clears a plain link alone; got ${y.body.data.outcome} ${show(y.body.data.reasons).slice(0, 300)}`);
  }
  assert(diff(before, G.readState(file)) === null, 'and nothing changed');
});

test('DC53: a link with a node that has no tapestryKey, which the entry couldn\'t name, deletes nothing', async () => {
  needDecl();
  const { file, p, before } = await G.fresh('delete-concept-unkeyed', { mutate: (s, q, b) => { const x = b.add(['ListItem'], { name: 'a node no migrate has keyed' }); b.link(x, 'CITES', b.byKey(headerOf(q, 'lamp'))); } });
  const a = G.runOn(file, [del('unkeyed', { concept: headerOf(p, 'lamp'), withLinks: true }), del('kite', { concept: headerOf(p, 'kite') })]);
  const x = a.req('unkeyed');
  const after = G.readState(file);
  assert(a.req('kite').status === 200 && a.req('kite').body.data.outcome === 'deleted', 'the path under test ran: another concept in the same graph goes');
  assert(x.status !== 200, `the entry must rebuild the graph alone (AC7), so it can't go, as for delete-node (ADR 0026 Amendment 3); got ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(partsOf(after, headerOf(p, 'lamp')).length === 13 && after.rels.filter((r) => r.type === 'CITES').length === before.rels.filter((r) => r.type === 'CITES').length, 'lamp and the link are both there');
});

test('DC38: with several in its way, a call is refused with the first, and withLinks doesn\'t change which', async () => {
  assert(/not-empty/.test((await refused('attic', 409, 'not-empty')).code), 'attic has an element, so not-empty is first');
  await refused('attic-links', 409, 'not-empty');
});

test('DC39: a visitor gets 401, a stranger 403, a text/plain body 415; inputs are checked; the command\'s refusal is the route\'s', async () => {
  needDecl();
  const { a } = await ref();
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403 && a.req('text').status === 415, `401, 403 and 415; got ${show(['visitor', 'stranger', 'text'].map((id) => a.req(id).status))}`);
  for (const [id, code] of [['in-missing', 'missing-input'], ['in-pattern', 'invalid-input'], ['in-links', 'invalid-input'], ['in-dry', 'invalid-input'], ['in-unknown', 'unknown-input']]) {
    const body = await refused(id, 400, code);
    assert(/concept|withLinks|dryRun|force/.test(err(body)), `${id}: names the input; got ${show(body)}`);
  }
  const c = a.cmd('cli-refused');
  assert(c.code === 1, `a refused command exits 1; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  const route = a.req('stop-boat').body;
  assert(body.code === route.code && body.error === route.error, `the command's refusal is the route's; command ${show(body)}, route ${show(route)}`);
});

test('DC40: the refusal run changed nothing, recorded nothing and signed nothing', async () => {
  await refused('stop-fish', 409, 'not-empty');
  const { a, before, after } = await ref();
  assert(show(after.nodes) === show(before.nodes) && show(after.rels) === show(before.rels), 'the graph is as it was, its change entries among it: every refusal comes before anything is deleted (Decision 2)');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing in it signed or read a key; the spy saw ${show(a.spy)}`);
});

// ── AC6: the preview ──
test('DC41: a dry run answers would-delete with exactly what the same call then takes', async () => {
  const canon = (x) => show(Array.isArray(x) ? x.map((y) => show(y)).sort() : x);
  for (const id of ['lamp', ...Object.keys(GOES)]) {
    const d = await dryOk(id);
    const real = id === 'lamp' ? await plainOk('lamp') : await ok(id);
    assert(d.outcome === 'would-delete' && d.change === null && d.deletion === null && show(d.reasons) === '[]', `${id}: would-delete, nothing recorded, no reasons; got ${show({ o: d.outcome, c: d.change, r: d.reasons }).slice(0, 400)}`);
    for (const f of ['concept', 'nodes', 'missing', 'doubled', 'relationships', 'counts', 'letters', 'caches']) assert(canon(d[f]) === canon(real[f]), `${id}: its ${f} is what the call then answered; got ${show(d[f]).slice(0, 300)} and ${show(real[f]).slice(0, 300)}`);
  }
});

test('DC42: a blocked dry run lists every reason at once, in order, each with its count and whether withLinks clears it, and what a delete would take', async () => {
  const d = await dryOk('attic');
  const { p, before } = await dry();
  assert(d.outcome === 'blocked' && d.change === null, `blocked, nothing recorded; got ${show(d).slice(0, 300)}`);
  const kinds = d.reasons.map((r) => r.kind);
  assert(show(sorted(kinds)) === show(sorted(['elements', 'sets', 'concepts', 'enumerates', 'listed', 'letters', 'links'])), `each reason it has, once; got ${show(kinds)}`);
  const order = ['not-empty', 'in-use', 'claimed', 'still-linked'];
  const at = d.reasons.map((r) => order.indexOf(r.code));
  assert(at.every((x, i) => x >= 0 && (i === 0 || at[i - 1] <= x)), `in the order ${order.join(', ')} (Decision 6); got ${show(d.reasons.map((r) => r.code))}`);
  assert(d.reasons.every((r) => r.count === 1 && r.nodes.length === 1 && typeof r.message === 'string' && r.message && r.clearedByWithLinks === (r.kind === 'links')), `each counts one node, says so in words, and only the links are cleared by withLinks; got ${show(d.reasons).slice(0, 600)}`);
  assert(d.nodes.length === partsOf(before, headerOf(p, 'attic')).length && d.counts.nodes === d.nodes.length && Array.isArray(d.relationships) && Array.isArray(d.letters) && Array.isArray(d.caches), `and everything a delete's answer has (Decision 7); got ${show(Object.keys(d))}`);
  const w = await dryOk('attic-links');
  assert(w.outcome === 'blocked' && show(sorted(w.reasons.map((r) => r.kind))) === show(sorted(kinds.filter((x) => x !== 'links'))), `withLinks clears the links and nothing else; got ${show(w.reasons.map((r) => r.kind))}`);
  const c = await dryOk('cup-links');
  assert(c.outcome === 'would-delete' && show(c.reasons) === '[]' && c.relationships.filter((r) => r.type === 'CITES').length === 7, `cup with withLinks would go, its seven links with it; got ${show(c.reasons)}`);
});

test('DC43: a dry run takes no lock, changes nothing and records nothing', async () => {
  await dryOk('lamp');
  const { before, after, a } = await dry();
  assert(show(after.nodes) === show(before.nodes) && show(after.rels) === show(before.rels), 'the graph is as it was, its change entries among it');
  const txns = G.transactions(after.log);
  const statements = txns.flatMap((t) => t.statements);
  assert(statements.length > 100 && statements.every((x) => x.kind === 'read'), `every statement it ran reads, and it ran many: no lock, no write (Decision 7); got ${show(statements.filter((x) => x.kind !== 'read').slice(0, 2))} of ${statements.length}`);
  assert(a.spy.length === 0, `and nothing was signed; the spy saw ${show(a.spy)}`);
});

test('DC44: past 10,000 graph elements to read, what lists it can\'t be told, so it stays: in-use, not-checked', async () => {
  needDecl();
  const { file, p, before } = await G.fresh('delete-concept-unread', {
    mutate: (s, _p, b) => {
      const sup = b.byKey(_p.k.supersets.graph);
      for (let i = 0; i < 10001; i += 1) {
        const n = b.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:heap-${i}`, name: `heap ${i}`, pubkey: TA, tapestryKey: b.key() });
        b.link(sup, 'HAS_ELEMENT', n);
        b.link(n, 'HAS_TAG', b.add(['NostrEventTag', 'TapestryNode'], { uuid: `heap tag ${i}`, type: 'json', value: `lmdb:${n.props.tapestryKey}`, tapestryKey: b.key() }));
      }
    },
  });
  const key = headerOf(p, 'lamp');
  const a = G.runOn(file, [del('dry', { concept: key, dryRun: true }), del('real', { concept: key, withLinks: true })]);
  const d = a.req('dry');
  assert(d.status === 200 && d.body.data.outcome === 'blocked' && d.body.data.reasons.some((r) => r.code === 'in-use' && r.kind === 'not-checked' && r.clearedByWithLinks === false), `the dry run says so (Decision 6); got ${d.status} ${show(d.body).slice(0, 500)}`);
  const x = a.req('real');
  assert(x.status === 409 && x.body.code === 'in-use', `the call is refused in-use; got ${x.status} ${show(x.body).slice(0, 300)}`);
  assert(nodeOf(G.readState(file), key) && G.entriesSince(before, G.readState(file)).length === 0, 'and lamp stays, with no entry');
});

// ── the final review's gaps ──
test('DC54: what the final review found the suites missed: letters counted once, ways on that are true, unreadable graph JSON, limits that aren\'t a field\'s, and withLinks recorded only when it took some', async () => {
  needDecl();
  const CASES = [
    // [what, concept, the change, what must hold of the answer]
    ['one letter that points at it twice is one letter', 'lamp', (s, p, b) => {
      const x = b.lettered({ uuid: `39999:${OTHER}:twice`, labels: ['ListItem'], name: 'Twice', author: OTHER, tags: [['d', 'twice'], ['a', 'x'], ['e', 'y']] });
      for (const t of b.tagsOf(x).filter((y) => ['a', 'e'].includes(y.props.type))) b.link(t, 'REFERENCES', b.byKey(headerOf(p, 'lamp')));
    }, (d) => { const r = d.reasons.find((y) => y.kind === 'letters'); return r && r.count === 1 && /^1 letter by another author/.test(r.message); }],
    ['another author\'s element: the way on says it stays', 'lamp', (s, p, b) => {
      const x = b.lettered({ uuid: `39999:${OTHER}:theirs`, labels: ['ListItem'], name: 'Theirs', author: OTHER, tags: [['d', 'theirs']] });
      b.link(b.byKey(p.made.lamp.nodes.superset), 'HAS_ELEMENT', x);
    }, (d) => { const r = d.reasons.find((y) => y.kind === 'elements'); return r && /another author's element stays/.test(r.message) && /raw delete-node/.test(r.message); }],
    ['an own element: the way on doesn\'t say that', 'fish', () => {}, (d) => { const r = d.reasons.find((y) => y.kind === 'elements'); return r && !/another author/.test(r.message) && /remove-from-concept/.test(r.message); }],
    ['a wired concept: the way on is to delete it, and not to wire it again', 'chair', () => {}, (d) => { const r = d.reasons.find((y) => y.kind === 'shared-definition'); return r && /delete-concept/.test(r.message) && !/wire-to-shared/.test(r.message); }],
    ['graph JSON that doesn\'t parse and holds an address is a list of it', 'lamp', (s, p, b) => {
      const n = b.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:broken-map`, name: 'broken map', pubkey: TA, tapestryKey: b.key() });
      b.link(b.byKey(p.k.supersets.graph), 'HAS_ELEMENT', n);
      b.link(n, 'HAS_TAG', b.add(['NostrEventTag', 'TapestryNode'], { uuid: 'broken map json', type: 'json', value: `{"graph": ["${p.addr.lamp}"`, tapestryKey: b.key() }));
    }, (d) => d.reasons.some((y) => y.kind === 'listed')],
    ['an ENUMERATES into a part that is no field is a plain link', 'lamp', (s, p, b) => b.link(b.byKey(p.made.toy.nodes.superset), 'ENUMERATES', b.byKey(p.made.lamp.nodes.conceptGraph)), (d) => { const r = d.reasons.find((y) => y.kind === 'links'); return r && r.clearedByWithLinks === true && /ENUMERATES/.test(r.message); }],
  ];
  for (const [what, id, mutate, holds] of CASES) {
    const { file, p } = await G.fresh('delete-concept-gap', { mutate });
    const x = G.runOn(file, [del('dry', { concept: headerOf(p, id), dryRun: true })]).req('dry');
    assert(x.status === 200 && x.body.data.outcome === 'blocked', `${what}: blocked; got ${x.status} ${show(x.body).slice(0, 400)}`);
    assert(holds(x.body.data), `${what}; got ${show(x.body.data.reasons).slice(0, 700)}`);
  }
  const { file, p } = await G.fresh('delete-concept-switch');
  const a = G.runOn(file, [del('none', { concept: headerOf(p, 'lamp'), withLinks: true }), del('some', { concept: headerOf(p, 'cup'), withLinks: true })]);
  const [none] = changesOf(a.req('none').body.data, 'concept-deleted');
  const [some] = changesOf(a.req('some').body.data, 'concept-deleted');
  assert(none && !('withLinks' in none), `lamp has no plain link, so its entry doesn't say the switch took any (Decision 10); got ${show(none)}`);
  assert(some && some.withLinks === true, `cup had some, so its entry says so; got ${show(some)}`);
});

test('DC55: a field of a part\'s own that names another of its parts is no field elsewhere, so it doesn\'t stop it', async () => {
  needDecl();
  const field = async (id) => {
    const { file, p } = await G.fresh('delete-concept-own-value', {
      mutate: (s, q, b) => {
        // the header joins place, whose field kind is limited to interest's elements, and names the header itself
        b.link(b.byKey(q.made.place.nodes.superset), 'HAS_ELEMENT', b.byKey(headerOf(q, id)));
        b.link(b.byKey(q.made.interest.nodes.superset), 'HAS_ELEMENT', b.byKey(headerOf(q, id)));
        b.editJson(b.byKey(headerOf(q, id)), (j) => { j.place = { name: id, slug: id, description: 'x', kind: `tapestry:${headerOf(q, id)}` }; });
      },
    });
    return G.runOn(file, [del('dry', { concept: headerOf(p, id), dryRun: true })]).req('dry');
  };
  const x = await field('lamp');
  assert(x.status === 200 && x.body.data.outcome === 'would-delete' && x.body.data.reasons.length === 0, `its own value doesn't stop it; got ${x.status} ${show(x.body).slice(0, 500)}`);
  // The same field on another node does: the path under test ran.
  const { file, p } = await G.fresh('delete-concept-other-value');
  const w = G.runOn(file, [del('dry', { concept: headerOf(p, 'wheel'), dryRun: true })]).req('dry');
  assert(w.body.data.reasons.some((r) => r.kind === 'field-value'), `another node's value does (wheel); got ${show(w.body).slice(0, 400)}`);
});

test('DC56: past 10,000 concepts\' own graphs whose JSON is in the store, it is still deleted: those aren\'t read', async () => {
  needDecl();
  const { file, p } = await G.fresh('delete-concept-own-graphs', {
    mutate: (s, q, b) => {
      const sup = b.byKey(q.k.supersets.graph);
      const header = b.byKey(q.made.oak.conceptHeader);
      for (let i = 0; i < 10001; i += 1) {
        const n = b.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:own-${i}`, name: `own ${i}`, pubkey: TA, tapestryKey: b.key() });
        b.link(sup, 'HAS_ELEMENT', n);
        b.link(n, 'IS_THE_CONCEPT_GRAPH_FOR', header);
        b.link(n, 'HAS_TAG', b.add(['NostrEventTag', 'TapestryNode'], { uuid: `own tag ${i}`, type: 'json', value: `lmdb:${n.props.tapestryKey}`, tapestryKey: b.key() }));
      }
    },
  });
  const x = G.runOn(file, [del('dry', { concept: headerOf(p, 'lamp'), dryRun: true })]).req('dry');
  assert(x.status === 200 && x.body.data.outcome === 'would-delete', `an instance that keeps its concepts' graphs in the store can still delete one (Amendment 2, item 2); got ${x.status} ${show(x.body).slice(0, 400)}`);
});

// ── Decision 9: the locks, and the races the counts catch ──
test('DC45: before it deletes it locks the header, then its supersets, then its other parts, each in tapestryKey order, and nothing else; a repeat deletes nothing', async () => {
  needDecl();
  const { file, p } = await G.fresh('delete-concept-locks');
  const key = headerOf(p, 'harp');
  const supersets = sorted([p.made.harp.nodes.superset, p.node.harpSuperset]);
  const a = G.runOn(file, [del('harp', { concept: key }), del('again', { concept: key })]);
  assert(a.req('harp').status === 200 && a.req('again').body.data.outcome === 'already-gone', `the path under test ran; got ${show([a.req('harp').body, a.req('again').body]).slice(0, 500)}`);
  const [one, two] = G.transactions(G.readState(file).log);
  const firstDelete = one.statements.findIndex((x) => /\bDELETE\b/.test(x.query));
  assert(firstDelete > 0, `it deletes; got ${show(one.statements.map((x) => x.query.slice(0, 40)))}`);
  const writes = one.statements.slice(0, firstDelete).filter((x) => x.kind === 'write');
  assert(writes.length > 0 && writes.every((x) => Array.isArray(x.keys)), `before that it writes only locks (Decision 2); got ${show(writes)}`);
  const locked = writes.filter((x) => x.lock === 'set').flatMap((x) => x.keys);
  const rest = sorted(partsOf((await G.prepared()).state, key).map((x) => x.key).filter((x) => x !== key && !supersets.includes(x)));
  const wanted = [key, ...supersets, ...rest];
  // Six core nodes, and the three property nodes graph create-concept makes (story graph-operations-first-slice #132).
  assert(rest.length === 9 && show(locked) === show(wanted), `the header, then the supersets, then the other parts, each in tapestryKey order (Decision 9, Amendment 2); got ${show(locked)}, wanted ${show(wanted)}`);
  assert(show(sorted(writes.filter((x) => x.lock === 'cleared').flatMap((x) => x.keys))) === show(sorted(locked)), 'each lock is cleared again, so it leaves no trace');
  const header = one.statements.findIndex((x) => (x.keys || []).includes(key));
  assert(one.statements.slice(0, header).every((x) => x.kind === 'read'), 'nothing is written before the header\'s lock');
  assert(two.statements.filter((x) => x.kind === 'write').every((x) => (x.keys || []).every((y) => y === key)), `the repeat writes no lock but the header's; got ${show(two.statements.filter((x) => x.kind === 'write'))}`);
});

test('DC46: a delete that waited while another deleted the concept answers already-gone, naming the other\'s entry', async () => {
  needDecl();
  const other = '00000000-0000-4000-8000-0000000017e1';
  const p = await G.prepared();
  const key = headerOf(p, 'lamp');
  const gone = partsOf(p.state, key).map((x) => x.key);
  const { file } = await G.fresh('delete-concept-vanish', { failures: { meanwhile: [{ match: key, gone, add: [{ labels: ['GraphChange'], props: { tapestryKey: other, at: '2026-12-02T10:00:00.000Z', byRole: 'admin', byPubkey: ADMIN, operation: 'graph delete-concept', keys: gone, changes: JSON.stringify([{ change: 'concept-deleted', node: key, nodes: gone, name: 'lamp', slug: 'lamp' }]) } }] }] } });
  const a = G.runOn(file, [del('late', { concept: key })]);
  const x = a.req('late');
  assert(G.readState(file).log.some((e) => e.call === 'meanwhile'), 'the other delete committed while this one waited for its lock');
  assert(x.status === 200 && x.body.data.outcome === 'already-gone' && x.body.data.change === null && x.body.data.deletion.id === other, `already-gone, naming the other's entry (AC2); got ${x.status} ${show(x.body).slice(0, 400)}`);
});

test('DC47: an element made, or a set linked under its superset, by a write that took its lock first stops the delete', async () => {
  needDecl();
  const p = await G.prepared();
  const key = headerOf(p, 'lamp');
  const sup = p.made.lamp.nodes.superset;
  const cases = [
    ['element', key, { labels: ['ListItem'], props: { tapestryKey: '00000000-0000-4000-8000-0000000017a1', uuid: `39999:${TA}:late`, name: 'Late', pubkey: TA, created_at: 1763000000 } }, 'HAS_ELEMENT'],
    ['set', sup, { labels: ['ListItem', 'Set'], props: { tapestryKey: '00000000-0000-4000-8000-0000000017a2', uuid: `39999:${TA}:late-set`, name: 'late set', pubkey: TA, created_at: 1763000000 } }, 'IS_A_SUPERSET_OF'],
  ];
  for (const [what, match, add, type] of cases) {
    const { file } = await G.fresh(`delete-concept-late-${what}`, { failures: { meanwhile: [{ match, query: 'SET', add: [add], rels: [{ from: sup, type, to: add.props.tapestryKey }] }] } });
    const x = G.runOn(file, [del('late', { concept: key })]).req('late');
    const after = G.readState(file);
    assert(after.log.some((e) => e.call === 'meanwhile'), `${what}: the other write committed while this one waited for its lock`);
    assert(x.status === 409 && x.body.code === 'not-empty', `${what}: read after the lock, so it stops the delete (AC2); got ${x.status} ${show(x.body).slice(0, 400)}`);
    assert(partsOf(after, key).length === 13 && nodeOf(after, add.props.tapestryKey) && after.rels.some((r) => r.type === type && r.to === nodeOf(after, add.props.tapestryKey).eid), `${what}: the concept and the ${what} are both there`);
  }
});

test('DC48: a relationship added or removed between the read and the delete rolls all of it back, and it says to try again', async () => {
  needDecl();
  const p = await G.prepared();
  const key = headerOf(p, 'lamp');
  const sup = p.made.lamp.nodes.superset;
  const cases = [
    ['a concept linked under it', { rels: [{ from: sup, type: 'IS_A_SUPERSET_OF', to: p.made.statue.nodes.superset }] }],
    ['a plain link to a property', { rels: [{ from: headerOf(p, 'toy'), type: 'CITES', to: p.prop.colour }] }],
    ['a membership taken out', { cut: [{ from: p.k.supersets['concept-header'], type: 'HAS_ELEMENT', to: key }] }],
  ];
  for (const [what, change] of cases) {
    const { file, before } = await G.fresh('delete-concept-race', { failures: { meanwhile: [{ match: '', query: 'DELETE', ...change }] } });
    const x = G.runOn(file, [del('race', { concept: key, withLinks: true })]).req('race');
    const after = G.readState(file);
    assert(after.log.some((e) => e.call === 'meanwhile'), `${what}: it committed just before the delete`);
    assert(x.status === 500 && /try again/i.test(err(x.body)), `${what}: the counts differ, so it fails and says to try again (Decision 4); got ${x.status} ${show(x.body).slice(0, 400)}`);
    const txns = G.transactions(after.log);
    assert(txns.length >= 1 && txns.every((t) => t.outcome === 'rollback'), `${what}: rolled back; got ${show(txns.map((t) => t.outcome))}`);
    assert(show(after.nodes) === show(before.nodes) && G.entriesSince(before, after).length === 0, `${what}: no node is gone, and nothing is recorded`);
    assert(G.minus(before.rels.map((r) => r.eid), after.rels.map((r) => r.eid)).length === (change.cut ? 1 : 0), `${what}: and no relationship but the one another write took`);
  }
});

// ── AC10: the bound ──
test('DC49: more than 10,000 relationships, tags\' included, is refused too-many-relationships, dry run and withLinks too', async () => {
  needDecl();
  const { file, p, before } = await G.fresh('delete-concept-crowded', {
    mutate: (s, q, b) => {
      const toy = b.byKey(headerOf(q, 'toy'));
      const many = (from, type, to, n) => { for (let i = 0; i < n; i += 1) s.rels.push({ eid: s.nextEid++, type, from: from.eid, to: to.eid, props: {} }); };
      many(toy, 'CITES', b.byKey(headerOf(q, 'lamp')), 10001);
      many(toy, 'CITES', b.byKey(headerOf(q, 'kite')), 5000);
      const tag = G.ownTagsOf(s, [headerOf(q, 'kite')])[0];
      many(tag, 'REFERENCES', toy, 5000);
    },
  });
  const a = G.runOn(file, [
    del('lamp', { concept: headerOf(p, 'lamp') }), del('lamp-links', { concept: headerOf(p, 'lamp'), withLinks: true }), del('lamp-dry', { concept: headerOf(p, 'lamp'), dryRun: true }),
    del('kite', { concept: headerOf(p, 'kite'), withLinks: true }),
  ]);
  for (const id of ['lamp', 'lamp-links', 'lamp-dry', 'kite']) {
    const x = a.req(id);
    assert(x.status === 409 && x.body.code === 'too-many-relationships' && /10,?000/.test(err(x.body)), `${id}: refused, naming the bound (Decision 2, step 5); got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
  const after = G.readState(file);
  assert(after.nodes.length === before.nodes.length && after.rels.length === before.rels.length, 'and nothing is gone');
});

test('DC50: with no assistant key, or no concept-header concept in the graph, it is refused not-installed, and nothing changes', async () => {
  needDecl();
  const { file, dir, p, before } = await G.fresh('delete-concept-keyless');
  const env = S.childEnv(dir);
  delete env.TA_PUBKEY;
  const x = G.runOn(file, [del('ni', { concept: headerOf(p, 'lamp') })], { env }).req('ni');
  assert(x.status === 409 && x.body.code === 'not-installed', `with no assistant key, 409 not-installed; got ${x.status} ${show(x.body)}`);
  assert(S.installAdviceIn(x.body.error).length === 0, `with no assistant key: it sends the caller to no install (story 97 AC4); got ${show(x.body.error)}`);
  assert(String(x.body.error) === `This instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own. ${S.MAKES_KEY} Nothing changed.`, `with no assistant key: the whole sentence, character for character (story 97 AC2); got ${show(x.body.error)}`);
  assert(show(G.readState(file).nodes) === show(before.nodes), 'and nothing changes');
  const seed = await G.seedConcepts({ without: ['concept-header'] });
  const bare = path.join(tmp('delete-concept-bare-'), 'graph.json');
  G.writeState(bare, seed.state);
  const y = G.runOn(bare, [del('bare', { concept: seed.keys.mouse }), del('bare-dry', { concept: seed.keys.mouse, dryRun: true })]);
  for (const id of ['bare', 'bare-dry']) assert(y.req(id).status === 409 && y.req(id).body.code === 'not-installed', `${id}: with no concept-header concept, 409 not-installed (Decision 2); got ${y.req(id).status} ${show(y.req(id).body)}`);
  for (const id of ['bare', 'bare-dry']) {
    const b = y.req(id).body;
    assert(err(b).includes('concept-header concept') && err(b).includes(ADVICE) && !err(b).includes('/api/firmware/install'), `${id}: with no concept-header concept, the advice names lifecycle seed-firmware, not the route (story 94 AC1); got ${show(b.error)}`);
    assert(String(b.error) === `This graph has no concept-header concept (39998:${TA}:concept-header): the firmware isn't installed. ${ADVICE} Nothing changed.`, `${id}: with no concept-header concept: the whole sentence, character for character (story 94 AC1); got ${show(b.error)}`);
  }
  assert(nodeOf(G.readState(bare), seed.keys.mouse), 'and mouse stays');
});

test('DC51: the new and changed modules require nothing that signs, publishes or reads a key', () => {
  for (const f of ['_removal.js', 'delete-concept.js', 'delete-set.js', 'delete-node.js', '_sets.js']) {
    const abs = path.join(ROOT, 'src/operations/catalog/graph', f);
    if (!fs.existsSync(abs)) throw new Error(`src/operations/catalog/graph/${f} does not exist yet (ADR graph-operations-first-slice/0017 Implementation notes)`);
    const bad = (fs.readFileSync(abs, 'utf8').match(/require\(\s*['"][^'"]*['"]\s*\)/g) || []).filter((r) => /nostr-tools|normalize\/helpers|secureKeyStorage|child_process|strfry|signing/.test(r));
    assert(bad.length === 0, `${f} must require nothing that signs (D1); it requires ${show(bad)}`);
  }
});

// ── Story graph-operations-first-slice #127 (ADR 0127 Decision 4) ──
test('DC57 [127 AC5; ADR 0127 Decision 4]: lamp\'s Properties Set, a set holding its tree before the delete, goes with its new links; nothing dangles; property\'s superset stays; the entry keeps the links', async () => {
  const d = await plainOk('lamp');
  const { before, after, key, p } = await plain();
  const sup = p.k.supersets.property;
  const ps = p.made.lamp.nodes.properties;
  const tree = PSG.treeOf(before, key);
  assert(tree.length >= 3 && tree.includes(p.prop.shade) && tree.includes(p.prop.colour), `setup: lamp's tree holds its primary property, shade and colour; got ${tree.length}`);
  assert(PSG.inLine(before, key, sup), `before the delete, lamp's Properties Set is in line (create-concept and add-property keep it so); got ${show(PSG.stateOf(before, key, sup))}`);
  assert(!nodeOf(after, ps), 'the Properties Set is gone');
  assert(nodeOf(after, sup), 'property\'s superset stays');
  const eids = new Set(after.nodes.map((n) => n.eid));
  assert(after.rels.every((r) => eids.has(r.from) && eids.has(r.to)), 'no relationship ends at a missing node');
  const gone = (d.change.changes || []).find((c) => c.change === 'node-deleted' && c.node === ps);
  const rels = (gone && gone.was && gone.was.relationships) || [];
  assert(rels.some((r) => r.type === 'IS_A_SUPERSET_OF' && r.direction === 'in' && r.other === sup), `its node-deleted change keeps the IS_A_SUPERSET_OF from property's superset; got ${show(rels).slice(0, 500)}`);
  for (const k of tree) assert(rels.some((r) => r.type === 'HAS_ELEMENT' && r.direction === 'out' && r.other === k), `and its HAS_ELEMENT to ${k}; got ${show(rels).slice(0, 500)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
