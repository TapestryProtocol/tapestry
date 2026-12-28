'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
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

function setup({ config = {}, failing = {}, disk = 100, log = () => {}, readPublish, readAccessAnswer = () => ({ ok: false, reason: 'no answer' }) } = {}) {
  const calls = [];
  const args = [];
  const saved = {};
  const fail = { ...failing };
  const verb = (name) => async (arg) => {
    const slug = typeof arg === 'string' ? arg : arg.slug;
    calls.push(`${name} ${slug ?? arg}`);
    args.push([name, arg]);
    if (fail[`${name} ${slug}`] || fail[name]) throw new Error(`${name} went wrong`);
  };
  const purge = verb('purge');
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
    readPublishLocalOnly: (slug) => (readPublish ? readPublish(slug) : (saved[slug] ?? null)),
    readReadAccess: async (slug) => {
      calls.push(`readReadAccess ${slug}`);
      return readAccessAnswer(slug);
    },
  };
  const regFile = path.join(tempDir(), 'registry.json');
  const registry = createRegistry({ file: regFile });
  const queue = createQueue();
  let now = T0;
  let liveConfig = {
    baseDomain: 'tapestry.test', imageTag: 'dogfood', graceDays: 7, maxBrainsPerOwner: 3, maxBrainsTotal: 3, minFreeDiskGb: 10,
    allowlist: [{ pubkey: A, label: 'Ana' }, { pubkey: B, label: 'Bo' }], ...config,
  };
  const brains = createBrains({
    registry, backend, queue,
    getConfig: () => liveConfig,
    freeDiskGb: async () => disk,
    now: () => now,
    log,
  });
  return {
    brains, registry, regFile, calls, args, saved, fail, queue, containers,
    setConfig: (next) => { liveConfig = { ...liveConfig, ...next }; },
    advance: (ms) => { now += ms; }, idle: () => brains.idle(),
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
  assert.deepEqual(ctx.calls, ['create avi', 'readReadAccess avi', 'purge avi', 'create avi']);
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
  assert.deepEqual(ctx.calls, ['create avi', 'readReadAccess avi', 'destroy avi']);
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
  assert.deepEqual(ctx.calls, ['pullImages sha-abc', 'readReadAccess one', 'restore one', 'readReadAccess two', 'restore two']);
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
  assert.deepEqual(ctx.calls, ['pullImages sha-abc', 'readReadAccess one', 'restore one', 'readReadAccess two', 'restore two']);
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
  const ctx = setup({ readAccessAnswer: () => ({ ok: true, mode: 'private', source: 'default' }) });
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
  const ctx = setup({ readAccessAnswer: () => ({ ok: true, mode: 'private', source: 'default' }) });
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

/** The choices the backend's create was handed, the last time it was called. */
const createdChoices = (ctx) => ctx.args.filter(([name]) => name === 'create').at(-1)?.[1]?.choices;
const createdWith = (ctx) => createdChoices(ctx)?.publishLocalOnly;

test('#2 AC1: a launch that does not ask to publish outside creates a local-only brain', async () => {
  const ctx = setup();
  await launched(ctx);
  assert.equal(createdWith(ctx), 'true', 'the record must hold publishLocalOnly=true');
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
  assert.equal(createdWith(ctx), 'false', 'the record must hold publishLocalOnly=false');
});

test('#3: start fresh keeps the brain\'s earlier choice from its record', async () => {
  const ctx = setup();
  await ctx.brains.create(A, 'avi', { publishOutside: true });
  await ctx.idle();
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  await ctx.brains.startFresh(A, 'avi');
  await ctx.idle();
  assert.deepEqual(ctx.calls.slice(-2), ['purge avi', 'create avi']);
  assert.equal(createdWith(ctx), 'false', 'start fresh must render from the record, not from .env');
});

test('#3: start fresh on a local-only brain keeps it local-only from its record', async () => {
  const ctx = setup();
  await launched(ctx);
  await ctx.brains.destroy(A, 'avi');
  await ctx.idle();
  await ctx.brains.startFresh(A, 'avi');
  await ctx.idle();
  assert.deepEqual(ctx.calls.slice(-2), ['purge avi', 'create avi']);
  assert.equal(createdWith(ctx), 'true');
});

test('#3: retry of a brain that never ran keeps its first choice from its record', async () => {
  const ctx = setup({ failing: { create: true } });
  await ctx.brains.create(A, 'avi', { publishOutside: true });
  await ctx.idle();
  ctx.fail.create = false;
  await ctx.brains.create(A, 'avi');
  await ctx.idle();
  assert.deepEqual(ctx.calls, ['create avi', 'readReadAccess avi', 'purge avi', 'create avi']);
  assert.equal(createdWith(ctx), 'false', 'a retry must render from the record, not from .env');
});

// brains-launcher #3: the registry holds each brain's choices (ADR brains-launcher/0003).

const { createComposeBackend } = require('../backends/compose');
const { parseEnv } = require('../lib/render');
const BRAIN_TEMPLATE = fs.readFileSync(path.join(__dirname, '../../templates/brain.compose.yml'), 'utf8');

function setupWithCompose({ config = {}, failing = {}, log = () => {}, readPublishOverride, readAccessBody = () => { throw new Error('the brain is down'); }, freeDiskGb = async () => 100 } = {}) {
  const brainsDir = tempDir();
  const regFile = path.join(tempDir(), 'registry.json');
  const registry = createRegistry({ file: regFile });
  const calls = [];
  const run = async (file, argv, options) => {
    if (!options || !options.timeout) throw new Error('missing timeout');
    const line = [file, ...argv].join(' ');
    calls.push(line);
    if (line.includes('/api/read-access')) return { stdout: JSON.stringify(readAccessBody()), stderr: '' };
    if (failing.purge && line.endsWith(' down -v')) throw new Error('stopped after the volumes went');
    if (failing.curl && line.includes('/api/ready')) throw new Error('not ready');
    if (line.startsWith('docker inspect')) return { stdout: 'cid-1\n', stderr: '' };
    if (line.startsWith('docker image inspect')) return { stdout: `${BUILD1}\n`, stderr: '' };
    return { stdout: '', stderr: '' };
  };
  const realBackend = createComposeBackend({
    brainsDir, caddyContainer: 'edge-caddy', template: BRAIN_TEMPLATE,
    getConfig: () => ({
      baseDomain: 'tapestry.test', image: 'img', searchImage: 'search', imageTag: 'dogfood',
      neo4jHeapMb: 512, neo4jCacheMb: 256, neo4jTxMaxMb: 256, readyTimeoutSeconds: 0.05, readyPollSeconds: 0,
      ...config,
    }),
    run, sleep: async () => {},
  });
  const backend = readPublishOverride ? { ...realBackend, readPublishLocalOnly: readPublishOverride } : realBackend;
  let now = T0;
  const brains = createBrains({
    registry, backend, queue: createQueue(),
    getConfig: () => ({
      baseDomain: 'tapestry.test', imageTag: 'dogfood', graceDays: 7, maxBrainsPerOwner: 10, maxBrainsTotal: 10, minFreeDiskGb: 1,
      allowlist: [{ pubkey: A, label: 'Ana' }, { pubkey: B, label: 'Bo' }], ...config,
    }),
    freeDiskGb,
    now: () => now,
    log,
  });
  return { brains, backend, registry, regFile, brainsDir, calls, advance: (ms) => { now += ms; }, idle: () => brains.idle() };
}

const envOf = (brainsDir, slug) => parseEnv(fs.readFileSync(path.join(brainsDir, slug, '.env'), 'utf8'));

test('a launch records private and writes it to .env', async () => {
  const ctx = setupWithCompose();
  await ctx.brains.create(A, 'one');
  await ctx.idle();
  const rec = ctx.registry.find('one');
  assert.deepEqual(rec.choices, {
    readAccess: 'private',
    leftPublicByUpgrade: null,
    closedByUpgrade: null,
    publishLocalOnly: 'true',
    firmware: 'v1',
  });
  assert.equal(rec.startedReadAccess, 'private');
  const env = envOf(ctx.brainsDir, 'one');
  assert.equal(env.BRAINSTORM_READ_ACCESS, 'private');
  assert.equal(env.BRAINSTORM_READ_ACCESS_LEFT_PUBLIC, '');
  assert.equal(env.BRAINSTORM_PUBLISH_LOCAL_ONLY, 'true');
});

test('update, restore and a retry that keeps the data write what the record holds, and a brain that starts over writes private', async () => {
  const variants = [
    ['private', { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', publishLocalOnly: 'true', firmware: 'v1' }],
    ['public with date', { readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' }],
    ['publish outside', { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'false', firmware: 'v1' }],
  ];
  const paths = ['create', 'retry-never-ran', 'start-fresh', 'owner-restore', 'retry-ran', 'roll'];
  for (const [label, choices] of variants) {
    for (const p of paths) {
      const ctx = setupWithCompose();
      const slug = 'one';
      const startsOver = p === 'retry-never-ran' || p === 'start-fresh';
      const want = startsOver
        ? { ...choices, readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null }
        : choices;
      const checkEnv = () => {
        const env = envOf(ctx.brainsDir, slug);
        assert.equal(env.BRAINSTORM_READ_ACCESS, want.readAccess, `${label} / ${p}`);
        assert.equal(env.BRAINSTORM_READ_ACCESS_LEFT_PUBLIC, want.leftPublicByUpgrade ?? '', `${label} / ${p}`);
        assert.equal(env.BRAINSTORM_PUBLISH_LOCAL_ONLY, want.publishLocalOnly, `${label} / ${p}`);
      };
      if (p === 'create') {
        await ctx.brains.create(A, slug, { publishOutside: choices.publishLocalOnly === 'false' });
        await ctx.idle();
        if (choices.readAccess === 'public') {
          ctx.registry.patch(slug, { choices });
          await ctx.brains.roll('dogfood');
        }
        checkEnv();
        continue;
      } else if (p === 'retry-never-ran') {
        ctx.registry.add({ slug, ownerPubkey: A, status: 'failed', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: 'e', everRunning: false, choices });
        await ctx.brains.create(A, slug);
        await ctx.idle();
      } else {
        await ctx.brains.create(A, slug);
        await ctx.idle();
        ctx.registry.patch(slug, { choices });
        if (p === 'start-fresh') {
          await ctx.brains.destroy(A, slug);
          await ctx.idle();
          await ctx.brains.startFresh(A, slug);
          await ctx.idle();
        } else if (p === 'owner-restore') {
          await ctx.brains.destroy(A, slug);
          await ctx.idle();
          await ctx.brains.restore(A, slug);
          await ctx.idle();
        } else if (p === 'retry-ran') {
          ctx.registry.transition(slug, 'failed', { lastError: 'e' });
          await ctx.brains.create(A, slug);
          await ctx.idle();
        } else if (p === 'roll') {
          await ctx.brains.roll('dogfood');
        }
      }
      checkEnv();
      assert.deepEqual(ctx.registry.find(slug).choices, want, `${label} / ${p} record`);
    }
  }
});

test('an old record in each status becomes private, dated, with its publish setting', () => {
  const logs = [];
  const ctx = setup({
    config: { keepPublicAtUpgrade: [] },
    log: (m) => logs.push(m),
    readPublish: (slug) => {
      if (slug === 's-true') return 'true';
      if (slug === 's-false') return 'false';
      if (slug === 's-odd') return 'custom';
      if (slug === 's-missing') return null;
      if (slug === 's-unreadable') throw new Error('EACCES');
      return null;
    },
  });
  const mk = (slug, status) => ctx.registry.add({
    slug, ownerPubkey: A, status, imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: status !== 'creating',
  });
  mk('s-true', 'running');
  mk('s-false', 'stopped');
  mk('s-odd', 'failed');
  mk('s-missing', 'creating');
  mk('s-unreadable', 'running');
  mk('already', 'running');
  const existingChoices = { readAccess: 'public', leftPublicByUpgrade: '2026-12-01', closedByUpgrade: null, publishLocalOnly: 'false', firmware: 'v1' };
  ctx.registry.patch('already', { choices: existingChoices });
  ctx.registry.add({ slug: 'gone', ownerPubkey: A, status: 'destroyed', imageTag: 'dogfood', createdAt: 't', destroyedAt: 't', reapAfter: null, lastError: null, everRunning: true });

  ctx.brains.adoptOldRecords();
  const day = new Date(T0).toISOString().slice(0, 10);
  for (const [slug, expectedPub] of [['s-true', 'true'], ['s-false', 'false'], ['s-odd', 'custom'], ['s-missing', 'true'], ['s-unreadable', 'true']]) {
    const rec = ctx.registry.find(slug);
    assert.deepEqual(rec.choices, {
      readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: day, publishLocalOnly: expectedPub, firmware: 'v1',
    }, slug);
  }
  assert.deepEqual(ctx.registry.find('already').choices, existingChoices, 'existing choices must be untouched');
  assert.equal(ctx.registry.list().find((r) => r.slug === 'gone').choices, undefined, 'destroyed records stay untouched');
  assert.ok(logs.some((l) => l.includes('s-unreadable')), `expected unreadable brain logged: ${JSON.stringify(logs)}`);
});

test('a second start changes no byte of the registry file', () => {
  const ctx = setup({ config: { keepPublicAtUpgrade: [] } });
  ctx.registry.add({ slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
  ctx.brains.adoptOldRecords();
  const afterFirst = fs.readFileSync(ctx.regFile, 'utf8');
  ctx.advance(DAY);
  ctx.brains.adoptOldRecords();
  assert.equal(fs.readFileSync(ctx.regFile, 'utf8'), afterFirst);
});

test('a missing, invalid or unknown keepPublicAtUpgrade stops adoption before marking any record', () => {
  // An unknown entry (including a destroyed brain) or wrong form stops adoption before marking any record.
  for (const [label, launcherJson, badEntry] of [
    ['unknown name', '{"keepPublicAtUpgrade":["ghost"]}', '"ghost"'],
    ['destroyed brain', '{"keepPublicAtUpgrade":["gone"]}', '"gone"'],
    ['wrong case', '{"keepPublicAtUpgrade":["ONE"]}', '"ONE"'],
    ['trailing space', '{"keepPublicAtUpgrade":["one "]}', '"one "'],
    ['trailing newline', '{"keepPublicAtUpgrade":["one\\n"]}', '"one\\n"'],
    ['full address', '{"keepPublicAtUpgrade":["one.tapestry.test"]}', '"one.tapestry.test"'],
  ]) {
    const ctx = setup({ config: JSON.parse(launcherJson) });
    ctx.registry.add({ slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
    ctx.registry.add({ slug: 'gone', ownerPubkey: A, status: 'destroyed', imageTag: 'dogfood', createdAt: 't', destroyedAt: 't', reapAfter: null, lastError: null, everRunning: true });
    const before = fs.readFileSync(ctx.regFile, 'utf8');
    assert.throws(
      () => ctx.brains.adoptOldRecords(),
      (err) => err.message.includes(badEntry) && err.message.includes('cli.js list'),
      label,
    );
    assert.equal(fs.readFileSync(ctx.regFile, 'utf8'), before, `${label}: no record may be marked`);
  }

  // Valid, empty and duplicate-key forms:
  for (const [label, rawJson, expectMode, expectEmptyLog] of [
    ['exact', '{"keepPublicAtUpgrade":["one"]}', 'public', false],
    ['duplicate entry', '{"keepPublicAtUpgrade":["one","one"]}', 'public', false],
    ['empty list', '{"keepPublicAtUpgrade":[]}', 'private', true],
    ['duplicate JSON key ending empty', '{"keepPublicAtUpgrade":["one"],"keepPublicAtUpgrade":[]}', 'private', true],
  ]) {
    const logs = [];
    const ctx = setup({ config: JSON.parse(rawJson), log: (m) => logs.push(m) });
    ctx.registry.add({ slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
    ctx.brains.adoptOldRecords();
    assert.equal(ctx.registry.find('one').choices.readAccess, expectMode, label);
    if (expectEmptyLog) {
      assert.ok(logs.some((l) => /keepPublicAtUpgrade.*empty/i.test(l)), `${label}: expected empty-list log in ${JSON.stringify(logs)}`);
    }
    assert.ok(logs.some((l) => l.includes('"one"') && l.includes(expectMode)), `${label}: expected per-brain log in ${JSON.stringify(logs)}`);
    assert.ok(logs.some((l) => /marking done:/i.test(l) && /\d+ private/.test(l) && /\d+ kept public/.test(l)), `${label}: expected count log in ${JSON.stringify(logs)}`);
  }

  // Missing key, wrong-case key, plural key and wrong value types stop adoption before marking any record.
  for (const [label, cfg] of [
    ['missing key', {}],
    ['wrong-case key', { KeepPublicAtUpgrade: ['one'] }],
    ['plural key', { keepPublicsAtUpgrade: ['one'] }],
    ['number in list', { keepPublicAtUpgrade: [1] }],
    ['nested list', { keepPublicAtUpgrade: [['one']] }],
    ['bare string', { keepPublicAtUpgrade: 'one' }],
    ['null', { keepPublicAtUpgrade: null }],
    ['object', { keepPublicAtUpgrade: { one: true } }],
  ]) {
    const ctx = setup({ config: cfg });
    ctx.registry.add({ slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
    const before = fs.readFileSync(ctx.regFile, 'utf8');
    assert.throws(() => ctx.brains.adoptOldRecords(), /keepPublicAtUpgrade/, label);
    assert.equal(fs.readFileSync(ctx.regFile, 'utf8'), before, `${label}: no record may be marked`);
  }
});

test('a listed name that is live and already marked is accepted, logged, and left unchanged', () => {
  const logs = [];
  const ctx = setup({ config: { keepPublicAtUpgrade: ['already'] }, log: (m) => logs.push(m) });
  const existing = { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-01', publishLocalOnly: 'true', firmware: 'v1' };
  ctx.registry.add({ slug: 'already', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true, choices: existing });
  ctx.registry.add({ slug: 'old-one', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
  ctx.brains.adoptOldRecords();
  assert.deepEqual(ctx.registry.find('already').choices, existing);
  assert.equal(ctx.registry.find('old-one').choices.readAccess, 'private');
  assert.ok(logs.some((l) => l.includes('"already"') && /already marked|unchanged/i.test(l)), JSON.stringify(logs));
  assert.ok(logs.some((l) => /marking done: 1 private, 0 kept public/.test(l)), JSON.stringify(logs));
});

test('when nothing needs marking, the keep-open list is neither read nor logged', () => {
  const logs = [];
  const ctx = setup({ config: { keepPublicAtUpgrade: 'not-a-list' }, log: (m) => logs.push(m) });
  ctx.registry.add({
    slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true,
    choices: { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
  });
  ctx.brains.adoptOldRecords();
  assert.deepEqual(logs, []);
});

test('an old record whose name is on the list becomes public, dated; no record has both dates', () => {
  const logs = [];
  const ctx = setup({
    config: { keepPublicAtUpgrade: ['one'] },
    log: (m) => logs.push(m),
    readPublish: (slug) => {
      if (slug === 'one') return 'pub-secret-one';
      if (slug === 'two') return 'pub-secret-two';
      return 'true';
    },
  });
  const mk = (slug) => ctx.registry.add({ slug, ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
  mk('one');
  mk('two');
  mk('three');
  ctx.brains.adoptOldRecords();
  const day = new Date(T0).toISOString().slice(0, 10);
  const r1 = ctx.registry.find('one').choices;
  const r2 = ctx.registry.find('two').choices;
  assert.equal(r1.readAccess, 'public');
  assert.equal(r1.leftPublicByUpgrade, day);
  assert.equal(r1.closedByUpgrade, null);
  assert.equal(r1.publishLocalOnly, 'pub-secret-one', 'a listed brain keeps its publish setting');
  assert.equal(r2.readAccess, 'private');
  assert.equal(r2.closedByUpgrade, day);
  assert.equal(r2.leftPublicByUpgrade, null);
  for (const r of [r1, r2]) assert.ok(!(r.leftPublicByUpgrade && r.closedByUpgrade));
  assert.equal(ctx.brains.list().find((b) => b.slug === 'one').leftPublicByUpgrade, day);
  assert.equal(ctx.brains.detail(A, 'one').leftPublicByUpgrade, day);
  assert.ok(logs.some((l) => /marking done: 2 private, 1 kept public/.test(l)), JSON.stringify(logs));
  assert.ok(logs.every((l) => !l.includes('pub-secret-one') && !l.includes('pub-secret-two')), JSON.stringify(logs));
});

test('the list is changed after the marking, and no record changes at the next start', () => {
  const ctx = setup({ config: { keepPublicAtUpgrade: [] } });
  ctx.registry.add({ slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
  ctx.brains.adoptOldRecords();
  const afterFirst = fs.readFileSync(ctx.regFile, 'utf8');
  ctx.setConfig({ keepPublicAtUpgrade: ['one'] });
  ctx.advance(DAY);
  ctx.brains.adoptOldRecords();
  assert.equal(ctx.registry.find('one').choices.readAccess, 'private');
  assert.equal(fs.readFileSync(ctx.regFile, 'utf8'), afterFirst);
});

test('after the marking and an update, the brain on the list starts with public and the other with private', async () => {
  const ctx = setupWithCompose({ config: { keepPublicAtUpgrade: ['keep-me'] } });
  for (const slug of ['keep-me', 'close-me']) {
    fs.mkdirSync(path.join(ctx.brainsDir, slug), { recursive: true });
    fs.writeFileSync(path.join(ctx.brainsDir, slug, '.env'), `SLUG=${slug}\nOWNER_PUBKEY=${A}\nNEO4J_PASSWORD=pw\nBRAINSTORM_PUBLISH_LOCAL_ONLY=true\n`);
    ctx.registry.add({ slug, ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
  }
  ctx.brains.adoptOldRecords();
  assert.equal(ctx.brains.list().find((b) => b.slug === 'close-me').closedByUpgradeDone, false);
  await ctx.brains.roll('dogfood');
  assert.equal(envOf(ctx.brainsDir, 'keep-me').BRAINSTORM_READ_ACCESS, 'public');
  assert.equal(envOf(ctx.brainsDir, 'close-me').BRAINSTORM_READ_ACCESS, 'private');
  assert.equal(ctx.registry.find('keep-me').startedReadAccess, 'public');
  assert.equal(ctx.registry.find('close-me').startedReadAccess, 'private');
  assert.equal(ctx.brains.list().find((b) => b.slug === 'close-me').closedByUpgradeDone, true);

  // A closed brain whose update fails keeps closedByUpgradeDone false.
  const failingCtx = setupWithCompose({ config: { keepPublicAtUpgrade: [] }, failing: { curl: true } });
  fs.mkdirSync(path.join(failingCtx.brainsDir, 'close-fail'), { recursive: true });
  fs.writeFileSync(path.join(failingCtx.brainsDir, 'close-fail/.env'), `SLUG=close-fail\nOWNER_PUBKEY=${A}\nNEO4J_PASSWORD=pw\nBRAINSTORM_PUBLISH_LOCAL_ONLY=true\n`);
  failingCtx.registry.add({ slug: 'close-fail', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
  failingCtx.brains.adoptOldRecords();
  assert.equal(failingCtx.brains.list().find((b) => b.slug === 'close-fail').closedByUpgradeDone, false);
  const failedRoll = await failingCtx.brains.roll('dogfood');
  assert.equal(failedRoll.ok, false);
  assert.equal(failingCtx.brains.list().find((b) => b.slug === 'close-fail').closedByUpgradeDone, false);
});

test('a hand edit is replaced at the next write, and the log names the line without its value', async () => {
  const ctx = setupWithCompose();
  await ctx.brains.create(A, 'one');
  await ctx.idle();
  const envFile = path.join(ctx.brainsDir, 'one/.env');
  fs.writeFileSync(envFile, fs.readFileSync(envFile, 'utf8').replace('BRAINSTORM_READ_ACCESS=private', 'BRAINSTORM_READ_ACCESS=hand-value'));
  const lines = [];
  await ctx.brains.roll('dogfood', (l) => lines.push(l));
  assert.equal(envOf(ctx.brainsDir, 'one').BRAINSTORM_READ_ACCESS, 'private');
  const brainLog = fs.readFileSync(path.join(ctx.brainsDir, 'one/create.log'), 'utf8');
  assert.match(brainLog, /BRAINSTORM_READ_ACCESS/);
  assert.ok(!brainLog.includes('hand-value'));
  assert.ok(lines.some((l) => l.includes('BRAINSTORM_READ_ACCESS') && !l.includes('hand-value')), lines.join('\n'));

  // A launcher-made change to the record is not reported as a hand edit.
  const nextChoices = { ...ctx.registry.find('one').choices, readAccess: 'public' };
  ctx.registry.patch('one', { writtenChoices: ctx.registry.find('one').choices, choices: nextChoices });
  const lines2 = [];
  await ctx.brains.roll('dogfood', (l) => lines2.push(l));
  assert.equal(envOf(ctx.brainsDir, 'one').BRAINSTORM_READ_ACCESS, 'public');
  assert.ok(!lines2.some((l) => l.includes('replaced')), lines2.join('\n'));
});

test('a settings file with Windows line ends drops one trailing CR; multiline falls back to true', async () => {
  const logs = [];
  const ctx = setupWithCompose({
    config: { keepPublicAtUpgrade: [] },
    log: (m) => logs.push(m),
    readPublishOverride: (slug) => {
      if (slug === 'crlf-false') return 'false\r';
      if (slug === 'crlf-true') return 'true\r';
      if (slug === 'trailing-space') return 'false ';
      if (slug === 'space-cr') return 'false \r';
      if (slug === 'double-cr') return 'false\r\r';
      if (slug === 'bad-pub') return 'true\rsecret-line';
      return 'true';
    },
  });
  for (const slug of ['crlf-false', 'crlf-true', 'trailing-space', 'space-cr', 'double-cr', 'bad-pub']) {
    fs.mkdirSync(path.join(ctx.brainsDir, slug), { recursive: true });
    fs.writeFileSync(path.join(ctx.brainsDir, slug, '.env'), `SLUG=${slug}\nOWNER_PUBKEY=${A}\nNEO4J_PASSWORD=pw\n`);
    ctx.registry.add({ slug, ownerPubkey: A, status: 'failed', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: 'e', everRunning: true });
  }
  ctx.brains.adoptOldRecords();
  assert.equal(ctx.registry.find('crlf-false').choices.publishLocalOnly, 'false');
  assert.equal(ctx.registry.find('crlf-true').choices.publishLocalOnly, 'true');
  assert.equal(ctx.registry.find('trailing-space').choices.publishLocalOnly, 'false ');
  assert.equal(ctx.registry.find('space-cr').choices.publishLocalOnly, 'false ');
  assert.equal(ctx.registry.find('double-cr').choices.publishLocalOnly, 'true');
  assert.equal(ctx.registry.find('bad-pub').choices.publishLocalOnly, 'true');
  assert.ok(logs.some((l) => l.includes('double-cr') && /not a single line/i.test(l)), JSON.stringify(logs));
  assert.ok(logs.some((l) => l.includes('bad-pub') && /not a single line/i.test(l) && !l.includes('secret-line')), JSON.stringify(logs));
  for (const slug of ['crlf-false', 'crlf-true', 'trailing-space', 'space-cr', 'double-cr', 'bad-pub']) {
    await ctx.brains.create(A, slug);
  }
  await ctx.idle();
  for (const slug of ['crlf-false', 'crlf-true', 'trailing-space', 'space-cr', 'double-cr', 'bad-pub']) {
    assert.equal(ctx.registry.find(slug).status, 'running', slug);
  }
});

test('Start fresh and Retry validate choices before deleting data', async () => {
  const ctx1 = setup();
  ctx1.registry.add({
    slug: 'one', ownerPubkey: A, status: 'stopped', imageTag: 'dogfood', createdAt: 't', destroyedAt: 't', reapAfter: '2099-01-01T00:00:00.000Z', lastError: null, everRunning: true,
    choices: { readAccess: 'oops', leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
  });
  await ctx1.brains.startFresh(A, 'one');
  await ctx1.idle();
  assert.deepEqual(ctx1.calls, [], 'Start fresh must not purge when choices are invalid');
  assert.equal(ctx1.registry.find('one').status, 'failed');

  const ctx2 = setup();
  ctx2.registry.add({
    slug: 'two', ownerPubkey: A, status: 'failed', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: 'e', everRunning: false,
    choices: { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true\nbad', firmware: 'v1' },
  });
  await ctx2.brains.create(A, 'two');
  await ctx2.idle();
  assert.deepEqual(ctx2.calls, [], 'Retry of never-run brain must not purge when choices are invalid');
  assert.equal(ctx2.registry.find('two').status, 'failed');
});

test('reconcile passes each brain\'s own choices and imageTag, and never marks it done', async () => {
  const ctx = setup({ config: { imageTag: 'latest-tag' } });
  const pubChoices = { readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, publishLocalOnly: 'false', firmware: 'v1' };
  const privChoices = { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', publishLocalOnly: 'true', firmware: 'v1' };
  ctx.registry.add({ slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'pinned-one', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true, choices: pubChoices });
  ctx.registry.add({ slug: 'two', ownerPubkey: A, status: 'running', imageTag: 'pinned-two', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true, choices: privChoices });
  await ctx.brains.reconcile();
  const ensureArgs = ctx.args.filter(([n]) => n === 'ensureUp').map(([, a]) => a);
  assert.equal(ensureArgs.length, 2);
  const a1 = ensureArgs.find((a) => a.slug === 'one');
  const a2 = ensureArgs.find((a) => a.slug === 'two');
  assert.deepEqual(a1.choices, pubChoices);
  assert.equal(a1.imageTag, 'pinned-one');
  assert.deepEqual(a2.choices, privChoices);
  assert.equal(a2.imageTag, 'pinned-two');
  assert.equal(ctx.brains.list().find((b) => b.slug === 'two').closedByUpgradeDone, false);
});

test('a brain that fails to get ready never leaks its password in errors, logs or detail', async () => {
  const logs = [];
  const ctx = setupWithCompose({ failing: { curl: true }, log: (m) => logs.push(m) });
  await ctx.brains.create(A, 'one');
  await ctx.idle();
  const pw1 = ctx.backend.readPassword('one');
  assert.match(pw1, /^[0-9a-f]{32}$/);
  for (const [label, text] of [
    ['create lastError', ctx.registry.find('one').lastError],
    ['create launcher log', logs.join('\n')],
    ['create detail.lastError', ctx.brains.detail(A, 'one').lastError],
    ['create detail.logTail', ctx.brains.detail(A, 'one').logTail],
  ]) {
    assert.ok(!String(text || '').includes(pw1), `${label} leaked password`);
  }

  fs.mkdirSync(path.join(ctx.brainsDir, 'two'), { recursive: true });
  const pw2 = 'deadbeef'.repeat(4);
  fs.writeFileSync(path.join(ctx.brainsDir, 'two/.env'), `SLUG=two\nOWNER_PUBKEY=${A}\nNEO4J_PASSWORD=${pw2}\nBRAINSTORM_PUBLISH_LOCAL_ONLY=true\nBRAINSTORM_READ_ACCESS=private\n`);
  ctx.registry.add({
    slug: 'two', ownerPubkey: A, status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true,
    choices: { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
  });
  const said = [];
  const res = await ctx.brains.roll('dogfood', (m) => said.push(m));
  assert.equal(res.ok, false);
  const detail = ctx.brains.detail(A, 'two');
  for (const [label, text] of [
    ['roll lastError', ctx.registry.find('two').lastError],
    ['roll output', said.join('\n')],
    ['roll launcher log', logs.join('\n')],
    ['roll detail.lastError', detail.lastError],
    ['roll detail.logTail', detail.logTail],
  ]) {
    assert.ok(!String(text || '').includes(pw2), `${label} leaked password`);
  }
});

test('upgrade marking date uses UTC even in a timezone behind UTC', () => {
  const { spawnSync } = require('node:child_process');
  const child = spawnSync(
    process.execPath,
    ['-e', `
      const path = require('node:path');
      const os = require('node:os');
      const fs = require('node:fs');
      const { createBrains } = require(${JSON.stringify(path.join(__dirname, '../lib/brains.js'))});
      const { createRegistry } = require(${JSON.stringify(path.join(__dirname, '../lib/registry.js'))});
      const { createQueue } = require(${JSON.stringify(path.join(__dirname, '../lib/queue.js'))});
      const regFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'utc-date-')), 'registry.json');
      const registry = createRegistry({ file: regFile });
      registry.add({ slug: 'one', ownerPubkey: 'a'.repeat(64), status: 'running', imageTag: 'dogfood', createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true });
      const brains = createBrains({
        registry,
        backend: { readPublishLocalOnly: () => 'true' },
        queue: createQueue(),
        getConfig: () => ({ baseDomain: 'tapestry.test', allowlist: [], keepPublicAtUpgrade: [] }),
        freeDiskGb: async () => 100,
        now: () => Date.parse('2026-12-28T01:30:00Z'),
        log: () => {},
      });
      brains.adoptOldRecords();
      process.stdout.write(registry.find('one').choices.closedByUpgrade);
    `],
    { env: { ...process.env, TZ: 'America/New_York' }, encoding: 'utf8' },
  );
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout, '2026-12-28');
});

test('a running brain is asked before an update, a destroy and a purge, from inside its container', async () => {
  const ctx = setup({ readAccessAnswer: () => ({ ok: true, mode: 'private', source: 'default' }) });
  await launched(ctx, A, 'one');
  ctx.calls.length = 0;
  await ctx.brains.roll('dogfood');
  let askIdx = ctx.calls.indexOf('readReadAccess one');
  assert.ok(askIdx > -1 && askIdx < ctx.calls.indexOf('restore one'), ctx.calls.join(', '));

  ctx.calls.length = 0;
  await ctx.brains.destroy(A, 'one');
  await ctx.idle();
  askIdx = ctx.calls.indexOf('readReadAccess one');
  assert.ok(askIdx > -1 && askIdx < ctx.calls.indexOf('destroy one'), ctx.calls.join(', '));

  // Failed brain that never ran: purge in destroy asks before purge.
  const ctx2 = setup({ failing: { create: true }, readAccessAnswer: () => ({ ok: true, mode: 'private', source: 'default' }) });
  await launched(ctx2, A, 'two');
  ctx2.calls.length = 0;
  await ctx2.brains.destroy(A, 'two');
  await ctx2.idle();
  askIdx = ctx2.calls.indexOf('readReadAccess two');
  assert.ok(askIdx > -1 && askIdx < ctx2.calls.indexOf('purge two'), ctx2.calls.join(', '));

  // Retry of a failed brain that never ran: purge in runCreate asks before purge.
  const ctx3 = setup({ failing: { create: true }, readAccessAnswer: () => ({ ok: true, mode: 'private', source: 'default' }) });
  await launched(ctx3, A, 'three');
  ctx3.calls.length = 0;
  await ctx3.brains.create(A, 'three');
  await ctx3.idle();
  askIdx = ctx3.calls.indexOf('readReadAccess three');
  assert.ok(askIdx > -1 && askIdx < ctx3.calls.indexOf('purge three'), ctx3.calls.join(', '));
});

test('the owner\'s choice, private or public, is recorded, clears both marks, and is written in the same update', async () => {
  let answer = { ok: true, mode: 'private', source: 'owner' };
  const logs = [];
  const ctx = setup({ readAccessAnswer: () => answer, log: (m) => logs.push(m) });
  ctx.registry.add({
    slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true,
    choices: { readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
  });
  await ctx.brains.roll('dogfood');
  let rec = ctx.registry.find('one');
  assert.equal(rec.choices.readAccess, 'private');
  assert.equal(rec.choices.leftPublicByUpgrade, null);
  assert.equal(rec.choices.closedByUpgrade, null);
  const restoreArg = ctx.args.find(([n, a]) => n === 'restore' && a.slug === 'one')[1];
  assert.equal(restoreArg.choices.readAccess, 'private');
  assert.equal(restoreArg.expectedChoices.readAccess, 'public', 'sync must not trigger a false hand-edit report');
  assert.ok(logs.every((l) => !l.includes('"success"')), 'raw response must never be logged');

  // Opening a closed brain also clears closedByUpgrade and shows open in list/detail.
  ctx.registry.patch('one', {
    choices: { readAccess: 'private', leftPublicByUpgrade: null, closedByUpgrade: '2026-12-27', publishLocalOnly: 'true', firmware: 'v1' },
  });
  answer = { ok: true, mode: 'public', source: 'owner' };
  await ctx.brains.roll('dogfood');
  rec = ctx.registry.find('one');
  assert.equal(rec.choices.readAccess, 'public');
  assert.equal(rec.choices.leftPublicByUpgrade, null);
  assert.equal(rec.choices.closedByUpgrade, null);
  assert.equal(ctx.brains.list().find((b) => b.slug === 'one').readAccess, 'public');

  // Owner confirming public on a marked public brain also clears the mark.
  ctx.registry.patch('one', {
    choices: { readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
  });
  await ctx.brains.roll('dogfood');
  rec = ctx.registry.find('one');
  assert.equal(rec.choices.readAccess, 'public');
  assert.equal(rec.choices.leftPublicByUpgrade, null);
});

test('an answer from another source, no answer, and an answer that makes no sense leave the record alone', async () => {
  const otherSources = ['unreadable', 'environment', 'conf', 'first-start', 'default'];
  for (const source of otherSources) {
    for (const recMode of ['private', 'public']) {
      const otherMode = recMode === 'private' ? 'public' : 'private';
      for (const ansMode of [recMode, otherMode]) {
        const ctx = setup({ readAccessAnswer: () => ({ ok: true, mode: ansMode, source }) });
        ctx.registry.add({
          slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood',
          createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true,
          choices: { readAccess: recMode, leftPublicByUpgrade: recMode === 'public' ? '2026-12-27' : null, closedByUpgrade: recMode === 'private' ? '2026-12-27' : null, publishLocalOnly: 'true', firmware: 'v1' },
        });
        const said = [];
        await ctx.brains.roll('dogfood', (m) => said.push(m));
        const rec = ctx.registry.find('one');
        assert.equal(rec.choices.readAccess, recMode, `${source}/${recMode}/${ansMode}`);
        if (ansMode !== recMode) {
          assert.ok(said.some((s) => s.includes('one') && /kept|keeping/i.test(s)), `expected diff note: ${said.join(' | ')}`);
        }
      }
    }
  }

  for (const bad of [
    { ok: false, reason: 'no answer' },
    { ok: true, mode: 'Public', source: 'owner' },
    { ok: true, mode: 'open', source: 'owner' },
    { ok: true, mode: '', source: 'owner' },
    { ok: true, mode: 1, source: 'owner' },
    { ok: true, source: 'owner' },
    { ok: true, mode: 'public', source: 'mystery' },
    { ok: true, mode: 'public' },
  ]) {
    for (const recMode of ['private', 'public']) {
      const ctx = setup({ readAccessAnswer: () => bad });
      ctx.registry.add({
        slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood',
        createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true,
        choices: { readAccess: recMode, leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
      });
      const r = await ctx.brains.roll('dogfood');
      assert.equal(r.ok, true);
      assert.equal(ctx.registry.find('one').choices.readAccess, recMode, `${JSON.stringify(bad)}/${recMode}`);
    }
  }
});

test('a brain its owner closed comes back private after a destroy and a fresh start', async () => {
  const ctx = setup({ readAccessAnswer: () => ({ ok: true, mode: 'private', source: 'owner' }) });
  ctx.registry.add({
    slug: 'one', ownerPubkey: A, status: 'running', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true,
    choices: { readAccess: 'public', leftPublicByUpgrade: '2026-12-27', closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
  });
  await ctx.brains.destroy(A, 'one');
  await ctx.idle();
  assert.equal(ctx.registry.find('one').choices.readAccess, 'private');
  assert.equal(ctx.registry.find('one').choices.leftPublicByUpgrade, null);
  await ctx.brains.startFresh(A, 'one');
  await ctx.idle();
  const createArg = ctx.args.find(([n, a]) => n === 'create' && a.slug === 'one')[1];
  assert.equal(createArg.choices.readAccess, 'private');
});

test('a stopped brain that is started fresh isn\'t asked, and starts private', async () => {
  const ctx = setup({ readAccessAnswer: () => ({ ok: true, mode: 'public', source: 'owner' }) });
  ctx.registry.add({
    slug: 'one', ownerPubkey: A, status: 'stopped', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: 't', reapAfter: '2099-01-01T00:00:00.000Z', lastError: null, everRunning: true,
    choices: { readAccess: 'public', leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' },
  });
  await ctx.brains.startFresh(A, 'one');
  await ctx.idle();
  assert.ok(!ctx.calls.includes('readReadAccess one'), `stopped brain must not be asked: ${ctx.calls.join(', ')}`);
  const createArg = ctx.args.find(([n, a]) => n === 'create' && a.slug === 'one')[1];
  assert.equal(createArg.choices.readAccess, 'private');
});

// A brain that starts over with empty data starts private, whatever its record said.

const CHOICES = { leftPublicByUpgrade: null, closedByUpgrade: null, publishLocalOnly: 'true', firmware: 'v1' };

function assertStartedPrivate(ctx, slug) {
  const rec = ctx.registry.find(slug);
  assert.equal(rec.status, 'running');
  assert.equal(rec.choices.readAccess, 'private', 'record');
  assert.equal(rec.choices.leftPublicByUpgrade, null, 'left-public mark');
  assert.equal(rec.choices.closedByUpgrade, null, 'closed mark');
  assert.equal(rec.startedReadAccess, 'private', 'what it was started with');
  const env = envOf(ctx.brainsDir, slug);
  assert.equal(env.BRAINSTORM_READ_ACCESS, 'private', '.env');
  assert.equal(env.BRAINSTORM_READ_ACCESS_LEFT_PUBLIC, '', '.env left-public mark');
}

/** Launches a brain, lets its owner open it, and has an update record that. `brain.answer` is what it says from then on. */
async function openedAndRecorded() {
  const brain = { answer: () => ({ success: true, mode: 'public', source: 'owner' }) };
  const ctx = setupWithCompose({ readAccessBody: () => brain.answer() });
  await launched(ctx, A, 'one');
  await ctx.brains.roll('dogfood');
  assert.equal(ctx.registry.find('one').choices.readAccess, 'public');
  assert.equal(envOf(ctx.brainsDir, 'one').BRAINSTORM_READ_ACCESS, 'public');
  return { ctx, brain };
}

async function destroyedAndStartedFresh(ctx) {
  await ctx.brains.destroy(A, 'one');
  await ctx.idle();
  await ctx.brains.startFresh(A, 'one');
  await ctx.idle();
}

test('a brain its owner opened and then closed starts fresh private, though it was down when it was destroyed', async () => {
  const { ctx, brain } = await openedAndRecorded();
  brain.answer = () => { throw new Error('the brain is down'); };
  await destroyedAndStartedFresh(ctx);
  assertStartedPrivate(ctx, 'one');
});

test('a brain its owner opened and then closed starts fresh private, though its last answer came from another source', async () => {
  const { ctx, brain } = await openedAndRecorded();
  brain.answer = () => ({ success: true, mode: 'private', source: 'unreadable' });
  await destroyedAndStartedFresh(ctx);
  assertStartedPrivate(ctx, 'one');
});

test('a retry of a brain that never got ready starts it private, though its record says public and it is down', async () => {
  const ctx = setupWithCompose();
  ctx.registry.add({
    slug: 'one', ownerPubkey: A, status: 'failed', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: null, reapAfter: null, lastError: 'not ready', everRunning: false,
    choices: { ...CHOICES, readAccess: 'public', leftPublicByUpgrade: '2026-12-27' },
  });
  await ctx.brains.create(A, 'one');
  await ctx.idle();
  assertStartedPrivate(ctx, 'one');
});

test('a brain its owner left open to the end still starts fresh private', async () => {
  const { ctx } = await openedAndRecorded();
  await destroyedAndStartedFresh(ctx);
  assertStartedPrivate(ctx, 'one');
});

test('one brain\'s answer never changes another brain\'s record', async () => {
  const answers = { one: { ok: true, mode: 'public', source: 'owner' }, two: { ok: false, reason: 'no answer' }, three: { ok: true, mode: 'private', source: 'owner' } };
  const ctx = setup({ readAccessAnswer: (slug) => answers[slug] });
  const before = {
    one: { ...CHOICES, readAccess: 'private' },
    two: { ...CHOICES, readAccess: 'private', closedByUpgrade: '2026-12-27' },
    three: { ...CHOICES, readAccess: 'public' },
    off: { ...CHOICES, readAccess: 'public', leftPublicByUpgrade: '2026-12-27' },
  };
  for (const [slug, choices] of Object.entries(before)) {
    ctx.registry.add({
      slug, ownerPubkey: A, status: slug === 'off' ? 'stopped' : 'running', imageTag: 'dogfood',
      createdAt: 't', destroyedAt: null, reapAfter: null, lastError: null, everRunning: true, choices,
    });
  }
  await ctx.brains.roll('dogfood');
  assert.equal(ctx.registry.find('one').choices.readAccess, 'public');
  assert.deepEqual(ctx.registry.find('two').choices, before.two);
  assert.equal(ctx.registry.find('three').choices.readAccess, 'private');
  assert.deepEqual(ctx.registry.find('off').choices, before.off);

  answers.one = { ok: true, mode: 'private', source: 'owner' };
  const others = ['two', 'three', 'off'].map((slug) => ctx.registry.find(slug));
  await ctx.brains.destroy(A, 'one');
  await ctx.idle();
  assert.equal(ctx.registry.find('one').choices.readAccess, 'private');
  assert.deepEqual(['two', 'three', 'off'].map((slug) => ctx.registry.find(slug)), others);
});

test('a retry builds from the choices as they are after the question', async () => {
  // The record's publish setting changes while the question is out, which shows which reading the retry builds from.
  const ctx = setup({
    readAccessAnswer: (slug) => {
      const { choices } = ctx.registry.find(slug);
      ctx.registry.patch(slug, { choices: { ...choices, publishLocalOnly: 'false' } });
      return { ok: true, mode: 'private', source: 'owner' };
    },
  });
  ctx.registry.add({
    slug: 'one', ownerPubkey: A, status: 'failed', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: null, reapAfter: null, lastError: 'e', everRunning: false,
    choices: { ...CHOICES, readAccess: 'public' },
  });
  await ctx.brains.create(A, 'one');
  await ctx.idle();
  assert.deepEqual(ctx.calls, ['readReadAccess one', 'purge one', 'create one']);
  assert.deepEqual(createdChoices(ctx), { ...CHOICES, readAccess: 'private', publishLocalOnly: 'false' });
  assert.equal(ctx.registry.find('one').startedReadAccess, 'private');
});

test('a sweep that deletes the data and then fails leaves a private record, and a restore that still gets in starts private', async () => {
  // The restore passes its check on the grace period, then waits for the disk check while the sweep runs.
  let diskAnswer = Promise.resolve(100);
  const failing = { purge: true };
  const ctx = setupWithCompose({ failing, freeDiskGb: () => diskAnswer });
  await launched(ctx, A, 'one');
  ctx.registry.patch('one', { choices: { ...CHOICES, readAccess: 'public', leftPublicByUpgrade: '2026-12-27' } });
  await ctx.brains.roll('dogfood');
  assert.equal(envOf(ctx.brainsDir, 'one').BRAINSTORM_READ_ACCESS, 'public');
  await ctx.brains.destroy(A, 'one');
  await ctx.idle();

  let release;
  diskAnswer = new Promise((resolve) => { release = resolve; });
  const restoring = ctx.brains.restore(A, 'one');
  ctx.advance(8 * DAY);
  assert.deepEqual(await ctx.brains.reap(), []);
  await ctx.idle();
  assert.ok(ctx.calls.some((line) => line.endsWith(' down -v')), 'the sweep reached the deletion');
  assert.equal(ctx.registry.find('one').status, 'stopped');
  assert.equal(ctx.registry.find('one').choices.readAccess, 'private', 'record after the sweep');

  release(100);
  await restoring;
  await ctx.idle();
  assertStartedPrivate(ctx, 'one');
  const afterTheSweep = ctx.brains.detail(A, 'one').logTail.split('stopped after the volumes went')[1];
  assert.ok(afterTheSweep);
  assert.doesNotMatch(afterTheSweep, /replaced BRAINSTORM_READ_ACCESS/, 'the change is not a hand edit');
});

test('a destroy with no grace period leaves a private record', async () => {
  const ctx = setup({ readAccessAnswer: () => ({ ok: true, mode: 'public', source: 'owner' }) });
  ctx.registry.add({
    slug: 'one', ownerPubkey: A, status: 'failed', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: null, reapAfter: null, lastError: 'e', everRunning: false,
    choices: { ...CHOICES, readAccess: 'public', leftPublicByUpgrade: '2026-12-27' },
  });
  await ctx.brains.destroy(A, 'one');
  await ctx.idle();
  assert.deepEqual(ctx.calls, ['readReadAccess one', 'purge one']);
  const rec = ctx.registry.list().find((r) => r.slug === 'one');
  assert.equal(rec.status, 'destroyed');
  assert.deepEqual(rec.choices, { ...CHOICES, readAccess: 'private' });
});

test('the launcher deletes a brain\'s data in one function only, which sets the record to private first', () => {
  const source = fs.readFileSync(path.join(__dirname, '../lib/brains.js'), 'utf8');
  const start = source.indexOf('async function purgeAsPrivate(');
  assert.ok(start > -1, 'purgeAsPrivate is missing');
  const body = source.slice(start, source.indexOf('\n  }\n', start));
  assert.equal(source.match(/backend\s*\??\.\s*purge\b/g).length, 1, 'every deletion goes through purgeAsPrivate');
  const recorded = body.indexOf("readAccess: 'private'");
  assert.ok(recorded > -1 && recorded < body.indexOf('backend.purge('), 'the record is set before the deletion');
});

test('a retry of a brain that answers public still starts it private, because the question comes before the rule', async () => {
  const ctx = setupWithCompose({ readAccessBody: () => ({ success: true, mode: 'public', source: 'owner' }) });
  ctx.registry.add({
    slug: 'one', ownerPubkey: A, status: 'failed', imageTag: 'dogfood',
    createdAt: 't', destroyedAt: null, reapAfter: null, lastError: 'not ready', everRunning: false,
    choices: { ...CHOICES, readAccess: 'private' },
  });
  await ctx.brains.create(A, 'one');
  await ctx.idle();
  assert.ok(ctx.calls.some((line) => line.includes('/api/read-access')), 'the brain was asked');
  assertStartedPrivate(ctx, 'one');
});

// brains-launcher #10: a new brain on firmware v2. A brain gets its firmware from the config when its data starts empty.

const TO_V2 = {
  newBrainFirmware: 'v2',
  setupWarp: 'https://files.example/firmware-slim.warp',
  setupWefts: 'meaning=https://files.example/meaning.weft',
  setupPacks: 'dogs=https://files.example/dogs.weft',
  setupTexts: 'guide=https://files.example/guide.md',
};
const TO_V1 = { ...TO_V2, newBrainFirmware: 'v1' };

function assertFirmware(ctx, slug, firmware, from = TO_V2) {
  const v2 = firmware === 'v2';
  assert.equal(ctx.registry.find(slug).choices.firmware, firmware, 'record');
  const env = envOf(ctx.brainsDir, slug);
  assert.deepEqual(Object.fromEntries(Object.entries(env).filter(([k]) => /^TAPESTRY_(FIRMWARE|SETUP_)/.test(k))), {
    TAPESTRY_FIRMWARE: firmware,
    TAPESTRY_FIRMWARE_ON_BOOT: v2 ? 'false' : 'true',
    TAPESTRY_SETUP_WARP: v2 ? from.setupWarp : '',
    TAPESTRY_SETUP_WEFTS: v2 ? from.setupWefts : '',
    TAPESTRY_SETUP_PACKS: v2 ? from.setupPacks : '',
    TAPESTRY_SETUP_TEXTS: v2 ? from.setupTexts : '',
  }, '.env');
}

test('#10: a launch takes its firmware from the config, and is v1 by default', async () => {
  const byDefault = setupWithCompose();
  await launched(byDefault, A, 'one');
  assertFirmware(byDefault, 'one', 'v1');
  assert.equal(byDefault.brains.list()[0].firmware, 'v1');
  const v2 = setupWithCompose({ config: { ...TO_V2 } });
  await launched(v2, A, 'one');
  assert.equal(v2.registry.find('one').status, 'running');
  assertFirmware(v2, 'one', 'v2');
  assert.equal(v2.brains.list()[0].firmware, 'v2');
});

test('#10: start fresh takes the firmware the config names now, in both directions', async () => {
  const config = { ...TO_V1 };
  const ctx = setupWithCompose({ config });
  await launched(ctx, A, 'one');
  assertFirmware(ctx, 'one', 'v1');
  Object.assign(config, TO_V2);
  await destroyedAndStartedFresh(ctx);
  assertFirmware(ctx, 'one', 'v2');
  Object.assign(config, TO_V1);
  await destroyedAndStartedFresh(ctx);
  assertFirmware(ctx, 'one', 'v1');
});

test('#10: a retry that deletes the data takes the firmware the config names now, and one that keeps it does not', async () => {
  const config = { ...TO_V1 };
  const failing = { curl: true };
  const ctx = setupWithCompose({ config, failing });
  await launched(ctx, A, 'one');
  assert.equal(ctx.registry.find('one').status, 'failed');
  assertFirmware(ctx, 'one', 'v1');
  Object.assign(config, TO_V2);
  failing.curl = false;
  await ctx.brains.create(A, 'one');
  await ctx.idle();
  assertFirmware(ctx, 'one', 'v2');

  Object.assign(config, TO_V1);
  ctx.registry.transition('one', 'failed', { lastError: 'roll' });
  await ctx.brains.create(A, 'one');
  await ctx.idle();
  assert.equal(ctx.registry.find('one').status, 'running');
  assertFirmware(ctx, 'one', 'v2');
});

test('#10: an update, a reconcile, a destroy and a restore leave an existing v1 brain on v1', async () => {
  const config = {};
  const ctx = setupWithCompose({ config });
  await launched(ctx, A, 'one');
  // As the launcher before this story left it: a record with no firmware, and a .env without the new lines.
  const { firmware, ...choices } = ctx.registry.find('one').choices;
  ctx.registry.patch('one', { choices });
  const envFile = path.join(ctx.brainsDir, 'one', '.env');
  fs.writeFileSync(envFile, fs.readFileSync(envFile, 'utf8').replace(/^TAPESTRY_(FIRMWARE|SETUP_\w+)=.*\n/gm, ''));
  Object.assign(config, TO_V2);
  const envIsV1 = () => {
    const env = envOf(ctx.brainsDir, 'one');
    assert.equal(env.TAPESTRY_FIRMWARE, 'v1');
    assert.equal(env.TAPESTRY_FIRMWARE_ON_BOOT, 'true');
    assert.doesNotMatch(fs.readFileSync(envFile, 'utf8'), /files\.example/);
  };
  const said = [];
  assert.equal((await ctx.brains.roll('dogfood', (m) => said.push(m))).ok, true);
  envIsV1();
  assert.ok(!said.some((m) => m.includes('replaced')), said.join('\n'));
  await ctx.brains.reconcile();
  envIsV1();
  await ctx.brains.destroy(A, 'one');
  await ctx.idle();
  await ctx.brains.restore(A, 'one');
  await ctx.idle();
  assert.equal(ctx.registry.find('one').status, 'running');
  envIsV1();
  assert.deepEqual(ctx.registry.find('one').choices, choices, 'the record is not rewritten');
});

test('#10: an update of a v2 brain writes the addresses the config holds now', async () => {
  const config = { ...TO_V2 };
  const ctx = setupWithCompose({ config });
  await launched(ctx, A, 'one');
  const moved = {
    setupWarp: 'https://files.example/2/firmware-slim.warp',
    setupWefts: 'meaning=https://files.example/2/meaning.weft',
    setupPacks: '',
    setupTexts: 'guide=https://files.example/2/guide.md',
  };
  Object.assign(config, moved);
  const said = [];
  await ctx.brains.roll('dogfood', (m) => said.push(m));
  assertFirmware(ctx, 'one', 'v2', moved);
  assert.ok(!said.some((m) => m.includes('replaced')), said.join('\n'));
});

test('#10: a hand edit of the firmware in .env is replaced from the record, with the notice', async () => {
  const ctx = setupWithCompose();
  await launched(ctx, A, 'one');
  const envFile = path.join(ctx.brainsDir, 'one', '.env');
  fs.writeFileSync(envFile, fs.readFileSync(envFile, 'utf8').replace('TAPESTRY_FIRMWARE=v1\n', 'TAPESTRY_FIRMWARE=v2\n'));
  assert.equal(envOf(ctx.brainsDir, 'one').TAPESTRY_FIRMWARE, 'v2');
  const said = [];
  await ctx.brains.roll('dogfood', (m) => said.push(m));
  assertFirmware(ctx, 'one', 'v1');
  assert.ok(said.includes('one: replaced TAPESTRY_FIRMWARE in .env from the record'), said.join('\n'));
});
