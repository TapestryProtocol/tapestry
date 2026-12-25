'use strict';
/**
 * What POST /api/io/imports/:tempId/execute, POST /api/neo4j/event-update and POST /api/strfry/publish write, checked
 * against the firmware locks (ADR firmware-safety-switch/0006). Every case compares the whole graph before and after,
 * nodes, labels, tags and links, with firmware safety on and off. Stack-free: test/helpers/importLockChild.js.
 *
 *   IM1  Events the import and event-update both refuse: neither changes the graph, and the import publishes nothing.
 *   IM2  Ordinary events, an empty d tag and references to firmware's other nodes among them, go in through both.
 *   IM3  A zip's graph relationships: none reaches the installed-firmware record, none joins two firmware nodes while
 *        safety is on, a value that isn't text is skipped with a reason, and ordinary ones are made.
 *   IM4  Deletions: refused for the installed-firmware record always and for firmware's nodes while safety is on, by
 *        address and by event id, at any place in the event; ordinary ones, and other authors', go through.
 *   IM5  event-update checks the address it is asked for, and the nodes whose tags its delete reaches.
 *   IM6  strfry/publish finds a deletion's target through the relay alone, and refuses when nothing answers.
 *   IM7  Each item of a zip counts once: a malformed one as failed, a locked one as refused.
 *   IM8  An item whose lock check can't be made is failed and not written, and the zip's other items go in.
 *   IM9  set-b-tag, the zip import and event-update give one answer for one link.
 *   IM10 set-b-tag checks every tag of the event it would sign, and still takes a tag out.
 *   IM11 The answer lists every relationship of a zip that was left out, with its reason.
 *   IM12 With a snapshot of an older list under five seconds old, each route judges by the list the graph holds.
 *   IM13 A request reads the list's stamp once, a zip whatever the number of its items.
 */

const F = require('./helpers/importLockChild');
const { TA, OTHER, U, ID, at, tagNode } = F;

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}
const show = (x) => JSON.stringify(x);
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

let serial = 0;
/** An event with an id of its own, by another author unless the fields say otherwise. */
function event(d, tags = [], fields = {}) {
  serial += 1;
  return { id: `${serial.toString(16).padStart(8, '0')}`.repeat(8), kind: 39999, pubkey: OTHER, created_at: 1700009000, content: '', tags: [...(d === null ? [] : [['d', d]]), ...tags], ...fields };
}
const addressOf = (ev) => {
  if (ev.kind < 30000) return ev.id;
  const d = ev.tags.find((t) => t[0] === 'd');
  return `${ev.kind}:${ev.pubkey}:${Array.isArray(d && d[1]) ? d[1][0] : (d && d[1]) || ''}`;
};
const wordOf = (slug, wordTypes = ['word']) => ({ word: { slug, name: slug, wordTypes } });
const zip = (name, ev, more = {}) => ({ name, run: 'zip', items: [{ slug: 'item', event: ev, word: wordOf('item') }], ...more });
const update = (name, ev, more = {}) => ({ name, run: 'event-update', uuid: addressOf(ev), relay: [ev], ...more });

/** Nothing at the record changed, and with safety on nothing of firmware's either. */
function assertLocked(r, what, safetyOn) {
  const { record, firmware, nodesAt } = r.graph;
  assert(record.nodes.length === 0 && record.links.length === 0, `${what}: the installed-firmware record keeps its nodes, tags and links; got ${show(record)}`);
  assert(nodesAt[U.record] <= 1, `${what}: one node at the record's address; got ${nodesAt[U.record]}`);
  if (!safetyOn) return;
  assert(firmware.nodes.length === 0 && firmware.tagLinks.length === 0, `${what}: firmware's nodes and tags stay; got ${show(firmware)}`);
  assert(firmware.linksBetween.length === 0, `${what}: no link between two firmware nodes changes; got ${show(firmware.linksBetween)}`);
  for (const u of F.FIRMWARE) assert(nodesAt[u] <= 1, `${what}: one node at ${u}; got ${nodesAt[u]}`);
}

// ── Events both routes refuse ────────────────────────────────────────────────────────────────────────────────────

const BOTH = [true, false];
const ON = [true];
/** [name, event, the safety states it is refused in, how: 'lock' or 'malformed', the graph's own fields] */
const REFUSED = [
  // The address, the event id and the tag nodes the event would land on.
  ['record address', event('installed-firmware', [], { pubkey: TA }), BOTH, 'lock'],
  ['record address, its node absent', event('installed-firmware', [], { pubkey: TA }), BOTH, 'lock', { without: [U.record] }],
  ['firmware address', event('fw-one', [], { pubkey: TA }), ON, 'lock'],
  ['firmware address, its node absent', event('fw-one', [], { pubkey: TA }), ON, 'lock', { without: [U.fwOne] }],
  ['kind 1 with the record\'s event id', event(null, [['name', 'x']], { kind: 1, id: ID.record }), BOTH, 'lock'],
  ['kind 1 with a firmware node\'s event id', event(null, [['name', 'x']], { kind: 1, id: ID.fwOne }), ON, 'lock'],
  ['ordinary address with a firmware node\'s event id', event('ord-new', [], { id: ID.fwOne }), ON, 'lock'],
  ['ordinary address with the record\'s event id', event('ord-new', [], { id: ID.record }), BOTH, 'lock'],
  ['event id ending as a firmware node\'s', event('ord-new', [], { id: `cc${ID.fwOne.slice(2)}` }), ON, 'lock'],
  ['event id ending as the record\'s', event('ord-new', [], { id: `cc${ID.record.slice(2)}` }), BOTH, 'lock'],
  ['event id that is a tag node of the record', event(null, [], { kind: 1, id: 'e7'.repeat(32) }), BOTH, 'lock', { tagUuids: { [tagNode(ID.record, 0, 'd')]: 'e7'.repeat(32) } }],
  ['second d tag naming the record', event('ord-new', [['d', 'installed-firmware']], { pubkey: TA }), BOTH, 'lock'],
  ['second d tag naming a firmware node', event('ord-new', [['d', 'fw-one']], { pubkey: TA }), ON, 'lock'],
  // The references its tags make.
  ['b tag naming the record', event('ord-new', [['b', U.record]]), BOTH, 'lock'],
  ['b inherit tag naming the record', event('ord-new', [['b', U.record, 'inherit']]), BOTH, 'lock'],
  ['second b tag naming the record', event('ord-new', [['b', U.ordOne], ['b', U.record]]), BOTH, 'lock'],
  ['the assistant\'s b tag naming the record', event('ord-new', [['b', U.record]], { pubkey: TA }), BOTH, 'lock'],
  ['a tag naming the record', event('ord-new', [['a', U.record]]), BOTH, 'lock'],
  ['second a tag naming the record', event('ord-new', [['a', U.fwOne], ['a', U.record]]), BOTH, 'lock'],
  ['e tag holding the record\'s address', event('ord-new', [['e', U.record]]), BOTH, 'lock'],
  ['e tag holding the record\'s address, the record an event', event('ord-new', [['e', U.record]]), BOTH, 'lock', { recordIsEvent: true }],
  ['e tag naming the record\'s event id', event('ord-new', [['e', ID.record]]), BOTH, 'lock', { recordIsEvent: true }],
  ['e tag holding a firmware node\'s address', event('ord-new', [['e', U.fwOne]]), ON, 'lock'],
  ['e tag holding a record tag node\'s address', event('ord-new', [['e', tagNode(ID.record, 0, 'd')]]), BOTH, 'lock'],
  ['e tag holding a firmware tag node\'s address', event('ord-new', [['e', tagNode(ID.fwOne, 0, 'd')]]), ON, 'lock'],
  // Values that aren't text.
  ['d tag holding a list, record', event(null, [['d', ['installed-firmware']]], { pubkey: TA }), BOTH, 'malformed'],
  ['d tag holding a list, firmware', event(null, [['d', ['fw-one']]], { pubkey: TA }), BOTH, 'malformed'],
  ['a tag holding a list', event('ord-new', [['a', [U.record]]]), BOTH, 'malformed'],
  ['b tag holding a list', event('ord-new', [['b', [U.record]]]), BOTH, 'malformed'],
  ['e tag holding a list', event('ord-new', [['e', [U.record]]]), BOTH, 'malformed'],
  ['tag with a number', event('ord-new', [['rank', 7]]), BOTH, 'malformed'],
  ['tag with a null', event('ord-new', [['name', 'x', null]]), BOTH, 'malformed'],
  ['content that is a list', event(null, [], { kind: 7, content: ['+'] }), BOTH, 'malformed'],
  ['no d tag', event(null, [['name', 'x']]), BOTH, 'malformed'],
  // Ids, authors and kinds that aren't in the form Nostr gives them.
  ['id that isn\'t hex', event(null, [], { kind: 1, id: tagNode(ID.record, 0, 'd') }), BOTH, 'malformed'],
  ['id in capitals', event('ord-new', [], { id: 'AB'.repeat(32) }), BOTH, 'malformed'],
  ['id that is too short', event('ord-new', [], { id: 'ab'.repeat(31) }), BOTH, 'malformed'],
  ['author that isn\'t hex', event('ord-new', [], { pubkey: "o'ther" }), BOTH, 'malformed'],
  ['author in capitals (1)', event('ord-new', [], { pubkey: TA.toUpperCase() }), BOTH, 'malformed'],
  ['author in capitals (2)', event('fw-one', [], { pubkey: TA.toUpperCase() }), BOTH, 'malformed'],
  ['author in capitals (3)', event('installed-firmware', [], { pubkey: TA.toUpperCase() }), BOTH, 'malformed'],
  ['author with a prefix', event('fw-one', [], { pubkey: `0x${TA}` }), BOTH, 'malformed'],
  ['author in capitals (4)', event(null, [['a', U.fwOne], ['e', ID.record]], { kind: 5, pubkey: TA.toUpperCase() }), BOTH, 'malformed'],
  ['kind over the highest', event('fw-one', [], { kind: 39999 + 65536, pubkey: TA }), BOTH, 'malformed'],
  ['kind under zero', event(null, [], { kind: -1 }), BOTH, 'malformed'],
];

test('IM1: an event refused for its address, id, tags or references is refused by the zip import and by event-update, and the graph stays as it was', () => {
  for (const safetyOn of [true, false]) {
    const listed = REFUSED.filter(([, , states]) => states.includes(safetyOn));
    const cases = listed.flatMap(([name, ev, , how, more = {}]) => [zip(`zip: ${name}`, ev, more), update(`event-update: ${name}`, ev, { ...more, relayAnswersAny: how === 'malformed' })]);
    const got = F.runCases(cases, { safetyOn });
    const wrong = [];
    for (const [name, , , how] of listed) {
      const z = got[`zip: ${name}`];
      const item = (z.body.results || [])[0] || {};
      if (!(z.graph.same && z.published === 0 && z.body.imported === 0 && item.reason && item.status === (how === 'lock' ? 'refused' : 'failed'))) {
        wrong.push(`zip: ${name}: ${show({ item, published: z.published, nodes: z.graph.nodes, links: z.graph.links }).slice(0, 400)}`);
      }
      const u = got[`event-update: ${name}`];
      if (!(u.graph.same && u.body.success === false && u.body.error && u.status === (how === 'lock' ? 409 : 400) && (how === 'lock' ? /^firmware-/ : /^invalid-event$/).test(u.body.code))) {
        wrong.push(`event-update: ${name}: ${show({ status: u.status, body: u.body, nodes: u.graph.nodes, links: u.graph.links }).slice(0, 400)}`);
      }
    }
    assert(wrong.length === 0, `safety=${safetyOn}: ${wrong.length} not refused with the graph unchanged:\n          ${wrong.join('\n          ')}`);
  }
});

// ── Events both routes take ──────────────────────────────────────────────────────────────────────────────────────

/** [name, event, the links it makes as [type, to]] */
const TAKEN = [
  ['ordinary event', event('ord-new', [['name', 'New'], ['z', U.noteHeader]]), []],
  ['ordinary event by the assistant', event('ord-new', [['name', 'New']], { pubkey: TA }), []],
  ['ordinary event over an ordinary node', event('ord-one', [['name', 'Newer']], { pubkey: TA }), []],
  ['ordinary reaction', event(null, [['e', ID.ordOne]], { kind: 7, content: '+' }), [['REFERENCES', U.ordOne]]],
  ['empty d tag', event('', [['name', 'New']]), []],
  ['empty d tag by the assistant', event('', [['name', 'New']], { pubkey: TA }), []],
  ['a tag naming a firmware node', event('ord-new', [['a', U.fwOne]]), [['REFERENCES', U.fwOne]]],
  ['e tag naming a firmware node\'s event id', event('ord-new', [['e', ID.fwOne]]), [['REFERENCES', U.fwOne]]],
  ['b tag naming a firmware node', event('ord-new', [['b', U.wordHeader]]), [['REFERENCES', U.wordHeader]]],
  ['b inherit tag naming an ordinary node', event('ord-new', [['b', U.ordOne, 'inherit']]), [['INHERITS_FROM', U.ordOne]]],
  ['quotes in the d tag and a value', event("ord'new", [['name', "it's"]]), []],
  ['two d tags naming ordinary nodes', event('ord-new', [['d', 'ord-two']], { pubkey: TA }), []],
];

test('IM2: ordinary events go in through the zip import and event-update, with an empty d tag and with references to firmware\'s other nodes', () => {
  for (const safetyOn of [true, false]) {
    const cases = TAKEN.flatMap(([name, ev]) => [zip(`zip: ${name}`, ev), update(`event-update: ${name}`, ev)]);
    const got = F.runCases(cases, { safetyOn });
    for (const [name, ev, links] of TAKEN) {
      for (const route of ['zip', 'event-update']) {
        const r = got[`${route}: ${name}`];
        const what = `${route}: ${name}, safety=${safetyOn}`;
        assert(route === 'zip' ? r.body.imported === 1 && r.body.refusedCount === 0 && r.published === 1 : r.status === 200 && r.body.success === true, `${what}: goes in; got ${show(r.body)}`);
        assert(r.graph.nodes.some((n) => n.places.includes(addressOf(ev))), `${what}: its node is written at ${addressOf(ev)}; got ${show(r.graph.nodes)}`);
        ev.tags.forEach((t, i) => assert(r.graph.nodes.some((n) => n.change === 'added' && n.places[0] === tagNode(ev.id, i, t[0])),
          `${what}: tag ${i} is written at ${tagNode(ev.id, i, t[0])}, the address the lock checks; got ${show(r.graph.nodes)}`));
        assertLocked(r, what, safetyOn);
        for (const [type, to] of links) assert(r.graph.links.some((l) => l.change === 'added' && l.type === type && l.to.includes(to)), `${what}: a ${type} link to ${to}; got ${show(r.graph.links)}`);
      }
    }
  }
});

// ── A zip's graph relationships ──────────────────────────────────────────────────────────────────────────────────

const graphZip = (name, nodes, rels, more = {}) => ({
  name, run: 'zip', ...more,
  items: [{
    slug: 'graph-item',
    event: event('graph-item', [['name', 'Graph item']], { id: 'e5'.repeat(32) }),
    word: { ...wordOf('graph-item', ['word', 'graph']), graph: { nodes, relationships: rels.map(([from, to, type = 'CITES']) => ({ nodeFrom: { slug: from }, nodeTo: { slug: to }, relationshipType: { slug: type } })) } },
  }],
});
const pair = (a, b) => [{ slug: 'one', uuid: a }, { slug: 'two', uuid: b }];
const ownTag = tagNode('e5'.repeat(32), 1, 'name');

/** [name, graph.nodes, relationships, the safety states nothing is linked in, how: 'lock' or 'skipped'] */
const UNLINKED = [
  ['to the record', pair(U.ordOne, U.record), [['one', 'two']], BOTH, 'lock'],
  ['from the record', pair(U.record, U.ordOne), [['one', 'two']], BOTH, 'lock'],
  ['between two firmware nodes', pair(U.fwOne, U.fwTwo), [['one', 'two']], ON, 'lock'],
  ['to a tag node of the record', pair(U.ordOne, tagNode(ID.record, 0, 'd')), [['one', 'two']], BOTH, 'lock'],
  ['from a firmware node to another\'s tag node', pair(U.fwOne, tagNode(ID.fwTwo, 0, 'd')), [['one', 'two']], ON, 'lock'],
  ['giving a firmware node a tag', pair(U.fwOne, ownTag), [['one', 'two', 'HAS_TAG']], ON, 'lock'],
  ['giving an ordinary node a firmware node\'s tag', pair(U.ordOne, tagNode(ID.fwOne, 0, 'd')), [['one', 'two', 'HAS_TAG']], ON, 'lock'],
  ['uuid a list, to the record', pair(U.ordOne, [U.record]), [['one', 'two']], BOTH, 'skipped'],
  ['uuid a list, from the record', pair([U.record], U.ordOne), [['one', 'two']], BOTH, 'skipped'],
  ['uuids lists, two firmware nodes', pair([U.fwOne], [U.fwTwo]), [['one', 'two']], BOTH, 'skipped'],
  ['type a list', pair(U.ordOne, U.ordTwo), [['one', 'two', ['CITES']]], BOTH, 'skipped'],
  ['slug a number', [{ slug: 1, uuid: U.ordOne }, { slug: 'two', uuid: U.ordTwo }], [[1, 'two']], BOTH, 'skipped'],
];

test('IM3: a zip\'s graph relationships reach neither the installed-firmware record nor, with safety on, two firmware nodes; a value that isn\'t text is skipped with a reason; ordinary ones are made', () => {
  for (const safetyOn of [true, false]) {
    const listed = UNLINKED.filter(([, , , states]) => states.includes(safetyOn));
    const made = [
      ['between two ordinary nodes', U.ordOne, U.ordTwo], ['from an ordinary node to a firmware node', U.ordOne, U.fwOne],
      ...(safetyOn ? [] : [['between two firmware nodes', U.fwOne, U.fwTwo]]),
    ];
    const got = F.runCases([
      ...listed.map(([name, nodes, rels]) => graphZip(name, nodes, rels)),
      ...made.map(([name, a, b]) => graphZip(`made: ${name}`, pair(a, b), [['one', 'two']])),
    ], { safetyOn });
    const wrong = [];
    for (const [name, , , , how] of listed) {
      const r = got[name];
      const reasons = how === 'lock' ? (r.body.refused || []).filter((x) => x.phase === 'relationship' && /^firmware-/.test(x.code)) : (r.body.skippedRelationships || []).filter((x) => /must be text/.test(x.reason));
      const own = [at(39999, 'graph-item', OTHER), 'e5e5e5e5'];
      const others = r.graph.links.filter((l) => ![...l.from, ...l.to].some((p) => own.some((o) => String(p).startsWith(o))) || l.type === 'CITES' || (l.type === 'HAS_TAG' && !l.from.includes(own[0])));
      if (!(r.body.imported === 1 && r.body.graphRelsCreated === 0 && others.length === 0 && reasons.length > 0 && reasons.every((x) => x.reason) && (how === 'lock') === (r.body.refusedCount > 0))) {
        wrong.push(`${name}: ${show({ made: r.body.graphRelsCreated, refused: r.body.refused, skipped: r.body.skippedRelationships, others }).slice(0, 500)}`);
      }
    }
    assert(wrong.length === 0, `safety=${safetyOn}: ${wrong.length} relationships made or left without a reason:\n          ${wrong.join('\n          ')}`);
    for (const [name] of listed) assertLocked(got[name], name, safetyOn);
    for (const [name, a, b] of made) {
      const r = got[`made: ${name}`];
      assert(r.body.graphRelsCreated === 1 && r.graph.links.some((l) => l.type === 'CITES' && l.from.includes(a) && l.to.includes(b)), `${name}, safety=${safetyOn}: made; got ${show(r.body)}`);
    }
  }
});

// ── Deletions ────────────────────────────────────────────────────────────────────────────────────────────────────

const ID_CAPITALS = 'ab'.repeat(32);

test('IM4: a deletion in the assistant\'s name that names the installed-firmware record, or a firmware node while safety is on, is refused by the zip import and event-update; an ordinary one goes through', () => {
  const del = (tags, fields = {}) => event(null, tags, { kind: 5, pubkey: TA, ...fields });
  const onRelay = { id: 'f7'.repeat(32), kind: 39999, pubkey: TA, created_at: 1700000001, content: '', tags: [['d', 'fw-one']] };
  /** [name, event, refused with safety on, refused with safety off, the graph's own fields] */
  const DELETIONS = [
    ['a tag, firmware', del([['a', U.fwOne]]), true, false],
    ['a tag, record', del([['a', U.record]]), true, true],
    ['e tag, firmware', del([['e', ID.fwOne]]), true, false],
    ['e tag, record', del([['e', ID.record]]), true, true],
    ['second a tag, firmware', del([['a', U.ordOne], ['a', U.fwOne]]), true, false],
    ['second e tag, firmware', del([['e', ID.ordOne], ['e', ID.fwOne]]), true, false],
    ['e tag, a firmware event only the relay holds', del([['e', onRelay.id]]), true, false, { relay: [onRelay] }],
    ['e tag, nothing answers', del([['e', ID.ordOne]]), true, true, { relayFails: true, graphIdReadFails: true }],
    ['a tag, ordinary', del([['a', U.ordOne]]), false, false],
    ['e tag, ordinary', del([['e', ID.ordOne]]), false, false],
    ['another author\'s, of its own', del([['a', at(39999, 'own', OTHER)]], { pubkey: OTHER }), false, false],
    ['another author\'s, naming a firmware node', del([['a', U.fwOne]], { pubkey: OTHER }), false, false],
    ['no assistant key', del([['a', U.fwOne]]), true, true, { noAssistantKey: true }],
    ['a request to vanish', event(null, [['relay', 'ALL_RELAYS']], { kind: 62, pubkey: TA }), true, true],
    ['another author\'s request to vanish', event(null, [['relay', 'ALL_RELAYS']], { kind: 62 }), false, false],
  ];
  /** Deletions whose target isn't in the form Nostr gives it. */
  const MALFORMED = [
    ['e tag in capitals (1)', del([['e', ID_CAPITALS.toUpperCase()]]), { ids: { [U.fwOne]: ID_CAPITALS } }],
    ['e tag in capitals (2)', del([['e', ID_CAPITALS.toUpperCase()]]), { ids: { [U.record]: ID_CAPITALS } }],
    ['e tag in capitals (3)', del([['e', 'AB'.repeat(32)]])],
    ['e tag that is an address', del([['e', U.ordOne]])],
    ['a tag with its author in capitals', del([['a', at(39999, 'fw-one', TA.toUpperCase())]])],
    ['a tag with a zero before its kind', del([['a', `0${U.record}`]])],
    ['a tag with a space before its kind', del([['a', ` ${U.record}`]])],
    ['second a tag with its author in capitals', del([['a', U.ordOne], ['a', at(39999, 'installed-firmware', TA.toUpperCase())]])],
    ['a tag with no author', del([['a', '39999']])],
  ];
  for (const safetyOn of [true, false]) {
    const cases = DELETIONS.flatMap(([name, ev, , , more = {}]) => [
      zip(`zip: ${name}`, ev, more),
      ...(more.relayFails ? [] : [update(`event-update: ${name}`, ev, { ...more, relay: [ev, ...(more.relay || [])] })]),
    ]);
    const got = F.runCases([...cases, ...MALFORMED.flatMap(([name, ev, more = {}]) => [
      zip(`zip: ${name}`, ev, more), update(`event-update: ${name}`, ev, more), { name: `publish: ${name}`, run: 'publish', event: ev, ...more },
    ])], { safetyOn });
    for (const [name] of MALFORMED) {
      const [z, u, p] = ['zip', 'event-update', 'publish'].map((route) => got[`${route}: ${name}`]);
      assert(z.published === 0 && z.graph.same && z.body.results[0].status === 'failed' && z.body.results[0].reason && z.body.refusedCount === 0, `zip: ${name}, safety=${safetyOn}: failed and not published; got published=${z.published} ${show(z.body)}`);
      assert(u.status === 400 && u.body.code === 'invalid-event' && u.graph.same, `event-update: ${name}, safety=${safetyOn}: 400, graph unchanged; got ${u.status} ${show(u.body)}`);
      assert(p.status === 400 && p.signed === 0 && p.published === 0, `publish: ${name}, safety=${safetyOn}: 400, nothing signed or published; got ${p.status} signed=${p.signed} published=${p.published} ${show(p.body)}`);
    }
    for (const [name, , on, off, more = {}] of DELETIONS) {
      const refused = safetyOn ? on : off;
      const z = got[`zip: ${name}`];
      const u = got[`event-update: ${name}`];
      const what = `${name}, safety=${safetyOn}`;
      if (refused) {
        assert(z.published === 0 && z.graph.same && z.body.results[0].status === 'refused' && z.body.refusedCount === 1 && z.body.refused[0].reason, `zip: ${what}: listed as refused, nothing published; got published=${z.published} ${show(z.body)}`);
        assert(!u || (u.status === 409 && u.graph.same), `event-update: ${what}: refused, graph unchanged; got ${show(u && u.body)}`);
      } else {
        assert(z.published === 1 && z.body.imported === 1 && z.body.refusedCount === 0, `zip: ${what}: goes through; got ${show(z.body)}`);
        assertLocked(z, `zip: ${what}`, safetyOn);
        if (!u) continue;
        assert(u.status === 200 && u.body.success === true, `event-update: ${what}: goes through; got ${show(u.body)}`);
        assertLocked(u, `event-update: ${what}`, safetyOn);
      }
    }
  }
});

// ── event-update's own checks ────────────────────────────────────────────────────────────────────────────────────

test('IM5: event-update checks the address it is asked for beside the event\'s own, and the nodes whose tags its delete reaches', () => {
  const twoD = event('ord-new', [], { pubkey: TA });
  const asked = (d) => ({ ...twoD, tags: [['d', 'ord-new'], ['d', d]] });
  const sharing = event('ord-one', [['name', 'Newer']], { pubkey: TA });
  for (const safetyOn of [true, false]) {
    const got = F.runCases([
      { name: 'asked for firmware', run: 'event-update', uuid: U.fwOne, relay: [asked('fw-one')] },
      { name: 'asked for the record', run: 'event-update', uuid: U.record, relay: [asked('installed-firmware')] },
      { name: 'asked for ordinary', run: 'event-update', uuid: U.ordTwo, relay: [asked('ord-two')] },
      update('sharing a firmware tag', sharing, { sharedTag: { by: U.ordOne, of: U.fwOne } }),
      update('sharing the record\'s tag', sharing, { sharedTag: { by: U.ordOne, of: U.record } }),
      update('sharing an ordinary tag', sharing, { sharedTag: { by: U.ordOne, of: U.ordTwo } }),
    ], { safetyOn });
    const refused = ['asked for the record', 'sharing the record\'s tag', ...(safetyOn ? ['asked for firmware', 'sharing a firmware tag'] : [])];
    for (const [name, r] of Object.entries(got)) {
      const what = `${name}, safety=${safetyOn}: ${show(r.body)}`;
      if (refused.includes(name)) assert(r.status === 409 && /^firmware-/.test(r.body.code) && r.graph.same, `refused, graph unchanged: ${what}`);
      else assert(r.status === 200 && r.body.success === true && !r.graph.same, `goes in: ${what}`);
    }
  }
});

// ── strfry/publish ───────────────────────────────────────────────────────────────────────────────────────────────

test('IM6: strfry/publish finds the target of a deletion by event id through the relay alone, and refuses the deletion when neither the graph nor the relay answers', () => {
  const held = (d, id) => ({ id, kind: 39999, pubkey: TA, created_at: 1700000001, content: '', tags: [['d', d]] });
  const relay = [held('fw-one', 'f1'.repeat(32)), held('installed-firmware', 'f2'.repeat(32)), held('ord-one', 'f3'.repeat(32))];
  const del = (name, id, more = {}) => ({ name, run: 'publish', event: { kind: 5, content: '', tags: [['e', id]] }, relay, ...more });
  for (const safetyOn of [true, false]) {
    const got = F.runCases([
      del('firmware', relay[0].id), del('record', relay[1].id), del('ordinary', relay[2].id),
      del('nothing answers', relay[2].id, { relayFails: true, graphIdReadFails: true }),
      del('the graph alone answers', ID.ordOne, { relayFails: true }),
      del('the relay alone answers', relay[2].id, { graphIdReadFails: true }),
      { name: 'target not text', run: 'publish', event: { kind: 5, content: '', tags: [['a', [U.fwOne]]] } },
      { name: 'target empty', run: 'publish', event: { kind: 5, content: '', tags: [['e', '']] } },
      { name: 'request to vanish', run: 'publish', event: { kind: 62, content: '', tags: [['relay', 'ALL_RELAYS']] } },
      { name: 'b tag naming the record', run: 'publish', event: { kind: 39999, content: '', tags: [['d', 'ord-new'], ['b', U.record]] } },
      { name: 'a tag naming the record', run: 'publish', event: { kind: 1, content: '', tags: [['a', U.record]] } },
      { name: 'b tag naming a firmware node', run: 'publish', event: { kind: 39999, content: '', tags: [['d', 'ord-new'], ['b', U.fwOne]] } },
      { name: 'second d tag naming the record', run: 'publish', event: { kind: 39999, content: '', tags: [['d', 'ord-new'], ['d', 'installed-firmware']] } },
      { name: 'd tag naming the record after an empty one', run: 'publish', event: { kind: 39999, content: '', tags: [['d', ''], ['d', 'installed-firmware']] } },
      { name: 'second d tag naming a firmware node', run: 'publish', event: { kind: 39999, content: '', tags: [['d', 'ord-new'], ['d', 'fw-one']] } },
      { name: 'second d tag naming an ordinary node', run: 'publish', event: { kind: 39999, content: '', tags: [['d', 'ord-new'], ['d', 'ord-one']] } },
      { name: 'second d tag naming the record, signed already', run: 'publish', presigned: true, event: { kind: 39999, content: '', tags: [['d', 'ord-new'], ['d', 'installed-firmware']] } },
      { name: 'request to vanish, signed already', run: 'publish', presigned: true, event: { kind: 62, content: '', tags: [['relay', 'ALL_RELAYS']] } },
      { name: 'b tag naming the record, signed already', run: 'publish', presigned: true, event: { kind: 39999, content: '', tags: [['d', 'ord-new'], ['b', U.record]] } },
      { name: 'b tag naming a firmware node, signed already', run: 'publish', presigned: true, event: { kind: 39999, content: '', tags: [['d', 'ord-new'], ['b', U.fwOne]] } },
    ], { safetyOn });
    const refused = { firmware: safetyOn, record: true, 'second d tag naming a firmware node': safetyOn, 'second d tag naming the record': true, 'd tag naming the record after an empty one': true, 'second d tag naming the record, signed already': true, 'nothing answers': true, 'request to vanish': true, 'b tag naming the record': true, 'a tag naming the record': true, 'request to vanish, signed already': true, 'b tag naming the record, signed already': true };
    for (const [name, r] of Object.entries(got)) {
      const what = `${name}, safety=${safetyOn}: published=${r.published} ${show(r.body).slice(0, 300)}`;
      if (name.startsWith('target ')) assert(r.status === 400 && r.published === 0, `malformed and not published: ${what}`);
      else if (refused[name]) assert(r.status === 409 && r.published === 0 && r.signed === 0, `refused, nothing signed or published: ${what}`);
      else assert(r.status === 200 && r.published === 1, `published: ${what}`);
    }
    assert(got['nothing answers'].body.code === 'firmware-check-unavailable', `the refusal says the check couldn't be made; got ${show(got['nothing answers'].body)}`);
  }
});

// ── Counts ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('IM7: each item of a zip counts once: a malformed one as failed and not refused, a locked one as refused and not failed', () => {
  const item = (slug, ev) => ({ slug, event: ev, word: wordOf(slug) });
  const { counts } = F.runCases([{ name: 'counts', run: 'zip', items: [
    item('malformed', event(null, [['name', 'x']])), item('locked', event('fw-one', [], { pubkey: TA })), item('ordinary', event('ord-new')),
  ] }], { safetyOn: true });
  const { imported, skipped, failed, refusedCount, refused, total } = counts.body;
  assert(show({ imported, skipped, failed, refusedCount, total }) === show({ imported: 1, skipped: 0, failed: 1, refusedCount: 1, total: 3 }), `one of each; got ${show(counts.body)}`);
  assert(refused.length === 1 && refused[0].slug === 'locked', `only the locked item is listed as refused; got ${show(refused)}`);
});

test('IM8: a zip item whose lock check fails is listed as failed and not written, and the items before and after it go in', () => {
  const item = (slug, ev) => ({ slug, event: ev, word: wordOf(slug) });
  const [first, second, third] = ['ord-first', 'ord-second', 'ord-third'].map((d) => event(d));
  for (const safetyOn of [true, false]) {
    const { got } = F.runCases([{ name: 'got', run: 'zip', nodeReadFailsFor: second.id, items: [item('first', first), item('second', second), item('third', third)] }], { safetyOn });
    const statuses = (got.body.results || []).map((r) => [r.slug, r.status]);
    assert(got.status === 200 && show(statuses) === show([['first', 'imported'], ['second', 'failed'], ['third', 'imported']]),
      `safety=${safetyOn}: the second item failed and the others went in; got ${got.status} ${show(got.body)}`);
    assert(got.published === 2 && got.body.results[1].error && got.body.refusedCount === 0,
      `safety=${safetyOn}: the failed item has its reason and wasn't published; got published=${got.published} ${show(got.body.results)}`);
  }
});

// ── One answer for one link ──────────────────────────────────────────────────────────────────────────────────────

test('IM9: set-b-tag, the zip import and event-update give one answer for one link, and a refusal signs, publishes and writes nothing', () => {
  const FROM = [['ord-one', U.ordOne], ['fw-one', U.fwOne]];
  const TO = [['the record', U.record, 'record'], ['a firmware node', U.fwTwo, 'firmware'], ['a firmware header', U.wordHeader, 'firmware'], ['an ordinary node', U.ordTwo, 'ordinary'], ['another author\'s node', at(39998, 'shared', OTHER), 'ordinary']];
  for (const safetyOn of [true, false]) {
    for (const listed of [true, false]) {
      const cases = [];
      const links = [];
      for (const [d, uuid] of FROM) for (const [to, target, what] of TO) for (const marker of ['pointer', 'inherit']) {
        const name = `${marker} from ${d} to ${to}`;
        links.push({ name, uuid, target, what, marker });
        const ev = event(d, [['name', d], ['b', target, marker]], { pubkey: TA });
        cases.push(zip(`zip: ${name}`, ev, { listed }), update(`event-update: ${name}`, ev, { listed }), { name: `set-b-tag: ${name}`, run: 'set-b-tag', body: { uuid, target, marker }, listed });
      }
      const got = F.runCases(cases, { safetyOn });
      for (const { name, uuid, target, what, marker } of links) {
        const z = got[`zip: ${name}`];
        const u = got[`event-update: ${name}`];
        const s = got[`set-b-tag: ${name}`];
        const label = `${name}, safety=${safetyOn}, ${listed ? 'listed' : 'unlisted'}`;
        const refused = what === 'record' || !listed || (safetyOn && uuid === U.fwOne);
        const code = (z.body.refused[0] || {}).code || null;
        assert((code !== null) === refused && (u.status === 409) === refused && (s.status === 409) === refused, `${label}: the three routes ${refused ? 'refuse' : 'take'} it; got zip ${code}, event-update ${u.status}, set-b-tag ${s.status} ${show(s.body)}`);
        if (refused) {
          assert(u.body.code === code && s.body.code === code, `${label}: one code; got ${show([code, u.body.code, s.body.code])}`);
          assert(s.signed === 0 && s.published === 0 && s.graph.same, `${label}: nothing signed, published or written; got signed=${s.signed} published=${s.published} ${show(s.graph.links)}`);
          continue;
        }
        const type = marker === 'inherit' ? 'INHERITS_FROM' : 'REFERENCES';
        assert(s.signed === 1 && s.published === 1 && s.graph.links.some((l) => l.change === 'added' && l.type === type && l.from.includes(uuid) && l.to.includes(target)), `${label}: signed, published and linked; got ${show(s.graph.links)}`);
      }
    }
  }
});

test('IM10: set-b-tag checks every tag of the event it would sign, and still takes a tag out', () => {
  const set = (name, tags, body = {}, more = {}) => ({ name, run: 'set-b-tag', body: { uuid: U.ordOne, target: U.ordTwo, ...body }, extraTags: { [U.ordOne]: tags }, ...more });
  for (const safetyOn of [true, false]) {
    const got = F.runCases([
      set('beside an a tag naming the record', [['a', U.record]]),
      set('beside a b tag naming the record', [['b', U.record, 'pointer']]),
      set('beside an e tag naming the record\'s event', [['e', ID.record]], {}, { recordIsEvent: true }),
      set('beside an a tag naming a firmware node', [['a', U.fwOne]]),
      set('beside a b tag naming a firmware node', [['b', U.fwOne, 'pointer']]),
      set('taking out a b tag naming the record', [['b', U.record, 'pointer']], { target: U.record, remove: true }),
      set('taking out an ordinary b tag', [['b', U.ordTwo, 'pointer']], { remove: true }),
    ], { safetyOn });
    for (const [name, r] of Object.entries(got)) {
      const what = `${name}, safety=${safetyOn}: ${r.status} signed=${r.signed} published=${r.published} ${show(r.body)}`;
      if (name.startsWith('beside') && name.includes('record')) assert(r.status === 409 && /^firmware-/.test(r.body.code) && r.signed === 0 && r.published === 0 && r.graph.same, `refused, nothing signed, published or written: ${what}`);
      else assert(r.status === 200 && r.signed === 1 && r.published === 1, `goes in: ${what}`);
    }
  }
});

// ── What a zip's import leaves out ───────────────────────────────────────────────────────────────────────────────

test('IM11: the answer lists every relationship of a zip that was left out, with its reason, and the ones after it are made', () => {
  const good = { nodeFrom: { slug: 'one' }, nodeTo: { slug: 'two' }, relationshipType: { slug: 'CITES' } };
  const rel = (from, to, type) => ({ nodeFrom: { slug: from }, nodeTo: { slug: to }, relationshipType: { slug: type } });
  const nodes = [...pair(U.ordOne, U.ordTwo), { slug: 'gone', uuid: at(39999, 'not-here') }];
  const withRels = (name, relationships, more = {}, graph = {}) => {
    const c = graphZip(name, nodes, [], more);
    c.items[0].word.graph = { nodes, relationships, ...graph };
    return c;
  };
  /** [name, the relationship left out, the from, to and type its entry gives, more] */
  const LEFT_OUT = [
    ['a slug graph.nodes doesn\'t give', rel('one', 'three', 'CITES'), ['one', 'three', 'CITES']],
    ['a type that isn\'t a type\'s name', rel('one', 'two', 'cites it'), ['one', 'two', 'cites it']],
    ['no type', { nodeFrom: { slug: 'one' }, nodeTo: { slug: 'two' } }, ['one', 'two', undefined]],
    ['no end', { nodeFrom: { slug: 'one' }, relationshipType: { slug: 'CITES' } }, ['one', undefined, 'CITES']],
    ['an empty entry', null, [undefined, undefined, undefined]],
    ['an end the graph doesn\'t hold', rel('one', 'gone', 'CITES'), ['one', 'gone', 'CITES']],
    ['a write the graph doesn\'t answer', rel('one', 'two', 'QUOTES'), ['one', 'two', 'QUOTES'], { linkWriteFails: 'QUOTES' }],
  ];
  const got = F.runCases([
    ...LEFT_OUT.map(([name, bad, , more]) => withRels(name, [bad, good], more)),
    withRels('an empty node entry', [good], {}, { nodes: [null, ...nodes] }),
    withRels('nodes not a list', [good], {}, { nodes: 5 }),
    withRels('relationships not a list', 5),
    withRels('a check the graph doesn\'t answer', [good, rel('two', 'one', 'CITES')], { readFailsNaming: U.ordTwo }),
    (() => { const c = withRels('a word that isn\'t a graph', [good, good]); c.items[0].word.word.wordTypes = ['word']; return c; })(),
    { ...zip('a membership the graph doesn\'t answer', event('ord-new')), linkWriteFails: 'HAS_ELEMENT' },
    { ...zip('concepts the graph doesn\'t answer', event('ord-new')), conceptReadFails: true },
  ], { safetyOn: true });
  const entries = (name) => got[name].body.skippedRelationships || [];
  const wrong = [];
  const check = (name, ok) => { if (!ok) wrong.push(`${name}: ${show({ status: got[name].status, made: got[name].body.graphRelsCreated, skipped: entries(name) }).slice(0, 500)}`); };
  for (const [name, , [from, to, type]] of LEFT_OUT) {
    const list = entries(name);
    check(name, got[name].body.graphRelsCreated === 1 && list.length === 1 && list[0].slug === 'graph-item' && list[0].reason && list[0].from === from && list[0].to === to && list[0].type === type);
  }
  check('an empty node entry', got['an empty node entry'].body.graphRelsCreated === 1);
  check('nodes not a list', got['nodes not a list'].body.graphRelsCreated === 0 && entries('nodes not a list').length === 1);
  check('relationships not a list', entries('relationships not a list').length === 1);
  check('a check the graph doesn\'t answer', got['a check the graph doesn\'t answer'].body.graphRelsCreated === 0 && entries('a check the graph doesn\'t answer').length === 2);
  check('a word that isn\'t a graph', got['a word that isn\'t a graph'].body.graphRelsCreated === 0 && entries('a word that isn\'t a graph').length === 2);
  for (const name of ['a membership the graph doesn\'t answer', 'concepts the graph doesn\'t answer']) check(name, entries(name).length === 1 && entries(name)[0].type === 'HAS_ELEMENT' && entries(name)[0].reason);
  assert(wrong.length === 0, `${wrong.length} left out without a word, or the good one not made:\n          ${wrong.join('\n          ')}`);
});

// ── The list the graph holds ─────────────────────────────────────────────────────────────────────────────────────

const signedAs = (d, more = {}) => ({ kind: 39999, content: '', tags: [['d', d]], ...more });
/** A write of each route to a node the graph's list names. */
const lockedCases = () => [
  zip('zip', event('fw-one', [], { pubkey: TA })),
  update('event-update', event('fw-one', [], { pubkey: TA })),
  { name: 'publish, signed as the assistant', run: 'publish', event: signedAs('fw-one') },
  { name: 'publish, signed already', run: 'publish', presigned: true, event: signedAs('fw-one') },
  { name: 'publish, a deletion', run: 'publish', event: { kind: 5, content: '', tags: [['a', U.fwOne]] } },
  { name: 'set-b-tag', run: 'set-b-tag', body: { uuid: U.fwOne, target: U.ordTwo } },
];

test('IM12: the zip import, event-update, strfry/publish and set-b-tag judge by the list the graph holds, not by a younger snapshot of an older one', () => {
  const cases = lockedCases();
  const got = F.runCases(cases.map((c) => ({ ...c, snapshot: 'older' })), { safetyOn: true });
  for (const { name, run } of cases) {
    const r = got[name];
    const code = run === 'zip' ? ((r.body.refused || [])[0] || {}).code : r.body.code;
    assert(code === 'firmware-node' && (run === 'zip' || r.status === 409), `${name}: refused firmware-node; got ${r.status} ${show(r.body)}`);
    assert(r.published === 0 && r.graph.same, `${name}: nothing published or written; got published=${r.published} ${show(r.graph.nodes)}`);
    assert(r.stampReads === 1 && r.loads === 1, `${name}: one read of the stamp, one load; got ${show([r.stampReads, r.loads])}`);
  }
});

test('IM13: while the list stays the same, each request reads its stamp once and loads nothing, a zip whatever the number of its items', () => {
  const item = (d) => ({ slug: d, event: event(d), word: wordOf(d) });
  const items = (n) => ({ run: 'zip', items: Array.from({ length: n }, (_, i) => item(`ord-new-${n}-${i}`)) });
  const cases = [...lockedCases(), { name: 'a zip of one', ...items(1) }, { name: 'a zip of twelve', ...items(12) }];
  const got = F.runCases(cases.map((c) => ({ ...c, snapshot: 'same' })), { safetyOn: true });
  for (const { name } of cases) assert(got[name].stampReads === 1 && got[name].loads === 0, `${name}: one read of the stamp, no load; got ${show([got[name].stampReads, got[name].loads])}`);
  assert(got['a zip of twelve'].body.imported === 12, `all twelve items went in; got ${show(got['a zip of twelve'].body)}`);
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  PASS  ${t.name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${t.name}\n        ${(err && err.message) || err}`);
      fail++;
    }
  }
  console.log(`\napi-routes-firmware-locks-imports: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
