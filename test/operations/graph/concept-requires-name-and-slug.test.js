'use strict';
/**
 * A new concept requires only an element's name and slug — its own suite, run by test/operations.test.js.
 *   Story: engineering-team/stories/tapestry-explorer-change/3-concept-requires-name-and-slug.md (AC1–AC5)
 *   ADR:   engineering-team/decisions/tapestry-explorer-change/0003-concept-requires-name-and-slug.md (Decisions 1–4)
 *   Plan:  engineering-team/stories/tapestry-explorer-change/3-concept-requires-name-and-slug.test-plan.md
 *
 * Stack-free: the real catalog over test/helpers/conceptGraph.js's seed on test/helpers/graphFake.js. Its beagle was
 * made by the older route, whose schema requires a description: the concept made before. RUN makes `tea house` with
 * graph create-concept, then elements of it and of beagle with graph create-element.
 *
 *   CN1  a new concept's schema requires name and slug alone; description stays a text property; name and slug unique
 *   CN2  its primary property records the same required list
 *   CN3  an element of it made from its name alone fits; one with a description keeps it; a description that isn't
 *        text is refused invalid-fields
 *   CN4  beagle, made before, still requires a description: an element of it with none is refused invalid-fields
 *   CN5  create-concept's description and the CLI skill's line say what is required
 *   CN6  firmware's concepts keep today's list: conceptNodes without requires, as src/firmware/target.js calls it
 */

const fs = require('fs');
const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const C = require('../../helpers/conceptGraph');

const { ROOT, assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: a new concept requires only an element\'s name and slug');

const post = (id, op, body, caller = 'owner') => ({ id, method: 'POST', url: `/api/tapestry/graph/${op}`, caller, body });
const err = (x) => String(x && x.body && x.body.error);

let RUN = null;
function main() {
  if (RUN) return RUN;
  RUN = (async () => {
    const seed = await C.seedConcepts();
    const k = seed.keys;
    const file = seed.file(tmp('concept-name-slug-'));
    const dir = path.dirname(file);
    const first = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [post('tea', 'create-concept', { name: 'tea house', description: 'Somewhere to drink tea.' })] }] }, { dir }));
    const tea = first.req('tea');
    assert(tea.status === 200 && tea.body.data.outcome === 'created', `create-concept must make tea house; got ${tea.status} ${show(tea.body).slice(0, 400)}`);
    const concept = tea.body.data.concept;
    const a = S.answered(S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests: [
      post('bare', 'create-element', { concept: concept.conceptHeader, name: 'Leaf and Cup' }),
      post('described', 'create-element', { concept: concept.conceptHeader, name: 'The Kettle', fields: { description: 'By the station.' } }),
      post('not-text', 'create-element', { concept: concept.conceptHeader, name: 'Steep', fields: { description: 5 } }),
      post('beagle-bare', 'create-element', { concept: k.beagle, name: 'Biscuit' }),
    ] }] }, { dir }));
    return { a, k, concept, state: S.readState(file) };
  })();
  return RUN;
}
/** The section of a concept's schema, under its key. */
function sectionOf(state, concept) {
  const schema = C.json(state, concept.nodes.jsonSchema);
  assert(schema && schema.jsonSchema && schema.jsonSchema.properties, `tea house has a schema; got ${show(schema).slice(0, 300)}`);
  const [key] = schema.jsonSchema.required;
  return { key, section: schema.jsonSchema.properties[key] };
}

test('CN1: a new concept\'s schema requires name and slug alone; description stays a text property; name and slug are unique', async () => {
  const { state, concept } = await main();
  const { key, section } = sectionOf(state, concept);
  assert(key === 'teaHouse', `the section is under the concept's key; got ${show(key)}`);
  assert(show(section.required) === show(['name', 'slug']), `name and slug required, and nothing else (ADR 0003 Decision 1); got ${show(section.required)}`);
  assert(show(Object.keys(section.properties)) === show(['name', 'slug', 'description']) && section.properties.description.type === 'string', `description stays, text; got ${show(section.properties)}`);
  assert(show(section['x-tapestry'] && section['x-tapestry'].unique) === show(['name', 'slug']), `name and slug stay unique; got ${show(section['x-tapestry'])}`);
});

test('CN2: its primary property records the same required list', async () => {
  const { state, concept } = await main();
  const pp = C.json(state, concept.nodes.primaryProperty);
  assert(pp && pp.property && show(pp.property.required) === show(['name', 'slug']), `the primary property requires name and slug (ADR 0003 Decision 2); got ${show(pp && pp.property)}`);
  assert(show(Object.keys(pp.property.properties)) === show(['name', 'slug', 'description']), `its properties are unchanged; got ${show(pp.property.properties)}`);
});

test('CN3: an element made from its name alone fits; one with a description keeps it; a description that isn\'t text is refused', async () => {
  const { a, concept, state } = await main();
  const bare = a.req('bare');
  assert(bare.status === 200 && bare.body.data.outcome === 'created', `Leaf and Cup is made from its name alone; got ${bare.status} ${show(bare.body).slice(0, 400)}`);
  const fit = bare.body.data.concepts.find((c) => c.concept === concept.conceptHeader);
  assert(fit && fit.fits === true, `and fits tea house's schema; got ${show(bare.body.data.concepts)}`);
  const described = a.req('described');
  const kettle = described.status === 200 ? described.body.data.concepts.find((c) => c.concept === concept.conceptHeader) : null;
  assert(described.body.data && described.body.data.outcome === 'created' && kettle && kettle.fits === true, `The Kettle, with a description, is made and fits; got ${described.status} ${show(described.body).slice(0, 300)}`);
  const held = C.json(state, described.body.data.element.tapestryKey);
  assert(held && held.teaHouse && held.teaHouse.description === 'By the station.', `its section holds the description; got ${show(held && held.teaHouse)}`);
  const notText = a.req('not-text');
  assert(notText.status === 400 && notText.body.code === 'invalid-fields' && /description/.test(err(notText)), `a description of 5 is refused invalid-fields, naming description; got ${notText.status} ${show(notText.body).slice(0, 300)}`);
});

test('CN4: beagle, made before, still requires a description: an element of it with none is refused invalid-fields', async () => {
  const { a } = await main();
  const x = a.req('beagle-bare');
  assert(x.status === 400 && x.body.code === 'invalid-fields' && /description/.test(err(x)), `nothing rewrote beagle's schema (ADR 0003 Decision 4); got ${x.status} ${show(x.body).slice(0, 300)}`);
});

test('CN5: create-concept\'s description and the CLI skill\'s line say what is required', () => {
  const d = require(path.join(ROOT, 'src/operations/catalog/graph/create-concept.js'));
  const para = d.description.split('\n\n').find((p) => /schema/i.test(p) && /required/.test(p)) || '';
  assert(para.includes('`name` and `slug` are required, each text') && /`description` may be given/.test(para), `the paragraph says name and slug are required and description may be given; got ${show(para)}`);
  assert(!para.includes('must give a `description`'), 'it no longer says create-element\'s fields must give a description');
  const skill = fs.readFileSync(path.join(ROOT, 'clients/cli/skill/SKILL.md'), 'utf8');
  assert(!/a concept made by `graph create-concept` asks for a description/.test(skill) && /a concept made by `graph create-concept` asks only for a name and a slug, which it fills from the node's name/.test(skill), 'the CLI skill says a new concept asks for a name and a slug');
});

test('CN6: firmware\'s concepts keep today\'s list: conceptNodes left without requires, as the firmware target calls it, requires a description', () => {
  const K = require(path.join(ROOT, 'src/operations/catalog/graph/_concepts.js'));
  const CN = require(path.join(ROOT, 'src/lib/conceptNames.js'));
  assert(show(K.ROUTE_REQUIRES) === show(['name', 'slug', 'description']) && show(K.NEW_CONCEPT_REQUIRES) === show(['name', 'slug']), `the two lists; got ${show({ route: K.ROUTE_REQUIRES, now: K.NEW_CONCEPT_REQUIRES })}`);
  const quiet = [console.log, console.warn];
  let built;
  try { console.log = () => {}; console.warn = () => {}; built = K.conceptNodes({ names: CN.deriveAllNames('gizmo', 'gizmos'), d: 'gizmo', ta: 'a'.repeat(64) }); } finally { [console.log, console.warn] = quiet; }
  const schema = built.nodes.jsonSchema.json.jsonSchema;
  assert(show(schema.properties[schema.required[0]].required) === show(['name', 'slug', 'description']), `left out, the section requires a description; got ${show(schema.properties[schema.required[0]].required)}`);
  assert(show(built.nodes.primaryProperty.json.property.required) === show(['name', 'slug', 'description']), 'and so does the primary property');
  const target = fs.readFileSync(path.join(ROOT, 'src/firmware/target.js'), 'utf8');
  const call = (target.match(/K\.conceptNodes\(\{[^}]*\}\)/) || [''])[0];
  assert(call && !/requires/.test(call), `the firmware target calls conceptNodes without requires; got ${show(call)}`);
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
