'use strict';
/**
 * A guard on the offload — story tapestry-lmdb-protocol #4.
 *   Story: engineering-team/stories/tapestry-lmdb-protocol/4-a-guard-on-the-offload.md (Bug; no ADR of its own:
 *          ADR tapestry-lmdb-protocol/0001, Decision 9 and Amendment 2, holds the rule)
 *   Plan:  engineering-team/stories/tapestry-lmdb-protocol/4-a-guard-on-the-offload.test-plan.md
 *   The browser half: tests/brainstorm/offload-guard.spec.js.
 *
 *   G1 — POST /api/tapestry-key/offload refuses the owner, an admin and a direct-local caller: 410, a failure that
 *        says the offload is closed, why, and where to read more (BIBLE §29). Nothing changes.                  [AC1]
 *   G2 — the same for POST /api/tapestry-key/offload-all, on an instance with inline json tags.                 [AC1]
 *   G3 — whatever the body holds, both paths give that refusal, and neither is answered by
 *        POST /api/tapestry-key/:key, which would store the body under the key "offload".                       [AC1]
 *   G4 — who may reach them doesn't change: a visitor is refused 401 and a signed-in stranger 403 before any
 *        handler runs, and the route table keeps both as owner actions.                          [AC1; passes today]
 *   U1 — no file under ui/src calls either route.                                                              [AC2]
 *   U2 — neither the Dashboard nor a node's Overview page has a button that offloads.                           [AC2]
 *   U3 — the Dashboard still reads offload-status and both its counts, and the Overview page still tells an
 *        lmdb: pointer from an inline value.                                                    [AC3; passes today]
 *   U4 — neither page calls an inline tag "still inline".                                                      [AC3]
 *   U5 — both pages say what a backup does with an offloaded tag, and the Overview page puts no ✅ beside one.  [AC3]
 *   R1 — GET offload-status answers as before, and an offloaded tag's entry reads through
 *        GET /api/tapestry-key/:key and /resolve/:key, for a visitor too.                        [AC4; passes today]
 *   R2 — an lmdb: pointer resolves to its stored JSON: resolveValue on the server, resolveJsonValue in the pages.
 *                                                                                                 [AC4; passes today]
 *   D1 — the API reference: both routes answer 410 and no success, still 401 and 403, and say the offload is
 *        closed, pointing at BIBLE §29.                                                                         [AC5]
 *   D2 — README names no "Offload N tags" button and quotes no "still inline".                                 [AC5]
 *   D3 — BIBLE §29 says both routes refuse, no sentence says a button or a route can still move content, and it
 *        keeps the rule and the open question.                                                                  [AC5]
 *   D4 — the wording the ledger row left is taken: the backup clause, and §8's and §29's short forms say "only"
 *        no more; §8 says the routes refuse.                                                                    [AC5]
 *
 * G1–G4 and R1 run the real routes (registerTapestryKeyRoutes) behind the real auth middleware in a child process
 * (test/helpers/offloadGuardChild.js), on an ephemeral loopback port, with the Tapestry LMDB store and the Neo4j
 * driver stubbed: each request's answer comes back with the store writes and the graph writes it caused. The owner
 * and the admin are read from a brainstorm.conf the suite writes. U1–U5 read the pages' source; D1–D4 read the docs.
 * Stack-free: no running instance, no container, no LMDB on disk, no network beyond loopback. No offload runs
 * anywhere but against the child's stubs.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const show = (x) => JSON.stringify(x);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function none(problems) { assert(problems.length === 0, problems.join(`${NL}        `)); }

// ── The routes, in a child ─────────────────────────────────────────────────────────────────────────────────────────

const OFFLOAD = '/api/tapestry-key/offload';
const OFFLOAD_ALL = '/api/tapestry-key/offload-all';
const ROUTES = [['offload', OFFLOAD], ['offload-all', OFFLOAD_ALL]];
/** The refusal's status: the route is there and the action behind it is closed (see the plan's "The refusal"). */
const REFUSAL = 410;
const PUBKEYS = { owner: 'a1'.repeat(32), admin: 'a2'.repeat(32), stranger: 'b9'.repeat(32) };
/** Those the route table lets reach both routes. */
const ADMITTED = ['owner', 'admin', 'local'];
const BODIES = {
  'nothing': undefined,
  'an elementId': { elementId: 'tag-inline' },
  'a data object': { data: { a: 1 } },
  'both': { elementId: 'tag-inline', data: { a: 1 } },
};

const REQUESTS = [];
const ask = (id, method, p, caller, body) => REQUESTS.push({ id, method, path: p, caller, body });
for (const who of ADMITTED) ask(`g1 ${who}`, 'POST', OFFLOAD, who, { elementId: 'tag-inline' });
for (const who of ADMITTED) ask(`g2 ${who}`, 'POST', OFFLOAD_ALL, who, {});
for (const [label, p] of ROUTES) {
  for (const [b, body] of Object.entries(BODIES)) for (const who of ['owner', 'local']) ask(`g3 ${label} ${b} ${who}`, 'POST', p, who, body);
  ask(`g4 ${label} visitor`, 'POST', p, 'visitor', { elementId: 'tag-inline' });
  ask(`g4 ${label} stranger`, 'POST', p, 'stranger', { elementId: 'tag-inline' });
}
ask('r1 status visitor', 'GET', '/api/tapestry-key/offload-status', 'visitor');
ask('r1 status owner', 'GET', '/api/tapestry-key/offload-status', 'owner');
ask('r1 get visitor', 'GET', '/api/tapestry-key/key-offloaded', 'visitor');
ask('r1 resolve visitor', 'GET', '/api/tapestry-key/resolve/key-offloaded', 'visitor');

let CHILD = null;
/** Every request above, answered by the child once: { <id>: { status, body, puts, removes, writes, reads } }. */
function answers() {
  if (CHILD) {
    if (CHILD.error) throw new Error(CHILD.error);
    return CHILD.answers;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'offload-guard-'));
  try {
    const conf = path.join(dir, 'brainstorm.conf');
    fs.writeFileSync(conf, `BRAINSTORM_OWNER_PUBKEY="${PUBKEYS.owner}"${NL}BRAINSTORM_ADMIN_PUBKEYS="${PUBKEYS.admin}"${NL}`);
    const planFile = path.join(dir, 'plan.json');
    fs.writeFileSync(planFile, show({ pubkeys: PUBKEYS, requests: REQUESTS }));
    const env = {
      ...process.env,
      BRAINSTORM_CONF_PATH: conf,
      TAPESTRY_SETTINGS_PATH: path.join(dir, 'no-settings.json'),
      BRAINSTORM_BASE_DIR: dir,
      TAPESTRY_LMDB_PATH: path.join(dir, 'lmdb-never-opened'),
    };
    const r = spawnSync(process.execPath, [path.join(__dirname, 'helpers', 'offloadGuardChild.js'), planFile], { cwd: ROOT, env, encoding: 'utf8', timeout: 90000, maxBuffer: 16 * 1024 * 1024 });
    const line = (r.stdout || '').split(NL).find((l) => l.startsWith('RESULT:'));
    if (!line) CHILD = { error: `the offload-guard child printed no result (exit ${r.status}${r.signal ? `, ${r.signal}` : ''}): ${(r.stderr || '').slice(-800)}` };
    else {
      const out = JSON.parse(line.slice('RESULT:'.length));
      CHILD = out.error ? { error: `the offload-guard child failed: ${String(out.error).slice(0, 800)}` } : { answers: out.answers };
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return answers();
}
function answer(id) {
  const a = answers()[id];
  assert(a, `no answer was recorded for "${id}"`);
  return a;
}

const textOf = (body) => (typeof body === 'string' ? body : show(body === undefined ? null : body));
/** Problems with `a` as the refusal: 410, success false, and it says closed, why (content can be lost), BIBLE §29. */
function notRefusal(a, label) {
  const p = [];
  if (a.status !== REFUSAL) p.push(`answered ${a.status}, not ${REFUSAL}`);
  if (!a.body || typeof a.body !== 'object' || a.body.success !== false) p.push(`its body is not a failure ({ success: false }): ${textOf(a.body).slice(0, 240)}`);
  const t = textOf(a.body);
  if (!/closed/i.test(t)) p.push('it doesn\'t say the offload is closed');
  if (!/\blos(e|es|ing|s|t)\b/i.test(t)) p.push('it doesn\'t say why: the offload can lose a node\'s content');
  if (!/BIBLE(\.md)?\s*§\s*29\b/.test(t)) p.push('it doesn\'t say where to read more (BIBLE §29)');
  return p.length ? [`${label}: ${p.join('; ')}`] : [];
}
/** Problems if `a` changed the store or the graph. */
function changed(a, label) {
  const p = [];
  if (a.puts.length) p.push(`the store was written: ${show(a.puts)}`);
  if (a.removes.length) p.push(`a store entry was removed: ${show(a.removes)}`);
  if (a.writes.length) p.push(`the graph was written: ${show(a.writes.map((w) => w.slice(0, 80)))}`);
  return p.length ? [`${label}: ${p.join('; ')}`] : [];
}

// POST /api/tapestry-key/:key is owner-only since ADR graph-operations-first-slice/0125 (Amendment 1, item 2), and it
// matches both paths, whose own entries stay owner actions: the strictest match wins, so the central check refuses an
// admin 403 before the closed handler answers.
function adminRefused(a, label) {
  const p = [];
  if (a.status !== 403) p.push(`answered ${a.status}, not 403 (the central check: owner-only since ADR 0125)`);
  if (!a.body || a.body.success !== false) p.push(`its body is not a failure: ${textOf(a.body).slice(0, 240)}`);
  if (a.reads.length) p.push('a handler ran');
  return p.length ? [`${label}: ${p.join('; ')}`] : [];
}

test('G1 [AC1]: POST /api/tapestry-key/offload refuses the owner and a direct-local caller alike: 410, a failure saying the offload is closed, why, and BIBLE §29, and an admin 403 at the central check; the tag keeps its value and the store gains nothing', () => {
  const p = [];
  for (const who of ADMITTED) {
    const a = answer(`g1 ${who}`);
    p.push(...(who === 'admin' ? adminRefused(a, `offload, ${who}`) : notRefusal(a, `offload, ${who}`)), ...changed(a, `offload, ${who}`));
  }
  none(p);
});

test('G2 [AC1]: POST /api/tapestry-key/offload-all refuses the owner and a direct-local caller alike, and an admin 403 at the central check, with inline json tags on the instance, and changes nothing', () => {
  const p = [];
  for (const who of ADMITTED) {
    const a = answer(`g2 ${who}`);
    p.push(...(who === 'admin' ? adminRefused(a, `offload-all, ${who}`) : notRefusal(a, `offload-all, ${who}`)), ...changed(a, `offload-all, ${who}`));
  }
  none(p);
});

test('G3 [AC1]: whatever the body holds (nothing, an elementId, a data object, both), both paths give the refusal and change nothing; neither is answered by POST /api/tapestry-key/:key', () => {
  const p = [];
  for (const [label] of ROUTES) {
    for (const b of Object.keys(BODIES)) {
      for (const who of ['owner', 'local']) {
        const a = answer(`g3 ${label} ${b} ${who}`);
        const at = `${label}, body ${b}, ${who}`;
        p.push(...notRefusal(a, at), ...changed(a, at));
        if (a.puts.some((x) => x.key === 'offload' || x.key === 'offload-all')) p.push(`${at}: answered by POST /api/tapestry-key/:key, which stored the body under the key "${label}"`);
      }
    }
  }
  none(p);
});

test('G4 [AC1, passes today]: a visitor is refused 401 and a signed-in stranger 403 on both routes, before any handler runs; the route table keeps both as owner actions, which resolve owner-only since ADR 0125', () => {
  const p = [];
  for (const [label, route] of ROUTES) {
    const v = answer(`g4 ${label} visitor`);
    const s = answer(`g4 ${label} stranger`);
    if (v.status !== 401) p.push(`${label}: a visitor got ${v.status}, not 401`);
    if (s.status !== 403) p.push(`${label}: a signed-in stranger got ${s.status}, not 403`);
    for (const [who, a] of [['visitor', v], ['stranger', s]]) {
      if (a.reads.length || a.puts.length || a.removes.length || a.writes.length) p.push(`${label}: a handler ran for the ${who}`);
    }
    const { ROUTE_ACCESS, resolveRouteAccess } = require(path.join(ROOT, 'src/middleware/routeAccess.js'));
    const entry = ROUTE_ACCESS[`POST ${route}`];
    if (!entry || entry.access !== 'owner') p.push(`the route table's entry for POST ${route} is ${show(entry)}, not an owner action`);
    if (resolveRouteAccess('POST', route) !== 'owner-only') p.push(`POST ${route} resolves to ${resolveRouteAccess('POST', route)}, not owner-only (POST /api/tapestry-key/:key matches it)`);
  }
  none(p);
});

// ── The pages, by their source ─────────────────────────────────────────────────────────────────────────────────────

const PAGES = { 'the Dashboard': 'ui/src/pages/Dashboard.jsx', 'a node\'s Overview page': 'ui/src/pages/nodes/NodeOverview.jsx' };
/** A call to either offload route, and not to offload-status. */
const OFFLOAD_CALL = /\/api\/tapestry-key\/offload(?:-all)?(?![\w-])/;
const lineAt = (src, i) => src.slice(0, i).split(NL).length;
function uiSources(dir = path.join(ROOT, 'ui/src'), out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) uiSources(f, out);
    else if (/\.(jsx?|tsx?|mjs)$/.test(e.name)) out.push(f);
  }
  return out;
}

test('U1 [AC2]: no file under ui/src calls POST /api/tapestry-key/offload or /offload-all', () => {
  const p = [];
  for (const f of uiSources()) {
    fs.readFileSync(f, 'utf8').split(NL).forEach((line, i) => { if (OFFLOAD_CALL.test(line)) p.push(`${path.relative(ROOT, f)}:${i + 1} calls an offload route`); });
  }
  none(p);
});

test('U2 [AC2]: neither the Dashboard nor a node\'s Overview page has a button that offloads', () => {
  const p = [];
  for (const [page, rel] of Object.entries(PAGES)) {
    const src = read(rel);
    for (const m of src.matchAll(/<button\b[\s\S]*?<\/button>/g)) {
      if (/offload/i.test(m[0])) p.push(`${page} (${rel}:${lineAt(src, m.index)}) has a button that offloads`);
    }
  }
  none(p);
});

test('U3 [AC3, passes today]: the Dashboard still reads offload-status and counts inline and offloaded tags, and the Overview page still tells an lmdb: pointer from an inline value', () => {
  const d = read(PAGES['the Dashboard']);
  const o = read(PAGES['a node\'s Overview page']);
  const p = [];
  if (!/['"`]\/api\/tapestry-key\/offload-status['"`]/.test(d)) p.push('the Dashboard no longer reads /api/tapestry-key/offload-status');
  if (!/\.inline\b/.test(d) || !/\.offloaded\b/.test(d)) p.push('the Dashboard no longer reads both counts, .inline and .offloaded');
  if (!/['"`]lmdb:['"`]/.test(o)) p.push('a node\'s Overview page no longer tells an lmdb: pointer from an inline value');
  none(p);
});

test('U4 [AC3]: neither page calls an inline json tag "still inline"', () => {
  const p = [];
  for (const [page, rel] of Object.entries(PAGES)) {
    read(rel).split(NL).forEach((line, i) => { if (/still inline/i.test(line)) p.push(`${page} (${rel}:${i + 1}) says "still inline"`); });
  }
  none(p);
});

test('U5 [AC3]: both pages say what a backup does with an offloaded tag, and a node\'s Overview page puts no ✅ beside one', () => {
  const p = [];
  for (const [page, rel] of Object.entries(PAGES)) if (!/backup/i.test(read(rel))) p.push(`${page} (${rel}) says nothing about a backup`);
  const rel = PAGES['a node\'s Overview page'];
  read(rel).split(NL).forEach((line, i) => { if (/✅/.test(line) && /offload|lmdb/i.test(line)) p.push(`${rel}:${i + 1} shows ✅ beside the offloaded state`); });
  none(p);
});

// ── Reads of an offloaded tag ──────────────────────────────────────────────────────────────────────────────────────

test('R1 [AC4, passes today]: GET offload-status answers as before, and an offloaded tag\'s entry reads through GET /api/tapestry-key/:key and /resolve/:key, for a visitor too', () => {
  const p = [];
  for (const id of ['r1 status visitor', 'r1 status owner']) {
    const a = answer(id);
    const d = a.body && a.body.data;
    if (a.status !== 200 || !a.body || a.body.success !== true || !d || d.inline !== 482 || d.offloaded !== 3 || d.total !== 485) {
      p.push(`${id}: expected 200 { inline: 482, offloaded: 3, total: 485 }; got ${a.status} ${textOf(a.body).slice(0, 200)}`);
    }
  }
  const g = answer('r1 get visitor');
  if (g.status !== 200 || !g.body || g.body.success !== true || (((g.body.data || {}).data || {}).word || {}).slug !== 'fixture-offloaded') {
    p.push(`GET /api/tapestry-key/key-offloaded: expected the stored entry; got ${g.status} ${textOf(g.body).slice(0, 200)}`);
  }
  const v = answer('r1 resolve visitor');
  if (v.status !== 200 || !v.body || v.body.success !== true || v.body.source !== 'lmdb' || (((v.body.data || {}).data || {}).word || {}).slug !== 'fixture-offloaded') {
    p.push(`GET /api/tapestry-key/resolve/key-offloaded: expected the stored entry, from the LMDB; got ${v.status} ${textOf(v.body).slice(0, 200)}`);
  }
  none(p);
});

test('R2 [AC4, passes today]: an lmdb: pointer resolves to its stored JSON, through resolveValue on the server and resolveJsonValue in the pages', async () => {
  const STORE = require.resolve(path.join(ROOT, 'src/lib/tapestry-store'));
  const RESOLVE = require.resolve(path.join(ROOT, 'src/lib/tapestry-resolve'));
  const saved = { [STORE]: require.cache[STORE], [RESOLVE]: require.cache[RESOLVE] };
  const savedFetch = globalThis.fetch;
  const ENTRY = { updatedAt: 1764806400, rebuiltFrom: 'offload', data: { word: { slug: 'fixture-offloaded', wordTypes: ['word'] } } };
  try {
    const refuse = async () => { throw new Error('R2 writes nothing to the store'); };
    require.cache[STORE] = { id: STORE, filename: STORE, loaded: true, exports: { get: (k) => (k === 'key-offloaded' ? ENTRY : null), put: refuse, remove: refuse } };
    delete require.cache[RESOLVE];
    const { resolveValue } = require(RESOLVE);
    const s = resolveValue('lmdb:key-offloaded');
    assert(s && s.word && s.word.slug === 'fixture-offloaded', `resolveValue('lmdb:key-offloaded') gives ${show(s)}, not the stored JSON`);
    assert(resolveValue('{"a":1}') === '{"a":1}', 'resolveValue gives an inline value back as it is');

    const calls = [];
    globalThis.fetch = async (url) => { calls.push(String(url)); return { json: async () => ({ success: true, data: ENTRY }) }; };
    const { resolveJsonValue } = await import(pathToFileURL(path.join(ROOT, 'ui/src/utils/lmdb.js')).href);
    const u = await resolveJsonValue('lmdb:key-offloaded');
    assert(calls.length === 1 && calls[0] === '/api/tapestry-key/key-offloaded', `resolveJsonValue reads the entry from GET /api/tapestry-key/key-offloaded; it fetched ${show(calls)}`);
    assert(u && u.word && u.word.slug === 'fixture-offloaded', `resolveJsonValue('lmdb:key-offloaded') gives ${show(u)}, not the stored JSON`);
  } finally {
    globalThis.fetch = savedFetch;
    for (const [p, e] of Object.entries(saved)) { if (e === undefined) delete require.cache[p]; else require.cache[p] = e; }
  }
});

// ── The docs ───────────────────────────────────────────────────────────────────────────────────────────────────────

test('D1 [AC5]: the API reference says both routes refuse: 410 and no success answer, still 401 and 403, and the offload is closed (BIBLE §29)', () => {
  const yaml = require('js-yaml');
  const doc = yaml.load(read('src/api/openapi.yaml'));
  const p = [];
  for (const [, route] of ROUTES) {
    const op = doc && doc.paths && doc.paths[route] && doc.paths[route].post;
    if (!op) { p.push(`the API reference has no POST ${route}`); continue; }
    const codes = Object.keys(op.responses || {}).map(String);
    if (!codes.includes(String(REFUSAL))) p.push(`POST ${route} doesn't document ${REFUSAL}`);
    const ok = codes.filter((c) => /^2/.test(c));
    if (ok.length) p.push(`POST ${route} still documents a success answer (${ok.join(', ')})`);
    for (const c of ['401', '403']) if (!codes.includes(c)) p.push(`POST ${route} no longer documents ${c}`);
    const words = [op.summary, op.description, ((op.responses || {})[String(REFUSAL)] || {}).description].filter(Boolean).join(' ');
    if (!/closed/i.test(words)) p.push(`POST ${route} doesn't say the offload is closed`);
    if (!/BIBLE(\.md)?\s*§\s*29\b/.test(words)) p.push(`POST ${route} doesn't point at BIBLE §29`);
  }
  none(p);
});

test('D2 [AC5]: README\'s install guide names no "Offload N tags" button and quotes no "still inline"', () => {
  const r = read('README.md');
  const p = [];
  if (/Offload N tags/i.test(r)) p.push('README still names the Dashboard\'s "Offload N tags" button');
  r.split(NL).forEach((line, i) => { if (/still inline/i.test(line)) p.push(`README.md:${i + 1} still quotes "still inline"`); });
  none(p);
});

const bible = () => read('BIBLE.md');
/** BIBLE section n's text, from its `## n.` heading to the next `## ` heading. */
function section(n) {
  const text = bible();
  const i = text.search(new RegExp(`^## ${n}\\. `, 'm'));
  assert(i >= 0, `BIBLE.md has no "## ${n}." heading`);
  const rest = text.slice(i);
  const j = rest.slice(1).search(/^## /m);
  return j < 0 ? rest : rest.slice(0, j + 1);
}
const paragraphs = (s) => s.split(/\n\s*\n/);
const sentences = (s) => s.split(/(?<=[.!?])\s+/);

test('D3 [AC5]: BIBLE §29 says both routes refuse, no sentence in it says a button or a route can still move content, and it keeps the rule and the open question', () => {
  const s = section(29);
  const p = [];
  for (const [re, said] of [
    [/two buttons do/i, '"two buttons do"'],
    [/can call both routes/i, '"can call both routes"'],
    [/can still move/i, '"can still move"'],
    [/four places write to the store/i, '"four places write to the store"'],
    [/The offload breaks it/i, '"The offload breaks it"'],
  ]) if (re.test(s)) p.push(`§29 still says ${said}`);
  if (!sentences(s).some((x) => /offload/i.test(x) && /\brefuse/i.test(x))) p.push('no sentence in §29 says the offload routes refuse');
  if (!/don['’]t offload/i.test(s)) p.push('§29 no longer states the rule ("Don\'t offload")');
  const at = s.search(/^### Deliberately open/m);
  if (at < 0) p.push('§29 has no "Deliberately open" list');
  else if (!/offload/i.test(s.slice(at))) p.push('what the offload becomes is no longer on §29\'s open list');
  none(p);
});

test('D4 [AC5]: the wording the ledger row left is taken: the backup clause, and the short forms say "only" no more (§8, §29); §8 says the routes refuse and points at §29', () => {
  const s29 = section(29);
  const p = [];
  if (!s29.includes('whose `json` tag was inline when the backup was made')) p.push('§29\'s backup clause is not the review\'s wording: "a backup has the JSON of each node whose `json` tag was inline when the backup was made, as it was then"');
  if (/a backup made before the offload has the JSON of each node the graph then held/i.test(s29)) p.push('§29 still says a backup made before the offload has the JSON of each node the graph then held');
  if (/only whole copy/i.test(s29)) p.push('§29 still calls an offloaded entry "the content\'s only whole copy"');
  const p8 = paragraphs(section(8)).filter((x) => /offload/i.test(x));
  if (!p8.length) p.push('§8 no longer mentions the offload');
  if (p8.some((x) => /only a signed letter in its own relay holds that content whole/i.test(x))) p.push('§8 still says only a signed letter in its own relay holds the content whole');
  if (p8.length && !p8.some((x) => /offload/i.test(x) && /\brefuse/i.test(x))) p.push('§8 doesn\'t say the offload routes refuse');
  if (p8.length && !p8.some((x) => /§\s*29\b/.test(x))) p.push('§8\'s offload text no longer points at §29');
  none(p);
});

async function run() {
  console.log(`${NL}=== offload-guard (tapestry-lmdb-protocol #4) ===`);
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const [name, fn] of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass++;
    } catch (err) {
      console.log(`  FAIL  ${name}${NL}        ${err.message}`);
      failures.push({ name, message: err.message });
      fail++;
    }
  }
  console.log(`${NL}offload-guard: ${pass} passed, ${fail} failed, 0 skipped`);
  return { pass, fail, failures, skipped: 0 };
}

module.exports = { run };

if (require.main === module) {
  run().then((r) => { process.exitCode = r.fail ? 1 : 0; }, (e) => { console.error(e); process.exitCode = 1; });
}
