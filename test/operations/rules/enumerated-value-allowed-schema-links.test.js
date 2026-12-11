'use strict';
/**
 * The rule enumerated-value-allowed (the rulebook's rule 10) reading firmware's form of ENUMERATES — its own suite, run
 * by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/123-rule-10-reads-firmware-enumerations.md (AC1–AC5,
 *          AC8, AC9)
 *   ADR:   engineering-team/decisions/graph-operations-first-slice/0122-firmware-enumerations-follow-their-source.md
 *          (Decisions 1–3, Amendment 1)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/123-rule-10-reads-firmware-enumerations.test-plan.md
 *          (Suite 1)
 *
 * Stack-free. The rule's violations(items, read) is called directly, in a child with the TA and the owner set
 * (graphOpsSuite's childEnv), over LINKS through graphFake's readerOver, with a read that logs each statement. LINKS is
 * test/helpers/enumerationGraph.js's prepareEnumeration('schema-links', { bigSource: 60 }), which makes no link, with
 * these added, each an ENUMERATES as firmware install makes one, into a concept's JSON schema node:
 *
 *   L1 project's superset → bot's schema   { sourcePath: 'project.slug', destinationPath: 'bot.spare' }
 *   L2 person's superset → bot's schema    { sourcePath: 'person.callSign', destinationPath: 'bot.nickname' }
 *   L3 fleet's superset → bot's schema     { sourcePath: 'fleet.slug', destinationPath: 'bot.pastProjects' }
 *   L4 cabin's superset → bot's schema     { sourcePath: 'cabin.slug', destinationPath: 'bot.flag' } (no element)
 *   L5 person's superset → bot's schema    { sourcePath: 'person.slug', destinationPath: 'bot.team.deputy' }
 *   L6 graph's superset → word's schema    { sourcePath: 'conceptHeader.oKeys.singular', destinationPath: 'word.wordTypes' }
 *   L7 the flagship set → bot's schema     { sourcePath: 'project.slug', destinationPath: 'bot.fromSet' }
 *   L8 project's superset → tea house's schema  { sourcePath: 'project.slug' }, no destinationPath
 *   L9 project's superset → bot's project property, as graph enumerate makes one
 *
 * and these nodes by hand: word's JSON schema node, which the seed doesn't give it; to person, nameless (its JSON a word block alone), garbled (a json tag that doesn't
 * parse), objectPath (person.callSign an object, its slug object-path) and numberPath (person.callSign the number 7);
 * to project, cacheDiffers, the assistant's, whose json tag's project.slug is from-the-tag and whose tapestry-store
 * entry says from-the-cache. SL4's second run is over LINKS with a project element Brand New added.
 *
 *   SL1  a value no element gives: one finding, value-not-allowed, on bot.spare, naming the value and the source
 *   SL2  its message: the field, the value, the sourcePath, the source by name and key, the counted values sorted, the
 *        way on, "Nothing changed.", and no tapestry:
 *   SL3  values counted elements give pass, one in a set below the superset and one with no author among them
 *   SL4  a value refused is allowed once an element giving it joins the source
 *   SL5  a value only uncounted elements give is refused, not-counted, and the message says they don't count
 *   SL6  a list is judged item by item; nulls and an empty list aren't judged
 *   SL7  a null and a field left out aren't judged, and no source is read
 *   SL8  only a string is allowed: a number, a boolean, an object are refused
 *   SL9  the stand-ins: a section's slug, a name where there is no slug or no JSON, an object at sourcePath falls to
 *        the slug, a number at sourcePath is its text
 *   SL10 a name where a slug stands in, the text of an object, a number: each refused
 *   SL11 the json tag is read, never the tapestry-store cache
 *   SL12 more than 50 allowed: the first 50, then how many more
 *   SL13 a source with no element: the message says no value is allowed yet
 *   SL14 a nested destination
 *   SL15 word.wordTypes isn't read
 *   SL16 a link from a set isn't read
 *   SL17 a link with no destinationPath isn't read
 *   SL18 graph enumerate's form beside firmware's: both judged in one call
 *   SL19 a concept neither form reaches: no finding, after two reads
 *   SL20 ten items read as often as one: each source once
 *   SL21 over a read Sch.sharing made, two calls read the firmware-form fields and each source once
 *   SL22 E.check with codes: true gives not-a-source-value and not-counted
 *
 * Review round 1 (engineering-team/reviews/graph-operations-first-slice/123-rule-10-reads-firmware-enumerations.md)
 * and the test plan's edge cases 1 and 2 add to LINKS: Deepest Project, in a set three below project's superset; Kept
 * Beside, a person of another author whose section kept beside it gives kept-beside where its json tag gives theirs;
 * project elements giving shared-a and shared-b, one counted and one not, in both orders; Twin One and Twin Two
 * Project, each by an author with two NostrUser nodes, one scored above the cutoff; Empty Sign, whose callSign is '';
 * an orphan superset, which no concept header names, holding Orphan Item, linked into bot.orphan; and two links into
 * bot.twice, from person (person.slug) and project (project.slug).
 *
 *   SL23 an element three sets below the superset gives its value (the walk has no depth bound)
 *   SL24 a source element's sections kept beside it are laid over its json tag
 *   SL25 a value a counted and an uncounted element give is allowed; an author with two NostrUser nodes counts
 *   SL26 an empty string at sourcePath gives no value at all, as apply-enumerations drops it
 *   SL27 a link from a superset no header names: source concept and name null, the message names the superset
 *   SL28 two links into one field: one finding per link
 *
 * Review round 2 adds: Beside Only (no json tag, its person section kept beside it), Blank Slug (its section's slug
 * ''), Context First (a graphContext section with a slug before its person section) and Bool Sign (person.callSign
 * true), all of person; and two links with no sourcePath, from person and project, into bot.both.
 *
 *   SL29 two links with no sourcePath into one field: each judged by its own source
 *   SL30 the stand-ins: sections beside with no json tag, an empty slug skipped, graphContext skipped, a boolean
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const EG = require('../../helpers/enumerationGraph');
const P = require('../../helpers/propertyGraph');
const G = require('../../helpers/graphFake');

const { ROOT, TA, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: rule enumerated-value-allowed, firmware\'s form of the link');

const NAME = 'enumerated-value-allowed';
const RULES_INDEX = path.join(ROOT, 'src/operations/rules/index.js');
/** project's elements that count from the owner's point of view, by the slug each gives at project.slug. */
const COUNTED_PROJECTS = ['deep-project', 'deepest-project', 'from-the-tag', 'infinite-harness', 'loom', 'no-author-project', 'owner-s-plan', 'peer-hi-project', 'shared-a', 'shared-b', 'twin-one-project', 'twin-two-project'];
/** Authors with two NostrUser nodes each, one scored above the cutoff and one below, made in both orders (review 1, finding 3). */
const TWINS = Object.freeze({ one: '66'.repeat(32), two: '77'.repeat(32) });

/** The JSON schema node of the concept whose header is keyed `header`, from a state. */
function schemaNodeOf(s, header) {
  const h = s.nodes.find((n) => n.props.tapestryKey === header);
  const r = h && s.rels.find((x) => x.to === h.eid && x.type === 'IS_THE_JSON_SCHEMA_FOR');
  return r ? s.nodes.find((n) => n.eid === r.from).props.tapestryKey : null;
}
/** The elements HAS_ELEMENT reaches from the node keyed `key`, through IS_A_SUPERSET_OF. */
function elementsUnder(s, key) {
  const start = s.nodes.find((n) => n.props.tapestryKey === key);
  const seen = new Set([start.eid]);
  const todo = [start.eid];
  const out = [];
  while (todo.length) {
    const at = todo.pop();
    for (const r of s.rels.filter((x) => x.from === at)) {
      if (r.type === 'HAS_ELEMENT') out.push(r.to);
      if (r.type === 'IS_A_SUPERSET_OF' && !seen.has(r.to)) { seen.add(r.to); todo.push(r.to); }
    }
  }
  return out;
}

let LINKS = null;
function links() {
  if (LINKS) return LINKS;
  LINKS = (async () => {
    const ctx = await EG.prepareEnumeration('schema-links', { bigSource: 60 });
    const { file, c, sup, set, f, made } = ctx;
    // The elements by hand.
    const s = S.readState(file);
    const b = EG.builder(s);
    const conceptOf = (id) => ({ oKey: made[id].key, conceptUuid: made[id].address });
    const person = { holder: b.byKey(sup.person), ...conceptOf('person') };
    const project = { holder: b.byKey(sup.project), ...conceptOf('project') };
    const el = {};
    const entries = [];
    const nameless = b.element({ ...person, name: 'Nameless' }).node;
    b.editJson(nameless, (j) => { delete j.person; });
    el.nameless = nameless.props.tapestryKey;
    const garbled = b.element({ ...person, name: 'Garbled' }).node;
    b.tagsOf(garbled).find((t) => t.props.type === 'json').props.value = '{ not json';
    el.garbled = garbled.props.tapestryKey;
    el.objectPath = b.element({ ...person, name: 'Object Path', section: { callSign: { a: 1 } } }).node.props.tapestryKey;
    el.numberPath = b.element({ ...person, name: 'Number Path', section: { callSign: 7 } }).node.props.tapestryKey;
    const cache = b.element({ ...project, name: 'Cache Differs', section: { slug: 'from-the-tag' } });
    el.cacheDiffers = cache.node.props.tapestryKey;
    const [ck, cv] = cache.entry;
    entries.push([ck, { ...cv, project: { ...cv.project, slug: 'from-the-cache' } }]);
    // Review round 1. Finding 1: Deepest Project, three sets below project's superset (flagship, inner, innermost).
    const setNode = (d) => b.add(['ListItem', 'Set', 'TapestryNode'], { uuid: `39999:${TA}:${d}`, kind: 39999, pubkey: TA, name: d, tapestryValue: d, created_at: 1763000000, tapestryKey: b.key() });
    const inner = setNode('inner-projects');
    const innermost = setNode('innermost-projects');
    b.link(b.byKey(set.flagship), 'IS_A_SUPERSET_OF', inner);
    b.link(inner, 'IS_A_SUPERSET_OF', innermost);
    el.deepest = b.element({ ...project, holder: innermost, name: 'Deepest Project' }).node.props.tapestryKey;
    // Finding 2: Kept Beside, another author's person, its json tag's slug theirs, its section kept beside kept-beside.
    const kept = b.element({ ...person, name: 'Kept Beside', author: EG.PEERS.hi, section: { slug: 'theirs' } }).node;
    kept.props.tapestryOwnSections = JSON.stringify({ person: { name: 'Kept Beside', slug: 'kept-beside', description: 'kept beside its letter' } });
    // Finding 3: shared-a given by a counted element then an uncounted one, shared-b the other way round; the twins'
    // projects, each author with two NostrUser nodes, the one above the cutoff first for one and last for the other.
    b.element({ ...project, name: 'Shared One', section: { slug: 'shared-a' } });
    b.element({ ...project, name: 'Shared Two', author: EG.PEERS.lo, section: { slug: 'shared-a' } });
    b.element({ ...project, name: 'Shared Three', author: EG.PEERS.lo, section: { slug: 'shared-b' } });
    b.element({ ...project, name: 'Shared Four', section: { slug: 'shared-b' } });
    const user = (pubkey, influence) => b.add(['NostrUser', 'TapestryNode'], { pubkey, influence, tapestryKey: b.key() });
    user(TWINS.one, 0.2); user(TWINS.one, 0.01);
    user(TWINS.two, 0.01); user(TWINS.two, 0.2);
    b.element({ ...project, name: 'Twin One Project', author: TWINS.one });
    b.element({ ...project, name: 'Twin Two Project', author: TWINS.two });
    // Finding 4: Empty Sign, whose person.callSign is '', gives its slug.
    b.element({ ...person, name: 'Empty Sign', section: { callSign: '' } });
    // Review round 2, finding 3: the stand-ins' other rules, each on a person element read at person.callSign (L2).
    // Beside Only: no json tag, its section kept beside it, so its JSON is that section, giving beside-only.
    const besideOnly = b.add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:beside-only`, kind: 39999, pubkey: TA, name: 'Beside Only', tapestryValue: 'Beside Only', created_at: 1763000000, tapestryKey: b.key(), tapestryOwnSections: JSON.stringify({ person: { name: 'Beside Only', slug: 'beside-only' } }) });
    b.link(b.byKey(sup.person), 'HAS_ELEMENT', besideOnly);
    // Blank Slug: its section's slug is '', which stands in for nothing, so its name gives its value.
    b.element({ ...person, name: 'Blank Slug', section: { slug: '' } });
    // Context First: a graphContext section with a slug before its person section; graphContext is skipped.
    const contextFirst = b.element({ ...person, name: 'Context First' }).node;
    b.editJson(contextFirst, (j) => { const p = j.person; delete j.person; j.graphContext = { slug: 'from-context' }; j.person = p; });
    // Bool Sign: person.callSign true, given as the text true.
    b.element({ ...person, name: 'Bool Sign', section: { callSign: true } });
    // Edge case 1: a superset no concept header names, holding Orphan Item.
    const orphan = b.add(['ListItem', 'Superset', 'TapestryNode'], { uuid: `39999:${TA}:orphan-superset`, kind: 39999, pubkey: TA, name: 'orphan superset', tapestryValue: 'orphan superset', created_at: 1763000000, tapestryKey: b.key() });
    b.element({ ...project, holder: orphan, name: 'Orphan Item' });
    const orphanKey = orphan.props.tapestryKey;
    // word's JSON schema node, which the seed doesn't give it, for L6.
    if (!schemaNodeOf(s, c.word)) {
      const js = b.eventless({ uuid: `39999:${TA}:json-schema-for-the-concept-of-words`, labels: ['ListItem', 'JSONSchema'], name: 'JSON schema for the concept of words', tags: [['d', 'json-schema-for-the-concept-of-words'], ['name', 'JSON schema for the concept of words']] });
      b.link(js, 'IS_THE_JSON_SCHEMA_FOR', b.byKey(c.word));
    }
    G.writeState(file, s);
    P.storeEntries(ctx.dir, entries);
    // The links.
    const s2 = S.readState(file);
    const schema = {
      bot: ctx.schema.bot,
      word: schemaNodeOf(s2, c.word),
      teaHouse: made.teaHouse.nodes.jsonSchema,
    };
    assert(schema.word && schema.teaHouse, `setup: word and tea house have JSON schema nodes; got ${show(schema)}`);
    const cabin = { header: made.cabin.conceptHeader, superset: made.cabin.nodes.superset };
    assert(elementsUnder(s2, cabin.superset).length === 0, 'setup: cabin holds no element');
    assert(sup.graph && sup.fleet, `setup: graph's and fleet's supersets; got ${show([sup.graph, sup.fleet])}`);
    EG.link(file, sup.project, schema.bot, { sourcePath: 'project.slug', destinationPath: 'bot.spare' });
    EG.link(file, sup.person, schema.bot, { sourcePath: 'person.callSign', destinationPath: 'bot.nickname' });
    EG.link(file, sup.fleet, schema.bot, { sourcePath: 'fleet.slug', destinationPath: 'bot.pastProjects' });
    EG.link(file, cabin.superset, schema.bot, { sourcePath: 'cabin.slug', destinationPath: 'bot.flag' });
    EG.link(file, sup.person, schema.bot, { sourcePath: 'person.slug', destinationPath: 'bot.team.deputy' });
    EG.link(file, sup.graph, schema.word, { sourcePath: 'conceptHeader.oKeys.singular', destinationPath: 'word.wordTypes' });
    EG.link(file, set.flagship, schema.bot, { sourcePath: 'project.slug', destinationPath: 'bot.fromSet' });
    EG.link(file, sup.project, schema.teaHouse, { sourcePath: 'project.slug' });
    EG.link(file, sup.project, f.bot.project);
    // The test plan's edge cases 1 and 2: a link from the orphan superset, and two links into bot.twice.
    EG.link(file, orphanKey, schema.bot, { sourcePath: 'project.slug', destinationPath: 'bot.orphan' });
    EG.link(file, sup.person, schema.bot, { sourcePath: 'person.slug', destinationPath: 'bot.twice' });
    EG.link(file, sup.project, schema.bot, { sourcePath: 'project.slug', destinationPath: 'bot.twice' });
    // Review round 2, finding 2: two links with no sourcePath, from person and project, into bot.both.
    EG.link(file, sup.person, schema.bot, { destinationPath: 'bot.both' });
    EG.link(file, sup.project, schema.bot, { destinationPath: 'bot.both' });
    // SL4's graph: LINKS with Brand New, a project element.
    const later = path.join(tmp('sl-later-'), 'graph.json');
    const s3 = S.readState(file);
    EG.builder(s3).element({ ...project, holder: EG.builder(s3).byKey(sup.project), name: 'Brand New' });
    G.writeState(later, s3);
    return { ...ctx, el: { ...ctx.el, ...el }, cabin, lamp: made.lamp.conceptHeader, later, orphan: orphanKey };
  })();
  return LINKS;
}

let CACHE = null;
/**
 * Every case run in one child → { out, ctx }. A case is { items, mode, file }: mode 'rule' calls the rule's
 * violations once; 'check' calls E.check with the rule's first reads and codes: true; 'shared' calls the rule twice
 * over one read Sch.sharing made, 'plain' twice over a plain read. Each answers its findings and its log of reads.
 */
async function results() {
  if (CACHE) return CACHE;
  CACHE = (async () => {
    const ctx = await links();
    const { file, c } = ctx;
    const bot = (fields) => ({ concept: c.bot, json: EG.elementJson('bot', fields) });
    const one = (fields, extra = {}) => ({ items: [bot(fields)], ...extra });
    const nopes = (n) => Array.from({ length: n }, () => bot({ spare: 'nope', nickname: 'nope' }));
    const cases = {
      sl1: one({ spare: 'nope' }),
      sl3loom: one({ spare: 'loom' }),
      sl3deep: one({ spare: 'deep-project' }),
      sl3noAuthor: one({ spare: 'no-author-project' }),
      sl4before: one({ spare: 'brand-new' }),
      sl4after: one({ spare: 'brand-new' }, { file: 'later' }),
      sl5lo: one({ spare: 'peer-lo-project' }),
      sl5cutoff: one({ spare: 'at-cutoff-project' }),
      sl5admin: one({ spare: 'admin-project' }),
      sl5loCodes: one({ spare: 'peer-lo-project' }, { mode: 'check' }),
      sl5cutoffCodes: one({ spare: 'at-cutoff-project' }, { mode: 'check' }),
      sl5adminCodes: one({ spare: 'admin-project' }, { mode: 'check' }),
      sl6: one({ pastProjects: ['vessel-000', 'nope', null, 'vessel-059'] }),
      sl6empty: one({ pastProjects: [] }),
      sl6null: one({ pastProjects: [null] }),
      sl7null: one({ spare: null }),
      sl7absent: one({}),
      sl8number: one({ spare: 7 }),
      sl8bool: one({ spare: true }),
      sl8object: one({ spare: { slug: 'loom' } }),
      sl9ada: one({ nickname: 'ada' }),
      sl9grace: one({ nickname: 'grace' }),
      sl9nameless: one({ nickname: 'Nameless' }),
      sl9garbled: one({ nickname: 'Garbled' }),
      sl9object: one({ nickname: 'object-path' }),
      sl9number: one({ nickname: '7' }),
      sl10name: one({ nickname: 'Ada' }),
      sl10text: one({ nickname: '[object Object]' }),
      sl10number: one({ nickname: 7 }),
      sl11tag: one({ spare: 'from-the-tag' }),
      sl11cache: one({ spare: 'from-the-cache' }),
      sl12: one({ pastProjects: ['nope'] }),
      sl13: one({ flag: 'anything' }),
      sl14bad: one({ team: { deputy: 'nope' } }),
      sl14ok: one({ team: { deputy: 'ada' } }),
      sl15: { items: [{ concept: c.word, json: { word: { slug: 'w', name: 'W', wordTypes: ['bogus'] } } }] },
      sl16: one({ fromSet: 'nope', spare: 'nope' }),
      sl17: { items: [{ concept: c.teaHouse, json: EG.elementJson('teaHouse', { project: 'nope' }) }] },
      sl18: one({ project: 'Loom', spare: 'nope' }),
      sl19: { items: [{ concept: ctx.lamp, json: EG.elementJson('lamp', { spare: 'nope' }) }] },
      sl20one: { items: nopes(1) },
      sl20ten: { items: nopes(10) },
      sl21shared: { items: nopes(2), mode: 'shared' },
      sl21plain: { items: nopes(2), mode: 'plain' },
      sl22: { items: [bot({ spare: 'nope' }), bot({ spare: 'peer-lo-project' })], mode: 'check' },
      sl23deepest: one({ spare: 'deepest-project' }),
      sl24kept: one({ team: { deputy: 'kept-beside' } }),
      sl24theirs: one({ team: { deputy: 'theirs' } }),
      sl25a: one({ spare: 'shared-a' }),
      sl25b: one({ spare: 'shared-b' }),
      sl25twinOne: one({ spare: 'twin-one-project' }),
      sl25twinTwo: one({ spare: 'twin-two-project' }),
      sl26slug: one({ nickname: 'empty-sign' }),
      sl26empty: one({ nickname: '' }),
      sl27bad: one({ orphan: 'nope' }),
      sl27ok: one({ orphan: 'orphan-item' }),
      sl28nope: one({ twice: 'nope' }),
      sl28loom: one({ twice: 'loom' }),
      sl28ada: one({ twice: 'ada' }),
      sl29ada: one({ both: 'ada' }),
      sl29loom: one({ both: 'loom' }),
      sl29nope: one({ both: 'nope' }),
      sl30beside: one({ nickname: 'beside-only' }),
      sl30blankName: one({ nickname: 'Blank Slug' }),
      sl30context: one({ nickname: 'context-first' }),
      sl30fromContext: one({ nickname: 'from-context' }),
      sl30bool: one({ nickname: 'true' }),
      sl30boolSlug: one({ nickname: 'bool-sign' }),
    };
    const files = { links: file, later: ctx.later };
    const dir = tmp('rule-sl-');
    const casesFile = path.join(dir, 'cases.json');
    const outFile = path.join(dir, 'out.json');
    const script = path.join(dir, 'child.js');
    fs.writeFileSync(casesFile, JSON.stringify(cases));
    fs.writeFileSync(script, `'use strict';
const fs = require('fs');
const ROOT = ${JSON.stringify(ROOT)};
const out = { cases: {} };
(async () => {
  try {
    const { readerOver } = require(ROOT + '/test/helpers/graphFake.js');
    const rules = require(${JSON.stringify(RULES_INDEX)});
    out.problems = rules.loadRules().problems;
    const rule = rules.findRule(${JSON.stringify(NAME)});
    out.rule = rule ? { name: rule.name, summary: rule.summary, refuses: rule.refuses, refusals: rule.refusals } : null;
    if (!rule) throw new Error('the rule ${NAME} is not loaded');
    const E = require(ROOT + '/src/operations/catalog/graph/_enumerations.js');
    const R = require(ROOT + '/src/operations/reads.js');
    const Sch = require(ROOT + '/src/operations/catalog/graph/_schemas.js');
    const files = ${JSON.stringify(files)};
    const states = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, JSON.parse(fs.readFileSync(f, 'utf8'))]));
    const cases = JSON.parse(fs.readFileSync(${JSON.stringify(casesFile)}, 'utf8'));
    const shape = (items, found) => found.map((v) => ({ index: items.indexOf(v.item), concept: v.concept, code: v.code, field: v.field, values: v.values, reasons: v.reasons, source: v.source, message: v.message }));
    for (const [id, k] of Object.entries(cases)) {
      const base = readerOver(states[k.file || 'links']);
      const log = [];
      const read = async (q, p) => { log.push({ q: String(q), p: p || {} }); return base(q, p); };
      try {
        let findings;
        if (k.mode === 'check') {
          const concepts = [...new Set(k.items.map((i) => i.concept))];
          const fields = new Map();
          const schemaFields = new Map();
          for (const cc of concepts) { fields.set(cc, await E.enumeratedFieldsOf(read, cc)); schemaFields.set(cc, await E.schemaFieldsOf(read, cc)); }
          const pov = await R.resolvePov(read, 'owner');
          findings = [shape(k.items, await E.check(read, k.items, { fields, schemaFields, pov, codes: true }))];
        } else if (k.mode === 'shared' || k.mode === 'plain') {
          const r = k.mode === 'shared' ? Sch.sharing(read) : read;
          findings = [shape(k.items, await rule.violations(k.items, r)), shape(k.items, await rule.violations(k.items, r))];
        } else {
          findings = [shape(k.items, await rule.violations(k.items, read))];
        }
        out.cases[id] = { findings: findings[0], all: findings, log: log.map((x) => ({ q: x.q.slice(0, 400), concept: x.p.concept, superset: x.p.superset, destination: /destinationPath/.test(x.q) })) };
      } catch (e) { out.cases[id] = { error: String((e && e.stack) || e).slice(0, 900) }; }
    }
  } catch (e) { out.error = String((e && e.stack) || e); }
  fs.writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(out));
  process.exit(0);
})();
`);
    const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(ctx.dir), timeout: 180000 });
    let out = null;
    try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* reported below */ }
    assert(out, `the rule's child wrote no answer: ${(child.stderr || '').slice(-600)}`);
    return { out, ctx };
  })();
  return CACHE;
}
async function result(id) {
  const { out } = await results();
  assert(!out.error, `the rule's child failed: ${String(out.error).slice(0, 900)}`);
  const c = out.cases[id];
  assert(c && !c.error, `case ${id} failed: ${show(c).slice(0, 900)}`);
  return c;
}
const sorted = (xs) => [...xs].map((x) => JSON.stringify(x)).sort();
/** One value-not-allowed finding for item 0 on `field`, naming exactly `values`. */
async function oneFinding(id, field, values) {
  const c = await result(id);
  assert(c.findings.length === 1 && c.findings[0].code === 'value-not-allowed', `${id}: one value-not-allowed finding; got ${show(c.findings).slice(0, 900)}`);
  const x = c.findings[0];
  assert(x.index === 0 && x.field === field, `${id}: the finding is about the item and ${field}; got ${show({ index: x.index, field: x.field })}`);
  assert(show(sorted(x.values || [])) === show(sorted(values)), `${id}: it names the values not allowed, ${show(values)}, and no other; got ${show(x.values)}`);
  return x;
}
async function none(id) {
  const c = await result(id);
  assert(show(c.findings) === '[]', `${id}: no finding; got ${show(c.findings).slice(0, 900)}`);
  return c;
}
/** The reads of a source, by its superset's key, in a log. */
const sourceReads = (log, superset) => log.filter((x) => x.superset === superset).length;
/** The reads of a concept's firmware-form fields, in a log. */
const schemaFieldReads = (log, concept) => log.filter((x) => x.destination && x.concept === concept).length;

test('SL1 [AC1]: a value no element of the source gives: one finding, value-not-allowed, on bot.spare, naming it and the source; the rule\'s one refusal is still value-not-allowed (400)', async () => {
  const { out, ctx } = await results();
  const x = await oneFinding('sl1', 'bot.spare', ['nope']);
  assert(x.concept === ctx.c.bot, `the finding gives the item's concept; got ${show(x.concept)}`);
  assert(show(x.source) === show({ concept: ctx.c.project, name: 'project', superset: ctx.sup.project }), `the source: project, its name and its superset; got ${show(x.source)}`);
  assert(show((out.rule.refusals || []).map((r) => `${r.code}:${r.status}`)) === show(['value-not-allowed:400']), `its one refusal is value-not-allowed, 400; got ${show(out.rule.refusals)}`);
});

test('SL2 [AC1]: the message names the field, the value, the sourcePath, the source by name and key, the counted values sorted, the way on, ends "Nothing changed." and holds no tapestry:', async () => {
  const { ctx } = await results();
  const m = String((await result('sl1')).findings[0].message);
  for (const part of ['bot.spare', '"nope"', 'project.slug', 'project', ctx.c.project, 'graph list-elements', 'graph create-element', 'graph add-to-concept']) {
    assert(m.includes(part), `the message names ${part}; got ${show(m)}`);
  }
  const at = COUNTED_PROJECTS.map((v) => m.indexOf(v));
  assert(at.every((i) => i >= 0) && at.every((i, n) => n === 0 || i > at[n - 1]), `it lists the counted values, sorted: ${show(COUNTED_PROJECTS)}; got ${show(m)}`);
  for (const uncounted of ['peer-lo-project', 'at-cutoff-project', 'unscored-project', 'admin-project', 'from-the-cache']) {
    assert(!m.includes(uncounted), `it doesn't list ${uncounted}, which no counted element gives; got ${show(m)}`);
  }
  assert(/Nothing changed\.$/.test(m), `it ends "Nothing changed."; got ${show(m.slice(-80))}`);
  assert(!m.includes('tapestry:'), `it holds no tapestry: (a value here is a source's value, not a reference); got ${show(m)}`);
});

test('SL3 [AC2, AC3]: values counted elements give pass: loom, one in a set below the superset, one with no author', async () => {
  for (const id of ['sl3loom', 'sl3deep', 'sl3noAuthor']) await none(id);
});

test('SL4 [AC2]: a value refused is allowed once an element giving it joins the source, with no other change', async () => {
  await oneFinding('sl4before', 'bot.spare', ['brand-new']);
  await none('sl4after');
});

test('SL5 [AC5]: a value only uncounted elements give is refused, not-counted, and the message says they don\'t count from the owner\'s point of view', async () => {
  for (const [id, value] of [['sl5lo', 'peer-lo-project'], ['sl5cutoff', 'at-cutoff-project'], ['sl5admin', 'admin-project']]) {
    const x = await oneFinding(id, 'bot.spare', [value]);
    assert(/don't count from the owner's point of view/.test(x.message), `${id}: the message says the elements holding it don't count from the owner's point of view; got ${show(x.message)}`);
    const c = await result(`${id}Codes`);
    assert(c.findings.length === 1 && show(c.findings[0].reasons) === show(['not-counted']), `${id}: with codes, the reason not-counted; got ${show(c.findings.map((f) => f.reasons))}`);
  }
});

test('SL6 [AC3]: a list is judged item by item; a null in it, and an empty list, aren\'t judged', async () => {
  await oneFinding('sl6', 'bot.pastProjects', ['nope']);
  await none('sl6empty');
  await none('sl6null');
});

test('SL7 [AC3, AC9]: a null and a field left out aren\'t judged, and no source is read', async () => {
  const { ctx } = await results();
  for (const id of ['sl7null', 'sl7absent']) {
    const c = await none(id);
    assert(sourceReads(c.log, ctx.sup.project) === 0, `${id}: project, the source, isn't read; got ${sourceReads(c.log, ctx.sup.project)} reads`);
  }
});

test('SL8 [AC3]: only a string is allowed: a number, a boolean and an object are each refused', async () => {
  await oneFinding('sl8number', 'bot.spare', [7]);
  await oneFinding('sl8bool', 'bot.spare', [true]);
  await oneFinding('sl8object', 'bot.spare', [{ slug: 'loom' }]);
});

test('SL9 [AC3]: the stand-ins: a section\'s slug, the name with no slug or no JSON that reads, an object at sourcePath falls to the slug, a number is its text', async () => {
  for (const id of ['sl9ada', 'sl9grace', 'sl9nameless', 'sl9garbled', 'sl9object', 'sl9number']) await none(id);
});

test('SL10 [AC3]: a name where a slug stands in, an object\'s text, and a number: each refused', async () => {
  await oneFinding('sl10name', 'bot.nickname', ['Ada']);
  await oneFinding('sl10text', 'bot.nickname', ['[object Object]']);
  await oneFinding('sl10number', 'bot.nickname', [7]);
});

test('SL11 [AC3]: an element\'s json tag is read, never the tapestry-store cache', async () => {
  await none('sl11tag');
  await oneFinding('sl11cache', 'bot.spare', ['from-the-cache']);
});

test('SL12 [AC1]: more than 50 allowed values: the message lists the first 50 and says 10 more', async () => {
  const m = String((await oneFinding('sl12', 'bot.pastProjects', ['nope'])).message);
  const vessels = Array.from({ length: 60 }, (_, i) => `vessel-${String(i).padStart(3, '0')}`);
  assert(vessels.slice(0, 50).every((v) => m.includes(v)), `it lists vessel-000 to vessel-049; got ${show(m).slice(0, 600)}`);
  assert(vessels.slice(50).every((v) => !m.includes(v)), `it doesn't list vessel-050 to vessel-059; got ${show(m.slice(-300))}`);
  assert(/\b10 more\b/.test(m), `it says 10 more; got ${show(m.slice(-300))}`);
});

test('SL13 [AC1]: a source with no element: the message says it has no element that counts, so no value is allowed yet', async () => {
  const { ctx } = await results();
  const x = await oneFinding('sl13', 'bot.flag', ['anything']);
  assert(/cabin/.test(x.message) && x.message.includes(ctx.cabin.header), `it names cabin and its key; got ${show(x.message)}`);
  assert(/no element that counts from the owner's point of view/.test(x.message) && /no value is allowed yet/.test(x.message), `it says no element counts, so no value is allowed yet; got ${show(x.message)}`);
});

test('SL14 [AC4]: a nested destination: bot.team.deputy', async () => {
  await oneFinding('sl14bad', 'bot.team.deputy', ['nope']);
  await none('sl14ok');
});

test('SL15 [AC4, Decision 3]: the link into word.wordTypes isn\'t read', async () => {
  await none('sl15');
});

test('SL16 [AC4]: a link from a set below a superset isn\'t read; the item\'s other field is', async () => {
  await oneFinding('sl16', 'bot.spare', ['nope']);
});

test('SL17 [AC4]: a link with no destinationPath isn\'t read', async () => {
  await none('sl17');
});

test('SL18 [AC4]: graph enumerate\'s form beside firmware\'s, in one call: two findings', async () => {
  const c = await result('sl18');
  const byField = Object.fromEntries(c.findings.map((f) => [f.field, f]));
  assert(c.findings.length === 2 && byField['bot.project'] && byField['bot.spare'], `two findings, on bot.project and bot.spare; got ${show(c.findings.map((f) => f.field))}`);
  assert(/isn't a reference/.test(byField['bot.project'].message), `bot.project: "Loom" isn't a reference; got ${show(byField['bot.project'].message)}`);
  assert(show(byField['bot.spare'].values) === show(['nope']) && byField['bot.spare'].message.includes('project.slug'), `bot.spare: no element gives "nope"; got ${show(byField['bot.spare'])}`);
});

test('SL19 [AC9]: a concept neither form reaches: no finding, after exactly two reads', async () => {
  const c = await none('sl19');
  assert(c.log.length === 2, `lamp costs two reads; got ${c.log.length}: ${show(c.log.map((x) => x.q.slice(0, 80)))}`);
});

test('SL20 [AC9]: ten items read as often as one: one finding per item and field, each source read once', async () => {
  const { ctx } = await results();
  const one = await result('sl20one');
  const ten = await result('sl20ten');
  assert(one.findings.length === 2 && ten.findings.length === 20, `one finding for each item and field; got ${one.findings.length} and ${ten.findings.length}`);
  assert(ten.log.length === one.log.length, `ten items read the graph as often as one; got ${one.log.length} and ${ten.log.length}`);
  for (const [what, superset] of [['project', ctx.sup.project], ['person', ctx.sup.person]]) {
    assert(sourceReads(ten.log, superset) === 1, `${what}, a source, is read once; got ${sourceReads(ten.log, superset)}`);
  }
});

test('SL21 [AC9]: over a read Sch.sharing made, two calls read bot\'s firmware-form fields and each source once; over a plain read, twice', async () => {
  const { ctx } = await results();
  const shared = await result('sl21shared');
  const plain = await result('sl21plain');
  assert(shared.all.every((f) => f.length === 4) && show(shared.all) === show(plain.all), `both calls find what a plain read finds; got ${show(shared.all.map((f) => f.length))}`);
  assert(schemaFieldReads(shared.log, ctx.c.bot) === 1 && schemaFieldReads(plain.log, ctx.c.bot) === 2, `bot's firmware-form fields: once shared, twice plain; got ${schemaFieldReads(shared.log, ctx.c.bot)} and ${schemaFieldReads(plain.log, ctx.c.bot)}`);
  for (const superset of [ctx.sup.project, ctx.sup.person]) {
    assert(sourceReads(shared.log, superset) === 1 && sourceReads(plain.log, superset) === 2, `a source: once shared, twice plain; got ${sourceReads(shared.log, superset)} and ${sourceReads(plain.log, superset)}`);
  }
});

test('SL22 [AC8]: E.check with codes: true: not-a-source-value for a value no element gives, not-counted for one only uncounted elements give', async () => {
  const c = await result('sl22');
  assert(c.findings.length === 2, `two findings; got ${show(c.findings)}`);
  const by = Object.fromEntries(c.findings.map((f) => [f.index, f.reasons]));
  assert(show(by[0]) === show(['not-a-source-value']) && show(by[1]) === show(['not-counted']), `the reasons; got ${show(by)}`);
});

// ── review round 1 ──
test('SL23 [AC3; review 1, finding 1]: the walk has no depth bound: an element three sets below the superset gives its value', async () => {
  await none('sl23deepest');
});

test('SL24 [AC3; review 1, finding 2]: a source element\'s sections kept beside it are laid over its json tag: kept-beside allowed, theirs refused', async () => {
  await none('sl24kept');
  await oneFinding('sl24theirs', 'bot.team.deputy', ['theirs']);
});

test('SL25 [AC3, AC5; review 1, finding 3]: a value a counted and an uncounted element both give is allowed, in either order; an author with two NostrUser nodes, one above the cutoff, counts, in either order', async () => {
  for (const id of ['sl25a', 'sl25b', 'sl25twinOne', 'sl25twinTwo']) await none(id);
});

test('SL26 [AC3; review 1, finding 4; review 2, finding 1]: an empty string at sourcePath gives no value at all, as apply-enumerations drops it: neither \'\' nor the element\'s slug is allowed', async () => {
  await oneFinding('sl26slug', 'bot.nickname', ['empty-sign']);
  await oneFinding('sl26empty', 'bot.nickname', ['']);
});

test('SL27 [test plan, edge case 1]: a link from a superset no concept header names: the finding\'s source concept and name are null, and the message names the superset by key', async () => {
  const { ctx } = await results();
  const x = await oneFinding('sl27bad', 'bot.orphan', ['nope']);
  assert(show(x.source) === show({ concept: null, name: null, superset: ctx.orphan }), `its source: no concept, no name, the superset; got ${show(x.source)}`);
  assert(x.message.includes(ctx.orphan) && /"orphan-item"/.test(x.message), `the message names the superset and the value its element gives; got ${show(x.message)}`);
  await none('sl27ok');
});

test('SL28 [test plan, edge case 2]: two links into one field: judged at each, one finding per link', async () => {
  const { ctx } = await results();
  const nope = await result('sl28nope');
  assert(nope.findings.length === 2 && nope.findings.every((f) => f.field === 'bot.twice' && show(f.values) === show(['nope'])), `two findings on bot.twice; got ${show(nope.findings.map((f) => [f.field, f.values]))}`);
  assert(show(nope.findings.map((f) => f.source.superset).sort()) === show([ctx.sup.project, ctx.sup.person].sort()), `one for each link's source; got ${show(nope.findings.map((f) => f.source))}`);
  for (const [id, by] of [['sl28loom', ctx.sup.person], ['sl28ada', ctx.sup.project]]) {
    const c = await result(id);
    assert(c.findings.length === 1 && c.findings[0].source.superset === by, `${id}: one finding, from the link whose source doesn't give it; got ${show(c.findings.map((f) => f.source))}`);
  }
});

// ── review round 2 ──
test('SL29 [AC4; review 2, finding 2]: two links with no sourcePath into one field, from two sources: each judged by its own source\'s values', async () => {
  const { ctx } = await results();
  for (const [id, by] of [['sl29ada', ctx.sup.project], ['sl29loom', ctx.sup.person]]) {
    const c = await result(id);
    assert(c.findings.length === 1 && c.findings[0].field === 'bot.both' && c.findings[0].source.superset === by, `${id}: one finding on bot.both, from the link whose source doesn't give it; got ${show(c.findings.map((f) => [f.field, f.source]))}`);
  }
  const nope = await result('sl29nope');
  assert(nope.findings.length === 2, `nope: one finding per link; got ${show(nope.findings.map((f) => f.source))}`);
});

test('SL30 [AC3; review 2, finding 3]: the stand-ins\' other rules: sections kept beside with no json tag are its JSON; a section\'s empty slug stands in for nothing; graphContext is skipped; a boolean at sourcePath is its text', async () => {
  for (const id of ['sl30beside', 'sl30blankName', 'sl30context', 'sl30bool']) await none(id);
  await oneFinding('sl30fromContext', 'bot.nickname', ['from-context']);
  await oneFinding('sl30boolSlug', 'bot.nickname', ['bool-sign']);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
