/**
 * Named write phases for the Tapestry MCP server (Story 2, ADR mcp-server/0002; ADR mcp-server/0007).
 * Operations are named here solely to filter the instance's operations list (ADR 0001 Decision 1);
 * every entry is held against the real catalog by test/mcp-server.test.js (W5) and test/mcp-server-http.test.js.
 *
 * Pure module: imports nothing.
 */

const PHASE_1 = Object.freeze([
  'graph create-element',
  'graph add-relationship',
]);

const PHASE_2 = Object.freeze([
  ...PHASE_1,
  'graph update-node',
  'graph add-to-concept',
  'graph add-property',
  'graph update-property',
]);

export const WRITE_PHASES = Object.freeze({
  off: Object.freeze([]),
  'phase-1': PHASE_1,
  'phase-2': PHASE_2,
});

const HTTP_PHASE_1 = Object.freeze([
  'graph create-element',
  'graph add-relationship',
  'graph create-concept',
]);

/**
 * HTTP write phases (ADR mcp-server/0007). Kept separate from stdio's `WRITE_PHASES` until maintainers decide whether
 * stdio phase-1 should follow by adding `graph create-concept`.
 */
export const HTTP_WRITE_PHASES = Object.freeze({
  off: Object.freeze([]),
  'phase-1': HTTP_PHASE_1,
});

/** Per-operation inputs refused over HTTP in phase-1 (limit that can be opened later; ADR mcp-server/0007). */
export const HTTP_DISALLOWED_INPUTS = Object.freeze({
  'graph create-element': Object.freeze(['tolerate']),
});

export const VALID_WRITE_PHASES = Object.freeze(Object.keys(WRITE_PHASES));

/** Return the allowed HTTP write operation set for a grant's approved write phase (`'off'` or `'phase-1'`). */
export function httpAllowedWritesForPhase(phase) {
  if (phase === 'phase-1') return new Set(HTTP_WRITE_PHASES['phase-1']);
  return new Set();
}

/**
 * Resolve `TAPESTRY_MCP_WRITES` to `{ phase, allowedWrites, disallowedInputs }`.
 * Unset defaults to `off`. Any other value that isn't one of the phases' own names (an empty value, or a name every
 * object carries, such as `toString`) throws a plain error naming the valid values.
 * Over HTTP, `phase-2` is refused at startup until its gate is enabled (ADR mcp-server/0003, ADR mcp-server/0007).
 */
export function resolveWritePhase(raw, { transport = 'stdio' } = {}) {
  const value = raw === undefined || raw === null ? 'off' : String(raw);
  if (!Object.prototype.hasOwnProperty.call(WRITE_PHASES, value)) {
    throw new Error(
      `Invalid TAPESTRY_MCP_WRITES value ${JSON.stringify(raw)}. Valid values: ${VALID_WRITE_PHASES.join(', ')}.`,
    );
  }
  if (transport === 'http') {
    if (value === 'phase-2') {
      throw new Error(
        'TAPESTRY_MCP_WRITES=phase-2 is refused over HTTP: phase 2 writes over HTTP remain an open decision for the '
        + 'owner (ADR mcp-server/0003, "Decisions for the owner"; ADR mcp-server/0007). Unset TAPESTRY_MCP_WRITES or set it to off or phase-1.',
      );
    }
    return {
      phase: value,
      allowedWrites: new Set(HTTP_WRITE_PHASES[value]),
      disallowedInputs: value === 'phase-1' ? HTTP_DISALLOWED_INPUTS : Object.freeze({}),
    };
  }
  return {
    phase: value,
    allowedWrites: new Set(WRITE_PHASES[value]),
    disallowedInputs: Object.freeze({}),
  };
}
