'use strict';
/**
 * POST /api/firmware/install, as both registrations pass it (src/api/normalize/index.js and src/api/firmware/index.js):
 * story graph-operations-first-slice #73, the answer to ADR graph-operations-first-slice/0070's open question.
 *
 * The install writes through requests the server hands to itself from loopback with no session (createInternalBridge
 * in src/firmware/install.js). With TAPESTRY_LOCAL_TRUST=off the central check refuses each of them, and the install
 * would answer success with nothing written. So while local trust is off the route refuses with a 409 before the
 * install starts. It runs in the handler's place, after the central check, so only the owner and an admin, who pass
 * that check, ever see it. With local trust on it hands the request and response to the install as they came.
 *
 * The setting is read on each request, through src/lib/instance-access.js, as the central check reads it.
 */

const { localTrustOn } = require('../../lib/instance-access');
const { handleFirmwareInstall } = require('../../firmware/install');

const LOCAL_TRUST_OFF = 'Firmware was not installed. This route installs through calls the server makes to itself, which '
  + 'it accepts only while local trust is on, and local trust is off here (TAPESTRY_LOCAL_TRUST=off). Put firmware in '
  + 'with lifecycle seed-firmware instead. Nothing changed.';

function firmwareInstallRoute(req, res) {
  if (!localTrustOn()) {
    return res.status(409).json({ success: false, code: 'local-trust-off', error: LOCAL_TRUST_OFF });
  }
  return handleFirmwareInstall(req, res);
}

module.exports = { firmwareInstallRoute };
