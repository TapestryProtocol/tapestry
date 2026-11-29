'use strict';
/**
 * owner-assistant #3 (Loom G5.9.c): the surfaces that follow the owner's scores to their own Tapestry Assistant — the
 * activate step and its page, the Map builder, the Scores route, the NIP-85 info, the hub's Trusted Content per
 * category, My Assistants and the Treasure Map editor, Open Ranking's search, House Search Defaults, and the words.
 *
 * Story: engineering-team/stories/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.md
 * ADR:   engineering-team/decisions/owner-assistant/0006-the-score-run-asks-the-control-panel-which-keys-sign-and-the-sba-hands-over-through-its-own-switch.md
 * Plan:  engineering-team/stories/owner-assistant/3-move-the-owners-scores-and-treasure-map-to-their-own-tapestry-assistant.test-plan.md
 *
 * Stack-free. Server modules run over deps (or over stand-ins in require.cache where a module binds its lookups at load);
 * the plain-ESM UI modules are imported; JSX is read in source, comments blanked, as the owner-assistant suites do.
 *
 *   T1..T4   the activate step: their own key for an owner who has asked, `moving` for a Map that still names the SBA,
 *            and `ownScoresLanded` read only then (AC-3)
 *   B1..B2   the Map builder names ownerScoresProviderFor's key in every 30382 row, and keeps every other tag (AC-3)
 *   R1..R2   the Scores route counts their own key's scores; the NIP-85 info reads their own key (AC-7)
 *   Q1..Q2   Trusted Content: scores against their own key, lists and concepts against the SBA (AC-7)
 *   Y1..Y3   My Assistants marks both of the owner's keys as this instance's (AC-7)
 *   E1..E4   the Treasure Map editor and its tags panel mark either key; the Trusted Lists card keeps the SBA (AC-7)
 *   S1..S2   Open Ranking's search sorts on the column ownerScoresColumnsPubkey names (AC-6)
 *   U1..U8   the UI: the Scores page, the activate words, step line, page and flow, House Search Defaults' notice, the
 *            ask panel's words, no hardcoded key (AC-3, AC-6, AC-8)
 *
 * EXPECTED NOW (pre-implementation): every test FAILS except T3, B2, Q2 and E4, which pin what must not change.
 *
 * Round 1 (review round 1): the review found three gaps the tests above read narrowly.
 *   U4     re-aimed: SetupActivate renders what activateView says: the move, a done view, or the placeholder.
 *   U9..U12  the activate page: activateView (blocking 1) and pressMove (non-blocking 1, M12) as behaviour, ActivateMove
 *          keeping the button away once signed.
 *   E5, E6 the editor's category cards mark either of the owner's keys (blocking 2).
 *   U13    House Search Defaults' notice condition as behaviour (non-blocking 1, M16).
 *   U5, U6 re-aimed: the press's steps and the notice's words moved into the pure modules U11–U13 run.
 * Round 2 (review round 2): the page itself remembers the press, so its own refresh never unmounts the done line.
 *   U9     gains the signed cases. U10 re-aimed: ActivateMove reports a press to its page (onSigned) and has no done
 *          view of its own.
 *   U14..U16  the activate page rendered in Node (test/helpers/jsxRender.js) and pressed, with /setup refreshing to
 *          unanswered and to failed; on load, done and not-yet. They kill round 2's mutant R2-6.
 *   E6     re-aimed and E7: the category details mark either key, through localKeySet.
 *   N1     at the owner's request (round 2): My Assistant's Treasure Map says the instance's-own-Map note only when its
 *          assistant is the SBA, read from the session (so a check that threw doesn't hide it, as assistant-self-map
 *          ADR 0002 A1 item 5 and its D9 keep): before the ask, after it, on the SBA tab, and with a failed check.
 * Round 3 (review round 3): the press's own publish announces the Map, and so refreshes /setup, while the outside
 *   relays are still answering. The stand-ins here now hold state, as the real contexts do.
 *   U9     gains the in-flight and signed-out cases.
 *   U17    mid-press, with /setup refreshed to unanswered, failed and done before the publish resolves: the move view
 *          with "Signing…", never the placeholder; then the done line.
 *   U18    signing out after a press: no done line for nobody.
 *   N1     gains the unreadable-slot case (their key slot can't be read: the page still acts on the SBA).
 *   The pure module is ui/src/pages/setup/moveScores.js: a name like activateMove.js collides with ActivateMove.jsx
 *          on a case-insensitive filesystem, where './ActivateMove' resolves to the .js first.
 * They FAIL until round 1 is built.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const rel = (p) => path.relative(ROOT, p);
const A = (p) => path.join(ROOT, 'src/api', p);
const UI = (p) => path.join(ROOT, 'ui/src', p);
const AK = path.join(ROOT, 'src/utils/assistantKeys.js');
const CONFIG = path.join(ROOT, 'src/utils/config.js');
const OWNER_SCORES = A('owner-scores/index.js');
const STATUS = A('setup/status.js');
const BUILDER = A('export/nip85/commands/create-unsigned-kind10040.js');
const CURRENT_MAP = A('export/nip85/currentMap.js');
const SCORES = A('assistant/scores.js');
const INFO = A('export/nip85/queries/info.js');
const TRUSTED = A('assistant/trustedContent.js');
const MY_ASSISTANTS = A('assistant/myAssistants.js');
const SEARCH = A('open-ranking/search.js');

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const read = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '');

const OWNER = '1a'.repeat(32);
const SBA = 'b5'.repeat(32);
const OWN = 'c7'.repeat(32);
const CUST = '6f'.repeat(32);
const THIRD = '9c'.repeat(32);
const RELAY = 'wss://relay.tapestry.example.com';
const who = (pk) => (pk === SBA ? 'the SBA' : pk === OWN ? "the owner's own key" : show(pk));

async function quiet(fn) {
  const saved = { log: console.log, error: console.error, warn: console.warn };
  console.log = () => {}; console.error = () => {}; console.warn = () => {};
  try { return await fn(); } finally { Object.assign(console, saved); }
}
function response() {
  const r = { statusCode: 200, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
}
function fresh(abs) { delete require.cache[require.resolve(abs)]; return require(abs); }
/** Run `fn` with these modules stood in for in require.cache, and `reload` loaded fresh over them; restore after. */
async function withStubs(stubs, reload, fn) {
  const saved = new Map([...Object.keys(stubs), ...reload].map((f) => [f, require.cache[f]]));
  for (const [f, exports] of Object.entries(stubs)) require.cache[f] = { id: f, filename: f, loaded: true, exports, children: [], paths: [] };
  for (const f of reload) delete require.cache[f];
  try { return await fn(); } finally { for (const [f, m] of saved) { if (m) require.cache[f] = m; else delete require.cache[f]; } }
}
async function esm(abs, what) {
  assert(fs.existsSync(abs), `${rel(abs)} does not exist. ${what}`);
  try { return await import(`${pathToFileURL(abs).href}?t=${Date.now()}`); } catch (err) { throw new Error(`${rel(abs)} must load in Node as ESM: ${err.message}`); }
}
/** Source with comments blanked, so a word in a comment never passes a check. */
function code(s) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const d = s[i + 1];
    if (c === '/' && d === '*') { const e = s.indexOf('*/', i + 2); const stop = e === -1 ? s.length : e + 2; for (let k = i; k < stop; k++) out += s[k] === '\n' ? '\n' : ' '; i = stop; }
    else if (c === '/' && d === '/' && s[i - 1] !== ':') { while (i < s.length && s[i] !== '\n') { out += ' '; i++; } }
    else { out += c; i++; }
  }
  return out;
}

const mapOf = (tags) => ({ id: 'ab'.repeat(32), kind: 10040, pubkey: OWNER, created_at: 1_789_000_000, tags, content: '' });

// ── T: the activate step ──────────────────────────────────────────────────────────────────────────────────────────

function steps(map, { work = SBA, own = OWN } = {}) {
  const { evaluateSteps } = fresh(STATUS);
  return evaluateSteps({ viewer: OWNER, assistantPubkey: work, ownAssistantPubkey: own, follow: { finished: true, event: null }, map: { finished: true, event: map, source: 'local' } }).activate;
}

test('T1: an owner who has asked, whose Map still names the SBA for rank and followers: pending and moving, not "another provider" (AC-3)', () => {
  const a = steps(mapOf([['30382:rank', SBA, RELAY], ['30382:followers', SBA, RELAY]]));
  assert(a.done === false && a.pending === true && a.otherProvider === false && a.moving === true, `got ${show(a)}`);
});

test('T2: an owner who has asked, whose Map names their own key: done, and not moving', () => {
  const a = steps(mapOf([['30382:rank', OWN, RELAY], ['30382:followers', OWN, RELAY]]));
  assert(a.done === true && a.pending === false && a.moving !== true, `got ${show(a)}`);
});

test('T3: before the ask (their own key is the work key) the step reads as today: the SBA is done, a third party is another provider (AC-1)', () => {
  const sba = steps(mapOf([['30382:rank', SBA, RELAY], ['30382:followers', SBA, RELAY]]), { own: SBA });
  const third = steps(mapOf([['30382:rank', THIRD, RELAY], ['30382:followers', THIRD, RELAY]]), { own: SBA });
  assert(sba.done === true && sba.moving !== true, `a Map naming the SBA is done before the ask; got ${show(sba)}`);
  assert(third.done === false && third.otherProvider === true && third.moving !== true, `a third party is another provider; got ${show(third)}`);
});

test('T4: the handler reads whether their own key has landed scores only while moving, and returns it on the step', async () => {
  const { handleSetupStatus } = fresh(STATUS);
  const run = async (mapTags, landed) => {
    const scans = [];
    const res = response();
    await quiet(() => handleSetupStatus({ session: { authenticated: true, pubkey: OWNER } }, res, {
      getAssistantPubkeyFor: async () => SBA,
      getOwnAssistantPubkeyFor: async () => OWN,
      scanLocal: async (f) => {
        scans.push(f);
        if ((f.kinds || []).includes(10040)) return [mapOf(mapTags)];
        if ((f.kinds || []).includes(30382)) return landed && (f.authors || []).includes(OWN) ? [{ kind: 30382, pubkey: OWN, created_at: 1, tags: [], content: '', id: 'ee'.repeat(32) }] : [];
        return [];
      },
      readRelay: async () => ({ status: 'ok', events: [] }),
      readConfiguredRelays: () => [],
      mapDefaultRelays: () => [],
      getConfigFromFile: (k, f) => f,
    }));
    const a = res.body && res.body.steps && res.body.steps.activate;
    return { a, scored: scans.filter((f) => (f.kinds || []).includes(30382)) };
  };
  const moving = await run([['30382:rank', SBA, RELAY], ['30382:followers', SBA, RELAY]], true);
  const notYet = await run([['30382:rank', SBA, RELAY], ['30382:followers', SBA, RELAY]], false);
  const done = await run([['30382:rank', OWN, RELAY], ['30382:followers', OWN, RELAY]], true);
  assert(moving.a && moving.a.moving === true && moving.a.ownScoresLanded === true, `moving, landed: got ${show(moving.a)}`);
  assert(moving.scored.length === 1 && show(moving.scored[0].authors) === show([OWN]), `one scan for their own key's 30382s; got ${show(moving.scored)}`);
  assert(notYet.a && notYet.a.ownScoresLanded === false, `moving, not landed: got ${show(notYet.a)}`);
  assert(done.a && done.a.done === true && done.scored.length === 0, `no score scan once done; got ${show(done.a)} ${show(done.scored)}`);
});

// ── B: the Map builder ────────────────────────────────────────────────────────────────────────────────────────────

async function build(providerPk) {
  const current = mapOf([['30382:rank', SBA, RELAY], ['30382:followers', SBA, RELAY], ['30392', SBA, RELAY], ['39998:dlist-header', SBA, RELAY], ['client', 'someone-else']]);
  const asked = [];
  return withStubs({
    [OWNER_SCORES]: { ownerScoresProviderFor: async (pk) => { asked.push(pk); return providerPk; } },
    [CURRENT_MAP]: { fetchCurrentMap: async () => ({ event: current, where: 'local' }), defaultRelays: () => [] },
    [AK]: { ...require(AK), getAssistantKeys: async () => ({ pubkey: SBA, privkey: '11'.repeat(32) }) },
    [CONFIG]: { ...require(CONFIG), getConfigFromFile: (k, f) => ({ BRAINSTORM_RELAY_URL: RELAY, BRAINSTORM_OWNER_PUBKEY: OWNER }[k] ?? f) },
  }, [BUILDER], async () => {
    const { handleCreateUnsignedKind10040 } = require(BUILDER);
    const res = response();
    await quiet(() => handleCreateUnsignedKind10040({ session: { authenticated: true, pubkey: OWNER }, body: {}, query: {} }, res));
    return { res, asked, data: res.body && res.body.data };
  });
}

test('B1: the builder names ownerScoresProviderFor\'s key in every 30382 row, and answers it as relayPubkey (AC-3)', async () => {
  const { asked, data, res } = await build(OWN);
  assert(asked.includes(OWNER), `the builder asks ownerScoresProviderFor about the session's pubkey; asked ${show(asked)} (answer ${res.statusCode} ${show(res.body).slice(0, 200)})`);
  const rows = ((data && data.unsignedEvent && data.unsignedEvent.tags) || []).filter((t) => String(t[0]).startsWith('30382:'));
  assert(rows.length === 11 && rows.every((t) => t[1] === OWN), `eleven rows naming their own key; got ${show(rows.map((t) => [t[0], who(t[1])]))}`);
  assert(data.relayPubkey === OWN, `relayPubkey is their own key; got ${who(data.relayPubkey)}`);
});

test('B2: every tag the builder doesn\'t own survives, and with the SBA as provider the rows name the SBA', async () => {
  const { data } = await build(SBA);
  const tags = (data && data.unsignedEvent && data.unsignedEvent.tags) || [];
  const kept = ['30392', '39998:dlist-header', 'client'].filter((k) => tags.some((t) => t[0] === k));
  assert(kept.length === 3, `the Trusted Lists entry, the curation entry and a foreign tag are kept; got ${show(kept)}`);
  assert(tags.filter((t) => String(t[0]).startsWith('30382:')).every((t) => t[1] === SBA) && data.relayPubkey === SBA, `rows naming the SBA; got ${show(data && data.relayPubkey)}`);
});

// ── R: the Scores route and the NIP-85 info ───────────────────────────────────────────────────────────────────────

test('R1: the Scores route counts their own key\'s scores for the owner, and keeps the owner\'s pipeline (AC-7)', async () => {
  const { resolveViewer } = fresh(SCORES);
  const got = await resolveViewer({ viewer: OWNER }, {
    getAssistantPubkeyFor: async () => SBA,
    getOwnAssistantPubkeyFor: async (pk) => (pk === OWNER ? OWN : CUST),
    getConfigFromFile: (k, f) => (k === 'BRAINSTORM_OWNER_PUBKEY' ? OWNER : f),
    getCustomer: async () => null,
  });
  assert(got && got.assistantPubkey === OWN && got.pipeline === 'owner', `want their own key and the owner's pipeline; got ${show(got && { assistant: who(got.assistantPubkey), pipeline: got.pipeline })}`);
});

test('R2: the NIP-85 info reads their own key\'s pubkey, not the work key\'s keys', () => {
  const s = code(read(INFO));
  const fn = s.slice(s.indexOf('async function handleGetKind30382Info'));
  assert(/getOwnAssistantPubkeyFor/.test(fn) && !/getAssistantKeys\s*\(/.test(fn), `${rel(INFO)} handleGetKind30382Info uses getOwnAssistantPubkeyFor`);
});

// ── Q: Trusted Content per category ───────────────────────────────────────────────────────────────────────────────

test('Q1: Trusted Content compares the Map\'s scores with their own key, and lists and concepts with the SBA (AC-7)', () => {
  const { evaluateTrustedContent, TRUSTED_CONTENT_ACTIONS } = fresh(TRUSTED);
  const lookup = { finished: true, event: mapOf([]), source: 'local' };
  const out = evaluateTrustedContent({ lookup, assistantPubkey: SBA, scoresPubkey: OWN, assignments: { scores: [OWN], lists: [SBA], concepts: [SBA] } });
  const by = Object.fromEntries(Object.entries(TRUSTED_CONTENT_ACTIONS).map(([k, c]) => [c, out[k]]));
  assert(by.scores && by.scores.done === true && by.scores.shared === null, `scores given to their own key are theirs: got ${show(by.scores)}`);
  assert(by.lists.shared === null && by.concepts.shared === null, `lists and concepts with the SBA are theirs: got ${show([by.lists, by.concepts])}`);
});

test('Q2: without scoresPubkey every category compares with assistantPubkey, as today', () => {
  const { evaluateTrustedContent, TRUSTED_CONTENT_ACTIONS } = fresh(TRUSTED);
  const out = evaluateTrustedContent({ lookup: { finished: true, event: mapOf([]), source: 'local' }, assistantPubkey: SBA, assignments: { scores: [OWN], lists: [SBA], concepts: [SBA] } });
  const scores = out[Object.keys(TRUSTED_CONTENT_ACTIONS).find((k) => TRUSTED_CONTENT_ACTIONS[k] === 'scores')];
  assert(scores && scores.shared === 'entirely', `with no scoresPubkey, scores given to another key are shared entirely; got ${show(scores)}`);
});

// ── Y: My Assistants ──────────────────────────────────────────────────────────────────────────────────────────────

test('Y1: myAssistantRows marks every key in localKeys as local, each added untagged if never tagged', () => {
  const { myAssistantRows } = fresh(MY_ASSISTANTS);
  const rows = myAssistantRows({ viewer: OWNER, local: SBA, localKeys: [SBA, OWN], taggings: [], deletions: [] });
  const local = rows.filter((r) => r.local).map((r) => r.pubkey).sort();
  assert(show(local) === show([SBA, OWN].sort()), `both of the owner's keys are this instance's; got ${show(local.map(who))}`);
});

async function myAssistants(own) {
  const { handleMyAssistants } = fresh(MY_ASSISTANTS);
  const res = response();
  await quiet(() => handleMyAssistants({ session: { authenticated: true, pubkey: OWNER } }, res, {
    getAssistantPubkeyFor: async () => SBA,
    getOwnAssistantPubkeyFor: async () => own,
    scan: async () => [],
    zTag: () => 'z',
  }));
  return res.body || {};
}

test('Y2: once the owner has asked, the answer keeps local the SBA and adds localKeys with both keys (AC-7)', async () => {
  const b = await myAssistants(OWN);
  assert(b.local === SBA, `local stays the work key; got ${who(b.local)}`);
  assert(Array.isArray(b.localKeys) && show([...b.localKeys].sort()) === show([SBA, OWN].sort()), `localKeys: got ${show(b.localKeys)}`);
  const local = (b.rows || []).filter((r) => r.local).map((r) => r.pubkey).sort();
  assert(show(local) === show([SBA, OWN].sort()), `both rows local; got ${show(local.map(who))}`);
});

test('Y3: before the ask, localKeys is the one key, as today', async () => {
  const b = await myAssistants(SBA);
  assert(show(b.localKeys) === show([SBA]) && (b.rows || []).filter((r) => r.local).length === 1, `got ${show(b.localKeys)} ${show(b.rows)}`);
});

// ── E: the Treasure Map editor and its tags panel ─────────────────────────────────────────────────────────────────

const A_RELAYS = { aTrustedAssertionRelays: ['wss://ta1'], aTrustedListRelays: ['wss://tl'], aDListRelays: ['wss://dl'] };

test('E1: makeRelayFor gives the category\'s relay to either of the owner\'s keys in localPubkeys, and still takes localPubkey', async () => {
  const mod = await esm(UI('pages/treasure-map/editTreasureMap.js'), 'the editor\'s pure module');
  const both = mod.makeRelayFor({ localPubkeys: [SBA, OWN], aRelays: A_RELAYS });
  const one = mod.makeRelayFor({ localPubkey: SBA, aRelays: A_RELAYS });
  const got = [both(SBA, 'scores'), both(OWN, 'scores'), both(THIRD, 'scores'), one(SBA, 'lists'), one(OWN, 'lists')];
  assert(show(got) === show(['wss://ta1', 'wss://ta1', '', 'wss://tl', '']), `got ${show(got)}`);
});

test('E2: the editor page builds its local keys from user.assistantPubkey and user.ownAssistantPubkey', () => {
  const s = code(read(UI('pages/treasure-map/Index.jsx')));
  assert(/localPubkeys/.test(s) && /\bownAssistantPubkey\b/.test(s) && /\bassistantPubkey\b/.test(s), 'Index.jsx passes localPubkeys with both keys to makeRelayFor');
});

test('E3: the tags panel says "Your assistant" for either of the owner\'s keys', () => {
  const s = code(read(UI('pages/grapevine/TreasureMapTagsPanel.jsx')));
  assert(/\bownAssistantPubkey\b/.test(s), 'TreasureMapTagsPanel.jsx reads user.ownAssistantPubkey as well as user.assistantPubkey');
});

test('E4: the Trusted Lists card still offers the SBA: it reads user.assistantPubkey and not ownAssistantPubkey (AC-7)', () => {
  const s = code(read(UI('pages/grapevine/TlOptInCard.jsx')));
  assert(/\bassistantPubkey\b/.test(s) && !/\bownAssistantPubkey\b/.test(s), 'TlOptInCard.jsx keeps the key that signs the lists');
});

// ── S: Open Ranking's search ──────────────────────────────────────────────────────────────────────────────────────

async function searchWith(columnsPk) {
  const urls = [];
  const savedFetch = global.fetch;
  global.fetch = async (url) => { urls.push(String(url)); return { ok: true, json: async () => ({ hits: [{ pubkey: THIRD, [`wot_rank_${columnsPk.slice(0, 8)}`]: 42 }] }) }; };
  try {
    return await withStubs({ [OWNER_SCORES]: { ownerScoresColumnsPubkey: async () => columnsPk } }, [SEARCH], async () => {
      const { handleSearchPubkeys } = require(SEARCH);
      const res = response();
      res.set = () => res; res.setHeader = () => res; res.header = () => res;
      await quiet(() => handleSearchPubkeys({ body: { query: 'alice' } }, res));
      return { urls, body: res.body };
    });
  } finally { global.fetch = savedFetch; }
}

test('S1: from the hand-over on, Open Ranking sorts on their own key\'s rank column and reads its rank (AC-6)', async () => {
  const { urls, body } = await searchWith(OWN);
  const sort = urls.length ? new URL(urls[0]).searchParams.get('sort') : null;
  assert(sort === `wot_rank_${OWN.slice(0, 8)}:desc`, `want wot_rank_<own>:desc; got ${show(sort)} (urls ${show(urls)})`);
  const r = body && body.results && body.results[0];
  assert(r && r.rank === 42, `the rank comes from the same column; got ${show(body)}`);
});

test('S2: before it, the SBA\'s column, as today', async () => {
  const { urls } = await searchWith(SBA);
  const sort = urls.length ? new URL(urls[0]).searchParams.get('sort') : null;
  assert(sort === `wot_rank_${SBA.slice(0, 8)}:desc`, `want wot_rank_<SBA>:desc; got ${show(sort)}`);
});

// ── U: the UI ─────────────────────────────────────────────────────────────────────────────────────────────────────

test('U1: the Scores page reads user.ownAssistantPubkey, falling back to user.assistantPubkey (AC-7)', () => {
  const s = code(read(UI('pages/assistant/Scores.jsx')));
  assert(/user\s*(\?\.|\.)\s*ownAssistantPubkey\s*\|\|\s*user\s*(\?\.|\.)\s*assistantPubkey/.test(s), 'Scores.jsx: user.ownAssistantPubkey || user.assistantPubkey');
});

const WORDS = {
  movingText: "Your Treasure Map still names this instance's Second Brain Assistant for your scores. Sign it again to give them to your own Tapestry Assistant.",
  line: 'Your scores now come from your own Tapestry Assistant. Sign your Treasure Map again so it names your Tapestry Assistant for them. Your other entries stay as they are.',
  notYetLine: "Your Tapestry Assistant hasn't published your scores yet. Once it has, you can sign your Treasure Map here to give them to it.",
  scoresLink: 'See your scores',
  button: 'Sign my Treasure Map',
  busy: 'Signing…',
  failure: "Your Treasure Map couldn't be signed: ",
};

test('U2: the activate words are the story\'s § Words, beside ACTIVATE_STEP (AC-8)', async () => {
  const { ACTIVATE_STEP } = await esm(UI('pages/setup/steps.js'), 'the setup steps');
  const move = (ACTIVATE_STEP && ACTIVATE_STEP.move) || {};
  const got = { movingText: ACTIVATE_STEP && ACTIVATE_STEP.movingText, ...['line', 'notYetLine', 'scoresLink', 'button', 'busy', 'failure'].reduce((o, k) => ({ ...o, [k]: move[k] }), {}) };
  const wrong = Object.keys(WORDS).filter((k) => got[k] !== WORDS[k]);
  assert(wrong.length === 0, `these differ from § Words: ${show(wrong.map((k) => [k, got[k]]))}`);
  assert(typeof ACTIVATE_STEP.otherProviderText === 'string' && typeof ACTIVATE_STEP.doneText === 'string', 'the step\'s other lines stay');
});

test('U3: /setup picks movingText while the step is moving, before otherProviderText', () => {
  const s = code(read(UI('pages/setup/Index.jsx')));
  const i = s.indexOf('movingText');
  const j = s.indexOf('otherProviderText');
  assert(i !== -1 && /\.moving\b/.test(s), 'Index.jsx reads status.moving and ACTIVATE_STEP.movingText');
  assert(j === -1 || i < j, 'movingText is checked before otherProviderText');
});

test('U4 (re-aimed in round 1): the activate page renders what activateView says — ActivateMove, a done view with the step\'s done line, or the placeholder', () => {
  const page = code(read(UI('pages/setup/Placeholders.jsx')));
  assert(fs.existsSync(UI('pages/setup/ActivateMove.jsx')), 'ui/src/pages/setup/ActivateMove.jsx exists (ADR 0006 decision 4)');
  const fn = page.slice(page.indexOf('export function SetupActivate'));
  const wrong = [];
  if (!/activateView\s*\(/.test(fn)) wrong.push('asks activateView');
  if (!/ActivateMove/.test(fn)) wrong.push('renders ActivateMove for "move"');
  if (!/doneText/.test(page)) wrong.push('renders a done view with ACTIVATE_STEP.doneText for "done"');
  if (!/SetupStepPlaceholder/.test(fn)) wrong.push('renders the placeholder otherwise');
  assert(wrong.length === 0, `SetupActivate: ${wrong.join('; ')}`);
});

// Re-aimed in round 1: the press's steps moved into pressMove (./moveScores.js), which U11 and U12 run as behaviour.
// ActivateMove.jsx hands it the real effects and the owner's own key, and keeps the not-yet line and the words.
test('U5 (re-aimed in round 1): ActivateMove hands pressMove the session\'s signer check, NIP-07 signing and publishEverywhere; the builder call and the relayPubkey check are pressMove\'s; neither posts the legacy route (AC-3)', () => {
  const s = code(read(UI('pages/setup/ActivateMove.jsx')));
  const m = code(read(UI('pages/setup/moveScores.js')));
  const wrong = [];
  if (!/pressMove\s*\(/.test(s)) wrong.push('ActivateMove.jsx presses through pressMove');
  if (!/getActiveSignerOrThrow/.test(s) || !/assertSignerMatches/.test(s)) wrong.push('it hands over the signer check');
  if (!/window\.nostr\.signEvent/.test(s)) wrong.push('it hands over window.nostr.signEvent');
  if (!/publishEverywhere/.test(s)) wrong.push('it hands over publishEverywhere');
  if (!/ownAssistantPubkey/.test(s)) wrong.push('it hands over user.ownAssistantPubkey');
  if (!/ownScoresLanded/.test(s) || !/\/assistant\/trusted-assertions/.test(s)) wrong.push('it shows the not-yet line and the Scores link until their own key has landed scores');
  if (!/ACTIVATE_STEP/.test(s)) wrong.push('it takes its words from ACTIVATE_STEP');
  if (!/\/api\/create-unsigned-kind10040/.test(m) || !/relayPubkey/.test(m)) wrong.push('moveScores.js builds through /api/create-unsigned-kind10040 and checks relayPubkey');
  if (/publish-signed-kind10040/.test(s + m)) wrong.push('neither posts the legacy publish-signed route');
  assert(wrong.length === 0, wrong.join('; '));
});

const NOTICE = "These defaults name this instance's Second Brain Assistant as the delegated signer. It no longer updates the owner's scores: the owner's own Tapestry Assistant does. Save the defaults again to use it.";

// Re-aimed in round 1: the notice's words and its condition moved into houseSearchNotice.js, which U13 runs.
test('U6 (re-aimed in round 1): House Search Defaults reads /api/owner-scores/status, and its notice words live with the condition; it saves nothing for them (AC-6)', () => {
  const s = code(read(UI('pages/grapevine/SearchPreferences.jsx')));
  const notice = read(UI('pages/grapevine/houseSearchNotice.js'));
  const wrong = [];
  if (!/\/api\/owner-scores\/status/.test(s)) wrong.push('SearchPreferences.jsx reads /api/owner-scores/status');
  if (!notice.includes(NOTICE)) wrong.push('houseSearchNotice.js carries the notice\'s exact words');
  if (!/from\s+['"]\.\/houseSearchNotice['"]/.test(s)) wrong.push('SearchPreferences.jsx imports them from ./houseSearchNotice');
  assert(wrong.length === 0, wrong.join('; '));
});

test('U7: the profile editor\'s ask panel says what moves now, scores included (AC-8)', () => {
  const raw = read(UI('components/AssistantProfileEditor.jsx'));
  const flat = raw.replace(/\s+/g, ' ');
  const want = "This assistant is the instance's own. You can have a Tapestry Assistant of your own as well: your profile, relay list, Duty Menu, self-Map and scores then belong to it, while your concepts, curated lists and Trusted Lists stay with the instance's. Your scores move once you sign your Treasure Map again.";
  assert(flat.includes(want), 'the ask panel\'s paragraph is the story\'s § Words');
  assert(!flat.includes('curated lists and scores stay with the instance'), 'the old line is gone');
});

test('U8: no TA or SBA pubkey is typed into the new or changed UI and server files (CLAUDE.md)', () => {
  const files = [UI('pages/setup/ActivateMove.jsx'), OWNER_SCORES, path.join(ROOT, 'src/lib/owner-scores.js'), path.join(ROOT, 'src/algos/nip85/ownerScoreSigners.js')];
  const absent = files.filter((f) => !fs.existsSync(f));
  assert(absent.length === 0, `these don't exist yet: ${show(absent.map(rel))}`);
  const wrong = files.filter((f) => /82b75e47/.test(read(f)));
  assert(wrong.length === 0, `hardcoded pubkey in ${show(wrong.map(rel))}`);
});

// ── round 1 (review round 1) ──────────────────────────────────────────────────────────────────────────────────────

const ACTIVATE_MOVE = UI('pages/setup/moveScores.js');
const moveModule = () => esm(ACTIVATE_MOVE, 'Round 1: the activate page\'s pure logic, activateView and pressMove (test plan § Seams, round 1).');
const ASKED = { pubkey: OWNER, assistantPubkey: SBA, ownAssistantPubkey: OWN };
const NOT_ASKED = { pubkey: OWNER, assistantPubkey: SBA, ownAssistantPubkey: SBA };

// activateView's third answer is 'unbuilt', not 'placeholder': appearance-setting-working T2 reads every class-shaped
// string reachable from the setup pages as a class, and the stylesheet defines `.placeholder`.
test('U9 (round 1, blocking 1): activateView — the move while moving; done for an owner who has asked and has moved; unbuilt (the placeholder page) otherwise', async () => {
  const { activateView } = await moveModule();
  assert(typeof activateView === 'function', 'activateView({ activate, user }) is exported');
  const cases = [
    [{ moving: true, done: false }, ASKED, 'move'],
    [{ moving: false, done: true }, ASKED, 'done'],
    [{ moving: false, done: false, pending: true }, ASKED, 'unbuilt'],
    [{ moving: false, done: true }, NOT_ASKED, 'unbuilt'],
    [{ moving: false, done: true }, null, 'unbuilt'],
    [null, ASKED, 'unbuilt'],
  ];
  // Round 2: once a press has succeeded the page shows done, whatever /setup says while it is read again.
  const UNANSWERED = { done: false, pending: false, finished: false };
  const signed = [[UNANSWERED, ASKED, 'done'], [null, ASKED, 'done'], [{ moving: true, done: false }, ASKED, 'done']];
  // Round 3: while a press is in flight the page stays the move, whatever /setup says; signed or pressing count only
  // for someone signed in.
  const pressing = [[UNANSWERED, ASKED, 'move'], [null, ASKED, 'move'], [{ ...UNANSWERED, finished: true, done: true }, ASKED, 'move']];
  const wrongPressing = pressing.map(([activate, user, want]) => [activate, user, want, activateView({ activate, user, pressing: true })]).filter((c) => c[2] !== c[3]);
  assert(wrongPressing.length === 0, `pressing: got ${show(wrongPressing.map(([a, , want, got]) => ({ activate: a, want, got })))}`);
  const signedOut = [activateView({ activate: UNANSWERED, user: null, signed: true }), activateView({ activate: UNANSWERED, user: null, pressing: true })];
  assert(show(signedOut) === show(['unbuilt', 'unbuilt']), `signed out, neither counts; got ${show(signedOut)}`);
  const wrongSigned = signed.map(([activate, user, want]) => [activate, user, want, activateView({ activate, user, signed: true })]).filter((c) => c[2] !== c[3]);
  assert(wrongSigned.length === 0, `signed: got ${show(wrongSigned.map(([a, , want, got]) => ({ activate: a, want, got })))}`);
  const wrong = cases.map(([activate, user, want]) => [activate, user, want, activateView({ activate, user })]).filter((c) => c[2] !== c[3]);
  assert(wrong.length === 0, `got ${show(wrong.map(([a, u, want, got]) => ({ activate: a, asked: !!u && u.ownAssistantPubkey !== u.assistantPubkey, want, got })))}`);
});

// Re-aimed in round 2: the page holds "signed", so ActivateMove reports a press and keeps no done view of its own
// (U14 renders what the owner sees).
test('U10 (re-aimed in round 2): ActivateMove runs the press through pressMove and reports it to its page with onSigned; the one done view is the page\'s', () => {
  const s = code(read(UI('pages/setup/ActivateMove.jsx')));
  const wrong = [];
  if (!/pressMove\s*\(/.test(s)) wrong.push('runs the press through pressMove');
  if (!/onSigned\s*\(/.test(s)) wrong.push('calls onSigned once a press has succeeded');
  if (/doneText/.test(s)) wrong.push('has no done view of its own (the page has the one done view)');
  assert(wrong.length === 0, `ActivateMove.jsx: ${wrong.join('; ')}`);
});

/** pressMove over stand-ins; `built` is the builder's answer body, `signedAs` the pubkey the signer signs as. */
async function pressWith({ built, signedAs = OWNER, published = { local: { success: true }, external: { successes: [] } } } = {}) {
  const { pressMove } = await moveModule();
  const calls = { fetch: [], active: [], sign: 0, publish: [] };
  const body = built || { success: true, data: { unsignedEvent: { kind: 10040, tags: [], content: '' }, relayPubkey: OWN } };
  const out = await pressMove({
    viewer: OWNER,
    ownAssistantPubkey: OWN,
    fetch: async (url, init) => { calls.fetch.push({ url, method: init && init.method }); return { ok: body.success !== false, status: body.success === false ? 503 : 200, json: async () => body }; },
    getActiveSignerOrThrow: async (expected) => { calls.active.push(expected); return OWNER; },
    signEvent: async (unsigned) => { calls.sign += 1; return { ...unsigned, pubkey: signedAs, id: 'ee'.repeat(32), sig: '00'.repeat(64) }; },
    assertSignerMatches: (active, expected) => { if (active && expected && active !== expected) throw new Error('signer mismatch'); },
    publishEverywhere: async (signed) => { calls.publish.push(signed); return published; },
  });
  return { out, calls };
}

test('U11 (round 1, non-blocking 1 M12): pressMove refuses, signing nothing, unless the built Map names their own key', async () => {
  const { pressMove } = await moveModule();
  assert(typeof pressMove === 'function', 'pressMove(deps) is exported');
  const sba = await pressWith({ built: { success: true, data: { unsignedEvent: { kind: 10040, tags: [], content: '' }, relayPubkey: SBA } } });
  assert(sba.out && sba.out.ok === false && typeof sba.out.reason === 'string' && sba.calls.sign === 0 && sba.calls.publish.length === 0,
    `a Map naming the SBA is refused before any signature; got ${show(sba.out)}, signed ${sba.calls.sign}, published ${sba.calls.publish.length}`);
  const failed = await pressWith({ built: { success: false, message: 'Not regenerating blind: no relay answered' } });
  assert(failed.out.ok === false && /Not regenerating blind/.test(failed.out.reason) && failed.calls.sign === 0, `a builder refusal is the reason; got ${show(failed.out)}`);
});

test('U12 (round 1): pressMove builds with an empty body, checks the signer against the session, signs, checks the signature\'s author, and publishes everywhere', async () => {
  const good = await pressWith({});
  assert(good.out && good.out.ok === true, `the happy path is ok; got ${show(good.out)}`);
  assert(good.calls.fetch.length === 1 && good.calls.fetch[0].url === '/api/create-unsigned-kind10040' && good.calls.fetch[0].method === 'POST', `one POST to the builder; got ${show(good.calls.fetch)}`);
  assert(show(good.calls.active) === show([OWNER]) && good.calls.sign === 1 && good.calls.publish.length === 1, `signer checked for the viewer, one signature, one publish; got ${show(good.calls)}`);
  const other = await pressWith({ signedAs: THIRD });
  assert(other.out.ok === false && other.calls.publish.length === 0, `a signature by another key is never published; got ${show(other.out)}`);
  const nowhere = await pressWith({ published: { local: { success: false }, external: { successes: [] } } });
  assert(nowhere.out.ok === false, `a Map no relay accepted is not ok; got ${show(nowhere.out)}`);
});

test('E5 (round 1, blocking 2): categoryCards marks either of the owner\'s keys in localPubkeys as theirs, and still takes localPubkey', async () => {
  const mod = await esm(UI('pages/treasure-map/manageTreasureMap.js'), 'the editor\'s cards module');
  const assistants = { scores: [OWN], lists: [SBA], concepts: [THIRD] };
  const cards = mod.categoryCards({ assistants, profiles: {}, localPubkeys: [SBA, OWN] });
  const marks = Object.fromEntries(cards.map((c) => [c.key, (c.people || []).map((p) => [who(p.pubkey), p.local])]));
  assert(show(marks.scores) === show([["the owner's own key", true]]) && show(marks.lists) === show([['the SBA', true]]) && marks.concepts[0][1] === false,
    `got ${show(marks)}`);
  const one = mod.categoryCards({ assistants, profiles: {}, localPubkey: SBA });
  const oneMarks = Object.fromEntries(one.map((c) => [c.key, (c.people || []).map((p) => p.local)]));
  assert(show(oneMarks.lists) === show([true]) && show(oneMarks.scores) === show([false]), `with localPubkey alone, as today; got ${show(oneMarks)}`);
});

test('E6 (round 1, blocking 2): the editor page passes both keys to its cards and to the category details', () => {
  const s = code(read(UI('pages/treasure-map/Index.jsx')));
  const wrong = [];
  if (!/<CategoryCards[^>]*localPubkeys=\{\s*localPubkeys\s*\}/.test(s)) wrong.push('<CategoryCards … localPubkeys={localPubkeys}>');
  if (/categoryCards\(\s*\{[^}]*\blocalPubkey\b(?!s)[^}]*\}\s*\)/.test(s)) wrong.push('categoryCards is called with localPubkeys, not localPubkey alone');
  if (/tag\.pubkey\s*===\s*localPubkey\b/.test(s)) wrong.push('the category details mark either key, not localPubkey alone');
  // Re-aimed in round 2 (review round 2, non-blocking 1): the details mark through the whole set.
  const details = s.slice(s.indexOf('function CategoryDetails'), s.indexOf('function', s.indexOf('function CategoryDetails') + 10));
  if (!/localKeySet\(\s*\{\s*localPubkeys\s*\}\s*\)/.test(details) || !/\.has\(\s*tag\.pubkey\s*\)/.test(details)) wrong.push('CategoryDetails marks with localKeySet({ localPubkeys }).has(tag.pubkey)');
  assert(wrong.length === 0, `treasure-map/Index.jsx: ${wrong.join('; ')}`);
});

test('U13 (round 1, non-blocking 1 M16): showsHandedOverNotice — only when handed over and the saved delegate is the SBA — and the page uses it', async () => {
  const mod = await esm(UI('pages/grapevine/houseSearchNotice.js'), 'Round 1: House Search Defaults\' notice, pure (test plan § Seams, round 1).');
  assert(typeof mod.showsHandedOverNotice === 'function' && mod.HANDED_OVER_NOTICE === NOTICE, 'exports showsHandedOverNotice and the notice\'s words');
  const state = { success: true, asked: true, handedOver: true, sbaPubkey: SBA };
  const cases = [
    [state, SBA, true], [state, OWN, false], [state, null, false],
    [{ ...state, handedOver: false }, SBA, false], [null, SBA, false],
  ];
  const wrong = cases.filter(([ownerScores, savedDelegate, want]) => mod.showsHandedOverNotice({ ownerScores, savedDelegate }) !== want);
  assert(wrong.length === 0, `got wrong answers for ${show(wrong)}`);
  const page = code(read(UI('pages/grapevine/SearchPreferences.jsx')));
  assert(/showsHandedOverNotice\s*\(/.test(page) && /HANDED_OVER_NOTICE/.test(page), 'SearchPreferences.jsx shows the notice by showsHandedOverNotice');
});

// ── round 2 (review round 2) ──────────────────────────────────────────────────────────────────────────────────────

const { jsxEnv, text: jtext, lines: jlines, buttons: jbuttons, press: jpress } = require('./helpers/jsxRender');
const PLACEHOLDERS = UI('pages/setup/Placeholders.jsx');
const MOVING = { finished: true, done: false, pending: true, otherProvider: false, moving: true, ownScoresLanded: true };
const NOT_YET = { ...MOVING, ownScoresLanded: false };
const DONE = { finished: true, done: true, pending: false, otherProvider: false, moving: false };
const UNANSWERED_STEP = { done: false, pending: false, finished: false };
const setupOf = (activate, phase = 'answered') => ({ phase, refresh: () => {}, answered: phase === 'answered', steps: { account: {}, follow: {}, activate } });

/**
 * Render SetupActivate for `user`, with /setup answering `setup.value`. A press's refresh sets it to `after`, as the
 * real context does: the announcement of the signed Map makes the step read as not answered, then answered or failed.
 */
async function activatePage({ user = ASKED, activate, after = setupOf(UNANSWERED_STEP, 'checking'), builder = { success: true, data: { unsignedEvent: { kind: 10040, tags: [], content: '' }, relayPubkey: OWN } } }) {
  const holder = { value: setupOf(activate), presses: 0 };
  holder.value.refresh = () => { holder.value = { ...after, refresh: () => {} }; };
  const env = jsxEnv({ stubs: (h) => ({
    'react-router-dom': { __esModule: true, Link: ({ to, children, className }) => h('a', { href: to, className }, children) },
    'context/AuthContext': { __esModule: true, useAuth: () => ({ user, loading: false, login: async () => {} }) },
    'context/SetupStatusContext': { __esModule: true, useSetupStatus: () => holder.value },
    'components/TopBar': { __esModule: true, default: () => null },
    'utils/signerGuard': { __esModule: true, getActiveSignerOrThrow: async () => OWNER, assertSignerMatches: (a, e) => { if (a && e && a !== e) throw new Error('signer mismatch'); }, setSessionPubkey: () => {} },
    'utils/nostrPublish': { __esModule: true, publishEverywhere: async () => { holder.presses += 1; return { local: { success: true }, external: { successes: [] } }; } },
  }) });
  const mod = env.load(PLACEHOLDERS);
  assert(typeof mod.SetupActivate === 'function', `${rel(PLACEHOLDERS)} exports SetupActivate`);
  const savedFetch = globalThis.fetch;
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
  const savedWindow = globalThis.window;
  globalThis.fetch = async () => ({ ok: builder.success !== false, status: 200, json: async () => builder });
  globalThis.window = { nostr: { signEvent: async (u) => ({ ...u, pubkey: OWNER, id: 'ee'.repeat(32), sig: '00'.repeat(64) }), getPublicKey: async () => OWNER } };
  const restore = () => { globalThis.fetch = savedFetch; if (hadWindow) globalThis.window = savedWindow; else delete globalThis.window; };
  try {
    await env.mount(env.h(mod.SetupActivate, {}));
  } catch (err) { restore(); throw err; }
  return { env, holder, restore, read: () => jlines(env.tree), button: () => jbuttons(env.tree).find((b) => jtext(b).trim() === WORDS.button) };
}
const PLACEHOLDER_LINE = 'Placeholder page.';

test('U14 (round 2, blocking 1): pressed, the page shows the step done and no button, while /setup is read again and after a read that fails (R2-6)', async () => {
  const { ACTIVATE_STEP } = await esm(UI('pages/setup/steps.js'), 'the setup steps');
  const wrong = [];
  for (const [label, after] of [['while /setup is read again', setupOf(UNANSWERED_STEP, 'checking')], ['after a read that fails', setupOf(UNANSWERED_STEP, 'failed')]]) {
    const page = await activatePage({ activate: MOVING, after });
    try {
      const b = page.button();
      if (!b) { wrong.push(`${label}: no "${WORDS.button}" button before the press; lines ${show(page.read())}`); continue; }
      await jpress(page.env, b);
      await page.env.settle();
      const ls = page.read();
      if (page.holder.presses !== 1) wrong.push(`${label}: one publish (got ${page.holder.presses})`);
      if (!ls.includes(ACTIVATE_STEP.doneText)) wrong.push(`${label}: the done line; got ${show(ls)}`);
      if (ls.includes(PLACEHOLDER_LINE)) wrong.push(`${label}: never the placeholder; got ${show(ls)}`);
      if (page.button()) wrong.push(`${label}: no Sign button`);
    } finally { page.restore(); }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('U15 (round 2): a press that fails keeps the button and says why; the page stays the move', async () => {
  const page = await activatePage({ activate: MOVING, builder: { success: false, message: 'Not regenerating blind: no relay answered' } });
  try {
    await jpress(page.env, page.button());
    await page.env.settle();
    const ls = page.read();
    assert(ls.some((l) => l.startsWith(WORDS.failure) && l.includes('Not regenerating blind')), `the failure line with the reason; got ${show(ls)}`);
    assert(page.button() && page.holder.presses === 0 && !ls.includes(PLACEHOLDER_LINE), `the button stays, nothing published; got ${show(ls)}`);
  } finally { page.restore(); }
});

test('U16 (round 2): on load — done for an owner who has asked; the not-yet line and the Scores link before their key has landed scores; the placeholder for an owner who hasn\'t asked', async () => {
  const { ACTIVATE_STEP } = await esm(UI('pages/setup/steps.js'), 'the setup steps');
  const wrong = [];
  const done = await activatePage({ activate: DONE });
  try { if (!done.read().includes(ACTIVATE_STEP.doneText)) wrong.push(`done: ${show(done.read())}`); } finally { done.restore(); }
  const notYet = await activatePage({ activate: NOT_YET });
  try {
    const ls = notYet.read();
    const link = (notYet.env.tree && require('./helpers/jsxRender').all(notYet.env.tree, (n) => n.type === 'a' && n.props.href === '/assistant/trusted-assertions')) || [];
    if (!ls.includes(WORDS.notYetLine) || link.length !== 1 || notYet.button()) wrong.push(`not yet: ${show(ls)}`);
  } finally { notYet.restore(); }
  const notAsked = await activatePage({ user: NOT_ASKED, activate: DONE });
  try { if (!notAsked.read().includes(PLACEHOLDER_LINE)) wrong.push(`not asked: ${show(notAsked.read())}`); } finally { notAsked.restore(); }
  assert(wrong.length === 0, wrong.join('; '));
});

test('E7 (round 2): localKeySet holds localPubkey and each of localPubkeys, without blanks', async () => {
  const mod = await esm(UI('pages/treasure-map/manageTreasureMap.js'), 'the editor\'s cards module');
  assert(typeof mod.localKeySet === 'function', 'manageTreasureMap.js exports localKeySet');
  const got = [...mod.localKeySet({ localPubkey: SBA, localPubkeys: [OWN, null, SBA] })].sort();
  assert(show(got) === show([SBA, OWN].sort()) && mod.localKeySet({}).size === 0, `got ${show(got)}`);
});

const OWNER_NOTE = "Listing or removing your Assistant's duties changes only those entries in this instance's own Treasure Map. Its other entries stay as they are.";
/**
 * My Assistant's Treasure Map panel for the owner: `own` their own key (SBA before the ask), `sbaTab` under the SBA's
 * target as its Settings tab gives it, and the self-Map answer's `instanceMap` (or a check that failed).
 */
async function mapPanel({ own, sbaTab = false, instanceMap, failed = false, unreadable = false }) {
  const action = failed ? { finished: false, done: false, pending: false, reason: 'check-failed', mapFound: false, duties: [], shouldSay: [], published: null, current: null, instanceMap: false, selfMapOn: true } : {
    finished: true, done: false, current: false, selfMapOn: true, instanceMap,
    duties: [{ key: 'rank', lines: [{ key: '30382:rank', category: 'scores', status: 'offered', reason: 'live-unclaimed', relay: 'wss://r.example' }] }],
    shouldSay: [{ key: '30382:rank', relay: 'wss://r.example' }],
    published: { selfEntries: [], otherEntries: 2 },
  };
  const user = { pubkey: OWNER, classification: 'owner', assistantPubkey: SBA, ownAssistantPubkey: own, profile: null, ownKeyUnreadable: unreadable };
  const env = jsxEnv({ stubs: (h) => ({
    'react-router-dom': { __esModule: true, Link: ({ to, children, className }) => h('a', { href: to, className }, children), useNavigate: () => () => {}, useLocation: () => ({ pathname: '/', search: '' }) },
    'context/AuthContext': { __esModule: true, useAuth: () => ({ user, loading: false, login: async () => {} }) },
    'context/AssistantAttentionContext': { __esModule: true, useAssistantAttention: () => ({ phase: 'answered', answered: true, actions: { 'treasure-map': action }, refresh: () => {} }) },
    'context/ConfigContext': { __esModule: true, useConfig: () => ({}) },
    'components/TopBar': { __esModule: true, default: () => null },
  }) });
  const mod = env.load(UI('pages/assistant/AssistantTreasureMap.jsx'));
  const panel = env.h(mod.TreasureMapPanel, {});
  if (sbaTab) {
    const { AssistantTargetProvider } = env.load(UI('context/AssistantTargetContext.jsx'));
    const SBA_TARGET = {
      which: 'sba',
      api: { status: '/api/sba/status', publishProfile: '/api/sba/publish-profile', outboxRelays: '/api/sba/outbox-relays/publish', dutyMenu: '/api/sba/duty-menu/publish', selfMap: '/api/sba/self-map' },
      assistantPubkey: SBA, hasAssistant: true, paths: { dutyMenu: '/settings/sba#duty-menu', editProfile: '/settings/sba#profile' },
    };
    await env.mount(env.h(AssistantTargetProvider, { value: SBA_TARGET }, panel));
  } else {
    await env.mount(panel);
  }
  if (env.errors.length) throw new Error(`TreasureMapPanel threw: ${env.errors.map((e) => e.message).join('; ')}`);
  return { lines: jlines(env.tree), buttons: jbuttons(env.tree).length };
}

test('N1 (round 2, at the owner\'s request, AC-9): the instance\'s-own-Map note shows only when the page\'s assistant is the SBA — before the ask, and on the SBA tab — never for the owner\'s own Tapestry Assistant, and a check that threw does not hide it', async () => {
  const wrong = [];
  const before = await mapPanel({ own: SBA, instanceMap: true });
  if (!before.lines.includes(OWNER_NOTE)) wrong.push(`before the ask (their assistant is the SBA): the note; lines ${show(before.lines)}`);
  const after = await mapPanel({ own: OWN, instanceMap: false });
  if (after.lines.includes(OWNER_NOTE) || after.buttons === 0) wrong.push(`after the ask, My Assistant (their own key): no note, with the buttons shown; lines ${show(after.lines)}`);
  const sbaTab = await mapPanel({ own: OWN, sbaTab: true, instanceMap: true });
  // On the SBA tab the panel says "the Second Brain Assistant" where My Assistant says "your Assistant" (G5.9.e).
  const SBA_NOTE = OWNER_NOTE.replace("your Assistant's", "the Second Brain Assistant's");
  if (!sbaTab.lines.includes(SBA_NOTE)) wrong.push(`the SBA tab: the note; lines ${show(sbaTab.lines)}`);
  // Round 3 (review round 3, non-blocking 3): a key slot that can't be read leaves the owner on the SBA.
  const unreadable = await mapPanel({ own: SBA, instanceMap: true, unreadable: true });
  if (!unreadable.lines.includes(OWNER_NOTE)) wrong.push(`their key slot unreadable (still the SBA): the note; lines ${show(unreadable.lines)}`);
  const threw = await mapPanel({ own: SBA, failed: true });
  if (threw.buttons > 0 && !threw.lines.includes(OWNER_NOTE)) wrong.push(`before the ask, a check that threw: the note still shows beside the buttons (ADR assistant-self-map/0002 A1 item 5); lines ${show(threw.lines)}`);
  assert(wrong.length === 0, wrong.join('; '));
});

// ── round 3 (review round 3) ──────────────────────────────────────────────────────────────────────────────────────

/**
 * The activate page with stand-ins that hold state, as the real contexts do: /setup's answer and the session are each
 * a state the page renders again on, and the publish announces the signed Map (here: sets /setup to `midPress`) before
 * it resolves, as publishEverywhere does after the local write while the outside relays answer.
 */
async function livePage({ midPress, user = ASKED }) {
  let React = null;
  const set = { setup: new Set(), auth: new Set() };
  const push = (which, v) => { for (const f of set[which]) f(v); };
  let open;
  const relays = new Promise((r) => { open = r; });
  const env = jsxEnv({ stubs: (h) => ({
    'react-router-dom': { __esModule: true, Link: ({ to, children, className }) => h('a', { href: to, className }, children) },
    'context/AuthContext': { __esModule: true, useAuth: () => { const [u, setU] = React.useState(user); set.auth.add(setU); return { user: u, loading: false, login: async () => {} }; } },
    'context/SetupStatusContext': { __esModule: true, useSetupStatus: () => { const [v, setV] = React.useState(setupOf(MOVING)); set.setup.add(setV); return { ...v, refresh: () => {} }; } },
    'components/TopBar': { __esModule: true, default: () => null },
    'utils/signerGuard': { __esModule: true, getActiveSignerOrThrow: async () => OWNER, assertSignerMatches: () => {}, setSessionPubkey: () => {} },
    'utils/nostrPublish': { __esModule: true, publishEverywhere: async () => { push('setup', midPress); await relays; return { local: { success: true }, external: { successes: [] } }; } },
  }) });
  React = env.React;
  const mod = env.load(PLACEHOLDERS);
  const savedFetch = globalThis.fetch;
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
  const savedWindow = globalThis.window;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true, data: { unsignedEvent: { kind: 10040, tags: [], content: '' }, relayPubkey: OWN } }) });
  globalThis.window = { nostr: { signEvent: async (u) => ({ ...u, pubkey: OWNER, id: 'ee'.repeat(32), sig: '00'.repeat(64) }) } };
  const restore = () => { globalThis.fetch = savedFetch; if (hadWindow) globalThis.window = savedWindow; else delete globalThis.window; };
  await env.mount(env.h(mod.SetupActivate, {}));
  return {
    env, restore, open: () => open(), push,
    read: () => jlines(env.tree),
    signButton: () => jbuttons(env.tree).find((b) => [WORDS.button, WORDS.busy].includes(jtext(b).trim())),
  };
}

test('U17 (round 3, blocking 1): mid-press — /setup refreshed by the press\'s own announcement, to unanswered, failed or done — the page stays the move with "Signing…", never the placeholder; then the done line', async () => {
  const { ACTIVATE_STEP } = await esm(UI('pages/setup/steps.js'), 'the setup steps');
  const wrong = [];
  for (const [label, midPress] of [['unanswered', setupOf(UNANSWERED_STEP, 'checking')], ['failed', setupOf(UNANSWERED_STEP, 'failed')], ['done', setupOf(DONE)]]) {
    const page = await livePage({ midPress });
    try {
      const b = page.signButton();
      if (!b) { wrong.push(`${label}: no Sign button before the press`); continue; }
      const pressed = b.props.onClick({ preventDefault() {}, stopPropagation() {}, target: {} });
      await page.env.settle();
      const during = page.read();
      const busy = page.signButton();
      if (during.includes(PLACEHOLDER_LINE)) wrong.push(`${label}, mid-press: never the placeholder; got ${show(during)}`);
      if (!busy || jtext(busy).trim() !== WORDS.busy) wrong.push(`${label}, mid-press: the button reads "${WORDS.busy}"; got ${show(during)}`);
      page.open();
      await pressed;
      await page.env.settle();
      const after = page.read();
      if (!after.includes(ACTIVATE_STEP.doneText) || after.includes(PLACEHOLDER_LINE) || page.signButton()) wrong.push(`${label}, after: the done line, no button; got ${show(after)}`);
    } finally { page.restore(); }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

test('U18 (round 3, non-blocking 2): after a press, signing out leaves no done line for nobody', async () => {
  const { ACTIVATE_STEP } = await esm(UI('pages/setup/steps.js'), 'the setup steps');
  const page = await livePage({ midPress: setupOf(UNANSWERED_STEP, 'checking') });
  try {
    const pressed = page.signButton().props.onClick({ preventDefault() {}, stopPropagation() {}, target: {} });
    page.open();
    await pressed;
    await page.env.settle();
    assert(page.read().includes(ACTIVATE_STEP.doneText), `signed: the done line first; got ${show(page.read())}`);
    page.push('auth', null);
    await page.env.settle();
    const ls = page.read();
    assert(!ls.includes(ACTIVATE_STEP.doneText), `signed out: no done line; got ${show(ls)}`);
  } finally { page.restore(); }
});

// ── runner ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log('\nowner-assistant #3 — the surfaces follow the owner\'s scores to their own Tapestry Assistant\n');
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  ✓ ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  ✗ ${t.name}\n      ${err.message}`);
    }
  }
  console.log(`\n  ${pass} passed, ${fail} failed\n`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => process.exit(r.fail ? 1 : 0));
}
