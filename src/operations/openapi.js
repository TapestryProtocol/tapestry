'use strict';
/**
 * The operations' /docs entries (ADR graph-operations-foundation/0001 Decision 6). bin/control-panel.js serves
 * withOperationDocs(yaml.load(src/api/openapi.yaml)): the YAML plus, for each valid operation, an entry made from its
 * declaration — its group's tag, summary, description, who may call it, its command, its inputs, its result and its
 * refusals — and the list route's entry. A path the YAML already documents is refused, so no operation has two sources.
 * A load-bearing refusal's facts, loadBearing and fields, are in its refusal schema (story firmware-safety-switch #4, ADR
 * firmware-safety-switch/0004).
 */

const { loadOperations, LIST_ROUTE } = require('./index');
const { GROUPS } = require('./groups');
const { inputsSchema } = require('./inputs');

const LIST_TAG = 'Tapestry operations';
const tagName = (group) => `Tapestry: ${group}`;

const REFUSAL_SCHEMA = Object.freeze({
  type: 'object',
  properties: {
    success: { type: 'boolean', enum: [false] },
    error: { type: 'string', description: 'What was wrong, in words' },
    code: { type: 'string', description: 'The refusal, as a code a program can act on' },
    input: { type: 'string', description: 'The input the refusal is about, when it is about one' },
    problems: {
      type: 'array',
      description: "For invalid-fields and value-not-allowed: each problem with the fields, as check-node reports a finding: concept, path, message, field, keyword (null for value-not-allowed), schemaPath, params, and holds for const, enum and contains",
      items: { type: 'object' },
    },
    holder: {
      type: 'object',
      description: "For create-concept's key-in-use and concept-exists: the concept that holds the key, or is already there, by its header's tapestryKey, its singular name and its key; for add-to-concept's name-in-use: the other element with the name, by its tapestryKey and name, key null",
      properties: { tapestryKey: { type: 'string' }, name: { type: 'string' }, key: { type: 'string' } },
    },
    node: {
      type: 'object',
      description: "For a property write's not-own-node and marked-field: the property node it found, by its tapestryKey, its field name and its author (null for marked-field). For graph enumerate's enumerated-elsewhere and graph update-property's enumerated-field: the source the property takes its values from, by its concept header's tapestryKey and name, or a set start's, author null",
      properties: { tapestryKey: { type: 'string' }, name: { type: 'string', nullable: true }, author: { type: 'string', nullable: true } },
    },
    holds: { type: 'string', description: "For graph enumerate's not-enumerable: what the property holds, as its type reads (ADR tapestry-explorer-change/0016 Decision 5)" },
    keywords: {
      type: 'array',
      items: { type: 'string' },
      description: "For graph enumerate's refuses-references: the JSON Schema keywords that refuse every reference, the property's own then its items', each once (ADR tapestry-explorer-change/0016 Decision 5)",
    },
    property: { type: 'string', description: 'For format-in-use, value-missing, value-taken and value-in-use: the tapestryKey of the property whose values the write would break (ADR graph-operations-first-slice/0136)' },
    holders: { type: 'integer', description: 'For value-in-use: how many elements hold the value; nodes names them, at most 50 (ADR graph-operations-first-slice/0136)' },
    author: { type: 'string', description: "For remove-from-concept's author-claim: the hex public key of the author whose letter claims the membership" },
    loadBearing: {
      type: 'string',
      enum: ['concept', 'concept-slug', 'relationship-type', 'fields-set', 'relays-set'],
      description: "For load-bearing: what firmware's code relies on, concept or concept-slug (one of the concepts it looks up by name, deleted or given another slug), relationship-type (one of the relationship types it names), fields-set or relays-set (one of the two sets it finds by address) (ADR firmware-safety-switch/0004)",
    },
    fields: {
      type: 'array',
      items: { type: 'string' },
      description: "For update-node's load-bearing: each of slug, alias and category the save would change, in that order (ADR firmware-safety-switch/0004)",
    },
    other: {
      type: 'object',
      description: "For remove-from-concept's other-concept: the concept the call would also take the node out of, by its header's tapestryKey and its name",
      properties: { tapestryKey: { type: 'string' }, name: { type: 'string', nullable: true } },
    },
    via: {
      type: 'object',
      description: "For remove-from-concept's other-concept: the set or superset the link runs from, which both concepts reach, by its tapestryKey and its name",
      properties: { tapestryKey: { type: 'string' }, name: { type: 'string', nullable: true } },
    },
  },
});
const refusalResponse = (description) => ({ description, content: { 'application/json': { schema: REFUSAL_SCHEMA } } });

function whoMayCall(op) {
  return op.access === 'owner-only' ? 'the owner only' : 'the owner and admins';
}

const BINARY = Object.freeze({ type: 'string', format: 'binary' });

function responsesFor(op) {
  const responses = {
    200: op.result.file
      ? { description: op.result.description || 'The file', content: { [op.result.file.contentType]: { schema: { ...BINARY } } } }
      : {
        description: op.result.description || 'The answer',
        content: {
          'application/json': {
            schema: { type: 'object', properties: { success: { type: 'boolean', enum: [true] }, data: op.result.schema } },
          },
        },
      },
  };
  // Refusals by status: the built-in ones this operation can return, then its own.
  const byStatus = new Map();
  for (const r of op.refusals) {
    if (!byStatus.has(r.status)) byStatus.set(r.status, []);
    byStatus.get(r.status).push(`\`${r.code}\`: ${r.when}`);
  }
  for (const [status, lines] of [...byStatus.entries()].sort((a, b) => a[0] - b[0])) {
    responses[String(status)] = refusalResponse(lines.join('; '));
  }
  responses[500] = refusalResponse(
    op.kind === 'write'
      ? `\`failed\`: the operation failed ("${op.group} ${op.name} failed: …"); \`outcome-unknown\`: a write commit could not be confirmed, so the change may or may not be saved`
      : `\`failed\`: the operation failed ("${op.group} ${op.name} failed: …")`,
  );
  return responses;
}

function entryFor(op) {
  // A write through the write path (ADR graph-operations-foundation/0004 Decision 2): the rules it checks before it
  // writes, and the inputs that make a call the same write.
  const and = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const path = op.guards ? [
    op.guards.length ? `**Guards:** it checks ${and(op.guards.map((g) => `\`${g}\``))} before it writes, and refuses a write that breaks one (docs/GRAPH_RULES.md).` : '',
    `**Safe to repeat by** ${and(op.repeatKey.map((k) => `\`${k}\``))}: calling it again with the same ones changes nothing and records nothing. Every change it makes is recorded as a change entry, which \`graph history\` reads back, and nothing is signed.`,
  ] : [];
  const description = [
    op.description,
    ...path,
    `**Who may call:** ${whoMayCall(op)}, and direct-local callers; 401 when not signed in, 403 for anyone else.`,
    `**Command:** \`${op.command}\`, in a shell inside the instance, with no sign-in.`,
  ].filter(Boolean).join('\n\n');
  const entry = {
    tags: [tagName(op.group)],
    summary: op.summary,
    description,
    operationId: `tapestry-${op.group}-${op.name}`,
  };
  const inputs = Object.entries(op.inputs);
  const queryParameters = () => inputs.map(([name, input]) => ({
    name,
    in: 'query',
    required: !!input.required,
    description: input.description || '',
    schema: input.schema,
  }));
  if (op.method === 'GET') {
    if (inputs.length) entry.parameters = queryParameters();
  } else if (op.body) {
    // A file body (ADR graph-operations-foundation/0002 Decision 10): the body is the file, the inputs are the query's.
    if (inputs.length) entry.parameters = queryParameters();
    entry.requestBody = {
      required: true,
      description: `The file, at most ${op.body.file.maxBytes} bytes.`,
      content: Object.fromEntries(op.body.file.contentTypes.map((t) => [t, { schema: { ...BINARY } }])),
    };
  } else {
    const schema = inputsSchema(op.inputs);
    entry.requestBody = { required: !!schema.required, content: { 'application/json': { schema } } };
  }
  entry.responses = responsesFor(op);
  return entry;
}

function listEntryDoc() {
  return {
    tags: [LIST_TAG],
    summary: 'The operations you may call, with what each takes and returns',
    description: [
      'Every declared operation the caller may call: its group, name, route, method, command, who may call it, its inputs (each with its JSON Schema), its result (with its JSON Schema) and its refusals — the facts this document shows, for a program to read. An admin is not shown the owner-only operations. `problems` names any declaration left out, and why.',
      '`caller` says who asked: `{ role, pubkey }`, where `role` is `owner`, `admin` or `local` (a direct-local caller, whose `pubkey` is null), so a client can tell the owner from an admin (ADR graph-operations-foundation/0006).',
      '**Who may call:** the owner and admins, and direct-local callers; 401 when not signed in, 403 for anyone else.',
    ].join('\n\n'),
    operationId: 'tapestry-operations',
    responses: {
      200: { description: '{ success: true, data: { caller, operations, problems } }', content: { 'application/json': { schema: { type: 'object' } } } },
      401: refusalResponse('`sign-in-required`: Not signed in'),
      403: refusalResponse('`not-allowed`: Signed in, but not the owner or an admin'),
    },
  };
}

/**
 * A copy of `spec` with the operations' entries and tags added. The spec passed in is not changed.
 * @param {object} spec  the loaded YAML document
 * @param {{ dir?: string }} [opts]  the catalog to document (src/operations/catalog by default)
 */
function withOperationDocs(spec, opts = {}) {
  const doc = JSON.parse(JSON.stringify(spec || {}));
  doc.paths = doc.paths || {};
  doc.tags = Array.isArray(doc.tags) ? doc.tags : [];
  const add = (route, method, entry) => {
    if (doc.paths[route] && doc.paths[route][method]) {
      throw new Error(`withOperationDocs: ${method.toUpperCase()} ${route} is already in the YAML; an operation's entry comes only from its declaration (ADR graph-operations-foundation/0001 Decision 6)`);
    }
    doc.paths[route] = { ...(doc.paths[route] || {}), [method]: entry };
  };
  const { operations } = loadOperations({ dir: opts.dir });
  const groups = new Set();
  for (const op of operations) {
    add(op.route, op.method.toLowerCase(), entryFor(op));
    groups.add(op.group);
  }
  add(LIST_ROUTE, 'get', listEntryDoc());
  const addTag = (name, description) => { if (!doc.tags.some((t) => t && t.name === name)) doc.tags.push({ name, description }); };
  addTag(LIST_TAG, 'The graph operations under /api/tapestry/: each declared once, in src/operations/catalog/, and reached as a route, as the `tapestry` command inside the instance, and in this document.');
  for (const g of [...groups].sort()) addTag(tagName(g), GROUPS[g] || '');
  return doc;
}

module.exports = { withOperationDocs };
