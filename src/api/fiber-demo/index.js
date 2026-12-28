'use strict';
/**
 * GET /api/fiber-demo: whether the Explorer's Findings page shows its demo panel, "Try a bad write" (docs/fibercode-v2/DEMO.md).
 *
 * { on: true } only when FIBER_DEMO=on is in the environment, the app runs firmware v2, the check wire enforces, and the
 * caller is the owner or a direct-local one. Nothing sets FIBER_DEMO but docker-compose.fiber.yml. It grants nothing: each
 * button sends an ordinary request, which its own route judges as it judges any other.
 */

const { callerOf } = require('../../operations/http');
const CW = require('../../operations/checkwire');
const { isV2 } = require('../../lib/installedFirmware');

const enabled = () => process.env.FIBER_DEMO === 'on' && isV2() && CW.mode() === 'enforce';

function handleFiberDemo(req, res) {
  const caller = callerOf(req);
  const on = enabled() && Boolean(caller) && ['owner', 'local'].includes(caller.role);
  return res.json({ success: true, data: { on } });
}

module.exports = { handleFiberDemo };
