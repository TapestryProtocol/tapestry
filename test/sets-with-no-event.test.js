'use strict';
/**
 * What an owner can count on for a set made with no event, by graph create-set (ADR node-primitives/0001, and ADR
 * graph-operations-foundation/0003 Decision 9):
 *
 *   SN1  the concept's Organization (Sets) lists it, one level under the superset, with its direct and total counts,
 *        and the concept's own counts take in a member only a set holds
 *   SN2  publishing the concept sends its events and nothing for the set or its members
 *   SN3  the set's own page finds it, with this instance's assistant as its author
 *   SN4  installing firmware again keeps the set, its set inside, their members, and every link between them and to the
 *        set concept, still with no event, under a concept of the owner's and under one of firmware's
 *
 * Stack-free: one child process (test/helpers/firmwareInstallE2eChild.js) seeds firmware into an in-memory graph, makes
 * the sets with the real operations, reads them with the pages' own query texts and the real export route, and runs
 * POST /api/firmware/install over them.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { runInstallCase, assertCleanInstall } = require('./helpers/firmwareInstallCases');

const ROOT = path.resolve(__dirname, '..');
const CONCEPT_SETS_PAGE = path.join(ROOT, 'ui/src/pages/concepts/ConceptDag.jsx');
const SET_PAGE = path.join(ROOT, 'ui/src/pages/concepts/SetDetail.jsx');
const COUNTS = path.join(ROOT, 'ui/src/utils/conceptCounts.js');

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
const show = (x) => JSON.stringify(x);

/** The text of the template literal in `file` that holds `anchor`, with nothing interpolated but `hole`. */
function queryAround(file, anchor, hole) {
  const src = fs.readFileSync(file, 'utf8');
  const at = src.indexOf(anchor);
  assert(at >= 0 && src.indexOf(anchor, at + 1) < 0, `${path.basename(file)} holds one query with ${anchor}`);
  const text = src.slice(src.lastIndexOf('`', at) + 1, src.indexOf('`', at));
  assert(text.includes(hole) && !text.split(hole).join('').includes('${'), `the query in ${path.basename(file)} takes ${hole} alone; got ${text}`);
  return text;
}

let CASE = null;
async function theCase() {
  if (!CASE) {
    const queries = {
      sets: queryAround(CONCEPT_SETS_PAGE, '-[:IS_THE_CONCEPT_FOR]->(sup:Superset)', '${uuid}'),
      setPage: queryAround(SET_PAGE, 'RETURN s.uuid AS uuid, s.name AS name, s.pubkey AS author', '${decodedSetUuid}'),
      counts: (await import(pathToFileURL(COUNTS).href)).conceptCountsCypher(),
    };
    CASE = runInstallCase({ safetyOn: true, initialMode: 'sets-with-no-event', queries });
    assert(CASE.made, `the child made the sets; got ${show(CASE).slice(0, 800)}`);
  }
  return CASE;
}

test('SN1: Organization (Sets) lists a set made with no event with its direct and total counts, and the concept counts a member only a set holds', async () => {
  const { own, before, after } = (await theCase()).made;
  const row = (uuid) => after.sets.find((r) => r.uuid === uuid);
  const picked = (r) => r && { name: r.name, depth: Number(r.depth), direct: Number(r.directCount), total: Number(r.totalCount) };
  assert(show(picked(row(own.outer))) === show({ name: 'Outer Set', depth: 1, direct: 2, total: 3 }), `the set, one level down, with 2 direct and 3 in all; got ${show(after.sets)}`);
  assert(show(picked(row(own.inner))) === show({ name: 'Inner Set', depth: 2, direct: 1, total: 1 }), `the set inside it, two levels down, with 1; got ${show(after.sets)}`);
  assert(Number(row(own.superset).directCount) === 0 && Number(row(own.superset).totalCount) === 3, `the superset holds none itself and 3 in all; got ${show(row(own.superset))}`);
  assert(Number(before.counts.elementCount) === 0 && Number(before.counts.setCount) === 1, `before, no element and the superset alone; got ${show(before.counts)}`);
  assert(Number(after.counts.elementCount) === 3 && Number(after.counts.setCount) === 3, `the concept's own counts: 3 elements and 3 sets; got ${show(after.counts)}`);
});

test('SN2: publishing a concept sends its events, and nothing for a set made with no event or its members', async () => {
  const { own, before, after, setHasId } = (await theCase()).made;
  assert(setHasId === false, 'the set has no event id');
  assert(after.exported.status === 200 && after.exported.addresses.includes(own.header) && after.exported.addresses.includes(own.superset),
    `the concept's header and superset are sent; got ${show(after.exported)}`);
  for (const address of [own.outer, own.inner, ...own.members]) {
    assert(!after.exported.addresses.includes(address), `nothing is sent for ${address}; got ${show(after.exported)}`);
  }
  assert(after.exported.asked.length > 0 && after.exported.asked.every((id) => /^[0-9a-f]{64}$/.test(id)), `the relay is asked for signed events' ids alone; got ${show(after.exported.asked)}`);
  assert(show(after.exported) === show(before.exported), `the same events as before the sets were made; got ${show(after.exported)} and ${show(before.exported)}`);
});

test('SN3: a set\'s own page finds a set made with no event, with the assistant as its author', async () => {
  const { taPub, made: { own, after } } = await theCase();
  const [row] = after.setPage;
  assert(after.setPage.length === 1 && row.uuid === own.outer && row.name === 'Outer Set' && row.author === taPub && row.nodeLabels.includes('Set') && !row.nodeLabels.includes('NostrEvent'),
    `the page's query finds the set; got ${show(after.setPage)}`);
});

test('SN4: installing firmware again keeps sets made with no event, their members and each link, under the owner\'s concept and under firmware\'s', async () => {
  const out = await theCase();
  assertCleanInstall(out, 'reinstall over sets with no event', { expectList: out.body && out.body.list && out.body.list.state });
  const { taPub, snapshot, made: { own, firmware } } = out;
  const node = (id) => snapshot.nodes.find((n) => n.id === id);
  const linked = (from, type, to) => snapshot.rels.filter((r) => r.from === from && r.type === type && r.to === to).length === 1;
  for (const [whose, m] of [['the owner\'s concept', own], ['firmware\'s concept', firmware]]) {
    for (const address of [m.outer, m.inner, ...m.members]) {
      assert(node(address) && !node(address).labels.includes('NostrEvent'), `${whose}: ${address} is there, still with no event; got ${show(node(address))}`);
    }
    for (const [from, type, to] of [
      [m.superset, 'IS_A_SUPERSET_OF', m.outer], [m.outer, 'IS_A_SUPERSET_OF', m.inner],
      [m.outer, 'HAS_ELEMENT', m.members[0]], [m.outer, 'HAS_ELEMENT', m.members[1]], [m.inner, 'HAS_ELEMENT', m.members[2]],
      [`39999:${taPub}:set-superset`, 'HAS_ELEMENT', m.outer], [`39999:${taPub}:set-superset`, 'HAS_ELEMENT', m.inner],
    ]) assert(linked(from, type, to), `${whose}: the link ${from} ${type} ${to} is there once`);
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}\n        ${(err && err.message) || err}`);
      fail++;
    }
  }
  console.log(`\nsets-with-no-event: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
