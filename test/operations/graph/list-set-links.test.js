'use strict';
/**
 * graph list-set-links: for each of a concept's sets, what kind of node it is, whether it is wired as a core node, what
 * graph delete-set's check of its target refuses it with, and for each link to a parent whether firmware made it and
 * whether a peer's letter claims it — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/9-sets.md (AC1's rows, AC4's take-out lines)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0009-sets.md (Decision 1)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/9-sets.test-plan.md (LK1 to LK12)
 *   And:   engineering-team/stories/concept-sets-workspace/3-sets-workspace-for-looking.md, ADR
 *          engineering-team/decisions/concept-sets-workspace/0003-sets-workspace-tree-view.md Decision 4, and its plan
 *          (LK3's supersetOf, LK14)
 *
 * Stack-free: the real catalog over test/helpers/cypherGraphFake.js (delete-set's statements need the Cypher engine), on test/helpers/classThreadSeed.js's unlinkSetGraph()
 * (its header draws it), with firmware's concept-header concept added (delete-set refuses not-installed without it)
 * and the installed-firmware list naming every link CT.firmwareDefinition() yields, as
 * test/operations/graph/unlink-set.test.js runs it. The concepts read here:
 *   pet         Pets ─▶ Indoor pets, Outdoor pets, Card set A (a trust-pipeline card set: no address); Indoor pets ─▶
 *               Hounds, Puppies (twice), Tabbies, Persians; Outdoor pets ─▶ Calicos, Ferals, Maine coons
 *   mammal      Mammals ─▶ Pack animals ─▶ Wolves, the wolf concept's superset
 *   fw:nostr-relay  firmware's own: its superset ─▶ organization-by-monetization ─▶ free-relays, paid-relays, …; the owner's
 *               profile-relays ─▶ free-relays
 *   collection  Collections ─▶ Relay taxonomies ─▶ organization-by-monetization (the owner's link into firmware's set)
 *   garden      Garden ─▶ Garden visitors ─▶ Songbirds, a peer's lettered set whose s tag names Birds, the peer's
 *               superset, which also holds it
 * A second run, on a fresh copy of the seed, asks graph delete-set's dry run of every row and graph unlink-set of every
 * link, so the read's facts are held to the operations' own refusals.
 *
 *   LK1  the declaration: a GET read for the owner and admins with the inputs concept, cursor and limit (no pov), its
 *        refusals, /docs; its description names no story, task or ADR
 *   LK2  the rows: for each concept, exactly list-sets' rows, in the same tapestryKey order, with the same total
 *   LK3  a row is { tapestryKey, kind, core, deleteRefused, linkRefused, links, supersetOf }, each link { parent, firmware, peer,
 *        parentRefused }, each supersetOf entry { tapestryKey, name }; the links'
 *        parents are the keys of list-sets' `inside`, each once, in tapestryKey order with a holder that has no key last
 *   LK4  kind and core, by hand: Indoor pets a set, not core; Card set A other; Wolves a superset, core
 *   LK5  firmware links, by hand: firmware's superset ─▶ organization-by-monetization and organization-by-monetization ─▶
 *        free-relays are firmware's; Relay taxonomies ─▶ organization-by-monetization and profile-relays ─▶ free-relays
 *        are not
 *   LK6  peer links, by hand: Birds ─▶ Songbirds is the peer's, by the peer's key; Garden visitors ─▶ Songbirds is no one's
 *   LK7  deleteRefused, by hand: Indoor pets null; Card set A and Wolves not-a-set; Songbirds not-own-node; firmware's
 *        organization-by-monetization firmware-node
 *   LK8  the operations' own answers: delete-set's dry run refuses each row with its deleteRefused code, and takes each
 *        row whose deleteRefused is null; unlink-set refuses each firmware link firmware-link and each peer link
 *        peer-link, and no other link with either; each row whose kind is other is refused not-a-set; each link whose
 *        parentRefused is set is refused that code, and no other link not-a-parent or properties-set (review 1, NB9)
 *   LK9  pages of 2, followed to the end, give every row once, as one page of 200 gives them
 *   LK10 refusals: missing-input, unknown-node, not-a-concept, invalid-input, invalid-cursor (and a cursor from another
 *        concept), unknown-input (pov), 401 and 403; an admin reads what the owner reads
 *   LK11 every answer validates against the declared result; it only reads; the command prints the route's body
 *   LK12 one source: list-set-links.js takes setsWalk from ./_conceptParts and targetRefusal from ./_setTarget;
 *        delete-set.js takes its target check from ./_setTarget and defines no wiredAsCore of its own; the catalog's
 *        row, "At a glance", and the skill
 *   LK13 a set with more than 10,000 relationships of its own reads deleteRefused too-many-relationships, as delete-set's
 *        dry run refuses it, and one under the bound reads as before (review 1, NB6); a link from a card set, which only an
 *        import makes, reads parentRefused not-a-parent, as unlink-set refuses it (review 1, NB9)
 *   LK14 supersetOf (ADR concept-sets-workspace/0003 Decision 4): Wolves, the wolf concept's superset that mammal's thread
 *        reaches, names the wolf header; Mammals names the mammal header; a set and a card set name none; with a second
 *        header pointing to Wolves through IS_THE_CONCEPT_FOR, both, A to Z by name; the declared row describes it
 *
 * EXPECTED at Test Design: every test fails at the missing src/operations/catalog/graph/list-set-links.js (each asks
 * for it before reading an answer); LK12 also at the missing ./_setTarget.js.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const CT = require('../../helpers/classThreadSeed');
const OC = require('../../helpers/operationsCatalog');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph list-set-links');

const NAME = 'list-set-links';
const ROUTE = `/api/tapestry/graph/${NAME}`;
const SETS = '/api/tapestry/graph/list-sets';
const DECL = path.join(ROOT, `src/operations/catalog/graph/${NAME}.js`);
const TARGET = path.join(ROOT, 'src/operations/catalog/graph/_setTarget.js');
const DELETE_SET = path.join(ROOT, 'src/operations/catalog/graph/delete-set.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
const ADR = 'ADR tapestry-explorer-change/0009';
const PEER = 'ee'.repeat(32);
const PROP = CT.PROP;
const CONCEPTS = ['pet', 'mammal', 'fw:nostr-relay', 'collection', 'garden'];
// linkRefused: ADR node-reduction-verdict/0002 Amendment 1, point 4 (atoms-kept-together.test.js AK13).
const ROW_KEYS = ['core', 'deleteRefused', 'kind', 'linkRefused', 'links', 'supersetOf', 'tapestryKey'];
const ADR3 = 'ADR concept-sets-workspace/0003';
const LINK_KEYS = ['firmware', 'parent', 'parentRefused', 'peer'];
const ANSWER_KEYS = ['concept', 'cursor', 'sets', 'total'];
const OBM = 'fw:nostr-relay/sets/organization-by-monetization';
const FREE = 'fw:nostr-relay/sets/free-relays';
const PROFILE = 'fw:nostr-relay/sets/profile-relays';
const F = 'fw:nostr-relay/superset';
const same = (a, b) => show(a) === show(b);

function needDecl() {
  if (!fs.existsSync(DECL)) throw new Error(`src/operations/catalog/graph/${NAME}.js does not exist yet (${ADR} Decision 1)`);
}

/** The installed-firmware list naming every link firmware's definition makes, by the seeded addresses (unlink-set.test.js). */
function firmwareListOf(g, links) {
  const nodes = new Set();
  const relationships = [];
  for (const l of links) {
    const from = g.uuids[l.parent];
    const to = g.uuids[l.set];
    if (!from || !to) continue;
    nodes.add(from);
    nodes.add(to);
    relationships.push({ nodeFrom: { slug: from }, relationshipType: { slug: PROP }, nodeTo: { slug: to } });
  }
  return { nodes: [...nodes], relationships };
}

const q = (route, params) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const text = u.toString();
  return text ? `${route}?${text}` : route;
};
const get = (id, params = {}, caller = 'owner') => ({ id, method: 'GET', url: q(ROUTE, params), caller });
const sets = (id, params) => ({ id, method: 'GET', url: q(SETS, params), caller: 'owner' });

function harness(g, dir, requests, cli = []) {
  const file = g.file(dir);
  const before = S.readState(file);
  const r = S.runHarness({
    spy: true,
    firmwareList: firmwareListOf(g, CT.firmwareDefinition().links),
    scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, requests, cli }],
  }, { dir, env: S.childEnv(dir, { firmwareFolder: 'empty' }) });
  return { r, a: S.answered(r), file, before, after: S.readState(file) };
}

/**
 * unlinkSetGraph(), with firmware's concept-header concept beside it (delete-set refuses not-installed on a graph
 * without one, before it checks its target), and a created_at on each lettered node, as an import of its event sets
 * one: without it, delete-set takes a lettered node for a placeholder (_nodes.js's factsOf).
 */
function seedGraph() {
  const g = CT.unlinkSetGraph();
  CT.addFirmware(g, { concepts: ['concept-header'] });
  for (const n of g.state.nodes) {
    if (n.labels.includes('NostrEvent') && n.props.id !== undefined && n.props.created_at === undefined) n.props.created_at = 1763000000;
  }
  return g;
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const g = seedGraph();
  const k = g.keys;
  const unknown = crypto.randomUUID();
  const requests = [];
  for (const c of CONCEPTS) {
    requests.push(get(c, { concept: k[c], limit: 200 }));
    requests.push(sets(`sets-${c}`, { concept: k[c], pov: 'everyone', limit: 200 }));
  }
  requests.push(
    get('pet-2', { concept: k.pet, limit: 2 }),
    get('missing', {}),
    get('unknown', { concept: unknown }),
    get('superset', { concept: k.Pets }),
    get('malformed', { concept: 'nope' }),
    get('limit-0', { concept: k.pet, limit: 0 }),
    get('limit-201', { concept: k.pet, limit: 201 }),
    get('pov', { concept: k.pet, pov: 'everyone' }),
    get('bad-cursor', { concept: k.pet, cursor: 'not-a-cursor' }),
    get('visitor', { concept: k.pet }, 'visitor'),
    get('stranger', { concept: k.pet }, 'stranger'),
    get('admin', { concept: k.pet, limit: 200 }, 'admin'),
    get('route-cli', { concept: k.garden }),
    get('route-cli-refusal', { concept: unknown }),
    { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
  );
  const m = harness(g, tmp('list-set-links-'), requests, [
    { id: 'cli', argv: ['graph', NAME, '--concept', k.garden] },
    { id: 'cli-refusal', argv: ['graph', NAME, '--concept', unknown] },
  ]);
  MAIN = { ...m, g, k, unknown };
  return MAIN;
}

/** The pages of `pet` at 2 a page: the first page is in main(); each next page, a run of its own with the cursor. */
let PAGES = null;
function pages() {
  if (PAGES) return PAGES;
  const { g, k } = main();
  const out = [ok('pet-2')];
  for (let i = 0; i < 20 && out[out.length - 1].cursor; i++) {
    const cursor = out[out.length - 1].cursor;
    const x = harness(g, tmp('list-set-links-page-'), [get('page', { concept: k.pet, limit: 2, cursor }), get('other', { concept: k.garden, cursor })]);
    const d = x.a.req('page');
    assert(d.status === 200, `page ${i + 2} answers 200; got ${d.status} ${show(d.body).slice(0, 400)}`);
    out.push(d.body.data);
    if (i === 0) PAGES_OTHER = x.a.req('other');
  }
  PAGES = out;
  return out;
}
let PAGES_OTHER = null;

/** The second run: delete-set's dry run of every row, then unlink-set of every link, on a fresh copy of the seed. */
let OPS = null;
function ops() {
  if (OPS) return OPS;
  const rows = new Map();
  for (const c of CONCEPTS) for (const r of ok(c).sets) rows.set(r.tapestryKey, r);
  // The same seed as main()'s, written to a fresh state file: its keys are the rows' keys (the seed draws new keys
  // each time it is built), and the main run's changes are not in it.
  const g = main().g;
  const requests = [];
  const asked = [];
  let i = 0;
  for (const r of rows.values()) {
    const id = `dry-${i++}`;
    asked.push({ id, kind: 'dry', row: r });
    requests.push({ id, method: 'POST', url: '/api/tapestry/graph/delete-set', caller: 'owner', body: { set: r.tapestryKey, dryRun: true } });
  }
  for (const r of rows.values()) {
    for (const l of r.links) {
      if (!l.parent) continue;
      const id = `unlink-${i++}`;
      asked.push({ id, kind: 'unlink', row: r, link: l });
      requests.push({ id, method: 'POST', url: '/api/tapestry/graph/unlink-set', caller: 'owner', body: { set: r.tapestryKey, parent: l.parent } });
    }
  }
  const x = harness(g, tmp('list-set-links-ops-'), requests);
  OPS = { asked, a: x.a };
  return OPS;
}

function ok(id) {
  needDecl();
  const x = main().a.req(id);
  assert(x.status === 200, `${id} must answer 200 (${ADR} Decision 1); got ${x.status} ${show(x.body).slice(0, 600)}`);
  const d = x.body && x.body.data;
  assert(d && Array.isArray(d.sets), `${id} answers { concept, total, sets, cursor }; got ${show(d).slice(0, 600)}`);
  return d;
}
function refused(id, status, code, input) {
  needDecl();
  const x = main().a.req(id);
  assert(x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 600)}`);
  if (input !== undefined) assert(x.body.input === input, `${id}: the refusal names the input ${input}; got ${show(x.body.input)}`);
  return x.body;
}
/** The read's row for the seed's node named `name`, in concept `c`'s answer. */
function row(c, name) {
  const key = main().k[name];
  const r = ok(c).sets.find((x) => x.tapestryKey === key);
  assert(r, `${c}'s answer has a row for ${name} (${key})`);
  return r;
}
function link(c, setName, parentName) {
  const r = row(c, setName);
  const l = r.links.find((x) => x.parent === main().k[parentName]);
  assert(l, `${setName}'s row in ${c} has a link from ${parentName}; got ${show(r.links)}`);
  return l;
}
const codeOf = (body) => (body && body.success === false ? body.code : null);

test('LK1: it is listed for an admin as a GET read for the owner and admins, with the inputs concept, cursor and limit and its refusals; /docs lists it; its description names no story, task or ADR', () => {
  needDecl();
  const { a } = main();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === NAME);
  assert(e, `graph ${NAME} is listed for an admin (${ADR} Decision 1); problems: ${show(a.req('list').body.data && a.req('list').body.data.problems)}`);
  assert(e.kind === 'read' && e.method === 'GET' && e.access === 'owner-and-admins' && e.route === ROUTE, `a GET read for the owner and admins at ${ROUTE}; got ${show({ kind: e.kind, method: e.method, access: e.access, route: e.route })}`);
  assert(same(Object.keys(e.inputs).sort(), ['concept', 'cursor', 'limit']), `its inputs are concept, cursor and limit, with no pov: a set counts whoever wrote it; got ${show(Object.keys(e.inputs))}`);
  const codes = e.refusals.map((x) => `${x.code}:${x.status}`);
  for (const c of ['missing-input:400', 'unknown-node:404', 'not-a-concept:409', 'invalid-cursor:400', 'unknown-input:400', 'invalid-input:400', 'sign-in-required:401', 'not-allowed:403']) {
    assert(codes.includes(c), `its refusals include ${c}; got ${show(codes)}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const d = require(${JSON.stringify(DECL)});
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(ROUTE)}];
    process.stdout.write('RESULT:' + JSON.stringify({ summary: d.summary, description: d.description, inputs: d.inputs, docs: p && p.get ? (p.get.parameters || []).map((x) => x.name).sort() : null }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-set-links-decl-')) });
  const x = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  assert(x, `the declaration loads in a child; ${(child.stderr || '').slice(-600)}`);
  assert(same(x.docs, ['concept', 'cursor', 'limit']), `/docs has GET ${ROUTE} with its three query parameters; got ${show(x.docs)}`);
  assert(x.inputs.concept && x.inputs.concept.required === true, `concept is required; got ${show(x.inputs.concept)}`);
  const words = `${x.summary}\n${x.description}\n${show(x.inputs)}`;
  for (const bad of [/\bA\d+\.\d+/, /\bstory\b/i, /\bADR\b/, /tapestry-explorer/]) {
    assert(!bad.test(words), `the words it gives callers name no story, task or ADR; ${bad} matches ${show((words.match(bad) || [])[0])}`);
  }
});

test('LK2: for each concept, the rows are exactly list-sets\' rows, in the same tapestryKey order, with the same total', () => {
  for (const c of CONCEPTS) {
    const d = ok(c);
    const want = main().a.req(`sets-${c}`).body.data;
    assert(want && Array.isArray(want.sets), `list-sets answers for ${c}; got ${show(main().a.req(`sets-${c}`).body).slice(0, 300)}`);
    assert(same(d.sets.map((r) => r.tapestryKey), want.sets.map((r) => r.tapestryKey)), `${c}: the rows are list-sets' rows in its order (${ADR} Decision 1, Its rows); got ${show(d.sets.map((r) => main().g.names[r.tapestryKey] || r.tapestryKey))}, want ${show(want.sets.map((r) => main().g.names[r.tapestryKey] || r.tapestryKey))}`);
    assert(d.total === want.total && d.total === d.sets.length, `${c}: total ${d.total} is list-sets' ${want.total}, every row on one page`);
    assert(d.concept === main().k[c] && d.cursor === null, `${c}: concept is the header's key and the cursor null on the last page; got ${show({ concept: d.concept, cursor: d.cursor })}`);
  }
});

test('LK3: a row is { tapestryKey, kind, core, deleteRefused, linkRefused, links, supersetOf }; each link { parent, firmware, peer }; the links\' parents are list-sets\' inside keys, once each, in tapestryKey order, a holder with no key last', () => {
  for (const c of CONCEPTS) {
    const d = ok(c);
    const inside = new Map(main().a.req(`sets-${c}`).body.data.sets.map((r) => [r.tapestryKey, r.inside]));
    for (const r of d.sets) {
      assert(same(Object.keys(r).sort(), ROW_KEYS), `${c}: a row holds ${ROW_KEYS.join(', ')}; got ${show(Object.keys(r))}`);
      assert(['set', 'superset', 'other'].includes(r.kind) && typeof r.core === 'boolean' && (r.deleteRefused === null || typeof r.deleteRefused === 'string'), `${c}: kind, core and deleteRefused are typed; got ${show(r)}`);
      assert(r.linkRefused === null, `${c}: a set may go under each of these, so linkRefused is null; got ${show(r.linkRefused)}`);
      assert(Array.isArray(r.supersetOf) && r.supersetOf.every((h) => h && same(Object.keys(h).sort(), ['name', 'tapestryKey'])), `${c}: supersetOf is a list of { tapestryKey, name } (${ADR3} Decision 4); got ${show(r.supersetOf)}`);
      for (const l of r.links) {
        assert(same(Object.keys(l).sort(), LINK_KEYS), `${c}: a link holds ${LINK_KEYS.join(', ')}; got ${show(l)}`);
        assert(typeof l.firmware === 'boolean' && (l.peer === null || typeof l.peer === 'string'), `${c}: firmware is a boolean and peer a key or null; got ${show(l)}`);
      }
      const parents = r.links.map((l) => l.parent);
      const keyed = parents.filter((p) => p !== null);
      const sorted = [...keyed].sort();
      assert(same(keyed, sorted) && parents.slice(keyed.length).every((p) => p === null), `${c}: ${main().g.names[r.tapestryKey]}'s links are in tapestryKey order, null last; got ${show(parents)}`);
      const want = (inside.get(r.tapestryKey) || []).map((h) => h.tapestryKey);
      assert(same([...parents].sort(), [...want].sort()), `${c}: ${main().g.names[r.tapestryKey]}'s links are list-sets' inside, once each; got ${show(parents)}, want ${show(want)}`);
    }
  }
});

test('LK4: kind and core by hand: Indoor pets a set, not core; Card set A, a card set with no address, other; Wolves, the wolf concept\'s superset, a superset wired as core', () => {
  const ip = row('pet', 'Indoor pets');
  assert(ip.kind === 'set' && ip.core === false, `Indoor pets is a set, not core; got ${show(ip)}`);
  const card = row('pet', 'Card set A');
  assert(card.kind === 'other' && card.core === false, `Card set A is other, not core; got ${show(card)}`);
  const wolves = row('mammal', 'Wolves');
  assert(wolves.kind === 'superset' && wolves.core === true, `Wolves is a superset, wired as core by IS_THE_CONCEPT_FOR; got ${show(wolves)}`);
  const pack = row('mammal', 'Pack animals');
  assert(pack.kind === 'set' && pack.core === false, `Pack animals is a set, not core; got ${show(pack)}`);
});

test('LK5: firmware links by hand: firmware\'s superset to organization-by-monetization and organization-by-monetization to free-relays are firmware\'s; Relay taxonomies to it and profile-relays to free-relays are the owner\'s', () => {
  assert(link('fw:nostr-relay', OBM, F).firmware === true, `${F} to ${OBM} is firmware's`);
  assert(link('fw:nostr-relay', FREE, OBM).firmware === true, `${OBM} to ${FREE} is firmware's`);
  assert(link('fw:nostr-relay', FREE, PROFILE).firmware === false, `${PROFILE} to ${FREE} is the owner's link between two firmware sets`);
  assert(link('collection', OBM, 'Relay taxonomies').firmware === false, `Relay taxonomies to ${OBM} is the owner's`);
  assert(link('collection', OBM, F).firmware === true, `on collection's tab too, ${F} to ${OBM} is firmware's`);
  for (const l of row('pet', 'Indoor pets').links) assert(l.firmware === false && l.peer === null, `Pets to Indoor pets is the owner's own; got ${show(l)}`);
});

test('LK6: peer links by hand: Birds to Songbirds is the peer\'s, named by the peer\'s key; Garden visitors to Songbirds is no one\'s', () => {
  const birds = link('garden', 'Songbirds', 'Birds');
  assert(birds.peer === PEER && birds.firmware === false, `Birds to Songbirds: the peer's letter claims it; got ${show(birds)}`);
  const visitors = link('garden', 'Songbirds', 'Garden visitors');
  assert(visitors.peer === null && visitors.firmware === false, `Garden visitors to Songbirds is the owner's link; got ${show(visitors)}`);
});

test('LK7: deleteRefused by hand: Indoor pets null; Card set A and Wolves not-a-set; Songbirds not-own-node; organization-by-monetization firmware-node', () => {
  const want = [['pet', 'Indoor pets', null], ['pet', 'Card set A', 'not-a-set'], ['mammal', 'Wolves', 'not-a-set'], ['mammal', 'Pack animals', null], ['garden', 'Songbirds', 'not-own-node'], ['garden', 'Garden visitors', null], ['fw:nostr-relay', OBM, 'firmware-node'], ['collection', 'Relay taxonomies', null]];
  const wrong = want.map(([c, n, code]) => [c, n, code, row(c, n).deleteRefused]).filter(([, , code, got]) => code !== got);
  assert(wrong.length === 0, `deleteRefused (${ADR} Decision 1): ${wrong.map(([c, n, code, got]) => `${c} ${n}: ${show(got)}, want ${show(code)}`).join('; ')}`);
});

test('LK8: the operations\' own answers: delete-set\'s dry run refuses each row with its deleteRefused code and takes the rest; unlink-set refuses firmware links firmware-link, peer links peer-link, no other link with either, and every row of kind other not-a-set', () => {
  const { asked, a } = ops();
  const wrong = [];
  const name = (k) => main().g.names[k] || k;
  for (const x of asked) {
    const body = a.req(x.id).body;
    const code = codeOf(body);
    if (x.kind === 'dry') {
      if (x.row.deleteRefused === null) {
        const out = body && body.data && body.data.outcome;
        if (code !== null || !['would-delete', 'blocked'].includes(out)) wrong.push(`delete-set's dry run of ${name(x.row.tapestryKey)} should answer would-delete or blocked; got ${show(code || out)}`);
      } else if (code !== x.row.deleteRefused) wrong.push(`delete-set's dry run of ${name(x.row.tapestryKey)} should refuse ${x.row.deleteRefused}; got ${show(code || (body && body.data && body.data.outcome))}`);
    } else {
      const what = `unlink-set of ${name(x.row.tapestryKey)} from ${name(x.link.parent)}`;
      if (x.row.kind === 'other') { if (code !== 'not-a-set') wrong.push(`${what} should refuse not-a-set; got ${show(code)}`); continue; }
      if (x.link.parentRefused) { if (code !== x.link.parentRefused) wrong.push(`${what} should refuse ${x.link.parentRefused}; got ${show(code)}`); continue; }
      if (code === 'not-a-parent' || code === 'properties-set') { wrong.push(`${what} takes the holder as a parent by the read, and was refused ${code}`); continue; }
      if (x.link.firmware) { if (code !== 'firmware-link') wrong.push(`${what} should refuse firmware-link; got ${show(code)}`); continue; }
      if (x.link.peer) { if (code !== 'peer-link') wrong.push(`${what} should refuse peer-link; got ${show(code)}`); continue; }
      if (code === 'firmware-link' || code === 'peer-link') wrong.push(`${what} is neither firmware's nor a peer's by the read, and was refused ${code}`);
    }
  }
  assert(asked.some((x) => x.kind === 'unlink' && x.link.firmware) && asked.some((x) => x.kind === 'unlink' && x.link.peer) && asked.some((x) => x.kind === 'dry' && x.row.deleteRefused === 'firmware-node'),
    'the run asks of a firmware link, a peer link and a firmware set at least');
  assert(wrong.length === 0, `the read answers as the operations refuse (${ADR} Decision 1, the same answer): ${wrong.join('; ')}`);
});

test('LK9: pages of 2, followed to the end, give every row once, as one page gives them; a cursor belongs to its concept', () => {
  const all = ok('pet').sets;
  const p = pages();
  const got = p.flatMap((d) => d.sets);
  assert(p.length > 1 && p.slice(0, -1).every((d) => d.sets.length === 2) && p[p.length - 1].cursor === null, `pet pages by 2 to a null cursor; got ${show(p.map((d) => [d.sets.length, !!d.cursor]))}`);
  assert(same(got, all), `the pages give the rows of one page, in order (${ADR} Decision 1); got ${show(got.map((r) => r.tapestryKey))}`);
  assert(p.every((d) => d.total === all.length), `total counts every row on every page; got ${show(p.map((d) => d.total))}`);
  const other = PAGES_OTHER;
  assert(other && other.status === 400 && other.body && other.body.code === 'invalid-cursor', `pet's cursor given with garden's concept is refused invalid-cursor; got ${other && other.status} ${show(other && other.body).slice(0, 300)}`);
});

test('LK10: refusals: no concept missing-input; a key no node has unknown-node; a superset not-a-concept; malformed inputs invalid-input; a pov unknown-input; a bad cursor invalid-cursor; a visitor 401, a stranger 403; an admin reads what the owner reads', () => {
  refused('missing', 400, 'missing-input', 'concept');
  refused('unknown', 404, 'unknown-node', 'concept');
  refused('superset', 409, 'not-a-concept', 'concept');
  refused('malformed', 400, 'invalid-input', 'concept');
  refused('limit-0', 400, 'invalid-input', 'limit');
  refused('limit-201', 400, 'invalid-input', 'limit');
  refused('pov', 400, 'unknown-input', 'pov');
  refused('bad-cursor', 400, 'invalid-cursor');
  const a = main().a;
  assert(a.req('visitor').status === 401 && a.req('stranger').status === 403, `a visitor gets 401 and a stranger 403; got ${a.req('visitor').status} and ${a.req('stranger').status}`);
  assert(same(ok('admin').sets, ok('pet').sets), 'an admin reads what the owner reads');
});

test('LK11: every answer validates against the declared result; it only reads, signs nothing; the command prints the route\'s body, and its refusal exits 1', () => {
  needDecl();
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-set-links-result-')) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const schema = result && result.schema;
  assert(schema && schema.properties && ANSWER_KEYS.every((key) => schema.properties[key]), `the declared result describes ${ANSWER_KEYS.join(', ')}; got ${show(schema && Object.keys(schema.properties || {}))}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  for (const c of [...CONCEPTS, 'pet-2']) assert(valid(ok(c)), `${c}'s answer validates against the declared result; got ${show(valid.errors).slice(0, 600)}`);
  const { a, before, after } = main();
  const log = after.log.slice(before.log.length);
  assert(log.length > 0 && log.every((e) => e.call === 'read'), `the run opens no write transaction; the log: ${show(log.filter((e) => e.call !== 'read').slice(0, 5))}`);
  assert(show({ nodes: after.nodes, rels: after.rels }) === show({ nodes: before.nodes, rels: before.rels }), 'the graph has the same nodes, properties and relationships');
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
  for (const [c, r, code] of [['cli', 'route-cli', 0], ['cli-refusal', 'route-cli-refusal', 1]]) {
    const cmd = a.cmd(c);
    assert(cmd.code === code, `${c} exits ${code}; got ${cmd.code} ${String(cmd.stderr).slice(-300)}`);
    let body = null;
    try { body = JSON.parse(cmd.stdout); } catch { /* reported below */ }
    assert(body && show(body) === show(a.req(r).body), `${c} prints what ${r} answers; command ${show(body).slice(0, 300)}, route ${show(a.req(r).body).slice(0, 300)}`);
  }
});

test('LK12: one source: list-set-links.js takes setsWalk from ./_conceptParts and targetRefusal from ./_setTarget; delete-set.js takes its target check from ./_setTarget and holds no wiredAsCore of its own; the catalog row, "At a glance" and the skill name the read', () => {
  needDecl();
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  const code = strip(fs.readFileSync(DECL, 'utf8'));
  assert(/require\(\s*['"]\.\/_conceptParts(?:\.js)?['"]\s*\)/.test(code) && /\bsetsWalk\b/.test(code), `list-set-links.js takes setsWalk from ./_conceptParts, so its rows are list-sets' (${ADR} Decision 1, One source)`);
  assert(/require\(\s*['"]\.\/_setTarget(?:\.js)?['"]\s*\)/.test(code) && /\btargetRefusal\b/.test(code), 'list-set-links.js takes targetRefusal from ./_setTarget, delete-set\'s own check');
  assert(/\bisFirmwareLink\b/.test(code) && /\bpeerClaim\b/.test(code) && /\bkindOf\b/.test(code), 'list-set-links.js judges links by _sets.js\'s isFirmwareLink and peerClaim, and kinds by kindOf');
  assert(fs.existsSync(TARGET), `src/operations/catalog/graph/_setTarget.js exists (${ADR} Decision 1)`);
  const del = strip(fs.readFileSync(DELETE_SET, 'utf8'));
  assert(/require\(\s*['"]\.\/_setTarget(?:\.js)?['"]\s*\)/.test(del) && /\btargetRefusal\b/.test(del), 'delete-set.js takes its target check from ./_setTarget');
  assert(!/function\s+wiredAsCore\b/.test(del), 'delete-set.js holds no wiredAsCore of its own');
  const catalog = fs.readFileSync(CATALOG, 'utf8');
  const s1 = catalog.slice(catalog.indexOf('## 1.'), catalog.indexOf('## 2.'));
  const r = s1.split('\n').find((l) => l.startsWith(`| \`${NAME}\` |`)) || '';
  for (const w of ['`concept`', '`limit?`', '`cursor?`', '`kind`', '`core`', '`deleteRefused`', '`links`', '`firmware`', '`peer`', 'tapestry-explorer-change/0009', `Built: \`GET ${ROUTE}\``]) {
    assert(r.includes(w), `the catalog's §1 ${NAME} row names ${w}; got ${show(r.slice(0, 400))}`);
  }
  const counted = OC.countedProblems(catalog, 'Graph reads', [NAME]);
  assert(counted.length === 0, `"At a glance" counts ${NAME} among the graph reads; ${counted.join('; ')}`);
  assert(fs.readFileSync(SKILL, 'utf8').includes(`graph ${NAME}`), `clients/cli/skill/SKILL.md names graph ${NAME}`);
});

test('LK13: a set with more than 10,000 relationships of its own reads too-many-relationships, as delete-set\'s dry run refuses it, and one under the bound reads as before; a holder that is no set reads parentRefused not-a-parent, as unlink-set refuses it', () => {
  needDecl();
  const crowded = (n) => {
    const g = seedGraph();
    const by = (name) => g.state.nodes.find((x) => x.props.tapestryKey === g.keys[name]);
    for (let i = 0; i < n; i += 1) g.state.rels.push({ eid: g.state.nextEid++, type: 'CITES', from: by('Card set C').eid, to: by('Outdoor pets').eid, props: {} });
    // Only an import could make this link: graph link-set refuses a card set as a parent.
    g.state.rels.push({ eid: g.state.nextEid++, type: CT.PROP, from: by('Card set A').eid, to: by('Indoor pets').eid, props: {} });
    return g;
  };
  const wrong = [];
  for (const [n, want] of [[10001, 'too-many-relationships'], [9000, null]]) {
    const g = crowded(n);
    const x = harness(g, tmp('list-set-links-crowded-'), [
      get('links', { concept: g.keys.pet, limit: 200 }),
      { id: 'dry', method: 'POST', url: '/api/tapestry/graph/delete-set', caller: 'owner', body: { set: g.keys['Outdoor pets'], dryRun: true } },
      { id: 'unlink', method: 'POST', url: '/api/tapestry/graph/unlink-set', caller: 'owner', body: { set: g.keys['Indoor pets'], parent: g.keys['Card set A'] } },
    ]);
    const d = x.a.req('links');
    const rows = d.status === 200 ? d.body.data.sets : [];
    const row = rows.find((r) => r.tapestryKey === g.keys['Outdoor pets']);
    if (!row) { wrong.push(`${n}: the read lists Outdoor pets; got ${d.status} ${show(d.body).slice(0, 300)}`); continue; }
    if (row.deleteRefused !== want) wrong.push(`${n} relationships: deleteRefused ${show(want)}; got ${show(row.deleteRefused)}`);
    const code = codeOf(x.a.req('dry').body);
    if (want && code !== want) wrong.push(`${n} relationships: the dry run refuses ${want}; got ${show(code)}`);
    if (!want && code === 'too-many-relationships') wrong.push(`${n} relationships: the dry run takes it`);
    const indoor = rows.find((r) => r.tapestryKey === g.keys['Indoor pets']);
    const card = indoor && indoor.links.find((l) => l.parent === g.keys['Card set A']);
    const pets = indoor && indoor.links.find((l) => l.parent === g.keys.Pets);
    if (!card || card.parentRefused !== 'not-a-parent') wrong.push(`Indoor pets' link from Card set A reads parentRefused not-a-parent; got ${show(card)}`);
    if (!pets || pets.parentRefused !== null) wrong.push(`Indoor pets' link from Pets reads parentRefused null; got ${show(pets)}`);
    const u = codeOf(x.a.req('unlink').body);
    if (u !== 'not-a-parent') wrong.push(`unlink-set of Indoor pets from Card set A refuses not-a-parent; got ${show(u)}`);
  }
  assert(wrong.length === 0, `LK13 (${ADR} Decision 1, the same answer; review 1, Non-blocking 6 and 9): ${wrong.join('; ')}`);
});

test('LK14: supersetOf names the concept headers that point to the node through IS_THE_CONCEPT_FOR: Wolves the wolf header, Mammals the mammal header, a set and a card set none; two headers A to Z by name, each named by its tapestryValue, else its name; the declared row describes it', () => {
  needDecl();
  const { g, k } = main();
  const nameOf = (key) => { const n = g.state.nodes.find((x) => x.props.tapestryKey === key); return n ? n.props.name : null; };
  const wrong = [];
  const want = (got, expect, what) => { if (!same(got, expect)) wrong.push(`${what}: supersetOf ${show(got)}, want ${show(expect)}`); };
  want(row('mammal', 'Wolves').supersetOf, [{ tapestryKey: k.wolf, name: nameOf(k.wolf) }], 'Wolves, the wolf concept\'s superset, which mammal\'s thread reaches');
  want(row('mammal', 'Mammals').supersetOf, [{ tapestryKey: k.mammal, name: nameOf(k.mammal) }], 'Mammals, mammal\'s own superset');
  want(row('pet', 'Pets').supersetOf, [{ tapestryKey: k.pet, name: nameOf(k.pet) }], 'Pets, pet\'s own superset');
  want(row('pet', 'Indoor pets').supersetOf, [], 'Indoor pets, a set');
  want(row('pet', 'Card set A').supersetOf, [], 'Card set A, a card set');
  want(row('mammal', 'Pack animals').supersetOf, [], 'Pack animals, a set');
  // A copy of the seed in which a second header, lupine, also points to Wolves: both, A to Z by name.
  const g2 = seedGraph();
  // lupine's tapestryValue differs from its name: a header is named as list-sets names a holder, its tapestryValue first.
  g2.node('lupine', ['NostrEvent', 'ListHeader', 'ConceptHeader'], { uuid: `39998:${CT.TA}:lupine`, name: 'lupine', tapestryValue: 'Lupus', pubkey: CT.TA, kind: 39998, id: 'cd'.repeat(32), created_at: 1763000000 });
  g2.rel('IS_THE_CONCEPT_FOR', 'lupine', 'Wolves');
  const x = harness(g2, tmp('list-set-links-two-headers-'), [get('mammal', { concept: g2.keys.mammal, limit: 200 }), sets('sets', { concept: g2.keys.mammal, pov: 'everyone', limit: 200 })]);
  const d = x.a.req('mammal');
  if (d.status !== 200) wrong.push(`with two headers, mammal answers 200; got ${d.status} ${show(d.body).slice(0, 300)}`);
  else {
    const wolves = d.body.data.sets.find((r) => r.tapestryKey === g2.keys.Wolves);
    want(wolves && wolves.supersetOf, [{ tapestryKey: g2.keys.lupine, name: 'Lupus' }, { tapestryKey: g2.keys.wolf, name: 'wolf' }], 'Wolves with a second header, lupine, named by its tapestryValue "Lupus" (coalesce(tapestryValue, name), as list-sets\' inside)');
    const listed = x.a.req('sets').body.data.sets.map((r) => r.tapestryKey);
    if (!same(d.body.data.sets.map((r) => r.tapestryKey), listed)) wrong.push('with two headers, the rows are still list-sets\' rows, in its order');
  }
  const child = spawnSync(process.execPath, ['-e', `process.stdout.write('RESULT:' + JSON.stringify(require(${JSON.stringify(DECL)}).result))`], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('list-set-links-result-3-')) });
  const result = JSON.parse((child.stdout || '').split('RESULT:')[1] || 'null');
  const rowSchema = result && result.schema && result.schema.properties && result.schema.properties.sets && result.schema.properties.sets.items;
  const field = rowSchema && rowSchema.properties && rowSchema.properties.supersetOf;
  if (!field || field.type !== 'array' || !(rowSchema.required || []).includes('supersetOf')) wrong.push(`the declared row describes supersetOf as a required array; got ${show(field)} and required ${show(rowSchema && rowSchema.required)}`);
  else if (!field.items || !field.items.properties || !field.items.properties.tapestryKey || !field.items.properties.name) wrong.push(`each supersetOf entry is declared { tapestryKey, name }; got ${show(field.items)}`);
  assert(wrong.length === 0, `LK14 (${ADR3} Decision 4): ${wrong.join('; ')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
