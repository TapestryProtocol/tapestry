/**
 * Pure mapping between a Tapestry instance's operations list (GET /api/tapestry/operations)
 * and MCP tool definitions, calls and results (ADR mcp-server/0001 Decisions 1, 3, 4, 6, 7, 8).
 *
 * Pure module: imports nothing from the CLI, the MCP SDK or any transport.
 */

/** Operation groups never offered over MCP, regardless of configuration (ADR 0001 Decision 6). */
export const NEVER_OFFERED_GROUPS = Object.freeze(new Set(['lifecycle']));

/** Delete-like graph write operation names never offered over MCP, regardless of configuration (ADR 0001 Decision 6). */
export const NEVER_OFFERED_DELETE_NAMES = Object.freeze(new Set([
  'delete-concept',
  'delete-node',
  'delete-set',
  'remove-from-concept',
  'remove-property',
  'remove-relationship',
  'unlink-set',
  'unenumerate',
  'unmark-field',
]));

/**
 * Deterministic MCP tool name for `<group> <operation>` (ADR 0001 Decision 7).
 * Any character outside `[A-Za-z0-9_]` (including hyphens in kebab-case names) is replaced with `_`.
 */
export function toolNameFor(group, name) {
  return `${group}_${name}`.replace(/[^A-Za-z0-9_]/g, '_');
}

/** Whether an operation is unconditionally excluded from MCP (ADR 0001 Decision 6). */
export function isNeverOffered(op) {
  if (!op || typeof op !== 'object') return true;
  if (op.access === 'owner-only') return true;
  if (NEVER_OFFERED_GROUPS.has(op.group)) return true;
  if (NEVER_OFFERED_DELETE_NAMES.has(op.name)) return true;
  return false;
}

/**
 * Whether an operation is offered under `policy`.
 * Stopgap (ADR 0001 Decision 4): reads-only by default until the instance enforces a read-only role (Story 4).
 */
export function isOperationOffered(op, policy = {}) {
  if (isNeverOffered(op)) return false;
  if (op.kind === 'read') return true;
  if (op.kind === 'write' && policy && policy.allowedWrites instanceof Set) {
    return policy.allowedWrites.has(`${op.group} ${op.name}`);
  }
  return false;
}

/** Tool description built from the declaration's summary and description (ADR 0001 Decision 7). */
export function toToolDescription(op) {
  const summary = typeof op.summary === 'string' ? op.summary.trim() : '';
  const description = typeof op.description === 'string' ? op.description.trim() : '';
  if (summary && description && description !== summary) return `${summary}\n\n${description}`;
  return summary || description || `${op.group} ${op.name}`;
}

/**
 * MCP-side default overrides for read operations, applied generically from each operation's declared
 * inputs at run time (no per-tool special cases; ADR mcp-server/0001 Amendment):
 * - any read declaring `view` with `'lean'` in its enum defaults to `'lean'` (caller may pass `'full'`);
 * - any paged read (`cursor` or `offset`) declaring integer `limit` with default > pageLimit defaults to pageLimit.
 * Set `TAPESTRY_MCP_DEFAULTS=off` to disable both overrides (`{ enabled: false, view: null, pageLimit: null }`).
 */
export const MCP_DEFAULTS = Object.freeze({
  enabled: true,
  view: 'lean',
  pageLimit: 25,
});

/** Return `{ value, note }` for an MCP-side default override on `inputName` of `op`, or `null` if none applies. */
function mcpDefaultSpecForInput(op, inputName, defaults = MCP_DEFAULTS) {
  if (!defaults || defaults.enabled === false) return null;
  if (!op || typeof op !== 'object' || op.kind !== 'read') return null;
  const inputs = op.inputs || {};
  const def = inputs[inputName];
  const schema = def && def.schema && typeof def.schema === 'object' ? def.schema : null;
  if (!schema) return null;

  if (inputName === 'view' && defaults.view && Array.isArray(schema.enum) && schema.enum.includes(defaults.view)) {
    const fallback = typeof schema.default === 'string' && schema.default !== defaults.view
      ? schema.default
      : (schema.enum.includes('full') ? 'full' : null);
    const note = fallback
      ? `MCP defaults to '${defaults.view}'; pass '${fallback}' for the ${fallback} view.`
      : `MCP defaults to '${defaults.view}'.`;
    return { value: defaults.view, note };
  }
  if (
    inputName === 'limit'
    && Number.isInteger(defaults.pageLimit)
    && (Object.prototype.hasOwnProperty.call(inputs, 'cursor') || Object.prototype.hasOwnProperty.call(inputs, 'offset'))
    && schema.type === 'integer'
    && typeof schema.default === 'number'
    && schema.default > defaults.pageLimit
    && (schema.minimum === undefined || defaults.pageLimit >= schema.minimum)
    && (schema.maximum === undefined || defaults.pageLimit <= schema.maximum)
  ) {
    return { value: defaults.pageLimit, note: `MCP defaults to ${defaults.pageLimit}.` };
  }
  return null;
}

/** Return the MCP-side default override for `inputName` on `op`, or `undefined` if none applies. */
export function mcpDefaultForInput(op, inputName, defaults = MCP_DEFAULTS) {
  const spec = mcpDefaultSpecForInput(op, inputName, defaults);
  return spec ? spec.value : undefined;
}

/** Return the Set of input names refused by `policy.disallowedInputs` for `op` (or null when none). */
export function disallowedInputsFor(op, policy = {}) {
  if (!op || !policy || !policy.disallowedInputs) return null;
  const list = policy.disallowedInputs[`${op.group} ${op.name}`];
  if (!list || list.length === 0) return null;
  return list instanceof Set ? list : new Set(list);
}

/** Return any disallowed input names present in `args` (with a value other than `undefined`). */
export function findDisallowedInputs(args, op, policy = {}) {
  const disallowed = disallowedInputsFor(op, policy);
  if (!disallowed || !args || typeof args !== 'object' || Array.isArray(args)) return [];
  const found = [];
  for (const name of disallowed) {
    if (Object.prototype.hasOwnProperty.call(args, name) && args[name] !== undefined) {
      found.push(name);
    }
  }
  return found.sort();
}

const DEFAULT_UNDECLARED_INPUT_TYPES = Object.freeze(new Set(['string']));

function jsonTypeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number') return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value;
}

/** Collect declared JSON Schema types from a single input schema (including `oneOf`/`anyOf`/`enum`/`const`). */
function extractDeclaredJsonTypes(schema) {
  const types = new Set();
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return types;
  if (typeof schema.type === 'string' && schema.type) {
    types.add(schema.type);
  } else if (Array.isArray(schema.type)) {
    for (const t of schema.type) {
      if (typeof t === 'string' && t) types.add(t);
    }
  }
  for (const kw of ['oneOf', 'anyOf']) {
    if (Array.isArray(schema[kw])) {
      for (const branch of schema[kw]) {
        for (const t of extractDeclaredJsonTypes(branch)) types.add(t);
      }
    }
  }
  if (types.size === 0 && Array.isArray(schema.enum) && schema.enum.length > 0) {
    for (const v of schema.enum) types.add(jsonTypeOf(v));
  }
  if (types.size === 0 && Object.prototype.hasOwnProperty.call(schema, 'const')) {
    types.add(jsonTypeOf(schema.const));
  }
  return types;
}

function matchesDeclaredJsonTypes(value, allowed) {
  if (value === null) return allowed.has('null');
  if (Array.isArray(value)) return allowed.has('array');
  if (typeof value === 'string') return allowed.has('string');
  if (typeof value === 'boolean') return allowed.has('boolean');
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return false;
    return allowed.has('number') || (Number.isInteger(value) && allowed.has('integer'));
  }
  if (typeof value === 'object') return allowed.has('object');
  return false;
}

function formatAllowedTypesPlain(allowed) {
  const labels = {
    string: 'plain text',
    boolean: 'a boolean',
    integer: 'a whole number',
    number: 'a number',
    object: 'an object',
    array: 'a list',
    null: 'null',
  };
  const parts = [...allowed].sort().map((t) => labels[t] || t);
  if (parts.length === 0) return 'plain text';
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} or ${parts[parts.length - 1]}`;
}

/**
 * Validate provided arguments against each input's declared JSON type from the instance's operations list.
 * Any input whose schema declares no type defaults to plain text (`string`).
 * Returns a sorted array of `{ name, expected, actual }` mismatches (empty when all provided inputs match).
 */
export function findInvalidInputTypes(args, op) {
  if (args === undefined || args === null) return [];
  if (typeof args !== 'object' || Array.isArray(args)) {
    return [{ name: 'arguments', expected: 'an object', actual: jsonTypeOf(args) }];
  }
  const declaredInputs = (op && op.inputs && typeof op.inputs === 'object') ? op.inputs : {};
  const bad = [];
  for (const [inputName, def] of Object.entries(declaredInputs)) {
    if (!Object.prototype.hasOwnProperty.call(args, inputName) || args[inputName] === undefined) continue;
    const extracted = extractDeclaredJsonTypes(def && def.schema);
    const allowed = extracted.size > 0 ? extracted : DEFAULT_UNDECLARED_INPUT_TYPES;
    if (!matchesDeclaredJsonTypes(args[inputName], allowed)) {
      bad.push({
        name: inputName,
        expected: formatAllowedTypesPlain(allowed),
        actual: jsonTypeOf(args[inputName]),
      });
    }
  }
  bad.sort((a, b) => a.name.localeCompare(b.name));
  return bad;
}

/** Single JSON Schema object describing the declaration's inputs (ADR 0001 Decision 7, Amendment; ADR 0007). */
export function toInputSchema(op, defaults = MCP_DEFAULTS, disallowed = null) {
  const properties = {};
  const required = [];
  for (const [inputName, def] of Object.entries(op.inputs || {})) {
    if (disallowed && disallowed.has(inputName)) continue;
    const schema = def && def.schema && typeof def.schema === 'object' ? { ...def.schema } : {};
    if (def && typeof def.description === 'string' && def.description && !schema.description) {
      schema.description = def.description;
    }
    const spec = mcpDefaultSpecForInput(op, inputName, defaults);
    if (spec) {
      schema.default = spec.value;
      schema.description = schema.description ? `${schema.description} (${spec.note})` : spec.note;
    }
    properties[inputName] = schema;
    if (def && def.required === true) required.push(inputName);
  }
  const out = { type: 'object', properties };
  if (required.length > 0) out.required = required;
  return out;
}

/** MCP tool annotations derived solely from the list entry (ADR 0001 Decision 7). */
export function toAnnotations(op) {
  if (op.kind === 'read') {
    return {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    };
  }
  return {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: Array.isArray(op.repeatKey) && op.repeatKey.length > 0,
    openWorldHint: op.group === 'import' || op.group === 'export',
  };
}

/**
 * Pure mapping from the instance's operations array and policy to `{ tools, byName, missingWrites }`.
 * Throws if two distinct offered operations collide on the same normalized tool name.
 */
export function mapOperationsToTools(operations, policy = {}) {
  const tools = [];
  const byName = new Map();
  const list = Array.isArray(operations) ? operations : [];
  const defaults = policy && policy.defaults !== undefined ? policy.defaults : MCP_DEFAULTS;
  const listedKeys = new Set();
  for (const op of list) {
    if (op && typeof op === 'object') listedKeys.add(`${op.group} ${op.name}`);
    if (!isOperationOffered(op, policy)) continue;
    const name = toolNameFor(op.group, op.name);
    if (byName.has(name)) {
      const prev = byName.get(name);
      throw new Error(`Tool name collision: '${prev.group} ${prev.name}' and '${op.group} ${op.name}' both map to '${name}'.`);
    }
    byName.set(name, op);
    tools.push({
      name,
      description: toToolDescription(op),
      inputSchema: toInputSchema(op, defaults, disallowedInputsFor(op, policy)),
      annotations: toAnnotations(op),
    });
  }
  tools.sort((a, b) => a.name.localeCompare(b.name));
  const missingWrites = [];
  if (policy && policy.allowedWrites instanceof Set) {
    for (const full of policy.allowedWrites) {
      if (!listedKeys.has(full)) missingWrites.push(full);
    }
    missingWrites.sort();
  }
  return { tools, byName, missingWrites };
}

/**
 * Convert MCP tool-call arguments to a null-prototype operation input map, refusing any undeclared
 * input name when `op` is given, dropping undefined entries, and filling generic MCP defaults
 * (from `mcpDefaultForInput`) for omitted inputs.
 */
export function toOperationInputs(args, op = null, defaults = MCP_DEFAULTS) {
  const out = Object.create(null);
  const declared = op && op.inputs && typeof op.inputs === 'object' ? op.inputs : null;
  if (args && typeof args === 'object' && !Array.isArray(args)) {
    const unknown = [];
    for (const k of Object.keys(args)) {
      const v = args[k];
      if (v === undefined) continue;
      if (declared && !Object.prototype.hasOwnProperty.call(declared, k)) {
        unknown.push(k);
        continue;
      }
      out[k] = v;
    }
    if (unknown.length > 0) {
      unknown.sort();
      const opLabel = op && op.group && op.name ? `${op.group} ${op.name}` : 'operation';
      const err = new Error(`Input '${unknown[0]}' is not declared on '${opLabel}'.`);
      err.code = 'unknown-input';
      err.input = unknown[0];
      err.inputs = unknown;
      throw err;
    }
  }
  if (declared) {
    for (const inputName of Object.keys(declared)) {
      if (out[inputName] === undefined) {
        const mcpDefault = mcpDefaultForInput(op, inputName, defaults);
        if (mcpDefault !== undefined) out[inputName] = mcpDefault;
      }
    }
  }
  return out;
}

/** Format an MCP tool error with an explicit code (ADR 0001 Decision 8). */
export function formatToolError(code, error) {
  return {
    isError: true,
    content: [{ type: 'text', text: JSON.stringify({ success: false, code, error }) }],
  };
}

/**
 * Whether an HTTP response matches one of the operation's declared refusals by both HTTP status and code.
 * HTTP 500 `failed` and `outcome-unknown` answers always count as undeclared, whatever the body or declaration says.
 */
export function isDeclaredRefusal(op, status, json) {
  const code = json && typeof json === 'object' && typeof json.code === 'string' && json.code ? json.code : null;
  if (!code || !Array.isArray(op && op.refusals)) return false;
  if (status === 500 && (code === 'failed' || code === 'outcome-unknown')) return false;
  return op.refusals.some((r) => r && r.status === status && r.code === code);
}

const CODELESS_READ_ACCESS_REFUSALS = Object.freeze({
  401: {
    code: 'sign-in-required',
    messageFor: (opLabel) => `Read '${opLabel}' was refused because sign-in is required.`,
  },
  403: {
    code: 'not-allowed',
    messageFor: (opLabel) => `Read '${opLabel}' was refused because this account is not allowed to run it.`,
  },
});

/**
 * When a read receives HTTP 401 or 403 without a `code` and the operation declares
 * `sign-in-required` (401) or `not-allowed` (403), return `{ code, error }` with a fixed
 * plain sentence carrying zero upstream body text; otherwise return null.
 */
export function codelessReadAccessRefusal(op, status, json) {
  if (!op || op.kind !== 'read' || !Array.isArray(op.refusals)) return null;
  const spec = CODELESS_READ_ACCESS_REFUSALS[status];
  if (!spec) return null;
  const hasCode = json !== null && typeof json === 'object' && !Array.isArray(json)
    && Object.prototype.hasOwnProperty.call(json, 'code')
    && json.code !== undefined && json.code !== null && json.code !== '';
  if (hasCode) return null;
  if (!op.refusals.some((r) => r && r.status === status && r.code === spec.code)) return null;
  const opLabel = op.group && op.name ? `${op.group} ${op.name}` : 'operation';
  return { code: spec.code, error: spec.messageFor(opLabel) };
}

/**
 * Format the instance's HTTP `{ status, json }` response as an MCP tool result (ADR 0001 Decision 8, ADR 0007).
 * Successful answers and declared refusals (matching both HTTP status and code, excluding 500 `failed`)
 * come back as compact JSON text. A read answered 401 or 403 without a `code` (when the operation declares
 * `sign-in-required` or `not-allowed`) returns that code with a fixed plain sentence and zero body text;
 * any other undeclared error returns `failed` with one plain sentence. In both cases details go to `onError`.
 */
export function formatOperationResult(op, response, { onError } = {}) {
  const { status, json } = response;
  if (status >= 200 && status < 300 && json && typeof json === 'object' && !Array.isArray(json) && json.success !== false) {
    return {
      content: [{ type: 'text', text: JSON.stringify(json) }],
    };
  }
  if (isDeclaredRefusal(op, status, json)) {
    return {
      isError: true,
      content: [{ type: 'text', text: JSON.stringify(json) }],
    };
  }
  const opLabel = op && op.group && op.name ? `${op.group} ${op.name}` : 'operation';
  const kindLabel = op && op.kind === 'read' ? 'read' : 'operation';
  let detail = '';
  try {
    detail = typeof json === 'string' ? json.slice(0, 300) : JSON.stringify(json).slice(0, 300);
  } catch {
    detail = String(json).slice(0, 300);
  }
  const codeless = codelessReadAccessRefusal(op, status, json);
  if (typeof onError === 'function') {
    const tag = codeless ? `HTTP ${status} without code (${codeless.code})` : `undeclared HTTP ${status}`;
    onError(new Error(`${kindLabel} '${opLabel}' received ${tag}: ${detail}`));
  }
  if (codeless) {
    return formatToolError(codeless.code, codeless.error);
  }
  const plainLead = op && op.kind === 'read' ? `Read '${opLabel}'` : `Operation '${opLabel}'`;
  return formatToolError(
    'failed',
    `${plainLead} failed because the brain returned an unexpected answer.`,
  );
}
