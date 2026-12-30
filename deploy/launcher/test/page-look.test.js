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
    assert.ok(own.some((r) => r.selector.includes('[data-look=')), `skin ${skin} styles the choice that is on`);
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

test('#14 AC-5: switching look scrolls to keep the control at the same viewport top', async () => {
  const layout = (el, { root, world }) => {
    if (el.id !== 'look') return null;
    const docTop = root.getAttribute('data-skin') === KILIM ? 1984 : 1820;
    const top = docTop - world.scrollY;
    return { top, bottom: top + 40, width: 200, height: 40 };
  };
  const page = openPage({ launcher: makeLauncher(), layout });
  await page.signIn();
  page.world.scrollY = 1000;
  assert.equal(page.$('look').getBoundingClientRect().top, 820);

  await page.press(page.$('look-kilim'));
  assert.equal(page.world.scrollY, 1164);
  assert.equal(page.$('look').getBoundingClientRect().top, 820);

  page.$('look-kilim').focus();
  page.$('look-kilim').fire('keydown', { key: 'ArrowLeft' });
  await page.settle();
  assert.equal(page.world.scrollY, 1000);
  assert.equal(page.$('look').getBoundingClientRect().top, 820);
  assert.equal(page.$('look-linen').focusedWith?.preventScroll, true);

  // Short-page clamp: scrolls as close as scrolling allows
  page.world.scrollY = 0;
  page.world.maxScroll = 42;
  await page.press(page.$('look-kilim'));
  assert.equal(page.world.scrollY, 42);
  page.world.maxScroll = 0;
  await page.press(page.$('look-linen'));
  assert.equal(page.world.scrollY, 0);
});

test('#14 AC-3: inline script after footer syncs aria-checked and tabindex before page.js runs', () => {
  const html = read('index.html');
  const afterFooter = html.slice(html.indexOf('</footer>') + 9, html.indexOf('<script src="/page.js"'));
  const inline = afterFooter.match(/<script(?:\s[^>]*)?>[\s\S]*?<\/script>/i);
  assert.ok(inline, 'an inline script runs directly after footer and before page.js');
  assert.doesNotMatch(inline[0].match(/<script[^>]*>/i)[0], /\b(?:defer|async|src=)\b/i);

  for (const [localStorage, skin, checked] of [
    [new Map([[LOOK_KEY, 'kilim']]), KILIM, 'kilim'],
    [new Map([[LOOK_KEY, 'linen']]), LINEN, 'linen'],
    [new Map([[LOOK_KEY, 'rubbish']]), LINEN, 'linen'],
    [new Map(), LINEN, 'linen'],
    ['blocked', LINEN, 'linen'],
  ]) {
    let seen = null;
    openPage({
      launcher: makeLauncher(),
      localStorage,
      beforePage: ({ document }) => {
        const l = document.getElementById('look-linen');
        const k = document.getElementById('look-kilim');
        seen = {
          skin: document.documentElement.getAttribute('data-skin'),
          lChecked: l.getAttribute('aria-checked'),
          lTab: l.tabIndex,
          kChecked: k.getAttribute('aria-checked'),
          kTab: k.tabIndex,
        };
      },
    });
    assert.deepEqual(seen, {
      skin,
      lChecked: checked === 'linen' ? 'true' : 'false',
      lTab: checked === 'linen' ? 0 : -1,
      kChecked: checked === 'kilim' ? 'true' : 'false',
      kTab: checked === 'kilim' ? 0 : -1,
    });
  }
});

test('#14 AC-3: the choice that is on is drawn from data-skin on the root, never from aria-checked', () => {
  const rules = cssRules().filter((r) => r.selector.includes('.look-choice'));
  assert.deepEqual(rules.filter((r) => r.selector.includes('aria-checked')).map((r) => r.selector), [], 'no rule waits for aria-checked');
  // Each skin names its own choice as the one that is on, and never fills the other.
  for (const [skin, on, off] of [[KILIM, 'kilim', 'linen'], [LINEN, 'linen', 'kilim']]) {
    const filled = rules.filter((r) => /background:\s*var\(--tp-block\)/.test(r.body) && r.selector.startsWith(`[data-skin="${skin}"]`));
    assert.deepEqual(filled.map((r) => r.selector), [`[data-skin="${skin}"] .look-choice[data-look="${on}"]`]);
    const page = openPage({ launcher: makeLauncher(), localStorage: new Map([[LOOK_KEY, on]]) });
    assert.equal(page.$(`look-${on}`).dataset.look, on);
    assert.equal(page.$(`look-${off}`).dataset.look, off);
    assertChoice(page, on);
  }
});

test('#14 AC-4: fixed bottom messages add clearance under footer while visible and none when cleared', async () => {
  const all = cssRules();
  const wide = all.find((r) => !r.media && r.selector === 'body:has(.corner .toast) .foot');
  assert.ok(wide, 'wide clearance rule exists');
  assert.match(wide.body, /padding-bottom:\s*calc\(40px \+ var\(--toast-clear,/);
  const narrowReset = all.find((r) => r.media.includes('max-width:860px') && r.selector === 'body:has(.corner .toast) .foot');
  assert.ok(narrowReset, 'narrow reset rule exists for static #said toast');
  assert.match(narrowReset.body, /padding-bottom:\s*34px/);
  const narrowWait = all.find((r) => r.media.includes('max-width:860px') && r.selector === 'body:has(#list-wait .toast) .foot');
  assert.ok(narrowWait, 'narrow clearance rule exists for fixed #list-wait toast');
  assert.match(narrowWait.body, /padding-bottom:\s*calc\(34px \+ var\(--toast-clear,/);

  // Confirm .corner and #list-wait themselves were not moved or restyled
  const corner = all.find((r) => !r.media && r.selector === '.corner');
  assert.match(corner.body, /position:\s*fixed/);
  assert.match(corner.body, /bottom:\s*22px/);
  const narrowWaitPos = all.find((r) => r.media.includes('max-width:860px') && r.selector === '#list-wait');
  assert.match(narrowWaitPos.body, /position:\s*fixed/);
  assert.match(narrowWaitPos.body, /bottom:\s*22px/);

  // Desktop: running-brain toast in #said sets --toast-clear, Close clears it
  let cornerH = 0;
  let waitH = 0;
  const layout = (el) => {
    if (el.className.split(/\s+/).includes('corner')) return { top: 700, bottom: 700 + cornerH, width: 400, height: cornerH };
    if (el.id === 'list-wait') return { top: 700, bottom: 700 + waitH, width: 390, height: waitH };
    return null;
  };
  const h = { brains: [brain('reef', { status: 'creating', phase: 'starting' })] };
  const page = openPage({
    launcher: (method, urlPath) => {
      if (urlPath.endsWith('/status')) return { status: 200, body: { status: h.brains[0].status, phase: h.brains[0].phase, queued: false } };
      return { status: 200, body: { brains: h.brains, you: ME } };
    },
    innerWidth: 1440,
    layout,
  });
  await page.signIn();
  assert.equal(page.document.documentElement.style.getPropertyValue('--toast-clear'), '');

  cornerH = 92;
  Object.assign(h.brains[0], { status: 'running', phase: null });
  await page.pass(3500);
  assert.equal(page.document.documentElement.style.getPropertyValue('--toast-clear'), '114px');

  await page.press(page.button('Close', page.$('said')));
  assert.equal(page.document.documentElement.style.getPropertyValue('--toast-clear'), '');

  // Narrow (390px): static #said toast sets no --toast-clear, fixed #list-wait toast does
  page.world.innerWidth = 390;
  let resolveList;
  const pageNarrow = openPage({
    launcher: (method, urlPath) => {
      if (urlPath.endsWith('/status')) return { status: 200, body: { status: 'running', phase: null, queued: false } };
      if (resolveList) return new Promise((ok) => { resolveList = () => ok({ status: 200, body: { brains: h.brains, you: ME } }); });
      return { status: 200, body: { brains: [brain('reef', { status: 'creating', phase: 'starting' })], you: ME } };
    },
    innerWidth: 390,
    layout,
  });
  await pageNarrow.signIn();
  cornerH = 92;
  waitH = 0;
  Object.assign(h.brains[0], { status: 'running', phase: null, firmware: null });
  resolveList = true;
  await pageNarrow.pass(3500);
  assert.equal(pageNarrow.document.documentElement.style.getPropertyValue('--toast-clear'), '');

  waitH = 108;
  pageNarrow.$('list-wait').append(Object.assign(pageNarrow.document.createElement('div'), { className: 'toast' }));
  // Re-trigger via a look switch which invokes draw()
  await pageNarrow.press(pageNarrow.$('look-kilim'));
  assert.equal(pageNarrow.document.documentElement.style.getPropertyValue('--toast-clear'), '130px');

  pageNarrow.$('list-wait').replaceChildren();
  await pageNarrow.press(pageNarrow.$('look-linen'));
  assert.equal(pageNarrow.document.documentElement.style.getPropertyValue('--toast-clear'), '');
});

test('#14 AC-4: flex-column body keeps footer at window bottom on short pages without moving content above it', () => {
  const all = cssRules();
  const bodyRule = all.find((r) => !r.media && r.selector === 'body' && /min-height:\s*100vh/.test(r.body));
  assert.ok(bodyRule, 'body has min-height: 100vh');
  assert.match(bodyRule.body, /display:\s*flex/);
  assert.match(bodyRule.body, /flex-direction:\s*column/);
  const mainRule = all.find((r) => !r.media && r.selector === '#main');
  assert.ok(mainRule, '#main flex rule exists');
  assert.match(mainRule.body, /flex:\s*1 0 auto/);
  const footRule = all.find((r) => !r.media && r.selector === '.foot');
  assert.ok(footRule, '.foot flex rule exists');
  assert.match(footRule.body, /flex:\s*none/);
  const frontRule = all.find((r) => !r.media && r.selector === '#front');
  assert.ok(frontRule, '#front rule kept');
  assert.match(frontRule.body, /min-height:\s*calc\(100vh - 220px\)/);
  assert.match(frontRule.body, /overflow-x:\s*clip/);
});

test('#14 AC-5: switching warms and waits for the target look font before changing data-skin, with bounded wait and fonts.ready redraw', async () => {
  const makeFonts = () => {
    const loaded = new Set();
    const loads = [];
    let resolveReady;
    const ready = new Promise((ok) => { resolveReady = ok; });
    return {
      loaded,
      loads,
      ready,
      resolveReady: () => resolveReady(),
      check: (face) => loaded.has(face),
      load: (face) => {
        let ok;
        const p = new Promise((r) => { ok = () => { loaded.add(face); r([]); }; });
        loads.push({ face, resolve: ok, promise: p });
        return p;
      },
    };
  };

  // (a) Hover/focus warms Commissioner ahead of click; once loaded, click switches synchronously
  const fontsA = makeFonts();
  const pageA = openPage({ launcher: makeLauncher(), fonts: fontsA });
  await pageA.signIn();
  pageA.$('look').fire('pointerenter');
  assert.equal(fontsA.loads.filter((l) => l.face.includes('Commissioner')).length, 1);
  pageA.$('look').fire('focusin');
  assert.equal(fontsA.loads.filter((l) => l.face.includes('Commissioner')).length, 1, 'no duplicate load');
  fontsA.loads.find((l) => l.face.includes('Commissioner')).resolve();
  await pageA.settle();
  await pageA.press(pageA.$('look-kilim'));
  assertChoice(pageA, 'kilim');
  assert.equal(fontsA.loads.filter((l) => l.face.includes('Commissioner')).length, 1, 'reused warmed font');

  // (b) Clicking before warmup holds data-skin until font loads, then switches and clears timer
  const fontsB = makeFonts();
  const pageB = openPage({ launcher: makeLauncher(), fonts: fontsB });
  await pageB.signIn();
  const beforeTimers = pageB.timers();
  pageB.$('look-kilim').fire('click');
  await pageB.settle();
  assert.equal(pageB.document.documentElement.getAttribute('data-skin'), LINEN, 'holds Linen while font loads');
  fontsB.loads.find((l) => l.face.includes('Commissioner')).resolve();
  await pageB.settle();
  assertChoice(pageB, 'kilim');
  assert.match(listWeave(pageB), /<path class="slab white"/);
  assert.equal(pageB.timers(), beforeTimers, 'timeout timer cleared');

  // (c) Stalled font load gives up after 120ms, switches anyway, then fonts.ready redraws and re-anchors scroll
  const fontsC = makeFonts();
  let extraShift = 0;
  const layoutC = (el, { root, world }) => {
    if (el.id !== 'look') return null;
    const base = root.getAttribute('data-skin') === KILIM ? 1984 : 1820;
    const top = base + extraShift - world.scrollY;
    return { top, bottom: top + 40, width: 200, height: 40 };
  };
  const pageC = openPage({ launcher: makeLauncher(), fonts: fontsC, layout: layoutC });
  await pageC.signIn();
  pageC.world.scrollY = 1000;
  pageC.$('look-kilim').fire('click');
  await pageC.pass(119);
  assert.equal(pageC.document.documentElement.getAttribute('data-skin'), LINEN, 'still waiting at 119ms');
  await pageC.pass(1);
  assertChoice(pageC, 'kilim');
  assert.equal(pageC.world.scrollY, 1164);

  // Font arrives later and shifts layout by -23px
  extraShift = -23;
  pageC.$('yours').querySelector('.loom').innerHTML = '';
  fontsC.resolveReady();
  await pageC.settle();
  assert.match(listWeave(pageC), /<path class="slab white"/, 'fonts.ready redraws');
  assert.equal(pageC.world.scrollY, 1141, 'fonts.ready re-anchors scroll');
  assert.equal(pageC.$('look').getBoundingClientRect().top, 820);

  // (d) Latest choice wins: Kilim pending then Linen clicked keeps Linen when Kilim resolves late
  const fontsD = makeFonts();
  fontsD.loaded.add("400 15.5px 'Instrument Sans'");
  const pageD = openPage({ launcher: makeLauncher(), fonts: fontsD });
  await pageD.signIn();
  pageD.$('look-kilim').fire('click');
  await pageD.settle();
  pageD.$('look-linen').fire('click');
  await pageD.settle();
  assertChoice(pageD, 'linen');
  fontsD.loads.find((l) => l.face.includes('Commissioner')).resolve();
  await pageD.settle();
  assertChoice(pageD, 'linen');
});

test('#14 AC-5: a choice is stored at the press, before the wait for the font, and the last one wins', async () => {
  const setUp = async () => {
    const waiting = [];
    const fonts = { check: () => false, load: () => new Promise((ok) => { waiting.push(ok); }), ready: new Promise(() => {}) };
    const local = new Map();
    const page = openPage({ launcher: makeLauncher(), localStorage: local, fonts });
    await page.signIn();
    return { page, local, arrive: async () => { waiting.forEach((ok) => ok([])); await page.settle(); } };
  };
  const cookie = (page) => page.world.cookies.at(-1)?.split(';')[0];

  // By pointer: read in the same moment as the press, as when the page is left at once.
  const a = await setUp();
  a.page.$('look-kilim').fire('click');
  assert.equal(a.local.get(LOOK_KEY), 'kilim', 'stored at the press');
  assert.equal(cookie(a.page), 'tapestry_look=kilim', 'cookie written at the press');
  assertChoice(a.page, 'linen');
  await a.arrive();
  assertChoice(a.page, 'kilim');
  assert.equal(a.page.world.cookies.length, 1, 'one press writes one cookie');

  // By key.
  const b = await setUp();
  b.page.$('look-linen').focus();
  b.page.$('look-linen').fire('keydown', { key: 'ArrowRight' });
  assert.equal(b.local.get(LOOK_KEY), 'kilim', 'stored at the key press');

  // A second choice during the wait is the one stored and shown.
  const c = await setUp();
  c.page.$('look-kilim').fire('click');
  c.page.$('look-linen').fire('click');
  assert.equal(c.local.get(LOOK_KEY), 'linen');
  assert.equal(cookie(c.page), 'tapestry_look=linen');
  await c.arrive();
  assertChoice(c.page, 'linen');
  assert.equal(c.local.get(LOOK_KEY), 'linen');
  assert.equal(cookie(c.page), 'tapestry_look=linen');
});

test('#14 AC-4: arrow handler ignores Alt, Ctrl, Meta and Shift shortcuts', async () => {
  const local = new Map();
  const page = openPage({ launcher: makeLauncher(), localStorage: local });
  await page.signIn();
  const linen = page.$('look-linen');
  linen.focus();
  for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
    for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
      const ev = linen.fire('keydown', { key, [mod]: true });
      await page.settle();
      assert.equal(ev.prevented, false, `${mod}+${key} not prevented`);
      assertChoice(page, 'linen');
      assert.equal(local.has(LOOK_KEY), false, `${mod}+${key} wrote nothing`);
      assert.equal(page.active(), linen, `${mod}+${key} kept focus`);
    }
  }
});

test('#14 AC-7: choosing a look writes the tapestry_look cookie with exact value and attributes', async () => {
  const local = new Map();
  const page = openPage({
    launcher: makeLauncher(),
    localStorage: local,
    location: { origin: 'https://tapestry.ninja', host: 'tapestry.ninja', hostname: 'tapestry.ninja', protocol: 'https:' },
  });
  page.world.cookieValue = 'tapestry_look=kilim';
  assertChoice(page, 'linen');
  assert.equal(page.world.cookieReads, 0, 'launch page does not read the cookie');

  await page.press(page.$('look-kilim'));
  assert.equal(page.world.cookies.at(-1), 'tapestry_look=kilim; Path=/; Max-Age=31536000; SameSite=Lax; Domain=tapestry.ninja; Secure');

  page.$('look-kilim').focus();
  page.$('look-kilim').fire('keydown', { key: 'ArrowLeft' });
  await page.settle();
  assert.equal(page.world.cookies.at(-1), 'tapestry_look=linen; Path=/; Max-Age=31536000; SameSite=Lax; Domain=tapestry.ninja; Secure');
  assert.equal(page.world.cookieReads, 0, 'launch page never reads the cookie');
});

test('#14 AC-7: on load, writes cookie only when localStorage holds a valid value', () => {
  const loc = { origin: 'https://tapestry.ninja', host: 'tapestry.ninja', hostname: 'tapestry.ninja', protocol: 'https:' };
  for (const stored of ['kilim', 'linen']) {
    const page = openPage({ launcher: makeLauncher(), localStorage: new Map([[LOOK_KEY, stored]]), location: loc });
    assert.deepEqual(page.world.cookies, [`tapestry_look=${stored}; Path=/; Max-Age=31536000; SameSite=Lax; Domain=tapestry.ninja; Secure`]);
  }
  for (const localStorage of [
    new Map(),
    new Map([[LOOK_KEY, '']]),
    new Map([[LOOK_KEY, '1']]),
    new Map([[LOOK_KEY, '2']]),
    new Map([[LOOK_KEY, 'Kilim']]),
    new Map([[LOOK_KEY, 'dark']]),
    new Map([[LOOK_KEY, '__proto__']]),
    new Map([[LOOK_KEY, 'unknown']]),
    'blocked',
  ]) {
    const page = openPage({ launcher: makeLauncher(), localStorage, location: loc });
    assert.deepEqual(page.world.cookies, []);
  }
});

test('#14 AC-7: cookie Domain and Secure attributes match host and protocol', async () => {
  const cases = [
    [{ origin: 'https://tapestry.ninja', host: 'tapestry.ninja', hostname: 'tapestry.ninja', protocol: 'https:' }, 'Domain=tapestry.ninja', true],
    [{ origin: 'http://tapestry.ninja', host: 'tapestry.ninja', hostname: 'tapestry.ninja', protocol: 'http:' }, 'Domain=tapestry.ninja', false],
    [{ origin: 'https://localhost', host: 'localhost', hostname: 'localhost', protocol: 'https:' }, null, true],
    [{ origin: 'http://localhost', host: 'localhost', hostname: 'localhost', protocol: 'http:' }, null, false],
    [{ origin: 'http://barehost', host: 'barehost', hostname: 'barehost', protocol: 'http:' }, null, false],
    [{ origin: 'http://127.0.0.1', host: '127.0.0.1', hostname: '127.0.0.1', protocol: 'http:' }, null, false],
    [{ origin: 'https://127.0.0.1', host: '127.0.0.1', hostname: '127.0.0.1', protocol: 'https:' }, null, true],
    [{ origin: 'http://[::1]', host: '[::1]', hostname: '[::1]', protocol: 'http:' }, null, false],
    [{ origin: 'http://[::ffff:127.0.0.1]', host: '[::ffff:127.0.0.1]', hostname: '[::ffff:127.0.0.1]', protocol: 'http:' }, null, false],
  ];
  for (const [loc, expectedDomain, expectedSecure] of cases) {
    const page = openPage({ launcher: makeLauncher(), location: loc });
    await page.press(page.$('look-kilim'));
    const written = page.world.cookies.at(-1);
    assert.ok(written, `cookie written for ${loc.origin}`);
    const parts = written.split('; ');
    assert.equal(parts[0], 'tapestry_look=kilim');
    assert.ok(parts.includes('Path=/'), written);
    assert.ok(parts.includes('Max-Age=31536000'), written);
    assert.ok(parts.includes('SameSite=Lax'), written);
    assert.equal(parts.find((p) => p.startsWith('Domain=')) ?? null, expectedDomain, written);
    assert.equal(parts.includes('Secure'), expectedSecure, written);
  }
});

test('#14 AC-7: a throwing document.cookie setter fails silently on load and on switch', async () => {
  const local = new Map([[LOOK_KEY, 'kilim']]);
  let attempts = 0;
  const page = openPage({
    launcher: makeLauncher(),
    localStorage: local,
    cookie: {
      get: () => '',
      set: () => { attempts += 1; throw new Error('cookie blocked'); },
    },
  });
  addOutline(page);
  await page.signIn();
  assertChoice(page, 'kilim');
  assert.match(listWeave(page), /<path class="slab white"/);

  await page.press(page.$('look-linen'));
  assertChoice(page, 'linen');
  assert.equal(local.get(LOOK_KEY), 'linen');
  assert.match(listWeave(page), /<rect class="slab part"/);

  page.$('look-linen').focus();
  page.$('look-linen').fire('keydown', { key: 'ArrowRight' });
  await page.settle();
  assertChoice(page, 'kilim');
  assert.equal(local.get(LOOK_KEY), 'kilim');
  assert.match(listWeave(page), /<path class="slab white"/);
  assert.equal(attempts, 3, 'attempted cookie write on load, click and arrow key');
});

const LOGO = () => read('index.html').match(/<a class="logo"[^>]*>(<svg[\s\S]*?<\/svg>)/)[1];

test('#15 AC-1: the logo\'s name is painted with one gradient, and each part of the mark is one solid colour', () => {
  const svg = LOGO();
  const gradients = [...svg.matchAll(/<linearGradient ([^>]*)>([\s\S]*?)<\/linearGradient>/g)];
  assert.equal(gradients.length, 1);
  assert.equal(gradients[0][1], 'id="tapestry-name" gradientUnits="userSpaceOnUse" x1="117" y1="90" x2="352" y2="42"');
  const stops = [...gradients[0][2].matchAll(/<stop offset="([^"]+)" stop-color="([^"]+)">/g)].map((m) => m.slice(1));
  assert.deepEqual(stops, [['0', 'var(--logo-name-1)'], ['1', 'var(--logo-name-2)']]);
  const paint = [...svg.matchAll(/<path d="[^"]+" fill="([^"]+)"(?: stroke="([^"]+)")?/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(paint, [
    ['var(--logo-ink)', undefined], ['var(--logo-thread-1)', undefined], ['var(--logo-thread-2)', undefined],
    ['url(#tapestry-name)', 'url(#tapestry-name)'],
  ]);
  assert.equal(read('index.html').split('id="tapestry-name"').length, 2, 'the page has the id once');
});

test('#15 AC-1: every rule that colours the mark colours the name for the same ground', () => {
  const sets = cssRules().filter((rule) => /--logo-thread-2:\s*var/.test(rule.body));
  assert.equal(sets.length, 6, 'Light, Dark and the system\'s Dark, in each of the two looks');
  for (const { media, selector, body } of sets) {
    const [, ground] = body.match(/--logo-thread-2:\s*var\(--logo-(light|dark)-thread-2\)/);
    for (const part of ['ink', 'thread-1', 'thread-2', 'name-1', 'name-2']) {
      const found = [...body.matchAll(new RegExp(`--logo-${part}:\\s*([^;]+);`, 'g'))].map((m) => m[1]);
      assert.deepEqual(found, [`var(--logo-${ground}-${part})`], `${media} ${selector}: ${part}`);
    }
  }
  const css = read('page.css');
  const colours = Object.fromEntries([...css.matchAll(/--logo-((?:light|dark)-name-[12]):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(colours, { 'light-name-1': '#3a1296', 'light-name-2': '#7a35e8', 'dark-name-1': '#8f66ff', 'dark-name-2': '#d3c4ff' });
});
