'use strict';
/**
 * Firmware install writes go through src/operations/graph.js writeTransaction,
 * report refused writes with the step name, report unconfirmed commits with
 * code `outcome-unknown`, and leave dry runs write-free.
 *
 * Stack-free: isolated child processes with a temporary firmware fixture and
 * the in-memory cypherEngine. No live DB, relay, network, or container.
 *
 *   IW-TX-1  POST /api/firmware/install sends no write query to /api/neo4j/query
 *            and executes all 12 graph write statements through writeTransaction.
 *   IW-TX-2  Direct CLI (`node src/firmware/install.js`) with safety off sends no
 *            write query to /api/neo4j/query and writes through writeTransaction;
 *            with safety on it stops before any write.
 *   IW-TX-3  Dry run on a populated graph executes zero writes.
 *   IW-TX-4  A clean install returns the same top-level and pass keys (no
 *            unconfirmed or communityReferences field when there is no error).
 *   IW-TX-5  Database refusal on each of the 12 write sites does not throw,
 *            records the step in errors, does not report the step as done, and
 *            does not list it as unconfirmed.
 *   IW-TX-6  CommitOutcomeUnknown on each of the 12 write sites does not throw,
 *            records the step in unconfirmed with code `outcome-unknown` and a
 *            message saying re-running install is safe (no "nothing changed",
 *            no "graph history"), does not record it in errors, and does not
 *            report the step as done.
 *   IW-TX-7  When the label on a community superset is refused or unconfirmed, the
 *            answer also names the link that was left out, and a second install makes
 *            the label and the link and answers clean.
 *   IW-TX-8  A failed step's error is one fixed sentence; the database's code is in the
 *            log and not in the answer.
 *   IW-TX-9  An install with a failed or unconfirmed step answers `incomplete` with both
 *            counts, and its closing log says so; a clean one has no such field.
 *   IW-TX-9b, IW-TX-9c A concept create-concept refused, and a schema pass 2 could
 *            not save, are counted there too.
 *   IW-TX-10 The direct command exits 1 and says so when a step failed or can't be
 *            confirmed.
 *   IW-TX-11 On a graph an install already set up, a node that is already an element, and
 *            a manifest entry naming a concept the manifest doesn't define, are logged and
 *            not counted: by the route, by install() over HTTP and by the direct command,
 *            which exits 0. add-node-as-element is the real handler in the first two.
 *   IW-TX-12 Any other refusal or failure of add-node-as-element is counted, both ways, by
 *            one fixed sentence; so is one whose link was written before it failed.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const WRITE_RE = /\b(CREATE|MERGE|DELETE|SET|REMOVE|DETACH|DROP)\b/i;

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }

const TA_PRIV = '33'.repeat(32);
const CURATOR_PUB = 'bb'.repeat(32);
const FAILED_MESSAGE = 'This step failed, so its change was not saved. The server log says why. Running the firmware install again is safe.';
const SKIPPED_LINK_MESSAGE = 'This link was not written, because the label it needs on the community superset was not confirmed. Running the firmware install again is safe.';

const WRITE_SITES = [
  {
    id: 'remove-self-loop-references',
    bucket: 'communityReferences',
    step: 'remove-self-loop-references',
    slug: /^parent-concept$/,
    match: 'MATCH \\(h:NostrEvent\\|TapestryNode \\{uuid: \\$header\\}\\)-\\[r:REFERENCES\\]->\\(h\\) DELETE r',
    notDoneText: 'its loops to itself removed',
  },
  {
    id: 'remove-self-loop-superset',
    bucket: 'communityReferences',
    step: 'remove-self-loop-superset',
    slug: /^parent-concept$/,
    match: 'MATCH \\(s:NostrEvent\\|TapestryNode \\{uuid: \\$superset\\}\\)-\\[r:IS_A_SUPERSET_OF\\]->\\(s\\) DELETE r',
    notDoneText: 'its loops to itself removed',
  },
  {
    id: '1c-half-existing-set',
    bucket: 'pass1',
    step: '1c½-existing-set',
    slug: /^existing-set:child-concept$/,
    match: 'MERGE \\(a\\)-\\[:IS_A_SUPERSET_OF\\]->\\(b\\)',
    ctxIncludes: 'parent-concept-superset',
    notDoneText: 'Wired IS_A_SUPERSET_OF',
  },
  {
    id: '1c-three-quarters-manifest',
    bucket: 'pass1',
    step: '1c¾-manifest-relationships',
    slug: /^parent-concept:HAS_ELEMENT:child-set->child-elem$/,
    match: 'MERGE \\(a\\)-\\[:HAS_ELEMENT\\]->\\(b\\)',
    notDoneRe: /✅ Wired$/m,
  },
  {
    id: '1d-core-has-element',
    bucket: 'pass1',
    step: '1d-core-has-element',
    slug: /^parent concept:39999:[0-9a-f]{64}:child-elem$/,
    match: 'MERGE \\(sup\\)-\\[:HAS_ELEMENT\\]->\\(elem\\)',
    notDoneText: 'Total HAS_ELEMENT edges added: 1',
    mustContainDoneText: 'Total HAS_ELEMENT edges added: 0',
    mustContainStepText: 'parent concept: 0 elements wired',
  },
  {
    id: '1d-half-concept-header-has-element',
    bucket: 'pass1',
    step: '1d½-concept-header-has-element',
    slug: /^concept-header:39998:[0-9a-f]{64}:[a-z-]+$/,
    match: 'MERGE \\(sup\\)-\\[:HAS_ELEMENT\\]->\\(ch\\)',
    notDoneText: 'concept header: 4 elements wired',
    mustContainDoneText: 'concept header: 3 elements wired',
  },
  {
    id: '1d-three-quarters-enumerates',
    bucket: 'pass1',
    step: '1d¾-enumerates',
    slug: /^child concept->parent concept$/,
    match: 'MERGE \\(sup\\)-\\[r:ENUMERATES\\]->\\(js\\)',
    notDoneText: 'Total ENUMERATES edges added: 1',
    mustContainDoneText: 'Total ENUMERATES edges added: 0',
  },
  {
    id: '1e-prune-has-element',
    bucket: 'pass1',
    step: '1e-prune-has-element',
    slug: /^parent-concept:39999:[0-9a-f]{64}:child-elem$/,
    match: 'DELETE r',
    ctxIncludes: '$elemUuid',
    notDoneText: 'pruned 1 HAS_ELEMENT',
  },
  {
    id: '1e-prune-superset-of',
    bucket: 'pass1',
    step: '1e-prune-superset-of',
    slug: /^parent-concept:39999:[0-9a-f]{64}:mid-set$/,
    match: 'DELETE r',
    ctxIncludes: '$setUuid',
    notDoneText: '1 IS_A_SUPERSET_OF from Superset',
  },
  {
    id: 'community-superset-label',
    bucket: 'communityReferences',
    step: 'community-superset-label',
    slug: /^ext-concept$/,
    match: 'SET n:Superset',
    notDoneText: 'labelled :Superset',
    expectSupersetEdgeSkipped: true,
  },
  {
    id: 'community-references-edge',
    bucket: 'communityReferences',
    step: 'community-references-edge',
    slug: /^ext-concept$/,
    match: 'MERGE \\(a\\)-\\[r:REFERENCES\\]->\\(b\\)',
    notDoneText: 'REFERENCES {source:firmware-community}',
  },
  {
    id: 'community-superset-edge',
    bucket: 'communityReferences',
    step: 'community-superset-edge',
    slug: /^ext-concept$/,
    match: 'MERGE \\(a\\)-\\[:IS_A_SUPERSET_OF\\]->\\(b\\)',
    ctxIncludes: 'ext-concept-superset',
    notDoneText: 'ext-concept: IS_A_SUPERSET_OF',
  },
];

function writeFixtureFirmware(dir, taPub) {
  fs.mkdirSync(path.join(dir, 'concepts/parent-concept'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'concepts/child-concept'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'concepts/concept-header'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'concepts/ext-concept'), { recursive: true });

  const headerJson = (slug, name, plural) => JSON.stringify({
    word: { slug, name, wordTypes: ['word', 'conceptHeader'] },
    conceptHeader: { oNames: { singular: name, plural }, description: `${name} desc` },
  });

  fs.writeFileSync(path.join(dir, 'concepts/parent-concept/concept-header.json'), headerJson('parent-concept', 'parent concept', 'parent concepts'));
  fs.writeFileSync(path.join(dir, 'concepts/parent-concept/json-schema.json'), JSON.stringify({ jsonSchema: { type: 'object' } }));
  fs.writeFileSync(path.join(dir, 'concepts/parent-concept/manifest.json'), JSON.stringify({
    HAS_ELEMENT: [{ nodeFrom: 'child-set', nodeTo: 'child-elem' }],
  }));
  fs.writeFileSync(path.join(dir, 'concepts/child-concept/concept-header.json'), headerJson('child-concept', 'child concept', 'child concepts'));
  fs.writeFileSync(path.join(dir, 'concepts/concept-header/concept-header.json'), headerJson('concept-header', 'concept header', 'concept headers'));
  fs.writeFileSync(path.join(dir, 'concepts/ext-concept/concept-header.json'), headerJson('ext-concept', 'ext concept', 'ext concepts'));

  fs.mkdirSync(path.join(dir, 'relationship-types'), { recursive: true });
  const relDefs = [
    ['class-thread-initiation', 'CLASS_THREAD_INITIATION', 'IS_THE_CONCEPT_FOR', 'concept'],
    ['class-thread-termination', 'CLASS_THREAD_TERMINATION', 'HAS_ELEMENT', 'concept'],
    ['class-thread-propagation', 'CLASS_THREAD_PROPAGATION', 'IS_A_SUPERSET_OF', 'concept'],
    ['core-node-json-schema', 'CORE_NODE_JSON_SCHEMA', 'IS_THE_JSON_SCHEMA_FOR', 'coreNodeWiring'],
  ];
  for (const [fn, slug, alias, category] of relDefs) {
    fs.writeFileSync(path.join(dir, `relationship-types/${fn}.json`), JSON.stringify({
      relationshipType: { slug, alias, category },
    }));
  }

  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
    version: '0.0.1-test',
    date: '2026-12-25',
    relationshipTypes: relDefs.map(([fn]) => ({ file: `relationship-types/${fn}.json` })),
    concepts: [
      {
        slug: 'parent-concept',
        dir: 'concepts/parent-concept',
        conceptHeader: 'concept-header.json',
        jsonSchema: 'json-schema.json',
        communityReference: {
          headerATag: `39998:${taPub}:parent-concept`,
          relayHints: ['wss://relay.example.invalid'],
        },
      },
      {
        slug: 'child-concept',
        dir: 'concepts/child-concept',
        conceptHeader: 'concept-header.json',
        jsonSchema: 'json-schema.json',
      },
      {
        slug: 'concept-header',
        dir: 'concepts/concept-header',
        conceptHeader: 'concept-header.json',
        jsonSchema: 'json-schema.json',
      },
      {
        slug: 'ext-concept',
        dir: 'concepts/ext-concept',
        conceptHeader: 'concept-header.json',
        jsonSchema: 'json-schema.json',
        communityReference: {
          headerATag: `39998:${CURATOR_PUB}:ext-concept`,
          relayHints: ['wss://relay.example.invalid'],
        },
      },
    ],
    // child-concept's header is made an element; no-such-concept is no concept of this manifest.
    elements: {
      'ext-concepts': {
        'existing-nodes': [
          { concept: 'child-concept', 'core-node-type': 'concept-header' },
          { concept: 'no-such-concept', 'core-node-type': 'concept-header' },
        ],
      },
    },
    sets: {
      'parent-concepts': {
        'existing-sets': [{ concept: 'child-concept' }],
      },
    },
    enumerations: {
      'child-concepts': {
        'existing-nodes': [{ concept: 'parent concept', 'source-path': 'word.slug', 'destination-path': 'parent.kind' }],
      },
    },
  }));
}

const CHILD_SRC = String.raw`
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');

const ROOT = process.env.TEST_REPO_ROOT;
const WRITE_RE = /\b(CREATE|MERGE|DELETE|SET|REMOVE|DETACH|DROP)\b/i;

function stubModule(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}

function addNode(state, labels, props) {
  const node = { eid: state.nextEid++, labels: [...labels], props: { ...props } };
  state.nodes.push(node);
  return node;
}

function addRel(state, from, type, to, props = {}) {
  const rel = { eid: state.nextEid++, from: from.eid, type, to: to.eid, props: { ...props } };
  state.rels.push(rel);
  return rel;
}

function seedState(taPub, curatorPub) {
  const state = { nodes: [], rels: [], nextEid: 1 };
  const parentHdr = addNode(state, ['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    uuid: '39998:' + taPub + ':parent-concept', name: 'parent concept', slug: 'parent-concept', pubkey: taPub, kind: 39998,
  });
  const parentSup = addNode(state, ['NostrEvent', 'ListItem', 'Superset'], {
    uuid: '39999:' + taPub + ':parent-concept-superset', name: 'parent-sup', slug: 'parent-concept-superset', pubkey: taPub, kind: 39999,
  });
  const parentSchema = addNode(state, ['NostrEvent', 'ListItem', 'JSONSchema'], {
    uuid: '39999:' + taPub + ':parent-concept-json-schema', name: 'parent-schema', slug: 'parent-concept-json-schema', pubkey: taPub, kind: 39999,
  });
  addRel(state, parentHdr, 'IS_THE_CONCEPT_FOR', parentSup);
  addRel(state, parentSchema, 'IS_THE_JSON_SCHEMA_FOR', parentHdr);
  // Self-loops for removeSelfLoops
  addRel(state, parentHdr, 'REFERENCES', parentHdr);
  addRel(state, parentSup, 'IS_A_SUPERSET_OF', parentSup);

  // Set hierarchy for 1c¾ and 1e pruning
  const midSet = addNode(state, ['NostrEvent', 'ListItem', 'Set'], {
    uuid: '39999:' + taPub + ':mid-set', name: 'mid set', slug: 'mid-set', pubkey: taPub, kind: 39999,
  });
  const childSet = addNode(state, ['NostrEvent', 'ListItem', 'Set'], {
    uuid: '39999:' + taPub + ':child-set', name: 'child set', slug: 'child-set', pubkey: taPub, kind: 39999,
  });
  const childElem = addNode(state, ['NostrEvent', 'ListItem'], {
    uuid: '39999:' + taPub + ':child-elem', name: 'child elem', slug: 'child-elem', pubkey: taPub, kind: 39999,
  });
  const zTag = addNode(state, ['NostrEventTag'], {
    uuid: 'tag-z-parent', type: 'z', value: parentHdr.props.uuid,
  });
  addRel(state, childElem, 'HAS_TAG', zTag);
  addRel(state, parentSup, 'IS_A_SUPERSET_OF', midSet);
  addRel(state, midSet, 'IS_A_SUPERSET_OF', childSet);
  addRel(state, parentSup, 'IS_A_SUPERSET_OF', childSet); // redundant edge for 1e pass 2

  const childHdr = addNode(state, ['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    uuid: '39998:' + taPub + ':child-concept', name: 'child concept', slug: 'child-concept', pubkey: taPub, kind: 39998,
  });
  const childSup = addNode(state, ['NostrEvent', 'ListItem', 'Superset'], {
    uuid: '39999:' + taPub + ':child-concept-superset', name: 'child-sup', slug: 'child-concept-superset', pubkey: taPub, kind: 39999,
  });
  addRel(state, childHdr, 'IS_THE_CONCEPT_FOR', childSup);

  const chHdr = addNode(state, ['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    uuid: '39998:' + taPub + ':concept-header', name: 'concept header', slug: 'concept-header', pubkey: taPub, kind: 39998,
  });
  const chSup = addNode(state, ['NostrEvent', 'ListItem', 'Superset'], {
    uuid: '39999:' + taPub + ':concept-header-superset', name: 'concept-header-sup', slug: 'concept-header-superset', pubkey: taPub, kind: 39999,
  });
  addRel(state, chHdr, 'IS_THE_CONCEPT_FOR', chSup);

  const extHdr = addNode(state, ['NostrEvent', 'ListHeader', 'ConceptHeader'], {
    uuid: '39998:' + taPub + ':ext-concept', name: 'ext concept', slug: 'ext-concept', pubkey: taPub, kind: 39998,
  });
  const extSup = addNode(state, ['NostrEvent', 'ListItem', 'Superset'], {
    uuid: '39999:' + taPub + ':ext-concept-superset', name: 'ext-sup', slug: 'ext-concept-superset', pubkey: taPub, kind: 39999,
  });
  addRel(state, extHdr, 'IS_THE_CONCEPT_FOR', extSup);

  // Also ensure community header/superset match lookup even if buildImportCypher is stubbed
  return { state, curatorPub };
}

async function main() {
  const spec = JSON.parse(fs.readFileSync(process.argv[1], 'utf8'));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-tx-'));
  const settingsPath = path.join(tmpDir, 'settings.json');
  fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: spec.safetyOn === true } }));
  process.env.TAPESTRY_SETTINGS_PATH = settingsPath;
  process.env.TAPESTRY_FIRMWARE_DIR = spec.firmwareDir;

  const nt = require(path.join(ROOT, 'node_modules/nostr-tools'));
  const taPub = nt.getPublicKey(Uint8Array.from(Buffer.from(spec.taPriv, 'hex')));
  process.env.TA_PUBKEY = taPub;

  const logs = [];
  for (const level of ['log', 'warn', 'error', 'info']) {
    console[level] = (...a) => logs.push(a.map(String).join(' '));
  }

  const E = require(path.join(ROOT, 'test/helpers/cypherEngine'));
  let state = seedState(taPub, spec.curatorPub).state;
  const queryRouteCalls = [];
  const queryRouteWrites = [];
  const txWrites = [];
  let injectedCount = 0;

  const fault = spec.fault || null;
  const matchesFault = (cypher, params) => {
    if (!fault) return false;
    if (!new RegExp(fault.match, 'i').test(cypher)) return false;
    if (fault.ctxIncludes && !JSON.stringify(params || {}).includes(fault.ctxIncludes) && !cypher.includes(fault.ctxIncludes)) {
      return false;
    }
    if (fault.once && injectedCount > 0) return false;
    return true;
  };

  const runRead = (cypher, params = {}) => E.run(state, cypher, params || {}, { write: false }).rows;
  const runWrite = (cypher, params = {}) => E.run(state, cypher, params || {}, { write: true });
  const adapt = (q) => String(q).replace(
    /MATCH\s+p\s*=\s*(\([\s\S]*?\))\s+RETURN\s+count\s*\(\s*p\s*\)\s+AS\s+(\w+)/i,
    'MATCH $1 RETURN count(*) AS $2',
  );

  stubModule(require.resolve(path.join(ROOT, 'src/lib/neo4j-driver')), {
    runCypher: async (c, p) => runRead(adapt(c), p),
    writeCypher: async (c, p) => {
      const isElementLink = /MERGE \(sup\)-\[:HAS_ELEMENT\]->\(node\)/.test(c);
      if (isElementLink && spec.failElementLink === 'before') throw new Error('Neo.TransientError.General: down');
      const { rows } = runWrite(adapt(c), p);
      if (isElementLink && spec.failElementLink === 'after') throw new Error('Neo.TransientError.General: down');
      return rows;
    },
    streamCypher: async (c, p, fn) => { for (const r of runRead(adapt(c), p)) fn(r); },
    explainCypher: async () => ({ operatorType: 'ProduceResults', arguments: {}, children: [] }),
    getDriver: () => { throw new Error('no live driver in test'); },
    closeDriver: async () => {},
    toJS: (x) => x,
  });

  const graph = require(path.join(ROOT, 'src/operations/graph'));
  graph.read = async (c, p) => runRead(adapt(c), p);
  graph.writeTransaction = async (fn) => {
    const snap = JSON.parse(JSON.stringify(state));
    const hits = [];
    const tx = {
      read: async (c, p) => runRead(adapt(c), p),
      run: async (c, p) => {
        const sql = adapt(c);
        if (WRITE_RE.test(sql)) txWrites.push({ cypher: c, params: p || {} });
        if (matchesFault(c, p)) {
          injectedCount++;
          hits.push({ c, p });
          if (fault.mode === 'refuse') {
            throw Object.assign(new Error('Neo.ClientError.Statement.ConstraintViolation: refused'), { code: 'Neo.ClientError.Statement.ConstraintViolation' });
          }
          // For outcome-unknown, apply the write to graph state and throw CommitOutcomeUnknown below
        }
        return runWrite(sql, p);
      },
    };
    try {
      const out = await fn(tx);
      if (hits.length && fault.mode === 'unknown') {
        throw graph.commitOutcomeUnknown();
      }
      return out;
    } catch (err) {
      if (!(fault && fault.mode === 'unknown' && graph.isCommitOutcomeUnknown(err))) {
        state = snap;
      }
      throw err;
    }
  };

  // Foreign event import via executeCypher: materialize node into in-memory state
  stubModule(require.resolve(path.join(ROOT, 'src/api/neo4j/eventSync')), {
    buildImportCypher: (ev) => {
      const d = (ev.tags || []).find((t) => t[0] === 'd')?.[1] || ev.id;
      const uuid = ev.kind + ':' + ev.pubkey + ':' + d;
      return [{ __importUuid: uuid, kind: ev.kind, pubkey: ev.pubkey, slug: d }];
    },
    buildPruneCypher: () => [],
    executeCypher: async (stmts) => {
      for (const s of (Array.isArray(stmts) ? stmts : [stmts])) {
        if (s && s.__importUuid) {
          if (!state.nodes.some((n) => n.props.uuid === s.__importUuid)) {
            const labels = s.kind === 39998 ? ['NostrEvent', 'ListHeader', 'ConceptHeader'] : ['NostrEvent', 'ListItem'];
            addNode(state, labels, { uuid: s.__importUuid, kind: s.kind, pubkey: s.pubkey, slug: s.slug });
          }
        }
      }
    },
  });

  stubModule(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
    getOwnerAssistantPubkey: () => taPub,
    getOwnerAssistantKeys: async () => ({ privkey: spec.taPriv, pubkey: taPub }),
  });

  const foreignHeader = {
    id: '11'.repeat(32),
    pubkey: spec.curatorPub,
    kind: 39998,
    created_at: 1700000001,
    tags: [['d', 'ext-concept']],
    content: '',
  };
  const foreignSuperset = {
    id: '22'.repeat(32),
    pubkey: spec.curatorPub,
    kind: 39999,
    created_at: 1700000002,
    tags: [['d', 'ext-concept-superset']],
    content: '',
  };

  // add-node-as-element is the server's own handler, over this graph.
  let addNodeAsElement = null;
  await require(path.join(ROOT, 'src/api/normalize')).registerNormalizeRoutes({
    get() {}, use() {}, delete() {}, put() {},
    post(p, ...h) { if (p === '/api/normalize/add-node-as-element') addNodeAsElement = h[h.length - 1]; },
  });
  const elementAnswers = [];
  async function callAddNode(req) {
    const res = { statusCode: 200, body: null, status(c) { this.statusCode = c; return this; }, json(o) { this.body = o; return this; } };
    await addNodeAsElement(req, res);
    elementAnswers.push({ status: res.statusCode, error: res.body.error || null });
    return { status: res.statusCode, body: res.body };
  }

  function answerRoute(method, endpoint, body = {}, query = {}) {
    if (endpoint === '/api/neo4j/query') {
      const cypher = String(body.cypher || '');
      const params = body.params || {};
      queryRouteCalls.push({ cypher, params });
      if (WRITE_RE.test(cypher)) {
        queryRouteWrites.push({ cypher, params });
        if (matchesFault(cypher, params)) {
          injectedCount++;
          return { status: 200, body: { success: false, error: 'Neo.ClientError.Statement.ConstraintViolation: refused', cypherResults: '' } };
        }
        try {
          const r = runWrite(adapt(cypher), params);
          return { status: 200, body: { success: true, data: r.rows, cypherResults: '' } };
        } catch (err) {
          return { status: 200, body: { success: false, error: err.message, cypherResults: '' } };
        }
      }
      try {
        const rows = runRead(adapt(cypher), params);
        return { status: 200, body: { success: true, data: rows, cypherResults: '' } };
      } catch (err) {
        return { status: 200, body: { success: false, error: err.message, cypherResults: '' } };
      }
    }
    if (endpoint === '/api/normalize/create-concept') {
      if (spec.refuseConcept === body.dTag) return { status: 409, body: { success: false, error: 'refused' } };
      return { status: 200, body: { success: true, concept: { uuid: '39998:' + taPub + ':' + body.dTag } } };
    }
    if (endpoint === '/api/normalize/create-element') {
      return { status: 200, body: { success: true, element: { uuid: '39999:' + taPub + ':' + body.name } } };
    }
    if (endpoint === '/api/normalize/save-schema' && spec.refuseSchema) return { status: 409, body: { success: false, error: 'refused' } };
    if (endpoint === '/api/normalize/save-schema') return { status: 200, body: { success: true } };
    if (endpoint === '/api/normalize/apply-enumerations') return { status: 200, body: { success: true, updated: 0 } };
    if (endpoint === '/api/normalize/wire-implicit-elements') return { status: 200, body: { success: true, wired: 0 } };
    if (endpoint === '/api/tapestry-key/initialize') return { status: 200, body: { success: true, data: { initialized: 0 } } };
    if (endpoint.startsWith('/api/tapestry-key/derive-all/')) return { status: 200, body: { success: true } };
    if (endpoint === '/api/tapestry-key/derive-status') return { status: 200, body: { success: true, data: [] } };
    if (endpoint === '/api/strfry/scan') return { status: 200, body: { success: true, events: [] } };
    if (endpoint === '/api/strfry/publish') return { status: 200, body: { success: true } };
    if (endpoint === '/api/relay/external') {
      const f = JSON.parse(query.filter || '{}');
      if (f.kinds && f.kinds[0] === 39998) return { status: 200, body: { success: true, events: [foreignHeader] } };
      if (f.kinds && f.kinds[0] === 39999) return { status: 200, body: { success: true, events: [foreignSuperset] } };
      return { status: 200, body: { success: true, events: [] } };
    }
    return { status: 200, body: { success: true } };
  }

  const fakeApp = {
    async handle(req, res) {
      const r = req.path === '/api/normalize/add-node-as-element'
        ? await callAddNode(req)
        : answerRoute(req.method, req.path, req.body || {}, req.query || {});
      res.status(r.status).json(r.body);
    },
  };

  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(String(url), 'http://control-panel.invalid');
    const body = init.body ? JSON.parse(init.body) : {};
    const query = Object.fromEntries(u.searchParams.entries());
    const r = u.pathname === '/api/normalize/add-node-as-element'
      ? await callAddNode({ method: 'POST', path: u.pathname, body, query, headers: {} })
      : answerRoute(String(init.method || 'GET').toUpperCase(), u.pathname, body, query);
    return { ok: r.status < 400, status: r.status, json: async () => r.body };
  };

  const installMod = require(path.join(ROOT, 'src/firmware/install'));
  let answer = null;
  let threw = null;
  const earlier = [];
  try {
    for (let i = 1; i < (spec.installs || 1); i++) earlier.push(await installMod.install({ pass1: true, pass2: false }));
    if (spec.mode === 'route') {
      const res = {
        statusCode: 200, body: null,
        status(c) { this.statusCode = c; return this; },
        json(o) { this.body = o; return this; },
      };
      await installMod.handleFirmwareInstall({ app: fakeApp, body: { pass1: true, pass2: !!spec.refuseSchema, dryRun: !!spec.dryRun } }, res);
      if (res.statusCode >= 400) threw = res.body && res.body.error;
      else answer = res.body;
    } else {
      answer = await installMod.install({ pass1: true, pass2: false, dryRun: !!spec.dryRun });
    }
  } catch (err) {
    threw = String((err && err.stack) || err);
  }

  const at = (uuid) => state.nodes.find((n) => n.props.uuid === uuid);
  const elementLinks = () => state.rels.filter((l) => l.type === 'HAS_ELEMENT'
    && l.from === at('39999:' + taPub + ':ext-concept-superset').eid && l.to === at('39998:' + taPub + ':child-concept').eid).length;
  const local = at('39999:' + taPub + ':ext-concept-superset');
  const community = at('39999:' + spec.curatorPub + ':ext-concept-superset');
  const communitySuperset = {
    labelled: !!community && community.labels.includes('Superset'),
    links: state.rels.filter((l) => community && l.type === 'IS_A_SUPERSET_OF' && l.from === local.eid && l.to === community.eid).length,
  };

  fs.rmSync(tmpDir, { recursive: true, force: true });
  process.stdout.write('@@RESULT@@' + JSON.stringify({
    answer,
    earlier,
    communitySuperset,
    threw,
    injectedCount,
    elementAnswers,
    elementLinks: elementLinks(),
    queryRouteCount: queryRouteCalls.length,
    queryRouteWrites,
    txWrites,
    logs,
  }) + '\n');
}

main().catch((err) => {
  process.stdout.write('@@RESULT@@' + JSON.stringify({ fatal: String((err && err.stack) || err) }) + '\n');
  process.exit(1);
});
`;

let FIRMWARE_DIR = null;
let TA_PUB = null;
function ensureFixture() {
  if (FIRMWARE_DIR) return { firmwareDir: FIRMWARE_DIR, taPub: TA_PUB };
  const nt = require(path.join(ROOT, 'node_modules/nostr-tools'));
  TA_PUB = nt.getPublicKey(Uint8Array.from(Buffer.from(TA_PRIV, 'hex')));
  FIRMWARE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-tx-fixture-'));
  writeFixtureFirmware(FIRMWARE_DIR, TA_PUB);
  return { firmwareDir: FIRMWARE_DIR, taPub: TA_PUB };
}

function runScenario(spec) {
  const { firmwareDir } = ensureFixture();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-tx-spec-'));
  const specFile = path.join(dir, 'spec.json');
  fs.writeFileSync(specFile, JSON.stringify({
    firmwareDir,
    taPriv: TA_PRIV,
    curatorPub: CURATOR_PUB,
    ...spec,
  }));
  const r = spawnSync(process.execPath, ['-e', CHILD_SRC, specFile], {
    cwd: ROOT,
    env: { ...process.env, TEST_REPO_ROOT: ROOT },
    encoding: 'utf8',
    timeout: 60000,
  });
  fs.rmSync(dir, { recursive: true, force: true });
  const idx = String(r.stdout || '').indexOf('@@RESULT@@');
  assert(r.status === 0 && idx >= 0, `child failed (status=${r.status}): ${(r.stderr || '').slice(-500)} ${(r.stdout || '').slice(-300)}`);
  const out = JSON.parse(r.stdout.slice(idx + 10));
  assert(!out.fatal, `child fatal: ${out.fatal}`);
  out.stderr = String(r.stderr || '');
  return out;
}

function runCliWithPreload({ safetyOn, fault = '', addNode = '' }) {
  const { firmwareDir, taPub } = ensureFixture();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-tx-cli-'));
  const settingsPath = path.join(tmpDir, 'settings.json');
  fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: safetyOn } }));
  const reportFile = path.join(tmpDir, 'report.json');
  const preloadFile = path.join(tmpDir, 'preload.js');
  const preload = String.raw`
'use strict';
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ROOT = process.env.TEST_REPO_ROOT;
const REPORT = process.env.TEST_REPORT_FILE;
const TA_PUB = process.env.TA_PUBKEY;
const WRITE_RE = /\b(CREATE|MERGE|DELETE|SET|REMOVE|DETACH|DROP)\b/i;

function stub(file, exportsObj) {
  const m = new Module(file, module);
  m.filename = file;
  m.loaded = true;
  m.exports = exportsObj;
  require.cache[file] = m;
}
const report = { queryRouteWrites: [], txWrites: 0 };
const save = () => fs.writeFileSync(REPORT, JSON.stringify(report));
process.on('exit', save);

stub(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
  getOwnerAssistantPubkey: () => TA_PUB,
  getOwnerAssistantKeys: async () => ({ privkey: '33'.repeat(32), pubkey: TA_PUB }),
});
stub(require.resolve(path.join(ROOT, 'src/lib/neo4j-driver')), {
  runCypher: async () => [],
  writeCypher: async () => [],
  streamCypher: async () => {},
  explainCypher: async () => ({ operatorType: 'ProduceResults', arguments: {}, children: [] }),
  getDriver: () => { throw new Error('no live driver in CLI test'); },
  closeDriver: async () => {},
  toJS: (x) => x,
});
const graph = require(path.join(ROOT, 'src/operations/graph'));
graph.read = async () => [];
graph.writeTransaction = async (fn) => {
  const tx = {
    read: async () => [],
    run: async (cypher) => {
      if (WRITE_RE.test(String(cypher))) report.txWrites++;
      if (process.env.TEST_FAULT === 'refuse') throw Object.assign(new Error('refused'), { code: 'Neo.ClientError.Statement.ConstraintViolation' });
      if (process.env.TEST_FAULT === 'unknown') throw graph.commitOutcomeUnknown();
      return { rows: [], counters: {} };
    },
  };
  return fn(tx);
};
stub(require.resolve(path.join(ROOT, 'src/api/neo4j/eventSync')), {
  buildImportCypher: () => [],
  buildPruneCypher: () => [],
  executeCypher: async () => {},
});
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(String(url), 'http://control-panel.invalid');
  const body = init.body ? JSON.parse(init.body) : {};
  let res = { success: true, data: [], events: [] };
  let status = 200;
  if (u.pathname === '/api/neo4j/query') {
    if (WRITE_RE.test(String(body.cypher || ''))) report.queryRouteWrites.push(body.cypher);
    // An installed graph: child-concept's header is already an element of ext-concept.
    const linked = /HAS_ELEMENT/.test(body.cypher) && body.params && body.params.nodeUuid === '39998:' + TA_PUB + ':child-concept' && process.env.TEST_ADD_NODE !== 'fails';
    res = { success: true, data: linked ? [{ uuid: body.params.nodeUuid }] : [], cypherResults: '' };
  } else if (u.pathname === '/api/normalize/add-node-as-element') {
    // The route's own answers on that graph.
    if (process.env.TEST_ADD_NODE === 'fails') [status, res] = [500, { success: false, error: 'down' }];
    else if (body.nodeUuid.endsWith(':child-concept')) [status, res] = [409, { success: false, error: 'child concept is already an element of ext concept' }];
    else [status, res] = [404, { success: false, error: 'Target node not found' }];
  } else if (u.pathname === '/api/normalize/create-concept') {
    res = { success: true, concept: { uuid: '39998:' + TA_PUB + ':' + body.dTag } };
  } else if (u.pathname === '/api/normalize/create-element') {
    res = { success: true, element: { uuid: '39999:' + TA_PUB + ':' + body.name } };
  }
  return { ok: status < 400, status, json: async () => res };
};
`;
  fs.writeFileSync(preloadFile, preload);
  const r = spawnSync(process.execPath, ['-r', preloadFile, path.join(ROOT, 'src/firmware/install.js'), '--pass1'], {
    cwd: ROOT,
    env: {
      ...process.env,
      TEST_REPO_ROOT: ROOT,
      TEST_REPORT_FILE: reportFile,
      TEST_FAULT: fault,
      TEST_ADD_NODE: addNode,
      TAPESTRY_SETTINGS_PATH: settingsPath,
      TAPESTRY_FIRMWARE_DIR: firmwareDir,
      TAPESTRY_API_BASE: 'http://control-panel.invalid',
      TA_PUBKEY: taPub,
    },
    encoding: 'utf8',
    timeout: 60000,
  });
  let report = { queryRouteWrites: [], txWrites: 0 };
  if (fs.existsSync(reportFile)) report = JSON.parse(fs.readFileSync(reportFile, 'utf8'));
  fs.rmSync(tmpDir, { recursive: true, force: true });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr, report };
}

test('IW-TX-1: POST /api/firmware/install sends no write queries to /api/neo4j/query and writes through graph.writeTransaction', () => {
  const out = runScenario({ mode: 'route' });
  assert(!out.threw, `install threw: ${out.threw}`);
  assert(out.queryRouteWrites.length === 0,
    `expected 0 write queries on /api/neo4j/query; got ${out.queryRouteWrites.length}: ${out.queryRouteWrites.map((w) => w.cypher.slice(0, 60)).join(' | ')}`);
  assert(out.txWrites.length >= 12,
    `expected at least 12 writeTransaction writes covering all install write sites; got ${out.txWrites.length}`);
  for (const site of WRITE_SITES) {
    const re = new RegExp(site.match, 'i');
    const matched = out.txWrites.some((w) => re.test(w.cypher) && (!site.ctxIncludes || JSON.stringify(w.params || {}).includes(site.ctxIncludes) || w.cypher.includes(site.ctxIncludes)));
    assert(matched, `expected writeTransaction call matching write site "${site.id}"`);
  }
});

test('IW-TX-2: direct CLI node src/firmware/install.js sends no write queries to /api/neo4j/query with safety off, and stops with safety on', () => {
  const on = runCliWithPreload({ safetyOn: true });
  assert(on.status === 1, `safety on must exit 1; got ${on.status}`);
  assert(on.report.queryRouteWrites.length === 0 && on.report.txWrites === 0,
    `safety on must write nothing; got ${JSON.stringify(on.report)}`);

  const off = runCliWithPreload({ safetyOn: false });
  assert(off.status === 0, `safety off must exit 0; got ${off.status}: ${off.stderr}`);
  assert(off.report.queryRouteWrites.length === 0,
    `direct CLI must send 0 write queries to /api/neo4j/query; got ${off.report.queryRouteWrites.length}`);
  assert(off.report.txWrites > 0, `direct CLI must write via writeTransaction; got ${off.report.txWrites}`);
});

test('IW-TX-3: dry run on a populated graph executes zero writes', () => {
  const out = runScenario({ mode: 'route', dryRun: true });
  assert(!out.threw, `dry run threw: ${out.threw}`);
  assert(out.queryRouteWrites.length === 0, `dry run must send 0 writes to /api/neo4j/query; got ${out.queryRouteWrites.length}`);
  assert(out.txWrites.length === 0, `dry run must execute 0 writeTransaction writes; got ${out.txWrites.length}`);
});

test('IW-TX-4: a clean install keeps the exact same answer shape with no unconfirmed or communityReferences field', () => {
  const out = runScenario({ mode: 'direct' });
  assert(!out.threw, `install threw: ${out.threw}`);
  assert(JSON.stringify(Object.keys(out.answer).sort()) === JSON.stringify(['pass1', 'pass2', 'pass3']),
    `expected exact keys [pass1, pass2, pass3]; got ${JSON.stringify(Object.keys(out.answer))}`);
  assert(JSON.stringify(Object.keys(out.answer.pass1).sort()) === JSON.stringify(['errors', 'results']),
    `expected pass1 keys [errors, results]; got ${JSON.stringify(Object.keys(out.answer.pass1))}`);
  assert(out.answer.pass1.errors.length === 0, `expected 0 pass1 errors; got ${JSON.stringify(out.answer.pass1.errors)}`);
});

test('IW-TX-5: database refusal on each of the 12 write sites names the step in errors, does not report it done, and continues', () => {
  for (const site of WRITE_SITES) {
    const out = runScenario({
      mode: 'direct',
      fault: { match: site.match, ctxIncludes: site.ctxIncludes, mode: 'refuse', once: true },
    });
    assert(!out.threw, `[${site.id}] install must not throw: ${out.threw}`);
    assert(out.injectedCount === 1, `[${site.id}] fault did not match any writeTransaction call (injected=${out.injectedCount})`);
    const bucket = out.answer && out.answer[site.bucket];
    assert(bucket && Array.isArray(bucket.errors) && bucket.errors.some((e) => e.step === site.step),
      `[${site.id}] expected ${site.bucket}.errors to name step "${site.step}"; got ${JSON.stringify(bucket && bucket.errors)}`);
    const refused = bucket.errors.find((e) => e.step === site.step);
    assert(site.slug.test(refused.slug), `[${site.id}] expected the entry to say what it was writing (${site.slug}); got ${JSON.stringify(refused.slug)}`);
    assert(!(bucket && Array.isArray(bucket.unconfirmed) && bucket.unconfirmed.some((e) => e.step === site.step)),
      `[${site.id}] refusal must not appear in ${site.bucket}.unconfirmed`);
    const logText = out.logs.join('\n');
    if (site.notDoneText) {
      assert(!logText.includes(site.notDoneText), `[${site.id}] refused step must not be logged as done ("${site.notDoneText}")`);
    }
    if (site.notDoneRe) {
      assert(!site.notDoneRe.test(logText), `[${site.id}] refused step must not be logged as done (${site.notDoneRe})`);
    }
    if (site.mustContainDoneText) {
      assert(logText.includes(site.mustContainDoneText), `[${site.id}] expected "${site.mustContainDoneText}" in logs`);
    }
    if (site.mustContainStepText) {
      assert(logText.includes(site.mustContainStepText), `[${site.id}] expected "${site.mustContainStepText}" in logs`);
    }
    if (site.expectSupersetEdgeSkipped) {
      assert(!logText.includes('ext-concept: IS_A_SUPERSET_OF'), `[${site.id}] failed :Superset label must leave supersetTo null`);
    }
  }
});

test('IW-TX-6: outcome-unknown on each of the 12 write sites records code outcome-unknown, never says nothing changed or graph history, and continues', () => {
  for (const site of WRITE_SITES) {
    const out = runScenario({
      mode: 'direct',
      fault: { match: site.match, ctxIncludes: site.ctxIncludes, mode: 'unknown', once: true },
    });
    assert(!out.threw, `[${site.id}] install must not throw: ${out.threw}`);
    assert(out.injectedCount === 1, `[${site.id}] fault did not match any writeTransaction call (injected=${out.injectedCount})`);
    const bucket = out.answer && out.answer[site.bucket];
    const entry = bucket && Array.isArray(bucket.unconfirmed) && bucket.unconfirmed.find((e) => e.step === site.step);
    assert(entry, `[${site.id}] expected ${site.bucket}.unconfirmed to name step "${site.step}"; got ${JSON.stringify(bucket && bucket.unconfirmed)}`);
    assert(site.slug.test(entry.slug), `[${site.id}] expected the entry to say what it was writing (${site.slug}); got ${JSON.stringify(entry.slug)}`);
    assert(entry.code === 'outcome-unknown', `[${site.id}] expected code outcome-unknown; got ${entry.code}`);
    assert(!/nothing changed/i.test(entry.error), `[${site.id}] outcome-unknown must not say "nothing changed": ${entry.error}`);
    assert(!/graph history/i.test(entry.error), `[${site.id}] outcome-unknown must not point to "graph history": ${entry.error}`);
    assert(/install again is safe|safe to run.*again/i.test(entry.error), `[${site.id}] outcome-unknown must say running install again is safe: ${entry.error}`);
    assert(!(bucket && Array.isArray(bucket.errors) && bucket.errors.some((e) => e.step === site.step)),
      `[${site.id}] outcome-unknown must not appear in ${site.bucket}.errors`);
    const logText = out.logs.join('\n');
    if (site.notDoneText) {
      assert(!logText.includes(site.notDoneText), `[${site.id}] outcome-unknown step must not be logged as done ("${site.notDoneText}")`);
    }
    if (site.notDoneRe) {
      assert(!site.notDoneRe.test(logText), `[${site.id}] outcome-unknown step must not be logged as done (${site.notDoneRe})`);
    }
    if (site.mustContainDoneText) {
      assert(logText.includes(site.mustContainDoneText), `[${site.id}] expected "${site.mustContainDoneText}" in logs`);
    }
    if (site.mustContainStepText) {
      assert(logText.includes(site.mustContainStepText), `[${site.id}] expected "${site.mustContainStepText}" in logs`);
    }
    if (site.expectSupersetEdgeSkipped) {
      assert(!logText.includes('ext-concept: IS_A_SUPERSET_OF'), `[${site.id}] outcome-unknown :Superset label must leave supersetTo null`);
    }
  }
});

test('IW-TX-7: a community superset whose label is refused or unconfirmed has its link named as left out, and the next install makes both', () => {
  const site = WRITE_SITES.find((s) => s.id === 'community-superset-label');
  for (const mode of ['refuse', 'unknown']) {
    const fault = { match: site.match, mode, once: true };
    const first = runScenario({ mode: 'direct', fault });
    const links = ((first.answer.communityReferences || {}).errors || []).filter((e) => e.step === 'community-superset-edge');
    assert(JSON.stringify(links) === JSON.stringify([{ step: 'community-superset-edge', slug: 'ext-concept', error: SKIPPED_LINK_MESSAGE }]),
      `[${mode}] the answer names the link left out, once; got ${JSON.stringify(first.answer.communityReferences)}`);
    assert(first.communitySuperset.links === 0, `[${mode}] no link to a superset whose label isn't confirmed; got ${JSON.stringify(first.communitySuperset)}`);

    const second = runScenario({ mode: 'direct', fault, installs: 2 });
    assert(!second.threw && second.earlier.length === 1 && second.earlier[0].communityReferences, `[${mode}] the first of the two installs is the one with the fault; got ${JSON.stringify(second.earlier)}`);
    assert(!second.answer.communityReferences && !second.answer.incomplete, `[${mode}] the second install answers clean; got ${JSON.stringify(second.answer)}`);
    assert(second.communitySuperset.labelled && second.communitySuperset.links === 1,
      `[${mode}] the second install makes the label and one link; got ${JSON.stringify(second.communitySuperset)}`);
  }
});

test('IW-TX-8: a failed step answers one fixed sentence; the database\'s code is in the log only', () => {
  for (const site of WRITE_SITES) {
    const out = runScenario({ mode: 'route', fault: { match: site.match, ctxIncludes: site.ctxIncludes, mode: 'refuse', once: true } });
    const entry = ((out.answer[site.bucket] || {}).errors || []).find((e) => e.step === site.step);
    assert(entry && entry.error === FAILED_MESSAGE, `[${site.id}] expected the fixed sentence; got ${JSON.stringify(entry)}`);
    assert(!/Neo\.|ConstraintViolation/.test(JSON.stringify(out.answer)), `[${site.id}] no database words in the answer; got ${JSON.stringify(out.answer)}`);
    assert(/firmware install write.*ConstraintViolation/.test(out.stderr), `[${site.id}] the log says why; got ${out.stderr.slice(-300)}`);
  }
});

test('IW-TX-9: an install with a failed or unconfirmed step answers `incomplete` with both counts and logs it at the end; a clean one does neither', () => {
  const clean = runScenario({ mode: 'route' });
  assert(!('incomplete' in clean.answer), `a clean install has no incomplete field; got ${JSON.stringify(clean.answer.incomplete)}`);
  const cleanLog = clean.logs.join('\n');
  assert(/FIRMWARE INSTALL COMPLETE/.test(cleanLog) && !/NOT COMPLETE/.test(cleanLog), 'a clean install logs COMPLETE');

  const cases = [
    ['1d-core-has-element', 'refuse', { failed: 1, unconfirmed: 0 }, /Pass 1: 4 concepts, 1 errors$/m],
    ['1d-core-has-element', 'unknown', { failed: 0, unconfirmed: 1 }, /Pass 1: 4 concepts, 0 errors, 1 unconfirmed/],
    ['community-references-edge', 'refuse', { failed: 1, unconfirmed: 0 }, /Community references: 1 errors, 0 unconfirmed/],
    ['community-references-edge', 'unknown', { failed: 0, unconfirmed: 1 }, /Community references: 0 errors, 1 unconfirmed/],
    ['community-superset-label', 'unknown', { failed: 1, unconfirmed: 1 }, /Community references: 1 errors, 1 unconfirmed/],
  ];
  for (const [id, mode, incomplete, line] of cases) {
    const site = WRITE_SITES.find((s) => s.id === id);
    const out = runScenario({ mode: 'route', fault: { match: site.match, ctxIncludes: site.ctxIncludes, mode, once: true } });
    assert(JSON.stringify(out.answer.incomplete) === JSON.stringify(incomplete), `[${id} ${mode}] expected incomplete ${JSON.stringify(incomplete)}; got ${JSON.stringify(out.answer.incomplete)}`);
    const log = out.logs.join('\n');
    const end = log.slice(log.lastIndexOf('╔'));
    assert(/FIRMWARE INSTALL NOT COMPLETE/.test(end) && !/INSTALL COMPLETE/.test(end), `[${id} ${mode}] the closing banner says it isn't complete; got ${end}`);
    assert(line.test(end) && /install again is safe/i.test(end), `[${id} ${mode}] the closing lines count it (${line}) and say what to do; got ${end}`);
  }
});

test('IW-TX-9b: a concept create-concept refused counts as a failed step', () => {
  const out = runScenario({ mode: 'route', refuseConcept: 'child-concept' });
  const r = out.answer.pass1.results['child-concept'];
  assert(r && r.error === 'refused', `the refusal is in pass 1's results, as before; got ${JSON.stringify(r)}`);
  assert(out.answer.incomplete && out.answer.incomplete.failed === 1 + out.answer.pass1.errors.length, `it is counted; got ${JSON.stringify(out.answer.incomplete)}`);
});

test('IW-TX-9c: a schema pass 2 could not save counts as a failed step', () => {
  const out = runScenario({ mode: 'route', refuseSchema: true });
  assert(JSON.stringify(out.answer.pass2.errors) === JSON.stringify([{ slug: 'parent-concept', error: 'refused' }]), `pass 2 lists the one refusal; got ${JSON.stringify(out.answer.pass2)}`);
  assert(out.answer.pass1.errors.length === 0 && JSON.stringify(out.answer.incomplete) === JSON.stringify({ failed: 1, unconfirmed: 0 }), `and it alone is counted; got ${JSON.stringify(out.answer.incomplete)}`);
});

test('IW-TX-10: the direct command exits 1 and says so when a step failed or can\'t be confirmed', () => {
  for (const [fault, words] of [['refuse', /[1-9]\d* failed, 0 not confirmed/], ['unknown', /\d+ failed, [1-9]\d* not confirmed/]]) {
    const r = runCliWithPreload({ safetyOn: false, fault });
    assert(r.report.txWrites > 0, `[${fault}] the fault was reached`);
    assert(r.status === 1, `[${fault}] expected exit 1; got ${r.status}`);
    assert(words.test(r.stderr) && /install again is safe/i.test(r.stderr), `[${fault}] stderr says how many and what to do; got ${r.stderr}`);
  }
});

const WAYS = ['route', 'direct'];
const ELEMENT_FAILED_MESSAGE = 'This node may not have been made an element. The server log says why. Running the firmware install again is safe.';

test('IW-TX-11: a second install logs a node that is already an element and an entry naming no concept of the manifest, and counts neither', () => {
  for (const mode of WAYS) {
    const out = runScenario({ mode, installs: 2 });
    assert(!out.threw, `[${mode}] install threw: ${out.threw}`);
    assert(out.elementLinks === 1, `[${mode}] child-concept's header is an element of ext-concept, once; got ${out.elementLinks}`);
    for (const [which, a] of [['first', out.earlier[0]], ['second', out.answer]]) {
      assert(a.pass1.errors.length === 0 && !('incomplete' in a), `[${mode}] the ${which} install is clean; got ${JSON.stringify([a.pass1.errors, a.incomplete])}`);
    }
    const log = out.logs.join('\n');
    assert(/⚠️ .*already an element of "ext-concept"/.test(log), `[${mode}] the element already there is logged`);
    assert(/⚠️ .*"no-such-concept"/.test(log), `[${mode}] the entry naming no concept of the manifest is logged`);
  }
  const cli = runCliWithPreload({ safetyOn: false });
  assert(cli.status === 0 && !/not complete/.test(cli.stderr), `the direct command exits 0 on an installed graph; got ${cli.status}: ${cli.stderr}`);
});

test('IW-TX-12: any other failure of add-node-as-element is counted by the route and the direct command', () => {
  for (const mode of WAYS) {
    for (const failElementLink of ['before', 'after']) {
      const out = runScenario({ mode, failElementLink });
      const id = `${mode}, failed ${failElementLink} the link`;
      assert(!out.threw, `[${id}] install threw: ${out.threw}`);
      assert(out.elementAnswers.some((a) => a.status === 500), `[${id}] the route answered 500; got ${JSON.stringify(out.elementAnswers)}`);
      assert(JSON.stringify(out.answer.pass1.errors) === JSON.stringify([{ slug: 'child-concept:concept-header', error: ELEMENT_FAILED_MESSAGE }]),
        `[${id}] it is the one error; got ${JSON.stringify(out.answer.pass1.errors)}`);
      assert(JSON.stringify(out.answer.incomplete) === JSON.stringify({ failed: 1, unconfirmed: 0 }), `[${id}] and is counted; got ${JSON.stringify(out.answer.incomplete)}`);
      assert(!JSON.stringify(out.answer).includes('Neo.TransientError'), `[${id}] the answer holds none of the database's words`);
      assert(out.logs.some((l) => /❌ Neo\.TransientError/.test(l)), `[${id}] the install's own log line says why`);
    }
  }
  const cli = runCliWithPreload({ safetyOn: false, addNode: 'fails' });
  assert(cli.status === 1 && /1 failed, 0 not confirmed/.test(cli.stderr), `the direct command exits 1; got ${cli.status}: ${cli.stderr}`);
});

test('IW-TX-13: firmware install step over real writeTransaction whose kept COMMIT answers DatabaseUnavailable records outcome-unknown and never says Nothing changed or its change was not saved', async () => {
  const { startBoltStandIn, REQ } = require(path.join(ROOT, 'test/helpers/boltStandIn'));
  const CG = require(path.join(ROOT, 'test/helpers/cypherGraphFake'));
  const { firmwareDir, taPub } = ensureFixture();
  const initialState = { nodes: [], rels: [], nextEid: 1 };
  const addN = (labels, props) => { const n = { eid: initialState.nextEid++, labels, props }; initialState.nodes.push(n); return n; };
  const addR = (from, type, to) => { initialState.rels.push({ eid: initialState.nextEid++, from: from.eid, type, to: to.eid, props: {} }); };
  const parentHdr = addN(['NostrEvent', 'ListHeader', 'ConceptHeader'], { uuid: `39998:${taPub}:parent-concept`, name: 'parent concept', slug: 'parent-concept', pubkey: taPub, kind: 39998 });
  const parentSup = addN(['NostrEvent', 'ListItem', 'Superset'], { uuid: `39999:${taPub}:parent-concept-superset`, name: 'parent-sup', slug: 'parent-concept-superset', pubkey: taPub, kind: 39999 });
  addR(parentHdr, 'IS_THE_CONCEPT_FOR', parentSup);
  const childHdr = addN(['NostrEvent', 'ListHeader', 'ConceptHeader'], { uuid: `39998:${taPub}:child-concept`, name: 'child concept', slug: 'child-concept', pubkey: taPub, kind: 39998 });
  const childSup = addN(['NostrEvent', 'ListItem', 'Superset'], { uuid: `39999:${taPub}:child-concept-superset`, name: 'child-sup', slug: 'child-concept-superset', pubkey: taPub, kind: 39999 });
  addR(childHdr, 'IS_THE_CONCEPT_FOR', childSup);
  const chHdr = addN(['NostrEvent', 'ListHeader', 'ConceptHeader'], { uuid: `39998:${taPub}:concept-header`, name: 'concept header', slug: 'concept-header', pubkey: taPub, kind: 39998 });
  const chSup = addN(['NostrEvent', 'ListItem', 'Superset'], { uuid: `39999:${taPub}:concept-header-superset`, name: 'concept-header-sup', slug: 'concept-header-superset', pubkey: taPub, kind: 39999 });
  addR(chHdr, 'IS_THE_CONCEPT_FOR', chSup);
  const extHdr = addN(['NostrEvent', 'ListHeader', 'ConceptHeader'], { uuid: `39998:${taPub}:ext-concept`, name: 'ext concept', slug: 'ext-concept', pubkey: taPub, kind: 39998 });
  const extSup = addN(['NostrEvent', 'ListItem', 'Superset'], { uuid: `39999:${taPub}:ext-concept-superset`, name: 'ext-sup', slug: 'ext-concept-superset', pubkey: taPub, kind: 39999 });
  addR(extHdr, 'IS_THE_CONCEPT_FOR', extSup);

  // First transaction (1c½-existing-set) keeps its commit and answers DatabaseUnavailable; any retry of that same step
  // hits ServiceUnavailable (simulating the shutting-down DB refusing later attempts), while other steps confirm cleanly.
  let firstStepAttempts = 0;
  let seenFirstStep = false;
  let liveState = JSON.parse(JSON.stringify(initialState));
  const stepStandIn = await startBoltStandIn({
    planTransaction: (i) => (i === 0
      ? {
          mode: 'save-then-fail-on-commit',
          errorCode: 'Neo.TransientError.General.DatabaseUnavailable',
          errorMessage: 'Database is shutting down',
        }
      : 'confirm'),
    onRun({ cypher, params, tx }) {
      const isFirstStep = /MERGE\s*\(a\)-\[:IS_A_SUPERSET_OF\]->\(b\)/i.test(cypher)
        && JSON.stringify(params || {}).includes('parent-concept-superset');
      if (tx && isFirstStep) {
        firstStepAttempts += 1;
        if (seenFirstStep) {
          return { error: { code: 'ServiceUnavailable', message: 'Connection was closed by server' } };
        }
        seenFirstStep = true;
      }
      const target = tx
        ? (tx.workState || (tx.workState = JSON.parse(JSON.stringify(liveState))))
        : liveState;
      const res = CG.exec(target, cypher, params || {}, { write: !!tx });
      const rows = Array.isArray(res.rows) ? res.rows : [];
      const fieldSet = new Set();
      for (const r of rows) if (r && typeof r === 'object') for (const k of Object.keys(r)) fieldSet.add(k);
      const fields = [...fieldSet];
      const out = { fields, rows: rows.map((r) => fields.map((f) => (r && r[f] !== undefined ? r[f] : null))), counters: res.counters || {} };
      if (tx && !tx.hasCommitHook) {
        tx.hasCommitHook = true;
        out.commit = () => { liveState = tx.workState; };
      }
      return out;
    },
  });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-tx-bolt-'));
  const confPath = path.join(tmpDir, 'brainstorm.conf');
  const settingsPath = path.join(tmpDir, 'settings.json');
  fs.writeFileSync(confPath, `NEO4J_URI="${stepStandIn.uri}"\nNEO4J_USER="neo4j"\nNEO4J_PASSWORD="test-password"\n`);
  fs.writeFileSync(settingsPath, JSON.stringify({ firmwareSafety: { on: false } }));

  const { spawn } = require('child_process');
  const child = await new Promise((resolve, reject) => {
    const p = spawn(process.execPath, ['-e', `
    'use strict';
    const path = require('path');
    const Module = require('module');
    const ROOT = process.env.TEST_REPO_ROOT;
    const TA_PUB = process.env.TA_PUBKEY;
    function stub(file, exportsObj) {
      const m = new Module(file, module);
      m.filename = file; m.loaded = true; m.exports = exportsObj;
      require.cache[file] = m;
    }
    for (const lvl of ['log', 'warn', 'error', 'info']) console[lvl] = () => {};
    stub(require.resolve(path.join(ROOT, 'src/utils/assistantKeys')), {
      getOwnerAssistantPubkey: () => TA_PUB,
      getOwnerAssistantKeys: async () => ({ privkey: ${JSON.stringify(TA_PRIV)}, pubkey: TA_PUB }),
    });
    const graph = require(path.join(ROOT, 'src/operations/graph'));
    graph._retryConfig = { maxRetryTimeMs: 120, initialRetryDelayMs: 10, multiplier: 1.5, jitterFactor: 0 };
    const driverMod = require(path.join(ROOT, 'src/lib/neo4j-driver'));
    globalThis.fetch = async (url, init = {}) => {
      const u = new URL(String(url), 'http://control-panel.invalid');
      const body = init.body ? JSON.parse(init.body) : {};
      let res = { success: true, data: [], events: [] };
      if (u.pathname === '/api/neo4j/query') {
        const rows = await driverMod.runCypher(String(body.cypher || ''), body.params || {});
        res = { success: true, data: rows, cypherResults: '' };
      } else if (u.pathname === '/api/normalize/create-concept') {
        res = { success: true, concept: { uuid: '39998:' + TA_PUB + ':' + body.dTag } };
      } else if (u.pathname === '/api/normalize/create-element') {
        res = { success: true, element: { uuid: '39999:' + TA_PUB + ':' + body.name } };
      } else if (u.pathname === '/api/normalize/add-node-as-element') {
        res = { success: true };
      }
      return { ok: true, status: 200, json: async () => res };
    };
    const { install } = require(path.join(ROOT, 'src/firmware/install'));
    (async () => {
      const answer = await install({ pass1: true, pass2: false, dryRun: false });
      await driverMod.closeDriver().catch(() => {});
      process.stdout.write('@@RESULT@@' + JSON.stringify(answer) + '\\n');
    })().catch((e) => { process.stderr.write(String((e && e.stack) || e) + '\\n'); process.exit(1); });
  `], {
      cwd: ROOT,
      env: {
        ...process.env,
        TEST_REPO_ROOT: ROOT,
        BRAINSTORM_CONF_PATH: confPath,
        TAPESTRY_SETTINGS_PATH: settingsPath,
        TAPESTRY_FIRMWARE_DIR: firmwareDir,
        TAPESTRY_FIRMWARE: 'v1',
        TAPESTRY_API_BASE: 'http://control-panel.invalid',
        TA_PUBKEY: taPub,
      },
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('IW-TX-13 child timed out')); }, 60000);
    p.stdout.on('data', (d) => { stdout += d; });
    p.stderr.on('data', (d) => { stderr += d; });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (status) => { clearTimeout(timer); resolve({ status, stdout, stderr }); });
  });

  try {
    const idx = String(child.stdout || '').indexOf('@@RESULT@@');
    assert(child.status === 0 && idx >= 0, `child failed (status=${child.status}): ${(child.stderr || '').slice(-400)} ${(child.stdout || '').slice(-300)}`);
    const answer = JSON.parse(child.stdout.slice(idx + 10));
    const unconfirmed = (answer.pass1 && answer.pass1.unconfirmed) || [];
    const errors = (answer.pass1 && answer.pass1.errors) || [];
    const entry = unconfirmed.find((e) => e.step === '1c½-existing-set');
    assert(entry, `expected 1c½-existing-set in pass1.unconfirmed; got unconfirmed=${JSON.stringify(unconfirmed)} errors=${JSON.stringify(errors)}`);
    assert(entry.code === 'outcome-unknown', `expected outcome-unknown; got ${JSON.stringify(entry)}`);
    assert(!/nothing changed/i.test(entry.error), `must not say Nothing changed: ${entry.error}`);
    assert(!/its change was not saved/i.test(entry.error), `must not say its change was not saved: ${entry.error}`);
    assert(!errors.some((e) => e.step === '1c½-existing-set'), `must not record step in pass1.errors: ${JSON.stringify(errors)}`);
    assert(answer.incomplete && answer.incomplete.unconfirmed >= 1 && answer.incomplete.failed === 0,
      `expected incomplete.unconfirmed >= 1 and failed === 0; got ${JSON.stringify(answer.incomplete)}`);
    const commits = stepStandIn.log.filter((m) => m.sig === REQ.COMMIT).length;
    assert(firstStepAttempts === 1, `expected 1 attempt for 1c½-existing-set (no retry), got ${firstStepAttempts}`);
    assert(stepStandIn.txCount === commits && stepStandIn.committedCount === commits,
      `expected no retry after COMMIT in doubt (txCount=${stepStandIn.txCount}, commits=${commits}, committed=${stepStandIn.committedCount})`);
  } finally {
    await stepStandIn.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

async function run() {
  let pass = 0;
  let fail = 0;
  try {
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
  } finally {
    if (FIRMWARE_DIR) {
      fs.rmSync(FIRMWARE_DIR, { recursive: true, force: true });
      FIRMWARE_DIR = null;
    }
  }
  console.log(`\nfirmware-install-direct-writes: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
module.exports = { run };
