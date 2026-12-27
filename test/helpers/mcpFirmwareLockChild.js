'use strict';
/**
 * Child process helper for test/operations/graph/mcp-firmware-lock-every-node.test.js.
 *
 * Runs the real operations (graph describe-node with view: 'full', graph describe-concept, and the
 * baseline owner fixtures) directly through callOperation over the in-memory graphFake stand-in, with
 * zero HTTP server and zero ports. Writes one JSON payload to stdout after `@@RESULT@@`.
 */

const fs = require('fs');
const path = require('path');
const S = require('./graphOpsSuite');
const GF = require('./graphFake');
const IFG = require('./installedFirmwareGraph');
const SW = require('./mcpFirmwareSweep');

async function main() {
  const dir = S.tmp('tapestry-mcp-fw-lock-child-');
  const stateFile = path.join(dir, 'graph.json');
  try {
    const env = S.childEnv(dir);
    for (const [k, v] of Object.entries(env)) {
      if (v !== undefined) process.env[k] = String(v);
    }

    const { state, recordAddr, namedRefAddr, namedConceptAddr } = SW.prepareSweepState(S.TA);
    GF.writeState(stateFile, state);

    const seam = require(path.join(S.ROOT, 'src/operations/graph.js'));
    const fake = GF.fakeGraph(stateFile, { memory: true, log: false });
    seam.writeTransaction = fake.writeTransaction;
    seam.read = fake.read;

    const reader = require(path.join(S.ROOT, 'src/lib/installedFirmware.js'));
    const realEnsure = reader.ensure;
    const quietRead = async (cypher, params) => {
      const got = GF.exec(fake.currentState(), cypher, params || {}, { write: false }).rows;
      const handle = params && typeof params.handle === 'string' ? params.handle : '';
      if (got.length || !/^39998:[^:]+:graph-rule$/.test(handle)) return got;
      return IFG.rulebookRows(handle.split(':')[1]);
    };
    reader.ensure = (_read, opts) => realEnsure(quietRead, opts);

    const { loadOperations, findOperation, callOperation, listEntry } = require(path.join(S.ROOT, 'src/operations/index.js'));
    const { operations, problems } = loadOperations();
    if (problems && problems.length) {
      throw new Error(`operations failed to load: ${JSON.stringify(problems)}`);
    }
    const viaOwner = { via: 'http', caller: { role: 'owner', pubkey: S.OWNER } };
    const invoke = async (group, name, inputs) => {
      const op = findOperation(group, name);
      if (!op) throw new Error(`operation not found: ${group} ${name}`);
      const r = await callOperation(op, inputs, viaOwner);
      return { status: r.status, json: r.body };
    };
    const mustInvoke = async (group, name, inputs) => {
      const r = await invoke(group, name, inputs);
      if (r.status !== 200 || !r.json || r.json.success !== true) {
        throw new Error(`${group} ${name} failed: ${r.status} ${JSON.stringify(r.json).slice(0, 600)}`);
      }
      return r;
    };

    const recResp = await mustInvoke('graph', 'describe-node', { node: recordAddr, view: 'full' });
    const recordJson = recResp.json.data && recResp.json.data.fields && recResp.json.data.fields.json;
    const namedAddrs = SW.readNamedAddrsFromRecord(recordJson, recordAddr);

    const stNow = fake.currentState();
    const { addrToKey, addrToNodeMeta } = SW.classifyNamedNodes(stNow, namedAddrs, S.TA, recordAddr);
    const missing = namedAddrs.filter((a) => !addrToKey.has(a));
    if (missing.length) {
      throw new Error(`missing named nodes in graph: ${missing.slice(0, 5).join(', ')} (${missing.length} total)`);
    }

    const baseOwnConcept = await mustInvoke('graph', 'create-concept', { name: 'sweep owner base' });
    const baseOwnConceptKey = baseOwnConcept.json.data.concept.conceptHeader;
    const ownSweepConcept = await mustInvoke('graph', 'create-concept', { name: 'sweep tag direct' });
    const ownSweepConceptKey = ownSweepConcept.json.data.concept.conceptHeader;
    const ownNote = await mustInvoke('graph', 'create-element', { concept: baseOwnConceptKey, name: 'Sweep Owner Note' });
    const ownNoteKey = ownNote.json.data.element.tapestryKey;
    const unusedOwnNote = await mustInvoke('graph', 'create-element', { concept: baseOwnConceptKey, name: 'Sweep Unlinked Owner Note' });
    const unusedOwnNoteKey = unusedOwnNote.json.data.element.tapestryKey;
    const fwRelTypeKey = addrToKey.get(`39998:${S.TA}:relationship-type`);
    await mustInvoke('graph', 'create-element', {
      concept: fwRelTypeKey,
      name: 'sweep custom link',
      fields: { alias: 'SWEEP_CUSTOM', description: 'non-reserved sweep link' },
    });

    const nodeKeysToRead = [...new Set([...addrToKey.values(), ownSweepConceptKey, ownNoteKey, unusedOwnNoteKey])];
    const nodeReads = {};
    const conceptReads = {};
    for (const key of nodeKeysToRead) {
      nodeReads[key] = await invoke('graph', 'describe-node', { node: key, view: 'full' });
      conceptReads[key] = await invoke('graph', 'describe-concept', { concept: key });
    }

    // Read every named node a second time with the owner's firmware safety switch off (in its own fields,
    // leaving nodeReads and conceptReads untouched for FL2/FL3), preserving all other settings fields and
    // restoring the settings file verbatim before placing any node.
    const { readFirmwareSafety } = require(path.join(S.ROOT, 'src/api/firmware-safety/index.js'));
    const settingsPath = process.env.TAPESTRY_SETTINGS_PATH;
    const origSettingsText = fs.readFileSync(settingsPath, 'utf8');
    const origSettings = JSON.parse(origSettingsText);
    const safetyBefore = readFirmwareSafety();
    const namedKeys = [...new Set([...addrToKey.values()])];
    const nodeReadsSafetyOff = {};
    const conceptReadsSafetyOff = {};
    let safetyDuring = null;
    let preservedAdminPubkeys = false;
    try {
      fs.writeFileSync(settingsPath, JSON.stringify({ ...origSettings, firmwareSafety: { on: false } }), 'utf8');
      safetyDuring = readFirmwareSafety();
      const duringSettings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
      preservedAdminPubkeys = JSON.stringify(duringSettings.adminPubkeys) === JSON.stringify(origSettings.adminPubkeys);
      for (const key of namedKeys) {
        nodeReadsSafetyOff[key] = await invoke('graph', 'describe-node', { node: key, view: 'full' });
        conceptReadsSafetyOff[key] = await invoke('graph', 'describe-concept', { concept: key });
      }
    } finally {
      fs.writeFileSync(settingsPath, origSettingsText, 'utf8');
    }
    const safetyAfter = readFirmwareSafety();
    const settingsRestored = fs.readFileSync(settingsPath, 'utf8') === origSettingsText;

    // Place one non-structural firmware element into the owner's concept and capture its post-place read
    // so rename-lock enforcement can be checked directly against an element whose owner section is editable.
    const namedRefKey = addrToKey.get(namedRefAddr);
    const placedRes = await mustInvoke('graph', 'add-to-concept', {
      node: namedRefKey,
      concept: ownSweepConceptKey,
      fields: { name: 'adopted', slug: 'adopted', description: 'd' },
    });
    const placedRefNodeRead = await invoke('graph', 'describe-node', { node: namedRefKey, view: 'full' });

    const payload = {
      ta: S.TA,
      recordAddr,
      namedRefAddr,
      namedConceptAddr,
      namedAddrs,
      addrToKey: Object.fromEntries(addrToKey.entries()),
      addrToMeta: Object.fromEntries(addrToNodeMeta.entries()),
      ownerKeys: {
        baseOwnConceptKey,
        ownSweepConceptKey,
        ownNoteKey,
        unusedOwnNoteKey,
        namedRefKey,
      },
      placedOutcome: placedRes.json.data,
      operations: operations.map(listEntry),
      nodeReads,
      conceptReads,
      safetyOffCheck: {
        beforeOn: safetyBefore.on,
        duringOn: safetyDuring ? safetyDuring.on : null,
        duringSource: safetyDuring ? safetyDuring.source : null,
        afterOn: safetyAfter.on,
        settingsRestored,
        preservedAdminPubkeys,
      },
      nodeReadsSafetyOff,
      conceptReadsSafetyOff,
      placedRefNodeRead,
    };
    process.stdout.write(`@@RESULT@@${JSON.stringify(payload)}\n`);
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
}

main().catch((err) => {
  process.stderr.write(`${(err && err.stack) || err}\n`);
  process.exitCode = 1;
});
