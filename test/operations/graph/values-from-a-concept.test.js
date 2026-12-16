'use strict';
/**
 * A property's values from a concept: what the operations answer and refuse so the Explorer reads every fact from them
 * — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.md (AC2 to AC5, and the
 *          story's two questions for the Architect)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0016-a-propertys-values-from-a-concept.md (Decisions 2 to
 *          5, Implementation notes "Server"; owner decisions 2 and 5)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/16-a-propertys-values-from-a-concept.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/enumerationGraph.js's seed (its header says what the graph holds:
 * among it graph context, keyed graphContext; bare, a concept header with no superset; twin, one with two; and bot's
 * elements Grok One, Grok Five and Peer Bot, whose project a link from project refuses). The suite adds by hand, as
 * today's routes leave them:
 *   - links from project's superset to bot's project (text), projects (a list of text), count (a number: a property
 *     already unable to hold a reference), sponsor and prefixed; and from the flagship set to bot's flag;
 *   - sixty elements of bot, Crowd 000 to Crowd 059, each holding a project and a nickname no link allows, so that once
 *     nickname is linked the values report holds more than the fifty entries it names, most of them another field's.
 * Then:
 *   R    list-concepts and describe-concept, then refusals only; the graph after R is the graph before it;
 *   A    the changes that must go through, and enumerate's answers;
 *   PAR  on a copy of the graph R started from, enumerate of bot's spare with each list-concepts row as its source.
 *
 *   VC1  update-property refuses enumerated-field, 409, for a linked property's change to a number, an object, a list
 *        of numbers, a list of text's items to numbers, an enum and a pattern through schema; input type or schema;
 *        node the source { tapestryKey, name, author: null }; the message names the property, the source and graph
 *        unenumerate, and ends "Nothing changed." (Decision 2; owner decision 2)
 *   VC2  no refusal for a description alone, text to a list of text, a keyword a reference still meets, a linked
 *        property already unable to hold one (number to whole number, and back to text), or a property with no link
 *   VC3  nothing is written on those refusals: the graph after R is the graph before it, and every call of R was refused
 *        with a code (the path ran)
 *   VC4  a link from a set: node names the start's key and name; bad-type comes before enumerated-field
 *   VC5  update-property declares enumerated-field 409 and its description says so; _enumerations.js exports
 *        ENUMERATED_FIELD and say.enumeratedField; the header names ADR tapestry-explorer-change/0016
 *   VC6  enumerate's values.forProperty: { field, count } for the property linked, counted over every element judged,
 *        not only the fifty named; the same on a repeat; 0 when none; VALUES requires it (Decision 5)
 *   VC7  enumerated-elsewhere carries node: the other source's header and name, or a set start's key and name
 *   VC8  refuses-references carries keywords, own then items', each once; none for a minItems beyond 10,000
 *   VC9  not-enumerable carries holds, the type as P.viewType gives it
 *   VC10 describe-concept gives each property holdsReference: one, list or null, as E.holdsReference reads its piece;
 *        its schema requires it, described (Decision 3)
 *   VC11 list-concepts gives each concept asSource: reserved-source for word and graphContext, no-superset for none or
 *        two, null otherwise (Decision 4)
 *   VC12 asSource agrees with enumerate: for every row, the refusal enumerate gives that concept as a source, or null
 *   VC13 sourceRefusal({ oKey, supersets }) and sourceOf's use of it
 *   VC14 list-concepts' declaration: CONCEPT requires asSource, a nullable string of two values, described; the
 *        description's concepts paragraph names it
 *   VC15 Refusal keeps holds (a string) and keywords (an array's strings), and drops anything else; its header names them
 *   VC16 /docs documents holds and keywords on a refusal
 *   VC17 the docs: the catalog's rows, BIBLE §6's "Allowed values", the CLI skill and the ledger row
 *
 * EXPECTED at Test Design: VC1 and VC4 at update-property answering updated where enumerated-field is due (VC4's set
 * case; its bad-type case already holds); VC2 passes today and stays a guard: it fails only if the build refuses a
 * change it must let through; VC3 at R's updates, which went through; VC5 at the missing refusal in the
 * declaration; VC6 at the missing forProperty; VC7 at the refusal body with no node; VC8 at no keywords; VC9 at no holds;
 * VC10 at the missing holdsReference; VC11 and VC12 at the missing asSource; VC13 at the missing sourceRefusal; VC14 at
 * the schema with no asSource; VC15 at the holds Refusal drops; VC16 at the refusal schema with no holds; VC17 at the
 * catalog row with no enumerated-field.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const S = require('../../helpers/graphOpsSuite');
const P = require('../../helpers/propertyGraph');
const EG = require('../../helpers/enumerationGraph');
const G = require('../../helpers/graphFake');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: a property\'s values from a concept');

const ADR = 'ADR tapestry-explorer-change/0016';
const CROWD = 60;
const LIST_CONCEPTS = '/api/tapestry/graph/list-concepts';
const DESCRIBE_CONCEPT = '/api/tapestry/graph/describe-concept';
const ENUMS = path.join(ROOT, 'src/operations/catalog/graph/_enumerations.js');

const en = (id, caller, body) => ({ id, method: 'POST', url: EG.ROUTE.enumerate, caller, body });
const upd = P.post('update');
const get = (id, url, caller = 'owner') => ({ id, method: 'GET', url, caller });
const graphOf = (s) => ({ nodes: s.nodes, rels: s.rels });
const err = (body) => String(body && body.error);
const fresh = (file) => { delete require.cache[require.resolve(file)]; return require(file); };
const E = () => fresh(ENUMS);

// ── MAIN ──
let MAIN = null;
function main() {
  if (MAIN) return MAIN;
  MAIN = (async () => {
    P.needDecls(['update-property', 'enumerate', 'list-concepts', 'describe-concept']);
    const ctx = await EG.prepareEnumeration('values-from-a-concept-');
    const { file, dir, c, sup, set, f, made } = ctx;
    // The links, as today's routes leave them (the header's list).
    for (const k of ['project', 'projects', 'count', 'sponsor', 'prefixed']) EG.link(file, sup.project, f.bot[k]);
    EG.link(file, set.flagship, f.bot.flag);
    // The crowd: sixty of bot's elements whose project and nickname a link from project refuses.
    const s = S.readState(file);
    const b = EG.builder(s);
    const entries = [];
    for (let i = 0; i < CROWD; i += 1) {
      const m = b.element({ holder: b.byKey(sup.bot), oKey: made.bot.key, conceptUuid: made.bot.address, name: `Crowd ${String(i).padStart(3, '0')}`, section: { project: 'No Such Project', nickname: 'Nick' } });
      entries.push(m.entry);
    }
    G.writeState(file, s);
    P.storeEntries(dir, entries);
    const before = S.readState(file);

    // The reads and enumerate's refusals first, then update-property's: until the build, those updates go through, and
    // the reads and refusals must not see what they changed.
    const r = P.runOn(file, [
      get('lc', `${LIST_CONCEPTS}?pov=everyone&limit=200`),
      get('dc', `${DESCRIBE_CONCEPT}?concept=${c.bot}&pov=everyone`),
      en('e-elsewhere', 'owner', { property: f.bot.sponsor, source: c.person }),
      en('e-elsewhere-set', 'owner', { property: f.bot.flag, source: c.project }),
      en('e-enum', 'owner', { property: f.bot.code, source: c.project }),
      en('e-const', 'owner', { property: f.bot.fixed, source: c.project }),
      en('e-pattern', 'owner', { property: f.bot.ref, source: c.project }),
      en('e-short', 'owner', { property: f.bot.short, source: c.project }),
      en('e-long', 'owner', { property: f.bot.long, source: c.project }),
      en('e-items-enum', 'owner', { property: f.bot.codes, source: c.project }),
      en('e-closed', 'owner', { property: f.bot.closed, source: c.project }),
      en('e-not', 'owner', { property: f.bot.notRef, source: c.project }),
      en('e-either', 'owner', { property: f.bot.either, source: c.project }),
      en('e-over', 'owner', { property: f.bot.overTenThousand, source: c.project }),
      en('e-number', 'owner', { property: f.bot.count, source: c.project }),
      en('e-object', 'owner', { property: f.bot.meta, source: c.project }),
      en('e-objects', 'owner', { property: f.bot.parts, source: c.project }),
      en('e-loose', 'owner', { property: f.bot.loose, source: c.project }),
      upd('u-number', 'owner', { property: f.bot.project, type: 'number' }),
      upd('u-object', 'owner', { property: f.bot.project, type: 'object' }),
      upd('u-list-numbers', 'owner', { property: f.bot.project, type: 'array', schema: { items: { type: 'number' } } }),
      upd('u-items-numbers', 'owner', { property: f.bot.projects, schema: { items: { type: 'number' } } }),
      upd('u-enum', 'owner', { property: f.bot.project, schema: { enum: ['a', 'b'] } }),
      upd('u-pattern', 'owner', { property: f.bot.project, schema: { pattern: '^nostr:' } }),
      upd('u-set-start', 'owner', { property: f.bot.flag, type: 'number' }),
      upd('u-bad-type', 'owner', { property: f.bot.project, type: 'banana' }),
    ]);
    const afterR = S.readState(file);

    const a = P.runOn(file, [
      upd('u-desc', 'owner', { property: f.bot.project, description: 'The project the bot works on now' }),
      upd('u-to-list', 'owner', { property: f.bot.project, type: 'array', schema: { items: { type: 'string' } } }),
      upd('u-still-meets', 'owner', { property: f.bot.prefixed, schema: { minLength: 10 } }),
      upd('u-count-integer', 'owner', { property: f.bot.count, type: 'integer' }),
      upd('u-count-text', 'owner', { property: f.bot.count, type: 'string' }),
      upd('u-unlinked', 'owner', { property: f.bot.spare, type: 'number' }),
      en('e-nickname', 'owner', { property: f.bot.nickname, source: c.project }),
      en('e-nickname-again', 'owner', { property: f.bot.nickname, source: c.project }),
      en('e-sponsor-again', 'owner', { property: f.bot.sponsor, source: c.project }),
    ]);

    // PAR: enumerate's own answer for each concept list-concepts lists, on a copy of the graph R started from.
    const lc = r.req('lc');
    const rows = lc.status === 200 && lc.body && lc.body.data && Array.isArray(lc.body.data.concepts) ? lc.body.data.concepts : [];
    const parFile = path.join(tmp('values-from-a-concept-parity-'), 'graph.json');
    G.writeState(parFile, before);
    const par = rows.length ? P.runOn(parFile, rows.map((row, i) => en(`p${i}`, 'owner', { property: f.bot.spare, source: row.tapestryKey }))) : null;
    return { ctx, r, a, par, rows, before, afterR };
  })();
  return MAIN;
}
function ok(x, id) {
  assert(x && x.status === 200 && x.body && x.body.success === true, `${id} must answer 200; got ${x && x.status} ${show(x && x.body).slice(0, 600)}`);
  return x.body.data;
}
function refusedWith(x, id, status, code) {
  assert(x && x.status === status && x.body && x.body.code === code, `${id} must be refused ${status} ${code}; got ${x && x.status} ${show(x && x.body).slice(0, 600)}`);
  return x.body;
}

// ── update-property's enumerated-field (Decision 2) ──

test('VC1 [Decision 2; owner decision 2]: update-property refuses enumerated-field for a linked property\'s change that enumerate would refuse at link time, naming the source', async () => {
  const { r, ctx } = await main();
  const { f, c } = ctx;
  const want = { tapestryKey: c.project, name: 'project', author: null };
  const wrong = [];
  for (const [id, input, key] of [
    ['u-number', 'type', f.bot.project], ['u-object', 'type', f.bot.project], ['u-list-numbers', 'type', f.bot.project],
    ['u-items-numbers', 'schema', f.bot.projects], ['u-enum', 'schema', f.bot.project], ['u-pattern', 'schema', f.bot.project],
  ]) {
    const x = r.req(id);
    if (x.status !== 409 || !x.body || x.body.code !== 'enumerated-field') { wrong.push(`${id} is refused 409 enumerated-field; got ${x.status} ${show(x.body).slice(0, 240)}`); continue; }
    if (x.body.input !== input) wrong.push(`${id}: input ${input}; got ${show(x.body.input)}`);
    if (show(x.body.node) !== show(want)) wrong.push(`${id}: node names the source ${show(want)}; got ${show(x.body.node)}`);
    const m = err(x.body);
    if (!m.includes(key) || !/\bproject\b/.test(m.replace(key, '')) || !/graph unenumerate/.test(m) || !m.trim().endsWith('Nothing changed.')) wrong.push(`${id}: the message names the property, its source, graph unenumerate, and ends "Nothing changed."; got ${show(m)}`);
  }
  assert(wrong.length === 0, `VC1 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

test('VC2 [Decision 2, step 4]: no refusal for a description alone, text to a list of text, a keyword a reference still meets, a linked property already unable to hold one, or a property with no link', async () => {
  const { a } = await main();
  const wrong = [];
  for (const id of ['u-desc', 'u-to-list', 'u-still-meets', 'u-count-integer', 'u-count-text', 'u-unlinked']) {
    const x = a.req(id);
    if (x.status !== 200 || !x.body || !x.body.data || x.body.data.outcome !== 'updated') wrong.push(`${id} answers updated; got ${x.status} ${show(x.body).slice(0, 240)}`);
  }
  assert(wrong.length === 0, `VC2 (${ADR} Decision 2: refuse only when wasOk and not nowOk; owner decision 2, a change back to text is never refused): ${wrong.join('; ')}`);
});

test('VC3 [Decision 2]: nothing is written on those refusals: every call of R was refused with a code, and the graph after R is the graph before it', async () => {
  const { r, before, afterR } = await main();
  const ids = Object.keys(r.requests).filter((id) => id !== 'lc' && id !== 'dc');
  const notRefused = ids.filter((id) => { const x = r.req(id); return !(x.status >= 400 && x.status < 500 && x.body && typeof x.body.code === 'string'); });
  assert(notRefused.length === 0, `VC3: every write of R is refused with a code; these went through: ${show(notRefused.map((id) => `${id} ${r.req(id).status} ${show(r.req(id).body && r.req(id).body.data && r.req(id).body.data.outcome)}`))}`);
  assert(P.same(graphOf(afterR), graphOf(before)), `VC3 (${ADR} Decision 2): the refusals left the graph as it was: no node, relationship or change entry`);
});

test('VC4 [Decision 2, "The refusal" and "The order"]: a link from a set names the start\'s key and name; bad-type comes before enumerated-field', async () => {
  const { r, ctx } = await main();
  const wrong = [];
  const x = r.req('u-set-start');
  if (x.status !== 409 || !x.body || x.body.code !== 'enumerated-field') wrong.push(`flag, linked from the flagship set, to a number: refused 409 enumerated-field; got ${x.status} ${show(x.body).slice(0, 240)}`);
  else if (show(x.body.node) !== show({ tapestryKey: ctx.set.flagship, name: 'flagship projects', author: null })) wrong.push(`its node is the start's key and name, author null; got ${show(x.body.node)}`);
  const bt = r.req('u-bad-type');
  if (bt.status !== 400 || !bt.body || bt.body.code !== 'bad-type') wrong.push(`a type that is none of the seven is bad-type first; got ${bt.status} ${show(bt.body).slice(0, 200)}`);
  assert(wrong.length === 0, `VC4 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

test('VC5 [Decision 2, "Its help"]: update-property declares enumerated-field 409 and says so; _enumerations.js exports ENUMERATED_FIELD and say.enumeratedField', () => {
  const decl = fresh(path.join(ROOT, 'src/operations/catalog/graph/update-property.js'));
  const wrong = [];
  const ref = (decl.refusals || []).find((x) => x.code === 'enumerated-field');
  if (!ref || ref.status !== 409 || !/graph unenumerate/.test(String(ref.when))) wrong.push(`refusals list enumerated-field, 409, its when naming graph unenumerate; got ${show(ref)}`);
  const paras = String(decl.description).split('\n\n');
  if (!(paras[1] && /`enumerated-field`/.test(paras[1]) && /graph unenumerate/.test(paras[1]))) wrong.push(`the description's second paragraph names \`enumerated-field\` and graph unenumerate; got ${show(paras[1]).slice(0, 300)}`);
  const m = E();
  if (!m.ENUMERATED_FIELD || m.ENUMERATED_FIELD.code !== 'enumerated-field' || m.ENUMERATED_FIELD.status !== 409) wrong.push(`_enumerations.js exports ENUMERATED_FIELD { code: enumerated-field, status: 409 }; got ${show(m.ENUMERATED_FIELD)}`);
  if (ref && m.ENUMERATED_FIELD && ref !== m.ENUMERATED_FIELD && show(ref) !== show(m.ENUMERATED_FIELD)) wrong.push('update-property declares E.ENUMERATED_FIELD itself');
  if (!m.say || typeof m.say.enumeratedField !== 'function') wrong.push('_enumerations.js has say.enumeratedField');
  const header = fs.readFileSync(path.join(ROOT, 'src/operations/catalog/graph/update-property.js'), 'utf8').split('*/')[0];
  if (!/tapestry-explorer-change\/0016/.test(header)) wrong.push('update-property.js\'s header names ADR tapestry-explorer-change/0016');
  assert(wrong.length === 0, `VC5 (${ADR} Decision 2): ${wrong.join('; ')}`);
});

// ── enumerate's answer and refusals (Decision 5) ──

test('VC6 [Decision 5]: values.forProperty counts the linked property\'s entries over every element judged, not only the fifty named; the same on a repeat; 0 when none', async () => {
  const { a } = await main();
  const wrong = [];
  const d = ok(a.req('e-nickname'), 'e-nickname');
  const v = d.values || {};
  if (d.outcome !== 'enumerated') wrong.push(`nickname is linked; got ${show(d.outcome)}`);
  if (!(v.notAllowed && v.notAllowed.count > 50 && v.notAllowed.elements.length === 50)) wrong.push(`the report holds more entries than the fifty it names (the fixture); got count ${show(v.notAllowed && v.notAllowed.count)}, named ${show(v.notAllowed && v.notAllowed.elements && v.notAllowed.elements.length)}`);
  if (show(v.forProperty) !== show({ field: 'bot.nickname', count: CROWD })) wrong.push(`forProperty is { field: bot.nickname, count: ${CROWD} }, the crowd's nicknames, whatever the fifty named; got ${show(v.forProperty)}`);
  const named = ((v.notAllowed && v.notAllowed.elements) || []).find((e) => /nickname$/.test(String(e.field)));
  if (named && v.forProperty && named.field !== v.forProperty.field) wrong.push(`forProperty.field is written as notAllowed's field is; got ${show(v.forProperty.field)} beside ${show(named.field)}`);
  const again = ok(a.req('e-nickname-again'), 'e-nickname-again');
  if (again.outcome !== 'already-enumerated' || show(again.values && again.values.forProperty) !== show({ field: 'bot.nickname', count: CROWD })) wrong.push(`the repeat is already-enumerated with the same forProperty; got ${show({ outcome: again.outcome, forProperty: again.values && again.values.forProperty })}`);
  const sp = ok(a.req('e-sponsor-again'), 'e-sponsor-again');
  if (show(sp.values && sp.values.forProperty) !== show({ field: 'bot.sponsor', count: 0 })) wrong.push(`sponsor, whose values no element holds: { field: bot.sponsor, count: 0 }; got ${show(sp.values && sp.values.forProperty)}`);
  const V = E().VALUES;
  const fp = V && V.properties && V.properties.forProperty;
  if (!V || !(V.required || []).includes('forProperty') || !fp || !/linked/.test(String(fp.description)) || !fp.properties || !fp.properties.field || !fp.properties.count) wrong.push(`VALUES requires forProperty { field, count }, described; got ${show(fp)}`);
  assert(wrong.length === 0, `VC6 (${ADR} Decision 5, "The count for the property"): ${wrong.join('; ')}`);
});

test('VC7 [Decision 5]: enumerated-elsewhere carries node: the other source\'s header and name, or a set start\'s key and name; its message still names graph unenumerate', async () => {
  const { r, ctx } = await main();
  const wrong = [];
  for (const [id, want] of [
    ['e-elsewhere', { tapestryKey: ctx.c.project, name: 'project', author: null }],
    ['e-elsewhere-set', { tapestryKey: ctx.set.flagship, name: 'flagship projects', author: null }],
  ]) {
    const x = r.req(id);
    if (x.status !== 409 || !x.body || x.body.code !== 'enumerated-elsewhere') { wrong.push(`${id} is refused 409 enumerated-elsewhere; got ${x.status} ${show(x.body).slice(0, 200)}`); continue; }
    if (show(x.body.node) !== show(want)) wrong.push(`${id}: node ${show(want)}; got ${show(x.body.node)}`);
    if (!/unenumerate/.test(err(x.body))) wrong.push(`${id}: the message still names graph unenumerate`);
  }
  assert(wrong.length === 0, `VC7 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

test('VC8 [Decision 5]: refuses-references carries keywords, its own then its items\', each once; none for a minItems beyond 10,000', async () => {
  const { r } = await main();
  const wrong = [];
  for (const [id, want] of [
    ['e-enum', ['enum']], ['e-const', ['const']], ['e-pattern', ['pattern']], ['e-short', ['maxLength']], ['e-long', ['minLength']],
    ['e-items-enum', ['enum']], ['e-closed', ['maxItems']], ['e-not', ['not']], ['e-either', ['anyOf']],
  ]) {
    const x = r.req(id);
    if (x.status !== 409 || !x.body || x.body.code !== 'refuses-references') { wrong.push(`${id} is refused 409 refuses-references; got ${x.status} ${show(x.body).slice(0, 200)}`); continue; }
    if (show(x.body.keywords) !== show(want)) wrong.push(`${id}: keywords ${show(want)}; got ${show(x.body.keywords)}`);
  }
  const over = r.req('e-over');
  if (over.status !== 409 || !over.body || over.body.code !== 'refuses-references') wrong.push(`e-over is refused refuses-references; got ${over.status}`);
  else if ('keywords' in over.body) wrong.push(`a minItems beyond 10,000 names no keywords; got ${show(over.body.keywords)}`);
  assert(wrong.length === 0, `VC8 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

test('VC9 [Decision 5]: not-enumerable carries holds, the type as P.viewType gives it', async () => {
  const { r } = await main();
  const wrong = [];
  for (const [id, want] of [['e-number', 'number'], ['e-object', 'object'], ['e-objects', 'array'], ['e-loose', 'array']]) {
    const x = r.req(id);
    if (x.status !== 409 || !x.body || x.body.code !== 'not-enumerable') { wrong.push(`${id} is refused 409 not-enumerable; got ${x.status} ${show(x.body).slice(0, 200)}`); continue; }
    if (x.body.holds !== want) wrong.push(`${id}: holds ${show(want)}; got ${show(x.body.holds)}`);
  }
  assert(wrong.length === 0, `VC9 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

// ── describe-concept's holdsReference (Decision 3) ──

test('VC10 [Decision 3]: describe-concept gives each property holdsReference, as E.holdsReference reads its piece; its schema requires it, described', async () => {
  const { r } = await main();
  const d = ok(r.req('dc'), 'dc');
  const wrong = [];
  const props = Array.isArray(d.properties) ? d.properties : [];
  if (!props.length) wrong.push('bot has properties');
  const missing = props.filter((p) => !('holdsReference' in p)).map((p) => p.name);
  if (missing.length) wrong.push(`every property has holdsReference; these have none: ${show(missing.slice(0, 8))}`);
  const by = Object.fromEntries(props.map((p) => [p.path.join('.'), p.holdsReference]));
  const want = { project: 'one', projects: 'list', nickname: 'one', pastProjects: 'list', 'team.lead': 'one', count: null, meta: null, parts: null, loose: null, mixed: null, team: null };
  for (const [k, v] of Object.entries(want)) if (k in by && by[k] !== v) wrong.push(`${k}: ${show(v)}; got ${show(by[k])}`);
  const m = E();
  const section = d.schema && d.schema.document && d.schema.document.properties ? d.schema.document.properties[d.concept.key] : null;
  const pieceAt = (p) => { let at = section; for (const s of p) { if (!at || !at.properties) return null; at = at.properties[s]; } return at || null; };
  if (!missing.length) for (const p of props) if (p.holdsReference !== m.holdsReference(pieceAt(p.path))) wrong.push(`${p.path.join('.')}: holdsReference ${show(p.holdsReference)} where E.holdsReference of its piece is ${show(m.holdsReference(pieceAt(p.path)))}`);
  const decl = fresh(path.join(ROOT, 'src/operations/catalog/graph/describe-concept.js'));
  const PROP = decl.result.schema.properties.properties.items;
  const hr = PROP.properties.holdsReference;
  if (!(PROP.required || []).includes('holdsReference')) wrong.push('the PROPERTY schema requires holdsReference');
  if (!hr || hr.description !== 'Whether it can hold a reference, tapestry:<tapestryKey>: one, a list of them, or null, as graph enumerate\'s not-enumerable test reads its type') wrong.push(`holdsReference is described as the ADR words it; got ${show(hr)}`);
  assert(wrong.length === 0, `VC10 (${ADR} Decision 3): ${wrong.join('; ')}`);
});

// ── list-concepts' asSource (Decision 4) ──

test('VC11 [Decision 4]: list-concepts gives each concept asSource: reserved-source for word and graphContext, no-superset for none or two, null otherwise', async () => {
  const { rows, ctx } = await main();
  const { c } = ctx;
  const wrong = [];
  if (!rows.length) wrong.push('list-concepts answers rows');
  const odd = rows.filter((x) => !('asSource' in x) || ![null, 'reserved-source', 'no-superset'].includes(x.asSource));
  if (odd.length) wrong.push(`every row has asSource, null, reserved-source or no-superset; ${odd.length} do not, such as ${show(odd.slice(0, 2).map((x) => ({ name: x.name, asSource: x.asSource })))}`);
  const of = (k) => { const x = rows.find((y) => y.tapestryKey === k); return x ? x.asSource : 'no row'; };
  for (const [what, k, want] of [
    ['word', c.word, 'reserved-source'], ['graph context, keyed graphContext', c.graphContext, 'reserved-source'],
    ['bare, no superset', c.bare, 'no-superset'], ['twin, two supersets', c.twin, 'no-superset'],
    ['project', c.project, null], ['bot', c.bot, null], ['person', c.person, null], ['graph, firmware\'s', c.graph, null], ['nostr relay, another author\'s', c.relay, null],
  ]) if (of(k) !== want) wrong.push(`${what}: ${show(want)}; got ${show(of(k))}`);
  assert(wrong.length === 0, `VC11 (${ADR} Decision 4): ${wrong.join('; ')}`);
});

test('VC12 [Decision 4, "The test, shared"]: for every row, asSource is the refusal enumerate gives that concept as a source, or null', async () => {
  const { rows, par } = await main();
  assert(rows.length && par, 'VC12: list-concepts answered rows, and the parity run ran');
  const wrong = [];
  rows.forEach((row, i) => {
    const x = par.req(`p${i}`);
    const code = x && x.body && x.body.code;
    const said = x && x.status === 409 && ['reserved-source', 'no-superset'].includes(code) ? code : null;
    if (x.status >= 500) wrong.push(`${row.name}: enumerate failed ${x.status}`);
    else if (row.asSource !== said) wrong.push(`${row.name || row.tapestryKey}: asSource ${show(row.asSource)}, where enumerate answers ${x.status} ${show(code || (x.body && x.body.data && x.body.data.outcome))}`);
  });
  assert(wrong.length === 0, `VC12 (${ADR} Decision 4: the chooser lists exactly what enumerate takes): ${wrong.join('; ')}`);
});

test('VC13 [Decision 4]: sourceRefusal({ oKey, supersets }): reserved-source for word and graphContext, whatever the supersets; else no-superset unless exactly one; and sourceOf uses it', () => {
  const m = E();
  assert(typeof m.sourceRefusal === 'function', `VC13: _enumerations.js exports sourceRefusal (${ADR} Decision 4)`);
  const wrong = [];
  for (const [input, want] of [
    [{ oKey: 'word', supersets: 1 }, 'reserved-source'], [{ oKey: 'graphContext', supersets: 1 }, 'reserved-source'],
    [{ oKey: 'word', supersets: 0 }, 'reserved-source'], [{ oKey: 'graphContext', supersets: 2 }, 'reserved-source'],
    [{ oKey: 'dog', supersets: 0 }, 'no-superset'], [{ oKey: 'dog', supersets: 2 }, 'no-superset'], [{ oKey: 'dog', supersets: 1 }, null],
    [{ oKey: null, supersets: 1 }, null],
  ]) if (m.sourceRefusal(input) !== want) wrong.push(`${show(input)} → ${show(want)}; got ${show(m.sourceRefusal(input))}`);
  const src = fs.readFileSync(ENUMS, 'utf8');
  const body = (src.match(/async function sourceOf\([\s\S]*?\n\}/) || [''])[0];
  if (!/sourceRefusal\(/.test(body)) wrong.push('sourceOf takes both of its source refusals from sourceRefusal, so the two can\'t differ');
  const header = src.split('*/')[0];
  if (!/sourceRefusal/.test(header) || !/forProperty/.test(header) || !/ENUMERATED_FIELD|enumeratedField/.test(header)) wrong.push('the header\'s list names sourceRefusal, valuesReport\'s forProperty and ENUMERATED_FIELD');
  assert(wrong.length === 0, `VC13 (${ADR} Decision 4; Implementation notes): ${wrong.join('; ')}`);
});

test('VC14 [Decision 4, "The row"]: list-concepts\' CONCEPT requires asSource, a nullable string of two values, described; the description names it', () => {
  const decl = fresh(path.join(ROOT, 'src/operations/catalog/graph/list-concepts.js'));
  const C = decl.result.schema.properties.concepts.items;
  const a = C.properties.asSource;
  const wrong = [];
  if (!(C.required || []).includes('asSource')) wrong.push('CONCEPT.required has asSource');
  if (!a || a.type !== 'string' || a.nullable !== true || show(a.enum) !== show(['reserved-source', 'no-superset', null])) wrong.push(`asSource: a nullable string, enum [reserved-source, no-superset, null] (ajv 8 wants null listed in a nullable field's enum, as adopt and list-set-links do); got ${show(a)}`);
  else if (a.description !== 'null when graph enumerate takes this concept as a source; else the refusal it gives: reserved-source or no-superset') wrong.push(`asSource's description is the ADR's; got ${show(a.description)}`);
  const para = String(decl.description).split('\n\n').find((x) => x.startsWith('`concepts` holds the page')) || '';
  if (!/asSource/.test(para)) wrong.push(`the description's concepts paragraph names asSource; got ${show(para.slice(0, 200))}`);
  assert(wrong.length === 0, `VC14 (${ADR} Decision 4): ${wrong.join('; ')}`);
});

// ── Refusal and /docs (Decision 5) ──

test('VC15 [Decision 5, "Refusal"]: Refusal keeps holds as a string and keywords as an array\'s strings, and drops anything else', () => {
  const { refusal } = fresh(path.join(ROOT, 'src/operations/refusal.js'));
  const wrong = [];
  const a = refusal('not-enumerable', 'm', { holds: 'number' }).extra;
  if (a.holds !== 'number') wrong.push(`holds: 'number' is kept; got ${show(a.holds)}`);
  const b = refusal('refuses-references', 'm', { keywords: ['enum', 5, 'pattern', null] }).extra;
  if (show(b.keywords) !== show(['enum', 'pattern'])) wrong.push(`keywords keep their strings, in order; got ${show(b.keywords)}`);
  for (const [what, extra, k] of [['a holds that is a number', { holds: 7 }, 'holds'], ['a holds that is a list', { holds: ['number'] }, 'holds'], ['keywords that are a string', { keywords: 'enum' }, 'keywords'], ['keywords that are an object', { keywords: { enum: true } }, 'keywords']]) {
    if (k in refusal('x', 'm', extra).extra) wrong.push(`${what} is dropped`);
  }
  const header = fs.readFileSync(path.join(ROOT, 'src/operations/refusal.js'), 'utf8').split('*/')[0];
  if (!/`holds`/.test(header) || !/`keywords`/.test(header) || !/tapestry-explorer-change\/0016/.test(header)) wrong.push('refusal.js\'s header names `holds` and `keywords`, with ADR tapestry-explorer-change/0016');
  assert(wrong.length === 0, `VC15 (${ADR} Decision 5): ${wrong.join('; ')}`);
});

test('VC16 [Decision 5]: /docs documents holds and keywords on a refusal', () => {
  const child = spawnSync(process.execPath, ['-e', `
    const { withOperationDocs } = require(${JSON.stringify(path.join(ROOT, 'src/operations/openapi.js'))});
    const p = withOperationDocs({}).paths[${JSON.stringify(EG.ROUTE.enumerate)}];
    const r = p && p.post && p.post.responses && p.post.responses['409'];
    const s = r && r.content && r.content['application/json'] && r.content['application/json'].schema;
    process.stdout.write('RESULT:' + JSON.stringify(s ? { holds: s.properties.holds || null, keywords: s.properties.keywords || null } : 'no 409 schema'));
  `], { cwd: ROOT, encoding: 'utf8', env: S.childEnv(tmp('values-docs-')) });
  const line = (child.stdout || '').split('RESULT:')[1];
  const got = line ? JSON.parse(line) : null;
  const wrong = [];
  if (!got || typeof got !== 'object') wrong.push(`the refusal schema of enumerate's 409; got ${line} ${(child.stderr || '').slice(-300)}`);
  else {
    if (!got.holds || got.holds.type !== 'string' || !/not-enumerable/.test(String(got.holds.description))) wrong.push(`holds: a string, described for not-enumerable; got ${show(got.holds)}`);
    if (!got.keywords || got.keywords.type !== 'array' || !got.keywords.items || got.keywords.items.type !== 'string' || !/refuses-references/.test(String(got.keywords.description))) wrong.push(`keywords: a list of strings, described for refuses-references; got ${show(got.keywords)}`);
  }
  assert(wrong.length === 0, `VC16 (${ADR} Decision 5: REFUSAL_SCHEMA): ${wrong.join('; ')}`);
});

// ── the docs (Implementation notes, Server) ──

test('VC17 [Implementation notes]: the catalog\'s rows, BIBLE §6\'s "Allowed values", the CLI skill and the ledger row say what this story changed', () => {
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const catalog = read('docs/GRAPH_OPERATIONS_CATALOG.md');
  const row = (op) => catalog.split('\n').find((l) => l.startsWith(`| \`${op}\``)) || '';
  const wrong = [];
  if (!/`enumerated-field`/.test(row('update-property')) || !/tapestry-explorer-change\/0016/.test(row('update-property'))) wrong.push('update-property\'s row names `enumerated-field` and ADR tapestry-explorer-change/0016');
  if (!/forProperty/.test(row('enumerate'))) wrong.push('enumerate\'s row names values.forProperty');
  if (!/`asSource`/.test(row('list-concepts'))) wrong.push('list-concepts\' row names `asSource`');
  if (!/`holdsReference`/.test(row('describe-concept'))) wrong.push('describe-concept\'s row names `holdsReference`');
  const allowed = read('BIBLE.md').split('\n').find((l) => l.startsWith('**Allowed values (horizontal integration).**')) || '';
  if (!/graph update-property/.test(allowed) || !/enumerated-field|refuses a change/.test(allowed)) wrong.push('BIBLE §6\'s "Allowed values" says graph update-property refuses a change that would leave a linked property unable to hold a reference');
  if (!/enumerated-field/.test(read('clients/cli/skill/SKILL.md'))) wrong.push('the CLI skill names enumerated-field where it names update-property');
  const ledger = read('ledger/2026-11-19-property-writes-drop-enumerations.md');
  if (!/tapestry-explorer-change\/0016/.test(ledger) || !/\*\*Status:\*\* OPEN/.test(ledger)) wrong.push('the ledger row gains a dated line naming ADR tapestry-explorer-change/0016 for update-property\'s half, and stays OPEN');
  assert(wrong.length === 0, `VC17 (${ADR} Implementation notes, "Server"): ${wrong.join('; ')}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
