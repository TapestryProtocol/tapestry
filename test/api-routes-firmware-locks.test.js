'use strict';
/**
 * Firmware safety locks on write routes outside the operations list:
 *   - POST /api/normalize/save-element-json
 *   - POST /api/normalize/set-json-tag
 *   - POST /api/tapestry-key/:key
 *   - POST /api/normalize/set-b-tag
 *   - POST /api/normalize/set-slug
 *   - POST /api/property/generate-json-schema
 *
 * ADR: engineering-team/decisions/firmware-safety-switch/0005-installed-firmware-record-stays-locked.md
 *
 * Stack-free: each test runs the real route handlers in a child process over an in-memory graph
 * (test/helpers/cypherEngine.js), an in-memory LMDB store stub, an in-memory strfry capture, and
 * a temporary settings file so the real firmware safety switch and installed-firmware reader run
 * end to end without opening Neo4j, LMDB, strfry, or any live key.
 *
 *   RL1  POST /api/normalize/save-element-json: firmware node follows safety switch (409 on, 200 off);
 *        installed-firmware record stays locked with safety on (firmware-node) and off (firmware-record);
 *        ordinary node writes cleanly in both modes; stored JSON stays unchanged on every refusal.
 *   RL2  POST /api/normalize/set-json-tag: same matrix for firmware node, installed-firmware record,
 *        and ordinary node, with stored JSON unchanged on every refusal.
 *   RL3  POST /api/tapestry-key/:key: same matrix for firmware node, installed-firmware record,
 *        and ordinary node, with LMDB stored JSON and Neo4j timestamp unchanged on every refusal.
 *   RL4  POST /api/normalize/set-b-tag: same matrix for firmware node, installed-firmware record,
 *        and ordinary node, with tags and stored JSON unchanged on every refusal.
 *   RL5  POST /api/normalize/set-slug: firmware concept header follows safety switch (409 on, 200 off);
 *        ordinary concept header writes cleanly in both modes; tags unchanged on refusal.
 *   RL6  POST /api/property/generate-json-schema: firmware concept schema follows safety switch
 *        (409 on, 200 off); ordinary concept schema writes cleanly in both modes; schema JSON unchanged on refusal.
 *   RL7  ADR 0005 records that these routes read the same firmware lock.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ADR_0005 = path.join(ROOT, 'engineering-team/decisions/firmware-safety-switch/0005-installed-firmware-record-stays-locked.md');
const SAFETY_LINE = "Only the owner can open firmware's own items, by turning firmware safety off.";
const RECORD_WORDS = 'This node is the record of the firmware installed here. It changes only when firmware is installed.';

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);

const CHILD_SRC = String.raw`
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const childProcess = require('child_process');
const { EventEmitter } = require('events');

const ROOT = process.env.ARL_REPO;
const spec = JSON.parse(process.env.ARL_SPEC);
for (const k of ['log', 'info', 'warn', 'error', 'debug']) console[k] = () => {};

const PREFIX = '/usr/local/lib/node_modules/brainstorm/';
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (typeof request === 'string' && request.startsWith(PREFIX)) {
    request = path.join(ROOT, request.slice(PREFIX.length));
  }
  return origResolve.call(this, request, ...rest);
};

function stubModule(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}

const E = require(path.join(ROOT, 'test/helpers/cypherEngine'));
const nt = require(path.join(ROOT, 'node_modules/nostr-tools'));
const TA_PRIV = '33'.repeat(32);
const TA_PUB = nt.getPublicKey(Uint8Array.from(Buffer.from(TA_PRIV, 'hex')));

// Build an in-memory graph holding a seeded firmware list, a firmware concept + element,
// the installed-firmware record, and an ordinary concept + element.
const state = { nodes: [], rels: [] };
let seq = 1;
const eid = (p) => p + '-' + (seq++);
function addNode(labels, props, tags = []) {
  const id = eid('n');
  const key = props.tapestryKey || crypto.randomUUID();
  state.nodes.push({ eid: id, labels: [...labels], props: { tapestryKey: key, ...props } });
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    const tid = eid('t');
    const tagUuid = crypto.createHash('sha256').update(props.uuid + ':' + t[0] + ':' + i).digest('hex').slice(0, 16);
    state.nodes.push({
      eid: tid,
      labels: ['NostrEventTag', 'TapestryNode'],
      props: {
        uuid: tagUuid,
        tapestryKey: crypto.randomUUID(),
        type: t[0],
        value: t[1] || '',
        value1: t[2] || null,
        value2: t[3] || null,
      },
    });
    state.rels.push({ eid: eid('r'), type: 'HAS_TAG', from: id, to: tid, props: {} });
  }
  return { eid: id, key, uuid: props.uuid };
}
function addRel(type, fromEid, toEid, props = {}) {
  state.rels.push({ eid: eid('r'), type, from: fromEid, to: toEid, props });
}

const U = {
  record: '39999:' + TA_PUB + ':installed-firmware',
  wordHeader: '39998:' + TA_PUB + ':word',
  wordSup: '39999:' + TA_PUB + ':word-superset',
  wordSchema: '39999:' + TA_PUB + ':word-schema',
  wordPP: '39999:' + TA_PUB + ':word-primary-property',
  wordProp: '39999:' + TA_PUB + ':word-title-prop',
  fwElem: '39999:' + TA_PUB + ':fw-sample-elem',
  noteHeader: '39998:' + TA_PUB + ':note',
  noteSup: '39999:' + TA_PUB + ':note-superset',
  noteSchema: '39999:' + TA_PUB + ':note-schema',
  notePP: '39999:' + TA_PUB + ':note-primary-property',
  noteProp: '39999:' + TA_PUB + ':note-body-prop',
  ordElem: '39999:' + TA_PUB + ':ord-sample-elem',
};

const origRecordJson = {
  word: { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] },
  installedFirmware: { version: '1.0.0', at: '2026-12-23T00:00:00.000Z', references: [] },
  graph: {
    graphType: 'graph',
    nodes: [
      { slug: U.wordHeader },
      { slug: U.wordSup },
      { slug: U.wordSchema },
      { slug: U.wordPP },
      { slug: U.wordProp },
      { slug: U.fwElem },
    ],
    relationships: [],
  },
};
const origFwElemJson = { word: { slug: 'fw-sample', name: 'Firmware Sample', wordTypes: ['word'] } };
const origOrdElemJson = { word: { slug: 'ord-sample', name: 'Ordinary Sample', wordTypes: ['word', 'note'] }, note: { body: 'hello' } };
const origWordSchemaJson = { word: { slug: 'word-schema', name: 'JSON schema for words', wordTypes: ['word', 'validationTool', 'jsonSchema'] }, jsonSchema: { type: 'object', properties: { word: { type: 'object' } } } };
const origNoteSchemaJson = { word: { slug: 'note-schema', name: 'JSON schema for notes', wordTypes: ['word', 'validationTool', 'jsonSchema'] }, jsonSchema: { type: 'object', properties: { note: { type: 'object' } } } };

const nRecord = addNode(['ListItem', 'TapestryNode'], {
  uuid: U.record, kind: 39999, pubkey: TA_PUB, name: 'graph: installed firmware', tapestryValue: 'graph: installed firmware',
  created_at: 1700000001, installed: JSON.stringify({ version: '1.0.0' }),
}, [
  ['d', 'installed-firmware'],
  ['name', 'graph: installed firmware'],
  ['json', JSON.stringify(origRecordJson)],
]);

const nWordHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.wordHeader, kind: 39998, pubkey: TA_PUB, name: 'word', tapestryValue: 'word', created_at: 1700000002,
}, [
  ['d', 'word'],
  ['names', 'word', 'words'],
  ['slug', 'word'],
  ['json', JSON.stringify({ word: { slug: 'word', name: 'word', wordTypes: ['word', 'conceptHeader'] }, conceptHeader: { oNames: { singular: 'word', plural: 'words' } } })],
]);
const nWordSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
  uuid: U.wordSup, kind: 39999, pubkey: TA_PUB, name: 'superset for words', created_at: 1700000002,
}, [['d', 'word-superset'], ['name', 'superset for words']]);
const nWordSchema = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
  uuid: U.wordSchema, kind: 39999, pubkey: TA_PUB, name: 'JSON schema for words', created_at: 1700000002,
}, [['d', 'word-schema'], ['name', 'JSON schema for words'], ['json', JSON.stringify(origWordSchemaJson)]]);
const nWordPP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.wordPP, kind: 39999, pubkey: TA_PUB, name: 'primary property for words', created_at: 1700000002,
}, [['d', 'word-primary-property'], ['name', 'primary property for words']]);
const nWordProp = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.wordProp, kind: 39999, pubkey: TA_PUB, name: 'title', created_at: 1700000002,
}, [['d', 'word-title-prop'], ['name', 'title'], ['json', JSON.stringify({ property: { type: 'string', description: 'Title' } })]]);
addRel('IS_THE_CONCEPT_FOR', nWordHeader.eid, nWordSup.eid);
addRel('IS_THE_JSON_SCHEMA_FOR', nWordSchema.eid, nWordHeader.eid);
addRel('IS_THE_PRIMARY_PROPERTY_FOR', nWordPP.eid, nWordHeader.eid);
addRel('IS_A_PROPERTY_OF', nWordPP.eid, nWordSchema.eid);
addRel('IS_A_PROPERTY_OF', nWordProp.eid, nWordPP.eid);

const nFwElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.fwElem, kind: 39999, pubkey: TA_PUB, name: 'Firmware Sample', tapestryValue: 'Firmware Sample', created_at: 1700000003,
}, [
  ['d', 'fw-sample-elem'],
  ['name', 'Firmware Sample'],
  ['z', U.wordHeader],
  ['json', JSON.stringify(origFwElemJson)],
]);
addRel('HAS_ELEMENT', nWordSup.eid, nFwElem.eid);

const nNoteHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.noteHeader, kind: 39998, pubkey: TA_PUB, name: 'note', tapestryValue: 'note', created_at: 1700000004,
}, [
  ['d', 'note'],
  ['names', 'note', 'notes'],
  ['slug', 'note'],
  ['json', JSON.stringify({ word: { slug: 'note', name: 'note', wordTypes: ['word', 'conceptHeader'] }, conceptHeader: { oNames: { singular: 'note', plural: 'notes' } } })],
]);
const nNoteSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
  uuid: U.noteSup, kind: 39999, pubkey: TA_PUB, name: 'superset for notes', created_at: 1700000004,
}, [['d', 'note-superset'], ['name', 'superset for notes']]);
const nNoteSchema = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
  uuid: U.noteSchema, kind: 39999, pubkey: TA_PUB, name: 'JSON schema for notes', created_at: 1700000004,
}, [['d', 'note-schema'], ['name', 'JSON schema for notes'], ['json', JSON.stringify(origNoteSchemaJson)]]);
const nNotePP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.notePP, kind: 39999, pubkey: TA_PUB, name: 'primary property for notes', created_at: 1700000004,
}, [['d', 'note-primary-property'], ['name', 'primary property for notes']]);
const nNoteProp = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.noteProp, kind: 39999, pubkey: TA_PUB, name: 'body', created_at: 1700000004,
}, [['d', 'note-body-prop'], ['name', 'body'], ['json', JSON.stringify({ property: { type: 'string', description: 'Body' } })]]);
addRel('IS_THE_CONCEPT_FOR', nNoteHeader.eid, nNoteSup.eid);
addRel('IS_THE_JSON_SCHEMA_FOR', nNoteSchema.eid, nNoteHeader.eid);
addRel('IS_THE_PRIMARY_PROPERTY_FOR', nNotePP.eid, nNoteHeader.eid);
addRel('IS_A_PROPERTY_OF', nNotePP.eid, nNoteSchema.eid);
addRel('IS_A_PROPERTY_OF', nNoteProp.eid, nNotePP.eid);

const nOrdElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.ordElem, kind: 39999, pubkey: TA_PUB, name: 'Ordinary Sample', tapestryValue: 'Ordinary Sample', created_at: 1700000005,
}, [
  ['d', 'ord-sample-elem'],
  ['name', 'Ordinary Sample'],
  ['z', U.noteHeader],
  ['json', JSON.stringify(origOrdElemJson)],
]);
addRel('HAS_ELEMENT', nNoteSup.eid, nOrdElem.eid);

// In-memory LMDB store seeded with initial entries.
const lmdb = new Map([
  [nRecord.key, { updatedAt: 1000, data: origRecordJson }],
  [nFwElem.key, { updatedAt: 1000, data: origFwElemJson }],
  [nOrdElem.key, { updatedAt: 1000, data: origOrdElemJson }],
]);
const writes = [];
const published = [];

// Intercept strfry import without launching a subprocess.
const origExec = childProcess.exec;
childProcess.exec = function (cmd, opts, cb) {
  const callback = typeof opts === 'function' ? opts : cb;
  if (String(cmd).trim().startsWith('strfry import')) {
    const child = new EventEmitter();
    let buf = '';
    child.stdin = {
      on() {},
      write(chunk) { buf += String(chunk); },
      end() {
        for (const line of buf.split('\n').filter(Boolean)) {
          try { published.push(JSON.parse(line)); } catch { published.push(line); }
        }
        if (callback) setImmediate(() => callback(null, '', ''));
      },
    };
    return child;
  }
  return origExec.call(this, cmd, opts, cb);
};

// Stub neo4j-driver using cypherEngine plus minimal handling for queries cypherEngine does not support verbatim.
function runOnState(cypher, params = {}, isWrite = false) {
  if (isWrite) writes.push({ cypher: String(cypher).replace(/\s+/g, ' ').trim(), params });
  const q = String(cypher).replace(/\s+/g, ' ').trim();
  // handleGenerateJsonSchema: variable-length property walk
  if (/IS_A_PROPERTY_OF \*1\.\./.test(q)) {
    const schemaNode = state.nodes.find((n) => n.props.uuid === params.schemaUuid);
    if (!schemaNode) return [];
    const visited = new Set([schemaNode.eid]);
    const queue = [schemaNode.eid];
    const rows = [];
    while (queue.length) {
      const target = queue.shift();
      for (const r of state.rels) {
        if (r.type === 'IS_A_PROPERTY_OF' && r.to === target) {
          const prop = state.nodes.find((n) => n.eid === r.from && n.labels.includes('Property'));
          if (!prop) continue;
          const parent = state.nodes.find((n) => n.eid === target);
          const jRel = state.rels.find((x) => x.type === 'HAS_TAG' && x.from === prop.eid && (state.nodes.find((t) => t.eid === x.to)?.props.type === 'json'));
          const jVal = jRel ? state.nodes.find((t) => t.eid === jRel.to).props.value : null;
          rows.push({ uuid: prop.props.uuid, name: prop.props.name, parentUuid: parent.props.uuid, json: jVal });
          if (!visited.has(prop.eid)) { visited.add(prop.eid); queue.push(prop.eid); }
        }
      }
    }
    return rows;
  }
  // handleSetBTag: DELETE r on REFERENCES|INHERITS_FROM
  if (/DELETE r$/.test(q) && /REFERENCES\|INHERITS_FROM/.test(q)) {
    const node = state.nodes.find((n) => n.props.uuid === params.uuid);
    if (node) {
      state.rels = state.rels.filter((r) => !(r.from === node.eid && (r.type === 'INHERITS_FROM' || (r.type === 'REFERENCES' && r.props && r.props.source === 'b-tag'))));
    }
    return [];
  }
  // importEventDirect: DELETE r, t
  if (/DELETE r, t/.test(q)) {
    const node = state.nodes.find((n) => n.props.uuid === params.uuid);
    if (node) {
      const tagEids = new Set(state.rels.filter((r) => r.from === node.eid && r.type === 'HAS_TAG').map((r) => r.to));
      state.rels = state.rels.filter((r) => !(r.from === node.eid && r.type === 'HAS_TAG'));
      state.nodes = state.nodes.filter((n) => !tagEids.has(n.eid));
    }
    return [];
  }
  // handleSetBTag: DETACH DELETE t
  if (/DETACH DELETE t/.test(q)) {
    const node = state.nodes.find((n) => n.props.uuid === params.uuid);
    if (node) {
      const tagEids = new Set(state.rels.filter((r) => r.from === node.eid && r.type === 'HAS_TAG').map((r) => r.to));
      state.rels = state.rels.filter((r) => !tagEids.has(r.to) && !tagEids.has(r.from));
      state.nodes = state.nodes.filter((n) => !tagEids.has(n.eid));
    }
    return [];
  }
  // handleSetSlug header lookup
  if (/WHERE toLower\(t\.value\) = toLower\(\$name\)/.test(q)) {
    const want = String(params.name || '').toLowerCase();
    for (const n of state.nodes) {
      if (!n.labels.includes('ListHeader')) continue;
      for (const r of state.rels) {
        if (r.from === n.eid && r.type === 'HAS_TAG') {
          const t = state.nodes.find((x) => x.eid === r.to && x.props.type === 'names');
          if (t && String(t.props.value || '').toLowerCase() === want) {
            return [{ uuid: n.props.uuid, name: t.props.value }];
          }
        }
      }
    }
    return [];
  }
  // importEventDirect: MERGE (e:NostrEvent {uuid: $uuid}) SET ...
  if (/^MERGE \(e:NostrEvent \{uuid: \$uuid\}\)/.test(q)) {
    let node = state.nodes.find((n) => n.props.uuid === params.uuid);
    if (!node) {
      node = { eid: eid('n'), labels: ['NostrEvent', 'TapestryNode'], props: { uuid: params.uuid, tapestryKey: crypto.randomUUID() } };
      state.nodes.push(node);
    }
    if (!node.labels.includes('NostrEvent')) node.labels.push('NostrEvent');
    if (!node.labels.includes('TapestryNode')) node.labels.push('TapestryNode');
    Object.assign(node.props, { id: params.id, pubkey: params.pubkey, kind: params.kind, created_at: params.created_at, content: params.content, name: params.name });
    return [];
  }
  // importEventDirect: CREATE (t:NostrEventTag ...) CREATE (e)-[:HAS_TAG]->(t)
  if (/CREATE \(t:NostrEventTag/.test(q)) {
    const node = state.nodes.find((n) => n.props.uuid === params.uuid);
    if (node) {
      const tid = eid('t');
      state.nodes.push({
        eid: tid,
        labels: ['NostrEventTag', 'TapestryNode'],
        props: {
          uuid: params.tagUuid, tapestryKey: crypto.randomUUID(),
          type: params.type, value: params.value, value1: params.value1, value2: params.value2,
        },
      });
      state.rels.push({ eid: eid('r'), type: 'HAS_TAG', from: node.eid, to: tid, props: {} });
    }
    return [];
  }
  // buildImportCypher executeCypher (handleSetBTag)
  if (/^MERGE \(e:NostrEvent \{id:/.test(q) || /^MATCH \(e:NostrEvent \{id:/.test(q) || /^MATCH \(child:/.test(q) || /^MATCH \(x:TapestryNode \{uuid:/.test(q) || /^MERGE \(e:NostrEvent \{uuid:/.test(q)) {
    return [];
  }
  // handlePut timestamp write
  if (/SET n\.tapestryJsonUpdatedAt = \$ts/.test(q)) {
    const node = state.nodes.find((n) => n.props.tapestryKey === params.key);
    if (node) node.props.tapestryJsonUpdatedAt = params.ts;
    return [];
  }
  const res = E.run(state, cypher, params);
  return Array.isArray(res) ? res : (res && Array.isArray(res.rows) ? res.rows : []);
}

stubModule(require.resolve(path.join(ROOT, 'src/lib/neo4j-driver')), {
  runCypher: async (cypher, params) => runOnState(cypher, params, false),
  writeCypher: async (cypher, params) => runOnState(cypher, params, true),
  writeStatements: async (stmts) => { for (const s of stmts) runOnState(s.cypher, s.params || {}, true); },
  getDriver: () => null,
  closeDriver: async () => {},
  toJS: (x) => x,
});

stubModule(require.resolve(path.join(ROOT, 'src/lib/tapestry-store')), {
  put: async (key, data, meta = {}) => {
    const env = { updatedAt: 2000, ...meta, data };
    lmdb.set(key, env);
    return env;
  },
  get: (key) => lmdb.get(key) || null,
  remove: async (key) => { lmdb.delete(key); },
  stats: () => ({ count: lmdb.size, path: '(stub)' }),
  listKeys: () => [...lmdb.keys()],
  close: () => {},
});

stubModule(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
  getOwnerAssistantKeys: async () => ({ privkey: TA_PRIV, pubkey: TA_PUB }),
  getOwnerAssistantPubkey: () => TA_PUB,
});

stubModule(require.resolve(path.join(ROOT, 'src/middleware/auth')), {
  isOwner: () => true,
  isOwnerSession: () => true,
  requireOwner: (req, res, next) => next(),
});

// Capture registered routes on a tiny Express-like router.
const middlewares = [];
const routes = new Map();
const app = {
  use(prefix, fn) {
    if (typeof prefix === 'string' && typeof fn === 'function') middlewares.push({ prefix, fn });
  },
  post(p, ...fns) { routes.set('POST ' + p, fns); },
  get(p, ...fns) { routes.set('GET ' + p, fns); },
  put(p, ...fns) { routes.set('PUT ' + p, fns); },
};

async function dispatch(method, reqPath, { params = {}, body = {} } = {}) {
  const key = method + ' ' + reqPath;
  const fns = routes.get(key);
  if (!fns) throw new Error('Route not registered: ' + key);
  const req = { method, path: reqPath, params, body, localTrusted: true };
  let statusCode = 200;
  let jsonBody = null;
  const res = {
    status(c) { statusCode = c; return res; },
    json(o) { jsonBody = o; return res; },
  };
  const chain = [];
  for (const mw of middlewares) {
    if (reqPath.startsWith(mw.prefix)) chain.push(mw.fn);
  }
  chain.push(...fns);
  let idx = 0;
  async function next() {
    if (idx >= chain.length) return;
    const fn = chain[idx++];
    if (fn.length >= 3) {
      await new Promise((resolve, reject) => {
        try {
          const maybe = fn(req, res, (err) => (err ? reject(err) : resolve()));
          if (maybe && typeof maybe.then === 'function') maybe.then(resolve, reject);
        } catch (e) { reject(e); }
      });
      await next();
    } else {
      await fn(req, res);
    }
  }
  await next();
  return { status: statusCode, body: jsonBody };
}

function nodeJsonTag(uuid) {
  const node = state.nodes.find((n) => n.props.uuid === uuid);
  if (!node) return null;
  const rel = state.rels.find((r) => r.from === node.eid && r.type === 'HAS_TAG' && (state.nodes.find((t) => t.eid === r.to)?.props.type === 'json'));
  return rel ? state.nodes.find((t) => t.eid === rel.to).props.value : null;
}
function nodeTags(uuid) {
  const node = state.nodes.find((n) => n.props.uuid === uuid);
  if (!node) return [];
  return state.rels
    .filter((r) => r.from === node.eid && r.type === 'HAS_TAG')
    .map((r) => state.nodes.find((t) => t.eid === r.to)?.props)
    .filter(Boolean)
    .map((p) => [p.type, p.value, p.value1, p.value2]);
}

(async () => {
  // Set firmware safety switch in temp settings file.
  const settingsPath = process.env.TAPESTRY_SETTINGS_PATH;
  fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: spec.safetyOn } }, null, 2));

  const { registerNormalizeRoutes } = require(path.join(ROOT, 'src/api/normalize/index'));
  const { registerTapestryKeyRoutes } = require(path.join(ROOT, 'src/api/tapestry-key/index'));
  const { registerPropertyRoutes } = require(path.join(ROOT, 'src/api/property/index'));
  await registerNormalizeRoutes(app);
  registerTapestryKeyRoutes(app);
  registerPropertyRoutes(app);

  // Resolve symbolic target identifiers into real fixture uuids/keys.
  const MAP = {
    fwElemUuid: U.fwElem,
    recordUuid: U.record,
    ordElemUuid: U.ordElem,
    fwElemKey: nFwElem.key,
    recordKey: nRecord.key,
    ordElemKey: nOrdElem.key,
    wordHeaderUuid: U.wordHeader,
    noteHeaderUuid: U.noteHeader,
    wordSchemaUuid: U.wordSchema,
    noteSchemaUuid: U.noteSchema,
  };
  const subst = (v) => (typeof v === 'string' && MAP[v] ? MAP[v] : v);
  const params = Object.fromEntries(Object.entries(spec.params || {}).map(([k, v]) => [k, subst(v)]));
  const body = Object.fromEntries(Object.entries(spec.body || {}).map(([k, v]) => [k, subst(v)]));

  const watchUuid = spec.watchUuid ? subst(spec.watchUuid) : null;
  const watchKey = spec.watchKey ? subst(spec.watchKey) : null;
  const before = {
    jsonTag: watchUuid ? nodeJsonTag(watchUuid) : null,
    tags: watchUuid ? nodeTags(watchUuid) : null,
    lmdb: watchKey ? JSON.parse(JSON.stringify(lmdb.get(watchKey) || null)) : null,
    updatedAt: watchKey ? (state.nodes.find((n) => n.props.tapestryKey === watchKey)?.props.tapestryJsonUpdatedAt ?? null) : null,
  };

  const resp = await dispatch(spec.method || 'POST', spec.route, { params, body });

  const after = {
    jsonTag: watchUuid ? nodeJsonTag(watchUuid) : null,
    tags: watchUuid ? nodeTags(watchUuid) : null,
    lmdb: watchKey ? JSON.parse(JSON.stringify(lmdb.get(watchKey) || null)) : null,
    updatedAt: watchKey ? (state.nodes.find((n) => n.props.tapestryKey === watchKey)?.props.tapestryJsonUpdatedAt ?? null) : null,
  };

  process.stdout.write('@@RESULT@@' + JSON.stringify({
    status: resp.status,
    body: resp.body,
    writes: writes.length,
    published: published.length,
    before,
    after,
  }) + '\n');
})().catch((err) => {
  process.stderr.write((err && err.stack) || String(err));
  process.exit(1);
});
`;

function runCase(spec) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'api-fw-lock-'));
  try {
    const settingsPath = path.join(dir, 'settings.json');
    const confPath = path.join(dir, 'brainstorm.conf');
    fs.writeFileSync(confPath, 'NEO4J_URI="bolt://127.0.0.1:9"\nNEO4J_USER="none"\nNEO4J_PASSWORD="none"\n');
    const r = spawnSync(process.execPath, ['-e', CHILD_SRC], {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: 30000,
      maxBuffer: 16 * 1024 * 1024,
      env: {
        ...process.env,
        ARL_REPO: ROOT,
        ARL_SPEC: JSON.stringify(spec),
        TAPESTRY_SETTINGS_PATH: settingsPath,
        BRAINSTORM_CONF_PATH: confPath,
        BRAINSTORM_BASE_DIR: dir,
      },
    });
    if (r.status !== 0) {
      throw new Error(`child exited ${r.status}: ${(r.stderr || r.stdout || '').slice(-1000)}`);
    }
    const line = (r.stdout || '').split('\n').find((l) => l.startsWith('@@RESULT@@'));
    if (!line) throw new Error(`missing @@RESULT@@ in stdout: ${(r.stdout || '').slice(-500)}`);
    return JSON.parse(line.slice('@@RESULT@@'.length));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function assertFirmwareRefused(r, label) {
  assert(r.status === 409 && r.body && r.body.success === false && r.body.code === 'firmware-node',
    `${label}: expected 409 firmware-node; got ${r.status} ${show(r.body)}`);
  assert(String(r.body.error || '').includes(SAFETY_LINE),
    `${label}: firmware refusal must end with SAFETY_LINE; got ${show(r.body.error)}`);
  assert(r.writes === 0 && r.published === 0,
    `${label}: refused write must leave zero DB writes and zero published events; got writes=${r.writes} published=${r.published}`);
  assert(show(r.before) === show(r.after),
    `${label}: stored state must be identical before and after refusal`);
}

function assertRecordRefused(r, safetyOn, label) {
  const wantCode = safetyOn ? 'firmware-node' : 'firmware-record';
  assert(r.status === 409 && r.body && r.body.success === false && r.body.code === wantCode,
    `${label}: expected 409 ${wantCode}; got ${r.status} ${show(r.body)}`);
  assert(r.body.error === RECORD_WORDS,
    `${label}: installed-firmware record refusal must use RECORD_WORDS; got ${show(r.body.error)}`);
  assert(!String(r.body.error || '').includes(SAFETY_LINE),
    `${label}: installed-firmware record refusal must never mention the safety switch`);
  assert(r.writes === 0 && r.published === 0,
    `${label}: refused write must leave zero DB writes and zero published events; got writes=${r.writes} published=${r.published}`);
  assert(show(r.before) === show(r.after),
    `${label}: stored state must be identical before and after refusal`);
}

function assertAllowed(r, label) {
  assert(r.status === 200 && r.body && r.body.success === true,
    `${label}: expected 200 success; got ${r.status} ${show(r.body)}`);
}

test('RL1: POST /api/normalize/save-element-json locks firmware nodes by switch, keeps the installed-firmware record locked in both modes, and allows ordinary nodes', () => {
  const payload = { word: { slug: 'edited', name: 'Edited', wordTypes: ['word'] } };

  // Firmware node: refused with safety on, allowed with safety off.
  assertFirmwareRefused(runCase({
    route: '/api/normalize/save-element-json',
    safetyOn: true,
    body: { uuid: 'fwElemUuid', json: payload },
    watchUuid: 'fwElemUuid',
  }), 'save-element-json firmware safety=on');

  const fwOff = runCase({
    route: '/api/normalize/save-element-json',
    safetyOn: false,
    body: { uuid: 'fwElemUuid', json: payload },
    watchUuid: 'fwElemUuid',
  });
  assertAllowed(fwOff, 'save-element-json firmware safety=off');
  assert(fwOff.after.jsonTag !== fwOff.before.jsonTag, 'save-element-json updated firmware node json tag when safety is off');

  // Installed-firmware record: refused with safety on AND with safety off.
  assertRecordRefused(runCase({
    route: '/api/normalize/save-element-json',
    safetyOn: true,
    body: { uuid: 'recordUuid', json: payload },
    watchUuid: 'recordUuid',
  }), true, 'save-element-json record safety=on');

  assertRecordRefused(runCase({
    route: '/api/normalize/save-element-json',
    safetyOn: false,
    body: { uuid: 'recordUuid', json: payload },
    watchUuid: 'recordUuid',
  }), false, 'save-element-json record safety=off');

  // Ordinary node: allowed with safety on and off.
  for (const safetyOn of [true, false]) {
    const ord = runCase({
      route: '/api/normalize/save-element-json',
      safetyOn,
      body: { uuid: 'ordElemUuid', json: payload },
      watchUuid: 'ordElemUuid',
    });
    assertAllowed(ord, `save-element-json ordinary safety=${safetyOn}`);
    assert(ord.after.jsonTag !== ord.before.jsonTag, `save-element-json updated ordinary node json tag (safety=${safetyOn})`);
  }
});

test('RL2: POST /api/normalize/set-json-tag locks firmware nodes by switch, keeps the installed-firmware record locked in both modes, and allows ordinary nodes', () => {
  const payload = { word: { slug: 'edited', name: 'Edited', wordTypes: ['word'] } };

  assertFirmwareRefused(runCase({
    route: '/api/normalize/set-json-tag',
    safetyOn: true,
    body: { uuid: 'fwElemUuid', json: payload },
    watchUuid: 'fwElemUuid',
  }), 'set-json-tag firmware safety=on');

  const fwOff = runCase({
    route: '/api/normalize/set-json-tag',
    safetyOn: false,
    body: { uuid: 'fwElemUuid', json: payload },
    watchUuid: 'fwElemUuid',
  });
  assertAllowed(fwOff, 'set-json-tag firmware safety=off');
  assert(fwOff.after.jsonTag !== fwOff.before.jsonTag, 'set-json-tag updated firmware node json tag when safety is off');

  assertRecordRefused(runCase({
    route: '/api/normalize/set-json-tag',
    safetyOn: true,
    body: { uuid: 'recordUuid', json: payload },
    watchUuid: 'recordUuid',
  }), true, 'set-json-tag record safety=on');

  assertRecordRefused(runCase({
    route: '/api/normalize/set-json-tag',
    safetyOn: false,
    body: { uuid: 'recordUuid', remove: true },
    watchUuid: 'recordUuid',
  }), false, 'set-json-tag record remove safety=off');

  for (const safetyOn of [true, false]) {
    const ord = runCase({
      route: '/api/normalize/set-json-tag',
      safetyOn,
      body: { uuid: 'ordElemUuid', json: payload },
      watchUuid: 'ordElemUuid',
    });
    assertAllowed(ord, `set-json-tag ordinary safety=${safetyOn}`);
    assert(ord.after.jsonTag !== ord.before.jsonTag, `set-json-tag updated ordinary node json tag (safety=${safetyOn})`);
  }
});

test('RL3: POST /api/tapestry-key/:key locks firmware nodes by switch, keeps the installed-firmware record locked in both modes, and allows ordinary nodes', () => {
  const payload = { word: { slug: 'edited', name: 'Edited' } };

  assertFirmwareRefused(runCase({
    route: '/api/tapestry-key/:key',
    safetyOn: true,
    params: { key: 'fwElemKey' },
    body: { data: payload },
    watchKey: 'fwElemKey',
  }), 'tapestry-key/:key firmware safety=on');

  const fwOff = runCase({
    route: '/api/tapestry-key/:key',
    safetyOn: false,
    params: { key: 'fwElemKey' },
    body: { data: payload },
    watchKey: 'fwElemKey',
  });
  assertAllowed(fwOff, 'tapestry-key/:key firmware safety=off');
  assert(show(fwOff.after.lmdb.data) === show(payload), 'tapestry-key/:key updated firmware LMDB entry when safety is off');

  assertRecordRefused(runCase({
    route: '/api/tapestry-key/:key',
    safetyOn: true,
    params: { key: 'recordKey' },
    body: { data: payload },
    watchKey: 'recordKey',
  }), true, 'tapestry-key/:key record safety=on');

  assertRecordRefused(runCase({
    route: '/api/tapestry-key/:key',
    safetyOn: false,
    params: { key: 'recordKey' },
    body: { data: payload },
    watchKey: 'recordKey',
  }), false, 'tapestry-key/:key record safety=off');

  for (const safetyOn of [true, false]) {
    const ord = runCase({
      route: '/api/tapestry-key/:key',
      safetyOn,
      params: { key: 'ordElemKey' },
      body: { data: payload },
      watchKey: 'ordElemKey',
    });
    assertAllowed(ord, `tapestry-key/:key ordinary safety=${safetyOn}`);
    assert(show(ord.after.lmdb.data) === show(payload), `tapestry-key/:key updated ordinary LMDB entry (safety=${safetyOn})`);
  }
});

test('RL4: POST /api/normalize/set-b-tag locks firmware nodes by switch, keeps the installed-firmware record locked in both modes, and allows ordinary nodes', () => {
  const target = '39998:' + 'aa'.repeat(32) + ':shared';

  assertFirmwareRefused(runCase({
    route: '/api/normalize/set-b-tag',
    safetyOn: true,
    body: { uuid: 'fwElemUuid', target },
    watchUuid: 'fwElemUuid',
  }), 'set-b-tag firmware safety=on');

  assertAllowed(runCase({
    route: '/api/normalize/set-b-tag',
    safetyOn: false,
    body: { uuid: 'fwElemUuid', target },
    watchUuid: 'fwElemUuid',
  }), 'set-b-tag firmware safety=off');

  assertRecordRefused(runCase({
    route: '/api/normalize/set-b-tag',
    safetyOn: true,
    body: { uuid: 'recordUuid', target },
    watchUuid: 'recordUuid',
  }), true, 'set-b-tag record safety=on');

  assertRecordRefused(runCase({
    route: '/api/normalize/set-b-tag',
    safetyOn: false,
    body: { uuid: 'recordUuid', target },
    watchUuid: 'recordUuid',
  }), false, 'set-b-tag record safety=off');

  for (const safetyOn of [true, false]) {
    assertAllowed(runCase({
      route: '/api/normalize/set-b-tag',
      safetyOn,
      body: { uuid: 'ordElemUuid', target },
      watchUuid: 'ordElemUuid',
    }), `set-b-tag ordinary safety=${safetyOn}`);
  }
});

test('RL5: POST /api/normalize/set-slug locks firmware concept headers by switch and allows ordinary concepts', () => {
  assertFirmwareRefused(runCase({
    route: '/api/normalize/set-slug',
    safetyOn: true,
    body: { concept: 'word', slug: 'word-renamed' },
    watchUuid: 'wordHeaderUuid',
  }), 'set-slug firmware safety=on');

  assertAllowed(runCase({
    route: '/api/normalize/set-slug',
    safetyOn: false,
    body: { concept: 'word', slug: 'word-renamed' },
    watchUuid: 'wordHeaderUuid',
  }), 'set-slug firmware safety=off');

  for (const safetyOn of [true, false]) {
    assertAllowed(runCase({
      route: '/api/normalize/set-slug',
      safetyOn,
      body: { concept: 'note', slug: 'note-v2' },
      watchUuid: 'noteHeaderUuid',
    }), `set-slug ordinary safety=${safetyOn}`);
  }
});

test('RL6: POST /api/property/generate-json-schema locks firmware concept schemas by switch and allows ordinary concepts', () => {
  assertFirmwareRefused(runCase({
    route: '/api/property/generate-json-schema',
    safetyOn: true,
    body: { concept: 'word' },
    watchUuid: 'wordSchemaUuid',
  }), 'generate-json-schema firmware safety=on');

  const fwOff = runCase({
    route: '/api/property/generate-json-schema',
    safetyOn: false,
    body: { concept: 'word' },
    watchUuid: 'wordSchemaUuid',
  });
  assertAllowed(fwOff, 'generate-json-schema firmware safety=off');
  assert(fwOff.after.jsonTag !== fwOff.before.jsonTag, 'generate-json-schema updated firmware schema json when safety is off');

  for (const safetyOn of [true, false]) {
    const ord = runCase({
      route: '/api/property/generate-json-schema',
      safetyOn,
      body: { concept: 'note' },
      watchUuid: 'noteSchemaUuid',
    });
    assertAllowed(ord, `generate-json-schema ordinary safety=${safetyOn}`);
    assert(ord.after.jsonTag !== ord.before.jsonTag, `generate-json-schema updated ordinary schema json (safety=${safetyOn})`);
  }
});

test('RL7: ADR 0005 records that the covered routes outside the operations list read the same lock', () => {
  const text = fs.readFileSync(ADR_0005, 'utf8');
  for (const route of [
    '/api/normalize/save-element-json',
    '/api/normalize/set-json-tag',
    '/api/tapestry-key/:key',
    '/api/normalize/set-b-tag',
    '/api/normalize/set-slug',
    '/api/property/generate-json-schema',
  ]) {
    assert(text.includes(route), `ADR 0005 must name ${route}`);
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      pass += 1;
    } catch (err) {
      console.log(`  ✗ ${name}`);
      console.log(`      ${err && err.message ? err.message : err}`);
      fail += 1;
    }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0));
}

module.exports = { run };
