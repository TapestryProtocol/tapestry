'use strict';
/**
 * The graph story graph-operations-first-slice #66's suites seed for test/helpers/graphFake.js: graph describe-node
 * (ADR graph-operations-first-slice/0066). TA, OWNER and ADMIN are test/helpers/graphOpsSuite.js's; OTHER and PEERS are
 * test/helpers/enumerationGraph.js's.
 *
 * prepareNodes(label) starts from test/helpers/describeConceptGraph.js's prepareDescribe, which says what it holds (bot
 * with its fields, its elements oddOne, brokenJson, loBot and hiBeside, crew under bot's superset, agent above it, and
 * the rest), and adds by hand:
 *
 *   oddOne's provenance  sentTo own and one relay, two letter ids in sentIds, and six change entries that name it, the
 *                        newest an admin's export nostr with a letter-sent for it and one for grokOne, the next an
 *                        owner's update-node with two field-changed and a tag-added for it
 *   hub        the assistant's, an element of bot: 27 LINKS out to link1…link27 (the assistant's), one more to loBot
 *              (lo's, left out from the owner's point of view), and 26 CITES in from cite1…cite26, so more than 25 each
 *              way; and a MENTIONS to itself
 *   plain      the assistant's, with no event and no concept
 *   placeholder  OTHER's NostrEvent with no created_at
 *   tangled    a property node in bot's tree and in person's
 *   offloaded  an element of bot whose json tag is an LMDB reference with its entry in the store; lost, one whose entry
 *              is missing
 *   word's header carries a firmware install record, cameFrom and installed
 *
 * → prepareDescribe's context, with nodes: the keys of these and of the nodes the suites describe (the person hi, oddOne's
 * d tag, bot's JSON schema node and primary property), entries (oddOne's six, newest first) and sent ({ to, ids }).
 */

const path = require('path');
const crypto = require('crypto');
const S = require('./graphOpsSuite');
const EG = require('./enumerationGraph');
const DG = require('./describeConceptGraph');
const G = require('./graphFake');
const P = require('./propertyGraph');

const { TA, OWNER, ADMIN, OTHER, PEERS } = EG;
const { assert } = S;

const RELAY = 'wss://relay.example.com';

async function prepareNodes(label) {
  const ctx = await DG.prepareDescribe(label);
  const { file } = ctx;
  const s = S.readState(file);
  const b = EG.builder(s);
  const node = (key) => b.byKey(key);
  const bot = { oKey: ctx.made.bot.key, conceptUuid: ctx.made.bot.address };
  const botSup = node(ctx.sup.bot);
  const nodes = {};
  const hex = (x) => crypto.createHash('sha256').update(String(x)).digest('hex');

  // oddOne: where export sent it, and six change entries that name it.
  const odd = node(ctx.el.oddOne);
  const sent = { to: ['own', RELAY], ids: [hex('odd letter 1'), hex('odd letter 2')] };
  odd.props.sentTo = [...sent.to];
  odd.props.sentIds = [...sent.ids];
  const entry = (at, byRole, byPubkey, operation, changes) => {
    const keys = [];
    for (const c of changes) for (const f of ['node', 'from', 'to', 'concept']) if (typeof c[f] === 'string' && !keys.includes(c[f])) keys.push(c[f]);
    const e = b.add(['GraphChange', 'TapestryNode'], { tapestryKey: b.key(), at, byRole, byPubkey, operation, keys, changes: JSON.stringify(changes) });
    return e.props.tapestryKey;
  };
  const entries = [];
  entries.push(entry('2026-12-01T00:00:06.000Z', 'admin', ADMIN, 'export nostr', [
    { change: 'letter-sent', node: odd.props.tapestryKey, address: odd.props.uuid, kind: 39999, was: null, now: { id: sent.ids[1], created_at: 1763000100 }, relays: [{ relay: 'own', status: 'accepted', reason: null }, { relay: RELAY, status: 'accepted', reason: null }] },
    { change: 'letter-sent', node: ctx.el.grokOne, address: node(ctx.el.grokOne).props.uuid, kind: 39999, was: null, now: { id: hex('grok letter'), created_at: 1763000100 }, relays: [{ relay: 'own', status: 'accepted', reason: null }] },
  ]));
  entries.push(entry('2026-12-01T00:00:05.000Z', 'owner', OWNER, 'graph update-node', [
    { change: 'field-changed', node: odd.props.tapestryKey, field: 'project', was: 'Nowhere', now: 'Somewhere' },
    { change: 'tag-added', node: odd.props.tapestryKey, field: 'n', now: 'odd' },
    { change: 'field-changed', node: odd.props.tapestryKey, field: 'undeclared', was: null, now: 'not in the schema' },
  ]));
  for (let i = 4; i >= 1; i--) entries.push(entry(`2026-12-01T00:00:0${i}.000Z`, 'owner', OWNER, 'graph update-node', [{ change: 'field-changed', node: odd.props.tapestryKey, field: 'project', was: null, now: `step ${i}` }]));
  nodes.oddTag = b.tagsOf(odd).find((t) => t.props.type === 'd').props.tapestryKey;

  // hub: more than 25 relationships each way.
  const hub = b.element({ holder: botSup, ...bot, name: 'Hub' }).node;
  const plainNode = (name, author = TA) => b.add(['ListItem', 'TapestryNode'], { uuid: `39999:${author}:${name}`, kind: 39999, pubkey: author, name, tapestryValue: name, created_at: 1763000000, tapestryKey: b.key() });
  const links = [];
  for (let i = 1; i <= 27; i++) { const n = plainNode(`link${i}`); b.link(hub, 'LINKS', n); links.push(n.props.tapestryKey); }
  b.link(hub, 'LINKS', node(ctx.el.loBot));
  const cites = [];
  for (let i = 1; i <= 26; i++) { const n = plainNode(`cite${i}`); b.link(n, 'CITES', hub); cites.push(n.props.tapestryKey); }
  b.link(hub, 'MENTIONS', hub);
  nodes.hub = hub.props.tapestryKey;

  // plain, with no event and no concept; placeholder, an event this graph doesn't hold.
  const plain = b.eventless({ uuid: `39999:${TA}:plain-node`, labels: ['ListItem'], name: 'plain node', tags: [['d', 'plain-node'], ['name', 'plain node']] });
  nodes.plain = plain.props.tapestryKey;
  nodes.placeholder = b.add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: `39999:${OTHER}:not-held`, kind: 39999, pubkey: OTHER, tapestryKey: b.key() }).props.tapestryKey;

  // tangled: a property node in bot's tree and in person's.
  const ppOf = (header) => b.coreOf(node(header), 'IS_THE_PRIMARY_PROPERTY_FOR');
  const tangled = b.eventless({ uuid: `39999:${TA}:tangled-property`, labels: ['ListItem', 'Property'], name: 'tangled', tags: [['d', 'tangled-property'], ['name', 'tangled']] });
  b.link(tangled, 'IS_A_PROPERTY_OF', ppOf(ctx.c.bot));
  b.link(tangled, 'IS_A_PROPERTY_OF', ppOf(ctx.c.person));
  nodes.tangled = tangled.props.tapestryKey;
  nodes.botPrimary = ppOf(ctx.c.bot).props.tapestryKey;

  // offloaded, its json tag an LMDB reference with its entry in the store; lost, one whose entry is missing.
  const off = b.element({ holder: botSup, ...bot, name: 'Offloaded' });
  const offJson = b.tagsOf(off.node).find((t) => t.props.type === 'json');
  const offEntry = JSON.parse(offJson.props.value);
  offJson.props.value = `lmdb:${off.node.props.tapestryKey}`;
  nodes.offloaded = off.node.props.tapestryKey;
  const lost = b.element({ holder: botSup, ...bot, name: 'Lost' }).node;
  b.tagsOf(lost).find((t) => t.props.type === 'json').props.value = `lmdb:${lost.props.tapestryKey}`;
  nodes.lost = lost.props.tapestryKey;

  // word's header: the record seed-firmware leaves on a node it installed.
  const word = node(ctx.c.word);
  const record = { cameFrom: { kind: 'file', address: 'concepts/word/header.json', id: hex('word header file') }, installed: { digest: hex('word header'), parts: { tags: hex('tags'), json: hex('json') } } };
  word.props.cameFrom = JSON.stringify(record.cameFrom);
  word.props.installed = JSON.stringify(record.installed);

  const person = s.nodes.find((n) => n.labels.includes('NostrUser') && n.props.pubkey === PEERS.hi && typeof n.props.tapestryKey === 'string');
  assert(person, 'the seed holds hi, a NostrUser with a tapestryKey');
  nodes.person = person.props.tapestryKey;

  G.writeState(file, s);
  P.storeEntries(path.dirname(file), [[nodes.offloaded, offEntry]]);
  return { ...ctx, nodes, entries, sent, links, cites, record, offEntry, RELAY };
}

module.exports = { prepareNodes, RELAY };
