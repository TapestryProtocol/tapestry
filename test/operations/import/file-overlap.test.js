'use strict';
/**
 * import file — nothing that's already here, and all or nothing. Run by test/operations.test.js.
 *   Story: engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.md (AC5, AC6, AC7)
 *   ADR:   engineering-team/decisions/firmware-from-file/0002-import-a-tapestry-file.md (Decisions 2, 5, 6, 9)
 *   Plan:  engineering-team/stories/firmware-from-file/2-import-a-tapestry-file.test-plan.md
 *
 * Stack-free, as file-round-trip.test.js: world A's file of the extended "Widgets and Gadgets" dummy
 * (test/helpers/fileImportFixtures.js; generic made-up data, never the real firmware), imported into instance B
 * (firmware under its own key) or back into world A. The fake graph's failures (test/helpers/cypherGraphFake.js) put
 * another transaction's node in place just after the import takes the concept lock (meanwhile), and fail one write
 * partway through the import's transaction (failWrite).
 *
 *   FO1  [AC5] the same file again into B is refused 409 already-here, naming each of B's own nodes it would overlap
 *        with its key and name; the graph is as the first import left it; a dry run of it is refused too
 *   FO2  [AC5] the file back into world A, which made it, is refused already-here, and A's graph is unchanged
 *   FO3  [AC5] B holding one own node at one of the file's addresses (its own widget header) refuses the file, naming
 *        that node, its key and name, and no other; unchanged
 *   FO4  [AC5, Decision 5] a bare placeholder at one of the file's addresses counts: refused, unchanged
 *   FO5  [AC5, AC7, Decision 5] another author's node already here (alice's cat header, B holding her cat concept) is
 *        reused: no second node, its key and properties as they were, reported already-here-reused and counted; the
 *        file's relationship to it and its {{KEY:…}} link name the node already here; its own links aren't doubled;
 *        the change entry's nodes-reused names it and nodes-added doesn't
 *   FO6  [Decision 6] a number the file doesn't name in integers is written as the driver sends it, not as an
 *        integer; a tag's value3 and value4 are written
 *   FO7  [Decision 2 step 8] a node of B's own arriving at a file address after the dry-run read and before the write
 *        is caught inside the transaction: already-here, and the graph holds that node and nothing of the import's
 *   FO8  [AC6] a failure at the change entry, after the nodes and relationships were written in the transaction,
 *        leaves nothing behind
 *   FO9  [AC6] a failure at one tag write partway through leaves nothing behind
 */

const S = require('../../helpers/graphOpsSuite');
const X = require('../../helpers/exportFixtures');
const F = require('../../helpers/importFixtures');
const D = require('../../helpers/fileExportFixtures');
const I = require('../../helpers/fileImportFixtures');
const E = require('../../helpers/cypherEngine');

const { assert } = S;
const show = (x) => String(S.show(x));
const { test, run } = S.makeSuite('operations: import file — nothing already here, and all or nothing');
const { post, P, B } = I;

function answered(r, id) {
  const x = r.req(id);
  assert(x.status === 200 && x.body && x.body.success === true, `${id} answers 200 with success; got ${x.status} ${show(x.body).slice(0, 900)}`);
  return x.body.data;
}
function refused(r, id, status, code) {
  const x = r.req(id);
  assert(x.status === status && x.body && x.body.success === false && x.body.code === code, `${id} is refused ${status} ${code}; got ${x.status} ${show(x.body).slice(0, 700)}`);
  return x.body;
}
/** The last transaction in the fake graph's log: its statements and how it ended. */
function lastTransaction(s) {
  const log = s.log || [];
  const end = log.map((x) => x.call).lastIndexOf('rollback');
  if (end < 0) return null;
  const start = log.slice(0, end).map((x) => x.call).lastIndexOf('begin');
  return { statements: log.slice(start + 1, end), end: log[end] };
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    I.needDecl();
    const ex = await I.exported();
    const doc = ex.doc;
    const bytes = Buffer.from(ex.text, 'utf8');
    const here = I.hereOf(doc, B);
    const b = I.worldB();
    const fresh = () => I.copy(b.state);
    const common = { ownEvents: b.ownEvents };

    // FO1: twice.
    const first = I.runB({ ...common, state: fresh(), label: 'import-file-o1', requests: [post('first', 'owner', bytes)] });
    const afterFirst = first.state();
    const again = I.runB({ ...common, file: first.file, label: 'import-file-o1b', requests: [post('again-dry', 'owner', bytes, { dryRun: true }), post('again', 'owner', bytes)] });

    // FO2: back into world A.
    const aState = I.copy(ex.ext.state);
    const intoA = I.runA({ state: I.copy(aState), ownEvents: ex.ext.d.ownEvents, requests: [post('into-a', 'owner', bytes)] });

    // FO3: B already holds its own widget header.
    const oneState = fresh();
    const widgetKey = await X.eventlessNode(oneState, { uuid: `39998:${B}:widget`, kind: 39998, labels: ['ListHeader', 'ConceptHeader'], name: 'widget', tags: [['d', 'widget'], ['name', 'widget']], author: B });
    const one = I.runB({ ...common, state: I.copy(oneState), label: 'import-file-o3', requests: [post('one', 'owner', bytes)] });

    // FO4: a bare placeholder at gadget's superset's address.
    const phState = fresh();
    E.run(phState, 'CREATE (n:NostrEvent:TapestryNode {uuid: $u, kind: 39999, pubkey: $pk}) SET n.tapestryKey = randomUUID() RETURN n.uuid AS u', { u: `39999:${B}:gadget-superset`, pk: B });
    const ph = I.runB({ ...common, state: I.copy(phState), label: 'import-file-o4', requests: [post('ph', 'owner', bytes)] });

    // FO5 and FO6: alice's cat already here, and a file that relates to it and links it.
    const withCat = I.worldB({ withCat: true });
    const catAddr = ex.ext.addr.catHeader;
    const cog = D.neutral(ex.ext.addr.cog);
    const variant = I.copy(doc);
    variant.relationships.push({ type: 'CITES', from: cog, to: catAddr, properties: { rank: 4, score: 2.5 }, integers: [] });
    variant.nodes.find((n) => n.address === cog).tags.push(['summary', `like [the cat](tapestry:{{KEY:${catAddr}}})`, 'one', 'two', 'three', 'four']);
    const catBefore = I.copy(I.nodeAt(withCat.state, catAddr));
    const reuseBefore = I.copy(withCat.state);
    const reuse = I.runB({ ownEvents: withCat.ownEvents, state: I.copy(withCat.state), label: 'import-file-o5', requests: [post('reuse', 'owner', I.bytesOf(variant))] });

    // FO7: B's own widget header arrives just after the import takes the concept lock (Decision 2, step 8.1).
    const mwState = fresh();
    mwState.failures = {
      meanwhile: [{
        match: `39998:${B}:concept-header`, query: 'tapestryLock',
        add: [{ labels: ['ListHeader', 'ConceptHeader'], props: { uuid: `39998:${B}:widget`, kind: 39998, pubkey: B, name: 'widget', tapestryValue: 'widget' } }],
      }],
    };
    const mw = I.runB({ ...common, state: I.copy(mwState), label: 'import-file-o7', requests: [post('mw', 'owner', bytes)] });

    // FO8 and FO9: a write fails partway through.
    const failAt = (match, label) => { const s = fresh(); s.failures = { failWrite: [{ match }] }; return I.runB({ ...common, state: s, label, requests: [post('fail', 'owner', bytes)] }); };
    const failEntry = failAt('import file', 'import-file-o8');
    const failTag = failAt('a toothed wheel', 'import-file-o9');

    return {
      ex, doc, bytes, here, b, first, afterFirst, again, afterAgain: again.state(), aState, intoA, afterA: intoA.state(),
      oneState, widgetKey, one, afterOne: one.state(), phState, ph, afterPh: ph.state(),
      withCat, catAddr, catBefore, reuseBefore, variant, reuse, afterReuse: reuse.state(),
      mwState, mw, afterMw: mw.state(), failEntry, afterFailEntry: failEntry.state(), failTag, afterFailTag: failTag.state(),
    };
  })();
  return MAIN;
}

test('FO1 [AC5, Decision 5]: the same file again is refused already-here, naming each own node it overlaps with its key and name; nothing changes; a dry run of it is refused too', async () => {
  const { first, again, afterFirst, afterAgain, doc, here } = await main();
  answered(first, 'first');
  const body = refused(again, 'again', 409, 'already-here');
  const said = show(body);
  const own = doc.nodes.filter((n) => n.address.includes(P)).map((n) => here(n.address));
  assert(own.length === 31, `setup: the file holds 31 of the instance's own nodes; got ${own.length}`);
  const unnamed = own.filter((a) => !said.includes(a));
  assert(!unnamed.length, `the refusal names each of the ${own.length} own nodes already here (up to fifty); it misses ${show(unnamed.slice(0, 5))}`);
  const widget = `39998:${B}:widget`;
  assert(said.includes(I.keyAt(afterFirst, widget)) && said.includes('widget'), `it names each with its key and name: widget's header, ${I.keyAt(afterFirst, widget)}`);
  assert(/Nothing was imported\.\s*$/.test(String(body.error)), `it ends "Nothing was imported."; got ${String(body.error).slice(-120)}`);
  refused(again, 'again-dry', 409, 'already-here');
  assert(F.sameGraph(afterFirst, afterAgain), `the graph is as the first import left it; differs: ${show(F.graphDiff(afterFirst, afterAgain))}`);
  assert(I.importEntries(afterAgain).length === 1, 'still one import file entry, the first\'s');
});

test('FO2 [AC5]: the file back into the instance that made it is refused already-here, and its graph is unchanged', async () => {
  const { intoA, aState, afterA, ex } = await main();
  const body = refused(intoA, 'into-a', 409, 'already-here');
  assert(show(body).includes(ex.ext.addr.sprocket), `it names Sprocket, already here at ${ex.ext.addr.sprocket}`);
  assert(F.sameGraph(aState, afterA), `world A's graph is unchanged; differs: ${show(F.graphDiff(aState, afterA))}`);
  assert(I.importEntries(afterA).length === 0, 'no change entry');
});

test('FO3 [AC5]: one own node already at one of the file\'s addresses refuses the file, naming that node alone', async () => {
  const { one, oneState, afterOne, widgetKey } = await main();
  const body = refused(one, 'one', 409, 'already-here');
  const said = show(body);
  assert(said.includes(`39998:${B}:widget`) && said.includes(widgetKey) && said.includes('widget'), `it names B's widget header, its key ${widgetKey} and its name; got ${said.slice(0, 600)}`);
  assert(!said.includes(`39998:${B}:gadget`), `it names nothing that isn't here, such as gadget's header; got ${said.slice(0, 600)}`);
  assert(F.sameGraph(oneState, afterOne), `the graph is unchanged; differs: ${show(F.graphDiff(oneState, afterOne))}`);
});

test('FO4 [AC5, Decision 5]: a bare placeholder at one of the file\'s addresses counts as already here', async () => {
  const { ph, phState, afterPh } = await main();
  const body = refused(ph, 'ph', 409, 'already-here');
  assert(show(body).includes(`39999:${B}:gadget-superset`), `it names the placeholder's address; got ${show(body).slice(0, 500)}`);
  assert(F.sameGraph(phState, afterPh), `the graph is unchanged; differs: ${show(F.graphDiff(phState, afterPh))}`);
});

test('FO5 [AC5, AC7, Decision 5]: another author\'s node already here is reused, not doubled, and named; the file\'s relationship and link to it reach the node already here', async () => {
  const { reuse, afterReuse, catAddr, catBefore, variant, here } = await main();
  const data = answered(reuse, 'reuse');
  const cats = F.nodesAt(afterReuse, catAddr).filter((n) => !n.labels.includes('NostrEventTag'));
  assert(cats.length === 1 && cats[0].props.tapestryKey === catBefore.props.tapestryKey, `one node at alice's cat header's address, the one already here; got ${cats.length}`);
  assert(I.canon(cats[0].props) === I.canon(catBefore.props) && show([...cats[0].labels].sort()) === show([...catBefore.labels].sort()), 'its labels and properties are as they were');
  const rep = I.reportsOf(data, 'already-here-reused');
  assert(rep.length === 1 && show(rep[0]).includes(catAddr), `reported already-here-reused, naming it; got ${show(rep)}`);
  assert(data.counts && data.counts.reused === 1, `counts.reused is 1; got ${show(data.counts)}`);
  const cog = here(variant.nodes.find((n) => /:cog-/.test(n.address)).address);
  assert(I.relsBetween(afterReuse, cog, 'CITES', catAddr).length === 1, 'Cog CITES the cat header already here, once');
  const summary = I.tagsAt(afterReuse, cog).find((t) => t[0] === 'summary');
  assert(summary && summary[1] === `like [the cat](tapestry:${catBefore.props.tapestryKey})`, `Cog's link to the cat names the key of the node already here; got ${show(summary)}`);
  const own = F.relsOf(afterReuse, { type: 'IS_THE_CONCEPT_FOR' }).filter((r) => r.fromNode && r.fromNode.props.uuid === catAddr);
  assert(own.length === 1, `the cat header's own link to its superset, which the file reports left out, isn't doubled; got ${own.length}`);
  const entry = I.importEntries(afterReuse)[0];
  assert(entry, 'one import file entry');
  const reused = entry.changes.filter((c) => c.change === 'nodes-reused');
  assert(reused.length === 1 && reused[0].count === 1 && show(reused[0].nodes) === show([catBefore.props.tapestryKey]), `nodes-reused names the cat header's key; got ${show(reused)}`);
  const added = entry.changes.find((c) => c.change === 'nodes-added');
  assert(added && added.count === variant.nodes.length - 1 && !(added.nodes || []).includes(catBefore.props.tapestryKey), `nodes-added counts the ${variant.nodes.length - 1} new nodes, not the reused one; got ${show(added).slice(0, 300)}`);
});

test('FO6 [Decision 6]: a number the file doesn\'t name in integers is written as the driver sends one, not as an integer; a tag\'s value3 and value4 are written', async () => {
  const { reuse, afterReuse, catAddr, variant, here } = await main();
  answered(reuse, 'reuse');
  const cog = here(variant.nodes.find((n) => /:cog-/.test(n.address)).address);
  const r = I.relsBetween(afterReuse, cog, 'CITES', catAddr)[0];
  assert(r, 'setup: Cog CITES the cat');
  assert(r.props.rank === 4 && !E.isStoredInt(r.props.rank), `rank, 4, not named in integers, is written as a plain number (a float once the driver sends it); got ${show(r.props.rank)}`);
  assert(r.props.score === 2.5, `score is 2.5; got ${show(r.props.score)}`);
  const summary = I.tagsAt(afterReuse, cog).find((t) => t[0] === 'summary');
  assert(summary && show(summary.slice(2)) === show(['one', 'two', 'three', 'four']), `the six-long tag keeps value1 to value4; got ${show(summary)}`);
});

test('FO7 [Decision 2 step 8]: an own node arriving at a file address before the write is caught inside the transaction; nothing of the import\'s remains', async () => {
  const { mw, afterMw, mwState } = await main();
  const fired = (afterMw.log || []).some((x) => x.call === 'meanwhile');
  assert(fired, 'setup: the other transaction committed its node just as the import took the concept lock (Decision 2, step 8.1); the lock was never taken');
  const body = refused(mw, 'mw', 409, 'already-here');
  assert(show(body).includes(`39998:${B}:widget`), `it names the node that arrived; got ${show(body).slice(0, 500)}`);
  const beforeCount = F.live(mwState).length;
  const nowCount = F.live(afterMw).length;
  assert(nowCount === beforeCount + 1, `the graph holds what it held, plus the node that arrived; ${beforeCount} then ${nowCount}`);
  assert(F.nodesAt(afterMw, `39998:${B}:widget`).length === 1 && !F.nodesAt(afterMw, `39998:${B}:gadget`).length, 'the arrived widget header alone; nothing of the import\'s');
  assert(I.importEntries(afterMw).length === 0, 'no change entry');
});

for (const [id, what, key, state] of [
  ['FO8', 'the change entry, after the nodes and relationships were written', 'failEntry', 'afterFailEntry'],
  ['FO9', 'one tag write, partway through', 'failTag', 'afterFailTag'],
]) {
  test(`${id} [AC6, Decision 2 step 8]: a failure at ${what} leaves nothing behind`, async () => {
    const m = await main();
    const r = m[key], after = m[state];
    const x = r.req('fail');
    assert(x.status !== 200 && x.body && x.body.success === false, `the import fails, in words; got ${x.status} ${show(x.body).slice(0, 400)}`);
    const tx = lastTransaction(after);
    assert(tx, 'setup: a transaction began and was rolled back (the fake graph\'s failWrite fired)');
    const wrote = tx.statements.filter((s) => s.call === 'tx.run' && s.kind === 'write' && /\bCREATE\b/.test(s.query) && !/GraphChange/.test(s.query));
    assert(wrote.length >= 1, `the failure came after the import had begun writing in its transaction, so this isn't vacuous; its statements: ${show(tx.statements.map((s) => s.query.slice(0, 60))).slice(0, 600)}`);
    assert(F.sameGraph(m.b.state, after), `nothing the import began remains; differs: ${show(F.graphDiff(m.b.state, after))}`);
    assert(I.importEntries(after).length === 0, 'no change entry');
  });
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
