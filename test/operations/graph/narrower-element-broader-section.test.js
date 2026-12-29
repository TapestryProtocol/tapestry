'use strict';
/**
 * An element created under a narrower concept whose broader concept requires a field already gets
 * the broader concept's section with name and slug alone, so graph add-to-concept answers
 * already-element and changes nothing, while graph update-node with concept fills it in.
 *
 * Keeps clients/cli/skill/SKILL.md ("A node in more than one concept") aligned with the real graph
 * operations on the in-memory graph fake. Auto-discovered by test/operations.test.js.
 */

const path = require('path');
const S = require('../../helpers/graphOpsSuite');
const E = require('../../helpers/createElementGraph');

const { assert, show, tmp } = S;
const { test, run } = S.makeSuite('operations: narrower element broader section (SKILL.md contract)');

function runOn(file, requests) {
  const dir = path.dirname(file);
  const r = S.runHarness({ scenarios: [{ graphFake: { stateFile: file }, requests }] }, { dir });
  return { r, a: S.answered(r) };
}

test('NEBS1: create-element under a linked narrower concept gives a stub broader section; add-to-concept is already-element (no-op); update-node with concept makes it fit', async () => {
  const seed = await E.seedCreateElement();
  const file = seed.file(tmp('narrower-broader-'));
  const k = seed.keys;

  // 1. Link beagle (narrower) under pet (broader, whose schema requires name, slug, description).
  const { a: step1 } = runOn(file, [
    {
      id: 'link',
      method: 'POST',
      url: '/api/tapestry/graph/link-set',
      caller: 'owner',
      body: { set: k.beagleSuperset, parent: k.petSuperset },
    },
    {
      id: 'create',
      method: 'POST',
      url: '/api/tapestry/graph/create-element',
      caller: 'owner',
      body: { concept: k.beagle, name: 'Fido', fields: { description: 'a friendly beagle' } },
    },
  ]);

  const linkRes = step1.req('link');
  assert(linkRes && linkRes.status === 200 && linkRes.body && linkRes.body.success === true,
    `link-set beagle under pet must succeed; got ${show(linkRes)}`);

  const createRes = step1.req('create');
  assert(createRes && createRes.status === 200 && createRes.body && createRes.body.success === true,
    `create-element Fido under beagle must succeed; got ${show(createRes)}`);
  const created = createRes.body.data;
  const fidoKey = created.element && created.element.tapestryKey;
  assert(fidoKey, `create-element must return Fido's tapestryKey; got ${show(created)}`);

  const beagleAfterCreate = (created.concepts || []).find((c) => c.concept === k.beagle);
  const petAfterCreate = (created.concepts || []).find((c) => c.concept === k.pet);
  assert(beagleAfterCreate && beagleAfterCreate.fits === true,
    `Fido must fit beagle right after create-element; got ${show(created.concepts)}`);
  assert(petAfterCreate && petAfterCreate.fits === false,
    `Fido must report fits: false for broader concept pet (stub section lacks description); got ${show(created.concepts)}`);

  // 2. Snapshot state, then call add-to-concept for pet: must answer already-element and change nothing.
  const stateBeforeAdd = S.readState(file);
  const { a: step2 } = runOn(file, [
    {
      id: 'add',
      method: 'POST',
      url: '/api/tapestry/graph/add-to-concept',
      caller: 'owner',
      body: { node: fidoKey, concept: k.pet, fields: { description: 'a family pet' } },
    },
  ]);
  const addRes = step2.req('add');
  assert(addRes && addRes.status === 200 && addRes.body && addRes.body.success === true,
    `add-to-concept must answer 200 already-element; got ${show(addRes)}`);
  assert(addRes.body.data.outcome === 'already-element' && addRes.body.data.change === null,
    `add-to-concept must answer outcome already-element with change null; got ${show(addRes.body.data)}`);
  const stateAfterAdd = S.readState(file);
  assert(
    show(stateAfterAdd.nodes) === show(stateBeforeAdd.nodes) && show(stateAfterAdd.rels) === show(stateBeforeAdd.rels),
    'add-to-concept on an existing broader stub section must leave the graph unchanged',
  );

  // 3. Fill in pet's section via update-node with concept, then confirm via describe-node.
  const { a: step3 } = runOn(file, [
    {
      id: 'update',
      method: 'POST',
      url: '/api/tapestry/graph/update-node',
      caller: 'owner',
      body: { node: fidoKey, concept: k.pet, fields: { description: 'a family pet' } },
    },
    {
      id: 'describe',
      method: 'GET',
      url: `/api/tapestry/graph/describe-node?node=${encodeURIComponent(fidoKey)}`,
      caller: 'owner',
    },
  ]);
  const updateRes = step3.req('update');
  assert(updateRes && updateRes.status === 200 && updateRes.body && updateRes.body.success === true,
    `update-node with concept pet must succeed; got ${show(updateRes)}`);
  assert(updateRes.body.data.outcome === 'updated',
    `update-node must answer outcome updated; got ${show(updateRes.body.data)}`);
  const petAfterUpdate = (updateRes.body.data.concepts || []).find((c) => c.concept === k.pet);
  const beagleAfterUpdate = (updateRes.body.data.concepts || []).find((c) => c.concept === k.beagle);
  assert(petAfterUpdate && petAfterUpdate.fits === true && beagleAfterUpdate && beagleAfterUpdate.fits === true,
    `after update-node, both pet and beagle must report fits: true; got ${show(updateRes.body.data.concepts)}`);

  const descRes = step3.req('describe');
  assert(descRes && descRes.status === 200 && descRes.body && descRes.body.success === true,
    `describe-node must succeed; got ${show(descRes)}`);
  const descConcepts = descRes.body.data.concepts || [];
  const descPet = descConcepts.find((c) => c.tapestryKey === k.pet);
  const descBeagle = descConcepts.find((c) => c.tapestryKey === k.beagle);
  assert(descPet && descPet.fits === true && descBeagle && descBeagle.fits === true,
    `describe-node must confirm both pet and beagle fit; got ${show(descConcepts)}`);
  assert(descRes.body.data.fields && descRes.body.data.fields.json && descRes.body.data.fields.json.pet && descRes.body.data.fields.json.pet.description === 'a family pet',
    `describe-node must hold the updated pet.description; got ${show(descRes.body.data.fields)}`);
});

module.exports = { run };
if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));
