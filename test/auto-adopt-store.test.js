'use strict';
/**
 * Tests for story dlist-watchlist #5 — the automatic adopt's files: src/pipeline/auto-adopt/store.js.
 *
 * Story: engineering-team/stories/dlist-watchlist/5-adopt-automatically-when-an-item-arrives.md (AC4: the record;
 *        AC5: the switch, off on a new instance, survives a restart)
 * ADR:   engineering-team/decisions/dlist-watchlist/0005-auto-adopt-program-calls-graph-adopt.md — Decision 2 (the
 *        switch: where, its canonical form, missing means off), Decision 8 (the results record: a line's fields, the
 *        collapse of repeats, the order, 30 days, the 20,000-line cap, problems), Decision 9 (status.json) and the
 *        Implementation notes' list of store.js's functions; Amendment 1 (Test Design) A1.4 for the signatures this
 *        suite calls.
 *
 * Intentionally failing until store.js lands (red phase). The module is required LAZILY through load() inside each
 * test, so the suite always loads and each test fails with "… store.js not implemented yet".
 *
 * Stack-free: no Neo4j, no relay, no network. Every test points AUTO_ADOPT_STATE_DIR at a temp folder of its own and
 * re-requires store.js, so nothing is read from or written to /var/lib/brainstorm. Every pubkey is a fake.
 *
 *   AS1   store.js exports the functions the ADR's Implementation notes list
 *   AS2   canonicalSwitch writes the switch in its one canonical compact form, keys in Decision 2's order
 *   AS3   parseSwitch reads the canonical text back, and answers null for text that isn't a switch
 *   AS4   readSwitch with no switch.json is off, every 60 minutes, onSince null (a new instance, AC5)
 *   AS5   writeSwitch writes switch.json atomically in AUTO_ADOPT_STATE_DIR: folder 0700, file 0600, canonical text
 *   AS6   readRecord with no results.json is the empty record { version 1, items [], problems [], dropped 0 }
 *   AS7   addResult makes a line with exactly Decision 8's fields, copied from adopt's answer item
 *   AS8   a repeat of the same outcome and reason updates that item's newest line, and adds none (AC4, third bullet)
 *   AS9   any other answer starts a new line, and a later repeat collapses into the newest line only
 *   AS10  lines are newest first by firstAt, then by item; a line that only repeats stays where it began
 *   AS11  writeRecord and readRecord round-trip results.json, 0600
 *   AS12  prune keeps every line tried within 30 days and drops older ones, which don't count in dropped
 *   AS13  prune caps the record at 20,000 lines, the oldest skipped lines first, each counted in dropped
 *   AS14  past the skipped lines, the cap drops the oldest of the rest
 *   AS15  addProblem collapses a problem of the same code and words; prune keeps problems 30 days, at most 200
 *   AS16  writeStatus and readStatus round-trip status.json; with none, readStatus answers null
 *   AS17  the folder is AUTO_ADOPT_STATE_DIR, else /var/lib/brainstorm/auto-adopt; store.js requires only fs, path and
 *         tagging-edges' state.js, and writes through its writeAtomic
 *
 * Review round 1 (ADR Amendment 2; review engineering-team/reviews/dlist-watchlist/5-…md § Findings):
 *   AS18  [A2.4, N2] already-adopted for an item whose newest line is adopted repeats that line: lastTriedAt and tries,
 *         no new line; after any other newest line it starts one, as before
 *   AS19  [A2.4, N2] Decision 8's corrected cap rationale: 10,050 adopted items swept again stay 10,050 lines, none
 *         dropped, the newest adoption first
 *   AS20  [A2.6, N4: story Deviation 3] a sweepMinutes outside 5–1440 isn't a switch: parseSwitch null, and an "on"
 *         switch.json holding one reads as off (pins behaviour that already holds)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const STORE_REL = 'src/pipeline/auto-adopt/store.js';
const STORE = path.join(REPO, STORE_REL);

const DAY = 24 * 3600 * 1000;
const T0 = Date.UTC(2026, 11, 9, 12, 0, 0);
const iso = (ms) => new Date(ms).toISOString();
const OWNER = 'aa'.repeat(32);
const AVI = 'a7'.repeat(32);
const VIN = 'f2'.repeat(32);
const HEADER = `39998:${VIN}:rabbit-breed`;
const addr = (d, pk = AVI) => `39999:${pk}:${d}`;

// ─── harness ─────────────────────────────────────────────────────────────────────────────────────────────────────
const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => { try { return JSON.stringify(v); } catch (_) { return String(v); } };
const firstLine = (e) => String((e && e.message) || e).split('\n')[0];
const modeOf = (p) => fs.statSync(p).mode & 0o777;

let ROOT = null;
/** A fresh state folder, set as AUTO_ADOPT_STATE_DIR, and store.js required fresh against it. */
function fresh() {
  if (!ROOT) ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-adopt-store-'));
  const dir = path.join(fs.mkdtempSync(path.join(ROOT, 't-')), 'auto-adopt');
  process.env.AUTO_ADOPT_STATE_DIR = dir;
  return { dir, S: load() };
}
function load() {
  try { fs.accessSync(STORE, fs.constants.R_OK); } catch (e) { throw new Error(`${STORE_REL} not implemented yet (ADR dlist-watchlist/0005 Implementation notes; ${firstLine(e)})`); }
  for (const k of Object.keys(require.cache)) if (k.startsWith(path.dirname(STORE) + path.sep)) delete require.cache[k];
  return require(STORE);
}

/** An item as graph adopt answers it (ADR dlist-watchlist/0004 Decision 9). */
function answerItem(ref, o = {}) {
  const outcome = o.outcome || 'adopted';
  const adopted = outcome === 'adopted';
  return {
    item: ref,
    author: o.author === undefined ? AVI : o.author,
    outcome,
    reason: o.reason === undefined ? null : o.reason,
    detail: o.detail === undefined ? null : o.detail,
    path: o.path === undefined ? (adopted ? 'own-element' : null) : o.path,
    tolerated: [],
    nameTaken: false,
    rank: o.rank === undefined ? (adopted ? 7 : null) : o.rank,
    element: o.element === undefined ? (adopted ? `el-${ref.slice(-6)}` : null) : o.element,
    externalSource: o.externalSource === undefined ? (adopted ? `xs-${ref.slice(-6)}` : null) : o.externalSource,
    reused: false,
    change: o.change === undefined ? (adopted ? { id: `chg-${ref.slice(-6)}`, at: iso(T0), by: { role: 'local', pubkey: null }, operation: 'graph adopt', changes: [] } : null) : o.change,
  };
}
const rankSkip = (ref, rank = 2) => answerItem(ref, { outcome: 'skipped', reason: 'rank-too-low', detail: `rank-too-low: ${rank} is below the cutoff, 5`, rank });

// ─── tests ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('AS1 [Implementation notes]: store.js exports parseSwitch, canonicalSwitch, readSwitch, writeSwitch, readRecord, addResult, addProblem, prune, writeRecord, readStatus and writeStatus', () => {
  const { S } = fresh();
  const want = ['parseSwitch', 'canonicalSwitch', 'readSwitch', 'writeSwitch', 'readRecord', 'addResult', 'addProblem', 'prune', 'writeRecord', 'readStatus', 'writeStatus'];
  const missing = want.filter((f) => typeof S[f] !== 'function');
  assert(missing.length === 0, `store.js must export ${want.join(', ')}; missing ${show(missing)}`);
});

test('AS2 [Decision 2]: canonicalSwitch writes {"version":1,"on":…,"sweepMinutes":…,"onSince":…,"changedAt":…,"by":{"role":…,"pubkey":…}} in that key order, whatever order it is given', () => {
  const { S } = fresh();
  const on = S.canonicalSwitch({ by: { pubkey: OWNER, role: 'owner' }, changedAt: iso(T0), onSince: iso(T0), sweepMinutes: 60, on: true, version: 1 });
  const wantOn = `{"version":1,"on":true,"sweepMinutes":60,"onSince":"${iso(T0)}","changedAt":"${iso(T0)}","by":{"role":"owner","pubkey":"${OWNER}"}}`;
  assert(on === wantOn, `the switch on, as the owner set it; want ${wantOn}\n        got  ${on}`);
  const off = S.canonicalSwitch({ version: 1, on: false, sweepMinutes: 15, onSince: null, changedAt: iso(T0 + 1000), by: { role: 'local', pubkey: null } });
  const wantOff = `{"version":1,"on":false,"sweepMinutes":15,"onSince":null,"changedAt":"${iso(T0 + 1000)}","by":{"role":"local","pubkey":null}}`;
  assert(off === wantOff, `the switch off, from the shell (local, pubkey null); want ${wantOff}\n        got  ${off}`);
  assert(!off.includes('"on":true'), 'an off switch holds no "on":true anywhere');
});

test('AS3 [Decision 2]: parseSwitch reads the canonical text back, and answers null for text that isn\'t a switch', () => {
  const { S } = fresh();
  const sw = { version: 1, on: true, sweepMinutes: 30, onSince: iso(T0), changedAt: iso(T0), by: { role: 'admin', pubkey: 'bb'.repeat(32) } };
  const back = S.parseSwitch(S.canonicalSwitch(sw));
  assert(back && back.on === true && back.sweepMinutes === 30 && back.onSince === iso(T0) && back.changedAt === iso(T0) && back.by && back.by.role === 'admin' && back.by.pubkey === 'bb'.repeat(32),
    `parseSwitch(canonicalSwitch(x)) gives x back; got ${show(back)}`);
  for (const bad of ['', '{not json', '[]', 'null', '"on":true', '{"version":1}']) {
    const r = S.parseSwitch(bad);
    assert(r === null, `parseSwitch(${show(bad)}) answers null (unreadable); got ${show(r)}`);
  }
});

test('AS4 [Decision 2, AC5]: readSwitch with no switch.json is off, every 60 minutes, onSince null — a new instance starts off', () => {
  const { S, dir } = fresh();
  assert(!fs.existsSync(path.join(dir, 'switch.json')), 'the fixture has no switch.json');
  const sw = S.readSwitch();
  assert(sw && sw.on === false && sw.sweepMinutes === 60 && sw.onSince === null, `missing means off, 60 minutes, onSince null; got ${show(sw)}`);
});

test('AS5 [Decision 2]: writeSwitch writes switch.json atomically in AUTO_ADOPT_STATE_DIR — the folder 0700, the file 0600, the canonical text — and readSwitch reads it', () => {
  const { S, dir } = fresh();
  const sw = { version: 1, on: true, sweepMinutes: 60, onSince: iso(T0), changedAt: iso(T0), by: { role: 'owner', pubkey: OWNER } };
  S.writeSwitch(sw);
  const file = path.join(dir, 'switch.json');
  assert(fs.existsSync(file), `switch.json is at <AUTO_ADOPT_STATE_DIR>/switch.json (${file})`);
  const text = fs.readFileSync(file, 'utf8');
  assert(text.replace(/\n$/, '') === S.canonicalSwitch(sw), `its text is the canonical form; got ${show(text)}`);
  assert(text.split('\n')[0].includes('"on":true'), 'the first line holds "on":true, which the wrapper reads');
  assert(modeOf(dir) === 0o700 && modeOf(file) === 0o600, `folder 0700 and file 0600; got ${modeOf(dir).toString(8)} and ${modeOf(file).toString(8)}`);
  const leftovers = fs.readdirSync(dir).filter((n) => n !== 'switch.json');
  assert(leftovers.length === 0, `an atomic write leaves no temp file; found ${show(leftovers)}`);
  const back = S.readSwitch();
  assert(back.on === true && back.onSince === iso(T0) && back.by.role === 'owner', `readSwitch reads it back; got ${show(back)}`);
});

test('AS6 [Decision 8]: readRecord with no results.json is the empty record: { version: 1, items: [], problems: [], dropped: 0 }', () => {
  const { S } = fresh();
  const r = S.readRecord();
  assert(r && r.version === 1 && Array.isArray(r.items) && r.items.length === 0 && Array.isArray(r.problems) && r.problems.length === 0 && r.dropped === 0, `got ${show(r)}`);
});

test('AS7 [Decision 8, AC4]: addResult makes a line with exactly item, author, via, list, outcome, reason, detail, path, element, externalSource, change (the entry\'s id), rank, firstAt, lastTriedAt and tries', () => {
  const { S } = fresh();
  const ref = addr('lionhead');
  const a = answerItem(ref);
  const r = S.addResult(S.readRecord(), a, { via: 'sweep', list: HEADER, at: iso(T0) });
  assert(r && Array.isArray(r.items) && r.items.length === 1, `one line; got ${show(r && r.items)}`);
  const line = r.items[0];
  const keys = ['item', 'author', 'via', 'list', 'outcome', 'reason', 'detail', 'path', 'element', 'externalSource', 'change', 'rank', 'firstAt', 'lastTriedAt', 'tries'];
  assert(show(Object.keys(line).sort()) === show([...keys].sort()), `a line holds exactly ${keys.join(', ')}; got ${show(Object.keys(line))}`);
  const want = { item: ref, author: AVI, via: 'sweep', list: HEADER, outcome: 'adopted', reason: null, detail: null, path: 'own-element', element: a.element, externalSource: a.externalSource, change: a.change.id, rank: 7, firstAt: iso(T0), lastTriedAt: iso(T0), tries: 1 };
  for (const [k, v] of Object.entries(want)) assert(show(line[k]) === show(v), `${k}: want ${show(v)}, got ${show(line[k])}`);
  const s = S.addResult(r, rankSkip(addr('satin')), { via: 'arrival', list: null, at: iso(T0 + 1000) });
  const skip = s.items.find((x) => x.item === addr('satin'));
  assert(skip && skip.via === 'arrival' && skip.list === null && skip.change === null && skip.outcome === 'skipped' && skip.reason === 'rank-too-low' && /cutoff/.test(skip.detail) && skip.rank === 2,
    `an arrival's line: via arrival, list null, change null when adopt changed nothing; got ${show(skip)}`);
});

test('AS8 [Decision 8, AC4 third bullet]: an answer with the same outcome and reason as that item\'s newest line updates lastTriedAt, tries, via, detail and rank, keeps firstAt, and adds no line', () => {
  const { S } = fresh();
  const ref = addr('satin');
  let r = S.addResult(S.readRecord(), rankSkip(ref, 2), { via: 'arrival', list: null, at: iso(T0) });
  r = S.addResult(r, rankSkip(ref, 3), { via: 'sweep', list: HEADER, at: iso(T0 + 3600e3) });
  r = S.addResult(r, rankSkip(ref, 4), { via: 'sweep', list: HEADER, at: iso(T0 + 7200e3) });
  assert(r.items.length === 1, `three tries, one reason: one line; got ${r.items.length}: ${show(r.items)}`);
  const l = r.items[0];
  assert(l.firstAt === iso(T0) && l.lastTriedAt === iso(T0 + 7200e3) && l.tries === 3 && l.via === 'sweep' && l.rank === 4 && /4 is below/.test(l.detail),
    `firstAt kept; lastTriedAt, tries, via, detail and rank from the latest; got ${show(l)}`);
});

test('AS9 [Decision 8]: any other answer starts a new line; a repeat collapses only into that item\'s newest line', () => {
  const { S } = fresh();
  const ref = addr('satin');
  let r = S.addResult(S.readRecord(), rankSkip(ref, 2), { via: 'sweep', list: HEADER, at: iso(T0) });
  r = S.addResult(r, answerItem(ref, { outcome: 'skipped', reason: 'no-rank', detail: 'no-assertion: …' }), { via: 'sweep', list: HEADER, at: iso(T0 + 1000) });
  assert(r.items.length === 2, `a new reason starts a new line; got ${show(r.items)}`);
  r = S.addResult(r, rankSkip(ref, 2), { via: 'sweep', list: HEADER, at: iso(T0 + 2000) });
  assert(r.items.length === 3, `back to rank-too-low: its newest line is no-rank, so a third line; got ${show(r.items.map((x) => [x.reason, x.tries]))}`);
  r = S.addResult(r, answerItem(ref), { via: 'sweep', list: HEADER, at: iso(T0 + 3000) });
  assert(r.items.length === 4 && r.items[0].outcome === 'adopted' && r.items[0].item === ref, `then adopted: a fourth line, first; got ${show(r.items.map((x) => [x.outcome, x.reason]))}`);
});

test('AS10 [Decision 8, AC4]: lines are newest first by firstAt, then by item; a line that only repeats stays where it began, below newer adoptions', () => {
  const { S } = fresh();
  let r = S.readRecord();
  r = S.addResult(r, rankSkip(addr('old-skip')), { via: 'sweep', list: HEADER, at: iso(T0) });
  r = S.addResult(r, answerItem(addr('b-adopted')), { via: 'arrival', list: null, at: iso(T0 + 60e3) });
  r = S.addResult(r, answerItem(addr('a-adopted')), { via: 'arrival', list: null, at: iso(T0 + 60e3) });
  r = S.addResult(r, rankSkip(addr('old-skip')), { via: 'sweep', list: HEADER, at: iso(T0 + 3600e3) });
  const order = r.items.map((x) => x.item);
  const want = [addr('a-adopted'), addr('b-adopted'), addr('old-skip')];
  assert(show(order) === show(want), `newest firstAt first, a tie by item, and the hourly repeat stays last; want ${show(want)}, got ${show(order)}`);
});

test('AS11 [Decision 8]: writeRecord and readRecord round-trip results.json, in AUTO_ADOPT_STATE_DIR, 0600', () => {
  const { S, dir } = fresh();
  let r = S.addResult(S.readRecord(), answerItem(addr('lionhead')), { via: 'arrival', list: null, at: iso(T0) });
  r = S.addProblem(r, { code: 'crowded', words: 'a second was crowded' }, { at: iso(T0) });
  S.writeRecord(r);
  const file = path.join(dir, 'results.json');
  assert(fs.existsSync(file) && modeOf(file) === 0o600, `results.json is in the folder, 0600; got ${fs.existsSync(file) ? modeOf(file).toString(8) : 'none'}`);
  const back = S.readRecord();
  assert(back.version === 1 && back.items.length === 1 && back.items[0].item === addr('lionhead') && back.problems.length === 1 && back.problems[0].code === 'crowded',
    `readRecord reads it back; got ${show(back)}`);
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert(raw.version === 1 && Array.isArray(raw.items) && Array.isArray(raw.problems) && Number.isInteger(raw.dropped), `the file is { version, items, problems, dropped }; got keys ${show(Object.keys(raw))}`);
});

test('AS12 [Decision 8, AC4 "at least the last 30 days"]: prune keeps every line last tried within 30 days and drops older ones, which don\'t count in dropped', () => {
  const { S } = fresh();
  const now = T0 + 40 * DAY;
  let r = S.readRecord();
  r = S.addResult(r, answerItem(addr('day-41')), { via: 'arrival', list: null, at: iso(now - 41 * DAY) });
  r = S.addResult(r, answerItem(addr('day-31')), { via: 'arrival', list: null, at: iso(now - 31 * DAY) });
  r = S.addResult(r, answerItem(addr('day-29')), { via: 'arrival', list: null, at: iso(now - 29 * DAY) });
  // First tried 35 days ago, tried again 1 day ago: kept, by its lastTriedAt.
  r = S.addResult(r, rankSkip(addr('retried')), { via: 'sweep', list: HEADER, at: iso(now - 35 * DAY) });
  r = S.addResult(r, rankSkip(addr('retried')), { via: 'sweep', list: HEADER, at: iso(now - 1 * DAY) });
  const p = S.prune(r, now);
  const kept = p.items.map((x) => x.item).sort();
  assert(show(kept) === show([addr('day-29'), addr('retried')].sort()), `kept: tried within 30 days; got ${show(kept)}`);
  assert(p.dropped === 0, `lines past 30 days are dropped without counting in dropped; got ${p.dropped}`);
});

test('AS13 [Decision 8, owner question 3]: prune caps the record at 20,000 lines; past that the oldest skipped lines go first, each counted in dropped', () => {
  const { S } = fresh();
  const now = T0;
  const items = [];
  // 6 adopted lines older than every skipped line, then 20,000 - 6 + 5 skipped lines: 20,005 in all.
  for (let i = 0; i < 6; i++) items.push({ ...lineOf(answerItem(addr(`adopted-${i}`)), 'arrival', null, now - 20 * DAY + i) });
  for (let i = 0; i < 20000 - 6 + 5; i++) items.push({ ...lineOf(rankSkip(addr(`skip-${String(i).padStart(5, '0')}`)), 'sweep', HEADER, now - 10 * DAY + i * 1000) });
  items.sort((a, b) => (a.firstAt < b.firstAt ? 1 : a.firstAt > b.firstAt ? -1 : a.item < b.item ? -1 : 1));
  const p = S.prune({ version: 1, items, problems: [], dropped: 0 }, now);
  assert(p.items.length === 20000, `the cap: 20,000 lines; got ${p.items.length}`);
  assert(p.dropped === 5, `five dropped, each counted; got ${p.dropped}`);
  const adopted = p.items.filter((x) => x.outcome === 'adopted').length;
  assert(adopted === 6, `the older adopted lines stay: skipped lines go first; ${adopted} of 6 kept`);
  const gone = ['skip-00000', 'skip-00001', 'skip-00002', 'skip-00003', 'skip-00004'].map((d) => addr(d));
  assert(gone.every((g) => !p.items.some((x) => x.item === g)), 'the five oldest skipped lines are the ones dropped');
});

test('AS14 [Decision 8]: past the skipped lines, the cap drops the oldest of the rest', () => {
  const { S } = fresh();
  const now = T0;
  const items = [];
  // 2 skipped lines (the newest of all) and 20,001 adopted ones: 20,003 in all, three over the cap.
  for (let i = 0; i < 2; i++) items.push(lineOf(rankSkip(addr(`skip-${i}`)), 'sweep', HEADER, now - DAY + i));
  for (let i = 0; i < 20001; i++) items.push(lineOf(answerItem(addr(`a-${String(i).padStart(5, '0')}`)), 'arrival', null, now - 5 * DAY + i * 1000));
  items.sort((a, b) => (a.firstAt < b.firstAt ? 1 : a.firstAt > b.firstAt ? -1 : a.item < b.item ? -1 : 1));
  const p = S.prune({ version: 1, items, problems: [], dropped: 2 }, now);
  assert(p.items.length === 20000 && p.dropped === 5, `20,003 lines → 20,000, three more dropped on top of the two before; got ${p.items.length} lines, dropped ${p.dropped}`);
  assert(!p.items.some((x) => x.outcome === 'skipped'), 'the two skipped lines went first, though they were the newest');
  assert(!p.items.some((x) => x.item === addr('a-00000')) && p.items.some((x) => x.item === addr('a-00001')), 'then the oldest adopted line, and only it');
});

test('AS15 [Decision 8]: addProblem collapses a problem of the same code and words (lastAt, tries); prune keeps problems 30 days, at most 200', () => {
  const { S } = fresh();
  let r = S.readRecord();
  r = S.addProblem(r, { code: 'crowded', words: 'second 1700000000 was crowded' }, { at: iso(T0) });
  r = S.addProblem(r, { code: 'crowded', words: 'second 1700000000 was crowded' }, { at: iso(T0 + 3600e3) });
  assert(r.problems.length === 1, `same code and words: one problem; got ${show(r.problems)}`);
  const p0 = r.problems[0];
  assert(p0.code === 'crowded' && p0.words === 'second 1700000000 was crowded' && p0.firstAt === iso(T0) && p0.lastAt === iso(T0 + 3600e3) && p0.tries === 2,
    `{ code, words, firstAt, lastAt, tries }; got ${show(p0)}`);
  r = S.addProblem(r, { code: 'crowded', words: 'second 1700000001 was crowded' }, { at: iso(T0 + 3600e3) });
  assert(r.problems.length === 2, 'other words: a second problem');
  const now = T0 + 40 * DAY;
  let q = { version: 1, items: [], problems: [], dropped: 0 };
  q = S.addProblem(q, { code: 'adopt-failed', words: 'old' }, { at: iso(now - 31 * DAY) });
  for (let i = 0; i < 205; i++) q = S.addProblem(q, { code: 'crowded', words: `w${i}` }, { at: iso(now - DAY + i * 1000) });
  const pr = S.prune(q, now);
  assert(!pr.problems.some((x) => x.words === 'old'), 'a problem last seen 31 days ago is dropped');
  assert(pr.problems.length === 200, `at most 200 problems; got ${pr.problems.length}`);
});

test('AS16 [Decision 9]: writeStatus and readStatus round-trip status.json, 0600; with none, readStatus answers null', () => {
  const { S, dir } = fresh();
  assert(S.readStatus() === null, `no status.json: null; got ${show(S.readStatus())}`);
  const st = { version: 1, startedAt: iso(T0), seenAt: iso(T0), connected: true, watching: [HEADER], lastArrivalAt: null, lastSweep: null, sweepRunning: false, nextSweepDueAt: iso(T0 + 3600e3), queued: 0, dropped: 0, problem: null };
  S.writeStatus(st);
  const file = path.join(dir, 'status.json');
  assert(fs.existsSync(file) && modeOf(file) === 0o600, 'status.json in the folder, 0600');
  const back = S.readStatus();
  assert(back && back.connected === true && show(back.watching) === show([HEADER]) && back.nextSweepDueAt === iso(T0 + 3600e3), `got ${show(back)}`);
});

test('AS17 [Decision 2, Implementation notes]: the folder is AUTO_ADOPT_STATE_DIR, else /var/lib/brainstorm/auto-adopt; store.js requires only fs, path and tagging-edges\' state.js, and writes through its writeAtomic', () => {
  load();
  const src = fs.readFileSync(STORE, 'utf8');
  assert(src.includes('AUTO_ADOPT_STATE_DIR') && src.includes('/var/lib/brainstorm/auto-adopt'), 'store.js names AUTO_ADOPT_STATE_DIR and the default /var/lib/brainstorm/auto-adopt');
  const reqs = [...src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
  const other = reqs.filter((r) => !['fs', 'path', 'node:fs', 'node:path'].includes(r) && !/tagging-edges\/state(\.js)?$/.test(r));
  assert(other.length === 0, `only fs, path and src/pipeline/tagging-edges/state.js; also requires ${show(other)}`);
  assert(/writeAtomic/.test(src), 'every write goes through writeAtomic');
});

// ─── review round 1 (ADR Amendment 2) ────────────────────────────────────────────────────────────────────────────
const alreadyAdopted = (ref) => answerItem(ref, { outcome: 'skipped', reason: 'already-adopted', detail: `already-adopted: ${ref} is already an element of the concept` });

test('AS18 [Amendment 2.4, review N2]: an already-adopted answer for an item whose newest line is adopted repeats that line — lastTriedAt and tries move, nothing else, and no line is added; after any other newest line it starts a line, as before', () => {
  const { S } = fresh();
  const ref = addr('lionhead');
  const a = answerItem(ref);
  let r = S.addResult(S.readRecord(), a, { via: 'arrival', list: null, at: iso(T0) });
  r = S.addResult(r, alreadyAdopted(ref), { via: 'sweep', list: HEADER, at: iso(T0 + 3600e3) });
  assert(r.items.length === 1, `a sweep answering already-adopted for an item recorded adopted adds no line; got ${r.items.length}: ${show(r.items.map((x) => [x.outcome, x.reason, x.tries]))}`);
  r = S.addResult(r, alreadyAdopted(ref), { via: 'sweep', list: HEADER, at: iso(T0 + 7200e3) });
  assert(r.items.length === 1, `nor does the next sweep's; got ${show(r.items.map((x) => [x.outcome, x.reason, x.tries]))}`);
  const l = r.items[0];
  assert(l.tries === 3 && l.lastTriedAt === iso(T0 + 7200e3) && l.firstAt === iso(T0), `the adopted line's tries and lastTriedAt are updated, firstAt kept; got ${show(l)}`);
  const kept = { outcome: 'adopted', reason: null, path: 'own-element', element: a.element, externalSource: a.externalSource, change: a.change.id, author: AVI };
  for (const [k, v] of Object.entries(kept)) assert(show(l[k]) === show(v), `the line still records the adoption: ${k} ${show(v)}; got ${show(l[k])}`);
  // Only an adopted newest line absorbs it: an item last recorded as a rank skip (adopted by hand meanwhile) gets a line.
  const s2 = addr('satin');
  let q = S.addResult(S.readRecord(), rankSkip(s2), { via: 'sweep', list: HEADER, at: iso(T0) });
  q = S.addResult(q, alreadyAdopted(s2), { via: 'sweep', list: HEADER, at: iso(T0 + 3600e3) });
  assert(q.items.length === 2 && q.items[0].reason === 'already-adopted', `after a rank-skip line, already-adopted starts a new line; got ${show(q.items.map((x) => [x.outcome, x.reason]))}`);
  q = S.addResult(q, alreadyAdopted(s2), { via: 'sweep', list: HEADER, at: iso(T0 + 7200e3) });
  assert(q.items.length === 2 && q.items[0].tries === 2, `and repeats of it collapse into it, as any repeated skip does; got ${show(q.items.map((x) => [x.outcome, x.reason, x.tries]))}`);
});

test('AS19 [Amendment 2.4, Decision 8 "Capped" as corrected, review N2]: 10,050 adopted items, each answered already-adopted by a sweep, stay 10,050 lines — none dropped, the newest adoption still first', () => {
  const { S } = fresh();
  const N = 10050;
  const items = [];
  for (let i = 0; i < N; i++) items.push(lineOf(answerItem(addr(`b-${String(i).padStart(5, '0')}`)), 'arrival', null, T0 - 5 * 24 * 3600e3 + i * 1000));
  items.sort((a, b) => (a.firstAt < b.firstAt ? 1 : a.firstAt > b.firstAt ? -1 : a.item < b.item ? -1 : 1));
  let r = { version: 1, items, problems: [], dropped: 0 };
  const newest = items[0].item;
  const at = iso(T0);
  for (let i = 0; i < N; i++) r = S.addResult(r, alreadyAdopted(addr(`b-${String(i).padStart(5, '0')}`)), { via: 'sweep', list: HEADER, at });
  r = S.prune(r, T0 + 1000);
  assert(r.items.length === N, `one line per item acted on: ${N}; got ${r.items.length} (about two per adopted item means the 20,000-line cap is reached at 10,000 adoptions)`);
  assert(r.dropped === 0, `nothing is dropped below the cap; got dropped ${r.dropped}`);
  assert(r.items[0].item === newest && r.items[0].outcome === 'adopted', `the newest adoption is still the first line, not buried under already-adopted lines; got ${show(r.items[0] && [r.items[0].item, r.items[0].outcome, r.items[0].reason])}`);
  assert(r.items.every((x) => x.outcome === 'adopted'), 'every line is the adoption it records');
});

test('AS20 [Amendment 2.6, review N4: story Deviation 3]: a sweepMinutes outside 5–1440 isn\'t a switch — parseSwitch answers null — and an "on" switch.json holding one reads as off', () => {
  const { S, dir } = fresh();
  const text = (m) => JSON.stringify({ version: 1, on: true, sweepMinutes: m, onSince: iso(T0), changedAt: iso(T0), by: { role: 'owner', pubkey: OWNER } });
  for (const m of [0, 4, 1441, 7.5, -60, '60', null]) assert(S.parseSwitch(text(m)) === null, `sweepMinutes ${show(m)}: parseSwitch answers null; got ${show(S.parseSwitch(text(m)))}`);
  for (const m of [5, 1440]) {
    const sw = S.parseSwitch(text(m));
    assert(sw && sw.on === true && sw.sweepMinutes === m, `sweepMinutes ${m} is a switch; got ${show(sw)}`);
  }
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(dir, 'switch.json'), text(0), { mode: 0o600 });
  assert(text(0).split('\n')[0].includes('"on":true'), 'the fixture\'s first line holds "on":true, as the wrapper reads it');
  const sw = S.readSwitch();
  assert(sw.on === false && sw.sweepMinutes === 60 && sw.onSince === null, `read as off, every 60 minutes; got ${show(sw)}`);
});

/** A line as Decision 8 describes it, for the cap fixtures (built here, not by addResult, so 20,000 cost nothing). */
function lineOf(a, via, list, atMs) {
  return {
    item: a.item, author: a.author, via, list, outcome: a.outcome, reason: a.reason, detail: a.detail, path: a.path,
    element: a.element, externalSource: a.externalSource, change: a.change ? a.change.id : null, rank: a.rank,
    firstAt: iso(atMs), lastTriedAt: iso(atMs), tries: 1,
  };
}

// ─── run ─────────────────────────────────────────────────────────────────────────────────────────────────────────
async function run() {
  console.log('\n--- auto-adopt store tests (dlist-watchlist #5 — the switch, the results record, the status) ---');
  let pass = 0, fail = 0;
  const failures = [];
  const before = process.env.AUTO_ADOPT_STATE_DIR;
  try {
    for (const [name, fn] of tests) {
      try { await fn(); console.log(`  PASS  ${name}`); pass++; }
      catch (err) { console.log(`  FAIL  ${name}\n        ${err.message}`); failures.push({ name, message: err.message }); fail++; }
    }
  } finally {
    if (before === undefined) delete process.env.AUTO_ADOPT_STATE_DIR; else process.env.AUTO_ADOPT_STATE_DIR = before;
    if (ROOT) fs.rmSync(ROOT, { recursive: true, force: true });
    ROOT = null;
  }
  console.log(`\nauto-adopt-store: ${pass} passed, ${fail} failed, 0 skipped`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) {
  run().then(({ fail }) => process.exit(fail === 0 ? 0 : 1)).catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { run };
