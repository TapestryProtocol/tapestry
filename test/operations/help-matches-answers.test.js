'use strict';
/**
 * Each operation's help says what its answer holds, by the answer's own keys, and each check's help says what it covers
 * and what no check covers yet — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/67-help-matches-answers.md (AC1, AC2, AC4, AC5, AC6)
 *          engineering-team/stories/graph-operations-first-slice/88-checks-say-what-they-cover.md (AC1 to AC7)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/67-help-matches-answers.test-plan.md
 *          engineering-team/stories/graph-operations-first-slice/88-checks-say-what-they-cover.test-plan.md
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
 *        field in one clause, each unique one, that create-element's fields must give a description, and the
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
    const { operations, problems } = loadOperations();
    const L = loadRules();
    const ran = L.rules.filter((r) => typeof r.scan === 'function').map((r) => r.name);
    const names = deriveAllNames(${show(NAME)}, ${show(PLURAL)});
    const built = K.conceptNodes({ names, d: 'coffee-house', ta: process.env.TA_PUBKEY });
    const tag = built.nodes.jsonSchema.tags.find((t) => t[0] === 'json');
    const out = {
      problems,
      ops: operations.map((o) => ({ group: o.group, name: o.name, summary: o.summary, description: o.description, result: o.result, refusals: o.refusals, inputs: o.inputs })),
      schema: JSON.parse(tag[1]).jsonSchema,
      key: names.oKeys.singular,
      rules: B.RULES.map((r) => ({ id: r.id, name: r.name, built: !!r.rule })),
      book: X.rulebook().map((r) => r.name),
      ran,
      coverage: X.coverageOf({ ran, book: X.rulebook(), loaded: L.rules, problems: L.problems }),
      shared: Object.fromEntries(Object.entries(X).filter(([, v]) => v && typeof v === 'object')),
    };
    process.stdout.write('\\n@@' + JSON.stringify(out) + '@@\\n');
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
 * Brace groups in a help that are code, not shapes: JSON Schema examples, a Cypher map and the empty object. Any other
 * group the reader can't read as a shape fails HM2.
 */
const CODE = Object.freeze(["{source: 'b-tag'}", '{"enum": ["a", "b"]}', '{"items": {"type": "integer"}}', '{}']);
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
  assert(show(required) === show(['name', 'slug', 'description']) && show(unique) === show(['name', 'slug']), `today's schema: name, slug and description required, name and slug unique; got ${show({ required, unique })}`);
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
  assert(/graph create-element/.test(para) && para.includes('its `fields` must give a `description`'), `it says graph create-element's fields must give a description; got ${show(para)}`);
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
  assert(!/tapestry rules\b/.test(skill) && !/`rules /.test(skill), 'the skill shows no tapestry rules command');
  const section = skill.split('## Find and call an operation')[1].split('\n## ')[0];
  assert(section.includes(para), `the sentence is in "Find and call an operation"; got ${show(section)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
