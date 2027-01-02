'use strict';
/**
 * tapestry-explorer-finish #7: Kilim (skin 1) stylesheet for the Explorer and the sign-in page.
 *
 * Story: engineering-team/stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.md
 * ADR:   engineering-team/decisions/tapestry-explorer-finish/0005-kilim-stylesheet-and-shared-rules-follow-up.md
 * Plan:  engineering-team/stories/tapestry-explorer-finish/7-kilim-for-the-explorer-and-the-sign-in-page-the-stylesheet.test-plan.md (KM1-KM17)
 *
 * Stack-free. Both stylesheets are parsed and compared structurally, fonts are checked against disk and ALWAYS_OPEN,
 * contrast is computed from the token maps, and the two places that import kilim.css are checked.
 */

const fs = require('fs');
const path = require('path');
const { parseCss: parse, hexToRgb, contrast } = require('./appearance-setting.test.js').helpers;
const { jsxEnv } = require('./helpers/jsxRender');

/** A skin's rules inside @container are read too, so that none is outside these checks. */
const parseCss = (css) => parse(css, { containers: true });

const ROOT = path.resolve(__dirname, '..');
const NL = String.fromCharCode(10);
const LINEN_CSS = 'ui/src/skins/linen.css';
const KILIM_CSS = 'ui/src/skins/kilim.css';
const KILIM_BRAIN_CSS = 'ui/src/skins/kilim-brain.css';
const EXPLORER_STYLESHEETS = [
  'ui/src/pages/explorer/explorer.css',
  'ui/src/pages/explorer/explorer-graphical.css',
  'ui/src/pages/explorer/explorer-trust.css',
];
const FONTS = ['commissioner-latin.woff2', 'red-hat-mono-500-latin.woff2'];
const HERE = '[data-skin="1"]';
const DARK = `${HERE}[data-appearance="dark"]`;
const LINEN_HERE = '[data-skin="2"]';
const LINEN_DARK = `${LINEN_HERE}[data-appearance="dark"]`;

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const assert = (c, m) => { if (!c) throw new Error(m); };
const show = (v) => JSON.stringify(v);
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const bare = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const keyOf = (r) => `${r.context ? `${r.context} :: ` : ''}${r.selector}`;

function filesUnder(rel, keep, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
    const at = `${rel}/${e.name}`;
    if (e.isDirectory()) filesUnder(at, keep, out);
    else if (keep.test(e.name)) out.push(at);
  }
  return out;
}

/** The selectors in `css` that could match on a page whose <html> has no data-skin="1". */
const loose = (css) => parseCss(css).map((r) => r.selector).filter((s) => !s.startsWith(HERE));

/** The custom properties the rule or rules on exactly `selector` set. */
function tokensOf(rules, selector) {
  const own = rules.filter((r) => r.selector === selector && !r.context);
  assert(own.length > 0, `there is a rule on ${selector}`);
  return Object.fromEntries(own.flatMap((r) => r.decls).filter(([p]) => p.startsWith('--')));
}

function hslToRgb(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}

/** The rules on a list in a narrow box: the same rules, each skin from a width of its own. */
const NARROW_BOX = [
  [800, 920, ['.explorer-table:not(.explorer-table-folded) .explorer-property-controls-col', '.explorer-table:not(.explorer-table-folded) .explorer-property-under', '.explorer-table:not(.explorer-table-folded) .explorer-prop-col-name']],
  [800, 720, [' > :is(thead, tbody) > tr > :is(th, td):not(:first-child, :last-child)', ' > tbody > tr > td:last-child', ' > thead > tr > th:not(:first-child)', ' > thead > tr > th:not(:first-child) .explorer-heading'].map((s) => `.explorer-table-close:not(.explorer-table-folded)${s}`)],
];
/** Kilim's rules for a list whose columns fit beside its wider lane once the cells after the name stand closer. */
const CLOSER = [':is(.explorer-table-close, .explorer-table-properties) > :is(thead, tbody) > tr > :is(th, td):not(:first-child, :last-child)', ':is(.explorer-table-close, .explorer-table-properties) > tbody > tr > td:last-child', ':is(.explorer-table-close, .explorer-table-properties) > thead > tr > th:not(:first-child)', ':is(.explorer-table-close, .explorer-table-properties) > thead > tr > th:not(:first-child) .explorer-heading', '.explorer-table-close > tbody > tr > th', '.explorer-table-properties > tbody > tr > th'];
const narrowBox = (which, why) => NARROW_BOX.flatMap((n) => n[2].map((s) => [`@container (max-width: ${n[which]}px) :: [data-skin="1"] .explorer .explorer-woven ${s}`, why]));

/** Selectors from linen.css (with data-skin="2" rewritten to "1") intentionally left out of kilim.css. */
const LEFT_OUT = new Map([
  ...narrowBox(1, 'Kilim has the same rule from a width of its own'),
  ['[data-skin="1"] .explorer .explorer-columns-tabs.explorer-columns-over .explorer-columns-main', 'the content is no sheet, so it needs no room over it'],
  ['[data-skin="1"] .explorer .explorer-side .explorer-tabs', 'the shared rule already has the bars 5 px apart'],
  ['[data-skin="1"] .explorer .explorer-side .explorer-tab.explorer-tab-current', 'the shared current tab is bold on the inverted block already'],
  ['[data-skin="1"] .explorer .explorer-split-facts', 'the facts have the page\'s own type size'],
  ['@media (max-width: 860px) :: [data-skin="1"] .explorer .explorer-context-row .explorer-tabs', 'Kilim\'s first tab starts at the page\'s edge at every width'],
  ['[data-skin="1"] .explorer .explorer-choices-stacked .explorer-choice:hover:not(:disabled)', 'a bar\'s words are underlined under the pointer, by the shared choice rule'],
  ['[data-skin="1"] .explorer .explorer-choices-stacked .explorer-choice[aria-pressed="true"]:is(*, :hover)', 'the drawing fills the pressed bar'],
  ['[data-skin="1"] .explorer .explorer-side', 'Kilim\'s column starts level with its content, which has no sheet around it'],
  ['[data-skin="1"] .explorer .explorer-columns-main', 'Kilim\'s content stands on the ground, with no sheet'],
  ['[data-skin="1"] .explorer .explorer-columns-main:not(:has(> .explorer-table-card-woven))', 'the same: there is no sheet to pad'],
  ['[data-skin="1"] .explorer .explorer-columns-one .explorer-columns-main', 'the same: there is no sheet to pad'],
  ['[data-skin="1"] .explorer .explorer-woven .explorer-table-folded tbody tr:hover', 'the drawn bar is a folded row\'s ground, under the pointer too'],
  ['[data-skin="1"] .explorer .explorer-woven .explorer-table-folded tbody tr.explorer-row-selected:is(*, :hover)', 'the drawing fills the chosen bar'],
  ['[data-skin="1"] .explorer .explorer-table.explorer-table-folded tbody .explorer-name', 'a Kilim name is 18px in every row; Linen\'s grows to it in a folded one'],
  ['[data-skin="1"] .explorer a:focus-visible', 'Kilim has square corners (0px), so a focused link needs no border-radius'],
  ['[data-skin="1"] .explorer .explorer-input:hover:not(:disabled)', 'Kilim inputs already carry a 3px text-colour edge at rest'],
  ['[data-skin="1"] .explorer :is(.bs-usermenu-dropdown, .explorer-seen-menu)', 'Kilim has square corners (0px), already set by the shared floating-panel rule'],
  ['[data-skin="1"] .explorer :is(.explorer-choice, a.explorer-choice, .explorer-chooser-button, .explorer-seen-button, .explorer-set-also, .bs-usermenu-pov-btn, .bs-appearance-option):hover:not(:disabled, [aria-disabled="true"])', 'its a.explorer-choice makes the hover rule outweigh the pressed rule, whose fill Kilim keeps under the pointer'],
  ['[data-skin="1"] .explorer :is(.explorer-picker-kind-active, .explorer-chooser-row-current)', 'replaced by higher-specificity compound classes so active rows beat the rest-state link rule without !important'],
  ['[data-skin="1"] .skin-loom .t0', 'the pale thread beside a row it does not belong to: Kilim runs that thread behind the bar'],
  ['[data-skin="1"] .explorer .explorer-setup-main', 'Linen wraps Set up\'s right column in one white sheet; Kilim stands step bars directly on the ground'],
  ['[data-skin="1"] .explorer .explorer-setup-steps', 'Linen sets zero gap between rows inside its sheet; Kilim keeps the 7px gap between leaning bars'],
  ['[data-skin="1"] .explorer .explorer-setup-packs', 'Linen sets zero gap between pack rows inside its sheet; Kilim keeps the 7px gap between leaning bars'],
  ['[data-skin="1"] .explorer .explorer-setup-loom .slab.part', 'Linen fills running progress with a pale wash slab; Kilim uses a black slanted slab'],
  ['[data-skin="1"] .explorer .explorer-setup-loom .t0', 'Linen draws a pale inactive thread line; Kilim runs the thread behind the bars'],
  ['[data-skin="1"] .explorer .explorer-setup-alert', 'Linen adds bottom separation under alerts inside its zero-gap sheet; Kilim uses the 7px gap between leaning bars'],
  ['[data-skin="1"] .explorer .explorer-setup button[style*="--font-sans"]:disabled', 'Kilim already covers all disabled design-system buttons globally'],
  ['@media (max-width: 1300px) :: [data-skin="1"] .explorer .explorer-setup-main', 'Linen adds top spacing above its stacked white sheet; Kilim uses explorer.css base spacing'],
  ['[data-skin="1"] .explorer .explorer-woven-list > :is(.explorer-status-checks, .explorer-mark-rows) > li:first-child', 'Kilim removes top hairlines on every woven list item'],
  ['@media (max-width: 860px) :: [data-skin="1"] .explorer .explorer-setup-main', 'Linen tightens the inner padding of its white sheet on narrow screens'],
]);

/** Selectors unique to kilim.css that linen.css lacks. */
const KILIM_OWN = new Map([
  ...narrowBox(0, 'Linen has the same rule from a width of its own'),
  ...CLOSER.map((s) => [`@container (width > 800px) and (width <= 1060px) :: [data-skin="1"] .explorer .explorer-woven ${s}`, 'the room its wider lane takes from the names']),
  ['@container (width > 800px) and (width <= 900px) :: [data-skin="1"] .explorer .explorer-scroll.explorer-woven .explorer-table-wide:not(.explorer-concepts-table) > tbody > tr > td:last-child:not(.explorer-cell-preview)', 'the room a bar\'s slant takes from a last column of words; Linen has no slant'],
  ['@media (max-width: 1023px) :: [data-skin="1"] .explorer .explorer-woven .explorer-sets-change-table > tbody', 'the gap between bars where a set\'s row is laid out as blocks; Linen\'s lines touch'],
  ['@media (max-width: 1023px) :: [data-skin="1"] .explorer .explorer-woven .explorer-rel-change-table > tbody', 'the gap between bars where a word relationship row is laid out as blocks; Linen\'s lines touch'],
  ['[data-skin="1"] .explorer .explorer-table-card:has(> .explorer-woven)', 'drops the card edge and ground behind non-word Relationships so Kilim\'s leaning bars sit on the ground'],
  ['[data-skin="1"] .explorer .explorer-table-card:has(> .explorer-woven) .explorer-foot', 'clears the card footer line under non-word Relationships in Kilim'],
  ['[data-skin="1"] .explorer .explorer-several .explorer-choice:hover:not(:disabled, [aria-disabled="true"])', 'keeps leaning several-choice buttons borderless and underlined under the pointer in Kilim'],
  ['[data-skin="1"] .explorer .explorer-picture-thread-under', 'the ground under a picture\'s thread, which is broad enough in Kilim to need the lines it crosses to stop short of it'],
  ['[data-skin="1"] .explorer .explorer-several .explorer-choice[aria-pressed="true"]:is(*, :hover)', 'pressed several-choice buttons fill as the dark block without border in Kilim'],
  ['[data-skin="1"] .explorer .explorer-several .explorer-choice:is(:disabled, [aria-disabled="true"])', 'disabled several-choice buttons take the quiet disabled ground without border in Kilim'],
  ['[data-skin="1"] .explorer .explorer-several .explorer-choice:focus-visible', 'keeps the focus ring inside clipped leaning several-choice buttons'],
  ['[data-skin="1"] .explorer .explorer-several .explorer-choice[aria-pressed="true"]:focus-visible', 'uses the on-block focus ring inside pressed several-choice buttons'],
  ['@media (max-width: 860px) :: [data-skin="1"] .explorer .explorer-several .explorer-choice', 'tightens side padding of leaning several-choice buttons on narrow windows'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-several', 'separates several-choice buttons with a gap when forced colours remove the slant overlap'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-several .explorer-choice:is(*, :hover)', 'restores an unclipped border so forced colours distinguish neighbouring several-choice buttons'],
  ['@media (forced-colors: active) and (max-width: 860px) :: [data-skin="1"] .explorer .explorer-several .explorer-choice[aria-pressed="true"]:is(*, :hover)', 'a pressed button\'s wider edge is taken from the side padding Kilim has on narrow windows'],
  ['[data-skin="1"] .explorer .explorer-side .explorer-tab:hover', 'the line under the pointer goes under the tab\'s words alone, not its count'],
  ['[data-skin="1"] .explorer .explorer-side .explorer-tab:hover .explorer-tab-words', 'the line under the pointer goes under the tab\'s words alone, not its count'],
  ['[data-skin="1"] .explorer .explorer-side .explorer-tab.explorer-tab-current:focus-visible', 'a ring on the current bar\'s black'],
  ['[data-skin="1"] .explorer .explorer-context-row', 'the bar\'s second row has the bar\'s own ground, where Linen\'s stands on the page\'s'],
  ['[data-skin="1"] .explorer .explorer-context-row .explorer-tab:first-child', 'a leaning tab laps the one before it, and the first has none before it'],
  ['[data-skin="1"] .explorer .explorer-context-row .explorer-tab:hover', 'a tab on the bar\'s ground'],
  ['[data-skin="1"] .explorer .explorer-context-row .explorer-tab.explorer-tab-current:is(*, :hover)', 'the open tab is cut out of the bar'],
  ['[data-skin="1"] .explorer .explorer-context-row .explorer-tab:focus-visible', 'the tab\'s edge is clipped, so its ring stands inside it'],
  ['[data-skin="1"] .explorer .explorer-context-row .explorer-tab:hover:focus-visible', 'a ring that shows on a tab under the pointer, in Dark too'],
  ['[data-skin="1"] .explorer .explorer-context-row .explorer-tab.explorer-tab-current:focus-visible:is(*, :hover)', 'the ring on the ground the open tab shows'],
  ['@media (max-width: 1340px) :: [data-skin="1"] .explorer .explorer-context-row .explorer-tab', 'six leaning tabs, the picker and the search on one line'],
  ['[data-skin="1"] .explorer .explorer-context-row :focus-visible', 'a ring on the bar\'s ground'],
  ['[data-skin="1"] .explorer .explorer-context-row .explorer-picker-btn:hover:not(:disabled)', 'a text control under the pointer takes the page\'s ink, which is the bar\'s ground'],
  ['[data-skin="1"] .explorer .explorer-context-row ::selection', 'selected text on the bar\'s ground'],
  ['[data-skin="1"] .explorer .explorer-context-row .explorer-search-input', 'the search is a line to write on; Linen\'s is the shared field'],
  ['[data-skin="1"] .explorer .explorer-context-row :is(.explorer-picker-panel, .explorer-search-panel)', 'what opens from the row is a card, so its tokens are a card\'s again'],
  ['[data-skin="1"] .explorer .explorer-context-row :is(.explorer-picker-panel, .explorer-search-panel) :focus-visible', 'and its rings are a card\'s'],
  ['[data-skin="1"] .explorer .explorer-choices-stacked .explorer-choice[aria-pressed="true"]:focus-visible', 'a ring on the pressed bar\'s black'],
  ['[data-skin="1"] .explorer :is(.explorer-side, .explorer-graph-picture-filter) .explorer-filter .explorer-input', 'the design\'s field is 48 px high in Kilim; Linen\'s is the shared 44'],
  ['[data-skin="1"] .explorer .explorer-columns-main .explorer-table thead th', 'the headings that stay in view stand on the ground, as the content does'],
  ['@media (max-width: 860px) :: [data-skin="1"] .brain-lately-woven', 'Home\'s names are smaller than the concepts list\'s, so its lane is; in Linen the two are one size'],
  ['[data-skin="1"] .skin-loom', 'the drawing holds the bars, so it stands behind the rows; Linen\'s stands over the ground of a chosen row'],
  ['[data-skin="1"] .skin-loom .slab.white', 'a leaning bar, which Linen has none of'],
  ['[data-skin="1"] .skin-loom .slab.black', 'the bar of a chosen row'],
  ['[data-skin="1"] .skin-loom .slab.off', 'the bar of a choice that cannot be used'],
  ['[data-skin="1"] .skin-loom .cut', 'the edge that parts a thread from the bar it passes over'],
  ['[data-skin="1"] .skin-loom .cut.black', 'the same edge on a chosen bar'],
  ['[data-skin="1"] .skin-loom .t1.on-black', 'the first thread on a chosen bar'],
  ['[data-skin="1"] .skin-loom .t2.on-black', 'the second thread on a chosen bar'],
  ['[data-skin="1"] .explorer .explorer-table-card-woven', 'the bars stand on the page\'s ground, so their card has none'],
  ['[data-skin="1"] .explorer .explorer-table-card-woven .explorer-foot', 'no line across the ground above the total'],
  ['[data-skin="1"] .explorer .explorer-scroll.explorer-woven', 'room for the ends of the threads'],
  ['[data-skin="1"] .explorer .explorer-woven .explorer-table', 'the gap between bars'],
  ['[data-skin="1"] .explorer .explorer-woven .explorer-table-folded tbody', 'the same gap between folded rows'],
  ['[data-skin="1"] .explorer .explorer-table-folded .explorer-fold-figure', 'a figure is heavier on a Kilim bar; Linen\'s has the shared weight'],
  ['[data-skin="1"] .explorer .explorer-woven .explorer-table thead th', 'the heading row stands on the page\'s ground'],
  ['[data-skin="1"] .explorer .explorer-woven .explorer-table tbody tr:is(*, :hover, .explorer-row-selected) > :is(th, td)', 'the drawn bar is the row\'s ground'],
  ['[data-skin="1"] .explorer .explorer-woven .explorer-table tbody td:last-child', 'words clear of the bar\'s leaning end'],
  ['[data-skin="1"] :is(.explorer, .bsp-page, .bs-login-error-modal) :is(strong, b)', 'explicit bold weight capped at 760 so strong/b do not jump to 900'],
  ['[data-skin="1"] .explorer button:is([style*="185, 28, 28"]):not(:disabled)', 'hover fill and ink for destructive button override'],
  ['[data-skin="1"] .explorer button[style*="--font-sans"]:is(:disabled, [aria-disabled="true"]):is(*, :hover)', 'unified Kilim disabled look for every design-system Button variant including outline'],
  ['[data-skin="1"] .explorer .explorer-setup-step-later button[style*="--font-sans"]:disabled', 'a waiting step on Set up stands on the ground, where the design system\'s own off fill can be told from what is behind it'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab', 'preview-panel tab rests on inverted block surface'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab:hover', 'preview-panel tab hover on inverted block surface'],
  ['[data-skin="1"] .explorer .explorer-list-panel', '3px edge frame on list panel'],
  ['[data-skin="1"] .explorer .explorer-preview-panel :focus-visible', 'ground-colour focus ring inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-preview-bars', 'the gap between the leaning bars of a preview; Linen\'s lines touch'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .skin-loom .slab.white', 'the bars of a preview are light on the inverted block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .skin-loom .slab.black', 'the thing itself is a bar in the ground\'s colour'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .skin-loom .cut', 'edge of a thread where it crosses a bar on the inverted block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .skin-loom .t1', 'thread colour on the preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .skin-loom .t2', 'thread colour on the preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-tab.explorer-tab-current:focus-visible', 'the open tab of the preview block has the ground\'s fill, so its ring is violet inside it'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-failure', 'slanted parallelogram failure panel geometry on the preview block'],
  ['@media (min-width: 861px) :: [data-skin="1"] .explorer .explorer-preview-panel', 'the block\'s lower right corner is cut, as the bars lean'],
  ['[data-skin="1"] .explorer .explorer-preview-panel ::selection', 'selection highlight inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel :is(a:not(.explorer-open-link), .explorer-text-control):is(*, :hover)', 'readable links and text controls inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-preview-label', 'bold label ink inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel .explorer-bar', 'loading bar colour inside preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel a.explorer-open-link', 'ground-filled action link in preview block'],
  ['[data-skin="1"] .explorer .explorer-preview-panel a.explorer-open-link:hover', 'hover fill and ink for preview action link'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected', 'selected table row flips role and tone tokens to block'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected :is(a, .explorer-text-control):is(*, :hover)', 'readable links and text controls on selected row block'],
  ['[data-skin="1"] .explorer .explorer-table tbody tr.explorer-row-selected :focus-visible', 'on-block focus ring on selected row'],
  ['[data-skin="1"] .explorer .explorer-set-row-selected', 'selected set row flips to inverted block'],
  ['[data-skin="1"] .explorer .explorer-set-row-selected :is(a, .explorer-text-control):is(*, :hover)', 'readable links and controls on selected set row'],
  ['[data-skin="1"] .explorer .explorer-set-row-selected :focus-visible', 'on-block focus ring on selected set row'],
  ['[data-skin="1"] .explorer .explorer-set-tag button', 'set-tag button keeps bar ink inside wash'],
  ['[data-skin="1"] .explorer .explorer-list-row-current .explorer-list-here', 'soft on-block label for current list row'],
  ['[data-skin="1"] .explorer .explorer-failure', 'solid filled failure panel with on-fail ink'],
  ['[data-skin="1"] .explorer .explorer-failure :is(.explorer-failure-title, .explorer-problem)', 'readable title and problem text on failure fill'],
  ['[data-skin="1"] .explorer .explorer-failure :is(a, .explorer-text-control):is(*, :hover)', 'links and text controls keep on-fail ink on failure fill'],
  ['[data-skin="1"] .explorer .explorer-failure button[style*="solid rgb(var(--brand-link))"]', 'secondary button outline uses on-fail ink on failure fill'],
  ['[data-skin="1"] .explorer .explorer-failure button[style*="solid rgb(var(--brand-link))"]:hover:not(:disabled)', 'hover styling for secondary button inside failure panel'],
  ['[data-skin="1"] .explorer .explorer-failure :focus-visible', 'on-fail focus ring inside failure panel'],
  ['[data-skin="1"] .explorer .explorer-toast', 'inverted block toast with ground outline'],
  ['[data-skin="1"] .explorer .explorer-top-bar :focus-visible', 'on-block focus ring in top bar'],
  ['[data-skin="1"] .explorer .explorer-set-row-selected .explorer-set-hint', 'the hint is a card inside the inverted row, so its role and tone tokens go back to bar values'],
  ['[data-skin="1"] .explorer .explorer-top-bar :is(.bs-usermenu-dropdown, .bs-usermenu-avatar-btn)', 'reset role and tone tokens to bar values inside account button and dropdown'],
  ['[data-skin="1"] .explorer .explorer-top-bar ::selection', 'selection highlight in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar .explorer-role', 'soft on-block role line in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar .explorer-name', 'bold product name in top bar'],
  ['[data-skin="1"] .explorer .explorer-top-bar .bs-usermenu-dropdown :focus-visible', 'reset focus ring inside account dropdown on bar ground'],
  ['[data-skin="1"] .explorer .explorer-chooser.explorer-chooser-inline', 'inline chooser stays frameless without shadow ring'],
  ['[data-skin="1"] .explorer :is(.bs-usermenu-link:not(.is-disabled), .bs-usermenu-pins-btn, .bs-usermenu-settings-btn, .bs-usermenu-signout, .explorer-seen-item, .explorer-chooser-row, .explorer-picker-kind, a.explorer-picker-item):hover:not(:disabled) :is(.explorer-chooser-key, .explorer-picker-inview, .explorer-picker-count, .caption)', 'secondary labels inherit on-block ink on hover'],
  ['[data-skin="1"] .explorer :is(.explorer-picker-kind.explorer-picker-kind-active, .explorer-chooser-row.explorer-chooser-row-current)', 'higher-specificity active row rule beats rest-state link rule without !important'],
  ['[data-skin="1"] .explorer :is(.explorer-picker-kind.explorer-picker-kind-active, .explorer-chooser-row.explorer-chooser-row-current) :is(.explorer-chooser-key, .explorer-picker-inview, .explorer-picker-count, .caption)', 'secondary labels inherit on-block ink on active row'],
  ['[data-skin="1"] .explorer .explorer-search-row-marked :is(a, .caption, .body-small, p, .mono)', 'search row text inherits on-block ink when marked'],
  ['[data-skin="1"] .explorer .explorer-search-row-marked .explorer-search-hit', 'search hit flips to ground on marked row'],
  ['[data-skin="1"] .explorer :is(.explorer-headers-card.is-tinted, .explorer-list-row-current, .explorer-search-row-marked) :focus-visible', 'on-block focus ring inside tinted headers cards, current list rows, and marked search rows'],
  ['[data-skin="1"] .explorer :is(.explorer-choice, .explorer-chooser-button, .explorer-seen-button, .explorer-set-also, .bs-usermenu-pov-btn, .bs-appearance-option):hover:not(:disabled, [aria-disabled="true"])', 'hover of a choice, light enough for the pressed rule after it to win'],
  ['[data-skin="1"][data-appearance="dark"]:root .explorer .explorer-whole-kinds .explorer-choice svg', 'room around Dark line-kind samples, the same pressed or not, so the row does not move'],
  ['[data-skin="1"][data-appearance="dark"]:root .explorer .explorer-whole-kinds .explorer-choice[aria-pressed="true"] svg', 'picture-ground patch behind Dark pressed line-kind samples so native line colours stay readable'],
  ['[data-skin="1"] .explorer .explorer-setup-loom .slab.white', 'leaning white step bar for ready and running steps in Kilim'],
  ['[data-skin="1"] .explorer .explorer-setup-loom .cut.black', 'edge separating the thread from a black step bar where it crosses over in Kilim'],
  ['[data-skin="1"] .explorer .explorer-setup-loom .t1.on-black', 'thread colour over black step bars in Kilim'],
  ['[data-skin="1"] .explorer .explorer-setup-step-later .explorer-setup-note', 'waiting step note keeps full text contrast on Kilim ground'],
  ['[data-skin="1"] .explorer .explorer-setup-step-running > .explorer-setup-face', 'clips the base running face to the unfilled right half so inverted progress text never double-paints'],
  ['[data-skin="1"] .explorer .explorer-setup .explorer-failure', 'slanted parallelogram failure panel geometry for Set up in Kilim'],
  ['@media (max-width: 860px) :: [data-skin="1"] .explorer .explorer-setup .explorer-failure', 'adjusts slanted failure panel padding on narrow screens in Kilim'],
  ['@media (max-width: 440px) :: [data-skin="1"] .explorer .explorer-setup-step', 'tightens step bar side padding on very narrow phones in Kilim'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-setup-flip', 'hides the clip-path mirror when forced colours are active'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-setup-step-running > .explorer-setup-face', 'restores full unclipped base face when forced colours hide the mirror'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-setup-step', 'adds a visible border around step bars when SVG slabs are hidden in forced colours'],
  ['@media (max-width: 699px) :: [data-skin="1"] h1.bs-login-error-title', '28px page heading on narrow screens per size scale'],
  ['@media (min-width: 601px) :: [data-skin="1"]:has(.bs-login-error-backdrop) .bsp-page > .bs-login-error-modal', 'hide sign-in card behind centred LoginErrorModal above the 600px bottom-sheet width'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-rel-row', 'unclips leaning relationship fact bars in forced colours'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-rel-props .explorer-field-list tr', 'unclips leaning relationship property fact bars in forced colours'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-side .explorer-advanced-solo', 'unclips leaning change-entry Advanced link in forced colours'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-nonword-fields > tbody > tr', 'unclips leaning non-word fact bars in forced colours'],
  ['[data-skin="1"] .explorer .explorer-raw-table', 'vertical gap between raw property row bars in Kilim'],
  ['[data-skin="1"] .explorer .explorer-raw-table > tbody > tr', 'raw property row bar ground in Kilim'],
  ['[data-skin="1"] .explorer .explorer-compared-table', 'vertical gap between compared row bars in Kilim'],
  ['[data-skin="1"] .explorer .explorer-compared-table > tbody > tr', 'compared row bar ground in Kilim'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-advanced-fields .explorer-field-list > tbody > tr', 'unclips leaning Advanced field bars in forced colours'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-node-reduction-tab .explorer-reduction-row', 'unclips leaning node-reduction rows in forced colours'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-raw-table > tbody > tr > :is(th, td)', 'draws forced-colours borders on raw property rows'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-compared-table > tbody > tr > :is(th, td)', 'draws forced-colours borders on compared rows'],
  ['[data-skin="1"] .explorer .explorer-weft-files .data-table', 'vertical gap between Wefts row bars in Kilim'],
  ['[data-skin="1"] .explorer .explorer-weft-files .data-table tbody tr', 'Wefts row bar ground in Kilim'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-weft-files .data-table tbody tr > :is(th, td)', 'draws forced-colours borders on Wefts rows'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-health-audit-panel .explorer-reduction-key > li', 'unclips leaning split-bar key bars so forced colours keep a full border'],
  ['[data-skin="1"] .explorer .explorer-findings .explorer-weft-table', 'vertical gap between weft row bars; Linen rows touch with hairlines'],
  ['[data-skin="1"] .explorer .explorer-findings .explorer-weft-table tbody tr', 'each weft row is a bar on the Kilim ground'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-findings .explorer-rule-list > li', 'unclips leaning rule bars so forced colours keep a full border'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-findings .explorer-weft-table tbody tr > :is(th, td)', 'draws top and bottom cell borders on weft rows in forced colours'],
  ['@media (forced-colors: active) :: [data-skin="1"] .explorer .explorer-search-card .explorer-search-row', 'unclips leaning search result rows so forced colours keep a full border'],
]);

const needKilim = () => {
  assert(exists(KILIM_CSS), `${KILIM_CSS} does not exist yet`);
  return read(KILIM_CSS);
};

// ── Without the attribute ─────────────────────────────────────────────────────────────────────────────────────────

test('KM1: every rule of kilim.css needs data-skin="1" on <html>, and no other at-rule applies by itself', () => {
  const css = needKilim();
  assert(parseCss(css).length > 100, 'the stylesheet was read and has over 100 rules');
  assert(loose(css).length === 0, `each selector starts with ${HERE}; these don't: ${show(loose(css))}`);
  for (const [leak, want] of [['.explorer a { color: red }', '.explorer a'], [`${HERE} a, .explorer b { color: red }`, '.explorer b'], [`@media (max-width: 9px) { :root { color: red } }`, ':root'], [`@container (max-width: 9px) { main { color: red } }`, 'main']]) {
    assert(show(loose(`${css}${NL}${leak}`)) === show([want]), `the check names ${want}; got ${show(loose(`${css}${NL}${leak}`))}`);
  }
  const at = [...new Set(bare(css).match(/@[\w-]+/g))].sort();
  assert(at.every((a) => ['@container', '@font-face', '@media'].includes(a)), `only @container, @font-face and @media appear; got ${show(at)}`);
});

// ── Coverage against Linen ────────────────────────────────────────────────────────────────────────────────────────

test('KM2: every selector of linen.css has a Kilim counterpart or stands in LEFT_OUT, and extra Kilim selectors stand in KILIM_OWN', () => {
  const linenKeys = new Set(parseCss(read(LINEN_CSS)).map((r) => keyOf(r).replaceAll(LINEN_HERE, HERE)));
  const kilimKeys = new Set(parseCss(needKilim()).map(keyOf));
  const problems = [];

  for (const k of linenKeys) {
    if (!kilimKeys.has(k) && !LEFT_OUT.has(k)) problems.push(`missing from kilim.css and LEFT_OUT: ${k}`);
  }
  for (const [k, reason] of LEFT_OUT) {
    if (!reason || !String(reason).trim()) problems.push(`LEFT_OUT entry lacks a reason: ${k}`);
    if (!linenKeys.has(k)) problems.push(`stale LEFT_OUT entry (not in linen.css): ${k}`);
    if (kilimKeys.has(k)) problems.push(`stale LEFT_OUT entry (present in kilim.css): ${k}`);
  }
  for (const k of kilimKeys) {
    if (!linenKeys.has(k) && !KILIM_OWN.has(k)) problems.push(`extra selector not in KILIM_OWN: ${k}`);
  }
  for (const [k, reason] of KILIM_OWN) {
    if (!reason || !String(reason).trim()) problems.push(`KILIM_OWN entry lacks a reason: ${k}`);
    if (!kilimKeys.has(k)) problems.push(`stale KILIM_OWN entry (not in kilim.css): ${k}`);
    if (linenKeys.has(k)) problems.push(`stale KILIM_OWN entry (also in linen.css): ${k}`);
  }
  assert(problems.length === 0, problems.join('; '));
});

// ── Tokens ────────────────────────────────────────────────────────────────────────────────────────────────────────

const looks = (file, here, dark) => {
  const rules = parseCss(read(file));
  const light = tokensOf(rules, here);
  return { rules, light, darkOverrides: tokensOf(rules, dark), dark: { ...light, ...tokensOf(rules, dark) } };
};

test('KM3: the same --tp-* names are defined for Kilim as for Linen, in Light and in Dark', () => {
  needKilim();
  const linen = looks(LINEN_CSS, LINEN_HERE, LINEN_DARK);
  const kilim = looks(KILIM_CSS, HERE, DARK);
  const tpNames = (obj) => Object.keys(obj).filter((k) => k.startsWith('--tp-')).sort();
  const missing = [];
  for (const [label, want, got] of [
    ['Light', tpNames(linen.light), new Set(tpNames(kilim.light))],
    ['Dark overrides', tpNames(linen.darkOverrides), new Set(tpNames(kilim.darkOverrides))],
    ['Dark merged', tpNames(linen.dark), new Set(tpNames(kilim.dark))],
  ]) {
    for (const name of want) if (!got.has(name)) missing.push(`${label} missing ${name}`);
  }
  assert(missing.length === 0, missing.join('; '));
});

test('KM4: each bare-number Explorer token is the Kilim value it stands for, in Light and in Dark', () => {
  needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const stands = {
    '--background': '--tp-ground', '--foreground': '--tp-text', '--card': '--tp-bar', '--card-foreground': '--tp-text', '--popover': '--tp-bar',
    '--popover-foreground': '--tp-text', '--border': '--tp-line', '--input': '--tp-edge', '--muted': '--tp-wash', '--muted-foreground': '--tp-text-soft',
    '--brand-primary': '--tp-solid', '--brand-primary-hover': '--tp-thread-1', '--brand-link': '--tp-text',
  };
  const wrong = [];
  for (const [look, tokens, values] of [['light', tokensOf(rules, `${HERE} .explorer`), light], ['dark', tokensOf(rules, `${DARK}:root .explorer`), dark]]) {
    for (const [name, value] of Object.entries(stands)) {
      const n = (tokens[name] || '').match(/[\d.]+/g);
      const got = !n || n.length !== 3 ? null : /%/.test(tokens[name]) ? hslToRgb(+n[0], n[1] / 100, n[2] / 100) : n.map(Number);
      const hex = hexToRgb(values[value]);
      const want = Array.isArray(hex) ? hex.slice(0, 3) : [hex.r, hex.g, hex.b];
      if (show(got) !== show(want)) wrong.push(`${look} ${name} is ${show(got)}, and ${value} is ${show(want)}`);
    }
  }
  assert(wrong.length === 0, wrong.join('; '));
});

// ── Fonts ─────────────────────────────────────────────────────────────────────────────────────────────────────────

test('KM5: each font address in kilim.css is a font the instance serves before sign-in, and Commissioner is used nowhere else', () => {
  const css = bare(needKilim());
  const urls = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]);
  assert(show(urls) === show(FONTS.map((f) => `/fonts/${f}`)), `two addresses, both the instance's own; got ${show(urls)}`);
  assert(!/https?:|\/\/[a-z]/i.test(css), 'no address of another host stands anywhere in it');
  const { ALWAYS_OPEN } = require('../src/lib/readAccess');
  for (const f of FONTS) {
    const file = path.join(ROOT, 'ui/public/fonts', f);
    assert(fs.existsSync(file), `${f} is in ui/public/fonts`);
    const bytes = fs.readFileSync(file);
    assert(bytes.subarray(0, 4).toString('latin1') === 'wOF2' && bytes.readUInt32BE(8) === bytes.length, `${f} is a whole woff2 file`);
    assert(ALWAYS_OPEN.some((r) => r.method === 'GET' && r.pattern && r.pattern.test(`/fonts/${f}`)), `a private brain serves ${f} before a sign-in`);
    assert(read('ui/public/fonts/README.md').includes(`\`${f}\``), `the fonts' README names ${f} and its licence`);
  }
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1].match(/font-family:\s*"([^"]+)"/)[1]);
  assert(show(faces) === show(['Commissioner', 'Red Hat Mono']), `the two families; got ${show(faces)}`);
  const others = filesUnder('ui/src', /\.(css|jsx|js)$/).filter((f) => f !== KILIM_CSS && read(f).includes('Commissioner'));
  assert(others.length === 0, `no other file names Commissioner; got ${show(others)}`);
});

// ── Contrast ──────────────────────────────────────────────────────────────────────────────────────────────────────

test('KM6: words read at 4.5:1 or more on every Kilim ground they stand on, and control edges and focus rings at 3:1, in Light and in Dark', () => {
  needKilim();
  const pairs = [
    // Text on ground, bar, wash (>= 4.5:1)
    ['--tp-text', '--tp-ground', 4.5],
    ['--tp-text', '--tp-ground-top', 4.5],
    ['--tp-text-soft', '--tp-ground', 4.5],
    ['--tp-text', '--tp-bar', 4.5],
    ['--tp-on-bar', '--tp-bar', 4.5],
    ['--tp-text-soft', '--tp-bar', 4.5],
    ['--tp-on-bar-soft', '--tp-bar', 4.5],
    ['--tp-text', '--tp-wash', 4.5],
    ['--tp-on-bar', '--tp-wash', 4.5],
    ['--tp-text-soft', '--tp-wash', 4.5],
    ['--tp-on-bar-soft', '--tp-wash', 4.5],
    // Block surfaces
    ['--tp-on-block', '--tp-block', 4.5],
    ['--tp-on-block-soft', '--tp-block', 4.5],
    ['--tp-on-block', '--tp-block-line', 4.5],
    ['--tp-on-block-soft', '--tp-block-line', 4.5],
    ['--tp-on-solid', '--tp-solid', 4.5],
    // Hover button, links, and selection
    ['--tp-ground', '--tp-thread-1', 4.5],
    ['--tp-thread-1', '--tp-ground', 4.5],
    ['--tp-thread-1', '--tp-bar', 4.5],
    ['--tp-thread-1', '--tp-wash', 4.5],
    ['--tp-thread-1-on-block', '--tp-block', 4.5],
    ['--tp-block', '--tp-thread-1-on-block', 4.5],
    // Failure states
    ['--tp-on-fail', '--tp-fail', 4.5],
    ['--tp-fail', '--tp-ground', 4.5],
    ['--tp-fail', '--tp-bar', 4.5],
    ['--tp-fail', '--tp-fail-wash', 4.5],
    ['--tp-text', '--tp-fail-wash', 4.5],
    ['--tp-fail-on-block', '--tp-block', 4.5],
    // Disabled and search hit
    ['--tp-on-off', '--tp-off', 4.5],
    ['--tp-on-hit', '--tp-hit', 4.5],
    // Control edges, underlines, and focus indicators (>= 3:1)
    ['--tp-edge', '--tp-bar', 3],
    ['--tp-edge', '--tp-ground', 3],
    ['--tp-thread-1', '--tp-bar', 3],
    ['--tp-thread-1', '--tp-ground', 3],
    ['--tp-thread-2', '--tp-ground', 3],
    ['--tp-thread-2', '--tp-bar', 3],
    ['--tp-thread-2-on-block', '--tp-block', 3],
    ['--tp-ground', '--tp-block', 3],
  ];
  const { light, dark } = looks(KILIM_CSS, HERE, DARK);
  const low = [];
  for (const [look, v] of [['light', light], ['dark', dark]]) {
    for (const [ink, on, least] of pairs) {
      const got = contrast(hexToRgb(v[ink]), hexToRgb(v[on]));
      if (!(got >= least)) low.push(`${look}: ${ink} (${v[ink]}) on ${on} (${v[on]}) is ${got.toFixed(2)}, under ${least}`);
    }
  }
  assert(low.length === 0, low.join('; '));
});

// ── Where it is brought in ────────────────────────────────────────────────────────────────────────────────────────

test('KM7: kilim.css comes in right after linen.css in the two places that need it, and only the files of the look name skin 1 or Kilim', () => {
  const code = filesUnder('ui/src', /\.(jsx|js|css)$/);
  const brings = code.filter((f) => /import '[^']*skins\/kilim\.css'/.test(read(f))).sort();
  assert(show(brings) === show(['ui/src/pages/SignIn.jsx', 'ui/src/pages/explorer/ExplorerFrame.jsx']), `the two files that bring linen.css; got ${show(brings)}`);
  for (const f of brings) assert(/import '([^']*skins\/)linen\.css';\nimport '\1kilim\.css';/.test(read(f)), `${f} brings kilim.css on the line after linen.css`);
  const look = [KILIM_CSS, 'ui/src/skins/kilim-brain.css', 'ui/src/skins/skin.js', 'ui/src/context/LookContext.jsx', 'ui/src/components/LookControl.jsx', 'ui/src/components/BrainTopBar.jsx', ...brings];
  const mentions = code.filter((f) => !look.includes(f) && /data-skin=["']?1["']?|kilim/i.test(read(f)));
  assert(mentions.length === 0, `no other file names data-skin="1" or kilim; named in ${show(mentions)}`);
  const html = read('ui/index.html');
  assert(!/data-skin|kilim\.css/i.test(html), 'ui/index.html sets no skin and loads no sheet of its own');
});

// ── Helpers for browser-drawn checks: specificity, colour resolution, and structural selector matching ────────────

function splitTopLevel(str, sep) {
  const out = [];
  let depth = 0;
  let quote = null;
  let start = 0;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (quote) {
      if (ch === '\\') { i += 1; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '(' || ch === '[') depth += 1;
    else if (ch === ')' || ch === ']') depth -= 1;
    else if (depth === 0 && ch === sep) {
      out.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = str.slice(start).trim();
  if (tail) out.push(tail);
  return out;
}

function tokenizeParts(sel) {
  const parts = [];
  let i = 0;
  while (i < sel.length) {
    while (i < sel.length && /\s/.test(sel[i])) i += 1;
    if (i >= sel.length) break;
    if (sel[i] === '>' || sel[i] === '+' || sel[i] === '~') {
      parts.push({ combinator: sel[i] });
      i += 1;
      continue;
    }
    let start = i;
    let depth = 0;
    let quote = null;
    while (i < sel.length) {
      const ch = sel[i];
      if (quote) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === quote) quote = null;
        i += 1;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; i += 1; continue; }
      if (ch === '(' || ch === '[') { depth += 1; i += 1; continue; }
      if (ch === ')' || ch === ']') { depth -= 1; i += 1; continue; }
      if (depth === 0 && /[\s>+~]/.test(ch)) break;
      i += 1;
    }
    parts.push({ compound: sel.slice(start, i) });
  }
  return parts;
}

function parseCompound(compound) {
  const tokens = [];
  let i = 0;
  while (i < compound.length) {
    const ch = compound[i];
    if (ch === '#') {
      const m = compound.slice(i).match(/^#([a-zA-Z0-9_-]+)/);
      if (!m) throw new Error(`bad id in ${compound}`);
      tokens.push({ kind: 'id', name: m[1] });
      i += m[0].length;
    } else if (ch === '.') {
      const m = compound.slice(i).match(/^\.([a-zA-Z0-9_-]+)/);
      if (!m) throw new Error(`bad class in ${compound}`);
      tokens.push({ kind: 'class', name: m[1] });
      i += m[0].length;
    } else if (ch === '[') {
      let j = i + 1;
      let quote = null;
      while (j < compound.length) {
        const c = compound[j];
        if (quote) {
          if (c === '\\') { j += 2; continue; }
          if (c === quote) quote = null;
        } else if (c === '"' || c === "'") {
          quote = c;
        } else if (c === ']') {
          break;
        }
        j += 1;
      }
      tokens.push({ kind: 'attr', raw: compound.slice(i + 1, j).trim() });
      i = j + 1;
    } else if (ch === ':') {
      if (compound[i + 1] === ':') {
        const m = compound.slice(i).match(/^::([a-zA-Z0-9_-]+)/);
        if (!m) throw new Error(`bad pseudo-element in ${compound}`);
        tokens.push({ kind: 'pseudo-el', name: m[1] });
        i += m[0].length;
      } else {
        const m = compound.slice(i).match(/^:([a-zA-Z0-9_-]+)/);
        if (!m) throw new Error(`bad pseudo-class in ${compound}`);
        const name = m[1];
        i += m[0].length;
        if (compound[i] === '(') {
          let j = i + 1;
          let depth = 1;
          let quote = null;
          while (j < compound.length && depth > 0) {
            const c = compound[j];
            if (quote) {
              if (c === '\\') { j += 2; continue; }
              if (c === quote) quote = null;
            } else if (c === '"' || c === "'") {
              quote = c;
            } else if (c === '(') depth += 1;
            else if (c === ')') depth -= 1;
            j += 1;
          }
          tokens.push({ kind: 'pseudo-fn', name, arg: compound.slice(i + 1, j - 1) });
          i = j;
        } else {
          tokens.push({ kind: 'pseudo', name });
        }
      }
    } else if (ch === '*') {
      tokens.push({ kind: 'star' });
      i += 1;
    } else {
      const m = compound.slice(i).match(/^([a-zA-Z0-9_-]+)/);
      if (!m) throw new Error(`unexpected token at ${i} in ${compound}`);
      tokens.push({ kind: 'tag', name: m[1].toLowerCase() });
      i += m[0].length;
    }
  }
  return tokens;
}

const addSpec = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cmpSpec = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);

function specificity(selector) {
  let spec = [0, 0, 0];
  for (const part of tokenizeParts(selector)) {
    if (!part.compound) continue;
    for (const tok of parseCompound(part.compound)) {
      if (tok.kind === 'id') spec = addSpec(spec, [1, 0, 0]);
      else if (tok.kind === 'class' || tok.kind === 'attr' || tok.kind === 'pseudo') spec = addSpec(spec, [0, 1, 0]);
      else if (tok.kind === 'pseudo-el' || tok.kind === 'tag') spec = addSpec(spec, [0, 0, 1]);
      else if (tok.kind === 'pseudo-fn') {
        if (tok.name === 'where') continue;
        if (['is', 'not', 'has'].includes(tok.name)) {
          let best = [0, 0, 0];
          for (const a of splitTopLevel(tok.arg, ',')) {
            const s = specificity(a);
            if (cmpSpec(s, best) > 0) best = s;
          }
          spec = addSpec(spec, best);
        } else {
          spec = addSpec(spec, [0, 1, 0]);
        }
      }
    }
  }
  return spec;
}

function matchAttr(raw, el) {
  const m = raw.match(/^([a-zA-Z0-9_-]+)(?:(\*|\^|\$)?=\s*("([^"]*)"|'([^']*)'|([^\s]+)))?$/);
  if (!m) return false;
  const [, name, op, , dq, sq, bareVal] = m;
  const attrs = el.attrs || {};
  if (!(name in attrs)) return false;
  if (!op && dq === undefined && sq === undefined && bareVal === undefined) return attrs[name] !== false && attrs[name] !== undefined;
  const expected = dq ?? sq ?? bareVal ?? '';
  const actual = String(attrs[name]);
  if (op === '*') return actual.includes(expected);
  if (op === '^') return actual.startsWith(expected);
  if (op === '$') return actual.endsWith(expected);
  return actual === expected;
}

function matchCompound(compound, el, chain = null, ci = 0) {
  const classes = el.classes || [];
  const pseudos = el.pseudos || [];
  for (const tok of parseCompound(compound)) {
    if (tok.kind === 'star') continue;
    if (tok.kind === 'tag' && (el.tag || '').toLowerCase() !== tok.name) return false;
    if (tok.kind === 'id' && el.id !== tok.name) return false;
    if (tok.kind === 'class' && !classes.includes(tok.name)) return false;
    if (tok.kind === 'attr' && !matchAttr(tok.raw, el)) return false;
    if (tok.kind === 'pseudo' && !pseudos.includes(tok.name)) return false;
    if (tok.kind === 'pseudo-el') return false;
    if (tok.kind === 'pseudo-fn') {
      const subChain = chain ? chain.slice(0, ci + 1) : [el];
      if (tok.name === 'is' || tok.name === 'where') {
        if (!splitTopLevel(tok.arg, ',').some((a) => matchesChain(a, subChain))) return false;
      } else if (tok.name === 'not') {
        if (splitTopLevel(tok.arg, ',').some((a) => matchesChain(a, subChain))) return false;
      } else {
        return false;
      }
    }
  }
  return true;
}

/** Matches a selector against a chain of elements [root, ..., target]. */
function matchesChain(selector, chain) {
  const raw = tokenizeParts(selector);
  const steps = [];
  for (let i = 0; i < raw.length; i += 1) {
    if (raw[i].compound) {
      const comb = i > 0 && raw[i - 1].combinator ? raw[i - 1].combinator : (steps.length ? ' ' : null);
      steps.push({ comb, compound: raw[i].compound });
    }
  }
  function go(si, ci) {
    if (si < 0) return true;
    if (ci < 0) return false;
    if (!matchCompound(steps[si].compound, chain[ci], chain, ci)) return false;
    if (si === 0) return true;
    if (steps[si].comb === '>') return go(si - 1, ci - 1);
    for (let k = ci - 1; k >= 0; k -= 1) {
      if (go(si - 1, k)) return true;
    }
    return false;
  }
  return go(steps.length - 1, chain.length - 1);
}

/** Resolves CSS colour expressions (var(), #hex, hsl(), rgb()) to [r, g, b]. */
function resolveColor(val, scopeTokens, themeTokens, depth = 0) {
  if (!val || depth > 12) return null;
  let v = val.replace(/\s*!important\s*$/i, '').trim();
  if (v === 'none' || v === 'transparent' || v === 'inherit' || v === 'currentColor') return v;
  const varMatch = v.match(/^var\(\s*(--[a-zA-Z0-9-]+)(?:\s*,\s*([^)]+))?\s*\)$/);
  if (varMatch) {
    const [, name, fallback] = varMatch;
    const next = Object.prototype.hasOwnProperty.call(scopeTokens, name)
      ? scopeTokens[name]
      : Object.prototype.hasOwnProperty.call(themeTokens, name)
        ? themeTokens[name]
        : fallback;
    return resolveColor(next, scopeTokens, themeTokens, depth + 1);
  }
  // Substitute any inline var(...) inside hsl()/rgb()/shorthands.
  v = v.replace(/var\(\s*(--[a-zA-Z0-9-]+)(?:\s*,\s*([^)]+))?\s*\)/g, (_, name, fallback) => {
    if (Object.prototype.hasOwnProperty.call(scopeTokens, name)) return scopeTokens[name];
    if (Object.prototype.hasOwnProperty.call(themeTokens, name)) return themeTokens[name];
    return fallback || '';
  }).trim();
  if (/^#[0-9a-f]{3,8}$/i.test(v)) return hexToRgb(v).slice(0, 3);
  const hsl = v.match(/^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/i);
  if (hsl) return hslToRgb(+hsl[1], +hsl[2] / 100, +hsl[3] / 100);
  const rgb = v.match(/^rgb\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgb) return [+rgb[1], +rgb[2], +rgb[3]];
  if (/^[\d.]+\s+[\d.]+%\s+[\d.]+%$/.test(v)) {
    const [h, s, l] = v.split(/\s+/);
    return hslToRgb(+h, parseFloat(s) / 100, parseFloat(l) / 100);
  }
  return null;
}

const stripImp = (v) => (v || '').replace(/\s*!important\s*$/i, '').trim();
const isImp = (v) => /!important\s*$/i.test(v || '');

function borderColorFromDecls(decls) {
  const map = Object.fromEntries(decls);
  if (map['border-color']) return stripImp(map['border-color']);
  if (map.border) {
    const parts = stripImp(map.border).split(/\s+/);
    const col = parts.find((p) => /^(#|var\(|rgb|hsl)/.test(p));
    if (col) return col;
  }
  return null;
}

function borderWidthFromValue(v) {
  if (!v) return null;
  const s = stripImp(v);
  if (s === '0' || s === 'none') return 0;
  const m = s.match(/([\d.]+)px/);
  return m ? +m[1] : null;
}

function outlineColorFromDecls(decls) {
  const map = Object.fromEntries(decls);
  if (map['outline-color']) return stripImp(map['outline-color']);
  if (map.outline) {
    const s = stripImp(map.outline);
    if (s === '0' || s === 'none') return 'none';
    const col = s.match(/(#[0-9a-f]{3,8}|var\([^)]+\)|rgb\([^)]+\)|hsl\([^)]+\))/i);
    if (col) return col[1];
  }
  return null;
}

/** Collects winning declarations (and resolved custom properties) for an element chain across non-@media rules. */
function cascade(rules, chain, outerTokens) {
  const winners = new Map();
  const vars = { ...outerTokens };
  const matches = [];
  rules.forEach((r, idx) => {
    if (r.context) return;
    if (matchesChain(r.selector, chain)) {
      matches.push({ idx, spec: specificity(r.selector), decls: r.decls, selector: r.selector });
    }
  });
  matches.sort((a, b) => cmpSpec(a.spec, b.spec) || (a.idx - b.idx));
  for (const m of matches) {
    for (const [p, v] of m.decls) {
      if (p.startsWith('--')) vars[p] = stripImp(v);
      const prev = winners.get(p);
      const imp = isImp(v);
      if (!prev || imp || !prev.imp) {
        winners.set(p, { value: stripImp(v), imp, spec: m.spec, idx: m.idx, selector: m.selector });
      }
    }
  }
  return { winners, vars, matches };
}

/** Builds Light and Dark Explorer scope token maps from kilim.css. */
function explorerTokens(rules, theme, dark) {
  const outerSel = dark ? `${DARK}:root .explorer` : `${HERE} .explorer`;
  const baseExplorer = tokensOf(rules, `${HERE} .explorer`);
  const sharedExplorer = Object.fromEntries(
    rules.filter((r) => !r.context && r.selector === `${HERE} .explorer`).flatMap((r) => r.decls).filter(([p]) => p.startsWith('--'))
  );
  const darkExplorer = dark ? tokensOf(rules, outerSel) : {};
  return { ...theme, ...sharedExplorer, ...baseExplorer, ...darkExplorer };
}

// ── Browser-drawn check: tone and role tokens inside blocks ───────────────────────────────────────────────────────

test('KM8: every tone and role token used by Explorer stylesheets reads against every block fill in Light and in Dark', () => {
  const css = needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);

  // Discover every --tone-*, --text-*, and --foreground token used for words, icons, or edges in Explorer CSS.
  const colorProps = new Set(['color', 'fill', 'stroke', 'border-color', 'outline-color', 'border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'outline']);
  const tokenNeed = new Map();
  for (const f of EXPLORER_STYLESHEETS) {
    for (const r of parseCss(read(f))) {
      for (const [p, v] of r.decls) {
        if (!colorProps.has(p)) continue;
        for (const m of v.matchAll(/var\((--(?:tone-[a-z-]+|text-[a-z-]+|foreground))(?:,\s*[^)]+)?\)/gi)) {
          const tok = m[1];
          const min = p === 'color' ? 4.5 : 3;
          tokenNeed.set(tok, Math.max(tokenNeed.get(tok) || 0, min));
        }
      }
    }
  }
  assert(tokenNeed.has('--tone-emerald-text'), 'discovered --tone-emerald-text from Explorer stylesheets');
  assert(tokenNeed.has('--tone-red-text'), 'discovered --tone-red-text from Explorer stylesheets');

  // Collect every block selector in kilim.css that paints a block fill (--tp-block or --tp-fail) or --surface-card: var(--tp-block).
  const bySel = new Map();
  for (const r of rules) {
    if (r.context) continue;
    if (!bySel.has(r.selector)) bySel.set(r.selector, []);
    bySel.get(r.selector).push(...r.decls);
  }
  const blockSels = [];
  for (const [sel, decls] of bySel) {
    if (sel.includes('explorer-setup-fill')) continue; // pure graphic bar, holds no text/icons
    const map = Object.fromEntries(decls);
    const bg = stripImp(map.background || map['background-color'] || '');
    const sc = stripImp(map['--surface-card'] || '');
    if (bg === 'var(--tp-block)' || bg === 'var(--tp-fail)' || sc === 'var(--tp-block)') {
      blockSels.push({ sel, bg: bg || sc, decls });
    }
  }
  assert(blockSels.length >= 6, `found block rules in kilim.css; got ${blockSels.length}`);

  const failures = [];
  for (const [look, theme, isDark] of [['light', light, false], ['dark', dark, true]]) {
    const outer = explorerTokens(rules, theme, isDark);
    for (const { sel, bg, decls } of blockSels) {
      const localVars = Object.fromEntries(decls.filter(([p]) => p.startsWith('--')).map(([p, v]) => [p, stripImp(v)]));
      // Inherit row-level tokens for `tr.explorer-row-selected > :is(th, td)`.
      if (sel.includes('explorer-row-selected > ')) {
        const parentDecls = bySel.get(`${HERE} .explorer .explorer-table tbody tr.explorer-row-selected`) || [];
        const parentVars = Object.fromEntries(parentDecls.filter(([p]) => p.startsWith('--')).map(([p, v]) => [p, stripImp(v)]));
        Object.assign(parentVars, localVars);
        Object.assign(localVars, parentVars);
      }
      const bgRgb = resolveColor(bg, localVars, outer);
      assert(Array.isArray(bgRgb), `${look}: resolved background for ${sel} (${bg})`);
      for (const [tok, min] of tokenNeed) {
        const raw = Object.prototype.hasOwnProperty.call(localVars, tok) ? localVars[tok] : outer[tok];
        if (!raw) continue;
        // Skip pure background tone tokens (*-bg) since they are surfaces, not ink or edges.
        if (tok.endsWith('-bg')) continue;
        const rgb = resolveColor(raw, localVars, outer);
        if (!Array.isArray(rgb)) continue;
        const ratio = contrast(rgb, bgRgb);
        if (ratio < min) failures.push(`${look} ${sel}: ${tok} (${raw}) on ${bg} is ${ratio.toFixed(2)}:1 (< ${min})`);
      }
    }
  }

  // Marks should follow tone/role tokens rather than hardcoding outer colours.
  const markFails = bySel.get(`${HERE} .explorer .explorer-mark-fails`) || [];
  const markUnchecked = bySel.get(`${HERE} .explorer .explorer-mark-unchecked`) || [];
  if (stripImp(Object.fromEntries(markFails).color) !== 'var(--tone-red-text)') {
    failures.push(`.explorer-mark-fails color should be var(--tone-red-text); got ${show(Object.fromEntries(markFails).color)}`);
  }
  if (stripImp(Object.fromEntries(markUnchecked).color) !== 'var(--text-muted)') {
    failures.push(`.explorer-mark-unchecked color should be var(--text-muted); got ${show(Object.fromEntries(markUnchecked).color)}`);
  }
  assert(failures.length === 0, failures.slice(0, 12).join('; ') + (failures.length > 12 ? ` (+${failures.length - 12} more)` : ''));
});

// ── Browser-drawn check: state-vs-rest specificity and contrast ───────────────────────────────────────────────────

test('KM9: every state-filled element beats rest colour rules without !important and keeps 4.5:1 contrast in Light and Dark', () => {
  needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const root = { tag: 'html', attrs: { 'data-skin': '1' } };
  const exp = { tag: 'div', classes: ['explorer'] };
  const cases = [
    ['picker-kind-active', [root, exp, { tag: 'button', classes: ['explorer-picker-kind', 'explorer-picker-kind-active'] }], false],
    ['chooser-row-current', [root, exp, { tag: 'button', classes: ['explorer-chooser-row', 'explorer-chooser-row-current'] }], false],
    ['picker-item-hover', [root, exp, { tag: 'a', classes: ['explorer-picker-item'], pseudos: ['hover'] }], false],
    ['choice-pressed', [root, exp, { tag: 'button', classes: ['explorer-choice'], attrs: { 'aria-pressed': 'true' } }], false],
    ['choice-current', [root, exp, { tag: 'a', classes: ['explorer-choice'], attrs: { 'aria-current': 'page' } }], false],
    ['tab-current', [root, exp, { tag: 'a', classes: ['explorer-tab', 'explorer-tab-current'] }], false],
    ['preview-tab-current', [root, exp, { tag: 'div', classes: ['explorer-preview-panel'] }, { tag: 'a', classes: ['explorer-tab', 'explorer-tab-current'] }], false],
    ['list-row-current', [root, exp, { tag: 'div', classes: ['explorer-list-row-current'] }], false],
    ['search-row-marked', [root, exp, { tag: 'div', classes: ['explorer-search-row', 'explorer-search-row-marked'] }], false],
    ['headers-card-tinted', [root, exp, { tag: 'div', classes: ['explorer-picture-node', 'explorer-headers-card', 'is-tinted'] }], false],
    ['whole-card-counted', [root, exp, { tag: 'button', classes: ['explorer-whole-node'], attrs: { 'data-kind': 'card', 'data-counted': 'true' } }], false],
    ['whole-card-pressed', [root, exp, { tag: 'button', classes: ['explorer-whole-node'], attrs: { 'data-kind': 'card', 'aria-pressed': 'true' } }], false],
    ['row-selected-cell', [root, exp, { tag: 'table', classes: ['explorer-table'] }, { tag: 'tbody' }, { tag: 'tr', classes: ['explorer-row-selected'] }, { tag: 'td' }], false],
    ['set-row-selected', [root, exp, { tag: 'div', classes: ['explorer-set-row-selected'] }], false],
    ['safety-switch-active', [root, exp, { tag: 'div', classes: ['explorer-safety-switch'] }, { tag: 'span', classes: ['is-active'] }], false],
  ];

  const failures = [];
  for (const [label, chain] of cases) {
    for (const [look, theme, isDark] of [['light', light, false], ['dark', dark, true]]) {
      const outer = explorerTokens(rules, theme, isDark);
      const { winners, vars } = cascade(rules, chain, outer);
      const bg = winners.get('background');
      const col = winners.get('color');
      if (!bg || !col) {
        failures.push(`${look} ${label}: missing background (${show(bg)}) or color (${show(col)})`);
        continue;
      }
      if ((label === 'picker-kind-active' || label === 'chooser-row-current') && (col.imp || bg.imp)) {
        failures.push(`${look} ${label}: must win without !important`);
      }
      const bgRgb = resolveColor(bg.value, vars, outer);
      const colRgb = resolveColor(col.value, vars, outer);
      if (!Array.isArray(bgRgb) || !Array.isArray(colRgb)) {
        failures.push(`${look} ${label}: unresolvable color ${col.value} on ${bg.value}`);
        continue;
      }
      const ratio = contrast(colRgb, bgRgb);
      if (ratio < 4.5) {
        failures.push(`${look} ${label}: winning color ${col.value} (${col.selector}) on ${bg.value} (${bg.selector}) is ${ratio.toFixed(2)}:1 (< 4.5)`);
      }
    }
  }
  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: focus rings against surrounding surface ──────────────────────────────────────────────────

const FOCUS_SURFACES = new Map([
  [`${HERE} .explorer .explorer-side .explorer-tab:focus-visible`, ['--tp-bar']],
  [`${HERE} .explorer .explorer-side .explorer-tab.explorer-tab-current:focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-context-row .explorer-tab:focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-context-row .explorer-tab:hover:focus-visible`, ['--tp-block-line']],
  [`${HERE} .explorer .explorer-context-row .explorer-tab.explorer-tab-current:focus-visible:is(*, :hover)`, ['--tp-ground']],
  [`${HERE} .explorer .explorer-choices-stacked .explorer-choice:focus-visible`, ['--tp-bar']],
  [`${HERE} .explorer .explorer-choices-stacked .explorer-choice[aria-pressed="true"]:focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-several .explorer-choice:focus-visible`, ['--tp-bar', '--tp-wash']],
  [`${HERE} .explorer .explorer-several .explorer-choice[aria-pressed="true"]:focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-context-row :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-context-row :is(.explorer-picker-panel, .explorer-search-panel) :focus-visible`, ['--tp-bar']],
  [`${HERE} .explorer :focus-visible`, ['--tp-ground', '--tp-bar']],
  [`${HERE} .explorer .bs-usermenu :focus-visible`, ['--tp-bar']],
  [`${HERE} .explorer .bs-usermenu-avatar-btn[aria-expanded="true"]`, ['--tp-block']],
  [`${HERE} .explorer .explorer-input:focus-visible`, ['--tp-bar', '--tp-ground']],
  [`${HERE} .explorer :is(.explorer-choice[aria-pressed="true"], .explorer-choice[aria-current="page"], .explorer-set-also[aria-pressed="true"], .bs-usermenu-pov-btn.is-active, .bs-appearance-option.is-active):focus-visible`, ['--tp-bar', '--tp-ground']],
  [`${HERE} .explorer .explorer-tab.explorer-tab-current:focus-visible`, ['--tp-ground', '--tp-bar']],
  [`${HERE} .explorer .explorer-preview-panel .explorer-tab:focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-preview-panel .explorer-tab.explorer-tab-current:focus-visible`, ['--tp-ground']],
  [`${HERE} .explorer .explorer-preview-panel :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-table tbody tr.explorer-row-selected :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-set-row-selected :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer :is(.explorer-headers-card.is-tinted, .explorer-list-row-current, .explorer-search-row-marked) :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-failure :focus-visible`, ['--tp-fail']],
  [`${HERE} .explorer .explorer-toast .explorer-toast-link:focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-top-bar :focus-visible`, ['--tp-block']],
  [`${HERE} .explorer .explorer-top-bar .bs-usermenu-dropdown :focus-visible`, ['--tp-bar']],
  [`${HERE} .explorer .explorer-whole-node:focus-visible .explorer-whole-shape`, ['--tp-bar']],
  [`${HERE} .explorer .explorer-whole-node[data-kind="card"]:is([aria-pressed="true"], :focus-visible)`, ['--tp-bar']],
  [`${HERE} .bs-login-error-btn:focus-visible`, ['--tp-bar']],
]);

test('KM10: every focus ring has at least 3:1 contrast against the surface it stands on, including all four named controls', () => {
  needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const failures = [];

  for (const r of rules) {
    if (r.context) continue;
    if (!/:focus-visible|aria-expanded="true"/.test(r.selector)) continue;
    if (/:not\(:focus-visible\)/.test(r.selector)) continue;
    const oc = outlineColorFromDecls(r.decls);
    if (oc === 'none' || (oc === null && r.decls.every(([p]) => !p.startsWith('outline')))) continue;
    const surfaces = FOCUS_SURFACES.get(r.selector);
    if (!surfaces) {
      failures.push(`unmapped focus rule (add to FOCUS_SURFACES): ${r.selector}`);
      continue;
    }
    const ringTok = oc || 'var(--tp-thread-1)';
    for (const [look, theme] of [['light', light], ['dark', dark]]) {
      const ringRgb = resolveColor(ringTok, theme, theme);
      for (const surf of surfaces) {
        const surfRgb = resolveColor(theme[surf], theme, theme);
        const ratio = contrast(ringRgb, surfRgb);
        if (ratio < 3) failures.push(`${look} ${r.selector}: ring ${ringTok} on ${surf} (${theme[surf]}) is ${ratio.toFixed(2)}:1 (< 3)`);
      }
    }
  }

  // Explicitly cascade the four named controls from the rendered audit.
  const root = { tag: 'html', attrs: { 'data-skin': '1' } };
  const exp = { tag: 'div', classes: ['explorer'] };
  const named = [
    ['current tab inside preview panel', [root, exp, { tag: 'div', classes: ['explorer-preview-panel'] }, { tag: 'a', classes: ['explorer-tab', 'explorer-tab-current'], pseudos: ['focus-visible'] }], ['--tp-ground']],
    ['current page tab', [root, exp, { tag: 'a', classes: ['explorer-tab', 'explorer-tab-current'], pseudos: ['focus-visible'] }], ['--tp-ground', '--tp-bar']],
    ['pressed choice', [root, exp, { tag: 'button', classes: ['explorer-choice'], attrs: { 'aria-pressed': 'true' }, pseudos: ['focus-visible'] }], ['--tp-bar', '--tp-ground']],
    ['account button with menu open', [root, exp, { tag: 'header', classes: ['explorer-top-bar'] }, { tag: 'button', classes: ['bs-usermenu-avatar-btn'], attrs: { 'aria-expanded': 'true' } }], ['--tp-block']],
  ];
  for (const [label, chain, surfaces] of named) {
    for (const [look, theme, isDark] of [['light', light, false], ['dark', dark, true]]) {
      const outer = explorerTokens(rules, theme, isDark);
      const { winners, vars } = cascade(rules, chain, outer);
      const oc = winners.get('outline-color')?.value || outlineColorFromDecls([...winners.entries()].map(([p, w]) => [p, w.value]));
      const ringRgb = resolveColor(oc, vars, outer);
      if (!Array.isArray(ringRgb)) {
        failures.push(`${look} ${label}: unresolvable ring colour ${show(oc)}`);
        continue;
      }
      for (const surf of surfaces) {
        const surfRgb = resolveColor(theme[surf], vars, outer);
        const ratio = contrast(ringRgb, surfRgb);
        if (ratio < 3) failures.push(`${look} ${label}: ring ${oc} on ${surf} is ${ratio.toFixed(2)}:1 (< 3)`);
      }
    }
  }
  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: unified disabled controls and Set up's Install button ────────────────────────────────────

/** The one disabled box with a look of its own: Set up's waiting step, always on the ground, never on a card (story 16). */
const WAITING_STEP_OFF = '[data-skin="1"] .explorer .explorer-setup-step-later button[style*="--font-sans"]:disabled';
/** Borderless slanted several-choice chips (story 23): clipped by polygon, so forced-colors restores their edge. */
const SEVERAL_OFF = '[data-skin="1"] .explorer .explorer-several .explorer-choice:is(:disabled, [aria-disabled="true"])';

test('KM11: disabled boxed controls share one visible, readable look on ground and card, and match Set up\'s real Install button', async () => {
  needKilim();
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const failures = [];

  const boxedDisabled = rules.filter((r) => {
    if (r.context) return false;
    if (!/:disabled/.test(r.selector) || /:not\(:disabled|:hover:not\(/.test(r.selector)) return false;
    if (/explorer-text-control/.test(r.selector)) return false;
    return r.selector !== WAITING_STEP_OFF && r.selector !== SEVERAL_OFF;
  });
  assert(boxedDisabled.length >= 5, `expected boxed disabled rules; got ${boxedDisabled.length}`);

  const looksSeen = { light: new Set(), dark: new Set() };
  for (const r of boxedDisabled) {
    const map = Object.fromEntries(r.decls);
    const bgRaw = stripImp(map.background || '');
    const colRaw = stripImp(map.color || '');
    const edgeRaw = borderColorFromDecls(r.decls) || '';
    for (const [look, theme] of [['light', light], ['dark', dark]]) {
      const bgRgb = resolveColor(bgRaw, theme, theme);
      const colRgb = resolveColor(colRaw, theme, theme);
      const edgeRgb = resolveColor(edgeRaw, theme, theme);
      if (!Array.isArray(bgRgb) || !Array.isArray(colRgb) || !Array.isArray(edgeRgb)) {
        failures.push(`${look} ${r.selector}: missing fill (${bgRaw}), edge (${edgeRaw}), or ink (${colRaw})`);
        continue;
      }
      looksSeen[look].add(`${bgRgb}|${edgeRgb}|${colRgb}`);
      const textRatio = contrast(colRgb, bgRgb);
      if (textRatio < 4.5) failures.push(`${look} ${r.selector}: words ${colRaw} on ${bgRaw} is ${textRatio.toFixed(2)}:1 (< 4.5)`);
      for (const surf of ['--tp-bar', '--tp-ground']) {
        const surfRgb = resolveColor(theme[surf], theme, theme);
        const boxRatio = Math.max(contrast(bgRgb, surfRgb), contrast(edgeRgb, surfRgb));
        if (boxRatio < 3) failures.push(`${look} ${r.selector}: box on ${surf} is ${boxRatio.toFixed(2)}:1 (< 3)`);
      }
    }
  }
  for (const look of ['light', 'dark']) {
    if (looksSeen[look].size !== 1) failures.push(`${look}: disabled boxed controls have ${looksSeen[look].size} different looks (${[...looksSeen[look]].join(' vs ')})`);
  }

  // The waiting step's own look: words at 4.5:1, a fill that is not the ground's, and the reason stands beside it in words.
  const waiting = rules.filter((r) => !r.context && r.selector === WAITING_STEP_OFF);
  if (waiting.length !== 1) failures.push(`expected one rule for a waiting step's off button; got ${waiting.length}`);
  for (const r of waiting) {
    const map = Object.fromEntries(r.decls);
    for (const [look, theme] of [['light', light], ['dark', dark]]) {
      const [fill, ink, ground] = [stripImp(map.background || ''), stripImp(map.color || ''), theme['--tp-ground']].map((v) => resolveColor(v, theme, theme));
      if (![fill, ink, ground].every(Array.isArray)) { failures.push(`${look} waiting step: unresolved fill or ink`); continue; }
      if (contrast(ink, fill) < 4.5) failures.push(`${look} waiting step: words on fill is ${contrast(ink, fill).toFixed(2)}:1 (< 4.5)`);
      if (show(fill) === show(ground)) failures.push(`${look} waiting step: its fill is the ground's`);
    }
  }

  // Borderless slanted several-choice chips: --tp-off fill, --tp-on-off ink at 4.5:1, distinct from ground and bar,
  // with an unclipped border restored in forced colours.
  const severalOff = rules.filter((r) => !r.context && r.selector === SEVERAL_OFF);
  if (severalOff.length !== 1) failures.push(`expected one rule for disabled several-choice buttons; got ${severalOff.length}`);
  for (const r of severalOff) {
    const map = Object.fromEntries(r.decls);
    if (stripImp(map.background || '') !== 'var(--tp-off)' || stripImp(map.color || '') !== 'var(--tp-on-off)') {
      failures.push(`disabled several-choice buttons must use --tp-off fill and --tp-on-off ink`);
    }
    for (const [look, theme] of [['light', light], ['dark', dark]]) {
      const [fill, ink, ground, bar] = [stripImp(map.background || ''), stripImp(map.color || ''), theme['--tp-ground'], theme['--tp-bar']].map((v) => resolveColor(v, theme, theme));
      if (![fill, ink, ground, bar].every(Array.isArray)) { failures.push(`${look} several-choice off: unresolved colour`); continue; }
      if (contrast(ink, fill) < 4.5) failures.push(`${look} several-choice off: words on fill is ${contrast(ink, fill).toFixed(2)}:1 (< 4.5)`);
      if (show(fill) === show(ground)) failures.push(`${look} several-choice off: its fill is the ground's`);
      if (show(fill) === show(bar)) failures.push(`${look} several-choice off: its fill is the bar's`);
    }
  }
  const forcedSeveral = rules.filter((r) => r.context === '@media (forced-colors: active)' && r.selector === '[data-skin="1"] .explorer .explorer-several .explorer-choice:is(*, :hover)');
  const forcedMap = forcedSeveral.length === 1 ? Object.fromEntries(forcedSeveral[0].decls) : null;
  if (!forcedMap || !forcedMap.border || forcedMap['clip-path'] !== 'none') {
    failures.push('forced-colors must restore an unclipped border on .explorer-several .explorer-choice:is(*, :hover)');
  }
  const forcedOff = rules.filter((r) => r.context === '@media (forced-colors: active)' && r.selector === SEVERAL_OFF);
  const forcedOffMap = forcedOff.length === 1 ? Object.fromEntries(forcedOff[0].decls) : null;
  if (!forcedOffMap || !/GrayText/.test(forcedOffMap.border || '') || forcedOffMap.color !== 'GrayText') {
    failures.push('forced-colors must restore a GrayText border and ink on disabled several-choice buttons');
  }

  // Inspect real Set up markup and mount ds/Button with variant="outline" disabled={true}.
  const setupSrc = read('ui/src/pages/explorer/SetupPage.jsx');
  assert(/<Button\s+variant=\{state === 'ready' \? 'primary' : 'outline'\}\s+disabled=\{state === 'waiting'\}/.test(setupSrc), 'SetupPage still renders variant="outline" disabled button');
  const env = jsxEnv();
  const { Button } = env.load('ui/src/pages/explorer/ds/Button.jsx');
  const mounted = await env.mount(env.h(Button, { variant: 'outline', disabled: true }, 'Install'));
  const btn = mounted.children[0];
  assert(btn && btn.type === 'button' && btn.props.disabled === true, 'mounted real disabled outline Button');
  const styleText = Object.entries(btn.props.style || {}).map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${v}`).join('; ');
  const chain = [
    { tag: 'html', attrs: { 'data-skin': '1' } },
    { tag: 'div', classes: ['explorer'] },
    { tag: 'button', classes: (btn.props.className || '').split(/\s+/).filter(Boolean), attrs: { type: 'button', disabled: true, style: styleText }, pseudos: ['disabled'] },
  ];
  const matchedDisabled = boxedDisabled.some((r) => matchesChain(r.selector, chain));
  if (!matchedDisabled) {
    failures.push(`Set up's disabled outline Install button matches NO disabled rule in kilim.css (style="${styleText}")`);
  }
  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: sign-in error shows one frame only ───────────────────────────────────────────────────────

test('KM12: opening LoginErrorModal over the sign-in page hides the sign-in card only above the bottom-sheet width', () => {
  const { rules } = looks(KILIM_CSS, HERE, DARK);
  const styleRules = parseCss(read('ui/src/styles.css'));
  let sheetMax = null;
  for (const r of styleRules) {
    if (!r.context || r.selector !== '.bs-login-error-backdrop') continue;
    if (!r.decls.some(([p, v]) => p === 'align-items' && stripImp(v) === 'flex-end')) continue;
    const m = r.context.match(/max-width:\s*(\d+)px/i);
    if (m) sheetMax = Number(m[1]);
  }
  assert(sheetMax === 600, `expected bottom-sheet max-width 600px in styles.css; got ${show(sheetMax)}`);

  const hideRules = rules.filter((r) =>
    r.selector.includes('.bs-login-error-backdrop')
    && r.selector.includes('.bsp-page')
    && r.selector.includes('.bs-login-error-modal')
    && r.decls.some(([p, v]) => (p === 'visibility' && stripImp(v) === 'hidden') || (p === 'display' && stripImp(v) === 'none'))
  );
  assert(hideRules.length > 0, 'kilim.css has no rule hiding .bsp-page > .bs-login-error-modal when .bs-login-error-backdrop is open');
  const bad = hideRules.filter((r) => {
    const m = (r.context || '').match(/@media\s*\(\s*min-width:\s*(\d+)px\s*\)/i);
    return !m || Number(m[1]) <= sheetMax;
  });
  assert(bad.length === 0, `hiding rule applies at or below ${sheetMax}px bottom-sheet width: ${bad.map(keyOf).join('; ')}`);
});

// ── Browser-drawn check: explicit strong / b weight <= heaviest named weight ──────────────────────────────────────

test('KM13: strong and b set an explicit weight no heavier than the heaviest weight kilim.css sets by name', () => {
  const { rules } = looks(KILIM_CSS, HERE, DARK);
  let maxNamed = 0;
  for (const r of rules) {
    for (const [p, v] of r.decls) {
      if (p === 'font-weight') {
        const n = Number(stripImp(v));
        if (Number.isFinite(n) && n > maxNamed) maxNamed = n;
      }
    }
  }
  assert(maxNamed === 760, `expected heaviest named weight in kilim.css to be 760; got ${maxNamed}`);
  const root = { tag: 'html', attrs: { 'data-skin': '1' } };
  const scopes = [
    ['explorer strong', [root, { tag: 'div', classes: ['explorer'] }, { tag: 'strong' }]],
    ['explorer b', [root, { tag: 'div', classes: ['explorer'] }, { tag: 'b' }]],
    ['sign-in strong', [root, { tag: 'main', classes: ['bsp-page'] }, { tag: 'strong' }]],
    ['sign-in b', [root, { tag: 'main', classes: ['bsp-page'] }, { tag: 'b' }]],
    ['login-error strong', [root, { tag: 'div', classes: ['bs-login-error-modal'] }, { tag: 'strong' }]],
    ['login-error b', [root, { tag: 'div', classes: ['bs-login-error-modal'] }, { tag: 'b' }]],
  ];
  const failures = [];
  for (const [label, chain] of scopes) {
    const { winners } = cascade(rules, chain, {});
    const fw = winners.get('font-weight');
    const n = fw ? Number(fw.value) : NaN;
    if (!Number.isFinite(n) || n <= 600 || n > maxNamed) {
      failures.push(`${label} resolves font-weight to ${show(fw ? fw.value : 'unset')} (expected 601..${maxNamed})`);
    }
  }
  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: sort header baseline, picture card room, and left edge ───────────────────────────────────

function parsePx(tok) {
  if (!tok) return null;
  if (tok === '0') return 0;
  const m = tok.match(/^(-?[\d.]+)px$/i);
  return m ? Number(m[1]) : null;
}

function parseBoxShadowLayers(value) {
  const raw = stripImp(value);
  if (!raw || raw === 'none') return [];
  return splitTopLevel(raw, ',').map((layer) => {
    const parts = splitTopLevel(layer, ' ');
    let inset = false;
    const nums = [];
    let color = null;
    for (const p of parts) {
      if (p === 'inset') { inset = true; continue; }
      const px = parsePx(p);
      if (px !== null) { nums.push(px); continue; }
      color = p;
    }
    return { inset, x: nums[0] ?? 0, y: nums[1] ?? 0, blur: nums[2] ?? 0, spread: nums[3] ?? 0, color };
  });
}

test('KM14: sort header controls keep symmetric top/bottom borders, and picture cards keep their room and left edge clear', () => {
  const { rules } = looks(KILIM_CSS, HERE, DARK);
  const failures = [];

  // Added after the stylesheet was first drawn in a browser: sortable table header controls keep symmetric top & bottom borders.
  const sortRule = rules.find((r) => !r.context && r.selector === `${HERE} .explorer .explorer-table thead th .explorer-text-control`);
  assert(sortRule, 'found sort header rule in kilim.css');
  const sortMap = Object.fromEntries(sortRule.decls);
  const bt = borderWidthFromValue(sortMap['border-top'] || sortMap['border-top-width'] || sortMap.border) ?? 0;
  const bb = borderWidthFromValue(sortMap['border-bottom'] || sortMap['border-bottom-width'] || sortMap.border) ?? 0;
  if (bt !== bb) failures.push(`sort header border-top (${bt}px) !== border-bottom (${bb}px)`);

  // Added after the stylesheet was first drawn in a browser: picture cards keep 70px room inside 72px, a 3px left border when untrusted,
  // and box-shadow layers that never paint left of the border box while covering top, right, bottom, and both right corners to 3px.
  const baseRule = rules.find((r) => !r.context && r.selector === `${HERE} .explorer .explorer-picture-node`);
  const tintRule = rules.find((r) => !r.context && r.selector === `${HERE} .explorer .explorer-picture-node.explorer-headers-card.is-tinted`);
  assert(baseRule, 'found .explorer-picture-node rule in kilim.css');
  assert(tintRule, 'found tinted .explorer-headers-card rule in kilim.css');
  const baseMap = Object.fromEntries(baseRule.decls);
  for (const [label, rule] of [['.explorer-picture-node', baseRule], ['.explorer-headers-card.is-tinted', tintRule]]) {
    const map = { ...baseMap, ...Object.fromEntries(rule.decls) };
    const allB = borderWidthFromValue(map.border);
    const bTop = borderWidthFromValue(map['border-top'] || map['border-top-width'] || map['border-width']) ?? allB ?? 0;
    const bRight = borderWidthFromValue(map['border-right'] || map['border-right-width'] || map['border-width']) ?? allB ?? 0;
    const bBottom = borderWidthFromValue(map['border-bottom'] || map['border-bottom-width'] || map['border-width']) ?? allB ?? 0;
    const bLeft = borderWidthFromValue(map['border-left'] || map['border-left-width'] || map['border-width']) ?? allB ?? 0;
    if (bTop > 1 || bBottom > 1) failures.push(`${label} vertical border (${bTop}px top, ${bBottom}px bottom) exceeds 1px`);
    if (bLeft !== 3) failures.push(`${label} border-left is ${bLeft}px (expected 3px when untrusted)`);
    const layers = parseBoxShadowLayers(map['box-shadow'] || '');
    if (layers.length === 0) {
      failures.push(`${label} must draw its extra frame edge with box-shadow`);
      continue;
    }
    for (const l of layers) {
      if (!l.inset && (l.spread > 0 || l.x < 0)) {
        failures.push(`${label} shadow layer paints left of border box (x=${l.x}, y=${l.y}, spread=${l.spread})`);
      }
      if (l.inset && (l.spread > 0 || l.x > 0)) {
        failures.push(`${label} inset shadow layer paints on left edge (x=${l.x}, y=${l.y}, spread=${l.spread})`);
      }
    }
    const ext = layers.filter((l) => !l.inset);
    const topExtra = Math.max(0, ...ext.filter((l) => l.y < 0 && l.x === 0).map((l) => -l.y + l.spread));
    const rightExtra = Math.max(0, ...ext.filter((l) => l.x > 0 && l.y === 0).map((l) => l.x + l.spread));
    const bottomExtra = Math.max(0, ...ext.filter((l) => l.y > 0 && l.x === 0).map((l) => l.y + l.spread));
    if (bTop + topExtra < 3) failures.push(`${label} top frame coverage is ${bTop + topExtra}px (< 3px)`);
    if (bRight + rightExtra < 3) failures.push(`${label} right frame coverage is ${bRight + rightExtra}px (< 3px)`);
    if (bBottom + bottomExtra < 3) failures.push(`${label} bottom frame coverage is ${bBottom + bottomExtra}px (< 3px)`);
    if (!ext.some((l) => l.x >= 3 - bRight && l.y <= -(3 - bTop))) {
      failures.push(`${label} missing top-right corner shadow layer`);
    }
    if (!ext.some((l) => l.x >= 3 - bRight && l.y >= 3 - bBottom)) {
      failures.push(`${label} missing bottom-right corner shadow layer`);
    }
  }

  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: whole-picture chip samples and full Explorer border-radius audit ─────────────────────────

const RADIUS_LEFT_OUT = new Map([
  ['.explorer .explorer-whole-shape[data-shape-of="header"]', 'semantic diagram shape (concept header), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="concept"]', 'semantic diagram shape (concept), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="superset"]', 'semantic diagram shape (circle), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="set"]', 'semantic diagram shape (circle), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="element"]', 'semantic diagram shape (circle), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="primary"]', 'semantic diagram shape (primary property), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="property"]', 'semantic diagram shape (property), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="schema"]::before', 'semantic diagram shape (diamond), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="empty"]::before', 'semantic diagram shape (diamond), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="atom"]', 'semantic diagram shape (atom), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="value"]', 'semantic diagram shape (circle), kept as-is'],
  ['.explorer .explorer-whole-shape[data-shape-of="place"]', 'semantic diagram shape (stored place), kept as-is'],
  ['.explorer .explorer-whole-sample [data-shape-of="header"]', 'semantic diagram shape key sample (concept header), kept as-is'],
]);

test('KM15: kilim.css sets no --line or off-token colours, whole-picture chip samples read at 3:1, and every Explorer border-radius is squared or listed', () => {
  const { rules, light, dark } = looks(KILIM_CSS, HERE, DARK);
  const graphRules = parseCss(read('ui/src/pages/explorer/explorer-graphical.css'));
  const expTokRules = parseCss(read('ui/src/pages/explorer/explorer-tokens.css'));
  const failures = [];

  // Added after the stylesheet was first drawn in a browser: no --line override anywhere in kilim.css, and no literal colour outside the two token rules.
  const literalColorRe = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i;
  for (const r of rules) {
    const isTokenBlock = !r.context && (r.selector === HERE || r.selector === DARK);
    for (const [p, v] of r.decls) {
      if (p === '--line') failures.push(`kilim.css must not set --line (${keyOf(r)} => ${p}: ${v})`);
      if (!isTokenBlock && literalColorRe.test(v)) failures.push(`literal colour outside token lines (${keyOf(r)} => ${p}: ${v})`);
    }
  }

  // Raw explorer-graphical.css line colours measured against the surface the sample actually sits on.
  const expTokLight = Object.fromEntries(expTokRules.filter((r) => !r.context && r.selector === '.explorer').flatMap((r) => r.decls).filter(([p]) => p.startsWith('--')));
  const expTokDark = { ...expTokLight, ...Object.fromEntries(expTokRules.filter((r) => !r.context && r.selector === ':root[data-appearance="dark"] .explorer').flatMap((r) => r.decls).filter(([p]) => p.startsWith('--'))) };
  const wholeLight = Object.fromEntries(graphRules.filter((r) => r.selector === '.explorer .explorer-whole').flatMap((r) => r.decls).filter(([p]) => p.startsWith('--')));
  const wholeDark = { ...wholeLight, ...Object.fromEntries(graphRules.filter((r) => r.selector === ':root[data-appearance="dark"] .explorer .explorer-whole').flatMap((r) => r.decls).filter(([p]) => p.startsWith('--'))) };
  const lineTypes = [
    ['SUBSUMES', '--whole-subsumes'],
    ['HAS_INSTANCE', '--whole-instance'],
    ['PROVIDES_VALUES_FOR', '--whole-supplies'],
  ];
  for (const [look, theme, isDark, expToks, wholeVars] of [['light', light, false, expTokLight, wholeLight], ['dark', dark, true, expTokDark, wholeDark]]) {
    const baseVars = { ...expToks, ...explorerTokens(rules, theme, isDark), ...wholeVars };
    let surfVal = theme['--tp-block'];
    let patchRule = null;
    for (const r of rules) {
      if (r.context) continue;
      const isDarkRule = r.selector.includes('[data-appearance="dark"]');
      if (isDarkRule && !isDark) continue;
      if (!r.selector.includes('explorer-whole-kinds') || !r.selector.includes('aria-pressed="true"') || !/\bsvg\b/.test(r.selector)) continue;
      const bgDecl = r.decls.find(([p]) => p === 'background');
      if (bgDecl) { surfVal = stripImp(bgDecl[1]); patchRule = r; }
    }
    if (patchRule) {
      const chip = [{ ...elementOf(`html[data-skin="1"][data-appearance="${look}"]`), pseudos: ['root'] }, ...['div.explorer', 'div.explorer-whole-kinds', 'button.explorer-choice[aria-pressed="true"]', 'svg'].map(elementOf)];
      const pm = Object.fromEntries([...cascade(rules, chip, {}).winners].map(([p, w]) => [p, w.value]));
      if (stripImp(pm['box-sizing'] || '') !== 'content-box') failures.push(`${look} sample patch must set box-sizing: content-box`);
      const pad = stripImp(pm.padding || '');
      if (!pad || pad === '0' || pad === '0px') failures.push(`${look} sample patch must set non-zero padding`);
    }
    const surfRgb = resolveColor(surfVal, baseVars, baseVars);
    assert(Array.isArray(surfRgb), `${look}: resolved sample surface ${surfVal}`);
    for (const [dataType, origTok] of lineTypes) {
      const lineVal = wholeVars[origTok];
      const lineRgb = resolveColor(lineVal, baseVars, baseVars);
      const ratio = contrast(lineRgb, surfRgb);
      if (ratio < 3) failures.push(`${look} whole-picture chip ${dataType}: sample ${origTok} (${lineVal}) on ${surfVal} is ${ratio.toFixed(2)}:1 (< 3)`);
    }
  }

  // Audit every border-radius across all Explorer stylesheets.
  const kilimExplorerTokens = { ...light, ...Object.fromEntries(rules.filter((r) => !r.context && r.selector === `${HERE} .explorer`).flatMap((r) => r.decls).filter(([p]) => p.startsWith('--'))) };
  const foundRadii = new Map();
  for (const f of EXPLORER_STYLESHEETS) {
    for (const r of parseCss(read(f))) {
      for (const [p, v] of r.decls) {
        if (p !== 'border-radius') continue;
        const val = stripImp(v);
        if (val === '0' || val === '0px') continue;
        foundRadii.set(r.selector, val);
      }
    }
  }

  for (const [sel, val] of foundRadii) {
    const varNames = [...val.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)(?:\s*,[^)]+)?\)/g)].map((m) => m[1]);
    const isZeroViaTokens = varNames.length > 0 && varNames.every((name) => {
      const resolved = kilimExplorerTokens[name];
      if (!resolved) return false;
      const expanded = resolved.replace(/var\(\s*(--[a-zA-Z0-9-]+)\s*\)/g, (_, n2) => kilimExplorerTokens[n2] || '');
      return expanded === '0' || expanded === '0px';
    }) && !/[1-9]\d*(px|%)/.test(val.replace(/var\([^)]+\)/g, ''));

    if (isZeroViaTokens) {
      if (RADIUS_LEFT_OUT.has(sel)) failures.push(`stale RADIUS_LEFT_OUT entry (squared via tokens): ${sel}`);
      continue;
    }

    // Otherwise, kilim.css must override it with a strictly higher-specificity rule setting radius to 0.
    const origSpec = specificity(sel);
    const squaredByRule = rules.some((r) => {
      if (r.context) return false;
      const rDecl = r.decls.find(([p]) => p === 'border-radius');
      if (!rDecl) return false;
      const rv = stripImp(rDecl[1]);
      if (!['0', '0px', 'var(--tp-round)', 'var(--tp-round-sheet)'].includes(rv)) return false;
      if (cmpSpec(specificity(r.selector), origSpec) <= 0) return false;
      // Match simple selector equality or data-kind="card" override for counted cards.
      const bareSel = sel.replace(/^\.explorer\s+/, '');
      if (r.selector.includes(bareSel)) return true;
      if (sel === '.explorer .explorer-whole-node[data-kind="card"][data-counted="true"]'
          && r.selector.includes('.explorer-whole-node[data-kind="card"]')
          && r.selector.includes('[data-counted="true"]')) return true;
      return false;
    });

    if (squaredByRule) {
      if (RADIUS_LEFT_OUT.has(sel)) failures.push(`stale RADIUS_LEFT_OUT entry (squared by rule): ${sel}`);
      continue;
    }

    if (!RADIUS_LEFT_OUT.has(sel)) {
      failures.push(`unsquared border-radius (${val}) not in RADIUS_LEFT_OUT: ${sel}`);
    }
  }
  for (const [sel, reason] of RADIUS_LEFT_OUT) {
    if (!reason || !String(reason).trim()) failures.push(`RADIUS_LEFT_OUT entry lacks a reason: ${sel}`);
    if (!foundRadii.has(sel)) failures.push(`stale RADIUS_LEFT_OUT entry (not in Explorer CSS): ${sel}`);
  }
  assert(failures.length === 0, failures.join('; '));
});

// ── Browser-drawn check: filled elements under the pointer, held down and focused by keyboard ─────────────────────

/** The sheets in the order the browser gets them; `+` and `~` rules only space neighbours apart, and `matchesChain` holds no neighbours. */
const drawnRules = () => ['ui/src/styles.css', 'ui/src/pages/explorer/explorer-tokens.css', 'ui/src/pages/explorer/explorer-own-tokens.css', ...EXPLORER_STYLESHEETS, KILIM_CSS]
  .flatMap((f) => parseCss(read(f)))
  .map((r) => ({ ...r, decls: r.decls.filter(([p]) => p.startsWith('--') || /^(background|background-color|color|border|border-color)$/.test(p)) }))
  .filter((r) => !r.context && r.decls.length > 0 && !/::|[+~](?!=)/.test(r.selector));

/** An element from a compound selector: `button.explorer-choice[aria-pressed="true"]`. */
function elementOf(compound) {
  const el = { tag: 'div', classes: [], attrs: {}, pseudos: [] };
  for (const tok of parseCompound(compound)) {
    if (tok.kind === 'tag') el.tag = tok.name;
    if (tok.kind === 'class') el.classes.push(tok.name);
    if (tok.kind === 'attr') {
      const [, name, value] = tok.raw.match(/^([\w-]+)(?:="([^"]*)")?$/);
      el.attrs[name] = value ?? '';
    }
  }
  return el;
}

/** What the last element of `chain` shows: its own fill, the fill behind its words, its words and its border. */
function drawnLook(rules, chain) {
  let vars = {};
  let color = null;
  let surface = null;
  let own = null;
  let border = null;
  const from = {};
  chain.forEach((_, i) => {
    const at = cascade(rules, chain.slice(0, i + 1), vars);
    // A custom property takes the values of the element that sets it, so it is settled here and handed down settled.
    vars = Object.fromEntries(Object.entries(at.vars).map(([k, v]) => {
      let out = v;
      for (let n = 0; n < 12 && /var\(/.test(out); n += 1) out = out.replace(/var\(\s*(--[\w-]+)(?:\s*,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (__, name, other) => at.vars[name] ?? other ?? '');
      return [k, out];
    }));
    const pick = (...names) => names.map((n) => at.winners.get(n)).filter(Boolean)
      .sort((a, b) => (a.imp - b.imp) || cmpSpec(a.spec, b.spec) || (a.idx - b.idx)).pop();
    const ink = pick('color');
    if (ink && !['inherit', 'currentColor'].includes(ink.value)) { color = resolveColor(ink.value, vars, vars); from.color = ink.selector; }
    const fill = pick('background', 'background-color');
    own = fill ? resolveColor(fill.value, vars, vars) : null;
    if (Array.isArray(own)) { surface = own; from.background = fill.selector; }
    const edge = pick('border', 'border-color');
    border = edge ? resolveColor(borderColorFromDecls([[edge === at.winners.get('border') ? 'border' : 'border-color', edge.value]]) || edge.value, vars, vars) : null;
  });
  return { color, surface, own, border, from };
}

/** Each filled element of the Explorer: [name, the elements down to it, the words and controls inside it]. */
const ROW_WORDS = ['span', 'span.caption', 'code.mono'];
const TABLE_ROW = ['table.explorer-table', 'tbody', 'tr.explorer-row-selected'];
const FILLED_BY_STATE = [
  ['pressed choice', ['button.explorer-choice.body-small[aria-pressed="true"]'], ['code.mono', 'span.explorer-choice-count']],
  ['pressed several-choice button', ['span.explorer-choices.explorer-several', 'button.explorer-choice.body-small[aria-pressed="true"]'], []],
  ['pressed line-kind chip', ['div.explorer-whole-kinds.explorer-several', 'button.explorer-choice.body-small[data-type="SUBSUMES"][aria-pressed="true"]'], []],
  ['current choice link', ['a.explorer-choice.body-small[aria-current="page"]'], []],
  ['pressed "Also in" button', ['button.explorer-set-also[aria-pressed="true"]'], []],
  ['pressed "Also in" button on a selected set row', ['li.explorer-set-row.explorer-set-row-selected', 'button.explorer-set-also[aria-pressed="true"]'], []],
  ['account menu, point of view in use', ['div.bs-usermenu', 'button.bs-usermenu-pov-btn.is-active'], []],
  ['account menu, Light or Dark in use', ['div.bs-usermenu', 'button.bs-appearance-option.is-active'], []],
  ['safety switch, side in use', ['button.explorer-safety-switch', 'span.is-active'], []],
  ['current tab of the graph, in the bar', ['div.explorer-context-row', 'a.explorer-tab.explorer-tab-current[aria-current="page"]'], []],
  ['current tab', ['a.explorer-tab.explorer-tab-current[aria-current="page"]'], []],
  ['current tab of the preview panel', ['aside.explorer-preview-panel', 'button.explorer-tab.explorer-preview-tab.explorer-tab-current[aria-selected="true"]'], []],
  ['selected table row, its name', [...TABLE_ROW, 'th.explorer-name'], ['a.explorer-link', 'a.explorer-link.mono', 'span.caption', 'span.explorer-description', 'button.explorer-text-control']],
  ['selected table row, a cell', [...TABLE_ROW, 'td.body-small'], ['a.explorer-link', 'code.mono', 'span.caption', 'button.explorer-text-control', 'button.explorer-text-control.explorer-control-open[aria-expanded="true"]']],
  ['selected set row', ['li.explorer-set-row.explorer-set-row-selected'], ['button.explorer-set-button[aria-pressed="true"]', 'span.explorer-set-row-name', 'span.explorer-set-caption.caption', 'a.explorer-set-open', 'span.explorer-set-count', 'button.explorer-text-control']],
  ['current list row', ['div.explorer-list-row.explorer-list-row-current'], ['span.explorer-list-name', 'code.mono', 'span.explorer-list-here.caption']],
  ['marked search row', ['li.explorer-search-row.explorer-search-row-marked[aria-selected="true"]'], ['a.explorer-search-row-name', 'div.explorer-search-row-meta.caption', 'p.explorer-search-row-passage.body-small', 'mark.explorer-search-hit', 'span.explorer-search-row-keytext.mono']],
  ['active kind of the graph picker', ['button.explorer-picker-kind.explorer-picker-kind-active[aria-current="true"]'], ['span.explorer-picker-kind-label', 'span.explorer-picker-inview.caption', 'span.explorer-picker-count.caption']],
  ['current row of a chooser', ['button.explorer-chooser-row.explorer-chooser-row-current'], ['span', 'span.caption', 'span.explorer-chooser-key.mono']],
  ['tinted concept card', ['div.explorer-picture-node.explorer-headers-card.is-tinted'], ['button.explorer-picture-node-btn[aria-pressed="false"]', 'button.explorer-picture-node-btn[aria-pressed="true"]', 'span.explorer-picture-node-role.caption', 'button.explorer-headers-count[aria-pressed="false"]', 'button.explorer-headers-count[aria-pressed="true"]', 'p.explorer-headers-count-names.caption', 'button.explorer-headers-own.caption[aria-pressed="false"]', 'button.explorer-headers-own.caption[aria-pressed="true"]']],
  ['tinted and selected concept card', ['div.explorer-picture-node.explorer-headers-card.is-selected.is-tinted'], ['button.explorer-picture-node-btn[aria-pressed="true"]', 'button.explorer-headers-count[aria-pressed="true"]']],
  ['pressed card of the whole picture', ['button.explorer-whole-node[data-kind="card"][aria-pressed="true"]'], ['span.explorer-whole-card-name', 'span.explorer-whole-card-count']],
  ['counted card of the whole picture', ['button.explorer-whole-node[data-kind="card"][data-counted="true"]'], ['span.explorer-whole-card-name', 'span.explorer-whole-card-count']],
];
/** Elements a state only marks (no fill of their own), and those the pointer itself fills. */
const NOT_FILLED_AT_REST = [
  ['current entry of the account menu', ['div.bs-usermenu', 'a.bs-usermenu-link[aria-current="page"]'], []],
  ['entry of the account menu', ['div.bs-usermenu', 'a.bs-usermenu-link'], []],
  ['hint of a selected set row', ['li.explorer-set-row.explorer-set-row-selected', 'span.explorer-set-hint.body-small'], ['strong']],
  ['"Sign out"', ['div.bs-usermenu', 'button.bs-usermenu-signout'], []],
  ['current entry of "Seen from"', ['button.explorer-seen-item.explorer-seen-item-current[aria-current="true"]'], ['span', 'span.explorer-seen-outside.caption']],
  ['entry of "Seen from"', ['button.explorer-seen-item'], ['span', 'span.explorer-seen-outside.caption']],
  ['row of a chooser', ['button.explorer-chooser-row'], ['span', 'span.caption', 'span.explorer-chooser-key.mono']],
  ['kind of the graph picker', ['button.explorer-picker-kind'], ['span.explorer-picker-count.caption']],
  ['graph in view in the picker', ['a.explorer-picker-item[aria-current="true"]'], ['span.explorer-picker-inview.caption', 'span.caption']],
  ['choice', ['button.explorer-choice[aria-pressed="false"]'], []],
  ['choice link', ['a.explorer-choice'], []],
  ['tab', ['a.explorer-tab'], []],
  ['tab of the preview panel', ['aside.explorer-preview-panel', 'button.explorer-tab.explorer-preview-tab[aria-selected="false"]'], []],
  ['open text control', ['button.explorer-text-control.explorer-control-open[aria-expanded="true"]'], []],
  ['open place control', ['button.explorer-text-control.explorer-place-opener[aria-expanded="true"]'], []],
  ['chosen name', ['button.explorer-text-control.explorer-name-taken-chosen[aria-expanded="true"]'], []],
  ['open chooser button', ['button.explorer-chooser-button[aria-expanded="true"]'], []],
  ['open "Seen from" button', ['button.explorer-seen-button[aria-expanded="true"]'], []],
  ['open account button', ['header.explorer-top-bar', 'div.bs-usermenu', 'button.bs-usermenu-avatar-btn[aria-expanded="true"]'], []],
  ['card of the whole picture', ['button.explorer-whole-node[data-kind="card"][aria-pressed="false"]'], ['span.explorer-whole-card-name', 'span.explorer-whole-card-count']],
  ['pressed own line', ['button.explorer-picture-own-btn.caption[aria-pressed="true"]'], []],
  ['link of a toast', ['div.explorer-toast', 'a.explorer-toast-link'], []],
  ['button of a toast', ['div.explorer-toast', 'button.explorer-toast-link'], []],
  ['link of the preview panel', ['aside.explorer-preview-panel', 'a.explorer-link'], []],
  ['open text control of the preview panel', ['aside.explorer-preview-panel', 'button.explorer-text-control[aria-expanded="true"]'], []],
  ['open text control of a failure panel', ['div.explorer-failure', 'button.explorer-text-control[aria-expanded="true"]'], []],
];
const POINTER_STATES = [['at rest', []], ['under the pointer', ['hover']], ['held down', ['hover', 'active', 'focus']], ['focused by keyboard', ['focus', 'focus-visible']]];
const STATE_MARK = /\.is-(?:active|selected|tinted)\b|-(?:current|selected|active|marked|chosen)\b|control-open\b|\[(?:aria-(?:pressed|current|selected|checked|expanded)|data-counted)[^\]]*\]/;

/** Every selector a comma list inside :is() stands for. */
function arms(selector) {
  const at = selector.indexOf(':is(');
  if (at < 0) return [selector];
  let end = at + 4;
  for (let depth = 1; depth > 0; end += 1) depth += { '(': 1, ')': -1 }[selector[end]] || 0;
  return splitTopLevel(selector.slice(at + 4, end - 1), ',').flatMap((a) => arms(`${selector.slice(0, at)}${/[\s>]$/.test(selector.slice(0, at)) ? a : a.replace(/^\*$/, '')}${selector.slice(end)}`));
}

test('KM16: a filled element keeps its fill and reads at 4.5:1 under the pointer, held down and focused by keyboard, in Light and in Dark', () => {
  needKilim();
  const rules = drawnRules();
  const failures = [];
  let pairs = 0;
  let low = 0;
  const chainOf = (dark, path, last) => [
    { ...elementOf(`html[data-skin="1"][data-appearance="${dark ? 'dark' : 'light'}"]`), pseudos: ['root'] },
    elementOf('body'), elementOf('div.explorer'), ...path.map(elementOf), ...(last ? [elementOf(last)] : []),
  ];
  const seen = [];
  for (const [filled, list] of [[true, FILLED_BY_STATE], [false, NOT_FILLED_AT_REST]]) {
    for (const [name, path, inside] of list) {
      for (const dark of [false, true]) {
        for (const last of [null, ...inside]) {
          let rest = null;
          for (const [state, pseudos] of POINTER_STATES) {
            const chain = chainOf(dark, path, last);
            // The pointer is over every element around the one it points at; the keyboard is on one element alone.
            chain.slice(state === 'focused by keyboard' ? -1 : 3).forEach((el) => el.pseudos.push(...pseudos));
            const got = drawnLook(rules, chain);
            const where = `${dark ? 'dark' : 'light'} ${name}${last ? ` (${last})` : ''} ${state}`;
            pairs += 1;
            if (!Array.isArray(got.color) || !Array.isArray(got.surface)) { failures.push(`${where}: words ${show(got.color)} on ${show(got.surface)} cannot be worked out`); continue; }
            const ratio = contrast(got.color, got.surface);
            if (ratio < 4.5) {
              low += 1;
              failures.push(`${where} is ${ratio.toFixed(2)}:1, the fill from ${got.from.background.slice(0, 90)}`);
            }
            if (state === 'at rest') {
              rest = got;
              if (filled && !last) {
                seen.push(chain);
                if (!Array.isArray(got.own)) failures.push(`${where} has no fill of its own`);
              }
            } else if (filled && !last && show([got.own, got.color, got.border]) !== show([rest.own, rest.color, rest.border])) {
              failures.push(`${where} changes from its look at rest: fill, words, border ${show([rest.own, rest.color, rest.border])} to ${show([got.own, got.color, got.border])}`);
            }
          }
        }
      }
    }
  }
  // A state that kilim.css fills and no line above draws would go unchecked.
  for (const r of parseCss(read(KILIM_CSS))) {
    const fill = r.decls.find(([p]) => p === 'background');
    if (r.context || !fill || /^(none|transparent)$/.test(stripImp(fill[1])) || /\bsvg$/.test(r.selector)) continue;
    for (const arm of arms(r.selector)) {
      if (!STATE_MARK.test(arm.replace(/:not\([^)]*\)/g, '')) || /:hover|:focus|disabled/.test(arm.replace(/:not\([^)]*\)/g, ''))) continue;
      if (!seen.some((chain) => chain.some((_, i) => matchesChain(arm, chain.slice(0, i + 1)))) && !/explorer-search-hit$/.test(arm)) failures.push(`no filled element above stands for ${arm}`);
    }
  }
  assert(failures.length === 0, `${low} of ${pairs} pairs under 4.5:1; ${failures.join('; ')}`);
});

test('KM17: a line-kind chip keeps the box of its sample when it is pressed, so the row does not move, in Light and in Dark', () => {
  needKilim();
  const rules = [...EXPLORER_STYLESHEETS, KILIM_CSS].flatMap((f) => parseCss(read(f))).filter((r) => !/[+~](?!=)/.test(r.selector));
  // The colour, the background and the opacity of a sample may follow its state; nothing that takes up room may.
  const roomless = /^(--.*|background|background-color|color|opacity|fill|stroke|outline.*)$/;
  const failures = [];
  for (const look of ['light', 'dark']) {
    for (const type of ['SUBSUMES', 'HAS_INSTANCE', 'PROVIDES_VALUES_FOR']) {
      const box = (pressed) => {
        const chain = [
          { ...elementOf(`html[data-skin="1"][data-appearance="${look}"]`), pseudos: ['root'] }, elementOf('div.explorer'), elementOf('div.explorer-whole-kinds.explorer-several'),
          elementOf(`button.explorer-choice.body-small[data-type="${type}"][aria-pressed="${pressed}"]`), elementOf('svg'),
        ];
        return Object.fromEntries([...cascade(rules, chain, {}).winners].filter(([p]) => !roomless.test(p)).map(([p, w]) => [p, w.value]).sort());
      };
      const [on, off] = [box(true), box(false)];
      if (show(on) !== show(off)) failures.push(`${look} ${type}: the sample's box is ${show(on)} pressed and ${show(off)} not pressed`);
    }
  }
  assert(failures.length === 0, failures.join('; '));
});

async function run() {
  console.log(`${NL}tapestry-explorer-finish #7: Kilim stylesheet for the Explorer and the sign-in page`);
  let pass = 0;
  let fail = 0;
  const failures = [];
  for (const { name, fn } of tests) {
    try {
      await fn();
      console.log(`  PASS  ${name}`);
      pass += 1;
    } catch (e) {
      console.log(`  FAIL  ${name}${NL}        ${e.message}`);
      failures.push({ name, message: e.message });
      fail += 1;
    }
  }
  console.log(`${NL}tapestry-explorer-kilim: ${pass} passed, ${fail} failed${NL}`);
  return { pass, fail, skipped: 0, failures };
}

if (require.main === module) run().then((r) => process.exit(r.fail ? 1 : 0));

module.exports = { run };
