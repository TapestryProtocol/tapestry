'use strict';
/**
 * Direct check of the MCP server's HTTP firmware lock (clients/mcp/src/firmware-guard.js) over every
 * node named by the installed-firmware record, using real instance read answers without HTTP or ports.
 *
 * The HTTP suite (test/mcp-server-http.test.js, FG6) exercises the full HTTP stack over a runtime
 * sample of those nodes in the gate, and over every node when TAPESTRY_MCP_FULL_FIRMWARE_SWEEP=1.
 *
 * Auto-discovered by the gate under test/operations/ (no registry entry needed).
 */

const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');
const S = require('../../helpers/graphOpsSuite');
const SW = require('../../helpers/mcpFirmwareSweep');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: MCP firmware lock over every node named by the installed-firmware record');
const CHILD = path.join(ROOT, 'test/helpers/mcpFirmwareLockChild.js');
const GUARD_FILE = path.join(ROOT, 'clients/mcp/src/firmware-guard.js');

let cachedData = null;
let cachedLoadError = null;
function loadData() {
  if (cachedData) return cachedData;
  if (cachedLoadError) throw cachedLoadError;
  const r = spawnSync(process.execPath, [CHILD], {
    cwd: ROOT,
    encoding: 'utf8',
    // The child reads every named node twice, and total time grows with the firmware.
    timeout: 300000,
    maxBuffer: 128 * 1024 * 1024,
  });
  const idx = String(r.stdout || '').indexOf('@@RESULT@@');
  if (r.error || r.status !== 0 || idx < 0) {
    cachedLoadError = new Error(
      `mcpFirmwareLockChild failed (status=${r.status}, signal=${r.signal}, err=${r.error ? r.error.message : 'none'}): ${String(r.stderr || '').slice(-1000)}`,
    );
    throw cachedLoadError;
  }
  cachedData = JSON.parse(r.stdout.slice(idx + 10));
  return cachedData;
}

let cachedGuardMod = null;
async function loadGuard() {
  if (!cachedGuardMod) cachedGuardMod = await import(pathToFileURL(GUARD_FILE).href);
  return cachedGuardMod;
}

function makeSavedClient({ nodeReads, conceptReads, nodeOverride = null }) {
  const requestedNodeKeys = new Set();
  const requestedConceptKeys = new Set();
  const client = {
    async callOperation(op, inputs) {
      const full = op ? `${op.group} ${op.name}` : '';
      if (full === 'graph describe-node') {
        const key = inputs && inputs.node;
        assert(inputs && inputs.view === 'full', `describe-node must be called with view: 'full'; got ${show(inputs)}`);
        assert(Object.prototype.hasOwnProperty.call(nodeReads, key), `guard requested unsaved describe-node read for ${show(key)}`);
        requestedNodeKeys.add(key);
        if (nodeOverride && Object.prototype.hasOwnProperty.call(nodeOverride, key)) return nodeOverride[key];
        return nodeReads[key];
      }
      if (full === 'graph describe-concept') {
        const key = inputs && inputs.concept;
        assert(Object.prototype.hasOwnProperty.call(conceptReads, key), `guard requested unsaved describe-concept read for ${show(key)}`);
        requestedConceptKeys.add(key);
        return conceptReads[key];
      }
      throw new Error(`guard requested unexpected operation: ${full}`);
    },
    async fetchDeploySafety() {
      return { status: 200, json: { success: true, firmware: { installCount: 0 } } };
    },
  };
  return { client, requestedNodeKeys, requestedConceptKeys };
}

const snippet = (v, max = 300) => {
  const s = show(v);
  return (typeof s === 'string' ? s : String(v)).slice(0, max);
};

test('FL1: every node named by the installed-firmware record has a real full read with firmware true (safety on and off), and all shapes are present', () => {
  const d = loadData();
  const { namedAddrs, addrToKey, addrToMeta, nodeReads, conceptReads, safetyOffCheck, nodeReadsSafetyOff, conceptReadsSafetyOff, recordAddr, namedRefAddr, namedConceptAddr } = d;
  const metaMap = new Map(Object.entries(addrToMeta));
  assert(namedAddrs.length > 0, 'installed-firmware record must name at least one node');
  const otherAuthor = namedAddrs.filter((a) => !metaMap.get(a).isAssistant);
  assert(otherAuthor.includes(namedRefAddr) && otherAuthor.includes(namedConceptAddr),
    'record must include both foreign referenced nodes');
  assert(namedAddrs.includes(recordAddr), 'record list must include the record itself');
  SW.assertRecordShapesPresent(metaMap, assert);

  assert(safetyOffCheck && safetyOffCheck.beforeOn === true, `expected firmware safety ON before second read; got ${snippet(safetyOffCheck)}`);
  assert(safetyOffCheck.duringOn === false && safetyOffCheck.duringSource === 'owner',
    `expected firmware safety OFF (source owner) during second read; got ${snippet(safetyOffCheck)}`);
  assert(safetyOffCheck.preservedAdminPubkeys === true, `expected adminPubkeys preserved while flipping safety off; got ${snippet(safetyOffCheck)}`);
  assert(safetyOffCheck.afterOn === true && safetyOffCheck.settingsRestored === true,
    `expected settings restored verbatim and safety ON after second read; got ${snippet(safetyOffCheck)}`);

  for (const addr of namedAddrs) {
    const key = addrToKey[addr];
    assert(key, `missing tapestryKey for named node ${addr}`);
    const nr = nodeReads[key];
    assert(nr && nr.status === 200 && nr.json && nr.json.success === true && nr.json.data && nr.json.data.node,
      `describe-node failed for ${addr}: ${snippet(nr)}`);
    assert(nr.json.data.node.firmware === true,
      `describe-node must report firmware: true for named node ${addr}; got ${show(nr.json.data.node)}`);
    const cr = conceptReads[key];
    assert(cr && typeof cr.status === 'number' && cr.json && typeof cr.json === 'object',
      `describe-concept missing for ${addr}: ${snippet(cr)}`);

    const nrOff = nodeReadsSafetyOff && nodeReadsSafetyOff[key];
    assert(nrOff && nrOff.status === 200 && nrOff.json && nrOff.json.success === true && nrOff.json.data && nrOff.json.data.node,
      `describe-node (safety off) failed for ${addr}: ${snippet(nrOff)}`);
    assert(nrOff.json.data.node.firmware === true,
      `describe-node (safety off) must report firmware: true for named node ${addr}; got ${show(nrOff.json.data.node)}`);
    const crOff = conceptReadsSafetyOff && conceptReadsSafetyOff[key];
    assert(crOff && typeof crOff.status === 'number' && crOff.json && typeof crOff.json === 'object',
      `describe-concept (safety off) missing for ${addr}: ${snippet(crOff)}`);
    assert(crOff.status === cr.status,
      `describe-concept status changed with safety off for ${addr}: on=${cr.status} off=${crOff.status}`);
    const crData = cr.json.data && typeof cr.json.data === 'object' ? cr.json.data : {};
    const crOffData = crOff.json.data && typeof crOff.json.data === 'object' ? crOff.json.data : {};
    const hasFwOn = Object.prototype.hasOwnProperty.call(crData, 'firmware');
    const hasFwOff = Object.prototype.hasOwnProperty.call(crOffData, 'firmware');
    assert(hasFwOn === hasFwOff && crOffData.firmware === crData.firmware,
      `describe-concept firmware changed with safety off for ${addr}: on=${snippet(crData.firmware)} off=${snippet(crOffData.firmware)}`);
  }
});

test('FL2: firmware guard verdicts match expected allow and refuse rules on every node named by the installed-firmware record', async () => {
  const d = loadData();
  const { createHttpFirmwareGuard } = await loadGuard();
  const { namedAddrs, addrToKey, addrToMeta, ownerKeys, operations, nodeReads, conceptReads } = d;
  const { ownSweepConceptKey, ownNoteKey, unusedOwnNoteKey } = ownerKeys;
  const opByKey = new Map(operations.map((o) => [`${o.group} ${o.name}`, o]));
  const { client, requestedNodeKeys } = makeSavedClient({ nodeReads, conceptReads });
  const guard = createHttpFirmwareGuard({ client });

  const expectVerdict = async (label, group, name, inputs, want) => {
    const op = opByKey.get(`${group} ${name}`);
    assert(op, `missing operation ${group} ${name}`);
    const got = await guard.checkWrite({ op, inputs, operations });
    if (want === 'allow') {
      assert(got && got.allow === true, `${label}: expected allow; got ${show(got)}`);
    } else {
      assert(got && got.allow !== true && got.code === want, `${label}: expected refuse ${want}; got ${show(got)}`);
    }
  };

  let checks = 0;
  for (const addr of namedAddrs) {
    const nodeKey = addrToKey[addr];
    const meta = addrToMeta[addr];
    // Expected answers come strictly from graph facts in addrToMeta, never from the read's firmware value.
    const wantRel = meta.isRecord ? 'firmware-locked' : 'allow';
    const wantApConcept = !meta.isConceptHeader ? 'firmware-check-unavailable' : (meta.isAssistant ? 'firmware-locked' : 'allow');
    const wantAtcNode = (meta.isRecord || meta.isSetLink) ? 'firmware-locked' : 'allow';

    await expectVerdict(`[${addr}] create-element set`, 'graph', 'create-element', { concept: ownSweepConceptKey, name: 'SwSetEl', set: nodeKey }, 'firmware-locked');
    await expectVerdict(`[${addr}] add-relationship HAS_ELEMENT from`, 'graph', 'add-relationship', { from: nodeKey, to: ownNoteKey, type: 'HAS_ELEMENT' }, wantRel);
    await expectVerdict(`[${addr}] add-relationship HAS_ELEMENT to`, 'graph', 'add-relationship', { from: ownNoteKey, to: nodeKey, type: 'HAS_ELEMENT' }, wantRel);
    await expectVerdict(`[${addr}] update-node rename`, 'graph', 'update-node', { node: nodeKey, name: 'Renamed' }, 'firmware-locked');
    await expectVerdict(`[${addr}] update-node concept (note not in it)`, 'graph', 'update-node', { node: unusedOwnNoteKey, concept: nodeKey, description: 'x' }, 'allow');
    await expectVerdict(`[${addr}] add-to-concept set`, 'graph', 'add-to-concept', { node: ownNoteKey, concept: ownSweepConceptKey, set: nodeKey, fields: {} }, 'firmware-locked');
    await expectVerdict(`[${addr}] add-property concept`, 'graph', 'add-property', { concept: nodeKey, name: 'swProp', type: 'string' }, wantApConcept);
    await expectVerdict(`[${addr}] add-property parent`, 'graph', 'add-property', { concept: ownSweepConceptKey, name: 'swChild', type: 'string', parent: nodeKey }, 'firmware-locked');
    await expectVerdict(`[${addr}] update-property property`, 'graph', 'update-property', { property: nodeKey, description: 'changed' }, 'firmware-locked');
    checks += 9;

    if (meta.isRecord) {
      await expectVerdict(`[${addr}] add-relationship SWEEP_CUSTOM from record`, 'graph', 'add-relationship', { from: nodeKey, to: ownNoteKey, type: 'SWEEP_CUSTOM' }, 'firmware-locked');
      await expectVerdict(`[${addr}] add-relationship SWEEP_CUSTOM to record`, 'graph', 'add-relationship', { from: ownNoteKey, to: nodeKey, type: 'SWEEP_CUSTOM' }, 'firmware-locked');
      checks += 2;
    }

    await expectVerdict(`[${addr}] create-element concept`, 'graph', 'create-element', { concept: nodeKey, name: 'SwConEl' }, 'allow');
    await expectVerdict(`[${addr}] add-to-concept node`, 'graph', 'add-to-concept', { node: nodeKey, concept: ownSweepConceptKey, fields: { name: 'adopted', slug: 'adopted', description: 'd' } }, wantAtcNode);
    await expectVerdict(`[${addr}] add-to-concept concept`, 'graph', 'add-to-concept', { node: ownNoteKey, concept: nodeKey, fields: {} }, 'allow');
    await expectVerdict(`[${addr}] update-node concept (note after add)`, 'graph', 'update-node', { node: ownNoteKey, concept: nodeKey, description: 'kept in it' }, 'allow');
    checks += 4;
  }

  for (const addr of namedAddrs) {
    assert(requestedNodeKeys.has(addrToKey[addr]), `guard never read describe-node for named node ${addr}`);
  }
  assert(checks > 0, 'must check at least one call');
});

test('FL3: on a firmware element placed in an owner concept, owner-section edit is allowed and rename is still refused', async () => {
  const d = loadData();
  const { createHttpFirmwareGuard } = await loadGuard();
  const { ownerKeys, operations, nodeReads, conceptReads, placedRefNodeRead, placedOutcome } = d;
  const { ownSweepConceptKey, namedRefKey } = ownerKeys;
  assert(placedOutcome && placedOutcome.kept === 'beside', `expected placed element kept beside; got ${show(placedOutcome)}`);
  const op = operations.find((o) => o.group === 'graph' && o.name === 'update-node');
  const { client } = makeSavedClient({
    nodeReads,
    conceptReads,
    nodeOverride: { [namedRefKey]: placedRefNodeRead },
  });
  const guard = createHttpFirmwareGuard({ client });

  const editBeside = await guard.checkWrite({
    op,
    inputs: { node: namedRefKey, concept: ownSweepConceptKey, description: 'edited' },
    operations,
  });
  assert(editBeside && editBeside.allow === true, `owner-section edit beside must be allowed; got ${show(editBeside)}`);

  const renameBeside = await guard.checkWrite({
    op,
    inputs: { node: namedRefKey, concept: ownSweepConceptKey, name: 'Renamed', description: 'edited' },
    operations,
  });
  assert(renameBeside && renameBeside.allow !== true && renameBeside.code === 'firmware-locked',
    `rename on placed firmware element must be refused firmware-locked; got ${show(renameBeside)}`);
});

test('FL4: runtime sample picker preserves order and covers every rule and kind, and full-sweep switch requires exact 1', () => {
  const d = loadData();
  const metaMap = new Map(Object.entries(d.addrToMeta));
  const picked = SW.pickSweepSample(d.namedAddrs, metaMap, d.recordAddr);
  SW.assertSampleComplete(d.namedAddrs, picked.sampleAddrs, metaMap, d.recordAddr, assert);

  assert(SW.fullFirmwareSweepOn({ [SW.FULL_SWEEP_SWITCH]: '1' }) === true, 'exact 1 must turn switch on');
  for (const offVal of [undefined, '', '0', 'true', 'yes', '2', ' 1', '1 ']) {
    const env = offVal === undefined ? {} : { [SW.FULL_SWEEP_SWITCH]: offVal };
    assert(SW.fullFirmwareSweepOn(env) === false, `value ${show(offVal)} must leave switch off`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
