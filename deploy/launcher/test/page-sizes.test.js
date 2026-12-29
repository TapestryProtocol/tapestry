'use strict';
/**
 * brains-launcher #12: the sizes of the launch page have a ceiling.
 * Story: engineering-team/stories/brains-launcher/12-calmer-sizes-on-the-launch-page.md
 *
 * There is no layout here, so these read the sizes as page.css states them. How tall a part comes out is measured in a browser.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { read } = require('./page-stand-in');

/** The page's markup and script without their comments: a word in a comment is not a part of the page. */
const MARKUP = `${read('index.html')}\n${read('page.js')}`.replace(/<!--[\s\S]*?-->/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** Every rule of page.css as { media, selector, body }, one for each selector of a list. The fonts sit on a very long line, which is left out. */
function rules() {
  const css = read('page.css').split('\n').filter((line) => line.length < 1000).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const found = [];
  const walk = (text, media) => {
    let at = 0;
    while (at < text.length) {
      const open = text.indexOf('{', at);
      if (open < 0) return;
      let end = open + 1;
      for (let depth = 1; depth > 0; end += 1) {
        assert.ok(end < text.length, 'a brace in page.css is not closed');
        if (text[end] === '{') depth += 1;
        if (text[end] === '}') depth -= 1;
      }
      const head = text.slice(at, open).trim();
      const body = text.slice(open + 1, end - 1);
      if (head.startsWith('@media')) walk(body, head);
      else if (!head.startsWith('@')) splitList(head).forEach((selector) => found.push({ media, selector, body }));
      at = end;
    }
  };
  walk(css, '');
  return found;
}

/** Splits a selector list at its commas, but not at the ones inside :is() or :not(). */
function splitList(head) {
  let depth = 0;
  return [...head].reduce((list, c) => {
    if (c === '(') depth += 1;
    if (c === ')') depth -= 1;
    if (c === ',' && depth === 0) list.push('');
    else list[list.length - 1] += c;
    return list;
  }, ['']).map((s) => s.trim().replace(/\s+/g, ' '));
}

/** The stylesheet also has rules for parts the page does not have. A rule counts when the page's files name every class and id in it. */
function onThePage(selector) {
  const named = selector.replace(/\[[^\]]*\]/g, '').match(/[.#][a-z][\w-]*/gi) || [];
  return named.every((n) => new RegExp(`(?<![\\w-])${n.slice(1)}(?![\\w-])`).test(MARKUP));
}

/** What a property is set to in a rule body, or null. */
const value = (body, property) => (body.match(new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`)) || [])[1]?.trim() ?? null;

/** The largest a size can come out as, in pixels. Sizes that follow the text around them (em, %) have no ceiling of their own. */
function most(size, words) {
  const px = (s) => {
    const n = s.trim().match(/^(\d+(?:\.\d+)?)(px|rem)?$/);
    assert.ok(n && (n[2] || Number(n[1]) === 0), `${words}: cannot tell how large "${s.trim()}" can get`);
    return Number(n[1]) * (n[2] === 'rem' ? 16 : 1);
  };
  const clamp = size.match(/^clamp\((.*)\)$/);
  return clamp ? Math.max(px(clamp[1].split(',')[0]), px(clamp[1].split(',').pop())) : px(size);
}

/** The rules that end at this part, whatever skin or state they are for: their last compound selector has just these classes. */
const forPart = (classes) => rules().filter(({ selector }) => {
  const last = selector.replace(/:(?:is|not|has)\([^)]*\)/g, '').split(/[\s>+~]+/).pop();
  return !last.includes('::') && (last.match(/\.[\w-]+/g) || []).join('') === classes;
});

/** Checks every min-height and height that is set on a part, at any width of the window. */
function atMost(classes, limit) {
  const set = forPart(classes).flatMap(({ media, selector, body }) => ['min-height', 'height']
    .filter((p) => value(body, p) !== null)
    .map((p) => ({ words: `${media} ${selector} { ${p} }`.trim(), px: most(value(body, p), selector) })));
  assert.ok(set.length > 0, `page.css sets no height for ${classes}`);
  assert.deepEqual(set.filter((s) => s.px > limit), [], `${classes} is at most ${limit}px`);
}

test('#12 AC-1: no type on the page can get larger than 56px', () => {
  const sized = rules().filter(({ selector }) => onThePage(selector)).flatMap(({ media, selector, body }) => {
    const size = value(body, 'font-size') ?? value(body, 'font')?.match(/clamp\([^)]*\)|\d[\d.]*(?:px|rem)/)?.[0] ?? '';
    return /px|rem/.test(size) ? [{ words: `${media} ${selector}`.trim(), px: most(size, selector) }] : [];
  });
  assert.ok(sized.some((s) => s.words === '[data-skin="1"] .banner h1'), 'the statement of the front door is among the sizes read');
  assert.ok(sized.some((s) => s.words === '[data-skin="1"] .brain-name'), 'the name of a brain is among the sizes read');
  assert.deepEqual(sized.filter((s) => s.px > 56), []);
});

test('#12 AC-1: only the statement of the front door is larger than the name of the page', () => {
  const large = rules().filter(({ selector, body }) => onThePage(selector) && /px/.test(value(body, 'font-size') ?? '') && most(value(body, 'font-size'), selector) > 32);
  assert.deepEqual([...new Set(large.map((r) => r.selector))], ['[data-skin="1"] .banner h1', '[data-skin="2"] .banner h1']);
});

test('#12 AC-1: a section is at most 22px, and the name of a brain, a figure and a typed name at most 20px', () => {
  for (const [part, limit] of [['h2', 22], ['.brain-name', 20], ['.pct', 20], ['.namebar', 20]]) {
    const sized = rules().filter(({ selector, body }) => onThePage(selector) && selector.split(' ').pop() === part && /px/.test(value(body, 'font-size') ?? ''));
    assert.ok(sized.length > 0, `page.css sets no type size for ${part}`);
    assert.deepEqual(sized.filter((r) => most(value(r.body, 'font-size'), r.selector) > limit).map((r) => `${r.media} ${r.selector}`.trim()), [], `${part} is at most ${limit}px`);
  }
});

test('#12 AC-2: no button is set taller than 48px', () => {
  atMost('.btn', 44);
  atMost('.btn.tall', 48);
  assert.ok(forPart('.btn.tall').some((r) => r.selector === '.enter .btn.tall' && value(r.body, 'min-height')), 'the Sign in button is among them');
});

test('#12 AC-2: on a narrow page a button is still 44px tall for a finger', () => {
  const narrow = forPart('.btn').filter((r) => r.media.includes('max-width:860px')).map((r) => value(r.body, 'min-height')).filter(Boolean);
  assert.deepEqual(narrow, ['44px']);
});

test('#12 AC-2: the name field is at most 56px tall and the top bar at most 64px', () => {
  atMost('.namebar', 56);
  atMost('.top', 64);
});

test('#12 AC-3: the bar of a brain does not start out taller than its words', () => {
  atMost('.brain-bar', 72);
});

/* ── Story 13: the page has a second look, Linen. The tests above read every rule, whichever look it is for. ── */

test('#13 AC-4: the size limits of story 12 are read from Linen\'s rules too', () => {
  const linen = rules().filter(({ selector }) => selector.startsWith('[data-skin="2"]') && onThePage(selector));
  for (const part of ['.banner h1', 'h1', 'h2', '.brain-name', '.brain-now .pct', '.namebar']) {
    const sizes = linen.filter((r) => r.selector === `[data-skin="2"] ${part}`).map((r) => value(r.body, 'font-size')).filter(Boolean);
    assert.ok(sizes.length > 0, `Linen sets no type size for ${part}`);
  }
  // A height that Linen set for itself would win over the shared one, on a narrow page too.
  const tall = linen.filter((r) => /\.btn(?![\w-])|\.namebar$|\.top$|\.brain-bar$/.test(r.selector.replace(/:[\w-]+(?:\([^)]*\))?/g, '')) && (value(r.body, 'min-height') ?? value(r.body, 'height')));
  assert.deepEqual(tall.map((r) => r.selector), [], 'buttons, fields, rows and the top bar take their height from the shared rules');
});

test('#13 AC-4: Linen sets sentences at 15.5px and nothing under 13px', () => {
  const linen = rules().filter(({ selector }) => selector.startsWith('[data-skin="2"]'));
  assert.match(value(linen.find((r) => r.selector === '[data-skin="2"] body')?.body ?? '', 'font') ?? '', /^400 15\.5px\//);
  const sizes = linen.flatMap((r) => [...r.body.matchAll(/font(?:-size)?:[^;}]*?(\d+(?:\.\d+)?)px/g)].map((m) => ({ selector: r.selector, px: Number(m[1]) })));
  assert.ok(sizes.length > 10, 'Linen has its own type sizes');
  assert.deepEqual(sizes.filter((s) => s.px < 13), []);
});
