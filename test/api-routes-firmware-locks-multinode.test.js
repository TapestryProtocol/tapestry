'use strict';
/**
 * Multi-node normalize routes and set/link routes outside the operations list
 * (ADR firmware-safety-switch/0006): pre-check every target node before the first write,
 * enforce item & set checks on add-to-set, and enforce link/membership locks on
 * prune-superset-edges, create-set, apply-enumerations, and wire-implicit-elements.
 *
 * Stack-free: every case runs in an isolated child process over test/helpers/cypherEngine.js,
 * an in-memory strfry capture, an in-memory LMDB map, and a temp TAPESTRY_SETTINGS_PATH.
 *
 *   MN1  POST /api/normalize/json & POST /api/normalize/skeleton: refuse firmware concepts (on),
 *        allow (off) and ordinary concepts (on), and refuse BEFORE the first write when only
 *        the last node to be rewritten is locked.
 *   MN2  POST /api/normalize/generate-property-tree & POST /api/normalize/create-property: same
 *        matrix including concept where only the last node (property tree graph) is locked.
 *   MN3  POST /api/normalize/add-node-as-element: refuses firmware concept graph (before
 *        HAS_ELEMENT write) and record (on & off); allows safety off, ordinary concept, and
 *        requests carrying the internal install mark.
 *   MN4  POST /api/normalize/add-to-set: checks BOTH item and set (record refused on & off for
 *        either; firmware item refused on; firmware-made set follows membership lock on;
 *        ordinary item + ordinary set allowed on; safety off opens firmware except record).
 *   MN5  POST /api/normalize/prune-superset-edges & POST /api/normalize/create-set: enforce
 *        firmware link/membership/node locks (on) and record lock (on & off); allow ordinary
 *        operations, safety off (except record), and create-set with internal install mark.
 *   MN6  POST /api/normalize/apply-enumerations & POST /api/normalize/wire-implicit-elements:
 *        enforce firmware link/schema/membership locks (on) and record lock (on & off); allow
 *        ordinary concepts, safety off (except record), and requests with internal install mark.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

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
const OWNER_PUB = 'aa'.repeat(32);

const U = {
  record: '39999:' + TA_PUB + ':installed-firmware',
  wordHeader: '39998:' + TA_PUB + ':word',
  wordSup: '39999:' + TA_PUB + ':word-superset',
  wordSchema: '39999:' + TA_PUB + ':word-schema',
  wordPP: '39999:' + TA_PUB + ':word-primary-property',
  wordProps: '39999:' + TA_PUB + ':word-properties',
  wordCore: '39999:' + TA_PUB + ':word-core-nodes-graph',
  wordCG: '39999:' + TA_PUB + ':word-concept-graph',
  wordPTG: '39999:' + TA_PUB + ':word-property-tree-graph',
  propHeader: '39998:' + TA_PUB + ':property',
  propSup: '39999:' + TA_PUB + ':property-superset',
  setHeader: '39998:' + TA_PUB + ':set',
  relHeader: '39998:' + TA_PUB + ':relationship',
  fwSet: '39999:' + TA_PUB + ':fw-sample-set',
  fwSubSet: '39999:' + TA_PUB + ':fw-sample-subset',
  fwElem: '39999:' + TA_PUB + ':fw-sample-elem',
  fwImplicitElem: '39999:' + TA_PUB + ':fw-implicit-elem',
  // Ordinary concept "note"
  noteHeader: '39998:' + TA_PUB + ':note',
  noteSup: '39999:' + TA_PUB + ':note-superset',
  noteSchema: '39999:' + TA_PUB + ':note-schema',
  notePP: '39999:' + TA_PUB + ':note-primary-property',
  noteCore: '39999:' + TA_PUB + ':note-core-nodes-graph',
  noteCG: '39999:' + TA_PUB + ':note-concept-graph',
  notePTG: '39999:' + TA_PUB + ':note-property-tree-graph',
  ordSet: '39999:' + TA_PUB + ':ord-sample-set',
  ordSubSet: '39999:' + TA_PUB + ':ord-sample-subset',
  ordElem: '39999:' + TA_PUB + ':ord-sample-elem',
  ordElem2: '39999:' + TA_PUB + ':ord-sample-elem-2',
  ordImplicitElem: '39999:' + TA_PUB + ':ord-implicit-elem',
  // Ordinary concept "trap" whose LAST node (property-tree-graph) is a firmware node!
  trapHeader: '39998:' + TA_PUB + ':trap',
  trapSup: '39999:' + TA_PUB + ':trap-superset',
  trapSchema: '39999:' + TA_PUB + ':trap-schema',
  trapPP: '39999:' + TA_PUB + ':trap-primary-property',
  trapCore: '39999:' + TA_PUB + ':trap-core-nodes-graph',
  trapCG: '39999:' + TA_PUB + ':trap-concept-graph',
  // Ordinary concept "skel" missing all skeleton nodes, whose last skeleton node (skel-property-tree-graph) is listed as firmware!
  skelHeader: '39998:' + TA_PUB + ':skel',
  skelPTGLocked: '39999:' + TA_PUB + ':skel-property-tree-graph',
  // Ordinary concept "skelfresh" missing all skeleton nodes (none locked)
  skelFreshHeader: '39998:' + TA_PUB + ':skelfresh',
  // Ordinary concept "fwskel" whose header IS firmware and is missing skeleton nodes
  fwSkelHeader: '39998:' + TA_PUB + ':fwskel',
  // Ordinary concept "trapcg" whose concept-graph IS a firmware node (for add-node-as-element last-node check)
  trapCgHeader: '39998:' + TA_PUB + ':trapcg',
  trapCgSup: '39999:' + TA_PUB + ':trapcg-superset',
};

function signEv(privHex, tpl) {
  return nt.finalizeEvent({ created_at: 1700001000, content: '', ...tpl }, Uint8Array.from(Buffer.from(privHex, 'hex')));
}

function buildState() {
  const state = { nodes: [], rels: [], nextEid: 1 };
  const byUuid = new Map();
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
    const rec = { eid: id, key, uuid: props.uuid };
    byUuid.set(props.uuid, rec);
    return rec;
  };
  const addRel = (type, from, to, props = {}) => state.rels.push({ eid: state.nextEid++, type, from: from.eid, to: to.eid, props });

  const fwNodes = [
    U.wordHeader, U.wordSup, U.wordSchema, U.wordPP, U.wordProps, U.wordCore, U.wordCG, U.wordPTG,
    U.propHeader, U.propSup, U.setHeader, U.relHeader,
    U.fwSet, U.fwSubSet, U.fwElem, U.fwImplicitElem,
    U.skelPTGLocked, U.fwSkelHeader,
  ];
  const fwRels = [
    { nodeFrom: { slug: U.wordSup }, relationshipType: { slug: 'IS_A_SUPERSET_OF' }, nodeTo: { slug: U.fwSet } },
    { nodeFrom: { slug: U.wordSup }, relationshipType: { slug: 'IS_A_SUPERSET_OF' }, nodeTo: { slug: U.fwSubSet } },
    { nodeFrom: { slug: U.fwSet }, relationshipType: { slug: 'IS_A_SUPERSET_OF' }, nodeTo: { slug: U.fwSubSet } },
    { nodeFrom: { slug: U.wordSup }, relationshipType: { slug: 'HAS_ELEMENT' }, nodeTo: { slug: U.fwElem } },
    { nodeFrom: { slug: U.fwSet }, relationshipType: { slug: 'HAS_ELEMENT' }, nodeTo: { slug: U.fwElem } },
  ];
  const recJson = {
    word: { slug: 'graph--installed-firmware', name: 'graph: installed firmware', wordTypes: ['word', 'graph'] },
    installedFirmware: { version: '1.0.0', at: '2026-12-23T00:00:00.000Z', references: [] },
    graph: {
      graphType: 'graph',
      nodes: fwNodes.map((u) => ({ slug: u, uuid: u })),
      relationships: fwRels,
    },
  };
  addNode(['ListItem', 'Set', 'TapestryNode'], { uuid: U.record, kind: 39999, pubkey: TA_PUB, name: 'installed firmware', tapestryValue: 'installed firmware', created_at: 1700000001, installed: JSON.stringify({ version: '1.0.0' }) }, [
    ['d', 'installed-firmware'], ['name', 'installed firmware'], ['json', JSON.stringify(recJson)],
  ]);

  const makeSchemaJson = (key) => JSON.stringify({
    word: { slug: key + '-schema', name: key + ' schema', wordTypes: ['word', 'validationTool', 'jsonSchema'] },
    jsonSchema: {
      type: 'object',
      properties: {
        [key]: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Title' },
            tagChoice: { type: 'string', description: 'Choice' },
          },
          required: ['title'],
        },
      },
    },
  });

  // Firmware concept: word
  const nWord = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.wordHeader, id: '11'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'word', slug: 'word', created_at: 1700000002 }, [['d', 'word'], ['names', 'word', 'words'], ['slug', 'word']]);
  const nWordSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.wordSup, id: '12'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'words', created_at: 1700000003 }, [['d', 'word-superset'], ['name', 'words']]);
  const nWordSch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.wordSchema, id: '13'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'word schema', created_at: 1700000004 }, [['d', 'word-schema'], ['name', 'word schema'], ['json', makeSchemaJson('word')]]);
  const nWordPP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.wordPP, id: '14'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'word primary property', created_at: 1700000005 }, [['d', 'word-primary-property'], ['name', 'word primary property'], ['json', JSON.stringify({ property: { key: 'word', type: 'object', properties: {} } })]]);
  const nWordCore = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.wordCore, id: '15'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'word core graph', created_at: 1700000006 }, [['d', 'word-core-nodes-graph'], ['name', 'word core graph']]);
  const nWordCG = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.wordCG, id: '16'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'word concept graph', created_at: 1700000007 }, [['d', 'word-concept-graph'], ['name', 'word concept graph']]);
  const nWordPTG = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.wordPTG, id: '17'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'word property tree graph', created_at: 1700000008 }, [['d', 'word-property-tree-graph'], ['name', 'word property tree graph']]);
  addRel('IS_THE_CONCEPT_FOR', nWord, nWordSup);
  addRel('IS_THE_JSON_SCHEMA_FOR', nWordSch, nWord);
  addRel('IS_THE_PRIMARY_PROPERTY_FOR', nWordPP, nWord);
  addRel('IS_A_PROPERTY_OF', nWordPP, nWordSch);
  addRel('IS_THE_CORE_NODES_GRAPH_FOR', nWordCore, nWord);
  addRel('IS_THE_CONCEPT_GRAPH_FOR', nWordCG, nWord);
  addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', nWordPTG, nWord);

  const nProp = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.propHeader, id: '18'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'property', slug: 'property', created_at: 1700000009 }, [['d', 'property'], ['names', 'property', 'properties']]);
  const nPropSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.propSup, id: '19'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'properties', created_at: 1700000010 }, [['d', 'property-superset'], ['name', 'properties']]);
  addRel('IS_THE_CONCEPT_FOR', nProp, nPropSup);

  const nFwSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.fwSet, id: '1a'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'FW Set', created_at: 1700000011 }, [['d', 'fw-sample-set'], ['name', 'FW Set']]);
  const nFwSubSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.fwSubSet, id: '1b'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'FW SubSet', created_at: 1700000012 }, [['d', 'fw-sample-subset'], ['name', 'FW SubSet']]);
  const nFwElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.fwElem, id: '1c'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'FW Elem', created_at: 1700000013 }, [['d', 'fw-sample-elem'], ['name', 'FW Elem'], ['z', U.wordHeader]]);
  const nFwImp = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.fwImplicitElem, id: '1d'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'FW Implicit', created_at: 1700000014 }, [['d', 'fw-implicit-elem'], ['name', 'FW Implicit'], ['z', U.wordHeader]]);
  addRel('IS_A_SUPERSET_OF', nWordSup, nFwSet);
  addRel('IS_A_SUPERSET_OF', nWordSup, nFwSubSet);
  addRel('IS_A_SUPERSET_OF', nFwSet, nFwSubSet);
  addRel('HAS_ELEMENT', nWordSup, nFwElem);
  addRel('HAS_ELEMENT', nFwSet, nFwElem);
  addRel('ENUMERATES', nWordSup, nWordSch, { sourcePath: 'word.slug', destinationPath: 'word.tagChoice' });

  // Ordinary concept: note
  const nNote = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.noteHeader, id: '21'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'note', slug: 'note', created_at: 1700000020 }, [['d', 'note'], ['names', 'note', 'notes'], ['slug', 'note']]);
  const nNoteSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.noteSup, id: '22'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'notes', created_at: 1700000021 }, [['d', 'note-superset'], ['name', 'notes']]);
  const nNoteSch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.noteSchema, id: '23'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'note schema', created_at: 1700000022 }, [['d', 'note-schema'], ['name', 'note schema'], ['json', makeSchemaJson('note')]]);
  const nNotePP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.notePP, id: '24'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'note primary property', created_at: 1700000023 }, [['d', 'note-primary-property'], ['name', 'note primary property'], ['json', JSON.stringify({ property: { key: 'note', type: 'object', properties: {} } })]]);
  const nNoteCore = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.noteCore, id: '25'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'note core graph', created_at: 1700000024 }, [['d', 'note-core-nodes-graph'], ['name', 'note core graph']]);
  const nNoteCG = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.noteCG, id: '26'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'note concept graph', created_at: 1700000025 }, [['d', 'note-concept-graph'], ['name', 'note concept graph']]);
  const nNotePTG = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.notePTG, id: '27'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'note property tree graph', created_at: 1700000026 }, [['d', 'note-property-tree-graph'], ['name', 'note property tree graph']]);
  addRel('IS_THE_CONCEPT_FOR', nNote, nNoteSup);
  addRel('IS_THE_JSON_SCHEMA_FOR', nNoteSch, nNote);
  addRel('IS_THE_PRIMARY_PROPERTY_FOR', nNotePP, nNote);
  addRel('IS_A_PROPERTY_OF', nNotePP, nNoteSch);
  addRel('IS_THE_CORE_NODES_GRAPH_FOR', nNoteCore, nNote);
  addRel('IS_THE_CONCEPT_GRAPH_FOR', nNoteCG, nNote);
  addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', nNotePTG, nNote);

  const nOrdSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.ordSet, id: '28'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Set', created_at: 1700000027 }, [['d', 'ord-sample-set'], ['name', 'Ord Set']]);
  const nOrdSubSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.ordSubSet, id: '29'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord SubSet', created_at: 1700000028 }, [['d', 'ord-sample-subset'], ['name', 'Ord SubSet']]);
  const nOrdElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.ordElem, id: '2a'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Elem', created_at: 1700000029 }, [['d', 'ord-sample-elem'], ['name', 'Ord Elem'], ['z', U.noteHeader]]);
  const nOrdElem2 = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.ordElem2, id: '2b'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Elem 2', created_at: 1700000030 }, [['d', 'ord-sample-elem-2'], ['name', 'Ord Elem 2']]);
  const nOrdImp = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.ordImplicitElem, id: '2c'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Implicit', created_at: 1700000031 }, [['d', 'ord-implicit-elem'], ['name', 'Ord Implicit'], ['z', U.noteHeader]]);
  addRel('IS_A_SUPERSET_OF', nNoteSup, nOrdSet);
  addRel('IS_A_SUPERSET_OF', nNoteSup, nOrdSubSet);
  addRel('IS_A_SUPERSET_OF', nOrdSet, nOrdSubSet);
  addRel('HAS_ELEMENT', nNoteSup, nOrdElem);
  addRel('HAS_ELEMENT', nOrdSet, nOrdElem);
  addRel('ENUMERATES', nNoteSup, nNoteSch, { sourcePath: 'word.slug', destinationPath: 'note.tagChoice' });

  // Ordinary concept "trap" whose LAST node (property-tree-graph) points to firmware nWordPTG!
  const nTrap = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.trapHeader, id: '31'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'trap', slug: 'trap', created_at: 1700000040 }, [['d', 'trap'], ['names', 'trap', 'traps'], ['slug', 'trap']]);
  const nTrapSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.trapSup, id: '32'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'traps', created_at: 1700000041 }, [['d', 'trap-superset'], ['name', 'traps']]);
  const nTrapSch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.trapSchema, id: '33'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'trap schema', created_at: 1700000042 }, [['d', 'trap-schema'], ['name', 'trap schema'], ['json', makeSchemaJson('trap')]]);
  const nTrapPP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.trapPP, id: '34'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'trap primary property', created_at: 1700000043 }, [['d', 'trap-primary-property'], ['name', 'trap primary property'], ['json', JSON.stringify({ property: { key: 'trap', type: 'object', properties: {} } })]]);
  const nTrapCore = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.trapCore, id: '35'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'trap core graph', created_at: 1700000044 }, [['d', 'trap-core-nodes-graph'], ['name', 'trap core graph']]);
  const nTrapCG = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.trapCG, id: '36'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'trap concept graph', created_at: 1700000045 }, [['d', 'trap-concept-graph'], ['name', 'trap concept graph']]);
  addRel('IS_THE_CONCEPT_FOR', nTrap, nTrapSup);
  addRel('IS_THE_JSON_SCHEMA_FOR', nTrapSch, nTrap);
  addRel('IS_THE_PRIMARY_PROPERTY_FOR', nTrapPP, nTrap);
  addRel('IS_A_PROPERTY_OF', nTrapPP, nTrapSch);
  addRel('IS_THE_CORE_NODES_GRAPH_FOR', nTrapCore, nTrap);
  addRel('IS_THE_CONCEPT_GRAPH_FOR', nTrapCG, nTrap);
  addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', nWordPTG, nTrap);

  // Skeleton test headers (missing all skeleton nodes)
  addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.skelHeader, id: '41'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'skel', slug: 'skel', created_at: 1700000050 }, [['d', 'skel'], ['names', 'skel', 'skels'], ['slug', 'skel']]);
  addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.skelFreshHeader, id: '42'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'skelfresh', slug: 'skelfresh', created_at: 1700000051 }, [['d', 'skelfresh'], ['names', 'skelfresh', 'skelfreshs'], ['slug', 'skelfresh']]);
  addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.fwSkelHeader, id: '43'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'fwskel', slug: 'fwskel', created_at: 1700000052 }, [['d', 'fwskel'], ['names', 'fwskel', 'fwskels'], ['slug', 'fwskel']]);

  // trapcg: ordinary concept whose concept-graph IS firmware nWordCG!
  const nTrapCg = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.trapCgHeader, id: '51'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'trapcg', slug: 'trapcg', created_at: 1700000060 }, [['d', 'trapcg'], ['names', 'trapcg', 'trapcgs'], ['slug', 'trapcg']]);
  const nTrapCgSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.trapCgSup, id: '52'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'trapcgs', created_at: 1700000061 }, [['d', 'trapcg-superset'], ['name', 'trapcgs']]);
  addRel('IS_THE_CONCEPT_FOR', nTrapCg, nTrapCgSup);
  addRel('IS_THE_CONCEPT_GRAPH_FOR', nWordCG, nTrapCg);

  return { state, byUuid };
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

  const { state, byUuid } = buildState();
  let neo4jWrites = 0;
  const adaptCypher = (q) => String(q)
    .replace(
      /MATCH\\s+p\\s*=\\s*(\\([\\s\\S]*?\\))\\s+RETURN\\s+count\\s*\\(\\s*p\\s*\\)\\s+AS\\s+(\\w+)/i,
      'MATCH $1 RETURN count(*) AS $2',
    )
    .replace(/\\(desc:NostrEventTag/g, '(descr:NostrEventTag')
    .replace(/\\bdesc\\.value\\b/g, 'descr.value');
  const runCypher = async (q, p = {}) => E.run(state, adaptCypher(q), p || {}, { write: false }).rows;
  const writeCypher = async (q, p = {}) => { neo4jWrites++; return E.run(state, adaptCypher(q), p || {}, { write: true }).rows; };
  const writeStatements = async (stmts) => {
    const out = [];
    for (const s of stmts) {
      neo4jWrites++;
      out.push(E.run(state, adaptCypher(typeof s === 'string' ? s : s.cypher), typeof s === 'string' ? {} : (s.params || {}), { write: true }).rows);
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
  opsGraph.writeTransaction = async (fn) => fn({ read: runCypher, run: async (q, p) => { neo4jWrites++; return E.run(state, adaptCypher(q), p || {}, { write: true }); } });
  stubModule(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
    getOwnerAssistantKeys: async () => ({ privkey: TA_PRIV, pubkey: TA_PUB }),
    getOwnerAssistantPubkey: () => TA_PUB,
  });

  const lmdb = new Map();
  lmdb.set(byUuid.get(U.fwElem).key, { updatedAt: 1700000000, data: { word: { slug: 'fw-elem-val' } } });
  lmdb.set(byUuid.get(U.ordElem).key, { updatedAt: 1700000000, data: { word: { slug: 'ord-elem-val' } } });
  stubModule(require.resolve(path.join(ROOT, 'src/lib/tapestry-store')), {
    get: (k) => lmdb.get(k) || null,
    put: async (k, data) => { const e = { updatedAt: 1700000000, data }; lmdb.set(k, e); return e; },
    remove: async (k) => lmdb.delete(k), stats: () => ({ entries: lmdb.size }), listKeys: () => [...lmdb.keys()], close: async () => {}, getDb: () => null,
  });

  const publishedEvents = [];
  const relayEvents = new Map();
  const seedRelay = (dTag, name) => {
    const ev = signEv(TA_PRIV, { kind: 39999, tags: [['d', dTag], ['name', name]] });
    relayEvents.set('39999:' + TA_PUB + ':' + dTag, ev);
  };
  seedRelay('fw-sample-elem', 'FW Elem');
  seedRelay('ord-sample-elem-2', 'Ord Elem 2');
  seedRelay('installed-firmware', 'installed firmware');

  childProcess.exec = function fakeExec(cmd, opts, cb) {
    if (typeof opts === 'function') { cb = opts; opts = {}; }
    const s = String(cmd || '').trim();
    if (s.startsWith('strfry import')) {
      const stdin = new EventEmitter();
      let buf = '';
      stdin.write = (c) => { buf += String(c); return true; };
      stdin.end = (c) => {
        if (c) buf += String(c);
        for (const line of buf.split('\\n')) { if (line.trim()) publishedEvents.push(JSON.parse(line)); }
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
  await registerNormalizeRoutes(app);

  function callApp(urlStr, body = {}, { asInstall = false } = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(urlStr, 'http://localhost');
      const req = {
        method: 'POST', url: url.pathname + url.search, path: url.pathname,
        query: Object.fromEntries(url.searchParams), params: {}, body,
        headers: { 'content-type': 'application/json' },
        get: (h) => (h.toLowerCase() === 'content-type' ? 'application/json' : undefined),
        connection: { remoteAddress: '127.0.0.1' }, socket: { remoteAddress: '127.0.0.1' }, ip: '127.0.0.1',
        session: { authenticated: true, pubkey: OWNER_PUB }, app,
      };
      const unmark = asInstall ? require(path.join(ROOT, 'src/lib/routeFirmwareLock')).markInstallRequest(req) : () => {};
      const res = new EventEmitter();
      res.statusCode = 200; res._headers = {};
      res.status = (c) => { res.statusCode = c; return res; };
      res.set = (k, v) => { res._headers[k] = v; return res; };
      res.setHeader = (k, v) => { res._headers[k] = v; return res; };
      res.getHeader = (k) => res._headers[k];
      res.json = (d) => { unmark(); resolve({ status: res.statusCode, body: d }); };
      res.send = (d) => res.json(d);
      app.handle(req, res, (err) => { unmark(); if (err) reject(err); else resolve({ status: 404, body: { success: false } }); });
    });
  }

  const resolveBody = (b) => JSON.parse(JSON.stringify(b), (_k, v) => (typeof v === 'string' && v.startsWith('$U.') ? U[v.slice(3)] : v));
  const beforePub = publishedEvents.length, beforeW = neo4jWrites;
  const res = await callApp(spec.route, resolveBody(spec.body || {}), { asInstall: !!spec.asInstall });
  const out = {
    res,
    publishedDelta: publishedEvents.length - beforePub,
    writesDelta: neo4jWrites - beforeW,
  };
  process.stdout.write('\\n@@RESULT@@' + JSON.stringify(out) + '\\n');
}
main().catch((err) => { process.stdout.write('\\n@@RESULT@@' + JSON.stringify({ error: String(err && err.stack || err) }) + '\\n'); process.exitCode = 1; });
`;

function runChild(spec, { safetyOn = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mn-locks-'));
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

test('MN1: normalize/json and normalize/skeleton pre-check all targets before the first write (firmware concept, ordinary concept, and last-node-locked concept)', () => {
  // normalize/json: firmware concept 'word' -> 409 on, 200 off
  const jFwOn = runChild({ route: '/api/normalize/json', body: { concept: 'word' } }, { safetyOn: true });
  assert(jFwOn.res.status === 409 && jFwOn.publishedDelta === 0 && jFwOn.writesDelta === 0, `json firmware on: 409 & zero writes; got ${JSON.stringify(jFwOn)}`);
  const jFwOff = runChild({ route: '/api/normalize/json', body: { concept: 'word' } }, { safetyOn: false });
  assert(jFwOff.res.status === 200 && jFwOff.res.body.success === true, `json firmware off: 200; got ${JSON.stringify(jFwOff.res)}`);
  // normalize/json: ordinary concept 'note' -> 200 on
  const jOrdOn = runChild({ route: '/api/normalize/json', body: { concept: 'note' } }, { safetyOn: true });
  assert(jOrdOn.res.status === 200 && jOrdOn.res.body.success === true, `json ordinary on: 200; got ${JSON.stringify(jOrdOn.res)}`);
  // normalize/json: concept 'trap' where ONLY the last node (property-graph) is locked -> 409 BEFORE writing header/superset/schema/pp/core/class!
  const jTrap = runChild({ route: '/api/normalize/json', body: { concept: 'trap' } }, { safetyOn: true });
  assert(jTrap.res.status === 409 && jTrap.publishedDelta === 0 && jTrap.writesDelta === 0, `json last-node-locked: 409 & zero writes; got ${JSON.stringify(jTrap)}`);

  // normalize/skeleton: firmware concept 'fwskel' -> 409 on, 200 off
  const sFwOn = runChild({ route: '/api/normalize/skeleton', body: { concept: 'fwskel' } }, { safetyOn: true });
  assert(sFwOn.res.status === 409 && sFwOn.publishedDelta === 0 && sFwOn.writesDelta === 0, `skeleton firmware on: 409 & zero writes; got ${JSON.stringify(sFwOn)}`);
  const sFwOff = runChild({ route: '/api/normalize/skeleton', body: { concept: 'fwskel' } }, { safetyOn: false });
  assert(sFwOff.res.status === 200 && sFwOff.res.body.success === true, `skeleton firmware off: 200; got ${JSON.stringify(sFwOff.res)}`);
  // normalize/skeleton: ordinary 'skelfresh' -> 200 on
  const sOrdOn = runChild({ route: '/api/normalize/skeleton', body: { concept: 'skelfresh' } }, { safetyOn: true });
  assert(sOrdOn.res.status === 200 && sOrdOn.res.body.success === true, `skeleton ordinary on: 200; got ${JSON.stringify(sOrdOn.res)}`);
  // normalize/skeleton: concept 'skel' where ONLY the last skeleton node (skel-property-tree-graph) is locked -> 409 BEFORE creating superset/schema/etc!
  const sTrap = runChild({ route: '/api/normalize/skeleton', body: { concept: 'skel' } }, { safetyOn: true });
  assert(sTrap.res.status === 409 && sTrap.publishedDelta === 0 && sTrap.writesDelta === 0, `skeleton last-node-locked: 409 & zero writes; got ${JSON.stringify(sTrap)}`);
});

test('MN2: generate-property-tree and create-property pre-check all targets before the first write (firmware concept, ordinary concept, and last-node-locked concept)', () => {
  // generate-property-tree
  const gFwOn = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'word' } }, { safetyOn: true });
  assert(gFwOn.res.status === 409 && gFwOn.publishedDelta === 0 && gFwOn.writesDelta === 0, `gen-prop-tree firmware on: 409 & zero writes; got ${JSON.stringify(gFwOn)}`);
  const gFwOff = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'word' } }, { safetyOn: false });
  assert(gFwOff.res.status === 200 && gFwOff.res.body.success === true, `gen-prop-tree firmware off: 200; got ${JSON.stringify(gFwOff.res)}`);
  const gOrdOn = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'note' } }, { safetyOn: true });
  assert(gOrdOn.res.status === 200 && gOrdOn.res.body.success === true, `gen-prop-tree ordinary on: 200; got ${JSON.stringify(gOrdOn.res)}`);
  const gTrap = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'trap' } }, { safetyOn: true });
  assert(gTrap.res.status === 409 && gTrap.publishedDelta === 0 && gTrap.writesDelta === 0, `gen-prop-tree last-node-locked (propGraph): 409 & zero writes; got ${JSON.stringify(gTrap)}`);

  // create-property
  const pFwOn = runChild({ route: '/api/normalize/create-property', body: { concept: 'word', name: 'extraProp', type: 'string' } }, { safetyOn: true });
  assert(pFwOn.res.status === 409 && pFwOn.publishedDelta === 0 && pFwOn.writesDelta === 0, `create-property firmware on: 409 & zero writes; got ${JSON.stringify(pFwOn)}`);
  const pFwOff = runChild({ route: '/api/normalize/create-property', body: { concept: 'word', name: 'extraProp', type: 'string' } }, { safetyOn: false });
  assert(pFwOff.res.status === 200 && pFwOff.res.body.success === true, `create-property firmware off: 200; got ${JSON.stringify(pFwOff.res)}`);
  const pOrdOn = runChild({ route: '/api/normalize/create-property', body: { concept: 'note', name: 'extraProp', type: 'string' } }, { safetyOn: true });
  assert(pOrdOn.res.status === 200 && pOrdOn.res.body.success === true, `create-property ordinary on: 200; got ${JSON.stringify(pOrdOn.res)}`);
  const pTrap = runChild({ route: '/api/normalize/create-property', body: { concept: 'trap', name: 'extraProp', type: 'string' } }, { safetyOn: true });
  assert(pTrap.res.status === 409 && pTrap.publishedDelta === 0 && pTrap.writesDelta === 0, `create-property last-node-locked (propGraph): 409 & zero writes; got ${JSON.stringify(pTrap)}`);
});

test('MN3: add-node-as-element pre-checks concept graph and link before writing, opens for install mark, and always refuses record', () => {
  // Firmware concept -> 409 on before HAS_ELEMENT write
  const aFwOn = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.wordHeader', nodeUuid: '$U.ordElem2' } }, { safetyOn: true });
  assert(aFwOn.res.status === 409 && aFwOn.publishedDelta === 0 && aFwOn.writesDelta === 0, `add-node-as-element firmware on: 409 & zero writes; got ${JSON.stringify(aFwOn)}`);
  // Ordinary concept whose LAST node (concept graph) is locked -> 409 before HAS_ELEMENT write!
  const aTrap = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.trapCgHeader', nodeUuid: '$U.ordElem2' } }, { safetyOn: true });
  assert(aTrap.res.status === 409 && aTrap.publishedDelta === 0 && aTrap.writesDelta === 0, `add-node-as-element last-node-locked (classGraph): 409 & zero writes; got ${JSON.stringify(aTrap)}`);
  // Safety off -> 200
  const aFwOff = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.wordHeader', nodeUuid: '$U.ordElem2' } }, { safetyOn: false });
  assert(aFwOff.res.status === 200 && aFwOff.res.body.success === true, `add-node-as-element firmware off: 200; got ${JSON.stringify(aFwOff.res)}`);
  // With install mark and safety on -> 200!
  const aInstall = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.wordHeader', nodeUuid: '$U.ordElem2' }, asInstall: true }, { safetyOn: true });
  assert(aInstall.res.body && aInstall.res.body.success === true, `add-node-as-element with install mark: 200; got ${JSON.stringify(aInstall.res)}`);
  // Ordinary concept with safety on -> 200
  const aOrdOn = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.noteHeader', nodeUuid: '$U.ordElem2' } }, { safetyOn: true });
  assert(aOrdOn.res.status === 200 && aOrdOn.res.body.success === true, `add-node-as-element ordinary on: 200; got ${JSON.stringify(aOrdOn.res)}`);
  // Record as nodeUuid -> 409 on & off!
  for (const safetyOn of [true, false]) {
    const aRec = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.noteHeader', nodeUuid: '$U.record' } }, { safetyOn });
    assert(aRec.res.status === 409 && aRec.writesDelta === 0 && aRec.publishedDelta === 0, `add-node-as-element record safety=${safetyOn}: 409; got ${JSON.stringify(aRec)}`);
  }
});

test('MN4: add-to-set checks BOTH item and set (record refused always; firmware-made set follows membership rule; firmware item refused on)', () => {
  // Record as item -> 409 on & off
  for (const safetyOn of [true, false]) {
    const rItem = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'installed firmware' } }, { safetyOn });
    assert(rItem.res.status === 409 && rItem.publishedDelta === 0 && rItem.writesDelta === 0, `add-to-set record item safety=${safetyOn}: 409; got ${JSON.stringify(rItem)}`);
    const rSet = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'installed firmware', itemName: 'Ord Elem 2' } }, { safetyOn });
    assert(rSet.res.status === 409 && rSet.publishedDelta === 0 && rSet.writesDelta === 0, `add-to-set record set safety=${safetyOn}: 409; got ${JSON.stringify(rSet)}`);
  }
  // Firmware item into ordinary set -> refused on (409), allowed off (200)
  const fwItemOn = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'FW Elem' } }, { safetyOn: true });
  assert(fwItemOn.res.status === 409 && fwItemOn.publishedDelta === 0 && fwItemOn.writesDelta === 0, `add-to-set firmware item on: 409; got ${JSON.stringify(fwItemOn)}`);
  const fwItemOff = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'FW Elem' } }, { safetyOn: false });
  assert(fwItemOff.res.status === 200 && fwItemOff.res.body.success === true, `add-to-set firmware item off: 200; got ${JSON.stringify(fwItemOff.res)}`);
  // Ordinary item into firmware-made set -> refused firmware-membership on (409), allowed off (200)
  const fwSetOn = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'FW Set', itemName: 'Ord Elem 2' } }, { safetyOn: true });
  assert(fwSetOn.res.status === 409 && fwSetOn.res.body.code === 'firmware-membership' && fwSetOn.publishedDelta === 0 && fwSetOn.writesDelta === 0,
    `add-to-set firmware set on: 409 firmware-membership; got ${JSON.stringify(fwSetOn)}`);
  const fwSetOff = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'FW Set', itemName: 'Ord Elem 2' } }, { safetyOn: false });
  assert(fwSetOff.res.status === 200 && fwSetOff.res.body.success === true, `add-to-set firmware set off: 200; got ${JSON.stringify(fwSetOff.res)}`);
  // Ordinary item into ordinary set -> 200 on
  const ordOn = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'Ord Elem 2' } }, { safetyOn: true });
  assert(ordOn.res.status === 200 && ordOn.res.body.success === true, `add-to-set ordinary on: 200; got ${JSON.stringify(ordOn.res)}`);
});

test('MN5: prune-superset-edges and create-set enforce link/node/record locks and create-set opens for install mark', () => {
  // prune-superset-edges on firmware concept 'word' (IS_A_SUPERSET_OF and HAS_ELEMENT) -> 409 on, 200 off
  for (const relType of ['IS_A_SUPERSET_OF', 'HAS_ELEMENT']) {
    const pFwOn = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'word', relType } }, { safetyOn: true });
    assert(pFwOn.res.status === 409 && pFwOn.writesDelta === 0, `prune-superset-edges firmware ${relType} on: 409 & zero writes; got ${JSON.stringify(pFwOn)}`);
    const pFwOff = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'word', relType } }, { safetyOn: false });
    assert(pFwOff.res.status === 200 && pFwOff.res.body.success === true && pFwOff.writesDelta > 0, `prune-superset-edges firmware ${relType} off: 200; got ${JSON.stringify(pFwOff)}`);
  }
  // prune-superset-edges on ordinary concept 'note' -> 200 on
  const pOrdOn = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'note', relType: 'IS_A_SUPERSET_OF' } }, { safetyOn: true });
  assert(pOrdOn.res.status === 200 && pOrdOn.res.body.success === true && pOrdOn.writesDelta > 0, `prune-superset-edges ordinary on: 200; got ${JSON.stringify(pOrdOn)}`);

  // create-set: dTag landing on firmware set -> 409 on, 200 with install mark, 200 off; record -> 409 on & off; ordinary -> 200 on
  const csFwOn = runChild({ route: '/api/normalize/create-set', body: { name: 'FW Set', parentUuid: '$U.wordSup', dTag: 'fw-sample-set' } }, { safetyOn: true });
  assert(csFwOn.res.status === 409 && csFwOn.publishedDelta === 0 && csFwOn.writesDelta === 0, `create-set firmware dTag on: 409; got ${JSON.stringify(csFwOn)}`);
  const csFwInstall = runChild({ route: '/api/normalize/create-set', body: { name: 'FW Set', parentUuid: '$U.wordSup', dTag: 'fw-sample-set' }, asInstall: true }, { safetyOn: true });
  assert(csFwInstall.res.body && csFwInstall.res.body.success === true, `create-set firmware dTag with install mark: 200; got ${JSON.stringify(csFwInstall.res)}`);
  for (const safetyOn of [true, false]) {
    const csRecD = runChild({ route: '/api/normalize/create-set', body: { name: 'Bad', parentUuid: '$U.noteSup', dTag: 'installed-firmware' } }, { safetyOn });
    assert(csRecD.res.status === 409 && csRecD.publishedDelta === 0 && csRecD.writesDelta === 0, `create-set record dTag safety=${safetyOn}: 409; got ${JSON.stringify(csRecD)}`);
    const csRecP = runChild({ route: '/api/normalize/create-set', body: { name: 'Under Rec', parentUuid: '$U.record' } }, { safetyOn });
    assert(csRecP.res.status === 409 && csRecP.publishedDelta === 0 && csRecP.writesDelta === 0, `create-set record parent safety=${safetyOn}: 409; got ${JSON.stringify(csRecP)}`);
  }
  const csOrdOn = runChild({ route: '/api/normalize/create-set', body: { name: 'Brand New Set', parentUuid: '$U.noteSup' } }, { safetyOn: true });
  assert(csOrdOn.res.status === 200 && csOrdOn.res.body.success === true, `create-set ordinary on: 200; got ${JSON.stringify(csOrdOn.res)}`);
});

test('MN6: apply-enumerations and wire-implicit-elements enforce firmware locks, open for install mark and safety off, and allow ordinary concepts', () => {
  // apply-enumerations on firmware concept 'word' -> 409 on with zero writes, 200 with install mark, 200 off
  const aeFwOn = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'word' } }, { safetyOn: true });
  assert(aeFwOn.res.status === 409 && aeFwOn.publishedDelta === 0 && aeFwOn.writesDelta === 0, `apply-enumerations firmware on: 409 & zero writes; got ${JSON.stringify(aeFwOn)}`);
  const aeFwInst = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'word' }, asInstall: true }, { safetyOn: true });
  assert(aeFwInst.res.body && aeFwInst.res.body.success === true && aeFwInst.res.body.updated === 1, `apply-enumerations firmware install mark: updated=1; got ${JSON.stringify(aeFwInst.res)}`);
  const aeFwOff = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'word' } }, { safetyOn: false });
  assert(aeFwOff.res.status === 200 && aeFwOff.res.body.success === true && aeFwOff.res.body.updated === 1, `apply-enumerations firmware off: updated=1; got ${JSON.stringify(aeFwOff.res)}`);
  const aeOrdOn = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'note' } }, { safetyOn: true });
  assert(aeOrdOn.res.status === 200 && aeOrdOn.res.body.success === true && aeOrdOn.res.body.updated === 1, `apply-enumerations ordinary on: updated=1; got ${JSON.stringify(aeOrdOn.res)}`);

  // wire-implicit-elements on firmware concept 'word' (fwImplicitElem -> wordSup) -> 409 on with zero writes, 200 with install mark, 200 off; ordinary 'note' -> 200 on
  const wiFwOn = runChild({ route: '/api/normalize/wire-implicit-elements', body: { concept: 'word' } }, { safetyOn: true });
  assert(wiFwOn.res.status === 409 && wiFwOn.writesDelta === 0, `wire-implicit-elements firmware on: 409 & zero writes; got ${JSON.stringify(wiFwOn)}`);
  const wiFwInst = runChild({ route: '/api/normalize/wire-implicit-elements', body: { concept: 'word' }, asInstall: true }, { safetyOn: true });
  assert(wiFwInst.res.body && wiFwInst.res.body.success === true && wiFwInst.res.body.wired === 1, `wire-implicit-elements firmware install mark: wired=1; got ${JSON.stringify(wiFwInst.res)}`);
  const wiFwOff = runChild({ route: '/api/normalize/wire-implicit-elements', body: { concept: 'word' } }, { safetyOn: false });
  assert(wiFwOff.res.status === 200 && wiFwOff.res.body.success === true && wiFwOff.res.body.wired === 1, `wire-implicit-elements firmware off: wired=1; got ${JSON.stringify(wiFwOff.res)}`);
  const wiOrdOn = runChild({ route: '/api/normalize/wire-implicit-elements', body: { concept: 'note' } }, { safetyOn: true });
  assert(wiOrdOn.res.status === 200 && wiOrdOn.res.body.success === true && wiOrdOn.res.body.wired === 1, `wire-implicit-elements ordinary on: wired=1; got ${JSON.stringify(wiOrdOn.res)}`);
});

async function run() {
  let pass = 0, fail = 0;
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
  console.log(`\napi-routes-firmware-locks-multinode: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
