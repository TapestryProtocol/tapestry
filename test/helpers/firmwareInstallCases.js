'use strict';
/**
 * The cases of the firmware install suites: end-to-end POST /api/firmware/install over the real install route, real
 * createInternalBridge, real Express routes, and in-memory cypherEngine with firmware safety ON (ADR firmware-safety-switch/0006).
 *
 * Stack-free: zero network, zero live DB, zero live relay, zero real keys. Each case runs in an
 * isolated child process (test/helpers/firmwareInstallE2eChild.js).
 *
 *   FI1  Empty graph (no firmware): safety ON matches safety OFF node-by-node & link-by-link, list written
 *   FI2  Already-installed graph: safety ON matches safety OFF node-by-node & link-by-link, list written
 *   FI3  Reinstall with undoFirmwareEdits (from a seeded base): safety ON undoes Rover edit, matches seeded reinstall counts, list written
 *   FI4  Reinstall with keepFirmwareEdits: safety ON skips older install, keeps Rover edit, matches safety OFF
 *   FI5  Unlisted graph (from a seeded base, record removed): safety ON matches seeded reinstall safety OFF, writes list
 *   FI6  Timeout reporting: a child exceeding its time limit fails with an explicit timeout reason (r.error)
 *
 * CI runs safety ON against safety OFF (it does not compare against a checked-in baseline file).
 * When FIRMWARE_INSTALL_BASELINE_FILE points to a saved baseline capture, FI1, FI2, and FI4 compare their snapshot
 * node-by-node and link-by-link against that baseline. FI3 and FI5 start from a graph made by `lifecycle seed-firmware`
 * instead of a full install, so their starting graph differs from a full install's (headers lack `NostrEvent`, seeded
 * nodes carry `tapestryValue`, and seven `superset-superset`/`set-superset` edges differ after reinstall); a baseline
 * captured from a full-install base will no longer match FI3 or FI5.
 *
 * Three suites share these cases, so that CI can run them in parts of their own and each stays inside its limits
 * (test/gate-timings.json): test/firmware-install-e2e.test.js, firmware-install-e2e-reinstall.test.js and
 * firmware-install-e2e-restore.test.js. installSuite(file, ids) makes a suite's run(). FI1, FI2, and FI4 install a full
 * base graph; FI3 and FI5 seed their base with `lifecycle seed-firmware`. Any one case runs alone through any of the
 * three: FIRMWARE_INSTALL_CASE=FI3, or `node test/firmware-install-e2e.test.js FI3`.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '../..');
const CHILD = path.join(ROOT, 'test/helpers/firmwareInstallE2eChild.js');

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

const DEFAULT_TIMEOUT_MS = 600000;

function runInstallCase(spec, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const r = spawnSync(process.execPath, [CHILD], {
    cwd: ROOT,
    input: JSON.stringify(spec),
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
  });
  const errDetail = r.error
    ? (r.error.code === 'ETIMEDOUT'
      ? `timed out after ${timeoutMs}ms (${r.error.code}: ${r.error.message})`
      : `${r.error.code || r.error.name || 'error'}: ${r.error.message}`)
    : '';
  const idx = String(r.stdout || '').indexOf('@@RESULT@@');
  assert(
    !r.error && idx >= 0 && r.status === 0,
    `install child failed (status=${r.status}, signal=${r.signal}${errDetail ? `, error=${errDetail}` : ''}): ${String(r.stderr || '').slice(-800)} ${String(r.stdout || '').slice(-400)}`,
  );
  return JSON.parse(r.stdout.slice(idx + 10));
}

function canonicalizeSnapshot(snap) {
  // handleCreateSet emits a relationship-descriptor node with a random 4-byte d-tag (crypto.randomBytes(4)).
  // Map each relationship-descriptor address to its deterministic semantic tuple (nodeFrom, relationshipType, nodeTo)
  // so two independent installs compare node-for-node and link-for-link while still checking every field and edge.
  const remap = new Map();
  for (const n of snap.nodes) {
    const tags = n.tags || [];
    const fromT = tags.find((t) => t[0] === 'nodeFrom');
    const toT = tags.find((t) => t[0] === 'nodeTo');
    const typeT = tags.find((t) => t[0] === 'relationshipType');
    if (fromT && toT && typeT) {
      remap.set(n.id, `rel:${fromT[1]}:${typeT[1]}:${toT[1]}`);
    }
  }
  const mapId = (id) => remap.get(id) || id;
  const nodes = snap.nodes.map((n) => {
    const mappedId = mapId(n.id);
    const props = { ...n.props };
    if (props.uuid && remap.has(props.uuid)) props.uuid = mappedId;
    const tags = (n.tags || []).map((t) => {
      if (t[0] === 'd' && remap.has(n.id)) return ['d', mappedId];
      if (t[0] === 'json' && n.id.endsWith(':installed-firmware')) {
        try {
          const parsed = JSON.parse(t[1]);
          const mapRel = (r) => ({
            ...r,
            nodeFrom: r.nodeFrom ? { ...r.nodeFrom, slug: mapId(r.nodeFrom.slug) } : r.nodeFrom,
            nodeTo: r.nodeTo ? { ...r.nodeTo, slug: mapId(r.nodeTo.slug) } : r.nodeTo,
          });
          if (parsed && parsed.graph && Array.isArray(parsed.graph.nodes)) {
            parsed.graph.nodes = parsed.graph.nodes
              .map((entry) => ({
                ...entry,
                slug: mapId(entry.slug),
                ...(entry.uuid ? { uuid: mapId(entry.uuid) } : {}),
              }))
              .sort((a, b) => String(a.slug).localeCompare(String(b.slug)));
          }
          if (parsed && parsed.graph && Array.isArray(parsed.graph.relationships)) {
            parsed.graph.relationships = parsed.graph.relationships
              .map(mapRel)
              .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
          }
          if (parsed && parsed.installedFirmware && Array.isArray(parsed.installedFirmware.keptRelationships)) {
            parsed.installedFirmware.keptRelationships = parsed.installedFirmware.keptRelationships
              .map(mapRel)
              .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
          }
          return ['json', JSON.stringify(parsed)];
        } catch {}
      }
      return t;
    }).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return { id: mappedId, labels: n.labels, props, tags };
  }).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : JSON.stringify(a.labels).localeCompare(JSON.stringify(b.labels))));
  const rels = snap.rels.map((r) => ({
    from: mapId(r.from),
    type: r.type,
    to: mapId(r.to),
    props: r.props,
  })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return { nodeCount: nodes.length, relCount: rels.length, nodes, rels };
}

function diffSnapshots(rawGot, rawWant, label) {
  const got = canonicalizeSnapshot(rawGot);
  const want = canonicalizeSnapshot(rawWant);
  if (got.nodeCount !== want.nodeCount || got.relCount !== want.relCount) {
    return `${label}: count mismatch got nodes=${got.nodeCount} rels=${got.relCount}, want nodes=${want.nodeCount} rels=${want.relCount}`;
  }
  for (let i = 0; i < want.nodes.length; i++) {
    const a = JSON.stringify(got.nodes[i]);
    const b = JSON.stringify(want.nodes[i]);
    if (a !== b) {
      return `${label}: node[${i}] differs:\n  got:  ${a.slice(0, 400)}\n  want: ${b.slice(0, 400)}`;
    }
  }
  for (let i = 0; i < want.rels.length; i++) {
    const a = JSON.stringify(got.rels[i]);
    const b = JSON.stringify(want.rels[i]);
    if (a !== b) {
      return `${label}: rel[${i}] differs:\n  got:  ${a.slice(0, 300)}\n  want: ${b.slice(0, 300)}`;
    }
  }
  return null;
}

function assertCleanInstall(out, label, { expectList = 'written' } = {}) {
  assert(out.status === 200 && out.body && out.body.success === true, `${label}: expected 200 success; got ${out.status} ${JSON.stringify(out.body).slice(0, 400)}`);
  assert(!('incomplete' in out.body) && !('communityReferences' in out.body), `${label}: a clean install names no failed or unconfirmed step; got ${JSON.stringify({ incomplete: out.body.incomplete, communityReferences: out.body.communityReferences }).slice(0, 400)}`);
  assert(out.hasRecord === true, `${label}: installed-firmware record must exist in graph`);
  assert(out.body.list && out.body.list.state === expectList, `${label}: expected list.state=${expectList}; got ${JSON.stringify(out.body.list)}`);
  if (out.body.pass1) {
    assert((out.body.pass1.errors || []).length === 0, `${label}: pass1 had errors: ${JSON.stringify(out.body.pass1.errors).slice(0, 400)}`);
    const refusedConcepts = Object.entries(out.body.pass1.results || {}).filter(([, v]) => v && v.error);
    assert(refusedConcepts.length === 0, `${label}: pass1 create-concept refused ${refusedConcepts.length} concept(s): ${JSON.stringify(refusedConcepts.slice(0, 2)).slice(0, 400)}`);
  }
  if (out.body.pass2) {
    assert((out.body.pass2.errors || []).length === 0, `${label}: pass2 had errors: ${JSON.stringify(out.body.pass2.errors).slice(0, 400)}`);
    assert((out.body.pass2.updated || []).length > 0, `${label}: pass2 updated zero schemas`);
  }
}

async function runCases(suite, ids) {
  const baselineFile = process.env.FIRMWARE_INSTALL_BASELINE_FILE;
  const baseline = baselineFile && fs.existsSync(baselineFile) ? JSON.parse(fs.readFileSync(baselineFile, 'utf8')) : null;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-e2e-suite-'));
  const stateFile = path.join(tmpDir, 'installed-state.json');
  const seededStateFile = path.join(tmpDir, 'seeded-state.json');

  let emptyOff = null;
  let installedOff = null;
  let seededBase = null;
  let seededInstalledOff = null;
  const ensureBaseState = () => {
    if (!fs.existsSync(stateFile)) {
      emptyOff = runInstallCase({ safetyOn: false, initialMode: 'empty', saveStateFile: stateFile });
      assertCleanInstall(emptyOff, 'empty(off)');
    }
    return emptyOff;
  };
  const ensureInstalledOff = () => {
    if (!installedOff) {
      ensureBaseState();
      installedOff = runInstallCase({ safetyOn: false, initialMode: 'installed', loadStateFile: stateFile });
      assertCleanInstall(installedOff, 'installed(off)');
    }
    return installedOff;
  };
  const ensureSeededBaseState = () => {
    if (!fs.existsSync(seededStateFile)) {
      seededBase = runInstallCase({ safetyOn: false, initialMode: 'seed-only', saveStateFile: seededStateFile });
      assert(
        seededBase.status === 200 && seededBase.body && seededBase.body.success === true,
        `seed-base: expected 200 success; got ${seededBase.status} ${JSON.stringify(seededBase.body).slice(0, 400)}`,
      );
      const added = seededBase.body.data && seededBase.body.data.counts && seededBase.body.data.counts.added;
      assert(Number.isInteger(added) && added > 0, `seed-base: expected seed-firmware to add firmware nodes; got counts=${JSON.stringify(seededBase.body.data && seededBase.body.data.counts)}`);
      assert(seededBase.hasRecord === true, 'seed-base: installed-firmware record must exist in seeded graph');
      assert(seededBase.snapshot && seededBase.snapshot.nodeCount > 0, 'seed-base: seeded graph must contain nodes');
    }
    return seededBase;
  };
  const ensureSeededInstalledOff = () => {
    if (!seededInstalledOff) {
      ensureSeededBaseState();
      seededInstalledOff = runInstallCase({ safetyOn: false, initialMode: 'installed', loadStateFile: seededStateFile });
      assertCleanInstall(seededInstalledOff, 'seeded-installed(off)');
    }
    return seededInstalledOff;
  };
  const allTests = [
    {
      id: 'FI1',
      name: 'FI1: empty graph — POST /api/firmware/install with safety ON matches safety OFF node-by-node & link-by-link and writes list',
      fn: () => {
        const base = ensureBaseState();
        const emptyOn = runInstallCase({ safetyOn: true, initialMode: 'empty' });
        assertCleanInstall(emptyOn, 'empty(on)');
        const diff = diffSnapshots(emptyOn.snapshot, base.snapshot, 'empty(on vs off)');
        assert(!diff, diff);
        if (baseline && baseline.empty) {
          const bDiff = diffSnapshots(emptyOn.snapshot, baseline.empty.snapshot, 'empty(on vs baseline)');
          assert(!bDiff, bDiff);
        }
      },
    },
    {
      id: 'FI2',
      name: 'FI2: already-installed graph — reinstall with safety ON matches safety OFF node-by-node & link-by-link and writes list',
      fn: () => {
        const instOff = ensureInstalledOff();
        const installedOn = runInstallCase({ safetyOn: true, initialMode: 'installed', loadStateFile: stateFile });
        assertCleanInstall(installedOn, 'installed(on)');
        const diff = diffSnapshots(installedOn.snapshot, instOff.snapshot, 'installed(on vs off)');
        assert(!diff, diff);
        if (baseline && baseline.installed) {
          const bDiff = diffSnapshots(installedOn.snapshot, baseline.installed.snapshot, 'installed(on vs baseline)');
          assert(!bDiff, bDiff);
        }
      },
    },
    {
      id: 'FI3',
      name: 'FI3: edited graph with undoFirmwareEdits — reinstall with safety ON restores edited firmware node and writes list',
      fn: () => {
        const instOff = ensureSeededInstalledOff();
        const undoOn = runInstallCase({
          safetyOn: true,
          initialMode: 'edited-undo',
          loadStateFile: seededStateFile,
          requestBody: { undoFirmwareEdits: true },
        });
        assertCleanInstall(undoOn, 'edited-undo(on)');
        const rover = undoOn.snapshot.nodes.find((n) => n.id.includes(':rover-'));
        assert(rover && rover.props.name === 'Rover', `edited-undo must restore Rover name; got ${JSON.stringify(rover && rover.props)}`);
        assert(
          undoOn.snapshot.nodeCount === instOff.snapshot.nodeCount && undoOn.snapshot.relCount === instOff.snapshot.relCount,
          `edited-undo counts must match installed(off); got ${undoOn.snapshot.nodeCount}/${undoOn.snapshot.relCount} vs ${instOff.snapshot.nodeCount}/${instOff.snapshot.relCount}`,
        );
        if (baseline && baseline['edited-undo']) {
          const bDiff = diffSnapshots(undoOn.snapshot, baseline['edited-undo'].snapshot, 'edited-undo(on vs baseline)');
          assert(!bDiff, bDiff);
        }
      },
    },
    {
      id: 'FI4',
      name: 'FI4: edited graph with keepFirmwareEdits — safety ON skips older install, keeps Rover edit, matches safety OFF',
      fn: () => {
        ensureBaseState();
        const keepOff = runInstallCase({
          safetyOn: false,
          initialMode: 'edited-keep',
          loadStateFile: stateFile,
          requestBody: { keepFirmwareEdits: true },
        });
        const keepOn = runInstallCase({
          safetyOn: true,
          initialMode: 'edited-keep',
          loadStateFile: stateFile,
          requestBody: { keepFirmwareEdits: true },
        });
        assert(keepOn.status === 200 && keepOn.body && keepOn.body.success === true && keepOn.body.skipped === 'firmware-edits',
          `edited-keep(on): expected 200 skipped=firmware-edits; got ${keepOn.status} ${JSON.stringify(keepOn.body).slice(0, 400)}`);
        assert(keepOn.hasRecord === true, 'edited-keep(on): record must exist');
        const rover = keepOn.snapshot.nodes.find((n) => n.id.includes(':rover-'));
        assert(rover && rover.props.name === 'Rover Local Edit', `edited-keep(on) must keep local edit; got ${JSON.stringify(rover && rover.props)}`);
        const diff = diffSnapshots(keepOn.snapshot, keepOff.snapshot, 'edited-keep(on vs off)');
        assert(!diff, diff);
        if (baseline && baseline['edited-keep']) {
          const bDiff = diffSnapshots(keepOn.snapshot, baseline['edited-keep'].snapshot, 'edited-keep(on vs baseline)');
          assert(!bDiff, bDiff);
        }
      },
    },
    {
      id: 'FI5',
      name: 'FI5: unlisted graph (firmware present, no list) — safety ON matches installed safety OFF and writes list',
      fn: () => {
        const instOff = ensureSeededInstalledOff();
        const unlistedOn = runInstallCase({ safetyOn: true, initialMode: 'unlisted', loadStateFile: seededStateFile });
        assertCleanInstall(unlistedOn, 'unlisted(on)');
        const diff = diffSnapshots(unlistedOn.snapshot, instOff.snapshot, 'unlisted(on vs installed off)');
        assert(!diff, diff);
        if (baseline && baseline.unlisted) {
          const bDiff = diffSnapshots(unlistedOn.snapshot, baseline.unlisted.snapshot, 'unlisted(on vs baseline)');
          assert(!bDiff, bDiff);
        }
      },
    },
    {
      id: 'FI6',
      name: 'FI6: child process timeout reports ETIMEDOUT / timed out reason clearly',
      fn: () => {
        let caught = null;
        try {
          runInstallCase({ safetyOn: true, initialMode: 'empty' }, { timeoutMs: 50 });
        } catch (err) {
          caught = err;
        }
        assert(caught, 'runInstallCase with 50ms timeout must throw');
        assert(/timed out|ETIMEDOUT/i.test(caught.message), `timeout error must name the timeout reason; got: ${caught.message}`);
      },
    },
  ];
  const only = String(process.env.FIRMWARE_INSTALL_CASE || (path.resolve(process.argv[1] || '') === suite.file ? process.argv[2] : '') || '').trim().toUpperCase();
  const wanted = only ? [only] : ids;
  const unknown = wanted.filter((id) => !allTests.some((t) => t.id === id));
  assert(unknown.length === 0, `unknown firmware install case: ${unknown.join(', ')}`);
  const tests = allTests.filter((t) => wanted.includes(t.id));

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
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  console.log(`\n${suite.name}: ${pass} passed, ${fail} failed`);
  return { pass, fail };
}

/** The run() of the suite in `file`, over the cases named by `ids`; started at once when the file is run by itself. */
function installSuite(file, ids) {
  const suite = { file, name: path.basename(file, '.test.js') };
  const run = () => runCases(suite, ids);
  if (require.main && require.main.filename === file) run().then(({ fail }) => process.exit(fail ? 1 : 0));
  return run;
}

module.exports = { installSuite, runInstallCase, assertCleanInstall };
