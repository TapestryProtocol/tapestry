'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { createBrains } = require('../lib/brains');
const { createRegistry } = require('../lib/registry');
const { createQueue } = require('../lib/queue');
const { tempDir } = require('./helpers');

const A = 'a'.repeat(64), B = 'b'.repeat(64), C = 'c'.repeat(64);
const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.parse('2026-11-04T12:00:00Z');
const BUILD1 = '0b87cc21e9a1f2b3c4d5e6f708192a3b4c5d6e7f';
const BUILD2 = 'e1f2ed9bf0a1b2c3d4e5f60718293a4b5c6d7e8f';

function setup({ config = {}, failing = {}, disk = 100 } = {}) {
  const calls = [];
  const args = [];
  // Each brain's BRAINSTORM_PUBLISH_LOCAL_ONLY as its .env holds it; purge deletes the .env, so it deletes this too.
  const saved = {};
  const fail = { ...failing };
  const verb = (name) => async (arg) => {
    const slug = typeof arg === 'string' ? arg : arg.slug;
    calls.push(`${name} ${slug ?? arg}`);
    args.push([name, arg]);
    if (fail[`${name} ${slug}`] || fail[name]) throw new Error(`${name} went wrong`);
  };
  const purge = verb('purge');
  // What is on GHCR, what the box has pulled, and each brain's container. As compose does, starting a brain makes a new
  // container only when the box's image differs from the one the brain's container runs.
  const images = { published: { id: 'img-1', build: BUILD1 }, local: { id: 'img-1', build: BUILD1 } };
  const containers = {};
  let made = 0;
  const start = (slug) => {
    if (containers[slug]?.image !== images.local.id) containers[slug] = { id: `container-${++made}`, image: images.local.id };
  };
  const create = verb('create'), restore = verb('restore'), destroy = verb('destroy');
  const backend = {
    create: async (arg) => { await create(arg); start(arg.slug); },
    restore: async (arg) => { await restore(arg); start(arg.slug); },
    destroy: async (slug) => { await destroy(slug); delete containers[slug]; },
    purge: async (slug) => { await purge(slug); delete saved[slug]; delete containers[slug]; },
    ensureUp: verb('ensureUp'),
    pullImages: async (tag) => {
      calls.push(`pullImages ${tag}`);
      if (fail.pullImages) throw new Error('pull went wrong');
      images.local = { ...images.published };
    },
    containerId: async (slug) => (fail.containerId ? null : containers[slug]?.id ?? null),
    imageBuild: async () => images.local.build,
    readLog: () => 'the log', readPassword: () => 'the password',
    readPublishLocalOnly: (slug) => saved[slug] ?? null,
  };
  const registry = createRegistry({ file: path.join(tempDir(), 'registry.json') });
  const queue = createQueue();
  let now = T0;
  const brains = createBrains({
    registry, backend, queue,
    getConfig: () => ({
      baseDomain: 'tapestry.test', imageTag: 'dogfood', graceDays: 7, maxBrainsPerOwner: 3, maxBrainsTotal: 3, minFreeDiskGb: 10,
      allowlist: [{ pubkey: A, label: 'Ana' }, { pubkey: B, label: 'Bo' }], ...config,
    }),
    freeDiskGb: async () => disk,
    now: () => now,
    log: () => {},
  });
  return {
    brains, registry, calls, args, saved, fail, queue, containers, advance: (ms) => { now += ms; }, idle: () => brains.idle(),
    /** A push to staging: a new image on GHCR, which the box has not pulled yet. */
    publish: (id, build) => { images.published = { id, build }; },
  };
}

async function launched(ctx, owner = A, slug = 'avi') {
  await ctx.brains.create(owner, slug);
  await ctx.idle();
  return ctx.registry.find(slug);
}

test('create answers at once with creating, then the brain reaches running, owned by the signer', async () => {
  const ctx = setup();
  const r = await ctx.brains.create(A, 'avi');
  assert.deepEqual(r, { slug: 'avi', status: 'creating' });
  assert.equal(ctx.registry.find('avi').status, 'creating');
  await ctx.idle();
  const rec = ctx.registry.find('avi');
  assert.equal(rec.status, 'running');
  assert.equal(rec.ownerPubkey, A);
  assert.equal(rec.everRunning, true);
  assert.equal(rec.imageTag, 'dogfood');
  assert.deepEqual(ctx.calls, ['create avi']);
});

test('a create that fails is marked failed, with the error', async () => {
  const ctx = setup({ failing: { create: true } });
  const rec = await launched(ctx);
  assert.equal(rec.status, 'failed');
  assert.match(rec.lastError, /create went wrong/);
  assert.equal(rec.everRunning, false);
});

for (const [why, slug, code] of [['bad', 'A!', 'bad-slug'], ['reserved', 'www', 'reserved-slug']]) {
  test(`create refuses a ${why} slug before touching the backend`, async () => {
    const ctx = setup();
    await assert.rejects(ctx.brains.create(A, slug), (e) => e.code === code && e.http === 400);
    assert.deepEqual(ctx.calls, []);
  });
}

test('create refuses a slug that is taken, whoever holds it', async () => {
  const ctx = setup();
  await launched(ctx);
  await assert.rejects(ctx.brains.create(B, 'avi'), (e) => e.code === 'slug-taken' && e.http === 409);
  await assert.rejects(ctx.brains.create(A, 'avi'), (e) => e.code === 'slug-taken');
});

test('a slug stays taken while its volumes are kept', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  await assert.rejects(ctx.brains.create(A, 'avi'), (e) => e.code === 'slug-taken');
});

test('caps are checked before anything happens, and each has its own code', async () => {
  const owner = setup({ config: { maxBrainsPerOwner: 1 } });
  await launched(owner);
  await assert.rejects(owner.brains.create(A, 'two'), (e) => e.code === 'owner-cap' && e.http === 409);

  const total = setup({ config: { maxBrainsTotal: 1 } });
  await launched(total);
  await assert.rejects(total.brains.create(B, 'two'), (e) => e.code === 'total-cap');

  const disk = setup({ disk: 1 });
  await assert.rejects(disk.brains.create(A, 'two'), (e) => e.code === 'disk-floor');
  assert.deepEqual(disk.calls, []);
});

test('two creates at once cannot both pass the last slot', async () => {
  const ctx = setup({ config: { maxBrainsTotal: 1 } });
  const results = await Promise.allSettled([ctx.brains.create(A, 'one'), ctx.brains.create(B, 'two')]);
  assert.deepEqual(results.map((r) => r.status).sort(), ['fulfilled', 'rejected']);
  await ctx.idle();
});

test('two creates run one after the other, and the second shows as queued', async () => {
  const ctx = setup();
  await ctx.brains.create(A, 'one');
  await ctx.brains.create(B, 'two');
  assert.equal(ctx.brains.publicStatus('two').queued, true);
  await ctx.idle();
  assert.deepEqual(ctx.calls, ['create one', 'create two']);
  assert.equal(ctx.brains.publicStatus('two').queued, false);
});

test('retry on a brain that never ran deletes what is there and creates it again', async () => {
  const ctx = setup({ failing: { create: true } });
  await launched(ctx);
  ctx.fail.create = false;
  const r = await ctx.brains.create(A, 'avi');
  assert.equal(r.status, 'creating');
  await ctx.idle();
  assert.deepEqual(ctx.calls, ['create avi', 'purge avi', 'create avi']);
  assert.equal(ctx.registry.find('avi').status, 'running');
  assert.equal(ctx.registry.find('avi').lastError, null);
});

test('retry on a brain that has run keeps its data', async () => {
  const ctx = setup();
  await launched(ctx);
  ctx.registry.transition('avi', 'failed', { lastError: 'roll' });
  ctx.calls.length = 0;
  await ctx.brains.create(A, 'avi');
  await ctx.idle();
  assert.deepEqual(ctx.calls, ['restore avi']);
  assert.equal(ctx.registry.find('avi').status, 'running');
});

test('retry records the image version it used', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.roll('sha-old');
  ctx.registry.transition('avi', 'failed', { lastError: 'roll' });
  await ctx.brains.create(A, 'avi');
  await ctx.idle();
  assert.equal(ctx.registry.find('avi').imageTag, 'dogfood');
});

test('only the owner can retry', async () => {
  const ctx = setup({ failing: { create: true } });
  await launched(ctx);
  await assert.rejects(ctx.brains.create(B, 'avi'), (e) => e.code === 'slug-taken');
});

test('destroy keeps the volumes for the grace period', async () => {
  const ctx = setup();
  await launched(ctx);
  const r = await ctx.brains.destroy(A, 'avi');
  assert.equal(r.slug, 'avi');
  await ctx.idle();
  const rec = ctx.registry.find('avi');
  assert.equal(rec.status, 'stopped');
  assert.equal(Date.parse(rec.reapAfter), T0 + 7 * DAY);
  assert.equal(Date.parse(rec.destroyedAt), T0);
  assert.deepEqual(ctx.calls, ['create avi', 'destroy avi']);
});

test('only the owner can destroy', async () => {
  const ctx = setup();
  await launched(ctx);
  await assert.rejects(ctx.brains.destroy(B, 'avi'), (e) => e.http === 403);
  await assert.rejects(ctx.brains.destroy(A, 'nope'), (e) => e.http === 404);
});

test('destroy on a brain that never ran has no grace, and frees the slug', async () => {
  const ctx = setup({ failing: { create: true } });
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  assert.equal(ctx.registry.find('avi'), undefined);
  assert.equal(ctx.registry.list()[0].status, 'destroyed');
  assert.ok(ctx.calls.includes('purge avi'));
});

test('destroy on a failed brain that has run still gets its grace, because it holds real data', async () => {
  const ctx = setup();
  await launched(ctx);
  ctx.registry.transition('avi', 'failed', { lastError: 'roll' });
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  const rec = ctx.registry.find('avi');
  assert.equal(rec.status, 'stopped');
  assert.ok(rec.reapAfter);
  assert.ok(!ctx.calls.includes('purge avi'));
});

test('a brain with work queued refuses more work', async () => {
  const ctx = setup();
  await ctx.brains.create(A, 'avi');
  await assert.rejects(ctx.brains.destroy(A, 'avi'), (e) => e.code === 'busy' && e.http === 409);
  await ctx.idle();
  await ctx.brains.destroy(A, 'avi');
  await assert.rejects(ctx.brains.destroy(A, 'avi'), (e) => e.code === 'busy');
  await ctx.idle();
});

test('destroying a stopped brain is refused', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  await assert.rejects(ctx.brains.destroy(A, 'avi'), (e) => e.code === 'wrong-state' && e.http === 409);
});

test('restore in the grace period brings the brain back and clears the dates', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  ctx.advance(6 * DAY);
  await ctx.brains.restore(A, 'avi');
  await ctx.idle();
  const rec = ctx.registry.find('avi');
  assert.equal(rec.status, 'running');
  assert.equal(rec.reapAfter, null);
  assert.equal(rec.destroyedAt, null);
  assert.ok(ctx.calls.includes('restore avi'));
});

test('restore after the grace period is refused', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  ctx.advance(8 * DAY);
  await assert.rejects(ctx.brains.restore(A, 'avi'), (e) => e.code === 'grace-over');
});

test('restore respects the owner and the caps', async () => {
  const ctx = setup({ config: { maxBrainsTotal: 1 } });
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  await assert.rejects(ctx.brains.restore(B, 'avi'), (e) => e.http === 403);
  await ctx.brains.create(B, 'bo-brain');
  await ctx.idle();
  await assert.rejects(ctx.brains.restore(A, 'avi'), (e) => e.code === 'total-cap');
});

test('a restore in progress counts toward the caps, so two cannot pass the last slot', async () => {
  const ctx = setup({ config: { maxBrainsTotal: 1 } });
  await launched(ctx, A, 'one');
  await ctx.brains.destroy(A, 'one');
  await ctx.idle();
  await launched(ctx, B, 'two');
  await ctx.brains.destroy(B, 'two');
  await ctx.idle();
  await ctx.brains.restore(A, 'one');
  await assert.rejects(ctx.brains.restore(B, 'two'), (e) => e.code === 'total-cap');
  await assert.rejects(ctx.brains.create(B, 'three'), (e) => e.code === 'total-cap');
  await ctx.idle();
});

test('a restore that does not come back is failed, and still counts as having run', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  ctx.fail.restore = true;
  await ctx.brains.restore(A, 'avi');
  await ctx.idle();
  const rec = ctx.registry.find('avi');
  assert.equal(rec.status, 'failed');
  assert.equal(rec.everRunning, true);
});

test('start fresh deletes the kept volumes and creates the brain again under the same name', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  ctx.calls.length = 0;
  ctx.advance(DAY);
  const r = await ctx.brains.startFresh(A, 'avi');
  assert.equal(r.status, 'creating');
  await ctx.idle();
  assert.deepEqual(ctx.calls, ['purge avi', 'create avi']);
  const rec = ctx.registry.find('avi');
  assert.equal(rec.status, 'running');
  assert.equal(Date.parse(rec.createdAt), T0 + DAY);
  assert.equal(rec.reapAfter, null);
});

test('start fresh is only for the owner of a stopped brain', async () => {
  const ctx = setup();
  await launched(ctx);
  await assert.rejects(ctx.brains.startFresh(A, 'avi'), (e) => e.code === 'wrong-state');
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  await assert.rejects(ctx.brains.startFresh(B, 'avi'), (e) => e.http === 403);
});

test('reap removes what is past its date and frees the slug, and leaves the rest', async () => {
  const ctx = setup();
  await launched(ctx, A, 'old');
  await ctx.brains.destroy(A, 'old');
  await ctx.idle();
  ctx.advance(6 * DAY);
  await launched(ctx, A, 'new');
  await ctx.brains.destroy(A, 'new');
  await ctx.idle();
  ctx.advance(2 * DAY);
  const reaped = await ctx.brains.reap();
  assert.deepEqual(reaped, ['old']);
  assert.equal(ctx.registry.find('old'), undefined);
  assert.equal(ctx.registry.find('new').status, 'stopped');
  assert.ok(ctx.calls.includes('purge old'));
  assert.ok(!ctx.calls.includes('purge new'));
  await ctx.brains.create(B, 'old');
  await ctx.idle();
  assert.equal(ctx.registry.find('old').ownerPubkey, B);
  assert.equal(ctx.registry.list().filter((r) => r.slug === 'old').length, 2, 'the old record stays as history');
});

test('a reap that fails leaves the brain stopped, to try again next time', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  ctx.advance(8 * DAY);
  ctx.fail.purge = true;
  assert.deepEqual(await ctx.brains.reap(), []);
  assert.equal(ctx.registry.find('avi').status, 'stopped');
});

test('roll pulls once, then updates each running brain in turn', async () => {
  const ctx = setup();
  await launched(ctx, A, 'one');
  await launched(ctx, B, 'two');
  await launched(ctx, A, 'off');
  await ctx.brains.destroy(A, 'off');
  await ctx.idle();
  ctx.calls.length = 0;
  const lines = [];
  const r = await ctx.brains.roll('sha-abc', (l) => lines.push(l));
  assert.equal(r.ok, true);
  assert.deepEqual(ctx.calls, ['pullImages sha-abc', 'restore one', 'restore two']);
  assert.equal(ctx.registry.find('one').imageTag, 'sha-abc');
  assert.equal(ctx.registry.find('off').status, 'stopped');
  assert.ok(lines.length >= 2);
});

test('a roll stops on the first brain that does not come back, and leaves the rest alone', async () => {
  const ctx = setup();
  await launched(ctx, A, 'one');
  await launched(ctx, B, 'two');
  await launched(ctx, A, 'three');
  ctx.calls.length = 0;
  ctx.fail['restore two'] = true;
  const r = await ctx.brains.roll('sha-abc');
  assert.equal(r.ok, false);
  assert.equal(r.failed, 'two');
  assert.deepEqual(ctx.calls, ['pullImages sha-abc', 'restore one', 'restore two']);
  assert.equal(ctx.registry.find('two').status, 'failed');
  assert.match(ctx.registry.find('two').lastError, /restore went wrong/);
  assert.equal(ctx.registry.find('three').status, 'running');
  assert.equal(ctx.registry.find('three').imageTag, 'dogfood');
});

test('a roll whose pull fails touches no brain', async () => {
  const ctx = setup();
  await launched(ctx, A, 'one');
  ctx.calls.length = 0;
  ctx.fail.pullImages = true;
  const r = await ctx.brains.roll('sha-abc');
  assert.equal(r.ok, false);
  assert.deepEqual(ctx.calls, ['pullImages sha-abc']);
  assert.equal(ctx.registry.find('one').status, 'running');
});

test('a night with no new image restarts nothing, and the roll says so', async () => {
  const ctx = setup();
  await launched(ctx, A, 'one');
  await launched(ctx, B, 'two');
  const before = { ...ctx.containers };
  const lines = [];
  const r = await ctx.brains.roll('dogfood', (l) => lines.push(l));
  assert.equal(r.ok, true);
  assert.deepEqual(r.rolled, []);
  assert.deepEqual(r.unchanged, ['one', 'two']);
  assert.deepEqual(ctx.containers, before);
  assert.ok(lines.includes(`one: already on ${BUILD1.slice(0, 9)}, not restarted`), lines.join('\n'));
  assert.equal(lines.at(-1), 'done: 0 restarted, 2 not restarted');
});

test('a roll restarts only the brains on an older image, and says which it left alone', async () => {
  const ctx = setup();
  await launched(ctx, A, 'one');
  await launched(ctx, B, 'two');
  ctx.publish('img-2', BUILD2);
  ctx.containers.two = { id: 'by-hand', image: 'img-2' }; // two was moved onto the new image by hand
  const lines = [];
  const r = await ctx.brains.roll('dogfood', (l) => lines.push(l));
  assert.equal(r.ok, true);
  assert.deepEqual(r.rolled, ['one']);
  assert.deepEqual(r.unchanged, ['two']);
  assert.equal(r.build, BUILD2);
  assert.ok(lines.includes(`one: restarted on ${BUILD2.slice(0, 9)}`), lines.join('\n'));
  assert.ok(lines.includes(`two: already on ${BUILD2.slice(0, 9)}, not restarted`), lines.join('\n'));
  assert.equal(lines.at(-1), 'done: 1 restarted, 1 not restarted');
});

test('a roll records the build it pulled on every brain it checks, and the time only on those it restarts', async () => {
  const ctx = setup();
  await launched(ctx, A, 'one');
  ctx.advance(DAY);
  ctx.publish('img-2', BUILD2);
  await ctx.brains.roll('dogfood');
  assert.equal(ctx.registry.find('one').build, BUILD2);
  assert.equal(ctx.registry.find('one').updatedAt, new Date(T0 + DAY).toISOString());
  ctx.advance(DAY);
  await ctx.brains.roll('dogfood');
  assert.equal(ctx.registry.find('one').build, BUILD2);
  assert.equal(ctx.registry.find('one').updatedAt, new Date(T0 + DAY).toISOString(), 'a night with nothing new moved nothing');
});

test('an image with no revision label still rolls, and the brain\'s build reads as unknown', async () => {
  const ctx = setup();
  await launched(ctx, A, 'one');
  ctx.publish('img-2', null);
  const lines = [];
  const r = await ctx.brains.roll('dogfood', (l) => lines.push(l));
  assert.equal(r.ok, true);
  assert.deepEqual(r.rolled, ['one']);
  assert.equal(ctx.registry.find('one').build, null);
  assert.ok(lines.includes('one: restarted on an unlabelled build'), lines.join('\n'));
});

test('a brain whose container cannot be read counts as restarted, since the roll cannot tell', async () => {
  const ctx = setup();
  await launched(ctx, A, 'one');
  ctx.fail.containerId = true;
  const r = await ctx.brains.roll('dogfood');
  assert.equal(r.ok, true);
  assert.deepEqual(r.rolled, ['one']);
});

test('create and an owner\'s restore record the build the brain starts on, and when', async () => {
  const ctx = setup();
  const rec = await launched(ctx);
  assert.equal(rec.build, BUILD1);
  assert.equal(rec.updatedAt, new Date(T0).toISOString());
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  ctx.advance(DAY);
  await ctx.brains.restore(A, 'avi');
  await ctx.idle();
  assert.equal(ctx.registry.find('avi').build, BUILD1);
  assert.equal(ctx.registry.find('avi').updatedAt, new Date(T0 + DAY).toISOString());
});

test('list and detail give each brain\'s build and when it moved onto it', async () => {
  const ctx = setup();
  await launched(ctx);
  const row = ctx.brains.list().find((b) => b.slug === 'avi');
  assert.equal(row.build, BUILD1);
  assert.equal(row.updatedAt, new Date(T0).toISOString());
  const d = ctx.brains.detail(A, 'avi');
  assert.equal(d.build, BUILD1);
  assert.equal(d.updatedAt, new Date(T0).toISOString());
});

test('reconcile fails what a crash left creating, brings up what should be running, and leaves stopped alone', async () => {
  const ctx = setup();
  await launched(ctx, A, 'alive');
  await launched(ctx, A, 'off');
  await ctx.brains.destroy(A, 'off');
  await ctx.idle();
  ctx.registry.add({ slug: 'crashed', ownerPubkey: A, status: 'creating', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: false });
  ctx.calls.length = 0;
  await ctx.brains.reconcile();
  assert.equal(ctx.registry.find('crashed').status, 'failed');
  assert.match(ctx.registry.find('crashed').lastError, /launcher restarted/);
  assert.deepEqual(ctx.calls, ['ensureUp alive']);
});

test('reconcile leaves a brain alone while work on it is under way', async () => {
  const ctx = setup();
  await ctx.brains.create(A, 'avi');
  await ctx.brains.reconcile();
  await ctx.idle();
  assert.equal(ctx.registry.find('avi').status, 'running', 'a create in progress must not be marked failed');
  assert.ok(!ctx.calls.includes('ensureUp avi'));
});

test('reconcile does not bring back a brain that was destroyed while it waited its turn', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.brains.reconcile();
  await ctx.idle();
  assert.equal(ctx.registry.find('avi').status, 'stopped');
  assert.ok(!ctx.calls.includes('ensureUp avi'));
});

test('reconcile marks a brain failed if it will not come up', async () => {
  const ctx = setup();
  await launched(ctx);
  ctx.fail.ensureUp = true;
  await ctx.brains.reconcile();
  assert.equal(ctx.registry.find('avi').status, 'failed');
});

test('ask says yes only for one label under the base domain, on a running brain', async () => {
  const ctx = setup();
  await launched(ctx);
  assert.equal(ctx.brains.askAllowed('avi.tapestry.test'), true);
  assert.equal(ctx.brains.askAllowed('nothing.tapestry.test'), false);
  assert.equal(ctx.brains.askAllowed('a.avi.tapestry.test'), false);
  assert.equal(ctx.brains.askAllowed('avi.other.test'), false);
  assert.equal(ctx.brains.askAllowed('tapestry.test'), false);
  assert.equal(ctx.brains.askAllowed(undefined), false);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  assert.equal(ctx.brains.askAllowed('avi.tapestry.test'), false);
});

test('the list shows every live brain with its owner label and url', async () => {
  const ctx = setup();
  await launched(ctx, A, 'one');
  await launched(ctx, C, 'two');
  const list = ctx.brains.list();
  assert.deepEqual(list.map((b) => [b.slug, b.ownerLabel, b.status, b.url]), [
    ['one', 'Ana', 'running', 'https://one.tapestry.test'],
    ['two', 'someone no longer on the list', 'running', 'https://two.tapestry.test'],
  ]);
  assert.ok(list.every((b) => !('neo4jPassword' in b)));
});

test('detail is for the owner, and carries the log and the password', async () => {
  const ctx = setup();
  await launched(ctx);
  const d = ctx.brains.detail(A, 'avi');
  assert.equal(d.neo4jPassword, 'the password');
  assert.equal(d.logTail, 'the log');
  assert.equal(d.imageTag, 'dogfood');
  assert.throws(() => ctx.brains.detail(B, 'avi'), (e) => e.http === 403);
  assert.throws(() => ctx.brains.detail(A, 'nope'), (e) => e.http === 404);
});

test('public status holds status words only', async () => {
  const ctx = setup();
  await launched(ctx);
  assert.deepEqual(Object.keys(ctx.brains.publicStatus('avi')).sort(), ['phase', 'queued', 'slug', 'status']);
  assert.equal(ctx.brains.publicStatus('nope'), null);
});

// brains-launcher #2 (Loom G6.6): a brain keeps its publish setting, and a launch can ask to publish outside.
// ADR engineering-team/decisions/done/brains-launcher/0002-the-brains-env-holds-its-publish-setting.md

/** The publishLocalOnly the backend's create was handed, the last time it was called. */
const createdWith = (ctx) => ctx.args.filter(([name]) => name === 'create').at(-1)?.[1]?.publishLocalOnly;

test('#2 AC1: a launch that does not ask to publish outside creates a local-only brain', async () => {
  const ctx = setup();
  await launched(ctx);
  assert.equal(createdWith(ctx), 'true', 'the backend must be told to write BRAINSTORM_PUBLISH_LOCAL_ONLY=true');
});

test('#2 AC1: publishOutside other than true creates a local-only brain', async () => {
  const ctx = setup();
  await ctx.brains.create(A, 'avi', { publishOutside: false });
  await ctx.idle();
  assert.equal(createdWith(ctx), 'true');
});

test('#2 AC2: a launch that asks to publish outside creates a brain that does', async () => {
  const ctx = setup();
  await ctx.brains.create(A, 'avi', { publishOutside: true });
  await ctx.idle();
  assert.equal(ctx.registry.find('avi').status, 'running');
  assert.equal(createdWith(ctx), 'false', 'the backend must be told to write BRAINSTORM_PUBLISH_LOCAL_ONLY=false');
});

test('#2: start fresh keeps the brain\'s earlier choice, read before its .env is deleted', async () => {
  const ctx = setup();
  await ctx.brains.create(A, 'avi', { publishOutside: true });
  await ctx.idle();
  ctx.saved.avi = 'false';
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  await ctx.brains.startFresh(A, 'avi');
  await ctx.idle();
  assert.deepEqual(ctx.calls.slice(-2), ['purge avi', 'create avi']);
  assert.equal(createdWith(ctx), 'false', 'start fresh must carry over the value its .env held before the purge');
});

test('#2: start fresh on a brain whose .env had no line creates it local-only', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  await ctx.brains.startFresh(A, 'avi');
  await ctx.idle();
  assert.deepEqual(ctx.calls.slice(-2), ['purge avi', 'create avi']);
  assert.equal(createdWith(ctx), 'true');
});

test('#2: retry of a brain that never ran keeps its first choice, though Retry sends no box', async () => {
  const ctx = setup({ failing: { create: true } });
  await ctx.brains.create(A, 'avi', { publishOutside: true });
  await ctx.idle();
  ctx.saved.avi = 'false';
  ctx.fail.create = false;
  await ctx.brains.create(A, 'avi');
  await ctx.idle();
  assert.deepEqual(ctx.calls, ['create avi', 'purge avi', 'create avi']);
  assert.equal(createdWith(ctx), 'false', 'a retry must carry over the value its .env held before the purge');
});
