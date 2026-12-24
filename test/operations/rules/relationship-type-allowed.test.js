'use strict';
/**
 * The rule relationship-type-allowed — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-foundation/4-the-write-path.md (AC2)
 *   ADR:   engineering-team/decisions/graph-operations-foundation/0004-the-write-path.md (Decisions 4, 6 and 12;
 *          Amendment 1)
 *
 * Stack-free. The rule's one definition, violations(items, read), is called directly, in a child process with the
 * TA set, over a graph seeded for test/helpers/graphFake.js (its readerOver). rules check has no scan for this rule.
 *
 *   R1  the rules' loader finds it, with its name, summary, refuses: true and two 409 refusals
 *   R2  a reserved type is refused reserved-type, declared or not, naming what makes it
 *   R3  a type the graph declares, under the concept's superset or a set below it, passes
 *   R4  a type nothing declares is refused undeclared-type, and so is one whose json doesn't parse or names no alias
 *   R5  a type declared by an element whose json is an LMDB reference passes
 *   R6  with no relationship type concept in the graph, every type is undeclared, and the message says why
 *   R7  over many relationships at once, it names each one that breaks it, and only those (the check's use, D3)
 *   R8  every type the active firmware declares is reserved
 *   R9  every relationship type the instance's code names in Cypher is reserved (the list's guard)
 *   R10 the rules document holds the rule's entry and the tapestryKey rule's, and design §7 points to it
 *   R11 the undeclared-type message for a graph that has the concept, and the reserved-type message, are held whole
 *   R12 with no assistant key, the message for a graph with no relationship type concept is held whole, without the route
 *   R13 a type in mixed case with a digit gets the call with its words lowered for the name, and itself as the alias
 *   R14 with a header that has no tapestryKey, or only the '{}' placeholder, the call says the header has none yet, and
 *       which migration gives it one
 *   (Story graph-operations-first-slice #128: R11, R13 and R14 hold the call the undeclared-type message ends with.)
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp, HANDLE } = S;
const { test, run } = S.makeSuite('operations: rule relationship-type-allowed');

const RULES_INDEX = path.join(ROOT, 'src/operations/rules/index.js');
const RULE_FILE = path.join(ROOT, 'src/operations/rules/relationship-type-allowed.js');
const NAME = 'relationship-type-allowed';
const RULES_DOC = path.join(ROOT, 'docs/GRAPH_RULES.md');
const DESIGN = path.join(ROOT, 'docs/GRAPH_OPERATIONS_DESIGN_HANDOFF.md');

/** What makes each reserved type, as the refusal must name it (ADR 0004 Decision 6 and Amendment 1). */
const MADE_BY = {
  IS_THE_CONCEPT_FOR: /create-concept/,
  IS_THE_CONCEPT_GRAPH_FOR: /create-concept/,
  IS_THE_CORE_GRAPH_FOR: /create-concept/,
  IS_THE_JSON_SCHEMA_FOR: /create-concept/,
  IS_THE_PRIMARY_PROPERTY_FOR: /create-concept/,
  IS_THE_PROPERTIES_SET_FOR: /create-concept/,
  IS_THE_PROPERTY_TREE_GRAPH_FOR: /create-concept/,
  IS_A_SUPERSET_OF: /link-set/,
  HAS_ELEMENT: /add-to-concept/,
  IS_A_PROPERTY_OF: /add-property/,
  // Made and taken out by these two since story graph-operations-first-slice #19 (ADR graph-operations-first-slice/0019
  // Implementation notes: relationship-type-allowed.js:44).
  ENUMERATES: /graph enumerate and unenumerate/,
  AUTHORS: /import nostr/,
  HAS_TAG: /import nostr/,
  REFERENCES: /import nostr/,
  INHERITS_FROM: /import nostr/,
  FOLLOWS: /trust pipeline/,
  MUTES: /trust pipeline/,
  REPORTS: /trust pipeline/,
  TAGS: /tagging-edges/,
  PROVIDED_THE_TEMPLATE_FOR: /copy-node/,
  IMPORT: /merge-nodes/,
  SUPERCEDES: /merge-nodes/,
  SPECIFIC_INSTANCE: /cards/,
  WOT_METRICS_CARDS: /cards/,
  SERVES: /second brain/,
  // Story node-reduction-verdict #2 (ADR node-reduction-verdict/0002 Decision 5): made by graph create-atoms alone.
  IS_ATOMIZED_INTO: /graph create-atoms/,
  IS_AN_ATOM_OF: /graph create-atoms/,
  HAS_TAPESTRY_VALUE: /graph create-atoms/,
};

/**
 * Run the rule in a child: cases is { name: { items, seed: { lmdb?, noConcept? } } }; each answers { violations } or
 * { error }. The child stores RELIES_ON's json in a fresh LMDB when a case asks for it.
 */
function runRule(cases, extra = '', { keyless = false } = {}) {
  const dir = tmp('rule-rta-');
  const script = path.join(dir, 'child.js');
  fs.writeFileSync(script, `'use strict';
const ROOT = ${JSON.stringify(ROOT)};
const out = {};
(async () => {
  try {
    const { readerOver } = require(ROOT + '/test/helpers/graphFake.js');
    const S = require(ROOT + '/test/helpers/graphOpsSuite.js');
    const rules = require(${JSON.stringify(RULES_INDEX)});
    out.loaded = rules.loadRules ? rules.loadRules() : null;
    const rule = rules.findRule(${JSON.stringify(NAME)});
    out.rule = rule ? { name: rule.name, summary: rule.summary, refuses: rule.refuses, refusals: rule.refusals, hasViolations: typeof rule.violations === 'function' } : null;
    const cases = ${JSON.stringify(cases)};
    let lmdbKey = null;
    if (Object.values(cases).some((c) => c.seed && c.seed.lmdb)) {
      const store = require(ROOT + '/src/lib/tapestry-store.js');
      lmdbKey = require('crypto').randomUUID();
      await store.put(lmdbKey, { word: { slug: 'RELIES_ON', name: 'relies on' }, relationshipType: { slug: 'RELIES_ON', alias: 'RELIES_ON', name: 'relies on', category: 'custom' } });
    }
    out.cases = {};
    for (const [name, c] of Object.entries(cases)) {
      const seed = S.seedGraph({ lmdbKey: c.seed && c.seed.lmdb ? lmdbKey : null, noConcept: !!(c.seed && c.seed.noConcept) });
      const header = seed.state.nodes.find((n) => n.props.uuid === S.HANDLE) || null;
      if (header && c.seed && c.seed.noHeaderKey) delete header.props.tapestryKey;
      if (header && c.seed && c.seed.placeholderKey) header.props.tapestryKey = '{}';
      const headerKey = header && header.props.tapestryKey ? header.props.tapestryKey : null;
      try { out.cases[name] = { violations: await rule.violations(c.items, readerOver(seed.state)), headerKey }; }
      catch (e) { out.cases[name] = { error: String((e && e.message) || e) }; }
    }
    ${extra}
  } catch (e) { out.error = String((e && e.stack) || e); }
  process.stdout.write('RESULT:' + JSON.stringify(out));
  process.exit(0);
})();
`);
  const env = S.childEnv(dir);
  if (keyless) delete env.TA_PUBKEY;
  const child = spawnSync(process.execPath, [script], { cwd: ROOT, encoding: 'utf8', env, timeout: 60000, maxBuffer: 16 * 1024 * 1024 });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line, `the rule's child must answer: ${(child.stderr || '').slice(-600)}`);
  const out = JSON.parse(line);
  if (out.error) {
    if (!fs.existsSync(RULES_INDEX)) throw new Error('src/operations/rules/index.js does not exist yet (ADR graph-operations-foundation/0004 Decision 4)');
    if (!fs.existsSync(RULE_FILE)) throw new Error('src/operations/rules/relationship-type-allowed.js does not exist yet (ADR graph-operations-foundation/0004 Decision 6)');
    throw new Error(`the rule's child failed: ${out.error.split('\n').slice(0, 3).join(' | ')}`);
  }
  assert(out.rule, `the rules' loader must find ${NAME}`);
  return out;
}
const item = (type) => ({ type, from: '00000000-0000-4000-8000-000000000001', to: '00000000-0000-4000-8000-000000000002' });
const only = (out, name) => {
  const c = out.cases[name];
  assert(c && !c.error, `case ${name} must run; got ${show(c)}`);
  return c.violations;
};
/** The tapestryKey of the relationship type concept's header in a case's graph, or null. */
const headerKeyOf = (out, name) => out.cases[name].headerKey;

// The firmware's declared types, read from its files as the test's own record of them.
function firmwareAliases() {
  const dir = path.join(ROOT, 'firmware/active/concepts/relationship-type/elements');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).relationshipType.alias).sort();
}

// Every relationship type the instance's code names in a Cypher pattern, with a file that names it.
function typesTheCodeNames() {
  const found = new Map();
  const re = /\[\s*\w*\s*:\s*`?([A-Z][A-Z0-9_]*(?:\s*\|\s*:?\s*`?[A-Z][A-Z0-9_]*`?)*)/g;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); continue; }
      if (!/\.(js|sh|cypher)$/.test(e.name)) continue;
      const t = fs.readFileSync(p, 'utf8');
      let m;
      while ((m = re.exec(t))) {
        for (const x of m[1].split('|')) {
          const type = x.replace(/[:`\s]/g, '');
          if (!found.has(type)) found.set(type, path.relative(ROOT, p));
        }
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  // The types the code builds at run time, which no pattern spells out (ADR 0004 Context 4): the trust pipeline's
  // choice by event kind (src/pipeline/stream/wot/updateNostrRelationships.sh) and the tagging-edges pass's constant.
  for (const t of ['FOLLOWS', 'MUTES', 'REPORTS']) if (!found.has(t)) found.set(t, 'src/pipeline/stream/wot/updateNostrRelationships.sh');
  if (!found.has('TAGS')) found.set('TAGS', 'src/pipeline/tagging-edges/graph.js');
  return found;
}

let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  const reservedTypes = Object.keys(MADE_BY);
  const cases = {
    declaredCites: { items: [item('CITES')] },
    declaredInSet: { items: [item('DEPENDS_ON')] },
    undeclared: { items: [item('MENTIONS')] },
    broken: { items: [item('BROKEN')] },
    noAlias: { items: [item('NO_ALIAS')] },
    lmdb: { items: [item('RELIES_ON')], seed: { lmdb: true } },
    noConcept: { items: [item('CITES')], seed: { noConcept: true } },
    many: { items: [item('CITES'), item('HAS_ELEMENT'), item('MENTIONS'), item('DEPENDS_ON')] },
    mixed: { items: [item('Part_Of_2')] },
    noHeaderKey: { items: [item('MENTIONS')], seed: { noHeaderKey: true } },
    placeholderKey: { items: [item('MENTIONS')], seed: { placeholderKey: true } },
  };
  for (const t of reservedTypes) cases[`reserved:${t}`] = { items: [item(t)] };
  for (const t of firmwareAliases()) cases[`firmware:${t}`] = { items: [item(t)] };
  for (const t of typesTheCodeNames().keys()) cases[`code:${t}`] = { items: [item(t)] };
  MAIN = runRule(cases);
  return MAIN;
}

test('R1: the rules\' loader finds relationship-type-allowed, with its name, summary, refuses: true and two 409 refusals', () => {
  const out = main();
  const r = out.rule;
  assert(r.name === NAME && typeof r.summary === 'string' && r.summary.trim(), `the rule has its name and a summary; got ${show(r)}`);
  assert(r.refuses === true, `it refuses a write rather than only reporting (ADR 0004 Decision 4); got ${show(r.refuses)}`);
  assert(r.hasViolations, 'it has violations(items, read), its one definition');
  const codes = (r.refusals || []).map((x) => `${x.code}:${x.status}`).sort();
  assert(show(codes) === show(['reserved-type:409', 'undeclared-type:409']), `its refusals are reserved-type and undeclared-type, both 409; got ${show(r.refusals)}`);
});

test('R2: a reserved type is refused reserved-type, declared in the graph or not, naming what makes it', () => {
  const out = main();
  for (const [type, re] of Object.entries(MADE_BY)) {
    const v = only(out, `reserved:${type}`);
    assert(v.length === 1 && v[0].code === 'reserved-type', `${type} is reserved: one reserved-type violation; got ${show(v)}`);
    assert(re.test(String(v[0].message)) && String(v[0].message).includes(type), `${type}'s refusal names the type and what makes it (${re}); got ${show(v[0].message)}`);
    assert(v[0].item && v[0].item.type === type, `the violation names its item; got ${show(v[0].item)}`);
  }
});

test('R3: a type the graph declares passes, under the concept\'s superset or a set below it', () => {
  const out = main();
  assert(show(only(out, 'declaredCites')) === '[]', `CITES is declared: no violation; got ${show(only(out, 'declaredCites'))}`);
  assert(show(only(out, 'declaredInSet')) === '[]', `DEPENDS_ON is declared under a set below the superset: no violation; got ${show(only(out, 'declaredInSet'))}`);
});

test('R4: a type nothing declares is undeclared-type, and so is one whose json doesn\'t parse or names no alias', () => {
  const out = main();
  for (const [name, type] of [['undeclared', 'MENTIONS'], ['broken', 'BROKEN'], ['noAlias', 'NO_ALIAS']]) {
    const v = only(out, name);
    assert(v.length === 1 && v[0].code === 'undeclared-type', `${type}: one undeclared-type violation; got ${show(v)}`);
    assert(String(v[0].message).includes(type), `the refusal names ${type}; got ${show(v[0].message)}`);
  }
});

test('R5: a type declared by an element whose json is an LMDB reference passes', () => {
  const v = only(main(), 'lmdb');
  assert(show(v) === '[]', `RELIES_ON's json is lmdb:<key>, resolved from the store: no violation; got ${show(v)}`);
});

test('R6: with no relationship type concept in the graph, every type is undeclared, and the message says why', () => {
  const v = only(main(), 'noConcept');
  assert(v.length === 1 && v[0].code === 'undeclared-type', `with no concept, CITES is undeclared; got ${show(v)}`);
  assert(/relationship.type/i.test(String(v[0].message)) && /concept/i.test(String(v[0].message)), `the message says the relationship type concept isn't in the graph; got ${show(v[0].message)}`);
  // Story graph-operations-first-slice #99: the message names the operation that installs firmware.
  const want = `CITES isn't declared: this instance's relationship type concept (${HANDLE}) isn't in the graph, so it declares no types. Install the firmware first with lifecycle seed-firmware.`;
  assert(v[0].message === want, `the message is, character for character, ${show(want)}; got ${show(v[0].message)}`);
  assert(!String(v[0].message).includes('/api/firmware/install'), `the message doesn't name /api/firmware/install; got ${show(v[0].message)}`);
});

test('R7: over many relationships at once, it names each one that breaks it, and only those', () => {
  const v = only(main(), 'many');
  const got = v.map((x) => `${x.item && x.item.type}:${x.code}`).sort();
  assert(show(got) === show(['HAS_ELEMENT:reserved-type', 'MENTIONS:undeclared-type']), `of CITES, HAS_ELEMENT, MENTIONS and DEPENDS_ON, exactly HAS_ELEMENT and MENTIONS break the rule; got ${show(v)}`);
});

test('R8: every type the active firmware declares is reserved', () => {
  const out = main();
  const aliases = firmwareAliases();
  assert(aliases.length >= 14, `the active firmware declares its relationship types (found ${aliases.length})`);
  for (const t of aliases) {
    const v = only(out, `firmware:${t}`);
    assert(v.length === 1 && v[0].code === 'reserved-type', `${t}, which the active firmware declares, is reserved; got ${show(v)}`);
  }
});

test('R9: every relationship type the instance\'s code names in Cypher is reserved', () => {
  const out = main();
  const missing = [];
  for (const [t, file] of typesTheCodeNames()) {
    const v = only(out, `code:${t}`);
    if (!(v.length === 1 && v[0].code === 'reserved-type')) missing.push(`${t} (named in ${file}): ${show(v)}`);
  }
  assert(!missing.length, `each type the code writes or reads is reserved, so add-relationship can't make one (ADR 0004 Consequences, debt 4); not reserved: ${missing.join('; ')}`);
});

test('R10: the rules document holds the rule\'s entry and the tapestryKey rule\'s, and design §7 points to it', () => {
  assert(fs.existsSync(RULES_DOC), 'docs/GRAPH_RULES.md does not exist yet (ADR graph-operations-foundation/0004 Decision 12)');
  const doc = fs.readFileSync(RULES_DOC, 'utf8');
  assert(doc.includes(NAME), `the rules document has an entry for ${NAME}`);
  assert(/refuses/i.test(doc), 'the entry says it refuses a write');
  assert(/tapestryKey/.test(doc) && /tapestry_key/.test(doc), 'the rules document has the tapestryKey rule\'s entry, enforced by the uniqueness rule tapestry_key');
  const design = fs.readFileSync(DESIGN, 'utf8');
  const s7 = design.slice(design.indexOf('## 7.'), design.indexOf('## 8.'));
  assert(/GRAPH_RULES\.md/.test(s7), 'design §7 points to docs/GRAPH_RULES.md');
});

test('R11: the undeclared-type message for a graph that has the concept, and the reserved-type message, are held whole', () => {
  const out = main();
  const undeclared = only(out, 'undeclared');
  // Story graph-operations-first-slice #128 (AC2): the message names relationshipType.alias and ends with the call that
  // declares the type, this instance's concept and the type filled in.
  const key = headerKeyOf(out, 'undeclared');
  assert(typeof key === 'string' && key, `the seeded header has a tapestryKey; got ${show(key)}`);
  const wantUndeclared = `MENTIONS isn't a relationship type this graph declares. Declare it first, as an element of the relationship type concept (${HANDLE}) with relationshipType.alias MENTIONS in its json, then add relationships of it: graph create-element --concept ${key} --name 'mentions' --fields '{"alias":"MENTIONS"}'`;
  assert(undeclared.length === 1 && undeclared[0].message === wantUndeclared, `MENTIONS's message is, character for character, ${show(wantUndeclared)}; got ${show(undeclared)}`);
  const reserved = only(out, 'reserved:HAS_ELEMENT');
  const wantReserved = 'HAS_ELEMENT is reserved: it is made by graph add-to-concept, remove-from-concept, move-element and create-element, with the checks it needs. graph add-relationship and remove-relationship take only a relationship type an owner or admin declares.';
  assert(reserved.length === 1 && reserved[0].message === wantReserved, `HAS_ELEMENT's message is, character for character, ${show(wantReserved)}; got ${show(reserved)}`);
});

test('R12: with no assistant key, the message for a graph with no relationship type concept is held whole, without the route', () => {
  // Review 99, finding 2: the keyless form of the changed sentence, run. The child has no TA_PUBKEY, so the rule can't
  // name the concept's address, and the graph without the concept and the graph with it read the same.
  const out = runRule({ noConcept: { items: [item('CITES')], seed: { noConcept: true } }, withConcept: { items: [item('CITES')] } }, '', { keyless: true });
  const want = "CITES isn't declared: this instance's relationship type concept isn't in the graph, so it declares no types. Install the firmware first with lifecycle seed-firmware.";
  for (const name of ['noConcept', 'withConcept']) {
    const v = only(out, name);
    assert(v.length === 1 && v[0].code === 'undeclared-type' && v[0].message === want, `${name}, with no assistant key: one undeclared-type whose message is, character for character, ${show(want)}; got ${show(v)}`);
    assert(!String(v[0].message).includes('/api/firmware/install'), `${name}: the message doesn't name /api/firmware/install; got ${show(v[0].message)}`);
  }
});

test('R13: a type in mixed case with a digit gets its words lowered for the name, and itself, as given, for the alias', () => {
  const out = main();
  const v = only(out, 'mixed');
  const key = headerKeyOf(out, 'mixed');
  const want = `Part_Of_2 isn't a relationship type this graph declares. Declare it first, as an element of the relationship type concept (${HANDLE}) with relationshipType.alias Part_Of_2 in its json, then add relationships of it: graph create-element --concept ${key} --name 'part of 2' --fields '{"alias":"Part_Of_2"}'`;
  assert(v.length === 1 && v[0].code === 'undeclared-type' && v[0].message === want, `Part_Of_2's message is, character for character, ${show(want)}; got ${show(v)}`);
});

test('R14: with a header that has no tapestryKey, or only the \'{}\' placeholder, the call says it has none yet and which migration gives it one', () => {
  const out = main();
  assert(headerKeyOf(out, 'noHeaderKey') === null, 'the noHeaderKey case\'s header has no tapestryKey');
  assert(headerKeyOf(out, 'placeholderKey') === '{}', 'the placeholderKey case\'s header holds the \'{}\' placeholder');
  const want = `MENTIONS isn't a relationship type this graph declares. Declare it first, as an element of the relationship type concept (${HANDLE}) with relationshipType.alias MENTIONS in its json, then add relationships of it: graph create-element --concept <its header's tapestryKey: it has none yet, and the owner's lifecycle migrate --migration tapestry-keys gives it one> --name 'mentions' --fields '{"alias":"MENTIONS"}'`;
  for (const name of ['noHeaderKey', 'placeholderKey']) {
    const v = only(out, name);
    assert(v.length === 1 && v[0].code === 'undeclared-type' && v[0].message === want, `${name}: the message is, character for character, ${show(want)}; got ${show(v)}`);
    assert(!/undefined|null|--concept \{\}/.test(v[0].message), `${name}: the message names no undefined, null or {} key; got ${show(v[0].message)}`);
  }
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
