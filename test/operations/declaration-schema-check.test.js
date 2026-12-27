'use strict';
/**
 * Checks that declaration.js's schema checker produces the same verdicts and exact error text
 * as a reference Ajv compiler configured with { allErrors: true, strict: false }.
 *
 * Auto-discovered by the gate under test/operations/ (no registry entry needed).
 */

const path = require('path');
const { spawn } = require('child_process');
const Ajv = require('ajv');
const S = require('../helpers/graphOpsSuite');

const { ROOT, assert, show } = S;
const { test, run } = S.makeSuite('operations: declaration schema checker equivalence');
const { validateDeclaration } = require(path.join(ROOT, 'src/operations/declaration.js'));
const { loadOperations } = require(path.join(ROOT, 'src/operations/index.js'));

function makeDecl({ inputs = undefined, resultSchema = { type: 'object' } } = {}) {
  return {
    group: 'graph',
    name: 'schema-probe',
    kind: 'read',
    access: 'owner-and-admins',
    summary: 'Schema check probe',
    ...(inputs !== undefined ? { inputs } : {}),
    result: { schema: resultSchema },
    run: async () => ({}),
  };
}

function refCompile(refAjv, schema) {
  try {
    refAjv.compile(schema);
    return null;
  } catch (e) {
    return e.message;
  }
}

function inputProblem(schema) {
  const problems = validateDeclaration(makeDecl({ inputs: { val: { schema } } }), { group: 'graph', name: 'schema-probe' });
  if (!problems.length) return null;
  assert(problems.length === 1, `expected at most one problem; got ${show(problems)}`);
  const prefix = "its input 'val' has a schema that doesn't compile: ";
  assert(problems[0].startsWith(prefix), `unexpected problem format: ${show(problems[0])}`);
  return problems[0].slice(prefix.length);
}

function resultProblem(schema) {
  const problems = validateDeclaration(makeDecl({ resultSchema: schema }), { group: 'graph', name: 'schema-probe' });
  if (!problems.length) return null;
  assert(problems.length === 1, `expected at most one problem; got ${show(problems)}`);
  const prefix = "its result schema doesn't compile: ";
  assert(problems[0].startsWith(prefix), `unexpected problem format: ${show(problems[0])}`);
  return problems[0].slice(prefix.length);
}

function checkMatchesRef(label, schema, refAjv, via = 'input') {
  const want = refCompile(refAjv, schema);
  const got = via === 'result' ? resultProblem(schema) : inputProblem(schema);
  assert(got === want, `${label}: expected ${show(want)}, got ${show(got)}`);
  return got;
}

const BROKEN_SCHEMAS = [
  ['unknown type', { type: 'bogus' }],
  ['bad pattern regex', { type: 'string', pattern: '[' }],
  ['unresolvable $ref', { $ref: '#/definitions/missing' }],
  ['minimum wrong type', { type: 'number', minimum: 'five' }],
  ['maximum wrong type', { type: 'number', maximum: 'ten' }],
  ['minLength wrong type', { type: 'string', minLength: 'two' }],
  ['maxLength wrong type', { type: 'string', maxLength: 'nine' }],
  ['minItems wrong type', { type: 'array', minItems: 'one' }],
  ['maxItems wrong type', { type: 'array', maxItems: 'three' }],
  ['minProperties wrong type', { type: 'object', minProperties: 'one' }],
  ['maxProperties wrong type', { type: 'object', maxProperties: 'four' }],
  ['required non-array', { type: 'object', required: 'name' }],
  ['required non-string element', { type: 'object', required: [42] }],
  ['enum non-array', { enum: 'abc' }],
  ['properties non-object', { type: 'object', properties: ['a'] }],
  ['additionalProperties number', { type: 'object', additionalProperties: 7 }],
  ['items number', { type: 'array', items: 123 }],
  ['uniqueItems string', { type: 'array', uniqueItems: 'yes' }],
  ['multipleOf zero', { type: 'number', multipleOf: 0 }],
  ['exclusiveMinimum string', { type: 'number', exclusiveMinimum: 'no' }],
  ['exclusiveMaximum string', { type: 'number', exclusiveMaximum: 'no' }],
  ['oneOf non-array', { oneOf: { type: 'string' } }],
  ['anyOf non-array', { anyOf: { type: 'string' } }],
  ['allOf non-array', { allOf: { type: 'string' } }],
  ['not number', { not: 99 }],
  ['additionalItems string', { type: 'array', additionalItems: 'nope' }],
  ['dependencies array', { type: 'object', dependencies: ['a'] }],
  ['patternProperties array', { type: 'object', patternProperties: ['^a'] }],
  ['deep nested broken schema', {
    type: 'object',
    properties: {
      outer: {
        type: 'array',
        items: {
          oneOf: [
            { type: 'string' },
            { type: 'object', properties: { leaf: { type: 'not-a-real-type' } } },
          ],
        },
      },
    },
  }],
  ['multiple faults at once', { type: 'bogus', minimum: 'bad', required: 123 }],
];

test('DS1: shipped catalog loads cleanly and matches reference Ajv on every schema', () => {
  const { operations, problems } = loadOperations();
  assert(Array.isArray(problems) && problems.length === 0, `expected no load problems; got ${show(problems)}`);
  assert(Array.isArray(operations) && operations.length > 0, 'expected at least one shipped operation');

  const refAjv = new Ajv({ allErrors: true, strict: false });
  const groups = new Set();
  for (const op of operations) {
    groups.add(op.group);
    for (const [name, input] of Object.entries(op.inputs || {})) {
      const got = checkMatchesRef(`${op.group}/${op.name} input '${name}'`, input.schema, refAjv, 'input');
      assert(got === null, `${op.group}/${op.name} input '${name}' failed compile: ${got}`);
    }
    if (op.result && op.result.schema) {
      const got = checkMatchesRef(`${op.group}/${op.name} result`, op.result.schema, refAjv, 'result');
      assert(got === null, `${op.group}/${op.name} result schema failed compile: ${got}`);
    }
  }

  // A declaration whose second input is broken (first valid, second broken) must still be refused with the exact reference text.
  const secondBroken = { type: 'bogus' };
  const secondRef = refCompile(new Ajv({ allErrors: true, strict: false }), secondBroken);
  const secondProblems = validateDeclaration(
    makeDecl({ inputs: { first: { schema: { type: 'string' } }, second: { schema: secondBroken } } }),
    { group: 'graph', name: 'schema-probe' },
  );
  const secondPrefix = "its input 'second' has a schema that doesn't compile: ";
  assert(secondProblems.length === 1 && secondProblems[0] === secondPrefix + secondRef,
    `second input broken: expected ${show([secondPrefix + secondRef])}, got ${show(secondProblems)}`);

  // Every shipped group must have its declaration schemas checked (skipping a group must be caught).
  for (const group of groups) {
    const bad = { type: 'bogus' };
    const want = refCompile(new Ajv({ allErrors: true, strict: false }), bad);
    const groupProblems = validateDeclaration(
      { ...makeDecl({ inputs: { val: { schema: bad } } }), group },
      { group, name: 'schema-probe' },
    );
    const prefix = "its input 'val' has a schema that doesn't compile: ";
    assert(groupProblems.length === 1 && groupProblems[0] === prefix + want,
      `group '${group}' broken input: expected ${show([prefix + want])}, got ${show(groupProblems)}`);
  }

  // Non-strict schema (unknown keyword and properties without type) must remain accepted as with strict: false.
  const nonStrict = { properties: { x: { type: 'string' } }, example: 'hi' };
  checkMatchesRef('non-strict input', nonStrict, new Ajv({ allErrors: true, strict: false }), 'input');
  checkMatchesRef('non-strict result', nonStrict, new Ajv({ allErrors: true, strict: false }), 'result');
});

test('DS2: broken schemas produce the exact same refusal text as reference Ajv (input and result)', () => {
  assert(BROKEN_SCHEMAS.length >= 25, `need at least 25 broken schemas; have ${BROKEN_SCHEMAS.length}`);
  const refAjv = new Ajv({ allErrors: true, strict: false });
  for (let i = 0; i < BROKEN_SCHEMAS.length; i++) {
    const [label, schema] = BROKEN_SCHEMAS[i];
    const via = i % 3 === 0 ? 'result' : 'input';
    const got = checkMatchesRef(label, schema, refAjv, via);
    assert(typeof got === 'string' && got.length > 0, `${label}: expected non-empty error text`);
    if (label === 'multiple faults at once') {
      assert(got.includes('type') && got.includes('minimum') && got.includes('required'),
        `multiple faults must report all errors (allErrors: true); got ${show(got)}`);
    }
    if (label === 'unknown type') {
      assert(got.includes('must be equal to one of the allowed values'), `expected full Ajv message (messages enabled); got ${show(got)}`);
    }
  }
});

test('DS3: a mutated schema object keeps its first compiled verdict while a fresh copy is re-checked', () => {
  const refAjv = new Ajv({ allErrors: true, strict: false });
  const schema = { type: 'string' };
  const refCopy = { type: 'string' };

  const firstGot = inputProblem(schema);
  const firstWant = refCompile(refAjv, refCopy);
  assert(firstGot === null && firstWant === null, `expected initial valid; got ${show([firstGot, firstWant])}`);

  schema.type = 'bogus';
  refCopy.type = 'bogus';

  const sameObjGot = inputProblem(schema);
  const sameObjWant = refCompile(refAjv, refCopy);
  assert(sameObjGot === sameObjWant, `mutated same object: expected ${show(sameObjWant)}, got ${show(sameObjGot)}`);
  assert(sameObjGot === null, `expected cached valid verdict for same object; got ${show(sameObjGot)}`);

  const freshGot = inputProblem({ ...schema });
  const freshWant = refCompile(refAjv, { ...refCopy });
  assert(typeof freshWant === 'string' && freshGot === freshWant,
    `fresh copy after mutation: expected ${show(freshWant)}, got ${show(freshGot)}`);
});

test('DS4: failed compile, then valid compile, then same failed compile again all match reference Ajv', () => {
  const refAjv = new Ajv({ allErrors: true, strict: false });
  const bad1 = { type: 'not-valid' };
  const good = { type: 'integer', minimum: 1 };
  const bad2 = { type: 'not-valid' };

  const err1 = checkMatchesRef('bad1', bad1, refAjv);
  assert(typeof err1 === 'string' && err1.length > 0, `expected failure for bad1; got ${show(err1)}`);
  const ok = checkMatchesRef('good', good, refAjv);
  assert(ok === null, `expected pass for good; got ${show(ok)}`);
  const err2 = checkMatchesRef('bad2', bad2, refAjv);
  assert(err2 === err1, `expected identical failure on bad2; got ${show(err2)} vs ${show(err1)}`);
});

test('DS5: two distinct schemas with the same $id refuse the second with the exact reference text', () => {
  const refAjv = new Ajv({ allErrors: true, strict: false });
  const id = 'https://tapestry.test/duplicate-schema-check-probe';
  const first = { $id: id, type: 'string' };
  const second = { $id: id, type: 'string' };

  const r1 = checkMatchesRef('first $id', first, refAjv);
  assert(r1 === null, `first schema with $id should pass; got ${show(r1)}`);
  const r2 = checkMatchesRef('second $id', second, refAjv);
  assert(typeof r2 === 'string' && r2.includes(id), `second schema with same $id should be refused naming ${id}; got ${show(r2)}`);
});

test('DS6: two concurrent child processes loading the catalog return the same list and no problems', async () => {
  const script = `const { loadOperations } = require(${JSON.stringify(path.join(ROOT, 'src/operations/index.js'))});
const { operations, problems } = loadOperations();
const list = operations.map((o) => o.group + '/' + o.name).sort();
process.stdout.write(JSON.stringify({ list, problems }));`;

  const spawnLoad = () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', script], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString('utf8'); });
    child.stderr.on('data', (d) => { stderr += d.toString('utf8'); });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });

  const [a, b] = await Promise.all([spawnLoad(), spawnLoad()]);
  assert(a.code === 0, `child A failed (${a.code}): ${a.stderr}`);
  assert(b.code === 0, `child B failed (${b.code}): ${b.stderr}`);
  const pa = JSON.parse(a.stdout);
  const pb = JSON.parse(b.stdout);
  assert(pa.problems.length === 0 && pb.problems.length === 0, `expected no problems; got ${show([pa.problems, pb.problems])}`);
  assert(pa.list.length > 0, 'expected non-empty catalog');
  assert(JSON.stringify(pa.list) === JSON.stringify(pb.list), 'concurrent child loads returned different operation lists');
});

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
