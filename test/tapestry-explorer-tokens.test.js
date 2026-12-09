'use strict';
/**
 * tapestry-explorer-read #1: the design system's files, taken unchanged and kept to the Explorer, and the token script
 * that re-keys their custom properties to `.explorer`.
 *
 * Story: engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.md
 * ADR:   engineering-team/decisions/tapestry-explorer-read/0001-the-explorer-frame-and-a-concept-list-read.md
 * Plan:  engineering-team/stories/tapestry-explorer-read/1-open-the-explorer-and-see-every-concept.test-plan.md
 *
 * Stack-free. Stylesheets are read with the appearance suite's CSS reader (test/appearance-setting.test.js helpers).
 *
 *   T1      the design system's files in ui/src/pages/explorer/ds/, the two wordmark images, and SOURCE.md
 *           (Decision 7, "The files")
 *   T2..T6  scripts/explorer-tokens.js and its committed output ui/src/pages/explorer/explorer-tokens.css: the output
 *           equals the committed file, the role aliases stand on .explorer, only the allowed selectors, with custom
 *           properties alone on .explorer and its Dark form, the re-keying rules on small inputs written here, and the
 *           values that win (Decision 7, "The script" and "The root"; plan, "The token script")
 *   T7      the committed Wordmark, rendered through test/helpers/jsxRender.js (Decision 7, "Mounted pieces")
 *   T8      explorer.css and explorer-own-tokens.css: every selector under .explorer, no colour literal, no motion, and
 *           a :hover colour for each link rule (Decision 7, "Hand-built pieces", "Specificity")
 *   T9      no file under ui/src imports ds/tokens.css or ds/bundle.css; the frame or the page imports the Explorer's
 *           three stylesheets (Decision 7)
 *
 * The suite never runs scripts/explorer-tokens.js as a program and never writes into the repository. It requires the
 * script and calls buildExplorerTokens({ tokensCss, bundleCss }) while every fs write is refused, keeps refusing for
 * LINGER_MS after each call so a write the script defers (an unguarded async main, a timer) is refused too, and fails
 * if the script tried one.
 *
 * EXPECTED NOW (pre-implementation): every test FAILS, because none of the Explorer's files exist yet:
 * ui/src/pages/explorer/ (ds/, explorer-tokens.css, explorer-own-tokens.css, explorer.css, ExplorerPage.jsx,
 * ExplorerFrame.jsx), ui/public/explorer-ds/ and scripts/explorer-tokens.js. One guard inside T9 holds today and must
 * keep holding: no file under ui/src imports ds/tokens.css or ds/bundle.css. T9 still fails as a whole, on its second
 * half.
 */

const fs = require('fs');
const path = require('path');
const { parseCss, norm, hexToRgb } = require('./appearance-setting.test.js').helpers;
const { jsxEnv, all, lines, text } = require('./helpers/jsxRender');

const ROOT = path.resolve(__dirname, '..');
const UI_SRC = path.join(ROOT, 'ui/src');
const EXPLORER = path.join(UI_SRC, 'pages/explorer');
const DS = path.join(EXPLORER, 'ds');
const LOGO = path.join(ROOT, 'ui/public/explorer-ds/assets/logo');
const SCRIPT = path.join(ROOT, 'scripts/explorer-tokens.js');
const TOKENS_OUT = path.join(EXPLORER, 'explorer-tokens.css');
const OWN_TOKENS = path.join(EXPLORER, 'explorer-own-tokens.css');
const EXPLORER_CSS = path.join(EXPLORER, 'explorer.css');
const ADR = 'ADR tapestry-explorer-read/0001';
const PLAN_SCRIPT = 'the test plan, "The token script"';
const NL = String.fromCharCode(10);

const DARK = ':root[data-appearance="dark"] .explorer';
const GROUND = 'body:has(.explorer)';
const DARK_GROUND = ':root[data-appearance="dark"] body:has(.explorer)';
const TYPE_CLASSES = ['h2', 'h4', 'body', 'body-small', 'caption', 'mono'];
const ALIASES = ['--surface-page', '--surface-card', '--surface-muted', '--text-body', '--text-muted', '--text-link', '--border-hairline'];
const ALLOWED = ['.explorer', DARK, ...TYPE_CLASSES.map((c) => `.explorer .${c}`), GROUND, DARK_GROUND];

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg); }
const show = (v) => JSON.stringify(v);
const rel = (f) => path.relative(ROOT, f);

function need(id, file, why) {
  assert(fs.existsSync(file), `${id}: ${rel(file)} does not exist yet (${why})`);
  return fs.readFileSync(file, 'utf8');
}
const withoutComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
/**
 * parseCss, made to miss nothing a stylesheet holds. parseCss skips the body of every at-rule but @media and @supports,
 * and reads a statement at-rule (@charset, @import, `@layer a, b;`) as the start of the next rule's selector, which
 * it then skips too. So a statement at-rule is dropped, and @layer, @container, @scope and @starting-style are read as
 * @media is, with their prelude as the rule's context. @font-face and @keyframes stay skipped; T4 and T8 look for them
 * in the text.
 */
function readCss(css) {
  const code = withoutComments(css)
    .replace(/@[\w-]+[^{};]*;/g, ' ')
    .replace(/@(?:layer|container|scope|starting-style)(?![\w-])/g, '@media');
  return parseCss(code);
}

/** The value that wins for `prop` on rules whose selector is exactly `selector`, outside any at-rule; null if none. */
function winning(rules, selector, prop) {
  let v = null;
  for (const r of rules) if (!r.context && r.selector === selector) for (const [p, val] of r.decls) if (p === prop) v = val;
  return v;
}
function declsOf(rules, selector) {
  return rules.filter((r) => !r.context && r.selector === selector).flatMap((r) => r.decls);
}
const declText = (decls) => decls.map(([p, v]) => `${p}: ${norm(v)}`).join('; ');

/** A colour as RGB from hex, rgb() or hsl() (comma or space separated); null if it reads none of them. */
function rgbOf(value) {
  const v = norm(String(value)).replace(/ !important$/, '');
  if (/^#[0-9a-f]{6}$/.test(v)) return hexToRgb(v);
  let m = v.match(/^rgba?\(([\d.]+)[ ,]([\d.]+)[ ,]([\d.]+)/);
  if (m) return [m[1], m[2], m[3]].map(Number);
  m = v.match(/^hsla?\(([\d.]+)(?:deg)?[ ,]([\d.]+)%[ ,]([\d.]+)%/);
  if (!m) return null;
  const h = Number(m[1]) / 360;
  const s = Number(m[2]) / 100;
  const l = Number(m[3]) / 100;
  if (s === 0) return [l, l, l].map((x) => x * 255);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const ch = (t) => {
    let u = t;
    if (u < 0) u += 1;
    if (u > 1) u -= 1;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [ch(h + 1 / 3), ch(h), ch(h - 1 / 3)].map((x) => x * 255);
}
function sameColour(got, want) {
  if (norm(String(got)) === norm(want)) return true;
  const a = rgbOf(got);
  const b = rgbOf(want);
  return !!(a && b && a.every((x, i) => Math.abs(x - b[i]) <= 1));
}
/** The ground a rule paints: its last background or background-color. */
function groundOf(rules, selector) {
  let v = null;
  for (const [p, val] of declsOf(rules, selector)) if (p === 'background' || p === 'background-color') v = val;
  return v;
}

// ── the token script, required with every fs write refused ─────────────────────────────────────────────────────────

/**
 * Swap every fs call that writes for one that records the attempt and fails as its own API fails: a callback form
 * calls back with the error, a promise form rejects, a sync form throws. Opening a file is a write when its flags are
 * anything but read-only, so a read-only script (readFileSync, createReadStream, open with 'r') is never refused.
 */
function refuseWrites() {
  const attempts = [];
  const saved = [];
  const fail = (name, shown, args, form) => {
    attempts.push(`${name}(${shown})`);
    const err = new Error(`the test refused ${name}(${shown}): the token script must not write here`);
    if (form === 'promise') return Promise.reject(err);
    const cb = form === 'callback' && typeof args[args.length - 1] === 'function' ? args[args.length - 1] : null;
    if (cb) { process.nextTick(cb, err); return undefined; }
    throw err;
  };
  const swap = (obj, key, replacement) => {
    if (!obj || typeof obj[key] !== 'function') return;
    saved.push([obj, key, obj[key]]);
    obj[key] = replacement;
  };
  for (const k of ['writeFile', 'appendFile', 'copyFile', 'cp', 'rename', 'rm', 'rmdir', 'unlink', 'truncate', 'mkdir',
    'mkdtemp', 'symlink', 'link', 'chmod', 'chown', 'utimes']) {
    swap(fs, `${k}Sync`, (...args) => fail(`fs.${k}Sync`, String(args[0]), args, 'sync'));
    swap(fs, k, (...args) => fail(`fs.${k}`, String(args[0]), args, 'callback'));
    swap(fs.promises, k, (...args) => fail(`fs.promises.${k}`, String(args[0]), args, 'promise'));
  }
  swap(fs, 'createWriteStream', (...args) => fail('fs.createWriteStream', String(args[0]), args, 'sync'));
  const readOnly = (flags) => flags === undefined || flags === null || typeof flags === 'function' || flags === 0
    || ['r', 'rs', 'sr'].includes(flags);
  for (const [obj, k, name, form] of [[fs, 'openSync', 'fs.openSync', 'sync'], [fs, 'open', 'fs.open', 'callback'],
    [fs.promises, 'open', 'fs.promises.open', 'promise']]) {
    const original = obj[k];
    swap(obj, k, function openWithoutWriting(file, flags, ...rest) {
      if (!readOnly(flags)) return fail(name, `${String(file)}, ${String(flags)}`, [file, flags, ...rest], form);
      return original.call(obj, file, flags, ...rest);
    });
  }
  return { attempts, restore() { for (const [obj, key, fn] of saved.reverse()) obj[key] = fn; } };
}
// A script can start a write that lands after it returns (an async main with no require.main guard, a timer). The trap
// stays up this long after each call, so such a write is refused too and never reaches the repository.
const LINGER_MS = 250;
async function withWritesRefused(what, fn) {
  const trap = refuseWrites();
  let value;
  let thrown = null;
  try {
    try {
      value = fn();
    } catch (err) {
      thrown = err;
    }
    if (value && typeof value.then === 'function') value.then(() => {}, () => {});
    await new Promise((resolve) => setTimeout(resolve, LINGER_MS));
  } finally {
    trap.restore();
  }
  if (trap.attempts.length) throw new Error(`${what} tried to write: ${trap.attempts.join(', ')} (${PLAN_SCRIPT})`);
  if (thrown) throw new Error(`${what} threw: ${thrown.message}`);
  return value;
}
async function tokenScript(id) {
  assert(fs.existsSync(SCRIPT), `${id}: scripts/explorer-tokens.js does not exist yet (${ADR} Decision 7, "The script"; ${PLAN_SCRIPT})`);
  const mod = await withWritesRefused(`${id}: requiring scripts/explorer-tokens.js`, () => {
    delete require.cache[require.resolve(SCRIPT)];
    return require(SCRIPT);
  });
  assert(mod && typeof mod.buildExplorerTokens === 'function',
    `${id}: scripts/explorer-tokens.js must export buildExplorerTokens({ tokensCss, bundleCss }) (${PLAN_SCRIPT})`);
  return mod;
}
async function build(id, mod, input) {
  const out = await withWritesRefused(`${id}: buildExplorerTokens()`, () => mod.buildExplorerTokens(input));
  assert(typeof out === 'string', `${id}: buildExplorerTokens() returned ${out && typeof out.then === 'function' ? 'a Promise' : typeof out}; it returns the text of explorer-tokens.css (${PLAN_SCRIPT})`);
  return out;
}

// ── T1: the design system's files ──────────────────────────────────────────────────────────────────────────────────

test('T1: the design system\'s files stand in ui/src/pages/explorer/ds/, the two wordmark images in ui/public/explorer-ds/assets/logo/, and SOURCE.md names their source, the version and both images', () => {
  const wrong = [];
  for (const f of ['tokens.css', 'bundle.css', 'Button.jsx', 'Card.jsx', 'Wordmark.jsx', 'SOURCE.md']) {
    const file = path.join(DS, f);
    if (!fs.existsSync(file)) wrong.push(`${rel(file)} is missing`);
    else if (!fs.statSync(file).size) wrong.push(`${rel(file)} is empty`);
  }
  for (const f of ['wordmark-black.svg', 'wordmark-white.svg']) {
    const file = path.join(LOGO, f);
    if (!fs.existsSync(file)) wrong.push(`${rel(file)} is missing`);
    else if (!/<svg[\s>]/.test(fs.readFileSync(file, 'utf8'))) wrong.push(`${rel(file)} holds no <svg>`);
  }
  const sourceMd = path.join(DS, 'SOURCE.md');
  if (fs.existsSync(sourceMd)) {
    const src = fs.readFileSync(sourceMd, 'utf8');
    if (!/brainstorm-brand|published|https?:\/\//i.test(src)) wrong.push('SOURCE.md does not name where the files came from (the brand repository brainstorm-brand, or the design system\'s published page, by name or address)');
    const version = src.includes('1796703589-7a8c') || (/sync-tokens/.test(src) && /\b[0-9a-f]{7,40}\b/.test(src));
    if (!version) wrong.push('SOURCE.md names no version: the published page\'s 1796703589-7a8c, or the brand repository\'s commit taken by sync-tokens.sh');
    for (const img of ['wordmark-black.svg', 'wordmark-white.svg']) if (!src.includes(img)) wrong.push(`SOURCE.md does not name ${img}`);
  }
  assert(wrong.length === 0, `T1: ${wrong.join('; ')} (${ADR} Decision 7, "The files")`);
});

// ── T2 to T6: the token script and its output ──────────────────────────────────────────────────────────────────────

test('T2: buildExplorerTokens is exported, and its output for the two committed stylesheets equals the committed explorer-tokens.css', async () => {
  const mod = await tokenScript('T2');
  const source = fs.readFileSync(SCRIPT, 'utf8');
  assert(/require\.main\s*===?\s*module\b|\bmodule\s*===?\s*require\.main/.test(source),
    `T2: scripts/explorer-tokens.js writes only when run as a program, behind require.main === module (${PLAN_SCRIPT})`);
  const tokensCss = need('T2', path.join(DS, 'tokens.css'), `${ADR} Decision 7`);
  const bundleCss = need('T2', path.join(DS, 'bundle.css'), `${ADR} Decision 7`);
  const committed = need('T2', TOKENS_OUT, `${ADR} Decision 7: the script's output is committed`);
  const out = await build('T2', mod, { tokensCss, bundleCss });
  if (out !== committed) {
    const a = out.split(NL);
    const b = committed.split(NL);
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    throw new Error(`T2: the script's output differs from the committed ${rel(TOKENS_OUT)} at line ${i + 1}: the script gives ${show(a[i])}, the file holds ${show(b[i])} (${ADR} Decision 7: "a node suite checks that the script's output equals the committed file")`);
  }
});

test('T3: the seven role aliases stand on .explorer, and no other Explorer stylesheet declares them again', () => {
  const rules = readCss(need('T3', TOKENS_OUT, `${ADR} Decision 7`));
  const missing = ALIASES.filter((a) => winning(rules, '.explorer', a) === null);
  assert(missing.length === 0, `T3: ${rel(TOKENS_OUT)} declares no ${missing.join(', ')} on .explorer (${ADR} Decision 7: "the seven role aliases come with them")`);
  const others = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (p !== DS) walk(p); } else if (/\.css$/.test(e.name) && p !== TOKENS_OUT) others.push(p);
    }
  };
  walk(EXPLORER);
  const again = [];
  for (const file of others) {
    for (const r of readCss(fs.readFileSync(file, 'utf8'))) {
      for (const [p] of r.decls) if (ALIASES.includes(p)) again.push(`${rel(file)} declares ${p} on ${r.selector}`);
    }
  }
  assert(again.length === 0, `T3: ${again.join('; ')}; the aliases come only from explorer-tokens.css and follow Dark there (${ADR} Decision 7: "so no file declares them again")`);
});

/** Each declaration on .explorer or its Dark form that is not a custom property, as `selector { prop: value }`. */
function notCustomOnRoots(rules) {
  return rules.filter((r) => r.selector === '.explorer' || r.selector === DARK)
    .flatMap((r) => r.decls.filter(([p]) => !p.startsWith('--')).map(([p, v]) => `${r.context ? `${r.context} ` : ''}${r.selector} { ${p}: ${v} }`));
}

test('T4: every selector of explorer-tokens.css is .explorer, its Dark form, one of the six type classes under .explorer, or one of the two page-ground rules, and .explorer and its Dark form hold custom properties only; it holds no [data-theme, no @font-face and no .dark', () => {
  const css = need('T4', TOKENS_OUT, `${ADR} Decision 7`);
  const rules = readCss(css);
  const wrong = [];
  const stray = [...new Set(rules.map((r) => r.selector).filter((s) => !ALLOWED.includes(s)))];
  if (stray.length) wrong.push(`selectors outside the allowed set: ${stray.slice(0, 12).join(' | ')}${stray.length > 12 ? ` (and ${stray.length - 12} more)` : ''}`);
  const present = new Set(rules.filter((r) => !r.context).map((r) => r.selector));
  const absent = ALLOWED.filter((s) => !present.has(s));
  if (absent.length) wrong.push(`no rule for ${absent.join(' | ')}`);
  // Only custom properties re-key; bundle.css's `:root { color-scheme }` stays behind, because explorer.css sets
  // color-scheme per look on .explorer ("The root"). The type classes and the ground rules keep their own declarations.
  const notCustom = notCustomOnRoots(rules);
  if (notCustom.length) wrong.push(`declarations that are not custom properties on .explorer or its Dark form: ${notCustom.slice(0, 8).join('; ')}${notCustom.length > 8 ? ` (and ${notCustom.length - 8} more)` : ''}; only custom properties re-key, and explorer.css sets color-scheme per look on .explorer ("The root")`);
  const code = withoutComments(css);
  if (/\[data-theme/.test(code)) wrong.push('it holds [data-theme');
  if (/@font-face/.test(code)) wrong.push('it holds @font-face');
  if (/\.dark(?![\w-])/.test(code)) wrong.push('it holds .dark');
  assert(wrong.length === 0, `T4: ${wrong.join('; ')} (${ADR} Decision 7, "The script"; ${PLAN_SCRIPT})`);
});

test('T5: on small inputs, :root re-keys to .explorer, .dark to the Dark selector, a selector list through its :root member, a later value wins, only custom properties re-key (a color-scheme beside them is left out), other rules give nothing, the six type classes gain the .explorer scope, and the ground rules paint the resolved --surface-page', async () => {
  const mod = await tokenScript('T5');
  const typeRule = (cls, size, lh, family = 'var(--font-sans)', weight = 500) =>
    `.${cls} { font-family: ${family}; font-size: ${size}px; line-height: ${lh}px; font-weight: ${weight}; letter-spacing: 0; }`;
  const tokensCss = [
    '/* T5 tokens.css: written by the test */',
    '@font-face { font-family: "T5 Sans"; src: url("t5-sans.woff2") format("woff2"); }',
    ':root, [data-theme="dark"] {',
    '  --t5-from-list: 11px;',
    '  --t5-both: 1px;',
    '  --background: 0 0% 0%;',
    '}',
    '[data-theme="light"] {',
    '  --t5-light-only: 12px;',
    '  --background: 0 0% 100%;',
    '}',
    ':root {',
    '  --t5-root: 13px;',
    '}',
    typeRule('display', 64, 72),
    typeRule('h1', 48, 56),
    typeRule('h2', 32, 40),
    typeRule('h3', 24, 32),
    typeRule('h4', 20, 28),
    typeRule('body-large', 18, 28),
    typeRule('body', 16, 24),
    typeRule('body-emphasis', 16, 24, 'var(--font-sans)', 700),
    typeRule('body-small', 14, 20),
    typeRule('caption', 12, 16),
    typeRule('mono', 12, 18, 'var(--font-mono)'),
    '',
  ].join(NL);
  const bundleCss = [
    '/* T5 bundle.css: written by the test */',
    ':root {',
    '  --t5-both: 2px;',
    '  --background: 80 8% 95%;',
    '  --foreground: 220 10% 10%;',
    '  --surface-page: hsl(var(--background));',
    '  --text-body: hsl(var(--foreground));',
    '}',
    '.dark {',
    '  --background: 223 41% 7%;',
    '  --t5-dark-only: 14px;',
    '}',
    '*, ::before, ::after { --t5-star: 15px; box-sizing: border-box; }',
    'body { --t5-body: 16px; margin: 0; }',
    'h2 { font-size: 99px; }',
    'a:hover { color: hsl(var(--foreground)); }',
    // A declaration that is not a custom property, beside one that is, as bundle.css's `:root { color-scheme }`.
    ':root { color-scheme: light dark; --t5-scheme-root: 17px; }',
    '.dark { color-scheme: dark; --t5-scheme-dark: 18px; }',
    '',
  ].join(NL);
  const out = await build('T5', mod, { tokensCss, bundleCss });
  const rules = readCss(out);
  const wrong = [];
  const expect = (selector, prop, want, why) => {
    const got = winning(rules, selector, prop);
    if (got === null || norm(got) !== norm(want)) wrong.push(`${why}: ${prop} on ${selector} is ${show(got)}, want ${show(want)}`);
  };
  expect('.explorer', '--t5-root', '13px', ':root re-keys to .explorer');
  expect('.explorer', '--t5-from-list', '11px', 'the list ":root, [data-theme=dark]" re-keys through its :root member');
  expect('.explorer', '--t5-both', '2px', 'a later value of the same property wins');
  expect('.explorer', '--background', '80 8% 95%', 'a later value of the same property wins');
  expect('.explorer', '--surface-page', 'hsl(var(--background))', ':root re-keys to .explorer');
  expect(DARK, '--t5-dark-only', '14px', '.dark re-keys to the Dark selector');
  expect(DARK, '--background', '223 41% 7%', '.dark re-keys to the Dark selector');
  expect('.explorer', '--t5-scheme-root', '17px', 'a custom property beside color-scheme on :root re-keys');
  expect(DARK, '--t5-scheme-dark', '18px', 'a custom property beside color-scheme on .dark re-keys');
  // Only custom properties re-key: the color-scheme beside them is left out (plan, "The token script").
  const notCustom = notCustomOnRoots(rules);
  if (notCustom.length) wrong.push(`only custom properties re-key, yet ${notCustom.join('; ')} stands in the output`);
  const carried = rules.filter((r) => r.decls.some(([p, v]) => p === 'color-scheme' && norm(v) === 'light dark')).map((r) => r.selector);
  if (carried.length) wrong.push(`:root's color-scheme is left out, yet "color-scheme: light dark" stands on ${carried.join(', ')}`);
  for (const [prop, from] of [['--t5-light-only', '[data-theme="light"]'], ['--t5-star', '*'], ['--t5-body', 'body']]) {
    const where = rules.filter((r) => r.decls.some(([p]) => p === prop)).map((r) => r.selector);
    if (where.length) wrong.push(`${from} gives no custom property, yet ${prop} stands on ${where.join(', ')}`);
  }
  const code = withoutComments(out);
  if (/\[data-theme/.test(code)) wrong.push('the output holds [data-theme');
  if (/@font-face/.test(code)) wrong.push('the output holds @font-face');
  if (/\.dark(?![\w-])/.test(code)) wrong.push('the output holds .dark');
  const stray = [...new Set(rules.map((r) => r.selector).filter((s) => !ALLOWED.includes(s)))];
  if (stray.length) wrong.push(`selectors outside the allowed set: ${stray.join(' | ')}`);
  const input = parseCss(tokensCss);
  for (const cls of TYPE_CLASSES) {
    const want = declText(declsOf(input, `.${cls}`));
    const got = declText(declsOf(rules, `.explorer .${cls}`));
    if (got !== want) wrong.push(`.explorer .${cls} holds { ${got} }, want the input's .${cls} unchanged: { ${want} }`);
  }
  for (const cls of ['display', 'h1', 'h3', 'body-large', 'body-emphasis']) {
    if (rules.some((r) => r.selector.split(/[\s>+~]+/).includes(`.${cls}`))) wrong.push(`the type class .${cls} is not one of the six, yet it stands in the output`);
  }
  for (const [selector, want, look] of [[GROUND, 'hsl(80 8% 95%)', 'Light'], [DARK_GROUND, 'hsl(223 41% 7%)', 'Dark']]) {
    const got = groundOf(rules, selector);
    if (got === null) wrong.push(`no ${selector} rule paints the ${look} ground`);
    else if (/var\(/.test(got)) wrong.push(`${selector} paints ${show(got)}, which still holds var(; want the resolved --surface-page of ${look}, ${want}`);
    else if (!sameColour(got, want)) wrong.push(`${selector} paints ${show(got)}, want the resolved --surface-page of ${look}, ${want}`);
  }
  assert(wrong.length === 0, `T5: ${wrong.length} problem(s): ${wrong.join('; ')} (${ADR} Decision 7, "The script"; ${PLAN_SCRIPT})`);
});

test('T6: on the committed stylesheets, bundle.css wins over tokens.css on .explorer (--text-body is hsl(var(--foreground)), --space-4 is 1rem), and both ground rules hold no var(', () => {
  const rules = readCss(need('T6', TOKENS_OUT, `${ADR} Decision 7`));
  const wrong = [];
  for (const [prop, want] of [['--text-body', 'hsl(var(--foreground))'], ['--space-4', '1rem']]) {
    const got = winning(rules, '.explorer', prop);
    if (got === null || norm(got) !== norm(want)) wrong.push(`${prop} on .explorer is ${show(got)}, want ${show(want)} from bundle.css`);
  }
  for (const selector of [GROUND, DARK_GROUND]) {
    const decls = declsOf(rules, selector);
    if (!decls.length) wrong.push(`no ${selector} rule`);
    else if (decls.some(([, v]) => /var\(/.test(v))) wrong.push(`${selector} holds var(: { ${declText(decls)} }`);
  }
  assert(wrong.length === 0, `T6: ${wrong.join('; ')} (${ADR} Decision 7: tokens.css, then bundle.css, so a later value wins)`);
});

// ── T7: the committed Wordmark ─────────────────────────────────────────────────────────────────────────────────────

test('T7: the committed Wordmark, rendered with variant "black" and basePath "/explorer-ds/", draws the image /explorer-ds/assets/logo/wordmark-black.svg with the text "Brainstorm"', async () => {
  const file = path.join(DS, 'Wordmark.jsx');
  assert(fs.existsSync(file), `T7: ${rel(file)} does not exist yet (${ADR} Decision 7, "The files")`);
  const env = jsxEnv();
  let mod;
  try { mod = env.load(file); } catch (err) {
    throw new Error(`T7: ${rel(file)} did not load in the render harness: ${String(err.message).split(NL)[0]}`);
  }
  const Wordmark = typeof mod.default === 'function' ? mod.default : mod.Wordmark;
  assert(typeof Wordmark === 'function', `T7: ${rel(file)} exports no Wordmark component, as default or by name; it exports ${show(Object.keys(mod))}`);
  const tree = await env.mount(env.h(Wordmark, { variant: 'black', basePath: '/explorer-ds/' }));
  assert(env.errors.length === 0, `T7: rendering Wordmark raised ${env.errors.map((e) => e.message).join('; ')}`);
  const imgs = all(tree, (n) => n.type === 'img');
  const want = '/explorer-ds/assets/logo/wordmark-black.svg';
  assert(imgs.some((n) => n.props.src === want),
    `T7: Wordmark drew no image at ${want}; its images are ${show(imgs.map((n) => n.props.src))} (${ADR} Decision 7, "Mounted pieces")`);
  assert(lines(tree).includes('Brainstorm') || text(tree).trim() === 'Brainstorm',
    `T7: Wordmark carries no text "Brainstorm" (as the image's alt, a label or its text); it reads ${show(lines(tree))}`);
});

// ── T8: the Explorer's own stylesheets ─────────────────────────────────────────────────────────────────────────────

const scoped = (selector) => /^(:root\[data-appearance="dark"\] )?\.explorer(?![\w-])/.test(selector);
/** Each colour literal in a value: a hex colour, or rgb(), rgba(), hsl() or hsla() with no var( inside. */
function colourLiterals(value) {
  const found = value.match(/#[0-9a-fA-F]{3,8}(?![\w-])/g) || [];
  const re = /\b(?:rgba?|hsla?)\(/gi;
  let m;
  while ((m = re.exec(value))) {
    let depth = 0;
    let j = m.index + m[0].length - 1;
    for (; j < value.length; j++) {
      if (value[j] === '(') depth++;
      else if (value[j] === ')') { depth--; if (depth === 0) break; }
    }
    const call = value.slice(m.index, j + 1);
    if (!/var\(/.test(call)) found.push(call);
  }
  return found;
}
const lastCompound = (selector) => selector.split(/\s*[\s>+~]\s*/).pop();
// A link's states other than :hover. A rule for one of them is still a rule for the link, so the link's own :hover rule
// answers it: `.explorer a:focus-visible { outline }` is answered by `.explorer a:hover { color }`. A :hover rule
// that also names such a state (`a:focus:hover`) answers only a rule for that state.
const LINK_STATES = /:(?:link|any-link|visited|focus-visible|focus-within|focus|active)(?![\w-])/g;
const NOT = /:not\((?:[^()]|\([^()]*\))*\)/g;
/** A selector with :hover and any :not() taken out, so `a:not(.is-disabled):hover` answers `a`. */
const hoverKey = (selector) => selector.replace(/:hover(?![\w-])/g, '').replace(NOT, '').trim();
/**
 * A rule for a link: its subject is an `a` element, or the account menu's link class, which AvatarMenuLink draws on an
 * `a` (ui/src/components/AvatarMenuLink.jsx). A rule for a generated box (::after, :before) is not one, and neither is
 * a :hover rule itself.
 */
function isLinkRule(selector) {
  if (!scoped(selector) || /:hover(?![\w-])/.test(selector)) return false;
  const subject = lastCompound(selector);
  if (/::|:(?:before|after|first-line|first-letter)(?![\w-])/.test(subject)) return false;
  return /^a(?![\w-])/.test(subject) || subject.replace(LINK_STATES, '').replace(NOT, '') === '.bs-usermenu-link';
}

test('T8: explorer.css and explorer-own-tokens.css scope every selector under .explorer or its Dark form; explorer.css holds no colour literal and no motion, and each link rule has a :hover rule that sets its color', () => {
  const css = need('T8', EXPLORER_CSS, `${ADR} Decision 7, "Hand-built pieces"`);
  const own = need('T8', OWN_TOKENS, `${ADR} Decision 7, "The Explorer's own tokens"`);
  const wrong = [];
  for (const [file, text_] of [[EXPLORER_CSS, css], [OWN_TOKENS, own]]) {
    const out = [...new Set(readCss(text_).map((r) => r.selector).filter((s) => !scoped(s)))];
    if (out.length) wrong.push(`${rel(file)} has selectors outside .explorer and ${DARK}: ${out.slice(0, 10).join(' | ')}`);
  }
  const rules = readCss(css);
  const literals = [];
  const motion = [];
  for (const r of rules) {
    for (const [p, v] of r.decls) {
      for (const lit of colourLiterals(v)) literals.push(`${r.selector} { ${p}: ${lit} }`);
      if (/^animation(-|$)/.test(p)) motion.push(`${r.selector} { ${p}: ${v} }`);
      if (/^transition(-|$)/.test(p) && norm(v).replace(/ !important$/, '') !== 'none') motion.push(`${r.selector} { ${p}: ${v} }`);
    }
  }
  if (literals.length) wrong.push(`explorer.css holds colour literals: ${literals.slice(0, 10).join('; ')}`);
  if (/@keyframes/.test(withoutComments(css))) wrong.push('explorer.css holds @keyframes');
  if (motion.length) wrong.push(`explorer.css moves: ${motion.slice(0, 10).join('; ')}`);
  const hovered = new Set(rules
    .filter((r) => /:hover(?![\w-])/.test(r.selector) && r.decls.some(([p]) => p === 'color'))
    .map((r) => hoverKey(r.selector)));
  const links = [...new Set(rules.map((r) => r.selector).filter(isLinkRule))];
  // Without this the check below holds over an empty list: the account menu's links take --text-link, so explorer.css
  // holds at least one rule for a link.
  if (!links.length) wrong.push('explorer.css holds no rule for a link (an `a` element, or the account menu\'s .bs-usermenu-link), yet the account menu\'s links take --text-link ("The account menu\'s skin")');
  const bare = links.filter((s) => !hovered.has(hoverKey(s)) && !hovered.has(hoverKey(s.replace(LINK_STATES, ''))));
  if (bare.length) wrong.push(`link rules with no :hover rule that sets color: ${bare.join(' | ')}`);
  assert(wrong.length === 0, `T8: ${wrong.join('; ')} (${ADR} Decision 7: "Hand-built pieces", "Specificity"; design call 35)`);
});

// ── T9: which files import which stylesheets ───────────────────────────────────────────────────────────────────────

function filesUnder(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...filesUnder(p));
    else if (/\.(jsx?|tsx?|mjs|cjs|css)$/.test(e.name)) out.push(p);
  }
  return out;
}
/** Every module or stylesheet a source file names in an import, a require or an @import. */
function importsOf(src) {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`])\/\/.*/gm, '$1');
  const specs = [];
  for (const re of [
    /\bimport\s+(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /@import\s+(?:url\(\s*)?['"]?([^'")\s;]+)/g,
  ]) {
    let m;
    while ((m = re.exec(code))) specs.push(m[1]);
  }
  return specs;
}

test('T9: no file under ui/src imports ds/tokens.css or ds/bundle.css, and the Explorer\'s frame or page imports explorer-tokens.css, explorer-own-tokens.css and explorer.css', () => {
  const banned = [path.join(DS, 'tokens.css'), path.join(DS, 'bundle.css')];
  const leaks = [];
  for (const file of filesUnder(UI_SRC)) {
    for (const spec of importsOf(fs.readFileSync(file, 'utf8'))) {
      const resolved = spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : null;
      if ((resolved && banned.includes(resolved)) || /explorer\/ds\/(tokens|bundle)\.css$/.test(spec)) leaks.push(`${rel(file)} imports ${spec}`);
    }
  }
  assert(leaks.length === 0, `T9: ${leaks.join('; ')}; their rules would reach every page (${ADR} Decision 7: "No page imports ds/tokens.css or ds/bundle.css")`);
  const entries = ['ExplorerFrame.jsx', 'ExplorerPage.jsx'].map((f) => path.join(EXPLORER, f)).filter((f) => fs.existsSync(f));
  assert(entries.length > 0, `T9: neither ui/src/pages/explorer/ExplorerFrame.jsx nor ExplorerPage.jsx exists yet, so nothing imports the Explorer's stylesheets (${ADR} Decision 7)`);
  const imported = new Set();
  for (const file of entries) {
    for (const spec of importsOf(fs.readFileSync(file, 'utf8'))) if (spec.startsWith('.')) imported.add(path.resolve(path.dirname(file), spec));
  }
  const missing = [TOKENS_OUT, OWN_TOKENS, EXPLORER_CSS].filter((f) => !imported.has(f)).map(rel);
  assert(missing.length === 0, `T9: ${entries.map(rel).join(' and ')} import${entries.length === 1 ? 's' : ''} no ${missing.join(', ')} (${ADR} Decision 7)`);
});

// ── runner ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function run() {
  let pass = 0;
  let fail = 0;
  const failures = [];
  console.log(`${NL}tapestry-explorer-read #1: the design system's files, the token script and the Explorer's stylesheets${NL}`);
  for (const t of tests) {
    try {
      await t.fn();
      pass++;
      console.log(`  PASS  ${t.name}`);
    } catch (err) {
      fail++;
      failures.push({ name: t.name, message: err.message });
      console.log(`  FAIL  ${t.name}${NL}        ${err.message}`);
    }
  }
  console.log(`${NL}  ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

module.exports = { run };

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));
