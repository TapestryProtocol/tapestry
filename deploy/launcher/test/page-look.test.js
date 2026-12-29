'use strict';
/**
 * brains-launcher #14: a choice of look (Linen or Kilim) on the launch page.
 * Story: engineering-team/stories/brains-launcher/14-a-choice-of-look-on-the-launch-page.md
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { openPage, read, ME } = require('./page-stand-in');
const { createHandler } = require('../lib/http');

const PUBLIC_DIR = path.join(__dirname, '../public');
const LOOK_KEY = 'tapestry_look';
const KILIM = '1';
const LINEN = '2';

const brain = (slug, more = {}) => ({
  slug, ownerPubkey: ME, ownerLabel: 'Sam', status: 'running', createdAt: '2026-12-20T12:00:00Z',
  reapAfter: null, build: null, updatedAt: null, url: `https://${slug}.launcher.test`,
  phase: null, queued: false, firmware: 'v1', readAccess: 'private', ...more,
});
const three = () => [
  brain('harbor'),
  brain('attic', { status: 'stopped', reapAfter: '2026-12-30T12:00:00Z' }),
  brain('reef', { phase: 'updating' }),
];

function makeLauncher(brains = three()) {
  return (method, urlPath) => {
    if (urlPath.endsWith('/status')) return { status: 200, body: { status: 'running', phase: 'updating', queued: false } };
    if (method === 'GET' && urlPath === '/api/brains') return { status: 200, body: { brains, you: ME } };
    const m = urlPath.match(/^\/api\/brains\/([a-z0-9-]+)$/);
    if (method === 'GET' && m) {
      return { status: 200, body: { slug: m[1], url: `https://${m[1]}.launcher.test`, imageTag: 'dogfood', neo4jPassword: 'pw', logTail: 'line\n'.repeat(40) } };
    }
    return { status: 200, body: {} };
  };
}

function addOutline(page) {
  page.$('main').append(Object.assign(page.document.createElement('svg'), { className: 'edge', id: 'outline' }));
}

const cssRules = () => {
  const css = read('page.css').split('\n').filter((line) => line.length < 1000).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const found = [];
  const walk = (text, media) => {
    let at = 0;
    while (at < text.length) {
      const open = text.indexOf('{', at);
      if (open < 0) return;
      let end = open + 1;
      for (let depth = 1; depth > 0; end += 1) {
        if (text[end] === '{') depth += 1;
        if (text[end] === '}') depth -= 1;
      }
      const head = text.slice(at, open).trim();
      const body = text.slice(open + 1, end - 1);
      if (head.startsWith('@media')) walk(body, head);
      else if (!head.startsWith('@')) {
        head.split(/,\s*(?![^(]*\))/).forEach((selector) => found.push({ media, selector: selector.trim().replace(/\s+/g, ' '), body }));
      }
      at = end;
    }
  };
  walk(css, '');
  return found;
};

const listWeave = (page) => page.$('yours').querySelector('.loom').innerHTML;
const frontWeave = (page) => page.one('.banner .loom').innerHTML;
const outlineWeave = (page) => page.$('outline').innerHTML;

function assertChoice(page, look) {
  const linen = page.$('look-linen');
  const kilim = page.$('look-kilim');
  assert.ok(linen && kilim, 'both look choices exist');
  assert.equal(page.document.documentElement.getAttribute('data-skin'), look === 'kilim' ? KILIM : LINEN);
  assert.equal(page.document.documentElement.dataset.skin, look === 'kilim' ? KILIM : LINEN);
  assert.equal(linen.ariaChecked, look === 'linen' ? 'true' : 'false');
  assert.equal(kilim.ariaChecked, look === 'kilim' ? 'true' : 'false');
  assert.equal(linen.tabIndex, look === 'linen' ? 0 : -1);
  assert.equal(kilim.tabIndex, look === 'kilim' ? 0 : -1);
}

test('#14 AC-1: with nothing stored, the page defaults to Linen and writes nothing', () => {
  assert.match(read('index.html'), /<html lang="en" data-skin="2">/);
  const local = new Map();
  const page = openPage({ launcher: makeLauncher(), localStorage: local });
  assertChoice(page, 'linen');
  assert.equal(local.has(LOOK_KEY), false);
});

test('#14 AC-1: Look, Linen and Kilim are the only new words on the page', () => {
  const html = read('index.html');
  const footerMatch = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/);
  assert.ok(footerMatch, 'a footer holds the look control');
  const footerText = footerMatch[1].replace(/<[^>]+>/g, ' ').trim().split(/\s+/);
  assert.deepEqual(footerText, ['Look', 'Linen', 'Kilim']);
  assert.doesNotMatch(footerMatch[0], /\b(?:title|aria-label)=/i);

  const mainArea = html
    .replace(/<head>[\s\S]*?<\/head>/, '')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<footer[\s\S]*?<\/footer>/, '');
  const words = mainArea.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  assert.doesNotMatch(words, /\b(?:Look|Linen|Kilim)\b/);
  assert.equal(words, [
    'Go to the page',
    'Signed out',
    'Launch your own brain. It starts blank. It knows only you.',
    'Sign in with your nostr extension to launch a brain, or to open one you have.',
    'Sign in',
    'This key is not on the list for this launcher.',
    'Ask someone on the team to add it. This is the key to send them:',
    'Copy',
    'When the key is on the list, or to use another key, sign in again.',
    'Sign in again',
    'A new brain can be read only by you and the admins you add. The people who run this server can still read it. You can open it to everyone from inside the brain.',
    'Your brains',
    'Launch your own brain. It starts blank and knows only you.',
    'New brain',
    'Name · required',
    '3 to 30 characters: lowercase letters, digits and hyphens. The name is also its web address.',
    'Publish to outside relays',
    'On Off',
    'When this is on, your brain\'s Assistant profile and the other events it publishes also go to public relays. When it is off, they stay on your brain\'s own relay.',
    'Launch',
    'Yours',
    'Others on this server',
    'Every night at 04:00 New York time, running brains move onto the newest build, one at a time. Each one that moves is down for a minute or two. If one does not come back up, the ones after it keep the build they have that night.',
  ].join(' '));
});

test('#14 AC-2: each valid stored value opens in that look', () => {
  for (const [stored, skin] of [['linen', LINEN], ['kilim', KILIM]]) {
    const local = new Map([[LOOK_KEY, stored]]);
    const page = openPage({ launcher: makeLauncher(), localStorage: local });
    assertChoice(page, stored);
    assert.equal(page.document.documentElement.dataset.skin, skin);
    assert.equal(local.get(LOOK_KEY), stored);
  }
});

test('#14 AC-2: any wrong stored value falls back to Linen', () => {
  for (const bad of ['', '1', '2', 'Kilim', 'LINEN', 'kilim ', 'dark', '__proto__', 'unknown']) {
    const local = new Map([[LOOK_KEY, bad]]);
    const page = openPage({ launcher: makeLauncher(), localStorage: local });
    assertChoice(page, 'linen');
  }
});

test('#14 AC-2: blocked storage falls back to Linen and still switches on screen', async () => {
  const throwing = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); },
  };
  for (const localStorage of ['blocked', throwing]) {
    const page = openPage({ launcher: makeLauncher(), localStorage });
    addOutline(page);
    await page.signIn();
    assertChoice(page, 'linen');
    assert.match(listWeave(page), /<rect class="slab part"/);
    await page.press(page.$('look-kilim'));
    assertChoice(page, 'kilim');
    assert.match(listWeave(page), /<path class="slab white"/);
    assert.match(outlineWeave(page), /^<path /);
  }
});

test('#14 AC-2: switching looks sends no network request and asks for no signature', async () => {
  const page = openPage({ launcher: makeLauncher() });
  const beforeOut = [page.world.calls.length, page.world.signatures];
  await page.press(page.$('look-kilim'));
  page.$('look-kilim').fire('keydown', { key: 'ArrowLeft' });
  await page.settle();
  assert.deepEqual([page.world.calls.length, page.world.signatures], beforeOut);

  await page.signIn();
  const beforeIn = [page.world.calls.length, page.world.signatures];
  await page.press(page.$('look-kilim'));
  page.$('look-kilim').fire('keydown', { key: 'ArrowRight' });
  await page.settle();
  await page.press(page.$('look-linen'));
  assert.deepEqual([page.world.calls.length, page.world.signatures], beforeIn);
});

test('#14 AC-3: first-paint script runs before page.js and sets data-skin under the existing CSP', async () => {
  const html = read('index.html');
  const head = html.slice(html.indexOf('<head>'), html.indexOf('</head>'));
  const scriptAt = head.search(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/);
  const cssAt = head.indexOf('<link rel="stylesheet" href="/page.css">');
  assert.ok(scriptAt > -1 && scriptAt < cssAt, 'inline head script appears before /page.css');
  const scriptTag = head.match(/<script(?:\s[^>]*)?>/)[0];
  assert.doesNotMatch(scriptTag, /\b(?:defer|async|src=)\b/);

  for (const [localStorage, expected] of [
    [new Map([[LOOK_KEY, 'kilim']]), KILIM],
    [new Map([[LOOK_KEY, 'linen']]), LINEN],
    [new Map([[LOOK_KEY, 'wrong']]), LINEN],
    [new Map(), LINEN],
    ['blocked', LINEN],
  ]) {
    let seenBeforePage = null;
    openPage({
      launcher: makeLauncher(),
      localStorage,
      beforePage: ({ document }) => { seenBeforePage = document.documentElement.getAttribute('data-skin'); },
    });
    assert.equal(seenBeforePage, expected);
  }

  const handler = createHandler({
    brains: {},
    config: { current: () => ({ baseUrl: 'https://launcher.test' }), isAllowed: () => false },
    publicDir: PUBLIC_DIR,
    log: () => {},
  });
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/`);
    assert.equal(res.status, 200);
    const csp = res.headers.get('content-security-policy') || '';
    assert.doesNotMatch(csp, /\b(?:script-src|default-src)\b/i);
    assert.match(csp, /frame-ancestors 'none'/);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});

test('#14 AC-4: the control is a labelled radio group in the footer in every page state', async () => {
  const html = read('index.html');
  assert.ok(html.indexOf('<footer') > html.indexOf('</main>'), 'footer follows main');

  const checkParts = (page) => {
    const footer = page.one('footer');
    const group = page.$('look');
    const label = page.$(group.getAttribute('aria-labelledby'));
    assert.ok(page.seen(footer) && page.seen(group));
    assert.equal(group.role, 'radiogroup');
    assert.equal(label?.textContent, 'Look');
    const radios = group.querySelectorAll('button');
    assert.equal(radios.length, 2);
    assert.deepEqual(radios.map((r) => [r.type, r.role, r.textContent]), [
      ['button', 'radio', 'Linen'],
      ['button', 'radio', 'Kilim'],
    ]);
    assert.equal(footer.querySelector('[role="switch"]'), null);
    assert.equal(footer.querySelector('input[type="checkbox"]'), null);
  };

  // Signed out
  checkParts(openPage({ launcher: makeLauncher() }));

  // Not listed (403)
  const denied = openPage({ launcher: () => ({ status: 403, body: { error: 'not-allowlisted' } }) });
  await denied.signIn();
  assert.ok(denied.seen(denied.$('not-listed')));
  checkParts(denied);

  // Signed in with 0, 1, and 3 brains
  for (const list of [[], [brain('harbor')], three()]) {
    const page = openPage({ launcher: makeLauncher(list) });
    await page.signIn();
    checkParts(page);
  }
});

test('#14 AC-4: arrow keys move between Linen and Kilim and ignore unrelated keys', async () => {
  const local = new Map();
  const page = openPage({ launcher: makeLauncher(), localStorage: local });
  addOutline(page);
  await page.signIn();
  const linen = page.$('look-linen');
  const kilim = page.$('look-kilim');

  linen.focus();
  for (const [key, target, look] of [
    ['ArrowRight', kilim, 'kilim'],
    ['ArrowDown', linen, 'linen'],
    ['ArrowLeft', kilim, 'kilim'],
    ['ArrowUp', linen, 'linen'],
  ]) {
    const ev = page.active().fire('keydown', { key });
    await page.settle();
    assert.equal(ev.prevented, true, key);
    assert.equal(page.active(), target, key);
    assertChoice(page, look);
    assert.equal(local.get(LOOK_KEY), look);
    assert.match(listWeave(page), look === 'kilim' ? /<path class="slab white"/ : /<rect class="slab part"/);
  }

  for (const key of ['Tab', 'Escape', 'a']) {
    const ev = page.active().fire('keydown', { key });
    await page.settle();
    assert.equal(ev.prevented, false, key);
    assertChoice(page, 'linen');
    assert.equal(local.get(LOOK_KEY), 'linen');
  }
});

test('#14 AC-4: styles use existing skin tokens and meet the 40px and 44px height rules', () => {
  const all = cssRules();
  const baseChoice = all.find((r) => !r.media && r.selector === '.look-choice');
  assert.ok(baseChoice, 'base .look-choice rule exists');
  assert.match(baseChoice.body, /min-height:\s*40px/);
  assert.match(baseChoice.body, /white-space:\s*nowrap/);
  const narrowChoice = all.find((r) => r.media.includes('max-width:860px') && r.selector === '.look-choice');
  assert.ok(narrowChoice, 'narrow .look-choice rule exists');
  assert.match(narrowChoice.body, /min-height:\s*44px/);

  const lookRules = all.filter((r) => r.selector.includes('.look') || r.selector.includes('footer'));
  for (const skin of [KILIM, LINEN]) {
    const own = lookRules.filter((r) => r.selector.startsWith(`[data-skin="${skin}"]`));
    assert.ok(own.some((r) => r.selector.includes('.look-label')), `skin ${skin} styles .look-label`);
    assert.ok(own.some((r) => r.selector.includes('.look-choice')), `skin ${skin} styles .look-choice`);
    assert.ok(own.some((r) => r.selector.includes('aria-checked="true"')), `skin ${skin} styles checked choice`);
    for (const r of own) {
      assert.doesNotMatch(r.body, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i, r.selector);
      assert.doesNotMatch(r.body, /box-shadow|font-family/i, r.selector);
      assert.doesNotMatch(r.body, /(?:^|;)\s*(?:min-)?height\s*:/i, `${r.selector} must inherit shared height`);
      for (const [, val] of r.body.matchAll(/border-radius:\s*([^;]+)/gi)) {
        assert.equal(val.trim(), 'var(--tp-round)', r.selector);
      }
    }
  }
});

test('#14 AC-5: choosing a look updates data-skin, storage and the drawing immediately', async () => {
  const local = new Map();
  const page = openPage({ launcher: makeLauncher(), localStorage: local });
  addOutline(page);

  // Signed out front door (ResizeObserver is absent in the stand-in, so switching triggers draw())
  await page.press(page.$('look-kilim'));
  assertChoice(page, 'kilim');
  assert.equal(local.get(LOOK_KEY), 'kilim');
  assert.match(frontWeave(page), /<path class="slab (?:black|white)"/);

  await page.press(page.$('look-linen'));
  assertChoice(page, 'linen');
  assert.equal(local.get(LOOK_KEY), 'linen');
  assert.match(frontWeave(page), /<rect class="slab sheet"/);

  // Signed in list and outline
  await page.signIn();
  assert.match(listWeave(page), /<rect class="slab part"/);
  assert.match(outlineWeave(page), /^<rect /);
  await page.press(page.$('look-kilim'));
  assertChoice(page, 'kilim');
  assert.equal(local.get(LOOK_KEY), 'kilim');
  assert.match(listWeave(page), /<path class="slab white"/);
  assert.match(outlineWeave(page), /^<path /);

  await page.press(page.$('look-linen'));
  assertChoice(page, 'linen');
  assert.equal(local.get(LOOK_KEY), 'linen');
  assert.match(listWeave(page), /<rect class="slab part"/);
  assert.match(outlineWeave(page), /^<rect /);
});

test('#14 AC-5: switching keeps the list, open details, log scroll, typed name, open question and focus', async () => {
  const page = openPage({ launcher: makeLauncher() });
  addOutline(page);
  await page.signIn();

  // Open details and scroll log
  await page.press(page.$('details-harbor'));
  const log = page.one('.log');
  log.scrollTop = 250;

  // Open Start fresh question with half-typed confirmation name
  await page.press(page.button('Start fresh', page.$('row-attic')));
  const freshField = page.$('type-attic');
  freshField.value = 'att';

  // Open Destroy question on another row
  await page.press(page.button('Destroy', page.$('row-harbor')));
  const destroySheet = page.$('ask-harbor').closest('.sheet');

  // Half-typed launch name and checkbox, keeping focus on #slug
  const slug = page.$('slug');
  const pub = page.$('publish-outside');
  slug.value = 'my-new';
  slug.fire('input');
  pub.checked = true;
  slug.focus();

  const harborRow = page.$('brain-harbor');
  const atticRow = page.$('brain-attic');
  const reefRow = page.$('brain-reef');

  // Click without moving focus (simulates pointer tap keeping focus where it was)
  page.$('look-kilim').fire('click');
  await page.settle();
  assertChoice(page, 'kilim');
  assert.equal(page.active(), slug);
  assert.equal(page.$('brain-harbor'), harborRow);
  assert.equal(page.$('brain-attic'), atticRow);
  assert.equal(page.$('brain-reef'), reefRow);
  assert.equal(page.one('.log'), log);
  assert.equal(log.scrollTop, 250);
  assert.equal(page.$('slug'), slug);
  assert.equal(slug.value, 'my-new');
  assert.equal(pub.checked, true);
  assert.equal(page.$('type-attic'), freshField);
  assert.equal(freshField.value, 'att');
  assert.equal(page.$('ask-harbor').closest('.sheet'), destroySheet);

  // Switch back with press (focus stays on the radio button)
  await page.press(page.$('look-linen'));
  assertChoice(page, 'linen');
  assert.equal(page.active(), page.$('look-linen'));
  assert.equal(page.one('.log'), log);
  assert.equal(log.scrollTop, 250);
  assert.equal(slug.value, 'my-new');
  assert.equal(freshField.value, 'att');
  assert.equal(page.$('ask-harbor').closest('.sheet'), destroySheet);
});
