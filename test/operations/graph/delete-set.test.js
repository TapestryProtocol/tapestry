'use strict';
/**
 * graph delete-set — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/17-delete-concept-and-delete-set.md (AC9, and AC2 to AC8,
 *          AC10 and AC11 where they apply to a set)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0017-delete-concept-and-delete-set.md (Decisions 1, 4–8,
 *          11–13)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/17-delete-concept-and-delete-set.test-plan.md
 *
 * Stack-free: the real catalog, every statement on the Cypher engine, over the graph test/helpers/deleteConceptGraph.js
 * makes (it says what each set is for), with the harness's spy. MAIN deletes the sets that go, then repeats; DRY previews;
 * REF holds every refusal, so its graph must end as it began; the locks, the races, the bound and a keyless instance
 * each have runs of their own.
 *
 * The ADR doesn't name the code for a set that names no node, so a test asks for 404 and unknown-set or unknown-node.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const G = require('../../helpers/deleteConceptGraph');
const PG = require('../../helpers/protectedGraph');

const { ROOT, TA, OWNER, ADMIN, assert, show, tmp } = S;
const { OTHER, NOBODY, post, nodeOf, without, diff } = G;
const { test, run } = S.makeSuite('operations: graph delete-set');

const ROUTE = G.OP('delete-set');
const DECL = path.join(ROOT, 'src/operations/catalog/graph/delete-set.js');

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error('src/operations/catalog/graph/delete-set.js does not exist yet (ADR graph-operations-first-slice/0017 Implementation notes)');
}
const del = (id, body, caller = 'owner', extra = {}) => post(id, 'delete-set', body, caller, extra);
const err = (body) => String(body && body.error);
const names = (value, what) => show(value === undefined ? null : value).includes(what);
const sorted = (xs) => [...xs].sort();
const listOf = (x) => (Array.isArray(x) ? x : []);
const deletedIn = (d) => (d && d.change && Array.isArray(d.change.changes) ? d.change.changes : []);
const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const says = (text, n) => new RegExp(`\\b${n}\\b`).test(text) || (!!WORDS[n] && new RegExp(`\\b${WORDS[n]}\\b`, 'i').test(text));
const namesNode = (text, n) => text.includes(n.props.tapestryKey) || (n.props.uuid && text.includes(n.props.uuid)) || [n.props.name, n.props.tapestryValue].some((x) => x && text.includes(`"${x}"`));
function assertNames(text, nodes, what) {
  const byKey = [...nodes].sort((a, b) => (a.props.tapestryKey < b.props.tapestryKey ? -1 : 1));
  assert(says(text, byKey.length), `${what}: the message says how many, ${byKey.length}; got ${show(text)}`);
  for (const n of byKey.slice(0, 5)) assert(namesNode(text, n), `${what}: the message names the first five by tapestryKey, ${n.props.name} among them; got ${show(text)}`);
  for (const n of byKey.slice(5)) assert(!namesNode(text, n), `${what}: the message names five and no more, not ${n.props.name}; got ${show(text)}`);
}

// ── MAIN: the sets that go, in this order, then flower again ──
const GOES = Object.freeze([['flower', {}], ['herb', {}], ['long', {}], ['kitchen', {}], ['rose', {}], ['old', {}], ['owners', {}], ['moss', { withLinks: true }], ['sloops', {}]]);
/** The sets a dry run previews in the same graph: kitchen aside, which MAIN empties first. */
const PREVIEWS = GOES.filter(([id]) => id !== 'kitchen');
/** sloops under no parent, as a set can be left by an old route. */
const orphan = (s, p) => {
  const x = nodeOf(s, p.set.sloops);
  s.rels = s.rels.filter((r) => !(r.type === 'IS_A_SUPERSET_OF' && r.to === x.eid));
};
/**
 * The seed's installed-firmware list (story graph-operations-first-slice #110) names firmware's set of marked fields
 * (first) too: what firmware made is read from the list, not from the firmware files.
 */
const LIST = `39999:${TA}:installed-firmware`;
const listFirst = (s, p) => {
  if (!s.nodes.some((n) => n.props.uuid === LIST && !n.labels.includes('NostrEventTag'))) {
    // The list a harness run adds, when the seed has none (the harness takes its own back out after a run).
    const fake = require('../../helpers/graphFake');
    const tmpFile = require('path').join(require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'delete-set-list-')), 'state.json');
    fake.writeState(tmpFile, s);
    require('../../helpers/installedFirmwareGraph').addDefaultList(fake, tmpFile, { ta: TA });
    Object.assign(s, fake.readState(tmpFile));
  }
  const list = s.nodes.find((n) => n.props.uuid === LIST && !n.labels.includes('NostrEventTag'));
  const tag = list && s.rels.filter((r) => r.type === 'HAS_TAG' && r.from === list.eid).map((r) => s.nodes.find((n) => n.eid === r.to)).find((n) => n && n.props.type === 'json');
  if (!tag) throw new Error(`delete-set's seed must hold the installed-firmware list ${LIST}`);
  const json = JSON.parse(tag.props.value);
  const first = nodeOf(s, p.set.first).props.uuid;
  if (!json.graph.nodes.some((n) => n.uuid === first)) json.graph.nodes.push({ slug: first, uuid: first, name: first });
  tag.props.value = JSON.stringify(json);
};
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    const { file, p, before } = await G.fresh('delete-set-main', { mutate: orphan });
    const a = G.runOn(file, [
      ...GOES.map(([id, more]) => del(id, { set: p.set[id], ...more })),
      del('ferries', { set: p.set.ferries }, 'admin'),
      del('again', { set: p.set.flower }),
      del('again-dry', { set: p.set.flower, dryRun: true }),
      { id: 'history', method: 'GET', url: `/api/tapestry/graph/history?node=${p.set.flower}&limit=50`, caller: 'owner' },
      { id: 'history-parent', method: 'GET', url: `/api/tapestry/graph/history?node=${p.made.garden.nodes.superset}&limit=200`, caller: 'owner' },
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], { spy: true, cli: [{ id: 'cli', argv: ['graph', 'delete-set', '--set', p.set.trunks] }] });
    return { a, p, before, after: G.readState(file) };
  })();
  return MAIN;
}
async function answer(id) {
  needDecl();
  const x = (await main()).a.req(id);
  assert(x.status === 200, `${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body.data;
}
async function ok(id) {
  const d = await answer(id);
  assert(d.outcome === 'deleted', `${id} must be deleted; got ${show(d).slice(0, 700)}`);
  return d;
}

// ── DRY ──
let DRY = null;
function dry() {
  if (DRY) return DRY;
  DRY = (async () => {
    const { file, p, before } = await G.fresh('delete-set-dry', { mutate: (s, q) => { orphan(s, q); listFirst(s, q); } });
    const a = G.runOn(file, [
      ...PREVIEWS.map(([id, more]) => del(id, { set: p.set[id], dryRun: true, ...more })),
      ...['apple', 'kitchen', 'stone', 'pea', 'map', 'dream', 'king'].map((id) => del(id, { set: p.set[id], dryRun: true, withLinks: true })),
      del('moss-bare', { set: p.set.moss, dryRun: true }),
      ...REFUSED.map(([id, , , at]) => del(`no-${id}`, { set: at(p), dryRun: true })),
      del('nobody', { set: NOBODY, dryRun: true }),
    ], { spy: true });
    return { a, p, before, after: G.readState(file) };
  })();
  return DRY;
}
async function dryOk(id) {
  needDecl();
  const x = (await dry()).a.req(id);
  assert(x.status === 200, `the dry run ${id} must answer 200; got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}

/** What is refused before anything else: [id, status, code, the key]. */
const REFUSED = Object.freeze([
  ['peers', 409, 'not-own-node', (p) => p.set.peers],
  ['person', 409, 'person-node', (p) => p.set.person],
  ['hollow', 409, 'placeholder-node', (p) => p.set.hollow],
  ['element', 409, 'not-a-set', (p) => p.el.rosemary],
  ['property', 409, 'not-a-set', (p) => p.prop.shade],
  ['card', 409, 'not-a-set', (p) => p.set.card],
  ['superset', 409, 'not-a-set', (p) => p.made.garden.nodes.superset],
  ['bare-superset', 409, 'not-a-set', (p) => p.made.lamp.nodes.superset],
  ['header', 409, 'not-a-set', (p) => p.made.garden.conceptHeader],
  ['properties-set', 409, 'not-a-set', (p) => p.made.garden.nodes.properties],
  ['first', 409, 'firmware-node', (p) => p.set.first],
]);
/** What stands in a set's way: [id, code, kind, the nodes, the way on]. */
const STOPS = Object.freeze([
  ['apple', 'not-empty', 'elements', (p) => p.el.apple, /delete-node|move-element|remove-from-concept/],
  ['kitchen', 'not-empty', 'sets', (p) => [p.set.herb, p.set.long], /delete-set|unlink-set/],
  ['stone', 'not-empty', 'concepts', (p) => [p.made.statue.nodes.superset], /unlink-set|delete-concept/],
  ['pea', 'in-use', 'enumerates', (p) => [p.prop.maker], /unenumerate/],
  ['map', 'in-use', 'listed', (p) => [p.node.mapTapestry], /graph [a-z]+-[a-z-]+|raw [a-z-]+/],
  ['dream', 'in-use', 'field-value', (p) => [p.node.nook], /update-node/],
  ['king', 'claimed', 'letters', (p) => [p.node.kingLetter], /raw delete-node|graph [a-z]+-[a-z-]+/],
  ['moss', 'still-linked', 'links', (p) => [p.made.oak.conceptHeader], /withLinks/],
]);
let REF = null;
function ref() {
  if (REF) return REF;
  REF = (async () => {
    const { file, p, before } = await G.fresh('delete-set-ref', { mutate: listFirst });
    const entry = before.nodes.find((n) => n.labels.includes('GraphChange')).props.tapestryKey;
    const flower = p.set.flower;
    const a = G.runOn(file, [
      del('visitor', { set: flower }, 'visitor'),
      del('stranger', { set: flower }, 'stranger'),
      del('text', null, 'owner', { contentType: 'text/plain', rawBody: JSON.stringify({ set: flower }) }),
      ...REFUSED.map(([id, , , at]) => del(`no-${id}`, { set: at(p), withLinks: true })),
      ...STOPS.map(([id]) => del(`stop-${id}`, { set: p.set[id] })),
      ...STOPS.filter(([, code]) => code !== 'still-linked').map(([id]) => del(`links-${id}`, { set: p.set[id], withLinks: true })),
      del('un-nobody', { set: NOBODY }),
      del('un-weed', { set: p.el.weed }),
      del('un-entry', { set: entry }),
      del('in-missing', {}),
      del('in-pattern', { set: 'flower' }),
      del('in-links', { set: flower, withLinks: 'perhaps' }),
      del('in-unknown', { set: flower, concept: flower }),
    ], { spy: true, cli: [{ id: 'cli-refused', argv: ['graph', 'delete-set', '--set', p.set.kitchen] }] });
    return { a, p, before, after: G.readState(file) };
  })();
  return REF;
}
async function refused(id, status, code) {
  needDecl();
  const x = (await ref()).a.req(id);
  assert(x.status === status && x.body.success === false && (code instanceof RegExp ? code.test(x.body.code) : x.body.code === code), `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body;
}

test('DS0: the seed\'s sets are as its header says: made by create-set and link-set, or by hand where no operation makes one', async () => {
  const p = await G.prepared();
  const s = p.state;
  const under = (key) => s.rels.filter((r) => r.type === 'IS_A_SUPERSET_OF' && r.to === nodeOf(s, key).eid).map((r) => G.keyOfEid(s, r.from)).sort();
  assert(show(under(p.set.flower)) === show([p.made.garden.nodes.superset]) && show(under(p.set.herb)) === show([p.set.kitchen]) && show(under(p.set.long)) === show(sorted([p.made.garden.nodes.superset, p.set.kitchen])), 'flower, herb and long are under what they should be');
  assert(p.el.apple.every((key) => s.rels.some((r) => r.type === 'HAS_ELEMENT' && r.from === nodeOf(s, p.set.apple).eid && r.to === nodeOf(s, key).eid)), 'apple holds its six elements');
  assert(show(under(p.made.garden.nodes.superset)) === show(sorted([p.made.toy.nodes.superset, p.k.supersets.word])), 'garden is under toy, and under word');
});

// ── AC9: a set goes ──
test('DS1: an empty set with one parent goes with its tags, its link to its parent and its memberships; nothing else changes', async () => {
  const d = await ok('flower');
  const { p, before } = await main();
  const key = p.set.flower;
  const gone = (type, from) => d.relationships.filter((r) => r.type === type && r.direction === 'in' && r.from === from && r.to === key);
  assert(gone('IS_A_SUPERSET_OF', p.made.garden.nodes.superset).length === 1, `its last parent link went with it (Decision 12); got ${show(d.relationships)}`);
  assert(gone('HAS_ELEMENT', p.k.supersets.set).length === 1, 'and its membership in set');
  const want = without(before, [key]);
  assert(d.nodes.length === 1 && d.nodes[0].tapestryKey === key && d.nodes[0].name === 'flower bed' && d.nodes[0].own === true && d.nodes[0].hasLetter === false && d.nodes[0].address === nodeOf(before, key).props.uuid && d.nodes[0].author === TA && typeof d.nodes[0].role === 'string', `nodes is the set alone, with its role, the five facts and hasLetter; got ${show(d.nodes)}`);
  assert(d.counts.nodes === 1 && d.counts.tags === want.tags.length && d.counts.relationships === want.goneRels.length && want.tags.length > 4, `counts: 1 node, ${want.tags.length} tags, ${want.goneRels.length} relationships; got ${show(d.counts)}`);
  assert(names(d.set, key) && show(d.reasons) === '[]' && show(d.letters) === '[]' && show(d.caches) === '[]' && d.deletion === null && d.note, `set names it; no reasons, letters, caches or earlier deletion; got ${show(d).slice(0, 400)}`);
});

test('DS2: its entry is one node-deleted change, the set as it was, found in history by the set and by its parent', async () => {
  const d = await ok('flower');
  const { a, p, before } = await main();
  const changes = deletedIn(d);
  const was = nodeOf(before, p.set.flower);
  assert(d.change.operation === 'graph delete-set' && d.change.by.pubkey === OWNER && changes.length === 1 && changes[0].change === 'node-deleted' && changes[0].node === p.set.flower, `one node-deleted change (Decision 10); got ${show(changes).slice(0, 300)}`);
  assert(show(changes[0].was.labels) === show(sorted(was.labels)) && show(changes[0].was.properties) === show(G.sortKeys(was.props)) && changes[0].was.tags.length === G.ownTagsOf(before, [p.set.flower]).length, `the set as it was; got ${show(changes[0].was).slice(0, 300)}`);
  assert(changes[0].nodes.includes(p.made.garden.nodes.superset) && a.req('history').body.data.entries[0].id === d.change.id && a.req('history-parent').body.data.entries.some((e) => e.id === d.change.id), 'history finds it by the set and by its parent');
});

test('DS3: everything MAIN deletes takes nothing else with it, and the graph before can be rebuilt from its entries alone', async () => {
  for (const [id] of GOES) await ok(id);
  const { a, p, before, after } = await main();
  assert(a.req('ferries').body.data.outcome === 'deleted' && a.cmd('cli').code === 0, `ferries and trunks went too; got ${show([a.req('ferries').body, a.cmd('cli').stdout]).slice(0, 400)}`);
  const keys = [...GOES.map(([id]) => p.set[id]), p.set.ferries, p.set.trunks];
  const why = diff(without(before, keys), after);
  assert(why === null, `only the sets, their tags and their relationships went; ${why}`);
  const entries = G.entriesSince(before, after);
  assert(entries.length === keys.length && entries.every((e) => e.changes.length === 1), `one entry of one change each, none for the repeats; got ${entries.length}`);
  const back = diff(G.rebuilt(after, entries.flatMap((e) => e.changes)), before);
  assert(back === null, `rebuilt from the entries alone, the graph is as it was (AC7); ${back}`);
});

test('DS4: a set in another set, one under two parents, one that is another concept\'s element too, the owner\'s own and one under no parent all go, with no switch; their parents stay', async () => {
  const { p, after } = await main();
  const herb = await ok('herb');
  assert(herb.relationships.some((r) => r.type === 'IS_A_SUPERSET_OF' && r.from === p.set.kitchen), 'herb\'s link to the set it was in went');
  const long = await ok('long');
  assert(show(sorted(long.relationships.filter((r) => r.type === 'IS_A_SUPERSET_OF').map((r) => r.from))) === show(sorted([p.made.garden.nodes.superset, p.set.kitchen])), 'long\'s two parent links went');
  const rose = await ok('rose');
  assert(rose.relationships.some((r) => r.type === 'HAS_ELEMENT' && r.from === p.made.interest.nodes.superset), 'rose\'s membership in interest went');
  assert((await ok('owners')).nodes[0].author === OWNER && (await ok('sloops')).relationships.every((r) => r.type !== 'IS_A_SUPERSET_OF'), 'the owner\'s own set and the orphan went');
  assert((await ok('kitchen')).outcome === 'deleted', 'and kitchen, once the two sets in it had gone');
  assert(nodeOf(after, p.made.garden.nodes.superset) && nodeOf(after, p.made.interest.nodes.superset), 'the superset and interest stay');
});

test('DS5: its letter and its cached JSON stay, and the answer names both', async () => {
  const d = await ok('old');
  const { p, before } = await main();
  assert(d.nodes[0].hasLetter === true && names(d.letters, nodeOf(before, p.set.old).props.uuid) && /import/i.test(show([d.note, d.letters])), `letters names it, and says an import makes it again; got ${show([d.letters, d.note])}`);
  assert(names(d.caches, p.set.old) && /cache rebuild/.test(show([d.note, d.caches])), `caches names it, and cache rebuild; got ${show([d.caches, d.note])}`);
});

test('DS6: a plain link stops it until withLinks, and then goes with it', async () => {
  const body = await refused('stop-moss', 409, 'still-linked');
  assert(/withLinks/.test(err(body)), `names withLinks; got ${show(body)}`);
  const d = await ok('moss');
  const { p, after } = await main();
  assert(d.relationships.some((r) => r.type === 'CITES' && r.from === p.made.oak.conceptHeader) && nodeOf(after, p.made.oak.conceptHeader), 'oak\'s link to it went, and oak stays');
});

// ── the repeat ──
test('DS7: the same call again, dry run or not, is already-gone, naming the entry; a deleted element\'s key, one never used and a change entry\'s are no set', async () => {
  const first = await ok('flower');
  for (const id of ['again', 'again-dry']) {
    const d = await answer(id);
    assert(d.outcome === 'already-gone' && d.change === null && d.deletion && d.deletion.id === first.change.id && d.deletion.operation === 'graph delete-set' && d.deletion.by.pubkey === OWNER, `${id}: already-gone, naming the first delete; got ${show(d).slice(0, 400)}`);
  }
  for (const id of ['un-nobody', 'un-weed', 'un-entry']) {
    const body = await refused(id, 404, /^unknown-(set|node)$/);
    assert(body.input === 'set', `${id} names the input; got ${show(body)}`);
  }
  const x = (await dry()).a.req('nobody');
  assert(x.status === 404 && /^unknown-(set|node)$/.test(x.body.code), `a dry run refuses one too; got ${x.status} ${show(x.body).slice(0, 200)}`);
});

// ── what it refuses ──
test('DS8: another author\'s set, a person node and a placeholder are refused by the codes delete-concept uses', async () => {
  for (const [id, , code] of REFUSED.filter(([, , c]) => /^(not-own|person|placeholder)/.test(c))) {
    const body = await refused(`no-${id}`, 409, code);
    assert(body.input === 'set', `${id}: names the input set; got ${show(body)}`);
  }
  assert(err(await refused('no-peers', 409, 'not-own-node')).includes(OTHER), 'naming the author');
});

test('DS9: a node that isn\'t a set is refused not-a-set: an element, a property, a node with no address, and a superset, a header and a properties set, labelled Set or not, naming graph delete-concept', async () => {
  for (const id of ['element', 'property', 'card', 'bare-superset']) await refused(`no-${id}`, 409, 'not-a-set');
  for (const id of ['superset', 'bare-superset', 'header', 'properties-set']) assert(/delete-concept/.test(err(await refused(`no-${id}`, 409, 'not-a-set'))), `${id}: names graph delete-concept (Decision 12)`);
});

test('DS10: one of firmware\'s sets is refused firmware-node, the set of marked fields among them, naming the installed-firmware list', async () => {
  const body = await refused('no-first', 409, 'firmware-node');
  assert(String(body.error).includes(`the installed-firmware list (${LIST}) names`), `names the list it is read from (story graph-operations-first-slice #110); got ${show(body.error)}`);
});

test('DS11: a dry run stops at each of those too', async () => {
  needDecl();
  for (const [id, status, code] of REFUSED) {
    const x = (await dry()).a.req(`no-${id}`);
    assert(x.status === status && x.body.code === code, `a dry run of ${id} is refused ${code}; got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
});

for (const [n, [id, code, kind, nodesOf, way]] of STOPS.filter(([x]) => x !== 'moss').entries()) {
  test(`DS${12 + n}: ${{ apple: 'elements in it', kitchen: 'sets in it', stone: 'a concept under it', pea: 'a field whose allowed values run from it', map: 'a graph element that lists it', dream: 'a field elsewhere whose value names it', king: 'another author\'s letter that points at it' }[id]} stops it (${code}), naming how many, the first five and the way on; withLinks doesn't clear it`, async () => {
    const body = await refused(`stop-${id}`, 409, code);
    const { p, before } = await ref();
    assertNames(err(body), nodesOf(p).map((key) => nodeOf(before, key)), id);
    assert(way.test(err(body)) && /dry ?run/i.test(err(body)), `${id}: names the way on, ${way}, and the dry run; got ${show(err(body))}`);
    await refused(`links-${id}`, 409, code);
    const d = await dryOk(id);
    const r = listOf(d.reasons).find((x) => x.kind === kind);
    const want = sorted(nodesOf(p));
    assert(d.outcome === 'blocked' && d.change === null && r && r.code === code && r.count === want.length && show(r.nodes.map((x) => x.tapestryKey)) === show(want) && r.clearedByWithLinks === false, `${id}: a dry run's reason ${kind}, with its nodes; got ${show(d.reasons).slice(0, 500)}`);
  });
}

test('DS19: a visitor gets 401, a stranger 403, a text/plain body 415; inputs are checked; the command\'s refusal is the route\'s', async () => {
  needDecl();
  const { a } = await ref();
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403 && a.req('text').status === 415, `401, 403 and 415; got ${show(['visitor', 'stranger', 'text'].map((id) => a.req(id).status))}`);
  for (const [id, code] of [['in-missing', 'missing-input'], ['in-pattern', 'invalid-input'], ['in-links', 'invalid-input'], ['in-unknown', 'unknown-input']]) await refused(id, 400, code);
  const c = a.cmd('cli-refused');
  const body = JSON.parse(c.stdout);
  assert(c.code === 1 && body.code === a.req('stop-kitchen').body.code && body.error === a.req('stop-kitchen').body.error, `the command's refusal is the route's; got ${c.code} ${show(body)}`);
});

test('DS20: the refusal run changed nothing, recorded nothing and signed nothing', async () => {
  await refused('stop-apple', 409, 'not-empty');
  const { a, before, after } = await ref();
  assert(show(after.nodes) === show(before.nodes) && show(after.rels) === show(before.rels), 'the graph is as it was, its change entries among it');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `the spy saw ${show(a.spy)}`);
});

// ── the preview ──
test('DS21: a dry run answers would-delete with exactly what the same call then takes, takes no lock, and changes and records nothing', async () => {
  const canon = (x) => show(Array.isArray(x) ? x.map((y) => show(y)).sort() : x);
  for (const [id] of PREVIEWS) {
    const d = await dryOk(id);
    const real = await ok(id);
    assert(d.outcome === 'would-delete' && d.change === null && show(d.reasons) === '[]', `${id}: would-delete; got ${show({ o: d.outcome, r: d.reasons }).slice(0, 400)}`);
    for (const f of ['set', 'nodes', 'relationships', 'counts', 'letters', 'caches']) assert(canon(d[f]) === canon(real[f]), `${id}: its ${f} is what the call then answered; got ${show(d[f]).slice(0, 300)} and ${show(real[f]).slice(0, 300)}`);
  }
  const bare = await dryOk('moss-bare');
  assert(bare.outcome === 'blocked' && bare.reasons.length === 1 && bare.reasons[0].kind === 'links' && bare.reasons[0].clearedByWithLinks === true, `moss without withLinks is blocked by its link alone; got ${show(bare.reasons)}`);
  const { a, before, after } = await dry();
  const statements = G.transactions(after.log).flatMap((t) => t.statements);
  assert(statements.length > 50 && statements.every((x) => x.kind === 'read'), `every statement it ran reads, and it ran many; got ${show(statements.filter((x) => x.kind !== 'read').slice(0, 2))} of ${statements.length}`);
  assert(show(after.nodes) === show(before.nodes) && show(after.rels) === show(before.rels) && a.spy.length === 0, 'the graph is as it was, and nothing was signed');
});

test('DS28: a blocked dry run lists every reason at once, and withLinks clears the plain link alone', async () => {
  needDecl();
  const { file, p } = await G.fresh('delete-set-all', { mutate: (s, q, b) => {
    const apple = b.byKey(q.set.apple);
    b.link(apple, 'IS_A_SUPERSET_OF', b.byKey(q.set.rose));
    b.link(b.byKey(q.made.stool.conceptHeader), 'INHERITS_FROM', apple);
    b.link(b.tagsOf(b.byKey(q.node.kingLetter)).find((t) => t.props.type === 'a'), 'REFERENCES', apple);
    b.link(b.byKey(q.made.oak.conceptHeader), 'CITES', apple);
  } });
  const a = G.runOn(file, [del('all', { set: p.set.apple, dryRun: true }), del('all-links', { set: p.set.apple, dryRun: true, withLinks: true }), del('real', { set: p.set.apple, withLinks: true })]);
  const kinds = (id) => listOf(a.req(id).body.data.reasons).map((r) => r.kind);
  assert(a.req('all').status === 200 && a.req('all').body.data.outcome === 'blocked' && show(sorted(kinds('all'))) === show(['elements', 'letters', 'links', 'sets', 'shared-definition']), `every reason at once; got ${a.req('all').status} ${show(a.req('all').body).slice(0, 500)}`);
  assert(show(sorted(kinds('all-links'))) === show(['elements', 'letters', 'sets', 'shared-definition']), `withLinks clears the link alone; got ${show(kinds('all-links'))}`);
  assert(a.req('real').status === 409 && a.req('real').body.code === 'not-empty', `and the call is refused with the first; got ${a.req('real').status} ${show(a.req('real').body).slice(0, 200)}`);
});

test('DS29: JSON held in the store is kept whole in the entry and stays in the store; a tag another node has too stays', async () => {
  needDecl();
  const { file, dir, p, before } = await G.fresh('delete-set-stored', { mutate: (s, q, b) => {
    const rose = b.byKey(q.set.rose);
    b.tagsOf(rose).find((t) => t.props.type === 'json').props.value = `lmdb:${q.set.rose}`;
    const shared = b.add(['NostrEventTag', 'TapestryNode'], { uuid: 'rose note', type: 'note', value: 'shared', tapestryKey: b.key() });
    b.link(rose, 'HAS_TAG', shared);
    b.link(b.byKey(q.made.toy.conceptHeader), 'HAS_TAG', shared);
  } });
  const data = { word: { slug: 'the-set-of-rose-bed' }, set: { slug: 'rose-bed', name: 'rose bed' } };
  G.storeEntries(dir, [[p.set.rose, data]]);
  const x = G.runOn(file, [del('rose', { set: p.set.rose })]).req('rose');
  assert(x.status === 200 && x.body.data.outcome === 'deleted', `rose goes; got ${x.status} ${show(x.body).slice(0, 300)}`);
  const after = G.readState(file);
  const tag = deletedIn(x.body.data)[0].was.tags.find((t) => t.properties.type === 'json');
  assert(tag && show(tag.stored) === show(data) && show(G.storedData(dir, p.set.rose)) === show(data), `the entry and the store both hold it; got ${show(tag)}`);
  assert(after.nodes.some((n) => n.props.uuid === 'rose note') && diff(G.rebuilt(after, deletedIn(x.body.data)), before) === null, 'the shared tag stays, and the entry rebuilds the rest');
});

// ── Decision 12: the locks, and the races ──
test('DS22: before it deletes it locks each concept header whose class thread reaches the set, in tapestryKey order and word\'s aside, then the set', async () => {
  needDecl();
  const { file, p } = await G.fresh('delete-set-locks', { mutate: orphan });
  const key = p.set.flower;
  const a = G.runOn(file, [del('flower', { set: key }), del('orphan', { set: p.set.sloops })]);
  assert(a.req('flower').status === 200 && a.req('orphan').status === 200, `the path under test ran; got ${show([a.req('flower').body, a.req('orphan').body]).slice(0, 500)}`);
  const [one, two] = G.transactions(G.readState(file).log);
  const locksOf = (t) => {
    const at = t.statements.findIndex((x) => /\bDELETE\b/.test(x.query));
    assert(at > 0, 'it deletes');
    const writes = t.statements.slice(0, at).filter((x) => x.kind === 'write');
    assert(writes.every((x) => Array.isArray(x.keys)), `before that it writes only locks; got ${show(writes)}`);
    return writes.filter((x) => x.lock === 'set').flatMap((x) => x.keys);
  };
  const want = [...sorted([p.made.garden.conceptHeader, p.made.toy.conceptHeader]), key];
  assert(show(locksOf(one)) === show(want), `garden's and toy's headers in tapestryKey order, not word's, then the set (Decision 12); got ${show(locksOf(one))}, wanted ${show(want)}`);
  assert(show(locksOf(two)) === show([p.set.sloops]), `a set no concept reaches locks itself alone; got ${show(locksOf(two))}`);
});

test('DS23: an element made in it by a write that took its lock first stops the delete, and a delete that waited for another answers already-gone', async () => {
  needDecl();
  const p = await G.prepared();
  const key = p.set.flower;
  const late = '00000000-0000-4000-8000-0000000018a1';
  for (const match of [p.made.garden.conceptHeader, key]) {
    const { file } = await G.fresh('delete-set-late', { failures: { meanwhile: [{ match, query: 'SET', add: [{ labels: ['ListItem'], props: { tapestryKey: late, uuid: `39999:${TA}:late`, name: 'Late', pubkey: TA, created_at: 1763000000 } }], rels: [{ from: key, type: 'HAS_ELEMENT', to: late }] }] } });
    const x = G.runOn(file, [del('late', { set: key })]).req('late');
    const after = G.readState(file);
    assert(after.log.some((e) => e.call === 'meanwhile'), 'the other write committed while this one waited');
    assert(x.status === 409 && x.body.code === 'not-empty' && nodeOf(after, key) && nodeOf(after, late), `read after the lock, so it stops the delete; got ${x.status} ${show(x.body).slice(0, 300)}`);
  }
  const other = '00000000-0000-4000-8000-0000000018e1';
  const n = nodeOf(p.state, key);
  const was = { labels: sorted(n.labels), properties: G.sortKeys(n.props), concepts: [], relationships: [], tags: [] };
  const { file } = await G.fresh('delete-set-vanish', { failures: { meanwhile: [{ match: key, gone: [key], add: [{ labels: ['GraphChange'], props: { tapestryKey: other, at: '2026-12-02T10:00:00.000Z', byRole: 'admin', byPubkey: ADMIN, operation: 'graph delete-set', keys: [key], changes: JSON.stringify([{ change: 'node-deleted', node: key, nodes: [], was }]) } }] }] } });
  const x = G.runOn(file, [del('gone', { set: key })]).req('gone');
  assert(G.readState(file).log.some((e) => e.call === 'meanwhile') && x.status === 200 && x.body.data.outcome === 'already-gone' && x.body.data.deletion.id === other && x.body.data.change === null, `already-gone, naming the other's entry; got ${x.status} ${show(x.body).slice(0, 300)}`);
});

test('DS24: a relationship added or removed between the read and the delete rolls all of it back, and it says to try again', async () => {
  needDecl();
  const p = await G.prepared();
  const key = p.set.flower;
  const garden = p.made.garden.nodes.superset;
  for (const [what, change] of [['a set linked under it', { rels: [{ from: key, type: 'IS_A_SUPERSET_OF', to: p.set.rose }] }], ['its parent link taken out', { cut: [{ from: garden, type: 'IS_A_SUPERSET_OF', to: key }] }]]) {
    const { file, before } = await G.fresh('delete-set-race', { failures: { meanwhile: [{ match: '', query: 'DELETE', ...change }] } });
    const x = G.runOn(file, [del('race', { set: key })]).req('race');
    const after = G.readState(file);
    assert(after.log.some((e) => e.call === 'meanwhile'), `${what}: it committed just before the delete`);
    assert(x.status === 500 && /try again/i.test(err(x.body)), `${what}: it fails and says to try again (Decision 4); got ${x.status} ${show(x.body).slice(0, 300)}`);
    assert(show(after.nodes) === show(before.nodes) && G.transactions(after.log).every((t) => t.outcome === 'rollback'), `${what}: rolled back, no node gone, nothing recorded`);
  }
});

// ── the bound, the keyless instance, the callers and the list ──
test('DS25: more than 10,000 relationships is refused too-many-relationships; with no assistant key, or no concept-header concept, not-installed', async () => {
  needDecl();
  const { file, p, before } = await G.fresh('delete-set-crowded', { mutate: (s, q) => { for (let i = 0; i < 10001; i += 1) s.rels.push({ eid: s.nextEid++, type: 'CITES', from: nodeOf(s, q.made.oak.conceptHeader).eid, to: nodeOf(s, q.set.flower).eid, props: {} }); } });
  const a = G.runOn(file, [del('crowd', { set: p.set.flower, withLinks: true }), del('crowd-dry', { set: p.set.flower, dryRun: true })]);
  for (const id of ['crowd', 'crowd-dry']) assert(a.req(id).status === 409 && a.req(id).body.code === 'too-many-relationships' && /10,?000/.test(err(a.req(id).body)), `${id}: refused, naming the bound; got ${a.req(id).status} ${show(a.req(id).body).slice(0, 300)}`);
  assert(G.readState(file).rels.length === before.rels.length, 'and nothing is gone');
  const bare = await G.fresh('delete-set-keyless');
  const env = S.childEnv(bare.dir);
  delete env.TA_PUBKEY;
  const x = G.runOn(bare.file, [del('ni', { set: p.set.flower })], { env }).req('ni');
  assert(x.status === 409 && x.body.code === 'not-installed' && nodeOf(G.readState(bare.file), p.set.flower), `with no assistant key, 409 not-installed; got ${x.status} ${show(x.body)}`);
  assert(S.installAdviceIn(x.body.error).length === 0, `with no assistant key: it sends the caller to no install (story 97 AC4); got ${show(x.body.error)}`);
  assert(String(x.body.error) === `This instance has no assistant key, so it can't tell its own nodes from another author's, or firmware's own. ${S.MAKES_KEY} Nothing changed.`, `with no assistant key: the whole sentence, character for character (story 97 AC2); got ${show(x.body.error)}`);
  const seed = await G.seedConcepts({ without: ['concept-header'] });
  const none = path.join(tmp('delete-set-bare-'), 'graph.json');
  G.writeState(none, seed.state);
  const y = G.runOn(none, [del('bare', { set: seed.keys.rover })]).req('bare');
  assert(y.status === 409 && y.body.code === 'not-installed', `with no concept-header concept, 409 not-installed (Decision 12: the same steps); got ${y.status} ${show(y.body)}`);
});

test('DS26: nothing is signed; an admin\'s delete is the admin\'s; the command deletes a set, as the command\'s', async () => {
  await ok('flower');
  const { a, p, after } = await main();
  assert(Array.isArray(a.spy) && a.spy.length === 0, `the spy saw ${show(a.spy)}`);
  const ad = a.req('ferries').body.data;
  assert(ad.outcome === 'deleted' && ad.change.by.role === 'admin' && ad.change.by.pubkey === ADMIN, `the admin's; got ${show(ad.change && ad.change.by)}`);
  const c = a.cmd('cli');
  assert(c.code === 0 && JSON.parse(c.stdout).data.outcome === 'deleted' && show(JSON.parse(c.stdout).data.change.by) === show({ role: 'local', pubkey: null }) && !nodeOf(after, p.set.trunks), `the command's; got ${c.code} ${c.stdout.slice(0, 300)} ${c.stderr.slice(0, 200)}`);
});

test('DS27: it is listed with no guard, repeatKey [set], its three inputs and every refusal, has its /docs entry, and the catalog\'s row names it', async () => {
  needDecl();
  const { a } = await main();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'delete-set');
  assert(e, `graph delete-set is listed; problems: ${show((a.req('list').body.data || {}).problems)}`);
  assert(e.kind === 'write' && e.access === 'owner-and-admins' && show(e.guards) === '[]' && show(e.repeatKey) === show(['set']), `a write for the owner and admins, no guard, repeatKey [set]; got ${show({ kind: e.kind, access: e.access, guards: e.guards, repeatKey: e.repeatKey })}`);
  // Every write through the path takes ruling too (ADR graph-operations-first-slice/0100 Decision 2).
  // firmware-safety-switch #2 (ADR firmware-safety-switch/0002 § 3) adds acceptBreaking, an optional boolean, which
  // test/operations/graph/firmware-safety-locks.test.js L10b holds; this story's own inputs are compared without it.
  assert(show(sorted(Object.keys(PG.ownInputs(e.inputs)).filter((x) => x !== 'acceptBreaking'))) === show(['dryRun', 'set', 'withLinks']) && e.inputs.set.required === true && e.inputs.withLinks.schema.type === 'boolean' && e.inputs.dryRun.schema.type === 'boolean', `its inputs: set, withLinks and dryRun; got ${show(e.inputs)}`);
  const status = Object.fromEntries((e.refusals || []).map((x) => [x.code, x.status]));
  for (const code of ['not-installed', 'person-node', 'placeholder-node', 'not-own-node', 'not-a-set', 'firmware-node', 'too-many-relationships', 'not-empty', 'in-use', 'claimed', 'still-linked']) assert(status[code] === 409, `its refusals include ${code} (409); got ${show(status)}`);
  assert(status['unknown-set'] === 404 || status['unknown-node'] === 404, `and one for a set that names no node (404); got ${show(status)}`);
  const result = ((e.result || {}).schema || {}).properties || {};
  for (const f of ['outcome', 'set', 'nodes', 'relationships', 'counts', 'reasons', 'letters', 'caches', 'deletion', 'note', 'change']) assert(f in result, `its result schema declares ${f}; got ${show(Object.keys(result))}`);
  assert(!('missing' in result) && !('doubled' in result) && show(sorted(result.outcome.enum || [])) === show(['already-gone', 'blocked', 'deleted', 'would-delete']), `no missing or doubled (Decision 11), and its four outcomes; got ${show(Object.keys(result))}`);
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('delete-set-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && show(JSON.parse(line)) === show(['post']), `/docs has POST ${ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `delete-set` |')) || '';
  for (const word of ['`set`', '`withLinks', '`dryRun', '`not-empty`', '`in-use`', '`claimed`', '`still-linked`', '`not-a-set`', '`firmware-node`', '`too-many-relationships`', '`already-gone`', '0017']) assert(row.includes(word), `delete-set's §2 row names ${word}; got ${show(row)}`);
});

test('DS31: a superset that only a Set label names, wired to its header, is not-a-set, switch or no switch', async () => {
  needDecl();
  const { file, p } = await G.fresh('delete-set-superset-as-set', {
    mutate: (s, q, b) => {
      const x = b.byKey(q.made.lamp.nodes.superset);
      x.labels = x.labels.filter((l) => l !== 'Superset').concat('Set');
      s.rels = s.rels.filter((r) => !(r.type === 'HAS_ELEMENT' && r.to === x.eid && r.from === b.byKey(q.k.supersets.superset).eid));
    },
  });
  const key = p.made.lamp.nodes.superset;
  const a = G.runOn(file, [del('real', { set: key, withLinks: true }), del('dry', { set: key, dryRun: true })]);
  for (const id of ['real', 'dry']) {
    const x = a.req(id);
    assert(x.status === 409 && x.body.code === 'not-a-set' && /delete-concept/.test(x.body.error), `${id}: not-a-set, naming graph delete-concept (Decision 12); got ${x.status} ${show(x.body).slice(0, 400)}`);
  }
  assert(nodeOf(G.readState(file), key), 'and it stays');
});

test('DS32: an undated set of the owner\'s own with a name, or with tags, is live and can be deleted when nothing else stops it', async () => {
  needDecl();
  let namedKey = null;
  let taggedKey = null;
  const { file } = await G.fresh('delete-set-undated-live', {
    mutate: (s, q, b) => {
      const gardenSup = b.byKey(q.made.garden.nodes.superset);
      const setSup = b.byKey(q.k.supersets.set);
      const named = b.add(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], {
        uuid: `39999:${OWNER}:undated-named-bed`,
        kind: 39999,
        pubkey: OWNER,
        name: 'undated named bed',
        tapestryKey: b.key(),
      });
      b.link(gardenSup, 'IS_A_SUPERSET_OF', named);
      b.link(setSup, 'HAS_ELEMENT', named);
      namedKey = named.props.tapestryKey;

      const tagged = b.add(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], {
        uuid: `39999:${OWNER}:undated-tagged-bed`,
        kind: 39999,
        pubkey: OWNER,
        tapestryKey: b.key(),
      });
      b.tag(tagged, ['d', 'undated-tagged-bed'], 0);
      b.tag(tagged, ['z', `39998:${TA}:set`], 1);
      b.link(gardenSup, 'IS_A_SUPERSET_OF', tagged);
      b.link(setSup, 'HAS_ELEMENT', tagged);
      taggedKey = tagged.props.tapestryKey;
    },
  });
  const a = G.runOn(file, [
    del('dry-named', { set: namedKey, dryRun: true }),
    del('real-named', { set: namedKey }),
    del('dry-tagged', { set: taggedKey, dryRun: true }),
    del('real-tagged', { set: taggedKey }),
  ]);
  for (const [dryId, realId, key] of [['dry-named', 'real-named', namedKey], ['dry-tagged', 'real-tagged', taggedKey]]) {
    const dDry = a.req(dryId);
    assert(dDry.status === 200 && dDry.body.data.outcome === 'would-delete', `${dryId}: would-delete; got ${dDry.status} ${show(dDry.body).slice(0, 400)}`);
    const dReal = a.req(realId);
    assert(dReal.status === 200 && dReal.body.data.outcome === 'deleted', `${realId}: deleted; got ${dReal.status} ${show(dReal.body).slice(0, 400)}`);
    assert(!nodeOf(G.readState(file), key), `${realId}: set is gone`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
