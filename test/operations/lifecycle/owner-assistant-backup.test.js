'use strict';
/**
 * The owner's own Tapestry Assistant in a lifecycle backup — owner-assistant #1 (Loom G5.9.a), run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.md (AC-5, AC-6)
 *   ADR:   engineering-team/decisions/owner-assistant/0002-one-authoring-key-lookup-and-guards-at-the-key-layer.md (Decision 3)
 *   Plan:  engineering-team/stories/owner-assistant/1-pin-the-owners-work-to-the-sba-and-guard-the-owners-key-slot.test-plan.md
 *
 * Stack-free, as the other lifecycle suites are: a temporary instance (test/helpers/lifecycleFakes.js) whose
 * secure-keys folder also holds a key in the owner's slot, <owner hex>.json, under the instance's master key — the
 * slot story 2 will mint into.
 *
 *   O1  a backup carries the owner's key byte for byte as identity/owner-assistant.json, named in its manifest (AC-5)
 *   O2  with no owner's key, a backup holds exactly the files a backup taken today holds, and names none (AC-6)
 *   O3  an owner's key that doesn't decrypt fails the backup before the server stops; nothing is kept (ADR Decision 3)
 *   O4  restoring a backup that carries the owner's key, onto an instance of the same owner with another master key,
 *       puts it in the owner's slot, readable with THIS instance's master key; the answer says so in pubkeys (AC-5)
 *   O5  … over an owner's key that was there: the backup's replaces it, and the safety backup holds the old one
 *   O6  a backup taken under another owner leaves this owner's slot as it was, and says why
 *   O7  restoring a backup made before this story leaves the owner's slot untouched, empty or not (AC-6)
 *   O8  no answer, warning or log line carries the owner's private key, its nsec or a master key (AC-5)
 *   O9  download sends the owner's key after identity/master-key; upload keeps a backup that carries it, and refuses
 *       one whose manifest and members disagree about it (ADR Decision 3, "The format")
 *   O10 a backup whose owner's key doesn't decrypt to what its manifest names (another master key, another pubkey)
 *       is refused before anything changes: restore damaged-backup with nothing stopped or loaded and both keys as
 *       they were, upload not-a-backup (review round 1, finding 2; the story's Deviation 1)
 *   O11 a restore over an owner's slot that doesn't decrypt goes ahead: the safety backup leaves the key out and the
 *       answer warns; a backup carrying the owner's key replaces it and the old bytes are kept beside it, never
 *       deleted; a backup carrying none, or another owner's, leaves the slot as it is (ADR 0002 Amendment 1, A2)
 *   O12 the role that records the owner's ask (ADR owner-assistant/0003 Decision 2) survives a backup and a restore
 *       under another master key, so a restored owner keeps their own Tapestry Assistant (owner-assistant #2)
 *
 * EXPECTED NOW (pre-implementation): O1, O3–O6 and O9 FAIL; O2, O7 and O8 PASS (what must not change).
 * Story 2: O12 FAILS until the key store keeps the role and the restore passes it on.
 * Review round 1: O10 passes on the implementation and fails with its checks taken out; O11 FAILS until Amendment 1's
 * A2 is built.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const F = require('../../helpers/lifecycleFakes');

const { suite, assert, show, OWNER, ADMIN } = F;
const S = suite('lifecycle: the owner\'s own Tapestry Assistant in a backup');
const test = S.test;
const NL = String.fromCharCode(10);
const BACKUP = '/api/tapestry/lifecycle/backup';
const RESTORE = '/api/tapestry/lifecycle/restore';
const DOWNLOAD = '/api/tapestry/lifecycle/download-backup';
const UPLOAD = '/api/tapestry/lifecycle/upload-backup';
const DECLS = ['backup', 'restore', 'download-backup', 'upload-backup']
  .map((n) => [path.join(F.ROOT, `src/operations/catalog/lifecycle/${n}.js`), 'ADR graph-operations-foundation/0002 Decision 1']);
const MEMBER = 'identity/owner-assistant.json';
const OTHER_OWNER = 'dd'.repeat(32);
const OLD = { tx: 12, keys: ['k-old-1', 'k-old-2'], nodesWithoutKey: 1, relationships: 2, offloaded: 0 };
const TAR = 'application/x-tar';

const backupPost = (id, caller) => ({ id, method: 'POST', url: BACKUP, caller, body: {} });
const restorePost = (id, caller, backup) => ({ id, method: 'POST', url: RESTORE, caller, body: { backup } });
const slotFile = (keysDir, owner = OWNER) => path.join(keysDir, `${owner}.json`);
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const manifestOf = (folder) => JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'));

/** Put the owner's key into a backup folder F.writeBackup made, as Decision 3 lays it out. */
function withOwnerKey(w, keysDir, ownerKeyPubkey, owner = OWNER) {
  const bytes = fs.readFileSync(slotFile(keysDir, owner));
  fs.writeFileSync(path.join(w.folder, MEMBER), bytes, { mode: 0o600 });
  const m = manifestOf(w.folder);
  m.instance.ownerAssistantPubkey = ownerKeyPubkey;
  m.files[MEMBER] = { size: bytes.length, sha256: sha256(bytes) };
  fs.writeFileSync(path.join(w.folder, 'manifest.json'), JSON.stringify(m, null, 2), { mode: 0o600 });
  return { ...w, manifest: m, ownerKeyBytes: bytes };
}
/** The members of a backup folder in Decision 9's order, with the owner's key after identity/master-key when present. */
function membersWithOwnerKey(folder) {
  const out = [];
  for (const m of F.backupMembers(folder)) {
    out.push(m);
    if (m.name === 'identity/master-key' && fs.existsSync(path.join(folder, MEMBER))) out.push({ name: MEMBER, data: fs.readFileSync(path.join(folder, MEMBER)) });
  }
  return out;
}

// ── O1–O3: backup ──────────────────────────────────────────────────────────────────────────────────────────────────

function withSlot() {
  return S.setup('with-owner-key', {
    mustExist: DECLS,
    before: async (inst) => ({ ownerKey: await F.addAccountKey(inst.keysDir, OWNER) }),
    scenario: () => ({ requests: [backupPost('owner', 'owner'), backupPost('admin', 'admin')] }),
  });
}

test('O1: a backup carries the owner\'s key byte for byte as identity/owner-assistant.json, named in its manifest with its size, sha256 and pubkey (AC-5)', async () => {
  const { inst, run, extra } = await withSlot();
  const d = S.okData(run, 'owner');
  const id = d && d.backup && d.backup.id;
  const folder = path.join(inst.backupsDir, String(id));
  assert(fs.existsSync(path.join(folder, MEMBER)), `the backup holds ${MEMBER}; it holds ${show(Object.keys(F.folderFiles(folder)).sort())}`);
  const bytes = fs.readFileSync(path.join(folder, MEMBER));
  assert(bytes.equals(fs.readFileSync(slotFile(inst.keysDir))), `${MEMBER} is the owner's slot file, byte for byte`);
  const m = manifestOf(folder);
  assert(m.instance && m.instance.ownerAssistantPubkey === extra.ownerKey.pubkey, `manifest.instance.ownerAssistantPubkey is the owner's key's pubkey; got ${show(m.instance)}`);
  assert(m.files && m.files[MEMBER] && m.files[MEMBER].size === bytes.length && m.files[MEMBER].sha256 === sha256(bytes),
    `manifest.files names ${MEMBER} with its size and sha256; got ${show(m.files && m.files[MEMBER])}`);
  assert(m.version === 1, `the format stays version 1; got ${show(m.version)}`);
  S.okData(run, 'admin'); // an admin's backup carries it too: the 2026-11-28 ruling (ADR owner-assistant/0002, Consequences)
});

test('O2: with no owner\'s key, a backup holds exactly the files a backup taken today holds (the five, and the store since tapestry-lmdb-protocol #5), and names no owner\'s key (AC-6)', async () => {
  const { inst, run } = await S.setup('no-owner-key', {
    mustExist: DECLS,
    scenario: () => ({ requests: [backupPost('owner', 'owner')] }),
  });
  const d = S.okData(run, 'owner');
  const folder = path.join(inst.backupsDir, String(d.backup.id));
  const names = Object.keys(F.folderFiles(folder)).sort();
  // TAKEN_ORDER: since story tapestry-lmdb-protocol #5 a backup taken here also holds the store.
  assert(show(names) === show([...F.TAKEN_ORDER].sort()), `exactly ${show([...F.TAKEN_ORDER].sort())}; got ${show(names)}`);
  const m = manifestOf(folder);
  assert(!m.files[MEMBER], `manifest.files names no ${MEMBER}; got ${show(Object.keys(m.files))}`);
  assert(m.instance.ownerAssistantPubkey === undefined || m.instance.ownerAssistantPubkey === null,
    `manifest.instance names no owner's key; got ${show(m.instance.ownerAssistantPubkey)}`);
});

test('O3: an owner\'s key that doesn\'t decrypt fails the backup before the server stops, naming it, and nothing is kept', async () => {
  const { inst, run } = await S.setup('broken-owner-key', {
    mustExist: DECLS,
    before: async (i) => { fs.writeFileSync(slotFile(i.keysDir), JSON.stringify({ encrypted: '00', iv: '00', authTag: '00' }), { mode: 0o640 }); },
    scenario: () => ({ requests: [backupPost('owner', 'owner')] }),
  });
  const r = F.pick(run, 'owner');
  assert(r.status === 500 && r.body && r.body.code === 'failed' && /owner/i.test(String(r.body.error)),
    `a backup over an owner's key that doesn't decrypt answers 500 failed, saying it is the owner's key; got ${r.status} ${show(r.body)}`);
  assert(!F.calls(inst.state, 'supervisor').some((e) => e.action === 'stop' && e.programs.includes('neo4j')), `the server is never stopped; got ${show(F.trace(inst.state))}`);
  assert(F.backupIds(inst.backupsDir).length === 0 && F.leftovers(inst.backupsDir).length === 0, 'nothing is kept');
});

// ── O4–O7: restore ─────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Backups from another instance of the same owner (its own assistant, master key and owner's key), and one from an
 * instance of another owner, written into this instance's backups folder.
 */
async function origins(inst, { ownerOfOther = OTHER_OWNER } = {}) {
  const from = await F.makeInstance(S.base(), { name: `${path.basename(inst.dir)}-origin`, owner: OWNER, admins: [ADMIN] });
  const fromOwnerKey = await F.addAccountKey(from.keysDir, OWNER);
  const same = withOwnerKey(F.writeBackup(inst.backupsDir, {
    identityDir: from.keysDir, assistantPubkey: from.identity.pubkey, ownerPubkey: OWNER, admins: [ADMIN], graph: OLD,
  }), from.keysDir, fromOwnerKey.pubkey);
  const foreign = await F.makeInstance(S.base(), { name: `${path.basename(inst.dir)}-foreign`, owner: ownerOfOther, admins: [] });
  const foreignOwnerKey = await F.addAccountKey(foreign.keysDir, ownerOfOther);
  const other = withOwnerKey(F.writeBackup(inst.backupsDir, {
    identityDir: foreign.keysDir, assistantPubkey: foreign.identity.pubkey, ownerPubkey: ownerOfOther, admins: [], graph: OLD,
    takenAt: new Date(Date.now() - 3600e3).toISOString(),
  }), foreign.keysDir, foreignOwnerKey.pubkey, ownerOfOther);
  const before = F.writeBackup(inst.backupsDir, {
    identityDir: from.keysDir, assistantPubkey: from.identity.pubkey, ownerPubkey: OWNER, admins: [ADMIN], graph: OLD,
    takenAt: new Date(Date.now() - 7200e3).toISOString(),
  });
  return { from, fromOwnerKey, same, foreign, foreignOwnerKey, other, before };
}

function restoreSame(name, { slotBefore }) {
  return S.setup(name, {
    mustExist: DECLS,
    before: async (inst) => {
      const o = await origins(inst);
      const mine = slotBefore ? await F.addAccountKey(inst.keysDir, OWNER) : null;
      return { ...o, mine, masterBefore: fs.readFileSync(path.join(inst.keysDir, '.master-key'), 'utf8') };
    },
    scenario: (inst, e) => ({ pauseMs: 400, requests: [restorePost('w', 'owner', e.same.id)] }),
  });
}

test('O4: restoring a backup that carries the owner\'s key puts it in the owner\'s slot, readable with this instance\'s own master key (AC-5)', async () => {
  const { inst, run, extra } = await restoreSame('restore-into-empty', { slotBefore: false });
  const d = S.okData(run, 'w');
  assert(fs.readFileSync(path.join(inst.keysDir, '.master-key'), 'utf8') === extra.masterBefore, 'this instance keeps its own master key');
  const got = await F.readKey(inst.keysDir, OWNER);
  assert(got && got.privkey === extra.fromOwnerKey.privkey,
    `the owner's slot decrypts, with THIS instance's master key, to the backup's owner's key; got ${show(got && got.pubkey)}`);
  const sba = await F.readKey(inst.keysDir);
  assert(sba && sba.privkey === extra.from.identity.privkey, 'the SBA\'s key is restored beside it, as today');
  const oa = d && d.ownerAssistant;
  assert(oa && oa.before === null && oa.after === extra.fromOwnerKey.pubkey && oa.changed === true && oa.restored === true,
    `the answer's ownerAssistant is { before: null, after: <the key's pubkey>, changed: true, restored: true }; got ${show(oa)}`);
});

test('O5: over an owner\'s key that was there, the backup\'s replaces it, and the safety backup holds the old one', async () => {
  const { inst, run, extra } = await restoreSame('restore-over-key', { slotBefore: true });
  const d = S.okData(run, 'w');
  const got = await F.readKey(inst.keysDir, OWNER);
  assert(got && got.privkey === extra.fromOwnerKey.privkey, `the owner's slot holds the backup's owner's key now; got ${show(got && got.pubkey)}`);
  const oa = d.ownerAssistant;
  assert(oa && oa.before === extra.mine.pubkey && oa.after === extra.fromOwnerKey.pubkey && oa.changed === true && oa.restored === true,
    `ownerAssistant names the key before and after; got ${show(oa)}`);
  const safety = path.join(inst.backupsDir, String(d.safetyBackup));
  assert(fs.existsSync(path.join(safety, MEMBER)), `the safety backup ${d.safetyBackup} holds ${MEMBER}`);
  const m = manifestOf(safety);
  assert(m.instance.ownerAssistantPubkey === extra.mine.pubkey, `the safety backup names the owner's key as it was; got ${show(m.instance.ownerAssistantPubkey)}`);
  const old = await F.readKey(path.join(safety, 'identity'), 'owner-assistant', fs.readFileSync(path.join(safety, 'identity', 'master-key'), 'utf8').trim());
  assert(old && old.privkey === extra.mine.privkey, 'the safety backup\'s owner\'s key decrypts, with its own master key, to the key that was there');
});

test('O6: a backup taken under another owner leaves this owner\'s slot as it was, writes no slot for the other owner, and says why', async () => {
  const { inst, run, extra } = await S.setup('restore-foreign', {
    mustExist: DECLS,
    before: async (i) => {
      const o = await origins(i);
      const mine = await F.addAccountKey(i.keysDir, OWNER);
      return { ...o, mine, slotBytes: fs.readFileSync(slotFile(i.keysDir)) };
    },
    scenario: (i, e) => ({ pauseMs: 400, requests: [restorePost('w', 'owner', e.other.id)] }),
  });
  const d = S.okData(run, 'w');
  assert(fs.readFileSync(slotFile(inst.keysDir)).equals(extra.slotBytes), 'this owner\'s slot is byte for byte as it was');
  assert(!fs.existsSync(slotFile(inst.keysDir, OTHER_OWNER)), 'no slot is written for the backup\'s owner');
  assert(d.ownerAssistant && d.ownerAssistant.restored === false && d.ownerAssistant.changed === false && d.ownerAssistant.after === extra.mine.pubkey,
    `ownerAssistant says nothing was restored, and the key stays; got ${show(d.ownerAssistant)}`);
  assert((d.warnings || []).some((w) => /owner/i.test(w) && /Tapestry Assistant|owner's key|owner’s key/i.test(w)),
    `a warning says the backup's owner's Tapestry Assistant wasn't restored because the owners differ; got ${show(d.warnings)}`);
});

test('O7: restoring a backup made before this story leaves the owner\'s slot untouched — empty stays empty, a key stays (AC-6)', async () => {
  for (const [name, slotBefore] of [['restore-old-empty', false], ['restore-old-key', true]]) {
    const { inst, run, extra } = await S.setup(name, {
      mustExist: DECLS,
      before: async (i) => {
        const o = await origins(i);
        const mine = slotBefore ? await F.addAccountKey(i.keysDir, OWNER) : null;
        return { ...o, mine, slotBytes: slotBefore ? fs.readFileSync(slotFile(i.keysDir)) : null };
      },
      scenario: (i, e) => ({ pauseMs: 400, requests: [restorePost('w', 'owner', e.before.id)] }),
    });
    S.okData(run, 'w');
    if (slotBefore) assert(fs.readFileSync(slotFile(inst.keysDir)).equals(extra.slotBytes), `${name}: the owner's key stays byte for byte`);
    else assert(!fs.existsSync(slotFile(inst.keysDir)), `${name}: the owner's slot stays empty`);
  }
});

test('O8: no answer, warning or log line carries the owner\'s private key, its nsec, or a master key (AC-5)', async () => {
  const runs = [await withSlot(), await restoreSame('restore-into-empty', { slotBefore: false }), await restoreSame('restore-over-key', { slotBefore: true })];
  for (const { inst, run, extra } of runs) {
    const said = [show(run.data), String(run.child.stdout || ''), String(run.child.stderr || '')].join(NL);
    const secrets = [['this instance\'s master key', inst.identity.masterKey]];
    for (const k of [extra.ownerKey, extra.fromOwnerKey, extra.mine].filter(Boolean)) {
      secrets.push(['an owner\'s private key', k.privkey]);
      const { nip19 } = require(require.resolve('nostr-tools', { paths: [F.ROOT] }));
      secrets.push(['an owner\'s nsec', nip19.nsecEncode(Buffer.from(k.privkey, 'hex'))]);
    }
    if (extra.from) secrets.push(['the backup\'s master key', extra.from.identity.masterKey]);
    for (const [what, secret] of secrets) assert(!said.includes(secret), `${path.basename(inst.dir)}: ${what} appears in an answer or in the log`);
  }
});

// ── O9: download and upload ────────────────────────────────────────────────────────────────────────────────────────

test('O9: download sends the owner\'s key after identity/master-key; upload keeps a backup that carries it, and refuses one whose manifest and members disagree', async () => {
  const { inst, run, extra } = await S.setup('carry', {
    mustExist: DECLS,
    before: async (i) => {
      const origin = await F.makeInstance(S.base(), { name: 'carry-origin', owner: OWNER, admins: [] });
      const ownerKey = await F.addAccountKey(origin.keysDir, OWNER);
      const made = path.join(origin.dir, 'made');
      let hour = 0;
      const make = () => withOwnerKey(F.writeBackup(made, {
        identityDir: origin.keysDir, assistantPubkey: origin.identity.pubkey, ownerPubkey: OWNER, admins: [],
        takenAt: new Date(Date.UTC(2026, 10, 2, hour++)).toISOString(),
      }), origin.keysDir, ownerKey.pubkey);
      const good = make();
      const unnamed = make();
      const missing = make();
      const held = withOwnerKey(F.writeBackup(i.backupsDir, { identityDir: origin.keysDir, assistantPubkey: origin.identity.pubkey, ownerPubkey: OWNER, admins: [] }), origin.keysDir, ownerKey.pubkey);
      // A manifest that doesn't name the owner's key, beside a member that is the owner's key.
      const um = manifestOf(unnamed.folder);
      delete um.files[MEMBER];
      delete um.instance.ownerAssistantPubkey;
      fs.writeFileSync(path.join(unnamed.folder, 'manifest.json'), JSON.stringify(um, null, 2));
      return {
        good, held,
        tars: {
          good: F.tarWrite(membersWithOwnerKey(good.folder)),
          unnamed: F.tarWrite(membersWithOwnerKey(unnamed.folder)),
          missing: F.tarWrite(F.backupMembers(missing.folder)),
        },
      };
    },
    scenario: (i, e) => ({
      requests: [
        { id: 'down', method: 'GET', url: `${DOWNLOAD}?backup=${e.held.id}`, caller: 'owner' },
        ...Object.entries(e.tars).map(([k, buf]) => ({ id: `up-${k}`, method: 'POST', url: UPLOAD, caller: 'owner', contentType: TAR, rawBase64: Buffer.from(buf).toString('base64') })),
      ],
    }),
  });
  const down = F.pick(run, 'down');
  assert(down.status === 200, `the download answers 200; got ${down.status} ${show(down.body).slice(0, 300)}`);
  const t = F.tarRead(Buffer.from(down.bodyBase64 || '', 'base64'));
  const want = ['manifest.json', 'admins.json', 'identity/tapestry-assistant.json', 'identity/master-key', MEMBER, 'neo4j.dump'];
  assert(show(t.members.map((m) => m.name)) === show(want), `the download's members, in order, are ${show(want)}; got ${show(t.members.map((m) => m.name))}`);
  const sent = t.members.find((m) => m.name === MEMBER);
  assert(sent && Buffer.from(sent.data).equals(extra.held.ownerKeyBytes), `${MEMBER} is sent byte for byte`);

  const good = F.pick(run, 'up-good');
  assert(good.status === 200 && good.body && good.body.success === true, `an upload that carries the owner's key, named in its manifest, is kept; got ${good.status} ${show(good.body).slice(0, 400)}`);
  const kept = path.join(inst.backupsDir, extra.good.id, MEMBER);
  assert(fs.existsSync(kept) && fs.readFileSync(kept).equals(extra.good.ownerKeyBytes), `the uploaded backup keeps ${MEMBER} byte for byte`);
  for (const k of ['unnamed', 'missing']) {
    const r = F.pick(run, `up-${k}`);
    assert(r.status !== 200 && r.body && r.body.success === false && r.body.code === 'not-a-backup',
      `up-${k}: an upload whose manifest and members disagree about the owner's key is refused not-a-backup; got ${r.status} ${show(r.body).slice(0, 300)}`);
  }
});

// ── O10: a bad owner's key is refused before anything changes ──────────────────────────────────────────────────────

const GARBAGE = JSON.stringify({ encrypted: '00', iv: '00', authTag: '00' });

test('O10: a backup whose owner\'s key doesn\'t decrypt to what its manifest names is refused before anything changes — restore damaged-backup, upload not-a-backup', async () => {
  const { inst, run, extra } = await S.setup('bad-owner-key', {
    mustExist: DECLS,
    before: async (i) => {
      const from = await F.makeInstance(S.base(), { name: 'bad-owner-key-origin', owner: OWNER, admins: [ADMIN] });
      const fromOwnerKey = await F.addAccountKey(from.keysDir, OWNER);
      // An owner's key from an instance with another master key: it doesn't decrypt with the backup's.
      const elsewhere = await F.makeInstance(S.base(), { name: 'bad-owner-key-elsewhere', owner: OWNER, admins: [] });
      const elsewhereKey = await F.addAccountKey(elsewhere.keysDir, OWNER);
      const mk = (dir, o = {}) => F.writeBackup(dir, { identityDir: from.keysDir, assistantPubkey: from.identity.pubkey, ownerPubkey: OWNER, admins: [ADMIN], graph: OLD, ...o });
      const wrongMaster = withOwnerKey(mk(i.backupsDir), elsewhere.keysDir, elsewhereKey.pubkey);
      const wrongPubkey = withOwnerKey(mk(i.backupsDir, { takenAt: new Date(Date.now() - 3600e3).toISOString() }), from.keysDir, 'ee'.repeat(32));
      const uploadable = withOwnerKey(mk(path.join(from.dir, 'made')), elsewhere.keysDir, elsewhereKey.pubkey);
      const mine = await F.addAccountKey(i.keysDir, OWNER);
      return { wrongMaster, wrongPubkey, tar: F.tarWrite(membersWithOwnerKey(uploadable.folder)), mine, fromOwnerKey, slotBytes: fs.readFileSync(slotFile(i.keysDir)) };
    },
    scenario: (i, e) => ({
      pauseMs: 400,
      requests: [
        restorePost('wrong-master', 'owner', e.wrongMaster.id),
        restorePost('wrong-pubkey', 'owner', e.wrongPubkey.id),
        { id: 'upload', method: 'POST', url: UPLOAD, caller: 'owner', contentType: TAR, rawBase64: Buffer.from(e.tar).toString('base64') },
      ],
    }),
  });
  for (const id of ['wrong-master', 'wrong-pubkey']) {
    const r = F.pick(run, id);
    assert(r.status === 422 && r.body && r.body.code === 'damaged-backup' && /owner/i.test(String(r.body.error)),
      `${id}: the restore is refused 422 damaged-backup, naming the owner's key; got ${r.status} ${show(r.body).slice(0, 300)}`);
  }
  const t = F.trace(inst.state);
  assert(!t.includes('stop neo4j') && !t.includes('load') && !t.includes('dump'), `nothing is stopped, dumped or loaded; got ${show(t)}`);
  const sba = await F.readKey(inst.keysDir);
  assert(sba && sba.privkey === inst.identity.privkey, 'the SBA\'s key is as it was');
  assert(fs.readFileSync(slotFile(inst.keysDir)).equals(extra.slotBytes), 'the owner\'s slot is byte for byte as it was');
  const up = F.pick(run, 'upload');
  assert(up.status !== 200 && up.body && up.body.code === 'not-a-backup' && /owner/i.test(String(up.body.error)),
    `an upload whose owner's key doesn't decrypt is refused not-a-backup, naming the owner's key; got ${up.status} ${show(up.body).slice(0, 300)}`);
});

// ── O11: a restore can repair an owner's key that doesn't decrypt (Amendment 1, A2) ────────────────────────────────

function restoreOverUnreadable(name, which) {
  return S.setup(name, {
    mustExist: DECLS,
    before: async (i) => {
      const o = await origins(i);
      fs.writeFileSync(slotFile(i.keysDir), GARBAGE, { mode: 0o640 });
      return { ...o, slotBytes: fs.readFileSync(slotFile(i.keysDir)) };
    },
    scenario: (i, e) => ({ pauseMs: 400, requests: [restorePost('w', 'owner', e[which].id)] }),
  });
}
const unreadableFiles = (keysDir) => fs.readdirSync(keysDir).filter((n) => n.startsWith(`${OWNER}.json.unreadable-`));
const warnsUnreadable = (d) => (d.warnings || []).some((w) => /owner/i.test(w) && /decrypt/i.test(w));

test('O11: a restore over an owner\'s slot that doesn\'t decrypt goes ahead — the backup\'s owner\'s key replaces it, the old bytes are kept beside it, and the safety backup leaves it out (Amendment 1, A2)', async () => {
  const { inst, run, extra } = await restoreOverUnreadable('restore-over-unreadable', 'same');
  const d = S.okData(run, 'w');
  const got = await F.readKey(inst.keysDir, OWNER);
  assert(got && got.privkey === extra.fromOwnerKey.privkey, `the owner's slot now holds the backup's owner's key; got ${show(got && got.pubkey)}`);
  const kept = unreadableFiles(inst.keysDir);
  assert(show(kept) === show([`${OWNER}.json.unreadable-${d.safetyBackup}`]),
    `the unreadable bytes are kept as <owner>.json.unreadable-<safety backup id>; secure-keys holds ${show(kept)}`);
  assert(fs.readFileSync(path.join(inst.keysDir, kept[0])).equals(extra.slotBytes), 'they are the old slot\'s bytes, byte for byte');
  const safety = path.join(inst.backupsDir, String(d.safetyBackup));
  assert(!fs.existsSync(path.join(safety, MEMBER)), `the safety backup leaves the unreadable owner's key out; it holds ${show(Object.keys(F.folderFiles(safety)).sort())}`);
  assert(manifestOf(safety).instance.ownerAssistantPubkey === null, `the safety backup names no owner's key; got ${show(manifestOf(safety).instance.ownerAssistantPubkey)}`);
  const oa = d.ownerAssistant;
  assert(oa && oa.before === null && oa.after === extra.fromOwnerKey.pubkey && oa.changed === true && oa.restored === true,
    `ownerAssistant is { before: null, after: <the backup's key>, changed: true, restored: true }; got ${show(oa)}`);
  assert(warnsUnreadable(d), `a warning says this instance's owner's key didn't decrypt, so the safety backup doesn't hold it; got ${show(d.warnings)}`);
});

test('O11b: a restore over an owner\'s slot that doesn\'t decrypt, from a backup carrying no owner\'s key or another owner\'s, leaves the slot as it is', async () => {
  for (const [name, which] of [['unreadable-old-backup', 'before'], ['unreadable-foreign-backup', 'other']]) {
    const { inst, run, extra } = await restoreOverUnreadable(name, which);
    const d = S.okData(run, 'w');
    assert(fs.readFileSync(slotFile(inst.keysDir)).equals(extra.slotBytes), `${name}: the owner's slot is byte for byte as it was`);
    assert(unreadableFiles(inst.keysDir).length === 0, `${name}: nothing is renamed; got ${show(unreadableFiles(inst.keysDir))}`);
    assert(d.ownerAssistant && d.ownerAssistant.restored === false && d.ownerAssistant.before === null, `${name}: nothing restored, and before is null; got ${show(d.ownerAssistant)}`);
    assert(warnsUnreadable(d), `${name}: the answer warns the owner's key didn't decrypt; got ${show(d.warnings)}`);
  }
});

// ── O12: the owner's ask survives a backup and a restore (owner-assistant #2, ADR 0003 Decision 2) ─────────────────

/** Store `privkey` in `dir`'s owner's slot with the role, under that folder's own master key. */
async function storeWithRole(dir, privkey) {
  const { SecureKeyStorage } = require(path.join(F.ROOT, 'src/utils/secureKeyStorage'));
  const masterKey = fs.readFileSync(path.join(dir, '.master-key'), 'utf8').trim();
  const log = console.log;
  console.log = () => {};
  try { await new SecureKeyStorage({ storagePath: dir, masterKey, storageType: 'encrypted-file' }).storeRelayKeys(OWNER, { privkey, role: 'owner-assistant' }); } finally { console.log = log; }
}
async function storedRole(dir, account) {
  const { SecureKeyStorage } = require(path.join(F.ROOT, 'src/utils/secureKeyStorage'));
  const masterKey = fs.readFileSync(path.join(dir, '.master-key'), 'utf8').trim();
  const st = new SecureKeyStorage({ storagePath: dir, masterKey, storageType: 'encrypted-file' });
  const log = console.log; const err = console.error;
  console.log = () => {}; console.error = () => {};
  try { const k = await st.getRelayKeys(account); return k ? (k.role === undefined ? null : k.role) : undefined; } finally { console.log = log; console.error = err; }
}

test('O12: the role that records the owner\'s ask survives a backup and a restore under another master key, so a restored owner keeps their own Tapestry Assistant', async () => {
  const { inst, run, extra } = await S.setup('role-round-trip', {
    mustExist: DECLS,
    before: async (i) => {
      const from = await F.makeInstance(S.base(), { name: 'role-round-trip-origin', owner: OWNER, admins: [ADMIN] });
      const k = await F.addAccountKey(from.keysDir, OWNER); // made, then re-stored with the role, as an ask leaves it
      await storeWithRole(from.keysDir, k.privkey);
      const w = withOwnerKey(F.writeBackup(i.backupsDir, {
        identityDir: from.keysDir, assistantPubkey: from.identity.pubkey, ownerPubkey: OWNER, admins: [ADMIN], graph: OLD,
      }), from.keysDir, k.pubkey);
      return { w, k, originRole: await storedRole(from.keysDir, OWNER) };
    },
    scenario: (i, e) => ({ pauseMs: 400, requests: [restorePost('w', 'owner', e.w.id)] }),
  });
  assert(extra.originRole === 'owner-assistant', `the origin's slot holds the role before the backup (the key store keeps it); got ${show(extra.originRole)}`);
  S.okData(run, 'w');
  const got = await F.readKey(inst.keysDir, OWNER);
  assert(got && got.privkey === extra.k.privkey, 'the restored slot holds the backup\'s owner\'s key');
  const role = await storedRole(inst.keysDir, OWNER);
  assert(role === 'owner-assistant', `the restored slot keeps the role, under THIS instance's master key; got ${show(role)}`);
});

module.exports = { run: () => S.run() };
if (require.main === module) S.run().then(({ fail }) => process.exit(fail ? 1 : 0));
