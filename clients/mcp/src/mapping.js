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
 * inputs at run time (no per-tool special cases):
 * - any read declaring `view` with `'lean'` in its enum defaults to `'lean'` (caller may pass `'full'`);
 * - any paged read (`cursor` or `offset`) declaring integer `limit` with default > pageLimit defaults to pageLimit.
 */
export const MCP_DEFAULTS = Object.freeze({
  view: 'lean',
  pageLimit: 10,
});

/** Return the MCP-side default override for `inputName` on `op`, or `undefined` if none applies. */
export function mcpDefaultForInput(op, inputName) {
  if (!op || typeof op !== 'object' || op.kind !== 'read') return undefined;
  const inputs = op.inputs || {};
  const def = inputs[inputName];
  const schema = def && def.schema && typeof def.schema === 'object' ? def.schema : null;
  if (!schema) return undefined;

  if (inputName === 'view' && Array.isArray(schema.enum) && schema.enum.includes(MCP_DEFAULTS.view)) {
    return MCP_DEFAULTS.view;
  }
  if (
    inputName === 'limit'
    && (Object.prototype.hasOwnProperty.call(inputs, 'cursor') || Object.prototype.hasOwnProperty.call(inputs, 'offset'))
    && schema.type === 'integer'
    && typeof schema.default === 'number'
    && schema.default > MCP_DEFAULTS.pageLimit
    && (schema.minimum === undefined || MCP_DEFAULTS.pageLimit >= schema.minimum)
    && (schema.maximum === undefined || MCP_DEFAULTS.pageLimit <= schema.maximum)
  ) {
    return MCP_DEFAULTS.pageLimit;
  }
  return undefined;
}

/** Single JSON Schema object describing the declaration's inputs (ADR 0001 Decision 7). */
export function toInputSchema(op) {
  const properties = {};
  const required = [];
  for (const [inputName, def] of Object.entries(op.inputs || {})) {
    const schema = def && def.schema && typeof def.schema === 'object' ? { ...def.schema } : {};
    if (def && typeof def.description === 'string' && def.description && !schema.description) {
      schema.description = def.description;
    }
    const mcpDefault = mcpDefaultForInput(op, inputName);
    if (mcpDefault !== undefined) {
      schema.default = mcpDefault;
      const note = inputName === 'view' && Array.isArray(schema.enum) && schema.enum.includes('full')
        ? `MCP defaults to '${mcpDefault}'; pass 'full' for the full view.`
        : `MCP defaults to ${mcpDefault}.`;
      schema.description = schema.description ? `${schema.description} (${note})` : note;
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
      inputSchema: toInputSchema(op),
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
 * Convert MCP tool-call arguments to an operation input map, dropping undefined entries and
 * filling generic MCP defaults (from `mcpDefaultForInput`) for omitted inputs when `op` is given.
 */
export function toOperationInputs(args, op = null) {
  const out = {};
  if (args && typeof args === 'object' && !Array.isArray(args)) {
    for (const [k, v] of Object.entries(args)) {
      if (v !== undefined) out[k] = v;
    }
  }
  if (op && op.inputs && typeof op.inputs === 'object') {
    for (const inputName of Object.keys(op.inputs)) {
      if (out[inputName] === undefined) {
        const mcpDefault = mcpDefaultForInput(op, inputName);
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
 * Format the instance's HTTP `{ status, json }` response as an MCP tool result (ADR 0001 Decision 8).
 * Successful answers come back unchanged as compact JSON text; refusals and failures come back as `isError: true`
 * naming the refusal's code.
 */
export function formatOperationResult(op, response) {
  const { status, json } = response;
  if (status >= 200 && status < 300 && !(json && json.success === false)) {
    return {
      content: [{ type: 'text', text: JSON.stringify(json) }],
    };
  }
  if (json && typeof json === 'object' && typeof json.code === 'string' && json.code) {
    return {
      isError: true,
      content: [{ type: 'text', text: JSON.stringify(json) }],
    };
  }
  let fallbackCode = 'refused';
  if (status === 401) fallbackCode = 'sign-in-required';
  else if (status === 403) fallbackCode = 'not-allowed';
  else if (status >= 500) fallbackCode = 'failed';
  const payload = json && typeof json === 'object'
    ? { ...json, code: fallbackCode, status }
    : { success: false, code: fallbackCode, status, error: String(json) };
  return {
    isError: true,
    content: [{ type: 'text', text: JSON.stringify(payload) }],
  };
}
