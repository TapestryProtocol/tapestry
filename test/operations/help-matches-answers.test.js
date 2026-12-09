'use strict';
/**
 * Each operation's help says what its answer holds, by the answer's own keys — its own suite, run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/graph-operations-first-slice/67-help-matches-answers.md (AC1, AC2, AC4, AC5, AC6)
 *   Plan:  engineering-team/stories/graph-operations-first-slice/67-help-matches-answers.test-plan.md
 *
 * Stack-free and in no process but a child's: one child, with every service endpoint dead and HOME its own folder,
 * loads the repo's catalog as the routes load it, and builds the concept graph create-concept makes for one name
 * (_concepts.js's conceptNodes); it prints the declarations' texts and schemas and that concept's JSON schema, and
 * every test reads those. The help is what `tapestry <group> <operation> --help` shows: the summary, the description
 * and the result's description (src/operations/cli.js, clients/cli/src/operations.js).
 *
 *   HM1  every operation's help names each list at the top of its answer by its key                        [AC1, AC6]
 *   HM2  every shape a help gives in braces names only keys its answer has                                 [AC2, AC6]
 *   HM3  no paragraph of any operation's description is over 400 words                                     [AC5, AC6]
 *   HM4  rules check, check-brain, repair and list-rules say violation, never finding; check and check-brain
 *        name `violations`                                                                                 [AC1]
 *   HM5  graph describe-concept names `links` as each set's element count                                  [AC1]
 *   HM6  graph create-concept's help gives the schema conceptNodes makes: the section, each required field,
 *        each unique one, what create-element must be given, and the writes that change it                 [AC4]
 *   HM7  rules check-brain's description: paragraphs of at most 200 words; what it takes, naming each input;
 *        what it answers, naming each key; the rules; a paragraph for each built rule; notJudged, notRun,
 *        complete and paging each a paragraph of their own                                                 [AC5]
 */

const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: help matches answers');

const NAME = 'coffee house';
const PLURAL = 'coffee houses';

let LOADED = null;
/** The catalog's declarations and create-concept's schema for NAME, read once in a child → { ops, schema, key, rules }. */
function loaded() {
  if (LOADED) return LOADED;
  const dir = tmp('help-matches-answers-');
  const script = `
    const { loadOperations } = require(${show(path.join(ROOT, 'src/operations/index.js'))});
    const K = require(${show(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'))});
    const B = require(${show(path.join(ROOT, 'src/operations/brain-rules/index.js'))});
    const { deriveAllNames } = require(${show(path.join(ROOT, 'src/lib/conceptNames.js'))});
    const { operations, problems } = loadOperations();
    const names = deriveAllNames(${show(NAME)}, ${show(PLURAL)});
    const built = K.conceptNodes({ names, d: 'coffee-house', ta: process.env.TA_PUBKEY });
    const tag = built.nodes.jsonSchema.tags.find((t) => t[0] === 'json');
    const out = {
      problems,
      ops: operations.map((o) => ({ group: o.group, name: o.name, summary: o.summary, description: o.description, result: o.result, refusals: o.refusals, inputs: o.inputs })),
      schema: JSON.parse(tag[1]).jsonSchema,
      key: names.oKeys.singular,
      rules: B.RULES.map((r) => ({ id: r.id, name: r.name, built: !!r.rule })),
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

/** Every key of a schema, at any depth, through properties, items and the combinators. */
function keysOf(schema, out = new Set(), depth = 0) {
  if (!schema || typeof schema !== 'object' || depth > 20) return out;
  if (Array.isArray(schema)) { for (const s of schema) keysOf(s, out, depth + 1); return out; }
  if (schema.properties && typeof schema.properties === 'object') {
    for (const [k, v] of Object.entries(schema.properties)) { out.add(k); keysOf(v, out, depth + 1); }
  }
  for (const k of ['items', 'oneOf', 'anyOf', 'allOf', 'additionalProperties']) if (schema[k]) keysOf(schema[k], out, depth + 1);
  return out;
}
/** Every description string in a schema, at any depth. */
function descriptionsOf(schema, out = [], depth = 0) {
  if (!schema || typeof schema !== 'object' || depth > 20) return out;
  if (Array.isArray(schema)) { for (const s of schema) descriptionsOf(s, out, depth + 1); return out; }
  if (typeof schema.description === 'string') out.push(schema.description);
  for (const v of Object.values(schema)) if (v && typeof v === 'object') descriptionsOf(v, out, depth + 1);
  return out;
}
/**
 * The keys each shape in braces names, as [shape, [key, …]]: `{ a, b: x, c }` names a, b and c. A brace whose items
 * hold a quote or a bracket is code or JSON, not a shape, and is skipped; an item whose left side isn't a plain
 * identifier (a placeholder's tail, such as `URI-encoded>`) is skipped.
 */
function shapesIn(text) {
  const out = [];
  for (const m of text.matchAll(/\{([^{}]*)\}/g)) {
    const inside = m[1];
    if (!inside.trim() || /["'()[\]]/.test(inside)) continue;
    const keys = inside.split(',').map((item) => item.split(':')[0].trim()).filter((k) => /^[A-Za-z][A-Za-z0-9]*$/.test(k));
    if (keys.length) out.push([m[0], keys]);
  }
  return out;
}

test('HM1: every operation\'s help names each list at the top of its answer by its key', () => {
  const unnamed = [];
  for (const o of loaded().ops) {
    const props = (o.result && o.result.schema && o.result.schema.properties) || {};
    const help = helpOf(o);
    for (const [k, s] of Object.entries(props)) if (s && s.type === 'array' && !holdsWord(help, k)) unnamed.push(`${label(o)}: ${k}`);
  }
  assert(unnamed.length === 0, `each list of an answer is named in the help by its key; unnamed: ${show(unnamed)}`);
});

test('HM2: every shape a help gives in braces names only keys its answer has', () => {
  const stray = [];
  let shapes = 0;
  for (const o of loaded().ops) {
    if (!o.result || !o.result.schema) continue;
    const keys = keysOf(o.result.schema);
    for (const [shape, named] of shapesIn(helpOf(o))) {
      shapes++;
      for (const k of named) if (!keys.has(k)) stray.push(`${label(o)}: ${k} in ${shape}`);
    }
  }
  assert(shapes >= 15, `the walk reads the shapes the helps give (at least 15); read ${shapes}`);
  assert(stray.length === 0, `each key a shape names is one its answer has; not in the answer: ${show(stray)}`);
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
    assert(o.description.includes('`violations`') && /violations/.test(o.result.description), `rules ${name}'s description and result name \`violations\`; got ${show(o.result.description)}`);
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
  for (const f of required) {
    assert(para.includes(`\`${f}\``), `it names the required field \`${f}\`; got ${show(para)}`);
    assert(section.properties[f].type === 'string', `${f} is text in the schema`);
  }
  assert(/each text/.test(para), `it says each is text; got ${show(para)}`);
  assert(/unique/.test(para) && unique.every((f) => para.includes(`\`${f}\``)), `it names the unique ones; got ${show(para)}`);
  assert(/x-tapestry/.test(para), `it names the mark, x-tapestry.unique; got ${show(para)}`);
  assert(/graph create-element/.test(para) && /`fields`/.test(para) && /`description`/.test(para), `it says graph create-element's fields must give a description; got ${show(para)}`);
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
  assert(list && rules.every((r) => list.includes(r.id.replace('graph-rule/', ''))), `a paragraph begins "The rules" and names all ${rules.length}; got ${show(list)}`);
  for (const r of rules.filter((x) => x.built)) {
    const at = r.id.replace('graph-rule/', '');
    assert(starting(new RegExp(`^${escape(at)}\\b`)), `a paragraph begins with ${at}; got ${show(paras.map((p) => p.slice(0, 40)))}`);
  }
  assert(starting(/^Each violation\b/) && starting(/^Each violation\b/).includes('`violations`'), 'a paragraph begins "Each violation", naming `violations`');
  for (const k of ['notJudged', 'notRun', 'complete']) assert(starting(new RegExp(`^\`${k}\``)), `a paragraph begins with \`${k}\``);
  assert(starting(/^Paging\b/), 'a paragraph begins "Paging"');
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
