'use strict';
/**
 * brains-launcher #13: the launch page has two looks, and starts in Linen.
 * Story: engineering-team/stories/brains-launcher/13-the-launch-page-in-linen.md
 *
 * There is no layout here, so these hold what each look draws and what the stylesheet has for it. The pictures are checked in a browser.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { openPage, read, ME } = require('./page-stand-in');

const KILIM = '1';
const LINEN = '2';
const brain = (slug, more = {}) => ({
  slug, ownerPubkey: ME, ownerLabel: 'Sam', status: 'running', createdAt: '2026-12-20T12:00:00Z', reapAfter: null, build: null, updatedAt: null,
  url: `https://${slug}.launcher.test`, phase: null, queued: false, firmware: 'v1', readAccess: 'private', ...more,
});
const three = () => [brain('harbor'), brain('attic', { status: 'stopped', reapAfter: '2026-12-30T12:00:00Z' }), brain('reef', { phase: 'updating' })];

/** A page that is signed in with these three brains, in the look it starts in or in the one given. */
async function signedIn(skin) {
  const page = openPage({ launcher: (method, path) => ({ status: 200, body: path.endsWith('/status') ? { status: 'running', phase: 'updating', queued: false } : { brains: three(), you: ME, slug: 'harbor', url: brain('harbor').url } }) });
  if (skin) page.document.documentElement.dataset.skin = skin;
  // The stand-in does not read markup that is set as a string, so the page gets one empty outline to draw.
  page.$('main').append(Object.assign(page.document.createElement('svg'), { className: 'edge', id: 'outline' }));
  await page.signIn();
  return page;
}
const list = (page) => page.$('yours').querySelector('.loom').innerHTML;
const front = (page) => page.one('.banner .loom').innerHTML;
const outline = (page) => page.$('outline').innerHTML;
/** Another key signs the next call, so the page goes back to the front door and draws it. */
async function toTheFrontDoor(page) {
  page.world.key = 'a'.repeat(64);
  await page.press(page.$('details-harbor'));
  assert.ok(page.seen(page.$('sign-in')), 'the front door is on the page');
}

test('#13 AC-1: the page starts in Linen', () => {
  assert.match(read('index.html'), /<html lang="en" data-skin="2">/);
});

/** The rules of page.css as [selectors, body], without the fonts and the comments. */
const RULES = [...read('page.css').split('\n').filter((line) => line.length < 1000).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(([, selectors, body]) => [selectors.trim().replace(/\s+/g, ' '), body]);

test('#13 AC-1: both looks set the same colours in light and in dark', () => {
  for (const skin of [KILIM, LINEN]) {
    const of = (rest) => RULES.find(([s, body]) => s.startsWith(`[data-skin="${skin}"]${rest}`) && body.includes('--tp-ground:'))?.[1];
    const [light, byChoice, bySetting] = [RULES.find(([s, body]) => s === `[data-skin="${skin}"]` && body.includes('--tp-ground:'))?.[1], of(':is([data-appearance="dark"]'), of(':not([data-appearance]')];
    assert.ok(light && bySetting && byChoice, `skin ${skin} has colours for light, for dark, and for a computer that is set to dark`);
    const names = (body) => [...body.matchAll(/(--(?:tp|logo)-[\w-]+):\s*(?:#|var|0 0)/g)].map((m) => m[1]).sort();
    const tidy = (body) => body.replace(/\s+/g, ' ').trim();
    assert.deepEqual(names(byChoice), names(light), `skin ${skin}: every colour of light has one in dark`);
    assert.equal(tidy(bySetting), tidy(byChoice), `skin ${skin}: dark is the same however it was chosen`);
  }
});

test('#13 AC-2: the stylesheet has rules for each part of the page in both looks', () => {
  const parts = ['body', ':focus-visible', '[data-ring]:focus', '.who', 'h1', 'h2', '.banner h1', '.warning', '.btn', '.btn.quiet', '.plain', '.plain[aria-disabled=true]',
    '.namebar', '.namebar::before', '.namebar.bad::before', '.namein textarea', '.onoff span', '.hint', '.wrong', '.in', '.brain-name', '.brain-now .pct', '.mark.fail',
    '.failbox', '.sheet.end', '.stubs path', '.edge path', '.toast', '.log', '.others .brain-bar', '.keybox code', '.noticeline', '.loom path', '.loom .t1', '.loom .t2'];
  const all = new Set(RULES.flatMap(([selectors]) => selectors.split(/,\s*(?![^(]*\))/)));
  for (const skin of [KILIM, LINEN]) {
    assert.deepEqual(parts.filter((part) => ![part, part.replace('.edge path', '.edge rect')].some((p) => all.has(`[data-skin="${skin}"] ${p}`))), [], `skin ${skin} has a rule for each of these`);
  }
});

test('#13 AC-3: a page in Kilim gets leaning bars, and a page in Linen gets sheets and plain rows', async () => {
  const kilim = await signedIn(KILIM);
  assert.match(list(kilim), /<path class="slab white"/, 'a bar behind each brain');
  assert.match(list(kilim), /<path class="slab black"/, 'a black start on the busy one');
  assert.doesNotMatch(list(kilim), /<rect/);
  assert.match(outline(kilim), /^<path d="M14\.5 /, 'the outline leans');
  await toTheFrontDoor(kilim);
  assert.equal(front(kilim).match(/<path class="slab (?:black|white)"/g)?.length, 3);

  const linen = await signedIn();
  assert.doesNotMatch(list(linen), /slab white|slab black/, 'a brain is a plain row');
  assert.equal(list(linen).match(/<rect class="slab part"/g)?.length, 1, 'the busy one has a tinted start');
  assert.match(outline(linen), /^<rect /, 'the outline is square');
  await toTheFrontDoor(linen);
  assert.equal(front(linen).match(/<rect class="slab sheet"/g)?.length, 3);
  assert.doesNotMatch(front(linen), /class="cut/);
});

test('#13 AC-3: when the look changes, the next drawing is in the new one', async () => {
  const page = await signedIn();
  const linen = list(page);
  assert.match(linen, /<rect class="slab part"/);
  page.document.documentElement.dataset.skin = KILIM;
  await page.press(page.$('destroy-harbor'));
  assert.match(list(page), /<path class="slab white"/);
  assert.match(outline(page), /^<path /);
  page.document.documentElement.dataset.skin = LINEN;
  await page.press(page.button('Keep'));
  assert.equal(list(page), linen);
});

test('#13 AC-3: in both looks the thread stops at a stopped brain', async () => {
  for (const skin of [KILIM, LINEN]) {
    const page = await signedIn(skin);
    const threads = [...list(page).matchAll(/<path class="t[^>]* d="([^"]+)"/g)].flatMap(([, d]) => d.split('M').filter(Boolean));
    const runs = threads.map((run) => run.match(/-?[\d.]+/g).map(Number)).map((n) => [n[1], n[n.length - 1]]);
    assert.ok(runs.length > 1);
    assert.equal(list(page).includes('<rect'), skin === LINEN, `skin ${skin} has its own drawing`);
    // In the stand-in the stopped brain is the second row, from 100 to 190.
    assert.deepEqual(runs.filter(([from, to]) => from < 190 && to > 100), [], `skin ${skin}`);
  }
});

test('#13 AC-5: the stylesheet names no file or address outside itself', () => {
  const css = read('page.css');
  assert.deepEqual([...css.matchAll(/url\(\s*["']?([^)]{0,30})/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:font/woff2;base64,')), []);
  assert.doesNotMatch(css, /@import|https?:|src:\s*local\(/);
  const faces = [...css.matchAll(/@font-face\s*\{\s*font-family:\s*['"]?([\w ]+)/g)].map((m) => m[1]);
  assert.deepEqual(faces.sort(), ['Commissioner', 'Instrument Sans', 'Red Hat Mono']);
});

test('#13 AC-5: the page asks for its own script and stylesheet and nothing else', () => {
  const html = read('index.html');
  assert.deepEqual([...html.matchAll(/<(?:link|script|img|iframe|source)\b[^>]*?(?:href|src)="([^"]{0,22})/g)].map((m) => m[1]), ['data:image/svg+xml,%3C', '/page.css', '/page.js']);
  assert.doesNotMatch(read('page.js'), /\bimport\b\s*[({*'"\w]|\brequire\(/);
});
