/**
 * Named write phases for the Tapestry MCP server (Story 2, ADR mcp-server/0002; ADR mcp-server/0007;
 * ADR mcp-server/0008).
 * Operations are named here solely to filter the instance's operations list (ADR 0001 Decision 1);
 * every entry is held against the real catalog by test/mcp-server.test.js (W5) and test/mcp-server-http.test.js.
 *
 * Pure module: imports nothing.
 */

const PHASE_1 = Object.freeze([
  'graph create-element',
  'graph add-relationship',
  'graph create-concept',
  'graph create-set',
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

const HTTP_PHASE_2 = Object.freeze([
  ...HTTP_PHASE_1,
  'graph update-node',
  'graph add-to-concept',
  'graph add-property',
  'graph update-property',
]);

/**
 * HTTP write phases (ADRs mcp-server/0007 and 0008). Kept separate from stdio's `WRITE_PHASES`: stdio now offers
 * `graph create-concept` and `graph create-set`, while HTTP omits `graph create-set` until the firmware guard
 * (`firmware-guard.js`) has a rule for it.
 */
export const HTTP_WRITE_PHASES = Object.freeze({
  off: Object.freeze([]),
  'phase-1': HTTP_PHASE_1,
  'phase-2': HTTP_PHASE_2,
});

/** Per-operation inputs refused over HTTP in phase-1 (limits that can be opened later; ADR mcp-server/0007). */
export const HTTP_DISALLOWED_INPUTS = Object.freeze({
  'graph create-element': Object.freeze(['tolerate', 'ruling']),
  'graph add-relationship': Object.freeze(['ruling']),
  'graph create-concept': Object.freeze(['ruling']),
});

/** Per-operation inputs refused over HTTP in phase-2 (ADR mcp-server/0008). */
export const HTTP_PHASE_2_DISALLOWED_INPUTS = Object.freeze({
  ...HTTP_DISALLOWED_INPUTS,
  'graph update-node': Object.freeze(['acceptBreaking', 'tolerate', 'ruling']),
  'graph add-to-concept': Object.freeze(['tolerate', 'ruling']),
  'graph add-property': Object.freeze(['ruling']),
  'graph update-property': Object.freeze(['ruling']),
});

export const VALID_WRITE_PHASES = Object.freeze(Object.keys(WRITE_PHASES));

/** Return the allowed HTTP write operation set for a grant's approved write phase (`'off'`, `'phase-1'`, or `'phase-2'`). */
export function httpAllowedWritesForPhase(phase) {
  if (phase === 'phase-2') return new Set(HTTP_WRITE_PHASES['phase-2']);
  if (phase === 'phase-1') return new Set(HTTP_WRITE_PHASES['phase-1']);
  return new Set();
}

/** Return the disallowed-input map for a grant's effective HTTP write phase. */
export function httpDisallowedInputsForPhase(phase) {
  if (phase === 'phase-2') return HTTP_PHASE_2_DISALLOWED_INPUTS;
  if (phase === 'phase-1') return HTTP_DISALLOWED_INPUTS;
  return Object.freeze({});
}

/** Parse `TAPESTRY_MCP_HTTP_PHASE_2` (`off` default/unset, or `on`). Any other value throws a plain error. */
export function resolveHttpPhase2Flag(raw) {
  if (raw === undefined || raw === null || raw === 'off') return false;
  if (raw === 'on') return true;
  throw new Error(`Invalid TAPESTRY_MCP_HTTP_PHASE_2=${JSON.stringify(String(raw))}. Valid values: off, on.`);
}

/**
 * Resolve `TAPESTRY_MCP_WRITES` to `{ phase, allowedWrites, disallowedInputs }`.
 * Unset defaults to `off`. Any other value that isn't one of the phases' own names (an empty value, or a name every
 * object carries, such as `toString`) throws a plain error naming the valid values.
 * Over HTTP, `phase-2` requires its own off-by-default switch `TAPESTRY_MCP_HTTP_PHASE_2=on` (ADR mcp-server/0008).
 */
export function resolveWritePhase(raw, { transport = 'stdio', allowHttpPhase2 = false } = {}) {
  const value = raw === undefined || raw === null ? 'off' : String(raw);
  if (!Object.prototype.hasOwnProperty.call(WRITE_PHASES, value)) {
    throw new Error(
      `Invalid TAPESTRY_MCP_WRITES value ${JSON.stringify(raw)}. Valid values: ${VALID_WRITE_PHASES.join(', ')}.`,
    );
  }
  if (transport === 'http') {
    if (allowHttpPhase2 && value !== 'phase-2') {
      throw new Error(
        `TAPESTRY_MCP_HTTP_PHASE_2=on requires TAPESTRY_MCP_WRITES=phase-2 (got TAPESTRY_MCP_WRITES=${value}).`,
      );
    }
    if (value === 'phase-2' && !allowHttpPhase2) {
      throw new Error(
        'TAPESTRY_MCP_WRITES=phase-2 is refused over HTTP: phase 2 writes over HTTP remain an open decision for the '
        + 'owner (ADR mcp-server/0003, "Decisions for the owner"; ADR mcp-server/0008). Unset TAPESTRY_MCP_WRITES, '
        + 'set it to off or phase-1, or opt in explicitly with TAPESTRY_MCP_HTTP_PHASE_2=on.',
      );
    }
    return {
      phase: value,
      allowedWrites: httpAllowedWritesForPhase(value),
      disallowedInputs: httpDisallowedInputsForPhase(value),
    };
  }
  return {
    phase: value,
    allowedWrites: new Set(WRITE_PHASES[value]),
    disallowedInputs: Object.freeze({}),
  };
}
