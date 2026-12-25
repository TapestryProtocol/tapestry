'use strict';
/**
 * The zip import, event-update, publish and set-b-tag handlers, run over an in-memory graph and a stand-in relay, for
 * test/api-routes-firmware-locks-imports.test.js (ADR firmware-safety-switch/0006).
 *
 * As a module it gives the fixture's keys and addresses, and runCases(cases, { safetyOn }), which runs the cases in one
 * child process, each on a fresh copy of the graph. As a process it reads { cases, settingsPath } from stdin and prints
 * the results after @@RESULT@@.
 *
 * A case:
 *   { name, run: 'zip', items: [{ slug, event, word }] }     POST /api/io/imports/upload, then .../execute of every slug
 *   { name, run: 'event-update', uuid }                      POST /api/neo4j/event-update
 *   { name, run: 'publish', event, presigned }               POST /api/strfry/publish; presigned: true gives it the event
 *                                                            already signed by the assistant
 *   { name, run: 'set-b-tag', body }                         POST /api/normalize/set-b-tag
 * and, for any of them:
 *   relay          the events the relay holds; its #d filter matches any d tag, as a relay's tag filter does
 *   ids            { <address>: <event id> }: the event id a node of the graph holds
 *   recordIsEvent  true: the installed-firmware record's node carries the label NostrEvent
 *   without        addresses whose nodes, tags and links are left out of the graph
 *   listed         false: the graph holds no installed-firmware record, so firmware is unlisted
 *   sharedTag      { by, of }: the node at `by` also holds the first tag node of the node at `of`
 *   noAssistantKey    true: the assistant's public key can't be read
 *   relayAnswersAny   true: the relay answers its events for any filter
 *   nodeReadFailsFor  an event id: the graph's read of the nodes at that event's address or id fails
 *   extraTags         { <address>: [tags] }: tags a node of the graph holds beside its own
 *   tagUuids          { <tag node's address>: <address> }: another address for a tag node of the graph
 *   readFailsNaming   an address: the graph's read of the tag nodes of a list that holds it fails
 *   linkWriteFails    a relationship type: the graph's write of a link of that type fails
 *   conceptReadFails  true: the graph's read of its concepts fails
 *   relayFails, graphIdReadFails   true: the relay's scan, or the graph's read by event id, fails
 *   snapshot          'older' or 'same': the reader has just loaded a list that names firmware's header alone, or the
 *                     graph's own list, and its clock stands still, so the snapshot never grows old by itself. The result's
 *                     `stampReads` counts the handler's reads of the list's stamp, and `loads` its loads of a list
 *
 * Its result compares the whole graph before and after, node by node and link by link: `same`, and what changed at the
 * installed-firmware record and at firmware's nodes, a node's tag nodes counting as the node's own. `signed` and
 * `published` count the events the handler signed and the ones the relay was given.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const nt = require(path.join(ROOT, 'node_modules/nostr-tools'));
const pubOf = (hex) => nt.getPublicKey(Uint8Array.from(Buffer.from(hex, 'hex')));

const TA_PRIV = '33'.repeat(32);
const TA = pubOf(TA_PRIV);
const OTHER = pubOf('44'.repeat(32));
const OWNER = 'aa'.repeat(32);
const at = (kind, d, pubkey = TA) => `${kind}:${pubkey}:${d}`;

const U = {
  record: at(39999, 'installed-firmware'),
  wordHeader: at(39998, 'word'),
  wordSup: at(39999, 'word-superset'),
  fwOne: at(39999, 'fw-one'),
  fwTwo: at(39999, 'fw-two'),
  noteHeader: at(39998, 'note'),
  noteSup: at(39999, 'note-superset'),
  ordOne: at(39999, 'ord-one'),
  ordTwo: at(39999, 'ord-two'),
};
const FIRMWARE = [U.wordHeader, U.wordSup, U.fwOne, U.fwTwo];
const ID = {
  record: '99'.repeat(32), wordHeader: '11'.repeat(32), wordSup: '12'.repeat(32), fwOne: '15'.repeat(32), fwTwo: '16'.repeat(32),
  noteHeader: '21'.repeat(32), noteSup: '22'.repeat(32), ordOne: '25'.repeat(32), ordTwo: '26'.repeat(32),
};
/** The address of the tag node an event's id, a tag's place and its type give. */
const tagNode = (id, i, type) => `${id.slice(-8)}_${i}_${type}`;

function buildGraph(spec) {
  const state = { nodes: [], rels: [], nextEid: 1 };
  const eids = {};
  const without = new Set([...(spec.without || []), ...(spec.listed === false ? [U.record] : [])]);
  const link = (type, from, to) => { if (from && to) state.rels.push({ eid: state.nextEid++, type, from, to, props: {} }); };
  const add = (name, labels, tags, extra = {}) => {
    const uuid = U[name];
    if (without.has(uuid)) return;
    const [kind, pubkey] = uuid.split(':');
    const id = (spec.ids && spec.ids[uuid]) || ID[name];
    const eid = state.nextEid++;
    eids[name] = eid;
    state.nodes.push({ eid, labels: [...labels, 'TapestryNode'], props: { uuid, id, aTag: uuid, kind: Number(kind), pubkey, name, created_at: 1700000000, tapestryKey: `key-${name}`, ...extra } });
    [...tags, ...((spec.extraTags && spec.extraTags[uuid]) || [])].forEach((t, i) => {
      const tag = state.nextEid++;
      state.nodes.push({ eid: tag, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: (spec.tagUuids && spec.tagUuids[tagNode(id, i, t[0])]) || tagNode(id, i, t[0]), type: t[0], value: t[1], ...(t[2] ? { value1: t[2] } : {}), tapestryKey: `key-${name}-tag-${i}` } });
      link('HAS_TAG', eid, tag);
    });
  };
  const header = (singular) => JSON.stringify({ conceptHeader: { oNames: { singular }, oKeys: { singular } } });
  add('record', spec.recordIsEvent ? ['NostrEvent', 'ListItem'] : ['ListItem'], [
    ['d', 'installed-firmware'], ['name', 'record'],
    ['json', JSON.stringify({
      word: { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] },
      installedFirmware: { version: '1.0.0', at: '2026-12-23T00:00:00.000Z', references: [] },
      graph: { graphType: 'graph', nodes: FIRMWARE.map((slug) => ({ slug })), relationships: [] },
    })],
  ], { installed: JSON.stringify({ version: '1.0.0' }) });
  add('wordHeader', ['NostrEvent', 'ListHeader', 'ConceptHeader'], [['d', 'word'], ['json', header('word')]], { slug: 'word' });
  add('wordSup', ['NostrEvent', 'ListItem', 'Superset'], [['d', 'word-superset']]);
  add('fwOne', ['NostrEvent', 'ListItem'], [['d', 'fw-one'], ['name', 'fwOne']]);
  add('fwTwo', ['NostrEvent', 'ListItem'], [['d', 'fw-two'], ['name', 'fwTwo']]);
  add('noteHeader', ['NostrEvent', 'ListHeader', 'ConceptHeader'], [['d', 'note'], ['json', header('note')]], { slug: 'note' });
  add('noteSup', ['NostrEvent', 'ListItem', 'Superset'], [['d', 'note-superset']]);
  add('ordOne', ['NostrEvent', 'ListItem'], [['d', 'ord-one'], ['name', 'ordOne']]);
  add('ordTwo', ['NostrEvent', 'ListItem'], [['d', 'ord-two'], ['name', 'ordTwo']]);
  link('IS_THE_CONCEPT_FOR', eids.wordHeader, eids.wordSup);
  link('HAS_ELEMENT', eids.wordSup, eids.fwOne);
  link('HAS_ELEMENT', eids.wordSup, eids.fwTwo);
  link('IS_THE_CONCEPT_FOR', eids.noteHeader, eids.noteSup);
  link('HAS_ELEMENT', eids.noteSup, eids.ordOne);
  if (spec.sharedTag) {
    const of = state.nodes.find((n) => n.props.uuid === spec.sharedTag.of);
    const by = state.nodes.find((n) => n.props.uuid === spec.sharedTag.by);
    link('HAS_TAG', by.eid, state.rels.find((r) => r.type === 'HAS_TAG' && r.from === of.eid).to);
  }
  return state;
}

/** What changed between two graphs, each node and link named by the address it belongs to. */
function compare(before, after) {
  const owners = new Map();
  const byEid = new Map([...before.nodes, ...after.nodes].map((n) => [n.eid, n]));
  for (const r of before.rels) {
    if (r.type !== 'HAS_TAG') continue;
    if (!owners.has(r.to)) owners.set(r.to, new Set());
    owners.get(r.to).add(byEid.get(r.from).props.uuid);
  }
  const places = (eid) => [byEid.get(eid) && byEid.get(eid).props.uuid, ...(owners.get(eid) || [])];
  const text = (n) => JSON.stringify([[...n.labels].sort(), Object.entries(n.props).sort(([a], [b]) => (a < b ? -1 : 1))]);
  const was = new Map(before.nodes.map((n) => [n.eid, text(n)]));
  const now = new Map(after.nodes.map((n) => [n.eid, text(n)]));
  const nodes = [];
  for (const [eid, t] of now) if (!was.has(eid)) nodes.push({ change: 'added', places: places(eid) }); else if (was.get(eid) !== t) nodes.push({ change: 'changed', places: places(eid) });
  for (const eid of was.keys()) if (!now.has(eid)) nodes.push({ change: 'removed', places: places(eid) });
  const key = (r) => JSON.stringify([r.type, r.from, r.to, r.props]);
  const wasRels = new Set(before.rels.map(key));
  const nowRels = new Set(after.rels.map(key));
  const links = [];
  for (const r of after.rels) if (!wasRels.has(key(r))) links.push({ change: 'added', type: r.type, from: places(r.from), to: places(r.to) });
  for (const r of before.rels) if (!nowRels.has(key(r))) links.push({ change: 'removed', type: r.type, from: places(r.from), to: places(r.to) });
  const names = (list, set) => list.some((x) => set.includes(x));
  const linksAt = (set) => links.filter((l) => names(l.from, set) || names(l.to, set));
  return {
    same: nodes.length === 0 && links.length === 0,
    nodes, links,
    record: { nodes: nodes.filter((n) => names(n.places, [U.record])), links: linksAt([U.record]) },
    firmware: {
      nodes: nodes.filter((n) => names(n.places, FIRMWARE)),
      tagLinks: linksAt(FIRMWARE).filter((l) => l.type === 'HAS_TAG'),
      linksBetween: links.filter((l) => names(l.from, FIRMWARE) && names(l.to, FIRMWARE)),
    },
    nodesAt: Object.fromEntries(Object.values(U).map((u) => [u, after.nodes.filter((n) => n.props.uuid === u).length])),
  };
}

async function child() {
  const Module = require('module');
  const childProcess = require('child_process');
  const { EventEmitter } = require('events');
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const { cases, settingsPath } = JSON.parse(raw);
  process.env.TAPESTRY_SETTINGS_PATH = settingsPath;
  process.env.TA_PUBKEY = TA;
  process.env.BRAINSTORM_OWNER_PUBKEY = OWNER;
  const say = process.stdout.write.bind(process.stdout);
  for (const l of ['log', 'info', 'debug', 'warn', 'error']) console[l] = () => {};

  const stub = (file, exportsObj) => {
    const f = require.resolve(path.join(ROOT, file));
    const m = new Module(f, module);
    m.filename = f; m.loaded = true; m.exports = exportsObj;
    require.cache[f] = m;
  };
  const E = require('./cypherEngine');
  let state = null;
  let spec = {};
  let relay = [];
  let published = [];
  let signed = 0;
  stub('node_modules/nostr-tools', { ...nt, finalizeEvent: (...args) => { signed += 1; return nt.finalizeEvent(...args); } });
  let stampReads = 0;
  let loads = 0;
  const read = async (q, p = {}) => {
    if (/\)\s+RETURN n\.installed AS installed\s*$/.test(q)) stampReads += 1;
    if (/RETURN t\.value AS json, n\.installed AS installed/.test(q)) loads += 1;
    if (spec.readFailsNaming && p && Array.isArray(p.uuids) && p.uuids.includes(spec.readFailsNaming)) throw new Error('the graph did not answer');
    if (spec.conceptReadFails && /nodeLabelRequired|supersetUuid/.test(q)) throw new Error('the graph did not answer');
    if (spec.graphIdReadFails && /n\.id IN/.test(q)) throw new Error('the graph did not answer');
    if (spec.nodeReadFailsFor && p && p.id === spec.nodeReadFailsFor) throw new Error('the graph did not answer');
    return E.run(state, q, p || {}, { write: false }).rows;
  };
  const writeStatements = async (stmts) => {
    if (spec.linkWriteFails && stmts.some((s) => s.cypher.includes(`[:${spec.linkWriteFails}]->`))) throw new Error('the graph did not answer');
    const next = JSON.parse(JSON.stringify(state)); // one transaction: all of the statements land, or none
    const out = stmts.map((s) => E.run(next, s.cypher, s.params || {}, { write: true }).rows);
    state = next;
    return out;
  };
  stub('src/lib/neo4j-driver', {
    runCypher: read,
    writeCypher: async (cypher, params) => (await writeStatements([{ cypher, params }]))[0],
    writeStatements,
    getDriver: () => { throw new Error('no live driver'); }, closeDriver: async () => {}, toJS: (x) => x,
  });
  require(path.join(ROOT, 'src/operations/graph')).read = read;
  stub('src/utils/assistantKeys', { getOwnerAssistantKeys: async () => ({ privkey: TA_PRIV, pubkey: TA }), getOwnerAssistantPubkey: () => (spec.noAssistantKey ? null : TA) });

  childProcess.exec = (cmd, opts, cb) => {
    const done = typeof opts === 'function' ? opts : cb;
    const stdin = new EventEmitter();
    const s = String(cmd).trim();
    if (s.startsWith('strfry import')) {
      let buf = '';
      stdin.write = (c) => { buf += String(c); return true; };
      stdin.end = (c) => {
        if (c) buf += String(c);
        published.push(...buf.split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)));
        setImmediate(() => done(null, '', ''));
      };
    } else {
      const f = JSON.parse(/^strfry scan '([\s\S]*)'$/.exec(s)[1].replace(/'\\''/g, "'"));
      const hits = relay.filter((ev) => spec.relayAnswersAny || ((!f.kinds || f.kinds.includes(ev.kind)) && (!f.authors || f.authors.includes(ev.pubkey))
        && (!f.ids || f.ids.includes(ev.id)) && (!f['#d'] || ev.tags.some((t) => t[0] === 'd' && f['#d'].includes(t[1])))));
      setImmediate(() => (spec.relayFails ? done(new Error('the relay did not answer'), '', '') : done(null, hits.map((ev) => `${JSON.stringify(ev)}\n`).join(''), '')));
    }
    return { stdin };
  };

  const routes = {};
  const app = { get: () => {}, post: (p, ...h) => { routes[p] = h[h.length - 1]; } };
  require(path.join(ROOT, 'src/api/io')).registerIORoutes(app);
  const { handleEventUpdate } = require(path.join(ROOT, 'src/api/neo4j/eventSync'));
  const { handlePublishEvent } = require(path.join(ROOT, 'src/api/strfry/commands/publishEvent'));
  const normalize = {};
  await require(path.join(ROOT, 'src/api/normalize')).registerNormalizeRoutes({ use: () => {}, get: () => {}, post: (p, ...h) => { normalize[p] = h[h.length - 1]; }, put: () => {}, delete: () => {} });
  const routeFirmware = require(path.join(ROOT, 'src/lib/routeFirmware'));
  const reader = require(path.join(ROOT, 'src/lib/installedFirmware'));
  const ensure = reader.ensure;
  const clock = Date.now();
  reader.ensure = (readOf, opts) => ensure(readOf, { ...opts, ...(spec.snapshot ? { now: clock } : {}) });
  /** The reader's snapshot of the graph as it stands, or with an older list in the place of its own. */
  const takeSnapshot = async (kind) => {
    const own = state;
    if (kind === 'older') {
      state = JSON.parse(JSON.stringify(state));
      const list = state.nodes.find((n) => n.props.uuid === U.record);
      const tag = state.nodes.find((n) => n.props.type === 'json' && state.rels.some((r) => r.type === 'HAS_TAG' && r.from === list.eid && r.to === n.eid));
      const value = JSON.parse(tag.props.value);
      value.graph.nodes = [{ slug: U.wordHeader }];
      tag.props.value = JSON.stringify(value);
      list.props.installed = JSON.stringify({ version: '0.9.0' });
    }
    await reader.ensure(read);
    if (reader.isFirmwareNode(U.fwOne) !== (kind === 'same')) throw new Error(`the ${kind} list is not in the snapshot`);
    state = own;
  };
  const AdmZip = require(path.join(ROOT, 'node_modules/adm-zip'));
  const call = (handler, req) => new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      status(c) { this.statusCode = c; return this; },
      json(body) { resolve({ status: this.statusCode, body: JSON.parse(JSON.stringify(body)) }); return this; },
    };
    Promise.resolve(handler({ method: 'POST', headers: {}, query: {}, params: {}, body: {}, localTrusted: true, ...req }, res)).catch(reject);
  });

  const results = {};
  for (const c of cases) {
    spec = c;
    state = buildGraph(c);
    relay = c.relay || [];
    published = [];
    signed = 0;
    reader.invalidate();
    if (c.snapshot) await takeSnapshot(c.snapshot);
    stampReads = 0;
    loads = 0;
    const before = JSON.parse(JSON.stringify(state));
    let answer;
    if (c.run === 'zip') {
      const zip = new AdmZip();
      zip.addFile('manifest.json', Buffer.from(JSON.stringify({ exportVersion: 2, words: [] })));
      for (const it of c.items) {
        zip.addFile(`raw/${it.slug}.event.json`, Buffer.from(JSON.stringify(it.event)));
        if (it.word) zip.addFile(`${it.slug}.json`, Buffer.from(JSON.stringify(it.word)));
      }
      const up = await call(routes['/api/io/imports/upload'], { file: { buffer: zip.toBuffer() } });
      answer = await call(routes['/api/io/imports/:tempId/execute'], { params: { tempId: up.body.tempId }, body: { slugs: c.items.map((it) => it.slug) } });
    } else if (c.run === 'event-update') {
      answer = await call(handleEventUpdate, { body: { uuid: c.uuid } });
    } else if (c.run === 'set-b-tag') {
      await new Promise((next) => { routeFirmware.loadFirst({}, {}, next); });
      answer = await call(normalize['/api/normalize/set-b-tag'], { body: c.body });
    } else {
      answer = await call(handlePublishEvent, { body: c.presigned
        ? { event: nt.finalizeEvent({ created_at: 1700009000, ...c.event }, Uint8Array.from(Buffer.from(TA_PRIV, 'hex'))), signAs: 'client' }
        : { event: c.event, signAs: 'assistant' } });
    }
    results[c.name] = { ...answer, published: published.length, signed, stampReads, loads, graph: compare(before, state) };
  }
  await new Promise((resolve) => say(`@@RESULT@@${JSON.stringify(results)}`, resolve));
  process.exit(0);
}

function runCases(cases, { safetyOn }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'import-lock-'));
  try {
    const settingsPath = path.join(dir, 'settings.json');
    fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: safetyOn } }));
    const r = spawnSync(process.execPath, [__filename], { cwd: ROOT, input: JSON.stringify({ cases, settingsPath }), encoding: 'utf8', timeout: 120000, maxBuffer: 64 * 1024 * 1024 });
    const i = String(r.stdout || '').indexOf('@@RESULT@@');
    if (i < 0) throw new Error(`the import child gave no result (status=${r.status}${r.error ? `, ${r.error.message}` : ''}): ${String(r.stderr || '').slice(-800)}`);
    return JSON.parse(r.stdout.slice(i + 10));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (require.main === module) child().catch((err) => { process.stderr.write(String(err && err.stack)); process.exit(1); });
module.exports = { TA, OTHER, U, ID, FIRMWARE, at, tagNode, runCases };
