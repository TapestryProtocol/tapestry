/**
 * Named write phases for the Tapestry MCP server (Story 2, ADR mcp-server/0002).
 * Operations are named here solely to filter the instance's operations list (ADR 0001 Decision 1);
 * every entry is held against the real catalog by test/mcp-server.test.js (W5).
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

export const VALID_WRITE_PHASES = Object.freeze(Object.keys(WRITE_PHASES));

/**
 * Resolve `TAPESTRY_MCP_WRITES` to `{ phase, allowedWrites }`.
 * Unset defaults to `off`. Any other value that isn't one of the phases' own names (an empty value, or a name every
 * object carries, such as `toString`) throws a plain error naming the valid values.
 */
export function resolveWritePhase(raw) {
  const value = raw === undefined || raw === null ? 'off' : String(raw);
  if (!Object.prototype.hasOwnProperty.call(WRITE_PHASES, value)) {
    throw new Error(
      `Invalid TAPESTRY_MCP_WRITES value ${JSON.stringify(raw)}. Valid values: ${VALID_WRITE_PHASES.join(', ')}.`,
    );
  }
  return {
    phase: value,
    allowedWrites: new Set(WRITE_PHASES[value]),
  };
}
