'use strict';
/**
 * graph link-set — its own suite (ADR graph-operations-foundation/0001 Decision 12), run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/28-link-set-and-unlink-set.md (AC1–AC3, AC6, AC8)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0028-link-set-and-unlink-set.md (Decisions 1, 3,
 *          5, 6, 10)
 *
 * Stack-free: the real catalog, over test/helpers/classThreadSeed.js's linkSetGraph() (its header draws it), through
 * test/helpers/operationsHarness.js with the spy on everything that signs or reads a key. One harness run sends the
 * requests below in turn, then the commands; each test reads their answers and the graph the run committed. Each
 * test's sets are its own, so one answer can't change another test's starting point.
 *
 *   LS1  the owner links a set under a second parent: one link, linked, its change entry; it keeps its first parent,
 *        and every concept above the parent now reaches the set, the sets below it and their elements
 *   LS2  a class link: a concept's superset goes under another concept's set, or its superset, and the one concept's
 *        elements become the other's
 *   LS3  graph history finds the entry by the parent and by the set
 *   LS4  the same call again changes nothing, records nothing, and answers already-linked with change: null; so does a
 *        repeat of a link a reinstall would prune (a repeat never refuses)
 *   LS5  a set or parent that names no node, or names a change entry, is refused unknown-node, naming which; one that
 *        isn't a tapestryKey is refused invalid-input; nothing changes
 *   LS6  a set that is neither a set nor a superset is refused not-a-set: an element and a NostrUser; nothing changes.
 *        A concept header stands for its superset (story #140, ADR graph-operations-first-slice/0140 Decision 2)
 *   LS7  a parent that is neither a superset nor a set is refused not-a-parent: an element; nothing changes. A concept
 *        header stands for its superset, and the change entry names the superset (story #140)
 *   LS8  a set under itself is linked, its loop naming the set alone (story graph-operations-first-slice #102, ADR
 *        graph-operations-first-slice/0102 Decision 3); each of LS8 to LS10 runs on a copy of the seed of its own, since
 *        the link now stays
 *   LS9  a set under a set already below it, one link down or two, is linked, its loop naming the chain from the set
 *        down to the parent, in order
 *   LS10 across two concepts too: a superset under a set of a concept below it is linked, its loop the whole chain, and
 *        its concepts the one it brings, as ADR 0072 reads them
 *   LS11 the owner's sets go under a firmware concept's set and its superset, beside an older redundancy a reinstall
 *        would prune, which doesn't block them
 *   LS12 firmware-prunes, shape 1: a link from a firmware concept's superset straight to a set already below it through
 *        another set is refused, naming the link and seed-firmware; nothing changes
 *   LS13 firmware-prunes, shape 2: a link that would make an earlier direct link from that superset prunable is refused,
 *        naming the earlier link: the set itself was under the superset, or a set below it was; nothing changes
 *   LS14 under the owner's own concept both shapes are linked; under a firmware concept whose folder has no
 *        manifest.json, shape 1 is refused firmware-prunes since story 110 (the list, not the folder, says what is
 *        firmware's)
 *   LS15 an admin's call is recorded as the admin's
 *   LS16 nothing is signed and no key is read, accepted, refused or repeated (refused: an element as the parent)
 *   LS17 a visitor is refused 401 and a stranger 403, and neither links anything: the command links that pair afterwards
 *   LS18 the command links a set too, recorded as the command's, and its refusal (not-a-parent) matches the route's
 *   LS19 it is listed for an admin with no guard, its repeatKey, inputs and refusals (unreached-parent among them, story
 *        graph-operations-first-slice #101; no cycle, story #102), and has its /docs entry
 *   LS20 a trust-pipeline card set, labelled Set but with no address, is refused not-a-set, named as a node with no
 *        address (ADR 0028 Amendment 3); nothing changes
 *   LS21 a card set as the parent is refused not-a-parent, named the same way; nothing changes
 *   LS22 a set or parent deleted just before the link is made is refused unknown-node; nothing is recorded
 *   LS23 a link another call made just before this one is the repeat, already-linked; nothing is recorded
 *
 *   Story 76 (engineering-team/stories/graph-operations-first-slice/76-link-set-names-the-concepts-a-link-brings-nodes-into.md;
 *   ADR graph-operations-first-slice/0072 Question 4):
 *   LS24 pet dog's superset under pet's superset names pet, by key and name, with a note that every node below the set
 *        is now an instance of pet and must fit its schema, naming graph list-misfits; the answer fits the declared result
 *   LS25 a link inside one concept names none, with no note and loop null: two sets of pet, a set under its own
 *        concept's superset, and LS14's two links inside toy
 *   LS26 already-linked names none, with no note and loop null: LS4's repeats, a repeat of LS24's link, and a repeat
 *        that raced
 *   LS27 a link that brings several concepts names each, by name, a header with no name last with a null name; LS1's
 *        Indoor pets names household and pet; LS2's class links name mammal
 *   LS28 a concept that already reached the set through another path isn't named
 *   LS29 the refused cases answer as before, with no concepts: firmware-prunes, not-a-set
 *   LS30 the description says what a link claims and no longer that it makes one concept a kind of another, and has no
 *        cycle sentence; the result declares concepts, note and loop
 *   LS31 the write walks up from parent and from set to read their concepts, two reads each starting from one end and
 *        pointing only up, and reads nothing below set: no element link, no tag, no schema, no walk down from set; the
 *        transaction runs a fixed number of statements, and the lock on parent is its first (no guard reads before it,
 *        story #102); story #127's two added statements are the properties-set reads, one from each end (its review
 *        round 1, finding 7)
 *   LS34 (story graph-operations-first-slice #140, ADR 0140 Decision 2) a parent named by its header is locked at the
 *        header, then at its superset, before the class threads are walked
 *   LS33 (story graph-operations-first-slice #127, ADR 0127 Decision 4) a Properties Set, a set under property's superset
 *        as the migration leaves one, as `set` or as `parent`: refused properties-set, 409, naming graph add-property and
 *        graph remove-property; nothing is written; the declaration lists the refusal
 *   LS32 a concept's name is its header's tapestryValue, else its name, else null for an empty one; two concepts of one
 *        name are both answered, by key; names sort as conceptsOf sorts them, a capital before a lower-case letter
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const CT = require('../../helpers/classThreadSeed');
const G = require('../../helpers/graphFake');
const PG = require('../../helpers/protectedGraph');
const PSG = require('../../helpers/propertiesSetGraph');

const { ROOT, OWNER, ADMIN, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph link-set');

const ROUTE = '/api/tapestry/graph/link-set';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/link-set.js');
const MISSING = 'src/operations/catalog/graph/link-set.js does not exist yet (ADR graph-operations-first-slice/0028 Decision 1)';
const PROP = CT.PROP;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const F = 'fw:nostr-relay/superset';
const OBF = 'fw:nostr-relay/sets/organization-by-firmware';
const OBM = 'fw:nostr-relay/sets/organization-by-monetization';
const PROFILE = 'fw:nostr-relay/sets/profile-relays';

/**
 * Story graph-operations-first-slice #110 (ADR 0110 Decision 3): which concepts are firmware's is read from the
 * installed-firmware list, not the files. The run's list names the firmware concepts' headers (the seed's fw:<slug>
 * nodes), and it runs with no firmware folder.
 */
function firmwareListOf(g) {
  return { nodes: Object.keys(g.uuids).filter((n) => /^fw:[^/]+$/.test(n)).map((n) => g.uuids[n]).filter(Boolean) };
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const dir = tmp('link-set-');
  const g = CT.linkSetGraph();
  const file = g.file(dir);
  const k = g.keys;
  const nobody = crypto.randomUUID();
  const post = (id, caller, set, parent) => ({ id, method: 'POST', url: ROUTE, caller, body: { set, parent } });
  const history = (id, node) => ({ id, method: 'GET', url: `/api/tapestry/graph/history?node=${node}&limit=200`, caller: 'owner' });
  const r = S.runHarness({
    spy: true,
    firmwareList: firmwareListOf(g),
    scenarios: [{
      graphFake: { stateFile: file },
      requests: [
        post('ls1-link', 'owner', k.Beagles, k['Indoor pets']),
        history('ls3-by-parent', k['Indoor pets']),
        history('ls3-by-set', k.Beagles),
        post('ls2-under-a-set', 'owner', k.Canines, k['Pack animals']),
        post('ls2-under-a-superset', 'owner', k.Felines, k.Mammals),
        post('ls4-again', 'owner', k.Beagles, k['Indoor pets']),
        post('ls4-redundant-again', 'owner', k[PROFILE], k[F]),
        post('ls5-set', 'owner', nobody, k.Pets),
        post('ls5-parent', 'owner', k.Tabbies, nobody),
        post('ls5-entry', 'owner', k.Tabbies, k.G),
        post('ls5-not-a-key', 'owner', 'not-a-key', k.Pets),
        post('ls6-element', 'owner', k.Goldie, k.Pets),
        post('ls6-user', 'owner', k.U, k.Pets),
        post('ls6-header', 'owner', k.feline, k.Mammals),
        post('ls7-element', 'owner', k.Tabbies, k.Goldie),
        post('ls7-header', 'owner', k.Tabbies, k.canine),
        post('ls11-under-a-firmware-set', 'owner', k['Relay notes'], k[OBM]),
        post('ls11-under-a-firmware-superset', 'owner', k['My relationship types'], k['fw:relationship-type/superset']),
        post('ls12-shape-1', 'owner', k['Favourite relays'], k[F]),
        post('ls13-shape-2', 'owner', k['Bookmarked relays'], k[OBF]),
        post('ls13-shape-2-below', 'owner', k['Relay folders'], k[OBF]),
        post('ls14-owner-shape-1', 'owner', k.Jigsaws, k.Toys),
        post('ls14-owner-shape-2', 'owner', k.Blocks, k.Puzzles),
        post('ls14-no-manifest', 'owner', k['Field details'], k['fw:property/superset']),
        post('ls15-admin', 'admin', k.Tabbies, k['Indoor pets']),
        post('ls17-visitor', 'visitor', k.Kittens, k['Outdoor pets']),
        post('ls17-stranger', 'stranger', k.Kittens, k['Outdoor pets']),
        post('ls20-card-set', 'owner', k['Card set'], k.Pets),
        post('ls21-card-set-as-parent', 'owner', k['Lap cats'], k['Card set']),
        post('ls24-pet-dog', 'owner', k['Pet dogs'], k.Pets),
        post('ls24-pet-dog-again', 'owner', k['Pet dogs'], k.Pets),
        post('ls25-two-sets', 'owner', k['Garden pets'], k['Outdoor pets']),
        post('ls25-own-superset', 'owner', k['Pond pets'], k.Pets),
        post('ls27-several', 'owner', k['Pet goats'], k['Farm animals']),
        post('ls28-already-reached', 'owner', k.Parrots, k['Indoor pets']),
        post('ls32-names', 'owner', k['Pet ponies'], k['Ribbon winners']),
        { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
      ],
      cli: [
        { id: 'ls18-cli', argv: ['graph', 'link-set', '--set', k.Kittens, '--parent', k['Outdoor pets']] },
        { id: 'ls18-refused', argv: ['graph', 'link-set', '--set', k.Tabbies, '--parent', k.Goldie] },
      ],
    }],
  }, { dir, env: S.childEnv(dir, { firmwareFolder: 'empty' }) });
  MAIN = { r, a: S.answered(r), g, file, k, nobody };
  return MAIN;
}
/**
 * LS8 to LS10: each link that closes a loop, on a copy of the seed of its own (one harness run each, since one run
 * installs one graph fake), since the link now stays (story graph-operations-first-slice #102).
 */
let LOOPS = null;
function loops() {
  if (LOOPS) return LOOPS;
  const g = CT.linkSetGraph();
  const k = g.keys;
  const cases = [['ls8-self', k.Cars, k.Cars], ['ls9-one-down', k.Cars, k.Sedans], ['ls9-two-down', k.Vehicles, k.Sedans], ['ls10-across', k.Machines, k.Sedans]];
  const files = {};
  const answers = {};
  for (const [id, set, parent] of cases) {
    const dir = tmp(`link-set-${id}-`);
    files[id] = g.file(dir);
    answers[id] = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: files[id] }, requests: [{ id, method: 'POST', url: ROUTE, caller: 'owner', body: { set, parent } }] }] }, { dir }));
  }
  LOOPS = { a: { req: (id) => answers[id].req(id) }, k, files };
  return LOOPS;
}
function looped(id) {
  const x = loops().a.req(id);
  needDecl(`${id} answered ${x.status} ${said(x)}`);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} must answer 200; got ${x.status} ${said(x)}`);
  return { d: x.body.data, state: S.readState(loops().files[id]) };
}
/** loop.sets as names, in order. */
const loopNames = (d) => (d.loop && Array.isArray(d.loop.sets) ? d.loop.sets.map((x) => x.name) : null);
const graph = () => S.readState(main().file);
const before = () => main().g.state;
const name = (key) => main().g.names[key];
const links = (from, to) => CT.relsBetween(graph(), from, to);
const entriesFor = (from, to) => CT.entriesNaming(graph(), from, to);

/** A short account of an answer: Express's "Cannot POST …" for a route that isn't there, or the body. */
function said(x) {
  if (typeof x.body === 'string') { const m = x.body.match(/Cannot \w+ [^<\n]+/); return m ? m[0] : x.body.slice(0, 120); }
  return show(x.body).slice(0, 300);
}
function needDecl(what) {
  if (!fs.existsSync(DECL)) throw new Error(`${MISSING}${what ? `: ${what}` : ''}`);
}
function answer(id) {
  const x = main().a.req(id);
  needDecl(`${id} answered ${x.status} ${said(x)}`);
  return x;
}
function ok(id) {
  const x = answer(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} must answer 200; got ${x.status} ${said(x)}`);
  return x.body.data;
}
function refused(id, status, code) {
  const x = answer(id);
  assert(x.status === status && x.body && x.body.code === code, `${id}: ${status} ${code}; got ${x.status} ${said(x)}`);
  assert(typeof x.body.error === 'string' && x.body.error.trim(), `${id}: the refusal says in words what was wrong; got ${show(x.body)}`);
  return x.body;
}
function command(id) {
  const c = main().a.cmd(id);
  needDecl(`the command exited ${c.code}: ${String(c.stderr || '').trim().split('\n')[0]}`);
  return c;
}
/** A key-order-free comparison. */
const canon = (x) => JSON.stringify(x, (key, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((n) => [n, v[n]])) : v));
const same = (a, b) => canon(a) === canon(b);
/** Whether `text` names the node keyed `key`: by its name, or by its tapestryKey. */
const names = (text, key) => String(text).includes(key) || String(text).includes(name(key));
/** Whether `text` names each node, by name or tapestryKey, in this order. */
function namesInOrder(text, keys) {
  let at = 0;
  for (const key of keys) {
    const found = [key, name(key)].map((s) => String(text).indexOf(s, at)).filter((i) => i >= 0);
    if (!found.length) return false;
    at = Math.min(...found) + 1;
  }
  return true;
}
const linkOf = (d) => d && d.link && Object.keys(d.link).length === 2 ? d.link : null;

test('LS1: the owner links a set under a second parent: one link, linked, its change entry; it keeps its first parent, and every concept above the parent reaches it', () => {
  const { k } = main();
  const d = ok('ls1-link');
  assert(d.outcome === 'linked', `outcome linked; got ${show(d)}`);
  assert(same(linkOf(d), { set: k.Beagles, parent: k['Indoor pets'] }), `it answers the link, { set, parent }; got ${show(d.link)}`);
  const c = d.change;
  assert(c && UUID.test(c.id) && ISO.test(c.at), `it answers its change entry, with an id and an ISO time; got ${show(c)}`);
  assert(same(c.by, { role: 'owner', pubkey: OWNER }) && c.operation === 'graph link-set', `the entry is the owner's, through graph link-set; got ${show(c)}`);
  assert(same(c.changes, [{ change: 'set-linked', type: PROP, from: k['Indoor pets'], to: k.Beagles }]), `the entry says what changed: set-linked, ${PROP}, from the parent to the set; got ${show(c.changes)}`);
  assert(links(k['Indoor pets'], k.Beagles) === 1, 'the graph holds one link from Indoor pets to Beagles');
  assert(links(k.Hounds, k.Beagles) === 1, 'Beagles is still under Hounds, its first parent');
  const kept = S.entriesOf(graph()).filter((e) => e.tapestryKey === c.id);
  assert(kept.length === 1 && kept[0].labels.includes('GraphChange'), `the entry is kept as a GraphChange node; got ${show(kept)}`);
  assert(same([...kept[0].keys].sort(), [k['Indoor pets'], k.Beagles].sort()), `the kept entry's keys are the parent's and the set's; got ${show(kept[0].keys)}`);
  for (const concept of ['pet', 'household']) {
    const reached = CT.elementsOf(graph(), k[concept]);
    assert(!CT.elementsOf(before(), k[concept]).includes(k.Rex), `(the seed: ${concept}'s class thread doesn't reach Rex before the link)`);
    assert(reached.includes(k.Rex) && reached.includes(k.Snoopy), `${concept}, above Indoor pets, now reaches Beagles' element Rex and Snoopy, the element of a set below Beagles; got ${show(reached.map(name))}`);
  }
});

test('LS2: a class link: a concept\'s superset goes under another concept\'s set, or its superset, and the one concept\'s elements become the other\'s', () => {
  const { k } = main();
  const underSet = ok('ls2-under-a-set');
  assert(underSet.outcome === 'linked' && same(linkOf(underSet), { set: k.Canines, parent: k['Pack animals'] }), `Canines, a superset, is linked under Pack animals, a set of Mammals; got ${show(underSet)}`);
  assert(same(underSet.change && underSet.change.changes, [{ change: 'set-linked', type: PROP, from: k['Pack animals'], to: k.Canines }]), `its entry; got ${show(underSet.change)}`);
  const underSuperset = ok('ls2-under-a-superset');
  assert(underSuperset.outcome === 'linked' && links(k.Mammals, k.Felines) === 1, `Felines, a superset, is linked under Mammals, a superset; got ${show(underSuperset)}`);
  const mammals = CT.elementsOf(graph(), k.mammal);
  for (const e of ['Fido', 'Rex', 'Tom', 'Whale']) assert(mammals.includes(k[e]), `${e} is now an element of mammal; mammal reaches ${show(mammals.map(name))}`);
  assert(!CT.elementsOf(before(), k.mammal).includes(k.Fido), '(the seed: Fido wasn\'t a mammal before)');
  assert(CT.elementsOf(graph(), k.canine).includes(k.Fido) && CT.relsBetween(graph(), k.canine, k.Canines, 'IS_THE_CONCEPT_FOR') === 1, 'Canines is still canine\'s superset, and canine\'s elements are still its own');
});

test('LS3: graph history finds the entry by the parent and by the set', () => {
  const d = ok('ls1-link');
  for (const id of ['ls3-by-parent', 'ls3-by-set']) {
    const h = main().a.req(id);
    assert(h.status === 200 && h.body.success, `${id}: history answers; got ${h.status} ${said(h)}`);
    const found = h.body.data.entries.filter((e) => e.id === d.change.id);
    assert(found.length === 1 && found[0].operation === 'graph link-set', `${id}: history finds LS1's entry; got ${show(h.body.data.entries.map((e) => e.operation))}`);
  }
});

test('LS4: the same call again changes nothing, records nothing, and answers already-linked; so does a repeat of a link a reinstall would prune', () => {
  const { k } = main();
  const d = ok('ls4-again');
  assert(d.outcome === 'already-linked' && d.change === null, `already-linked, change null; got ${show(d)}`);
  assert(same(linkOf(d), { set: k.Beagles, parent: k['Indoor pets'] }), `it answers the link; got ${show(d.link)}`);
  assert(links(k['Indoor pets'], k.Beagles) === 1, 'still one link from Indoor pets to Beagles');
  assert(entriesFor(k['Indoor pets'], k.Beagles).length === 1, `one entry for the link, not two; got ${entriesFor(k['Indoor pets'], k.Beagles).length}`);
  const redundant = ok('ls4-redundant-again');
  assert(redundant.outcome === 'already-linked' && redundant.change === null, `the older redundancy from nostr-relay's superset to profile-relays, linked again: already-linked, not firmware-prunes (ADR Decision 1, step 3); got ${show(redundant)}`);
  assert(links(k[F], k[PROFILE]) === 1 && entriesFor(k[F], k[PROFILE]).length === 0, 'it is still there, once, with no entry');
});

test('LS5: a set or parent that names no node, or names a change entry, is refused unknown-node, naming which; one that isn\'t a tapestryKey, invalid-input', () => {
  const { k, nobody } = main();
  for (const [id, input, key] of [['ls5-set', 'set', nobody], ['ls5-parent', 'parent', nobody], ['ls5-entry', 'parent', k.G]]) {
    const b = refused(id, 404, 'unknown-node');
    assert(b.input === input, `${id}: the refusal names the input, ${input}; got ${show(b)}`);
    assert(b.error.includes(key), `${id}: its words name the key that names no node; got ${show(b.error)}`);
  }
  const bad = refused('ls5-not-a-key', 400, 'invalid-input');
  assert(bad.input === 'set', `a set that isn't a tapestryKey: invalid-input naming set; got ${show(bad)}`);
  const g = graph();
  assert(CT.relsBetween(g, k.G, k.Tabbies) === 0, 'nothing was linked under the change entry');
  assert(!S.entriesOf(g).some((e) => (e.keys || []).includes(nobody) || (e.keys || []).includes(k.G)), 'no entry names the missing key or the change entry');
});

test('LS6: a set that is neither a set nor a superset is refused not-a-set: an element and a NostrUser; a concept header stands for its superset (story #140)', () => {
  const { k } = main();
  for (const [id, key] of [['ls6-element', k.Goldie], ['ls6-user', k.U]]) {
    const b = refused(id, 409, 'not-a-set');
    assert(b.input === 'set', `${id}: the refusal names the input, set; got ${show(b)}`);
    assert(b.error.includes(key), `${id}: its words name the key passed; got ${show(b.error)}`);
  }
  // ADR graph-operations-first-slice/0140 Decision 2: ls2-under-a-superset linked Felines, feline's superset, already.
  const h = answer('ls6-header');
  assert(h.status === 200 && h.body.data.outcome === 'already-linked' && h.body.data.link.set === k.Felines && h.body.data.link.parent === k.Mammals, `feline's header is Felines, its superset, which is under Mammals already; got ${h.status} ${show(h.body)}`);
  const g = graph();
  assert(CT.relsBetween(g, k.Pets, k.Goldie) === 0 && CT.relsBetween(g, k.Pets, k.U) === 0 && CT.relsBetween(g, k.Mammals, k.feline) === 0, 'none of them was linked');
  assert(!S.entriesOf(g).some((e) => [k.Goldie, k.U, k.feline].some((x) => (e.keys || []).includes(x))), 'no entry names any of them');
});

test('LS7: a parent that is neither a superset nor a set is refused not-a-parent: an element; a concept header stands for its superset (story #140)', () => {
  const { k } = main();
  for (const [id, key] of [['ls7-element', k.Goldie]]) {
    const b = refused(id, 409, 'not-a-parent');
    assert(b.input === 'parent', `${id}: the refusal names the input, parent; got ${show(b)}`);
    assert(b.error.includes(key), `${id}: its words name the key passed; got ${show(b.error)}`);
  }
  assert(links(k.Goldie, k.Tabbies) === 0, 'Tabbies was not linked under Goldie');
  const h = answer('ls7-header');
  assert(h.status === 200 && h.body.data.outcome === 'linked' && h.body.data.link.set === k.Tabbies && h.body.data.link.parent === k.Canines, `canine's header is Canines, its superset; got ${h.status} ${show(h.body)}`);
  assert(links(k.Canines, k.Tabbies) === 1 && links(k.canine, k.Tabbies) === 0, 'one link, from Canines, and none from the header');
  const e = h.body.data.change;
  assert(e && e.changes[0].from === k.Canines && e.changes[0].to === k.Tabbies, `its change entry names the link's own ends; got ${show(e)}`);
});

test('LS8: a set under itself is linked, its loop naming the set alone', () => {
  const { k } = loops();
  const { d, state } = looped('ls8-self');
  assert(d.outcome === 'linked', `linked; got ${show(d)}`);
  assert(d.loop && d.loop.length === 1 && same(d.loop.sets, [{ tapestryKey: k.Cars, name: 'Cars' }]), `loop { length: 1, sets: [Cars] }; got ${show(d.loop)}`);
  assert(CT.relsBetween(state, k.Cars, k.Cars) === 1 && CT.entriesNaming(state, k.Cars, k.Cars).length === 1, 'the link from Cars to itself, and its entry');
});

test('LS9: a set under a set already below it, one link down or two, is linked, its loop naming the chain from the set down to the parent', () => {
  const { k } = loops();
  for (const [id, chain, from, to] of [['ls9-one-down', ['Cars', 'Sedans'], k.Sedans, k.Cars], ['ls9-two-down', ['Vehicles', 'Cars', 'Sedans'], k.Sedans, k.Vehicles]]) {
    const { d, state } = looped(id);
    assert(d.outcome === 'linked', `${id}: linked; got ${show(d)}`);
    assert(d.loop && d.loop.length === chain.length && same(loopNames(d), chain), `${id}: the loop is the chain from the set down to the parent, ${chain.join(' → ')}; got ${show(d.loop)}`);
    assert(same(d.loop.sets.map((x) => x.tapestryKey), chain.map((n) => k[n])), `${id}: each by its tapestryKey; got ${show(d.loop.sets)}`);
    assert(CT.relsBetween(state, from, to) === 1 && CT.entriesNaming(state, from, to).length === 1, `${id}: the link was made and recorded`);
  }
});

test('LS10: across two concepts too: a superset under a set of a concept below it is linked, its loop the whole chain, its concepts the one it brings', () => {
  const { k } = loops();
  const { d, state } = looped('ls10-across');
  const chain = ['Machines', 'Movers', 'Vehicles', 'Cars', 'Sedans'];
  assert(d.outcome === 'linked' && d.loop && d.loop.length === 5 && same(loopNames(d), chain), `Machines under Sedans: linked, the loop ${chain.join(' → ')}, through both concepts, in order; got ${show(d)}`);
  assert(same(d.concepts.map((c) => c.concept), [k.vehicle]), `it brings Machines' elements into vehicle, which reached Sedans and not Machines (ADR 0072 Question 4); got ${show(d.concepts)}`);
  assert(CT.relsBetween(state, k.Sedans, k.Machines) === 1, 'the link was made');
});

test('LS11: the owner\'s sets go under a firmware concept\'s set and its superset, beside an older redundancy a reinstall would prune', () => {
  const { k } = main();
  const underSet = ok('ls11-under-a-firmware-set');
  assert(underSet.outcome === 'linked' && links(k[OBM], k['Relay notes']) === 1, `Relay notes, the owner's, under nostr-relay's organization-by-monetization: linked; got ${show(underSet)}`);
  const underSuperset = ok('ls11-under-a-firmware-superset');
  assert(underSuperset.outcome === 'linked' && links(k['fw:relationship-type/superset'], k['My relationship types']) === 1, `the owner's own relationship types under the relationship type concept's superset: linked; got ${show(underSuperset)}`);
  assert(links(k[F], k[PROFILE]) === 1, '(the seed: the older redundancy, nostr-relay\'s superset straight to profile-relays, is there throughout)');
});

test('LS12: firmware-prunes, shape 1: a link from a firmware concept\'s superset straight to a set already below it through another set', () => {
  const { k } = main();
  const b = refused('ls12-shape-1', 409, 'firmware-prunes');
  assert(names(b.error, k['Favourite relays']) && names(b.error, k[F]), `it names the link, from nostr-relay's superset to Favourite relays; got ${show(b.error)}`);
  assert(/seed-firmware/.test(b.error), `it names lifecycle seed-firmware, how firmware changes; got ${show(b.error)}`);
  assert(links(k[F], k['Favourite relays']) === 0 && entriesFor(k[F], k['Favourite relays']).length === 0, 'the link was rolled back, and no entry recorded');
  assert(links(k[OBF], k['Favourite relays']) === 1, 'Favourite relays is still under organization-by-firmware');
});

test('LS13: firmware-prunes, shape 2: a link that would make an earlier direct link from that superset prunable, naming the earlier link', () => {
  const { k } = main();
  const direct = refused('ls13-shape-2', 409, 'firmware-prunes');
  assert(names(direct.error, k['Bookmarked relays']) && names(direct.error, k[F]), `Bookmarked relays under organization-by-firmware: it names the link a reinstall would prune, nostr-relay's superset to Bookmarked relays; got ${show(direct.error)}`);
  assert(/seed-firmware/.test(direct.error), `it names lifecycle seed-firmware; got ${show(direct.error)}`);
  assert(links(k[OBF], k['Bookmarked relays']) === 0 && links(k[F], k['Bookmarked relays']) === 1, 'the new link was rolled back, and the earlier one is untouched');
  const below = refused('ls13-shape-2-below', 409, 'firmware-prunes');
  assert(names(below.error, k['Saved relays']), `Relay folders under organization-by-firmware: it names the earlier link to Saved relays, a set below Relay folders, which a reinstall would then prune; got ${show(below.error)}`);
  assert(links(k[OBF], k['Relay folders']) === 0 && links(k[F], k['Saved relays']) === 1, 'the new link was rolled back, and the earlier one is untouched');
  assert(entriesFor(k[OBF], k['Bookmarked relays']).length === 0 && entriesFor(k[OBF], k['Relay folders']).length === 0, 'neither recorded an entry');
});

test('LS14: under the owner\'s own concept both shapes are linked; under a firmware concept whose folder has no manifest.json, shape 1 is now refused firmware-prunes', () => {
  const { k } = main();
  const shape1 = ok('ls14-owner-shape-1');
  assert(shape1.outcome === 'linked' && links(k.Toys, k.Jigsaws) === 1, `Jigsaws, already below Toys through Puzzles, straight under Toys: linked, since toy isn't firmware's; got ${show(shape1)}`);
  const shape2 = ok('ls14-owner-shape-2');
  assert(shape2.outcome === 'linked' && links(k.Puzzles, k.Blocks) === 1, `Blocks, straight under Toys, under Puzzles too: linked; got ${show(shape2)}`);
  // Story 110: the list says which concepts are firmware's, and no folder is read, so whether a concept's folder has a
  // manifest.json no longer counts: property is firmware's, and the prune covers its superset.
  const noManifest = refused('ls14-no-manifest', 409, 'firmware-prunes');
  assert(names(noManifest.error, k['Field details']) && names(noManifest.error, k['fw:property/superset']), `Field details straight under property's superset: refused, naming the link; got ${show(noManifest.error)}`);
  assert(links(k['fw:property/superset'], k['Field details']) === 0, 'the link was rolled back');
});

test('LS15: an admin\'s call is recorded as the admin\'s', () => {
  const d = ok('ls15-admin');
  assert(d.outcome === 'linked' && same(d.change && d.change.by, { role: 'admin', pubkey: ADMIN }), `the admin's link is recorded as the admin's; got ${show(d)}`);
});

test('LS16: nothing is signed and no key is read, accepted, refused or repeated', () => {
  assert(ok('ls1-link').outcome === 'linked', 'the path under test ran (LS1 linked a set)');
  assert(answer('ls7-element').body.code === 'not-a-parent' && answer('ls4-again').body.data.outcome === 'already-linked', 'and it refused and repeated');
  const { spy } = main().a;
  assert(Array.isArray(spy), `the harness's spy recorded its calls; got ${show(spy)}`);
  assert(spy.length === 0, `nothing signs, publishes or reads a key (ADR graph-operations-foundation/0004 Decision 10); the spy saw: ${show(spy)}`);
});

test('LS17: a visitor is refused 401 and a stranger 403, and neither links anything', () => {
  const v = answer('ls17-visitor');
  const s = answer('ls17-stranger');
  assert(v.status === 401 && v.body.success === false && /owner/i.test(String(v.body.error)), `a visitor: 401, told who may call; got ${v.status} ${said(v)}`);
  assert(s.status === 403 && s.body.success === false && /owner/i.test(String(s.body.error)), `a stranger: 403, told who may call; got ${s.status} ${said(s)}`);
  const c = command('ls18-cli');
  const body = JSON.parse(c.stdout || 'null');
  assert(body && body.data && body.data.outcome === 'linked', `the command, run afterwards, links Kittens under Outdoor pets as new, so neither the visitor nor the stranger had; got ${show(body)}`);
});

test('LS18: the command links a set too, recorded as the command\'s, and its refusal matches the route\'s', () => {
  const { k } = main();
  const c = command('ls18-cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && body.data.outcome === 'linked', `the command answers as the route does; got ${show(body)}`);
  assert(same(body.data.change.by, { role: 'local', pubkey: null }) && body.data.change.operation === 'graph link-set', `the command's entry names the command; got ${show(body.data.change)}`);
  assert(links(k['Outdoor pets'], k.Kittens) === 1, 'the command made the link');
  const no = command('ls18-refused');
  assert(no.code === 1, `a refused command exits 1; got ${no.code} ${no.stderr}`);
  const rb = JSON.parse(no.stdout);
  const route = answer('ls7-element').body;
  assert(rb.code === route.code && rb.error === route.error && rb.rule === route.rule, `the command's refusal is the route's; command ${show(rb)}, route ${show(route)}`);
});

test('LS19: it is listed for an admin with no guard, its repeatKey, inputs and refusals, and has its /docs entry', () => {
  const list = main().a.req('list');
  const ops = (list.body.data && list.body.data.operations) || [];
  needDecl(`the list for an admin has graph ${ops.filter((o) => o.group === 'graph').map((o) => o.name).join(', ')}`);
  const e = ops.find((o) => o.group === 'graph' && o.name === 'link-set');
  assert(e, `graph link-set is listed for an admin; problems: ${show(list.body.data && list.body.data.problems)}`);
  assert(e.kind === 'write' && e.method === 'POST' && e.access === 'owner-and-admins' && e.route === ROUTE, `a POST write at ${ROUTE}, for the owner and admins; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route })}`);
  assert(same(e.guards, []) && same(e.repeatKey, ['set', 'parent']), `no guards (story #102), repeatKey [set, parent]; got ${show({ guards: e.guards, repeatKey: e.repeatKey })}`);
  assert(same(Object.keys(PG.ownInputs(e.inputs)).sort(), ['parent', 'set']) && e.inputs.set.required === true && e.inputs.parent.required === true, `two required inputs, set and parent; got ${show(e.inputs)}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  assert(!codes.includes('cycle:409'), `no cycle refusal (story #102); got ${show(codes)}`);
  for (const c of ['unknown-node:404', 'not-a-set:409', 'not-a-parent:409', 'unreached-parent:409', 'firmware-prunes:409', 'wrong-content-type:415', 'invalid-input:400', 'missing-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify(p ? Object.keys(p) : null));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('link-set-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && same(JSON.parse(line), ['post']), `/docs has POST ${ROUTE}; got ${line} ${(child.stderr || '').slice(-300)}`);
});

// ADR 0028 Amendment 3: a node counts as a set, a superset or a parent only when it has an address, its uuid. The trust
// pipeline's card sets are labelled Set and have none (classThreadSeed.js's cardSet).
const namesNoAddress = (text) => /address/i.test(String(text));

test('LS20: a trust-pipeline card set, labelled Set but with no address, is refused not-a-set, named as a node with no address', () => {
  const { k } = main();
  const b = refused('ls20-card-set', 409, 'not-a-set');
  assert(b.input === 'set', `the refusal names the input, set; got ${show(b)}`);
  assert(b.error.includes(k['Card set']), `its words name the key passed; got ${show(b.error)}`);
  assert(namesNoAddress(b.error), `its words say the node has no address, as the trust pipeline's card sets haven't (ADR 0028 Amendment 3); got ${show(b.error)}`);
  assert(links(k.Pets, k['Card set']) === 0 && !S.entriesOf(graph()).some((e) => (e.keys || []).includes(k['Card set'])), 'the card set was linked under nothing, and no entry names it');
});

test('LS21: a card set as the parent is refused not-a-parent, named as a node with no address; nothing changes', () => {
  const { k } = main();
  const b = refused('ls21-card-set-as-parent', 409, 'not-a-parent');
  assert(b.input === 'parent', `the refusal names the input, parent; got ${show(b)}`);
  assert(b.error.includes(k['Card set']), `its words name the key passed; got ${show(b.error)}`);
  assert(namesNoAddress(b.error), `its words say the node has no address (ADR 0028 Amendment 3); got ${show(b.error)}`);
  assert(links(k['Card set'], k['Lap cats']) === 0 && CT.parentsOf(graph(), k['Lap cats']).length === 1, 'Lap cats was put under nothing new: Felines is still its only parent');
  assert(entriesFor(k['Card set'], k['Lap cats']).length === 0, 'and no entry was recorded');
});

test('LS22: a set or parent deleted just before the link is made is refused unknown-node, naming which; nothing is recorded', () => {
  const { k, g } = main();
  for (const input of ['set', 'parent']) {
    const body = { set: k.Kittens, parent: k['Outdoor pets'] };
    const s = JSON.parse(JSON.stringify(g.state));
    s.failures = { beforeRelMerge: { vanish: body[input] } };
    const dir = tmp('link-set-gone-');
    const file = path.join(dir, 'graph.json');
    G.writeState(file, s);
    const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [{ id: 'gone', method: 'POST', url: ROUTE, caller: 'owner', body }] }] }, { dir }));
    const x = a.req('gone');
    const after = S.readState(file);
    assert((after.log || []).some((e) => e.call === 'beforeRelMerge'), `the other write ran; got ${show((after.log || []).map((e) => e.call))}`);
    assert(x.status === 404 && x.body.code === 'unknown-node' && x.body.input === input && x.body.error.includes(body[input]), `${input} is gone: 404 unknown-node, naming it; got ${x.status} ${said(x)}`);
    assert(CT.relsBetween(after, body.parent, body.set) === 0 && S.entriesOf(after).length === S.entriesOf(s).length, `no link, and nothing recorded; got ${show([CT.relsBetween(after, body.parent, body.set), S.entriesOf(after).length, S.entriesOf(s).length])}`);
    assert(after.nodes.every((n) => n.props.tapestryKey !== body[input]), 'and the node the other write deleted is still gone');
  }
});

test('LS23: a link another call made just before this one makes it is the repeat, already-linked; nothing is recorded', () => {
  const { k, g } = main();
  const body = { set: k.Kittens, parent: k['Outdoor pets'] };
  const s = JSON.parse(JSON.stringify(g.state));
  s.failures = { beforeRelMerge: { add: [{ type: CT.PROP, from: body.parent, to: body.set }] } };
  const dir = tmp('link-set-raced-');
  const file = path.join(dir, 'graph.json');
  G.writeState(file, s);
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [{ id: 'raced', method: 'POST', url: ROUTE, caller: 'owner', body }] }] }, { dir }));
  const x = a.req('raced');
  const after = S.readState(file);
  assert((after.log || []).some((e) => e.call === 'beforeRelMerge'), `the other call's link came first; got ${show((after.log || []).map((e) => e.call))}`);
  assert(x.status === 200 && x.body.data.outcome === 'already-linked' && x.body.data.change === null, `200 already-linked, with no change entry; got ${x.status} ${said(x)}`);
  assert(CT.relsBetween(after, body.parent, body.set) === 1 && S.entriesOf(after).length === S.entriesOf(s).length, `one link, and nothing recorded; got ${show([CT.relsBetween(after, body.parent, body.set), S.entriesOf(after).length])}`);
});

// ── Story 76: the concepts a link brings the nodes below a set into (ADR 0072 Question 4) ──
/** The `concepts` an answer gives, as [name or key, …], to read in a message. */
const conceptNames = (d) => (Array.isArray(d && d.concepts) ? d.concepts.map((c) => c && (c.name || c.concept)) : d && d.concepts);
/** Whether answer `d` names exactly these concepts, each { concept: key, name }, in this order. */
function namesConcepts(d, expected) {
  return Array.isArray(d && d.concepts) && same(d.concepts, expected);
}
/** How a note names a node: "<name>" (<key>), or the key alone when it has no name. */
const called = (key, n) => (n ? `"${n}" (${key})` : key);
/** The note expected for a link of the set keyed `set` that brings `concepts`, each [key, name] (story 76, AC2). */
function noteFor(set, concepts) {
  const list = concepts.map(([key, n]) => called(key, n));
  const joined = list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
  const head = `Every element of ${called(set, name(set))}, and of the sets below it, is now an instance of ${joined}`;
  return concepts.length === 1
    ? `${head} and must fit its schema too. If that concept has a schema, graph list-misfits --concept ${concepts[0][0]} lists the elements that don't fit it, and graph add-to-concept gives an element the section it lacks. link-set checked no schema.`
    : `${head} and must fit each one's schema too. For each of them that has a schema, graph list-misfits --concept <its key> lists the elements that don't fit it, and graph add-to-concept gives an element the section it lacks. link-set checked no schema.`;
}
/** The concept entry for the header keyed `key`, named as its header is. */
const entry = (key, n) => ({ concept: key, name: n === undefined ? name(key) : n });

test('LS24: pet dog\'s superset under pet\'s superset names pet, by key and name, with a note naming graph list-misfits', () => {
  const { k } = main();
  const d = ok('ls24-pet-dog');
  assert(d.outcome === 'linked', `Pet dogs, pet dog's superset, is linked under Pets, pet's superset; got ${show(d)}`);
  assert(namesConcepts(d, [entry(k.pet, 'pet')]), `the answer names pet, by its header's key and its name; got ${show(d.concepts)}`);
  const want = noteFor(k['Pet dogs'], [[k.pet, 'pet']]);
  assert(d.note === want, `the note, whole: every element of Pet dogs and of the sets below it is now an instance of pet and must fit its schema; graph list-misfits on pet's key, if pet has a schema; graph add-to-concept; no schema checked. Want ${show(want)}; got ${show(d.note)}`);
  assert(CT.elementsOf(graph(), k.pet).includes(k.Biscuit) && !CT.elementsOf(before(), k.pet).includes(k.Biscuit), "(pet's class thread now reaches Biscuit, pet dog's element, and didn't before)");
  const list = main().a.req('list');
  const e = ((list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === 'link-set');
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(e.result.schema);
  for (const id of ['ls1-link', 'ls24-pet-dog', 'ls24-pet-dog-again', 'ls25-two-sets', 'ls27-several']) {
    assert(valid(ok(id)), `${id}'s answer fits the declared result; got ${show(valid.errors).slice(0, 600)}`);
  }
});

test('LS25: a link inside one concept names none, with no note and loop null', () => {
  const { k } = main();
  for (const [id, what] of [
    ['ls25-two-sets', 'Garden pets under Outdoor pets, two sets of pet'],
    ['ls25-own-superset', "Pond pets, a set below Outdoor pets, straight under Pets, its own concept's superset"],
    ['ls14-owner-shape-1', 'Jigsaws straight under Toys'],
    ['ls14-owner-shape-2', 'Blocks under Puzzles, two sets of toy'],
  ]) {
    const d = ok(id);
    assert(d.outcome === 'linked', `${id}: ${what} is linked; got ${show(d)}`);
    assert(Array.isArray(d.concepts) && d.concepts.length === 0, `${id}: ${what} brings no concept, so concepts is empty; got ${show(conceptNames(d))}`);
    assert(d.note === null, `${id}: with no concept, the note claims nothing new: null; got ${show(d.note)}`);
    assert(d.loop === null, `${id}: the link closes no loop: loop null; got ${show(d.loop)}`);
  }
  assert(links(k['Outdoor pets'], k['Garden pets']) === 1 && links(k.Pets, k['Pond pets']) === 1, '(both links were made)');
});

test('LS26: already-linked names none, with no note and loop null', () => {
  for (const id of ['ls4-again', 'ls4-redundant-again', 'ls24-pet-dog-again']) {
    const d = ok(id);
    assert(d.outcome === 'already-linked' && d.change === null, `${id}: already-linked; got ${show(d)}`);
    assert(Array.isArray(d.concepts) && d.concepts.length === 0 && d.note === null && d.loop === null, `${id}: a repeat brings no concept and closes no loop: concepts [], note null, loop null; got ${show({ concepts: d.concepts, note: d.note, loop: d.loop })}`);
  }
  const { k, g } = main();
  const body = { set: k.Kittens, parent: k['Outdoor pets'] };
  const s = JSON.parse(JSON.stringify(g.state));
  s.failures = { beforeRelMerge: { add: [{ type: CT.PROP, from: body.parent, to: body.set }] } };
  const dir = tmp('link-set-raced-concepts-');
  const file = path.join(dir, 'graph.json');
  G.writeState(file, s);
  const x = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [{ id: 'raced', method: 'POST', url: ROUTE, caller: 'owner', body }] }] }, { dir })).req('raced');
  assert(x.status === 200 && x.body.data.outcome === 'already-linked', `(the raced repeat is already-linked; got ${x.status} ${said(x)})`);
  assert(Array.isArray(x.body.data.concepts) && x.body.data.concepts.length === 0 && x.body.data.note === null && x.body.data.loop === null, `a repeat that raced names none either, and loop is null; got ${show(x.body.data)}`);
});

test('LS27: a link that brings several concepts names each, by name, a header with no name last; LS1 and LS2 name theirs', () => {
  const { k } = main();
  const d = ok('ls27-several');
  assert(d.outcome === 'linked', `Pet goats under Farm animals; got ${show(d)}`);
  assert(namesConcepts(d, [entry(k.mammal, 'mammal'), entry(k.pet, 'pet'), entry(k.livestock, null)]),
    `Farm animals is under Pets, Mammals and Livestock: mammal, then pet, by name, then livestock, whose header has no name, with name null; got ${show(d.concepts)}`);
  const want = noteFor(k['Pet goats'], [[k.mammal, 'mammal'], [k.pet, 'pet'], [k.livestock, null]]);
  assert(d.note === want, `the note, whole, for three concepts, livestock by its key alone. Want ${show(want)}; got ${show(d.note)}`);
  assert(namesConcepts(ok('ls1-link'), [entry(k.household, 'household'), entry(k.pet, 'pet')]), `LS1: Beagles under Indoor pets, under Households and Pets, names household and pet; got ${show(ok('ls1-link').concepts)}`);
  assert(namesConcepts(ok('ls15-admin'), [entry(k.household, 'household'), entry(k.pet, 'pet')]), `LS15: Tabbies under Indoor pets names the same two; got ${show(ok('ls15-admin').concepts)}`);
  for (const id of ['ls2-under-a-set', 'ls2-under-a-superset']) {
    assert(namesConcepts(ok(id), [entry(k.mammal, 'mammal')]), `${id}: a class link under Mammals' class thread names mammal; got ${show(ok(id).concepts)}`);
  }
});

test('LS28: a concept that already reached the set through another path isn\'t named', () => {
  const { k } = main();
  const d = ok('ls28-already-reached');
  assert(d.outcome === 'linked', `Parrots under Indoor pets; got ${show(d)}`);
  assert(namesConcepts(d, [entry(k.household, 'household')]), `Parrots is already under Outdoor pets, so pet reached it before; only household is new; got ${show(d.concepts)}`);
  assert(!d.note.includes(k.pet), `the note doesn't name pet; got ${show(d.note)}`);
});

test('LS29: the refused cases answer as before, with no concepts', () => {
  for (const [id, status, code] of [['ls12-shape-1', 409, 'firmware-prunes'], ['ls13-shape-2', 409, 'firmware-prunes'], ['ls6-element', 409, 'not-a-set']]) {
    const b = refused(id, status, code);
    assert(b.success === false && !('concepts' in b) && !('note' in b) && !(b.data && 'concepts' in b.data), `${id}: refused ${code}, with no concepts and no note; got ${show(b)}`);
  }
});

test('LS30: the description says what a link claims, not that it makes one concept a kind of another, and has no cycle sentence; the result declares concepts, note and loop', () => {
  const list = main().a.req('list');
  const e = ((list.body.data && list.body.data.operations) || []).find((o) => o.group === 'graph' && o.name === 'link-set');
  assert(e, 'graph link-set is listed');
  const help = `${e.summary}\n${e.description}\n${e.result.description}`;
  assert(!/kind of the other/i.test(help) && !/a kind of another/i.test(help), `the help no longer says the link makes one concept a kind of the other; got ${show(e.description)}`);
  assert(/every instance of the one concept is an instance of the other/i.test(e.description), `the description says the link claims every instance of the one concept is an instance of the other; got ${show(e.description)}`);
  assert(/both concepts' schemas/i.test(e.description), `and that each instance must then fit both concepts' schemas; got ${show(e.description)}`);
  assert(e.description.includes('`concepts`') && e.description.includes('`note`') && e.description.includes('graph list-misfits'), `it names concepts, note and graph list-misfits; got ${show(e.description)}`);
  assert(/refuses nothing for schemas/i.test(e.description), `it says link-set refuses nothing for schemas; got ${show(e.description)}`);
  for (const words of [
    'Every element of `set`, and of the sets below it, is now an instance of each',
    'each `{ concept, name }`, by name and then tapestryKey',
    '`graph list-misfits` on each concept that has a schema finds the elements that don\'t fit',
    '`graph add-to-concept` gives an element the section it lacks',
    'a repeat brings none',
    'it reads no schema and nothing below `set`',
  ]) assert(e.description.includes(words), `the description says ${show(words)}; got ${show(e.description)}`);
  assert(!/every node below/i.test(help), `the help speaks of the elements of set and of the sets below it, not every node below it; got ${show(help)}`);
  assert(e.result.description.includes('`concepts`') && e.result.description.includes('`note`'), `the result's description names concepts and note; got ${show(e.result.description)}`);
  const schema = e.result.schema;
  assert(!/cycle/i.test(e.description) && !e.description.includes('class-thread-acyclic'), `the description has no cycle sentence and names no rule (story #102); got ${show(e.description)}`);
  assert(same([...schema.required].sort(), ['change', 'concepts', 'link', 'loop', 'note', 'outcome']), `the result requires link, outcome, concepts, note, loop and change; got ${show(schema.required)}`);
  const loop = schema.properties.loop;
  assert(loop && loop.nullable === true && loop.type === 'object' && same([...loop.required].sort(), ['length', 'sets']) && loop.properties.sets.type === 'array', `loop: { length, sets } or null; got ${show(loop)}`);
  const c = schema.properties.concepts;
  assert(c && c.type === 'array' && c.items && same([...c.items.required].sort(), ['concept', 'name']) && c.items.properties.name.nullable === true, `concepts: a list of { concept, name }, name nullable; got ${show(c)}`);
  assert(schema.properties.note && schema.properties.note.nullable === true, `note: a string or null; got ${show(schema.properties.note)}`);
});

// The statements one link's transaction runs, Pet dogs under Pets, as the fake logs them: the lock on parent first (two
// statements, story graph-operations-first-slice #101), the two ends' reads, the repeat check, the walk above parent
// that asks whether a superset reaches it (one read, since Pets is a superset), the two walks up for the concepts, the
// walk above parent for the loop (story #102: one level, since Pets is directly under nothing), firmware's prune read and
// its loop read before and after, the MERGE and the change entry. No guard reads before the lock, and no rule runs after
// the MERGE (story #102). A new read or write in link-set's transaction changes this number: account for it here, and
// in LS31's checks. Story graph-operations-first-slice #127 (ADR 0127 Decision 4, the properties-set refusal) adds one
// read per end, K.isPropertiesSet on set and on parent, after the ends' reads: 25 became 27. Story
// #136 (ADR 0136 Decision 6) adds the write path's one read of the properties with a format: 27 became 28.
const LINK_STATEMENTS = 28;
/** The write path's read of the properties whose values have a format (src/operations/formats.js), the same for every graph write. */
const isFormats = (l) => l.call === 'tx.read' && /valuesFrom/.test(l.query || '') && /:ENUMERATES\]/.test(l.query || '');

test('LS31: the write walks up from parent and from set to read their concepts, and reads nothing below set', () => {
  const g = CT.linkSetGraph();
  const dir = tmp('link-set-walk-');
  const file = g.file(dir);
  const [set, parent] = [g.keys['Pet dogs'], g.keys.Pets];
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [{ id: 'walk', method: 'POST', url: ROUTE, caller: 'owner', body: { set, parent } }] }] }, { dir }));
  const x = a.req('walk');
  assert(x.status === 200 && x.body.data.outcome === 'linked', `(the link is made; got ${x.status} ${said(x)})`);
  const log = S.readState(file).log || [];
  const start = log.findIndex((l) => l.call === 'begin');
  const end = log.findIndex((l, i) => i > start && (l.call === 'commit' || l.call === 'rollback'));
  const inTx = log.slice(start + 1, end).filter((l) => l.call === 'tx.read' || l.call === 'tx.run');
  assert(start >= 0 && log[end].call === 'commit' && inTx.length, `(the transaction's statements are logged, and it commits; got ${show(log.map((l) => l.call))})`);
  assert(inTx.filter(isFormats).length === 1, `one read of the properties with a format (ADR 0136 Decision 6); got ${show(inTx.filter(isFormats).map((l) => l.query))}`);
  const below = inTx.filter((l) => !isFormats(l)).filter((l) => /HAS_ELEMENT|HAS_TAG|IS_THE_JSON_SCHEMA_FOR/.test(l.query) || (l.rels || []).some((r) => /HAS_ELEMENT|HAS_TAG|IS_THE_JSON_SCHEMA_FOR/.test(r.rel)));
  assert(below.length === 0, `no statement reads an element link, a tag or a schema; got ${show(below.map((l) => l.query))}`);
  const reads = inTx.filter((l) => l.call === 'tx.read');
  assert(reads.every((l) => l.params && Array.isArray(l.rels)), `(the fake logs each read's string parameters and its relationship patterns; got ${show(reads[0])})`);
  const startsAt = (l, key) => Object.values(l.params).includes(key);
  const walks = reads.filter((l) => / AS concept\b/.test(l.query) && l.rels.length && l.rels.every((r) => r.dir === 'up'));
  assert(walks.length === 2 && walks.some((l) => startsAt(l, set)) && walks.some((l) => startsAt(l, parent)),
    `two reads answer concepts by walking only up, one from set and one from parent; got ${show(walks.map((l) => ({ query: l.query, params: l.params, rels: l.rels })))}`);
  const down = reads.filter((l) => startsAt(l, set) && l.rels.some((r) => r.dir !== 'up'));
  assert(down.length === 0, `no read that starts from set walks down from it, or both ways; got ${show(down.map((l) => ({ query: l.query, rels: l.rels })))}`);
  const firstRun = inTx.findIndex((l) => l.call === 'tx.run');
  assert(firstRun === 0 && inTx[0].kind === 'copies' && show(inTx[0].keys) === show([parent]),
    `the transaction's first statement is the lock on parent: no guard reads before it (story #102; ADR 0101 Decision 11); got ${show(inTx.slice(0, firstRun + 1).map((l) => `${l.call} ${l.kind} ${l.query.replace(/\s+/g, ' ').slice(0, 90)}`))}`);
  const reach = reads.filter((l) => (l.rels || []).some((r) => /IS_THE_CONCEPT_FOR/.test(r.rel)) && !/ AS concept\b/.test(l.query));
  assert(reach.length >= 1 && reach.every((l) => l.rels.filter((r) => /IS_A_SUPERSET_OF/.test(r.rel)).every((r) => r.dir === 'up')), `the walk above parent that asks whether it is reached reads only up; got ${show(reach.map((l) => ({ query: l.query, rels: l.rels })))}`);
  assert(inTx.length === LINK_STATEMENTS, `the transaction runs ${LINK_STATEMENTS} statements; it ran ${inTx.length}. A new read or write in link-set's transaction must be accounted for in LINK_STATEMENTS and in LS31's checks: ${show(inTx.map((l) => `${l.call} ${l.query.slice(0, 90)}`))}`);
  // Story #127 review round 1, finding 7: the two statements story #127 added are the properties-set refusal's reads,
  // K.isPropertiesSet, one starting from each end (as LP23 checks for unlink-set).
  const psReads = reads.filter((l) => /IS_THE_PROPERTIES_SET_FOR/.test(l.query || ''));
  assert(psReads.length === 2 && psReads.some((l) => startsAt(l, set)) && psReads.some((l) => startsAt(l, parent)),
    `the two statements story #127 added are the properties-set refusal's reads, one from set and one from parent (ADR 0127 Decision 4); got ${show(psReads.map((l) => ({ query: l.query, params: l.params })))}`);
});

test('LS34 [140 AC1; ADR 0140 Decision 2]: a parent named by its header is locked at the header, then at the superset, before anything is judged', () => {
  const g = CT.linkSetGraph();
  const dir = tmp('link-set-header-lock-');
  const file = g.file(dir);
  const k = g.keys;
  const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [{ id: 'h', method: 'POST', url: ROUTE, caller: 'owner', body: { set: k.Tabbies, parent: k.canine } }] }] }, { dir }));
  assert(a.req('h').status === 200 && a.req('h').body.data.outcome === 'linked', `(the link is made; got ${a.req('h').status} ${said(a.req('h'))})`);
  const log = S.readState(file).log || [];
  const inTx = log.filter((l) => l.call === 'tx.read' || l.call === 'tx.run');
  const locks = inTx.map((l, i) => ({ ...l, i })).filter((l) => l.kind === 'copies');
  assert(show(locks.map((l) => l.keys)) === show([[k.canine], [k.canine], [k.Canines], [k.Canines]]) && locks[0].i === 0, `the header's lock first, then the superset's; got ${show(locks.map((l) => [l.i, l.keys]))}`);
  const judged = inTx.findIndex((l) => / AS concept\b/.test(l.query));
  assert(judged > locks[3].i, `the class threads are walked after both; walked at ${judged}, locked at ${locks[3].i}`);
});

test('LS32: a concept\'s name is its header\'s tapestryValue, else its name, else null; two of one name are both answered, by key; names sort as conceptsOf sorts them', () => {
  const { k } = main();
  const d = ok('ls32-names');
  assert(d.outcome === 'linked', `Pet ponies under Ribbon winners; got ${show(d)}`);
  assert(k['judge-b'] < k['judge-a'], '(the seed: judge-b, made second, has the lower key)');
  const want = [entry(k.fair, 'Zoo show'), entry(k['judge-b'], 'judge'), entry(k['judge-a'], 'judge'), entry(k.prize, 'rosette'), entry(k.blank, null)];
  assert(namesConcepts(d, want), `Zoo show (a capital sorts before a lower-case letter, as conceptsOf sorts), then the two named judge by key, judge-b's first, then prize named by its tapestryValue rosette and not its name prize, then blank, whose name is empty, as null; want ${show(want)}; got ${show(d.concepts)}`);
  const note = noteFor(k['Pet ponies'], want.map((c) => [c.concept, c.name]));
  assert(d.note === note, `the note names all five, blank by its key alone; want ${show(note)}; got ${show(d.note)}`);
});

module.exports = { run };
/** ADR 0127 Decision 4's words: the set holds its concept's properties; graph add-property and graph remove-property change what it holds. */
const psWords = (text) => /propert/i.test(String(text)) && String(text).includes('graph add-property') && String(text).includes('graph remove-property');

test('LS33 [127 AC5; ADR 0127 Decision 4]: a Properties Set as set, or as parent: refused properties-set, 409, naming graph add-property and graph remove-property; nothing is written; the declaration lists it', () => {
  const dir = tmp('link-set-ps-');
  const g = CT.linkSetGraph();
  const k = g.keys;
  const ps = PSG.inLinePropertiesSet(g.state, { header: k.feline, parent: k['fw:property/superset'], ta: CT.TA, d: 'feline-properties' });
  const file = g.file(dir);
  const before = S.readState(file);
  const post = (id, set, parent) => ({ id, method: 'POST', url: ROUTE, caller: 'owner', body: { set, parent } });
  const a = S.answered(S.runHarness({ firmwareList: firmwareListOf(g), scenarios: [{ graphFake: { stateFile: file }, requests: [post('ps-as-set', ps, k.Pets), post('ps-as-parent', k.Tabbies, ps)] }] }, { dir, env: S.childEnv(dir, { firmwareFolder: 'empty' }) }));
  for (const id of ['ps-as-set', 'ps-as-parent']) {
    const x = a.req(id);
    needDecl(`${id} answered ${x.status} ${said(x)}`);
    assert(x.status === 409 && x.body && x.body.code === 'properties-set', `${id}: 409 properties-set; got ${x.status} ${said(x)}`);
    assert(psWords(x.body.error), `${id}: the words name graph add-property and graph remove-property; got ${show(x.body.error)}`);
  }
  const after = S.readState(file);
  const thread = (st) => st.rels.filter((r) => r.type === PROP || r.type === 'HAS_ELEMENT').map((r) => `${r.type}:${r.from}>${r.to}`).sort();
  assert(show(thread(after)) === show(thread(before)), 'no class-thread link is written');
  assert(S.entriesOf(after).length === S.entriesOf(before).length, 'no change entry is recorded');
  delete require.cache[require.resolve(DECL)];
  const r = (require(DECL).refusals || []).find((y) => y.code === 'properties-set');
  assert(r && r.status === 409, `link-set's refusals list properties-set, 409; got ${show(r)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
