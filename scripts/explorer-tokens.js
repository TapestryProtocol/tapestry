#!/usr/bin/env node
/**
 * Writes the Explorer's tokens from the design system's two stylesheets (tapestry-explorer-read #1,
 * ADR tapestry-explorer-read/0001 Decision 7, "The script").
 *
 *   node scripts/explorer-tokens.js
 *
 * It reads ui/src/pages/explorer/ds/tokens.css and then ds/bundle.css, the order the design system loads them, so a
 * later value wins. It writes ui/src/pages/explorer/explorer-tokens.css and nothing else:
 *   - every custom property declared on :root, under .explorer, and every one declared on .dark, the design system's
 *     Dark class, under :root[data-appearance="dark"] .explorer. A selector list counts through its :root or .dark
 *     member. Any other rule, such as [data-theme="light"], * or body, gives nothing, and a declaration that is no
 *     custom property stays behind;
 *   - the six type classes the design guide uses (h2, h4, body, body-small, caption, mono), unchanged, under .explorer;
 *   - the page ground: body:has(.explorer) and its Dark form, painted with the value --surface-page resolves to in
 *     each look.
 * It writes no @font-face. The product serves Figtree and IBM Plex Mono itself.
 *
 * No page imports the two stylesheets themselves, because their rules would reach every page. Run this after a sync
 * of ds/ and commit its output. test/tapestry-explorer-tokens.test.js checks that the output equals the committed file.
 */

const fs = require('fs');
const path = require('path');

const DS = path.join(__dirname, '../ui/src/pages/explorer/ds');
const OUT = path.join(__dirname, '../ui/src/pages/explorer/explorer-tokens.css');

const LIGHT = '.explorer';
const DARK = ':root[data-appearance="dark"] .explorer';
const GROUND = 'body:has(.explorer)';
const DARK_GROUND = ':root[data-appearance="dark"] body:has(.explorer)';
const TYPE_CLASSES = ['h2', 'h4', 'body', 'body-small', 'caption', 'mono'];

/** Splits `text` at each `sep` that stands outside quotes and parentheses. */
function splitTop(text, sep) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let cur = '';
  for (const c of text) {
    if (quote) { if (c === quote) quote = null; }
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === sep && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  parts.push(cur);
  return parts;
}

/** The index of the brace that closes the one at `open`, skipping quoted text. */
function closeOf(src, open) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) { if (c === quote) quote = null; }
    else if (c === '"' || c === "'") quote = c;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return i;
  }
  return src.length;
}

/**
 * The rules of a stylesheet that stand outside any at-rule, in order, as { selectors, decls }. It skips @keyframes and
 * @font-face. Any other at-rule that holds a :root or .dark rule throws, so a sync that wraps tokens in one stops here.
 */
function rulesOf(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let i = 0;
  while (i < src.length) {
    const open = src.indexOf('{', i);
    if (open === -1) break;
    const close = closeOf(src, open);
    // A statement at-rule such as @import ends with a semicolon before the next rule's selector.
    const prelude = src.slice(i, open).split(';').pop().trim();
    if (!prelude.startsWith('@')) {
      const decls = [];
      for (const part of splitTop(src.slice(open + 1, close), ';')) {
        const colon = part.indexOf(':');
        if (colon === -1) continue;
        const prop = part.slice(0, colon).trim();
        const value = part.slice(colon + 1).replace(/\s+/g, ' ').trim();
        if (prop && value) decls.push([prop, value]);
      }
      rules.push({ selectors: splitTop(prelude, ',').map((s) => s.replace(/\s+/g, ' ').trim()), decls });
    } else if (!/^@(keyframes|font-face)\b/.test(prelude) && /:root|\.dark(?![\w-])/.test(src.slice(open + 1, close))) {
      throw new Error(`explorer-tokens: ${prelude.replace(/\s+/g, ' ')} holds a :root or .dark rule, which the script cannot read`);
    }
    i = close + 1;
  }
  return rules;
}

/** The value --surface-page resolves to among `props`, with every var() replaced. Throws when it cannot. */
function groundOf(props) {
  const value = props.get('--surface-page');
  if (!value) throw new Error('explorer-tokens: the design system declares no --surface-page');
  let out = value;
  for (let n = 0; n < 20 && out.includes('var('); n++) {
    out = out.replace(/var\(\s*(--[\w-]+)\s*\)/g, (whole, name) => (props.has(name) ? props.get(name) : whole));
  }
  if (out.includes('var(')) throw new Error(`explorer-tokens: cannot resolve --surface-page: ${value}`);
  return out;
}

function block(selector, decls) {
  return `${selector} {\n${decls.map(([p, v]) => `  ${p}: ${v};`).join('\n')}\n}\n`;
}

/** The text of explorer-tokens.css for the design system's two stylesheets. Reads and writes no file. */
function buildExplorerTokens({ tokensCss, bundleCss }) {
  const light = new Map();
  const dark = new Map();
  const types = [];
  for (const css of [tokensCss, bundleCss]) {
    for (const { selectors, decls } of rulesOf(css)) {
      const onRoot = selectors.includes(':root');
      const onDark = selectors.includes('.dark');
      for (const [prop, value] of decls) {
        if (!prop.startsWith('--')) continue;
        if (onRoot) light.set(prop, value);
        // The design system's :root and Dark class weigh the same, so a later :root value wins in Dark too.
        if (onDark || (onRoot && dark.has(prop))) dark.set(prop, value);
      }
      for (const cls of TYPE_CLASSES) if (selectors.includes(`.${cls}`)) types.push([cls, decls]);
    }
  }
  const darkAll = new Map([...light, ...dark]);
  return [
    '/* Written by scripts/explorer-tokens.js from ds/tokens.css and ds/bundle.css. Run the script again to change it. */\n',
    block(LIGHT, [...light]),
    block(DARK, [...dark]),
    ...types.map(([cls, decls]) => block(`${LIGHT} .${cls}`, decls)),
    block(GROUND, [['background', groundOf(light)]]),
    block(DARK_GROUND, [['background', groundOf(darkAll)]]),
  ].join('\n');
}

function main() {
  const read = (name) => fs.readFileSync(path.join(DS, name), 'utf8');
  fs.writeFileSync(OUT, buildExplorerTokens({ tokensCss: read('tokens.css'), bundleCss: read('bundle.css') }));
  console.log(`wrote ${path.relative(process.cwd(), OUT)}`);
}

if (require.main === module) main();

module.exports = { buildExplorerTokens };
