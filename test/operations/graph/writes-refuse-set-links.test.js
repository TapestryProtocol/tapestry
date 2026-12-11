'use strict';
/**
 * graph delete-node and graph update-node refuse a set-link node firmware installed — its own suite, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.md (AC1–AC8)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0119-writes-refuse-firmware-set-links.md (Decisions
 *          1–4)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.test-plan.md
 *
 * Stack-free: test/helpers/seedFirmwareFixtures.js's harness, the real catalog over the cypher engine. INSTALLED is the
 * graph a first lifecycle seed-firmware run leaves over a copy of firmware/active. Each later run starts from a copy of
 * it: REFUSE calls both writes on its set-link nodes and on a firmware element, then seed-firmware again; ADDED first
 * makes one set-link node an element of relationship with graph add-to-concept; ALIKE adds look-alikes and calls both
 * writes on them.
 *
 *   WR1 graph delete-node of each of the 22 is refused firmware-node, in a firmware element's words with the set's file
 *   WR2 graph update-node of one is refused firmware-node for a rename, a description, fields, the name it has and
 *       another concept
 *   WR3 nothing changed: the 22 are as they were, no entry is recorded, and seed-firmware finds every node unchanged
 *   WR4 after add-to-concept wrote a json tag on one, both writes still refuse it
 *   WR5 a look-alike is never refused firmware-node, and graph delete-node deletes the one with no record (guard)
 *   WR6 K.firmwareSetLinkOf: the set's file for each of the 22, null for each look-alike, and a read only where needed
 *   WR7 the words the declarations and the catalog give agents
 *   WR8 the statements each call makes: U1 only on a node with a set link's record (review 119, finding 1)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const F = require('../../helpers/seedFirmwareFixtures');

const { ROOT, assert, show, tmp } = S;
const { TA } = F;
const { OWNER } = S;
const { test, run } = S.makeSuite('operations: graph delete-node and update-node refuse a set-link node firmware installed');

const DELETE = '/api/tapestry/graph/delete-node';
const UPDATE = '/api/tapestry/graph/update-node';
const ADD = '/api/tapestry/graph/add-to-concept';
const DEL_DECL = path.join(ROOT, 'src/operations/catalog/graph/delete-node.js');
const UPD_DECL = path.join(ROOT, 'src/operations/catalog/graph/update-node.js');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const TASK_ID = /\b[A-Z]\d+\.\d+/g;
const LETTER = ['nodeFrom', 'nodeTo', 'relationshipType'];
const OTHER_AUTHOR = 'ef'.repeat(32);
const SET_LINKS = /installed for (one of )?its sets' links/;
/** The middle of update-node's refusal of a set-link node for any call but a rename (ADR 0119 Decision 3, review 119 finding 2). */
const WHOLE = "the whole node is firmware's: its name, its tags and any JSON on it.";

const post = (id, url, body) => ({ id, method: 'POST', url, caller: 'owner', body });
const err = (body) => String(body && body.error);
const labelOf = (n) => `"${n.props.tapestryValue || n.props.name}" (${n.props.uuid})`;
const fileOf = (n) => JSON.parse(n.props.cameFrom).address;
/** `text` with every `from` put as `to`, for each [from, to]. */
const swap = (text, pairs) => pairs.reduce((t, [from, to]) => t.split(from).join(to), String(text));
/** The live nodes a run left with a relationshipType tag: the set-link nodes. */
const linksOf = (s) => F.live(s).filter((n) => F.tagsOf(s, n).some((t) => t[0] === 'relationshipType'));
/** What a node is, for "nothing changed": its labels, properties, tags and relationships. */
const shapeOf = (s, n) => show({ labels: [...n.labels].sort(), props: n.props, tags: F.tagsOf(s, n), out: F.relsOf(s, { from: n.props.tapestryKey }).map((r) => [r.type, r.toNode && r.toNode.props.tapestryKey]).sort(), into: F.relsOf(s, { to: n.props.tapestryKey }).map((r) => [r.type, r.fromNode && r.fromNode.props.tapestryKey]).sort() });

// ── INSTALLED ──
let INSTALLED = null;
function installedRun() {
  if (INSTALLED) return INSTALLED;
  INSTALLED = (async () => {
    F.needDecl();
    const fa = F.copyFirmware({}, { label: 'wr-fa-' });
    const a = F.runSeed({ firmwareDir: fa, label: 'wr-installed-', requests: [F.seed('a1', 'owner')] });
    F.data(a, 'a1');
    const s = a.state();
    const links = linksOf(s);
    assert(links.length === 22, `setup: firmware v1.0.0 leaves 22 set-link nodes; got ${links.length}`);
    // A firmware element: a node whose record names an element file, at the address install gives it.
    const element = F.live(s).find((n) => typeof n.props.cameFrom === 'string' && /^concepts\/[^/]+\/elements\/[^/]+\.json$/.test(fileOf(n)) && !F.tagsOf(s, n).some((t) => t[0] === 'relationshipType'));
    assert(element, 'setup: the install leaves a firmware element');
    const relationship = F.live(s).find((n) => n.props.uuid === `39998:${TA}:relationship`);
    assert(relationship, "setup: the install leaves relationship's header");
    // A firmware concept the set-link nodes aren't elements of (review 119, finding 3).
    const otherConcept = F.live(s).find((n) => n.labels.includes('ConceptHeader') && /^39998:/.test(String(n.props.uuid)) && !/:(relationship|word)$/.test(n.props.uuid));
    assert(otherConcept, 'setup: the install leaves a firmware concept other than relationship and word');
    return { fa, s, links, element, relationship, otherConcept };
  })();
  return INSTALLED;
}

// ── REFUSE ──
let REFUSE = null;
function refuseRun() {
  if (REFUSE) return REFUSE;
  REFUSE = (async () => {
    const { fa, s, links, element, otherConcept } = await installedRun();
    const first = links[0];
    // The updates go first, so that before the build a delete that takes the node leaves them something to refuse.
    const requests = [
      post('uName', UPDATE, { node: first.props.tapestryKey, name: 'a name of my own' }),
      post('uDesc', UPDATE, { node: first.props.tapestryKey, description: 'a note of my own' }),
      post('uFields', UPDATE, { node: first.props.tapestryKey, fields: { note: 'mine' } }),
      post('uSame', UPDATE, { node: first.props.tapestryKey, name: first.props.tapestryValue || first.props.name }),
      post('uTolerate', UPDATE, { node: first.props.tapestryKey, description: 'a note of my own', tolerate: true }),
      post('uConcept', UPDATE, { node: first.props.tapestryKey, description: 'a note of my own', concept: otherConcept.props.tapestryKey }),
      post('feDel', DELETE, { node: element.props.tapestryKey }),
      ...links.map((n, i) => post(`d${i}`, DELETE, { node: n.props.tapestryKey })),
      post('feName', UPDATE, { node: element.props.tapestryKey, name: 'a name of my own' }),
      F.seed('a2', 'owner'),
    ];
    const a = F.runSeed({ state: s, firmwareDir: fa, label: 'wr-refuse-', requests });
    return { a, after: a.state() };
  })();
  return REFUSE;
}

// ── ADDED ──
let ADDED = null;
function addedRun() {
  if (ADDED) return ADDED;
  ADDED = (async () => {
    const { fa, s, links, relationship } = await installedRun();
    const n = links[1];
    const a = F.runSeed({ state: s, firmwareDir: fa, label: 'wr-added-', requests: [
      post('add', ADD, { node: n.props.tapestryKey, concept: relationship.props.tapestryKey, tolerate: true }),
      post('uDesc', UPDATE, { node: n.props.tapestryKey, description: 'a note of my own', tolerate: true }),
      post('uName', UPDATE, { node: n.props.tapestryKey, name: 'a name of my own', tolerate: true }),
      post('del', DELETE, { node: n.props.tapestryKey }),
    ] });
    return { a, n, after: a.state() };
  })();
  return ADDED;
}

// ── ALIKE ──
/**
 * INSTALLED with look-alikes of the first set-link node, each an element of what it is an element of:
 *   alike       its name, tags (d aside) and author, no record
 *   theirs      the same with its whole record, by another author
 *   otherFile   the same with a record whose cameFrom names a path no set file of the firmware has
 *   oldSet      labelled Set, with the first's whole record and tags
 *   recordOnly  the first's name and whole record, the assistant's, with none of the three letter tags
 *   twoTags     the same with nodeFrom and relationshipType and no nodeTo
 *   noInstalled the assistant's, with the three tags and cameFrom alone (review 119, finding 4)
 *   ownerRec    the whole record and tags, under the owner's key: an author the writes take for the instance's own
 */
let ALIKE = null;
function alikeState() {
  if (ALIKE) return ALIKE;
  ALIKE = (async () => {
    const { fa, s: s0, links } = await installedRun();
    const s = JSON.parse(JSON.stringify(s0));
    const first = F.byKey(s, links[0].props.tapestryKey);
    const tags = F.tagsOf(s, first);
    const parents = F.relsOf(s, { to: first.props.tapestryKey, type: 'HAS_ELEMENT' }).map((r) => r.fromNode);
    assert(parents.length > 0, 'setup: the first set-link node is an element of something');
    const record = { cameFrom: first.props.cameFrom, installed: first.props.installed };
    const make = (id, { author = TA, props = {}, labels = [...first.labels], without = [] } = {}) => {
      const d = crypto.randomBytes(8).toString('hex');
      const n = F.addNode(s, labels, { uuid: `39999:${author}:${d}`, kind: 39999, pubkey: author, name: first.props.name, created_at: first.props.created_at, ...props });
      F.addTagNodes(s, n, tags.filter((t) => !without.includes(t[0])).map((t) => (t[0] === 'd' ? ['d', d] : t)));
      for (const p of parents) F.addRel(s, p, 'HAS_ELEMENT', n);
      return [id, n.props.tapestryKey];
    };
    const otherRecord = { ...record, cameFrom: JSON.stringify({ ...JSON.parse(record.cameFrom), address: 'concepts/no-such-concept/sets/no-such-set.json' }) };
    const keys = Object.fromEntries([
      make('alike'),
      make('theirs', { author: OTHER_AUTHOR, props: record }),
      make('otherFile', { props: otherRecord }),
      make('oldSet', { props: record, labels: [...first.labels, 'Set'] }),
      make('recordOnly', { props: record, without: LETTER }),
      make('twoTags', { props: record, without: ['nodeTo'] }),
      make('noInstalled', { props: { cameFrom: record.cameFrom } }),
      make('ownerRec', { author: OWNER, props: record }),
    ]);
    const dir = tmp('wr-alike-');
    const file = path.join(dir, 'graph.json');
    fs.writeFileSync(file, JSON.stringify(s));
    return { fa, s, file, keys, first };
  })();
  return ALIKE;
}

let ALIKE_RUN = null;
function alikeRun() {
  if (ALIKE_RUN) return ALIKE_RUN;
  ALIKE_RUN = (async () => {
    const { fa, s, keys } = await alikeState();
    const ids = Object.keys(keys);
    const a = F.runSeed({ state: s, firmwareDir: fa, label: 'wr-alike-run-', requests: [
      ...ids.map((id) => post(`u-${id}`, UPDATE, { node: keys[id], name: 'a name of my own' })),
      ...ids.map((id) => post(`d-${id}`, DELETE, { node: keys[id] })),
    ] });
    return { a, ids, keys, after: a.state() };
  })();
  return ALIKE_RUN;
}

/**
 * STATEMENTS, over ALIKE (review 119, finding 1): an update with a description and a delete of alike, then of the first
 * set-link node, one transaction each, read from the state's log → [{ id, end, q: [one-line statements] }].
 */
let STATEMENTS = null;
function statementsRun() {
  if (STATEMENTS) return STATEMENTS;
  STATEMENTS = (async () => {
    const { fa, s, keys, first } = await alikeState();
    const calls = [
      post('u-alike', UPDATE, { node: keys.alike, description: 'a note of my own' }),
      post('d-alike', DELETE, { node: keys.alike }),
      post('u-link', UPDATE, { node: first.props.tapestryKey, description: 'a note of my own' }),
      post('d-link', DELETE, { node: first.props.tapestryKey }),
    ];
    const a = F.runSeed({ state: { ...s, log: [] }, firmwareDir: fa, label: 'wr-statements-', requests: calls });
    const txs = [];
    let cur = null;
    for (const e of a.state().log || []) {
      if (e.call === 'begin') cur = [];
      else if (e.call === 'commit' || e.call === 'rollback') { if (cur) txs.push({ end: e.call, q: cur }); cur = null; } else if (cur) cur.push(String(e.query || ''));
    }
    return { a, calls, txs };
  })();
  return STATEMENTS;
}

/** K.firmwareSetLinkOf over ALIKE's graph, each node read with U0 first, the reads after it counted. */
let HELPER = null;
function helperRun() {
  if (HELPER) return HELPER;
  HELPER = (async () => {
    const { fa, file, keys } = await alikeState();
    const { links, element } = await installedRun();
    const cases = { ...keys, element: element.props.tapestryKey, ...Object.fromEntries(links.map((n, i) => [`link${i}`, n.props.tapestryKey])) };
    const dir = path.dirname(file);
    const child = spawnSync(process.execPath, ['-e', `
      const G = require(${JSON.stringify(path.join(ROOT, 'test/helpers/graphFake.js'))});
      const K = require(${JSON.stringify(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'))});
      const N = require(${JSON.stringify(path.join(ROOT, 'src/operations/catalog/graph/_nodes.js'))});
      const fake = G.fakeGraph(${JSON.stringify(file)});
      const cases = ${JSON.stringify(cases)};
      (async () => {
        const out = { has: typeof K.firmwareSetLinkOf, got: {} };
        if (out.has === 'function') {
          for (const [id, key] of Object.entries(cases)) {
            const reads = [];
            const read = (cypher, params) => { reads.push(String(cypher)); return fake.read(cypher, params); };
            const [row] = await fake.read(N.U0, { key });
            let file;
            try { file = await K.firmwareSetLinkOf(read, key, row.n); } catch (e) { file = 'threw: ' + e.message; }
            out.got[id] = { file, reads };
          }
        }
        process.stdout.write('RESULT:' + JSON.stringify(out));
      })().catch((e) => { process.stdout.write('RESULT:' + JSON.stringify({ error: String(e && e.stack || e) })); });
    `], { cwd: ROOT, encoding: 'utf8', env: F.envFor(dir, { firmwareDir: fa }), maxBuffer: 64 * 1024 * 1024 });
    const line = (child.stdout || '').split('RESULT:')[1];
    assert(line, `the helper's child answered nothing: ${(child.stderr || '').slice(-600)}`);
    const out = JSON.parse(line);
    assert(!out.error, `the helper's child failed: ${out.error}`);
    return { out, links };
  })();
  return HELPER;
}

/** A refusal's body, asserting 409 firmware-node on input node. */
function firmwareNode(a, id) {
  const body = F.refused(a, id, 409, 'firmware-node');
  assert(body.input === 'node', `${id}: names input node; got ${show(body)}`);
  return err(body);
}

// ── AC1 ──
test('WR1 [AC1; Decision 2]: graph delete-node of each of the 22 set-link nodes is refused 409 firmware-node, input node, in the words a firmware element gets, with the node\'s label and its set\'s file', async () => {
  const { links, element } = await installedRun();
  const { a } = await refuseRun();
  const fe = firmwareNode(a, 'feDel');
  assert(fe.includes(fileOf(element)) && fe.includes(labelOf(element)), `setup: the firmware element's refusal names its label and file; got ${fe}`);
  links.forEach((n, i) => {
    const got = firmwareNode(a, `d${i}`);
    const want = swap(fe, [[labelOf(element), labelOf(n)], [fileOf(element), fileOf(n)]]);
    assert(got === want, `d${i}: the firmware element's words with ${labelOf(n)} and ${fileOf(n)}; got ${got}\nwant ${want}`);
  });
});

// ── AC2 ──
test('WR2 [AC2; Decision 3]: graph update-node of a set-link node is refused 409 firmware-node for a rename (a firmware element\'s rename words), and for a description, fields, tolerate and the name it has (the same opening and close, its name and JSON the file\'s)', async () => {
  const { links, element } = await installedRun();
  const { a } = await refuseRun();
  const n = links[0];
  const fe = firmwareNode(a, 'feName');
  const pairs = [[labelOf(element), labelOf(n)], [fileOf(element), fileOf(n)]];
  const want = swap(fe, pairs);
  const name = firmwareNode(a, 'uName');
  assert(name === want, `a rename: the firmware element's rename words with the label and file swapped; got ${name}\nwant ${want}`);
  const cut = want.indexOf(', so ');
  const close = want.indexOf(' Nothing changed.');
  assert(cut > 0 && close > cut, `setup: the firmware element's words have an opening and a close; got ${want}`);
  const opening = want.slice(0, cut + ', so '.length);
  const ending = want.slice(close);
  const desc = firmwareNode(a, 'uDesc');
  for (const id of ['uDesc', 'uFields', 'uSame', 'uTolerate', 'uConcept']) {
    const got = firmwareNode(a, id);
    assert(got === `${opening}${WHOLE}${ending}`, `${id}: the rename refusal's opening and close, the whole node firmware's between them; got ${got}`);
    assert(!/kept beside/.test(got), `${id}: offers no section kept beside, which a set-link node never has (review 119, finding 2); got ${got}`);
    assert(got === desc, `${id}: the same words as the description alone (review 119, finding 3); got ${got}`);
  }
});

// ── AC3 ──
test('WR3 [AC3]: after the refused calls the 22 are as they were, no change entry is recorded, and the next lifecycle seed-firmware run answers every node unchanged', async () => {
  const { s, links } = await installedRun();
  const { a, after } = await refuseRun();
  for (const n of links) {
    const now = F.byKey(after, n.props.tapestryKey);
    assert(now && shapeOf(after, now) === shapeOf(s, n), `${labelOf(n)} is as it was; got ${now ? shapeOf(after, now).slice(0, 300) : 'gone'}`);
  }
  assert(S.entriesOf(after).length === S.entriesOf(s).length, `no change entry is recorded; got ${S.entriesOf(after).length - S.entriesOf(s).length} more`);
  const d = F.data(a, 'a2');
  const counts = d.counts || {};
  const moved = Object.entries(counts).filter(([k, v]) => k !== 'unchanged' && v !== 0);
  assert(moved.length === 0 && counts.unchanged > 0, `seed-firmware finds every node unchanged; got ${show(counts)}`);
});

// ── AC4 ──
test('WR4 [AC4]: once graph add-to-concept has written a json tag on a set-link node, graph update-node with a description or a name (tolerate) and graph delete-node are each refused firmware-node', async () => {
  const { a, n, after } = await addedRun();
  const added = F.data(a, 'add');
  assert(added.kept === 'json-tag', `setup: add-to-concept kept the section in the node's json tag; got ${show(added).slice(0, 300)}`);
  for (const id of ['uDesc', 'uName', 'del']) firmwareNode(a, id);
  const desc = firmwareNode(a, 'uDesc');
  assert(desc.includes(WHOLE) && !/JSON[^.]*the file's/.test(desc), `the description's refusal calls the node firmware's, not its JSON the file's, which the file never held (review 119, finding 2); got ${desc}`);
  const now = F.byKey(after, n.props.tapestryKey);
  assert(now && F.jsonTagOf(after, now), `setup: the node has the json tag add-to-concept wrote; got ${show(now && F.tagsOf(after, now))}`);
  assert(now && (now.props.tapestryValue || now.props.name) === (n.props.tapestryValue || n.props.name), `the node is there, its name as it was; got ${show(now && now.props.name)}`);
  assert(!/a note of my own/.test(show(F.jsonTagOf(after, now))), `its JSON doesn't hold the description; got ${show(F.jsonTagOf(after, now))}`);
});

// ── AC5 ──
test('WR5 [AC5] (guard): no look-alike is refused firmware-node by either write, and graph delete-node deletes the one with no record, the one with cameFrom alone and the owner\'s', async () => {
  const { a, ids, keys, after } = await alikeRun();
  for (const id of ids) {
    for (const call of [`u-${id}`, `d-${id}`]) {
      const r = a.req(call);
      assert(r && r.body && r.body.code !== 'firmware-node', `${call}: not refused firmware-node; got ${r && r.status} ${show(r && r.body).slice(0, 300)}`);
    }
  }
  for (const id of ['alike', 'noInstalled', 'ownerRec']) {
    const d = F.data(a, `d-${id}`);
    assert(d.outcome === 'deleted' && !F.byKey(after, keys[id]), `${id} is deleted; got ${show(d).slice(0, 200)}`);
  }
});

// ── AC7 ──
test('WR6 [AC7; Decision 1]: K.firmwareSetLinkOf answers each set-link node\'s set file with one read, U1; null for a firmware element and each look-alike, with no read for one with no record, another author\'s, one naming another file or one labelled Set', async () => {
  const { out, links } = await helperRun();
  assert(out.has === 'function', `_concepts.js exports firmwareSetLinkOf; got ${out.has}`);
  links.forEach((n, i) => {
    const g = out.got[`link${i}`];
    assert(g.file === fileOf(n), `link${i}: answers its set's file ${fileOf(n)}; got ${show(g.file)}`);
    assert(g.reads.length === 1 && /HAS_TAG/.test(g.reads[0]) && /tapestryOwnSections/.test(g.reads[0]), `link${i}: one read, U1; got ${show(g.reads)}`);
  });
  for (const id of ['alike', 'theirs', 'otherFile', 'oldSet', 'element', 'noInstalled', 'ownerRec']) {
    const g = out.got[id];
    assert(g.file === null && g.reads.length === 0, `${id}: null with no read; got ${show(g)}`);
  }
  for (const id of ['recordOnly', 'twoTags']) {
    const g = out.got[id];
    assert(g.file === null && g.reads.length === 1, `${id}: null after one read of its tags; got ${show(g)}`);
  }
});

// ── AC8 ──
test('WR7 [AC8; Decision 4]: both writes\' firmware-node declarations and descriptions, and the catalog\'s rows for them, say a node firmware installed for its sets\' links is refused, with no task id in those words', () => {
  const dir = tmp('wr-words-');
  const child = spawnSync(process.execPath, ['-e', `
    const pick = (f) => { const d = require(f); return { when: (d.refusals.find((r) => r.code === 'firmware-node') || {}).when, description: d.description }; };
    process.stdout.write('RESULT:' + JSON.stringify({ del: pick(${JSON.stringify(DEL_DECL)}), upd: pick(${JSON.stringify(UPD_DECL)}) }));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(dir) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the declarations load: ${(child.stderr || '').slice(-400)}`);
  const got = JSON.parse(line);
  const rows = fs.readFileSync(CATALOG, 'utf8').split('\n');
  const row = (name) => rows.find((l) => l.startsWith(`| \`${name}\` |`)) || '';
  const texts = { 'delete-node when': got.del.when, 'delete-node description': got.del.description, 'update-node when': got.upd.when, 'update-node description': got.upd.description, 'delete-node row': row('delete-node'), 'update-node row': row('update-node') };
  for (const [what, text] of Object.entries(texts)) {
    const sentence = String(text).split(/(?<=[.;:])\s/).find((x) => SET_LINKS.test(x));
    assert(sentence, `${what} says a node firmware installed for its sets' links is refused; got ${show(text).slice(0, 600)}`);
    assert(!(sentence.match(TASK_ID) || []).length, `${what}: that sentence names no task id; got ${sentence}`);
  }
});

// ── AC7 ──
test('WR8 [AC7; review 119, finding 1]: update-node and delete-node of a look-alike with no record read nothing for the mark, U0 once in the update; of a set-link node, each reads U1 once', async () => {
  const { calls, txs } = await statementsRun();
  assert(txs.length === calls.length, `setup: one transaction for each of the ${calls.length} calls; got ${txs.length}`);
  const U0 = /^MATCH \(n:TapestryNode \{tapestryKey: \$key\}\) WHERE NOT n:GraphChange RETURN n$/;
  const U1 = /n\.tapestryOwnSections AS own/;
  const by = Object.fromEntries(calls.map((c, i) => [c.id, txs[i].q]));
  const count = (q, re) => q.filter((x) => re.test(x.trim())).length;
  assert(count(by['u-alike'], U0) === 1 && count(by['u-alike'], U1) === 0, `the update of alike reads U0 once and no U1; got ${show(by['u-alike'])}`);
  assert(count(by['d-alike'], U1) === 0, `the delete of alike reads no U1; got ${show(by['d-alike'])}`);
  for (const id of ['u-link', 'd-link']) assert(count(by[id], U1) === 1 && txs[calls.findIndex((c) => c.id === id)].end === 'rollback', `${id}: reads U1 once, and is rolled back; got ${show(by[id])}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
