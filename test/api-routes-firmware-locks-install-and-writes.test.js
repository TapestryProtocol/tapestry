'use strict';
/**
 * API write routes outside the operations list + per-call internal firmware install mark
 * (ADR firmware-safety-switch/0006).
 *
 * Stack-free: every case runs in an isolated child process over test/helpers/cypherEngine.js, an
 * in-memory strfry capture, an in-memory LMDB map, and a temp TAPESTRY_SETTINGS_PATH.
 *
 *   IW1   Internal firmware install mark: per-call in-memory mark; concurrent outside calls refused
 *         while install paused halfway; unmarked headers/body/query/cookie/session refused; mark
 *         cleared on normal return and throw; two concurrent installs don't clear each other;
 *         manual `node src/firmware/install.js` stops before first write with safety on.
 *   IW2   POST /api/normalize/create-element: checks landing address; record always refused (on &
 *         off); firmware node follows switch; new ordinary element in firmware concept passes.
 *   IW3   POST /api/normalize/create-concept (overwrite) & POST /api/normalize/save-schema: refuse
 *         firmware header/core/schema with safety on before first write; allow with safety off
 *         and on ordinary concepts.
 *   IW4   POST /api/strfry/publish: refuses assistant-authored firmware node (safety on) and
 *         installed-firmware record (safety on & off) for BOTH signAs:'assistant' and pre-signed
 *         signAs:'client', before strfry import; allows ordinary assistant & other-author events.
 *   IW5   POST /api/neo4j/event-update & POST /api/io/imports/:tempId/execute: event-update refuses
 *         locked addresses before writes; zip execute skips & lists refused items (firmware &
 *         record), takes ordinary items, and enforces link/label locks on firmware nodes.
 *   IW6   POST /api/neo4j/query: with safety on, a query its WRITE_KEYWORDS check matches is refused,
 *         and a read is answered.
 *   IW7   Proposed ADR 0006 records the install mark, who sets it, replacement, the routes it names,
 *         and POST /api/neo4j/query.
 *   IW8   POST /api/normalize/create-element: a slug in the json that isn't text or a number is refused before
 *         anything is signed, published or written.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ADR_0006 = path.join(ROOT, 'engineering-team/decisions/firmware-safety-switch/0006-internal-install-mark-and-write-routes.md');

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

const CHILD = `'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const childProcess = require('child_process');
const { EventEmitter } = require('events');

const ROOT = ${JSON.stringify(ROOT)};
const PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (req, ...rest) {
  if (typeof req === 'string' && req.startsWith(PREFIX)) req = path.join(ROOT, req.slice(PREFIX.length));
  return origResolve.call(this, req, ...rest);
};
function stubModule(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file; m.loaded = true; m.exports = exportsObj;
  require.cache[file] = m;
}

const E = require(path.join(ROOT, 'test/helpers/cypherEngine'));
const nt = require(path.join(ROOT, 'node_modules/nostr-tools'));
const TA_PRIV = '33'.repeat(32);
const TA_PUB = nt.getPublicKey(Uint8Array.from(Buffer.from(TA_PRIV, 'hex')));
const OTHER_PRIV = '44'.repeat(32);
const OTHER_PUB = nt.getPublicKey(Uint8Array.from(Buffer.from(OTHER_PRIV, 'hex')));
const OWNER_PUB = 'aa'.repeat(32);

const U = {
  record: '39999:' + TA_PUB + ':installed-firmware',
  wordHeader: '39998:' + TA_PUB + ':word',
  wordSup: '39999:' + TA_PUB + ':word-superset',
  wordSchema: '39999:' + TA_PUB + ':word-schema',
  wordPP: '39999:' + TA_PUB + ':word-primary-property',
  wordProps: '39999:' + TA_PUB + ':word-properties',
  wordPTG: '39999:' + TA_PUB + ':word-property-tree-graph',
  wordCG: '39999:' + TA_PUB + ':word-concept-graph',
  wordCore: '39999:' + TA_PUB + ':word-core-nodes-graph',
  fwElem: '39999:' + TA_PUB + ':fw-sample-elem',
  fwElem2: '39999:' + TA_PUB + ':fw-sample-elem-2',
  noteHeader: '39998:' + TA_PUB + ':note',
  noteSup: '39999:' + TA_PUB + ':note-superset',
  noteSchema: '39999:' + TA_PUB + ':note-schema',
  notePP: '39999:' + TA_PUB + ':note-primary-property',
  ordElem: '39999:' + TA_PUB + ':ord-sample-elem',
};

function buildState(spec = {}) {
  const state = { nodes: [], rels: [], nextEid: 1 };
  const addNode = (labels, props, tags = []) => {
    const id = state.nextEid++;
    const key = props.tapestryKey || crypto.randomUUID();
    state.nodes.push({ eid: id, labels: [...labels], props: { tapestryKey: key, ...props } });
    for (let i = 0; i < tags.length; i++) {
      const t = tags[i];
      const tid = state.nextEid++;
      state.nodes.push({
        eid: tid,
        labels: ['NostrEventTag', 'TapestryNode'],
        props: { uuid: props.uuid + ':tag:' + i, tapestryKey: crypto.randomUUID(), type: t[0], value: t[1] || '', value1: t[2] || null, value2: t[3] || null },
      });
      state.rels.push({ eid: state.nextEid++, type: 'HAS_TAG', from: id, to: tid, props: {} });
    }
    return { eid: id, key, uuid: props.uuid };
  };
  const addRel = (type, from, to, props = {}) => state.rels.push({ eid: state.nextEid++, type, from, to, props });

  const recJson = {
    word: { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] },
    installedFirmware: { version: '1.0.0', at: '2026-12-23T00:00:00.000Z', references: [] },
    graph: {
      graphType: 'graph',
      nodes: [
        { slug: U.wordHeader }, { slug: U.wordSup }, { slug: U.wordSchema }, { slug: U.wordPP },
        { slug: U.wordProps }, { slug: U.wordPTG }, { slug: U.wordCG }, { slug: U.wordCore },
        { slug: U.fwElem }, { slug: U.fwElem2 },
      ],
      relationships: [],
    },
  };
  if (spec && spec.lockOnlyCoreSuffix) {
    recJson.graph.nodes = [{ slug: U.noteHeader }, { slug: '39999:' + TA_PUB + ':word-' + spec.lockOnlyCoreSuffix }];
  }
  const addTaggedNode = (labels, props, tags = []) => {
    const id = state.nextEid++;
    const key = props.tapestryKey || crypto.randomUUID();
    state.nodes.push({ eid: id, labels: [...labels], props: { tapestryKey: key, ...props } });
    for (let i = 0; i < tags.length; i++) {
      const t = tags[i];
      const tid = state.nextEid++;
      const tagUuid = props.id ? (props.id.slice(-8) + '_' + i + '_' + t[0]) : (props.uuid + ':tag:' + i);
      state.nodes.push({
        eid: tid,
        labels: ['NostrEventTag', 'TapestryNode'],
        props: { uuid: tagUuid, tapestryKey: crypto.randomUUID(), type: t[0], value: t[1] || '', value1: t[2] || null, value2: t[3] || null },
      });
      state.rels.push({ eid: state.nextEid++, type: 'HAS_TAG', from: id, to: tid, props: {} });
    }
    return { eid: id, key, uuid: props.uuid };
  };
  void addTaggedNode;
  addNode(['ListItem', 'TapestryNode'], { uuid: U.record, id: '99'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'graph: installed firmware', tapestryValue: 'graph: installed firmware', created_at: 1700000001, installed: JSON.stringify({ version: '1.0.0' }) }, [
    ['d', 'installed-firmware'], ['name', 'graph: installed firmware'], ['json', JSON.stringify(recJson)],
  ]);
  const nWord = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.wordHeader, id: '11'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'word', tapestryValue: 'word', slug: 'word', created_at: 1700000002 }, [
    ['d', 'word'], ['names', 'word', 'words'], ['slug', 'word'], ['json', JSON.stringify({ word: { slug: 'concept-header-for-word', name: 'word', wordTypes: ['word', 'conceptHeader'] }, conceptHeader: { description: 'Original word.' } })],
  ]);
  const nWordSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.wordSup, id: '12'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'words', tapestryValue: 'words', created_at: 1700000003 }, [['d', 'word-superset'], ['name', 'words']]);
  const nWordSch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.wordSchema, id: '13'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'word schema', tapestryValue: 'word schema', created_at: 1700000004 }, [
    ['d', 'word-schema'], ['name', 'word schema'], ['json', JSON.stringify({ word: { slug: 'word-schema', name: 'word schema', wordTypes: ['word', 'validationTool', 'jsonSchema'] }, jsonSchema: { type: 'object', properties: { word: { type: 'object' } } } })],
  ]);
  const nWordPP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.wordPP, id: '14'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'word primary property', created_at: 1700000005 }, [['d', 'word-primary-property']]);
  const nFwElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.fwElem, id: '15'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Firmware Sample', tapestryValue: 'Firmware Sample', created_at: 1700000006 }, [
    ['d', 'fw-sample-elem'], ['name', 'Firmware Sample'], ['z', U.wordHeader], ['json', JSON.stringify({ word: { slug: 'fw-sample', name: 'Firmware Sample', wordTypes: ['word'] } })],
  ]);
  const nFwElem2 = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.fwElem2, id: '16'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Firmware Sample 2', tapestryValue: 'Firmware Sample 2', created_at: 1700000007 }, [
    ['d', 'fw-sample-elem-2'], ['name', 'Firmware Sample 2'], ['z', U.wordHeader], ['json', JSON.stringify({ word: { slug: 'fw-sample-2', name: 'Firmware Sample 2', wordTypes: ['word'] } })],
  ]);
  addRel('IS_THE_CONCEPT_FOR', nWord.eid, nWordSup.eid);
  addRel('IS_THE_JSON_SCHEMA_FOR', nWordSch.eid, nWord.eid);
  addRel('IS_THE_PRIMARY_PROPERTY_FOR', nWordPP.eid, nWord.eid);
  addRel('HAS_ELEMENT', nWordSup.eid, nFwElem.eid);
  addRel('HAS_ELEMENT', nWordSup.eid, nFwElem2.eid);

  const nNote = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.noteHeader, id: '21'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'note', tapestryValue: 'note', slug: 'note', created_at: 1700000010 }, [
    ['d', 'note'], ['names', 'note', 'notes'], ['slug', 'note'], ['json', JSON.stringify({ word: { slug: 'concept-header-for-note', name: 'note', wordTypes: ['word', 'conceptHeader'] }, conceptHeader: { description: 'Ordinary note.' } })],
  ]);
  const nNoteSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.noteSup, id: '22'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'notes', tapestryValue: 'notes', created_at: 1700000011 }, [['d', 'note-superset'], ['name', 'notes']]);
  const nNoteSch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.noteSchema, id: '23'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'note schema', tapestryValue: 'note schema', created_at: 1700000012 }, [
    ['d', 'note-schema'], ['name', 'note schema'], ['json', JSON.stringify({ word: { slug: 'note-schema', name: 'note schema', wordTypes: ['word', 'validationTool', 'jsonSchema'] }, jsonSchema: { type: 'object', properties: { note: { type: 'object' } } } })],
  ]);
  const nNotePP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.notePP, id: '24'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'note primary property', created_at: 1700000013 }, [['d', 'note-primary-property']]);
  const nOrdElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.ordElem, id: '25'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ordinary Sample', tapestryValue: 'Ordinary Sample', created_at: 1700000014 }, [
    ['d', 'ord-sample-elem'], ['name', 'Ordinary Sample'], ['z', U.noteHeader], ['json', JSON.stringify({ word: { slug: 'ord-sample', name: 'Ordinary Sample', wordTypes: ['word', 'note'] } })],
  ]);
  addRel('IS_THE_CONCEPT_FOR', nNote.eid, nNoteSup.eid);
  addRel('IS_THE_JSON_SCHEMA_FOR', nNoteSch.eid, nNote.eid);
  addRel('IS_THE_PRIMARY_PROPERTY_FOR', nNotePP.eid, nNote.eid);
  addRel('HAS_ELEMENT', nNoteSup.eid, nOrdElem.eid);

  return { state, keys: { wordHeader: nWord.key, noteHeader: nNote.key } };
}

function signEv(privHex, tpl) {
  return nt.finalizeEvent({ created_at: 1700001000, content: '', ...tpl }, Uint8Array.from(Buffer.from(privHex, 'hex')));
}

async function main() {
  let raw = '';
  for await (const ch of process.stdin) raw += ch;
  const spec = JSON.parse(raw);

  process.env.TAPESTRY_SETTINGS_PATH = spec.settingsPath;
  process.env.TA_PUBKEY = TA_PUB;
  process.env.BRAINSTORM_OWNER_PUBKEY = OWNER_PUB;
  process.env.TAPESTRY_LOCAL_TRUST = 'on';

  for (const l of ['log', 'info', 'debug', 'warn', 'error']) console[l] = () => {};

  const { state, keys } = buildState(spec);
  let signings = 0;
  const origNt = require(path.join(ROOT, 'node_modules/nostr-tools'));
  const ntStub = { ...origNt, finalizeEvent: (...args) => { signings++; return origNt.finalizeEvent(...args); } };
  stubModule(require.resolve(path.join(ROOT, 'node_modules/nostr-tools')), ntStub);
  if (spec.extraFixture === 'foreign-schema-fw' || spec.extraFixture === 'foreign-schema-record') {
    const dTarget = spec.extraFixture === 'foreign-schema-record' ? 'installed-firmware' : 'word-schema';
    const addN = (labels, props, tags = []) => {
      const id = state.nextEid++;
      const key = props.tapestryKey || crypto.randomUUID();
      state.nodes.push({ eid: id, labels: [...labels], props: { tapestryKey: key, ...props } });
      for (let i = 0; i < tags.length; i++) {
        const t = tags[i]; const tid = state.nextEid++;
        state.nodes.push({ eid: tid, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: props.uuid + ':tag:' + i, tapestryKey: crypto.randomUUID(), type: t[0], value: t[1] || '', value1: t[2] || null, value2: t[3] || null } });
        state.rels.push({ eid: state.nextEid++, type: 'HAS_TAG', from: id, to: tid, props: {} });
      }
      return { eid: id, key, uuid: props.uuid };
    };
    const h = addN(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: '39998:' + TA_PUB + ':foreignsch', id: '71'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'foreignsch', slug: 'foreignsch', created_at: 1700000020 }, [['d', 'foreignsch'], ['names', 'foreignsch', 'foreignschs'], ['slug', 'foreignsch']]);
    const s = addN(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: '39999:' + OTHER_PUB + ':foreign-sch-node', id: '72'.repeat(32), kind: 39999, pubkey: OTHER_PUB, name: 'foreign schema', created_at: 1700000021 }, [['d', dTarget], ['json', JSON.stringify({ word: { slug: 'foreign-sch', wordTypes: ['word', 'validationTool', 'jsonSchema'] }, jsonSchema: { type: 'object' } })]]);
    state.rels.push({ eid: state.nextEid++, type: 'IS_THE_JSON_SCHEMA_FOR', from: s.eid, to: h.eid, props: {} });
    keys.foreignSchHeader = h.key;
  }
  if (spec.extraFixture === 'two-pp-fw' || spec.extraFixture === 'pp-landing-fw' || spec.extraFixture === 'pp-landing-record') {
    const noteHeaderNode = state.nodes.find((n) => n.props.uuid === U.noteHeader);
    const id = state.nextEid++;
    const isDirect = spec.extraFixture === 'two-pp-fw';
    const ppUuid = isDirect ? U.wordPP : ('39999:' + OTHER_PUB + ':word-primary-property');
    const ppDTag = spec.extraFixture === 'pp-landing-record' ? 'installed-firmware' : 'word-primary-property';
    if (isDirect) {
      const existingWordPP = state.nodes.find((n) => n.props.uuid === U.wordPP);
      state.rels.push({ eid: state.nextEid++, type: 'IS_THE_PRIMARY_PROPERTY_FOR', from: existingWordPP.eid, to: noteHeaderNode.eid, props: {} });
    } else {
      state.nodes.push({ eid: id, labels: ['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], props: { uuid: ppUuid, id: '73'.repeat(32), kind: 39999, pubkey: OTHER_PUB, name: 'primary property', tapestryKey: crypto.randomUUID(), created_at: 1700000022 } });
      const tid = state.nextEid++;
      state.nodes.push({ eid: tid, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: ppUuid + ':tag:0', tapestryKey: crypto.randomUUID(), type: 'd', value: ppDTag, value1: null, value2: null } });
      state.rels.push({ eid: state.nextEid++, type: 'HAS_TAG', from: id, to: tid, props: {} });
      state.rels.push({ eid: state.nextEid++, type: 'IS_THE_PRIMARY_PROPERTY_FOR', from: id, to: noteHeaderNode.eid, props: {} });
    }
  }
  if (spec.extraFixture === 'phase2-fixtures') {
    const addN = (labels, props, tags = []) => {
      const id = state.nextEid++;
      const key = props.tapestryKey || crypto.randomUUID();
      state.nodes.push({ eid: id, labels: [...labels], props: { tapestryKey: key, ...props } });
      for (let i = 0; i < tags.length; i++) {
        const t = tags[i]; const tid = state.nextEid++;
        state.nodes.push({ eid: tid, labels: ['NostrEventTag', 'TapestryNode'], props: { uuid: props.uuid + ':tag:' + i, tapestryKey: crypto.randomUUID(), type: t[0], value: t[1] || '', value1: t[2] || null, value2: t[3] || null } });
        state.rels.push({ eid: state.nextEid++, type: 'HAS_TAG', from: id, to: tid, props: {} });
      }
      return { eid: id, key, uuid: props.uuid };
    };
    // Concept whose superset is U.record (for Phase 2 membership record lock)
    const recHolder = addN(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: '39998:' + TA_PUB + ':recholder', id: '81'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'recholder', created_at: 1700000030 }, [['d', 'recholder'], ['json', JSON.stringify({ conceptHeader: { oNames: { singular: 'recholder' }, oKeys: { singular: 'recholder' } } })]]);
    const recNode = state.nodes.find((n) => n.props.uuid === U.record);
    state.rels.push({ eid: state.nextEid++, type: 'IS_THE_CONCEPT_FOR', from: recHolder.eid, to: recNode.eid, props: {} });
    // Concept with nodeLabelRequired: true (for Phase 2 label lock)
    const fl = addN(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: '39998:' + TA_PUB + ':flagged', id: '82'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'flagged', created_at: 1700000031 }, [['d', 'flagged'], ['json', JSON.stringify({ conceptHeader: { oNames: { singular: 'flagged' }, oKeys: { singular: 'flagged' }, oLabels: { singular: 'Flagged' }, 'x-tapestry': { neo4j: { nodeLabelRequired: true } } } })]]);
    const flSup = addN(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: '39999:' + TA_PUB + ':flagged-superset', id: '83'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'flaggeds', created_at: 1700000032 }, [['d', 'flagged-superset']]);
    state.rels.push({ eid: state.nextEid++, type: 'IS_THE_CONCEPT_FOR', from: fl.eid, to: flSup.eid, props: {} });
    // Also give fwElem its real tag node uuid matching id '15'.repeat(32)
    const fwEl = state.nodes.find((n) => n.props.uuid === U.fwElem);
    const dRel = state.rels.find((r) => r.type === 'HAS_TAG' && r.from === fwEl.eid);
    const dTagNode = dRel && state.nodes.find((n) => n.eid === dRel.to);
    if (dTagNode) dTagNode.props.uuid = '15'.repeat(32).slice(-8) + '_0_d';
  }
  let neo4jWrites = 0;
  const runCypher = async (q, p = {}) => {
    if (spec.flipSafetyAtConceptLookup && String(q).includes("collect(jt.value)")) {
      fs.writeFileSync(spec.settingsPath, JSON.stringify({ firmwareSafety: { on: true } }));
    }
    return E.run(state, q, p || {}, { write: false }).rows;
  };
  const writeCypher = async (q, p = {}) => { neo4jWrites++; return E.run(state, q, p || {}, { write: true }).rows; };
  const writeStatements = async (stmts) => {
    const out = [];
    for (const s of stmts) {
      neo4jWrites++;
      out.push(E.run(state, typeof s === 'string' ? s : s.cypher, typeof s === 'string' ? {} : (s.params || {}), { write: true }).rows);
    }
    return out;
  };
  stubModule(require.resolve(path.join(ROOT, 'src/lib/neo4j-driver')), {
    runCypher, writeCypher, writeStatements,
    streamCypher: async (q, p, on) => { for (const r of await runCypher(q, p)) on(r); },
    explainCypher: async () => ({ operatorType: 'ProduceResults', arguments: {}, children: [] }),
    getDriver: () => { throw new Error('no live driver'); }, closeDriver: async () => {}, toJS: (x) => x,
  });
  const opsGraph = require(path.join(ROOT, 'src/operations/graph'));
  opsGraph.read = runCypher;
  opsGraph.writeTransaction = async (fn) => fn({ read: runCypher, run: async (q, p) => { neo4jWrites++; return E.run(state, q, p || {}, { write: true }); } });

  stubModule(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
    getOwnerAssistantKeys: async () => ({ privkey: TA_PRIV, pubkey: TA_PUB }),
    getOwnerAssistantPubkey: () => TA_PUB,
  });
  const lmdb = new Map();
  stubModule(require.resolve(path.join(ROOT, 'src/lib/tapestry-store')), {
    get: (k) => lmdb.get(k) || null,
    put: async (k, data) => { const e = { updatedAt: 1700000000, data }; lmdb.set(k, e); return e; },
    remove: async (k) => lmdb.delete(k), stats: () => ({ entries: lmdb.size }), listKeys: () => [...lmdb.keys()], close: async () => {}, getDb: () => null,
  });

  const publishedEvents = [];
  const relayEvents = new Map();
  // Seed strfry relay with newer events for event-update tests
  const seedRelayEv = (privHex, kind, dTag, name, extraTags = []) => {
    const ev = signEv(privHex, { kind, created_at: 1700005000, tags: [['d', dTag], ['name', name], ...extraTags] });
    relayEvents.set(kind + ':' + ev.pubkey + ':' + dTag, ev);
    return ev;
  };
  seedRelayEv(TA_PRIV, 39999, 'fw-sample-elem', 'Firmware Sample Updated', [['z', U.wordHeader]]);
  seedRelayEv(TA_PRIV, 39999, 'installed-firmware', 'Updated Record');
  seedRelayEv(TA_PRIV, 39999, 'ord-sample-elem', 'Ordinary Sample Updated', [['z', U.noteHeader]]);

  childProcess.exec = function fakeExec(cmd, opts, cb) {
    if (typeof opts === 'function') { cb = opts; opts = {}; }
    const s = String(cmd || '').trim();
    if (s.startsWith('strfry import')) {
      const stdin = new EventEmitter();
      let buf = '';
      stdin.write = (c) => { buf += String(c); return true; };
      stdin.end = (c) => {
        if (c) buf += String(c);
        for (const line of buf.split('\\n')) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          publishedEvents.push(ev);
          const d = (ev.tags || []).find((t) => t[0] === 'd')?.[1];
          if (ev.kind >= 30000 && d) relayEvents.set(ev.kind + ':' + ev.pubkey + ':' + d, ev);
        }
        setImmediate(() => cb && cb(null, '', ''));
      };
      return { stdin };
    }
    if (s.startsWith('strfry scan')) {
      const m = s.match(/strfry scan '([\\s\\S]*)'/);
      const filter = m ? JSON.parse(m[1].replace(/'\\\\''/g, "'")) : {};
      const out = [];
      for (const ev of relayEvents.values()) {
        if (filter.kinds && !filter.kinds.includes(ev.kind)) continue;
        if (filter.authors && !filter.authors.includes(ev.pubkey)) continue;
        if (filter.ids && !filter.ids.includes(ev.id)) continue;
        if (filter['#d']) {
          const d = (ev.tags || []).find((t) => t[0] === 'd')?.[1];
          if (!filter['#d'].includes(d)) continue;
        }
        out.push(ev);
      }
      setImmediate(() => cb && cb(null, out.map((e) => JSON.stringify(e)).join('\\n') + (out.length ? '\\n' : ''), ''));
      return { stdin: new EventEmitter() };
    }
    setImmediate(() => cb && cb(new Error('unexpected exec: ' + s), '', ''));
    return { stdin: new EventEmitter() };
  };

  const express = require(path.join(ROOT, 'node_modules/express'));
  const app = express();
  app.use(express.json({ limit: '16mb' }));
  app.use((req, _res, next) => { req.localTrusted = true; next(); });

  const { registerNormalizeRoutes } = require(path.join(ROOT, 'src/api/normalize'));
  const { queryPost } = require(path.join(ROOT, 'src/api/neo4j/queryPost'));
  const { handlePublishEvent } = require(path.join(ROOT, 'src/api/strfry/commands/publishEvent'));
  const { handleEventUpdate } = require(path.join(ROOT, 'src/api/neo4j/eventSync'));
  const ioMod = require(path.join(ROOT, 'src/api/io'));
  await registerNormalizeRoutes(app);
  app.post('/api/neo4j/query', queryPost);
  app.post('/api/strfry/publish', handlePublishEvent);
  app.post('/api/neo4j/event-update', handleEventUpdate);
  ioMod.registerIORoutes(app);

  // Also test route for paused-install concurrency verification
  let pauseResolve = null;
  let pausedReached = null;
  let capturedPausedReq = null;
  app.post('/api/test/pause-install-step', (req, res) => {
    capturedPausedReq = req;
    if (pausedReached) pausedReached();
    const p = new Promise((r) => { pauseResolve = r; });
    p.then(() => res.json({ success: true }));
  });

  function callApp(method, urlStr, body = {}, extra = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(urlStr, 'http://localhost');
      const headers = { 'content-type': 'application/json', ...(extra.headers || {}) };
      const req = {
        method, url: url.pathname + url.search, path: url.pathname,
        query: Object.fromEntries(url.searchParams), params: {},
        body, headers,
        get: (h) => headers[h.toLowerCase()],
        connection: { remoteAddress: '127.0.0.1' }, socket: { remoteAddress: '127.0.0.1' }, ip: '127.0.0.1',
        session: { authenticated: true, pubkey: OWNER_PUB, ...(extra.session || {}) },
        cookies: extra.cookies || {},
        app,
      };
      const res = new EventEmitter();
      res.statusCode = 200;
      res._headers = {};
      res.status = (c) => { res.statusCode = c; return res; };
      res.set = (k, v) => { res._headers[k] = v; return res; };
      res.setHeader = (k, v) => { res._headers[k] = v; return res; };
      res.getHeader = (k) => res._headers[k];
      res.json = (d) => resolve({ status: res.statusCode, body: d });
      res.send = (d) => res.json(d);
      app.handle(req, res, (err) => { if (err) reject(err); else resolve({ status: 404, body: { success: false } }); });
    });
  }

  const results = {};

  if (spec.action === 'event-update-no-ta') {
    const tmpConf = path.join(path.dirname(spec.settingsPath), 'empty.conf');
    fs.writeFileSync(tmpConf, '# empty conf with no assistant key\\n');
    delete process.env.TA_PUBKEY;
    process.env.BRAINSTORM_CONF_PATH = tmpConf;
    stubModule(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
      getOwnerAssistantKeys: async () => null,
      getOwnerAssistantPubkey: () => null,
    });
    const beforeW = neo4jWrites;
    const res = await callApp('POST', '/api/neo4j/event-update', { uuid: U.ordElem });
    results.res = res;
    results.writesDelta = neo4jWrites - beforeW;
  } else if (spec.action === 'route-link-lock-record') {
    const fwLock = require(path.join(ROOT, 'src/lib/routeFirmwareLock'));
    const fw = require(path.join(ROOT, 'src/lib/routeFirmware'));
    await fw.load();
    results.fromRec = fwLock.linkLockRefusal(U.record, U.ordElem, 'CITES');
    results.toRec = fwLock.linkLockRefusal(U.ordElem, U.record, 'CITES');
  } else if (spec.action === 'create-element') {
    const beforePub = publishedEvents.length, beforeW = neo4jWrites;
    const res = await callApp('POST', '/api/normalize/create-element', spec.body);
    results.res = res;
    results.publishedDelta = publishedEvents.length - beforePub;
    results.writesDelta = neo4jWrites - beforeW;
  } else if (spec.action === 'create-concept') {
    const beforePub = publishedEvents.length, beforeW = neo4jWrites;
    const res = await callApp('POST', '/api/normalize/create-concept', spec.body);
    results.res = res;
    results.publishedDelta = publishedEvents.length - beforePub;
    results.writesDelta = neo4jWrites - beforeW;
  } else if (spec.action === 'save-schema') {
    const beforePub = publishedEvents.length, beforeW = neo4jWrites;
    const body = { ...spec.body };
    if (body.useWordKey) { body.tapestryKey = keys.wordHeader; delete body.useWordKey; }
    if (body.useNoteKey) { body.tapestryKey = keys.noteHeader; delete body.useNoteKey; }
    if (body.useForeignSchKey) { body.tapestryKey = keys.foreignSchHeader; delete body.useForeignSchKey; }
    const res = await callApp('POST', '/api/normalize/save-schema', body);
    results.res = res;
    results.publishedDelta = publishedEvents.length - beforePub;
    results.writesDelta = neo4jWrites - beforeW;
  } else if (spec.action === 'strfry-publish') {
    const beforePub = publishedEvents.length, beforeW = neo4jWrites, beforeSign = signings;
    if (Array.isArray(spec.seedRelayIds)) {
      for (const item of spec.seedRelayIds) {
        const ev = signEv(item.priv === 'other' ? OTHER_PRIV : TA_PRIV, item.tpl);
        relayEvents.set(ev.id, ev);
        if (item.recordAs === 'fw') {
          const fwEv = signEv(TA_PRIV, { kind: 39999, tags: [['d', 'fw-sample-elem'], ['name', 'FW Relay']] });
          relayEvents.set(fwEv.id, fwEv);
        }
      }
    }
    let body = { ...spec.body };
    if (spec.presignAs === 'ta') {
      body = { event: signEv(TA_PRIV, spec.event), signAs: 'client' };
    } else if (spec.presignAs === 'other') {
      body = { event: signEv(OTHER_PRIV, spec.event), signAs: 'client' };
    } else {
      body = { event: spec.event, signAs: 'assistant' };
    }
    const beforeSignAfterSetup = signings;
    const res = await callApp('POST', '/api/strfry/publish', body);
    results.res = res;
    results.publishedDelta = publishedEvents.length - beforePub;
    results.writesDelta = neo4jWrites - beforeW;
    results.signingsDelta = signings - beforeSignAfterSetup;
    void beforeSign;
  } else if (spec.action === 'io-execute-custom') {
    const AdmZip = require(path.join(ROOT, 'node_modules/adm-zip'));
    const zip = new AdmZip();
    zip.addFile('manifest.json', Buffer.from(JSON.stringify({ exportVersion: 2, words: [] })));
    const slugs = [];
    for (const it of spec.items) {
      slugs.push(it.slug);
      zip.addFile('raw/' + it.slug + '.event.json', Buffer.from(JSON.stringify(it.event)));
      if (it.word) zip.addFile(it.slug + '.json', Buffer.from(JSON.stringify(it.word)));
    }
    const tmpZip = zip.toBuffer();
    const { Readable } = require('stream');
    const boundary = '----TapestryCustomZip123';
    const payload = Buffer.concat([
      Buffer.from('--' + boundary + '\\r\\nContent-Disposition: form-data; name="file"; filename="t.zip"\\r\\nContent-Type: application/zip\\r\\n\\r\\n'),
      tmpZip,
      Buffer.from('\\r\\n--' + boundary + '--\\r\\n'),
    ]);
    const up = await new Promise((resolve, reject) => {
      const req = Readable.from([payload]);
      req.method = 'POST'; req.url = '/api/io/imports/upload'; req.path = '/api/io/imports/upload';
      req.headers = { 'content-type': 'multipart/form-data; boundary=' + boundary, 'content-length': String(payload.length) };
      req.query = {}; req.params = {}; req.connection = { remoteAddress: '127.0.0.1' }; req.socket = req.connection; req.ip = '127.0.0.1';
      req.session = { authenticated: true, pubkey: OWNER_PUB }; req.localTrusted = true; req.app = app;
      const res = new EventEmitter(); res.statusCode = 200; res._headers = {};
      res.status = (c) => { res.statusCode = c; return res; };
      res.setHeader = (k, v) => { res._headers[k] = v; }; res.getHeader = (k) => res._headers[k];
      res.json = (d) => resolve({ status: res.statusCode, body: d }); res.send = (d) => resolve({ status: res.statusCode, body: d });
      app.handle(req, res, (err) => { if (err) reject(err); });
    });
    if (spec.flipSafetyAfterUpload) {
      fs.writeFileSync(spec.settingsPath, JSON.stringify({ firmwareSafety: { on: true } }));
    }
    const beforePub = publishedEvents.length;
    const execRes = await callApp('POST', '/api/io/imports/' + up.body.tempId + '/execute', { slugs });
    const fwNodeNow = state.nodes.find((n) => n.props.uuid === U.fwElem);
    const recNodeNow = state.nodes.find((n) => n.props.uuid === U.record);
    const fwTagNode = state.nodes.find((n) => n.props.uuid === ('15'.repeat(32).slice(-8) + '_0_d'));
    const ordTagged = spec.checkNodeUuid ? state.nodes.find((n) => n.props.uuid === spec.checkNodeUuid) : null;
    results.res = execRes;
    results.fwName = fwNodeNow && fwNodeNow.props.name;
    results.recName = recNodeNow && recNodeNow.props.name;
    results.fwTagVal = fwTagNode && fwTagNode.props.value;
    results.pubCount = publishedEvents.length - beforePub;
    results.checkNodeLabels = ordTagged ? [...ordTagged.labels] : null;
  } else if (spec.action === 'event-update') {
    const beforeW = neo4jWrites;
    const res = await callApp('POST', '/api/neo4j/event-update', { uuid: U[spec.target] || spec.target });
    results.res = res;
    results.writesDelta = neo4jWrites - beforeW;
  } else if (spec.action === 'io-execute') {
    // Stage a zip import session in importStore using AdmZip uploaded to POST /api/io/imports/upload
    const AdmZip = require(path.join(ROOT, 'node_modules/adm-zip'));
    const zip = new AdmZip();
    const fwEv = signEv(TA_PRIV, { kind: 39999, tags: [['d', 'fw-sample-elem'], ['name', 'Updated FW'], ['z', U.wordHeader]] });
    const recEv = signEv(TA_PRIV, { kind: 39999, tags: [['d', 'installed-firmware'], ['name', 'Updated Rec']] });
    const ordEv = signEv(TA_PRIV, { kind: 39999, tags: [['d', 'zip-ord-item'], ['name', 'Zip Ord Item'], ['z', U.noteHeader]] });
    const graphEv = signEv(TA_PRIV, {
      kind: 39999,
      tags: [['d', 'zip-graph-item'], ['name', 'Zip Graph Item'], ['z', U.noteHeader]],
    });
    const graphWord = {
      word: { slug: 'zip-graph-item', name: 'Zip Graph Item', wordTypes: ['word', 'graph'] },
      graph: {
        nodes: [
          { slug: 'fw-one', uuid: U.fwElem },
          { slug: 'fw-two', uuid: U.fwElem2 },
          { slug: 'ord-one', uuid: '39999:' + TA_PUB + ':zip-ord-item' },
        ],
        relationships: [
          { nodeFrom: { slug: 'fw-one' }, nodeTo: { slug: 'fw-two' }, relationshipType: { slug: 'CITES' } },
          { nodeFrom: { slug: 'ord-one' }, nodeTo: { slug: 'fw-one' }, relationshipType: { slug: 'CITES' } },
        ],
      },
    };
    zip.addFile('manifest.json', Buffer.from(JSON.stringify({ exportVersion: 2, words: [] })));
    zip.addFile('raw/fw-item.event.json', Buffer.from(JSON.stringify(fwEv)));
    zip.addFile('fw-item.json', Buffer.from(JSON.stringify({ word: { slug: 'fw-item', wordTypes: ['word'] } })));
    zip.addFile('raw/rec-item.event.json', Buffer.from(JSON.stringify(recEv)));
    zip.addFile('rec-item.json', Buffer.from(JSON.stringify({ word: { slug: 'rec-item', wordTypes: ['word'] } })));
    zip.addFile('raw/ord-item.event.json', Buffer.from(JSON.stringify(ordEv)));
    zip.addFile('ord-item.json', Buffer.from(JSON.stringify({ word: { slug: 'ord-item', wordTypes: ['note'] } })));
    zip.addFile('raw/graph-item.event.json', Buffer.from(JSON.stringify(graphEv)));
    zip.addFile('graph-item.json', Buffer.from(JSON.stringify(graphWord)));
    const tmpZip = zip.toBuffer();
    // Send real multipart request through Express using Readable stream!
    const { Readable } = require('stream');
    const boundary = '----TapestryTestBoundary7MA4YWxkTrZu0gW';
    const partHead = Buffer.from('--' + boundary + '\\r\\nContent-Disposition: form-data; name="file"; filename="test.zip"\\r\\nContent-Type: application/zip\\r\\n\\r\\n');
    const partTail = Buffer.from('\\r\\n--' + boundary + '--\\r\\n');
    const payload = Buffer.concat([partHead, tmpZip, partTail]);
    const up = await new Promise((resolve, reject) => {
      const req = Readable.from([payload]);
      req.method = 'POST'; req.url = '/api/io/imports/upload'; req.path = '/api/io/imports/upload';
      req.headers = { 'content-type': 'multipart/form-data; boundary=' + boundary, 'content-length': String(payload.length) };
      req.query = {}; req.params = {}; req.connection = { remoteAddress: '127.0.0.1' }; req.socket = req.connection; req.ip = '127.0.0.1';
      req.session = { authenticated: true, pubkey: OWNER_PUB }; req.localTrusted = true; req.app = app;
      const res = new EventEmitter();
      res.statusCode = 200; res._headers = {};
      res.status = (c) => { res.statusCode = c; return res; };
      res.setHeader = (k, v) => { res._headers[k] = v; return res; };
      res.getHeader = (k) => res._headers[k];
      res.json = (d) => resolve({ status: res.statusCode, body: d });
      res.send = (d) => res.json(d);
      app.handle(req, res, (err) => { if (err) reject(err); });
    });
    const tempId = up.body.tempId;
    const beforePub = publishedEvents.length;
    const execRes = await callApp('POST', '/api/io/imports/' + tempId + '/execute', { slugs: ['fw-item', 'rec-item', 'ord-item', 'graph-item'] });
    const fwRelCount = state.rels.filter((r) => r.type === 'CITES' && state.nodes.find((n) => n.eid === r.from)?.props.uuid === U.fwElem && state.nodes.find((n) => n.eid === r.to)?.props.uuid === U.fwElem2).length;
    const ordRelCount = state.rels.filter((r) => r.type === 'CITES' && state.nodes.find((n) => n.eid === r.from)?.props.uuid === ('39999:' + TA_PUB + ':zip-ord-item')).length;
    const fwNodeNow = state.nodes.find((n) => n.props.uuid === U.fwElem);
    const recNodeNow = state.nodes.find((n) => n.props.uuid === U.record);
    const ordNodeNow = state.nodes.find((n) => n.props.uuid === ('39999:' + TA_PUB + ':zip-ord-item'));
    const pubUuids = publishedEvents.slice(beforePub).map((e) => e.kind + ':' + e.pubkey + ':' + (e.tags.find((t) => t[0] === 'd')?.[1] || ''));
    results.res = execRes;
    results.fwRelCount = fwRelCount;
    results.ordRelCount = ordRelCount;
    results.fwName = fwNodeNow && fwNodeNow.props.name;
    results.recName = recNodeNow && recNodeNow.props.name;
    results.ordCreated = Boolean(ordNodeNow);
    results.pubUuids = pubUuids;
  } else if (spec.action === 'neo4j-query') {
    const beforeW = neo4jWrites;
    const res = await callApp('POST', '/api/neo4j/query', spec.body, spec.extra || {});
    results.res = res;
    results.writesDelta = neo4jWrites - beforeW;
  } else if (spec.action === 'install-mark-isolation') {
    const firmwareLock = require(path.join(ROOT, 'src/lib/routeFirmwareLock'));
    const normFw = require(path.join(ROOT, 'src/api/normalize/firmware'));
    normFw.getManifest = () => ({ version: '1.0.0', date: '2026-12-23', concepts: [], relationshipTypes: [] });
    const installMod = require(path.join(ROOT, 'src/firmware/install'));

    // Run real handleFirmwareInstall (bridgeStore + createInternalBridge) for install A and install B
    let pauseAReached; const pauseAReachedP = new Promise((r) => { pauseAReached = r; });
    let releaseA; const releaseAP = new Promise((r) => { releaseA = r; });
    let pauseBReached; const pauseBReachedP = new Promise((r) => { pauseBReached = r; });
    let releaseB; const releaseBP = new Promise((r) => { releaseB = r; });
    let capturedPausedReq = null;
    let insideQueryA = null;
    let insideQueryB1 = null;
    let insideQueryB2 = null;
    let callsA = 0;
    let callsB = 0;

    const runMarkedWrite = (req) => new Promise((resolve, reject) => {
      req.method = 'POST';
      req.url = '/api/neo4j/query';
      req.path = '/api/neo4j/query';
      req.body = { cypher: 'CREATE (n:InstallProbe {ok: true}) RETURN n.ok AS ok' };
      const r2 = new EventEmitter();
      r2.statusCode = 200; r2._headers = {};
      r2.status = (c) => { r2.statusCode = c; return r2; };
      r2.set = (k, v) => { r2._headers[k] = v; return r2; };
      r2.setHeader = (k, v) => { r2._headers[k] = v; };
      r2.getHeader = (k) => r2._headers[k];
      r2.json = (d) => resolve(d);
      r2.send = (d) => resolve(d);
      app.handle(req, r2, (err) => { if (err) reject(err); else resolve({ success: false }); });
    });

    const wrapAppA = {
      handle(req, res, next) {
        callsA++;
        if (callsA === 1) {
          capturedPausedReq = req;
          pauseAReached();
          releaseAP.then(async () => {
            insideQueryA = await runMarkedWrite(req);
            res.json({ success: true, data: [], bridge: 'A1' });
          });
          return;
        }
        if (callsA === 2) {
          res.json({ success: true, data: [], bridge: 'A2' });
          return;
        }
        res.json({ success: true, data: [], bridge: 'A' });
      },
    };
    const wrapAppB = {
      handle(req, res, next) {
        callsB++;
        if (callsB === 1) {
          runMarkedWrite(req).then((d) => {
            insideQueryB1 = d;
            pauseBReached();
            return releaseBP;
          }).then(() => res.json({ success: true, data: [], bridge: 'B1' }));
          return;
        }
        if (callsB === 2) {
          runMarkedWrite(req).then((d) => {
            insideQueryB2 = d;
            res.json({ success: true, data: [], bridge: 'B2' });
          });
          return;
        }
        res.json({ success: true, data: [], bridge: 'B' });
      },
    };
    let installASecondBridge = null;
    normFw.getManifest = () => ({ version: '1.0.0', date: '2026-12-23', concepts: [
      { slug: 'c1', dir: 'c1', conceptHeader: 'h.json' },
      { slug: 'c2', dir: 'c2', conceptHeader: 'h.json' },
    ], relationshipTypes: [] });
    const realFsRead = fs.readFileSync;
    const realFsExists = fs.existsSync;
    normFw.firmwareDir = () => '/fake-fw';
    fs.existsSync = (p) => String(p).startsWith('/fake-fw') ? true : realFsExists(p);
    fs.readFileSync = (p, enc) => String(p).startsWith('/fake-fw')
      ? JSON.stringify({ conceptHeader: { oNames: { singular: 'c', plural: 'cs' }, description: 'd' } })
      : realFsRead(p, enc);
    const wrapAppA2 = {
      handle(req, res) {
        callsA++;
        if (callsA === 1) {
          capturedPausedReq = req;
          pauseAReached();
          releaseAP.then(async () => {
            insideQueryA = await runMarkedWrite(req);
            res.json({ success: true, data: [], bridge: 'A1' });
          });
          return;
        }
        installASecondBridge = 'A';
        res.json({ success: true, data: [], bridge: 'A2' });
      },
    };
    const wrapAppB2 = {
      handle(req, res) {
        callsB++;
        if (callsB === 1) {
          runMarkedWrite(req).then((d) => {
            insideQueryB1 = d;
            pauseBReached();
            return releaseBP;
          }).then(() => res.json({ success: true, data: [], bridge: 'B1' }));
          return;
        }
        if (callsB === 2) {
          runMarkedWrite(req).then((d) => {
            insideQueryB2 = d;
            res.json({ success: true, data: [], bridge: 'B2' });
          });
          return;
        }
        res.json({ success: true, data: [], bridge: 'B' });
      },
    };
    void wrapAppA; void wrapAppB;

    const startInstall = (targetApp) => new Promise((resolve) => {
      const res = {
        statusCode: 200,
        status(c) { this.statusCode = c; return this; },
        json(d) { resolve({ status: this.statusCode, body: d }); return this; },
      };
      installMod.handleFirmwareInstall({ app: targetApp, body: { pass1: true, pass2: false } }, res);
    });

    // 1. Start install A and pause it halfway through its bridge call
    const inflightA = startInstall(wrapAppA2);
    await pauseAReachedP;

    // Stage a zip session so outside call to ALL 7 group-1 routes (incl. io/imports/:tempId/execute) can run while A is paused
    const AdmZip = require(path.join(ROOT, 'node_modules/adm-zip'));
    const z = new AdmZip();
    const zEv = signEv(TA_PRIV, { kind: 39999, tags: [['d', 'fw-sample-elem'], ['name', 'Outside Zip FW']] });
    z.addFile('manifest.json', Buffer.from(JSON.stringify({ exportVersion: 2, words: [] })));
    z.addFile('raw/fw-out.event.json', Buffer.from(JSON.stringify(zEv)));
    const zBuf = z.toBuffer();
    const { Readable } = require('stream');
    const bnd = '----PauseZip';
    const pl = Buffer.concat([Buffer.from('--' + bnd + '\\r\\nContent-Disposition: form-data; name="file"; filename="p.zip"\\r\\nContent-Type: application/zip\\r\\n\\r\\n'), zBuf, Buffer.from('\\r\\n--' + bnd + '--\\r\\n')]);
    const zUp = await new Promise((resolve) => {
      const rq = Readable.from([pl]);
      rq.method = 'POST'; rq.url = '/api/io/imports/upload'; rq.path = '/api/io/imports/upload';
      rq.headers = { 'content-type': 'multipart/form-data; boundary=' + bnd, 'content-length': String(pl.length) };
      rq.query = {}; rq.params = {}; rq.connection = { remoteAddress: '127.0.0.1' }; rq.socket = rq.connection; rq.ip = '127.0.0.1';
      rq.session = { authenticated: true, pubkey: OWNER_PUB }; rq.localTrusted = true; rq.app = app;
      const rs = new EventEmitter(); rs.statusCode = 200; rs._h = {};
      rs.status = (c) => { rs.statusCode = c; return rs; };
      rs.setHeader = (k, v) => { rs._h[k] = v; }; rs.getHeader = (k) => rs._h[k];
      rs.json = (d) => resolve(d); rs.send = (d) => resolve(d);
      app.handle(rq, rs, () => resolve({}));
    });

    // While install A is paused halfway, unmarked outside requests to ALL 7 write routes must be refused.
    const markedExtra = {
      headers: {
        'x-firmware-install': 'true', 'x-internal-install': '1', 'x-tapestry-install': 'yes',
        'x-install-mark': 'true', cookie: 'installMark=true; firmwareInstall=1',
      },
      session: { firmwareInstall: true, installMark: true, internalInstall: true },
    };
    const outsideQuery = await callApp('POST', '/api/neo4j/query?installMark=true&internal=1', {
      cypher: 'CREATE (n:Scratch {name: "outside"}) RETURN n', _internalInstall: true, installMark: true, firmwareInstall: true,
    }, markedExtra);
    const outsideElem = await callApp('POST', '/api/normalize/create-element?installMark=true', {
      concept: 'word', name: 'Outside Element', dTag: 'fw-sample-elem', _internalInstall: true,
    }, markedExtra);
    const outsideConcept = await callApp('POST', '/api/normalize/create-concept?installMark=true', {
      name: 'word', plural: 'words', overwrite: true, _internalInstall: true,
    }, markedExtra);
    const outsideSchema = await callApp('POST', '/api/normalize/save-schema?installMark=true', {
      concept: 'word', tapestryKey: keys.wordHeader, schema: { properties: { x: { type: 'string' } } }, _internalInstall: true,
    }, markedExtra);
    const outsidePublish = await callApp('POST', '/api/strfry/publish?installMark=true', {
      event: { kind: 39999, tags: [['d', 'fw-sample-elem'], ['name', 'Outside Event']] }, signAs: 'assistant', _internalInstall: true,
    }, markedExtra);
    const outsideEventUpdate = await callApp('POST', '/api/neo4j/event-update?installMark=true', {
      uuid: U.fwElem, _internalInstall: true,
    }, markedExtra);
    const outsideIoExec = await callApp('POST', '/api/io/imports/' + zUp.tempId + '/execute?installMark=true', {
      slugs: ['fw-out'], _internalInstall: true,
    }, markedExtra);

    // 2. Start concurrent install B -> its first marked write passes while A is still paused
    const inflightB = startInstall(wrapAppB2);
    await pauseBReachedP;

    // 3. Finish install A while B is active -> A's second call must stay on wrapAppA2, and B's second call must stay on wrapAppB2!
    releaseA();
    await inflightA;
    const finishedStillMarked = firmwareLock.isInstallRequest(capturedPausedReq);
    releaseB();
    await inflightB;
    fs.existsSync = realFsExists;
    fs.readFileSync = realFsRead;

    // 4. Trigger a synchronous throw inside an install's bridge call -> mark does NOT outlive the throw!
    let capturedThrowReq = null;
    const throwApp = {
      handle(req) {
        capturedThrowReq = req;
        throw new Error('boom inside install');
      },
    };
    const throwRes = await startInstall(throwApp);
    const threw = throwRes.status === 500 || (throwRes.body && throwRes.body.success === false);
    const thrownStillMarked = firmwareLock.isInstallRequest(capturedThrowReq);
    const afterThrowOutside = await callApp('POST', '/api/neo4j/query', { cypher: 'CREATE (n:AfterThrow {ok: true}) RETURN n' });

    results.outsideQuery = outsideQuery;
    results.outsideElem = outsideElem;
    results.outsideConcept = outsideConcept;
    results.outsideSchema = outsideSchema;
    results.outsidePublish = outsidePublish;
    results.outsideEventUpdate = outsideEventUpdate;
    results.outsideIoExec = outsideIoExec;
    results.installASecondBridge = installASecondBridge;
    results.insideQueryA = insideQueryA;
    results.insideQueryB1 = insideQueryB1;
    results.insideQueryB2 = insideQueryB2;
    results.finishedStillMarked = finishedStillMarked;
    results.thrownStillMarked = thrownStillMarked;
    results.threw = threw;
    results.afterThrowOutside = afterThrowOutside;
  }

  process.stdout.write('\\n@@RESULT@@' + JSON.stringify({ results, taPub: TA_PUB, U }) + '\\n');
}
main().catch((err) => { process.stdout.write('\\n@@RESULT@@' + JSON.stringify({ error: String(err && err.stack || err) }) + '\\n'); process.exitCode = 1; });
`;

function runChild(spec, { safetyOn = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g1-locks-'));
  const settingsPath = path.join(dir, 'settings.json');
  fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: !!safetyOn } }));
  try {
    const r = spawnSync(process.execPath, ['-e', CHILD], {
      cwd: ROOT,
      input: JSON.stringify({ ...spec, settingsPath }),
      encoding: 'utf8',
      timeout: 60000,
      maxBuffer: 16 * 1024 * 1024,
    });
    const m = String(r.stdout || '').match(/@@RESULT@@([\s\S]+)$/);
    assert(m, `child produced no result (status=${r.status}): ${String(r.stderr || '').slice(-800)}`);
    const parsed = JSON.parse(m[1]);
    assert(!parsed.error, `child threw: ${parsed.error}`);
    return parsed;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('IW1: per-call install mark isolates concurrent outside requests with request metadata, survives concurrent installs, clears on throw, and manual install.js stops with safety on', () => {
  const { results: r } = runChild({ action: 'install-mark-isolation' }, { safetyOn: true });
  assert(r.outsideQuery.status === 409, `outside neo4j/query refused 409; got ${r.outsideQuery.status} ${JSON.stringify(r.outsideQuery.body)}`);
  assert(r.outsideElem.status === 409, `outside create-element refused 409; got ${r.outsideElem.status} ${JSON.stringify(r.outsideElem.body)}`);
  assert(r.outsideConcept.status === 409, `outside create-concept refused 409; got ${r.outsideConcept.status} ${JSON.stringify(r.outsideConcept.body)}`);
  assert(r.outsideSchema.status === 409, `outside save-schema refused 409; got ${r.outsideSchema.status} ${JSON.stringify(r.outsideSchema.body)}`);
  assert(r.outsidePublish.status === 409, `outside strfry/publish refused 409; got ${r.outsidePublish.status} ${JSON.stringify(r.outsidePublish.body)}`);
  assert(r.outsideEventUpdate.status === 409, `outside neo4j/event-update refused 409; got ${r.outsideEventUpdate.status} ${JSON.stringify(r.outsideEventUpdate.body)}`);
  assert(r.outsideIoExec.status === 200 && (r.outsideIoExec.body.refusedCount || 0) >= 1 && r.outsideIoExec.body.imported === 0,
    `outside io/imports/:tempId/execute must refuse firmware item; got ${JSON.stringify(r.outsideIoExec.body)}`);
  assert(r.installASecondBridge === 'A', `install A second call must stay on wrapAppA2 while B is active; got ${JSON.stringify(r.installASecondBridge)}`);
  assert(r.insideQueryA && r.insideQueryA.success === true, `bridgeA query passed; got ${JSON.stringify(r.insideQueryA)}`);
  assert(r.insideQueryB1 && r.insideQueryB1.success === true, `bridgeB concurrent query 1 passed; got ${JSON.stringify(r.insideQueryB1)}`);
  assert(r.insideQueryB2 && r.insideQueryB2.success === true, `bridgeB query 2 after bridgeA finished still passed; got ${JSON.stringify(r.insideQueryB2)}`);
  assert(r.finishedStillMarked === false, 'mark must be cleared after bridge call finishes');
  assert(r.threw === true, 'throwing route rejected');
  assert(r.thrownStillMarked === false, 'mark must be cleared after bridge call throws');
  assert(r.afterThrowOutside.status === 409, `outside call after throw refused 409; got ${r.afterThrowOutside.status}`);

  // Manual `node src/firmware/install.js`: safety ON stops before first write naming POST /api/firmware/install and lifecycle seed-firmware
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'g1-cli-'));
  try {
    const spOn = path.join(dir, 'on.json');
    fs.writeFileSync(spOn, JSON.stringify({ firmwareSafety: { on: true } }));
    const cliOn = spawnSync(process.execPath, [path.join(ROOT, 'src/firmware/install.js')], {
      cwd: ROOT,
      env: { ...process.env, TAPESTRY_SETTINGS_PATH: spOn, TAPESTRY_API_BASE: 'http://127.0.0.1:1', NEO4J_URI: 'bolt://127.0.0.1:1' },
      encoding: 'utf8',
      timeout: 15000,
    });
    const outOn = (cliOn.stdout || '') + '\n' + (cliOn.stderr || '');
    assert(cliOn.status !== 0, `manual install.js with safety ON must exit non-zero; got ${cliOn.status}`);
    assert(outOn.includes('/api/firmware/install') && outOn.includes('lifecycle seed-firmware'),
      `manual install.js safety ON output must name POST /api/firmware/install and lifecycle seed-firmware; got: ${outOn.slice(0, 600)}`);
    assert(!/ECONNREFUSED|fetch failed/i.test(outOn), `manual install.js with safety ON must stop before first HTTP write; got: ${outOn.slice(0, 600)}`);

    // With safety OFF, it runs: it reaches its first HTTP request
    const spOff = path.join(dir, 'off.json');
    fs.writeFileSync(spOff, JSON.stringify({ firmwareSafety: { on: false } }));
    const cliOff = spawnSync(process.execPath, [path.join(ROOT, 'src/firmware/install.js'), '--pass1'], {
      cwd: ROOT,
      env: { ...process.env, TAPESTRY_SETTINGS_PATH: spOff, TAPESTRY_API_BASE: 'http://127.0.0.1:1', NEO4J_URI: 'bolt://127.0.0.1:1' },
      encoding: 'utf8',
      timeout: 15000,
    });
    const outOff = (cliOff.stdout || '') + '\n' + (cliOff.stderr || '');
    assert(!outOff.includes('lifecycle seed-firmware') || /FIRMWARE INSTALL/.test(outOff),
      `manual install.js with safety OFF should run; got: ${outOff.slice(0, 600)}`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('IW2: create-element locks landing address (record always refused on & off; firmware follows switch; ordinary new element in firmware concept passes)', () => {
  // Record: refused on & off
  for (const safetyOn of [true, false]) {
    const { results: r } = runChild({
      action: 'create-element',
      body: { concept: 'word', name: 'Record Target', dTag: 'installed-firmware' },
    }, { safetyOn });
    assert(r.res.status === 409 && r.res.body.code === (safetyOn ? 'firmware-node' : 'firmware-record'),
      `create-element record safety=${safetyOn}: expected 409; got ${r.res.status} ${JSON.stringify(r.res.body)}`);
    assert(r.publishedDelta === 0 && r.writesDelta === 0, 'record refusal signed/wrote nothing');
  }
  // Firmware element: refused on, allowed off
  const fwOn = runChild({ action: 'create-element', body: { concept: 'word', name: 'Overwrite FW', dTag: 'fw-sample-elem' } }, { safetyOn: true }).results;
  assert(fwOn.res.status === 409 && fwOn.res.body.code === 'firmware-node' && fwOn.publishedDelta === 0 && fwOn.writesDelta === 0,
    `create-element firmware safety=on: expected 409 & zero writes; got ${JSON.stringify(fwOn)}`);
  const fwOff = runChild({ action: 'create-element', body: { concept: 'word', name: 'Overwrite FW', dTag: 'fw-sample-elem' } }, { safetyOn: false }).results;
  assert(fwOff.res.status === 200 && fwOff.res.body.success === true, `create-element firmware safety=off allowed; got ${JSON.stringify(fwOff.res)}`);
  // Ordinary new element inside firmware concept 'word': allowed on & off
  const ordOn = runChild({ action: 'create-element', body: { concept: 'word', name: 'Brand New Word' } }, { safetyOn: true }).results;
  assert(ordOn.res.status === 200 && ordOn.res.body.success === true, `create-element ordinary in word safety=on allowed; got ${JSON.stringify(ordOn.res)}`);
});

test('IW3: create-concept (overwrite) and save-schema refuse firmware concept/core/schema with safety on before first write, allow with safety off and on ordinary concepts', () => {
  // create-concept overwrite firmware 'word' -> 409 firmware-concept before first write
  const ccFwOn = runChild({ action: 'create-concept', body: { name: 'word', plural: 'words', overwrite: true } }, { safetyOn: true }).results;
  assert(ccFwOn.res.status === 409 && ccFwOn.res.body.code === 'firmware-concept',
    `create-concept overwrite word safety=on: expected 409 firmware-concept; got ${ccFwOn.res.status} ${JSON.stringify(ccFwOn.res.body)}`);
  assert(ccFwOn.publishedDelta === 0 && ccFwOn.writesDelta === 0, `create-concept refusal wrote/published nothing; got pub=${ccFwOn.publishedDelta} w=${ccFwOn.writesDelta}`);
  // create-concept with ordinary header dTag whose core nodes land on firmware 'word' core nodes -> 409 firmware-node before first write (each of the 7 suffixes individually!)
  for (const suffix of ['superset', 'schema', 'primary-property', 'properties', 'property-tree-graph', 'concept-graph', 'core-nodes-graph']) {
    const ccSuffix = runChild({ action: 'create-concept', lockOnlyCoreSuffix: suffix, body: { name: 'word', plural: 'words', dTag: 'fresh-header-dtag', overwrite: true } }, { safetyOn: true }).results;
    assert(ccSuffix.res.status === 409 && ccSuffix.res.body.code === 'firmware-node' && ccSuffix.publishedDelta === 0 && ccSuffix.writesDelta === 0,
      `create-concept core suffix ${suffix} clash safety=on: expected 409 firmware-node & zero writes; got ${JSON.stringify(ccSuffix)}`);
  }
  // create-concept overwrite with safety off -> 200
  const ccFwOff = runChild({ action: 'create-concept', body: { name: 'word', plural: 'words', overwrite: true } }, { safetyOn: false }).results;
  assert(ccFwOff.res.status === 200 && ccFwOff.res.body.success === true, `create-concept overwrite word safety=off allowed; got ${JSON.stringify(ccFwOff.res)}`);
  // create-concept ordinary overwrite -> 200 with safety on
  const ccOrdOn = runChild({ action: 'create-concept', body: { name: 'note', plural: 'notes', overwrite: true } }, { safetyOn: true }).results;
  assert(ccOrdOn.res.status === 200 && ccOrdOn.res.body.success === true, `create-concept overwrite ordinary safety=on allowed; got ${JSON.stringify(ccOrdOn.res)}`);

  // save-schema firmware 'word' -> 409 firmware-concept before first write
  const ssFwOn = runChild({ action: 'save-schema', body: { concept: 'word', useWordKey: true, schema: { properties: { x: { type: 'string' } } } } }, { safetyOn: true }).results;
  assert(ssFwOn.res.status === 409 && ssFwOn.res.body.code === 'firmware-concept',
    `save-schema word safety=on: expected 409 firmware-concept; got ${ssFwOn.res.status} ${JSON.stringify(ssFwOn.res.body)}`);
  assert(ssFwOn.publishedDelta === 0 && ssFwOn.writesDelta === 0, `save-schema refusal wrote/published nothing; got pub=${ssFwOn.publishedDelta} w=${ssFwOn.writesDelta}`);
  // save-schema firmware with safety off -> 200
  const ssFwOff = runChild({ action: 'save-schema', body: { concept: 'word', useWordKey: true, schema: { properties: { x: { type: 'string' } } } } }, { safetyOn: false }).results;
  assert(ssFwOff.res.status === 200 && ssFwOff.res.body.success === true, `save-schema word safety=off allowed; got ${JSON.stringify(ssFwOff.res)}`);
  // save-schema ordinary 'note' -> 200 with safety on
  const ssOrdOn = runChild({ action: 'save-schema', body: { concept: 'note', useNoteKey: true, schema: { properties: { x: { type: 'string' } } } } }, { safetyOn: true }).results;
  assert(ssOrdOn.res.status === 200 && ssOrdOn.res.body.success === true, `save-schema ordinary safety=on allowed; got ${JSON.stringify(ssOrdOn.res)}`);

  // save-schema schema landing address (other author's schema node landing on firmware word-schema or installed-firmware)
  const ssLandFw = runChild({ action: 'save-schema', extraFixture: 'foreign-schema-fw', body: { concept: 'foreignsch', useForeignSchKey: true, schema: { properties: { x: { type: 'string' } } } } }, { safetyOn: true }).results;
  assert(ssLandFw.res.status === 409 && ssLandFw.res.body.code === 'firmware-node' && ssLandFw.publishedDelta === 0 && ssLandFw.writesDelta === 0,
    `save-schema foreign schema->fw safety=on: expected 409 & zero writes; got ${JSON.stringify(ssLandFw)}`);
  for (const safetyOn of [true, false]) {
    const ssLandRec = runChild({ action: 'save-schema', extraFixture: 'foreign-schema-record', body: { concept: 'foreignsch', useForeignSchKey: true, schema: { properties: { x: { type: 'string' } } } } }, { safetyOn }).results;
    assert(ssLandRec.res.status === 409 && ssLandRec.res.body.code === (safetyOn ? 'firmware-node' : 'firmware-record') && ssLandRec.publishedDelta === 0 && ssLandRec.writesDelta === 0,
      `save-schema foreign schema->record safety=${safetyOn}: expected 409 & zero writes; got ${JSON.stringify(ssLandRec)}`);
  }

  // save-schema primary property: ordinary concept with TWO primary properties (ordinary first, firmware second)
  const ssTwoPP = runChild({ action: 'save-schema', extraFixture: 'two-pp-fw', body: { concept: 'note', useNoteKey: true, schema: { properties: { x: { type: 'string' } } } } }, { safetyOn: true }).results;
  assert(ssTwoPP.res.status === 409 && ssTwoPP.res.body.code === 'firmware-node' && ssTwoPP.publishedDelta === 0 && ssTwoPP.writesDelta === 0,
    `save-schema 2 primary properties (second is firmware) safety=on: expected 409 & zero writes; got ${JSON.stringify(ssTwoPP)}`);
  const ssPPLandFw = runChild({ action: 'save-schema', extraFixture: 'pp-landing-fw', body: { concept: 'note', useNoteKey: true, schema: { properties: { x: { type: 'string' } } } } }, { safetyOn: true }).results;
  assert(ssPPLandFw.res.status === 409 && ssPPLandFw.res.body.code === 'firmware-node' && ssPPLandFw.publishedDelta === 0 && ssPPLandFw.writesDelta === 0,
    `save-schema foreign pp->fw safety=on: expected 409 & zero writes; got ${JSON.stringify(ssPPLandFw)}`);
  for (const safetyOn of [true, false]) {
    const ssPPLandRec = runChild({ action: 'save-schema', extraFixture: 'pp-landing-record', body: { concept: 'note', useNoteKey: true, schema: { properties: { x: { type: 'string' } } } } }, { safetyOn }).results;
    assert(ssPPLandRec.res.status === 409 && ssPPLandRec.res.body.code === (safetyOn ? 'firmware-node' : 'firmware-record') && ssPPLandRec.publishedDelta === 0 && ssPPLandRec.writesDelta === 0,
      `save-schema foreign pp->record safety=${safetyOn}: expected 409 & zero writes; got ${JSON.stringify(ssPPLandRec)}`);
  }
});

test('IW4: strfry/publish refuses assistant-authored firmware node (safety on) and record (safety on & off) for both unsigned and pre-signed paths, before publish', () => {
  for (const mode of ['assistant', 'ta']) {
    const presignAs = mode === 'ta' ? 'ta' : null;
    // Firmware node: refused on, allowed off
    const fwOn = runChild({ action: 'strfry-publish', presignAs, event: { kind: 39999, tags: [['d', 'fw-sample-elem'], ['name', 'Updated']] } }, { safetyOn: true }).results;
    assert(fwOn.res.status === 409 && fwOn.res.body.code === 'firmware-node' && fwOn.publishedDelta === 0 && fwOn.writesDelta === 0,
      `strfry/publish (${mode}) firmware safety=on: expected 409 & zero publishes; got ${JSON.stringify(fwOn)}`);
    const fwOff = runChild({ action: 'strfry-publish', presignAs, event: { kind: 39999, tags: [['d', 'fw-sample-elem'], ['name', 'Updated']] } }, { safetyOn: false }).results;
    assert(fwOff.res.status === 200 && fwOff.res.body.success === true && fwOff.publishedDelta === 1,
      `strfry/publish (${mode}) firmware safety=off allowed; got ${JSON.stringify(fwOff)}`);
    // Record: refused on & off
    for (const safetyOn of [true, false]) {
      const rec = runChild({ action: 'strfry-publish', presignAs, event: { kind: 39999, tags: [['d', 'installed-firmware'], ['name', 'Updated Rec']] } }, { safetyOn }).results;
      assert(rec.res.status === 409 && rec.res.body.code === (safetyOn ? 'firmware-node' : 'firmware-record') && rec.publishedDelta === 0 && rec.writesDelta === 0,
        `strfry/publish (${mode}) record safety=${safetyOn}: expected 409 & zero publishes; got ${JSON.stringify(rec)}`);
    }
    // Ordinary assistant event: allowed on
    const ord = runChild({ action: 'strfry-publish', presignAs, event: { kind: 39999, tags: [['d', 'ordinary-fresh'], ['name', 'Fresh']] } }, { safetyOn: true }).results;
    assert(ord.res.status === 200 && ord.res.body.success === true && ord.publishedDelta === 1,
      `strfry/publish (${mode}) ordinary safety=on allowed; got ${JSON.stringify(ord)}`);
  }
  // Other author's event with firmware d-tag: allowed on
  const other = runChild({ action: 'strfry-publish', presignAs: 'other', event: { kind: 39999, tags: [['d', 'installed-firmware'], ['name', 'Other Author']] } }, { safetyOn: true }).results;
  assert(other.res.status === 200 && other.res.body.success === true && other.publishedDelta === 1,
    `strfry/publish other author allowed; got ${JSON.stringify(other)}`);

  // Kind-5 deletion requests: firmware node (safety on) and record (safety on & off), by 'a' and 'e' tag, alone and second, for both signAs paths
  const probeSetup = runChild({ action: 'route-link-lock-record' }, { safetyOn: true });
  const ordA = '39999:' + probeSetup.taPub + ':ord-sample-elem';
  const fwA = probeSetup.U.fwElem;
  const recA = probeSetup.U.record;
  const fwId = '15'.repeat(32);
  const recId = '99'.repeat(32);
  const ordId = '25'.repeat(32);
  for (const mode of ['assistant', 'ta']) {
    const presignAs = mode === 'ta' ? 'ta' : null;
    for (const [label, tags, safetyOn, expectRefused] of [
      ['a-fw-on', [['a', fwA]], true, true],
      ['a-fw-off', [['a', fwA]], false, false],
      ['a-rec-on', [['a', recA]], true, true],
      ['a-rec-off', [['a', recA]], false, true],
      ['a-ord-then-fw-on', [['a', ordA], ['a', fwA]], true, true],
      ['a-ord-then-rec-off', [['a', ordA], ['a', recA]], false, true],
      ['e-fw-on', [['e', fwId]], true, true],
      ['e-fw-off', [['e', fwId]], false, false],
      ['e-rec-on', [['e', recId]], true, true],
      ['e-rec-off', [['e', recId]], false, true],
      ['e-ord-then-fw-on', [['e', ordId], ['e', fwId]], true, true],
      ['e-ord-then-rec-off', [['e', ordId], ['e', recId]], false, true],
      ['a-ord-only-on', [['a', ordA]], true, false],
      ['e-ord-only-on', [['e', ordId]], true, false],
    ]) {
      const r = runChild({ action: 'strfry-publish', presignAs, event: { kind: 5, content: '', tags } }, { safetyOn }).results;
      if (expectRefused) {
        assert(r.res.status === 409 && r.publishedDelta === 0 && (mode === 'assistant' ? r.signingsDelta === 0 : true),
          `kind-5 (${mode}) ${label}: expected 409, zero publishes, zero signings; got ${JSON.stringify(r)}`);
      } else {
        assert(r.res.status === 200 && r.res.body.success === true && r.publishedDelta === 1,
          `kind-5 (${mode}) ${label}: expected 200 published=1; got ${JSON.stringify(r)}`);
      }
    }
  }
});

test('IW5: neo4j/event-update refuses locked addresses; io/imports/:tempId/execute skips & lists refused items, imports the rest, and locks firmware links', () => {
  // event-update: firmware refused on, allowed off; record refused on & off; ordinary allowed on
  const euFwOn = runChild({ action: 'event-update', target: 'fwElem' }, { safetyOn: true }).results;
  assert(euFwOn.res.status === 409 && euFwOn.res.body.code === 'firmware-node' && euFwOn.writesDelta === 0,
    `event-update firmware safety=on: expected 409; got ${JSON.stringify(euFwOn)}`);
  const euFwOff = runChild({ action: 'event-update', target: 'fwElem' }, { safetyOn: false }).results;
  assert(euFwOff.res.status === 200 && euFwOff.res.body.success === true, `event-update firmware safety=off allowed; got ${JSON.stringify(euFwOff.res)}`);
  for (const safetyOn of [true, false]) {
    const euRec = runChild({ action: 'event-update', target: 'record' }, { safetyOn }).results;
    assert(euRec.res.status === 409 && euRec.res.body.code === (safetyOn ? 'firmware-node' : 'firmware-record') && euRec.writesDelta === 0,
      `event-update record safety=${safetyOn}: expected 409; got ${JSON.stringify(euRec)}`);
  }
  const euOrd = runChild({ action: 'event-update', target: 'ordElem' }, { safetyOn: true }).results;
  assert(euOrd.res.status === 200 && euOrd.res.body.success === true, `event-update ordinary safety=on allowed; got ${JSON.stringify(euOrd.res)}`);

  // io/imports/:tempId/execute with safety ON: skips fw-item & rec-item, lists refused with reason, takes ord-item, refuses fw->fw CITES link!
  const ioOn = runChild({ action: 'io-execute' }, { safetyOn: true }).results;
  assert(ioOn.res.status === 200 && ioOn.res.body.success === true, `io execute safety=on answered 200; got ${JSON.stringify(ioOn.res)}`);
  assert(ioOn.ordCreated === true, 'ordinary zip item imported');
  assert(ioOn.fwName === 'Firmware Sample', `firmware node untouched; got ${ioOn.fwName}`);
  assert(ioOn.recName === 'graph: installed firmware', `installed-firmware record untouched; got ${ioOn.recName}`);
  assert(!ioOn.pubUuids.some((u) => u.endsWith(':fw-sample-elem') || u.endsWith(':installed-firmware')),
    `refused items not written to strfry; got ${JSON.stringify(ioOn.pubUuids)}`);
  const refusedList = ioOn.res.body.refused || (ioOn.res.body.results || []).filter((x) => x.status === 'refused');
  assert(refusedList.some((x) => x.slug === 'fw-item' && x.reason) && refusedList.some((x) => x.slug === 'rec-item' && x.reason),
    `io execute lists refused fw-item and rec-item with reasons; got ${JSON.stringify(ioOn.res.body)}`);
  assert(ioOn.fwRelCount === 0, `firmware-to-firmware link blocked in zip import; got ${ioOn.fwRelCount}`);
  assert(ioOn.ordRelCount === 1, `ordinary-to-firmware link allowed in zip import; got ${ioOn.ordRelCount}`);

  // io/imports/:tempId/execute with safety OFF: record STILL refused & untouched!
  const ioOff = runChild({ action: 'io-execute' }, { safetyOn: false }).results;
  assert(ioOff.recName === 'graph: installed firmware', `safety=off record still untouched; got ${ioOff.recName}`);
  const refusedOff = ioOff.res.body.refused || (ioOff.res.body.results || []).filter((x) => x.status === 'refused');
  assert(refusedOff.some((x) => x.slug === 'rec-item' && x.code === 'firmware-record'),
    `safety=off still refuses rec-item with firmware-record; got ${JSON.stringify(ioOff.res.body)}`);

  // event-update fails closed when TA pubkey is unavailable
  const noTa = runChild({ action: 'event-update-no-ta' }, { safetyOn: true }).results;
  assert(noTa.res.status === 409 && noTa.res.body.code === 'firmware-check-unavailable' && noTa.writesDelta === 0,
    `event-update with no TA key must fail closed 409; got ${JSON.stringify(noTa)}`);

  // routeLinkLockRefusal refuses record on either end with safety on AND off
  for (const safetyOn of [true, false]) {
    const lk = runChild({ action: 'route-link-lock-record' }, { safetyOn }).results;
    const expectCode = safetyOn ? 'firmware-node' : 'firmware-record';
    assert(lk.fromRec && lk.fromRec.code === expectCode, `link lock from=record safety=${safetyOn}: expected ${expectCode}; got ${JSON.stringify(lk.fromRec)}`);
    assert(lk.toRec && lk.toRec.code === expectCode, `link lock to=record safety=${safetyOn}: expected ${expectCode}; got ${JSON.stringify(lk.toRec)}`);
  }

  // Zip items whose address, event id or tags name a locked node (safety on and off)
  const meta = runChild({ action: 'route-link-lock-record' }, { safetyOn: true });
  const taPub = meta.taPub;
  const otherPub = '12'.repeat(32);
  const fwId = '15'.repeat(32);
  const recId = '99'.repeat(32);
  for (const safetyOn of [true, false]) {
    for (const [label, ev, mustLeaveUntouched, allowSafeImport = false] of [
      ['array-d-record', { id: 'aa'.repeat(32), kind: 39999, pubkey: taPub, created_at: 1700009000, content: '', tags: [['d', ['installed-firmware']], ['name', 'Changed Record']] }, true],
      ['array-d-fw', { id: 'bb'.repeat(32), kind: 39999, pubkey: taPub, created_at: 1700009000, content: '', tags: [['d', ['fw-sample-elem']], ['name', 'Changed FW']] }, true],
      ['kind1-fw-id-ta', { id: fwId, kind: 1, pubkey: taPub, created_at: 1700009000, content: 'hi', tags: [['name', 'Changed By ID']] }, safetyOn],
      ['kind1-fw-id-other', { id: fwId, kind: 1, pubkey: otherPub, created_at: 1700009000, content: 'hi', tags: [['name', 'Changed By Other']] }, safetyOn],
      ['kind1-rec-id', { id: recId, kind: 1, pubkey: otherPub, created_at: 1700009000, content: 'hi', tags: [['name', 'Changed Rec ID']] }, true],
      ['kind39999-ord-with-fw-id', { id: fwId, kind: 39999, pubkey: otherPub, created_at: 1700009000, content: '', tags: [['d', 'ord-new'], ['name', 'Collide ID']] }, safetyOn],
      ['tag-suffix-collision', { id: 'cc'.repeat(28) + fwId.slice(-8), kind: 39999, pubkey: otherPub, created_at: 1700009000, content: '', tags: [['d', 'Changed Tag'], ['name', 'New']] }, safetyOn],
      ['quoted-id-pubkey', { id: "o'ne", kind: 39999, pubkey: "o'ther", created_at: 1700009000, content: '', tags: [['d', 'ok'], ['name', 'Quoted']] }, true, true],
    ]) {
      if (!mustLeaveUntouched) continue;
      const out = runChild({
        action: 'io-execute-custom',
        extraFixture: 'phase2-fixtures',
        items: [{ slug: 'item', event: ev, word: { word: { slug: 'item', wordTypes: ['word'] } } }],
      }, { safetyOn }).results;
      if (!allowSafeImport) {
        assert(out.res.body.imported === 0, `zip ${label} safety=${safetyOn}: must NOT import; got ${JSON.stringify(out.res.body)}`);
        assert(out.pubCount === 0, `zip ${label} safety=${safetyOn}: nothing published to strfry; got ${out.pubCount}`);
      }
      assert(out.recName === 'graph: installed firmware', `zip ${label} safety=${safetyOn}: record untouched; got ${out.recName}`);
      assert(out.fwName === 'Firmware Sample', `zip ${label} safety=${safetyOn}: fw node untouched; got ${out.fwName}`);
      assert(out.fwTagVal === 'fw-sample-elem', `zip ${label} safety=${safetyOn}: fw tag untouched; got ${out.fwTagVal}`);
    }
  }

  // Phase 2 membership lock (record superset, safety on & off) and Phase 2 label lock (safety flipped ON before Phase 2)
  for (const safetyOn of [true, false]) {
    const p2Mem = runChild({
      action: 'io-execute-custom',
      extraFixture: 'phase2-fixtures',
      items: [{
        slug: 'ord-to-rec',
        event: { id: 'd1'.repeat(32), kind: 39999, pubkey: otherPub, created_at: 1700009000, content: '', tags: [['d', 'ord-to-rec'], ['name', 'Ord To Rec']] },
        word: { word: { slug: 'ord-to-rec', wordTypes: ['recholder'] } },
      }],
    }, { safetyOn }).results;
    const memRefused = (p2Mem.res.body.refused || []).find((x) => x.phase === 'membership' && x.slug === 'ord-to-rec');
    assert(memRefused && p2Mem.res.body.conceptsWired === 0, `zip phase2 membership record lock safety=${safetyOn}: expected refusal; got ${JSON.stringify(p2Mem.res.body)}`);
  }
  const p2Label = runChild({
    action: 'io-execute-custom',
    extraFixture: 'phase2-fixtures',
    flipSafetyAtConceptLookup: true,
    checkNodeUuid: meta.U.fwElem,
    items: [{
      slug: 'fw-label-flip',
      event: { id: 'd2'.repeat(32), kind: 39999, pubkey: taPub, created_at: 1700009000, content: '', tags: [['d', 'fw-sample-elem'], ['name', 'Firmware Sample']] },
      word: { word: { slug: 'fw-label-flip', wordTypes: ['flagged'] } },
    }],
  }, { safetyOn: false }).results;
  const lblRefused = (p2Label.res.body.refused || []).find((x) => x.phase === 'label' && x.label === 'Flagged');
  assert(lblRefused && p2Label.res.body.labelsApplied === 0 && !(p2Label.checkNodeLabels || []).includes('Flagged'),
    `zip phase2 label lock must refuse Flagged label on firmware node; got ${JSON.stringify(p2Label)}`);
});

test('IW6: with safety on, neo4j/query refuses a query its WRITE_KEYWORDS check matches, and answers a read', () => {
  const wOn = runChild({ action: 'neo4j-query', body: { cypher: 'CREATE (n:BadWrite {x: 1}) RETURN n' } }, { safetyOn: true }).results;
  assert(wOn.res.status === 409 && wOn.writesDelta === 0, `a query the check matches, safety=on: 409 and zero writes; got ${JSON.stringify(wOn)}`);
  assert(/firmware safety|firmware install/i.test(String(wOn.res.body.error || '')),
    `the refusal names firmware safety or the firmware install; got ${JSON.stringify(wOn.res.body)}`);
  const rOn = runChild({ action: 'neo4j-query', body: { cypher: 'MATCH (n:TapestryNode) RETURN count(n) AS cnt' } }, { safetyOn: true }).results;
  assert(rOn.res.status === 200 && rOn.res.body.success === true, `a read, safety=on: answered; got ${JSON.stringify(rOn.res)}`);
  const wOff = runChild({ action: 'neo4j-query', body: { cypher: 'CREATE (n:OkWrite {x: 1}) RETURN n.x AS x' } }, { safetyOn: false }).results;
  assert(wOff.res.status === 200 && wOff.res.body.success === true && wOff.writesDelta === 1, `the same check, safety=off: the query runs; got ${JSON.stringify(wOff)}`);
});

test('IW7: Proposed ADR 0006 documents the install mark, who sets it, how to replace it, the routes it names, and POST /api/neo4j/query', () => {
  assert(fs.existsSync(ADR_0006), `ADR 0006 missing at ${ADR_0006}`);
  const text = fs.readFileSync(ADR_0006, 'utf8');
  assert(/Proposed/i.test(text), 'ADR 0006 must be Proposed');
  for (const needle of [
    'createInternalBridge',
    '/api/normalize/create-element',
    '/api/normalize/create-concept',
    '/api/normalize/save-schema',
    '/api/strfry/publish',
    '/api/neo4j/event-update',
    '/api/io/imports/:tempId/execute',
    '/api/neo4j/query',
  ]) {
    assert(text.includes(needle), `ADR 0006 must mention ${needle}`);
  }
  // OpenAPI documents 409 for the 6 refusing Group-1 routes and refused/refusedCount on import execute
  const yaml = require(path.join(ROOT, 'node_modules/js-yaml'));
  const api = yaml.load(fs.readFileSync(path.join(ROOT, 'src/api/openapi.yaml'), 'utf8'));
  for (const p of [
    '/api/normalize/create-concept',
    '/api/normalize/create-element',
    '/api/normalize/save-schema',
    '/api/strfry/publish',
    '/api/neo4j/event-update',
    '/api/neo4j/query',
  ]) {
    assert(api.paths[p] && api.paths[p].post && api.paths[p].post.responses && api.paths[p].post.responses['409'],
      `openapi.yaml missing 409 response on POST ${p}`);
  }
  const impProps = api.paths['/api/io/imports/{tempId}/execute'].post.responses['200'].content['application/json'].schema.properties || {};
  assert(impProps.refused && impProps.refusedCount, 'openapi.yaml import execute 200 schema must declare refused and refusedCount');
  // markInstallRequest may only be called by install.js and normalize/index.js under src/
  const callers = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.name.endsWith('.js')) {
        const s = fs.readFileSync(full, 'utf8');
        if (s.includes('markInstallRequest')) callers.push(path.relative(ROOT, full).replace(/\\/g, '/'));
      }
    }
  }
  walk(path.join(ROOT, 'src'));
  callers.sort();
  assert(JSON.stringify(callers) === JSON.stringify(['src/api/normalize/index.js', 'src/firmware/install.js', 'src/lib/routeFirmwareLock.js']),
    `markInstallRequest callers changed unexpectedly: ${JSON.stringify(callers)}`);
});

test('IW8: create-element refuses a json whose slug is a list or an object before it signs, publishes or writes anything, and takes a text slug (safety on and off)', () => {
  for (const safetyOn of [true, false]) {
    const create = (json) => runChild({ action: 'create-element', body: { concept: 'note', name: 'Slug Sample', json } }, { safetyOn }).results;
    for (const [label, json] of [
      ["an object as the word's slug", { word: { slug: { a: 1 } } }],
      ["a list as the word's slug", { word: { slug: ['a', 1] } }],
      ["an object as the section's slug", { word: { name: 'Slug Sample' }, note: { slug: { a: 1 } } }],
    ]) {
      const r = create(json);
      assert(r.res.status === 400 && r.res.body.success === false && /slug/.test(r.res.body.error) && /Nothing changed\.$/.test(r.res.body.error),
        `create-element ${label}, safety=${safetyOn}: expected 400 with the reason; got ${r.res.status} ${JSON.stringify(r.res.body)}`);
      assert(r.publishedDelta === 0 && r.writesDelta === 0,
        `create-element ${label}, safety=${safetyOn}: nothing published or written; got published=${r.publishedDelta} writes=${r.writesDelta}`);
    }
    const text = create({ word: { slug: 'slug-sample' } });
    assert(text.res.status === 200 && text.res.body.success === true && text.publishedDelta === 1,
      `create-element text slug, safety=${safetyOn}: expected the element; got ${text.res.status} ${JSON.stringify(text.res.body)}`);
  }
});

async function run() {
  let pass = 0, fail = 0;
  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  PASS  ${t.name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${t.name}\n        ${err && err.message || err}`);
      fail++;
    }
  }
  console.log(`\napi-routes-firmware-locks-install-and-writes: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
