'use strict';
/**
 * Where the server listens, whether loopback is trusted, whether a caller is genuinely local, whether a request comes
 * from the instance's own origin, and whether the session cookie is kept to HTTPS: the two settings of story
 * graph-operations-first-slice #70 (ADR graph-operations-first-slice/0070 Decision 1), the loopback rule that the central
 * check asks (Decision 3), the origin rule (ADR security-auth-exposure/0011 Decision 2), and the cookie's setting (ADR
 * security-auth-exposure/0014).
 *
 *   CONTROL_PANEL_HOST    the address both servers listen on. Unset or empty: listen(port, callback), every interface,
 *                         as the container needs. Passed to node as given, never checked here.
 *   TAPESTRY_LOCAL_TRUST  `off`, exactly, turns the loopback rule of isDirectLocal() off. Unset, empty, `on` or
 *                         anything else leaves it on; bin/control-panel.js refuses to start on anything but unset,
 *                         empty, `on` or `off`.
 *   TAPESTRY_SECURE_COOKIE  `on`, exactly, keeps the session cookie to HTTPS. Unset, empty or `off` leave it as it is;
 *                         bin/control-panel.js refuses to start on anything else.
 *
 * problems() and bootLines() also carry the lines of the passkey setting (ADR security-auth-exposure/0016), which
 * src/lib/passkeys/setting.js reads.
 *
 * It requires nothing else and reads process.env on each call, so a test can change a setting between two calls and the
 * middleware answers each request by the value it finds then.
 */

const passkeys = require('./passkeys/setting');

const HOST = 'CONTROL_PANEL_HOST';
const TRUST = 'TAPESTRY_LOCAL_TRUST';
const SECURE_COOKIE = 'TAPESTRY_SECURE_COOKIE';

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

/** Whether the session cookie is kept to HTTPS: true only when TAPESTRY_SECURE_COOKIE is exactly `on`. */
function secureCookieOn() {
  return process.env[SECURE_COOKIE] === 'on';
}

/**
 * Whether the request arrived over HTTPS: on a TLS socket of this server's own, or at a proxy that says so in
 * X-Forwarded-Proto, whose first value is the first hop's. express-session asks the same question with its `proxy`
 * option on, before it sets a `Secure` cookie, and the two must agree: test/session-cookie.test.js holds them to it.
 */
function arrivedOverHttps(req) {
  if (req.socket && req.socket.encrypted) return true;
  return (req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase() === 'https';
}

/** The host name of `<host>[:port]`, lower-case, or '' when there is none to read. */
function hostnameOf(host) {
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return '';
  }
}

/** DOMAIN_NAME as a host name. Empty and `localhost` mean the domain is unknown, as in src/utils/siteTrust.js: ''. */
function configuredHostname() {
  const name = hostnameOf((process.env.DOMAIN_NAME || '').trim());
  return name === 'localhost' ? '' : name;
}

/** Whether a browser is opening a page in a tab of its own, as when a person follows a link. An API path is no page. */
function opensAPage(req) {
  const { headers } = req;
  return (req.method === 'GET' || req.method === 'HEAD')
    && headers['sec-fetch-mode'] === 'navigate'
    && headers['sec-fetch-dest'] === 'document'
    && !/^(?:https?:\/\/[^/?#]*)?\/api\//i.test(req.originalUrl || req.url);
}

/**
 * Whether the request comes from the instance's own origin, or from a caller that is not a browser (ADR
 * security-auth-exposure/0011 Decision 2). In this order:
 *
 *   Sec-Fetch-Site   what the browser itself says. `same-origin` and `none` (typed, or a bookmark) are the instance's
 *                    own; any other value is another origin, unless the request opens a page (opensAPage).
 *   Origin           for a browser that sends no Sec-Fetch-Site: its host name is that of Host, or of DOMAIN_NAME. The
 *                    web server in front passes Host on without its port, so ports are not compared. `null`, and text
 *                    that doesn't parse, are another origin.
 *   neither          a caller that is not a browser sends neither, and is judged by its session.
 *
 * It reads the request and the environment, and never throws; a request it can't read is from another origin.
 */
function isOwnOrigin(req) {
  try {
    const headers = req.headers || {};
    const site = headers['sec-fetch-site'];
    if (site !== undefined) return site === 'same-origin' || site === 'none' || opensAPage(req);
    const { origin } = headers;
    if (origin === undefined) return true;
    const { hostname } = new URL(origin);
    return hostname !== '' && [hostnameOf(headers.host), configuredHostname()].includes(hostname);
  } catch {
    return false;
  }
}

/**
 * Whether the request comes from a GENUINELY-DIRECT local caller: the trusted local operator, the in-process
 * firmware-install bridge and the loopback scheduled jobs. "Local" means the socket peer is loopback AND the request
 * carries no proxy-forwarding header: every nginx hop in front of the app sets X-Forwarded-For
 * ($proxy_add_x_forwarded_for), so a proxied/external request always has one — a spoofed `X-Forwarded-For: 127.0.0.1`
 * is still a *present* header and is therefore treated as remote. `trust proxy` stays OFF so req.ip is the real socket
 * peer. The signal is externally unspoofable (a direct hit to the app port has a non-loopback peer), so this never
 * trusts remote traffic. (ADR security-auth-exposure/0001, broadened to all /api paths by ADR 0002.) The rule can be
 * turned off, for a run from a checkout where every process on the machine reaches loopback (ADR
 * graph-operations-first-slice/0070 Decision 3); off, no caller is local. A browser on the same machine is a loopback
 * peer too, so a request from another origin is never local (ADR security-auth-exposure/0011 Decision 3).
 *
 * It reads the request and nothing else: no session, no response. It never throws; a request it can't read is not local.
 */
function isDirectLocal(req) {
  try {
    if (!isOwnOrigin(req)) return false;
    const remoteAddr = req.ip || req.connection?.remoteAddress || '';
    const isLoopbackPeer = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remoteAddr);
    const viaProxy = !!(req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip']));
    return isLoopbackPeer && !viaProxy && localTrustOn();
  } catch {
    return false;
  }
}

/**
 * One line for each on-or-off setting whose value is not unset, empty, `on` or `off`, naming the setting and never its
 * value; [] when there is none.
 */
function problems() {
  const onOrOff = [[TRUST, 'on'], [SECURE_COOKIE, 'off']]
    .filter(([name]) => ![undefined, '', 'on', 'off'].includes(process.env[name]))
    .map(([name, unset]) => `${name} must be "on" or "off" (unset means ${unset}). The server did not start.`);
  return [...onOrOff, ...passkeys.problems()];
}

/** The lines the server logs once it listens: the address, whether local trust is on, and whether the cookie's setting is.
 * With passkeys turned on, one more says where they work, or why they don't. */
function bootLines() {
  const host = listenHost();
  return [
    host === null ? `Listening on every interface (${HOST} is not set).` : `Listening on ${host} (${HOST}).`,
    localTrustOn()
      ? 'Local trust is on: a loopback request with no X-Forwarded-For or X-Real-IP is a local caller.'
      : `Local trust is off (${TRUST}=off): every request is judged by its sign-in.`,
    secureCookieOn()
      ? `The session cookie is kept to HTTPS (${SECURE_COOKIE}=on).`
      : `The session cookie's HTTPS setting is off (${SECURE_COOKIE} is not on).`,
    ...passkeys.bootLines(),
  ];
}

module.exports = {
  listenHost, listenArgs, localTrustOn, secureCookieOn, arrivedOverHttps, isOwnOrigin, isDirectLocal, problems, bootLines,
};
