'use strict';
/**
 * Multi-node normalize routes and set/link routes outside the operations list
 * (ADR firmware-safety-switch/0006): pre-check every target node before the first write,
 * match signing tag order on regenerated nodes, enforce add-to-set parity with
 * graph add-to-concept, and enforce link/membership locks on prune-superset-edges,
 * create-set, apply-enumerations, and wire-implicit-elements.
 *
 * Stack-free: every case runs in an isolated child process over test/helpers/cypherEngine.js,
 * an in-memory strfry capture, an in-memory LMDB map, and a temp TAPESTRY_SETTINGS_PATH.
 *
 *   MN1  POST /api/normalize/json & POST /api/normalize/skeleton: every one of the 7 roles
 *        individually locked, d tags in either order (firmware first vs ordinary first vs
 *        record with safety off), firmware concept on/off, and ordinary concept on.
 *   MN2  POST /api/normalize/generate-property-tree & POST /api/normalize/create-property:
 *        planned properties, existing and newly-joined orphans, two property-tree graphs
 *        (TapestryNode-only vs NostrEvent), ordered d-tag matching, new property address,
 *        and parent lock.
 *   MN3  POST /api/normalize/add-node-as-element: firmware concept graph, record on/off,
 *        ordered d-tag matching on concept graph, install mark, and ordinary concept.
 *   MN4  POST /api/normalize/add-to-set: parity with graph add-to-concept across (item, set)
 *        pairs with safety on and off, no re-signing of firmware items while safety is on,
 *        record always refused on either side, and unlisted/unread firmware fails closed.
 *   MN5  POST /api/normalize/prune-superset-edges & POST /api/normalize/create-set: locked
 *        link after the first, mutual loop keeping one edge, madeByFirmware and bothFirmware
 *        link lock checks separately, record checks on create-set, and install mark.
 *   MN6  POST /api/normalize/apply-enumerations & POST /api/normalize/wire-implicit-elements:
 *        link check alone, address check alone, primary property check before first write,
 *        ordered d-tags on schema/primary property, wire check alone, prune check alone,
 *        cross-concept newly-redundant prune check, and install mark.
 *   MN7  POST /api/normalize/prune-superset-edges on links to elements that are themselves sets: the links left are
 *        the ones a path that uses no link twice gives, on a superset that is its own element, sets that lead back to
 *        it, a ring of three, and paths through a node without an address; a locked link writes nothing.
 *   MN8  POST /api/normalize/generate-property-tree: every node whose links the call takes away is on the list it
 *        checks, under a property, a list item or a node without an address, and on random trees.
 *   MN9  POST /api/normalize/apply-enumerations: the pre-check looks at the header, schema node and primary property
 *        the save writes, on a header with two schema nodes and on a header the save finds by name.
 *   MN10 POST /api/normalize/add-to-set: every address the item's new event names in a d tag is checked before it is
 *        signed.
 *   MN11 One lock at a time: a case for each check that no other check of its route answers.
 *   MN12 POST /api/normalize/wire-implicit-elements: a link one concept's turn takes away is gone for the next.
 *   MN13 POST /api/normalize/skeleton, create-property and generate-property-tree: each link they make is asked of the
 *        link lock before anything is signed.
 *   MN14 POST /api/normalize/add-to-set: an item's event that names the installed-firmware record isn't signed again.
 *   MN15 json, skeleton, create-property and generate-property-tree on a concept that graph create-concept made.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ntHost = require('nostr-tools');

const ROOT = path.resolve(__dirname, '..');
const HOST_TA_PUB = ntHost.getPublicKey(Uint8Array.from(Buffer.from('33'.repeat(32), 'hex')));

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
const hash8 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 8);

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
  fwLockedProp: '39999:' + TA_PUB + ':fw-locked-prop',
  fwPTG: '39999:' + TA_PUB + ':fw-ptg-node',
  // Firmware concept "dog" (non-reserved key) with a firmware-made set for add-to-concept parity
  dogHeader: '39998:' + TA_PUB + ':dog',
  dogSup: '39999:' + TA_PUB + ':dog-superset',
  dogSchema: '39999:' + TA_PUB + ':dog-schema',
  dogSet: '39999:' + TA_PUB + ':dog-fw-set',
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
  ordPropItem: '39999:' + TA_PUB + ':ord-prop-item',
  // Ordinary concept "sharedtree" whose property-tree-graph is a firmware node
  sharedTreeHeader: '39998:' + TA_PUB + ':sharedtree',
  sharedTreeSup: '39999:' + TA_PUB + ':sharedtree-superset',
  sharedTreeSchema: '39999:' + TA_PUB + ':sharedtree-schema',
  sharedTreePP: '39999:' + TA_PUB + ':sharedtree-primary-property',
  sharedTreeCore: '39999:' + TA_PUB + ':sharedtree-core-nodes-graph',
  sharedTreeCG: '39999:' + TA_PUB + ':sharedtree-concept-graph',
  // Skeleton test headers
  skelHeader: '39998:' + TA_PUB + ':skel',
  skelPTGLocked: '39999:' + TA_PUB + ':skel-property-tree-graph',
  skelFreshHeader: '39998:' + TA_PUB + ':skelfresh',
  fwSkelHeader: '39998:' + TA_PUB + ':fwskel',
  // Ordinary concept "sharedcg" whose concept-graph is firmware wordCG
  sharedCgHeader: '39998:' + TA_PUB + ':sharedcg',
  sharedCgSup: '39999:' + TA_PUB + ':sharedcg-superset',
  // Two-set mutual loop under noteSup
  loopA: '39999:' + TA_PUB + ':loop-a',
  loopB: '39999:' + TA_PUB + ':loop-b',
  // Cross-concept wire: alpha sorts before beta
  alphaHeader: '39998:' + TA_PUB + ':alpha',
  alphaSup: '39999:' + TA_PUB + ':alpha-superset',
  betaHeader: '39998:' + TA_PUB + ':beta',
  betaSup: '39999:' + TA_PUB + ':beta-superset',
  sharedElem: '39999:' + TA_PUB + ':shared-elem',
  betaImpElem: '39999:' + TA_PUB + ':beta-imp-elem',
  // Enumeration concepts
  enumAlphaH: '39998:' + TA_PUB + ':enumalpha',
  enumAlphaS: '39999:' + TA_PUB + ':enumalpha-superset',
  enumAlphaSch: '39999:' + TA_PUB + ':enumalpha-schema',
  enumAlphaPP: '39999:' + TA_PUB + ':enumalpha-primary-property',
  enumAlphaEl: '39999:' + TA_PUB + ':enumalpha-el',
  enumBetaH: '39998:' + TA_PUB + ':enumbeta',
  enumBetaS: '39999:' + TA_PUB + ':enumbeta-superset',
  enumBetaSch: '39999:' + TA_PUB + ':enumbeta-schema',
  enumBetaPP: '39999:' + TA_PUB + ':enumbeta-primary-property',
  enumBetaEl: '39999:' + TA_PUB + ':enumbeta-el',
  // Two-graph concept for create-property
  twoGHeader: '39998:' + TA_PUB + ':twog',
  twoGSup: '39999:' + TA_PUB + ':twog-superset',
  twoGSchema: '39999:' + TA_PUB + ':twog-schema',
  twoGPP: '39999:' + TA_PUB + ':twog-primary-property',
  twoGOrdNodeOnly: '39999:' + TA_PUB + ':twog-ord-tn-only',
  twoGOrdEvent: '39999:' + TA_PUB + ':twog-ord-ev',
  // Two-d-tag concept
  twoDH: '39998:' + TA_PUB + ':twod',
  twoDSup: '39999:' + TA_PUB + ':twod-superset',
  twoDSch: '39999:' + TA_PUB + ':twod-schema',
  twoDPP: '39999:' + TA_PUB + ':twod-primary-property',
  twoDPTG: '39999:' + TA_PUB + ':twod-ptg',
  twoDCG: '39999:' + TA_PUB + ':twod-cg',
};
U.noteTitleProp = '39999:' + TA_PUB + ':title-' + hash8(U.notePP);
U.noteChoiceProp = '39999:' + TA_PUB + ':tagchoice-' + hash8(U.notePP);
U.noteNewProp = '39999:' + TA_PUB + ':extraprop-' + hash8(U.notePP);

function signEv(privHex, tpl) {
  return nt.finalizeEvent({ created_at: 1700001000, content: '', ...tpl }, Uint8Array.from(Buffer.from(privHex, 'hex')));
}

function buildState(spec) {
  const state = { nodes: [], rels: [], nextEid: 1 };
  const byUuid = new Map();
  const addNode = (labels, props, tags = [], customTagUuids = null) => {
    const id = state.nextEid++;
    const key = props.tapestryKey || crypto.randomUUID();
    state.nodes.push({ eid: id, labels: [...labels], props: { tapestryKey: key, ...props } });
    for (let i = 0; i < tags.length; i++) {
      const t = tags[i];
      const tid = state.nextEid++;
      const tagUuid = (customTagUuids && customTagUuids[i]) || (props.uuid + ':tag:' + i);
      state.nodes.push({
        eid: tid,
        labels: ['NostrEventTag', 'TapestryNode'],
        props: { uuid: tagUuid, tapestryKey: crypto.randomUUID(), type: t[0], value: t[1] || '', value1: t[2] || null, value2: t[3] || null },
      });
      state.rels.push({ eid: state.nextEid++, type: 'HAS_TAG', from: id, to: tid, props: {} });
    }
    const rec = { eid: id, key, uuid: props.uuid };
    byUuid.set(props.uuid, rec);
    return rec;
  };
  const addRel = (type, from, to, props = {}) => state.rels.push({ eid: state.nextEid++, type, from: from.eid, to: to.eid, props });

  const extraFwNodes = (spec.extraFwNodes || []).map((u) => (u.startsWith('$U.') ? U[u.slice(3)] : u));
  const extraFwRels = (spec.extraFwRels || []).map((r) => ({
    nodeFrom: { slug: r.from.startsWith('$U.') ? U[r.from.slice(3)] : r.from },
    relationshipType: { slug: r.type },
    nodeTo: { slug: r.to.startsWith('$U.') ? U[r.to.slice(3)] : r.to },
  }));

  const fwNodes = [
    U.wordHeader, U.wordSup, U.wordSchema, U.wordPP, U.wordProps, U.wordCore, U.wordCG, U.wordPTG,
    U.propHeader, U.propSup, U.setHeader, U.relHeader,
    U.fwSet, U.fwSubSet, U.fwElem, U.fwImplicitElem,
    U.skelPTGLocked, U.fwSkelHeader, U.fwLockedProp, U.fwPTG,
    U.dogHeader, U.dogSup, U.dogSchema, U.dogSet,
    ...extraFwNodes,
  ];
  const fwRels = [
    { nodeFrom: { slug: U.wordSup }, relationshipType: { slug: 'IS_A_SUPERSET_OF' }, nodeTo: { slug: U.fwSet } },
    { nodeFrom: { slug: U.wordSup }, relationshipType: { slug: 'IS_A_SUPERSET_OF' }, nodeTo: { slug: U.fwSubSet } },
    { nodeFrom: { slug: U.fwSet }, relationshipType: { slug: 'IS_A_SUPERSET_OF' }, nodeTo: { slug: U.fwSubSet } },
    { nodeFrom: { slug: U.wordSup }, relationshipType: { slug: 'HAS_ELEMENT' }, nodeTo: { slug: U.fwElem } },
    { nodeFrom: { slug: U.fwSet }, relationshipType: { slug: 'HAS_ELEMENT' }, nodeTo: { slug: U.fwElem } },
    ...extraFwRels,
  ];

  if (!spec.omitRecord) {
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
  }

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
  if (!spec.omitWordConcept) {
    addRel('IS_THE_CONCEPT_FOR', nWord, nWordSup);
  }
  addRel('IS_THE_JSON_SCHEMA_FOR', nWordSch, nWord);
  addRel('IS_THE_PRIMARY_PROPERTY_FOR', nWordPP, nWord);
  addRel('IS_A_PROPERTY_OF', nWordPP, nWordSch);
  addRel('IS_THE_CORE_GRAPH_FOR', nWordCore, nWord);
  addRel('IS_THE_CONCEPT_GRAPH_FOR', nWordCG, nWord);
  addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', nWordPTG, nWord);

  const nProp = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.propHeader, id: '18'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'property', slug: 'property', created_at: 1700000009 }, [['d', 'property'], ['names', 'property', 'properties']]);
  const nPropSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.propSup, id: '19'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'properties', created_at: 1700000010 }, [['d', 'property-superset'], ['name', 'properties']]);
  addRel('IS_THE_CONCEPT_FOR', nProp, nPropSup);

  const nFwSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.fwSet, id: '1a'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'FW Set', created_at: 1700000011 }, [['d', 'fw-sample-set'], ['name', 'FW Set']]);
  const nFwSubSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.fwSubSet, id: '1b'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'FW SubSet', created_at: 1700000012 }, [['d', 'fw-sample-subset'], ['name', 'FW SubSet']]);
  const nFwElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.fwElem, id: '1c'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'FW Elem', created_at: 1700000013 }, [['d', 'fw-sample-elem'], ['name', 'FW Elem'], ...(spec.omitWordZ ? [] : [['z', U.wordHeader]])]);
  const nFwImp = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.fwImplicitElem, id: '1d'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'FW Implicit', created_at: 1700000014 }, [['d', 'fw-implicit-elem'], ['name', 'FW Implicit'], ...(spec.omitWordZ ? [] : [['z', U.wordHeader]])]);
  addRel('IS_A_SUPERSET_OF', nWordSup, nFwSet);
  addRel('IS_A_SUPERSET_OF', nWordSup, nFwSubSet);
  addRel('IS_A_SUPERSET_OF', nFwSet, nFwSubSet);
  addRel('HAS_ELEMENT', nWordSup, nFwElem);
  addRel('HAS_ELEMENT', nFwSet, nFwElem);
  if (!spec.omitWordEnum) {
    addRel('ENUMERATES', nWordSup, nWordSch, { sourcePath: 'word.slug', destinationPath: 'word.tagChoice' });
  }

  // Firmware concept "dog" (non-reserved key) for add-to-set / add-to-concept parity
  const nDog = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.dogHeader, id: '1e'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'dog', slug: 'dog', created_at: 1700000015 }, [['d', 'dog'], ['names', 'dog', 'dogs'], ['slug', 'dog']]);
  const nDogSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.dogSup, id: '1f'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'dogs', created_at: 1700000016 }, [['d', 'dog-superset'], ['name', 'dogs']]);
  const nDogSch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.dogSchema, id: '10'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'dog schema', created_at: 1700000017 }, [['d', 'dog-schema'], ['name', 'dog schema'], ['json', makeSchemaJson('dog')]]);
  const nDogSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.dogSet, id: '20'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Dog FW Set', created_at: 1700000018 }, [['d', 'dog-fw-set'], ['name', 'Dog FW Set']]);
  addRel('IS_THE_CONCEPT_FOR', nDog, nDogSup);
  addRel('IS_THE_JSON_SCHEMA_FOR', nDogSch, nDog);
  addRel('IS_A_SUPERSET_OF', nDogSup, nDogSet);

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
  addRel('IS_THE_CORE_GRAPH_FOR', nNoteCore, nNote);
  addRel('IS_THE_CONCEPT_GRAPH_FOR', nNoteCG, nNote);
  addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', nNotePTG, nNote);

  const nOrdSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.ordSet, id: '28'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Set', created_at: 1700000027 }, [['d', 'ord-sample-set'], ['name', 'Ord Set']]);
  const nOrdSubSet = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.ordSubSet, id: '29'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord SubSet', created_at: 1700000028 }, [['d', 'ord-sample-subset'], ['name', 'Ord SubSet']]);
  const nOrdElem = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.ordElem, id: '2a'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Elem', created_at: 1700000029 }, [['d', 'ord-sample-elem'], ['name', 'Ord Elem'], ['z', U.noteHeader]]);
  const nOrdElem2 = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.ordElem2, id: '2b'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Elem 2', created_at: 1700000030 }, [['d', 'ord-sample-elem-2'], ['name', 'Ord Elem 2']]);
  addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.ordImplicitElem, id: '2c'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Implicit', created_at: 1700000031 }, [['d', 'ord-implicit-elem'], ['name', 'Ord Implicit'], ['z', U.noteHeader]]);
  addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.ordPropItem, id: '2d'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Prop Item', created_at: 1700000032 }, [['d', 'ord-prop-item'], ['name', 'Ord Prop Item']]);
  addRel('IS_A_SUPERSET_OF', nNoteSup, nOrdSet);
  addRel('IS_A_SUPERSET_OF', nNoteSup, nOrdSubSet);
  addRel('IS_A_SUPERSET_OF', nOrdSet, nOrdSubSet);
  addRel('HAS_ELEMENT', nNoteSup, nOrdElem);
  addRel('HAS_ELEMENT', nOrdSet, nOrdElem);
  addRel('ENUMERATES', nNoteSup, nNoteSch, { sourcePath: 'word.slug', destinationPath: 'note.tagChoice' });

  // Ordinary concept "sharedtree" whose property-tree-graph points to firmware nWordPTG
  const nSharedTree = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.sharedTreeHeader, id: '31'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'sharedtree', slug: 'sharedtree', created_at: 1700000040 }, [['d', 'sharedtree'], ['names', 'sharedtree', 'sharedtrees'], ['slug', 'sharedtree']]);
  const nSharedTreeSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.sharedTreeSup, id: '32'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'sharedtrees', created_at: 1700000041 }, [['d', 'sharedtree-superset'], ['name', 'sharedtrees']]);
  const nSharedTreeSch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.sharedTreeSchema, id: '33'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'sharedtree schema', created_at: 1700000042 }, [['d', 'sharedtree-schema'], ['name', 'sharedtree schema'], ['json', makeSchemaJson('sharedtree')]]);
  const nSharedTreePP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.sharedTreePP, id: '34'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'sharedtree primary property', created_at: 1700000043 }, [['d', 'sharedtree-primary-property'], ['name', 'sharedtree primary property'], ['json', JSON.stringify({ property: { key: 'sharedtree', type: 'object', properties: {} } })]]);
  const nSharedTreeCore = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.sharedTreeCore, id: '35'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'sharedtree core graph', created_at: 1700000044 }, [['d', 'sharedtree-core-nodes-graph'], ['name', 'sharedtree core graph']]);
  const nSharedTreeCG = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.sharedTreeCG, id: '36'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'sharedtree concept graph', created_at: 1700000045 }, [['d', 'sharedtree-concept-graph'], ['name', 'sharedtree concept graph']]);
  addRel('IS_THE_CONCEPT_FOR', nSharedTree, nSharedTreeSup);
  addRel('IS_THE_JSON_SCHEMA_FOR', nSharedTreeSch, nSharedTree);
  addRel('IS_THE_PRIMARY_PROPERTY_FOR', nSharedTreePP, nSharedTree);
  addRel('IS_A_PROPERTY_OF', nSharedTreePP, nSharedTreeSch);
  addRel('IS_THE_CORE_GRAPH_FOR', nSharedTreeCore, nSharedTree);
  addRel('IS_THE_CONCEPT_GRAPH_FOR', nSharedTreeCG, nSharedTree);
  addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', nWordPTG, nSharedTree);

  // Skeleton test headers
  addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.skelHeader, id: '41'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'skel', slug: 'skel', created_at: 1700000050 }, [['d', 'skel'], ['names', 'skel', 'skels'], ['slug', 'skel']]);
  addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.skelFreshHeader, id: '42'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'skelfresh', slug: 'skelfresh', created_at: 1700000051 }, [['d', 'skelfresh'], ['names', 'skelfresh', 'skelfreshs'], ['slug', 'skelfresh']]);
  addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.fwSkelHeader, id: '43'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'fwskel', slug: 'fwskel', created_at: 1700000052 }, [['d', 'fwskel'], ['names', 'fwskel', 'fwskels'], ['slug', 'fwskel']]);

  // sharedcg: ordinary concept whose concept-graph is firmware nWordCG
  const nSharedCg = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.sharedCgHeader, id: '51'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'sharedcg', slug: 'sharedcg', created_at: 1700000060 }, [['d', 'sharedcg'], ['names', 'sharedcg', 'sharedcgs'], ['slug', 'sharedcg']]);
  const nSharedCgSup = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.sharedCgSup, id: '52'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'sharedcgs', created_at: 1700000061 }, [['d', 'sharedcg-superset'], ['name', 'sharedcgs']]);
  addRel('IS_THE_CONCEPT_FOR', nSharedCg, nSharedCgSup);
  addRel('IS_THE_CONCEPT_GRAPH_FOR', nWordCG, nSharedCg);

  const lmdb = new Map();
  lmdb.set(byUuid.get(U.fwElem).key, { updatedAt: 1700000000, data: { word: { slug: 'fw-elem-val' } } });
  lmdb.set(byUuid.get(U.ordElem).key, { updatedAt: 1700000000, data: { word: { slug: 'ord-elem-val' } } });

  if (spec.scenario === 'existing-orphan') {
    const p = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.fwLockedProp, id: '81'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'fw locked prop' }, [['d', 'fw-locked-prop'], ['name', 'fw locked prop']]);
    addRel('IS_A_PROPERTY_OF', p, nNotePP);
    addRel('HAS_ELEMENT', nPropSup, p);
  }
  if (spec.scenario === 'newly-joined-orphan') {
    const x = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.noteTitleProp, id: '82'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'title' }, [['d', 'title-' + hash8(U.notePP)], ['name', 'title']]);
    const p = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.fwLockedProp, id: '83'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'fw locked prop' }, [['d', 'fw-locked-prop'], ['name', 'fw locked prop']]);
    addRel('IS_A_PROPERTY_OF', p, x);
    addRel('HAS_ELEMENT', nPropSup, p);
  }
  if (spec.scenario === 'two-graphs-fw-ev' || spec.scenario === 'two-graphs-ord-ev') {
    const h = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.twoGHeader, id: '91'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'twog', slug: 'twog' }, [['d', 'twog'], ['names', 'twog', 'twogs'], ['slug', 'twog']]);
    const s = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.twoGSup, id: '92'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'twogs' }, [['d', 'twog-superset'], ['name', 'twogs']]);
    const sch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.twoGSchema, id: '93'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'twog schema' }, [['d', 'twog-schema'], ['name', 'twog schema'], ['json', makeSchemaJson('twog')]]);
    const pp = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.twoGPP, id: '94'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'twog pp' }, [['d', 'twog-primary-property'], ['name', 'twog pp']]);
    addRel('IS_THE_CONCEPT_FOR', h, s);
    addRel('IS_THE_JSON_SCHEMA_FOR', sch, h);
    addRel('IS_THE_PRIMARY_PROPERTY_FOR', pp, h);
    addRel('IS_A_PROPERTY_OF', pp, sch);
    if (spec.scenario === 'two-graphs-fw-ev') {
      const g1 = addNode(['TapestryNode'], { uuid: U.twoGOrdNodeOnly, kind: 39999, pubkey: TA_PUB, name: 'twog ord tn only' }, [['d', 'twog-ord-tn-only']]);
      const g2 = addNode(['NostrEvent', 'TapestryNode'], { uuid: U.fwPTG, id: '95'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'fw ptg node' }, [['d', 'fw-ptg-node']]);
      addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', g1, h);
      addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', g2, h);
    } else {
      const g1 = addNode(['TapestryNode'], { uuid: U.fwPTG, kind: 39999, pubkey: TA_PUB, name: 'fw ptg tn only' }, [['d', 'fw-ptg-node']]);
      const g2 = addNode(['NostrEvent', 'TapestryNode'], { uuid: U.twoGOrdEvent, id: '96'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'twog ord ev' }, [['d', 'twog-ord-ev']]);
      addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', g1, h);
      addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', g2, h);
    }
  }
  if (spec.scenario === 'twod-fw-first' || spec.scenario === 'twod-ord-first' || spec.scenario === 'twod-rec-first') {
    const h = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.twoDH, id: 'a1'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'twod', slug: 'twod' }, [['d', 'twod'], ['names', 'twod', 'twods'], ['slug', 'twod']]);
    const s = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.twoDSup, id: 'a2'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'twods' }, [['d', 'twod-superset'], ['name', 'twods']]);
    const lockedD = spec.scenario === 'twod-rec-first' ? 'installed-firmware' : 'fw-ptg-node';
    const tags = spec.scenario === 'twod-ord-first'
      ? [['d', lockedD], ['d', 'twod-ord'], ['name', 'twod node']]
      : [['d', 'twod-ord'], ['d', lockedD], ['name', 'twod node']];
    const tUuids = spec.scenario === 'twod-ord-first'
      ? ['z-fw', 'a-ord', 'm-name']
      : ['z-ord', 'a-fw', 'm-name'];
    const sch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.twoDSch, id: 'a3'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'twod schema' }, [...tags, ['json', makeSchemaJson('twod')]], [...tUuids, 'n-json']);
    const pp = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.twoDPP, id: 'a4'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'twod pp' }, tags, tUuids);
    const ptg = addNode(['NostrEvent', 'TapestryNode'], { uuid: U.twoDPTG, id: 'a5'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'twod ptg' }, tags, tUuids);
    const cg = addNode(['NostrEvent', 'TapestryNode'], { uuid: U.twoDCG, id: 'a6'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'twod cg' }, tags, tUuids);
    addRel('IS_THE_CONCEPT_FOR', h, s);
    addRel('IS_THE_JSON_SCHEMA_FOR', sch, h);
    addRel('IS_THE_PRIMARY_PROPERTY_FOR', pp, h);
    addRel('IS_A_PROPERTY_OF', pp, sch);
    addRel('IS_THE_PROPERTY_TREE_GRAPH_FOR', ptg, h);
    addRel('IS_THE_CONCEPT_GRAPH_FOR', cg, h);
    addRel('HAS_ELEMENT', s, nOrdElem);
    addRel('ENUMERATES', s, sch, { sourcePath: 'word.slug', destinationPath: 'twod.tagChoice' });
  }
  if (spec.scenario === 'loop') {
    const a = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.loopA, id: '55'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Loop A' }, [['d', 'loop-a'], ['name', 'Loop A']]);
    const b = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: U.loopB, id: '56'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Loop B' }, [['d', 'loop-b'], ['name', 'Loop B']]);
    addRel('IS_A_SUPERSET_OF', nNoteSup, a);
    addRel('IS_A_SUPERSET_OF', nNoteSup, b);
    addRel('IS_A_SUPERSET_OF', a, b);
    addRel('IS_A_SUPERSET_OF', b, a);
  }
  if (spec.scenario === 'wire-cross-concept') {
    const aH = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.alphaHeader, id: '61'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'alpha', slug: 'alpha' }, [['d', 'alpha'], ['names', 'alpha', 'alphas']]);
    const aS = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.alphaSup, id: '62'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'alphas' }, [['d', 'alpha-superset'], ['name', 'alphas']]);
    const bH = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.betaHeader, id: '63'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'beta', slug: 'beta' }, [['d', 'beta'], ['names', 'beta', 'betas']]);
    const bS = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.betaSup, id: '64'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'betas' }, [['d', 'beta-superset'], ['name', 'betas']]);
    const sh = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.sharedElem, id: '65'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Shared Elem' }, [['d', 'shared-elem'], ['name', 'Shared Elem'], ['z', U.alphaHeader]]);
    addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.betaImpElem, id: '66'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Beta Imp' }, [['d', 'beta-imp-elem'], ['name', 'Beta Imp'], ['z', U.betaHeader]]);
    addRel('IS_THE_CONCEPT_FOR', aH, aS);
    addRel('IS_THE_CONCEPT_FOR', bH, bS);
    addRel('IS_A_SUPERSET_OF', bS, aS);
    addRel('HAS_ELEMENT', bS, sh);
  }
  if (spec.scenario === 'wire-early-prune') {
    // Ordinary implicit element triggers wiring; existing redundant direct edge is firmware-made.
    addRel('HAS_ELEMENT', nNoteSup, nOrdElem2);
    addRel('HAS_ELEMENT', nOrdSet, nOrdElem2);
  }
  if (spec.scenario === 'enum-two-concepts') {
    const aH = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.enumAlphaH, id: '71'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'enumalpha', slug: 'enumalpha' }, [['d', 'enumalpha'], ['names', 'enumalpha', 'enumalphas'], ['slug', 'enumalpha']]);
    const aS = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.enumAlphaS, id: '72'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'enumalphas' }, [['d', 'enumalpha-superset'], ['name', 'enumalphas']]);
    const aSch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.enumAlphaSch, id: '73'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'enumalpha schema' }, [['d', 'enumalpha-schema'], ['name', 'enumalpha schema'], ['json', makeSchemaJson('enumalpha')]]);
    const aPP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.enumAlphaPP, id: '74'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'enumalpha pp' }, [['d', 'enumalpha-primary-property'], ['name', 'enumalpha pp'], ['json', JSON.stringify({ property: { key: 'enumalpha', type: 'object', properties: {} } })]]);
    const aEl = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.enumAlphaEl, id: '75'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Alpha El' }, [['d', 'enumalpha-el'], ['name', 'Alpha El']]);
    addRel('IS_THE_CONCEPT_FOR', aH, aS);
    addRel('IS_THE_JSON_SCHEMA_FOR', aSch, aH);
    addRel('IS_THE_PRIMARY_PROPERTY_FOR', aPP, aH);
    addRel('HAS_ELEMENT', aS, aEl);
    addRel('ENUMERATES', aS, aSch, { sourcePath: 'word.slug', destinationPath: 'enumalpha.tagChoice' });
    lmdb.set(aEl.key, { updatedAt: 1700000000, data: { word: { slug: 'a-val' } } });

    const bH = addNode(['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'], { uuid: U.enumBetaH, id: '76'.repeat(32), kind: 39998, pubkey: TA_PUB, name: 'enumbeta', slug: 'enumbeta' }, [['d', 'enumbeta'], ['names', 'enumbeta', 'enumbetas'], ['slug', 'enumbeta']]);
    const bS = addNode(['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'], { uuid: U.enumBetaS, id: '77'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'enumbetas' }, [['d', 'enumbeta-superset'], ['name', 'enumbetas']]);
    const bSch = addNode(['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'], { uuid: U.enumBetaSch, id: '78'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'enumbeta schema' }, [['d', 'enumbeta-schema'], ['name', 'enumbeta schema'], ['json', makeSchemaJson('enumbeta')]]);
    const bPP = addNode(['NostrEvent', 'ListItem', 'Property', 'TapestryNode'], { uuid: U.enumBetaPP, id: '79'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'enumbeta pp' }, [['d', 'enumbeta-primary-property'], ['name', 'enumbeta pp'], ['json', JSON.stringify({ property: { key: 'enumbeta', type: 'object', properties: {} } })]]);
    const bEl = addNode(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid: U.enumBetaEl, id: '7a'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Beta El' }, [['d', 'enumbeta-el'], ['name', 'Beta El']]);
    addRel('IS_THE_CONCEPT_FOR', bH, bS);
    addRel('IS_THE_JSON_SCHEMA_FOR', bSch, bH);
    addRel('IS_THE_PRIMARY_PROPERTY_FOR', bPP, bH);
    addRel('HAS_ELEMENT', bS, bEl);
    addRel('ENUMERATES', bS, bSch, { sourcePath: 'word.slug', destinationPath: 'enumbeta.tagChoice' });
    lmdb.set(bEl.key, { updatedAt: 1700000000, data: { word: { slug: 'b-val' } } });
  }
  if (spec.scenario === 'prune-second-locked') {
    // Ord SubSet is kept first or second; add a third ordinary set to make a locked link after the first.
    const extra = addNode(['NostrEvent', 'ListItem', 'Set', 'TapestryNode'], { uuid: '39999:' + TA_PUB + ':ord-extra-subset', id: '7b'.repeat(32), kind: 39999, pubkey: TA_PUB, name: 'Ord Extra SubSet' }, [['d', 'ord-extra-subset'], ['name', 'Ord Extra SubSet']]);
    addRel('IS_A_SUPERSET_OF', nNoteSup, extra);
    addRel('IS_A_SUPERSET_OF', nOrdSet, extra);
  }

  // Nodes and links a case adds to the fixture: { ref, uuid, labels, name, tags, tagUuids, props } and [type, from, to, props].
  for (const n of spec.addNodes || []) {
    const uuid = n.uuid || null;
    const kind = uuid ? Number(uuid.split(':')[0]) : 39999;
    const props = { uuid, id: crypto.createHash('sha256').update(n.ref || uuid).digest('hex'), kind, pubkey: TA_PUB, name: n.name, ...(n.props || {}) };
    const rec = addNode(n.labels, props, n.tags || (uuid ? [['d', uuid.split(':').slice(2).join(':')], ['name', n.name]] : []), n.tagUuids || null);
    if (n.ref) byUuid.set(n.ref, rec);
  }
  const at = (x) => byUuid.get(x.startsWith('$U.') ? U[x.slice(3)] : x);
  // Labels a case adds to a node, as [uuid, label], and links it takes out, as [type, from, to].
  for (const [uuid, label] of spec.addLabels || []) state.nodes.find((n) => n.eid === at(uuid).eid).labels.push(label);
  for (const [type, from, to] of spec.dropRels || []) state.rels = state.rels.filter((r) => !(r.type === type && r.from === at(from).eid && r.to === at(to).eid));
  for (const [type, from, to, props] of spec.addRels || []) addRel(type, at(from), at(to), props || {});

  // A case may bring a graph of its own, whole.
  if (spec.graph) Object.assign(state, spec.graph);
  return { state, byUuid, lmdb };
}

/** Every link of the given types, as "from -TYPE-> to", each end by the end of its address (or its name). */
function linksOf(state, types) {
  const nameOf = new Map(state.nodes.map((n) => [n.eid, n.props.uuid ? n.props.uuid.split(':').slice(2).join(':') : n.props.name]));
  return state.rels.filter((r) => types.includes(r.type)).map((r) => nameOf.get(r.from) + ' -' + r.type + '-> ' + nameOf.get(r.to)).sort();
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

  const { state, byUuid, lmdb } = buildState(spec);
  let neo4jWrites = 0;
  let failReadsLeft = spec.failReads || 0;
  const adaptCypher = (q) => String(q)
    .replace(
      /MATCH\\s+p\\s*=\\s*(\\([\\s\\S]*?\\))\\s+RETURN\\s+count\\s*\\(\\s*p\\s*\\)\\s+AS\\s+(\\w+)/i,
      'MATCH $1 RETURN count(*) AS $2',
    )
    .replace(/\\(desc:NostrEventTag/g, '(descr:NostrEventTag')
    .replace(/\\bdesc\\.value\\b/g, 'descr.value');
  const runCypher = async (q, p = {}) => {
    if (failReadsLeft > 0) { failReadsLeft--; throw new Error('simulated read failure'); }
    return E.run(state, adaptCypher(q), p || {}, { write: false }).rows;
  };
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
  // An item's relay event with the d tags a case gives.
  if (spec.itemEvent) {
    relayEvents.set('39999:' + TA_PUB + ':' + spec.itemEvent.d, signEv(TA_PRIV, { kind: 39999, tags: [...spec.itemEvent.dTags.map((d) => ['d', d]), ['name', spec.itemEvent.name], ...(spec.itemEvent.tags || [])] }));
  }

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
          const ds = (ev.tags || []).filter((t) => t[0] === 'd').map((t) => t[1]);
          if (!ds.some((d) => filter['#d'].includes(d))) continue;
        }
        out.push(ev);
      }
      setImmediate(() => cb && cb(null, out.map((e) => JSON.stringify(e)).join('\\n') + (out.length ? '\\n' : ''), ''));
      return { stdin: new EventEmitter() };
    }
    setImmediate(() => cb && cb(new Error('unexpected exec: ' + s), '', ''));
    return { stdin: new EventEmitter() };
  };

  if (spec.directLinkCheck) {
    const fw = require(path.join(ROOT, 'src/lib/routeFirmware'));
    await fw.load();
    const FS = require(path.join(ROOT, 'src/operations/catalog/graph/_firmwareSafety'));
    const resolveU = (x) => (typeof x === 'string' && x.startsWith('$U.') ? U[x.slice(3)] : x);
    const err = FS.routeLinkLockRefusal(resolveU(spec.directLinkCheck.from), resolveU(spec.directLinkCheck.to), spec.directLinkCheck.relType);
    process.stdout.write('\\n@@RESULT@@' + JSON.stringify({ err: err ? { code: err.code, message: err.message } : null }) + '\\n');
    return;
  }

  if (spec.opCheck) {
    const fw = require(path.join(ROOT, 'src/lib/routeFirmware'));
    await fw.load();
    const ops = require(path.join(ROOT, 'src/operations'));
    const op = ops.findOperation('graph', 'add-to-concept');
    const resolveKey = (u) => byUuid.get(u.startsWith('$U.') ? U[u.slice(3)] : u).key;
    const caller = { role: 'owner', pubkey: OWNER_PUB };
    const result = await ops.callOperation(op, {
      node: resolveKey(spec.opCheck.item),
      concept: resolveKey(spec.opCheck.concept),
      set: resolveKey(spec.opCheck.set),
      tolerate: true,
    }, { caller }, { source: 'body' });
    process.stdout.write('\\n@@RESULT@@' + JSON.stringify({ status: result.status, code: result.body?.code || null, ok: result.status === 200 }) + '\\n');
    return;
  }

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
  /** One call on the graph as it stands, and what it changed. */
  const callAndReport = async (sp) => {
    const beforePub = publishedEvents.length, beforeW = neo4jWrites;
    const nodeCount = () => state.nodes.filter((n) => !n.labels.includes('NostrEventTag')).length;
    const beforeNodes = nodeCount();
    const res = await callApp(sp.route, resolveBody(sp.body || {}), { asInstall: !!sp.asInstall });
    const pNode = state.nodes.find((n) => n.props.uuid === U.fwLockedProp);
    const fwPropRels = pNode ? state.rels.filter((r) => r.from === pNode.eid || r.to === pNode.eid).map((r) => r.type).sort() : [];
    const pubDTags = publishedEvents.slice(beforePub).map((e) => (e.tags || []).find((t) => t[0] === 'd')?.[1] || null);
    return {
      res,
      publishedDelta: publishedEvents.length - beforePub,
      pubDTags,
      writesDelta: neo4jWrites - beforeW,
      nodesDelta: nodeCount() - beforeNodes,
      fwPropRels,
      links: sp.showLinks ? linksOf(state, sp.showLinks) : null,
    };
  };
  if (spec.batch) {
    // Many cases in one process, each on a graph of its own.
    const outs = [];
    for (const sp of spec.batch) {
      Object.assign(state, buildState(sp).state);
      require(path.join(ROOT, 'src/lib/installedFirmware')).invalidate();
      const linksBefore = sp.showLinks ? linksOf(state, sp.showLinks) : null;
      outs.push({ ...(await callAndReport(sp)), linksBefore });
    }
    process.stdout.write('\\n@@RESULT@@' + JSON.stringify({ outs }) + '\\n');
    return;
  }
  const out = await callAndReport(spec);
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

/** A node whose second d tag names a firmware node: refused with safety on, done with safety off. */
function assertFurtherDTag(spec, label) {
  assertRefused(runChild(spec), 'firmware-node', `${label}, a further d tag names a firmware node, safety=true`);
  assertDone(runChild(spec, { safetyOn: false }), `${label}, a further d tag names a firmware node, safety=false`);
}

test('MN1: normalize/json and normalize/skeleton check every role individually and match signing d-tag order', () => {
  // normalize/json: firmware concept 'word' -> 409 on, 200 off; ordinary 'note' -> 200 on; sharedtree -> 409
  const jFwOn = runChild({ route: '/api/normalize/json', body: { concept: 'word' } }, { safetyOn: true });
  assert(jFwOn.res.status === 409 && jFwOn.publishedDelta === 0 && jFwOn.writesDelta === 0, `json firmware on: 409 & zero writes; got ${JSON.stringify(jFwOn)}`);
  const jFwOff = runChild({ route: '/api/normalize/json', body: { concept: 'word' } }, { safetyOn: false });
  assert(jFwOff.res.status === 200 && jFwOff.res.body.success === true, `json firmware off: 200; got ${JSON.stringify(jFwOff.res)}`);
  const jOrdOn = runChild({ route: '/api/normalize/json', body: { concept: 'note' } }, { safetyOn: true });
  assert(jOrdOn.res.status === 200 && jOrdOn.res.body.success === true, `json ordinary on: 200; got ${JSON.stringify(jOrdOn.res)}`);
  const jSharedTree = runChild({ route: '/api/normalize/json', body: { concept: 'sharedtree' } }, { safetyOn: true });
  assert(jSharedTree.res.status === 409 && jSharedTree.publishedDelta === 0 && jSharedTree.writesDelta === 0, `json last-node-locked: 409 & zero writes; got ${JSON.stringify(jSharedTree)}`);

  // Lock EACH of the 7 json roles on ordinary 'note' individually -> 409 & 0 writes!
  for (const roleKey of ['noteHeader', 'noteSup', 'noteSchema', 'notePP', 'noteCore', 'noteCG', 'notePTG']) {
    const r = runChild({ route: '/api/normalize/json', body: { concept: 'note' }, extraFwNodes: ['$U.' + roleKey] }, { safetyOn: true });
    assert(r.res.status === 409 && r.publishedDelta === 0 && r.writesDelta === 0, `json lock ${roleKey}: 409 & zero writes; got ${JSON.stringify(r)}`);
  }

  // Two d tags on json: one names a firmware node -> 409 with safety on, in either order; the record -> 409 with safety off too
  const j2Fw = runChild({ route: '/api/normalize/json', body: { concept: 'twod' }, scenario: 'twod-fw-first' }, { safetyOn: true });
  assert(j2Fw.res.status === 409 && j2Fw.publishedDelta === 0 && j2Fw.writesDelta === 0, `json 2d fw first: 409; got ${JSON.stringify(j2Fw)}`);
  assertFurtherDTag({ route: '/api/normalize/json', body: { concept: 'twod' }, scenario: 'twod-ord-first' }, 'json');
  const j2Rec = runChild({ route: '/api/normalize/json', body: { concept: 'twod' }, scenario: 'twod-rec-first' }, { safetyOn: false });
  assert(j2Rec.res.status === 409 && j2Rec.res.body.code === 'firmware-record' && j2Rec.publishedDelta === 0 && j2Rec.writesDelta === 0, `json 2d record off: 409 firmware-record; got ${JSON.stringify(j2Rec)}`);

  // normalize/skeleton: firmware/ordinary/last-node + EACH of the 7 missing skeleton roles individually!
  const sFwOn = runChild({ route: '/api/normalize/skeleton', body: { concept: 'fwskel' } }, { safetyOn: true });
  assert(sFwOn.res.status === 409 && sFwOn.publishedDelta === 0 && sFwOn.writesDelta === 0, `skeleton firmware on: 409; got ${JSON.stringify(sFwOn)}`);
  const sFwOff = runChild({ route: '/api/normalize/skeleton', body: { concept: 'fwskel' } }, { safetyOn: false });
  assert(sFwOff.res.status === 200 && sFwOff.res.body.success === true, `skeleton firmware off: 200; got ${JSON.stringify(sFwOff.res)}`);
  const sOrdOn = runChild({ route: '/api/normalize/skeleton', body: { concept: 'skelfresh' } }, { safetyOn: true });
  assert(sOrdOn.res.status === 200 && sOrdOn.res.body.success === true, `skeleton ordinary on: 200; got ${JSON.stringify(sOrdOn.res)}`);
  for (const suffix of ['superset', 'schema', 'primary-property', 'properties', 'core-nodes-graph', 'concept-graph', 'property-tree-graph']) {
    const addr = '39999:' + HOST_TA_PUB + ':skelfresh-' + suffix;
    const r = runChild({ route: '/api/normalize/skeleton', body: { concept: 'skelfresh' }, extraFwNodes: [addr] }, { safetyOn: true });
    assert(r.res.status === 409 && r.publishedDelta === 0 && r.writesDelta === 0, `skeleton lock ${suffix}: 409 & zero writes; got ${JSON.stringify(r)}`);
  }
});

test('MN2: generate-property-tree and create-property cover planned props, orphans, two graphs, and ordered d-tags', () => {
  // generate-property-tree matrix
  const gFwOn = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'word' } }, { safetyOn: true });
  assert(gFwOn.res.status === 409 && gFwOn.publishedDelta === 0 && gFwOn.writesDelta === 0, `gen-prop-tree firmware on: 409; got ${JSON.stringify(gFwOn)}`);
  const gFwOff = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'word' } }, { safetyOn: false });
  assert(gFwOff.res.status === 200 && gFwOff.res.body.success === true, `gen-prop-tree firmware off: 200; got ${JSON.stringify(gFwOff.res)}`);
  const gOrdOn = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'note' } }, { safetyOn: true });
  assert(gOrdOn.res.status === 200 && gOrdOn.res.body.success === true, `gen-prop-tree ordinary on: 200; got ${JSON.stringify(gOrdOn.res)}`);
  const gSharedTree = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'sharedtree' } }, { safetyOn: true });
  assert(gSharedTree.res.status === 409 && gSharedTree.publishedDelta === 0 && gSharedTree.writesDelta === 0, `gen-prop-tree last-node-locked: 409; got ${JSON.stringify(gSharedTree)}`);
  // Locked planned property alone
  const gPlan = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'note' }, extraFwNodes: ['$U.noteTitleProp'] }, { safetyOn: true });
  assert(gPlan.res.status === 409 && gPlan.publishedDelta === 0 && gPlan.writesDelta === 0, `gen-prop-tree locked planned prop: 409; got ${JSON.stringify(gPlan)}`);
  // Locked existing orphan alone
  const gOrph = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'note' }, scenario: 'existing-orphan' }, { safetyOn: true });
  assert(gOrph.res.status === 409 && gOrph.publishedDelta === 0 && gOrph.writesDelta === 0 && gOrph.fwPropRels.includes('IS_A_PROPERTY_OF') && gOrph.fwPropRels.includes('HAS_ELEMENT'),
    `gen-prop-tree existing orphan: 409 & rels intact; got ${JSON.stringify(gOrph)}`);
  // Newly-joined locked orphan (linked through ordinary planned node)
  const gJoin = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'note' }, scenario: 'newly-joined-orphan' }, { safetyOn: true });
  assert(gJoin.res.status === 409 && gJoin.publishedDelta === 0 && gJoin.writesDelta === 0 && gJoin.fwPropRels.includes('IS_A_PROPERTY_OF') && gJoin.fwPropRels.includes('HAS_ELEMENT'),
    `gen-prop-tree newly-joined orphan: 409 & rels intact; got ${JSON.stringify(gJoin)}`);
  // Two d tags on propGraphUuid
  const g2Fw = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'twod' }, scenario: 'twod-fw-first' }, { safetyOn: true });
  assert(g2Fw.res.status === 409 && g2Fw.publishedDelta === 0 && g2Fw.writesDelta === 0, `gen-prop-tree 2d fw first: 409; got ${JSON.stringify(g2Fw)}`);
  assertFurtherDTag({ route: '/api/normalize/generate-property-tree', body: { concept: 'twod' }, scenario: 'twod-ord-first' }, 'gen-prop-tree');
  const g2Rec = runChild({ route: '/api/normalize/generate-property-tree', body: { concept: 'twod' }, scenario: 'twod-rec-first' }, { safetyOn: false });
  assert(g2Rec.res.status === 409 && g2Rec.res.body.code === 'firmware-record' && g2Rec.publishedDelta === 0 && g2Rec.writesDelta === 0, `gen-prop-tree 2d record off: 409; got ${JSON.stringify(g2Rec)}`);

  // create-property matrix
  const pFwOn = runChild({ route: '/api/normalize/create-property', body: { concept: 'word', name: 'extraProp', type: 'string' } }, { safetyOn: true });
  assert(pFwOn.res.status === 409 && pFwOn.publishedDelta === 0 && pFwOn.writesDelta === 0, `create-property firmware on: 409; got ${JSON.stringify(pFwOn)}`);
  const pFwOff = runChild({ route: '/api/normalize/create-property', body: { concept: 'word', name: 'extraProp', type: 'string' } }, { safetyOn: false });
  assert(pFwOff.res.status === 200 && pFwOff.res.body.success === true, `create-property firmware off: 200; got ${JSON.stringify(pFwOff.res)}`);
  const pOrdOn = runChild({ route: '/api/normalize/create-property', body: { concept: 'note', name: 'extraProp', type: 'string' } }, { safetyOn: true });
  assert(pOrdOn.res.status === 200 && pOrdOn.res.body.success === true, `create-property ordinary on: 200; got ${JSON.stringify(pOrdOn.res)}`);
  const pSharedTree = runChild({ route: '/api/normalize/create-property', body: { concept: 'sharedtree', name: 'extraProp', type: 'string' } }, { safetyOn: true });
  assert(pSharedTree.res.status === 409 && pSharedTree.publishedDelta === 0 && pSharedTree.writesDelta === 0, `create-property last-node-locked: 409; got ${JSON.stringify(pSharedTree)}`);
  // Locked new property address alone
  const pNew = runChild({ route: '/api/normalize/create-property', body: { concept: 'note', name: 'extraProp', type: 'string' }, extraFwNodes: ['$U.noteNewProp'] }, { safetyOn: true });
  assert(pNew.res.status === 409 && pNew.publishedDelta === 0 && pNew.writesDelta === 0, `create-property locked new addr: 409; got ${JSON.stringify(pNew)}`);
  // Locked parent alone
  const pPar = runChild({ route: '/api/normalize/create-property', body: { concept: 'note', name: 'extraProp', type: 'string' }, extraFwNodes: ['$U.notePP'] }, { safetyOn: true });
  assert(pPar.res.status === 409 && pPar.publishedDelta === 0 && pPar.writesDelta === 0, `create-property locked parent: 409; got ${JSON.stringify(pPar)}`);
  // Two graphs on header: TapestryNode ordinary + NostrEvent firmware -> 409; reverse -> 200
  const p2Fw = runChild({ route: '/api/normalize/create-property', body: { concept: 'twog', name: 'extraProp', type: 'string' }, scenario: 'two-graphs-fw-ev' }, { safetyOn: true });
  assert(p2Fw.res.status === 409 && p2Fw.publishedDelta === 0 && p2Fw.writesDelta === 0, `create-property 2 graphs fw NostrEvent: 409; got ${JSON.stringify(p2Fw)}`);
  const p2Ord = runChild({ route: '/api/normalize/create-property', body: { concept: 'twog', name: 'extraProp', type: 'string' }, scenario: 'two-graphs-ord-ev' }, { safetyOn: true });
  assert(p2Ord.res.status === 200 && p2Ord.res.body.success === true, `create-property 2 graphs ord NostrEvent: 200; got ${JSON.stringify(p2Ord.res)}`);
  // Two d tags on propGraphUuid
  const pd2Fw = runChild({ route: '/api/normalize/create-property', body: { concept: 'twod', name: 'extraProp', type: 'string' }, scenario: 'twod-fw-first' }, { safetyOn: true });
  assert(pd2Fw.res.status === 409 && pd2Fw.publishedDelta === 0 && pd2Fw.writesDelta === 0, `create-property 2d fw first: 409; got ${JSON.stringify(pd2Fw)}`);
  assertFurtherDTag({ route: '/api/normalize/create-property', body: { concept: 'twod', name: 'extraProp', type: 'string' }, scenario: 'twod-ord-first' }, 'create-property');
  const pd2Rec = runChild({ route: '/api/normalize/create-property', body: { concept: 'twod', name: 'extraProp', type: 'string' }, scenario: 'twod-rec-first' }, { safetyOn: false });
  assert(pd2Rec.res.status === 409 && pd2Rec.res.body.code === 'firmware-record' && pd2Rec.publishedDelta === 0 && pd2Rec.writesDelta === 0, `create-property 2d record off: 409; got ${JSON.stringify(pd2Rec)}`);
});

test('MN3: add-node-as-element pre-checks concept graph and ordered d-tags, opens for install mark, and always refuses record', () => {
  const aFwOn = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.wordHeader', nodeUuid: '$U.ordElem2' } }, { safetyOn: true });
  assert(aFwOn.res.status === 409 && aFwOn.publishedDelta === 0 && aFwOn.writesDelta === 0, `add-node-as-element firmware on: 409; got ${JSON.stringify(aFwOn)}`);
  const aSharedCg = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.sharedCgHeader', nodeUuid: '$U.ordElem2' } }, { safetyOn: true });
  assert(aSharedCg.res.status === 409 && aSharedCg.publishedDelta === 0 && aSharedCg.writesDelta === 0, `add-node-as-element last-node-locked: 409; got ${JSON.stringify(aSharedCg)}`);
  const aFwOff = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.wordHeader', nodeUuid: '$U.ordElem2' } }, { safetyOn: false });
  assert(aFwOff.res.status === 200 && aFwOff.res.body.success === true, `add-node-as-element firmware off: 200; got ${JSON.stringify(aFwOff.res)}`);
  const aInstall = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.wordHeader', nodeUuid: '$U.ordElem2' }, asInstall: true }, { safetyOn: true });
  assert(aInstall.res.body && aInstall.res.body.success === true, `add-node-as-element install mark: 200; got ${JSON.stringify(aInstall.res)}`);
  const aOrdOn = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.noteHeader', nodeUuid: '$U.ordElem2' } }, { safetyOn: true });
  assert(aOrdOn.res.status === 200 && aOrdOn.res.body.success === true, `add-node-as-element ordinary on: 200; got ${JSON.stringify(aOrdOn.res)}`);
  const a2Fw = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.twoDH', nodeUuid: '$U.ordElem2' }, scenario: 'twod-fw-first' }, { safetyOn: true });
  assert(a2Fw.res.status === 409 && a2Fw.publishedDelta === 0 && a2Fw.writesDelta === 0, `add-node-as-element 2d fw first: 409; got ${JSON.stringify(a2Fw)}`);
  assertFurtherDTag({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.twoDH', nodeUuid: '$U.ordElem2' }, scenario: 'twod-ord-first' }, 'add-node-as-element');
  const a2Rec = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.twoDH', nodeUuid: '$U.ordElem2' }, scenario: 'twod-rec-first' }, { safetyOn: false });
  assert(a2Rec.res.status === 409 && a2Rec.res.body.code === 'firmware-record' && a2Rec.publishedDelta === 0 && a2Rec.writesDelta === 0, `add-node-as-element 2d record off: 409; got ${JSON.stringify(a2Rec)}`);
  for (const safetyOn of [true, false]) {
    const aRec = runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.noteHeader', nodeUuid: '$U.record' } }, { safetyOn });
    assert(aRec.res.status === 409 && aRec.writesDelta === 0 && aRec.publishedDelta === 0, `add-node-as-element record safety=${safetyOn}: 409; got ${JSON.stringify(aRec)}`);
  }
});

test('MN4: add-to-set matches graph add-to-concept across (item, set) pairs, skips re-signing firmware items when on, always refuses record, and fails closed when unlisted/unread', () => {
  // Record as item and as set -> always 409 (firmware-node on, firmware-record off)
  for (const safetyOn of [true, false]) {
    const wantCode = safetyOn ? 'firmware-node' : 'firmware-record';
    const rItem = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'installed firmware' } }, { safetyOn });
    assert(rItem.res.status === 409 && rItem.res.body.code === wantCode && rItem.publishedDelta === 0 && rItem.writesDelta === 0,
      `add-to-set record item safety=${safetyOn}: 409 ${wantCode}; got ${JSON.stringify(rItem)}`);
    const rSet = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'installed firmware', itemName: 'Ord Elem 2' } }, { safetyOn });
    assert(rSet.res.status === 409 && rSet.res.body.code === wantCode && rSet.publishedDelta === 0 && rSet.writesDelta === 0,
      `add-to-set record set safety=${safetyOn}: 409 ${wantCode}; got ${JSON.stringify(rSet)}`);
  }

  // Parity matrix with graph add-to-concept for allowed/refused pairs (safety on & off)
  const pairs = [
    { label: 'ord-item-into-ord-set', setName: 'Ord Set', itemName: 'Ord Elem 2', concept: '$U.noteHeader', setU: '$U.ordSet', itemU: '$U.ordElem2', expectOk: true },
    { label: 'ord-item-into-fw-set', setName: 'Dog FW Set', itemName: 'Ord Elem 2', concept: '$U.dogHeader', setU: '$U.dogSet', itemU: '$U.ordElem2', expectOk: true },
    { label: 'fw-item-into-ord-set', setName: 'Ord Set', itemName: 'FW Elem', concept: '$U.noteHeader', setU: '$U.ordSet', itemU: '$U.fwElem', expectOk: true, fwItem: true },
    { label: 'fw-item-into-fw-set', setName: 'Dog FW Set', itemName: 'FW Elem', concept: '$U.dogHeader', setU: '$U.dogSet', itemU: '$U.fwElem', expectOk: true, fwItem: true },
    { label: 'prop-item-into-ord-set', setName: 'Ord Set', itemName: 'Ord Prop Item', concept: '$U.noteHeader', setU: '$U.ordSet', itemU: '$U.ordPropItem', expectOk: false, expectCode: 'made-elsewhere' },
    { label: 'fw-made-elsewhere-into-ord-set', setName: 'Ord Set', itemName: 'word primary property', concept: '$U.noteHeader', setU: '$U.ordSet', itemU: '$U.wordPP', expectOk: false, expectCode: 'made-elsewhere' },
    { label: 'fw-made-elsewhere-into-fw-set', setName: 'Dog FW Set', itemName: 'word primary property', concept: '$U.dogHeader', setU: '$U.dogSet', itemU: '$U.wordPP', expectOk: false, expectCode: 'made-elsewhere' },
    { label: 'record-item-into-ord-set', setName: 'Ord Set', itemName: 'installed firmware', concept: '$U.noteHeader', setU: '$U.ordSet', itemU: '$U.record', expectOk: false },
    { label: 'record-item-into-fw-set', setName: 'Dog FW Set', itemName: 'installed firmware', concept: '$U.dogHeader', setU: '$U.dogSet', itemU: '$U.record', expectOk: false },
    { label: 'ord-item-into-record-set', setName: 'installed firmware', itemName: 'Ord Elem 2', concept: '$U.noteHeader', setU: '$U.record', itemU: '$U.ordElem2', expectOk: false },
  ];
  for (const safetyOn of [true, false]) {
    for (const p of pairs) {
      const routeOut = runChild({ route: '/api/normalize/add-to-set', body: { setName: p.setName, itemName: p.itemName } }, { safetyOn });
      const opOut = runChild({ opCheck: { item: p.itemU, concept: p.concept, set: p.setU } }, { safetyOn });
      const routeOk = routeOut.res.status === 200 && routeOut.res.body.success === true;
      assert(routeOk === opOut.ok && routeOk === p.expectOk,
        `parity ${p.label} safety=${safetyOn}: routeOk=${routeOk} (${routeOut.res.status} ${routeOut.res.body?.code}), opOk=${opOut.ok} (${opOut.status} ${opOut.code})`);
      if (p.expectCode) {
        assert(routeOut.res.body.code === p.expectCode, `parity ${p.label} code=${p.expectCode}; got ${routeOut.res.body.code}`);
      }
      if (p.fwItem && safetyOn) {
        assert(!routeOut.pubDTags.includes('fw-sample-elem'), `fw item must not be re-signed while safety is on; pubDTags=${JSON.stringify(routeOut.pubDTags)}`);
      }
      if (p.fwItem && !safetyOn) {
        assert(routeOut.pubDTags.includes('fw-sample-elem'), `fw item is re-signed while safety is off; pubDTags=${JSON.stringify(routeOut.pubDTags)}`);
      }
    }
  }

  // Unlisted firmware (no record) -> 409 firmware-unlisted on both safety states
  for (const safetyOn of [true, false]) {
    const unlisted = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'Ord Elem 2' }, omitRecord: true }, { safetyOn });
    assert(unlisted.res.status === 409 && unlisted.res.body.code === 'firmware-unlisted' && unlisted.publishedDelta === 0 && unlisted.writesDelta === 0,
      `add-to-set unlisted safety=${safetyOn}: 409 firmware-unlisted; got ${JSON.stringify(unlisted)}`);
  }
  // Unread installed-firmware list (safety on): matches graph add-to-concept (treats assistant items as
  // firmware's, so it skips re-signing the item event while still refusing the record)
  const unread = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'Ord Elem 2' }, failReads: 1 }, { safetyOn: true });
  assert(unread.res.status === 200 && !unread.pubDTags.includes('ord-sample-elem-2'),
    `add-to-set unread list safety=true: must not re-sign assistant item; got ${JSON.stringify(unread)}`);
  const unreadRec = runChild({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'installed firmware' }, failReads: 1 }, { safetyOn: true });
  assert(unreadRec.res.status === 409 && unreadRec.res.body.code === 'firmware-node' && unreadRec.publishedDelta === 0 && unreadRec.writesDelta === 0,
    `add-to-set unread list record safety=true: 409 firmware-node; got ${JSON.stringify(unreadRec)}`);
});

test('MN5: prune-superset-edges keeps one edge of a mutual loop, checks later locked links, covers both link-lock branches, and create-set guards record/node/install', () => {
  // Firmware prune on/off + ordinary prune
  for (const relType of ['IS_A_SUPERSET_OF', 'HAS_ELEMENT']) {
    const pFwOn = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'word', relType } }, { safetyOn: true });
    assert(pFwOn.res.status === 409 && pFwOn.writesDelta === 0, `prune firmware ${relType} on: 409; got ${JSON.stringify(pFwOn)}`);
    const pFwOff = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'word', relType } }, { safetyOn: false });
    assert(pFwOff.res.status === 200 && pFwOff.res.body.success === true && pFwOff.writesDelta > 0, `prune firmware ${relType} off: 200; got ${JSON.stringify(pFwOff)}`);
  }
  const pOrdOn = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'note', relType: 'IS_A_SUPERSET_OF' } }, { safetyOn: true });
  assert(pOrdOn.res.status === 200 && pOrdOn.res.body.success === true && pOrdOn.writesDelta > 0, `prune ordinary on: 200; got ${JSON.stringify(pOrdOn)}`);

  // Mutual loop: prunes 1, keeps 1 (matches sequential per-edge checking)
  for (const safetyOn of [true, false]) {
    const loop = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'note', relType: 'IS_A_SUPERSET_OF' }, scenario: 'loop' }, { safetyOn });
    assert(loop.res.status === 200 && loop.res.body.pruned.length === 2 && loop.res.body.kept.length === 2,
      `prune mutual loop safety=${safetyOn}: expected 2 pruned (ordSubSet + 1 loop) & 2 kept (ordSet + 1 loop); got pruned=${loop.res.body.pruned.length} kept=${loop.res.body.kept.length}`);
  }

  // Locked link AFTER the first (1st pruned is ordinary ordSubSet, 2nd is firmware-made noteSup -> ord-extra-subset)
  const p2 = runChild({
    route: '/api/normalize/prune-superset-edges',
    body: { concept: 'note', relType: 'IS_A_SUPERSET_OF' },
    scenario: 'prune-second-locked',
    extraFwRels: [{ from: '$U.noteSup', type: 'IS_A_SUPERSET_OF', to: '39999:' + HOST_TA_PUB + ':ord-extra-subset' }],
  }, { safetyOn: true });
  assert(p2.res.status === 409 && p2.writesDelta === 0, `prune second link locked: 409 & zero writes; got ${JSON.stringify(p2)}`);

  // Direct routeLinkLockRefusal tests: madeByFirmware alone (ordinary ends) & bothFirmware alone (unlisted link)
  const madeOnly = runChild({
    directLinkCheck: { from: '$U.noteSup', to: '$U.ordElem2', relType: 'HAS_ELEMENT' },
    extraFwRels: [{ from: '$U.noteSup', type: 'HAS_ELEMENT', to: '$U.ordElem2' }],
  }, { safetyOn: true });
  assert(madeOnly.err && madeOnly.err.code === 'firmware-membership', `madeByFirmware alone: refused firmware-membership; got ${JSON.stringify(madeOnly)}`);
  const bothOnly = runChild({
    directLinkCheck: { from: '$U.fwElem', to: '$U.fwSet', relType: 'IS_A_SUPERSET_OF' },
  }, { safetyOn: true });
  assert(bothOnly.err && bothOnly.err.code === 'firmware-link', `bothFirmware alone: refused firmware-link; got ${JSON.stringify(bothOnly)}`);

  // create-set matrix
  const csFwOn = runChild({ route: '/api/normalize/create-set', body: { name: 'FW Set', parentUuid: '$U.wordSup', dTag: 'fw-sample-set' } }, { safetyOn: true });
  assert(csFwOn.res.status === 409 && csFwOn.publishedDelta === 0 && csFwOn.writesDelta === 0, `create-set firmware dTag on: 409; got ${JSON.stringify(csFwOn)}`);
  const csFwInstall = runChild({ route: '/api/normalize/create-set', body: { name: 'FW Set', parentUuid: '$U.wordSup', dTag: 'fw-sample-set' }, asInstall: true }, { safetyOn: true });
  assert(csFwInstall.res.body && csFwInstall.res.body.success === true, `create-set install mark: 200; got ${JSON.stringify(csFwInstall.res)}`);
  for (const safetyOn of [true, false]) {
    const csRecD = runChild({ route: '/api/normalize/create-set', body: { name: 'Bad', parentUuid: '$U.noteSup', dTag: 'installed-firmware' } }, { safetyOn });
    assert(csRecD.res.status === 409 && csRecD.publishedDelta === 0 && csRecD.writesDelta === 0, `create-set record dTag safety=${safetyOn}: 409; got ${JSON.stringify(csRecD)}`);
    const csRecP = runChild({ route: '/api/normalize/create-set', body: { name: 'Under Rec', parentUuid: '$U.record' } }, { safetyOn });
    assert(csRecP.res.status === 409 && csRecP.publishedDelta === 0 && csRecP.writesDelta === 0, `create-set record parent safety=${safetyOn}: 409; got ${JSON.stringify(csRecP)}`);
  }
  const csOrdOn = runChild({ route: '/api/normalize/create-set', body: { name: 'Brand New Set', parentUuid: '$U.noteSup' } }, { safetyOn: true });
  assert(csOrdOn.res.status === 200 && csOrdOn.res.body.success === true, `create-set ordinary on: 200; got ${JSON.stringify(csOrdOn.res)}`);
});

test('MN6: apply-enumerations and wire-implicit-elements refuse before the first write for every lock, including primary property and cross-concept redundant links', () => {
  // apply-enumerations matrix
  const aeFwOn = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'word' } }, { safetyOn: true });
  assert(aeFwOn.res.status === 409 && aeFwOn.publishedDelta === 0 && aeFwOn.writesDelta === 0, `apply-enumerations firmware on: 409; got ${JSON.stringify(aeFwOn)}`);
  const aeFwInst = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'word' }, asInstall: true }, { safetyOn: true });
  assert(aeFwInst.res.body && aeFwInst.res.body.success === true && aeFwInst.res.body.updated === 1, `apply-enumerations install mark: updated=1; got ${JSON.stringify(aeFwInst.res)}`);
  const aeFwOff = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'word' } }, { safetyOn: false });
  assert(aeFwOff.res.status === 200 && aeFwOff.res.body.success === true && aeFwOff.res.body.updated === 1, `apply-enumerations off: updated=1; got ${JSON.stringify(aeFwOff.res)}`);
  const aeOrdOn = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'note' } }, { safetyOn: true });
  assert(aeOrdOn.res.status === 200 && aeOrdOn.res.body.success === true && aeOrdOn.res.body.updated === 1, `apply-enumerations ordinary on: updated=1; got ${JSON.stringify(aeOrdOn.res)}`);
  // Link check alone: firmware-made ENUMERATES between ordinary noteSup and ordinary noteSchema
  const aeLinkOnly = runChild({
    route: '/api/normalize/apply-enumerations',
    body: { concept: 'note' },
    extraFwRels: [{ from: '$U.noteSup', type: 'ENUMERATES', to: '$U.noteSchema' }],
  }, { safetyOn: true });
  assert(aeLinkOnly.res.status === 409 && aeLinkOnly.res.body.code === 'firmware-link' && aeLinkOnly.writesDelta === 0, `apply-enumerations link only: 409 firmware-link; got ${JSON.stringify(aeLinkOnly)}`);
  // Address check alone: ordinary ENUMERATES into firmware noteSchema, AND locked noteHeader alone
  const aeAddrOnly = runChild({
    route: '/api/normalize/apply-enumerations',
    body: { concept: 'note' },
    extraFwNodes: ['$U.noteSchema'],
  }, { safetyOn: true });
  assert(aeAddrOnly.res.status === 409 && aeAddrOnly.res.body.code === 'firmware-node' && aeAddrOnly.writesDelta === 0, `apply-enumerations addr only: 409 firmware-node; got ${JSON.stringify(aeAddrOnly)}`);
  const aeHeaderOnly = runChild({
    route: '/api/normalize/apply-enumerations',
    body: { concept: 'note' },
    extraFwNodes: ['$U.noteHeader'],
  }, { safetyOn: true });
  assert(aeHeaderOnly.res.status === 409 && aeHeaderOnly.res.body.code === 'firmware-concept' && aeHeaderOnly.writesDelta === 0, `apply-enumerations header only: 409 firmware-concept; got ${JSON.stringify(aeHeaderOnly)}`);
  // Two concepts, 2nd concept's primary property locked -> 409 & ZERO writes (1st concept untouched)
  const aeTwoPP = runChild({
    route: '/api/normalize/apply-enumerations',
    body: {},
    omitWordConcept: true,
    omitWordEnum: true,
    scenario: 'enum-two-concepts',
    extraFwNodes: ['$U.enumBetaPP'],
  }, { safetyOn: true });
  assert(aeTwoPP.res.status === 409 && aeTwoPP.writesDelta === 0 && aeTwoPP.publishedDelta === 0, `apply-enumerations 2-concept locked PP: 409 & zero writes; got ${JSON.stringify(aeTwoPP)}`);
  // Ordered d-tags on schema / primary property
  const ae2Fw = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'twod' }, scenario: 'twod-fw-first' }, { safetyOn: true });
  assert(ae2Fw.res.status === 409 && ae2Fw.writesDelta === 0 && ae2Fw.publishedDelta === 0, `apply-enumerations 2d fw first: 409; got ${JSON.stringify(ae2Fw)}`);
  assertFurtherDTag({ route: '/api/normalize/apply-enumerations', body: { concept: 'twod' }, scenario: 'twod-ord-first' }, 'apply-enumerations');
  const ae2Rec = runChild({ route: '/api/normalize/apply-enumerations', body: { concept: 'twod' }, scenario: 'twod-rec-first' }, { safetyOn: false });
  assert(ae2Rec.res.status === 409 && ae2Rec.res.body.code === 'firmware-record' && ae2Rec.writesDelta === 0 && ae2Rec.publishedDelta === 0, `apply-enumerations 2d record off: 409; got ${JSON.stringify(ae2Rec)}`);

  // wire-implicit-elements matrix
  const wiFwOn = runChild({ route: '/api/normalize/wire-implicit-elements', body: { concept: 'word' } }, { safetyOn: true });
  assert(wiFwOn.res.status === 409 && wiFwOn.writesDelta === 0, `wire firmware on: 409; got ${JSON.stringify(wiFwOn)}`);
  const wiFwWireOnly = runChild({ route: '/api/normalize/wire-implicit-elements', body: { concept: 'word', prune: false } }, { safetyOn: true });
  assert(wiFwWireOnly.res.status === 409 && wiFwWireOnly.writesDelta === 0, `wire check alone (prune=false): 409; got ${JSON.stringify(wiFwWireOnly)}`);
  const wiPruneOnly = runChild({
    route: '/api/normalize/wire-implicit-elements',
    body: { concept: 'note', prune: true },
    scenario: 'wire-early-prune',
    extraFwRels: [{ from: '$U.noteSup', type: 'HAS_ELEMENT', to: '$U.ordElem2' }],
  }, { safetyOn: true });
  assert(wiPruneOnly.res.status === 409 && wiPruneOnly.writesDelta === 0, `wire early prune check alone: 409 & zero writes; got ${JSON.stringify(wiPruneOnly)}`);
  // Cross-concept newly-redundant prune -> 409 & ZERO writes!
  const wiCross = runChild({
    route: '/api/normalize/wire-implicit-elements',
    body: {},
    omitWordConcept: true,
    omitWordZ: true,
    scenario: 'wire-cross-concept',
    extraFwRels: [{ from: '$U.betaSup', type: 'HAS_ELEMENT', to: '$U.sharedElem' }],
  }, { safetyOn: true });
  assert(wiCross.res.status === 409 && wiCross.res.body.code === 'firmware-membership' && wiCross.writesDelta === 0, `wire cross-concept late redundant prune: 409 & zero writes; got ${JSON.stringify(wiCross)}`);
  const wiFwInst = runChild({ route: '/api/normalize/wire-implicit-elements', body: { concept: 'word' }, asInstall: true }, { safetyOn: true });
  assert(wiFwInst.res.body && wiFwInst.res.body.success === true && wiFwInst.res.body.wired === 1, `wire install mark: wired=1; got ${JSON.stringify(wiFwInst.res)}`);
  const wiFwOff = runChild({ route: '/api/normalize/wire-implicit-elements', body: { concept: 'word' } }, { safetyOn: false });
  assert(wiFwOff.res.status === 200 && wiFwOff.res.body.success === true && wiFwOff.res.body.wired === 1, `wire off: wired=1; got ${JSON.stringify(wiFwOff.res)}`);
  const wiOrdOn = runChild({ route: '/api/normalize/wire-implicit-elements', body: { concept: 'note' } }, { safetyOn: true });
  assert(wiOrdOn.res.status === 200 && wiOrdOn.res.body.success === true && wiOrdOn.res.body.wired === 1, `wire ordinary on: wired=1; got ${JSON.stringify(wiOrdOn.res)}`);
});

/** The address of the assistant's list item (or, with 39998, header) whose d tag is `d`. */
const at = (d, kind = 39999) => `${kind}:${HOST_TA_PUB}:${d}`;
const NODE = {
  header: ['NostrEvent', 'ListHeader', 'ConceptHeader', 'TapestryNode'],
  superset: ['NostrEvent', 'ListItem', 'Superset', 'TapestryNode'],
  set: ['NostrEvent', 'ListItem', 'Set', 'TapestryNode'],
  item: ['NostrEvent', 'ListItem', 'TapestryNode'],
  property: ['NostrEvent', 'ListItem', 'Property', 'TapestryNode'],
  schema: ['NostrEvent', 'ListItem', 'JSONSchema', 'TapestryNode'],
};
const has = (from, to) => ['HAS_ELEMENT', from, to];
const over = (from, to) => ['IS_A_SUPERSET_OF', from, to];

/** An ordinary concept "gem" with its superset, the sets a, b and c, the item x, and the links given between them. */
function gem(links) {
  const refs = { sup: at('gem-superset'), a: at('gem-a'), b: at('gem-b'), c: at('gem-c'), x: at('gem-x'), bare: 'bare' };
  return {
    addNodes: [
      { uuid: at('gem', 39998), labels: NODE.header, name: 'gem' },
      { uuid: refs.sup, labels: NODE.superset, name: 'gems' },
      ...['a', 'b', 'c'].map((k) => ({ uuid: refs[k], labels: NODE.set, name: k })),
      { uuid: refs.x, labels: NODE.item, name: 'x' },
      { ref: 'bare', labels: ['TapestryNode'], name: 'bare' },
    ],
    addRels: [['IS_THE_CONCEPT_FOR', at('gem', 39998), refs.sup], ...links.map(([type, from, to]) => [type, refs[from], refs[to]])],
  };
}
const gemLinks = (out) => out.links.filter((l) => l.startsWith('gem-') || l.startsWith('bare'))
  .map((l) => l.replace(/gem-superset/g, 'sup').replace(/gem-/g, '').replace('-HAS_ELEMENT->', 'has').replace('-IS_A_SUPERSET_OF->', 'over')).sort();

test('MN7: prune-superset-edges judges a link to an element on paths that use no link twice, where the elements are sets that lead back to the superset', () => {
  const cases = [
    { label: 'the superset is its own element', links: [has('sup', 'sup'), has('sup', 'x')], left: ['sup has sup'] },
    { label: 'the superset is its own element, listed last', links: [has('sup', 'x'), has('sup', 'sup')], left: ['sup has sup'] },
    { label: 'the superset and a set are elements of each other', links: [has('sup', 'a'), has('a', 'sup'), has('sup', 'x')], left: ['a has sup', 'sup has a'] },
    { label: 'the superset has a set as an element that is over the superset', links: [has('sup', 'a'), over('a', 'sup'), has('sup', 'x')], left: ['a over sup', 'sup has a'] },
    { label: 'a ring of three', links: [has('sup', 'a'), has('a', 'b'), has('b', 'sup'), has('sup', 'x')], left: ['a has b', 'b has sup', 'sup has a'] },
    { label: 'a set the superset holds in both ways', links: [has('sup', 'a'), over('sup', 'a')], left: ['sup has a', 'sup over a'] },
    { label: 'a set in both ways, with a ring back to it', links: [has('sup', 'a'), over('sup', 'a'), has('a', 'sup')], left: ['a has sup', 'sup over a'] },
    { label: 'a set in both ways, whose other link leads to an element', links: [has('sup', 'a'), over('sup', 'a'), has('a', 'sup'), has('sup', 'x'), has('a', 'x')], left: ['a has sup', 'a has x', 'sup over a'] },
    { label: 'another way through a set', links: [has('sup', 'x'), over('sup', 'a'), has('a', 'x')], left: ['a has x', 'sup over a'] },
    { label: 'another way through a node without an address', links: [has('sup', 'x'), over('sup', 'bare'), has('bare', 'x')], left: ['bare has x', 'sup over bare'] },
    { label: 'no other way', links: [has('sup', 'x'), over('sup', 'a')], left: ['sup has x', 'sup over a'] },
  ];
  for (const c of cases) {
    for (const safetyOn of [true, false]) {
      const out = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'gem', relType: 'HAS_ELEMENT' }, ...gem(c.links), showLinks: ['HAS_ELEMENT', 'IS_A_SUPERSET_OF'] }, { safetyOn });
      assert(out.res.status === 200 && out.res.body.success === true, `${c.label}, safety=${safetyOn}: 200; got ${JSON.stringify(out.res)}`);
      assert(JSON.stringify(gemLinks(out)) === JSON.stringify(c.left), `${c.label}, safety=${safetyOn}: the links left are ${JSON.stringify(c.left)}; got ${JSON.stringify(gemLinks(out))}`);
    }
  }
  // Links between sets, with the same shapes.
  const setCases = [
    { label: 'the superset is over itself', links: [over('sup', 'sup'), over('sup', 'a')], left: ['sup over sup'] },
    { label: 'the superset and a set are over each other', links: [over('sup', 'a'), over('a', 'sup'), over('sup', 'b')], left: ['a over sup', 'sup over a'] },
    { label: 'another way whose second node has no address', links: [over('sup', 'a'), over('sup', 'b'), over('b', 'bare'), over('bare', 'a')], left: ['bare over a', 'b over bare', 'sup over b'].sort() },
    { label: 'another way whose first node has no address', links: [over('sup', 'a'), over('sup', 'bare'), over('bare', 'a')], left: ['bare over a', 'sup over a', 'sup over bare'] },
  ];
  for (const c of setCases) {
    const out = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'gem', relType: 'IS_A_SUPERSET_OF' }, ...gem(c.links), showLinks: ['HAS_ELEMENT', 'IS_A_SUPERSET_OF'] });
    assert(JSON.stringify(gemLinks(out)) === JSON.stringify(c.left), `${c.label}: the links left are ${JSON.stringify(c.left)}; got ${JSON.stringify(gemLinks(out))}`);
  }
  // A locked link among the ones to prune: nothing is written.
  const ring = gem([has('sup', 'a'), has('a', 'sup'), has('sup', 'x')]);
  const locked = runChild({ route: '/api/normalize/prune-superset-edges', body: { concept: 'gem', relType: 'HAS_ELEMENT' }, ...ring, extraFwRels: [{ from: at('gem-superset'), type: 'HAS_ELEMENT', to: at('gem-x') }], showLinks: ['HAS_ELEMENT', 'IS_A_SUPERSET_OF'] });
  assert(locked.res.status === 409 && locked.res.body.code === 'firmware-membership' && locked.writesDelta === 0, `a locked link to an element: 409 and zero writes; got ${JSON.stringify(locked.res)}`);
  assert(gemLinks(locked).length === 3, `a locked link to an element: every link stays; got ${JSON.stringify(gemLinks(locked))}`);
});

const PROPERTY_LINKS = ['IS_A_PROPERTY_OF', 'HAS_ELEMENT'];
/** The concept "gem" with a schema of one field, its primary property, the nodes given as { d: labels }, and links. */
function gemTree(nodes, links) {
  const pp = at('gem-primary-property');
  const ref = (d) => (d === 'root' ? pp : d === 'properties' ? at('property-superset') : d === 'bare' ? 'bare' : at(d));
  return {
    route: '/api/normalize/generate-property-tree',
    body: { concept: 'gem' },
    showLinks: PROPERTY_LINKS,
    addNodes: [
      { uuid: at('gem', 39998), labels: NODE.header, name: 'gem' },
      { uuid: at('gem-schema'), labels: NODE.schema, name: 'gem schema', tags: [['d', 'gem-schema'], ['json', JSON.stringify({ jsonSchema: { type: 'object', properties: { gem: { type: 'object', properties: { title: { type: 'string' } } } } } })]] },
      { uuid: pp, labels: NODE.property, name: 'gem primary property' },
      { ref: 'bare', labels: ['TapestryNode'], name: 'bare' },
      ...Object.entries(nodes).map(([d, labels]) => ({ uuid: at(d), labels, name: d })),
    ],
    addRels: [
      ['IS_THE_JSON_SCHEMA_FOR', at('gem-schema'), at('gem', 39998)],
      ['IS_THE_PRIMARY_PROPERTY_FOR', pp, at('gem', 39998)],
      ...links.map(([from, to]) => (from === 'properties' ? ['HAS_ELEMENT', ref(from), ref(to)] : ['IS_A_PROPERTY_OF', ref(from), ref(to)])),
    ],
  };
}
/** The nodes whose own property link, or whose place among the properties, is gone after a call. */
function nodesThatLostLinks(out) {
  const left = new Set(out.links);
  return [...new Set(out.linksBefore.filter((l) => !left.has(l)).map((l) => (l.includes(' -HAS_ELEMENT-> ') ? l.split(' ')[2] : l.split(' ')[0])))].sort();
}

test('MN8: generate-property-tree checks every node whose links it takes away, whatever nodes stand between it and the root', () => {
  // The property "leaf" two links below the root, under a node of each kind.
  for (const [label, nodes, mid] of [
    ['a property', { mid: NODE.property, leaf: NODE.property }, 'mid'],
    ['a list item', { mid: NODE.item, leaf: NODE.property }, 'mid'],
    ['a node without an address', { leaf: NODE.property }, 'bare'],
  ]) {
    const tree = gemTree(nodes, [[mid, 'root'], ['leaf', mid], ['properties', 'leaf']]);
    const [free, locked] = runChild({ batch: [tree, { ...tree, extraFwNodes: [at('leaf')] }] }).outs;
    assert(free.res.status === 200 && free.res.body.success === true && nodesThatLostLinks(free).includes('leaf'), `under ${label}: an ordinary property is taken out of the tree; got ${JSON.stringify(free)}`);
    assert(locked.res.status === 409 && locked.res.body.code === 'firmware-node' && locked.writesDelta === 0 && locked.publishedDelta === 0, `under ${label}: a locked property is refused, zero writes; got ${JSON.stringify(locked.res)} after ${locked.writesDelta} writes`);
    assert(nodesThatLostLinks(locked).length === 0, `under ${label}: every link of a locked property stays; got ${JSON.stringify(locked.links)}`);
  }
  // A property under another property that doesn't lead to the root keeps its links.
  const [apart] = runChild({ batch: [gemTree({ top: NODE.property, below: NODE.property }, [['below', 'top'], ['properties', 'below']])] }).outs;
  assert(apart.res.status === 200 && nodesThatLostLinks(apart).length === 0, `a property outside the tree keeps its links; got ${JSON.stringify(apart.links)}`);

  // Random trees of properties and list items: lock each node in turn, and the call is refused exactly for the nodes
  // that lose a link when nothing is locked.
  let seed = 20261224;
  const rnd = (n) => { seed = (seed * 1664525 + 1013904223) % 4294967296; return Math.floor((seed / 4294967296) * n); };
  const trees = [];
  for (let i = 0; i < 60; i++) {
    const names = Array.from({ length: 3 + rnd(5) }, (_, k) => `n${k}`);
    const nodes = Object.fromEntries(names.map((d) => [d, rnd(3) ? NODE.property : NODE.item]));
    const links = names.map((d, k) => [d, ['root', ...names.slice(0, k)][rnd(k + 1)]]);
    for (let k = rnd(3); k > 0; k--) links.push([names[rnd(names.length)], ['root', ...names][rnd(names.length + 1)]]);
    for (const d of names) if (rnd(2)) links.push(['properties', d]);
    trees.push({ names, spec: gemTree(nodes, links) });
  }
  const free = runChild({ batch: trees.map((t) => t.spec) }).outs;
  const cases = trees.flatMap((t, i) => t.names.map((d) => ({ i, d, lost: nodesThatLostLinks(free[i]).includes(d), spec: { ...t.spec, extraFwNodes: [at(d)] } })));
  const outs = runChild({ batch: cases.map((c) => c.spec) }).outs;
  assert(cases.some((c) => c.lost) && cases.some((c) => !c.lost), 'the random trees hold nodes of both kinds');
  const wrong = cases.filter((c, k) => (c.lost ? !(outs[k].res.status === 409 && outs[k].writesDelta === 0 && outs[k].publishedDelta === 0) : outs[k].res.status !== 200));
  assert(wrong.length === 0, `${wrong.length} of ${cases.length} cases on ${trees.length} random trees: a node that loses a link is refused when locked with zero writes, any other isn't; the first ${JSON.stringify(wrong.slice(0, 3).map(({ i, d, lost }) => ({ tree: i, node: d, lost })))}`);
});

/** A case that is refused with nothing signed, published or written. */
function assertRefused(out, code, label) {
  assert(out.res.status === 409 && out.res.body.code === code && out.publishedDelta === 0 && out.writesDelta === 0,
    `${label}: 409 ${code}, nothing published or written; got ${out.res.status} ${JSON.stringify(out.res.body)}, ${out.publishedDelta} published, ${out.writesDelta} writes`);
}
function assertDone(out, label) {
  assert(out.res.status === 200 && out.res.body.success === true, `${label}: 200; got ${out.res.status} ${JSON.stringify(out.res.body)}`);
}

test('MN9: apply-enumerations checks the header, schema node and primary property its save writes, before the first write', () => {
  const all = { route: '/api/normalize/apply-enumerations', body: {}, omitWordConcept: true, omitWordEnum: true };
  const schemaTags = (d, more = []) => [...more, ['d', d], ['name', d], ['json', JSON.stringify({ jsonSchema: { type: 'object', properties: {} } })]];
  // enumbeta's header has two schema nodes. Its enumeration names the second, and the save writes the first.
  const firstSchema = (more) => ({
    ...all,
    scenario: 'enum-two-concepts',
    addNodes: [{ uuid: at('enumbeta-a-schema'), labels: NODE.schema, name: 'enumbeta a schema', tags: schemaTags('enumbeta-a-schema', more), tagUuids: ['m0', 'm1', 'm2', 'm3'] }],
    addRels: [['IS_THE_JSON_SCHEMA_FOR', at('enumbeta-a-schema'), '$U.enumBetaH']],
  });
  const free = runChild(firstSchema());
  assertDone(free, 'two schema nodes, nothing locked');
  assert(free.pubDTags.includes('enumbeta-a-schema') && !free.pubDTags.includes('enumbeta-schema'), `the save writes the first schema node; published ${JSON.stringify(free.pubDTags)}`);
  assertRefused(runChild({ ...firstSchema(), extraFwNodes: [at('enumbeta-a-schema')] }), 'firmware-node', 'the schema node the save writes is locked');
  assertRefused(runChild({ ...firstSchema([['d', 'fw-ptg-node']]) }), 'firmware-node', 'the schema node the save writes lands on a locked address');

  // The enumeration's own header has no tapestryKey and another author, so the save finds the instance's own by name.
  const other = 'bb'.repeat(32);
  const theirs = (d, kind = 39999) => `${kind}:${other}:${d}`;
  const byName = {
    ...all,
    addNodes: [
      { uuid: theirs('gem', 39998), labels: NODE.header, name: 'gem', props: { pubkey: other, tapestryKey: 'none' } },
      { uuid: theirs('gem-schema'), labels: NODE.schema, name: 'their schema', props: { pubkey: other }, tags: [['d', 'gem-schema'], ['json', JSON.stringify({ jsonSchema: { type: 'object', properties: { cut: { type: 'string' } } } })]] },
      { uuid: at('gem', 39998), labels: NODE.header, name: 'gem' },
      { uuid: at('gem-schema'), labels: NODE.schema, name: 'gem schema', tags: schemaTags('gem-schema') },
      { uuid: at('gem-primary-property'), labels: NODE.property, name: 'gem primary property' },
    ],
    addRels: [
      ['IS_THE_JSON_SCHEMA_FOR', theirs('gem-schema'), theirs('gem', 39998)],
      ['IS_THE_JSON_SCHEMA_FOR', at('gem-schema'), at('gem', 39998)],
      ['IS_THE_PRIMARY_PROPERTY_FOR', at('gem-primary-property'), at('gem', 39998)],
      ['ENUMERATES', '$U.noteSup', theirs('gem-schema'), { sourcePath: 'word.slug', destinationPath: 'cut' }],
    ],
  };
  const named = runChild(byName);
  assertDone(named, 'a header found by name, nothing locked');
  assert(named.pubDTags.includes('gem-schema'), `the save writes the own header's schema; published ${JSON.stringify(named.pubDTags)}`);
  assertRefused(runChild({ ...byName, extraFwNodes: [at('gem', 39998)] }), 'firmware-concept', 'the header found by name is locked');
  assertRefused(runChild({ ...byName, extraFwNodes: [at('gem-schema')] }), 'firmware-node', 'its schema node is locked');
  assertRefused(runChild({ ...byName, extraFwNodes: [at('gem-primary-property')] }), 'firmware-node', 'its primary property is locked');
});

test('MN10: add-to-set checks every address the item\'s new event names in a d tag before it signs', () => {
  const add = (dTags) => ({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'Ord Elem 2' }, itemEvent: { d: 'ord-sample-elem-2', dTags, name: 'Ord Elem 2' } });
  assertRefused(runChild(add(['fw-sample-set', 'ord-sample-elem-2'])), 'firmware-node', 'the event lands on a firmware address, safety=true');
  const off = runChild(add(['fw-sample-set', 'ord-sample-elem-2']), { safetyOn: false });
  assertDone(off, 'the event lands on a firmware address, safety=false');
  assert(off.pubDTags[0] === 'fw-sample-set', `the first d tag is the address signed; published ${JSON.stringify(off.pubDTags)}`);
  assertRefused(runChild(add(['installed-firmware', 'ord-sample-elem-2'])), 'firmware-node', 'the event lands on the installed-firmware record, safety=true');
  assertRefused(runChild(add(['installed-firmware', 'ord-sample-elem-2']), { safetyOn: false }), 'firmware-record', 'the event lands on the installed-firmware record, safety=false');
  assertRefused(runChild(add(['ord-sample-elem-2', 'fw-sample-set'])), 'firmware-node', 'a further d tag names a firmware node, safety=true');
  assertDone(runChild(add(['ord-sample-elem-2', 'fw-sample-set']), { safetyOn: false }), 'a further d tag names a firmware node, safety=false');
  assertRefused(runChild(add(['ord-sample-elem-2', 'installed-firmware']), { safetyOn: false }), 'firmware-record', 'a further d tag names the installed-firmware record, safety=false');
  const own = runChild(add(['ord-sample-elem-2', 'ord-sample-other']));
  assertDone(own, 'the event lands on the item\'s own address');
  assert(own.pubDTags[0] === 'ord-sample-elem-2', `the item is signed at its own address; published ${JSON.stringify(own.pubDTags)}`);
});

test('MN11: each check stands alone: one node, link or address is locked and nothing else is', () => {
  // generate-property-tree: an extra property's address, then each of its links.
  const extra = gemTree({ leaf: NODE.property, group: NODE.item }, [['leaf', 'root']]);
  assertRefused(runChild({ ...extra, extraFwNodes: [at('leaf')] }), 'firmware-node', 'property tree, the address of a property it takes out');
  assertRefused(runChild({ ...extra, extraFwRels: [{ from: at('leaf'), type: 'IS_A_PROPERTY_OF', to: at('gem-primary-property') }] }), 'firmware-link', 'property tree, the property link it takes away');
  const inSet = { ...extra, addRels: [...extra.addRels, ['HAS_ELEMENT', at('group'), at('leaf')]] };
  assertRefused(runChild({ ...inSet, extraFwRels: [{ from: at('group'), type: 'HAS_ELEMENT', to: at('leaf') }] }), 'firmware-membership', 'property tree, the membership it takes away');
  assertDone(runChild(inSet), 'property tree, nothing locked');

  // create-property: the concept's header, and its schema.
  const prop = { route: '/api/normalize/create-property', body: { concept: 'note', name: 'extraProp', type: 'string' } };
  assertRefused(runChild({ ...prop, extraFwNodes: ['$U.noteHeader'] }), 'firmware-concept', 'create-property, the header');
  assertRefused(runChild({ ...prop, extraFwNodes: ['$U.noteSchema'] }), 'firmware-node', 'create-property, the schema');

  // add-node-as-element: the link, with firmware's node at each end and an ordinary header and concept graph.
  assertRefused(runChild({ route: '/api/normalize/add-node-as-element', body: { conceptUuid: '$U.noteHeader', nodeUuid: '$U.ordElem2' }, extraFwNodes: ['$U.noteSup', '$U.ordElem2'] }), 'firmware-membership', 'add-node-as-element, the link');

  // add-to-set: an item without a Property label that is an element of the concept property.
  assertRefused(runChild({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'Ord Elem 2' }, addRels: [['HAS_ELEMENT', '$U.propSup', '$U.ordElem2']] }), 'made-elsewhere', 'add-to-set, the concepts the item belongs to');

  // apply-enumerations: the schema node lands on a locked address, and the primary property on its own.
  const landing = {
    route: '/api/normalize/apply-enumerations',
    body: { concept: 'gem' },
    addNodes: [
      { uuid: at('gem', 39998), labels: NODE.header, name: 'gem' },
      { uuid: at('gem-schema'), labels: NODE.schema, name: 'gem schema', tags: [['d', 'fw-ptg-node'], ['d', 'gem-schema'], ['json', JSON.stringify({ jsonSchema: { type: 'object', properties: { cut: { type: 'string' } } } })]], tagUuids: ['g0', 'g1', 'g2'] },
      { uuid: at('gem-primary-property'), labels: NODE.property, name: 'gem primary property' },
    ],
    addRels: [
      ['IS_THE_JSON_SCHEMA_FOR', at('gem-schema'), at('gem', 39998)],
      ['IS_THE_PRIMARY_PROPERTY_FOR', at('gem-primary-property'), at('gem', 39998)],
      ['ENUMERATES', '$U.noteSup', at('gem-schema'), { sourcePath: 'word.slug', destinationPath: 'cut' }],
    ],
  };
  assertRefused(runChild(landing), 'firmware-node', 'apply-enumerations, the address the schema lands on');

  // create-set: the new set's address, under an ordinary parent, with no node there yet.
  const newSet = { route: '/api/normalize/create-set', body: { name: 'New Set', parentUuid: '$U.noteSup', dTag: 'new-set' } };
  assertRefused(runChild({ ...newSet, extraFwNodes: [at('new-set')] }), 'firmware-node', 'create-set, the new set\'s address');
  assertDone(runChild(newSet), 'create-set, nothing locked');
});

test('MN12: wire-implicit-elements plans each concept on the links the ones before it leave', () => {
  // alpha and its set are over each other, so alpha's link to "shared" is taken away; beta, over alpha, then links it.
  const concept = (d) => ({ nodes: [{ uuid: at(d, 39998), labels: NODE.header, name: d }, { uuid: at(`${d}-superset`), labels: NODE.superset, name: `${d}s` }], rel: ['IS_THE_CONCEPT_FOR', at(d, 39998), at(`${d}-superset`)] });
  const alpha = concept('alpha'), beta = concept('beta');
  const item = (d, of) => ({ uuid: at(d), labels: NODE.item, name: d, tags: [['d', d], ['name', d], ['z', at(of, 39998)]] });
  const wire = {
    route: '/api/normalize/wire-implicit-elements',
    body: {},
    omitWordConcept: true,
    omitWordZ: true,
    showLinks: ['HAS_ELEMENT'],
    addNodes: [...alpha.nodes, ...beta.nodes, { uuid: at('alpha-set'), labels: NODE.set, name: 'alpha set' }, item('new-in-alpha', 'alpha'), item('shared', 'beta')],
    addRels: [alpha.rel, beta.rel, over(at('alpha-superset'), at('alpha-set')), over(at('alpha-set'), at('alpha-superset')), over(at('beta-superset'), at('alpha-superset')), has(at('alpha-superset'), at('shared'))],
  };
  const plain = runChild(wire);
  const marked = runChild({ ...wire, asInstall: true });
  assertDone(plain, 'wire-implicit-elements over two concepts');
  assert(plain.links.includes('beta-superset -HAS_ELEMENT-> shared') && !plain.links.includes('alpha-superset -HAS_ELEMENT-> shared'), `beta links "shared" once alpha's link is gone; got ${JSON.stringify(plain.links)}`);
  assert(JSON.stringify(plain.links) === JSON.stringify(marked.links), `the planned pass leaves the links the step-by-step pass leaves; got ${JSON.stringify(plain.links)} against ${JSON.stringify(marked.links)}`);
});

test('MN13: skeleton, create-property and generate-property-tree ask the link lock before they sign, for each link they make', () => {
  // The installed-firmware record stands where a route looks for a concept's superset, or for the concept's schema.
  const RECORD = at('installed-firmware');
  const dropRels = [['IS_THE_CONCEPT_FOR', '$U.propHeader', '$U.propSup']];
  const asSuperset = (concept) => ({ addLabels: [[RECORD, 'Superset']], addRels: [['IS_THE_CONCEPT_FOR', at(concept, 39998), RECORD]] });
  const header = (d) => ({ uuid: at(d, 39998), labels: NODE.header, name: d });
  const both = (spec, label) => {
    assertRefused(runChild(spec), 'firmware-node', `${label}, safety=true`);
    assertRefused(runChild(spec, { safetyOn: false }), 'firmware-record', `${label}, safety=false`);
  };
  const skeleton = { route: '/api/normalize/skeleton', body: { concept: 'gem', node: 'properties' }, addNodes: [header('gem'), header('properties-set')] };
  assertDone(runChild(skeleton), 'skeleton, an ordinary concept');
  both({ ...skeleton, ...asSuperset('properties-set') }, 'skeleton, the superset the new node goes under');
  const schema = { ...skeleton, body: { concept: 'gem', node: 'primary-property' }, addLabels: [[RECORD, 'JSONSchema']], addRels: [['IS_THE_JSON_SCHEMA_FOR', RECORD, at('gem', 39998)]] };
  both(schema, 'skeleton, the schema the primary property goes under');
  both({ route: '/api/normalize/create-property', body: { concept: 'note', name: 'extraProp', type: 'string' }, dropRels, ...asSuperset('property') }, 'create-property, the only superset the property goes under');
  both({ route: '/api/normalize/create-property', body: { concept: 'note', name: 'extraProp', type: 'string' }, ...asSuperset('property') }, 'create-property, a second superset beside an ordinary one');
  const tree = gemTree({}, []);
  const sup = asSuperset('property');
  both({ ...tree, dropRels, ...sup, addRels: [...tree.addRels, ...sup.addRels] }, 'generate-property-tree, the superset the properties go under');
});

test('MN14: add-to-set signs no event whose a, b or e tag names the installed-firmware record', () => {
  const add = (tags) => ({ route: '/api/normalize/add-to-set', body: { setName: 'Ord Set', itemName: 'Ord Elem 2' }, itemEvent: { d: 'ord-sample-elem-2', dTags: ['ord-sample-elem-2'], name: 'Ord Elem 2', tags } });
  for (const name of ['a', 'b', 'e']) {
    const spec = add([[name, at('installed-firmware')]]);
    assertRefused(runChild(spec), 'firmware-node', `the ${name} tag, safety=true`);
    assertRefused(runChild(spec, { safetyOn: false }), 'firmware-record', `the ${name} tag, safety=false`);
  }
  assertDone(runChild(add([['b', at('fw-sample-set')]])), 'a b tag that names another node');
});

/**
 * The graph after `graph create-concept` made the concept gadget on a fresh install, its nodes moved to this suite's
 * assistant. The hash in a property node's address comes from the primary property's address, so it moves too.
 */
function graphWithNewConcept() {
  const W = require('./helpers/wordPropertyFixtures');
  const r = W.run(W.start({ label: 'mn-new-concept-' }), [W.post('make', 'create-concept', { name: 'gadget', description: 'A small useful thing.' })]);
  r.data('make');
  const hash = (pubkey) => require('crypto').createHash('sha256').update(`39999:${pubkey}:gadget-primary-property`).digest('hex').slice(0, 8);
  const text = JSON.stringify(r.state()).split(hash(W.TA)).join(hash(HOST_TA_PUB)).split(W.TA).join(HOST_TA_PUB);
  const { nodes, rels, nextEid } = JSON.parse(text);
  const fields = ['name', 'slug', 'description'].map((f) => `${f}-${hash(HOST_TA_PUB)}`);
  const own = nodes.filter((n) => /^3999[89]:[0-9a-f]{64}:gadget(-|$)/.test(n.props.uuid || '') || fields.some((f) => n.props.uuid === `39999:${HOST_TA_PUB}:${f}`));
  assert(own.length === 11, `gadget has eight core nodes and three property nodes; got ${own.map((n) => n.props.uuid)}`);
  return { graph: { nodes, rels, nextEid }, own, fields };
}

test('MN15: the older routes on a concept graph create-concept made: while its nodes have no event, create-property adds the property through graph add-property, unsigned, and the rest say not found; with events, its property nodes are found and kept', () => {
  const { graph, own, fields } = graphWithNewConcept();
  const calls = [
    ['generate-property-tree', { concept: 'gadget' }],
    ['create-property', { concept: 'gadget', name: 'weight', type: 'string' }],
    ['create-property', { concept: 'gadget', name: 'slug', type: 'string' }],
    ['skeleton', { concept: 'gadget' }],
    ['json', { concept: 'gadget' }],
  ].map(([route, body]) => ({ route: `/api/normalize/${route}`, body, showLinks: ['IS_A_PROPERTY_OF', 'HAS_ELEMENT'] }));
  const runOn = (g) => runChild({ batch: calls.map((c) => ({ ...c, graph: g })) }).outs;
  runOn(graph).forEach((out, i) => {
    const label = `${calls[i].route}, no event`;
    // graph add-property takes create-property's place there (ADR graph-operations-first-slice/0142): the new one is
    // added and the one that is there refused, and neither is signed.
    if (calls[i].route.endsWith('/create-property')) {
      const isNew = calls[i].body.name === 'weight';
      assert(isNew ? out.res.body.success === true : out.res.body.success === false && /already (exists|has)/.test(out.res.body.error), `${label}: ${isNew ? 'added' : 'there already'}; got ${JSON.stringify(out.res)}`);
      assert(out.publishedDelta === 0 && (isNew || out.nodesDelta === 0), `${label}: nothing published; got ${JSON.stringify(out).slice(0, 400)}`);
      return;
    }
    assert(out.res.body.success === false && /not found/.test(out.res.body.error), `${label}: not found; got ${JSON.stringify(out.res)}`);
    assert(out.publishedDelta === 0 && out.writesDelta === 0 && out.nodesDelta === 0, `${label}: nothing published or written; got ${JSON.stringify(out).slice(0, 400)}`);
  });
  // Each node's event has come in from a relay.
  for (const n of own) {
    n.labels.push('NostrEvent');
    Object.assign(n.props, { id: require('crypto').createHash('sha256').update(n.props.uuid).digest('hex'), created_at: 1700000500 });
  }
  const [tree, added, again, skeleton, json] = runOn(graph);
  const lost = (out) => out.linksBefore.filter((l) => !out.links.includes(l));
  const made = (out) => out.links.filter((l) => !out.linksBefore.includes(l));
  for (const [label, out] of Object.entries({ tree, added, skeleton, json })) {
    assertDone(out, `${label}, with events`);
    assert(lost(out).length === 0 && out.links.length >= out.linksBefore.length, `${label}: no link is taken away; got ${JSON.stringify(lost(out))}`);
  }
  assert(JSON.stringify(tree.res.body.properties.map((p) => p.uuid.split(':')[2]).sort()) === JSON.stringify([...fields].sort()), `generate-property-tree: the three nodes that are there; got ${JSON.stringify(tree.res.body)}`);
  for (const [label, out] of Object.entries({ tree, skeleton, json })) {
    assert(out.nodesDelta === 0 && out.links.length === out.linksBefore.length, `${label}: no second node and no second link; got ${out.nodesDelta} nodes, ${JSON.stringify(made(out))}`);
  }
  assert(added.nodesDelta === 1 && made(added).length === 2 && made(added).every((l) => l.includes('weight-')), `create-property: one new node, under the primary property and property's superset; got ${JSON.stringify(made(added))}`);
  assert(again.res.body.success === false && /already exists/.test(again.res.body.error) && again.writesDelta === 0 && again.publishedDelta === 0, `create-property for a field that is there: refused, nothing written; got ${JSON.stringify(again.res)}`);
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
