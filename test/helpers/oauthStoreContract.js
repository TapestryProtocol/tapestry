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
  ['clients: unused registrations evict fairly at the cap while active (used) clients enforce the hard cap', async (makeStore, mod) => {
    const store = await makeStore({ maxClients: 2 });
    // Fair unused eviction: caller A registers a1, caller B registers b1, then caller A registers a2 ->
    // A's older unused client (a1) is evicted, B's fresh client (b1) survives, and total stays <= maxClients.
    await store.saveClient({ client_id: 'a1', redirect_uris: [] }, { callerKey: 'caller-a' });
    await new Promise((r) => setTimeout(r, 10));
    await store.saveClient({ client_id: 'b1', redirect_uris: [] }, { callerKey: 'caller-b' });
    await new Promise((r) => setTimeout(r, 10));
    await store.saveClient({ client_id: 'a2', redirect_uris: [] }, { callerKey: 'caller-a' });
    assert(await store.getClient('a1') === null, 'oldest unused client must be evicted at cap');
    assert(await store.getClient('b1') !== null, 'second caller unused client must survive single-caller churn');
    assert(await store.getClient('a2') !== null, 'new unused client must be saved');
    assert((await store.getClient('a2')).callerKey === undefined, 'callerKey must not leak from getClient');

    // Hard cap on active (used) clients: once all maxClients slots hold used clients, the next save throws StoreFullError.
    await store.markClientUsed('b1', NOW());
    await store.markClientUsed('a2', NOW());
    let err = null;
    try { await store.saveClient({ client_id: 'c3', redirect_uris: [] }, { callerKey: 'caller-c' }); } catch (e) { err = e; }
    assert(err instanceof mod.StoreFullError, `a client past a cap full of used clients must throw StoreFullError; got ${err}`);
  }],
  ['clients: a client with pending consent or a live auth code is never evicted by unused churn or pruned by unused TTL', async (makeStore) => {
    const store = await makeStore({ maxClients: 2 });
    const now = NOW();
    await store.saveClient({ client_id: 'honest', redirect_uris: [] }, { callerKey: 'caller-honest' });
    await store.savePending('req-honest', { requestId: 'req-honest', clientId: 'honest', expiresAt: now + 60000 });
    // Churn from many distinct callers past maxClients: 'honest' must survive without leaking internal fields.
    for (let i = 0; i < 6; i += 1) {
      await store.saveClient({ client_id: `churn-${i}`, redirect_uris: [] }, { callerKey: `caller-${i}` });
    }
    const got = await store.getClient('honest');
    assert(got && got.client_id === 'honest' && got.callerKeyHash === undefined,
      'a client with pending consent must survive unused churn from distinct callers without leaking internal fields');

    // A client referenced by a pending consent request or live auth code is protected from eviction (StoreFullError when full).
    const store2 = await makeStore({ maxClients: 2 });
    await store2.saveClient({ client_id: 'with-pending', redirect_uris: [] }, { callerKey: 'p-caller' });
    await store2.savePending('req-1', { requestId: 'req-1', clientId: 'with-pending', expiresAt: now + 60000 });
    await store2.saveClient({ client_id: 'with-code', redirect_uris: [] }, { callerKey: 'c-caller' });
    await store2.saveAuthCode('code-h1', { clientId: 'with-code', expiresAt: now + 60000 });
    let fullErr = null;
    try { await store2.saveClient({ client_id: 'extra', redirect_uris: [] }, { callerKey: 'other' }); } catch (e) { fullErr = e; }
    assert(fullErr && fullErr.name === 'StoreFullError', 'clients with pending consent or live auth codes must not be evicted');
    assert(await store2.getClient('with-pending') !== null && await store2.getClient('with-code') !== null, 'protected clients remain');

    // Protected clients must also survive unusedClientTtlMs pruning while pending consent or live auth code is active.
    const ttlStore = await makeStore({ maxClients: 3, unusedClientTtlMs: 30 });
    await ttlStore.saveClient({ client_id: 'ttl-pending', redirect_uris: [] }, { callerKey: 'p-caller' });
    await ttlStore.savePending('req-ttl', { requestId: 'req-ttl', clientId: 'ttl-pending', expiresAt: NOW() + 60000 });
    await ttlStore.saveClient({ client_id: 'ttl-code', redirect_uris: [] }, { callerKey: 'c-caller' });
    await ttlStore.saveAuthCode('code-ttl', { clientId: 'ttl-code', expiresAt: NOW() + 60000 });
    await new Promise((r) => setTimeout(r, 60));
    await ttlStore.saveClient({ client_id: 'trigger-prune', redirect_uris: [] }, { callerKey: 'other' });
    assert(await ttlStore.getClient('ttl-pending') !== null, 'client with pending consent must not be pruned by unusedClientTtlMs');
    assert(await ttlStore.getClient('ttl-code') !== null, 'client with live auth code must not be pruned by unusedClientTtlMs');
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
  ['codes: replay racing before setAuthCodeGrant still revokes the grant', async (makeStore) => {
    const store = await makeStore();
    await store.saveAuthCode('h-race', { clientId: 'c1', expiresAt: NOW() + 60000 });
    const first = await store.consumeAuthCode('h-race');
    assert(first && !first.reused, 'first consume succeeds');
    const replay = await store.consumeAuthCode('h-race');
    assert(replay && replay.reused, 'racing replay is flagged as reused');
    await store.createGrant(grantRecord('g-race'));
    const linked = await store.setAuthCodeGrant('h-race', 'g-race');
    assert(linked && linked.revoked === true, 'setAuthCodeGrant must detect the racing replay and revoke');
    assert((await store.getGrant('g-race')).revoked === true, 'the grant must be revoked');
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
  ['issuer: setIssuer and getIssuer persist the server origin', async (makeStore) => {
    const store = await makeStore();
    assert(await store.getIssuer() === null, 'fresh store has no issuer');
    await store.setIssuer('https://mcp.example.test');
    assert(await store.getIssuer() === 'https://mcp.example.test', 'issuer must persist');
  }],
  ['pairing tokens: capped, expiring, peekable without consuming, and consumed once even in parallel', async (makeStore, mod) => {
    const store = await makeStore({ maxPairingTokens: 2 });
    const now = NOW();
    await store.savePairingToken('pt1', { id: 'pair_1', label: 'A', createdAt: now, expiresAt: now + 60000 });
    await store.savePairingToken('pt2', { id: 'pair_2', label: 'B', createdAt: now, expiresAt: now + 60000 });
    let err = null;
    try { await store.savePairingToken('pt3', { id: 'pair_3', label: 'C', createdAt: now, expiresAt: now + 60000 }); } catch (e) { err = e; }
    assert(err instanceof mod.StoreFullError, 'the third pairing token must throw StoreFullError');
    const peeked = await store.peekPairingToken('pt1');
    assert(peeked && peeked.id === 'pair_1' && peeked.used === false, 'peekPairingToken returns unused record without consuming');
    assert((await store.peekPairingToken('pt1')).used === false, 'repeated peekPairingToken must not consume');
    assert(await store.peekPairingToken('__proto__') === null, 'peekPairingToken inherited name is null');
    const results = await Promise.all(Array.from({ length: 20 }, () => store.consumePairingToken('pt1')));
    assert(results.every(Boolean), 'every caller sees the pairing token record');
    assert(results.filter((r) => !r.reused).length === 1, `exactly one caller may redeem a pairing token; got ${results.filter((r) => !r.reused).length}`);
    assert((await store.peekPairingToken('pt1')).used === true, 'peekPairingToken reflects consumed state');
    assert(await store.consumePairingToken('missing') === null, 'unknown pairing token is null');
    assert(await store.consumePairingToken('__proto__') === null, 'inherited property name is null');
  }],
  ['pending pairing requests: capped, expiring, and taken once even in parallel', async (makeStore, mod) => {
    const store = await makeStore({ maxPending: 2 });
    const now = NOW();
    await store.savePendingPair('pp1', { requestId: 'pp1', tokenId: 'pair_1', expiresAt: now + 60000 });
    await store.savePendingPair('pp2', { requestId: 'pp2', tokenId: 'pair_2', expiresAt: now + 60000 });
    let err = null;
    try { await store.savePendingPair('pp3', { requestId: 'pp3', tokenId: 'pair_3', expiresAt: now + 60000 }); } catch (e) { err = e; }
    assert(err instanceof mod.StoreFullError, 'third pending pairing request must throw StoreFullError');
    const takes = await Promise.all(Array.from({ length: 10 }, () => store.takePendingPair('pp1')));
    assert(takes.filter(Boolean).length === 1, `takePendingPair must hand request to one caller; got ${takes.filter(Boolean).length}`);
    assert(await store.getPendingPair('pp1') === null, 'taken pending pairing request is gone');
    await store.savePendingPair('pp4', { requestId: 'pp4', tokenId: 'pair_4', expiresAt: NOW() + 20 });
    await new Promise((r) => setTimeout(r, 40));
    assert(await store.takePendingPair('pp4') === null, 'expired pending pairing request cannot be taken');
    await store.savePendingPair('pp5', { requestId: 'pp5', tokenId: 'pair_5' });
    assert(await store.getPendingPair('pp5') === null, 'pending pairing request without finite expiresAt is treated as expired');

    // Per-link pending-pair cap: flooding one link never fills the global pending table for other links,
    // and fairly evicts multi-entry peers on that link before single-entry peers.
    const capStore = await makeStore({ maxPending: 5, maxPendingPerPairingLink: 3 });
    await capStore.savePendingPair('o1', { requestId: 'o1', tokenId: 'pair_leaked', peerKey: 'owner', expiresAt: now + 60000 });
    await capStore.savePendingPair('s1', { requestId: 's1', tokenId: 'pair_leaked', peerKey: 'stranger', expiresAt: now + 60000 });
    await capStore.savePendingPair('s2', { requestId: 's2', tokenId: 'pair_leaked', peerKey: 'stranger', expiresAt: now + 60000 });
    // 4th entry on pair_leaked must evict stranger's oldest (s1), keeping owner's single entry (o1) intact.
    await capStore.savePendingPair('s3', { requestId: 's3', tokenId: 'pair_leaked', peerKey: 'stranger', expiresAt: now + 60000 });
    assert(await capStore.getPendingPair('o1') !== null, 'single-entry peer on a link must survive multi-entry peer churn');
    assert(await capStore.getPendingPair('s1') === null, 'oldest entry of the heaviest peer on that link must be evicted');
    // Flooding pair_leaked 10 more times from distinct peers still leaves global room for a fresh link!
    for (let i = 0; i < 10; i += 1) {
      await capStore.savePendingPair(`x${i}`, { requestId: `x${i}`, tokenId: 'pair_leaked', peerKey: `p${i}`, expiresAt: now + 60000 });
    }
    await capStore.savePendingPair('fresh1', { requestId: 'fresh1', tokenId: 'pair_fresh', peerKey: 'owner', expiresAt: now + 60000 });
    assert(await capStore.getPendingPair('fresh1') !== null, 'a fresh link must still open after a leaked link is flooded');
  }],
  ['paired browsers: capped, lookup by hash, touch, list, and revoke cascades to grants, access tokens, auth codes, and pending requests', async (makeStore, mod) => {
    const store = await makeStore({ maxPairedBrowsers: 2 });
    const now = NOW();
    const b1 = { id: 'browser_1', cookieHash: 'ch1', label: 'Laptop', createdAt: now, lastUsedAt: now, expiresAt: now + 60000 };
    const b2 = { id: 'browser_2', cookieHash: 'ch2', label: 'Phone', createdAt: now, lastUsedAt: now, expiresAt: now + 60000 };
    await store.savePairedBrowser(b1);
    await store.savePairedBrowser(b2);
    let err = null;
    try {
      await store.savePairedBrowser({ id: 'browser_extra', cookieHash: 'chx', label: 'Extra', createdAt: now, lastUsedAt: now, expiresAt: now + 60000 });
    } catch (e) { err = e; }
    assert(err instanceof mod.StoreFullError, 'a third live paired browser past cap 2 must throw StoreFullError');
    const got = await store.getPairedBrowserByHash('ch1');
    assert(got && got.id === 'browser_1' && got.label === 'Laptop', 'lookup by cookieHash returns browser');
    got.label = 'mutated';
    assert((await store.getPairedBrowserByHash('ch1')).label === 'Laptop', 'getPairedBrowserByHash must return a copy');
    for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      assert(await store.getPairedBrowserByHash(name) === null, `getPairedBrowserByHash('${name}') must be null`);
    }
    await store.touchPairedBrowser('browser_1', now + 5000);
    assert((await store.getPairedBrowserByHash('ch1')).lastUsedAt === now + 5000, 'touchPairedBrowser updates lastUsedAt');

    // Create grants, access tokens, pending authorize, and auth code linked to browser_1 and browser_2.
    await store.createGrant(grantRecord('g-b1', { pairingId: 'browser_1' }));
    await store.createGrant(grantRecord('g-b2', { pairingId: 'browser_2' }));
    await store.saveAccessToken('at-b1', { grantId: 'g-b1', expiresAt: now + 60000, createdAt: now });
    await store.saveAccessToken('at-b2', { grantId: 'g-b2', expiresAt: now + 60000, createdAt: now });
    await store.savePending('pend-b1', { requestId: 'pend-b1', pairingId: 'browser_1', expiresAt: now + 60000 });
    await store.savePending('pend-b2', { requestId: 'pend-b2', pairingId: 'browser_2', expiresAt: now + 60000 });
    await store.saveAuthCode('ac-b1', { clientId: 'c1', pairingId: 'browser_1', expiresAt: now + 60000 });

    assert(await store.revokePairedBrowser('browser_1') === true, 'revoke known paired browser');
    const afterRevoke = await store.getPairedBrowserByHash('ch1');
    assert(afterRevoke && afterRevoke.revoked === true, 'revoked browser is marked revoked');
    assert((await store.listPairedBrowsers()).some((b) => b.id === 'browser_1' && b.revoked), 'revoked browser stays listed');
    assert((await store.getGrant('g-b1')).revoked === true, 'revoking browser_1 must revoke grants it approved');
    assert(await store.getAccessToken('at-b1') === null, 'revoking browser_1 must drop access tokens of its grants');
    assert(await store.getPending('pend-b1') === null, 'revoking browser_1 must drop its pending consent requests');
    const acAfter = await store.consumeAuthCode('ac-b1');
    assert(acAfter && acAfter.record.revoked === true, 'revoking browser_1 must mark its unexchanged auth codes revoked');
    assert((await store.getGrant('g-b2')).revoked === false, 'revoking browser_1 must NOT revoke browser_2 grants');
    assert(await store.getAccessToken('at-b2') !== null, 'browser_2 access token must stay intact');
    assert(await store.getPending('pend-b2') !== null, 'browser_2 pending consent must stay intact');

    // Revoking frees a slot under maxPairedBrowsers.
    await store.savePairedBrowser({ id: 'browser_3', cookieHash: 'ch3', label: 'Desktop', createdAt: now, lastUsedAt: now, expiresAt: now + 60000 });
    assert(await store.revokePairedBrowser('missing') === false, 'revoking unknown browser is false');
  }],
  ['live credential peeks for per-caller rate-limit lanes', async (makeStore) => {
    const store = await makeStore();
    const now = NOW();
    await store.createGrant(grantRecord('g-peek', { refreshHash: 'rh-live' }));
    assert(await store.findLiveRefreshGrantId('rh-live') === 'g-peek', 'live refresh hash resolves grant id');
    assert(await store.findLiveRefreshGrantId('rh-unknown') === null, 'unknown refresh hash returns null');
    await store.revokeGrant('g-peek');
    assert(await store.findLiveRefreshGrantId('rh-live') === null, 'revoked grant refresh hash returns null');

    await store.saveAuthCode('ac-live', { clientId: 'c-live', expiresAt: now + 60000 });
    assert((await store.getAuthCode('ac-live')).clientId === 'c-live', 'getAuthCode returns stored code without consuming');
    assert(await store.getAuthCode('__proto__') === null, 'getAuthCode rejects inherited names');
    assert(await store.findLiveAuthCodeClientId('ac-live') === 'c-live', 'live auth code resolves clientId');
    await store.consumeAuthCode('ac-live');
    assert((await store.getAuthCode('ac-live')).used === true, 'getAuthCode reflects consumed code');
    assert(await store.findLiveAuthCodeClientId('ac-live') === null, 'used auth code returns null');

    await store.savePairingToken('pt-live', { id: 'pair_live', label: null, createdAt: now, expiresAt: now + 60000 });
    assert(await store.peekLivePairingTokenId('pt-live') === 'pair_live', 'live pairing token resolves id');
    await store.consumePairingToken('pt-live');
    assert(await store.peekLivePairingTokenId('pt-live') === null, 'used pairing token returns null');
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
