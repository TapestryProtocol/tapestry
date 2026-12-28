'use strict';
/**
 * A request from another origin has no standing: no session, no local trust, no credentials (story
 * security-auth-exposure #30, ADR security-auth-exposure/0011 Decisions 2 to 4).
 *
 * Stack-free. The real app (test/helpers/builtApp.js) in child processes, asked over HTTP, with a real sign-in by the
 * owner. One instance knows its domain name, one does not. Each refusal stands beside the same request from the
 * instance's own origin, which succeeds.
 */

const path = require('path');
const { startBuiltApp, makePerson, ECHO_API, ECHO_PAGE } = require('./helpers/builtApp');

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);

const tests = [];
function test(name, fn) { tests.push([name, fn]); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
const show = (v) => JSON.stringify(v);

const OWNER = makePerson();
const DOMAIN = 'brain.example';
// The host the app is asked by, unless a test says otherwise.
const HOST = 'one.brains.example';
const OWN = `https://${HOST}`;
const OTHER = 'https://elsewhere.example';
let named = null;
let unnamed = null;
const cookies = new Map();

/** Ask as the signed-in owner. */
const ask = (headers, { app = unnamed, method = 'GET', path: p = ECHO_API, ...more } = {}) =>
  app.ask({ method, path: p, cookie: cookies.get(app), headers: { Host: HOST, ...headers }, ...more });
const keeps = (r) => r.status === 200 && r.json && r.json.signedInAs === OWNER.pubkey && r.json.local === false;
const refused = (r) => r.status === 401 && /Sign in as the owner or an admin to do this\./.test(r.text);
const got = (r) => `${r.status} ${r.text.slice(0, 160)}`;

test('a signed-in owner\'s request from the brain\'s own origin keeps its session', async () => {
  for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
    for (const headers of [{ Origin: OWN }, { Origin: OWN, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' }]) {
      const r = await ask(headers, { method });
      assert(keeps(r) && r.json.method === method, `${method} ${show(headers)}: the owner's session; got ${got(r)}`);
    }
  }
  const typed = await ask({ 'Sec-Fetch-Site': 'none', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' });
  assert(keeps(typed), `an address the person typed keeps it too; got ${got(typed)}`);
});

test('a request with no Origin keeps its session', async () => {
  const r = await ask({});
  assert(keeps(r), `a caller that is not a browser is judged by its session; got ${got(r)}`);
});

test('a request from another origin is answered as signed out, for GET, POST, PUT and DELETE', async () => {
  for (const method of ['GET', 'POST', 'PUT', 'DELETE']) {
    const r = await ask({ Origin: OTHER }, { method });
    assert(refused(r), `${method}: 401; got ${got(r)}`);
  }
  // Routes of the app itself: one that says who is signed in, and one that only the owner may call.
  const status = await ask({ Origin: OTHER }, { path: '/api/auth/status' });
  assert(status.status === 200 && show(status.json) === show({ authenticated: false, pubkey: null }), `the sign-in status is signed out; got ${got(status)}`);
  const mine = await ask({ Origin: OWN }, { path: '/api/auth/status' });
  assert(mine.json.authenticated === true && mine.json.pubkey === OWNER.pubkey, `control: from the brain's own origin it is signed in; got ${got(mine)}`);
  const write = { method: 'PUT', path: '/api/publish-policy', body: {} };
  const theirs = await ask({ Origin: OTHER }, write);
  assert(theirs.status === 401, `an owner-only write is refused; got ${got(theirs)}`);
  const reached = await ask({ Origin: OWN }, write);
  assert(reached.status === 400 && /bad-request/.test(reached.text), `control: from the brain's own origin it reaches the route, which refuses the empty body; got ${got(reached)}`);
});

test('a sign-in from another origin gives no session', async () => {
  for (const [headers, want] of [[{ Host: HOST, Origin: OWN }, true], [{ Host: HOST, Origin: OTHER }, false]]) {
    const r = await unnamed.signIn(OWNER, { headers });
    assert(r.login.json.success === want, `from ${headers.Origin}: success ${want}; got ${got(r.login)}`);
  }
});

test('a sign-in check from another origin sets no cookie, and the owner stays signed in', async () => {
  const FORM = { 'Content-Type': 'application/x-www-form-urlencoded', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' };
  const { pubkey } = makePerson();
  const setsCookie = (r) => 'set-cookie' in r.headers;
  const cookie = cookies.get(unnamed);
  const stillIn = async (what) => {
    const s = (await ask({ Origin: OWN }, { path: '/api/auth/status' })).json;
    assert(s.authenticated === true && s.pubkey === OWNER.pubkey, `${what}: the owner's cookie still shows them signed in; got ${show(s)}`);
  };
  for (const p of ['/api/auth/verify', '/api/auth/verify-user']) {
    for (const [what, headers, body] of [
      ['a sibling\'s script', { Origin: 'https://two.brains.example', 'Sec-Fetch-Site': 'same-site', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' }, { pubkey }],
      ['another site\'s form', { ...FORM, Origin: OTHER, 'Sec-Fetch-Site': 'cross-site' }, `pubkey=${pubkey}`],
      ['a sibling\'s form', { ...FORM, Origin: 'https://two.brains.example', 'Sec-Fetch-Site': 'same-site' }, `pubkey=${pubkey}`],
      ['another origin, with no Sec-Fetch-Site', { Origin: OTHER }, { pubkey }],
    ]) {
      for (const sent of [cookie, undefined]) {
        const r = await ask(headers, { method: 'POST', path: p, body, cookie: sent });
        assert(r.status === 200 && r.json.authorized === true && !setsCookie(r), `${p}, ${what}: answered, with no cookie; got ${got(r)} ${show(r.headers['set-cookie'])}`);
      }
      await stillIn(`${p}, ${what}`);
    }
    const form = await ask({ ...FORM, Origin: OWN, 'Sec-Fetch-Site': 'same-origin' }, { method: 'POST', path: p, body: `pubkey=${pubkey}`, cookie: undefined });
    assert(setsCookie(form), `control: ${p} keeps the challenge for a form of the brain's own; got ${got(form)}`);
  }
  for (const p of ['/api/auth/login', '/api/auth/login-user', '/api/auth/logout']) {
    const r = await ask({ Origin: OTHER, 'Sec-Fetch-Site': 'cross-site' }, { method: 'POST', path: p, body: { event: {} } });
    assert(!setsCookie(r), `${p} sets no cookie for another origin; got ${show(r.headers['set-cookie'])}`);
    await stillIn(p);
  }
  for (const routes of [{ check: '/api/auth/verify', login: '/api/auth/login' }, {}]) {
    const mine = await unnamed.signIn(OWNER, { ...routes, headers: { Host: HOST, Origin: OWN, 'Sec-Fetch-Site': 'same-origin' } });
    assert(setsCookie(mine.check) && mine.login.json.success === true, `control: the brain's own page signs in; got ${got(mine.login)}`);
  }
});

test('a sibling name, a null origin and an origin that does not parse count as another origin', async () => {
  const others = ['https://two.brains.example', 'https://brains.example', `https://x.${HOST}`, `https://${HOST}.example`, 'null', '', 'nonsense', HOST, 'file:///', `${OWN}, ${OTHER}`];
  for (const origin of others) {
    const r = await ask({ Origin: origin });
    assert(refused(r), `Origin ${show(origin)}: 401; got ${got(r)}`);
  }
  const r = await ask({ Origin: OWN });
  assert(keeps(r), `control: Origin ${OWN} keeps the session; got ${got(r)}`);
});

test('a different port on the same hostname counts as the brain\'s own', async () => {
  for (const [origin, host] of [[`${OWN}:8443`, HOST], [`http://${HOST}`, `${HOST}:7001`], [`https://${HOST.toUpperCase()}`, HOST], [OWN, HOST.toUpperCase()], ['http://[::1]:5173', '[::1]:7001']]) {
    const r = await ask({ Origin: origin, Host: host });
    assert(keeps(r), `Origin ${origin}, Host ${host}: the session is kept; got ${got(r)}`);
  }
});

test('a browser\'s same-origin request keeps its session even when Host names another machine', async () => {
  for (const method of ['GET', 'POST']) {
    const r = await ask({ Host: 'inside.internal', Origin: OWN, 'Sec-Fetch-Site': 'same-origin' }, { method });
    assert(keeps(r), `${method}: the session is kept; got ${got(r)}`);
  }
  const r = await ask({ Host: 'inside.internal', Origin: OWN });
  assert(refused(r), `control: the browser's own word is what keeps it; got ${got(r)}`);
});

test('a browser\'s same-site or cross-site request is answered as signed out, whatever Origin and Host say', async () => {
  for (const site of ['same-site', 'cross-site', 'Same-Origin', 'something-new', '']) {
    for (const headers of [{}, { Origin: OWN }, { Origin: OTHER }]) {
      const r = await ask({ ...headers, 'Sec-Fetch-Site': site });
      assert(refused(r), `Sec-Fetch-Site ${show(site)}, ${show(headers)}: 401; got ${got(r)}`);
    }
  }
});

test('following a link from another site to a page keeps the session; to an API path, or into a frame, it does not', async () => {
  const LINK = { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' };
  const page = (headers, more) => ask({ ...LINK, ...headers }, { path: ECHO_PAGE, ...more });
  const signedOut = (r) => r.status === 200 && r.json.signedInAs === null;
  for (const site of ['cross-site', 'same-site']) {
    const r = await page({ 'Sec-Fetch-Site': site });
    assert(keeps(r), `a link to a page, ${site}: the session is kept; got ${got(r)}`);
  }
  // An API path starts with /api/. A page's path or query may hold the same text.
  for (const p of [`${ECHO_PAGE}/api/page`, `${ECHO_PAGE}?next=/api/x`]) {
    const r = await page({}, { path: p });
    assert(keeps(r), `a link to the page ${p}: the session is kept; got ${got(r)}`);
  }
  const head = await page({}, { method: 'HEAD' });
  assert(head.status === 200 && head.headers['x-signed-in-as'] === OWNER.pubkey, `a HEAD request for a page is judged as a GET is; got ${head.status} ${show(head.headers)}`);
  for (const [what, headers, more] of [
    ['a page in a frame', { 'Sec-Fetch-Dest': 'iframe' }], ['a page in an embed', { 'Sec-Fetch-Dest': 'embed' }], ['no destination', { 'Sec-Fetch-Dest': '' }],
    ['a page read by a script', { 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' }], ['a mode that is not navigate', { 'Sec-Fetch-Mode': 'no-cors' }],
    ['a form sent to a page', {}, { method: 'POST' }], ['a PUT to a page', {}, { method: 'PUT' }],
  ]) {
    const r = await page(headers, more);
    assert(signedOut(r), `${what}: signed out; got ${got(r)}`);
  }
  for (const p of [ECHO_API, ECHO_API.toUpperCase(), `${ECHO_API}?next=/a-page`, `http://${HOST}${ECHO_API}`]) {
    const r = await ask(LINK, { path: p });
    assert(refused(r), `a link to ${p}: 401; got ${got(r)}`);
    const own = await ask({}, { path: p });
    assert(keeps(own), `control: ${p} with no such header answers the owner; got ${got(own)}`);
  }
});

test('without Sec-Fetch-Site, an Origin that matches the configured domain name counts as the brain\'s own', async () => {
  const inside = { Host: 'inside.internal' };
  for (const origin of [`https://${DOMAIN}`, `https://${DOMAIN.toUpperCase()}:8443`]) {
    const r = await ask({ ...inside, Origin: origin }, { app: named });
    assert(keeps(r), `Origin ${origin}: the session is kept; got ${got(r)}`);
  }
  for (const origin of [OTHER, `https://two.${DOMAIN}`, 'null']) {
    const r = await ask({ ...inside, Origin: origin }, { app: named });
    assert(refused(r), `Origin ${origin}: 401; got ${got(r)}`);
  }
  // `localhost` as the domain name means it is not known, so it matches nothing.
  const r = await ask({ ...inside, Origin: 'http://localhost:5173' });
  assert(refused(r), `with no known domain name, Origin localhost is another origin for a brain asked by another name; got ${got(r)}`);
  const own = await ask({ Host: 'localhost:7001', Origin: 'http://localhost:5173' });
  assert(keeps(own), `control: a brain asked as localhost has it as its own; got ${got(own)}`);
});

test('with a configured domain name, an Origin that matches Host still counts as the brain\'s own', async () => {
  const r = await ask({ Origin: OWN }, { app: named });
  assert(keeps(r), `Host and Origin are both a second name: the session is kept; got ${got(r)}`);
  const other = await ask({ Origin: OTHER }, { app: named });
  assert(refused(other), `control: an Origin that is neither name is another origin; got ${got(other)}`);
});

test('X-Forwarded-Host is never read', async () => {
  for (const app of [named, unnamed]) {
    const theirs = await ask({ Origin: OTHER, 'X-Forwarded-Host': 'elsewhere.example' }, { app });
    assert(refused(theirs), `it makes no other origin the brain's own; got ${got(theirs)}`);
    const own = await ask({ Origin: OWN, 'X-Forwarded-Host': 'elsewhere.example' }, { app });
    assert(keeps(own), `and takes nothing from the brain's own; got ${got(own)}`);
  }
});

test('DOMAIN_NAME is a host name: a value with a scheme matches no page of the brain', () => {
  // src/utils/siteTrust.js takes it the same way: it writes https:// before the value.
  const { isOwnOrigin } = require(path.join(ROOT, 'src/lib/instance-access.js'));
  const before = process.env.DOMAIN_NAME;
  const own = (value, host) => {
    process.env.DOMAIN_NAME = value;
    return isOwnOrigin({ method: 'POST', url: '/', headers: { host, origin: `https://${DOMAIN}` } });
  };
  try {
    assert(own(`https://${DOMAIN}`, 'inside.internal') === false, 'with a scheme, the domain is not matched');
    assert(own(`https://${DOMAIN}`, DOMAIN) === true, 'and Host still is');
    assert(own(` ${DOMAIN} `, 'inside.internal') === true, 'control: the host name alone, spaces round it or not, is matched');
  } finally {
    if (before === undefined) delete process.env.DOMAIN_NAME; else process.env.DOMAIN_NAME = before;
  }
});

test('a request that carries Upgrade follows the same rule', async () => {
  const UPGRADE = { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'AAAAAAAAAAAAAAAAAAAAAA==' };
  for (const [headers, kept] of [
    [{ Origin: OWN }, true], [{}, true], [{ Origin: OTHER }, false], [{ 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'websocket' }, true],
    [{ Origin: OWN, 'Sec-Fetch-Site': 'same-site', 'Sec-Fetch-Mode': 'websocket' }, false],
  ]) {
    const r = await ask({ ...UPGRADE, ...headers });
    assert(kept ? keeps(r) : refused(r), `${show(headers)}: ${kept ? 'the session is kept' : '401'}; got ${got(r)}`);
  }
});

const ALLOW = 'access-control-allow-origin';
const CREDENTIALS = 'access-control-allow-credentials';

test('another origin never gets the credentials header, and can still read a public answer', async () => {
  for (const headers of [{ Origin: OTHER }, { Origin: 'null' }, { Origin: OTHER, 'Sec-Fetch-Site': 'cross-site' }, { Origin: 'https://two.brains.example', 'Sec-Fetch-Site': 'same-site' }]) {
    for (const p of ['/api/auth/status', '/robots.txt', ECHO_API]) {
      const r = await ask(headers, { path: p });
      assert(r.headers[ALLOW] === '*' && !(CREDENTIALS in r.headers), `${p}, ${show(headers)}: any origin may read, with no credentials; got ${show(r.headers)}`);
      assert(p === ECHO_API ? r.status === 401 : r.status === 200, `${p}: got ${got(r)}`);
    }
    const asked = await ask({ ...headers, 'Access-Control-Request-Method': 'PUT', 'Access-Control-Request-Headers': 'content-type' }, { method: 'OPTIONS' });
    assert(asked.status === 204 && asked.headers[ALLOW] === '*' && !(CREDENTIALS in asked.headers), `a preflight, ${show(headers)}: the same; got ${asked.status} ${show(asked.headers)}`);
    assert(asked.headers['access-control-allow-methods'] === 'GET,POST,PUT,DELETE,OPTIONS' && asked.headers['access-control-allow-headers'] === 'Content-Type,Authorization,X-Requested-With', `its methods and headers; got ${show(asked.headers)}`);
  }
  const own = await ask({ Origin: OWN });
  assert(own.headers[ALLOW] === OWN && own.headers[CREDENTIALS] === 'true' && /\bOrigin\b/.test(own.headers.vary), `the brain's own origin may send credentials; got ${show(own.headers)}`);
});

test('a loopback request from another origin is not a local caller', async () => {
  const direct = (headers) => unnamed.ask({ path: ECHO_API, direct: true, headers });
  for (const headers of [{}, { Host: 'localhost:7001', Origin: 'http://localhost:7001' }, { 'Sec-Fetch-Site': 'same-origin' }, { 'Sec-Fetch-Site': 'none' }]) {
    const r = await direct(headers);
    assert(r.status === 200 && r.json.local === true, `${show(headers)}: a local caller; got ${got(r)}`);
  }
  for (const headers of [{ Origin: OTHER }, { Origin: 'null' }, { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site', Host: 'localhost:7001', Origin: 'http://localhost:5173' }]) {
    const r = await direct(headers);
    assert(refused(r), `${show(headers)}: judged as a visitor; got ${got(r)}`);
  }
});

test('the session cookie is SameSite=Lax and HttpOnly', async () => {
  const r = await unnamed.signIn(OWNER);
  const parts = (r.login.headers['set-cookie'] || []).find((c) => c.startsWith('connect.sid=')).split('; ');
  assert(parts.includes('SameSite=Lax') && parts.includes('HttpOnly') && parts.includes('Path=/'), `got ${show(parts.slice(1))}`);
  const days = (Date.parse(parts.find((p) => p.startsWith('Expires=')).slice(8)) - Date.now()) / 86400000;
  assert(days > 29.9 && days < 30.1, `it lasts 30 days; got ${days}`);
});

test('the rule leaves the response alone, and never throws', async () => {
  const { ownOrigin } = require(path.join(ROOT, 'src/middleware/ownOrigin.js'));
  const { isOwnOrigin } = require(path.join(ROOT, 'src/lib/instance-access.js'));
  const untouchable = new Proxy({}, { get(_, k) { throw new Error(`res.${String(k)} was read`); }, set(_, k) { throw new Error(`res.${String(k)} was set`); } });
  // An in-process request as src/firmware/install.js makes it, and one from another origin.
  for (const [headers, left] of [[{ 'content-type': 'application/json', cookie: 'a=b' }, 'a=b'], [{ origin: OTHER, host: HOST, cookie: 'a=b' }, undefined]]) {
    const req = { method: 'POST', url: '/api/x', path: '/api/x', headers, ip: '127.0.0.1', session: {} };
    let passed = 0;
    ownOrigin(req, untouchable, (err) => { assert(err === undefined, 'next() is given nothing'); passed += 1; });
    assert(passed === 1 && req.headers.cookie === left, `${show(headers)}: passed on once, the cookie ${left ? 'kept' : 'dropped'}`);
  }
  assert(isOwnOrigin({ method: 'GET', url: '/' }) === true, 'a request with no headers at all sends neither header');
  assert(isOwnOrigin({ headers: { origin: 'file:///' } }) === false && isOwnOrigin({ headers: { origin: OWN } }) === false, 'with no Host, no Origin matches');
  assert(isOwnOrigin(null) === false && isOwnOrigin({ get headers() { throw new Error('unreadable'); } }) === false, 'a request it cannot read is another origin\'s');
});

async function run() {
  console.log(`${NL}=== own origin ===`);
  let pass = 0, fail = 0;
  const failures = [];
  try {
    const conf = [`export BRAINSTORM_OWNER_PUBKEY="${OWNER.pubkey}"`];
    // What any visitor is answered on a public brain; test/read-access-gate.test.js holds a private one's answers.
    named = await startBuiltApp({ readAccess: 'public', conf, env: { DOMAIN_NAME: DOMAIN } });
    unnamed = await startBuiltApp({ readAccess: 'public', conf, env: { DOMAIN_NAME: 'localhost' } });
    for (const app of [named, unnamed]) cookies.set(app, (await app.signIn(OWNER)).cookie);
    for (const [name, fn] of tests) {
      try { await fn(); console.log(`  PASS  ${name}`); pass++; } catch (err) {
        console.log(`  FAIL  ${name}${NL}        ${err.message}`);
        failures.push({ name, message: err.message });
        fail++;
      }
    }
  } finally {
    for (const app of [named, unnamed]) if (app) await app.stop();
  }
  console.log(`${NL}own origin: ${pass} passed, ${fail} failed`);
  return { pass, fail, failures, skipped: 0 };
}

if (require.main === module) run().then(({ fail }) => process.exit(fail ? 1 : 0));

module.exports = { run };
