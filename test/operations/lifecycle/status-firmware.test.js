'use strict';
/**
 * lifecycle status's firmware part, counted by the node at each header's address from either install — run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.md
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0069-status-counts-firmware-by-either-install.md
 *   Plan:  engineering-team/stories/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.test-plan.md
 *
 * Stack-free. Status's real firmware part runs in a child whose Neo4j driver and graph seam answer from a cypher-engine
 * graph (seedFirmwareFixtures.statusFirmware), over four graphs: SEEDED, an empty graph after one real lifecycle
 * seed-firmware run over a copy of firmware/active; TODAYS, today's signed install (todaysGraph over the oracle); EMPTY;
 * and NO_DOG, SEEDED with dog's header removed. The same child asks the writes' guard, _concepts.supersetsOf.
 *
 *   FS1  seeded from files: all, every concept in the graph, none missing, none labelled NostrEvent, installedBy seed-firmware,
 *        installedVersion 1.0.0; the note's first sentence says so and a later one names GET /api/ready
 *   FS2  today's signed install: all, every header labelled NostrEvent, installedBy install, installedVersion null; the note says
 *        it records no version and names the version carried
 *   FS3  an empty graph: none, every slug missing, installedBy and installedVersion null; the note names seed-firmware
 *   FS4  seeded, then dog's header removed: some, missing ['dog'], the note names dog
 *   FS5  status and the guard agree: present slugs have a superset; on the empty graph, and for word once removed, the
 *        guard refuses not-installed. The guard asks only the slugs code names, each in the installed-firmware reader's
 *        kernel table (story graph-operations-first-slice #93, ADR 0093 Decision 2), so dog, which isn't one, is left to
 *        FS4
 *   FS6  one label match: _concepts exports FIRMWARE_HEADER_LABELS and firmwareHeadersIn; supersetsOf builds its
 *        query from the constant
 *   FS7  the schema: withLetters, installedBy and installedVersion declared; the old "counting the headers a letter
 *        backs" gone; every answer above validates against the declared part
 *   FS8 to FS15  review round 1's findings (see each test)
 *   FS16 seeded, then each header given a letter as export nostr records one (id, created_at, sentTo, sentIds, and no
 *        NostrEvent label): all, withLetters 0, and the note says the headers have no NostrEvent label, never that
 *        they have no letter or wait to be signed; withLetters', installed's, installedBy's and the operation's
 *        descriptions say the NostrEvent label where they once said a letter
 */

const F = require('../../helpers/seedFirmwareFixtures');
const S = require('../../helpers/graphOpsSuite');

const { assert, show, TA, ROOT } = F;
const path = require('path');
const { test, run } = S.makeSuite('operations: lifecycle status — the firmware part counts firmware concepts by the node at each address, from either install');

const STATUS_FILE = path.join(ROOT, 'src/operations/catalog/lifecycle/status.js');
const CONCEPTS_FILE = path.join(ROOT, 'src/operations/catalog/graph/_concepts.js');
const MANIFEST = require(path.join(F.ACTIVE, 'manifest.json'));
const SLUGS = MANIFEST.concepts.map((c) => c.slug);
const GUARDED = ['concept-header', 'superset', 'set', 'word', 'graph'];

let FA = null;
const firmwareA = () => { if (!FA) FA = F.copyFirmware({}, { label: 'status-firmware-fa-' }); return FA; };

let SEEDED = null;
function seeded() {
  if (SEEDED) return SEEDED;
  F.needDecl();
  const a = F.runSeed({ firmwareDir: firmwareA(), label: 'status-firmware-seed-', requests: [F.seed('seed', 'owner')] });
  const d = F.data(a, 'seed');
  assert(F.countOf(d, 'added') > 0, `the seed run installed the firmware; got ${show(d.counts)}`);
  SEEDED = a.state();
  return SEEDED;
}
function without(slug) {
  const s = JSON.parse(JSON.stringify(seeded()));
  const h = s.nodes.find((n) => n.props && n.props.uuid === `39998:${TA}:${slug}`);
  assert(h, `the seeded graph has ${slug}'s header`);
  s.nodes = s.nodes.filter((n) => n !== h);
  s.rels = s.rels.filter((r) => r.from !== h.eid && r.to !== h.eid);
  return s;
}
const withoutDog = () => without('dog');
const OUTS = {};
function statusOf(name) {
  if (OUTS[name]) return OUTS[name];
  const make = { seeded, todays: async () => F.todaysGraph(await F.oracle(firmwareA())), empty: F.emptyGraph, noDog: withoutDog, noWord: () => without('word') }[name];
  OUTS[name] = Promise.resolve(make()).then((st) => F.statusFirmware(st, { firmwareDir: firmwareA(), supersets: GUARDED }));
  return OUTS[name];
}
const firstSentence = (note) => String(note || '').split(/(?<=\.)\s+/)[0];

test('FS1 [AC2, AC3, AC4]: seeded from files: all, every concept in the graph, none missing, none labelled NostrEvent, installedBy seed-firmware, installedVersion 1.0.0, and a note that says so', async () => {
  const { part: p } = await statusOf('seeded');
  assert(p.known === true && p.version === '1.0.0' && p.concepts === SLUGS.length, `the version carried and the concepts counted; got ${show({ version: p.version, concepts: p.concepts })}`);
  assert(p.installed === 'all' && p.conceptsInGraph === p.concepts && Array.isArray(p.missing) && p.missing.length === 0,
    `installed all, ${SLUGS.length} of ${SLUGS.length} in the graph, none missing; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.withLetters === 0 && p.installedBy === 'seed-firmware' && p.installedVersion === '1.0.0',
    `withLetters 0, installedBy seed-firmware, installedVersion 1.0.0; got ${show({ withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion })}`);
  assert(p.seeded && p.seeded.version === '1.0.0', `seeded is unchanged beside it; got ${show(p.seeded).slice(0, 200)}`);
  const first = firstSentence(p.note);
  assert(/\binstalled\b/i.test(first) && !/not installed|partly/i.test(first) && first.includes('1.0.0') && /seed-firmware/.test(first),
    `the note's first sentence says firmware 1.0.0 is installed, by seed-firmware; got ${show(p.note)}`);
  const rest = String(p.note).slice(first.length);
  assert(/GET \/api\/ready/.test(rest) && new RegExp(`\\b${SLUGS.length}\\b`).test(rest) && /NostrEvent label/.test(rest),
    `a later sentence says ${SLUGS.length} have no NostrEvent label, naming GET /api/ready; got ${show(p.note)}`);
  // Review round 1, finding 4: the sentence names all three readers that count only the NostrEvent label; the first sentence says
  // when seed-firmware installed it, and the note doesn't give that time twice (finding 5).
  assert(new RegExp(`${SLUGS.length} of the concepts in the graph have no NostrEvent label`).test(rest) && /GET \/api\/firmware\/install-status/.test(rest) && /Firmware Explorer page/.test(rest),
    `the NostrEvent label sentence counts the concepts in the graph and names GET /api/firmware/install-status and the Firmware Explorer page too; got ${show(p.note)}`);
  assert(p.seeded.at && first.includes(p.seeded.at) && String(p.note).split(p.seeded.at).length === 2, `the first sentence holds seeded.at, and the note gives it once; got ${show(p.note)}`);
});

test('FS2 [AC3, AC4]: today\'s signed install: all, every header labelled NostrEvent, installedBy install, installedVersion null; the note says it records no version and names the version carried', async () => {
  const { part: p } = await statusOf('todays');
  assert(p.installed === 'all' && p.conceptsInGraph === p.concepts && p.missing.length === 0, `installed all; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.withLetters === p.concepts && p.installedBy === 'install' && p.installedVersion === null && p.seeded === null,
    `withLetters ${SLUGS.length}, installedBy install, installedVersion null, seeded null; got ${show({ withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion, seeded: p.seeded })}`);
  const first = firstSentence(p.note);
  assert(/\binstalled\b/i.test(first) && !/not installed|partly/i.test(first) && /today's install/.test(first) && /no version/.test(first) && first.includes('1.0.0'),
    `the first sentence says installed, by today's install, which records no version, and names 1.0.0 as carried; got ${show(p.note)}`);
  assert(!/GET \/api\/ready/.test(p.note), `no sentence about headers with no NostrEvent label; got ${show(p.note)}`);
  // Today's install records no version, so the first sentence names none as installed (mutation S37a, rerun after
  // review round 1): the version carried is named only as carried.
  assert(/^Firmware is installed: /.test(first), `the first sentence names no version as installed; got ${show(p.note)}`);
});

test('FS3 [AC2, AC3, AC4]: an empty graph: none, every slug missing, installedBy and installedVersion null; the note says not installed and names lifecycle seed-firmware', async () => {
  const { part: p } = await statusOf('empty');
  assert(p.installed === 'none' && p.conceptsInGraph === 0 && show(p.missing) === show(SLUGS), `none, 0, every slug missing in the manifest's order; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.withLetters === 0 && p.installedBy === null && p.installedVersion === null, `withLetters 0, installedBy and installedVersion null; got ${show({ withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion })}`);
  const first = firstSentence(p.note);
  assert(/not installed/i.test(first) && /lifecycle seed-firmware/.test(first) && first.includes('1.0.0'), `the first sentence says not installed, names the version carried and lifecycle seed-firmware; got ${show(p.note)}`);
});

test('FS4 [AC2, AC4]: seeded, then dog\'s header removed: some, missing [dog], and the note names dog', async () => {
  const { part: p } = await statusOf('noDog');
  assert(p.installed === 'some' && p.conceptsInGraph === p.concepts - 1 && show(p.missing) === show(['dog']), `some, ${SLUGS.length - 1} in the graph, missing [dog]; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, missing: p.missing })}`);
  assert(p.installedBy === 'seed-firmware' && p.installedVersion === '1.0.0', `still put there by seed-firmware; got ${show({ installedBy: p.installedBy, installedVersion: p.installedVersion })}`);
  const first = firstSentence(p.note);
  assert(/partly installed/i.test(first) && /\bdog\b/.test(first), `the first sentence says partly installed and names dog; got ${show(p.note)}`);
  const n = SLUGS.length;
  assert(first.includes(`${n - 1} of its ${n} concepts`) && String(p.note).includes(`${n - 1} of the concepts in the graph have no NostrEvent label`),
    `the counts in words: "${n - 1} of its ${n}" first, then "${n - 1} of the concepts in the graph have no NostrEvent label"; got ${show(p.note)}`);
});

test('FS5 [AC5]: status and the writes\' guard agree: each slug status lists as present has a superset; on the empty graph, and for word once removed, the guard refuses not-installed', async () => {
  const s = await statusOf('seeded');
  for (const slug of GUARDED) {
    assert(!s.part.missing.includes(slug), `status lists ${slug} as present on the seeded graph`);
    assert(s.supersets[slug] && typeof s.supersets[slug].superset === 'string', `supersetsOf finds ${slug}'s superset on the seeded graph; got ${show(s.supersets[slug])}`);
  }
  const e = await statusOf('empty');
  assert(e.part.installed === 'none', 'status says none on the empty graph');
  for (const slug of GUARDED) assert(e.supersets[slug] && e.supersets[slug].code === 'not-installed', `supersetsOf refuses ${slug} not-installed on the empty graph; got ${show(e.supersets[slug])}`);
  const d = await statusOf('noWord');
  for (const slug of GUARDED) {
    const want = slug === 'word' ? 'not-installed' : undefined;
    assert(d.supersets[slug] && d.supersets[slug].code === want && (slug === 'word') === d.part.missing.includes(slug),
      `with word removed, the guard refuses word alone and status lists word alone missing; ${slug}: ${show(d.supersets[slug])}`);
  }
});

test('FS6 [AC1]: one label match: _concepts exports FIRMWARE_HEADER_LABELS and firmwareHeadersIn, and supersetsOf and lock build their queries from the constant', () => {
  const C = require(CONCEPTS_FILE);
  assert(C.FIRMWARE_HEADER_LABELS === 'NostrEvent|TapestryNode', `FIRMWARE_HEADER_LABELS is 'NostrEvent|TapestryNode'; got ${show(C.FIRMWARE_HEADER_LABELS)}`);
  assert(typeof C.firmwareHeadersIn === 'function', '_concepts exports firmwareHeadersIn');
  for (const [name, fn] of [['supersetsOf', C.supersetsOf], ['lock', C.lock], ['firmwareHeadersIn', C.firmwareHeadersIn]]) {
    const src = String(fn);
    assert(src.includes('FIRMWARE_HEADER_LABELS') && !src.includes('NostrEvent|TapestryNode'), `${name} builds its query from FIRMWARE_HEADER_LABELS, with no label union of its own`);
  }
});

test('FS7 [AC2, AC3]: the schema declares withLetters, installedBy and installedVersion, says nothing of counting only the headers a letter backs, and every answer validates', async () => {
  const status = require(STATUS_FILE);
  const fw = status.result.schema.properties.firmware;
  const props = fw.properties;
  for (const k of ['version', 'installed', 'conceptsInGraph', 'concepts', 'missing', 'withLetters', 'installedBy', 'installedVersion', 'seeded', 'note']) assert(props[k], `the firmware part declares ${k}`);
  assert(show(props.installedBy.enum) === show(['seed-firmware', 'install', null]) && props.installedBy.nullable === true, `installedBy: 'seed-firmware' | 'install' | null; got ${show(props.installedBy)}`);
  assert(props.installedVersion.type === 'string' && props.installedVersion.nullable === true, `installedVersion: a nullable string; got ${show(props.installedVersion)}`);
  assert(props.withLetters.type === 'integer', `withLetters: an integer; got ${show(props.withLetters)}`);
  for (const k of ['installed', 'conceptsInGraph', 'missing']) {
    assert(!/a letter backs/.test(props[k].description), `${k}'s description no longer counts only the headers a letter backs; got ${show(props[k].description)}`);
  }
  assert(/either install/i.test(props.installed.description), `installed's description says it counts either install's headers; got ${show(props.installed.description)}`);
  const Ajv = require('ajv');
  const validate = new Ajv({ allErrors: true, strict: false }).compile(fw);
  for (const name of ['seeded', 'todays', 'empty', 'noDog']) {
    const { part, schemaFields } = await statusOf(name);
    assert(validate(part), `${name}'s answer validates against the declared firmware part: ${show(validate.errors)}`);
    // A part's schema allows other properties, so the validation alone can't catch an undeclared key (review round 1,
    // finding 5): every key answered is declared.
    for (const k of Object.keys(part)) assert(props[k], `${name}'s answer key ${k} is declared`);
    assert(schemaFields.includes('installedBy'), 'the child read the same declaration');
  }
});

// ── review round 1 (engineering-team/reviews/graph-operations-first-slice/69-status-says-firmware-installed-by-either-path.md) ──
const headerOf = (slug) => `39998:${TA}:${slug}`;
/** SEEDED, copied, with the nodes at these addresses removed (and their relationships). */
function seededWithout(uuids) {
  const s = JSON.parse(JSON.stringify(seeded()));
  const gone = new Set(s.nodes.filter((n) => n.props && uuids.includes(n.props.uuid)).map((n) => n.eid));
  assert(gone.size === uuids.length, `the seeded graph holds each of ${uuids.length} addresses once; found ${gone.size}`);
  s.nodes = s.nodes.filter((n) => !gone.has(n.eid));
  s.rels = s.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
  return s;
}
const partOf = (st, opts = {}) => F.statusFirmware(st, { firmwareDir: firmwareA(), ...opts }).part;

let FA11 = null;
/** firmware/active with its manifest's version made 1.1.0, and with `extra` a 42nd concept in the manifest. */
const firmware11 = () => { if (!FA11) FA11 = F.copyFirmware({ 'manifest.json': (m) => ({ ...m, version: '1.1.0', concepts: [...m.concepts, { ...m.concepts.find((c) => c.slug === 'dog'), slug: 'zebra' }] }) }, { label: 'status-firmware-11-' }); return FA11; };

test('FS8 [AC3, AC4; finding 1]: the instance carries a newer firmware than seed-firmware installed: version and installedVersion differ, and the first sentence names both and says lifecycle seed-firmware updates it', () => {
  const p = F.statusFirmware(seeded(), { firmwareDir: firmware11() }).part;
  assert(p.version === '1.1.0' && p.installedVersion === '1.0.0' && p.installedBy === 'seed-firmware', `version 1.1.0 carried, 1.0.0 installed by seed-firmware; got ${show({ version: p.version, installedVersion: p.installedVersion, installedBy: p.installedBy })}`);
  assert(p.installed === 'some' && p.concepts === SLUGS.length + 1 && show(p.missing) === show(['zebra']), `counted against the carried firmware: some, ${SLUGS.length + 1} concepts, zebra missing; got ${show({ installed: p.installed, concepts: p.concepts, missing: p.missing })}`);
  const first = firstSentence(p.note);
  assert(first.includes('1.0.0') && first.includes('1.1.0') && /lifecycle seed-firmware updates it to 1\.1\.0/.test(first) && first.includes(`${SLUGS.length} of 1.1.0's ${SLUGS.length + 1} concepts`),
    `the first sentence names 1.0.0 installed and 1.1.0 carried, counts 1.1.0's concepts, and says lifecycle seed-firmware updates it; got ${show(p.note)}`);
  // Every concept of the newer firmware in the graph still isn't nothing to do: 'all' with the versions differing.
  const all = F.statusFirmware(seeded(), { firmwareDir: F.copyFirmware({ 'manifest.json': (m) => ({ ...m, version: '1.1.0' }) }, { label: 'status-firmware-11b-' }) }).part;
  const f2 = firstSentence(all.note);
  assert(all.installed === 'all' && all.version === '1.1.0' && all.installedVersion === '1.0.0' && f2.includes('1.0.0') && f2.includes('1.1.0') && /lifecycle seed-firmware updates it to 1\.1\.0/.test(f2),
    `all, but 1.0.0 installed and 1.1.0 carried: the first sentence names both and says lifecycle seed-firmware updates it; got ${show({ installed: all.installed, note: all.note })}`);
});

test('FS9 [AC4; finding 3]: no assistant key: none, and the note says the instance has no assistant key rather than pointing at seed-firmware', () => {
  const p = partOf(F.emptyGraph(), { noAssistant: true });
  assert(p.installed === 'none' && p.installedBy === null, `none; got ${show({ installed: p.installed, installedBy: p.installedBy })}`);
  const first = firstSentence(p.note);
  assert(/not installed/i.test(first) && /no assistant key/.test(first) && !/seed-firmware installs it/.test(p.note), `the first sentence says not installed and that the instance has no assistant key, not that seed-firmware installs it; got ${show(p.note)}`);
});

test('FS10 [AC3; finding 4]: seeded, then every header removed: none, installedBy and installedVersion null though seeded is still there, and the first sentence says not installed', () => {
  const p = partOf(seededWithout(SLUGS.map(headerOf)));
  assert(p.installed === 'none' && p.conceptsInGraph === 0 && p.installedBy === null && p.installedVersion === null && p.seeded && p.seeded.version === '1.0.0',
    `none, 0, installedBy and installedVersion null, seeded 1.0.0; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, installedBy: p.installedBy, installedVersion: p.installedVersion, seeded: p.seeded && p.seeded.version })}`);
  assert(/^Firmware is not installed/.test(firstSentence(p.note)), `the first sentence says not installed; got ${show(p.note)}`);
});

test('FS11 [AC3; finding 4]: today\'s install, then seed-firmware: installedBy seed-firmware, every header labelled NostrEvent, no sentence about the label', async () => {
  const o = await F.oracle(firmwareA());
  const a = F.runSeed({ state: F.todaysGraph(o), firmwareDir: firmwareA(), label: 'status-firmware-both-', requests: [F.seed('seed', 'owner')] });
  F.data(a, 'seed');
  const p = partOf(a.state());
  assert(p.installed === 'all' && p.withLetters === SLUGS.length && p.installedBy === 'seed-firmware' && p.installedVersion === '1.0.0',
    `all, withLetters ${SLUGS.length}, installedBy seed-firmware, installedVersion 1.0.0; got ${show({ installed: p.installed, withLetters: p.withLetters, installedBy: p.installedBy, installedVersion: p.installedVersion })}`);
  assert(!/no letter|NostrEvent label/.test(p.note), `no sentence about letters or the NostrEvent label; got ${show(p.note)}`);
});

test('FS12 [AC4; finding 4]: twelve headers removed: ten named, then "and 2 more"; ten removed: ten named and no more', () => {
  const twelve = SLUGS.slice(-12);
  const p = partOf(seededWithout(twelve.map(headerOf)));
  const first = firstSentence(p.note);
  assert(show(p.missing) === show(twelve) && first.includes(`missing: ${twelve.slice(0, 10).join(', ')}, and 2 more.`) && !first.includes(twelve[10]),
    `missing lists all twelve; the first sentence names the first ten, then "and 2 more"; got ${show(p.note)}`);
  const ten = SLUGS.slice(-10);
  const q = partOf(seededWithout(ten.map(headerOf)));
  assert(firstSentence(q.note).includes(`missing: ${ten.join(', ')}.`) && !/more/.test(firstSentence(q.note)), `ten removed: ten named, no "more"; got ${show(q.note)}`);
});

test('FS13 [AC4; finding 4]: every header but dog\'s given the NostrEvent label: "1 of the concepts in the graph has no NostrEvent label", and "it" after', () => {
  const s = JSON.parse(JSON.stringify(seeded()));
  for (const n of s.nodes) if (n.props && SLUGS.some((x) => x !== 'dog' && n.props.uuid === headerOf(x)) && !n.labels.includes('NostrEvent')) n.labels.push('NostrEvent');
  const p = partOf(s);
  assert(p.withLetters === SLUGS.length - 1, `withLetters ${SLUGS.length - 1}; got ${p.withLetters}`);
  assert(/1 of the concepts in the graph has no NostrEvent label, so GET \/api\/ready, GET \/api\/firmware\/install-status and the Firmware Explorer page count it missing, whether or not export nostr has signed it, until those readers count the node at each address as status does\./.test(p.note),
    `the singular, naming the three readers; got ${show(p.note)}`);
});

test('FS14 [AC3, AC4; finding 4]: seeded, then its installed-firmware graph removed: installedBy null, and the first sentence says neither install\'s record is in the graph', () => {
  const p = partOf(seededWithout([F.installedGraphAddress()]));
  assert(p.installed === 'all' && p.installedBy === null && p.installedVersion === null && p.seeded === null, `all, installedBy null, seeded null; got ${show({ installed: p.installed, installedBy: p.installedBy, seeded: p.seeded })}`);
  assert(/neither install's record/.test(firstSentence(p.note)) && /carries 1\.0\.0/.test(firstSentence(p.note)), `the first sentence says neither record is in the graph and names the version carried; got ${show(p.note)}`);
});

test('FS15 [AC1; finding 4]: firmwareHeadersIn alone: one read; two rows at one address give one present slug labelled NostrEvent either way round; a slug given twice is answered once; present in the order given', () => {
  const dir = F.tmp('status-firmware-fhi-');
  const script = [
    "'use strict';",
    "for (const k of ['log', 'info', 'debug', 'warn']) console[k] = () => {};",
    `const C = require(${show(CONCEPTS_FILE)});`,
    `const TA = ${show(TA)};`,
    '(async () => {',
    '  const out = {};',
    '  for (const order of [[true, false], [false, true]]) {',
    '    const asked = [];',
    "    const read = async (q, p) => { asked.push(p.uuids); return [{ uuid: `39998:${TA}:dog`, letter: order[0] }, { uuid: `39998:${TA}:dog`, letter: order[1] }, { uuid: `39998:${TA}:set`, letter: false }, { uuid: `39998:${TA}:superset`, letter: false }]; };",
    "    out[order.join()] = { r: await C.firmwareHeadersIn(read, ['superset', 'dog', 'set', 'dog', 'no-such-slug']), asked };",
    '  }',
    "  process.stdout.write('RESULT:' + JSON.stringify(out) + '\\n');",
    "})().catch((e) => process.stdout.write('RESULT:' + JSON.stringify({ error: String(e && e.stack || e) }) + '\\n'));",
  ].join('\n');
  const file = path.join(dir, 'fhi.js');
  require('fs').writeFileSync(file, script);
  const r = require('child_process').spawnSync(process.execPath, [file], { cwd: ROOT, env: F.envFor(dir, {}), encoding: 'utf8', timeout: 60000 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('RESULT:'));
  assert(line, `the child printed no result: ${(r.stderr || '').slice(-400)}`);
  const out = JSON.parse(line.slice(7));
  assert(!out.error, `the child failed: ${out.error}`);
  for (const k of ['true,false', 'false,true']) {
    const { r: x, asked } = out[k];
    assert(show(x.present) === show(['superset', 'dog', 'set']) && show(x.withLetters) === show(['dog']), `rows ${k}: present [superset, dog, set] in the order given, dog once, labelled NostrEvent; got ${show(x)}`);
    assert(asked.length === 1 && asked[0].length === 3 && new Set(asked[0]).size === 3, `one read, each address asked once, none for a slug with no address; got ${show(asked)}`);
  }
});

// ── the letter export nostr signs carries no NostrEvent label (_record.js, ADR 0069 Amendment 2) ──
/** SEEDED, copied, with each firmware header holding a letter as export nostr records one: id, created_at, sentTo and
 * sentIds, and no NostrEvent label (src/operations/catalog/export/_record.js). */
function seededThenSigned() {
  const s = JSON.parse(JSON.stringify(seeded()));
  let i = 0;
  for (const n of s.nodes) {
    if (!n.props || !SLUGS.some((x) => n.props.uuid === headerOf(x))) continue;
    const id = (++i).toString(16).padStart(64, 'a');
    Object.assign(n.props, { id, created_at: 1765000000 + i, sentTo: ['own'], sentIds: [id] });
    assert(!n.labels.includes('NostrEvent'), `the seeded header at ${n.props.uuid} has no NostrEvent label`);
  }
  assert(i === SLUGS.length, `every firmware header was given a letter; got ${i} of ${SLUGS.length}`);
  return s;
}

test('FS16 [AC3, AC4; Amendment 2]: seeded, then each header signed as export nostr records it (no NostrEvent label): all, withLetters 0, and the note says no NostrEvent label, never "no letter" or "until they are signed"', () => {
  const p = partOf(seededThenSigned());
  assert(p.installed === 'all' && p.conceptsInGraph === SLUGS.length && p.withLetters === 0 && p.installedBy === 'seed-firmware',
    `all, ${SLUGS.length} in the graph, withLetters 0 (what GET /api/ready counts), installedBy seed-firmware; got ${show({ installed: p.installed, conceptsInGraph: p.conceptsInGraph, withLetters: p.withLetters, installedBy: p.installedBy })}`);
  const note = String(p.note);
  assert(!/no letter/.test(note) && !/until (they are|it is) signed/.test(note),
    `the note neither says the headers have no letter nor that they wait to be signed: export nostr signed them; got ${show(note)}`);
  assert(/GET \/api\/ready/.test(note) && new RegExp(`${SLUGS.length} of the concepts in the graph have no NostrEvent label`).test(note) && /whether or not export nostr has signed them/.test(note),
    `the note says how many have no NostrEvent label and names GET /api/ready, whether or not export nostr signed them; got ${show(note)}`);
  // With its installed-firmware graph gone too, the first sentence names neither install's record without saying "no letter".
  const t = seededThenSigned();
  const g = t.nodes.find((n) => n.props && n.props.uuid === F.installedGraphAddress());
  assert(g, 'the seeded graph holds its installed-firmware graph');
  t.nodes = t.nodes.filter((n) => n !== g);
  t.rels = t.rels.filter((r) => r.from !== g.eid && r.to !== g.eid);
  const q = partOf(t);
  assert(q.installedBy === null && /neither install's record/.test(firstSentence(q.note)) && !/no letter/.test(String(q.note)),
    `neither install's record, and no "no letter"; got ${show(q.note)}`);
  const desc = require(STATUS_FILE).result.schema.properties.firmware.properties.withLetters.description;
  assert(!/a letter backs/.test(desc) && /NostrEvent/.test(desc) && /export nostr/.test(desc) && /GET \/api\/ready/.test(desc),
    `withLetters' description counts the NostrEvent label, says export nostr's letter doesn't add it, and names GET /api/ready; got ${show(desc)}`);
  // Review round 2, finding 4: the other descriptions an agent reads say the label, not a letter.
  const props = require(STATUS_FILE).result.schema.properties.firmware.properties;
  const OLD = /a letter backs|with a letter or without|has a letter|signs a letter/;
  for (const [name, d] of [['installed', props.installed.description], ['installedBy', props.installedBy.description], ['the operation', require(STATUS_FILE).description]]) {
    assert(/NostrEvent/.test(d) && !OLD.test(d), `${name}'s description names the NostrEvent label and none of the old letter wording; got ${show(d)}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
