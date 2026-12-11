'use strict';
/**
 * graph delete-node and graph update-node refuse a set-link node firmware installed — its own suite, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.md (AC1–AC8)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0119-writes-refuse-firmware-set-links.md (Decisions
 *          1–4, as amended after story 110)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/119-writes-refuse-firmware-set-links.test-plan.md
 *
 * Stack-free: test/helpers/seedFirmwareFixtures.js's harness, the real catalog over the cypher engine. INSTALLED is the
 * graph a first lifecycle seed-firmware run leaves over a copy of firmware/active, with its installed-firmware list.
 * Each later run starts from a copy of it: REFUSE calls both writes on its set-link nodes and on a firmware element,
 * then seed-firmware again; ADDED first makes one set-link node an element of relationship with graph add-to-concept;
 * ALIKE adds look-alikes, which the list doesn't name, and calls both writes on them.
 *
 * Since story 110 (ADR 0110) the list names every node firmware made, a set link's node among them, so delete-node
 * refuses one through firmwareElementOf with no help from this story (WR1 and WR3 are guards). What this story adds is
 * update-node's: every call on a set-link node is refused firmware-node, which K.firmwareSetLinkOf tells from the list.
 *
 *   WR1 graph delete-node of each of the 22 is refused firmware-node, in a firmware element's words (guard)
 *   WR2 graph update-node of one is refused firmware-node for a rename, a description, fields, the name it has and
 *       another concept
 *   WR3 nothing changed: the 22 are as they were, no entry is recorded, and seed-firmware finds every node unchanged
 *   WR4 after add-to-concept kept a section beside one, both writes still refuse it, and seed-firmware finds nothing
 *   WR5 a look-alike is never refused firmware-node, and graph delete-node deletes those that are the owner's (guard)
 *   WR6 K.firmwareSetLinkOf: the list's address for each of the 22, from what the list records; null for anything else
 *   WR7 the words the declarations and the catalog give agents
 *   WR8 the statements each call makes: the mark reads nothing, and update-node refuses before it reads the JSON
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
    const list = F.installedGraphAddress();
    const listed = F.installedGraphJson(s);
    assert(listed && listed.graph && listed.graph.nodes.some((x) => x.slug === links[0].props.uuid), `setup: the installed-firmware list (${list}) names the first set-link node`);
    return { fa, s, links, element, relationship, otherConcept, list };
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
      F.seed('a2', 'owner'),
    ] });
    return { a, n, after: a.state() };
  })();
  return ADDED;
}

// ── ALIKE ──
/**
 * INSTALLED with look-alikes of the first set-link node, each an element of what it is an element of, and none named by
 * the installed-firmware list. They stop a build that marks a set-link node by its shape or its record:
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
 * STATEMENTS, over ALIKE (review 119, finding 1): an update with a description and a delete of alike, then a rename, an
 * update with a description and a delete of the first set-link node, one transaction each, read from the state's log →
 * [{ id, end, q: [one-line statements] }].
 */
let STATEMENTS = null;
function statementsRun() {
  if (STATEMENTS) return STATEMENTS;
  STATEMENTS = (async () => {
    const { fa, s, keys, first } = await alikeState();
    const calls = [
      post('u-alike', UPDATE, { node: keys.alike, description: 'a note of my own' }),
      post('d-alike', DELETE, { node: keys.alike }),
      post('n-link', UPDATE, { node: first.props.tapestryKey, name: 'a name of my own' }),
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

/** A copy of a state whose installed-firmware list `edit(json)` changes in place. */
function withList(s0, edit) {
  const s = JSON.parse(JSON.stringify(s0));
  const ig = F.byKey(s, F.live(s).find((n) => n.props.uuid === F.installedGraphAddress()).props.tapestryKey);
  const tag = F.relsOf(s, { from: ig.props.tapestryKey, type: 'HAS_TAG' }).map((r) => r.toNode).find((t) => t.props.type === 'json');
  const j = JSON.parse(tag.props.value);
  edit(j);
  tag.props.value = JSON.stringify(j);
  return s;
}
const listRel = (from, type, to) => ({ nodeFrom: { slug: from }, relationshipType: { slug: type }, nodeTo: { slug: to } });

/**
 * K.firmwareSetLinkOf(address) for each of `cases` ({ id: address }), in a child whose reader has loaded `s` (unless
 * `load` is false) → { has, got: { id: { value, sync } }, answering }, sync false when it answered a promise, and
 * answering the addresses the list names for which it answers (review 119 round 2, finding 4).
 */
function helperChild(s, cases, { fa, load = true, noAssistant = false, label = 'wr-helper-' } = {}) {
  const dir = tmp(label);
  const file = path.join(dir, 'graph.json');
  fs.writeFileSync(file, JSON.stringify(s));
  const child = spawnSync(process.execPath, ['-e', `
    (async () => {
      const fake = require(${JSON.stringify(path.join(ROOT, 'test/helpers/graphFake.js'))}).fakeGraph(${JSON.stringify(file)});
      if (${JSON.stringify(load)}) await require(${JSON.stringify(path.join(ROOT, 'src/lib/installedFirmware.js'))}).ensure((c, p) => fake.read(c, p));
      const K = require(${JSON.stringify(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'))});
      const out = { has: typeof K.firmwareSetLinkOf, got: {}, answering: null };
      if (out.has === 'function') {
        const R = require(${JSON.stringify(path.join(ROOT, 'src/lib/installedFirmware.js'))});
        out.answering = [...R.installed().nodes].filter((a) => K.firmwareSetLinkOf(a) !== null).sort();
        for (const [id, address] of Object.entries(${JSON.stringify(cases)})) {
          let value;
          try { value = K.firmwareSetLinkOf(address); } catch (e) { value = 'threw: ' + e.message; }
          const sync = !(value && typeof value.then === 'function');
          out.got[id] = { value: sync ? value : await value, sync };
        }
      }
      process.stdout.write('RESULT:' + JSON.stringify(out));
    })().catch((e) => { process.stdout.write('RESULT:' + JSON.stringify({ error: String(e && e.stack || e) })); });
  `], { cwd: ROOT, encoding: 'utf8', env: F.envFor(dir, { firmwareDir: fa, noAssistant }), maxBuffer: 64 * 1024 * 1024, timeout: 60000 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the helper's child answered nothing${child.error ? ` (${child.error.code}: a loop in the list never ends?)` : ''}: ${(child.stderr || '').slice(-600)}`);
  const out = JSON.parse(line);
  assert(!out.error, `the helper's child failed: ${out.error}`);
  return out;
}

/** A refusal's body, asserting 409 firmware-node on input node. */
function firmwareNode(a, id) {
  const body = F.refused(a, id, 409, 'firmware-node');
  assert(body.input === 'node', `${id}: names input node; got ${show(body)}`);
  return err(body);
}

// ── AC1 ──
test('WR1 [AC1; Decision 2] (guard): graph delete-node of each of the 22 set-link nodes is refused 409 firmware-node, input node, in the words a firmware element gets, the node\'s label in place of the element\'s and the installed-firmware list named', async () => {
  const { links, element, list } = await installedRun();
  const { a } = await refuseRun();
  const fe = firmwareNode(a, 'feDel');
  assert(fe.includes(list) && fe.includes(labelOf(element)), `setup: the firmware element's refusal names its label and the list; got ${fe}`);
  links.forEach((n, i) => {
    const got = firmwareNode(a, `d${i}`);
    const want = swap(fe, [[labelOf(element), labelOf(n)]]);
    assert(got === want, `d${i}: the firmware element's words with ${labelOf(n)}; got ${got}\nwant ${want}`);
  });
});

// ── AC2 ──
test('WR2 [AC2; Decision 3]: graph update-node of a set-link node is refused 409 firmware-node for a rename (a firmware element\'s rename words), and for a description, fields, tolerate, the name it has and another concept (the same opening and close, the whole node firmware\'s between them)', async () => {
  const { links, element, list } = await installedRun();
  const { a } = await refuseRun();
  const n = links[0];
  const fe = firmwareNode(a, 'feName');
  assert(fe.includes(list), `setup: the firmware element's rename refusal names the list; got ${fe}`);
  const want = swap(fe, [[labelOf(element), labelOf(n)]]);
  const name = firmwareNode(a, 'uName');
  assert(name === want, `a rename: the firmware element's rename words with the label swapped; got ${name}\nwant ${want}`);
  const cut = want.indexOf(', so ');
  const close = want.indexOf(' Nothing changed.');
  assert(cut > 0 && close > cut, `setup: the firmware element's words have an opening and a close; got ${want}`);
  const opening = want.slice(0, cut + ', so '.length);
  const ending = want.slice(close);
  const desc = firmwareNode(a, 'uDesc');
  for (const id of ['uDesc', 'uFields', 'uSame', 'uTolerate', 'uConcept']) {
    const got = firmwareNode(a, id);
    assert(got === `${opening}${WHOLE}${ending}`, `${id}: the rename refusal's opening and close, the whole node firmware's between them; got ${got}`);
    assert(!/kept beside/.test(got), `${id}: offers no section kept beside (review 119, finding 2); got ${got}`);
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
test('WR4 [AC4]: once graph add-to-concept has kept a relationship section beside a set-link node, graph update-node with a description or a name (tolerate) and graph delete-node are each refused firmware-node, and the next seed-firmware run finds every node unchanged', async () => {
  const { a, n, after } = await addedRun();
  const added = F.data(a, 'add');
  assert(added.kept === 'beside', `setup: since story 110 add-to-concept keeps the section beside the node, not in a json tag; got ${show(added).slice(0, 300)}`);
  for (const id of ['uDesc', 'uName', 'del']) firmwareNode(a, id);
  const desc = firmwareNode(a, 'uDesc');
  assert(desc.includes(WHOLE) && !/kept beside/.test(desc), `the description's refusal calls the whole node firmware's (review 119, finding 2); got ${desc}`);
  const now = F.byKey(after, n.props.tapestryKey);
  assert(now && (now.props.tapestryValue || now.props.name) === (n.props.tapestryValue || n.props.name), `the node is there, its name as it was; got ${show(now && now.props.name)}`);
  assert(now && F.jsonTagOf(after, now) === null, `add-to-concept wrote no json tag on firmware's node; got ${show(now && F.jsonTagOf(after, now))}`);
  const own = F.propJson(now, 'tapestryOwnSections');
  assert(own && own.relationship && !/a note of my own/.test(show(own)), `the section kept beside it is add-to-concept's, without the description; got ${show(own)}`);
  const counts = F.data(a, 'a2').counts || {};
  const moved = Object.entries(counts).filter(([k, v]) => k !== 'unchanged' && v !== 0);
  assert(moved.length === 0 && counts.unchanged > 0, `seed-firmware finds every node unchanged; got ${show(counts)}`);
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
test('WR6 [AC7; Decision 1]: K.firmwareSetLinkOf(address) answers the list\'s address, without a promise, for a node the list names and makes an element of firmware\'s relationship concept, directly or through a set below its superset; null for anything else, and while the list can\'t be read', async () => {
  const { fa, s, links, element, relationship, list } = await installedRun();
  const { s: alike, keys } = await alikeState();
  const relSup = `39999:${TA}:relationship-superset`;
  const cases = {
    ...Object.fromEntries(links.map((n, i) => [`link${i}`, n.props.uuid])),
    element: element.props.uuid, header: relationship.props.uuid, superset: relSup, list, none: `39999:${TA}:no-such-node`, notText: null,
    ...Object.fromEntries(Object.entries(keys).map(([id, k]) => [id, F.byKey(alike, k).props.uuid])),
  };
  const out = helperChild(alike, cases, { fa, label: 'wr-helper-listed-' });
  assert(out.has === 'function', `_concepts.js exports firmwareSetLinkOf; got ${out.has}`);
  for (const [id, g] of Object.entries(out.got)) assert(g.sync, `${id}: answers at once, with no read; got a promise`);
  links.forEach((n, i) => assert(out.got[`link${i}`].value === list, `link${i}: answers the list's address ${list}; got ${show(out.got[`link${i}`])}`));
  for (const id of ['element', 'header', 'superset', 'list', 'none', 'notText', ...Object.keys(keys)]) {
    assert(out.got[id].value === null, `${id}: null; got ${show(out.got[id])}`);
  }
  const want = links.map((n) => n.props.uuid).sort();
  assert(show(out.answering) === show(want), `of every node the list names, it answers for the 22 set-link nodes alone (review 119 round 2, finding 4); got ${out.answering && out.answering.length}: ${show(out.answering).slice(0, 400)}`);

  // The list alone decides: a set below relationship's superset holding the firmware element makes it one; a link the
  // list names into a node it doesn't name doesn't; the HAS_ELEMENT taken out of the list unmakes the first link; two
  // sets the list puts each below the other end in null, not a climb that never ends (review 119 round 2, finding 2).
  const set = `39999:${TA}:the-set-of-relationship-types-for-class-threads`;
  const ghost = `39999:${TA}:not-listed`;
  const edited = withList(s, (j) => {
    assert(j.graph.nodes.some((x) => x.slug === set), `setup: the list names ${set}`);
    j.graph.relationships.push(listRel(relSup, 'IS_A_SUPERSET_OF', set), listRel(set, 'HAS_ELEMENT', element.props.uuid), listRel(relSup, 'HAS_ELEMENT', ghost));
    j.graph.relationships = j.graph.relationships.filter((r) => !(r.nodeFrom.slug === relSup && r.relationshipType.slug === 'HAS_ELEMENT' && r.nodeTo.slug === links[0].props.uuid));
  });
  const e = helperChild(edited, { element: element.props.uuid, ghost, link0: links[0].props.uuid, link1: links[1].props.uuid }, { fa, label: 'wr-helper-edited-' });
  assert(e.got.element.value === list, `the firmware element, held by a set the list puts below relationship's superset: the list; got ${show(e.got.element)}`);
  assert(e.got.ghost.value === null, `a node the list doesn't name, though it names a HAS_ELEMENT into it: null; got ${show(e.got.ghost)}`);
  assert(e.got.link0.value === null && e.got.link1.value === list, `link0, its HAS_ELEMENT gone from the list: null; link1 still the list; got ${show(e.got)}`);

  const [loopA, loopB] = [`39999:${TA}:the-set-of-relationship-types-for-core-nodes`, `39999:${TA}:the-set-of-relationship-types-for-nostr`];
  let held = null;
  const loop = withList(s, (j) => {
    for (const x of [loopA, loopB]) assert(j.graph.nodes.some((y) => y.slug === x), `setup: the list names ${x}`);
    const r = j.graph.relationships.find((x) => x.nodeFrom.slug === loopA && x.relationshipType.slug === 'HAS_ELEMENT');
    assert(r, `setup: the list names an element of ${loopA}`);
    held = r.nodeTo.slug;
    j.graph.relationships.push(listRel(loopA, 'IS_A_SUPERSET_OF', loopB), listRel(loopB, 'IS_A_SUPERSET_OF', loopA));
  });
  const l = helperChild(loop, { held }, { fa, label: 'wr-helper-loop-' });
  assert(l.got.held.value === null, `an element of two sets each below the other: null; got ${show(l.got.held)}`);

  // While firmware's own can't be told apart, or with no assistant key, it answers null: callOperation refuses every
  // write firmware-unlisted with no list, and in the state unread update-node takes every node of the assistant's for
  // firmware's anyway (ADR 0110 Decisions 5 and 6).
  const two = { link0: links[0].props.uuid, link1: links[1].props.uuid };
  const unread = helperChild(s, two, { fa, load: false, label: 'wr-helper-unread-' });
  const noKey = helperChild(s, two, { fa, noAssistant: true, label: 'wr-helper-nokey-' });
  const unlisted = helperChild(withList(s, (j) => { j.graph.nodes = j.graph.nodes.filter((x) => !String(x.slug).startsWith(`39998:${TA}:`)); }), two, { fa, label: 'wr-helper-unlisted-' });
  for (const [what, o] of Object.entries({ unread, noKey, unlisted })) {
    assert(o.got.link0.value === null && o.got.link1.value === null, `${what}: null for each; got ${show(o.got)}`);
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
    assert(!/install record/.test(sentence), `${what}: that sentence doesn't tell the node by its install record, which marks nothing since story 110; got ${sentence}`);
  }
});

// ── AC7 ──
test('WR8 [AC7; review 119, finding 1]: the mark reads nothing: update-node and delete-node of a set-link node read none of its tags, and update-node refuses a description with the statements it refuses a rename with, before any read of its JSON', async () => {
  const { calls, txs } = await statementsRun();
  assert(txs.length === calls.length, `setup: one transaction for each of the ${calls.length} calls; got ${txs.length}`);
  const U0 = /^MATCH \(n:TapestryNode \{tapestryKey: \$key\}\) WHERE NOT n:GraphChange RETURN n$/;
  // The node's own tags, as update-node's U1 and _memberships.js's U1 read them; not the concept headers' tags.
  const TAGS = /^MATCH \(n:TapestryNode \{tapestryKey: \$key\}\)[^]*\(n\)-\[:HAS_TAG\]->/;
  const by = Object.fromEntries(calls.map((c, i) => [c.id, txs[i]]));
  const count = (q, re) => q.filter((x) => re.test(x.trim())).length;
  assert(count(by['u-alike'].q, U0) === 1, `setup: the update of alike reads U0 once; got ${show(by['u-alike'].q)}`);
  for (const id of ['n-link', 'u-link', 'd-link']) {
    assert(count(by[id].q, TAGS) === 0 && by[id].end === 'rollback', `${id}: reads none of the node's tags, and is rolled back; got ${show(by[id])}`);
  }
  assert(count(by['u-link'].q, U0) === 1, `u-link reads U0 once; got ${show(by['u-link'].q)}`);
  assert(show(by['u-link'].q) === show(by['n-link'].q), `u-link makes the statements the refused rename makes; got ${show(by['u-link'].q)}\nrename ${show(by['n-link'].q)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
