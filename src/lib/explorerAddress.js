/**
 * The Explorer's addresses (ADR tapestry-explorer-read/0003 Decision 5; ADR tapestry-explorer-read/0004 Decision 4;
 * ADR tapestry-explorer-read/0005 Decision 6; ADR tapestry-explorer-nodes/0001 Decision 7): the Concepts table's, the
 * Nodes table's, a concept's page with each of its tabs, and a word's page. Every link the Explorer draws takes its
 * address from here, so a later grammar changes this module and the route table alone.
 *
 *   CONCEPTS_PATH        the Concepts table: /explorer/concepts
 *   NODES_PATH           the Nodes table: /explorer/nodes
 *   PICTURE_PATH         the Picture tab: /explorer/picture
 *   TABS                 a concept page's tabs, in order: overview, elements, sets, properties, core, relationships
 *   conceptPath(key, tab)  /explorer/concept/{key} for overview (or no tab), /explorer/concept/{key}/{tab} for the rest
 *   tabOf(segment)       the tab an address's last segment names: overview for none, the tab for any other entry of
 *                        TABS, null for anything else
 *   NODE_PATH            a word's page: /explorer/node
 *   nodePath(key, from)  /explorer/node/{key}, then ?from={from} when from, the key of the concept the word is seen
 *                        from, is a nonempty string
 *
 * The route (ADR tapestry-explorer-connections/0001 Decision 1). An address with a route keeps its path and gains one
 * parameter, route: the steps between the graph step and the page in view, joined by "." (a character URLSearchParams
 * leaves as it is). A step is one of four forms:
 *   a table step       one of TABLE_STEPS, a table on the graph's page or a concept's      → { table }
 *   a concept step     c- and the concept's tapestryKey, the concept's page                 → { concept }
 *   a node step        the node's tapestryKey alone, its word page                         → { node }
 *   ~                  steps the address did not keep (X18)                                 → { cut: true }
 * A tapestryKey is a UUID, so c- never begins one, and a concept's page and its header's word page, which share a key,
 * stay two steps.
 *
 *   TABLE_STEPS          the table steps' words, B24's
 *   readRoute(text)      the steps, or null for no route: an absent or empty text, or one with a part of none of the forms
 *   writeRoute(steps)    the steps joined by "."
 *   pageOf(pathname, search)  the page an address names: { kind, key, tab, from, route }, kind concepts, nodes,
 *                        picture, concept, node or null; tab a concept page's (overview when the path names none);
 *                        from a word page's; route read by readRoute. The graph's three tabs carry no route (picture:
 *                        ADR tapestry-explorer-connections/0001 Amendment 3).
 *
 * A node's address as it arrives (ADR tapestry-explorer-connections/0002 Decision 1, as its Amendments 1 and 2 change
 * it). A link that a chat or a mail hands on can come with marks around its key, in capital letters, or with more path.
 * The rest is the path's segments after /explorer/node, empty ones dropped. In each, a run of percent escapes decodes
 * as one; a run that is not UTF-8 decodes character by character, and an escape that does not decode stays as it
 * arrived. A tapestryKey in the rest is a run of hex digits and hyphens that is the UUID shape as a whole, in either
 * case, so {key}. and "{key}" hold one and {key}a holds none; an escape left as it arrived bounds a run, as a mark
 * does; a key found twice is one key.
 *
 *   nodeAddressOf(pathname)  null when the first two segments, decoded, are not explorer and node (in either case, as
 *                        the router matches them), else one of:
 *                          { form: 'open', key }   one segment that holds no tapestryKey at all, or that is a
 *                                                  tapestryKey in small letters under /explorer/node written so:
 *                                                  the page opens with it as today
 *                          { form: 'found', key }  one tapestryKey in any other way, in small letters: the Explorer
 *                                                  moves to its short address
 *                          { form: 'none', held }  more than one segment and no key, or two keys or more: the rest,
 *                                                  its segments joined by "/", for the not-found card
 *                          { form: 'empty' }       nothing after /explorer/node
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerAddress` alias in ui/vite.config.js.
 */

'use strict';

const CONCEPTS_PATH = '/explorer/concepts';
const CONCEPT_PATH = '/explorer/concept';
const TABS = ['overview', 'elements', 'sets', 'properties', 'core', 'relationships'];
const NODE_PATH = '/explorer/node';
const NODES_PATH = '/explorer/nodes';
const PICTURE_PATH = '/explorer/picture';

// A tapestryKey is a UUID, so it stands in the address as it is.
function conceptPath(key, tab) {
  const base = `${CONCEPT_PATH}/${key}`;
  return !tab || tab === 'overview' ? base : `${base}/${tab}`;
}

function tabOf(segment) {
  if (segment === undefined || segment === null || segment === '') return 'overview';
  return segment !== 'overview' && TABS.includes(segment) ? segment : null;
}

function nodePath(key, from) {
  const base = `${NODE_PATH}/${key}`;
  return typeof from === 'string' && from !== '' ? `${base}?from=${from}` : base;
}

const TABLE_STEPS = ['concepts', 'nodes', 'elements', 'sets', 'properties', 'core', 'relationships'];
const KEY = /^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$/;

function readStep(part) {
  if (TABLE_STEPS.includes(part)) return { table: part };
  if (part === '~') return { cut: true };
  if (part.startsWith('c-') && KEY.test(part.slice(2))) return { concept: part.slice(2) };
  if (KEY.test(part)) return { node: part };
  return null;
}

function readRoute(text) {
  if (typeof text !== 'string' || text === '') return null;
  const steps = [];
  for (const part of text.split('.')) {
    const step = readStep(part);
    if (!step) return null;
    steps.push(step);
  }
  return steps;
}

function writeStep(step) {
  if (step.cut) return '~';
  if (step.table) return step.table;
  if (step.concept) return `c-${step.concept}`;
  return step.node;
}

function writeRoute(steps) {
  return (steps || []).map(writeStep).join('.');
}

function pageOf(pathname, search) {
  const segs = String(pathname || '').split('/').filter(Boolean).map((s) => {
    try { return decodeURIComponent(s); } catch { return s; }
  });
  const params = new URLSearchParams(search || '');
  const page = { kind: null, key: null, tab: null, from: null, route: null };
  if (segs[0] !== 'explorer') return page;
  if (segs.length === 2 && segs[1] === 'concepts') return { ...page, kind: 'concepts' };
  if (segs.length === 2 && segs[1] === 'nodes') return { ...page, kind: 'nodes' };
  if (segs.length === 2 && segs[1] === 'picture') return { ...page, kind: 'picture' };
  const route = readRoute(params.get('route'));
  if (segs[1] === 'concept' && segs.length >= 3 && segs.length <= 4) {
    return { ...page, kind: 'concept', key: segs[2], tab: tabOf(segs[3]), route };
  }
  if (segs[1] === 'node' && segs.length === 3) {
    const from = params.get('from');
    return { ...page, kind: 'node', key: segs[2], from: typeof from === 'string' && from !== '' ? from : null, route };
  }
  return page;
}

const HEX_RUN = /[0-9A-Fa-f-]+/g;
const ESCAPES = /(?:%[0-9A-Fa-f]{2})+/g;
const ESCAPE = /%[0-9A-Fa-f]{2}/g;

function decodedOrNull(text) {
  try { return decodeURIComponent(text); } catch { return null; }
}

// Each run of escapes decodes as one, so a character of several bytes decodes. A run that does not decodes character
// by character: the longest group of escapes, at most four (UTF-8's longest), that decodes, else the escape as it
// arrived, or `kept` in its place when the caller asks for one (Amendment 2, item 4).
function decodedRun(run, kept) {
  const whole = decodedOrNull(run);
  if (whole !== null) return whole;
  const parts = run.match(ESCAPE);
  let out = '';
  for (let i = 0; i < parts.length;) {
    let n = Math.min(4, parts.length - i);
    let d = null;
    for (; n > 0; n--) { d = decodedOrNull(parts.slice(i, i + n).join('')); if (d !== null) break; }
    if (n === 0) { out += kept === undefined ? parts[i] : kept; i += 1; } else { out += d; i += n; }
  }
  return out;
}

function decoded(segment, kept) {
  return segment.replace(ESCAPES, (run) => decodedRun(run, kept));
}

function nodeAddressOf(pathname) {
  const segs = String(pathname || '').split('/').filter(Boolean);
  // The prefix is matched as decoded and in either case, as the router matches it. The short address is written
  // explorer/node; under any other prefix a key moves to it (Amendment 2, items 2 and 7).
  if (segs.length < 2 || decoded(segs[0]).toLowerCase() !== 'explorer' || decoded(segs[1]).toLowerCase() !== 'node') return null;
  const short = segs[0] === 'explorer' && segs[1] === 'node';
  const rest = segs.slice(2).map((seg) => decoded(seg));
  if (rest.length === 0) return { form: 'empty' };
  const held = rest.join('/');
  // An escape left as it arrived bounds a run of hex digits, as a mark does; a % that an escape decodes to is a mark
  // already (Amendment 2, item 4).
  const scanned = segs.slice(2).map((seg) => decoded(seg, ' ')).join('/');
  const keys = [...new Set((scanned.match(HEX_RUN) || []).filter((run) => KEY.test(run)).map((k) => k.toLowerCase()))];
  if (rest.length === 1 && (keys.length === 0 || (short && keys.length === 1 && rest[0] === keys[0]))) return { form: 'open', key: rest[0] };
  if (keys.length === 1) return { form: 'found', key: keys[0] };
  return { form: 'none', held };
}

module.exports = { nodeAddressOf, CONCEPTS_PATH, TABS, conceptPath, tabOf, NODE_PATH, nodePath, NODES_PATH, PICTURE_PATH, TABLE_STEPS, readRoute, writeRoute, pageOf };
