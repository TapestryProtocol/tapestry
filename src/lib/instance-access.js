'use strict';
/**
 * Where the server listens and whether loopback is trusted: the two settings of story graph-operations-first-slice
 * #70 (ADR graph-operations-first-slice/0070 Decision 1).
 *
 *   CONTROL_PANEL_HOST    the address both servers listen on. Unset or empty: listen(port, callback), every interface,
 *                         as the container needs. Passed to node as given, never checked here.
 *   TAPESTRY_LOCAL_TRUST  `off`, exactly, turns the loopback rule of src/middleware/auth.js off. Unset, empty, `on` or
 *                         anything else leaves it on; bin/control-panel.js refuses to start on anything but unset,
 *                         empty, `on` or `off`.
 *
 * It requires nothing and reads process.env on each call, so a test can change a setting between two calls and the
 * middleware answers each request by the value it finds then.
 */

const HOST = 'CONTROL_PANEL_HOST';
const TRUST = 'TAPESTRY_LOCAL_TRUST';

/** CONTROL_PANEL_HOST as given, or null when it is unset or empty. */
function listenHost() {
  const v = process.env[HOST];
  return v === undefined || v === '' ? null : v;
}

/** The arguments before the callback of a listen call: [port], or [port, host] when a host is named. */
function listenArgs(port) {
  const host = listenHost();
  return host === null ? [port] : [port, host];
}

/** Whether the loopback rule runs: false only when TAPESTRY_LOCAL_TRUST is exactly `off`. */
function localTrustOn() {
  return process.env[TRUST] !== 'off';
}

/** [] when TAPESTRY_LOCAL_TRUST is unset, empty, `on` or `off`; else one line, naming the setting and never its value. */
function problems() {
  const v = process.env[TRUST];
  if (v === undefined || v === '' || v === 'on' || v === 'off') return [];
  return [`${TRUST} must be "on" or "off" (unset means on). The server did not start.`];
}

/** The two lines the server logs once it listens: the address, and whether local trust is on. */
function bootLines() {
  const host = listenHost();
  return [
    host === null ? `Listening on every interface (${HOST} is not set).` : `Listening on ${host} (${HOST}).`,
    localTrustOn()
      ? 'Local trust is on: a loopback request with no X-Forwarded-For or X-Real-IP is a local caller.'
      : `Local trust is off (${TRUST}=off): every request is judged by its sign-in.`,
  ];
}

module.exports = { listenHost, listenArgs, localTrustOn, problems, bootLines };
