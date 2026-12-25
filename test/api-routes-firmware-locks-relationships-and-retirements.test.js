'use strict';
/**
 * Firmware safety locks on relationship, fork, reconcile, and primary-property migration routes,
 * on the enumerate and link-concepts routes, plus 410 closure of superseded normalize and cache write routes:
 *
 * These routes ask the firmware locks (firmware's nodes and links follow the safety switch, the installed-firmware
 * record is always locked):
 *   - POST /api/normalize/add-relationship
 *   - POST /api/normalize/delete-relationship
 *   - POST /api/normalize/fork-node
 *   - POST /api/normalize/reconcile-primary-property
 *   - POST /api/normalize/migrate-primary-property-ztags
 *   - POST /api/normalize/enumerate
 *   - POST /api/normalize/link-concepts
 *
 * Three routes with a replacement stay open for now, since a client outside this repository still calls them: enumerate,
 * link-concepts and set-json-tag (whose locks api-routes-firmware-locks.test.js holds). RR10 pins which are open.
 *
 * These routes are closed (answer 410 naming the replacement operation, write nothing; GET /api/tapestry-key/:key answers as a read):
 *   - POST /api/normalize/add-subset       -> graph create-set
 *   - POST /api/normalize/set-slug         -> graph update-concept
 *   - POST /api/tapestry-key/:key          -> cache derive / graph update-node
 *
 * ADR: engineering-team/decisions/firmware-safety-switch/0006-internal-install-mark-and-write-routes.md
 * Stack-free: child process over test/helpers/cypherEngine.js, in-memory strfry capture, and fake LMDB store.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const yaml = require('js-yaml');

const ROOT = path.resolve(__dirname, '..');
const ADR_0006 = path.join(ROOT, 'engineering-team/decisions/firmware-safety-switch/0006-internal-install-mark-and-write-routes.md');
const CATALOG = path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md');
const OPENAPI = path.join(ROOT, 'src/api/openapi.yaml');
const ROUTE_ACCESS = path.join(ROOT, 'src/middleware/routeAccess.js');

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (x) => JSON.stringify(x);

const CHILD_SRC = String.raw`
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const childProcess = require('child_process');
const { EventEmitter } = require('events');

const ROOT = process.env.RR_REPO;
const spec = JSON.parse(process.env.RR_SPEC);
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
let signings = 0;
const realFinalize = nt.finalizeEvent;
stubModule(require.resolve(path.join(ROOT, 'node_modules/nostr-tools')), {
  ...nt, finalizeEvent: (...args) => { signings++; return realFinalize(...args); },
});
const TA_PRIV = '77'.repeat(32);
const TA_PUB = nt.getPublicKey(Uint8Array.from(Buffer.from(TA_PRIV, 'hex')));
const OWNER_PUB = 'aa'.repeat(32);
const CURATOR_PUB = 'cc'.repeat(32);

const state = { nodes: [], rels: [] };
let seq = 1;
// Whole numbers, as the engine counts on from the highest for what it makes.
const eid = () => seq++;

function addNode(labels, props, tags = []) {
  const id = eid();
  const key = props.tapestryKey || crypto.randomUUID();
  state.nodes.push({ eid: id, labels: [...labels], props: { tapestryKey: key, ...props } });
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    const isObj = t && !Array.isArray(t);
    const type = isObj ? t.type : t[0];
    const value = isObj ? (t.value || '') : (t[1] || '');
    const value1 = isObj ? (t.value1 || null) : (t[2] || null);
    const value2 = isObj ? (t.value2 || null) : (t[3] || null);
    const tagUuid = (isObj && t.uuid)
      ? t.uuid
      : (Array.isArray(t) && t[4])
        ? t[4]
        : crypto.createHash('sha256').update((props.uuid || 'n-' + id) + ':' + type + ':' + i).digest('hex').slice(0, 16);
    const tid = eid();
    state.nodes.push({
      eid: tid,
      labels: ['NostrEventTag', 'TapestryNode'],
      props: {
        uuid: tagUuid,
        tapestryKey: crypto.randomUUID(),
        type,
        value,
        value1,
        value2,
      },
    });
    state.rels.push({ eid: eid(), type: 'HAS_TAG', from: id, to: tid, props: {} });
  }
  return { eid: id, key, uuid: props.uuid };
}
function addRel(type, fromEid, toEid, props = {}) {
  state.rels.push({ eid: eid(), type, from: fromEid, to: toEid, props });
}

const U = {
  record: '39999:' + TA_PUB + ':installed-firmware',
  // Firmware concept: word
  wordHeader: '39998:' + TA_PUB + ':word',
  wordSup: '39999:' + TA_PUB + ':word-superset',
  wordSchema: '39999:' + TA_PUB + ':word-schema',
  wordPP: '39999:' + TA_PUB + ':word-primary-property',
  fwSet: '39999:' + TA_PUB + ':fw-set',
  fwElem: '39999:' + TA_PUB + ':fw-sample-elem',
  // Kernel concepts needed by handlers
  relHeader: '39998:' + TA_PUB + ':relationship',
  relSup: '39999:' + TA_PUB + ':relationship-superset',
  setHeader: '39998:' + TA_PUB + ':set',
  setSup: '39999:' + TA_PUB + ':set-superset',
  propHeader: '39998:' + TA_PUB + ':property',
  propSup: '39999:' + TA_PUB + ':property-superset',
  ppHeader: '39998:' + TA_PUB + ':primary-property',
  ppSup: '39999:' + TA_PUB + ':primary-property-superset',
  // Ordinary concept: note
  noteHeader: '39998:' + TA_PUB + ':note',
  noteSup: '39999:' + TA_PUB + ':note-superset',
  noteSchema: '39999:' + TA_PUB + ':note-schema',
  notePP: '39999:' + TA_PUB + ':note-primary-property',
  noteProp: '39999:' + TA_PUB + ':note-body-prop',
  ordSet: '39999:' + TA_PUB + ':ord-set',
  ordElem: '39999:' + TA_PUB + ':ord-sample-elem',
  ordElem2: '39999:' + TA_PUB + ':ord-sample-elem-2',
  // Second ordinary concept: project (for link-concepts / enumerate / fork-node last-locked)
  projHeader: '39998:' + TA_PUB + ':project',
  projSup: '39999:' + TA_PUB + ':project-superset',
  // Mixed concept for reconcile-primary-property: ordinary header + ordinary schema, firmware PP
  mixedFwHeader: '39998:' + TA_PUB + ':mixed-fw-pp',
  mixedFwSchema: '39999:' + TA_PUB + ':mixed-fw-pp-schema',
  // Mixed concept for reconcile-primary-property: ordinary header + ordinary schema, record as PP
  mixedRecHeader: '39998:' + TA_PUB + ':mixed-rec-pp',
  mixedRecSchema: '39999:' + TA_PUB + ':mixed-rec-pp-schema',
  // Mixed concept for reconcile-primary-property: ordinary header + ordinary PP, firmware schema
  mixedSchemaHeader: '39998:' + TA_PUB + ':mixed-fw-schema',
  mixedSchemaPP: '39999:' + TA_PUB + ':mixed-fw-schema-pp',
  // Mixed concept for reconcile-primary-property: ordinary header + schema, foreign PP with two d tags
  twoDHeader: '39998:' + TA_PUB + ':two-d-pp',
  twoDSchema: '39999:' + TA_PUB + ':two-d-pp-schema',
  twoDPP: '39999:' + CURATOR_PUB + ':foreign-two-d-pp',
  // Curator community-reference header + superset (for madeRef link lock alone)
  curatorHeader: '39998:' + CURATOR_PUB + ':word',
  curatorSup: '39999:' + CURATOR_PUB + ':word-superset',
  // Ordinary node with 2 swappable Relationship records where only the LAST is locked
  forkLastLocked: '39999:' + TA_PUB + ':fork-last-locked',
  forkTargetOrd: '39999:' + TA_PUB + ':fork-target-ord',
};

const fwNodes = [
  U.wordHeader, U.wordSup, U.wordSchema, U.wordPP, U.fwSet, U.fwElem,
  U.relHeader, U.relSup, U.setHeader, U.setSup, U.propHeader, U.propSup, U.ppHeader, U.ppSup,
];
// spec.fwChild: { name, parent }: the list also names the address a property of that name takes under that parent.
if (spec.fwChild) fwNodes.push('39999:' + TA_PUB + ':' + require(path.join(ROOT, 'src/lib/dtag')).childDTag(spec.fwChild.name, U[spec.fwChild.parent]));
const fwRels = [
  { nodeFrom: { slug: U.wordHeader }, relationshipType: { slug: 'IS_THE_CONCEPT_FOR' }, nodeTo: { slug: U.wordSup } },
  { nodeFrom: { slug: U.wordSup }, relationshipType: { slug: 'HAS_ELEMENT' }, nodeTo: { slug: U.fwElem } },
  { nodeFrom: { slug: U.wordSup }, relationshipType: { slug: 'IS_A_SUPERSET_OF' }, nodeTo: { slug: U.fwSet } },
  { nodeFrom: { slug: U.wordHeader }, relationshipType: { slug: 'REFERENCES' }, nodeTo: { slug: U.curatorHeader } },
];

const nRecord = spec.listMode === 'unlisted' ? { eid: 'missing-record' } : addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.record, kind: 39999, pubkey: TA_PUB, name: 'installed-firmware', tapestryKey: 'key-record', created_at: 1700000001, installed: JSON.stringify({ version: '1.0.0' }),
}, [
  ['d', 'installed-firmware'],
  ['name', 'installed-firmware'],
  ['z', spec.migrateMode === 'record-pp' ? U.propHeader : U.ppHeader],
  ['json', JSON.stringify({
    word: { slug: 'installed-firmware', name: 'installed-firmware', wordTypes: ['word', 'graph'] },
    graph: { nodes: fwNodes.map((a) => ({ slug: a })), relationships: fwRels },
    installedFirmware: { version: '1.0.0', source: 'files', digest: 'sha256:test', at: '2026-12-23T00:00:00Z' },
    property: { key: 'mixedRec', title: 'Mixed Rec', type: 'object', required: [], properties: { oldField: { type: 'string' } } },
  })],
]);

// Kernel concepts
function addKernelConcept(hUuid, sUuid, name, plural, slug) {
  const h = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
    uuid: hUuid, kind: 39998, pubkey: TA_PUB, name, created_at: 1700000002,
  }, [['d', slug], ['names', name, plural], ['slug', slug]]);
  const s = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
    uuid: sUuid, kind: 39999, pubkey: TA_PUB, name: 'superset for ' + plural, created_at: 1700000002,
  }, [['d', slug + '-superset'], ['name', 'superset for ' + plural]]);
  addRel('IS_THE_CONCEPT_FOR', h.eid, s.eid);
  return { h, s };
}
addKernelConcept(U.relHeader, U.relSup, 'relationship', 'relationships', 'relationship');
addKernelConcept(U.setHeader, U.setSup, 'set', 'sets', 'set');
addKernelConcept(U.propHeader, U.propSup, 'property', 'properties', 'property');
addKernelConcept(U.ppHeader, U.ppSup, 'primary property', 'primary properties', 'primary-property');

// Schema & PP JSONs that DISAGREE so reconcile-primary-property actually tries to write!
const wordSchemaJson = {
  jsonSchema: { type: 'object', properties: { word: { type: 'object', properties: { name: { type: 'string' }, slug: { type: 'string' }, extra: { type: 'string' } }, required: ['name'] } } },
};
const wordPPJson = {
  property: { key: 'word', title: 'Word', type: 'object', required: [], properties: { name: { type: 'string' } } },
};
const noteSchemaJson = {
  jsonSchema: { type: 'object', properties: { note: { type: 'object', properties: { body: { type: 'string' }, tag: { type: 'string' } }, required: ['body'] } } },
};
const notePPJson = {
  property: { key: 'note', title: 'Note', type: 'object', required: [], properties: { body: { type: 'string' } } },
};

// Order matters for migrate-primary-property-ztags! Put ORDINARY notePP BEFORE firmware wordPP
// so "last node locked" puts an ordinary node first and a locked firmware node last!
const nNoteHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.noteHeader, kind: 39998, pubkey: TA_PUB, name: 'note', created_at: 1700000004,
}, [['d', 'note'], ['names', 'note', 'notes'], ['slug', 'note']]);
const nNoteSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
  uuid: U.noteSup, kind: 39999, pubkey: TA_PUB, name: 'superset for notes', created_at: 1700000004,
}, [['d', 'note-superset'], ['name', 'superset for notes']]);
const nNoteSchema = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
  uuid: U.noteSchema, kind: 39999, pubkey: TA_PUB, name: 'JSON schema for notes', created_at: 1700000004,
}, [['d', 'note-schema'], ['name', 'JSON schema for notes'], ['json', JSON.stringify(noteSchemaJson)]]);
const nNotePP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.notePP, kind: 39999, pubkey: TA_PUB, name: 'primary property for notes', created_at: 1700000004,
}, [
  ['d', 'note-primary-property'],
  ['name', 'primary property for notes'],
  ['z', spec.migrateMode && !String(spec.migrateMode).startsWith('foreign-landing-') ? U.propHeader : U.ppHeader],
  ['json', JSON.stringify(notePPJson)],
]);
const nNoteProp = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.noteProp, kind: 39999, pubkey: TA_PUB, name: 'body', created_at: 1700000004,
}, [['d', 'note-body-prop'], ['name', 'body'], ['z', U.propHeader]]);
addRel('IS_THE_CONCEPT_FOR', nNoteHeader.eid, nNoteSup.eid);
addRel('IS_THE_JSON_SCHEMA_FOR', nNoteSchema.eid, nNoteHeader.eid);
addRel('IS_THE_PRIMARY_PROPERTY_FOR', nNotePP.eid, nNoteHeader.eid);
addRel('IS_A_PROPERTY_OF', nNotePP.eid, nNoteSchema.eid);
addRel('IS_A_PROPERTY_OF', nNoteProp.eid, nNotePP.eid);

const nOrdSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], {
  uuid: U.ordSet, kind: 39999, pubkey: TA_PUB, name: 'Ordinary Set', created_at: 1700000005,
}, [['d', 'ord-set'], ['name', 'Ordinary Set'], ['z', U.setHeader]]);
const nOrdElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.ordElem, kind: 39999, pubkey: TA_PUB, name: 'Ordinary Sample', tapestryKey: 'key-ord-elem', created_at: 1700000005,
}, [['d', 'ord-sample-elem'], ['name', 'Ordinary Sample'], ['z', U.noteHeader], ['json', JSON.stringify({ note: { body: 'orig' } })]]);
const nOrdElem2 = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.ordElem2, kind: 39999, pubkey: TA_PUB, name: 'Ordinary Sample Two', tapestryKey: 'key-ord-elem-2', created_at: 1700000005,
}, [['d', 'ord-sample-elem-2'], ['name', 'Ordinary Sample Two'], ['z', U.noteHeader]]);
addRel('IS_A_SUPERSET_OF', nNoteSup.eid, nOrdSet.eid);
addRel('HAS_ELEMENT', nNoteSup.eid, nOrdElem.eid);

// Project concept
const nProjHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.projHeader, kind: 39998, pubkey: TA_PUB, name: 'project', created_at: 1700000006,
}, [['d', 'project'], ['names', 'project', 'projects'], ['slug', 'project']]);
const nProjSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
  uuid: U.projSup, kind: 39999, pubkey: TA_PUB, name: 'superset for projects', created_at: 1700000006,
}, [['d', 'project-superset'], ['name', 'superset for projects']]);
addRel('IS_THE_CONCEPT_FOR', nProjHeader.eid, nProjSup.eid);

// Firmware word concept (placed AFTER notePP so migrate-primary-property-ztags sees notePP first, wordPP last!)
const nWordHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.wordHeader, kind: 39998, pubkey: TA_PUB, name: 'word', created_at: 1700000003,
}, [['d', 'word'], ['names', 'word', 'words'], ['slug', 'word']]);
const nWordSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
  uuid: U.wordSup, kind: 39999, pubkey: TA_PUB, name: 'superset for words', created_at: 1700000003,
}, [['d', 'word-superset'], ['name', 'superset for words']]);
const nWordSchema = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
  uuid: U.wordSchema, kind: 39999, pubkey: TA_PUB, name: 'JSON schema for words', created_at: 1700000003,
}, [['d', 'word-schema'], ['name', 'JSON schema for words'], ['json', JSON.stringify(wordSchemaJson)]]);
const nWordPP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.wordPP, kind: 39999, pubkey: TA_PUB, name: 'primary property for words', created_at: 1700000003,
}, [
  ['d', 'word-primary-property'],
  ['name', 'primary property for words'],
  ['z', spec.migrateMode === 'ord-and-fw' ? U.propHeader : U.ppHeader],
  ['json', JSON.stringify(wordPPJson)],
]);
const nFwSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], {
  uuid: U.fwSet, kind: 39999, pubkey: TA_PUB, name: 'Firmware Set', created_at: 1700000003,
}, [['d', 'fw-set'], ['name', 'Firmware Set'], ['z', U.setHeader]]);
const nFwElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.fwElem, kind: 39999, pubkey: TA_PUB, name: 'Firmware Sample', tapestryKey: 'key-fw-elem', created_at: 1700000003,
}, [['d', 'fw-sample-elem'], ['name', 'Firmware Sample'], ['z', U.wordHeader], ['json', JSON.stringify({ word: { name: 'Firmware Sample' } })]]);
addRel('IS_THE_CONCEPT_FOR', nWordHeader.eid, nWordSup.eid);
addRel('IS_THE_JSON_SCHEMA_FOR', nWordSchema.eid, nWordHeader.eid);
addRel('IS_THE_PRIMARY_PROPERTY_FOR', nWordPP.eid, nWordHeader.eid);
addRel('IS_A_PROPERTY_OF', nWordPP.eid, nWordSchema.eid);
addRel('IS_A_SUPERSET_OF', nWordSup.eid, nFwSet.eid);
addRel('HAS_ELEMENT', nWordSup.eid, nFwElem.eid);

// Mixed concept 1: ordinary header + ordinary schema, firmware wordPP as primary property
const nMixedFwHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.mixedFwHeader, kind: 39998, pubkey: TA_PUB, name: 'mixed-fw-pp', created_at: 1700000007,
}, [['d', 'mixed-fw-pp'], ['names', 'mixed-fw-pp', 'mixed-fw-pps'], ['slug', 'mixed-fw-pp']]);
const nMixedFwSchema = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
  uuid: U.mixedFwSchema, kind: 39999, pubkey: TA_PUB, name: 'JSON schema for mixed-fw-pps', created_at: 1700000007,
}, [['d', 'mixed-fw-pp-schema'], ['name', 'JSON schema for mixed-fw-pps'], ['json', JSON.stringify(wordSchemaJson)]]);
addRel('IS_THE_JSON_SCHEMA_FOR', nMixedFwSchema.eid, nMixedFwHeader.eid);
addRel('IS_THE_PRIMARY_PROPERTY_FOR', nWordPP.eid, nMixedFwHeader.eid);

// Mixed concept 2: ordinary header + ordinary schema, installed-firmware record as primary property!
const nMixedRecHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.mixedRecHeader, kind: 39998, pubkey: TA_PUB, name: 'mixed-rec-pp', created_at: 1700000008,
}, [['d', 'mixed-rec-pp'], ['names', 'mixed-rec-pp', 'mixed-rec-pps'], ['slug', 'mixed-rec-pp']]);
const nMixedRecSchema = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
  uuid: U.mixedRecSchema, kind: 39999, pubkey: TA_PUB, name: 'JSON schema for mixed-rec-pps', created_at: 1700000008,
}, [['d', 'mixed-rec-pp-schema'], ['name', 'JSON schema for mixed-rec-pps'], ['json', JSON.stringify({
  jsonSchema: { type: 'object', properties: { mixedRec: { type: 'object', properties: { newField: { type: 'string' } }, required: [] } } },
})]]);
addRel('IS_THE_JSON_SCHEMA_FOR', nMixedRecSchema.eid, nMixedRecHeader.eid);
addRel('IS_THE_PRIMARY_PROPERTY_FOR', nRecord.eid, nMixedRecHeader.eid);

// Mixed concept 3: ordinary header + ordinary PP, firmware wordSchema (disagreeing with PP)
const nMixedSchemaHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.mixedSchemaHeader, kind: 39998, pubkey: TA_PUB, name: 'mixed-fw-schema', created_at: 1700000008,
}, [['d', 'mixed-fw-schema'], ['names', 'mixed-fw-schema', 'mixed-fw-schemas'], ['slug', 'mixed-fw-schema']]);
const nMixedSchemaPP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.mixedSchemaPP, kind: 39999, pubkey: TA_PUB, name: 'primary property for mixed-fw-schema', created_at: 1700000008,
}, [['d', 'mixed-fw-schema-pp'], ['name', 'primary property for mixed-fw-schema'], ['z', U.ppHeader], ['json', JSON.stringify(wordPPJson)]]);
addRel('IS_THE_JSON_SCHEMA_FOR', nWordSchema.eid, nMixedSchemaHeader.eid);
addRel('IS_THE_PRIMARY_PROPERTY_FOR', nMixedSchemaPP.eid, nMixedSchemaHeader.eid);

// Mixed concept 4: ordinary header + ordinary schema, foreign PP with two d tags (for ORDER BY t.uuid landing check)
const twoDMode = spec.twoDMode || (spec.migrateMode && String(spec.migrateMode).startsWith('foreign-landing-')
  ? spec.migrateMode.slice('foreign-landing-'.length)
  : null);
let twoDTags;
if (twoDMode === 'fw') {
  twoDTags = [
    { uuid: 'zzzz-harmless', type: 'd', value: 'ord-pp' },
    { uuid: '0000-fw', type: 'd', value: 'word-primary-property' },
  ];
} else if (twoDMode === 'rec') {
  twoDTags = [
    { uuid: 'zzzz-harmless', type: 'd', value: 'ord-pp' },
    { uuid: '0000-rec', type: 'd', value: 'installed-firmware' },
  ];
} else if (twoDMode === 'plain') {
  twoDTags = [
    { uuid: 'zzzz-other', type: 'd', value: 'other-ord-pp' },
    { uuid: '0000-ord', type: 'd', value: 'ord-pp' },
  ];
} else {
  twoDTags = [
    { uuid: 'zzzz-fw', type: 'd', value: 'word-primary-property' },
    { uuid: '0000-ord', type: 'd', value: 'ord-pp' },
  ];
}
const nTwoDHeader = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.twoDHeader, kind: 39998, pubkey: TA_PUB, name: 'two-d-pp', created_at: 1700000008,
}, [['d', 'two-d-pp'], ['names', 'two-d-pp', 'two-d-pps'], ['slug', 'two-d-pp']]);
const nTwoDSchema = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], {
  uuid: U.twoDSchema, kind: 39999, pubkey: TA_PUB, name: 'JSON schema for two-d-pp', created_at: 1700000008,
}, [['d', 'two-d-pp-schema'], ['name', 'JSON schema for two-d-pp'], ['json', JSON.stringify(noteSchemaJson)]]);
const nTwoDPP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], {
  uuid: U.twoDPP, kind: 39999, pubkey: CURATOR_PUB, name: 'foreign two-d pp', created_at: 1700000008,
}, [
  ...twoDTags,
  { uuid: 'mmmm-z', type: 'z', value: spec.migrateMode && String(spec.migrateMode).startsWith('foreign-landing-') ? U.propHeader : U.ppHeader },
  { uuid: 'mmmm-json', type: 'json', value: JSON.stringify(notePPJson) },
]);
addRel('IS_THE_JSON_SCHEMA_FOR', nTwoDSchema.eid, nTwoDHeader.eid);
addRel('IS_THE_PRIMARY_PROPERTY_FOR', nTwoDPP.eid, nTwoDHeader.eid);

// Curator community-reference concept header and superset (NOT in fwNodes; referenced by wordHeader in fwRels)
addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], {
  uuid: U.curatorHeader, kind: 39998, pubkey: CURATOR_PUB, name: 'word', created_at: 1700000002,
}, [['d', 'word'], ['names', 'word', 'words'], ['slug', 'word']]);
addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], {
  uuid: U.curatorSup, kind: 39999, pubkey: CURATOR_PUB, name: 'superset for words', created_at: 1700000002,
}, [['d', 'word-superset'], ['name', 'superset for words']]);

// Fork node with 2 swappable Relationship records: 1st ordinary, 2nd touching installed-firmware record (last locked!)
const nForkLast = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.forkLastLocked, kind: 39999, pubkey: TA_PUB, name: 'Fork Last Locked', created_at: 1700000009,
}, [['d', 'fork-last-locked'], ['name', 'Fork Last Locked'], ['z', U.noteHeader]]);
addNode(['NostrEvent', 'ListItem', 'TapestryNode'], {
  uuid: U.forkTargetOrd, kind: 39999, pubkey: TA_PUB, name: 'Fork Target Ord', created_at: 1700000009,
}, [['d', 'fork-target-ord'], ['name', 'Fork Target Ord'], ['z', U.noteHeader]]);
addNode(['NostrEvent', 'ListItem', 'Relationship', 'TapestryNode'], {
  uuid: '39999:' + TA_PUB + ':rel-1-ord', kind: 39999, pubkey: TA_PUB, name: 'rel 1', created_at: 1700000009,
}, [['d', 'rel-1-ord'], ['nodeFrom', U.forkLastLocked], ['nodeTo', U.forkTargetOrd], ['relationshipType', 'RELATED_TO']]);
addNode(['NostrEvent', 'ListItem', 'Relationship', 'TapestryNode'], {
  uuid: '39999:' + TA_PUB + ':rel-2-rec', kind: 39999, pubkey: TA_PUB, name: 'rel 2', created_at: 1700000009,
}, [['d', 'rel-2-rec'], ['nodeFrom', U.forkLastLocked], ['nodeTo', U.record], ['relationshipType', 'RELATED_TO']]);

// spec.patch: [{ uuid, type, value }] gives the stored tag another value; { uuid, type, drop: true } takes the tag
// away; { uuid, type, newType } gives it another name.
for (const p of spec.patch || []) {
  const holder = state.nodes.find((n) => n.props.uuid === (p.uuid.startsWith('$U.') ? U[p.uuid.slice(3)] : p.uuid.split('$TA').join(TA_PUB)));
  const tagIds = new Set(state.rels.filter((r) => r.type === 'HAS_TAG' && r.from === holder.eid).map((r) => r.to));
  const tag = state.nodes.find((n) => tagIds.has(n.eid) && n.props.type === p.type);
  if (p.drop) state.rels = state.rels.filter((r) => r.to !== tag.eid);
  else if (p.newType) tag.props.type = p.newType;
  else tag.props.value = typeof p.value === 'string' && p.value.startsWith('$U.') ? U[p.value.slice(3)] : p.value;
}

// spec.graph: { unlink: [[type, from, to]], link: [[type, from, to]], label: [[node, label]], noAddress: [node] }, by U's
// names: links taken out, links put in, labels given, and nodes left with no address.
const nodeAt = (name) => state.nodes.find((n) => n.props.uuid === U[name]);
for (const [type, from, to] of (spec.graph && spec.graph.unlink) || []) {
  state.rels = state.rels.filter((r) => !(r.type === type && r.from === nodeAt(from).eid && r.to === nodeAt(to).eid));
}
for (const [type, from, to] of (spec.graph && spec.graph.link) || []) addRel(type, nodeAt(from).eid, nodeAt(to).eid);
for (const [name, label] of (spec.graph && spec.graph.label) || []) nodeAt(name).labels.push(label);
for (const name of (spec.graph && spec.graph.noAddress) || []) delete nodeAt(name).props.uuid;

/** The graph as the tests read it: every link but HAS_TAG as 'from TYPE to', and each addressed node's tags in order. */
function graphNow() {
  const byEid = new Map(state.nodes.map((n) => [n.eid, n]));
  const tags = {};
  for (const n of state.nodes) if (n.props.uuid && !n.labels.includes('NostrEventTag')) tags[n.props.uuid] = [];
  const links = [];
  for (const r of state.rels) {
    if (!byEid.has(r.from) || !byEid.has(r.to)) continue;
    const from = byEid.get(r.from).props.uuid;
    if (r.type === 'HAS_TAG') { if (tags[from]) tags[from].push([byEid.get(r.to).props.type, byEid.get(r.to).props.value]); }
    else links.push(from + ' ' + r.type + ' ' + byEid.get(r.to).props.uuid);
  }
  return { links: links.sort(), tags };
}

let neo4jReads = 0;
let readsFail = false;
let neo4jWrites = 0;
function makeDriverStub() {
  const runCypher = async (q, p) => {
    neo4jReads++;
    if (readsFail) throw new Error('the graph cannot be read');
    return E.run(state, q, p || {}, { write: false }).rows;
  };
  const writeCypher = async (q, p) => { neo4jWrites++; return E.run(state, q, p || {}, { write: true }).rows; };
  const writeStatements = async (stmts) => {
    const out = [];
    for (const s of stmts) {
      neo4jWrites++;
      out.push(E.run(state, typeof s === 'string' ? s : s.cypher, typeof s === 'string' ? {} : (s.params || {}), { write: true }).rows);
    }
    return out;
  };
  return {
    runCypher,
    writeCypher,
    writeStatements,
    streamCypher: async (q, p, on) => { for (const r of await runCypher(q, p)) on(r); },
    getDriver: () => { throw new Error('stack-free: no live Neo4j'); },
    closeDriver: async () => {},
    toJS: (v) => v,
  };
}
stubModule(require.resolve(path.join(ROOT, 'src/lib/neo4j-driver')), makeDriverStub());

const lmdbData = new Map([
  ['key-ord-elem', { updatedAt: 1700000005, data: { note: { body: 'orig-lmdb' } } }],
]);
let lmdbPuts = 0;
let lmdbReads = 0;
stubModule(require.resolve(path.join(ROOT, 'src/lib/tapestry-store')), {
  get: (k) => { lmdbReads++; return lmdbData.get(k) || null; },
  put: async (k, data, meta = {}) => { lmdbPuts++; const env = { updatedAt: Date.now(), ...meta, data }; lmdbData.set(k, env); return env; },
  remove: async (k) => { lmdbData.delete(k); },
  stats: () => ({ count: lmdbData.size, path: '(stub)' }),
  listKeys: () => [...lmdbData.keys()],
  close: () => {},
});

stubModule(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
  getOwnerAssistantPubkey: () => TA_PUB,
  getOwnerAssistantPrivkeyHex: () => TA_PRIV,
  getOwnerAssistantKeys: () => ({ pubkey: TA_PUB, privkey: TA_PRIV, privkeyHex: TA_PRIV, privkeyBytes: Uint8Array.from(Buffer.from(TA_PRIV, 'hex')) }),
  loadTAKey: () => Uint8Array.from(Buffer.from(TA_PRIV, 'hex')),
});

const publishedEvents = [];
const origExec = childProcess.exec;
const origExecSync = childProcess.execSync;
childProcess.exec = function (cmd, opts, cb) {
  if (typeof opts === 'function') { cb = opts; opts = {}; }
  const s = String(cmd || '').trim();
  if (s.startsWith('strfry import')) {
    const stdin = new EventEmitter();
    let buf = '';
    stdin.write = (c) => { buf += String(c); return true; };
    stdin.end = (c) => {
      if (c) buf += String(c);
      for (const line of buf.split('\n')) {
        if (line.trim()) {
          try { publishedEvents.push(JSON.parse(line)); } catch {}
        }
      }
      setImmediate(() => cb && cb(null, '', ''));
    };
    return { stdin };
  }
  return origExec.call(this, cmd, opts, cb);
};
childProcess.execSync = function (cmd, opts) {
  const s = String(cmd || '').trim();
  if (s.startsWith('strfry import')) {
    const buf = String((opts && opts.input) || '');
    for (const line of buf.split('\n')) {
      if (line.trim()) {
        try { publishedEvents.push(JSON.parse(line)); } catch {}
      }
    }
    return '';
  }
  return origExecSync.call(this, cmd, opts);
};

async function main() {
  const settingsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-settings-'));
  const settingsPath = path.join(settingsDir, 'settings.json');
  fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: spec.safetyOn !== false } }));
  process.env.TAPESTRY_SETTINGS_PATH = settingsPath;
  process.env.TA_PUBKEY = TA_PUB;

  const installedFirmware = require(path.join(ROOT, 'src/lib/installedFirmware'));
  const driver = require(path.join(ROOT, 'src/lib/neo4j-driver'));
  installedFirmware.invalidate();
  // 'unreadable': the list was never read and the graph answers no read. forgetList: the list is read again on the request.
  if (spec.listMode === 'unreadable') readsFail = true;
  else await installedFirmware.ensure(driver.runCypher);
  if (spec.forgetList) installedFirmware.invalidate();

  const express = require(path.join(ROOT, 'node_modules/express'));
  const app = express();
  app.use(express.json({ limit: '16mb' }));
  app.use((req, _res, next) => { req.localTrusted = true; next(); });
  const { registerNormalizeRoutes } = require(path.join(ROOT, 'src/api/normalize'));
  const { registerTapestryKeyRoutes } = require(path.join(ROOT, 'src/api/tapestry-key'));
  await registerNormalizeRoutes(app);
  registerTapestryKeyRoutes(app);

  function callApp(method, urlStr, body) {
    return new Promise((resolve, reject) => {
      const url = new URL(urlStr, 'http://localhost');
      const req = {
        method, url: url.pathname + url.search, path: url.pathname,
        query: Object.fromEntries(url.searchParams), params: {}, body: body || {},
        headers: { 'content-type': 'application/json' },
        get: (h) => (h.toLowerCase() === 'content-type' ? 'application/json' : undefined),
        connection: { remoteAddress: '127.0.0.1' }, socket: { remoteAddress: '127.0.0.1' }, ip: '127.0.0.1',
        session: { authenticated: true, pubkey: OWNER_PUB }, app,
      };
      const res = new EventEmitter();
      res.statusCode = 200; res._headers = {};
      res.status = (c) => { res.statusCode = c; return res; };
      res.set = (k, v) => { res._headers[k] = v; return res; };
      res.setHeader = (k, v) => { res._headers[k] = v; return res; };
      res.getHeader = (k) => res._headers[k];
      res.json = (d) => resolve({ status: res.statusCode, body: d });
      res.send = (d) => res.json(d);
      app.handle(req, res, (err) => { if (err) reject(err); else resolve({ status: 404, body: { success: false } }); });
    });
  }

  const resolveBody = (b) => JSON.parse(JSON.stringify(b || {}), (_k, v) => (typeof v === 'string' && v.startsWith('$U.') ? U[v.slice(3)] : v));
  const beforePub = publishedEvents.length, beforeW = neo4jWrites, beforePut = lmdbPuts, beforeR = neo4jReads + lmdbReads, beforeS = signings;
  const before = graphNow();
  const res = await callApp(spec.method || 'POST', spec.route, resolveBody(spec.body));
  process.stdout.write('@@RESULT@@' + JSON.stringify({
    res,
    publishedDelta: publishedEvents.length - beforePub,
    writesDelta: neo4jWrites - beforeW,
    lmdbPutsDelta: lmdbPuts - beforePut,
    readsDelta: neo4jReads + lmdbReads - beforeR,
    signingsDelta: signings - beforeS,
    published: publishedEvents.slice(beforePub).map((e) => ({ kind: e.kind, pubkey: e.pubkey, tags: e.tags })),
    U, before, after: graphNow(),
  }) + '\n');
  fs.rmSync(settingsDir, { recursive: true, force: true });
}

main().catch((err) => {
  process.stderr.write(String(err && err.stack ? err.stack : err) + '\n');
  process.exit(1);
});
`;

let tmpChild = null;
function ensureChild() {
  if (!tmpChild) {
    tmpChild = path.join(os.tmpdir(), `rr-child-${process.pid}.js`);
    fs.writeFileSync(tmpChild, CHILD_SRC);
  }
  return tmpChild;
}

function runCase(spec) {
  const r = spawnSync(process.execPath, [ensureChild()], {
    cwd: ROOT,
    env: { ...process.env, RR_REPO: ROOT, RR_SPEC: JSON.stringify(spec) },
    encoding: 'utf8',
    timeout: 60000,
    maxBuffer: 16 * 1024 * 1024,
  });
  const idx = String(r.stdout || '').indexOf('@@RESULT@@');
  if (idx < 0) {
    throw new Error(`Child failed (exit ${r.status}): ${String(r.stderr || r.stdout).slice(-600)}`);
  }
  return JSON.parse(r.stdout.slice(idx + 10));
}

function assertRefused409(out, label, expectZero = true) {
  assert(out.res.status === 409 && out.res.body && out.res.body.success === false,
    `${label}: expected 409 refusal, got ${out.res.status} ${show(out.res.body)}`);
  if (expectZero) {
    assert(out.publishedDelta === 0 && out.writesDelta === 0 && out.lmdbPutsDelta === 0,
      `${label}: expected 0 writes/publishes/lmdbPuts, got pub=${out.publishedDelta} w=${out.writesDelta} lmdb=${out.lmdbPutsDelta}`);
    assert(out.signingsDelta === 0, `${label}: expected nothing signed, got ${out.signingsDelta}`);
  }
}

/** 400 invalid-event naming what is wrong, with nothing signed, published or written. */
function assertInvalidEvent(out, re, label) {
  assert(out.res.status === 400 && out.res.body && out.res.body.success === false && out.res.body.code === 'invalid-event',
    `${label}: expected 400 invalid-event, got ${out.res.status} ${show(out.res.body)} (signed=${out.signingsDelta} pub=${out.publishedDelta} w=${out.writesDelta})`);
  assert(re.test(out.res.body.error) && / Nothing changed\.$/.test(out.res.body.error),
    `${label}: the error says ${re} and that nothing changed; got ${show(out.res.body.error)}`);
  assert(out.signingsDelta === 0 && out.publishedDelta === 0 && out.writesDelta === 0 && out.lmdbPutsDelta === 0,
    `${label}: nothing signed, published or written; got signed=${out.signingsDelta} pub=${out.publishedDelta} w=${out.writesDelta} lmdb=${out.lmdbPutsDelta}`);
}

function assertAllowed200(out, label) {
  assert(out.res.status === 200 && out.res.body && out.res.body.success === true,
    `${label}: expected 200 success, got ${out.res.status} ${show(out.res.body)}`);
}

// ── Tests ────────────────────────────────────────────────────────────────────────

test('RR1: add-relationship and delete-relationship enforce link locks (firmware pair on/off, record always refused, ordinary allowed)', () => {
  for (const route of ['/api/normalize/add-relationship', '/api/normalize/delete-relationship']) {
    // Firmware pair: HAS_ELEMENT and IS_A_SUPERSET_OF
    for (const [from, to, relType] of [
      ['$U.wordSup', '$U.fwElem', 'HAS_ELEMENT'],
      ['$U.wordSup', '$U.fwSet', 'IS_A_SUPERSET_OF'],
    ]) {
      assertRefused409(runCase({ route, safetyOn: true, body: { fromUuid: from, toUuid: to, relType } }), `${route} fw ${relType} on`);
      assertAllowed200(runCase({ route, safetyOn: false, body: { fromUuid: from, toUuid: to, relType } }), `${route} fw ${relType} off`);
    }

    // Installed-firmware record on either end -> refused with safety ON and OFF!
    for (const safetyOn of [true, false]) {
      assertRefused409(runCase({ route, safetyOn, body: { fromUuid: '$U.noteSup', toUuid: '$U.record', relType: 'HAS_ELEMENT' } }), `${route} ->record safety=${safetyOn}`);
      assertRefused409(runCase({ route, safetyOn, body: { fromUuid: '$U.record', toUuid: '$U.ordElem', relType: 'HAS_ELEMENT' } }), `${route} record-> safety=${safetyOn}`);
    }

    // Ordinary pair -> allowed with safety ON!
    assertAllowed200(runCase({ route, safetyOn: true, body: { fromUuid: '$U.noteSup', toUuid: '$U.ordElem2', relType: 'HAS_ELEMENT' } }), `${route} ord HAS_ELEMENT on`);
    assertAllowed200(runCase({ route, safetyOn: true, body: { fromUuid: '$U.noteSup', toUuid: '$U.ordSet', relType: 'IS_A_SUPERSET_OF' } }), `${route} ord IS_A_SUPERSET_OF on`);

    // Community-reference lock (madeRef alone: NOT in fwRels, curatorSup is NOT a firmware node)
    const refOn = runCase({ route, safetyOn: true, body: { fromUuid: '$U.wordSup', toUuid: '$U.curatorSup', relType: 'IS_A_SUPERSET_OF' } });
    assertRefused409(refOn, `${route} madeRef on`);
    assert(refOn.res.body.code === 'firmware-link', `${route} madeRef on expected firmware-link, got ${show(refOn.res.body)}`);
    assertAllowed200(runCase({ route, safetyOn: false, body: { fromUuid: '$U.wordSup', toUuid: '$U.curatorSup', relType: 'IS_A_SUPERSET_OF' } }), `${route} madeRef off`);

    // Both endpoints firmware (NOT in fwRels: covers bothFirmware backup layer)
    const bothFwOn = runCase({ route, safetyOn: true, body: { fromUuid: '$U.propSup', toUuid: '$U.fwSet', relType: 'IS_A_SUPERSET_OF' } });
    assertRefused409(bothFwOn, `${route} bothFirmware on`);
    assert(bothFwOn.res.body.code === 'firmware-link', `${route} bothFirmware on expected firmware-link, got ${show(bothFwOn.res.body)}`);
    assertAllowed200(runCase({ route, safetyOn: false, body: { fromUuid: '$U.propSup', toUuid: '$U.fwSet', relType: 'IS_A_SUPERSET_OF' } }), `${route} bothFirmware off`);

    // Unlisted firmware (kernel header present, no installed-firmware list): refuses ordinary links on and off
    for (const safetyOn of [true, false]) {
      for (const [from, to, relType] of [
        ['$U.noteSup', '$U.ordElem2', 'HAS_ELEMENT'],
        ['$U.noteSup', '$U.ordSet', 'IS_A_SUPERSET_OF'],
      ]) {
        const unl = runCase({ route, safetyOn, listMode: 'unlisted', body: { fromUuid: from, toUuid: to, relType } });
        assertRefused409(unl, `${route} unlisted ${relType} safety=${safetyOn}`);
        assert(unl.res.body.code === 'firmware-unlisted', `${route} unlisted expected firmware-unlisted, got ${show(unl.res.body)}`);
      }
    }
  }
});

test('RR2: fork-node checks source, edited landing d-tag, and all swappable links before the first write', () => {
  const route = '/api/normalize/fork-node';

  // Firmware node/concept: refused on, allowed off
  assertRefused409(runCase({ route, safetyOn: true, body: { name: 'Firmware Sample' } }), 'fork firmware node on');
  assertAllowed200(runCase({ route, safetyOn: false, body: { name: 'Firmware Sample' } }), 'fork firmware node off');

  // Installed-firmware record: refused on and off
  for (const safetyOn of [true, false]) {
    assertRefused409(runCase({ route, safetyOn, body: { name: 'installed-firmware' } }), `fork record safety=${safetyOn}`);
  }

  // Ordinary node whose editTags changes `d` tag to land on a firmware node: refused on, allowed off
  assertRefused409(runCase({ route, safetyOn: true, body: { name: 'Ordinary Sample', editTags: { d: 'fw-sample-elem' } } }), 'fork landing on fw on');
  assertAllowed200(runCase({ route, safetyOn: false, body: { name: 'Ordinary Sample', editTags: { d: 'fw-sample-elem' } } }), 'fork landing on fw off');

  // Ordinary node whose editTags changes `d` tag to land on the installed-firmware record: refused on and off
  for (const safetyOn of [true, false]) {
    assertRefused409(runCase({ route, safetyOn, body: { name: 'Ordinary Sample', editTags: { d: 'installed-firmware' } } }), `fork landing on record safety=${safetyOn}`);
  }

  // Ordinary node with 2 swappable relationships where only the LAST touches the record: 0 publishes, 0 writes!
  assertRefused409(runCase({ route, safetyOn: true, body: { name: 'Fork Last Locked' } }), 'fork last-swappable-link locked on');
  assertRefused409(runCase({ route, safetyOn: false, body: { name: 'Fork Last Locked' } }), 'fork last-swappable-link locked off');

  // Ordinary node with ordinary d-tag: allowed on and off
  assertAllowed200(runCase({ route, safetyOn: true, body: { name: 'Ordinary Sample' } }), 'fork ordinary on');
});

test('RR3: reconcile-primary-property locks firmware concepts and locked primary-property nodes before writing', () => {
  const route = '/api/normalize/reconcile-primary-property';

  // Firmware concept: refused on (firmware-concept), allowed off
  const fwOn = runCase({ route, safetyOn: true, body: { concept: 'word' } });
  assertRefused409(fwOn, 'reconcile word on');
  assert(fwOn.res.body.code === 'firmware-concept', `reconcile word on expected firmware-concept, got ${show(fwOn.res.body)}`);
  assertAllowed200(runCase({ route, safetyOn: false, body: { concept: 'word' } }), 'reconcile word off');

  // Ordinary concept: allowed on
  assertAllowed200(runCase({ route, safetyOn: true, body: { concept: 'note' } }), 'reconcile note on');

  // Mixed concept: ordinary header & schema, ONLY primary property is firmware node
  assertRefused409(runCase({ route, safetyOn: true, body: { concept: 'mixed-fw-pp' } }), 'reconcile mixed-fw-pp on');
  assertAllowed200(runCase({ route, safetyOn: false, body: { concept: 'mixed-fw-pp' } }), 'reconcile mixed-fw-pp off');

  // Mixed concept: ordinary header & schema, primary property is installed-firmware record (refused on and off!)
  for (const safetyOn of [true, false]) {
    assertRefused409(runCase({ route, safetyOn, body: { concept: 'mixed-rec-pp' } }), `reconcile mixed-rec-pp safety=${safetyOn}`);
  }

  // Mixed concept: ordinary header & ordinary PP, firmware schema node (schema check alone)
  assertRefused409(runCase({ route, safetyOn: true, body: { concept: 'mixed-fw-schema' } }), 'reconcile mixed-fw-schema on');
  assertAllowed200(runCase({ route, safetyOn: false, body: { concept: 'mixed-fw-schema' } }), 'reconcile mixed-fw-schema off');

  // Landing address check with two d tags (must match regenerateJson's ORDER BY t.uuid)
  const fwFirst = runCase({ route, safetyOn: true, twoDMode: 'fw', body: { concept: 'two-d-pp' } });
  assertRefused409(fwFirst, 'reconcile two-d fw-first on');
  assert(fwFirst.res.body.code === 'firmware-node', `reconcile two-d fw-first expected firmware-node, got ${show(fwFirst.res.body)}`);
  assertAllowed200(runCase({ route, safetyOn: false, twoDMode: 'fw', body: { concept: 'two-d-pp' } }), 'reconcile two-d fw-first off');

  const recFirstOn = runCase({ route, safetyOn: true, twoDMode: 'rec', body: { concept: 'two-d-pp' } });
  assertRefused409(recFirstOn, 'reconcile two-d rec-first on');
  assert(recFirstOn.res.body.code === 'firmware-node', `reconcile two-d rec-first on expected firmware-node, got ${show(recFirstOn.res.body)}`);
  const recFirstOff = runCase({ route, safetyOn: false, twoDMode: 'rec', body: { concept: 'two-d-pp' } });
  assertRefused409(recFirstOff, 'reconcile two-d rec-first off');
  assert(recFirstOff.res.body.code === 'firmware-record', `reconcile two-d rec-first off expected firmware-record, got ${show(recFirstOff.res.body)}`);

  // Two d tags with the ordinary one first: the address of each d tag is checked
  const ordFirstOn = runCase({ route, safetyOn: true, twoDMode: 'ord', body: { concept: 'two-d-pp' } });
  assertRefused409(ordFirstOn, 'reconcile two-d ord-first on');
  assert(ordFirstOn.res.body.code === 'firmware-node', `reconcile two-d ord-first on expected firmware-node, got ${show(ordFirstOn.res.body)}`);
  assertAllowed200(runCase({ route, safetyOn: false, twoDMode: 'ord', body: { concept: 'two-d-pp' } }), 'reconcile two-d ord-first off');
  assertAllowed200(runCase({ route, safetyOn: true, twoDMode: 'plain', body: { concept: 'two-d-pp' } }), 'reconcile two ordinary d tags on');
});

test('RR4: migrate-primary-property-ztags pre-checks all matching nodes before the first write', () => {
  const route = '/api/normalize/migrate-primary-property-ztags';

  // Ordinary PP first, firmware PP last: refused BEFORE first write (0 publishes, 0 writes) when safety=on!
  assertRefused409(runCase({ route, safetyOn: true, migrateMode: 'ord-and-fw' }), 'migrate ord+fw on');
  const offRes = runCase({ route, safetyOn: false, migrateMode: 'ord-and-fw' });
  assertAllowed200(offRes, 'migrate ord+fw off');
  assert(Array.isArray(offRes.res.body.migrated) && offRes.res.body.migrated.length >= 2
    && offRes.res.body.migrated.some((m) => m.uuid.endsWith(':word-primary-property'))
    && offRes.res.body.migrated.some((m) => m.uuid.endsWith(':note-primary-property')),
    `migrate ord+fw off expected both note and word PPs migrated, got ${show(offRes.res.body)}`);

  // Only ordinary PP needs migration: allowed with safety=on!
  const ordRes = runCase({ route, safetyOn: true, migrateMode: 'ord-only' });
  assertAllowed200(ordRes, 'migrate ord-only on');
  assert(Array.isArray(ordRes.res.body.migrated) && ordRes.res.body.migrated.length === 1,
    `migrate ord-only on expected 1 migrated, got ${show(ordRes.res.body)}`);

  // Record PP in queue: refused with safety ON and OFF, 0 publishes/writes!
  for (const safetyOn of [true, false]) {
    assertRefused409(runCase({ route, safetyOn, migrateMode: 'record-pp' }), `migrate record-pp safety=${safetyOn}`);
  }

  // Foreign PP with two d tags: landing address checked in ORDER BY t.uuid order
  const mFwOn = runCase({ route, safetyOn: true, migrateMode: 'foreign-landing-fw' });
  assertRefused409(mFwOn, 'migrate foreign-landing-fw on');
  assert(mFwOn.res.body.code === 'firmware-node', `migrate foreign-landing-fw on expected firmware-node, got ${show(mFwOn.res.body)}`);
  assertAllowed200(runCase({ route, safetyOn: false, migrateMode: 'foreign-landing-fw' }), 'migrate foreign-landing-fw off');

  const mRecOn = runCase({ route, safetyOn: true, migrateMode: 'foreign-landing-rec' });
  assertRefused409(mRecOn, 'migrate foreign-landing-rec on');
  assert(mRecOn.res.body.code === 'firmware-node', `migrate foreign-landing-rec on expected firmware-node, got ${show(mRecOn.res.body)}`);
  const mRecOff = runCase({ route, safetyOn: false, migrateMode: 'foreign-landing-rec' });
  assertRefused409(mRecOff, 'migrate foreign-landing-rec off');
  assert(mRecOff.res.body.code === 'firmware-record', `migrate foreign-landing-rec off expected firmware-record, got ${show(mRecOff.res.body)}`);

  // Two d tags with the ordinary one first: the address of each d tag is checked
  const mOrdOn = runCase({ route, safetyOn: true, migrateMode: 'foreign-landing-ord' });
  assertRefused409(mOrdOn, 'migrate foreign-landing-ord on');
  assert(mOrdOn.res.body.code === 'firmware-node', `migrate foreign-landing-ord on expected firmware-node, got ${show(mOrdOn.res.body)}`);
  assertAllowed200(runCase({ route, safetyOn: false, migrateMode: 'foreign-landing-ord' }), 'migrate foreign-landing-ord off');
  assertAllowed200(runCase({ route, safetyOn: true, migrateMode: 'foreign-landing-plain' }), 'migrate two ordinary d tags on');
});

test('RR5: the three closed routes answer 410 naming their replacement operation before anything is read, signed, published or written, while GET /api/tapestry-key/:key answers the stored entry', () => {
  const retired = [
    { route: '/api/normalize/add-subset', body: { parentUuid: '$U.noteSup', name: 'New Subset' }, expectRe: /graph create-set/i },
    { route: '/api/normalize/set-slug', body: { concept: 'note', slug: 'note-new' }, expectRe: /graph update-concept/i },
    { route: '/api/tapestry-key/key-ord-elem', body: { data: { note: { body: 'changed-lmdb' } } }, expectRe: /(derive|graph update-node)/i },
  ];

  for (const safetyOn of [true, false]) for (const listMode of ['listed', 'unlisted', 'unreadable']) {
    for (const c of retired) {
      const out = runCase({ route: c.route, safetyOn, listMode, forgetList: true, body: c.body });
      assert(out.res.status === 410 && out.res.body && out.res.body.success === false,
        `${c.route} (safety=${safetyOn}, ${listMode} list): expected 410 { success: false }, got ${out.res.status} ${show(out.res.body)}`);
      assert(c.expectRe.test(String(out.res.body.error || '')),
        `${c.route} (safety=${safetyOn}, ${listMode} list): 410 error must name replacement (${c.expectRe}); got ${show(out.res.body.error)}`);
      assert(out.publishedDelta === 0 && out.writesDelta === 0 && out.lmdbPutsDelta === 0,
        `${c.route} (safety=${safetyOn}, ${listMode} list): must write nothing; got pub=${out.publishedDelta} w=${out.writesDelta} lmdb=${out.lmdbPutsDelta}`);
      assert(out.readsDelta === 0 && out.signingsDelta === 0,
        `${c.route} (safety=${safetyOn}, ${listMode} list): must read and sign nothing; got reads=${out.readsDelta} signed=${out.signingsDelta}`);
    }
  }

  // GET /api/tapestry-key/:key must remain working!
  const getRes = runCase({ method: 'GET', route: '/api/tapestry-key/key-ord-elem', safetyOn: true });
  assertAllowed200(getRes, 'GET /api/tapestry-key/key-ord-elem');
  assert(getRes.res.body.data && getRes.res.body.data.data && getRes.res.body.data.data.note.body === 'orig-lmdb',
    `GET /api/tapestry-key/:key must return stored LMDB entry; got ${show(getRes.res.body)}`);
});

test('RR6: routeAccess, openapi.yaml, catalog, and ADR 0006 name the three closed routes and the three that close later, and ADR 0006 the routes that ask the firmware locks', () => {
  const { resolveRouteAccess } = require(ROUTE_ACCESS);
  for (const p of [
    '/api/normalize/enumerate',
    '/api/normalize/link-concepts',
    '/api/normalize/add-subset',
    '/api/normalize/set-json-tag',
    '/api/normalize/set-slug',
    '/api/tapestry-key/:key',
  ]) {
    assert(resolveRouteAccess('POST', p) === 'owner-only', `routeAccess must keep POST ${p} as owner-only`);
  }
  assert(resolveRouteAccess('GET', '/api/tapestry-key/:key') === 'public', 'routeAccess must keep GET /api/tapestry-key/:key as public');

  const doc = yaml.load(fs.readFileSync(OPENAPI, 'utf8'));
  const retiredOpenApi = [
    ['/api/normalize/add-subset', /graph create-set/i],
    ['/api/normalize/set-slug', /graph update-concept/i],
    ['/api/tapestry-key/{key}', /(derive|graph update-node)/i],
  ];
  for (const [p, re] of retiredOpenApi) {
    const postOp = doc.paths && doc.paths[p] && doc.paths[p].post;
    assert(postOp, `openapi.yaml must document POST ${p}`);
    assert('410' in (postOp.responses || {}), `openapi.yaml POST ${p} must document 410`);
    assert(!('200' in (postOp.responses || {})), `openapi.yaml POST ${p} must not document 200`);
    assert(!postOp.requestBody, `openapi.yaml POST ${p} must not document requestBody`);
    assert('401' in (postOp.responses || {}) && '403' in (postOp.responses || {}), `openapi.yaml POST ${p} must keep 401 and 403`);
    assert(re.test(`${postOp.summary || ''} ${postOp.description || ''} ${postOp.responses['410']?.description || ''}`),
      `openapi.yaml POST ${p} must name replacement (${re})`);
  }
  for (const [p, re] of [
    ['/api/normalize/enumerate', /graph enumerate/],
    ['/api/normalize/link-concepts', /graph link-set/],
    ['/api/normalize/set-json-tag', /graph update-node/],
  ]) {
    const postOp = doc.paths[p].post;
    assert(['200', '409'].every((c) => c in postOp.responses) && !('410' in postOp.responses) && postOp.requestBody, `openapi.yaml POST ${p} documents a body, 200 and 409, and no 410`);
    assert(/to be closed/i.test(postOp.description) && re.test(postOp.description), `openapi.yaml POST ${p} says it is to be closed, and what replaces it`);
  }
  assert(doc.paths['/api/tapestry-key/{key}']?.get?.responses?.['200'], 'openapi.yaml GET /api/tapestry-key/{key} must keep 200');

  // Probe must not advertise any closed route.
  const probeModPath = require.resolve(path.join(ROOT, 'src/api/normalize/nodePrimitivesProbe.js'));
  delete require.cache[probeModPath];
  const probeMod = require(probeModPath);
  let probeBody = null;
  probeMod.handleNodePrimitivesProbe({}, { json: (b) => { probeBody = b; return b; } });
  assert(probeBody && Array.isArray(probeBody.operations), `nodePrimitivesProbe must answer operations array; got ${show(probeBody)}`);
  assert(probeBody.operations.length === 0, `nodePrimitivesProbe operations must be empty; got ${show(probeBody.operations)}`);
  const probeExample = doc.paths['/api/normalize/node-primitives']?.get?.responses?.['200']?.content?.['application/json']?.schema?.properties?.operations?.example;
  assert(Array.isArray(probeExample) && probeExample.length === 0,
    `openapi.yaml /api/normalize/node-primitives example must be empty; got ${show(probeExample)}`);

  const cat = fs.readFileSync(CATALOG, 'utf8');
  for (const token of ['normalize/enumerate', 'normalize/link-concepts', 'normalize/set-json-tag']) {
    assert(cat.split('\n').some((l) => l.includes(`\`${token}\` (open for now, to be closed)`)), `GRAPH_OPERATIONS_CATALOG.md must say ${token} is open for now, to be closed`);
  }
  for (const token of ['normalize/add-subset', 'normalize/set-slug', 'POST /api/tapestry-key/:key']) {
    const line = cat.split('\n').find((l) => l.includes(token) && /410|closed|retired/i.test(l));
    assert(line, `GRAPH_OPERATIONS_CATALOG.md must mark ${token} closed/410`);
  }

  const adr = fs.readFileSync(ADR_0006, 'utf8');
  for (const name of [
    '/api/normalize/add-relationship',
    '/api/normalize/delete-relationship',
    '/api/normalize/fork-node',
    '/api/normalize/reconcile-primary-property',
    '/api/normalize/migrate-primary-property-ztags',
    '/api/normalize/enumerate',
    '/api/normalize/link-concepts',
    '/api/normalize/add-subset',
    '/api/normalize/set-json-tag',
    '/api/normalize/set-slug',
    'POST /api/tapestry-key/:key',
  ]) {
    assert(adr.includes(name), `ADR 0006 must name ${name}`);
  }
});

test('RR7: fork-node never makes a fork that names the installed-firmware record in an a, b or e tag, with firmware safety on or off', () => {
  const route = '/api/normalize/fork-node';
  for (const safetyOn of [true, false]) {
    const code = safetyOn ? 'firmware-node' : 'firmware-record';
    for (const [label, extra] of [
      ['an added b tag', { body: { name: 'Ordinary Sample', addTags: { b: '$U.record' } } }],
      ['an added a tag', { body: { name: 'Ordinary Sample', addTags: { a: '$U.record' } } }],
      ['an edited e tag', { body: { name: 'Ordinary Sample', editTags: { e: '$U.record' } } }],
      ['a b tag the node holds', { body: { name: 'Ordinary Sample', editTags: { note: 'x' } }, patch: [{ uuid: '$U.ordElem', type: 'z', value: '$U.record' }], asB: true }],
    ]) {
      const { asB, ...spec } = extra;
      if (asB) spec.patch.push({ uuid: '$U.ordElem', type: 'z', newType: 'b' });
      const out = runCase({ route, safetyOn, ...spec });
      assertRefused409(out, `fork with ${label} safety=${safetyOn}`);
      assert(out.res.body.code === code, `fork with ${label} safety=${safetyOn}: expected ${code}, got ${show(out.res.body)}`);
    }
    const other = runCase({ route, safetyOn, body: { name: 'Ordinary Sample', addTags: { b: '$U.noteHeader' } } });
    assertAllowed200(other, `fork with a b tag to an ordinary header safety=${safetyOn}`);
    assert(other.published.some((e) => e.tags.some((t) => t[0] === 'b' && t[1].endsWith(':note'))), `the fork carries that b tag; got ${show(other.published)}`);
  }
});

test('RR8: fork-node signs only events the graph import takes, each checked before the first signature', () => {
  const route = '/api/normalize/fork-node';
  const body = { name: 'Ordinary Sample' };
  const link = '39999:$TA:rel-1-ord';
  for (const [label, spec, re] of [
    ['an added tag with a number', { body: { ...body, addTags: { rank: 5 } } }, /must be a string \(tag "rank"\)/],
    ['an added tag with null', { body: { ...body, addTags: { rank: null } } }, /must be a string \(tag "rank"\)/],
    ['an edited tag with a list', { body: { ...body, editTags: { name: ['x'] } } }, /must be a string \(tag "name"\)/],
    ['a d tag with a number', { body: { ...body, editTags: { d: 7 } } }, /must be a string \(tag "d"\)/],
    ['no d tag', { body: { ...body, removeTags: ['d'] } }, /requires a d tag/],
    ['a held tag with no value', { body, patch: [{ uuid: '$U.ordElem', type: 'json', value: null }] }, /must be a string \(tag "json"\)/],
    ['a relationship record with no type', { body: { name: 'Fork Last Locked' }, patch: [{ uuid: '39999:$TA:rel-2-rec', type: 'nodeTo', value: '$U.forkTargetOrd' }, { uuid: link, type: 'relationshipType', value: null }] }, /relationship type/],
    ['a relationship record whose type is no type name', { body: { name: 'Fork Last Locked' }, patch: [{ uuid: link, type: 'nodeTo', value: '$U.ordElem' }, { uuid: '39999:$TA:rel-2-rec', type: 'nodeTo', value: '$U.forkTargetOrd' }, { uuid: '39999:$TA:rel-2-rec', type: 'relationshipType', value: 'RELATED TO' }] }, /relationship type/],
    ['a relationship record with a number for an end', { body: { name: 'Fork Last Locked' }, patch: [{ uuid: '39999:$TA:rel-2-rec', type: 'nodeTo', value: 12 }] }, /must be a string \(tag "nodeTo"\)/],
  ]) {
    for (const safetyOn of [true, false]) assertInvalidEvent(runCase({ route, safetyOn, ...spec }), re, `fork with ${label} safety=${safetyOn}`);
  }

  // The fork's address is the one its event names, and each planned event is published.
  const named = runCase({ route, safetyOn: true, body: { ...body, editTags: { d: 'my-fork' }, removeTags: ['json'] } });
  assertAllowed200(named, 'fork with a d tag of its own');
  assert(named.res.body.fork.uuid === `39999:${named.published[0].pubkey}:my-fork`, `the fork is at its event's address; got ${show(named.res.body.fork)}`);
  const linked = runCase({ route, safetyOn: true, body: { name: 'Fork Last Locked' }, patch: [{ uuid: '39999:$TA:rel-2-rec', type: 'nodeTo', value: '$U.ordElem' }] });
  assertAllowed200(linked, 'fork with two relationship records');
  assert(linked.res.body.swappedRelationships === 2 && linked.publishedDelta === 4 && linked.signingsDelta === 4,
    `the fork, two relationship records and the template record are published; got ${show(linked.res.body)} pub=${linked.publishedDelta} signed=${linked.signingsDelta}`);
});

test('RR9: migrate-primary-property-ztags checks that the graph import takes every planned event before the first signature', () => {
  const route = '/api/normalize/migrate-primary-property-ztags';
  for (const [label, patch, re] of [
    ['a tag with no value', [{ uuid: '$U.wordPP', type: 'name', value: null }], /must be a string \(tag "name"\)/],
    ['a tag with a number', [{ uuid: '$U.wordPP', type: 'json', value: 3 }], /must be a string \(tag "json"\)/],
    ['no d tag', [{ uuid: '$U.wordPP', type: 'd', drop: true }], /requires a d tag/],
  ]) {
    const out = runCase({ route, safetyOn: false, migrateMode: 'ord-and-fw', patch });
    assertInvalidEvent(out, re, `migrate with ${label} on the last node`);
    assert(out.res.body.error.includes('primary property for words'), `migrate with ${label}: the error names the node; got ${show(out.res.body.error)}`);
  }
});

test('RR10: of the six routes the graph operations replace, add-subset, set-slug and POST /api/tapestry-key/:key are closed, and enumerate, link-concepts and set-json-tag are open and do their write', () => {
  const answers = {};
  for (const [name, route, body] of [
    ['add-subset', '/api/normalize/add-subset', { parentUuid: '$U.noteSup', name: 'New Subset' }],
    ['set-slug', '/api/normalize/set-slug', { concept: 'note', slug: 'note-new' }],
    ['tapestry-key/:key', '/api/tapestry-key/key-ord-elem', { data: { note: { body: 'changed' } } }],
    ['enumerate', '/api/normalize/enumerate', { enumeratingConcept: 'project', property: 'body', targetConcept: 'note' }],
    ['link-concepts', '/api/normalize/link-concepts', { parent: 'project', child: 'note' }],
    ['set-json-tag', '/api/normalize/set-json-tag', { uuid: '$U.ordElem', json: { note: { body: 'changed' } } }],
  ]) {
    const out = runCase({ route, safetyOn: true, body });
    answers[name] = out.res.status === 410 ? 'closed' : out.res.status === 200 && out.res.body.success && out.publishedDelta === 1 && out.writesDelta > 0 ? 'open' : `${out.res.status} ${show(out.res.body)}`;
  }
  const want = { 'add-subset': 'closed', 'set-slug': 'closed', 'tapestry-key/:key': 'closed', enumerate: 'open', 'link-concepts': 'open', 'set-json-tag': 'open' };
  assert(show(answers) === show(want), `A change that closes or opens one of these also changes record 0006, openapi.yaml, the catalog and BIBLE.md. Expected ${show(want)}; got ${show(answers)}`);
});

/** The links the call put in, and that it took none out. */
function madeLinks(out, label) {
  const gone = out.before.links.filter((l) => !out.after.links.includes(l));
  assert(gone.length === 0, `${label}: no link is taken out; got ${show(gone)}`);
  return out.after.links.filter((l) => !out.before.links.includes(l));
}
/** The relationship record among the published events for a link of `type`, as [nodeFrom, nodeTo]. */
const recordsOf = (out, type) => out.published
  .filter((e) => e.tags.some((t) => t[0] === 'relationshipType' && t[1] === type))
  .map((e) => ['nodeFrom', 'nodeTo'].map((k) => e.tags.find((t) => t[0] === k)[1]));

test('RR11: link-concepts asks the link lock before it signs, publishes or writes, and links two concepts it may link', () => {
  const route = '/api/normalize/link-concepts';
  const fw = { route, body: { parent: 'word', child: 'set' } };
  const on = runCase({ ...fw, safetyOn: true });
  assertRefused409(on, 'link two firmware concepts on');
  assert(on.res.body.code === 'firmware-link', `link two firmware concepts on: expected firmware-link, got ${show(on.res.body)}`);
  assertAllowed200(runCase({ ...fw, safetyOn: false }), 'link two firmware concepts off');

  // A link an install made for a community reference, whose set end is another author's.
  const ref = { route, body: { parent: 'word', child: 'curated' }, patch: [{ uuid: '$U.curatorHeader', type: 'names', value: 'curated' }], graph: { link: [['IS_THE_CONCEPT_FOR', 'curatorHeader', 'curatorSup']] } };
  assertRefused409(runCase({ ...ref, safetyOn: true }), 'link a community reference on');
  assertAllowed200(runCase({ ...ref, safetyOn: false }), 'link a community reference off');

  // The installed-firmware record at either end.
  const asSuperset = { unlink: [['IS_THE_CONCEPT_FOR', 'projHeader', 'projSup']], link: [['IS_THE_CONCEPT_FOR', 'projHeader', 'record']], label: [['record', 'Superset']] };
  for (const safetyOn of [true, false]) {
    for (const body of [{ parent: 'project', child: 'note' }, { parent: 'note', child: 'project' }]) {
      const out = runCase({ route, safetyOn, graph: asSuperset, body });
      assertRefused409(out, `link the record, ${show(body)} safety=${safetyOn}`);
      assert(out.res.body.code === (safetyOn ? 'firmware-node' : 'firmware-record'), `link the record safety=${safetyOn}: got ${show(out.res.body)}`);
    }
    const unl = runCase({ route, safetyOn, listMode: 'unlisted', body: { parent: 'project', child: 'note' } });
    assertRefused409(unl, `link with no installed list safety=${safetyOn}`);
    assert(unl.res.body.code === 'firmware-unlisted', `link with no installed list: got ${show(unl.res.body)}`);
  }

  for (const [parent, child, from, to] of [['project', 'note', 'projSup', 'noteSup'], ['word', 'note', 'wordSup', 'noteSup']]) {
    const out = runCase({ route, safetyOn: true, body: { parent, child } });
    assertAllowed200(out, `link ${child} under ${parent}`);
    assert(show(madeLinks(out, `link ${child} under ${parent}`)) === show([`${out.U[from]} IS_A_SUPERSET_OF ${out.U[to]}`]), `the one link is made; got ${show(madeLinks(out, ''))}`);
    assert(out.publishedDelta === 1 && show(recordsOf(out, 'IS_A_SUPERSET_OF')) === show([[out.U[from], out.U[to]]]), `its record is published; got ${show(out.published)}`);
  }

  const repeat = runCase({ route, safetyOn: true, graph: { link: [['IS_A_SUPERSET_OF', 'projSup', 'noteSup']] }, body: { parent: 'project', child: 'note' } });
  assert(repeat.res.status === 200 && repeat.res.body.success === false && /already a superset/.test(repeat.res.body.error) && repeat.signingsDelta === 0 && repeat.writesDelta === 0,
    `a link that is there is answered as before, with nothing written; got ${show(repeat.res.body)}`);
  assertInvalidEvent(runCase({ route, safetyOn: true, graph: { noAddress: ['noteSup'] }, body: { parent: 'project', child: 'note' } }), /must be a string \(tag "nodeTo"\)/, 'link a superset with no address');
});

test('RR12: enumerate asks the firmware locks about the property, its concept and both ends before it signs, publishes or writes', () => {
  const route = '/api/normalize/enumerate';
  const existing = { enumeratingConcept: 'project', property: 'body', targetConcept: 'note' };
  const created = { enumeratingConcept: 'project', property: 'owner', targetConcept: 'note', createProperty: true };
  const underWord = [['IS_THE_PRIMARY_PROPERTY_FOR', 'wordPP', 'wordHeader']];
  for (const [label, spec, code] of [
    ["one of firmware's properties", { body: { ...existing, property: 'primary property for words' } }, 'firmware-node'],
    ['an ordinary property of a firmware concept', { body: existing, graph: { unlink: [['IS_THE_PRIMARY_PROPERTY_FOR', 'notePP', 'noteHeader'], ...underWord], link: [['IS_THE_PRIMARY_PROPERTY_FOR', 'notePP', 'wordHeader']] } }, 'firmware-concept'],
    ['a new property under a firmware primary property', { body: { ...created, targetConcept: 'word' } }, null],
    ['a new property under an ordinary primary property of a firmware concept', { body: { ...created, targetConcept: 'word' }, graph: { unlink: underWord, link: [['IS_THE_PRIMARY_PROPERTY_FOR', 'mixedSchemaPP', 'wordHeader']] } }, 'firmware-concept'],
    ["a new property at one of firmware's addresses", { body: created, fwChild: { name: 'owner', parent: 'notePP' } }, 'firmware-node'],
  ]) {
    const on = runCase({ route, safetyOn: true, ...spec });
    assertRefused409(on, `enumerate ${label} on`);
    if (code) assert(on.res.body.code === code, `enumerate ${label} on: expected ${code}, got ${show(on.res.body)}`);
    assertAllowed200(runCase({ route, safetyOn: false, ...spec }), `enumerate ${label} off`);
  }

  const asSuperset = { unlink: [['IS_THE_CONCEPT_FOR', 'projHeader', 'projSup']], link: [['IS_THE_CONCEPT_FOR', 'projHeader', 'record']], label: [['record', 'Superset']] };
  for (const safetyOn of [true, false]) {
    for (const [label, spec] of [
      ['the record as the property', { body: { ...existing, property: 'installed-firmware' } }],
      ['the record as the source', { body: existing, graph: asSuperset }],
      ['the record as the source of a new property', { body: created, graph: asSuperset }],
    ]) {
      const out = runCase({ route, safetyOn, ...spec });
      assertRefused409(out, `enumerate ${label} safety=${safetyOn}`);
      assert(out.res.body.code === (safetyOn ? 'firmware-node' : 'firmware-record'), `enumerate ${label} safety=${safetyOn}: got ${show(out.res.body)}`);
    }
    for (const body of [existing, created]) {
      const unl = runCase({ route, safetyOn, listMode: 'unlisted', body });
      assertRefused409(unl, `enumerate with no installed list safety=${safetyOn}`);
      assert(unl.res.body.code === 'firmware-unlisted', `enumerate with no installed list: got ${show(unl.res.body)}`);
    }
  }
});

test('RR13: enumerate checks both of its events before the first is signed, so a new property is never left without its link, and writes the link and the property it answers', () => {
  const route = '/api/normalize/enumerate';
  const existing = { enumeratingConcept: 'project', property: 'body', targetConcept: 'note' };
  const created = { enumeratingConcept: 'project', property: 'owner', targetConcept: 'note', createProperty: true };
  for (const [label, spec, re] of [
    ['a source with no address, for a new property', { body: created, graph: { noAddress: ['projSup'] } }, /must be a string \(tag "nodeFrom"\)/],
    ['a source with no address', { body: existing, graph: { noAddress: ['projSup'] } }, /must be a string \(tag "nodeFrom"\)/],
    ['a property with no address', { body: existing, graph: { noAddress: ['noteProp'] } }, /must be a string \(tag "nodeTo"\)/],
    ['a property type that is a number', { body: { ...created, propertyType: 5 } }, /must be a string \(tag "type"\)/],
  ]) assertInvalidEvent(runCase({ route, safetyOn: true, ...spec }), re, `enumerate with ${label}`);

  const linked = runCase({ route, safetyOn: true, body: existing });
  assertAllowed200(linked, 'enumerate a property');
  assert(show(madeLinks(linked, 'enumerate a property')) === show([`${linked.U.projSup} ENUMERATES ${linked.U.noteProp}`]), `the one link is made; got ${show(madeLinks(linked, ''))}`);
  assert(linked.publishedDelta === 1 && show(recordsOf(linked, 'ENUMERATES')) === show([[linked.U.projSup, linked.U.noteProp]]), `its record is published; got ${show(linked.published)}`);

  const made = runCase({ route, safetyOn: true, body: created });
  assertAllowed200(made, 'enumerate a new property');
  const prop = made.res.body.property.uuid;
  assert(show(madeLinks(made, 'enumerate a new property')) === show([`${prop} IS_A_PROPERTY_OF ${made.U.notePP}`, `${made.U.projSup} ENUMERATES ${prop}`].sort()), `the property hangs under the primary property and is linked; got ${show(madeLinks(made, ''))}`);
  assert(made.publishedDelta === 2 && made.signingsDelta === 2 && show(recordsOf(made, 'ENUMERATES')) === show([[made.U.projSup, prop]]), `the property's event and the link's record are published; got ${show(made.published)}`);
  assert(show(made.after.tags[prop]) === show(made.published[0].tags) && made.published[0].tags.some((t) => t[0] === 'name' && t[1] === 'owner'), `the property holds its event's tags; got ${show(made.after.tags[prop])}`);

  const repeat = runCase({ route, safetyOn: true, body: existing, graph: { link: [['ENUMERATES', 'projSup', 'noteProp']] } });
  assert(repeat.res.status === 200 && repeat.res.body.success === false && /already exists/.test(repeat.res.body.error) && repeat.signingsDelta === 0 && repeat.writesDelta === 0,
    `a link that is there is answered as before, with nothing written; got ${show(repeat.res.body)}`);
});

test('RR14: a successful fork writes the node it signed, and each of the node\'s links with the fork in its place, at the end the node held', () => {
  const out = runCase({
    route: '/api/normalize/fork-node', safetyOn: true, body: { name: 'Fork Last Locked', editTags: { d: 'my-fork' } },
    // The second record has the node at its other end.
    patch: [{ uuid: '39999:$TA:rel-2-rec', type: 'nodeTo', value: '$U.forkLastLocked' }, { uuid: '39999:$TA:rel-2-rec', type: 'nodeFrom', value: '$U.ordElem' }],
  });
  assertAllowed200(out, 'fork with a link at each end');
  const { U } = out;
  const fork = out.res.body.fork.uuid;
  const want = [`${fork} RELATED_TO ${U.forkTargetOrd}`, `${U.ordElem} RELATED_TO ${fork}`, `${U.forkLastLocked} PROVIDED_THE_TEMPLATE_FOR ${fork}`];
  assert(show(madeLinks(out, 'fork')) === show([...want].sort()), `the fork's links in the graph; expected ${show(want)}, got ${show(madeLinks(out, ''))}`);
  assert(show(recordsOf(out, 'RELATED_TO')) === show([[fork, U.forkTargetOrd], [U.ordElem, fork]]) && show(recordsOf(out, 'PROVIDED_THE_TEMPLATE_FOR')) === show([[U.forkLastLocked, fork]]),
    `the same links in the published records; got ${show(out.published)}`);
  assert(show(out.after.tags[fork]) === show(out.published[0].tags) && show([...out.published[0].tags].sort()) === show([['d', 'my-fork'], ['name', 'Fork Last Locked'], ['z', U.noteHeader]]),
    `the fork holds the node's tags with its own d; got ${show(out.after.tags[fork])}`);
  assert(show(out.after.tags[U.forkLastLocked]) === show(out.before.tags[U.forkLastLocked]), 'the node forked keeps its tags');
});

test('RR15: a successful migration changes the z tag that names the property concept to primary-property\'s, in the event and in the graph, and no other tag', () => {
  const out = runCase({ route: '/api/normalize/migrate-primary-property-ztags', safetyOn: true, migrateMode: 'ord-only' });
  assertAllowed200(out, 'migrate one node');
  const { U } = out;
  const sorted = (tags) => tags.map((t) => show(t)).sort().join();
  const want = out.before.tags[U.notePP].map((t) => (t[0] === 'z' ? ['z', U.ppHeader] : t));
  assert(out.before.tags[U.notePP].some((t) => t[0] === 'z' && t[1] === U.propHeader), 'before, it names the property concept');
  assert(sorted(out.after.tags[U.notePP]) === sorted(want), `the graph holds the new z and every other tag as it was; got ${show(out.after.tags[U.notePP].map((t) => t.slice(0, 2)))}`);
  assert(out.publishedDelta === 1 && sorted(out.published[0].tags) === sorted(want), `the published event holds the same; got ${show(out.published)}`);
  const others = (g) => show(Object.entries(g.tags).filter(([uuid]) => uuid !== U.notePP));
  assert(others(out.after) === others(out.before), 'no other node changes');
});

async function run() {
  let pass = 0, fail = 0;
  try {
    for (const [name, fn] of tests) {
      try {
        await fn();
        console.log(`  PASS  ${name}`);
        pass++;
      } catch (err) {
        console.log(`  FAIL  ${name}`);
        console.log(`        ${err && err.message ? err.message : err}`);
        fail++;
      }
    }
  } finally {
    if (tmpChild) { try { fs.unlinkSync(tmpChild); } catch {} }
  }
  console.log(`\napi-routes-firmware-locks-relationships-and-retirements: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail ? 1 : 0));
}

module.exports = { run };
