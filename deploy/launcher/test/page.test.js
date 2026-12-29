'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { openPage, read, ME } = require('./page-stand-in');

const MINUTE = 60 * 1000;
const NOW = Date.parse('2026-12-28T12:00:00Z');
const ago = (ms) => new Date(NOW - ms).toISOString();
const brain = (slug, more = {}) => ({
  slug, ownerPubkey: ME, ownerLabel: 'Sam', status: 'running', createdAt: ago(9 * 24 * 60 * MINUTE), reapAfter: null, build: null,
  updatedAt: null, url: `https://${slug}.launcher.test`, phase: null, queued: false, firmware: 'v1', readAccess: 'private', ...more,
});
const launching = (slug, ms, more) => brain(slug, { status: 'creating', phase: 'starting containers', createdAt: ago(ms), ...more });
const failed = (slug, more) => brain(slug, { status: 'failed', ...more });
const stopped = (slug, more) => brain(slug, { status: 'stopped', reapAfter: ago(-2 * 24 * 60 * MINUTE), ...more });

/** A launcher that holds `brains`. A test may set `write`, `list` or `status` to answer one kind of call its own way. */
function host(brains) {
  const h = { brains, write: null, list: null, status: null };
  h.answer = (method, path, body) => {
    const [, slug, what] = path.match(/^\/api\/brains(?:\/([a-z0-9-]+))?(?:\/(\w+))?$/);
    const b = h.brains.find((x) => x.slug === (slug ?? body?.slug));
    if (what === 'status') return h.status ? h.status(b) : b ? { status: 200, body: { slug, status: b.status, phase: b.phase, queued: b.queued } } : { status: 404, body: { error: 'not-found' } };
    if (method === 'GET' && slug) return h.write ? h.write() : { status: 200, body: { slug, url: b.url, imageTag: 'dogfood', logTail: 'line\n'.repeat(80), neo4jPassword: 'sample' } };
    if (method === 'GET') return h.list ? h.list() : { status: 200, body: { brains: h.brains, you: ME } };
    if (h.write) return h.write();
    if (method === 'DELETE') { b.phase = 'destroying'; return { status: 202, body: { slug, status: b.status, phase: 'destroying' } }; }
    if (what === 'restore') { b.phase = 'restoring'; return { status: 202, body: { slug, status: 'stopped', phase: 'restoring' } }; }
    if (b) Object.assign(b, { status: 'creating', phase: 'starting' });
    else h.brains.push(launching(body.slug, 0, { phase: 'starting' }));
    return { status: 202, body: { slug: slug ?? body.slug, status: 'creating' } };
  };
  return h;
}
async function signedIn(brains, more = {}) {
  const h = host(brains);
  const page = openPage({ launcher: h.answer, ...more });
  await page.signIn();
  return { h, page };
}
const refuse = (status, error, message) => () => ({ status, body: { error, message } });
const row = (page, slug) => page.$(`brain-${slug}`).closest('li');
/** The same element. assert.equal would print the whole tree when it fails. */
const same = (a, b, words) => assert.ok(a === b, words ?? 'it is not the same element any more');
const no = async () => { throw new Error('refused'); };
async function launch(page, name) {
  page.$('slug').focus();
  page.$('slug').value = name;
  page.$('slug').fire('input');
  await page.submit(page.$('launch'));
}

/* ── AC-1: the time ── */

test('#11 AC-1: the minutes of a launch move while the page reads the status every 3 seconds', async () => {
  const { page } = await signedIn([launching('harbor', 117 * 1000)]);
  assert.equal(page.$('minutes-harbor').textContent, '1 min');
  await page.pass(8000);
  assert.equal(page.$('minutes-harbor').textContent, '2 min');
  await page.pass(3 * MINUTE);
  assert.equal(page.$('minutes-harbor').textContent, '5 min');
});

test('#11 AC-1: a launch of 30 minutes or more still shows its time', async () => {
  for (const [minutes, words] of [[29, '29 min'], [30, '30 min'], [59, '59 min'], [60, '1 h 0 min'], [605, '10 h 5 min']]) {
    const { page } = await signedIn([launching('harbor', minutes * MINUTE)]);
    assert.equal(page.$('minutes-harbor')?.textContent, words);
  }
});

test('#11 AC-1: a long time that may belong to an earlier attempt says what it counts from', async () => {
  const { page } = await signedIn([launching('harbor', 45 * MINUTE), launching('reef', 4 * MINUTE)]);
  assert.match(row(page, 'harbor').textContent, /45 min.*since its first launch/);
  assert.match(row(page, 'reef').textContent, /4 min.*so far/);
});

test('#11 AC-1: Retry counts from the press, also after the page is loaded again', async () => {
  const storage = new Map();
  const { page, h } = await signedIn([failed('harbor', { createdAt: ago(16 * MINUTE) })], { storage });
  await page.press(page.button('Retry'));
  assert.equal(page.$('minutes-harbor').textContent, '<1 min');
  await page.pass(2 * MINUTE + 5000);
  assert.equal(page.$('minutes-harbor').textContent, '2 min');
  assert.match(row(page, 'harbor').textContent, /so far/);
  const again = openPage({ launcher: h.answer, now: page.world.now, storage });
  await again.signIn();
  assert.equal(again.$('minutes-harbor').textContent, '2 min');
});

/* ── AC-2: what Destroy says ── */

test('#11 AC-2: for a running brain, Destroy names the running brain and says that its data is kept for a time', async () => {
  const { page } = await signedIn([brain('harbor')]);
  await page.press(page.button('Destroy'));
  const words = page.one('.sheet').textContent;
  assert.match(words, /the running brain at harbor\.launcher\.test/);
  assert.match(words, /Its data is kept for some days, and this page shows how many are left\. In that time you can restore it, if there is room for it\./);
  assert.doesNotMatch(words, /\d+ days/, 'the launcher can be set to another number, which the page cannot read');
});

test('#11 AC-2: for a failed brain, Destroy never calls it running and gives both things that can happen to its data', async () => {
  const { page } = await signedIn([failed('harbor')]);
  await page.press(page.button('Destroy'));
  const words = page.one('.sheet').textContent;
  assert.doesNotMatch(words, /running brain/);
  assert.match(words, /the failed brain at harbor\.launcher\.test/);
  assert.match(words, /If harbor has run since you launched it or last started it fresh, its data is kept for some days/);
  assert.match(words, /If it has not run, its data is deleted at once/);
});

/* ── AC-3: rows are changed in place ── */

test('#11 AC-3: a brain that changes phase leaves the focus and the rows where they are', async () => {
  const { page, h } = await signedIn([brain('harbor'), launching('reef', MINUTE)]);
  for (const id of ['details-harbor', 'details-reef']) {
    const at = page.$(id); at.focus();
    const bar = page.$('brain-reef');
    h.brains[1].phase = `starting the brain, ${id}`;
    await page.pass(3500);
    assert.match(row(page, 'reef').textContent, new RegExp(`Starting the brain, ${id}`));
    same(page.active(), at);
    same(page.$('brain-reef'), bar);
  }
});

test('#11 AC-3: typing in Start fresh goes on while another brain changes', async () => {
  const { page, h } = await signedIn([stopped('harbor'), launching('reef', MINUTE)]);
  await page.press(page.button('Start fresh'));
  const field = page.$('type-harbor'); field.focus(); field.value = 'har';
  h.brains[1].phase = 'starting the brain';
  await page.pass(3500);
  Object.assign(h.brains[1], { status: 'running', phase: null });
  await page.pass(3500);
  same(page.active(), field);
  same(page.$('type-harbor'), field);
  assert.equal(field.value, 'har');
});

test('#11 AC-3: an open log stays the same element, where it was scrolled to', async () => {
  const { page, h } = await signedIn([brain('harbor'), launching('reef', MINUTE)]);
  await page.press(page.$('details-harbor'));
  const log = page.one('.log'); log.scrollTop = 400;
  Object.assign(h.brains[1], { status: 'running', phase: null });
  await page.pass(3500);
  same(page.one('.log'), log);
  assert.equal(log.scrollTop, 400);
});

test('#11 AC-3: after a first launch the sections change places and the focus stays on the new row', async () => {
  const { page } = await signedIn([]);
  await launch(page, 'second-brain');
  assert.equal(page.active().id, 'brain-second-brain');
  await page.pass(3500);
  assert.equal(page.active().id, 'brain-second-brain');
  assert.deepEqual(page.$('stack').children.filter((x) => page.seen(x) && x.localName === 'section').map((x) => x.id), ['yours', 'new-brain']);
});

test('#11 AC-3: when a destroyed brain is gone, its row goes without a signature and the focus goes to a heading', async () => {
  const { page, h } = await signedIn([failed('harbor')]);
  await page.press(page.button('Destroy'));
  await page.submit(page.one('.sheet form'));
  assert.ok(row(page, 'harbor').contains(page.active()));
  h.brains.length = 0; page.world.sign = no;
  await page.pass(3500);
  same(page.$('brain-harbor'), null);
  assert.equal(page.active().id, 'new-title');
});

test('#11 AC-3: a brain seen stopped before the list is read again shows no made-up number of days', async () => {
  const { page, h } = await signedIn([brain('harbor', { phase: 'destroying' })]);
  Object.assign(h.brains[0], { status: 'stopped', phase: null }); page.world.sign = no;
  await page.pass(3500);
  assert.match(row(page, 'harbor').textContent, /Stopped\./);
  assert.doesNotMatch(row(page, 'harbor').textContent, /NaN/);
});

/* ── AC-4: what went wrong, and nobody is signed out by it ── */

const act = async (page) => page.press(page.button('Retry'));

test('#11 AC-4: the extension, an unreachable launcher and a refusal each have their own words', async () => {
  const cases = [
    [(page) => { page.world.sign = no; }, /The extension did not sign, so nothing changed\. Try again\./],
    [(page, h) => { h.write = () => null; h.list = () => null; }, /The launcher could not be reached\. harbor may have changed\. Reload the page to check\./],
    [(page, h) => { h.write = () => ({ status: 502 }); }, /The launcher could not be reached\. harbor may have changed\./],
    [(page, h) => { h.write = refuse(409, 'total-cap', 'This box is full.'); }, /This box is full\./],
    [(page, h) => { h.write = refuse(500, 'server-error', 'Something went wrong on the launcher.'); }, /Something went wrong on the launcher\. harbor may have changed\. Reload the page to check\./],
    [(page, h) => { h.write = refuse(401, 'bad-signature', 'That signature did not check out. Sign in again.'); }, /The launcher did not accept the signature, so nothing changed\. Try again\./],
  ];
  for (const [set, words] of cases) {
    const { page, h } = await signedIn([failed('harbor')]);
    set(page, h);
    await act(page);
    const alert = row(page, 'harbor').querySelector('[role=alert]');
    assert.match(alert?.textContent ?? 'no message', words);
    if (!String(words).includes('extension')) assert.doesNotMatch(alert.textContent, /extension/);
    assert.ok(page.seen(page.$('signed-in')) && !page.seen(page.$('front')));
  }
});

test('#11 AC-4: a launch that cannot reach the launcher does not blame the extension or say nothing was launched', async () => {
  const { page, h } = await signedIn([]);
  h.write = () => null;
  await launch(page, 'second-brain');
  assert.equal(page.$('launch-error').textContent, 'The launcher could not be reached. second-brain may have been launched. Reload the page to check.');
  assert.equal(page.$('slug').value, 'second-brain');
});

test('#11 AC-4: a launch that was taken is shown and followed, even when the list cannot be read after it', async () => {
  for (const breakIt of [(page) => { const f = page.world.sign; let n = 0; page.world.sign = (e) => (++n === 2 ? no() : f(e)); }, (page, h) => { h.list = () => null; }, (page, h) => { h.list = refuse(500, 'server-error', 'Something went wrong on the launcher.'); }]) {
    const { page, h } = await signedIn([]);
    breakIt(page, h);
    await launch(page, 'second-brain');
    assert.equal(page.$('launch-error').textContent, '');
    assert.match(row(page, 'second-brain').textContent, /second-brain\.launcher\.test/);
    h.brains[0].phase = 'starting the brain';
    await page.pass(3500);
    assert.match(row(page, 'second-brain').textContent, /Starting the brain\./);
    Object.assign(h.brains[0], { status: 'running', phase: null });
    await page.pass(3500);
    assert.ok(page.button('Destroy', row(page, 'second-brain')));
    assert.match(page.$('list-trouble').textContent, /the list was not read again|The list was not read again/);
    assert.match(page.$('list-trouble').textContent, /The rows below may be out of date\./);
  }
});

test('#11 AC-4: a failed read of the list signs nobody out, and the list can be asked for again', async () => {
  const { page, h } = await signedIn([launching('reef', MINUTE), brain('harbor')]);
  h.list = refuse(500, 'server-error', 'Something went wrong on the launcher.');
  Object.assign(h.brains[0], { status: 'running', phase: null });
  await page.pass(3500);
  assert.ok(page.seen(page.$('signed-in')));
  assert.equal(page.seen(page.$('front')), false);
  assert.equal(page.$('you').textContent, 'Signed in as Sam');
  assert.match(page.$('list-trouble').textContent, /Something went wrong on the launcher\. The list was not read again\. The rows below may be out of date\./);
  h.list = null;
  await page.press(page.button('Read the list again'));
  assert.equal(page.$('list-trouble').textContent, '');
});

test('#11 AC-4: a failed sign-in says why, and who can read a brain stays on the front door', async () => {
  for (const [answer, words] of [[() => null, 'The launcher could not be reached. You are not signed in. Try again.'], [refuse(500, 'server-error', 'Something went wrong on the launcher.'), 'Something went wrong on the launcher. You are not signed in. Try again.']]) {
    const h = host([]); h.list = answer;
    const page = openPage({ launcher: h.answer });
    await page.signIn();
    assert.equal(page.$('sign-in-error').textContent, words);
    assert.ok(page.seen(page.one('.warning')));
  }
});

test('#11 AC-4: a key taken off the list is told so, and that nothing changed', async () => {
  const { page, h } = await signedIn([brain('harbor')]);
  h.write = h.list = refuse(403, 'not-allowlisted', 'This key is not on the list for this launcher.');
  await page.press(page.button('Destroy'));
  await page.submit(page.one('.sheet form'));
  same(page.one('.sheet'), null);
  assert.equal(row(page, 'harbor').querySelector('[role=alert]').textContent,
    'This key is no longer on the list for this launcher, so nothing changed. Ask someone on the team to add it.');
  await launch(page, 'second-brain');
  assert.equal(page.$('launch-error').textContent, 'This key is no longer on the list for this launcher, so nothing was launched. Ask someone on the team to add it.');
});

/* ── AC-5: one signature at a time ── */

test('#11 AC-5: an action that waits for a signature cannot be pressed again, and says what it waits for', async () => {
  const presses = [
    [[failed('harbor')], (p) => p.press(p.button('Retry')), 'POST /api/brains'],
    [[stopped('harbor')], (p) => p.press(p.button('Restore')), 'POST /api/brains/harbor/restore'],
    [[brain('harbor')], (p) => p.press(p.$('details-harbor')), 'GET /api/brains/harbor'],
    [[brain('harbor')], async (p) => { if (!p.one('.sheet')) await p.press(p.button('Destroy')); if (p.one('.sheet')) await p.submit(p.one('.sheet form')); }, 'DELETE /api/brains/harbor'],
  ];
  for (const [brains, press, call] of presses) {
    const { page } = await signedIn(brains);
    let sign; page.world.sign = (e) => new Promise((ok) => { sign = () => ok(e); });
    const before = page.world.signatures; page.world.calls.length = 0;
    await press(page);
    await page.pass(1000);
    assert.match(row(page, 'harbor').querySelector('[role=status]')?.textContent ?? '', /^Waiting for your extension to sign\.$/, call);
    await press(page); await press(page);
    assert.equal(page.world.signatures - before, 1, call);
    assert.ok(row(page, 'harbor').contains(page.active()), `${call}: the focus stays in the row`);
    page.world.sign = async (e) => e; sign(); await page.settle();
    assert.equal(page.world.calls.filter((c) => c === call).length, 1);
    assert.equal(row(page, 'harbor').querySelector('[role=status]').textContent, '');
  }
});

test('#11 AC-5: Launch, Sign in and Read the list again wait the same way', async () => {
  const { page, h } = await signedIn([]);
  let sign; const slow = (e) => new Promise((ok) => { sign = () => ok(e); });
  page.world.sign = slow; page.world.calls.length = 0;
  await launch(page, 'second-brain'); await page.pass(1000);
  assert.equal(page.$('launch-button').ariaDisabled, 'true');
  assert.equal(page.$('launch-wait').textContent, 'Waiting for your extension to sign.');
  const asked = page.world.signatures;
  await page.submit(page.$('launch'));
  assert.equal(page.world.signatures, asked);
  page.world.sign = async (e) => e; sign(); await page.settle();
  assert.equal(page.world.calls.filter((c) => c === 'POST /api/brains').length, 1);
  assert.equal(page.$('launch-button').ariaDisabled, null);
  assert.equal(page.$('launch-wait').textContent, '');

  const door = openPage({ launcher: h.answer }); door.world.sign = slow;
  await door.signIn(); await door.pass(1000); await door.signIn();
  assert.equal(door.world.signatures, 1);
  assert.equal(door.$('sign-in-wait').textContent, 'Waiting for your extension to sign.');
  sign(); await door.settle();
  assert.ok(door.seen(door.$('signed-in')));
});

test('#11 AC-5: a quick signature shows no waiting words', async () => {
  const { page } = await signedIn([failed('harbor')]);
  let sign; page.world.sign = (e) => new Promise((ok) => { sign = () => ok(e); });
  await page.press(page.button('Retry')); await page.pass(100);
  assert.equal(row(page, 'harbor').querySelector('[role=status]')?.textContent, '');
  sign();
});

/* ── AC-6: questions ── */

test('#11 AC-6: a question gives the focus back to the control that opened it, with a ring, and Escape closes it from any place in it', async () => {
  for (const [brains, label] of [[[brain('harbor')], 'Destroy'], [[stopped('harbor')], 'Start fresh']]) {
    const { page } = await signedIn(brains);
    for (const close of [() => page.active().fire('keydown', { key: 'Escape' }), () => { page.one('.sheet').focus(); page.active().fire('keydown', { key: 'Escape' }); }, () => page.press(page.button('Keep'))]) {
      await page.press(page.button(label, row(page, 'harbor')));
      assert.equal(page.active().id, 'ask-harbor');
      await close();
      same(page.one('.sheet'), null);
      assert.ok(page.active().textContent.startsWith(label), `focus is on ${page.active().localName}`);
      assert.ok(page.active().hasAttribute('data-ring'));
      page.active().blur();
    }
  }
});

test('#11 AC-6: the wrong name in Start fresh is tied to its field, and typing clears it', async () => {
  const { page } = await signedIn([stopped('harbor')]);
  await page.press(page.button('Start fresh'));
  const field = page.$('type-harbor'); field.value = 'nope';
  await page.submit(page.one('.sheet form'));
  assert.equal(field.ariaInvalid, 'true');
  assert.match(page.$(field.getAttribute('aria-describedby')).textContent, /the name to type is harbor\. Nothing was deleted\./);
  field.value = 'h'; field.fire('input');
  assert.equal(field.ariaInvalid, null);
  assert.equal(page.$('wrong-harbor').textContent, '');
});

/* ── AC-7: looks. The pictures are checked in a browser; these hold the rules behind them. ── */

test('#11 AC-7: the thread is drawn over the brains that are there and stops at the ones that are not', async () => {
  const thread = (page) => page.$('yours').querySelector('.loom').innerHTML.match(/<path class="t1" [^>]*d="([^"]+)"/)?.[1] ?? '';
  const ys = (d) => d.split('M').filter(Boolean).map((run) => { const n = run.match(/-?[\d.]+/g).map(Number); return [n[1], n[n.length - 1]]; });
  const { page } = await signedIn([brain('harbor'), stopped('attic'), brain('reef')]);
  const runs = ys(thread(page));
  assert.equal(runs.length, 2);
  assert.ok(runs[0][1] <= 100 && runs[1][0] >= 190, `no thread between 100 and 190: ${JSON.stringify(runs)}`);
  const only = await signedIn([stopped('attic'), brain('reef')]);
  assert.ok(ys(thread(only.page)).every(([from]) => from >= 90));
});

test('#11 AC-7: an address breaks before a dot or after a hyphen, and nowhere else first', async () => {
  const { page } = await signedIn([brain('old-draft')]);
  const parts = row(page, 'old-draft').querySelector('.brain-name').children.map((s) => s.childNodes.map((n) => (n.nodeType === 3 ? n.data : '|')).join(''));
  assert.deepEqual(parts, ['old-|draft', '|.launcher|.test']);
});

test('#11 AC-7: no text on the page is set under 14px', () => {
  // Linen, the second look, has small text from 13px (story 13). Every other rule keeps to 14px.
  const small = [...read('page.css').matchAll(/([^{}]*)\{([^{}]*)\}/g)].flatMap(([, selector, body]) => [...body.matchAll(/font(?:-size)?:[^;}]*?\b(\d+(?:\.\d+)?)px/g)]
    .filter((m) => Number(m[1]) < (selector.includes('[data-skin="2"]') ? 13 : 14)).map((m) => `${selector.trim()} { ${m[0]} }`));
  assert.deepEqual(small, []);
});

test('#11 AC-7: the name field takes the whole of a long name, on more lines if it has to, and Enter still launches', async () => {
  assert.ok(read('index.html').includes('<textarea id="slug" name="slug"'), 'an input cannot wrap');
  const { page } = await signedIn([]);
  const field = page.$('slug'); field.focus(); field.value = 'second-\nbrain'; field.fire('input');
  assert.equal(field.value, 'second-brain');
  assert.ok(field.fire('keydown', { key: 'Enter' }).prevented);
  await page.settle();
  assert.ok(page.$('brain-second-brain'));
});
