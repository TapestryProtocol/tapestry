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
 *   RL8  The address a write lands on is checked as well as the node it names.
 *   RL9  Firmware and no installed list: a node under the owner's Assistant is refused on all six routes.
 *   RL10 Every node that matches a tapestryKey or a concept name is checked.
 *   RL11 Removing a b tag, an installed list that can't be read, and a firmware schema on an ordinary header.
 *   RL12 The sharing routes: concept headers only, by their first d tag.
 *   RL13 Firmware and no installed list: another author's node on all six routes, by where the write lands,
 *        and a node whose address names no author. set-b-tag takes only a node with a d tag.
 *   RL14 Firmware and no installed list: the sharing routes take a concept header and refuse every other node.
 *   RL15 set-b-tag signs only an event the graph import takes: one with a d tag and only text in its tags.
 *   RL16 concept b-append never points a header at the installed-firmware record.
 *   RL40 to RL42  The first write through a route after lifecycle seed-firmware, restore or migrate, each run in a
 *        process of its own beside the routes' server, is judged by the list that command left.
 *   RL43 The same for a route under /api/normalize, whose lock reads what the routes' middleware loaded.
 *   RL44 A request reads the list's stamp once.
 *   RL45 to RL47  With a snapshot of an older list under five seconds old, the sharing lock, the Dictionary's lock and
 *        generate-json-schema judge by the list the graph holds.
 *
 * RL40 to RL44 run over one graph kept in a file (test/helpers/installWorld.js, test/helpers/routeWritesServer.js).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ADR_0005 = path.join(ROOT, 'engineering-team/decisions/firmware-safety-switch/0005-installed-firmware-record-stays-locked.md');
const ELEMENT_DETAIL_JSX = path.join(ROOT, 'ui/src/pages/concepts/ElementDetail.jsx');
const SAFETY_LINE = "Only the owner can open firmware's own items, by turning firmware safety off.";
const RECORD_WORDS = 'This node is the record of the firmware installed here. It changes only when firmware is installed.';
const UNLISTED_SUBSTR = 'tapestry lifecycle migrate --migration installed-firmware-list';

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
const realNt = require(path.join(ROOT, 'node_modules/nostr-tools'));
let signings = 0;
const nt = {
  ...realNt,
  finalizeEvent: (...args) => {
    signings += 1;
    return realNt.finalizeEvent(...args);
  },
};
stubModule(require.resolve(path.join(ROOT, 'node_modules/nostr-tools')), nt);
const TA_PRIV = '33'.repeat(32);
const TA_PUB = nt.getPublicKey(Uint8Array.from(Buffer.from(TA_PRIV, 'hex')));
const OTHER_PRIV = '44'.repeat(32);
const OTHER_PUB = nt.getPublicKey(Uint8Array.from(Buffer.from(OTHER_PRIV, 'hex')));
const EXISTING_B_TARGET = '39999:' + TA_PUB + ':existing-b-target';
const SHARE_TARGET = '39998:' + OTHER_PUB + ':shared-concept';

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
  foreignFwElem: '39999:' + OTHER_PUB + ':fw-sample-elem',
  foreignRecord: '39999:' + OTHER_PUB + ':installed-firmware',
  foreignOrdElem: '39999:' + OTHER_PUB + ':ord-foreign-elem',
  foreignWordHeader: '39998:' + OTHER_PUB + ':word',
  foreignOrdHeader: '39998:' + OTHER_PUB + ':ord-foreign-concept',
  foreignFwSchemaHeader: '39998:' + TA_PUB + ':foreign-fw-schema',
  foreignFwSchema: '39999:' + OTHER_PUB + ':word-schema',
  foreignRecSchemaHeader: '39998:' + TA_PUB + ':foreign-rec-schema',
  foreignRecSchema: '39999:' + OTHER_PUB + ':rec-schema-holder',
  foreignOrdSchemaHeader: '39998:' + TA_PUB + ':foreign-ord-schema',
  foreignOrdSchema: '39999:' + OTHER_PUB + ':ord-foreign-schema',
  otherNoDElem: '39999:' + OTHER_PUB + ':other-elem-no-d',
  otherNoDHeader: '39998:' + OTHER_PUB + ':other-concept-no-d',
  otherNoDSchemaHeader: '39998:' + TA_PUB + ':other-schema-no-d',
  otherNoDSchema: '39999:' + OTHER_PUB + ':other-schema-node-no-d',
  noAuthorElem: 'a1'.repeat(32),
  noAuthorHeader: 'a2'.repeat(32),
  noAuthorSchemaHeader: '39998:' + TA_PUB + ':no-author-schema',
  noAuthorSchema: 'a3'.repeat(32),
  mixedHeader: '39998:' + TA_PUB + ':mixed-schema-concept',
  dupConcept1: '39998:' + TA_PUB + ':dup-concept-1',
  dupConcept2: '39998:' + TA_PUB + ':dup-concept-2',
  dupFwKeyElem: '39999:' + TA_PUB + ':dup-fw-key-elem',
  dupOrdKeyElem: '39999:' + TA_PUB + ':dup-ord-key-elem',
  fwDiffDTag: '39999:' + TA_PUB + ':fw-diff-d-tag',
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
      { slug: U.dupFwKeyElem },
      { slug: U.fwDiffDTag },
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
  ['b', EXISTING_B_TARGET, 'pointer'],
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
  ['b', EXISTING_B_TARGET, 'pointer'],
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
  ['b', EXISTING_B_TARGET, 'pointer'],
  ['json', JSON.stringify(origOrdElemJson)],
]);
addRel('HAS_ELEMENT', nNoteSup.eid, nOrdElem.eid);

// Foreign-author nodes whose d-tags match firmware nodes, the record, or an ordinary address.
addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.fwDiffDTag, kind: 39999, pubkey: TA_PUB, name: 'FW Different D Tag', created_at: 1700000009,
}, [['d', 'ordinary-unrelated-d-tag'], ['name', 'FW Different D Tag'], ['json', JSON.stringify(origFwElemJson)]]);

addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.foreignFwElem, kind: 39999, pubkey: OTHER_PUB, name: 'Foreign FW Elem', created_at: 1700000010,
}, [['d', 'fw-sample-elem'], ['name', 'Foreign FW Elem'], ['b', EXISTING_B_TARGET, 'pointer'], ['json', JSON.stringify(origOrdElemJson)]]);

addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.foreignRecord, kind: 39999, pubkey: OTHER_PUB, name: 'Foreign Record', created_at: 1700000011,
}, [['d', 'installed-firmware'], ['name', 'Foreign Record'], ['b', EXISTING_B_TARGET, 'pointer'], ['json', JSON.stringify(origOrdElemJson)]]);

const nForeignOrdElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.foreignOrdElem, kind: 39999, pubkey: OTHER_PUB, name: 'Foreign Ordinary', created_at: 1700000012,
}, [['d', 'ord-foreign-elem'], ['name', 'Foreign Ordinary'], ['b', EXISTING_B_TARGET, 'pointer'], ['json', JSON.stringify(origOrdElemJson)]]);

addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.foreignWordHeader, kind: 39998, pubkey: OTHER_PUB, name: 'foreign-word', created_at: 1700000013,
}, [['d', 'word'], ['names', 'foreign-word', 'foreign-words'], ['slug', 'foreign-word'], ['b', EXISTING_B_TARGET, 'pointer'], ['json', JSON.stringify(origOrdElemJson)]]);

addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.foreignOrdHeader, kind: 39998, pubkey: OTHER_PUB, name: 'foreign-ordinary', created_at: 1700000014,
}, [['d', 'ord-foreign-concept'], ['names', 'foreign-ordinary', 'foreign-ordinaries'], ['slug', 'foreign-ordinary'], ['b', EXISTING_B_TARGET, 'pointer'], ['json', JSON.stringify(origOrdElemJson)]]);

function addSchemaConcept(headerUuid, name, schemaUuid, schemaDTag) {
  const h = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: headerUuid, kind: 39998, pubkey: TA_PUB, name, created_at: 1700000015,
  }, [['d', name], ['names', name, name + 's'], ['slug', name]]);
  const sc = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
    uuid: schemaUuid, kind: 39999, pubkey: OTHER_PUB, name: 'JSON schema for ' + name, created_at: 1700000015,
  }, [...(schemaDTag ? [['d', schemaDTag]] : []), ['name', 'JSON schema for ' + name], ['json', JSON.stringify(origNoteSchemaJson)]]);
  const pp = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
    uuid: '39999:' + TA_PUB + ':' + name + '-pp', kind: 39999, pubkey: TA_PUB, name: 'primary property for ' + name, created_at: 1700000015,
  }, [['d', name + '-pp'], ['name', 'primary property for ' + name]]);
  const p = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
    uuid: '39999:' + TA_PUB + ':' + name + '-prop', kind: 39999, pubkey: TA_PUB, name: 'body', created_at: 1700000015,
  }, [['d', name + '-prop'], ['name', 'body'], ['json', JSON.stringify({ property: { type: 'string', description: 'Body' } })]]);
  addRel('IS_THE_JSON_SCHEMA_FOR', sc.eid, h.eid);
  addRel('IS_THE_PRIMARY_PROPERTY_FOR', pp.eid, h.eid);
  addRel('IS_A_PROPERTY_OF', pp.eid, sc.eid);
  addRel('IS_A_PROPERTY_OF', p.eid, pp.eid);
}
addSchemaConcept(U.foreignFwSchemaHeader, 'foreign-fw-schema', U.foreignFwSchema, 'word-schema');
addSchemaConcept(U.foreignRecSchemaHeader, 'foreign-rec-schema', U.foreignRecSchema, 'installed-firmware');
addSchemaConcept(U.foreignOrdSchemaHeader, 'foreign-ord-schema', U.foreignOrdSchema, 'ord-foreign-schema');

// Nodes with no d tag, so a write to one lands on that node alone: another author's, and ones whose address is an
// event id, which names no author.
for (const [uuid, name] of [[U.otherNoDElem, 'Other No D'], [U.noAuthorElem, 'No Author']]) {
  addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
    uuid, kind: 39999, pubkey: OTHER_PUB, name, created_at: 1700000020,
  }, [['name', name], ['json', JSON.stringify(origOrdElemJson)]]);
}
for (const [uuid, name] of [[U.otherNoDHeader, 'other-no-d'], [U.noAuthorHeader, 'no-author']]) {
  addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid, kind: 39998, pubkey: OTHER_PUB, name, created_at: 1700000020,
  }, [['names', name, name + 's'], ['slug', name]]);
}
addSchemaConcept(U.otherNoDSchemaHeader, 'other-schema-no-d', U.otherNoDSchema, null);
addSchemaConcept(U.noAuthorSchemaHeader, 'no-author-schema', U.noAuthorSchema, null);

// Ordinary header pointing to the firmware wordSchema (schema node is firmware's, header isn't).
const nMixedHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.mixedHeader, kind: 39998, pubkey: TA_PUB, name: 'mixed-schema-concept', created_at: 1700000016,
}, [['d', 'mixed-schema-concept'], ['names', 'mixed-schema-concept', 'mixed-schema-concepts'], ['slug', 'mixed-schema-concept']]);
addRel('IS_THE_JSON_SCHEMA_FOR', nWordSchema.eid, nMixedHeader.eid);
addRel('IS_THE_PRIMARY_PROPERTY_FOR', nWordPP.eid, nMixedHeader.eid);

// Ambiguous set-slug headers: two ListHeaders sharing the same concept name.
addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.dupConcept1, kind: 39998, pubkey: TA_PUB, name: 'dup-concept', created_at: 1700000017,
}, [['d', 'dup-concept-1'], ['names', 'dup-concept', 'dup-concepts'], ['slug', 'dup-concept-1']]);
addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.dupConcept2, kind: 39998, pubkey: TA_PUB, name: 'dup-concept', created_at: 1700000018,
}, [['d', 'dup-concept-2'], ['names', 'dup-concept', 'dup-concepts'], ['slug', 'dup-concept-2']]);

// Duplicate tapestryKey fixtures for POST /api/tapestry-key/:key.
const SHARED_KEY_ORD_FIRST = '11111111-1111-4111-8111-111111111101';
const SHARED_KEY_FW_FIRST = '11111111-1111-4111-8111-111111111102';
const SHARED_KEY_REC_SECOND = nRecord.key;
if (spec.dupKeyMode === 'ord-first') {
  addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.dupOrdKeyElem, kind: 39999, pubkey: TA_PUB, name: 'Dup Ord', tapestryKey: SHARED_KEY_ORD_FIRST, created_at: 1700000019 }, [['d', 'dup-ord-key-elem']]);
  addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.dupFwKeyElem, kind: 39999, pubkey: TA_PUB, name: 'Dup FW', tapestryKey: SHARED_KEY_ORD_FIRST, created_at: 1700000019 }, [['d', 'dup-fw-key-elem']]);
} else if (spec.dupKeyMode === 'fw-first') {
  addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.dupFwKeyElem, kind: 39999, pubkey: TA_PUB, name: 'Dup FW', tapestryKey: SHARED_KEY_FW_FIRST, created_at: 1700000019 }, [['d', 'dup-fw-key-elem']]);
  addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.dupOrdKeyElem, kind: 39999, pubkey: TA_PUB, name: 'Dup Ord', tapestryKey: SHARED_KEY_FW_FIRST, created_at: 1700000019 }, [['d', 'dup-ord-key-elem']]);
} else if (spec.dupKeyMode === 'ord-before-record') {
  const dupOrd = { eid: eid('n'), labels: ['NostrEvent', 'ListItem', 'TapestryNode'], props: { tapestryKey: SHARED_KEY_REC_SECOND, uuid: U.dupOrdKeyElem, kind: 39999, pubkey: TA_PUB, name: 'Dup Ord Before Record', created_at: 1700000019 } };
  state.nodes.unshift(dupOrd);
} else if (spec.dupKeyMode === 'other-first') {
  // Another author's node and one under the owner's Assistant, with one tapestryKey.
  addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.dupOrdKeyElem, kind: 39999, pubkey: TA_PUB, name: 'Dup Ord', tapestryKey: nForeignOrdElem.key, created_at: 1700000019 }, [['d', 'dup-ord-key-elem']]);
}
const keyOf = (uuid) => state.nodes.find((n) => n.props.uuid === uuid).props.tapestryKey;

if (spec.listMode === 'unlisted') {
  const tagEids = new Set(state.rels.filter((r) => r.from === nRecord.eid && r.type === 'HAS_TAG').map((r) => r.to));
  state.rels = state.rels.filter((r) => r.from !== nRecord.eid && r.to !== nRecord.eid && !tagEids.has(r.from) && !tagEids.has(r.to));
  state.nodes = state.nodes.filter((n) => n.eid !== nRecord.eid && !tagEids.has(n.eid));
} else if (spec.listMode === 'corrupt-list') {
  const jRel = state.rels.find((r) => r.from === nRecord.eid && r.type === 'HAS_TAG' && state.nodes.find((t) => t.eid === r.to)?.props.type === 'json');
  if (jRel) state.nodes.find((t) => t.eid === jRel.to).props.value = '{not valid json';
}

// In-memory LMDB store seeded with initial entries.
const lmdb = new Map([
  [nRecord.key, { updatedAt: 1000, data: origRecordJson }],
  [nFwElem.key, { updatedAt: 1000, data: origFwElemJson }],
  [nOrdElem.key, { updatedAt: 1000, data: origOrdElemJson }],
]);
const writes = [];
const published = [];

// Signed relay events for sharing routes (self-declare, b-append, b-defer).
const signWith = (priv, tpl) => realNt.finalizeEvent({ created_at: 1700000002, content: '', ...tpl }, Uint8Array.from(Buffer.from(priv, 'hex')));
const relayEvents = [
  signWith(TA_PRIV, { kind: 39998, tags: [['d', 'word'], ['names', 'word', 'words']] }),
  // Newer event whose second d-tag matches 'word': exact first-d matching must ignore it.
  signWith(TA_PRIV, { kind: 39998, created_at: 1700000999, tags: [['d', 'first-d-header'], ['d', 'word'], ['names', 'FirstD', 'FirstDs']] }),
  // Event whose only match for 'second-d-only' is its second d-tag.
  signWith(TA_PRIV, { kind: 39998, tags: [['d', 'first-d-only'], ['d', 'second-d-only'], ['names', 'SecondD', 'SecondDs']] }),
  signWith(TA_PRIV, { kind: 39998, tags: [['d', 'note'], ['names', 'note', 'notes']] }),
  // Firmware and ordinary non-header kinds (element, schema, set).
  signWith(TA_PRIV, { kind: 39999, tags: [['d', 'fw-sample-elem'], ['name', 'Firmware Sample']] }),
  signWith(TA_PRIV, { kind: 39999, tags: [['d', 'word-schema'], ['name', 'JSON schema for words']] }),
  signWith(TA_PRIV, { kind: 39999, tags: [['d', 'word-superset'], ['name', 'superset for words']] }),
  signWith(TA_PRIV, { kind: 39999, tags: [['d', 'ord-sample-elem'], ['name', 'Ordinary Sample']] }),
  signWith(TA_PRIV, { kind: 39999, tags: [['d', 'note-schema'], ['name', 'JSON schema for notes']] }),
  signWith(TA_PRIV, { kind: 39999, tags: [['d', 'note-superset'], ['name', 'superset for notes']] }),
  signWith(TA_PRIV, { kind: 39999, tags: [['d', 'installed-firmware'], ['name', 'graph: installed firmware']] }),
  // Event whose first d-tag is 'installed-firmware' and second d-tag matches 'alias-to-record'.
  signWith(TA_PRIV, { kind: 39999, tags: [['d', 'installed-firmware'], ['d', 'alias-to-record'], ['name', 'Record Alias']] }),
];
function matchFilter(ev, filter) {
  if (filter.ids && !filter.ids.includes(ev.id)) return false;
  if (filter.kinds && !filter.kinds.includes(ev.kind)) return false;
  if (filter.authors && !filter.authors.includes(ev.pubkey)) return false;
  if (filter['#d']) {
    const ds = (ev.tags || []).filter((t) => t[0] === 'd').map((t) => t[1]);
    if (!filter['#d'].some((d) => ds.includes(d))) return false;
  }
  return true;
}

// Intercept strfry import and strfry scan without launching a subprocess.
const origExec = childProcess.exec;
const origSpawn = childProcess.spawn;
childProcess.exec = function (cmd, opts, cb) {
  const callback = typeof opts === 'function' ? opts : cb;
  const trimmed = String(cmd).trim();
  if (trimmed.startsWith('strfry import')) {
    const child = new EventEmitter();
    let buf = '';
    child.stdin = {
      on() {},
      write(chunk) { buf += String(chunk); },
      end() {
        for (const line of buf.split('\n').filter(Boolean)) {
          try {
            const ev = JSON.parse(line);
            published.push(ev);
            relayEvents.push(ev);
          } catch { published.push(line); }
        }
        if (callback) setImmediate(() => callback(null, '', ''));
      },
    };
    return child;
  }
  if (trimmed.startsWith('strfry scan')) {
    const m = trimmed.match(/^strfry scan '([\s\S]*)'$/);
    const filter = m ? JSON.parse(m[1].replace(/'\\''/g, "'")) : {};
    const matched = relayEvents.filter((ev) => matchFilter(ev, filter)).map((e) => JSON.stringify(e)).join('\n');
    if (callback) setImmediate(() => callback(null, matched ? matched + '\n' : '', ''));
    return new EventEmitter();
  }
  return origExec.call(this, cmd, opts, cb);
};
childProcess.spawn = function (cmd, args, opts) {
  if (cmd === 'strfry' && Array.isArray(args) && args[0] === 'scan') {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stdout.setEncoding = () => {};
    child.stderr = new EventEmitter();
    const filter = JSON.parse(args[1] || '{}');
    const matched = relayEvents.filter((ev) => matchFilter(ev, filter)).map((e) => JSON.stringify(e)).join('\n');
    setImmediate(() => {
      if (matched) child.stdout.emit('data', matched + '\n');
      child.emit('close', 0);
    });
    return child;
  }
  return origSpawn.call(this, cmd, args, opts);
};

// Stub neo4j-driver using cypherEngine plus minimal handling for queries cypherEngine does not support verbatim.
function runOnState(cypher, params = {}, isWrite = false) {
  if (isWrite) writes.push({ cypher: String(cypher).replace(/\s+/g, ' ').trim(), params });
  const q = String(cypher).replace(/\s+/g, ' ').trim();
  if (!isWrite && spec.listMode === 'load-fails' && params && (params.uuid === U.record || params.handle === '39998:' + TA_PUB + ':relationship-type' || params.handle === '39998:' + TA_PUB + ':graph-rule')) {
    throw new Error('Neo4j read failed while reading installed-firmware list (test)');
  }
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
  // handleSetSlug header lookup (honors LIMIT if query specifies one)
  if (/WHERE toLower\(t\.value\) = toLower\(\$name\)/.test(q)) {
    const want = String(params.name || '').toLowerCase();
    const limMatch = q.match(/\bLIMIT\s+(\d+)\b/i);
    const lim = limMatch ? Number(limMatch[1]) : Infinity;
    const found = [];
    for (const n of state.nodes) {
      if (!n.labels.includes('ListHeader')) continue;
      for (const r of state.rels) {
        if (r.from === n.eid && r.type === 'HAS_TAG') {
          const t = state.nodes.find((x) => x.eid === r.to && x.props.type === 'names');
          if (t && String(t.props.value || '').toLowerCase() === want) {
            found.push({ uuid: n.props.uuid, name: t.props.value });
            if (found.length >= lim) return found;
          }
        }
      }
    }
    return found;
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
  getAuthoringKeys: async () => ({ privkey: TA_PRIV, pubkey: TA_PUB }),
});

stubModule(require.resolve(path.join(ROOT, 'src/middleware/auth')), {
  isOwner: () => true,
  isOwnerSession: () => true,
  requireOwner: (req, res, next) => next(),
});

stubModule(require.resolve(path.join(ROOT, 'src/api/trustedList')), {
  requireAuth: () => '1'.repeat(64),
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
  const req = { method, path: reqPath, params, body, headers: { host: 'localhost:7778' }, session: { authenticated: true, pubkey: '1'.repeat(64) }, localTrusted: true };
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
  const { handleConceptSelfDeclare } = require(path.join(ROOT, 'src/api/concept/selfDeclare'));
  const { handleBAppend, handleBDefer } = require(path.join(ROOT, 'src/api/concept/bDisposition'));
  const myAssistantDisp = require(path.join(ROOT, 'src/api/list-headers/myAssistantDisposition'));
  await registerNormalizeRoutes(app);
  registerTapestryKeyRoutes(app);
  registerPropertyRoutes(app);
  app.post('/api/concept/:handle/self-declare', handleConceptSelfDeclare);
  app.post('/api/concept/:handle/b-append', handleBAppend);
  app.post('/api/concept/:handle/b-defer', handleBDefer);
  myAssistantDisp.register(app);

  // Resolve symbolic target identifiers into real fixture uuids/keys.
  const MAP = {
    fwElemUuid: U.fwElem,
    recordUuid: U.record,
    ordElemUuid: U.ordElem,
    fwElemKey: nFwElem.key,
    recordKey: nRecord.key,
    ordElemKey: nOrdElem.key,
    wordHeaderUuid: U.wordHeader,
    wordSupUuid: U.wordSup,
    noteHeaderUuid: U.noteHeader,
    noteSupUuid: U.noteSup,
    wordSchemaUuid: U.wordSchema,
    noteSchemaUuid: U.noteSchema,
    secondDOnlyHeaderUuid: '39998:' + TA_PUB + ':second-d-only',
    foreignFwElemUuid: U.foreignFwElem,
    foreignRecordUuid: U.foreignRecord,
    foreignOrdElemUuid: U.foreignOrdElem,
    foreignWordHeaderUuid: U.foreignWordHeader,
    foreignOrdHeaderUuid: U.foreignOrdHeader,
    foreignFwSchemaUuid: U.foreignFwSchema,
    foreignRecSchemaUuid: U.foreignRecSchema,
    foreignOrdSchemaUuid: U.foreignOrdSchema,
    dupKeyOrdFirst: SHARED_KEY_ORD_FIRST,
    dupKeyFwFirst: SHARED_KEY_FW_FIRST,
    dupKeyRecSecond: SHARED_KEY_REC_SECOND,
    existingBTarget: EXISTING_B_TARGET,
    shareTarget: SHARE_TARGET,
    secondDTagRecordAlias: '39999:' + TA_PUB + ':alias-to-record',
    fwDiffDTagUuid: U.fwDiffDTag,
    foreignOrdElemKey: nForeignOrdElem.key,
    otherNoDElemUuid: U.otherNoDElem,
    otherNoDElemKey: keyOf(U.otherNoDElem),
    otherNoDHeaderUuid: U.otherNoDHeader,
    otherNoDSchemaUuid: U.otherNoDSchema,
    noAuthorElemUuid: U.noAuthorElem,
    noAuthorElemKey: keyOf(U.noAuthorElem),
    noAuthorHeaderUuid: U.noAuthorHeader,
    noAuthorSchemaUuid: U.noAuthorSchema,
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

  // spec.olderSnapshot: the reader has just loaded an older list, which names one other concept; the graph then holds the
  // fixture's own list, and the reader's clock stands still, so the snapshot never grows old by itself.
  if (spec.olderSnapshot) {
    const reader = require(path.join(ROOT, 'src/lib/installedFirmware'));
    const ensure = reader.ensure;
    const now = Date.now();
    reader.ensure = (read, opts) => ensure(read, { ...opts, now });
    const list = state.nodes.find((n) => n.props.uuid === U.record);
    const tag = state.rels.filter((r) => r.from === list.eid && r.type === 'HAS_TAG').map((r) => state.nodes.find((n) => n.eid === r.to)).find((n) => n.props.type === 'json');
    const own = [list.props.installed, tag.props.value];
    list.props.installed = JSON.stringify({ version: '0.9.0' });
    tag.props.value = JSON.stringify({ ...origRecordJson, graph: { ...origRecordJson.graph, nodes: [{ slug: U.noteHeader }] } });
    await reader.ensure(async (cypher, params) => runOnState(cypher, params, false));
    if ([U.fwElem, U.wordHeader, U.wordSchema].some((address) => reader.isFirmwareNode(address))) throw new Error('the older list names none of the nodes the cases write to');
    [list.props.installed, tag.props.value] = own;
  }

  let resp;
  if (spec.route === '__dictionary_lock_direct__') {
    const { checkFirmwareLock } = require(path.join(ROOT, 'src/api/adoption/editConcept')).defaultDeps();
    const refusal = await checkFirmwareLock(subst(spec.direct.named), spec.direct.event, { pubkey: TA_PUB });
    resp = refusal || { status: 200, body: { success: true } };
  } else if (spec.route === '__sharing_lock_direct__') {
    const fl = require(path.join(ROOT, 'src/lib/routeFirmwareLock'));
    let statusCode = 200;
    let jsonBody = { success: true };
    const res = { status(c) { statusCode = c; return res; }, json(o) { jsonBody = o; return res; } };
    const namedAddr = subst(spec.direct.named);
    const ev = spec.direct.event ? { kind: spec.direct.event.kind, tags: spec.direct.event.tags } : null;
    await fl.refuseSharingWrite(res, namedAddr, ev, { pubkey: TA_PUB });
    resp = { status: statusCode, body: jsonBody };
  } else {
    resp = await dispatch(spec.method || 'POST', spec.route, { params, body });
  }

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
    publishedEvents: published,
    signings,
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
  assert(r.writes === 0 && r.published === 0 && r.signings === 0,
    `${label}: refused write must leave zero DB writes, zero published events, and zero signings; got writes=${r.writes} published=${r.published} signings=${r.signings}`);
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
  assert(r.writes === 0 && r.published === 0 && r.signings === 0,
    `${label}: refused write must leave zero DB writes, zero published events, and zero signings; got writes=${r.writes} published=${r.published} signings=${r.signings}`);
  assert(show(r.before) === show(r.after),
    `${label}: stored state must be identical before and after refusal`);
}

function assertAllowed(r, label) {
  assert(r.status === 200 && r.body && r.body.success === true,
    `${label}: expected 200 success; got ${r.status} ${show(r.body)}`);
}

/** set-b-tag's answer for an event the graph import wouldn't take, given before anything is signed or written. */
function assertInvalidEvent(r, reason, label) {
  assert(r.status === 400 && r.body && r.body.success === false && r.body.code === 'invalid-event',
    `${label}: expected 400 invalid-event; got ${r.status} ${show(r.body)}`);
  assert(reason.test(String(r.body.error || '')) && /Nothing changed\.$/.test(r.body.error),
    `${label}: the answer gives the reason and says nothing changed; got ${show(r.body.error)}`);
  assert(r.signings === 0 && r.published === 0 && r.writes === 0 && show(r.before) === show(r.after),
    `${label}: nothing signed, published or written; got signings=${r.signings} published=${r.published} writes=${r.writes}`);
}

function assertUnlistedRefused(r, label) {
  assert(r.status === 409 && r.body && r.body.success === false && r.body.code === 'firmware-unlisted',
    `${label}: expected 409 firmware-unlisted; got ${r.status} ${show(r.body)}`);
  assert(String(r.body.error || '').includes(UNLISTED_SUBSTR),
    `${label}: the refusal names the migration (${UNLISTED_SUBSTR}); got ${show(r.body.error)}`);
  assert(r.writes === 0 && r.published === 0 && r.signings === 0 && show(r.before) === show(r.after),
    `${label}: a refusal signs, publishes, and writes nothing; got writes=${r.writes} published=${r.published} signings=${r.signings}`);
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

test('RL7: ADR 0005 records the landing-address check, Dictionary edit/resync switch rule, and sharing exception with record lock', () => {
  const text = fs.readFileSync(ADR_0005, 'utf8');
  const allowedRoutes = [
    '/api/concept/:handle/self-declare',
    '/api/dictionaries/concepts/edit',
    '/api/dictionaries/concepts/resync',
    '/api/list-headers/my-assistant/:handle',
    '/api/neo4j/wipe',
    '/api/normalize/save-element-json',
    '/api/normalize/set-b-tag',
    '/api/normalize/set-json-tag',
    '/api/normalize/set-slug',
    '/api/property/generate-json-schema',
    '/api/tapestry-key/:key',
  ].sort();
  const foundRoutes = [...new Set(
    (text.match(/\/api\/[A-Za-z0-9:_-]+(?:\/[A-Za-z0-9:_-]+)*/g) || [])
      .map((r) => r.replace(/\/+$/, '')),
  )].sort();
  assert(
    show(foundRoutes) === show(allowedRoutes),
    `ADR 0005 route paths must equal ${show(allowedRoutes)}; got ${show(foundRoutes)}`,
  );
  assert(/landing address/i.test(text), 'ADR 0005 must state that these routes check the landing address as well as the named node');
  assert(/dictionaries\/concepts\/edit[\s\S]*firmware safety switch|follow(?:s|ing)? the(?: owner's)? firmware safety switch/i.test(text),
    'ADR 0005 must state that Dictionary edit and resync follow the firmware safety switch');
  assert(/self-declare[\s\S]*b-append[\s\S]*b-defer/i.test(text) && /exception/i.test(text) && /pointer/i.test(text),
    'ADR 0005 must state that sharing routes are an exception because they only add or change a pointer, while refusing the installed-firmware record in both safety states');
});

test('RL8: landing-address lock refuses writes to another author\'s node that would land on a firmware node or the record, while leaving ordinary other-author writes unchanged', () => {
  const payload = { word: { slug: 'edited', name: 'Edited', wordTypes: ['word'] } };
  const target = '39999:' + 'aa'.repeat(32) + ':some-target';

  // 1. save-element-json
  assertFirmwareRefused(runCase({ route: '/api/normalize/save-element-json', safetyOn: true, body: { uuid: 'foreignFwElemUuid', json: payload }, watchUuid: 'fwElemUuid' }), 'save-element-json foreign->fw safety=on');
  assertAllowed(runCase({ route: '/api/normalize/save-element-json', safetyOn: false, body: { uuid: 'foreignFwElemUuid', json: payload }, watchUuid: 'fwElemUuid' }), 'save-element-json foreign->fw safety=off');
  assertRecordRefused(runCase({ route: '/api/normalize/save-element-json', safetyOn: true, body: { uuid: 'foreignRecordUuid', json: payload }, watchUuid: 'recordUuid' }), true, 'save-element-json foreign->record safety=on');
  assertRecordRefused(runCase({ route: '/api/normalize/save-element-json', safetyOn: false, body: { uuid: 'foreignRecordUuid', json: payload }, watchUuid: 'recordUuid' }), false, 'save-element-json foreign->record safety=off');
  assertAllowed(runCase({ route: '/api/normalize/save-element-json', safetyOn: true, body: { uuid: 'foreignOrdElemUuid', json: payload } }), 'save-element-json foreign->ordinary safety=on');

  // 2. set-json-tag
  assertFirmwareRefused(runCase({ route: '/api/normalize/set-json-tag', safetyOn: true, body: { uuid: 'foreignFwElemUuid', json: payload }, watchUuid: 'fwElemUuid' }), 'set-json-tag foreign->fw safety=on');
  assertAllowed(runCase({ route: '/api/normalize/set-json-tag', safetyOn: false, body: { uuid: 'foreignFwElemUuid', json: payload }, watchUuid: 'fwElemUuid' }), 'set-json-tag foreign->fw safety=off');
  assertRecordRefused(runCase({ route: '/api/normalize/set-json-tag', safetyOn: true, body: { uuid: 'foreignRecordUuid', json: payload }, watchUuid: 'recordUuid' }), true, 'set-json-tag foreign->record safety=on');
  assertRecordRefused(runCase({ route: '/api/normalize/set-json-tag', safetyOn: false, body: { uuid: 'foreignRecordUuid', json: payload }, watchUuid: 'recordUuid' }), false, 'set-json-tag foreign->record safety=off');
  assertAllowed(runCase({ route: '/api/normalize/set-json-tag', safetyOn: true, body: { uuid: 'foreignOrdElemUuid', json: payload } }), 'set-json-tag foreign->ordinary safety=on');

  // 3. set-b-tag
  assertFirmwareRefused(runCase({ route: '/api/normalize/set-b-tag', safetyOn: true, body: { uuid: 'foreignFwElemUuid', target }, watchUuid: 'fwElemUuid' }), 'set-b-tag foreign->fw safety=on');
  assertAllowed(runCase({ route: '/api/normalize/set-b-tag', safetyOn: false, body: { uuid: 'foreignFwElemUuid', target }, watchUuid: 'fwElemUuid' }), 'set-b-tag foreign->fw safety=off');
  assertRecordRefused(runCase({ route: '/api/normalize/set-b-tag', safetyOn: true, body: { uuid: 'foreignRecordUuid', target }, watchUuid: 'recordUuid' }), true, 'set-b-tag foreign->record safety=on');
  assertRecordRefused(runCase({ route: '/api/normalize/set-b-tag', safetyOn: false, body: { uuid: 'foreignRecordUuid', target }, watchUuid: 'recordUuid' }), false, 'set-b-tag foreign->record safety=off');
  assertAllowed(runCase({ route: '/api/normalize/set-b-tag', safetyOn: true, body: { uuid: 'foreignOrdElemUuid', target } }), 'set-b-tag foreign->ordinary safety=on');

  // 4. set-slug (signs kind 39998; foreign header with d='word' lands on firmware wordHeader)
  assertFirmwareRefused(runCase({ route: '/api/normalize/set-slug', safetyOn: true, body: { concept: 'foreign-word', slug: 'foreign-word-v2' }, watchUuid: 'wordHeaderUuid' }), 'set-slug foreign->fw safety=on');
  assertAllowed(runCase({ route: '/api/normalize/set-slug', safetyOn: false, body: { concept: 'foreign-word', slug: 'foreign-word-v2' }, watchUuid: 'wordHeaderUuid' }), 'set-slug foreign->fw safety=off');
  assertAllowed(runCase({ route: '/api/normalize/set-slug', safetyOn: true, body: { concept: 'foreign-ordinary', slug: 'foreign-ord-v2' } }), 'set-slug foreign->ordinary safety=on');

  // 5. generate-json-schema (foreign JSONSchema landing on wordSchema or installed-firmware record)
  assertFirmwareRefused(runCase({ route: '/api/property/generate-json-schema', safetyOn: true, body: { concept: 'foreign-fw-schema' }, watchUuid: 'wordSchemaUuid' }), 'generate-json-schema foreign->fw safety=on');
  assertAllowed(runCase({ route: '/api/property/generate-json-schema', safetyOn: false, body: { concept: 'foreign-fw-schema' }, watchUuid: 'wordSchemaUuid' }), 'generate-json-schema foreign->fw safety=off');
  assertRecordRefused(runCase({ route: '/api/property/generate-json-schema', safetyOn: true, body: { concept: 'foreign-rec-schema' }, watchUuid: 'recordUuid' }), true, 'generate-json-schema foreign->record safety=on');
  assertRecordRefused(runCase({ route: '/api/property/generate-json-schema', safetyOn: false, body: { concept: 'foreign-rec-schema' }, watchUuid: 'recordUuid' }), false, 'generate-json-schema foreign->record safety=off');
  assertAllowed(runCase({ route: '/api/property/generate-json-schema', safetyOn: true, body: { concept: 'foreign-ord-schema' } }), 'generate-json-schema foreign->ordinary safety=on');

  // The named node is checked as well as the landing address: a firmware node whose event has an ordinary d-tag is refused.
  assertFirmwareRefused(runCase({ route: '/api/normalize/save-element-json', safetyOn: true, body: { uuid: 'fwDiffDTagUuid', json: payload }, watchUuid: 'fwDiffDTagUuid' }), 'save-element-json named fw with ordinary d-tag safety=on');

  // Kind-39998 headers: save-element-json, set-json-tag, and set-b-tag must preserve kind 39998 when computing landing address.
  for (const [label, route, extra] of [
    ['save-element-json', '/api/normalize/save-element-json', { json: payload }],
    ['set-json-tag', '/api/normalize/set-json-tag', { json: payload }],
    ['set-b-tag', '/api/normalize/set-b-tag', { target }],
  ]) {
    assertFirmwareRefused(
      runCase({ route, safetyOn: true, body: { uuid: 'foreignWordHeaderUuid', ...extra }, watchUuid: 'wordHeaderUuid' }),
      `${label} foreign kind-39998->fw safety=on`,
    );
    assertAllowed(
      runCase({ route, safetyOn: false, body: { uuid: 'foreignWordHeaderUuid', ...extra }, watchUuid: 'wordHeaderUuid' }),
      `${label} foreign kind-39998->fw safety=off`,
    );
    assertAllowed(
      runCase({ route, safetyOn: true, body: { uuid: 'foreignOrdHeaderUuid', ...extra } }),
      `${label} foreign kind-39998->ordinary safety=on`,
    );
  }
});

test('RL9: with firmware and no installed list, all six routes refuse a node under the owner\'s Assistant with firmware-unlisted naming the migration (safety on and off), and ElementDetail.jsx displays data.error', () => {
  const payload = { word: { slug: 'edited', name: 'Edited', wordTypes: ['word'] } };
  const target = '39999:' + 'bb'.repeat(32) + ':t';
  const cases = [
    { label: 'save-element-json', route: '/api/normalize/save-element-json', body: { uuid: 'ordElemUuid', json: payload }, watchUuid: 'ordElemUuid' },
    { label: 'set-json-tag', route: '/api/normalize/set-json-tag', body: { uuid: 'ordElemUuid', json: payload }, watchUuid: 'ordElemUuid' },
    { label: 'tapestry-key', route: '/api/tapestry-key/:key', params: { key: 'ordElemKey' }, body: { data: payload }, watchKey: 'ordElemKey' },
    { label: 'set-b-tag', route: '/api/normalize/set-b-tag', body: { uuid: 'ordElemUuid', target }, watchUuid: 'ordElemUuid' },
    { label: 'set-slug', route: '/api/normalize/set-slug', body: { concept: 'note', slug: 'note-unlisted' }, watchUuid: 'noteHeaderUuid' },
    { label: 'generate-json-schema', route: '/api/property/generate-json-schema', body: { concept: 'note' }, watchUuid: 'noteSchemaUuid' },
  ];
  for (const safetyOn of [true, false]) {
    for (const c of cases) {
      const r = runCase({ ...c, safetyOn, listMode: 'unlisted' });
      assert(r.status === 409 && r.body && r.body.success === false && r.body.code === 'firmware-unlisted',
        `RL9 ${c.label} safety=${safetyOn}: expected 409 firmware-unlisted; got ${r.status} ${show(r.body)}`);
      assert(String(r.body.error || '').includes(UNLISTED_SUBSTR),
        `RL9 ${c.label} safety=${safetyOn}: error must name the migration (${UNLISTED_SUBSTR}); got ${show(r.body.error)}`);
      assert(!/one of firmware's own nodes/i.test(String(r.body.error || '')),
        `RL9 ${c.label} safety=${safetyOn}: the reason given is the missing list, not that the node is one of firmware's own; got ${show(r.body.error)}`);
      assert(r.writes === 0 && r.published === 0 && r.signings === 0 && show(r.before) === show(r.after),
        `RL9 ${c.label} safety=${safetyOn}: must sign, publish, and write nothing on refusal`);
    }
  }
  const elemSrc = fs.readFileSync(ELEMENT_DETAIL_JSX, 'utf8');
  assert(/\/api\/normalize\/save-element-json/.test(elemSrc) && /data\.error/.test(elemSrc) && /setSaveError\(err\.message\)/.test(elemSrc),
    'ElementDetail.jsx must surface data.error from save-element-json to the user');
});

test('RL10: multi-match lookups check every tapestryKey match and refuse ambiguous set-slug names', () => {
  const payload = { word: { slug: 'edited', name: 'Edited', wordTypes: ['word'] } };
  // Ordinary first, firmware second -> refused!
  assertFirmwareRefused(runCase({
    route: '/api/tapestry-key/:key',
    safetyOn: true,
    dupKeyMode: 'ord-first',
    params: { key: 'dupKeyOrdFirst' },
    body: { data: payload },
    watchKey: 'dupKeyOrdFirst',
  }), 'tapestry-key dup (ordinary first, firmware second)');
  // Firmware first, ordinary second -> refused!
  assertFirmwareRefused(runCase({
    route: '/api/tapestry-key/:key',
    safetyOn: true,
    dupKeyMode: 'fw-first',
    params: { key: 'dupKeyFwFirst' },
    body: { data: payload },
    watchKey: 'dupKeyFwFirst',
  }), 'tapestry-key dup (firmware first, ordinary second)');
  // Ordinary first, installed-firmware record second -> refused with safety ON and OFF!
  for (const safetyOn of [true, false]) {
    assertRecordRefused(runCase({
      route: '/api/tapestry-key/:key',
      safetyOn,
      dupKeyMode: 'ord-before-record',
      params: { key: 'dupKeyRecSecond' },
      body: { data: payload },
      watchKey: 'dupKeyRecSecond',
    }), safetyOn, `tapestry-key dup (ordinary first, record second, safety=${safetyOn})`);
  }
  // set-slug with two ListHeaders sharing one name -> refused 409 ambiguous-ref!
  const ambig = runCase({
    route: '/api/normalize/set-slug',
    safetyOn: true,
    body: { concept: 'dup-concept', slug: 'dup-slug-new' },
  });
  assert(ambig.status === 409 && ambig.body && ambig.body.success === false && ambig.body.code === 'ambiguous-ref',
    `set-slug ambiguous headers: expected 409 ambiguous-ref; got ${ambig.status} ${show(ambig.body)}`);
  assert(ambig.writes === 0 && ambig.published === 0, 'set-slug ambiguous headers must write nothing');
});

test('RL11: set-b-tag remove, unreadable installed list across all six routes, and firmware schema on non-firmware header are all caught', () => {
  // set-b-tag remove: true on firmware node and record
  assertFirmwareRefused(runCase({
    route: '/api/normalize/set-b-tag',
    safetyOn: true,
    body: { uuid: 'fwElemUuid', target: 'existingBTarget', remove: true },
    watchUuid: 'fwElemUuid',
  }), 'set-b-tag remove firmware safety=on');
  assertAllowed(runCase({
    route: '/api/normalize/set-b-tag',
    safetyOn: false,
    body: { uuid: 'fwElemUuid', target: 'existingBTarget', remove: true },
    watchUuid: 'fwElemUuid',
  }), 'set-b-tag remove firmware safety=off');
  for (const safetyOn of [true, false]) {
    assertRecordRefused(runCase({
      route: '/api/normalize/set-b-tag',
      safetyOn,
      body: { uuid: 'recordUuid', target: 'existingBTarget', remove: true },
      watchUuid: 'recordUuid',
    }), safetyOn, `set-b-tag remove record safety=${safetyOn}`);
  }

  // Unreadable installed-firmware list (both corrupt JSON and failed load) refuses all six routes
  const payload = { word: { slug: 'edited', name: 'Edited', wordTypes: ['word'] } };
  const target = '39999:' + 'cc'.repeat(32) + ':t';
  const six = [
    { label: 'save-element-json', route: '/api/normalize/save-element-json', body: { uuid: 'ordElemUuid', json: payload }, watchUuid: 'ordElemUuid' },
    { label: 'set-json-tag', route: '/api/normalize/set-json-tag', body: { uuid: 'ordElemUuid', json: payload }, watchUuid: 'ordElemUuid' },
    { label: 'tapestry-key', route: '/api/tapestry-key/:key', params: { key: 'ordElemKey' }, body: { data: payload }, watchKey: 'ordElemKey' },
    { label: 'set-b-tag', route: '/api/normalize/set-b-tag', body: { uuid: 'ordElemUuid', target }, watchUuid: 'ordElemUuid' },
    { label: 'set-slug', route: '/api/normalize/set-slug', body: { concept: 'note', slug: 'note-unreadable' }, watchUuid: 'noteHeaderUuid' },
    { label: 'generate-json-schema', route: '/api/property/generate-json-schema', body: { concept: 'note' }, watchUuid: 'noteSchemaUuid' },
  ];
  for (const listMode of ['corrupt-list', 'load-fails']) {
    for (const c of six) {
      const r = runCase({ ...c, safetyOn: true, listMode });
      assert(r.status === 409 && r.body && r.body.success === false,
        `unreadable list (${listMode}) ${c.label}: expected 409 refusal; got ${r.status} ${show(r.body)}`);
      assert(r.writes === 0 && r.published === 0 && show(r.before) === show(r.after),
        `unreadable list (${listMode}) ${c.label}: must write nothing when installed list cannot be read`);
    }
  }

  // generate-json-schema on non-firmware header whose schema node is firmware's
  assertFirmwareRefused(runCase({
    route: '/api/property/generate-json-schema',
    safetyOn: true,
    body: { concept: 'mixed-schema-concept' },
    watchUuid: 'wordSchemaUuid',
  }), 'generate-json-schema non-firmware header with firmware schema safety=on');
  assertAllowed(runCase({
    route: '/api/property/generate-json-schema',
    safetyOn: false,
    body: { concept: 'mixed-schema-concept' },
    watchUuid: 'wordSchemaUuid',
  }), 'generate-json-schema non-firmware header with firmware schema safety=off');
});

test('RL12: sharing routes allow concept headers only (exact first d tag), lock non-header firmware nodes by switch, and always refuse the installed-firmware record', () => {
  const conceptSharing = [
    { label: 'concept self-declare', route: '/api/concept/:handle/self-declare', body: {} },
    { label: 'concept b-append', route: '/api/concept/:handle/b-append', body: { target: 'shareTarget' } },
    { label: 'concept b-defer', route: '/api/concept/:handle/b-defer', body: {} },
  ];
  const myAssistantSharing = [
    { label: 'my-assistant self-declare', route: '/api/list-headers/my-assistant/:handle/self-declare', body: {} },
    { label: 'my-assistant b-append', route: '/api/list-headers/my-assistant/:handle/b-append', body: { target: 'shareTarget' } },
    { label: 'my-assistant b-defer', route: '/api/list-headers/my-assistant/:handle/b-defer', body: {} },
  ];

  // All 3 /api/concept/:handle/* routes work on a core firmware header even with firmware safety ON,
  // and match exact first d tag (not the newer event whose second d tag is 'word').
  for (const s of conceptSharing) {
    const r = runCase({ route: s.route, safetyOn: true, params: { handle: 'wordHeaderUuid' }, body: s.body });
    assertAllowed(r, `${s.label} core header safety=on`);
    assert(r.published === 1 && r.signings === 1, `${s.label} core header safety=on should sign and publish updated header; got published=${r.published} signings=${r.signings}`);
    const ev = r.publishedEvents[0];
    const firstDTag = (ev.tags || []).find((t) => t[0] === 'd');
    const namesTag = (ev.tags || []).find((t) => t[0] === 'names');
    assert(firstDTag && firstDTag[1] === 'word' && namesTag && namesTag[1] === 'word',
      `${s.label} must only modify the exact first-d header (never the event whose second d tag matches); got ${show(ev.tags)}`);
  }

  // All 3 /api/list-headers/my-assistant/:handle/* routes work on a clean header with safety ON,
  // and answer 409 with zero signings/writes when the newest match has the handle's d tag second.
  for (const s of myAssistantSharing) {
    const clean = runCase({ route: s.route, safetyOn: true, params: { handle: 'noteHeaderUuid' }, body: s.body });
    assertAllowed(clean, `${s.label} clean header safety=on`);
    assert(clean.published === 1 && clean.signings === 1, `${s.label} clean header safety=on publishes`);
    const secondD = runCase({ route: s.route, safetyOn: true, params: { handle: 'wordHeaderUuid' }, body: s.body });
    assert(secondD.status === 409 && secondD.signings === 0 && secondD.published === 0 && secondD.writes === 0,
      `${s.label} second-d match answers 409 without signing; got ${secondD.status} ${show(secondD.body)}`);
  }

  // On /api/concept/:handle/*: second-d-tag-only handles (header and record alias) are not found, with zero signings/writes.
  for (const s of conceptSharing) {
    for (const [handleKey, label] of [['secondDOnlyHeaderUuid', 'second-d header'], ['secondDTagRecordAlias', 'second-d record alias']]) {
      for (const safetyOn of [true, false]) {
        const r = runCase({ route: s.route, safetyOn, params: { handle: handleKey }, body: s.body, watchUuid: 'recordUuid' });
        assert(r.status === 404 && r.signings === 0 && r.published === 0 && r.writes === 0 && show(r.before) === show(r.after),
          `${s.label} ${label} safety=${safetyOn}: expected 404 with nothing signed/written; got ${r.status} ${show(r.body)}`);
      }
    }
  }

  // On /api/concept/:handle/*: non-header firmware nodes (element, schema, set) follow the firmware safety switch.
  for (const s of conceptSharing) {
    for (const [handleKey, label] of [['fwElemUuid', 'fw element'], ['wordSchemaUuid', 'fw schema'], ['wordSupUuid', 'fw set']]) {
      assertFirmwareRefused(
        runCase({ route: s.route, safetyOn: true, params: { handle: handleKey }, body: s.body, watchUuid: handleKey }),
        `${s.label} ${label} safety=on`,
      );
      const off = runCase({ route: s.route, safetyOn: false, params: { handle: handleKey }, body: s.body, watchUuid: handleKey });
      assertAllowed(off, `${s.label} ${label} safety=off`);
      assert(off.published === 1 && off.signings === 1, `${s.label} ${label} safety=off publishes`);
    }
    // Ordinary header, element, schema, and set work with safety ON and OFF.
    for (const [handleKey, label] of [['noteHeaderUuid', 'ordinary header'], ['ordElemUuid', 'ordinary element'], ['noteSchemaUuid', 'ordinary schema'], ['noteSupUuid', 'ordinary set']]) {
      for (const safetyOn of [true, false]) {
        const r = runCase({ route: s.route, safetyOn, params: { handle: handleKey }, body: s.body, watchUuid: handleKey });
        assertAllowed(r, `${s.label} ${label} safety=${safetyOn}`);
        assert(r.published === 1 && r.signings === 1, `${s.label} ${label} safety=${safetyOn} publishes`);
      }
    }
    // Installed-firmware record stays refused in both safety states, nothing signed/published/written.
    for (const safetyOn of [true, false]) {
      assertRecordRefused(runCase({
        route: s.route,
        safetyOn,
        params: { handle: 'recordUuid' },
        body: s.body,
        watchUuid: 'recordUuid',
      }), safetyOn, `${s.label} record direct safety=${safetyOn}`);
    }
  }

  // Direct check that refuseSharingWrite checks BOTH the named address and the event's landing address.
  assertRecordRefused(runCase({
    route: '__sharing_lock_direct__', safetyOn: true,
    direct: { named: 'recordUuid', event: { kind: 39999, tags: [['d', 'unrelated-d']] } },
  }), true, 'refuseSharingWrite named=record landing=ordinary safety=on');
  assertRecordRefused(runCase({
    route: '__sharing_lock_direct__', safetyOn: false,
    direct: { named: 'recordUuid', event: { kind: 39999, tags: [['d', 'unrelated-d']] } },
  }), false, 'refuseSharingWrite named=record landing=ordinary safety=off');
  assertRecordRefused(runCase({
    route: '__sharing_lock_direct__', safetyOn: false,
    direct: { named: 'ordElemUuid', event: { kind: 39999, tags: [['d', 'installed-firmware']] } },
  }), false, 'refuseSharingWrite named=ordinary landing=record safety=off');
  assertFirmwareRefused(runCase({
    route: '__sharing_lock_direct__', safetyOn: true,
    direct: { named: 'fwElemUuid', event: { kind: 39999, tags: [['d', 'unrelated-d']] } },
  }), 'refuseSharingWrite named=fwElem landing=ordinary safety=on');

  // The three /api/list-headers/my-assistant/:handle/* routes refuse every node that isn't a header, firmware's or
  // ordinary, with safety on or off and nothing written.
  for (const s of myAssistantSharing) {
    for (const handleKey of ['recordUuid', 'fwElemUuid', 'wordSchemaUuid', 'wordSupUuid', 'ordElemUuid', 'noteSchemaUuid', 'noteSupUuid']) {
      for (const safetyOn of [true, false]) {
        const r = runCase({ route: s.route, safetyOn, params: { handle: handleKey }, body: s.body, watchUuid: handleKey });
        assert(r.status === 400 && r.body && r.body.success === false && r.writes === 0 && r.published === 0 && r.signings === 0
          && show(r.before) === show(r.after),
          `${s.label} ${handleKey} safety=${safetyOn}: expected 400 with nothing signed/written; got ${r.status} ${show(r.body)}`);
      }
    }
  }
});

test('RL13: with firmware and no installed list, the six routes take another author\'s node when the write lands on that node (set-b-tag asks for a d tag), and refuse one that lands under the owner\'s Assistant or whose address names no author (safety on and off)', () => {
  const json = { word: { slug: 'edited', name: 'Edited', wordTypes: ['word'] } };
  const target = '39999:' + 'bb'.repeat(32) + ':t';
  const element = (label, route, extra) => ({
    label,
    route,
    onNode: { body: { uuid: 'otherNoDElemUuid', ...extra }, watchUuid: 'otherNoDElemUuid' },
    underAssistant: { body: { uuid: 'foreignOrdElemUuid', ...extra }, watchUuid: 'foreignOrdElemUuid' },
    noAuthor: { body: { uuid: 'noAuthorElemUuid', ...extra }, watchUuid: 'noAuthorElemUuid' },
  });
  const six = [
    element('save-element-json', '/api/normalize/save-element-json', { json }),
    element('set-json-tag', '/api/normalize/set-json-tag', { json }),
    { ...element('set-b-tag', '/api/normalize/set-b-tag', { target }), needsD: true },
    {
      label: 'tapestry-key',
      route: '/api/tapestry-key/:key',
      signs: false,
      onNode: { params: { key: 'otherNoDElemKey' }, body: { data: json }, watchKey: 'otherNoDElemKey' },
      // This route writes every node that holds the key: here another author's and one of the owner's Assistant.
      underAssistant: { dupKeyMode: 'other-first', params: { key: 'foreignOrdElemKey' }, body: { data: json }, watchKey: 'foreignOrdElemKey' },
      noAuthor: { params: { key: 'noAuthorElemKey' }, body: { data: json }, watchKey: 'noAuthorElemKey' },
    },
    {
      label: 'set-slug',
      route: '/api/normalize/set-slug',
      onNode: { body: { concept: 'other-no-d', slug: 'other-v2' }, watchUuid: 'otherNoDHeaderUuid' },
      underAssistant: { body: { concept: 'foreign-ordinary', slug: 'foreign-ord-v2' }, watchUuid: 'foreignOrdHeaderUuid' },
      noAuthor: { body: { concept: 'no-author', slug: 'no-author-v2' }, watchUuid: 'noAuthorHeaderUuid' },
    },
    {
      label: 'generate-json-schema',
      route: '/api/property/generate-json-schema',
      onNode: { body: { concept: 'other-schema-no-d' }, watchUuid: 'otherNoDSchemaUuid' },
      underAssistant: { body: { concept: 'foreign-ord-schema' }, watchUuid: 'foreignOrdSchemaUuid' },
      noAuthor: { body: { concept: 'no-author-schema' }, watchUuid: 'noAuthorSchemaUuid' },
    },
  ];
  for (const safetyOn of [true, false]) {
    for (const c of six) {
      const at = (sample) => runCase({ route: c.route, safetyOn, listMode: 'unlisted', ...c[sample] });
      const own = at('onNode');
      if (c.needsD) {
        assertInvalidEvent(own, /requires a d tag/, `${c.label} other author's node with no d tag, safety=${safetyOn}`);
      } else {
        assertAllowed(own, `${c.label} other author's node, landing on it, safety=${safetyOn}`);
        const signed = c.signs === false ? 0 : 1;
        assert(own.signings === signed && own.published === signed && own.writes > 0 && show(own.before) !== show(own.after),
          `${c.label} other author's node, landing on it, safety=${safetyOn}: expected the write; got writes=${own.writes} published=${own.published} signings=${own.signings}`);
      }
      assertUnlistedRefused(at('underAssistant'), `${c.label} landing under the owner's Assistant, safety=${safetyOn}`);
      assertUnlistedRefused(at('noAuthor'), `${c.label} address that names no author, safety=${safetyOn}`);
    }
  }
});

test('RL14: with firmware and no installed list, the sharing routes take a concept header and refuse every other node (safety on and off)', () => {
  const actions = [['self-declare', {}], ['b-append', { target: 'shareTarget' }], ['b-defer', {}]];
  for (const safetyOn of [true, false]) {
    for (const [action, body] of actions) {
      const send = (prefix, handle) => runCase({
        route: `${prefix}/:handle/${action}`, safetyOn, listMode: 'unlisted', params: { handle }, body, watchUuid: handle,
      });
      for (const prefix of ['/api/concept', '/api/list-headers/my-assistant']) {
        const header = send(prefix, 'noteHeaderUuid');
        assertAllowed(header, `${prefix} ${action} header safety=${safetyOn}`);
        assert(header.published === 1 && header.signings === 1, `${prefix} ${action} header safety=${safetyOn} publishes`);
      }
      for (const handle of ['ordElemUuid', 'noteSchemaUuid', 'noteSupUuid']) {
        assertUnlistedRefused(send('/api/concept', handle), `concept ${action} ${handle} safety=${safetyOn}`);
        const mine = send('/api/list-headers/my-assistant', handle);
        assert(mine.status === 400 && mine.writes === 0 && mine.published === 0 && mine.signings === 0,
          `my-assistant ${action} ${handle} safety=${safetyOn}: expected 400 with nothing signed/written; got ${mine.status} ${show(mine.body)}`);
      }
      assertRecordRefused(send('/api/concept', 'recordUuid'), safetyOn, `concept ${action} record address safety=${safetyOn}`);
    }
  }
});

test('RL15: set-b-tag refuses a node with no d tag, and a target or marker that isn\'t text, before it signs, publishes or writes anything (safety on and off)', () => {
  const target = '39999:' + 'bb'.repeat(32) + ':t';
  const send = (safetyOn, uuid, body) => runCase({ route: '/api/normalize/set-b-tag', safetyOn, body: { uuid, ...body }, watchUuid: uuid });
  for (const safetyOn of [true, false]) {
    for (const [label, uuid, body, reason] of [
      ["another author's node with no d tag", 'otherNoDElemUuid', { target }, /requires a d tag/],
      ["another author's header with no d tag", 'otherNoDHeaderUuid', { target }, /requires a d tag/],
      ['a node with no d tag, removing a b tag', 'otherNoDElemUuid', { target, remove: true }, /requires a d tag/],
      ['a number as target', 'ordElemUuid', { target: 5 }, /must be a string/],
      ['true as target', 'ordElemUuid', { target: true }, /must be a string/],
      ['a list as target', 'ordElemUuid', { target: [target] }, /must be a string/],
      ['a number as marker', 'ordElemUuid', { target, marker: 5 }, /must be a string/],
    ]) assertInvalidEvent(send(safetyOn, uuid, body), reason, `set-b-tag ${label}, safety=${safetyOn}`);
    const ordinary = send(safetyOn, 'ordElemUuid', { target, marker: 'pointer', note: 'a note' });
    assertAllowed(ordinary, `set-b-tag ordinary node, safety=${safetyOn}`);
    assert(ordinary.signings === 1 && ordinary.published === 1 && ordinary.writes > 0, `set-b-tag ordinary node, safety=${safetyOn}: signed, published and written`);
  }
});

test('RL16: concept b-append refuses the installed-firmware record as its target, from an ordinary and a firmware header, before it signs or publishes (safety on and off)', () => {
  const send = (safetyOn, handle, target) => runCase({ route: '/api/concept/:handle/b-append', safetyOn, params: { handle }, body: { target }, watchUuid: handle });
  for (const safetyOn of [true, false]) {
    for (const handle of ['noteHeaderUuid', 'wordHeaderUuid']) {
      assertRecordRefused(send(safetyOn, handle, 'recordUuid'), safetyOn, `b-append from ${handle} to the record, safety=${safetyOn}`);
      assertAllowed(send(safetyOn, handle, 'shareTarget'), `b-append from ${handle} to a shared concept, safety=${safetyOn}`);
    }
  }
});

// ── the first write after an install command run in a process of its own ──

let INSTALL_WORLD = null;
const WORLD_TEMPS = [];
/** One instance, made once: { world, full, older, element, reference } (test/helpers/installWorld.js). */
function installWorld() {
  if (!INSTALL_WORLD) {
    INSTALL_WORLD = (async () => {
      const { makeInstallWorld, twoFirmwares } = require('./helpers/installWorld');
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'api-fw-lock-world-'));
      WORLD_TEMPS.push(dir);
      const world = await makeInstallWorld(dir, { owner: '1'.repeat(64) });
      return { world, ...(await twoFirmwares(world, { temps: WORLD_TEMPS })) };
    })();
  }
  return INSTALL_WORLD;
}

/** Over the world's graph as it stands, with the routes' server running: body({ server, put, key }), put() one write. */
async function withRoutes(w, address, body) {
  const server = await require('./helpers/routeWritesServer').startRouteWrites(w.world);
  try {
    const key = w.world.node(address).props.tapestryKey;
    let n = 0;
    const put = () => { n += 1; return server.post(`/api/tapestry-key/${key}`, { data: { n } }); };
    await body({ server, put, key });
  } finally {
    server.close();
  }
}

/** The write goes through while no list names the node; after the command it is refused, and nothing is stored. */
async function lockedAfter({ server, put, key }, command, name) {
  const first = await put();
  assert(first.status === 200 && first.body && first.body.success === true, `before ${name} the node takes the write; got ${first.status} ${show(first.body)}`);
  await command();
  const before = show((await server.stored())[key]);
  const after = await put();
  assert(after.status === 409 && after.body && after.body.code === 'firmware-node', `right after ${name}, a write to a node the new list names answers 409 firmware-node; got ${after.status} ${show(after.body)}`);
  assert(show((await server.stored())[key]) === before, `right after ${name}, the refused write leaves the stored document as it was`);
}

test('RL40: a write through a route right after lifecycle seed-firmware, run in a process of its own, to a node only the new list names, is refused', async () => {
  const w = await installWorld();
  w.world.putGraph(w.older);
  await withRoutes(w, w.element, (ctx) => lockedAfter(ctx, () => w.world.command(['lifecycle', 'seed-firmware']), 'lifecycle seed-firmware'));
});

test('RL41: a write through a route right after lifecycle restore, run in a process of its own, to a node only the restored list names, is refused', async () => {
  const w = await installWorld();
  w.world.putGraph(w.full);
  const { backup } = await w.world.command(['lifecycle', 'backup']);
  w.world.putGraph(w.older);
  await withRoutes(w, w.element, (ctx) => lockedAfter(ctx, () => w.world.command(['lifecycle', 'restore', '--backup', backup.id]), 'lifecycle restore'));
});

test('RL42: a write through a route right after lifecycle migrate, run in a process of its own, to another author\'s node that the list it wrote names, is refused', async () => {
  const w = await installWorld();
  w.world.putGraph(w.world.withoutList(w.full));
  await withRoutes(w, w.reference, (ctx) => lockedAfter(ctx, () => w.world.command(['lifecycle', 'migrate', '--migration', 'installed-firmware-list']), 'lifecycle migrate'));
});

test('RL43: a write through a route under /api/normalize right after lifecycle seed-firmware, to a node only the new list names, is refused', async () => {
  const w = await installWorld();
  w.world.putGraph(w.older);
  await withRoutes(w, w.element, async ({ server, put }) => {
    const first = await put();
    assert(first.status === 200, `the older list is loaded, and the node takes a write; got ${first.status} ${show(first.body)}`);
    await w.world.command(['lifecycle', 'seed-firmware']);
    const before = show(w.world.graph());
    const r = await server.post('/api/normalize/set-json-tag', { uuid: w.element, json: { word: { slug: 'another', name: 'another', wordTypes: ['word'] } } });
    assert(r.status === 409 && r.body && r.body.code === 'firmware-node', `right after the install, set-json-tag answers 409 firmware-node; got ${r.status} ${show(r.body)}`);
    assert(show(w.world.graph()) === before, 'the refused write leaves the graph as it was');
  });
});

test('RL44: while the list stays the same, each request to a route reads the list\'s stamp once', async () => {
  const w = await installWorld();
  w.world.putGraph(w.full);
  await withRoutes(w, w.element, async ({ server, put }) => {
    await put();
    await server.reads();
    await put();
    const direct = await server.reads();
    assert(direct.stamp === 1 && direct.all === 2, `POST /api/tapestry-key/:key reads the stamp and the node's address; got ${show(direct)}`);
    await server.post('/api/normalize/set-json-tag', { uuid: w.element, json: {} });
    const under = await server.reads();
    assert(under.stamp === 1 && under.all === 2, `POST /api/normalize/set-json-tag reads the stamp and the node's tags; got ${show(under)}`);
  });
});

// ── a list newer than the snapshot, for the locks that load the installed firmware themselves ──

/** The case with the snapshot of an older list is refused as it is with the list the graph holds. */
function judgedByTheGraphsList(spec, label) {
  const refused = runCase({ safetyOn: true, ...spec, olderSnapshot: true });
  assertFirmwareRefused(refused, label);
  return refused;
}

test('RL45: the sharing lock judges by the list the graph holds, not by a younger snapshot of an older one', () => {
  judgedByTheGraphsList({ route: '/api/concept/:handle/self-declare', params: { handle: 'fwElemUuid' }, watchUuid: 'fwElemUuid' }, 'self-declare');
  judgedByTheGraphsList({ route: '/api/concept/:handle/b-append', params: { handle: 'fwElemUuid' }, body: { target: 'shareTarget' }, watchUuid: 'fwElemUuid' }, 'b-append');
});

test('RL46: the lock of Dictionary edit and re-sync judges by the list the graph holds, not by a younger snapshot of an older one', () => {
  const event = { kind: 39998, tags: [['d', 'word'], ['names', 'word', 'words']] };
  judgedByTheGraphsList({ route: '__dictionary_lock_direct__', direct: { named: 'wordHeaderUuid', event } }, 'Dictionary lock');
});

test('RL47: generate-json-schema judges by the list the graph holds, not by a younger snapshot of an older one', () => {
  judgedByTheGraphsList({ route: '/api/property/generate-json-schema', body: { concept: 'word' }, watchUuid: 'wordSchemaUuid' }, 'generate-json-schema');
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
  for (const dir of WORLD_TEMPS) fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\n${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0));
}

module.exports = { run };
