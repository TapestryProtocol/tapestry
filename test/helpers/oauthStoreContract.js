'use strict';
/**
 * The OAuth store contract (ADR mcp-server/0003, clients/mcp/src/oauth/store.js `OAuthStore`).
 *
 * Any store the MCP server's HTTP mode uses must pass every check here. `makeStore(limits)` returns a fresh, empty
 * store; `limits` are the caps the check needs (maxClients, maxPending, maxGrants, unusedClientTtlMs). Each check
 * throws on failure. Used by test/mcp-server-http.test.js (group S) for FileOAuthStore; a second store (for a second
 * replica) is added there with its own `makeStore`.
 */

const NOW = () => Date.now();

function assert(cond, msg) { if (!cond) throw new Error(msg || 'store contract assertion failed'); }

function grantRecord(id, over = {}) {
  const now = NOW();
  return {
    id,
    clientId: 'c1',
    clientName: 'Client',
    pubkey: 'a'.repeat(64),
    scope: 'mcp offline_access',
    resource: 'http://127.0.0.1:1/mcp',
    createdAt: now,
    lastUsedAt: now,
    expiresAt: now + 60000,
    refreshHash: `r-${id}`,
    refreshExpiresAt: now + 60000,
    ...over,
  };
}

const CHECKS = [
  ['has every method of the interface', async (makeStore, mod) => {
    mod.assertOAuthStore(await makeStore());
  }],
  ['clients: saved copies come back as copies, and an inherited name is no client', async (makeStore) => {
    const store = await makeStore();
    const client = { client_id: 'c1', client_name: 'One', redirect_uris: ['https://a.example/cb'] };
    await store.saveClient(client);
    client.redirect_uris.push('https://evil.example/cb');
    const got = await store.getClient('c1');
    assert(got && got.redirect_uris.length === 1, 'a caller changing its object must not change the stored client');
    got.redirect_uris.push('https://evil.example/cb');
    assert((await store.getClient('c1')).redirect_uris.length === 1, 'a returned client must be a copy');
    for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      assert(await store.getClient(name) === null, `getClient('${name}') must be null`);
    }
  }],
  ['clients: the cap refuses the next registration', async (makeStore, mod) => {
    const store = await makeStore({ maxClients: 2 });
    await store.saveClient({ client_id: 'a', redirect_uris: [] });
    await store.saveClient({ client_id: 'b', redirect_uris: [] });
    let err = null;
    try { await store.saveClient({ client_id: 'c', redirect_uris: [] }); } catch (e) { err = e; }
    assert(err instanceof mod.StoreFullError, `the third client must throw StoreFullError; got ${err}`);
  }],
  ['clients: a registration never used expires', async (makeStore) => {
    const store = await makeStore({ maxClients: 1, unusedClientTtlMs: 30 });
    await store.saveClient({ client_id: 'old', redirect_uris: [] });
    await new Promise((r) => setTimeout(r, 60));
    await store.saveClient({ client_id: 'new', redirect_uris: [] });
    assert(await store.getClient('old') === null, 'an unused client past its time must be gone');
    assert(await store.getClient('new') !== null, 'its place goes to the new client');
  }],
  ['clients: a used registration does not expire with the unused ones', async (makeStore) => {
    const store = await makeStore({ maxClients: 2, unusedClientTtlMs: 30 });
    await store.saveClient({ client_id: 'used', redirect_uris: [] });
    await store.markClientUsed('used', NOW());
    await new Promise((r) => setTimeout(r, 60));
    await store.saveClient({ client_id: 'other', redirect_uris: [] });
    assert(await store.getClient('used') !== null, 'a used client must stay');
  }],
  ['pending: capped, expiring, and taken once', async (makeStore, mod) => {
    const store = await makeStore({ maxPending: 2 });
    const now = NOW();
    await store.savePending('p1', { requestId: 'p1', expiresAt: now + 60000 });
    await store.savePending('p2', { requestId: 'p2', expiresAt: now + 60000 });
    let err = null;
    try { await store.savePending('p3', { requestId: 'p3', expiresAt: now + 60000 }); } catch (e) { err = e; }
    assert(err instanceof mod.StoreFullError, 'the third pending request must throw StoreFullError');
    const takes = await Promise.all(Array.from({ length: 10 }, () => store.takePending('p1')));
    assert(takes.filter(Boolean).length === 1, `takePending must hand a request to one caller; got ${takes.filter(Boolean).length}`);
    assert(await store.getPending('p1') === null, 'a taken request is gone');
    await store.savePending('p4', { requestId: 'p4', expiresAt: NOW() + 20 });
    await new Promise((r) => setTimeout(r, 40));
    assert(await store.takePending('p4') === null, 'an expired request cannot be taken');
    assert(await store.getPending('p4') === null, 'an expired request is gone');
  }],
  ['codes: consumeAuthCode redeems once, even in parallel', async (makeStore) => {
    const store = await makeStore();
    await store.saveAuthCode('h1', { clientId: 'c1', expiresAt: NOW() + 60000 });
    const results = await Promise.all(Array.from({ length: 20 }, () => store.consumeAuthCode('h1')));
    assert(results.every(Boolean), 'every caller sees the record');
    assert(results.filter((r) => !r.reused).length === 1, `exactly one caller may redeem a code; got ${results.filter((r) => !r.reused).length}`);
    assert(await store.consumeAuthCode('nope') === null, 'an unknown code is null');
  }],
  ['grants: rotateRefreshToken rotates once; a reused token revokes the grant', async (makeStore) => {
    const store = await makeStore();
    await store.createGrant(grantRecord('g1'));
    const next = (n) => ({ hash: `r-next-${n}`, expiresAt: NOW() + 60000, accessExpiresAt: NOW() + 1000 });
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => store.rotateRefreshToken('r-g1', next(i), () => null)));
    assert(results.filter((r) => r && r.grant).length === 1, `one rotation may win; got ${JSON.stringify(results)}`);
    assert(results.filter((r) => r && r.reused).length === 9, 'the rest are reuse');
    assert((await store.getGrant('g1')).revoked === true, 'reuse revokes the grant');
    assert(await store.rotateRefreshToken('unknown', next(99), () => null) === null, 'an unknown token is null');
  }],
  ['grants: a refusal from the check leaves the token as it was', async (makeStore) => {
    const store = await makeStore();
    await store.createGrant(grantRecord('g2'));
    const refused = await store.rotateRefreshToken('r-g2', { hash: 'x', expiresAt: NOW() + 1, accessExpiresAt: NOW() + 1 }, () => ({ error: 'no' }));
    assert(refused && refused.refused && refused.refused.error === 'no', 'the check refusal is returned');
    assert((await store.getGrant('g2')).refreshHash === 'r-g2', 'the refresh token is unchanged');
  }],
  ['grants: capped; revocation ends their access tokens', async (makeStore, mod) => {
    const store = await makeStore({ maxGrants: 1 });
    await store.createGrant(grantRecord('g3'));
    let err = null;
    try { await store.createGrant(grantRecord('g4')); } catch (e) { err = e; }
    assert(err instanceof mod.StoreFullError, 'a second live grant past the cap must throw StoreFullError');
    await store.saveAccessToken('a3', { grantId: 'g3', expiresAt: NOW() + 60000, createdAt: NOW() });
    assert(await store.getAccessToken('a3') !== null, 'access token saved');
    assert(await store.revokeGrant('g3') === true, 'revoke a known grant');
    assert(await store.getAccessToken('a3') === null, 'a revoked grant has no access tokens');
    assert((await store.listGrants()).some((g) => g.id === 'g3' && g.revoked), 'a revoked grant stays listed');
    await store.createGrant(grantRecord('g5'));
    assert(await store.revokeGrant('missing') === false, 'revoking an unknown grant is false');
  }],
];

async function runOAuthStoreContract(makeStore, mod) {
  const failures = [];
  for (const [name, check] of CHECKS) {
    try {
      await check(makeStore, mod);
    } catch (err) {
      failures.push(`${name}: ${err && err.message ? err.message : err}`);
    }
  }
  return { checks: CHECKS.length, failures };
}

module.exports = { runOAuthStoreContract, STORE_CONTRACT_CHECKS: CHECKS.map(([n]) => n) };
