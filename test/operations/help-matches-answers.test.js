'use strict';
/**
 * Each operation's help says what its answer holds, by the answer's own keys, and each check's help says what it covers
 * and what no check covers yet — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/67-help-matches-answers.md (AC1, AC2, AC4, AC5, AC6)
 *          engineering-team/stories/graph-operations-first-slice/88-checks-say-what-they-cover.md (AC1 to AC7)
 *          engineering-team/stories/graph-operations-first-slice/92-skill-firmware-concepts-and-nodes-in-two-concepts.md (AC1 to AC10)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/67-help-matches-answers.test-plan.md
 *          engineering-team/stories/graph-operations-first-slice/88-checks-say-what-they-cover.test-plan.md
 *          engineering-team/stories/graph-operations-first-slice/92-skill-firmware-concepts-and-nodes-in-two-concepts.test-plan.md
 *
 * Stack-free and in no process but a child's: one child, with every service endpoint dead and HOME its own folder,
 * loads the repo's catalog as the routes load it, and builds the concept graph create-concept makes for one name
 * (_concepts.js's conceptNodes); it prints the declarations' texts and schemas and that concept's JSON schema, and
 * every test reads those. It prints too the rulebook's coverage as rules check computes it (catalog/rules/_rules.js's
 * coverageOf over the rules that declare a scan, the rulebook and the loaded rules, on the repo's firmware), check-brain's
 * list, and _rules.js's shared items. The help is what `tapestry <group> <operation> --help` shows: the summary, the
 * description and the result's description (src/operations/cli.js, clients/cli/src/operations.js). Every text of an
 * operation is those, its inputs' descriptions, its refusals' `when`, and every description in its result schema.
 *
 *   HM1  every operation's help names each list at the top of its answer by its key, in backticks or in a
 *        shape; a schema whose type holds array is a list                                                  [AC1, AC6]
 *   HM2  every shape a help gives in braces, nested shapes read with it, names only keys of what it describes:
 *        a shape in the result's description the answer's own keys, any other one object of the answer;
 *        a brace it can't read fails, but for a short list of code                                        [AC2, AC6]
 *   HM3  no paragraph of any operation's description is over 400 words                                     [AC5, AC6]
 *   HM4  rules check, check-brain, repair and list-rules say violation, never finding; check and check-brain
 *        name `violations`                                                                                 [AC1]
 *   HM5  graph describe-concept names `links` as each set's element count                                  [AC1]
 *   HM6  graph create-concept's help gives the schema conceptNodes makes: the section and its key, every required
 *        field in one clause, each unique one, that create-element makes an element from its name alone, and the
 *        writes that change it                                                                             [AC4]
 *   HM7  rules check-brain's description: paragraphs of at most 200 words; what it takes, naming each input;
 *        what it answers, naming each key; the rules, each id a whole word; a paragraph of its own for each
 *        built rule; notJudged, notRun, complete and paging each a paragraph of their own                   [AC5]
 *
 * Story 88:
 *   HM8  rules check, rules check-brain and graph list-misfits: each help names the other two by their full
 *        command, as whole words; the second paragraph of each description begins "What it leaves out", and names
 *        element-fits-schema and the whole graph                                                         [AC1]
 *   HM9  rules check's names each rule coverageOf leaves in notRun, by count and why, and rules check-brain beside
 *        those check-brain runs, with R0 and R1 beside the two rules they judge under other names, and no rule that
 *        runs; it says graph list-misfits judges one concept or, with none, the whole graph; check-brain's names
 *        each rule of its list not built, in notRun on every call, no built one as not built, that its firmware
 *        rules judge the whole graph only, so a node's or a concept's scope runs only the kept entries, and that
 *        element-fits-schema isn't among them; list-misfits's says it runs only its two rules, names
 *        enumerated-value-allowed with rules check-brain, and says neither check judges element-fits-schema, which
 *        it judges over the whole graph with no concept                                                    [AC1]
 *   HM10 rules check's and check-brain's description and result `complete` say complete is false on every instance
 *        today, whatever the graph holds, and why; true only while some rule never runs                   [AC2]
 *   HM11 rules check-brain's first paragraph says, in one sentence, that a fresh install of firmware v1.0.0 already
 *        breaks R5 before any write of the caller's; R5's own paragraph keeps its sentence                [AC3]
 *   HM12 no text of the three checks, of _rules.js's shared items, of the concepts entry of the four writes, or
 *        of the skill's paragraph names a board id, a cache rebuild or something still to come; rules check
 *        glosses no-scan with no "yet"; not-checkable's when names rules check-brain                     [AC4]
 *   HM13 the concepts entry's problem and waiting descriptions, the same in the four writes, say no graph operation
 *        runs the derive step yet and the caller has nothing to do                                         [AC5]
 *   HM14 the skill has one sentence naming the rules group: no one operation says whether the graph is sound, so
 *        start with the checks there, whose help says what each covers, leaves out, and which other check
 *        covers that; it names no operation of the catalog and shows no `tapestry rules` command          [AC6]
 *
 * Story 92 (ADR graph-operations-first-slice/0092; firmware 1.0.0's slugs read from its manifest):
 *   HM15 the skill has one heading "Before you make a concept", the title create-concept's FIRMWARE_NOTE cites; it
 *        holds firmware-concept, create-concept, already-exists with concept.firmware, similar, describe-concept, the
 *        table, delete-concept, ask and the name you chose and why, in that order; its last paragraph is firmware
 *        1.0.0's, and no other names dog-breed; it quotes the second section's title                    [AC1, AC2]
 *   HM16 the table's four cases, each with its own move                                                    [AC1]
 *   HM17 the skill has one heading "A node in more than one concept", with the steps after a link in order  [AC3]
 *   HM18 the two headings sit after the Make job's section and before the Change job's, in order (the skill
 *        names its operations by job: ADR graph-operations-foundation/0006, amendment of 2026-12-11)                                         [AC4]
 *   HM19 every backticked span of the two sections has a row, every row's span is there; no tapestry command
 *        but lifecycle status, and no graph operation by its name alone                                    [AC5, AC6]
 *   HM20 each row holds, by its kind, against the loaded catalog or the manifest                            [AC5]
 *        (a `call` row, story tapestry-explorer-change #15: an operation with its flags, each flag one of its inputs
 *        and each written-out value in that input's enum)
 *   HM23 the jobs table names each operation of the catalog once; every backticked `<group> <name>` in the
 *        skill is an operation of the catalog; each job's section names every operation of its row
 *        (ADR graph-operations-foundation/0006, amendment of 2026-12-11)                                                         [AC5]
 *   HM21 create-concept's fourth paragraph and link-set's second point to the sections by their titles     [AC7, AC8]
 *   HM22 neither section names a board id or something still to come; its examples are pet, pet dog, pet cat [AC10]
 *   HM24 word's link (story graph-operations-first-slice #104, review finding 12): link-set's firmware-prunes, migrate's
 *        run-tapestry-keys-first and delete-concept's description each say what R10's link does there
 *
 * The skill's guidance on reading and building with few calls: every number, input and key it gives is the catalog's.
 *   HM25 Answering: search's limit, concept and passage; walk's from, depth, types and direction; list-relationships'
 *        page; describe-node's one node and lean view; lookup-nodes' cap, and that it gives no fields. Its bullets are
 *        what the MCP server copies, so none shows a flag of the command's
 *   HM26 the shape of list-relationships' answer, key for key, and the list's name in each other read it names
 *   HM27 Make opens with how to build from a source: find first, one writer, about 15 entries a batch, a fact
 *        with its source in one call, look a name up and stop at already-exists, read back
 *   HM28 Check says how to check your own entries by searches and lists, before the paragraph on violations
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: help matches answers');

const NAME = 'coffee house';
const PLURAL = 'coffee houses';

let LOADED = null;
/**
 * The catalog's declarations, create-concept's schema for NAME, check-brain's list, the rulebook, the rules rules check
 * runs, its coverage and _rules.js's shared items, read once in a child → { ops, schema, key, rules, book, ran, coverage,
 * shared }.
 */
function loaded() {
  if (LOADED) return LOADED;
  const dir = tmp('help-matches-answers-');
  const script = `
    const { loadOperations } = require(${show(path.join(ROOT, 'src/operations/index.js'))});
    const K = require(${show(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'))});
    const B = require(${show(path.join(ROOT, 'src/operations/brain-rules/index.js'))});
    const { deriveAllNames } = require(${show(path.join(ROOT, 'src/lib/conceptNames.js'))});
    const X = require(${show(path.join(ROOT, 'src/operations/catalog/rules/_rules.js'))});
    const { loadRules } = require(${show(path.join(ROOT, 'src/operations/rules'))});
    // Story graph-operations-first-slice #111: the rulebook is the graph's; the reader loads firmware 1.0.0's first.
    const R = require(${show(path.join(ROOT, 'src/lib/installedFirmware.js'))});
    const H = require(${show(path.join(ROOT, 'test/helpers/installedFirmwareGraph.js'))});
    R.ensure(async (cypher, params) => (params && /:graph-rule$/.test(String(params.handle)) ? H.rulebookRows(process.env.TA_PUBKEY) : [])).then(() => {
    const { operations, problems } = loadOperations();
    const L = loadRules();
    // Story graph-operations-first-slice #101 (ADR 0101 Decisions 13 and 14): the check runs rulesAsked()'s rules, and
    // coverageOf names the retired ones with RETIRED.
    const ran = X.rulesAsked().map((r) => r.name);
    const names = deriveAllNames(${show(NAME)}, ${show(PLURAL)});
    const built = K.conceptNodes({ names, d: 'coffee-house', ta: process.env.TA_PUBKEY, requires: K.NEW_CONCEPT_REQUIRES }); // as graph create-concept calls it
    const tag = built.nodes.jsonSchema.tags.find((t) => t[0] === 'json');
    const out = {
      problems,
      ops: operations.map((o) => ({ group: o.group, name: o.name, summary: o.summary, description: o.description, result: o.result, refusals: o.refusals, inputs: o.inputs })),
      schema: JSON.parse(tag[1]).jsonSchema,
      key: names.oKeys.singular,
      rules: B.RULES.map((r) => ({ id: r.id, name: r.name, built: !!r.rule })),
      book: X.rulebook().map((r) => r.name),
      ran,
      coverage: X.coverageOf({ ran, book: X.rulebook(), loaded: L.rules, problems: L.problems, retired: X.RETIRED }),
      shared: Object.fromEntries(Object.entries(X).filter(([, v]) => v && typeof v === 'object')),
    };
    process.stdout.write('\\n@@' + JSON.stringify(out) + '@@\\n');
    });
  `;
  const child = spawnSync(process.execPath, ['-e', script], { cwd: ROOT, env: S.childEnv(dir), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000 });
  const m = /\n@@(.*)@@\n/s.exec(child.stdout || '');
  if (!m) throw new Error(`the child printed no catalog; status ${child.status}, stderr ${String(child.stderr).slice(0, 1500)}`);
  LOADED = JSON.parse(m[1]);
  assert(LOADED.problems.length === 0, `the catalog loads with no problems; got ${show(LOADED.problems)}`);
  return LOADED;
}
const opOf = (group, name) => {
  const o = loaded().ops.find((x) => x.group === group && x.name === name);
  assert(o, `the catalog declares ${group} ${name}`);
  return o;
};
/** An operation's help: what --help shows of its words. */
const helpOf = (o) => [o.summary, o.description, o.result && o.result.description].filter((t) => typeof t === 'string').join('\n\n');
const label = (o) => `${o.group} ${o.name}`;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whether `text` holds `word` whole: not inside a longer identifier or a hyphenated code. */
const holdsWord = (text, word) => new RegExp(`(^|[^A-Za-z0-9_-])${escape(word)}($|[^A-Za-z0-9_-])`).test(text);
const wordsIn = (p) => p.split(/\s+/).filter(Boolean).length;
/** Whether a schema is a list: its type is array, or a list of types that holds array. */
const isList = (s) => !!s && (s.type === 'array' || (Array.isArray(s.type) && s.type.includes('array')));

/** Every description string in a schema, at any depth. */
function descriptionsOf(schema, out = [], depth = 0) {
  if (!schema || typeof schema !== 'object' || depth > 20) return out;
  if (Array.isArray(schema)) { for (const s of schema) descriptionsOf(s, out, depth + 1); return out; }
  if (typeof schema.description === 'string') out.push(schema.description);
  for (const v of Object.values(schema)) if (v && typeof v === 'object') descriptionsOf(v, out, depth + 1);
  return out;
}
/**
 * The brace groups of a text at its top level, each read with the groups nested in it: `{ a, b: { c, d }, … }` is one
 * group, whose b holds a group of its own.
 */
function bracesIn(text) {
  const out = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') { if (depth === 0) start = i; depth++; }
    else if (text[i] === '}' && depth > 0) { depth--; if (depth === 0) out.push(text.slice(start, i + 1)); }
  }
  if (depth > 0) out.push(text.slice(start));
  return out;
}
/** The items of a brace group's inside, split at the commas no nested brace or <placeholder> holds. */
function itemsOf(inside) {
  const items = [];
  let depth = 0;
  let at = 0;
  for (let i = 0; i < inside.length; i++) {
    const c = inside[i];
    if (c === '{' || c === '<') depth++;
    else if ((c === '}' || c === '>') && depth > 0) depth--;
    else if (c === ',' && depth === 0) { items.push(inside.slice(at, i)); at = i + 1; }
  }
  items.push(inside.slice(at));
  return items.map((x) => x.trim());
}
/**
 * A brace group read as a shape → { keys: [{ key, shape }], read: true }, each key with the shape nested under it or
 * null, or { read: false } when an item isn't `key`, `key?`, `key: <a value>` or an ellipsis. `{ a, b: x }` names a and
 * b; a trailing ? marks a key that may be left out and is taken off.
 */
function shapeOf(group) {
  const inside = group.slice(1, -1);
  if (!inside.trim() || !group.endsWith('}')) return { read: false };
  const keys = [];
  for (const item of itemsOf(inside)) {
    if (item === '…' || item === '...') continue;
    const m = /^([A-Za-z_][A-Za-z0-9_]*)\??(?:\s*:\s*([\s\S]+))?$/.exec(item);
    if (!m) return { read: false };
    const value = m[2] === undefined ? null : m[2].trim();
    if (value === null || !value.includes('{')) {
      if (value !== null && /[{}"'[\]]/.test(value)) return { read: false };
      keys.push({ key: m[1], shape: null });
      continue;
    }
    if (!(value.startsWith('{') && value.endsWith('}'))) return { read: false };
    const nested = shapeOf(value);
    if (!nested.read) return { read: false };
    keys.push({ key: m[1], shape: nested });
  }
  return keys.length ? { read: true, keys } : { read: false };
}
/**
 * Brace groups in a help that are code, not shapes: JSON Schema examples, a Cypher map, the empty object, and the
 * fields of graph add-relationship's example create-element call (story graph-operations-first-slice #128). Any other
 * group the reader can't read as a shape fails HM2.
 */
const CODE = Object.freeze(["{source: 'b-tag'}", '{"enum": ["a", "b"]}', '{"items": {"type": "integer"}}', '{}', '{"alias": "HAS_BREED", "description": "a pet to its breed"}']);
/** Every key a shape names, nested shapes too. */
const shapeKeys = (shape, out = new Set()) => { for (const { key, shape: s } of shape.keys) { out.add(key); if (s) shapeKeys(s, out); } return out; };
/** The keys every shape a text gives names, at any depth. */
function keysInShapes(text) {
  const out = new Set();
  for (const g of bracesIn(text)) { const sh = shapeOf(g); if (sh.read) shapeKeys(sh, out); }
  return out;
}
/** Every object schema in a schema, at any depth, through properties, items and the combinators. */
function objectsOf(schema, out = [], depth = 0) {
  if (!schema || typeof schema !== 'object' || depth > 20) return out;
  if (Array.isArray(schema)) { for (const s of schema) objectsOf(s, out, depth + 1); return out; }
  if (schema.properties && typeof schema.properties === 'object') {
    out.push(schema);
    for (const v of Object.values(schema.properties)) objectsOf(v, out, depth + 1);
  }
  for (const k of ['items', 'oneOf', 'anyOf', 'allOf', 'additionalProperties']) if (schema[k]) objectsOf(schema[k], out, depth + 1);
  return out;
}
/** The object schemas a value's schema can hold: itself, its items, or one of its alternatives. */
function heldObjects(schema) {
  if (!schema || typeof schema !== 'object') return [];
  const out = [];
  if (schema.properties && typeof schema.properties === 'object') out.push(schema);
  if (schema.items) out.push(...heldObjects(schema.items));
  for (const k of ['oneOf', 'anyOf', 'allOf']) if (Array.isArray(schema[k])) for (const s of schema[k]) out.push(...heldObjects(s));
  return out;
}
/**
 * The keys of `shape` that `object` (an object schema) lacks, nested shapes held against the object under their key →
 * [key, …], empty when the object has every key the shape names.
 */
function strayIn(shape, object) {
  const stray = [];
  for (const { key, shape: nested } of shape.keys) {
    const s = object.properties[key];
    if (!s) { stray.push(key); continue; }
    if (nested) {
      const held = heldObjects(s);
      const best = held.map((o) => strayIn(nested, o)).sort((a, b) => a.length - b.length)[0];
      if (!best) stray.push(...[...shapeKeys(nested)].map((k) => `${key}.${k}`));
      else stray.push(...best.map((k) => `${key}.${k}`));
    }
  }
  return stray;
}

test('HM1: every operation\'s help names each list at the top of its answer by its key, in backticks or in a shape', () => {
  const unnamed = [];
  let lists = 0;
  for (const o of loaded().ops) {
    const props = (o.result && o.result.schema && o.result.schema.properties) || {};
    const help = helpOf(o);
    const inShapes = keysInShapes(help);
    for (const [k, s] of Object.entries(props)) {
      if (!isList(s)) continue;
      lists++;
      if (!help.includes(`\`${k}\``) && !inShapes.has(k)) unnamed.push(`${label(o)}: ${k}`);
    }
  }
  // The floor catches a walk that reads nothing: the catalog has 100 lists today, and the floor leaves room for some to
  // go (second read, Left 8).
  assert(lists >= 80, `the walk reads every list at the top of an answer (at least 80); read ${lists}`);
  assert(unnamed.length === 0, `each list of an answer is named in the help by its key, in backticks or in a shape, not as a plain word; unnamed: ${show(unnamed)}`);
});

test('HM2: every shape a help gives in braces names only keys of the part of its answer it describes', () => {
  const stray = [];
  const unread = [];
  let shapes = 0;
  for (const o of loaded().ops) {
    if (!o.result || !o.result.schema) continue;
    const top = o.result.schema;
    const objects = objectsOf(top);
    const texts = [[o.summary, false], [o.description, false], [o.result.description, true]];
    for (const [text, isResult] of texts) {
      if (typeof text !== 'string') continue;
      for (const g of bracesIn(text)) {
        if (CODE.includes(g)) continue;
        const shape = shapeOf(g);
        if (!shape.read) { unread.push(`${label(o)}: ${g.slice(0, 120)}`); continue; }
        shapes++;
        // A shape in the result's description gives the answer itself; any other gives one object of the answer.
        const against = isResult ? [top] : objects;
        const fits = against.map((x) => strayIn(shape, x)).sort((a, b) => a.length - b.length)[0];
        if (!fits || fits.length) stray.push(`${label(o)}: ${show(fits || [...shapeKeys(shape)])} in ${g}`);
      }
    }
  }
  assert(unread.length === 0, `each brace in a help is a shape the walk reads, or code it lists; unreadable: ${show(unread)}`);
  // As HM1's: the helps give 32 shapes today (second read, Left 8).
  assert(shapes >= 24, `the walk reads the shapes the helps give (at least 24); read ${shapes}`);
  assert(stray.length === 0, `each key a shape names is one the object it describes has; not there: ${show(stray)}`);
  const up = opOf('lifecycle', 'upload-backup');
  assert(up.result.schema.properties.offlineMs && up.result.schema.properties.offlineMs.type === 'integer', `upload-backup declares the offlineMs it answers; got ${show(up.result.schema.properties.offlineMs)}`);
});

test('HM3: no paragraph of any operation\'s description is over 400 words', () => {
  const long = [];
  for (const o of loaded().ops) {
    for (const p of String(o.description || '').split('\n\n')) if (wordsIn(p) > 400) long.push(`${label(o)}: ${wordsIn(p)} words, "${p.slice(0, 80)}…"`);
  }
  assert(long.length === 0, `paragraphs of at most 400 words; got ${show(long)}`);
});

test('HM4: rules check, check-brain, repair and list-rules say violation, never finding; check and check-brain name `violations`', () => {
  for (const name of ['check', 'check-brain', 'repair', 'list-rules']) {
    const o = opOf('rules', name);
    const texts = [
      ['summary', o.summary], ['description', o.description], ['result', o.result.description],
      ...(o.refusals || []).map((r) => [`refusal ${r.code}`, r.when]),
      ...Object.entries(o.inputs || {}).map(([n, i]) => [`input ${n}`, i.description]),
      ...descriptionsOf(o.result.schema).map((d) => ['the result\'s schema', d]),
    ];
    const said = texts.filter(([, t]) => /\bfindings?\b/i.test(String(t || ''))).map(([where, t]) => `${where}: ${String(t).match(/[^.]*\bfindings?\b[^.]*/i)[0].trim().slice(0, 160)}`);
    assert(said.length === 0, `rules ${name} says violation, as its key and rules repair's input do; it says finding in ${show(said)}`);
  }
  for (const name of ['check', 'check-brain']) {
    const o = opOf('rules', name);
    assert(o.description.includes('`violations`') && o.result.description.includes('`violations`'), `rules ${name}'s description and result name \`violations\`, in backticks; got ${show(o.result.description)}`);
    assert(/violation/.test(o.result.schema.properties.found.description), `rules ${name}'s found counts violations; got ${show(o.result.schema.properties.found.description)}`);
  }
});

test('HM5: graph describe-concept names `links` as each set\'s element count', () => {
  const o = opOf('graph', 'describe-concept');
  assert(/element count[^.;]*`links`|`links`[^.;]*element count/.test(o.description), `the description says each set's element count is \`links\`; got ${show(o.description.slice(o.description.indexOf('superset'), o.description.indexOf('superset') + 400))}`);
  const listed = o.result.schema.properties.sets.properties.listed.items.properties;
  assert(listed.links && listed.links.type === 'integer', `the answer's key is links, as shipped; got ${show(Object.keys(listed))}`);
});

test('HM6: graph create-concept\'s help gives the schema conceptNodes makes, and what an element must be given', () => {
  const { schema, key } = loaded();
  const o = opOf('graph', 'create-concept');
  const help = helpOf(o);
  assert(show(schema.required) === show([key]), `the schema requires the concept's section alone, under its key; got ${show(schema.required)}`);
  const section = schema.properties[key];
  const required = section.required;
  const unique = (section['x-tapestry'] && section['x-tapestry'].unique) || [];
  assert(show(required) === show(['name', 'slug']) && show(unique) === show(['name', 'slug']), `today's schema: name and slug required and unique (ADR tapestry-explorer-change/0003); got ${show({ required, unique })}`);
  const para = o.description.split('\n\n').find((p) => /schema/i.test(p) && /required/.test(p)) || '';
  assert(para, `a paragraph of the description gives the schema; got ${show(o.description)}`);
  assert(/under (the|its) concept's key/.test(para), `it says the section is under the concept's key; got ${show(para)}`);
  for (const f of required) assert(section.properties[f].type === 'string', `${f} is text in the schema`);
  const ticked = (fs) => fs.map((f) => `\`${f}\``);
  const listed = (fs) => (fs.length > 1 ? `${ticked(fs).slice(0, -1).join(', ')} and ${ticked(fs).slice(-1)[0]}` : ticked(fs)[0]);
  assert(para.includes(`${listed(required)} are required, each text`), `it names every required field in one clause, "${listed(required)} are required, each text"; got ${show(para)}`);
  assert(para.includes(`(\`${key}\` for a concept named ${NAME})`), `its example of the concept's key is the key the schema has, \`${key}\` for ${NAME}; got ${show(para)}`);
  assert(/unique/.test(para) && unique.every((f) => para.includes(`\`${f}\``)), `it names the unique ones; got ${show(para)}`);
  assert(/x-tapestry/.test(para), `it names the mark, x-tapestry.unique; got ${show(para)}`);
  assert(/graph create-element/.test(para) && para.includes('an element can be made from its name alone'), `it says graph create-element makes an element from its name alone (ADR tapestry-explorer-change/0003); got ${show(para)}`);
  assert(/graph add-property/.test(help) && /graph set-schema/.test(help), `it names the writes that change the schema; got ${show(para)}`);
});

test('HM7: rules check-brain\'s description is in parts: what it takes, what it answers, the rules, each rule, notJudged, notRun, complete and paging', () => {
  const o = opOf('rules', 'check-brain');
  const paras = o.description.split('\n\n');
  const long = paras.filter((p) => wordsIn(p) > 200).map((p) => `${wordsIn(p)} words: ${p.slice(0, 80)}…`);
  assert(long.length === 0, `each paragraph is at most 200 words; got ${show(long)}`);
  const starting = (re) => paras.find((p) => re.test(p));
  const takes = starting(/^What it takes\b/);
  assert(takes, `a paragraph begins "What it takes"; got ${show(paras.map((p) => p.slice(0, 40)))}`);
  for (const input of Object.keys(o.inputs)) assert(takes.includes(`\`${input}\``), `what it takes names \`${input}\`; got ${show(takes)}`);
  const answers = starting(/^What it answers\b/);
  assert(answers, `a paragraph begins "What it answers"; got ${show(paras.map((p) => p.slice(0, 40)))}`);
  for (const k of Object.keys(o.result.schema.properties)) assert(answers.includes(`\`${k}\``), `what it answers names \`${k}\`; got ${show(answers)}`);
  const rules = loaded().rules;
  const list = starting(/^The rules\b/);
  const missing = rules.map((r) => r.id.replace('graph-rule/', '')).filter((id) => !list || !holdsWord(list, id));
  assert(list && missing.length === 0, `a paragraph begins "The rules" and names all ${rules.length}, each as a whole word; missing ${show(missing)} from ${show(list)}`);
  for (const r of rules.filter((x) => x.built)) {
    const at = r.id.replace('graph-rule/', '');
    // Its own paragraph: the id, then a comma or a colon, then what it judges; not a paragraph that lists rules.
    assert(starting(new RegExp(`^${escape(at)}[,:] (?!R\\d)`)), `a paragraph of its own begins with ${at}; got ${show(paras.map((p) => p.slice(0, 40)))}`);
  }
  assert(starting(/^Each violation\b/) && starting(/^Each violation\b/).includes('`violations`'), 'a paragraph begins "Each violation", naming `violations`');
  for (const k of ['notJudged', 'notRun', 'complete']) assert(starting(new RegExp(`^\`${k}\``)), `a paragraph begins with \`${k}\``);
  assert(starting(/^Paging\b/), 'a paragraph begins "Paging"');
});

// Story 88: each check's help says what it covers, and what no check covers yet.

const CHECKS = Object.freeze([['rules', 'check'], ['rules', 'check-brain'], ['graph', 'list-misfits']]);
const NUMBERS = Object.freeze(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen']);
/** A count as the helps write it, in words. */
const inWords = (n) => NUMBERS[n] || String(n);
/** Whether `text` holds `word` whole, in any case. */
const holdsWordAnyCase = (text, word) => holdsWord(text.toLowerCase(), word.toLowerCase());
/** A list as the helps write one: a, b and c. */
const listed = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0]);
const sentencesOf = (p) => p.split(/(?<=[.!?])\s+/);
const leavesOut = (o) => o.description.split('\n\n').find((p) => /^What it leaves out\b/.test(p));
/** Every text of an operation: its help, its inputs' descriptions, its refusals' when and its result schema's descriptions. */
const everyTextOf = (o) => [
  [`${label(o)} summary`, o.summary], [`${label(o)} description`, o.description], [`${label(o)} result`, o.result && o.result.description],
  ...Object.entries(o.inputs || {}).map(([n, i]) => [`${label(o)} input ${n}`, i && i.description]),
  ...(o.refusals || []).map((r) => [`${label(o)} refusal ${r.code}`, r.when]),
  ...descriptionsOf(o.result && o.result.schema).map((d) => [`${label(o)} result schema`, d]),
].filter(([, t]) => typeof t === 'string');
const WRITES = Object.freeze([['graph', 'create-set'], ['graph', 'create-element'], ['graph', 'add-to-concept'], ['graph', 'update-node']]);
/** A write's concepts entry: the object schema of each item of the answer's `concepts`, the one that says `waiting`. */
function conceptsEntryOf(o) {
  const found = objectsOf(o.result.schema).map((x) => x.properties.concepts).filter((c) => c && c.items && c.items.properties && c.items.properties.waiting);
  assert(found.length === 1, `${label(o)}'s answer has one concepts list whose entry says waiting; got ${found.length}`);
  return found[0];
}
const SKILL = path.join(ROOT, 'clients/cli/skill/SKILL.md');
/** The skill's paragraph that names the rules group. */
const skillParagraph = () => fs.readFileSync(SKILL, 'utf8').split(/\n\s*\n/).find((p) => /\brules group\b/.test(p)) || '';
const builtIds = () => loaded().rules.filter((r) => r.built && /^graph-rule\/R\d+$/.test(r.id)).map((r) => r.id.replace('graph-rule/', ''));
const notBuiltIds = () => loaded().rules.filter((r) => !r.built).map((r) => r.id.replace('graph-rule/', ''));

test('HM8: rules check, rules check-brain and graph list-misfits each name the other two, and say second what they leave out', () => {
  for (const [group, name] of CHECKS) {
    const o = opOf(group, name);
    const help = helpOf(o);
    for (const [g, n] of CHECKS.filter(([g, n]) => !(g === group && n === name))) {
      assert(holdsWord(help, `${g} ${n}`), `${label(o)}'s help names \`${g} ${n}\` by its full command, as a whole word; got ${show(help.slice(0, 600))}`);
    }
    const paras = o.description.split('\n\n');
    assert(/^What it leaves out\b/.test(paras[1] || ''), `${label(o)}'s second paragraph begins "What it leaves out" (story 88, Choice 2); got ${show(paras.map((p) => p.slice(0, 40)))}`);
    assert(holdsWord(paras[1], 'element-fits-schema') && /whole graph/.test(paras[1]), `${label(o)}'s "What it leaves out" names element-fits-schema and the whole graph; got ${show(paras[1])}`);
    // Since graph list-misfits judges every concept when no concept is named, each says that is where element-fits-schema
    // is judged over the whole graph, and none says no operation does it yet.
    assert(/with no `concept`/.test(paras[1]) && !/whole graph yet/.test(paras[1]), `${label(o)}'s "What it leaves out" says graph list-misfits with no \`concept\` judges element-fits-schema over the whole graph, and not that nothing does yet; got ${show(paras[1])}`);
  }
});

test('HM9: each check\'s "What it leaves out" names what it never runs, as the code has it, and which check runs it', () => {
  const { coverage, book, ran, rules } = loaded();
  const never = coverage.notRun.map((x) => x.rule);
  const brainRuns = rules.filter((r) => r.built).map((r) => r.name);
  // rules check: each rule coverageOf leaves in notRun, by count and why, and no rule it runs.
  const check = leavesOut(opOf('rules', 'check'));
  assert(check, 'rules check has a "What it leaves out" paragraph');
  assert(holdsWordAnyCase(check, inWords(book.length)) && holdsWordAnyCase(check, inWords(ran.length)) && holdsWordAnyCase(check, inWords(never.length)),
    `it counts the rulebook's ${book.length} rules, the ${ran.length} it runs and the ${never.length} it never runs, in words; got ${show(check)}`);
  for (const why of [...new Set(coverage.notRun.map((x) => x.why))]) {
    const these = coverage.notRun.filter((x) => x.why === why).map((x) => x.rule);
    const s = sentencesOf(check).find((x) => x.includes(`\`${why}\``));
    assert(s && holdsWordAnyCase(s, inWords(these.length)), `a sentence counts the ${these.length} rules of \`${why}\`; got ${show(s || check)}`);
    const unnamed = these.filter((r) => !holdsWord(s, r));
    assert(unnamed.length === 0, `the \`${why}\` sentence names each of its rules, as coverageOf has them; missing ${show(unnamed)} from ${show(s)}`);
  }
  const named = book.filter((r) => holdsWord(check, r));
  const runs = named.filter((r) => !never.includes(r));
  assert(runs.length === 0, `every rule it names is one it never runs, so a rule that gains a scan fails here until the help changes; it names ${show(runs)}, which run`);
  const byBrain = never.filter((r) => brainRuns.includes(r));
  assert(byBrain.length > 0, `some rule rules check never runs, check-brain runs; got none of ${show(never)}`);
  const brainSentence = sentencesOf(check).find((x) => x.includes('`rules check-brain`'));
  assert(brainSentence && byBrain.every((r) => holdsWord(brainSentence, r)), `a sentence names \`rules check-brain\` beside each rule it runs that rules check never does, ${show(byBrain)}; got ${show(brainSentence || check)}`);
  // Two of the rules it never runs, check-brain judges under its own rules' names (review round 1, finding 5): R0 that
  // the database's uniqueness rule is in place, and R1 that every node is an instance of a concept other than word.
  const UNDER = Object.freeze({ 'tapestry-key-unique': 'R0', 'node-has-a-concept': 'R1' });
  for (const [r, id] of Object.entries(UNDER)) {
    assert(never.includes(r) && builtIds().includes(id), `setup: rules check never runs ${r}, and check-brain's ${id} is built; got ${show({ never, built: builtIds() })}`);
  }
  assert(brainSentence.includes(`its ${listed(Object.values(UNDER))} judge what ${listed(Object.keys(UNDER))} say`), `the sentence says check-brain's R0 and R1 judge what tapestry-key-unique and node-has-a-concept say; got ${show(brainSentence)}`);
  const notByBrain = never.filter((r) => !brainRuns.includes(r) && !(r in UNDER) && holdsWord(brainSentence, r));
  assert(notByBrain.length === 0, `that sentence names no rule check-brain doesn't run; got ${show(notByBrain)}`);
  const misfitsSentence = sentencesOf(check).find((x) => x.includes('`graph list-misfits`'));
  assert(misfitsSentence && /over one concept's elements or, with no `concept`, over the whole graph/.test(misfitsSentence), `the sentence naming \`graph list-misfits\` says it judges one concept's elements or, with no concept, the whole graph; got ${show(misfitsSentence)}`);

  // rules check-brain: R10 and R11 not built, its firmware rules the whole graph only, element-fits-schema not among them.
  const brain = leavesOut(opOf('rules', 'check-brain'));
  assert(brain, 'rules check-brain has a "What it leaves out" paragraph');
  const notBuilt = notBuiltIds();
  const builtSentence = sentencesOf(brain).find((x) => /\b(aren't|not) built\b/.test(x));
  assert(builtSentence && notBuilt.every((id) => holdsWord(builtSentence, id)), `a sentence says each rule not built isn't, ${show(notBuilt)}, each a whole word; got ${show(builtSentence || brain)}`);
  assert(/in `notRun` on every call/.test(builtSentence), `that sentence says they are in \`notRun\` on every call; got ${show(builtSentence)}`);
  const builtAsNot = builtIds().filter((id) => holdsWord(builtSentence, id));
  assert(builtAsNot.length === 0, `it names no built rule as not built; got ${show(builtAsNot)}`);
  const kept = rules.filter((r) => !/^graph-rule\/R\d+$/.test(r.id));
  assert(holdsWordAnyCase(brain, inWords(builtIds().length)) && /judge the whole graph only/.test(brain), `it says the ${builtIds().length} firmware rules built judge the whole graph only; got ${show(brain)}`);
  assert(/with a node's or a concept's `scope`/.test(brain) && new RegExp(`only the ${inWords(kept.length)} kept entries run`).test(brain), `it says a node's or a concept's scope runs only the ${kept.length} kept entries; got ${show(brain)}`);
  assert(/\(`cannot-run` in `notRun`, when asked for\)/.test(brain), `it says the firmware rules are \`cannot-run\` over such a scope only when asked for (review round 1, finding 2); got ${show(brain)}`);
  assert(!rules.some((r) => r.name === 'element-fits-schema') && /element-fits-schema[^.]*isn't among the/.test(brain), `it says element-fits-schema isn't among its rules, as its list has it; got ${show(brain)}`);

  // graph list-misfits: only its two rules; check-brain and rules check run the rest, and neither judges
  // element-fits-schema, which this read judges over the whole graph with no concept.
  const misfits = leavesOut(opOf('graph', 'list-misfits'));
  assert(misfits && /runs only element-fits-schema and enumerated-value-allowed/.test(misfits), `graph list-misfits's "What it leaves out" says it runs only its two rules; got ${show(misfits)}`);
  assert(sentencesOf(misfits).some((x) => x.includes('`rules check` runs the old rulebook')), `it says \`rules check\` runs the old rulebook's rules; got ${show(misfits)}`);
  assert(sentencesOf(misfits).some((x) => /^Neither judges element-fits-schema/.test(x) && /with no `concept`/.test(x) && /whole graph/.test(x)), `it says neither check judges element-fits-schema, and this read does over the whole graph with no concept; got ${show(misfits)}`);
  assert(brainRuns.includes('enumerated-value-allowed'), 'check-brain runs enumerated-value-allowed');
  assert(sentencesOf(misfits).some((x) => x.includes('`rules check-brain`') && holdsWord(x, 'enumerated-value-allowed') && /whole graph/.test(x)), `a sentence says \`rules check-brain\` runs enumerated-value-allowed over the whole graph; got ${show(misfits)}`);
});

test('HM10: rules check\'s and check-brain\'s `complete` is false on every instance today, and their help says why', () => {
  const { coverage } = loaded();
  assert(coverage.known === true && coverage.notRun.length > 0, `some rule of the rulebook never runs, so rules check's complete is never true; when none is left, the sentences saying so go; got ${show(coverage)}`);
  const notBuilt = notBuiltIds();
  assert(notBuilt.length > 0, 'some rule of check-brain\'s list isn\'t built; when all are, the sentences saying complete is never true go');
  const check = opOf('rules', 'check');
  assert(/`complete` is false on every instance today, whatever the graph holds/.test(check.description), `rules check's description says \`complete\` is false on every instance today; got ${show(check.description)}`);
  const checkComplete = check.description.split('\n\n').find((p) => /`complete` is false on every page that has a cursor/.test(p));
  assert(checkComplete && new RegExp(`Today ${inWords(coverage.notRun.length)} rules never run, so it is never true`).test(checkComplete), `its complete paragraph says today ${coverage.notRun.length} rules never run, so it is never true; got ${show(checkComplete)}`);
  const cs = check.result.schema.properties.complete.description;
  assert(/today always false/.test(cs) && /no scan or no code/.test(cs) && holdsWord(cs, inWords(coverage.notRun.length)), `its result's complete says today always false, since ${coverage.notRun.length} rules have no scan or no code; got ${show(cs)}`);
  const brain = opOf('rules', 'check-brain');
  const ids = listed(notBuilt);
  assert(/`complete` is false on every instance today, whatever the graph holds/.test(brain.description) && brain.description.includes(`${ids} aren't built`), `rules check-brain's description says \`complete\` is false on every instance today, ${ids} not built; got ${show(leavesOut(brain))}`);
  const brainComplete = brain.description.split('\n\n').find((p) => /^`complete`/.test(p));
  assert(brainComplete && brainComplete.includes(`Until ${ids} are built, it is false on every call.`), `its complete paragraph says so again; got ${show(brainComplete)}`);
  const bs = brain.result.schema.properties.complete.description;
  assert(/today always false/.test(bs) && bs.includes(`${ids} aren't built`), `its result's complete says today always false, since ${ids} aren't built; got ${show(bs)}`);
});

test('HM11: rules check-brain\'s first paragraph says a fresh install of firmware v1.0.0 already breaks R5', () => {
  const paras = opOf('rules', 'check-brain').description.split('\n\n');
  assert(holdsWord(paras[0], 'R5') && /firmware v1\.0\.0/.test(paras[0]) && /fresh install/.test(paras[0]), `the first paragraph names R5, firmware v1.0.0 and a fresh install; got ${show(paras[0])}`);
  assert(paras[0].includes('A fresh install of firmware v1.0.0 already breaks R5 before any write of yours'), `one sentence says a fresh install of firmware v1.0.0 already breaks R5, before any write of the caller's; got ${show(paras[0])}`);
  const r5 = paras.find((p) => /^R5, /.test(p));
  assert(r5 && r5.includes('A fresh install of firmware v1.0.0'), `R5's own paragraph keeps its sentence; got ${show(r5)}`);
});

test('HM12: no text of the checks, of _rules.js\'s shared items or of the writes\' concepts entry names a board id, a cache rebuild or something still to come', () => {
  const texts = [];
  for (const [g, n] of CHECKS) texts.push(...everyTextOf(opOf(g, n)));
  for (const [k, v] of Object.entries(loaded().shared)) {
    texts.push(...descriptionsOf(v).map((d) => [`_rules.js ${k}`, d]));
    if (typeof v.when === 'string') texts.push([`_rules.js ${k} when`, v.when]);
  }
  for (const [g, n] of WRITES) texts.push(...descriptionsOf(conceptsEntryOf(opOf(g, n))).map((d) => [`${g} ${n} concepts`, d]));
  texts.push(['the skill\'s paragraph on checks', skillParagraph()]);
  assert(texts.length > 100, `the walk reads the texts; read ${texts.length}`);
  const bad = texts.filter(([, t]) => /\bA\d+\.\d+/.test(t) || /cache rebuild/i.test(t) || /still to come/i.test(t))
    .map(([where, t]) => `${where}: ${t.match(/.{0,60}(\bA\d+\.\d+|cache rebuild|still to come).{0,40}/i)[0]}`);
  assert(bad.length === 0, `no board id, cache rebuild or still to come; got ${show(bad)}`);
  const when = loaded().shared.NOT_CHECKABLE.when;
  assert(/rules check-brain/.test(when), `not-checkable's when names rules check-brain, as its words do; got ${show(when)}`);
  const yet = everyTextOf(opOf('rules', 'check')).filter(([, t]) => /can't run it yet/.test(t)).map(([where]) => where);
  assert(yet.length === 0 && opOf('rules', 'check').description.includes('`no-scan`, its rule file declares no scan'), `rules check glosses no-scan as its rule file declaring no scan, with no "yet" (review round 1, finding 6); "yet" in ${show(yet)}`);
});

test('HM13: the writes\' concepts entry says no graph operation runs the derive step yet, and the caller has nothing to do', () => {
  const entries = WRITES.map(([g, n]) => [`${g} ${n}`, conceptsEntryOf(opOf(g, n)).items.properties]);
  for (const [where, p] of entries) {
    assert(/nothing for the caller to do/.test(p.problem.description) && /`waiting`/.test(p.problem.description), `${where}: problem says, when \`waiting\`, there is nothing for the caller to do; got ${show(p.problem.description)}`);
    assert(/[Nn]o graph operation runs that step yet/.test(p.waiting.description) && /nothing for the caller to do/.test(p.waiting.description), `${where}: waiting says no graph operation runs the derive step yet, and there is nothing for the caller to do; got ${show(p.waiting.description)}`);
    assert(!/waits for/.test(p.problem.description), `${where}: problem doesn't say the concept waits for something; got ${show(p.problem.description)}`);
  }
  const [, first] = entries[0];
  for (const [where, p] of entries.slice(1)) {
    assert(p.problem.description === first.problem.description && p.waiting.description === first.waiting.description, `${where}'s problem and waiting say what create-set's say; got ${show([p.problem.description, p.waiting.description])}`);
  }
});

test('HM14: the skill says no one operation says whether the graph is sound, and points to the rules group in words', () => {
  const skill = fs.readFileSync(SKILL, 'utf8');
  const naming = sentencesOf(skill.replace(/\n/g, ' ')).filter((s) => /\brules group\b/.test(s));
  assert(naming.length === 1, `one sentence names the rules group; got ${show(naming)}`);
  const para = skillParagraph();
  assert(/No one operation says whether the graph is sound/.test(para), `it says no one operation says whether the graph is sound; got ${show(para)}`);
  assert(/Start with the checks in the rules group: each one's help says what it covers, what it leaves out, and which other check covers that/.test(para),
    `it says to start with the checks in the rules group, whose help says what each covers, leaves out, and which other check covers that (review round 1, finding 4); got ${show(para)}`);
  // No operation of the catalog by its command, and none by a name of its own: a hyphenated name, or a single word but
  // check, which the sentence uses as a plain noun ("which other check").
  const ops = loaded().ops.filter((o) => holdsWord(para, `${o.group} ${o.name}`) || ((o.name.includes('-') || (o.group === 'rules' && o.name !== 'check')) && holdsWord(para, o.name)));
  assert(ops.length === 0, `it names no operation of the catalog; got ${show(ops.map(label))}`);
  // The skill names operations by job (ADR graph-operations-foundation/0006, amendment of 2026-12-11), so it may name a
  // check as `rules <name>`, but each such name is an operation of the catalog, and it shows no tapestry rules command.
  assert(!/tapestry rules\b/.test(skill), 'the skill shows no tapestry rules command');
  const rulesSpans = [...skill.matchAll(/`rules ([a-z][a-z0-9-]*)`/g)].map((m) => m[1]);
  const rulesOps = loaded().ops.filter((o) => o.group === 'rules').map((o) => o.name);
  assert(rulesSpans.every((n) => rulesOps.includes(n)), `each \`rules <name>\` the skill names is an operation of the catalog; got ${show(rulesSpans)}`);
  const section = skill.split('## Find and call an operation')[1].split('\n## ')[0];
  assert(section.includes(para), `the sentence is in "Find and call an operation"; got ${show(section)}`);
});

// Story 92: the skill says what to do when a person's word meets a firmware concept, and when a node is in two concepts.
// Each backticked span of its two sections has a row that says what the span must be, and each row holds against the
// loaded catalog or firmware 1.0.0's manifest (ADR graph-operations-first-slice/0092 Decision 2).

const FIRST = 'Before you make a concept';
const SECOND = 'A node in more than one concept';
const MANIFEST = path.join(ROOT, 'firmware/versions/v1.0.0/manifest.json');
const slugsOf = () => JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).concepts.map((c) => c.slug);
const skillText = () => fs.readFileSync(SKILL, 'utf8');
/** The skill's headings: each line that begins `## `, the marker left off. */
const headingsOf = () => skillText().split(/\r?\n/).filter((l) => /^## /.test(l)).map((l) => l.slice(3));
/** The skill's text from the line `## <title>` to the next line that begins `## `, the heading left off. */
function sectionOf(title) {
  const lines = skillText().split(/\r?\n/);
  const at = lines.map((l, i) => (l === `## ${title}` ? i : -1)).filter((i) => i >= 0);
  assert(at.length === 1, `the skill has one heading \`## ${title}\`; found ${at.length}`);
  const rest = lines.slice(at[0] + 1);
  const end = rest.findIndex((l) => /^## /.test(l));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n').trim();
}
/** Each span between single backticks, as test/external-cli.test.js's shownCommands reads them. */
const spansIn = (text) => [...text.matchAll(/`([^`\n]+)`/g)].map((m) => m[1].trim());
const paragraphsOf = (text) => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
const ticked = (s) => `\`${s}\``;

const CC = ['graph', 'create-concept'];
const LM = ['graph', 'list-misfits'];
const ATC = ['graph', 'add-to-concept'];
const UN = ['graph', 'update-node'];
/** "Before you make a concept": each span, and what it must be. */
const CITED_FIRST = Object.freeze([
  ...['create-concept', 'describe-concept', 'create-element', 'create-set', 'link-set', 'delete-concept'].map((n) => ({ span: `graph ${n}`, kind: 'op' })),
  ...['set', 'list', 'image', 'dog', 'dog-breed'].map((s) => ({ span: s, kind: 'slug' })),
  { span: 'firmware-concept', kind: 'refusal', ops: [['graph', 'add-property'], ['graph', 'set-schema'], ['graph', 'update-concept']] },
  { span: 'outcome', kind: 'result', ops: [CC], path: 'outcome' },
  { span: 'already-exists', kind: 'enum', ops: [CC], path: 'outcome' },
  { span: 'concept.firmware', kind: 'result', ops: [CC], path: 'concept.firmware', required: true },
  { span: 'similar', kind: 'result', ops: [CC], path: 'similar' },
  { span: 'firmware', kind: 'result', ops: [CC], path: 'similar[].firmware', required: true },
  { span: 'match', kind: 'result', ops: [CC], path: 'similar[].match', required: true },
  { span: 'shares-word', kind: 'enum', ops: [CC], path: 'similar[].match' },
  { span: 'schema', kind: 'result', ops: [['graph', 'describe-concept']], path: 'schema' },
  { span: 'properties', kind: 'result', ops: [['graph', 'describe-concept']], path: 'properties' },
  { span: 'made-elsewhere', kind: 'refusal', ops: [['graph', 'create-element']] },
  { span: 'dryRun', kind: 'input', ops: [['graph', 'delete-concept']] },
  { span: 'pet dog', kind: 'example' },
  { span: 'tapestry lifecycle status', kind: 'cli' },
  // Story tapestry-explorer-change #15 (ADR tapestry-explorer-change/0015 Decision 2): look a concept's name up first, in
  // lookup-name's concept mode, whose repeat is the concept create-concept would answer already-exists with.
  { span: 'graph lookup-name --name <word> --of concepts', kind: 'call' },
  { span: 'repeat', kind: 'result', ops: [['graph', 'lookup-name']], path: 'repeat' },
]);
/** "A node in more than one concept": each span, and what it must be. */
const CITED_SECOND = Object.freeze([
  ...['link-set', 'describe-concept', 'list-misfits', 'add-to-concept', 'update-node', 'create-concept', 'create-element', 'describe-node', 'unlink-set'].map((n) => ({ span: `graph ${n}`, kind: 'op' })),
  { span: 'superset', kind: 'result', ops: [['graph', 'describe-concept']], path: 'superset' },
  { span: 'concepts', kind: 'result', ops: [['graph', 'link-set'], ['graph', 'create-element'], ['graph', 'describe-node']], path: 'concepts' },
  { span: 'note', kind: 'result', ops: [['graph', 'link-set']], path: 'note' },
  // Story graph-operations-first-slice #102: a link may close a loop, which the answer names.
  { span: 'loop', kind: 'result', ops: [['graph', 'link-set']], path: 'loop' },
  { span: 'concept', kind: 'input', ops: [LM, ATC, UN] },
  { span: 'no-schema', kind: 'refusal', ops: [LM] },
  { span: 'node', kind: 'input', ops: [ATC, UN] },
  { span: 'fields', kind: 'input', ops: [ATC, UN] },
  { span: 'already-element', kind: 'enum', ops: [ATC], path: 'outcome' },
  { span: 'cursor', kind: 'result', ops: [LM], path: 'cursor' },
  { span: 'misfits', kind: 'result', ops: [LM], path: 'misfits' },
  { span: 'firmware', kind: 'result', ops: [LM], path: 'firmware' },
  { span: 'fits', kind: 'result', ops: [['graph', 'create-element'], ['graph', 'describe-node']], path: 'concepts[].fits' },
  { span: 'no-json', kind: 'enum', ops: [LM], path: 'elements[].outcome' },
  // Story graph-operations-first-slice #104: word's link stays, unlink-set refuses it and gives it back.
  { span: 'word-link', kind: 'refusal', ops: [['graph', 'unlink-set']] },
  { span: 'wordLink', kind: 'result', ops: [['graph', 'unlink-set']], path: 'wordLink' },
  { span: 'restored', kind: 'enum', ops: [['graph', 'unlink-set']], path: 'wordLink' },
  { span: 'tapestry lifecycle status', kind: 'cli' },
  // Story graph-operations-first-slice #129: the third step may follow cursor with the CLI's own --all-pages.
  { span: '--all-pages', kind: 'flag' },
  ...['pet', 'pet dog', 'pet cat'].map((s) => ({ span: s, kind: 'example' })),
]);
const SECTIONS = Object.freeze([[FIRST, CITED_FIRST], [SECOND, CITED_SECOND]]);
/** The section that names the operations by job, and each job's own section with its row in that section's table, in
 *  order (ADR graph-operations-foundation/0006, amendment of 2026-12-11). */
const JOBS_HEADING = 'The operations, by job';
const JOBS = Object.freeze([
  ['Find', 'Find'], ['Read', 'Read'], ['Make', 'Make'], ['Change', 'Change'], ['Remove', 'Remove'], ['Check', 'Check'],
  ['Share and look after the instance', 'Share and look after'],
]);
/** The example names the sections may use (story 92, AC10). */
const EXAMPLES = Object.freeze(['pet', 'pet dog', 'pet cat']);

/**
 * The schema at a path of an operation's result → { schema, parent, key }, or null when a step isn't there. A path is
 * keys joined by dots; `[]` after a key steps into its list's items.
 */
function resultAt(o, at) {
  let s = o.result && o.result.schema;
  let parent = null;
  let key = null;
  for (const step of at.split('.')) {
    const list = step.endsWith('[]');
    key = list ? step.slice(0, -2) : step;
    if (!s || !s.properties || !s.properties[key]) return null;
    parent = s;
    s = s.properties[key];
    if (list) { if (!s.items) return null; s = s.items; }
  }
  return { schema: s, parent, key };
}
/** Why a row doesn't hold → [reason, …], empty when it holds. */
function rowProblems(row) {
  const { ops } = loaded();
  const out = [];
  const each = (row.ops || []).map(([g, n]) => [`${g} ${n}`, ops.find((x) => x.group === g && x.name === n)]);
  for (const [l, o] of each) if (!o) out.push(`the catalog declares no ${l}`);
  if (out.length) return out;
  switch (row.kind) {
    case 'op': {
      const [g, n] = row.span.split(' ');
      if (!ops.some((x) => x.group === g && x.name === n)) out.push('no such operation');
      break;
    }
    case 'input':
      for (const [l, o] of each) if (!(o.inputs || {})[row.span]) out.push(`${l} takes no input ${row.span}`);
      break;
    case 'refusal':
      for (const [l, o] of each) if (!(o.refusals || []).some((r) => r.code === row.span)) out.push(`${l} has no refusal ${row.span}`);
      break;
    case 'result':
      for (const [l, o] of each) {
        const at = resultAt(o, row.path);
        if (!at) out.push(`${l}'s result has no ${row.path}`);
        else if (row.required && !(at.parent.required || []).includes(at.key)) out.push(`${l}'s result doesn't require ${row.path}`);
      }
      break;
    case 'enum':
      for (const [l, o] of each) {
        const at = resultAt(o, row.path);
        if (!at || !Array.isArray(at.schema.enum) || !at.schema.enum.includes(row.span)) out.push(`${l}'s result ${row.path} has no ${row.span} in its enum`);
      }
      break;
    case 'slug':
      if (!slugsOf().includes(row.span)) out.push('firmware 1.0.0 has no concept with this slug');
      break;
    case 'cli': {
      const o = ops.find((x) => x.group === 'lifecycle' && x.name === 'status');
      if (row.span !== 'tapestry lifecycle status') out.push('the one command shown is tapestry lifecycle status');
      if (!o) out.push('the catalog declares no lifecycle status');
      else if (!resultAt(o, 'firmware.installedVersion')) out.push("lifecycle status's result has no firmware.installedVersion");
      break;
    }
    case 'call': {
      // An operation with its flags: `<group> <name>` then `--<input> <value>` pairs. Each flag is an input of that operation;
      // a value written out (not `<placeholder>`) is in that input's enum when it has one (story tapestry-explorer-change #15).
      const [g, nm, ...rest] = row.span.split(' ');
      const o = ops.find((x) => x.group === g && x.name === nm);
      if (!o) { out.push(`the catalog declares no ${g} ${nm}`); break; }
      if (rest.length % 2 !== 0 || rest.length === 0) { out.push('flags come in `--<input> <value>` pairs'); break; }
      for (let i = 0; i < rest.length; i += 2) {
        const flag = rest[i];
        const value = rest[i + 1];
        const input = /^--[\w-]+$/.test(flag) ? (o.inputs || {})[flag.slice(2)] : null;
        if (!input) { out.push(`${g} ${nm} takes no input ${flag}`); continue; }
        const allowed = (input.schema && input.schema.enum) || input.enum;
        if (!/^<[^>]+>$/.test(value) && Array.isArray(allowed) && !allowed.includes(value)) out.push(`${g} ${nm}'s ${flag} takes none of ${value}; its enum is ${show(allowed)}`);
      }
      break;
    }
    case 'flag': {
      // A flag of the CLI's own, from its paging table (ADR graph-operations-first-slice/0129 Decision 1).
      const { PAGING } = require(path.join(ROOT, 'clients/cli/src/commands.js'));
      if (!PAGING || ![PAGING.all, PAGING.max].includes(row.span)) out.push("it is no flag of the CLI's paging table");
      break;
    }
    case 'example': {
      if (ops.some((x) => `${x.group} ${x.name}` === row.span)) out.push('an example is an operation');
      if (slugsOf().includes(row.span)) out.push('an example is a firmware 1.0.0 slug');
      if (ops.some((x) => (x.refusals || []).some((r) => r.code === row.span))) out.push('an example is a refusal code');
      break;
    }
    default:
      out.push(`no kind ${row.kind}`);
  }
  return out;
}

test('HM15: the skill has "Before you make a concept", the title create-concept\'s note cites, in the order the story gives', () => {
  const source = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/create-concept.js'), 'utf8');
  const line = source.split(/\r?\n/).find((l) => /^const FIRMWARE_NOTE\s*=/.test(l)) || '';
  const cited = /section "([^"]+)"/.exec(line);
  assert(cited, `create-concept.js sets FIRMWARE_NOTE on one line that cites a section; got ${show(line)}`);
  assert(cited[1] === FIRST, `the note cites "${FIRST}"; got ${show(cited[1])}`);
  assert(skillText().split(/\r?\n/).filter((l) => l === `## ${cited[1]}`).length === 1, `the skill has one line \`## ${cited[1]}\``);
  const section = sectionOf(cited[1]);
  const steps = [
    ['`firmware-concept`', section.indexOf(ticked('firmware-concept'))],
    ['`graph create-concept`', section.indexOf(ticked('graph create-concept'))],
    ['`already-exists` with `concept.firmware`', section.split('\n').map((l, i, ls) => (l.includes(ticked('already-exists')) && l.includes(ticked('concept.firmware')) ? ls.slice(0, i).join('\n').length : -1)).find((i) => i >= 0)],
    ['`similar`', section.indexOf(ticked('similar'))],
    ['`graph describe-concept`', section.indexOf(ticked('graph describe-concept'))],
    ['a table', section.search(/^\|/m)],
    ['`graph delete-concept`', section.indexOf(ticked('graph delete-concept'))],
    ['a sentence with "ask"', section.search(/\bask\b/)],
    ['"the name you chose and why"', section.indexOf('the name you chose and why')],
  ];
  const missing = steps.filter(([, i]) => i === undefined || i < 0).map(([w]) => w);
  assert(missing.length === 0, `the section holds each step; missing ${show(missing)} from ${show(section)}`);
  for (let i = 1; i < steps.length; i++) assert(steps[i][1] > steps[i - 1][1], `${steps[i - 1][0]} comes before ${steps[i][0]}; got ${show(steps)}`);
  for (const phrase of ['You may make elements and sets under a firmware concept', "with the person's word, in the singular"]) {
    assert(section.includes(phrase), `the section says ${show(phrase)}; got ${show(section)}`);
  }
  const rows = section.split('\n').filter((l) => /^\|/.test(l));
  assert(rows.length === 6 && /^\|[-| ]+\|$/.test(rows[1]), `the table is a header row, its rule and four rows; got ${show(rows)}`);
  const paras = paragraphsOf(section);
  const last = paras[paras.length - 1];
  assert(/^On firmware 1\.0\.0/.test(last), `the last paragraph opens "On firmware 1.0.0"; got ${show(last)}`);
  assert(last.includes(ticked('dog')) && last.includes(ticked('dog-breed')), `it names \`dog\` and \`dog-breed\`; got ${show(last)}`);
  assert(last.includes('Never make an element or a set under either, and never link to either'), `it says never to make an element or a set under either, and never to link to either; got ${show(last)}`);
  assert(last.includes('Treat them as the fourth case'), `it treats both as the fourth case; got ${show(last)}`);
  assert(last.includes('`tapestry lifecycle status` gives the version of the firmware installed'), `it says \`tapestry lifecycle status\` gives the version of the firmware installed; got ${show(last)}`);
  const others = paras.slice(0, -1).filter((p) => p.includes(ticked('dog-breed')));
  assert(others.length === 0, `no other paragraph names \`dog-breed\`, so the last comes out alone; got ${show(others)}`);
  // The section quotes the second section's title; it must be that heading's words.
  const quoted = /the section "([^"]+)"/.exec(section);
  assert(quoted && quoted[1] === SECOND && headingsOf().includes(quoted[1]), `the section quotes "${SECOND}", a heading of the skill; got ${show(quoted && quoted[1])}`);
});

test('HM16: the first section\'s table gives four cases, each with its own move', () => {
  const rows = sectionOf(FIRST).split('\n').filter((l) => /^\|/.test(l)).slice(2).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  assert(rows.length === 4 && rows.every((r) => r.length === 2), `four rows of two cells; got ${show(rows)}`);
  const [one, two, three, four] = rows.map((r) => r[1]);
  assert(one.includes('A refusal `made-elsewhere` says what makes that kind of node'), `the first says a refusal \`made-elsewhere\` says what makes that kind of node; got ${show(one)}`);
  assert(one.includes(ticked('graph create-element')) && one.includes(ticked('graph create-set')) && !one.includes(ticked('graph link-set')), `the first uses firmware's concept, with \`graph create-element\` and \`graph create-set\`, and no \`graph link-set\`; got ${show(one)}`);
  assert(/narrower name/.test(two) && two.includes(ticked('graph link-set')), `the second makes a concept under a narrower name, linked with \`graph link-set\`; got ${show(two)}`);
  assert(/narrower name/.test(three), `the third makes a concept under a narrower name; got ${show(three)}`);
  const ops = loaded().ops.map(label);
  assert(/link nothing/.test(four) && !spansIn(four).some((s) => ops.includes(s)), `the fourth says "link nothing" and names no operation; got ${show(four)}`);
  const firsts = rows.map((r) => r[0]);
  assert(new Set(firsts).size === 4, `each case is its own; got ${show(firsts)}`);
});

test('HM17: the skill has "A node in more than one concept", and it gives the steps after a link in order', () => {
  const section = sectionOf(SECOND);
  const paras = paragraphsOf(section);
  assert(section.includes('every concept whose class thread reaches it') && section.includes('one section for each'), `it says a node is an instance of every concept whose class thread reaches it, with one section for each; got ${show(paras[0])}`);
  const link = paras.find((p) => p.includes(ticked('graph link-set')));
  assert(link && link.startsWith("To put one concept under a broader one, link its superset under the broader concept's superset; `graph describe-concept` gives each as `superset`."), `the link paragraph opens with how to put one concept under a broader one; got ${show(link)}`);
  assert(link && /checks no schema/.test(link) && link.includes(ticked('concepts')) && link.includes(ticked('note')), `a paragraph says \`graph link-set\` checks no schema, and names its \`concepts\` and \`note\`; got ${show(link)}`);
  const items = section.split('\n').filter((l) => /^\d+\. /.test(l));
  assert(items.length >= 2, `a numbered list of steps; got ${show(items)}`);
  assert(items[0].includes(ticked('graph list-misfits')), `the first step runs \`graph list-misfits\`; got ${show(items[0])}`);
  assert(['graph add-to-concept', 'graph update-node', 'already-element', 'node', 'concept', 'fields'].every((s) => items[1].includes(ticked(s))), `the second step names \`graph add-to-concept\`, \`graph update-node\`, \`already-element\`, \`node\`, \`concept\` and \`fields\`; got ${show(items[1])}`);
  assert(items[0].includes("A concept whose schema is missing or can't be used is refused `no-schema`, and the refusal says why."), `the first step says when \`no-schema\` is the refusal; got ${show(items[0])}`);
  assert(items[1].includes("the section must fit the concept's schema, which `graph describe-concept` gives") && items[1].includes("a concept made by `graph create-concept` asks only for a name and a slug, which it fills from the node's name") && items[1].includes('It adds no second link'), `the second step says the section must fit the schema, notes create-concept's name and slug, and says it adds no second link; got ${show(items[1])}`);
  assert(items[2] && items[2].includes('when `misfits` is 0'), `the third step is done when \`misfits\` is 0; got ${show(items[2])}`);
  const later = paras.find((p) => /made later/.test(p));
  assert(later && later.includes(ticked('graph create-element')) && later.includes(ticked('graph update-node')) && !later.includes(ticked('graph add-to-concept')), `one paragraph says an element made later with \`graph create-element\` fills broader sections with \`graph update-node\` (not \`graph add-to-concept\`); got ${show(later)}`);
  assert(later.includes('name and slug alone') && !later.includes("that concept's section only") && ['node', 'concept', 'fields', 'concepts', 'fits'].every((s) => later.includes(ticked(s))), `that paragraph says it gets each broader section with name and slug alone and names \`node\`, \`concept\`, \`fields\`, \`concepts\` and \`fits\`; got ${show(later)}`);
  const check = paras.find((p) => p.includes(ticked('graph describe-node')));
  assert(check && check.includes(ticked('fits')) && check.includes('with no `concept`') && check.includes(ticked('firmware')), `one paragraph names \`graph describe-node\` with \`fits\`, and \`graph list-misfits\` with no \`concept\` with \`firmware\`; got ${show(check)}`);
  for (const phrase of ["null when it can't be judged", 'It names each node once, with each concept it fails, and lists firmware\'s own nodes apart, under `firmware`.', 'An entry marked `no-json` has no JSON to judge and is no misfit.', 'Follow `cursor` as above.']) {
    assert(check.includes(phrase), `that paragraph says ${show(phrase)}; got ${show(check)}`);
  }
});

test('HM18: the two sections come right after the Make job\'s section and before the Change job\'s, the first before the second', () => {
  // ADR graph-operations-foundation/0006, amendment of 2026-12-11: the skill names its operations by job, and the two
  // sections belong to making.
  const heads = headingsOf();
  const at = heads.indexOf('Answers, refusals and exit codes');
  assert(at >= 0, `the skill has "Answers, refusals and exit codes"; got ${show(heads)}`);
  const want = ['Answers, refusals and exit codes', JOBS_HEADING, ...JOBS.slice(0, 3).map(([h]) => h), FIRST, SECOND, ...JOBS.slice(3).map(([h]) => h), 'Never'];
  assert(show(heads.slice(at, at + want.length)) === show(want), `the headings run ${show(want)}, with none between; got ${show(heads.slice(at))}`);
});

test('HM19: every backticked span of the two sections has a row, every row\'s span is there, and operations are named `<group> <operation>`', () => {
  const graphNames = loaded().ops.filter((o) => o.group === 'graph').map((o) => o.name);
  for (const [title, rows] of SECTIONS) {
    const spans = [...new Set(spansIn(sectionOf(title)))];
    const names = rows.map((r) => r.span);
    assert(new Set(names).size === names.length, `${title}: one row for each span; got ${show(names)}`);
    const noRow = spans.filter((s) => !names.includes(s));
    assert(noRow.length === 0, `${title}: each span has a row in its table; no row for ${show(noRow)}`);
    const gone = names.filter((s) => !spans.includes(s));
    assert(gone.length === 0, `${title}: each row's span is in the section; not there ${show(gone)}`);
    const commands = spans.filter((s) => /^tapestry(\s|$)/.test(s) && s !== 'tapestry lifecycle status');
    assert(commands.length === 0, `${title}: no span is a tapestry command but \`tapestry lifecycle status\`; got ${show(commands)}`);
    const bare = spans.filter((s) => graphNames.includes(s));
    assert(bare.length === 0, `${title}: each graph operation is named \`graph <name>\`, never by its name alone; got ${show(bare)}`);
    assert(!/\brules group\b/.test(sectionOf(title)), `${title}: it doesn't say "rules group", which HM14 holds to one sentence`);
  }
});

test('HM23: the jobs table names each operation of the catalog once, the skill names no operation the catalog lacks, and each job\'s section names its row\'s operations', () => {
  // ADR graph-operations-foundation/0006, amendment of 2026-12-11: the skill names the operations, grouped by job. This
  // test is what keeps it in step with the catalog: an operation added or taken away fails it until the skill follows.
  const ops = loaded().ops.map((o) => `${o.group} ${o.name}`);
  const groups = [...new Set(loaded().ops.map((o) => o.group))];
  const section = sectionOf(JOBS_HEADING);
  const rows = section.split('\n').filter((l) => /^\|/.test(l)).slice(2).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  assert(show(rows.map(([job]) => job)) === show(JOBS.map(([, job]) => job)), `the table's rows are the jobs, in order: ${show(JOBS.map(([, j]) => j))}; got ${show(rows.map(([j]) => j))}`);
  const inRow = rows.map(([, cell]) => spansIn(cell));
  const named = inRow.flat();
  const twice = named.filter((n, i) => named.indexOf(n) !== i);
  assert(twice.length === 0, `each operation is in one row; twice: ${show(twice)}`);
  const missing = ops.filter((o) => !named.includes(o));
  assert(missing.length === 0, `the table names every operation of the catalog; missing ${show(missing)}`);
  const anywhere = spansIn(skillText()).filter((s) => { const m = /^(\S+) (\S+)$/.exec(s); return m && groups.includes(m[1]); });
  const unknown = anywhere.filter((s) => !ops.includes(s));
  assert(unknown.length === 0, `each \`<group> <name>\` the skill names is an operation of the catalog; not so: ${show(unknown)}`);
  JOBS.forEach(([heading], i) => {
    const text = sectionOf(heading);
    const absent = inRow[i].filter((o) => !spansIn(text).includes(o));
    assert(absent.length === 0, `"${heading}" names each operation of its row; missing ${show(absent)}`);
  });
});

test('HM20: each row holds, by its kind, against the catalog or firmware 1.0.0\'s manifest', () => {
  const bad = [];
  for (const [title, rows] of SECTIONS) for (const row of rows) for (const why of rowProblems(row)) bad.push(`${title}: \`${row.span}\` (${row.kind}): ${why}`);
  assert(bad.length === 0, `each span is what its row says; not so: ${show(bad)}`);
});

test('HM21: create-concept\'s and link-set\'s help point to the skill\'s sections by their titles', () => {
  const cc = opOf('graph', 'create-concept').description.split('\n\n');
  assert(cc.length === 4, `create-concept's description has four paragraphs; got ${cc.length}`);
  const ccRun = `Each entry, and \`concept\`, has \`firmware\`: whether it is firmware's own. When one is firmware's, the CLI skill's section "${FIRST}" says what to do. None of them stops the create.`;
  assert(cc[3].includes(ccRun), `its fourth paragraph says ${show(ccRun)}; got ${show(cc[3])}`);
  const ls = opOf('graph', 'link-set').description.split('\n\n');
  assert(ls.length === 3, `link-set's description has three paragraphs; got ${ls.length}`);
  const lsRun = `\`graph add-to-concept\` gives an element the section it lacks. The CLI skill's section "${SECOND}" gives the steps in order. A link inside one concept`;
  assert(ls[1].includes(lsRun), `its second paragraph says ${show(lsRun)}; got ${show(ls[1])}`);
  const heads = headingsOf();
  for (const [where, text] of [['create-concept', cc[3]], ['link-set', ls[1]]]) {
    const quoted = [...text.matchAll(/the CLI skill's section "([^"]+)"/gi)].map((m) => m[1]);
    assert(quoted.length === 1 && heads.includes(quoted[0]), `${where}'s paragraph quotes one title, a heading of the skill; got ${show(quoted)}`);
  }
});

test('HM22: neither section names a board id or something still to come, and its examples are pet, pet dog and pet cat', () => {
  for (const [title, rows] of SECTIONS) {
    const text = sectionOf(title);
    const bad = text.match(/\b[A-Z]\d+\.\d+|\byet\b|\bsoon\b|\bwill be\b|\bnot built\b/gi);
    assert(!bad, `${title}: no board id, "yet", "soon", "will be" or "not built"; got ${show(bad)}`);
    const others = rows.filter((r) => r.kind === 'example' && !EXAMPLES.includes(r.span)).map((r) => r.span);
    assert(others.length === 0, `${title}: each example is one of ${show(EXAMPLES)}; got ${show(others)}`);
  }
});

test('HM24: link-set\'s firmware-prunes says word\'s link for R10 never counts; migrate\'s run-tapestry-keys-first names word-over-concepts; delete-concept says word\'s link goes with the concept', () => {
  const when = (o, code) => ((o.refusals || []).find((r) => r.code === code) || {}).when || '';
  const prunes = when(opOf('graph', 'link-set'), 'firmware-prunes');
  assert(/link from word's superset/.test(prunes) && /R10/.test(prunes) && /never counts/.test(prunes), `firmware-prunes' when; got ${prunes}`);
  const first = when(opOf('lifecycle', 'migrate'), 'run-tapestry-keys-first');
  assert(holdsWord(first, 'word-over-concepts'), `run-tapestry-keys-first's when; got ${first}`);
  const dc = helpOf(opOf('graph', 'delete-concept'));
  assert(/the link from word's superset to its superset among them/.test(dc), 'delete-concept\'s description says the link from word\'s superset goes with it');
});

/** An input's schema in the loaded catalog. */
function inputOf(group, name, input) {
  const i = (opOf(group, name).inputs || {})[input];
  assert(i && i.schema, `${group} ${name} takes the input ${input}`);
  return i.schema;
}
/** The one line of a section that begins with `opening`. */
function lineOf(title, opening) {
  const lines = sectionOf(title).split('\n').filter((l) => l.startsWith(opening));
  assert(lines.length === 1, `"${title}" has one line that begins ${show(opening)}; found ${lines.length}`);
  return lines[0];
}
const holdsAll = (line, phrases) => { for (const p of phrases) assert(line.includes(p), `the line says ${show(p)}; got ${show(line)}`); };

test('HM25: the Answering rules give the cheap path, and each number, input and key they name is the operation\'s own', () => {
  const searched = lineOf('Answering', "- Read the search's answer before you open any node");
  holdsAll(searched, ['its name, its concepts and a passage, at most 200 characters', '`limit` takes up to 200 matches a page', '`concept`']);
  assert(inputOf('graph', 'search', 'limit').maximum === 200, "search's limit goes to 200");
  inputOf('graph', 'search', 'concept');
  const lean = resultAt(opOf('graph', 'search'), 'matches').schema.items.oneOf;
  for (const match of lean) for (const k of ['name', 'concepts', 'passage']) assert(match.properties[k], `each view of a match has ${k}`);
  assert(lean.every((m) => /at most 200 characters/.test(m.properties.passage.description)), 'a passage is at most 200 characters');

  const walked = lineOf('Answering', '- Before you answer, follow the links');
  holdsAll(walked, ['`graph walk`', 'up to 100 keys as `from`', 'one step away', '`depth`', '`types`', '`direction`']);
  assert(inputOf('graph', 'walk', 'from').maxItems === 100, 'walk takes 100 start nodes');
  assert(inputOf('graph', 'walk', 'depth').default === 1, 'walk goes one step by default');
  for (const i of ['types', 'direction']) inputOf('graph', 'walk', i);
  const reached = resultAt(opOf('graph', 'walk'), 'nodes').schema.items;
  for (const k of ['name', 'path']) assert(reached.required.includes(k), `a node a walk reaches has ${k}`);

  const linked = lineOf('Answering', '- When the question is how one node connects to others');
  holdsAll(linked, ['`graph list-relationships`', 'up to 200', 'its type, its direction and the other node\'s name and key']);
  assert(inputOf('graph', 'list-relationships', 'limit').maximum === 200, "list-relationships' limit goes to 200");

  const opened = lineOf('Answering', "- When you need a node's fields");
  holdsAll(opened, ['`graph describe-node`', '`view` as `lean`', 'one node a call', 'the slow way']);
  assert(inputOf('graph', 'describe-node', 'node').type === 'string', 'describe-node takes one node');
  assert(inputOf('graph', 'describe-node', 'view').enum.includes('lean'), 'describe-node has a lean view');
  assert(resultAt(opOf('graph', 'describe-node'), 'json'), "describe-node's lean view gives the node's fields, as json");

  const looked = lineOf('Answering', '- Prefer one call that answers many nodes');
  holdsAll(looked, ['`graph lookup-nodes`', 'up to 100 as `nodes`', 'name and kind, but not its fields']);
  assert(inputOf('graph', 'lookup-nodes', 'nodes').maxItems === 100, 'lookup-nodes takes 100 keys');
  assert(show(Object.keys(resultAt(opOf('graph', 'lookup-nodes'), 'nodes').schema.items.properties)) === show(['tapestryKey', 'exists', 'name', 'workedOutName', 'kind']),
    'lookup-nodes gives names and kinds alone; when it gives fields too, this rule and the one on describe-node change');

  const flags = sectionOf('Answering').split('\n').filter((l) => l.startsWith('- ') && /`--|\btapestry --/.test(l));
  assert(flags.length === 0, `no rule shows a flag of the command's, since the MCP server copies the rules; got ${show(flags)}`);
});

test('HM26: the skill gives the shape of graph list-relationships\' answer key for key, and the name of the list in the other reads it names', () => {
  const section = sectionOf('Answers, refusals and exit codes');
  const lr = opOf('graph', 'list-relationships');
  const outer = /`graph list-relationships` answers `(\{ "success": true, "data": \{([^{}]*)\} \})`/.exec(section);
  assert(outer, `the section gives the answer's keys; got ${show(section)}`);
  const keys = [...outer[2].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert(show(keys) === show(lr.result.schema.required), `they are the answer's own, in order: ${show(lr.result.schema.required)}; got ${show(keys)}`);
  const block = /```\n([\s\S]*?)```/.exec(section.slice(outer.index));
  const item = JSON.parse(block[1]);
  const want = lr.result.schema.properties.relationships.items;
  assert(show(Object.keys(item)) === show(want.required), `an item's keys are ${show(want.required)}; got ${show(Object.keys(item))}`);
  assert(show(Object.keys(item.node)) === show(want.properties.node.required), `its node's keys are ${show(want.properties.node.required)}; got ${show(Object.keys(item.node))}`);
  assert(want.properties.direction.enum.includes(item.direction), 'its direction is one the answer gives');
  const names = section.split('\n').find((l) => l.startsWith('`data.node` is the node you asked about'));
  assert(names && names.includes('With `--all-pages`, `data` is a list'), `a line says which node is which, and what --all-pages changes; got ${show(names)}`);
  for (const [list, ops, said] of [
    ['matches', ['search'], '`matches` in `graph search`'],
    ['nodes', ['walk', 'lookup-nodes'], '`nodes` in `graph walk` and `graph lookup-nodes`'],
    ['elements', ['list-elements'], '`elements` in `graph list-elements`'],
  ]) {
    holdsAll(names, [said]);
    for (const n of ops) { const at = resultAt(opOf('graph', n), list); assert(at && isList(at.schema), `graph ${n} answers its list as ${list}`); }
  }
});

test('HM27: Make opens with how to build from a source, and what it says of each operation holds', () => {
  const section = sectionOf('Make');
  assert(section.startsWith('When you build from a source'), `Make opens with building from a source; got ${show(section.slice(0, 200))}`);
  const find = lineOf('Make', '- Before the first write, find what is already there');
  holdsAll(find, ['`graph search`', '`q`, up to 300 characters', 'any of their words', 'give `concept`', 'no input narrows it by field', '`field` it matched in', '`graph lookup-name`', '`graph walk`', 'up to 100 a call', "Don't read the whole graph"]);
  assert(inputOf('graph', 'search', 'q').maxLength === 300, "search's q holds 300 characters");
  const S2 = require(path.join(ROOT, 'src/operations/catalog/graph/_search.js'));
  const { words, forms } = S2.words('Rover Beagle');
  assert(S2.holds({ name: 'Rover' }, words, forms).held.size === 1 && / OR /.test(S2.luceneOf(words, forms)), 'a node that holds one of the words is a match');
  const one = lineOf('Make', '- Have one writer at a time');
  holdsAll(one, ['never run two writing commands at once', 'little spare memory']);
  const batch = lineOf('Make', '- Put about 15 entries in each `graph batch`');
  holdsAll(batch, ['costs seconds however many entries are in it', 'more as the graph grows', 'fewer, fuller calls', 'About 15 is the size that has been tried']);
  const searchInputs = Object.keys(opOf('graph', 'search').inputs);
  assert(searchInputs.includes('concept') && !searchInputs.some((i) => /field/i.test(i)), `search narrows by concept and has no input for a field; got ${show(searchInputs)}`);

  // One call writes a fact with its source: update-node's node takes a reference to the step that made the fact.
  const B2 = require(path.join(ROOT, 'src/operations/catalog/graph/_batch.js'));
  const fact = lineOf('Make', '- Write a fact and its source in one call');
  holdsAll(fact, ["`graph create-element`'s `fields`", '`create-element` step with a label in `as`', '`update-node` step with `{ "ref": "<label>" }` as its `node`', 'two steps and still counts as one of the 15']);
  assert(B2.keyInputsOf(B2.KINDS['update-node'].declaration).includes('node'), "a batch reads a reference in update-node's node");

  // A taken name: the step's label names the element that was there, so a later step would change it.
  const taken = lineOf('Make', '- Look up every name before you use it');
  holdsAll(taken, ['a name you have changed to avoid a clash included', '`graph lookup-name` with `concept`', '`repeat`', '`already-exists`', 'changes that element']);
  assert(resultAt(opOf('graph', 'lookup-name'), 'repeat'), 'lookup-name answers repeat');
  assert(B2.KINDS['create-element'].made({ outcome: 'already-exists', element: { tapestryKey: 'k' } }) === 'k', 'on already-exists the label names the element that was there');
  const stop = lineOf('Make', '- When a write answers `already-exists`, stop');
  holdsAll(stop, ['read that element', '`graph history` with its key as `node`', '`was`', '`now`']);
  inputOf('graph', 'history', 'node');
  assert(/change: 'field-changed',[^\n]*was: c\.was, now: c\.now/.test(fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/update-node.js'), 'utf8')), "update-node's entry holds each field's old and new value");
  const back = lineOf('Make', '- A write that times out');
  holdsAll(back, ['`outcome-unknown`', 'Read back before you send it again', '`graph history`', 'newest changes first', '`graph lookup-name`', 'saved whole or not at all']);
  assert(/newest first/.test(opOf('graph', 'history').description), 'history answers the newest first');
  assert(/all or nothing/.test(opOf('graph', 'batch').summary), 'a batch is all or nothing');
  const order = [find, one, batch, fact, taken, stop, back].map((l) => section.indexOf(l));
  assert(order.every((x, i) => i === 0 || x > order[i - 1]) && section.indexOf('- A concept: `graph create-concept`') > order[6], 'they come in that order, before the operations');
});

test('HM28: Check says how to check your own entries by searches and lists, and each read it names takes what it says', () => {
  const paras = paragraphsOf(sectionOf('Check'));
  const at = paras.findIndex((p) => p.startsWith('To check your own entries, use searches and lists.'));
  assert(at >= 0 && at === paras.length - 3, `it comes with its list right before the last paragraph, on violations; got ${show(paras.map((p) => p.slice(0, 60)))}`);
  const doubles = lineOf('Check', '- Doubles:');
  holdsAll(doubles, ['`graph list-elements`', 'up to 200 a page', 'name and key', '`graph search`', '`concept`', '`graph describe-node` only when']);
  assert(inputOf('graph', 'list-elements', 'limit').maximum === 200, "list-elements' limit goes to 200");
  for (const k of ['name', 'tapestryKey']) assert(resultAt(opOf('graph', 'list-elements'), 'elements').schema.items.required.includes(k), `an element has ${k}`);
  const none = lineOf('Check', '- Entries with no source');
  holdsAll(none, ['`graph walk`', 'up to 100 keys as `from`', '`types`', 'to the last page', '`complete` is false', '`graph list-elements`', '`graph list-misfits`']);
  assert(resultAt(opOf('graph', 'walk'), 'complete').schema.type === 'boolean', 'a walk says whether it finished');
  inputOf('graph', 'list-misfits', 'concept');
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
