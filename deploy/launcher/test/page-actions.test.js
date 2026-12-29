'use strict';
/** Each action of the page from the press to what the page then shows, with the request that went out. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { openPage, read, ME } = require('./page-stand-in');

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const NOW = Date.parse('2026-12-28T12:00:00Z');
const OTHER = 'a'.repeat(64);
const ago = (ms) => new Date(NOW - ms).toISOString();
const brain = (slug, more = {}) => ({
  slug, ownerPubkey: ME, ownerLabel: 'Sam', status: 'running', createdAt: ago(9 * DAY), reapAfter: null, build: null,
  updatedAt: null, url: `https://${slug}.launcher.test`, phase: null, queued: false, firmware: 'v1', readAccess: 'private', ...more,
});
const launching = (slug, more) => brain(slug, { status: 'creating', phase: 'starting containers', createdAt: ago(MINUTE), ...more });
const failed = (slug, more) => brain(slug, { status: 'failed', ...more });
const stopped = (slug, more) => brain(slug, { status: 'stopped', reapAfter: ago(-2 * DAY), ...more });
const theirs = (slug, more) => brain(slug, { ownerPubkey: OTHER, ownerLabel: 'Ana', ...more });
const refuse = (status, error, message) => ({ status, body: { error, message } });
const BAD = refuse(401, 'bad-signature', 'That signature did not check out. Sign in again.');
const UNLISTED = refuse(403, 'not-allowlisted', 'This key is not on the list for this launcher.');

/** The launcher. `on` answers one call its own way: on['GET /api/brains'] = () => answer. Whoever signed is who it answers. */
function host(brains) {
  const h = { brains, on: {}, lastError: null, log: 'one line' };
  h.answer = (method, path, body, event) => {
    const you = event?.pubkey;
    const own = h.on[`${method} ${path}`];
    if (own) return own(body);
    const [, slug, what] = path.match(/^\/api\/brains(?:\/([a-z0-9-]+))?(?:\/(\w+))?$/);
    const b = h.brains.find((x) => x.slug === (slug ?? body?.slug));
    if (what === 'status') return b ? { status: 200, body: { slug, status: b.status, phase: b.phase, queued: b.queued } } : refuse(404, 'not-found', 'There is no brain by that name.');
    if (method === 'GET' && !slug) return { status: 200, body: { brains: h.brains, you } };
    if (slug && !b) return refuse(404, 'not-found', `There is no brain named ${slug}.`);
    if (b && b.ownerPubkey !== you) return refuse(403, 'not-owner', 'Only the owner of this brain can do that.');
    if (method === 'GET') return { status: 200, body: { slug, url: b.url, imageTag: 'dogfood', build: '0123456789abcdef', updatedAt: null, logTail: h.log, neo4jPassword: 'sample', lastError: h.lastError } };
    if (method === 'DELETE') { b.phase = 'destroying'; return { status: 202, body: { slug, status: b.status, phase: 'destroying' } }; }
    if (what === 'restore') { b.phase = 'restoring'; return { status: 202, body: { slug, status: 'stopped', phase: 'restoring' } }; }
    if (what === 'fresh') { Object.assign(b, { status: 'creating', phase: 'deleting the old data' }); return { status: 202, body: { slug, status: 'creating' } }; }
    if (b) Object.assign(b, { status: 'creating', phase: 'starting' }); else h.brains.push(launching(body.slug, { ownerPubkey: you, phase: 'starting', createdAt: ago(0) }));
    return { status: 202, body: { slug: body.slug, status: 'creating' } };
  };
  return h;
}
async function signedIn(brains, more = {}) {
  const h = host(brains);
  const page = openPage({ launcher: h.answer, ...more });
  await page.signIn();
  page.world.sent.length = 0; page.world.calls.length = 0; page.world.signatures = 0;
  return { h, page };
}
const row = (page, slug) => page.$(`row-${slug}`);
const text = (el) => el?.textContent ?? '(nothing)';
const alertIn = (page, slug) => text(row(page, slug)?.querySelector('[role=alert]'));
const said = (page) => text(page.$('said'));
const same = (a, b, words) => assert.ok(a === b, words ?? 'it is not the same element');
const no = async () => { throw new Error('refused'); };
async function type(page, name) { const f = page.$('slug'); f.focus(); f.value = name; f.fire('input'); await page.settle(); }
async function launch(page, name) { await type(page, name); page.$('slug').fire('keydown', { key: 'Enter' }); await page.settle(); }
async function confirm(page, slug, label = 'Destroy') { await page.press(page.button(label, row(page, slug))); await page.submit(page.one('.sheet form')); }
const sha = (body) => crypto.createHash('sha256').update(body).digest('hex');

/** One request, whole: what was asked, what was in it and what was signed for it. */
function assertSent(sent, method, path, body) {
  assert.deepEqual([sent?.method, sent?.path], [method, path]);
  assert.equal(sent.body, body === undefined ? undefined : JSON.stringify(body));
  assert.equal(sent.type, body === undefined ? undefined : 'application/json');
  assert.equal(sent.event.kind, 27235);
  assert.equal(sent.event.content, '');
  assert.equal(sent.event.created_at, Math.floor(NOW / 1000));
  const tags = [['u', `https://launcher.test${path}`], ['method', method]];
  if (body !== undefined) tags.push(['payload', sha(JSON.stringify(body))]);
  assert.deepEqual(sent.event.tags, tags);
  assert.equal(sent.event.pubkey, ME);
}

/* ── each action, from the press to the page ── */

test('#11 AC-8: Sign in signs one read of the list, and shows whose brain is whose', async () => {
  const h = host([brain('harbor'), theirs('orchard')]);
  const page = openPage({ launcher: h.answer });
  await page.signIn();
  assert.equal(page.world.sent.length, 1);
  assertSent(page.world.sent[0], 'GET', '/api/brains');
  assert.equal(text(page.$('you')), 'Signed in as Sam');
  assert.ok(page.$('brains').contains(row(page, 'harbor')) && page.$('others').contains(row(page, 'orchard')));
  assert.equal(page.seen(page.$('front')), false);
  assert.ok(page.$('who-reads-in').contains(page.one('.warning')));
  assert.equal(page.active().id, 'title');
});

test('#11 AC-8: Launch sends the name and the publish box, then clears the form and shows the new brain', async () => {
  for (const publishOutside of [true, false]) {
    const { page } = await signedIn([]);
    page.$('publish-outside').checked = publishOutside;
    await launch(page, 'second-brain');
    assert.equal(page.world.sent.length, 1);
    assertSent(page.world.sent[0], 'POST', '/api/brains', { slug: 'second-brain', publishOutside });
    assert.match(text(row(page, 'second-brain')), /second-brain\.launcher\.test.*Starting\..*<1 min.*so far/);
    assert.deepEqual([page.$('slug').value, page.$('publish-outside').checked, text(page.$('launch-button'))], ['', false, 'Launch']);
  }
});

test('#11 AC-8: Destroy asks first, then sends the delete, and the row follows it until the brain is stopped', async () => {
  const { page, h } = await signedIn([brain('harbor')]);
  await page.press(page.button('Destroy'));
  assert.equal(page.world.sent.length, 0);
  await page.submit(page.one('.sheet form'));
  assertSent(page.world.sent[0], 'DELETE', '/api/brains/harbor');
  same(page.one('.sheet'), null);
  assert.match(text(row(page, 'harbor')), /Destroying\./);
  Object.assign(h.brains[0], { status: 'stopped', phase: null, reapAfter: ago(-7 * DAY) });
  await page.pass(3500);
  assert.match(text(row(page, 'harbor')), /Stopped\. Restore within 7 days, or its data is deleted\./);
});

test('#11 AC-8: Restore sends the restore, and the row follows it until the brain runs', async () => {
  const { page, h } = await signedIn([stopped('harbor')]);
  await page.press(page.button('Restore'));
  assertSent(page.world.sent[0], 'POST', '/api/brains/harbor/restore');
  assert.match(text(row(page, 'harbor')), /Restoring\./);
  Object.assign(h.brains[0], { status: 'running', phase: null, reapAfter: null });
  await page.pass(3500);
  assert.equal(text(page.button('Destroy', row(page, 'harbor'))), 'Destroy…');
  assert.equal(row(page, 'harbor').querySelector('.btn').textContent, 'Open');
});

test('#11 AC-8: Start fresh sends nothing for a wrong name, and the start for the right one', async () => {
  const { page } = await signedIn([stopped('harbor')]);
  await page.press(page.button('Start fresh'));
  const field = page.$('type-harbor');
  for (const wrong of ['', 'harbour', 'Harbor']) { field.value = wrong; await page.submit(page.one('.sheet form')); }
  assert.equal(page.world.signatures, 0);
  assert.equal(page.world.sent.length, 0);
  field.value = 'harbor'; field.fire('input');
  await page.submit(page.one('.sheet form'));
  assertSent(page.world.sent[0], 'POST', '/api/brains/harbor/fresh');
  same(page.one('.sheet'), null);
  assert.match(text(row(page, 'harbor')), /Starting\..*<1 min/);
  await page.pass(3500);
  assert.match(text(row(page, 'harbor')), /Deleting the old data\..*<1 min/);
});

test('#11 AC-8: Retry sends the name alone', async () => {
  const { page } = await signedIn([failed('harbor')]);
  await page.press(page.button('Retry'));
  assertSent(page.world.sent[0], 'POST', '/api/brains', { slug: 'harbor' });
  assert.match(text(row(page, 'harbor')), /Starting\./);
});

test('#11 AC-8: Details and log reads that brain and shows its facts and log, and Hide details takes them away', async () => {
  const { page, h } = await signedIn([failed('harbor')]);
  Object.assign(h, { lastError: 'it broke', log: 'a log line' });
  await page.press(page.$('details-harbor'));
  assert.equal(page.world.sent.length, 1);
  assertSent(page.world.sent[0], 'GET', '/api/brains/harbor');
  const facts = Object.fromEntries(page.one('.facts2').children.map((d) => [text(d.children[0]), text(d.children[1])]));
  assert.deepEqual(facts, {
    'Last error': 'it broke', Image: 'dogfood', Build: '012345678', 'On it since': 'Not recorded yet', Neo4j: 'https://harbor.launcher.test/browser/',
    'Neo4j connect URL': 'bolt+s://harbor.launcher.test:443', 'Neo4j user': 'neo4j', 'Neo4j password': 'sample',
  });
  assert.equal(text(page.one('.log')), 'a log line');
  assert.equal(text(page.$('details-harbor')), 'Hide details');
  await page.press(page.$('details-harbor'));
  same(page.one('.log'), null);
  assert.equal(page.world.sent.length, 1);
});

test('#11 AC-8: a launch that is done says so and links to the brain, and a finished restore does not', async () => {
  const { page, h } = await signedIn([launching('harbor'), stopped('reef', { phase: 'restoring' }), theirs('orchard', { status: 'creating', phase: 'starting' })]);
  h.brains.forEach((b) => Object.assign(b, { status: 'running', phase: null, reapAfter: null }));
  await page.pass(3500);
  assert.match(said(page), /harbor is running\./);
  assert.doesNotMatch(said(page), /reef|orchard/);
  assert.equal(page.$('said').querySelector('a').href, 'https://harbor.launcher.test');
});

/* ── who may do what ── */

test('#11 AC-8: a row has only the controls its brain can take, and another person\'s row has none', async () => {
  const labels = (page, slug) => [...row(page, slug).querySelectorAll('.btn'), ...row(page, slug).querySelectorAll('.plain')].map(text);
  const cases = [
    [brain('one'), ['Open', 'Details and log', 'Destroy…']],
    [brain('one', { firmware: 'v2' }), ['Open', 'Set up page', 'Details and log', 'Destroy…']],
    [failed('one'), ['Retry', 'Details and log', 'Destroy…']],
    [stopped('one'), ['Restore', 'Start fresh…', 'Details and log']],
    [launching('one'), ['Details and log']],
    [brain('one', { phase: 'updating' }), ['Details and log']],
    [stopped('one', { phase: 'restoring' }), ['Details and log']],
    [launching('one', { queued: true }), ['Details and log']],
    ...[theirs('one'), theirs('one', { status: 'failed' }), theirs('one', { status: 'stopped', reapAfter: ago(-DAY) })].map((b) => [b, []]),
  ];
  for (const [b, want] of cases) {
    const { page } = await signedIn([b]);
    assert.deepEqual(labels(page, 'one'), want, `${b.status} ${b.phase} ${b.ownerLabel}`);
    assert.equal(page.$('others').contains(row(page, 'one')), b.ownerPubkey === OTHER);
  }
});

test('#11 AC-8: an open question goes when its brain is no longer in the state it was asked in', async () => {
  const { page, h } = await signedIn([brain('harbor'), launching('reef')]);
  await page.press(page.button('Destroy', row(page, 'harbor')));
  h.brains[0].phase = 'updating'; Object.assign(h.brains[1], { status: 'running', phase: null });
  await page.pass(3500);
  same(page.one('.sheet'), null);
});

test('#11 AC-8: who can read a brain is said on its row, and the wait for a queued one', async () => {
  const { page } = await signedIn([brain('one', { readAccess: 'public' }), stopped('two', { closedByUpgrade: '2026-12-27' }), launching('three', { queued: true }), theirs('four', { readAccess: 'public' })]);
  assert.match(text(row(page, 'one')), /Open to anyone with the address\./);
  assert.match(text(row(page, 'two')), /This brain will be set to private when it is restored\./);
  assert.match(text(row(page, 'three')), /Queued, waiting for another brain to finish\./);
  assert.match(text(row(page, 'four')), /Open to anyone with the address\./);
});

test('#11 AC-8: a name that breaks the rules, or is taken, is told so before anything is signed', async () => {
  const { page } = await signedIn([theirs('orchard')]);
  for (const [name, words] of [['', /a brain needs a name/], ['ab', /3 to 30 characters/], ['Abc', /3 to 30 characters/], ['a_c', /3 to 30/], ['-abc', /no hyphen at either end/], ['abc-', /3 to 30/], ['a'.repeat(31), /3 to 30/], ['orchard', /the name orchard is taken/]]) {
    await launch(page, name);
    assert.match(text(page.$('launch-error')), words, name);
    assert.equal(page.$('slug').ariaInvalid, 'true');
  }
  assert.equal(page.world.signatures, 0);
  await launch(page, 'a'.repeat(30));
  assert.equal(page.world.sent[0].method, 'POST');
});

test('#11 AC-8: a key that is not on the list gets its own screen, with the key, its focus and a button that copies it', async () => {
  const h = host([]); h.on['GET /api/brains'] = () => UNLISTED;
  const page = openPage({ launcher: h.answer });
  await page.signIn();
  assert.ok(page.seen(page.$('not-listed')) && !page.seen(page.$('signed-out')) && !page.seen(page.$('signed-in')));
  assert.equal(text(page.$('key')), ME);
  assert.ok(page.$('not-listed').contains(page.active()));
  assert.match(text(page.active()), /This key is not on the list for this launcher\./);
  await page.press(page.$('copy-key'));
  assert.equal(page.world.copied, ME);
  assert.equal(text(page.$('copy-key')), 'Copied');
});

/* ── finding 1: signatures the person did not start, and signatures that come late ── */

test('#11 AC-9: a read of the list that nobody pressed for says what the signature is for while it waits', async () => {
  const { page, h } = await signedIn([launching('harbor')]);
  const open = page.hang();
  Object.assign(h.brains[0], { status: 'running', phase: null });
  await page.pass(3100);
  assert.equal(open.length, 1);
  await page.pass(500);
  assert.equal(text(page.$('list-wait')), 'Waiting for your extension to sign, so this page can read the list again.');
  open[0].ok(); await page.settle();
  assert.equal(text(page.$('list-wait')), '');
});

test('#11 AC-9: brains that settle one after another ask for one signature, and one that settles during a read gets another read', async () => {
  const { page, h } = await signedIn([launching('one'), launching('two'), launching('three')]);
  const open = page.hang();
  Object.assign(h.brains[0], { status: 'running', phase: null }); await page.pass(3100);
  Object.assign(h.brains[1], { status: 'running', phase: null }); await page.pass(3100);
  assert.equal(open.length, 1);
  let answer; h.on['GET /api/brains'] = () => new Promise((ok) => { answer = ok; });
  open[0].ok(); await page.settle();
  Object.assign(h.brains[2], { status: 'running', phase: null, firmware: 'v2' }); await page.pass(3100);
  const old = structuredClone(h.brains); old[2].firmware = 'v1';
  delete h.on['GET /api/brains'];
  answer({ status: 200, body: { brains: old, you: ME } }); await page.settle();
  assert.equal(open.length, 2);
  open[1].ok(); await page.settle();
  assert.match(text(row(page, 'three')), /Set up page/);
});

test('#11 AC-9: a signature that took over a minute is not sent, and each action says so and offers itself again by name', async () => {
  const cases = [
    [failed('harbor'), (p) => p.press(p.button('Retry')), 'Sign again to retry harbor', 'POST /api/brains', 'nothing changed'],
    [stopped('harbor'), (p) => p.press(p.button('Restore')), 'Sign again to restore harbor', 'POST /api/brains/harbor/restore', 'nothing changed'],
    [brain('harbor'), (p) => confirm(p, 'harbor'), 'Sign again to destroy harbor', 'DELETE /api/brains/harbor', 'nothing changed'],
    [stopped('harbor'), async (p) => { await p.press(p.button('Start fresh')); p.$('type-harbor').value = 'harbor'; await p.submit(p.one('.sheet form')); }, 'Sign again to start harbor fresh', 'POST /api/brains/harbor/fresh', 'nothing changed'],
    [brain('harbor'), (p) => p.press(p.$('details-harbor')), 'Sign again for the details of harbor', 'GET /api/brains/harbor', 'the details are not shown'],
  ];
  for (const [b, press, label, call, not] of cases) {
    const { page } = await signedIn([b]);
    const open = page.hang();
    await press(page); page.sleep(61 * 1000);
    open[0].ok(); await page.settle();
    assert.equal(page.world.sent.length, 0, call);
    assert.equal(alertIn(page, 'harbor'), `Signing took longer than the minute the launcher allows, so ${not}.`);
    const again = page.button(label);
    assert.ok(again, label);
    page.world.sign = async (e) => e;
    await page.press(again);
    assert.equal(`${page.world.sent[0].method} ${page.world.sent[0].path}`, call);
    assert.equal(alertIn(page, 'harbor'), '(nothing)');
    assert.ok(row(page, 'harbor').contains(page.active()), 'the focus stays in the row');
  }
});

test('#11 AC-9: a late signature for a launch, for the list and for signing in each say what to press', async () => {
  const { page, h } = await signedIn([launching('reef')]);
  let open = page.hang();
  await launch(page, 'second-brain'); page.sleep(61 * 1000); open[0].ok(); await page.settle();
  assert.equal(text(page.$('launch-error')), 'Signing took longer than the minute the launcher allows, so nothing was launched. Press Launch second-brain to sign again.');
  assert.equal(text(page.$('launch-button')), 'Launch second-brain');
  open = page.hang();
  Object.assign(h.brains[0], { status: 'running', phase: null });
  await page.pass(3100); page.sleep(61 * 1000); open[0].ok(); await page.settle();
  assert.match(text(page.$('list-trouble')), /Signing took longer than the minute the launcher allows, so the list was not read again\. The rows below may be out of date\.Read the list again/);

  const door = openPage({ launcher: h.answer }); open = door.hang();
  await door.signIn(); door.sleep(61 * 1000); open[0].ok(); await door.settle();
  assert.equal(text(door.$('sign-in-error')), 'Signing took longer than the minute the launcher allows, so you are not signed in. Press Sign in to sign again.');
});

test('#11 AC-9: when the launcher does not accept a signature, the clock is named only if that answer shows it to be wrong', async () => {
  const REFUSED = 'The launcher did not accept the signature, so nothing changed.';
  for (const [seconds, words] of [
    [0, ''], [-30, ''], [60, ''], [-60, ''], [61, '1 minute behind'], [-61, '1 minute ahead of'], [89, '1 minute behind'], [90, '2 minutes behind'], [-7 * 60, '7 minutes ahead of'], [7 * 60, '7 minutes behind'],
  ]) {
    const { page, h } = await signedIn([failed('harbor')]);
    h.on['POST /api/brains'] = () => ({ ...BAD, date: page.world.now + seconds * 1000 });
    await page.press(page.button('Retry'));
    assert.equal(alertIn(page, 'harbor'), words ? `${REFUSED} The clock on this device is ${words} the launcher's. Set it and try again.` : `${REFUSED} Try again.`, `${seconds} seconds`);
  }
  // Nothing the time of signing or of the answer did is put on the clock.
  const { page, h } = await signedIn([failed('harbor')]);
  const open = page.hang(); let answer; h.on['POST /api/brains'] = () => new Promise((ok) => { answer = ok; });
  await page.press(page.button('Retry')); await page.pass(59 * 1000); open[0].ok(); await page.settle();
  const date = page.world.now; page.sleep(10 * MINUTE); answer({ ...BAD, date }); await page.settle();
  assert.equal(alertIn(page, 'harbor'), `${REFUSED} Try again.`);
  await page.press(page.button('Retry')); open[1].ok(); await page.settle();
  page.sleep(10 * MINUTE); answer({ ...BAD, date: page.world.now }); await page.settle();
  assert.equal(alertIn(page, 'harbor'), `${REFUSED} Try again.`, 'dated at the end of a long way');
  const odd = await signedIn([failed('harbor')]);
  odd.h.on['POST /api/brains'] = () => ({ ...BAD, date: NaN });
  await odd.page.press(odd.page.button('Retry'));
  assert.equal(alertIn(odd.page, 'harbor'), `${REFUSED} Try again.`, 'an answer without a date');
});

/** A launcher with a clock of its own, which checks the time in each signature as lib/nip98.js does. */
function strict(brains, wrong) {
  const h = host(brains); let page;
  const clock = () => page.world.now - wrong.by;
  page = openPage({ launcher: (method, path, body, event) => {
    const fresh = !event || Math.abs(clock() / 1000 - event.created_at) <= 60;
    return { ...(fresh ? h.answer(method, path, body, event) : BAD), date: clock() };
  } });
  const setClock = () => { page.setClock(-wrong.by); wrong.by = 0; };
  return { h, page, setClock };
}
const OWN_DATE = (page) => async (e) => ({ ...e, created_at: Math.floor(page.world.now / 1000) });

test('#11 AC-9: after "Set it and try again" the next press works, at the front door and on a row, for both kinds of extension', async () => {
  for (const by of [7 * MINUTE, -7 * MINUTE]) {
    for (const own of [false, true]) {
      const side = by > 0 ? 'ahead of' : 'behind';
      const wrong = { by };
      const { page, setClock } = strict([failed('harbor')], wrong);
      if (own) page.world.sign = OWN_DATE(page);
      await page.signIn();
      assert.equal(text(page.$('sign-in-error')), `The launcher did not accept the signature, so you are not signed in. The clock on this device is 7 minutes ${side} the launcher's. Set it and try again.`);
      setClock();
      await page.signIn();
      assert.ok(page.seen(page.$('signed-in')), 'signed in at the first press after the clock was set');

      // Later the clock goes wrong again.
      page.setClock(by); wrong.by = by;
      await page.press(page.button('Retry'));
      assert.equal(alertIn(page, 'harbor'), `The launcher did not accept the signature, so nothing changed. The clock on this device is 7 minutes ${side} the launcher's. Set it and try again.`);
      setClock(); page.world.sent.length = 0;
      await page.press(page.button('Retry'));
      assert.equal(page.world.sent[0].method, 'POST');
      assert.equal(page.world.sent[0].event.created_at, Math.floor(page.world.now / 1000));
      assert.equal(alertIn(page, 'harbor'), '(nothing)');
      assert.match(text(row(page, 'harbor')), /Starting\./);
    }
  }
});

test('#11 AC-9: how long signing took is not read from the clock, so setting the clock meanwhile is not "took longer"', async () => {
  for (const by of [7 * MINUTE, -7 * MINUTE]) {
    const { page } = await signedIn([failed('harbor')]);
    const open = page.hang();
    await page.press(page.button('Retry')); page.setClock(by); open[0].ok(); await page.settle();
    assert.equal(page.world.sent.length, 0);
    assert.equal(alertIn(page, 'harbor'), 'The time in the signature is not this device\'s time, so it was not sent and nothing changed. Try again.');
    page.world.sign = async (e) => e;
    await page.press(page.button('Retry'));
    assert.equal(page.world.sent[0].method, 'POST');

    const own = await signedIn([failed('harbor')]);
    const asked = own.page.hang();
    await own.page.press(own.page.button('Retry')); own.page.sleep(60 * 1000 + 1); own.page.setClock(by);
    asked[0].ok({ ...asked[0].e, created_at: Math.floor(own.page.world.now / 1000) }); await own.page.settle();
    assert.match(alertIn(own.page, 'harbor'), /^Signing took longer than the minute/);
    assert.equal(own.page.world.sent.length, 0);
  }
});

test('#11 AC-9: each wait is about its own call', async () => {
  const { page, h } = await signedIn([failed('harbor'), launching('reef')]);
  h.on['POST /api/brains'] = () => new Promise(() => {});
  await page.press(page.button('Retry')); await page.pass(500);
  assert.equal(text(row(page, 'harbor').querySelector('.wait')), 'Waiting for the launcher to answer.');
  page.hang(); Object.assign(h.brains[1], { status: 'running', phase: null }); await page.pass(3500);
  assert.equal(text(row(page, 'harbor').querySelector('.wait')), 'Waiting for the launcher to answer.');
  assert.match(text(page.$('list-wait')), /^Waiting for your extension/);
});

test('#11 AC-9: a read of the list that fails asks for no second signature by itself', async () => {
  const { page, h } = await signedIn([launching('one'), launching('two')]);
  let answer; h.on['GET /api/brains'] = () => new Promise((ok) => { answer = ok; });
  Object.assign(h.brains[0], { status: 'running', phase: null }); await page.pass(3100);
  Object.assign(h.brains[1], { status: 'running', phase: null }); await page.pass(3100);
  answer(refuse(500, 'server-error', 'Something went wrong on the launcher.')); await page.settle();
  assert.equal(page.world.signatures, 1);
  assert.ok(page.button('Read the list again'));
});

/* ── findings 2, 3 and 14: a message lives as long as it is true ── */

test('#11 AC-10: "is busy" goes when the brain is idle', async () => {
  const { page, h } = await signedIn([brain('harbor')]);
  h.brains[0].phase = 'updating'; h.on['DELETE /api/brains/harbor'] = () => refuse(409, 'busy', 'harbor is busy. Wait for it to finish.');
  await confirm(page, 'harbor');
  assert.equal(alertIn(page, 'harbor'), 'harbor is busy. Wait for it to finish.');
  h.brains[0].phase = null; page.world.sign = no;
  await page.pass(3500);
  assert.equal(alertIn(page, 'harbor'), '(nothing)', 'without a signature too');
});

test('#11 AC-10: "is busy" for a brain that is idle by the time the list is read becomes what is true', async () => {
  const { page, h } = await signedIn([brain('harbor')]);
  h.on['DELETE /api/brains/harbor'] = () => refuse(409, 'busy', 'harbor is busy. Wait for it to finish.');
  await confirm(page, 'harbor');
  assert.equal(alertIn(page, 'harbor'), 'harbor was busy, so nothing changed. Try again.');
});

test('#11 AC-10: "is busy" stays while the status cannot be read, and the next list says what is true', async () => {
  const { page, h } = await signedIn([brain('harbor'), launching('reef')]);
  h.on['DELETE /api/brains/harbor'] = () => refuse(409, 'busy', 'harbor is busy. Wait for it to finish.');
  h.on['GET /api/brains/harbor/status'] = () => null;
  await confirm(page, 'harbor');
  assert.equal(alertIn(page, 'harbor'), 'harbor is busy. Wait for it to finish.');
  Object.assign(h.brains[1], { status: 'running', phase: null }); await page.pass(3500);
  assert.equal(alertIn(page, 'harbor'), 'harbor was busy, so nothing changed. Try again.');
});

test('#11 AC-10: what a good read of the list settles goes with it, in a row and at the name', async () => {
  for (const answer of [null, refuse(500, 'server-error', 'Something went wrong on the launcher.'), UNLISTED, BAD]) {
    const { page, h } = await signedIn([failed('harbor'), launching('reef')]);
    h.on['POST /api/brains'] = () => answer;
    await page.press(page.button('Retry'));
    await launch(page, 'second-brain');
    assert.notEqual(alertIn(page, 'harbor'), '(nothing)');
    assert.notEqual(text(page.$('launch-error')), '');
    Object.assign(h.brains[1], { status: 'running', phase: null });
    await page.pass(3500);
    assert.equal(alertIn(page, 'harbor'), '(nothing)');
    // Nobody knew whether these two were launched, so the list's answer is said.
    const unsure = !answer || answer.status === 500;
    assert.equal(text(page.$('launch-error')), unsure ? 'second-brain is not on the list, so it was not launched. Press Launch second-brain to try again.' : '');
    assert.equal(page.$('slug').value, 'second-brain');
  }
});

test('#11 AC-10: a read that went out before the failure does not settle it', async () => {
  const { page, h } = await signedIn([failed('harbor'), launching('reef')]);
  let answer; h.on['GET /api/brains'] = () => new Promise((ok) => { answer = ok; });
  Object.assign(h.brains[1], { status: 'running', phase: null });
  await page.pass(3100);
  h.on['POST /api/brains'] = () => null;
  await page.press(page.button('Retry'));
  answer({ status: 200, body: { brains: h.brains, you: ME } }); await page.settle();
  assert.match(alertIn(page, 'harbor'), /harbor may have changed/);
});

test('#11 AC-10: a refusal about the state goes when the state does, and a full server\'s when any brain changes', async () => {
  const { page, h } = await signedIn([failed('harbor'), launching('reef')]);
  page.world.sign = no;
  await page.press(page.button('Retry'));
  Object.assign(h.brains[1], { phase: 'something else' }); await page.pass(3500);
  assert.match(alertIn(page, 'harbor'), /The extension did not sign/);
  page.world.sign = async (e) => e; h.brains[0].status = 'running'; h.brains[1].phase = null; h.brains[1].status = 'running';
  await page.pass(3500);
  assert.equal(alertIn(page, 'harbor'), '(nothing)');

  const full = await signedIn([stopped('harbor'), launching('reef')]);
  full.h.on['POST /api/brains/harbor/restore'] = () => refuse(409, 'total-cap', 'This box is full.');
  await full.page.press(full.page.button('Restore'));
  assert.equal(alertIn(full.page, 'harbor'), 'This box is full.');
  Object.assign(full.h.brains[1], { status: 'stopped', phase: null, reapAfter: ago(-DAY) });
  await full.page.pass(3500);
  assert.equal(alertIn(full.page, 'harbor'), '(nothing)');
});

test('#11 AC-10: a refusal of the state is still there after the read that follows it', async () => {
  const { page, h } = await signedIn([brain('harbor')]);
  h.on['DELETE /api/brains/harbor'] = () => { Object.assign(h.brains[0], { status: 'stopped', reapAfter: ago(-DAY) }); return refuse(409, 'wrong-state', 'harbor is stopped, so it cannot be destroyed now.'); };
  await confirm(page, 'harbor');
  assert.equal(alertIn(page, 'harbor'), 'harbor is stopped, so it cannot be destroyed now.');
  assert.match(text(row(page, 'harbor')), /Restore within 1 day/);
});

test('#11 AC-10: leaving the name field keeps what the launcher said about it, and typing clears it', async () => {
  for (const [answer, words] of [[refuse(400, 'reserved-slug', '"api" is reserved. Pick another name.'), /"api" is reserved/], [null, /api may have been launched\. Reload the page to check\./]]) {
    const { page, h } = await signedIn([]);
    h.on['POST /api/brains'] = () => answer;
    await launch(page, 'api');
    page.$('slug').fire('change');
    assert.match(text(page.$('launch-error')), words);
    await type(page, 'apis');
    assert.equal(text(page.$('launch-error')), '');
  }
});

test('#11 AC-10: a refusal whose row goes is said outside the rows', async () => {
  const { page, h } = await signedIn([brain('harbor'), brain('reef')]);
  h.brains.shift();
  await confirm(page, 'harbor');
  same(row(page, 'harbor'), null);
  assert.match(said(page), /There is no brain named harbor\./);
  await page.press(page.button('Close', page.$('said')));
  assert.equal(said(page), '');
  assert.equal(page.active().id, 'yours-title');
});

/* ── findings 4, 5, 6 and 17: what is true of the brain ── */

test('#11 AC-11: a Destroy that fails on the launcher says so, and that the brain is still there', async () => {
  for (const [start, by] of [[brain('harbor'), 'poll'], [failed('harbor'), 'poll'], [brain('harbor'), 'list']]) {
    const { page, h } = await signedIn([start]);
    await confirm(page, 'harbor');
    h.brains[0].phase = null;
    if (by === 'list') { h.on['GET /api/brains/harbor/status'] = () => null; h.brains.push(launching('reef')); await launch(page, 'third'); Object.assign(h.brains.find((b) => b.slug === 'third'), { status: 'running', phase: null }); await page.pass(3500); } else await page.pass(3500);
    assert.equal(alertIn(page, 'harbor'), 'harbor was not destroyed. It is still on this server, though it may not open. Details and log shows the launcher\'s error, if there is one.');
    assert.ok(page.button('Destroy', row(page, 'harbor')));
  }
  const { page, h } = await signedIn([brain('harbor')]);
  await confirm(page, 'harbor');
  Object.assign(h.brains[0], { status: 'stopped', phase: null, reapAfter: ago(-7 * DAY) });
  await page.pass(3500);
  assert.equal(alertIn(page, 'harbor'), '(nothing)');
});

test('#11 AC-11: past the time to restore, the row says so and has no Restore, also when that time comes while the page is open', async () => {
  const over = /Stopped\. It can no longer be restored\. Its data is deleted at the next daily clean-up\./;
  const { page } = await signedIn([stopped('harbor', { reapAfter: ago(1000), closedByUpgrade: '2026-12-27' }), stopped('reef', { reapAfter: ago(-MINUTE) }), theirs('orchard', { status: 'stopped', reapAfter: ago(1000) })]);
  assert.match(text(row(page, 'harbor')), over);
  assert.doesNotMatch(text(row(page, 'harbor')), /0 days|left|when it is restored/);
  same(page.$('restore-harbor'), null);
  assert.ok(page.$('fresh-harbor'));
  assert.match(text(row(page, 'orchard')), /Stopped\. Its data is deleted at the next daily clean-up\./);
  assert.match(text(row(page, 'reef')), /Restore within 1 minute,/);
  assert.ok(page.$('restore-reef'));
  await page.pass(MINUTE + 6000);
  assert.match(text(row(page, 'reef')), over);
  same(page.$('restore-reef'), null);
});

test('#11 AC-11: the Destroy question promises a restore only if there is room', async () => {
  for (const b of [brain('harbor'), failed('harbor')]) {
    const { page } = await signedIn([b]);
    await page.press(page.button('Destroy'));
    assert.match(text(page.one('.sheet')), /its data is kept for some days, and this page shows how many are left\. In that time you can restore it, if there is room for it\./i);
  }
});

test('#11 AC-11: open details say when they are from before a change, and can be read again', async () => {
  const { page, h } = await signedIn([launching('harbor')]);
  h.log = 'first'; await page.press(page.$('details-harbor'));
  h.brains[0].phase = 'waiting'; await page.pass(3500);
  same(page.$('reread-harbor'), null);
  h.log = 'second'; h.lastError = 'it broke'; Object.assign(h.brains[0], { status: 'failed', phase: null });
  await page.pass(3500);
  assert.match(text(row(page, 'harbor')), /harbor has changed since these details were read\./);
  await page.press(page.button('Read the details again'));
  assert.equal(text(page.one('.log')), 'second');
  assert.match(text(page.one('.facts2')), /it broke/);
  same(page.$('reread-harbor'), null);
});

test('#11 AC-11: what the launcher takes closes the details that were open', async () => {
  const { page } = await signedIn([failed('harbor')]);
  await page.press(page.$('details-harbor'));
  await page.press(page.button('Retry'));
  same(page.one('.log'), null);
});

test('#11 AC-11: a running brain that waits to be destroyed is drawn as there, and a queued launch as not there', async () => {
  const { page } = await signedIn([brain('harbor', { queued: true, phase: 'destroying' }), launching('reef', { queued: true }), stopped('attic')]);
  assert.deepEqual(['harbor', 'reef', 'attic'].map((s) => row(page, s).className), ['brain', 'brain gone', 'brain gone']);
  const drawn = () => page.$('yours').querySelector('.loom').innerHTML;
  assert.equal(drawn().match(/class="slab part"/g)?.length, 1, 'Linen tints the start of the one that is there');
  page.document.documentElement.dataset.skin = '1';
  await page.press(page.$('details-attic'));
  assert.equal(drawn().match(/class="slab white"/g)?.length, 1, 'Kilim draws a bar for it');
});

/* ── findings 7, 8, 12 and 15: focus and typing ── */

test('#11 AC-12: closing the toast gives the focus to the brain it was about', async () => {
  const { page, h } = await signedIn([launching('harbor')]);
  Object.assign(h.brains[0], { status: 'running', phase: null });
  await page.pass(3500);
  await page.press(page.button('Close', page.$('said')));
  assert.equal(said(page), '');
  assert.equal(page.active().id, 'brain-harbor');
});

test('#11 AC-12: a launch that is taken leaves the focus and the text with someone who types the next name', async () => {
  const { page } = await signedIn([]);
  const open = page.hang();
  await launch(page, 'first-one');
  await type(page, 'sec');
  page.world.sign = async (e) => e; open[0].ok(); await page.settle();
  assert.equal(page.active().id, 'slug');
  assert.equal(page.$('slug').value, 'sec');
  assert.ok(row(page, 'first-one'));
  await page.pass(3500);
  assert.equal(page.active().id, 'slug');
});

test('#11 AC-12: while its brain waits for a signature, a question\'s own button says that it does nothing', async () => {
  const { page } = await signedIn([brain('harbor')]);
  await page.press(page.button('Destroy'));
  const yes = page.one('.sheet').querySelector('.btn');
  const open = page.hang();
  await page.press(page.$('details-harbor'));
  assert.equal(yes.ariaDisabled, 'true');
  await page.submit(page.one('.sheet form'));
  assert.equal(open.length, 1);
  assert.ok(page.one('.sheet'));
  open[0].ok(); await page.settle();
  same(page.one('.sheet').querySelector('.btn'), yes);
  assert.equal(yes.ariaDisabled, null);
});

test('#11 AC-12: a pasted name loses its spaces and line breaks, and never its last letter', async () => {
  const name = 'abcdefghijklmnopqrstuvwxyz1234';
  const { page } = await signedIn([]);
  assert.equal(page.$('slug').hasAttribute('maxlength'), false);
  for (const pasted of [`\n${name}`, ` ${name}`, `${name}\n`, `${name}  `, `\t${name}\r\n`]) { await type(page, pasted); assert.equal(page.$('slug').value, name); }
  assert.equal(text(page.$('launch-button')), `Launch ${name}`);
});

test('#11 AC-12: the name field says it is one line', () => {
  assert.ok(/<textarea id="slug"[^>]* aria-multiline="false"/.test(read('index.html')));
});

/* ── finding 9: a read that never answers ── */

test('#11 AC-13: a status read that hangs, fails or is not JSON stops neither the others nor the next ones', async () => {
  for (const answer of [() => new Promise(() => {}), () => null, () => ({ status: 200 }), () => ({ status: 500 })]) {
    const { page, h } = await signedIn([launching('harbor'), launching('reef')]);
    h.on['GET /api/brains/harbor/status'] = answer;
    h.brains[1].phase = 'nearly there';
    await page.pass(20 * 1000);
    assert.match(text(row(page, 'reef')), /Nearly there\./);
    delete h.on['GET /api/brains/harbor/status'];
    h.brains[0].phase = 'back again';
    await page.pass(12 * 1000);
    assert.match(text(row(page, 'harbor')), /Back again\./);
  }
});

test('#11 AC-13: a signed call that is never answered is given up, and says that the launcher may still have done it', async () => {
  const { page, h } = await signedIn([failed('harbor')]);
  h.on['POST /api/brains'] = () => new Promise(() => {});
  await page.press(page.button('Retry'));
  await page.pass(31 * 1000);
  assert.equal(alertIn(page, 'harbor'), 'The launcher did not answer in time. harbor may have changed. Reload the page to check.');
  assert.equal(page.button('Retry').ariaDisabled, null);
});

/* ── the guards against an older answer ── */

test('#11 AC-13: a list that was asked for before an action does not undo what the action shows', async () => {
  const { page, h } = await signedIn([stopped('harbor'), launching('reef')]);
  const old = structuredClone(h.brains);
  let answer; h.on['GET /api/brains'] = () => new Promise((ok) => { answer = ok; });
  Object.assign(h.brains[1], { status: 'running', phase: null });
  await page.pass(3100);
  await page.press(page.button('Restore'));
  assert.match(text(row(page, 'harbor')), /Restoring\./);
  delete h.on['GET /api/brains'];
  const seen = []; const push = h.answer; page.world.launcher = (m, p, b) => { if (m === 'GET' && p === '/api/brains') seen.push(text(row(page, 'harbor'))); return push(m, p, b); };
  answer({ status: 200, body: { brains: old, you: ME } }); await page.settle();
  assert.equal(seen.length, 1, 'the list is read once more');
  assert.match(seen[0], /Restoring\./, 'the older list was not shown');
  assert.match(text(row(page, 'harbor')), /Restoring\./);
});

test('#11 AC-13: a status that was asked for before an action does not undo what the action shows', async () => {
  const { page, h } = await signedIn([brain('harbor', { phase: 'updating' }), failed('reef')]);
  let answer; h.on['GET /api/brains/harbor/status'] = () => new Promise((ok) => { answer = ok; });
  await page.pass(3100);
  page.world.sign = async (e) => { if (e.tags[1][1] === 'GET') throw new Error('no'); return e; };
  await page.press(page.button('Retry', row(page, 'reef')));
  answer({ status: 200, body: { slug: 'harbor', status: 'running', phase: 'an older phase', queued: false } }); await page.settle();
  assert.doesNotMatch(text(row(page, 'harbor')), /An older phase/);
});

test('#11 AC-13: a refusal asks for no second signature, unless only the list can tell what the brain is now', async () => {
  const WRONG = refuse(409, 'wrong-state', 'No.');
  for (const [answer, reads, now] of [[BAD, 0], [UNLISTED, 0], [refuse(500, 'server-error', 'No.'), 0], [null, 0], [WRONG, 0], [refuse(404, 'not-found', 'There is no brain named harbor.'), 0], [refuse(403, 'not-owner', 'Only the owner of this brain can do that.'), 1], [WRONG, 1, { status: 'stopped', reapAfter: ago(-DAY) }], [WRONG, 0, { status: 'failed' }]]) {
    const { page, h } = await signedIn([brain('harbor')]);
    h.on['DELETE /api/brains/harbor'] = () => { Object.assign(h.brains[0], now); return answer; };
    await confirm(page, 'harbor');
    assert.equal(page.world.calls.filter((c) => c === 'GET /api/brains').length, reads, JSON.stringify([answer, now]));
    assert.equal(page.world.signatures, 1 + reads);
  }
});

/* ── findings 10 and 11: whose brain, and who is signed in ── */

test('#11 AC-10: a brain that is someone else\'s by now moves to the others, and the page says why nothing changed', async () => {
  const { page, h } = await signedIn([brain('harbor'), brain('reef')]);
  Object.assign(h.brains[0], { ownerPubkey: OTHER, ownerLabel: 'Ana' });
  await confirm(page, 'harbor');
  assert.ok(page.$('others').contains(row(page, 'harbor')));
  assert.equal(row(page, 'harbor').querySelectorAll('button').length, 0);
  assert.match(said(page), /harbor: Only the owner of this brain can do that\./);
});

test('#11 AC-9: an extension that never answers lets go after a minute, and each action says so and offers itself again', async () => {
  const cases = [
    [failed('harbor'), (p) => p.press(p.button('Retry')), 'Sign again to retry harbor', 'nothing changed'],
    [brain('harbor'), (p) => confirm(p, 'harbor'), 'Sign again to destroy harbor', 'nothing changed'],
    [brain('harbor'), (p) => p.press(p.$('details-harbor')), 'Sign again for the details of harbor', 'the details are not shown'],
  ];
  for (const [b, press, label, not] of cases) {
    const { page } = await signedIn([b]);
    const open = page.hang();
    await press(page); await page.pass(60 * 1000);
    assert.equal(page.$('details-harbor').ariaDisabled, 'true', 'a signature is good for the whole minute');
    await page.pass(1000);
    assert.equal(alertIn(page, 'harbor'), `Your extension did not answer within a minute, so ${not}.`);
    assert.equal(page.$('details-harbor').ariaDisabled, null);
    open[0].ok(); await page.settle();
    assert.equal(page.world.sent.length, 0, 'the late answer is not used');
    page.world.sign = async (e) => e;
    await page.press(page.button(label));
    assert.equal(page.world.sent.length > 0, true);
    assert.equal(alertIn(page, 'harbor'), '(nothing)');
  }
});

test('#11 AC-9: a read of the list, a launch and a sign-in that never get a signature lock nothing', async () => {
  const { page, h } = await signedIn([brain('harbor'), launching('reef')]);
  page.hang(); Object.assign(h.brains[1], { status: 'running', phase: null });
  await page.pass(3100); await page.pass(61 * 1000);
  assert.equal(text(page.$('list-wait')), '');
  assert.match(text(page.$('list-trouble')), /Your extension did not answer within a minute, so the list was not read again\. The rows below may be out of date\./);
  await launch(page, 'second-brain'); await page.pass(61 * 1000);
  assert.equal(text(page.$('launch-error')), 'Your extension did not answer within a minute, so nothing was launched. Press Launch second-brain to sign again.');
  page.world.sign = async (e) => e;
  await page.press(page.button('Read the list again'));
  assert.equal(text(page.$('list-trouble')), '');

  const door = openPage({ launcher: h.answer }); door.hang();
  await door.signIn(); await door.pass(61 * 1000);
  assert.equal(text(door.$('sign-in-error')), 'Your extension did not answer within a minute, so you are not signed in. Press Sign in to sign again.');
  door.world.sign = async (e) => e; await door.signIn();
  assert.ok(door.seen(door.$('signed-in')));
});

test('#11 AC-9: a signature goes out up to 60 seconds after its date, and not later', async () => {
  for (const [age, goes] of [[45, true], [59, true], [60, true], [61, false]]) {
    const { page } = await signedIn([failed('harbor')]);
    let open = page.hang();
    await page.press(page.button('Retry')); page.sleep(age * 1000); open[0].ok(); await page.settle();
    assert.equal(page.world.calls.includes('POST /api/brains'), goes, `${age} seconds after the page asked`);
    // The launcher goes by the date in the event, so an extension that puts its own date in has a minute from that.
    const own = await signedIn([failed('harbor')]);
    open = own.page.hang();
    await own.page.press(own.page.button('Retry')); own.page.sleep(30 * 1000);
    open[0].ok({ ...open[0].e, created_at: Math.floor(own.page.world.now / 1000) - age }); await own.page.settle();
    assert.equal(own.page.world.calls.includes('POST /api/brains'), goes, `an extension's own date ${age} seconds back`);
  }
});

test('#11 AC-9: every signature is dated by this device\'s clock when the page asks, whatever an answer said before', async () => {
  for (const ahead of [40, -40, 7 * 60]) {
    const h = host([failed('harbor')]);
    const page = openPage({ launcher: (...a) => ({ ...h.answer(...a), date: page.world.now - ahead * 1000 }) });
    await page.signIn(); await page.pass(5000);
    await page.press(page.button('Retry'));
    assert.equal(page.world.sent.find((x) => x.method === 'POST').event.created_at, Math.floor(page.world.now / 1000));
  }
});

test('#11 AC-9: what is not a signed event counts as not signed, and nothing is sent', async () => {
  const good = { id: '1'.repeat(64), pubkey: ME, sig: '2'.repeat(128), kind: 27235, created_at: NOW / 1000, tags: [], content: '' };
  for (const given of [null, undefined, 'yes', {}, { ...good, sig: undefined }, { ...good, pubkey: undefined }, { ...good, pubkey: 'npub1' }, { ...good, created_at: undefined }]) {
    const { page } = await signedIn([failed('harbor')]);
    page.world.raw = true; page.world.sign = async () => given;
    await page.press(page.button('Retry'));
    assert.equal(alertIn(page, 'harbor'), 'The extension did not sign, so nothing changed. Try again.', JSON.stringify(given));
    assert.equal(page.world.sent.length, 0);
  }
});

/* ── messages that end with their cause, and answers that never came ── */

test('#11 AC-10: a full server\'s refusal stays until there is one brain fewer', async () => {
  const CAP = 'You already have 3 brains, which is the limit per person. Destroy one first.';
  for (const [error, change, gone] of [
    ['owner-cap', (b) => Object.assign(b[2], { status: 'running', phase: null }), false],
    ['owner-cap', (b) => Object.assign(b[3], { status: 'stopped', phase: null, reapAfter: ago(-DAY) }), false],
    ['owner-cap', (b) => Object.assign(b[2], { status: 'stopped', phase: null, reapAfter: ago(-DAY) }), true],
    ['total-cap', (b) => Object.assign(b[2], { status: 'failed', phase: null }), false],
    ['total-cap', (b) => Object.assign(b[3], { status: 'stopped', phase: null, reapAfter: ago(-DAY) }), true],
    ['disk-floor', (b) => Object.assign(b[3], { status: 'stopped', phase: null, reapAfter: ago(-DAY) }), false],
    ['disk-floor', (b) => b.splice(3, 1), true],
  ]) {
    const { page, h } = await signedIn([brain('one'), stopped('two'), launching('three'), theirs('four', { status: 'creating', phase: 'x' })]);
    h.on['POST /api/brains'] = h.on['POST /api/brains/two/restore'] = () => refuse(409, error, CAP);
    await launch(page, 'second-brain');
    await page.press(page.button('Restore'));
    change(h.brains);
    await page.pass(3500);
    assert.equal(text(page.$('launch-error')), gone ? '' : CAP, `${error} at the name`);
    assert.equal(alertIn(page, 'two'), gone ? '(nothing)' : CAP, `${error} on a row`);
  }
});

test('#11 AC-10: a full server\'s refusal also ends when the list was out of date as it came', async () => {
  const CAP = 'You already have 3 brains, which is the limit per person. Destroy one first.';
  const { page, h } = await signedIn([brain('one'), launching('reef')]);
  h.brains.push(brain('two')); // made elsewhere, so the page has not seen it
  h.on['POST /api/brains'] = () => refuse(409, 'owner-cap', CAP);
  await launch(page, 'second-brain');
  Object.assign(h.brains[1], { status: 'running', phase: null }); await page.pass(3500);
  assert.ok(row(page, 'two'));
  assert.equal(text(page.$('launch-error')), CAP);
  delete h.on['POST /api/brains'];
  h.on['DELETE /api/brains/two'] = () => { Object.assign(h.brains[2], { status: 'stopped', phase: null, reapAfter: ago(-DAY) }); return { status: 202, body: { slug: 'two', status: 'stopped' } }; };
  await confirm(page, 'two');
  assert.equal(text(page.$('launch-error')), '');
});

test('#11 AC-10: "may have been launched" stays until a list read answers it, either way', async () => {
  const MAYBE = 'The launcher did not answer in time. second-brain may have been launched. Reload the page to check.';
  const cases = [
    [null, 'second-brain is not on the list, so it was not launched. Press Launch second-brain to try again.', 'second-brain'],
    [launching('second-brain'), '', ''],
    [theirs('second-brain'), 'Needs a change: the name second-brain is taken. A name stays taken until its data is deleted.', 'second-brain'],
  ];
  for (const [there, words, left] of cases) {
    const { page, h } = await signedIn([launching('reef'), launching('attic')]);
    h.on['POST /api/brains'] = () => new Promise(() => {});
    h.on['GET /api/brains/second-brain/status'] = () => null;
    await launch(page, 'second-brain'); await page.pass(30 * 1000);
    assert.equal(text(page.$('launch-error')), MAYBE);
    page.world.sign = no; Object.assign(h.brains[0], { status: 'running', phase: null }); await page.pass(3500);
    assert.equal(text(page.$('launch-error')), MAYBE, 'a read that failed answers nothing');
    page.world.sign = async (e) => e; if (there) h.brains.push(there);
    Object.assign(h.brains[1], { status: 'running', phase: null }); await page.pass(3500);
    assert.equal(text(page.$('launch-error')), words);
    assert.equal(page.$('slug').value, left);
  }
});

test('#11 AC-10: a launch that was taken though its answer never came is found, and shown', async () => {
  const { page, h } = await signedIn([]);
  h.on['POST /api/brains'] = (body) => { h.brains.push(launching(body.slug)); return new Promise(() => {}); };
  await launch(page, 'second-brain'); await page.pass(30 * 1000);
  assert.equal(text(page.$('launch-error')), '');
  assert.match(text(row(page, 'second-brain')), /Starting containers\./);
  assert.equal(page.$('slug').value, '');
});

test('#11 AC-10: an action that was taken though its answer never came is found before it is offered again', async () => {
  const { page, h } = await signedIn([failed('harbor', { createdAt: ago(DAY) })]);
  h.on['POST /api/brains'] = () => { Object.assign(h.brains[0], { status: 'creating', phase: 'starting' }); return new Promise(() => {}); };
  await page.press(page.button('Retry')); await page.pass(30 * 1000);
  same(page.button('Retry'), undefined);
  assert.equal(alertIn(page, 'harbor'), '(nothing)');
  assert.match(text(row(page, 'harbor')), /Starting\..*<1 min.*so far/);
  assert.equal(page.world.signatures, 1, 'the page asks the status, which needs no signature');
  Object.assign(h.brains[0], { status: 'running', phase: null }); await page.pass(3500);
  assert.match(said(page), /harbor is running\./);

  const gone = await signedIn([failed('harbor')]);
  gone.h.on['DELETE /api/brains/harbor'] = () => { gone.h.brains.length = 0; return null; };
  await confirm(gone.page, 'harbor');
  same(row(gone.page, 'harbor'), null);
  assert.equal(said(gone.page), '');
});

test('#11 AC-10: Retry of a brain that is no longer failed does not say that the name is taken', async () => {
  const { page, h } = await signedIn([failed('harbor')]);
  h.on['POST /api/brains'] = () => { h.brains[0].status = 'running'; return refuse(409, 'slug-taken', 'The name harbor is taken. A name stays taken until its data is deleted.'); };
  await page.press(page.button('Retry'));
  assert.equal(alertIn(page, 'harbor'), 'harbor had already changed, so Retry did nothing.');
  assert.ok(page.$('destroy-harbor'));
});

test('#11 AC-13: an answer whose body stops half way is not an empty answer', async () => {
  const { page, h } = await signedIn([brain('harbor'), launching('reef')]);
  h.on['GET /api/brains/harbor'] = () => ({ status: 200, body: new Promise(() => {}) });
  await page.press(page.$('details-harbor')); await page.pass(31 * 1000);
  assert.equal(alertIn(page, 'harbor'), 'The launcher did not answer in time. The details are not shown. Try again.');
  h.on['GET /api/brains/reef/status'] = () => ({ status: 200, body: new Promise(() => {}) });
  await page.pass(12 * 1000);
  assert.match(text(row(page, 'reef')), /Starting containers\./);
});

test('#11 AC-11: details that cannot be read are not shown as empty ones', async () => {
  const { page, h } = await signedIn([brain('harbor')]);
  h.on['GET /api/brains/harbor'] = () => ({ status: 200 });
  await page.press(page.$('details-harbor'));
  assert.equal(alertIn(page, 'harbor'), 'The launcher\'s answer could not be read, so the details are not shown. Try again.');
  same(page.one('.log'), null);
});

test('#11 AC-11: a Destroy that fails on another person\'s brain is not reported here', async () => {
  const { page, h } = await signedIn([brain('harbor'), theirs('orchard', { phase: 'destroying' })]);
  h.brains[1].phase = null;
  await page.pass(3500);
  assert.doesNotMatch(text(page.$('signed-in')) + said(page), /was not destroyed/);
});

test('#11 AC-8: every link that opens a new tab keeps this page out of its reach', async () => {
  const { page, h } = await signedIn([brain('harbor', { firmware: 'v2' }), launching('reef'), theirs('orchard')]);
  Object.assign(h.brains[1], { status: 'running', phase: null }); await page.pass(3500);
  const links = page.all('a').filter((a) => a.target === '_blank');
  assert.ok(links.length >= 6);
  links.forEach((a) => assert.match(a.rel, /noopener/, text(a)));
});

/* ── AC-14: another key ends the session ── */

const SHORT = `${OTHER.slice(0, 8)}…`;
const NEXT = 'Press Sign in to go on with the key your extension uses now.';
const unsent = (what) => `Your extension signed with another key, ${SHORT}, so you are signed out here. That signature was not sent, so ${what}.`;
const UNSURE = `The launcher's answer came back under another key, ${SHORT}, so you are signed out here, and this page does not know whether what you asked for was done.`;
/** The front door, with its notice, and nothing of the first key's. */
function assertEnded(page, happened) {
  assert.equal(text(page.$('ended')), `${happened} ${NEXT}`);
  assert.equal(page.active().id, 'ended');
  assert.ok(page.seen(page.$('ended')) && page.seen(page.$('sign-in')) && page.seen(page.one('.warning')));
  assert.equal(page.seen(page.$('signed-in')), false);
  assert.equal(text(page.$('you')), 'Signed out');
  for (const id of ['brains', 'others', 'said', 'list-wait', 'list-trouble', 'launch-error', 'launch-wait', 'sign-in-wait', 'sign-in-error']) assert.equal(text(page.$(id)), '', id);
  same(page.one('.log'), null); same(page.one('.sheet'), null);
  assert.deepEqual([page.$('slug').value, page.$('namein').dataset.value, page.$('publish-outside').checked, text(page.$('launch-button'))], ['', '', false, 'Launch']);
  assert.equal(page.$('launch-button').ariaDisabled, null); assert.equal(page.$('sign-in').ariaDisabled, null);
  assert.equal(page.world.storage.size, 0);
  const left = page.document.body.querySelectorAll('*').flatMap((el) => [text(el), ...el.attributes.map((a) => a.value)]).join(' ');
  const known = happened.includes('attic') ? /sample|Sam\b|reef|c{8}/ : happened.includes('harbor') ? /sample|Sam\b|reef|attic|c{8}/ : /sample|Sam\b|harbor|reef|attic|c{8}/;
  assert.doesNotMatch(left, known);
}
/** Signed in with everything of the first key's open: details, a question, a message, a refused launch and a kept start. */
async function busyPage() {
  const { page, h } = await signedIn([brain('harbor'), launching('reef'), stopped('attic'), failed('wren'), theirs('orchard')]);
  await page.press(page.button('Retry'));
  h.on['GET /api/brains/wren/status'] = () => ({ status: 200, body: { slug: 'wren', status: 'creating', phase: 'starting', queued: false } });
  await page.press(page.$('details-harbor'));
  await page.press(page.$('destroy-harbor'));
  h.on['POST /api/brains/attic/restore'] = () => refuse(409, 'owner-cap', 'You already have 3 brains, which is the limit per person. Destroy one first.');
  await page.press(page.button('Restore'));
  h.on['POST /api/brains'] = () => refuse(409, 'owner-cap', 'You already have 3 brains, which is the limit per person. Destroy one first.');
  await launch(page, 'third-one');
  assert.ok(page.one('.log') && page.one('.sheet') && alertIn(page, 'attic') !== '(nothing)' && text(page.$('launch-error')) && page.world.storage.size);
  delete h.on['POST /api/brains'];
  page.world.sent.length = 0; page.world.calls.length = 0;
  return { page, h };
}

/** Every signed call the page makes, with what it says when nothing came of it. The launch has a name in the field, and Destroy its question open. */
const EVERY = [
  ['launch', (p) => launch(p, 'new-one'), 'new-one was not launched'],
  ['destroy', (p) => confirm(p, 'harbor'), 'harbor was not destroyed'],
  ['restore', (p) => p.press(p.button('Restore', row(p, 'attic'))), 'attic was not restored'],
  ['start fresh', async (p) => { await p.press(p.button('Start fresh', row(p, 'attic'))); p.$('type-attic').value = 'attic'; await p.submit(p.$('type-attic').closest('form')); }, 'attic was not started fresh'],
  ['retry', (p) => p.press(p.button('Retry', row(p, 'heron'))), 'heron was not retried'],
  ['details', (p) => p.press(p.button('Details', row(p, 'reef'))), 'the details of reef were not read'],
  ['list', async (p, h) => { Object.assign(h.brains[1], { status: 'running', phase: null }); await p.pass(3500); }, 'the list was not read'],
];
const signedCalls = (page) => page.world.sent.filter((x) => x.event).length;
test('#11 AC-14: a signature by another key is never sent, and ends the session, for every signed call', async () => {
  for (const [name, press, undone] of EVERY) {
    const { page, h } = await signedIn([brain('harbor'), launching('reef'), stopped('attic'), failed('heron')]);
    page.world.key = OTHER;
    await press(page, h);
    assert.equal(signedCalls(page), 0, name);
    assert.equal(text(page.$('ended')), `${unsent(undone)} ${NEXT}`, name);
    if (['launch', 'destroy', 'list'].includes(name)) assertEnded(page, unsent(undone));
    const { signatures } = page.world; const calls = page.world.calls.length;
    await page.pass(10 * MINUTE);
    assert.deepEqual([page.world.calls.length, page.world.signatures], [calls, signatures], 'no timer goes on, and nobody is signed in by itself');
  }
});

test('#11 AC-14: a signature by another key that came late, or is not what was asked for, ends the session as well', async () => {
  const late = await busyPage(); const open = late.page.hang(); late.page.world.key = OTHER;
  await late.page.submit(late.page.one('.sheet form')); late.page.sleep(61 * 1000); open[0].ok(); await late.page.settle();
  assertEnded(late.page, unsent('harbor was not destroyed'));
  const odd = await busyPage(); odd.page.world.key = OTHER; odd.page.world.sign = async (e) => ({ ...e, kind: 1 });
  await odd.page.submit(odd.page.one('.sheet form'));
  assertEnded(odd.page, unsent('harbor was not destroyed'));
  assert.equal(signedCalls(late.page) + signedCalls(odd.page), 0);
});

test('#11 AC-14: an answer under another key than the one that signed ends the session, and the page says that it does not know', async () => {
  const { page, h } = await signedIn([launching('harbor')]);
  h.on['GET /api/brains'] = () => ({ status: 200, body: { brains: h.brains, you: OTHER } });
  Object.assign(h.brains[0], { status: 'running', phase: null });
  await page.pass(3500);
  assertEnded(page, UNSURE);

  const act = await busyPage();
  act.h.on['DELETE /api/brains/harbor'] = () => ({ status: 202, body: { slug: 'harbor', status: 'running', phase: 'destroying', you: OTHER } });
  await act.page.submit(act.page.one('.sheet form'));
  assertEnded(act.page, UNSURE);
});

test('#11 AC-9: an event that is not what the page asked for is not sent', async () => {
  const tag = (e, name, value) => ({ ...e, tags: e.tags.map((t) => (t[0] === name ? [name, value] : t)) });
  const without = (e, name) => ({ ...e, tags: e.tags.filter((t) => t[0] !== name) });
  const odd = [
    (e) => ({ ...e, kind: 1 }), (e) => ({ ...e, tags: undefined }), (e) => ({ ...e, tags: [null] }),
    (e) => tag(e, 'u', 'https://launcher.test/api/brains/other'), (e) => without(e, 'u'),
    (e) => tag(e, 'method', 'GET'), (e) => without(e, 'method'),
    (e) => tag(e, 'payload', '0'.repeat(64)), (e) => without(e, 'payload'),
    // The launcher goes by the first tag of a name.
    (e) => ({ ...e, tags: [['u', 'https://launcher.test/api/brains/other'], ...e.tags] }), (e) => ({ ...e, tags: [['method', 'GET'], ...e.tags] }),
  ];
  for (const change of odd) {
    const { page } = await signedIn([failed('harbor')]);
    page.world.sign = async (e) => change(e);
    await page.press(page.button('Retry'));
    assert.equal(page.world.sent.length, 0, String(change));
    assert.equal(alertIn(page, 'harbor'), 'Your extension did not sign what this page asked for, so nothing changed. Try again.', String(change));
    await launch(page, 'second-brain');
    assert.equal(page.world.sent.length, 0, String(change));
    assert.equal(text(page.$('launch-error')), 'Your extension did not sign what this page asked for, so nothing was launched. Try again.');
  }
  // Tags that the extension adds do no harm, and a date of its own is good for a minute either way.
  for (const change of [(e) => ({ ...e, tags: [...e.tags, ['client', 'x']] }), (e) => ({ ...e, created_at: e.created_at + 60 }), (e) => ({ ...e, created_at: e.created_at - 60 })]) {
    const { page } = await signedIn([failed('harbor')]);
    page.world.sign = async (e) => change(e);
    await page.press(page.button('Retry'));
    assert.ok(page.world.calls.includes('POST /api/brains'), String(change));
  }
  const door = openPage({ launcher: host([]).answer }); door.world.sign = async (e) => ({ ...e, kind: 1 });
  await door.signIn();
  assert.equal(door.world.sent.length, 0);
  assert.equal(text(door.$('sign-in-error')), 'Your extension did not sign what this page asked for, so you are not signed in. Try again.');
});

test('#11 AC-9: a signature whose time is not this device\'s time is not sent, and the clock is not blamed', async () => {
  for (const [off, goes] of [[60, true], [-60, true], [61, false], [-61, false], [7 * 60, false]]) {
    const { page } = await signedIn([failed('harbor')]);
    page.world.sign = async (e) => ({ ...e, created_at: e.created_at + off });
    await page.press(page.button('Retry'));
    assert.equal(page.world.calls.includes('POST /api/brains'), goes, `${off}`);
    if (!goes) assert.equal(alertIn(page, 'harbor'), 'The time in the signature is not this device\'s time, so it was not sent and nothing changed. Try again.');
  }
});

/* ── the last review ── */

test('#11 AC-14: the notice names each action that was sent and never answered, whichever call ends the session', async () => {
  const OPEN = (what) => ` This page does not know what came of a request it sent before: ${what}.`;
  const details = (p) => p.press(p.button('Details', row(p, 'reef')));
  const all = async (hang, press, words) => {
    const { page, h } = await signedIn([brain('harbor'), launching('reef'), stopped('attic'), failed('heron')]);
    hang.forEach((call) => { h.on[call] = () => new Promise(() => {}); });
    await press(page); page.world.key = OTHER; await details(page);
    assert.equal(text(page.$('ended')), `${unsent('the details of reef were not read')}${words} ${NEXT}`);
  };
  for (const [name, press] of EVERY.slice(0, 5)) {
    const call = { launch: 'POST /api/brains', destroy: 'DELETE /api/brains/harbor', restore: 'POST /api/brains/attic/restore', 'start fresh': 'POST /api/brains/attic/fresh', retry: 'POST /api/brains' }[name];
    const what = { launch: 'new-one may have been launched', destroy: 'harbor may have been destroyed', restore: 'attic may have been restored', 'start fresh': 'attic may have been started fresh', retry: 'heron may have been retried' }[name];
    await all([call], press, OPEN(what));
    // Also when the page had given up waiting, and said so on the row that is now gone.
    await all([call, 'GET /api/brains/harbor/status', 'GET /api/brains/attic/status', 'GET /api/brains/heron/status', 'GET /api/brains/new-one/status'], async (p) => { await press(p); await p.pass(45 * 1000); }, OPEN(what));
  }
  await all(['POST /api/brains', 'DELETE /api/brains/harbor'], async (p) => { await launch(p, 'new-one'); await confirm(p, 'harbor'); }, OPEN('new-one may have been launched and harbor may have been destroyed'));
  // Nothing of this for a call that only reads, or an action that was answered, or was never sent.
  await all(['GET /api/brains/harbor'], (p) => p.press(p.$('details-harbor')), '');
  await all([], (p) => confirm(p, 'harbor'), '');
  await all([], async (p) => { const open = p.hang(); await confirm(p, 'harbor'); assert.equal(open.length, 1); p.world.sign = async (e) => e; }, '');
});

test('#11 AC-14: a prompt that was opened after the call that ends the session is dropped with it, and one opened after that is not', async () => {
  const { page } = await signedIn([brain('harbor'), failed('heron')]);
  const open = page.hang();
  await confirm(page, 'harbor'); await page.press(page.button('Retry'));
  assert.equal(open.length, 2);
  open[0].ok({ ...open[0].e, pubkey: OTHER }); await page.settle();
  assertEnded(page, unsent('harbor was not destroyed'));
  open[1].ok(); await page.settle();
  assert.equal(page.world.sent.length, 0);
  page.world.sign = async (e) => e; await page.signIn();
  assert.ok(page.seen(page.$('signed-in')), 'the first call of the next session is not dropped');
});

test('#11 AC-14: the call that ends the session is itself over, also while its body is still being hashed', async () => {
  const { page } = await signedIn([brain('harbor'), failed('heron')]);
  let hashed; page.world.hash = new Promise((ok) => { hashed = ok; });
  await page.press(page.button('Retry')); // waits for the hash of its body, so nothing is signed yet
  page.world.key = OTHER; await confirm(page, 'harbor');
  assertEnded(page, unsent('harbor was not destroyed'));
  const { signatures } = page.world;
  hashed(); await page.settle();
  assert.equal(page.world.signatures, signatures, 'the extension is not asked for the first key\'s action');
});

test('#11 AC-14: a request that is still out when the session ends is given up, with its timer', async () => {
  const { page, h } = await signedIn([brain('harbor'), stopped('attic')]);
  h.on['POST /api/brains/attic/restore'] = () => new Promise(() => {});
  await page.press(page.button('Restore'));
  page.world.key = OTHER; await confirm(page, 'harbor');
  assert.equal(page.timers(), 0);
});

test('#11 AC-14: the times on the page go on after a second sign-in', async () => {
  // Nothing is busy here, so no status is read, and only the page's own clock changes a row.
  const { page } = await signedIn([brain('harbor'), theirs('orchard', { status: 'stopped', reapAfter: ago(-3 * 60 * MINUTE) })]);
  page.world.key = OTHER; await page.press(page.$('details-harbor')); await page.signIn();
  assert.match(text(row(page, 'orchard')), /Restore within 3 hours/);
  await page.pass(61 * MINUTE);
  assert.match(text(row(page, 'orchard')), /Restore within 1 hour,/);
});

test('#11 AC-8: the screen of a key that is not on the list can sign in again, once it is added or with another key', async () => {
  const h = host([brain('harbor'), theirs('orchard')]); h.on['GET /api/brains'] = () => UNLISTED;
  const page = openPage({ launcher: h.answer });
  await page.signIn();
  assert.match(text(page.$('not-listed')), /When the key is on the list, or to use another key, sign in again\./);
  await page.press(page.$('sign-in-again'));
  assert.ok(page.seen(page.$('not-listed')), 'still not on the list');
  page.world.sign = no; await page.press(page.$('sign-in-again'));
  assert.ok(page.seen(page.$('sign-in-error')) && page.seen(page.$('sign-in')) && !page.seen(page.$('not-listed')));
  assert.equal(page.active().id, 'sign-in');
  assert.equal(text(page.$('sign-in-error')), 'The extension did not sign, so you are not signed in. Try again.');
  for (const key of [ME, OTHER]) {
    const next = openPage({ launcher: (...a) => h.answer(...a) });
    h.on['GET /api/brains'] = () => UNLISTED; await next.signIn();
    delete h.on['GET /api/brains']; next.world.key = key;
    await next.press(next.$('sign-in-again'));
    assert.ok(next.seen(next.$('signed-in')) && !next.seen(next.$('front')));
    assert.equal(text(next.$('you')), key === ME ? 'Signed in as Sam' : 'Signed in as Ana');
  }
});

test('#11 AC-11: "Open to anyone" is said only of a brain that runs, and nothing is said of a change that is under way', async () => {
  const open = { readAccess: 'public', leftPublicByUpgrade: '2026-12-27' };
  const { page } = await signedIn([brain('one', open), stopped('two', open), failed('three', open), launching('four', open), brain('five', { ...open, phase: 'updating' }), theirs('six', open), theirs('seven', { ...open, status: 'stopped' })]);
  for (const [slug, said_] of [['one', true], ['two', false], ['three', false], ['four', false], ['five', false], ['six', true], ['seven', false]]) assert.equal(/Open to anyone/.test(text(row(page, slug))), said_, slug);
  const { page: closing } = await signedIn([failed('one', { closedByUpgrade: '2026-12-27' }), launching('two', { closedByUpgrade: '2026-12-27' }), stopped('three', { closedByUpgrade: '2026-12-27', phase: 'restoring' }), brain('four', { closedByUpgrade: '2026-12-27' })]);
  for (const [slug, words] of [['one', /when it is started again with Retry/], ['two', null], ['three', null], ['four', /at its next update/]]) assert.match(text(row(closing, slug)), words ?? /^(?!.*set to private)/, slug);
});

test('#11 AC-11: a restored brain that is destroyed again shows its new time, not the old one', async () => {
  const { page, h } = await signedIn([stopped('harbor')]);
  await page.press(page.button('Restore'));
  Object.assign(h.brains[0], { status: 'running', phase: null, reapAfter: null }); await page.pass(3500);
  await confirm(page, 'harbor');
  Object.assign(h.brains[0], { status: 'stopped', phase: null, reapAfter: ago(-7 * DAY) }); await page.pass(3500);
  assert.match(text(row(page, 'harbor')), /Restore within 7 days/);
});

test('#11 AC-11: nothing is said of who can read another person\'s brain once its update is over, until the list tells', async () => {
  const { page, h } = await signedIn([brain('harbor'), theirs('orchard', { closedByUpgrade: '2026-12-27', phase: 'updating' })]);
  h.brains[1].phase = null; await page.pass(3500);
  assert.doesNotMatch(text(row(page, 'orchard')), /set to private/);
  assert.equal(page.world.signatures, 0);
});

test('#11 AC-11: a brain that was started fresh is not called open to anyone while the list has not been read', async () => {
  const { page, h } = await signedIn([failed('harbor', { readAccess: 'public' })]);
  await page.press(page.button('Retry'));
  const open = page.hang();
  Object.assign(h.brains[0], { status: 'running', phase: null, readAccess: 'private' }); await page.pass(3500);
  assert.equal(open.length, 1);
  assert.doesNotMatch(text(row(page, 'harbor')), /Open to anyone/);
});

test('#11 AC-11: Details of a brain that is gone takes its row away, and of one that changed brings the row up to date', async () => {
  const { page, h } = await signedIn([brain('harbor'), brain('reef')]);
  h.brains.shift();
  await page.press(page.$('details-harbor'));
  same(row(page, 'harbor'), null);
  assert.match(said(page), /There is no brain named harbor\./);
  assert.equal(page.world.signatures, 1);
  Object.assign(h.brains[0], { ownerPubkey: OTHER, ownerLabel: 'Ana' });
  await page.press(page.$('details-reef'));
  assert.ok(page.$('others').contains(row(page, 'reef')));
  assert.equal(page.world.signatures, 3);
});

test('#11 AC-11: the time left to restore is never more than there is', async () => {
  const HOUR = 60 * MINUTE;
  for (const [left, words] of [[7 * DAY - 5000, '7 days'], [6 * DAY + 22 * HOUR, '6 days'], [2 * DAY, '2 days'], [DAY + 5 * HOUR, '1 day'], [DAY, '1 day'], [DAY - 1000, '23 hours'], [90 * MINUTE, '1 hour'], [HOUR, '1 hour'], [HOUR - 1000, '59 minutes'], [30 * 1000, '1 minute']]) {
    const { page } = await signedIn([stopped('harbor', { reapAfter: ago(-left) }), theirs('orchard', { status: 'stopped', reapAfter: ago(-left) })]);
    assert.ok(text(row(page, 'harbor')).includes(`Stopped. Restore within ${words}, or its data is deleted.`), `${left}: ${text(row(page, 'harbor'))}`);
    assert.ok(text(row(page, 'harbor')).includes(`${words}left`));
    assert.ok(text(row(page, 'orchard')).includes(`Stopped. Its data is kept for ${words} more.`));
  }
  const { page } = await signedIn([stopped('harbor', { reapAfter: ago(-DAY) })]);
  await page.pass(6000 + HOUR);
  assert.match(text(row(page, 'harbor')), /Restore within 22 hours,/, 'the words follow the clock');
});

test('#11 AC-8: the name of your own failed brain is answered with Retry, and another taken name is not', async () => {
  const { page } = await signedIn([failed('harbor'), failed('reef', { phase: 'destroying' }), brain('delta'), theirs('orchard', { status: 'failed' })]);
  await launch(page, 'harbor');
  assert.equal(text(page.$('launch-error')), 'Needs a change: harbor is a brain of yours that failed. Retry on its row starts it again.');
  for (const name of ['reef', 'delta', 'orchard']) { await launch(page, name); assert.match(text(page.$('launch-error')), new RegExp(`the name ${name} is taken\\.`)); }
  assert.equal(page.world.signatures, 0);
});

test('#11 AC-13: a list that cannot be drawn is said so, and the next read goes out', async () => {
  const { page, h } = await signedIn([launching('harbor')]);
  h.on['GET /api/brains'] = () => ({ status: 200, body: { brains: [null], you: ME } });
  const error = console.error; let logged = 0; console.error = () => { logged += 1; };
  try { Object.assign(h.brains[0], { status: 'running', phase: null }); await page.pass(3500); } finally { console.error = error; }
  assert.equal(logged, 1);
  assert.ok(row(page, 'harbor'), 'the rows that were there stay');
  assert.match(text(page.$('list-trouble')), /The list could not be shown\. The rows below may be out of date\./);
  delete h.on['GET /api/brains'];
  await page.press(page.button('Read the list again'));
  assert.equal(text(page.$('list-trouble')), '');
  assert.ok(row(page, 'harbor'));
});

test('#11 AC-9: an action costs its own signature, and one read of the list where only the list can tell the rest', async () => {
  const settled = { launch: ['new-one', { status: 'running' }, 2], destroy: ['harbor', { status: 'stopped', reapAfter: ago(-7 * DAY) }, 2], restore: ['attic', { status: 'running', reapAfter: null }, 1], 'start fresh': ['attic', { status: 'running', reapAfter: null }, 2], retry: ['heron', { status: 'running', firmware: 'v2' }, 2] };
  for (const [name, press] of EVERY.slice(0, 5)) {
    const { page, h } = await signedIn([brain('harbor'), brain('reef'), stopped('attic'), failed('heron')]);
    const [slug, now, cost] = settled[name];
    await press(page, h);
    assert.equal(page.world.signatures, 1, `${name}: the action`);
    Object.assign(h.brains.find((b) => b.slug === slug), { phase: null, ...now }); await page.pass(3500);
    assert.equal(page.world.signatures, cost, `${name}: once it is done`);
    await page.pass(MINUTE);
    assert.equal(page.world.signatures, cost);
    if (name === 'destroy') assert.match(text(row(page, slug)), /Restore within 7 days/);
    if (name === 'retry') assert.match(text(row(page, slug)), /Set up page/);
    if (name === 'restore') assert.ok(page.$('destroy-attic') && !/left/.test(text(row(page, slug))));
  }
  // Another person's brain, a nightly update and a failed launch tell nothing that is worth a signature.
  const { page, h } = await signedIn([brain('harbor', { phase: 'updating', closedByUpgrade: '2026-12-01', closedByUpgradeDone: true }), theirs('orchard', { status: 'creating', phase: 'x' }), launching('reef')]);
  h.brains.forEach((b, i) => Object.assign(b, { phase: null, status: ['running', 'running', 'failed'][i] })); await page.pass(3500);
  assert.equal(page.world.signatures, 0);
  // A brain that its update or its restore was to close is said to be closed only by the list.
  const shut = await signedIn([stopped('harbor', { closedByUpgrade: '2026-12-27' })]);
  await shut.page.press(shut.page.button('Restore'));
  Object.assign(shut.h.brains[0], { status: 'running', phase: null, reapAfter: null, closedByUpgradeDone: true }); await shut.page.pass(3500);
  assert.equal(shut.page.world.signatures, 2);
  assert.match(text(row(shut.page, 'harbor')), /set it to private/);
});

test('#11 AC-14: what the first key still had under way changes nothing after the session has ended, also after another sign-in', async () => {
  for (const [slow, press] of [
    ['GET /api/brains/reef', (p) => p.press(p.button('Details', row(p, 'reef')))],
    ['POST /api/brains/attic/restore', (p) => p.press(p.button('Restore'))],
    ['GET /api/brains', (p) => p.pass(3500)],
    ['GET /api/brains/reef/status', (p) => p.pass(3500)],
  ]) {
    const { page, h } = await busyPage();
    const real = h.answer; let go;
    if (slow === 'GET /api/brains') Object.assign(h.brains[1], { status: 'running', phase: null });
    h.on[slow] = () => new Promise((ok) => { go ??= ok; });
    await press(page);
    assert.ok(go, slow);
    page.world.key = OTHER;
    await page.press(page.$('destroy-harbor')); if (page.one('.sheet')) await page.submit(page.one('.sheet form')); else { await page.press(page.$('destroy-harbor')); await page.submit(page.one('.sheet form')); }
    // A restore that was sent and not answered may have been done, and the notice says so.
    const ended = unsent('harbor was not destroyed') + (slow.startsWith('POST') ? ' This page does not know what came of a request it sent before: attic may have been restored.' : '');
    assertEnded(page, ended);
    delete h.on[slow];
    const answer = (await real(...slow.split(' '), null, { pubkey: ME }));
    go({ ...answer, body: { ...answer.body, you: ME } }); await page.pass(1000);
    assertEnded(page, ended);

    const again = await busyPage(); let late;
    if (slow === 'GET /api/brains') Object.assign(again.h.brains[1], { status: 'running', phase: null });
    again.h.on[slow] = () => new Promise((ok) => { late ??= ok; });
    await press(again.page); again.page.world.key = OTHER;
    if (!again.page.one('.sheet')) await again.page.press(again.page.$('destroy-harbor'));
    await again.page.submit(again.page.one('.sheet form'));
    delete again.h.on[slow];
    await again.page.signIn();
    assert.equal(text(again.page.$('you')), 'Signed in as Ana');
    late({ ...answer, body: { ...answer.body, you: ME } }); await again.page.pass(1000);
    assert.equal(text(again.page.$('you')), 'Signed in as Ana', slow);
    assert.ok(again.page.$('brains').contains(row(again.page, 'orchard')) && again.page.$('others').contains(row(again.page, 'harbor')));
    same(again.page.one('.log'), null);
  }
});

test('#11 AC-14: a signature that was still asked for when the session ended is never sent', async () => {
  const { page } = await busyPage();
  const open = page.hang();
  await page.press(page.button('Restore'));
  page.world.key = OTHER; page.world.sign = async (e) => e;
  await page.submit(page.one('.sheet form'));
  const calls = page.world.calls.length;
  open[0].ok(); await page.pass(2 * MINUTE);
  assert.equal(page.world.calls.length, calls);
  assertEnded(page, unsent('harbor was not destroyed'));
});

test('#11 AC-14: Sign in after that signs in as the new key, and takes the notice away', async () => {
  const { page } = await busyPage();
  page.world.key = OTHER; await page.submit(page.one('.sheet form'));
  await page.signIn();
  assert.ok(page.seen(page.$('signed-in')));
  assert.equal(text(page.$('ended')), ''); assert.equal(page.$('ended').hidden, true);
  assert.equal(text(page.$('you')), 'Signed in as Ana');
  assert.ok(page.$('brains').contains(row(page, 'orchard')) && page.$('others').contains(row(page, 'harbor')));
  assert.ok(page.$('who-reads-in').contains(page.one('.warning')));
  same(page.one('.sheet'), null); assert.equal(text(page.$('launch-error')), '');
});

test('#11 AC-14: the session that ended leaves no timer, and nothing for the first key when it signs in again', async () => {
  const { page, h } = await busyPage();
  h.brains.push(brain('delta', { phase: 'destroying' }), stopped('cave'));
  Object.assign(h.brains[1], { status: 'running', phase: null }); await page.pass(3500); // the list now has the two new ones
  const open = page.hang();
  await page.press(page.button('Restore', row(page, 'cave'))); // still waits for a signature
  page.world.key = OTHER; page.world.sign = async (e) => e;
  await launch(page, 'other-one');
  assert.ok(page.seen(page.$('ended')));
  assert.equal(page.timers(), 1, 'the prompt that is still open, and no other');
  open[0].ok(); await page.settle();
  assert.equal(page.timers(), 0);

  Object.assign(h.brains.find((b) => b.slug === 'delta'), { phase: null });
  h.brains.find((b) => b.slug === 'wren').createdAt = ago(5 * MINUTE);
  Object.assign(h.brains.find((b) => b.slug === 'wren'), { status: 'creating', phase: 'starting' });
  page.world.key = ME; await page.signIn();
  same(page.one('.log'), null); same(page.one('.sheet'), null);
  for (const slug of ['harbor', 'attic', 'delta', 'cave']) assert.equal(alertIn(page, slug), '(nothing)', slug);
  assert.equal(page.button('Restore', row(page, 'cave')).ariaDisabled, null);
  assert.match(text(row(page, 'wren')), /5 min/);
});

test('#11 AC-10: a list that was asked for before ends "may have been launched" only when it has the brain', async () => {
  for (const there of [true, false]) {
    const { page, h } = await signedIn([launching('reef')]);
    let list; h.on['POST /api/brains'] = () => new Promise(() => {});
    h.on['GET /api/brains/second-brain/status'] = () => null;
    await launch(page, 'second-brain'); await page.pass(20 * 1000);
    h.on['GET /api/brains'] = () => new Promise((ok) => { list = ok; });
    Object.assign(h.brains[0], { status: 'running', phase: null }); await page.pass(3500); await page.pass(7000);
    assert.match(text(page.$('launch-error')), /may have been launched/);
    if (there) h.brains.push(launching('second-brain'));
    list({ status: 200, body: { brains: h.brains, you: ME } }); await page.settle();
    assert.equal(Boolean(row(page, 'second-brain')), there);
    if (there) assert.equal(text(page.$('launch-error')), ''); else assert.match(text(page.$('launch-error')), /may have been launched/);
    assert.equal(page.$('slug').value, there ? '' : 'second-brain');
  }
});

test('#11 AC-14: the front door goes by the key that signed, and asks for no other', async () => {
  const h = host([brain('harbor'), theirs('orchard')]);
  const page = openPage({ launcher: h.answer });
  page.world.key = OTHER; // the stand-in's getPublicKey still gives the first key
  await page.signIn();
  assert.equal(text(page.$('you')), 'Signed in as Ana');
  assert.ok(page.$('brains').contains(row(page, 'orchard')));
});

test('#11 AC-14: the screen of a key that is not on the list shows and copies the key that signed', async () => {
  const h = host([]); h.on['GET /api/brains'] = () => UNLISTED;
  const page = openPage({ launcher: h.answer });
  page.world.key = OTHER;
  await page.signIn();
  assert.equal(text(page.$('key')), OTHER);
  await page.press(page.$('copy-key'));
  assert.equal(page.world.copied, OTHER);
});
