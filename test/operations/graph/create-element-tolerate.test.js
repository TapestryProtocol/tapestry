'use strict';
/**
 * graph create-element --tolerate, alone and as a step of graph batch — its own suite, found and run by
 * test/operations.test.js.
 *   Story: engineering-team/stories/dlist-watchlist/6-create-element-tolerates-a-misfit.md (AC1–AC5)
 *   ADR:   engineering-team/decisions/dlist-watchlist/0006-create-element-tolerate.md (Decisions 1–7)
 *   Plan:  engineering-team/stories/dlist-watchlist/6-create-element-tolerates-a-misfit.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/createElementGraph.js's seed for test/helpers/graphFake.js (its header
 * says what each node is for), with the harness's spy on everything that signs or reads a key; and, for
 * enumerated-value-allowed, over test/helpers/enumerationGraph.js's linked seed, where bot's project is enumerated by
 * project's elements. beagle's section requires name, slug and description, each text; gadget's requires size, an
 * integer; scroll has no schema.
 *
 * TOL, one run: tolerated misfits (a field left out, a wrong type), one that fits, a repeat, the refusals tolerate never
 * lets through, refusals without it, a batch with a tolerated step and one without, the command and the listing; HIST
 * reads TOL's graph back through graph history. ENUM: enumerated-value-allowed's value-not-allowed, tolerated alone and
 * beside a misfit of the schema, and refused without tolerate.
 *
 *   CT1  without tolerate, or with tolerate false, a misfit is refused invalid-fields as today, nothing is made, and
 *        the refusal names tolerate as the way on; its input is still the one that mends it
 *   CT2  with tolerate true a misfit is made: gadget's Widget Four without the size gadget requires, none made up
 *   CT3  the answer lists every problem in tolerated, as add-to-concept's does, and its verdict says it doesn't fit
 *   CT4  the change entry records a misfit-tolerated change with the same problems; graph history finds it
 *   CT5  a wrong type is tolerated too: Biscuit Two into beagle with a description that isn't text, kept as given
 *   CT6  tolerate on an element that fits makes it as today: tolerated empty, no misfit-tolerated change
 *   CT7  a tolerated element, repeated, is already-exists: nothing changes or is recorded, tolerated empty
 *   CT8  tolerate never lets through no-schema, bad-fields, made-elsewhere, or a tolerate that isn't a boolean
 *   CT9  enumerated-value-allowed: a value an enumerated field doesn't allow is tolerated, beside a schema misfit too;
 *        without tolerate the refusal names tolerate and still says nothing changed
 *   CT10 a create-element step of graph batch takes tolerate: the step's data lists what was tolerated; the same
 *        batch without it is refused whole, the refusal naming tolerate
 *   CT11 the command takes --tolerate true with no sign-in, and its entry is the command's; nothing is signed
 *   CT12 it is listed with tolerate, a boolean, false by default; repeatKey stays concept and name; its description
 *        and /docs say what tolerate does, naming both rules
 *   CT13 every answer validates against the declared result, which requires tolerated
 *   CT14 the written docs say so: BIBLE §10's Intentional Violations and the catalog's create-element row
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');
const E = require('../../helpers/createElementGraph');
const EG = require('../../helpers/enumerationGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: graph create-element --tolerate');

const ROUTE = '/api/tapestry/graph/create-element';
const BATCH = '/api/tapestry/graph/batch';
const DECL = path.join(ROOT, 'src/operations/catalog/graph/create-element.js');
const RULE4 = 'element-fits-schema';
const RULE10 = 'enumerated-value-allowed';
/** Words a refusal uses to name tolerate as the way on (ADR dlist-watchlist/0006 Decision 3). */
const NAMES_TOLERATE = /\btolerate\b/;
/** A refusal's closing sentence, false once tolerate has made the element (ADR dlist-watchlist/0001 Amendment 1, item 1). */
const NOTHING_CHANGED = /Nothing changed\.?\s*$/;

const post = (id, caller, body, extra = {}) => ({ id, method: 'POST', url: ROUTE, caller, body, ...extra });
const make = (id, concept, name, fields, extra = {}, caller = 'owner') => post(id, caller, { concept, name, ...(fields === undefined ? {} : { fields }), ...extra });
const ce = (inputs, as) => ({ op: 'create-element', ...(as === undefined ? {} : { as }), inputs });
const batch = (id, steps) => ({ id, method: 'POST', url: BATCH, caller: 'owner', body: { steps } });
const get = (id, url) => ({ id, method: 'GET', url, caller: 'owner' });

function runOn(file, requests, { cli = [], spy = false } = {}) {
  const r = S.runHarness({ spy, scenarios: [{ graphFake: { stateFile: file }, requests, cli }] }, { dir: path.dirname(file) });
  return S.answered(r);
}

// ── reading a state ──
const byName = (g, name) => g.nodes.filter((n) => n.props.name === name && n.labels.includes('ListItem'));
const entriesIn = (g) => g.nodes.filter((n) => n.labels.includes('GraphChange'));
const changeOf = (d, name) => ((d && d.change && d.change.changes) || []).filter((c) => c.change === name);
const err = (body) => String(body && body.error);
const messagesOf = (problems) => (Array.isArray(problems) ? problems : []).map((p) => String(p && p.message));
const toleratedWords = (d) => [
  ...(d.tolerated || []).flatMap((x) => [String(x && x.message), ...messagesOf(x && x.problems)]),
  ...changeOf(d, 'misfit-tolerated').flatMap((c) => messagesOf(c.problems)),
];

// ── TOL: the run most tests read ──
let TOL = null;
function tol() {
  if (TOL) return TOL;
  TOL = (async () => {
    const seed = await E.seedCreateElement();
    const k = seed.keys;
    const file = seed.file(tmp('create-element-tolerate-'));
    const before = S.readState(file);
    const a = runOn(file, [
      make('missing', k.gadget, 'Widget Four', undefined, { tolerate: true }),
      make('missing-again', k.gadget, 'Widget Four', undefined, { tolerate: true }),
      make('wrong-type', k.beagle, 'Biscuit Two', { description: 5 }, { tolerate: true }),
      make('fits', k.gadget, 'Widget Five', { size: 5, color: 'green' }, { tolerate: true }),
      make('no-tolerate', k.gadget, 'Widget Six'),
      make('tolerate-false', k.gadget, 'Widget Seven', undefined, { tolerate: false }),
      make('no-schema', k.scroll, 'Parchment', undefined, { tolerate: true }),
      make('bad-fields', k.gadget, 'Widget Eight', { name: 'Someone Else' }, { tolerate: true }),
      make('made-elsewhere', k.graphRule, 'A Rule', undefined, { tolerate: true }),
      make('not-boolean', k.gadget, 'Widget Nine', undefined, { tolerate: 'yes' }),
      batch('batch-tolerated', [ce({ concept: k.beagle, name: 'Batch Fits', fields: { description: 'fits' } }, 'a'), ce({ concept: k.gadget, name: 'Batch Misfit', tolerate: true }, 'b')]),
      batch('batch-strict', [ce({ concept: k.beagle, name: 'Strict Fits', fields: { description: 'fits' } }), ce({ concept: k.gadget, name: 'Strict Misfit' })]),
      { id: 'list', method: 'GET', url: '/api/tapestry/operations', caller: 'admin' },
    ], {
      spy: true,
      cli: [{ id: 'cli', argv: ['graph', 'create-element', '--concept', k.gadget, '--name', 'Command Widget', '--tolerate', 'true'] }],
    });
    return { a, k, file, before, after: S.readState(file) };
  })();
  return TOL;
}
async function ok(id) {
  const x = (await tol()).a.req(id);
  assert(x.status === 200 && x.body && x.body.data, `${id} must answer 200 (ADR dlist-watchlist/0006 Decision 1: create-element takes tolerate); got ${x.status} ${show(x.body).slice(0, 600)}`);
  return x.body.data;
}
/** The one tolerated item for `rule` in an answer, asserted to be there. */
function toleratedBy(d, rule, id) {
  assert(Array.isArray(d.tolerated), `${id}: the answer has tolerated, a list (Decision 4); got ${show(d).slice(0, 400)}`);
  const items = d.tolerated.filter((t) => t && t.rule === rule);
  assert(items.length === 1, `${id}: tolerated lists one item for ${rule}; got ${show(d.tolerated)}`);
  return items[0];
}

let HIST = null;
function hist() {
  if (HIST) return HIST;
  HIST = (async () => {
    const { file, k } = await tol();
    const d = await ok('missing');
    return runOn(file, [
      get('h-gadget', `/api/tapestry/graph/history?node=${k.gadget}&limit=200`),
      get('h-element', `/api/tapestry/graph/history?node=${d.element.tapestryKey}&limit=50`),
    ]);
  })();
  return HIST;
}

// ── AC3: without tolerate, as today ──
test('CT1 [AC3, Decision 3]: without tolerate, or with tolerate false, a misfit is refused invalid-fields as today, nothing is made, and the refusal names tolerate as the way on', async () => {
  const { a, after } = await tol();
  for (const [id, name] of [['no-tolerate', 'Widget Six'], ['tolerate-false', 'Widget Seven']]) {
    const x = a.req(id);
    assert(x.status === 400 && x.body.code === 'invalid-fields' && x.body.rule === RULE4, `${id}: refused 400 invalid-fields by ${RULE4}; got ${x.status} ${show(x.body).slice(0, 400)}`);
    assert(err(x.body).startsWith("The element's JSON doesn't fit the JSON schema of") && /gadget\.size/.test(err(x.body)), `${id}: the rule's own message comes first, naming gadget.size; got ${show(err(x.body))}`);
    assert(NAMES_TOLERATE.test(err(x.body)), `${id}: the refusal ends by naming tolerate, which makes the element anyway (Decision 3); got ${show(err(x.body))}`);
    assert(x.body.input === 'fields', `${id}: the refusal still names fields, the input that mends it (story graph-operations-first-slice #67, AC3); got ${show(x.body).slice(0, 400)}`);
    assert(byName(after, name).length === 0, `${id}: no element named ${name} was made`);
  }
});

// ── AC1: a misfit is made when tolerated ──
test('CT2 [AC1, Decisions 1 and 2]: with tolerate true a misfit is made: Widget Four joins gadget without the size gadget requires, and none is made up', async () => {
  const d = await ok('missing');
  const { k, after } = await tol();
  assert(d.outcome === 'created' && d.element && d.element.concept === k.gadget, `created in gadget, as an element that fits is; got ${show(d).slice(0, 400)}`);
  const j = C.json(after, d.element.tapestryKey) || {};
  assert(show(j.gadget) === show({ name: 'Widget Four', slug: 'widget-four' }), `gadget's section holds its name and slug alone: no size is made up; got ${show(j.gadget)}`);
  assert(changeOf(d, 'element-created').length === 1, `the entry records element-created, as any create's does; got ${show(d.change).slice(0, 500)}`);
});

test('CT3 [AC1, Decision 4]: the answer lists every problem in tolerated, as add-to-concept\'s does, and its verdict for gadget says the element doesn\'t fit', async () => {
  const d = await ok('missing');
  const { k } = await tol();
  const t = toleratedBy(d, RULE4, 'missing');
  assert(t.code === 'invalid-fields' && t.concept === k.gadget, `the tolerated item is ${RULE4}'s invalid-fields, about gadget; got ${show(t)}`);
  assert(messagesOf(t.problems).some((m) => /`?gadget\.size`? is required/.test(m)), `its problems name gadget.size as required; got ${show(t.problems)}`);
  assert(/doesn't fit the JSON schema of/.test(String(t.message)) && /gadget\.size/.test(String(t.message)), `its message is the refusal's own words, naming gadget.size; got ${show(t.message)}`);
  assert(d.tolerated.length === 1, `only ${RULE4} found anything: tolerated has one item; got ${show(d.tolerated)}`);
  assert(toleratedWords(d).every((m) => !NOTHING_CHANGED.test(m)), `no tolerated words end "Nothing changed.": the element was made (ADR dlist-watchlist/0001 Amendment 1, item 1); got ${show(toleratedWords(d))}`);
  const v = (d.concepts || [])[0];
  assert(v && v.concept === k.gadget && v.fits === false && messagesOf(v.problems).some((m) => /gadget\.size/.test(m)), `the answer's verdict for gadget, first, says it doesn't fit, naming gadget.size; got ${show(d.concepts)}`);
  assert(/tolerate/.test(String(d.note)), `the note says the element was made with tolerate; got ${show(d.note)}`);
});

test('CT4 [AC4, Decision 5]: the change entry records a misfit-tolerated change with the same problems, and graph history finds it by the concept and by the element', async () => {
  const d = await ok('missing');
  const { k } = await tol();
  const t = toleratedBy(d, RULE4, 'missing');
  const mt = changeOf(d, 'misfit-tolerated');
  assert(mt.length === 1 && mt[0].node === d.element.tapestryKey && mt[0].concept === k.gadget && mt[0].rule === RULE4, `one misfit-tolerated change, naming the element, the concept and the rule; got ${show(d.change).slice(0, 600)}`);
  assert(show(mt[0].problems) === show(t.problems), `its problems are the answer's; got ${show(mt[0].problems)} beside ${show(t.problems)}`);
  const h = await hist();
  for (const id of ['h-gadget', 'h-element']) {
    const x = h.req(id);
    assert(x.status === 200, `${id} answers 200; got ${x.status} ${show(x.body).slice(0, 300)}`);
    const entry = (x.body.data.entries || []).find((e) => e.id === d.change.id);
    assert(entry && (entry.changes || []).some((c) => c.change === 'misfit-tolerated'), `${id}: graph history finds the entry with its misfit-tolerated change; got ${show((x.body.data.entries || []).map((e) => e.id))}`);
  }
});

test('CT5 [AC1]: a wrong type is tolerated too: Biscuit Two joins beagle with a description that isn\'t text, kept as given', async () => {
  const d = await ok('wrong-type');
  const { after } = await tol();
  assert(d.outcome === 'created', `created; got ${show(d).slice(0, 400)}`);
  assert(((C.json(after, d.element.tapestryKey) || {}).beagle || {}).description === 5, `its beagle section holds the description as given; got ${show((C.json(after, d.element.tapestryKey) || {}).beagle)}`);
  const t = toleratedBy(d, RULE4, 'wrong-type');
  assert(messagesOf(t.problems).some((m) => /beagle\.description/.test(m) && /string/.test(m)), `the problem names beagle.description and the type it must be; got ${show(t.problems)}`);
});

// ── AC3: nothing else changes ──
test('CT6 [AC3, Decision 4]: tolerate on an element that fits makes it as today: tolerated is empty, and the entry has no misfit-tolerated change', async () => {
  const d = await ok('fits');
  assert(d.outcome === 'created' && show(d.tolerated) === show([]), `created, nothing tolerated; got ${show(d).slice(0, 400)}`);
  assert(changeOf(d, 'misfit-tolerated').length === 0 && changeOf(d, 'element-created').length === 1, `the entry records the element and no misfit; got ${show(d.change).slice(0, 500)}`);
  assert((d.concepts || [])[0] && d.concepts[0].fits === true, `its verdict for gadget says it fits; got ${show(d.concepts)}`);
});

test('CT7 [AC3, Decision 1]: a tolerated element, repeated, is already-exists: nothing changes, nothing is recorded, and tolerated is empty', async () => {
  const first = await ok('missing');
  const d = await ok('missing-again');
  const { after } = await tol();
  assert(d.outcome === 'already-exists' && d.change === null && d.element.tapestryKey === first.element.tapestryKey, `already-exists, the same element, no entry; got ${show(d).slice(0, 400)}`);
  assert(show(d.tolerated) === show([]), `nothing was tolerated by the repeat; got ${show(d.tolerated)}`);
  assert(byName(after, 'Widget Four').length === 1, 'one Widget Four');
});

test('CT8 [AC3, Decision 2]: tolerate never lets through no-schema, bad-fields, made-elsewhere, or a tolerate that isn\'t a boolean', async () => {
  const { a, after } = await tol();
  for (const [id, status, code, name] of [['no-schema', 409, 'no-schema', 'Parchment'], ['bad-fields', 400, 'bad-fields', 'Widget Eight'], ['made-elsewhere', 409, 'made-elsewhere', 'A Rule'], ['not-boolean', 400, 'invalid-input', 'Widget Nine']]) {
    const x = a.req(id);
    assert(x.status === status && x.body.code === code, `${id}: refused ${status} ${code}, tolerate or not; got ${x.status} ${show(x.body).slice(0, 400)}`);
    assert(byName(after, name).length === 0, `${id}: nothing named ${name} was made`);
  }
  assert(!NAMES_TOLERATE.test(err((await tol()).a.req('no-schema').body)), 'no-schema\'s message is unchanged: tolerate is no way on for a concept with no schema');
});

// ── ENUM: enumerated-value-allowed ──
let ENUM = null;
function enumRuns() {
  if (ENUM) return ENUM;
  ENUM = (async () => {
    const ctx = await EG.prepareLinked('create-element-tolerate-enumerated');
    const { file, c } = ctx;
    const a = runOn(file, [
      make('v-only', c.bot, 'Loose Bot', { description: 'Loose Bot, a bot', project: 'Loom' }, { tolerate: true }),
      make('v-both', c.bot, 'Looser Bot', { description: 7, project: 'Loom' }, { tolerate: true }),
      make('v-refused', c.bot, 'Strict Bot', { description: 'Strict Bot, a bot', project: 'Loom' }),
    ]);
    return { a, ctx, after: S.readState(file) };
  })();
  return ENUM;
}

test('CT9 [AC1, AC3, Decisions 2 to 4]: a value an enumerated field doesn\'t allow is tolerated, beside a schema misfit too; without tolerate the refusal names tolerate and still says nothing changed', async () => {
  const { a, after } = await enumRuns();
  const only = a.req('v-only');
  assert(only.status === 200 && only.body.data.outcome === 'created', `Loose Bot is made, tolerated; got ${only.status} ${show(only.body).slice(0, 500)}`);
  const t = toleratedBy(only.body.data, RULE10, 'v-only');
  assert(t.code === 'value-not-allowed' && t.problems.length === 1 && t.problems[0].path === 'bot.project' && /Loom/.test(String(t.problems[0].message)), `one problem, at bot.project, naming the value; got ${show(t)}`);
  assert(only.body.data.tolerated.length === 1 && toleratedWords(only.body.data).every((m) => !NOTHING_CHANGED.test(m)), `only ${RULE10}'s item, and none of its words end "Nothing changed."; got ${show(only.body.data.tolerated)}`);
  const both = a.req('v-both');
  assert(both.status === 200 && Array.isArray(both.body.data.tolerated) && both.body.data.tolerated.map((x) => x.rule).join() === `${RULE4},${RULE10}`, `Looser Bot is made with both listed, ${RULE4}'s first; got ${both.status} ${show(both.body).slice(0, 600)}`);
  assert(changeOf(both.body.data, 'misfit-tolerated').map((x) => x.rule).join() === `${RULE4},${RULE10}`, `its entry has a misfit-tolerated change for each, in the same order; got ${show(both.body.data.change).slice(0, 600)}`);
  const x = a.req('v-refused');
  assert(x.status === 400 && x.body.code === 'value-not-allowed' && x.body.rule === RULE10, `Strict Bot is refused 400 value-not-allowed by ${RULE10}; got ${x.status} ${show(x.body).slice(0, 400)}`);
  assert(/bot\.project/.test(err(x.body)) && NAMES_TOLERATE.test(err(x.body)) && /Nothing changed\./.test(err(x.body)), `its words name bot.project, then tolerate as the way on, and still say nothing changed; got ${show(err(x.body))}`);
  assert(byName(after, 'Strict Bot').length === 0, 'Strict Bot was not made');
});

// ── AC2: a step of graph batch ──
test('CT10 [AC2, Decision 6]: a create-element step of graph batch takes tolerate, and its data lists what was tolerated; the same batch without it is refused whole, naming tolerate', async () => {
  const { a, k, after } = await tol();
  const x = a.req('batch-tolerated');
  assert(x.status === 200 && x.body.data && x.body.data.counts.steps === 2, `the batch with a tolerated step runs both steps; got ${x.status} ${show(x.body).slice(0, 600)}`);
  const step = x.body.data.steps[1];
  assert(step.op === 'create-element' && step.data.outcome === 'created', `its second step made the misfit; got ${show(step).slice(0, 400)}`);
  const t = toleratedBy(step.data, RULE4, 'batch-tolerated');
  assert(t.concept === k.gadget && messagesOf(t.problems).some((m) => /gadget\.size/.test(m)), `the step's data lists gadget's missing size; got ${show(t)}`);
  assert(changeOf(step.data, 'misfit-tolerated').length === 1 && step.data.change.batch && step.data.change.batch.index === 1, `the step's entry records the misfit, with the batch's id and its index; got ${show(step.data.change).slice(0, 500)}`);
  assert(show(x.body.data.steps[0].data.tolerated) === show([]), `the step that fits tolerated nothing; got ${show(x.body.data.steps[0].data.tolerated)}`);
  const s = a.req('batch-strict');
  assert(s.status === 400 && s.body.code === 'invalid-fields' && s.body.step && s.body.step.index === 1 && NAMES_TOLERATE.test(err(s.body)), `without tolerate the batch is refused at step 1, invalid-fields, naming tolerate; got ${s.status} ${show(s.body).slice(0, 500)}`);
  assert(byName(after, 'Strict Fits').length === 0 && byName(after, 'Strict Misfit').length === 0, 'the strict batch wrote nothing, its first step included');
});

// ── AC5: the command, the listing, /docs ──
test('CT11 [AC5]: the command takes --tolerate true with no sign-in, and its entry is the command\'s; nothing is signed', async () => {
  const { a } = await tol();
  const c = a.cmd('cli');
  assert(c.code === 0, `the command exits 0; got ${c.code} ${c.stdout} ${c.stderr}`);
  const body = JSON.parse(c.stdout);
  assert(body.success === true && body.data.outcome === 'created', `the command answers as the route does; got ${show(body).slice(0, 400)}`);
  assert(messagesOf(toleratedBy(body.data, RULE4, 'cli').problems).some((m) => /gadget\.size/.test(m)), 'the command\'s create tolerated gadget\'s missing size');
  assert(show(body.data.change.by) === show({ role: 'local', pubkey: null }), `its entry names the command; got ${show(body.data.change.by)}`);
  assert(Array.isArray(a.spy) && a.spy.length === 0, `nothing signs, publishes or reads a key; the spy saw ${show(a.spy)}`);
});

test('CT12 [AC5, Decisions 1 and 7]: it is listed with tolerate, a boolean, false by default, not required; repeatKey stays concept and name; its description and /docs say what tolerate does', async () => {
  const { a } = await tol();
  const e = ((a.req('list').body.data || {}).operations || []).find((o) => o.group === 'graph' && o.name === 'create-element');
  assert(e, 'graph create-element is listed');
  const t = (e.inputs || {}).tolerate;
  assert(t && !t.required && t.schema && t.schema.type === 'boolean' && t.schema.default === false, `tolerate is listed: a boolean, false by default, not required; got ${show(e.inputs)}`);
  assert(show(e.repeatKey) === show(['concept', 'name']), `repeatKey stays concept and name (Decision 1); got ${show(e.repeatKey)}`);
  delete require.cache[require.resolve(DECL)];
  const decl = require(DECL);
  const text = [].concat(decl.description).join(' ');
  for (const part of ['tolerate', 'invalid-fields', 'value-not-allowed', 'no-schema', '`tolerated`', 'graph history', 'graph list-misfits', RULE4, RULE10]) {
    assert(text.includes(part), `the description, which /docs and the listing are made from, mentions ${part} (Decision 7); got ${show(text.slice(-900))}`);
  }
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const op = (withOperationDocs({}).paths[${JSON.stringify(ROUTE)}] || {}).post || null;
    process.stdout.write('RESULT:' + JSON.stringify(op));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('create-element-tolerate-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  assert(line && /tolerate/.test(line), `/docs's POST ${ROUTE} describes tolerate; got ${String(line).slice(0, 300)} ${(child.stderr || '').slice(-300)}`);
});

test('CT13 [AC1, AC4, Decision 4]: every answer validates against the declared result, which requires tolerated', async () => {
  const { a } = await tol();
  delete require.cache[require.resolve(DECL)];
  const schema = require(DECL).result.schema;
  assert(Array.isArray(schema.required) && schema.required.includes('tolerated'), `the declared result requires tolerated; got ${show(schema.required)}`);
  const item = (((schema.properties || {}).tolerated || {}).items || {});
  assert(show([...(item.required || [])].sort()) === show(['code', 'concept', 'message', 'problems', 'rule']), `a tolerated item is add-to-concept's { rule, code, concept, message, problems }; got ${show(item)}`);
  const Ajv = require(require.resolve('ajv', { paths: [ROOT] }));
  const valid = new Ajv({ allErrors: true, strict: false }).compile(schema);
  const e = (await enumRuns()).a;
  for (const [id, x] of [...['missing', 'missing-again', 'wrong-type', 'fits'].map((i) => [i, a.req(i)]), ['v-only', e.req('v-only')], ['v-both', e.req('v-both')]]) {
    assert(x.status === 200, `${id} answered 200; got ${x.status} ${show(x.body).slice(0, 300)}`);
    assert(valid(x.body.data), `${id}'s answer validates against the declared result; got ${show(valid.errors)}`);
  }
});

// ── AC5: the written docs ──
function sectionOf(file, from) {
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const start = text.indexOf(from);
  assert(start >= 0, `${file} has a heading starting ${show(from)}`);
  const level = (from.match(/^#+/) || ['##'])[0];
  const rest = text.slice(start + from.length);
  const next = rest.search(new RegExp(`\\n#{1,${level.length}} `));
  return next < 0 ? rest : rest.slice(0, next);
}

test('CT14 [AC5]: the written docs say so: BIBLE §10\'s Intentional Violations names create-element\'s tolerate, and the catalog\'s create-element row gives tolerate', async () => {
  const bible = sectionOf('BIBLE.md', '### Intentional Violations');
  assert(/create-element --tolerate true/.test(bible), `BIBLE §10's Intentional Violations lists an element made with graph create-element --tolerate true; got ${show(bible.slice(0, 800))}`);
  const row = fs.readFileSync(path.join(ROOT, 'docs/GRAPH_OPERATIONS_CATALOG.md'), 'utf8').split('\n').find((l) => l.startsWith('| `create-element` |')) || '';
  assert(/\btolerate\b/.test(row), `the catalog's create-element row gives tolerate; got ${show(row.slice(0, 400))}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
