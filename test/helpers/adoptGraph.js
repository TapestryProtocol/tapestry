'use strict';
/**
 * What graph adopt's suites share (story dlist-watchlist #4; ADR dlist-watchlist/0004): the graph they seed for
 * test/helpers/cypherGraphFake.js, the signed items on the instance's own relay (test/helpers/relayFake.js), the rank
 * fixtures (test/helpers/rankFake.js), and one harness run with all three.
 *
 * Keys. The items, the owner's Treasure Map and the Trusted Assertions are checked as nostr events, so each is signed
 * with a throwaway key made from a fixed seed (test/helpers/importFixtures.js's keyFrom): TA, the instance's assistant
 * (importFixtures' KEYS.ta, the child's TA_PUBKEY), and OWNER, the owner (KEYS.ownerSigner, the child's configured owner
 * and the harness's owner caller). misfitsGraph's seed is built with graphOpsSuite's fixed TA and OWNER, which have no
 * secret, so every occurrence of those two pubkeys in it is replaced with these two before anything is added. Nothing
 * else in it changes. Other keys (KEYS below): peer, the author of the shared DList header the owner watches; avi,
 * vinney, low, nobody, garbled, faraway and newest, item authors whose ranks differ; provider, who publishes the owner's
 * ranks.
 *
 * The graph (seed(opts) → { state, keys }; fresh(prefix, opts) → { file, k }) is misfitsGraph's seed, whose header says
 * what it holds (beagle stands for rabbit breed: its schema requires a beagle section with name, slug and description;
 * lucky is the instance's own beagle "Lucky"; pet; scroll, with no schema), with these, all the instance's own data as
 * the owner made it on 2026-12-02 and 2026-12-05 (story, Background), none of it firmware:
 *   watchlist         39998:<TA>:watchlist-for-dlists, as today's create-concept makes it (its key watchlistForDlists).
 *                     Its elements, made here, each with a watchlistForDlists section { name, slug, zTag,
 *                     conceptTapestryKey }:
 *                       beagles        TA's: zTag WATCHED (peer's 39998:…:rabbit-breed), concept beagle. The entry
 *                                      "rabbit breeds" stands for
 *                       hamsters       no author at all (still the instance's own): zTag hamster-breed, no concept key
 *                       gerbils        TA's: zTag gerbil-breed, its concept key lucky's, a node that isn't a concept header
 *                       ferrets, ferretsAgain  TA's both: zTag ferret-breed, concepts beagle and pet (watched twice)
 *                       petBreeds      OTHER's (another author): zTag pet-breed, concept pet. It must not count
 *                       scrolls        TA's: zTag scroll-breed, concept scroll, which has no schema (failed)
 *                       lagomorphs     TA's: zTag HEADERS.alsoWatched (lagomorph-breed), concept pet: a second watched
 *                                      header, so EXTRA.bunny, tagged with both, is watched twice (review round 1)
 *   externalSource    39998:<TA>:external-source, its schema the owner's: an externalSource section requiring name,
 *                     slug, description and sourceType, with bTag and bTagType optional strings and x-tapestry unique
 *                     [name, slug]. Its elements, made here:
 *                       englishLopSource   "English Lop, from <vinney's 8>", bTag English Lop's address, bTagType
 *                                          inherit, LINKED: englishLopNode SOURCED_FROM it (already adopted, item path)
 *                       flemishGiantSource "Flemish Giant, from <peer's 8>", bTag Flemish Giant's address, bTagType
 *                                          pointer, LINKED: flemishGiant (the owner's own beagle) SOURCED_FROM it
 *                                          (already adopted, own-element path)
 *                       hollandLopSource   "Holland Lop, from <avi's 8>", bTag Holland Lop's address, UNLINKED: adopting
 *                                          Holland Lop reuses it (story, open question 5)
 *                       unrelatedSource    "word, from Vinney (45c3d038)", bTag another address, unlinked: one of the 22
 *                       quotedLopSource    "Quoted Lop, from <avi's 8>", bTag EXTRA.quotedLop's address (its d tag holds
 *                                          a double quote and a backslash), UNLINKED (review round 1, Amendment 3.4)
 *   sourceType        39998:<TA>:source-type, with nostr, its own element made here (keys.nostr)
 *   sourcedFrom       an element of the relationship type concept (39999:<TA>:sourced-from), alias SOURCED_FROM,
 *                     nodeToType externalSource: declared, so relationship-type-allowed lets it through
 *   englishLopNode    vinney's letter English Lop as the import records an event (its id, created_at, tags), an element
 *                     of beagle with the owner's section kept beside, as Netherland Dwarf is
 *   flemishGiant      the instance's own beagle "Flemish Giant", made here
 * opts.without drops pieces of the set-up (ADR Decision 2): 'watchlist', 'externalSource', 'sourceType' (its header),
 * 'nostr' (the element) and 'sourcedFrom' (the declaration).
 *
 * The items (ITEMS, each a signed event; LIST_ITEMS are those tagged with WATCHED that a list run reads; ALL_ITEMS is the
 * relay a single-item run reads). Every item's JSON is a word block and a beagle section, as the router brings them with
 * the owner's concept's key. Each has a name tag, a d tag (kind 39999), its z tags and its json tag:
 *   lionhead, lionheadOld   avi's, one address, two versions: the newer one's description is LIONHEAD_DESC. Fits
 *   hollandLop              avi's, fits; an unlinked external source already names it
 *   miniRex                 avi's, its section has no description: it doesn't fit beagle (the item path, tolerated)
 *   luckyItem               avi's "Lucky", fits; the owner's own beagle Lucky has the name (ADR Decision 8)
 *   jerseyWooly             vinney's, fits, rank exactly 5; two z tags, its author's own header first (as Netherland
 *                           Dwarf carries two)
 *   satin                   faraway's, fits; faraway's assertion is on the provider's outside relay only
 *   havana                  newest's, fits; the local strfry holds two assertions for newest, rank 2 then rank 8
 *   rhinelander             avi's kind 9999 item (no d tag), fits: adopted by its id
 *   lionheadTwo             avi's second "Lionhead" (d lionhead-two), fits: its external source's name clashes
 *   silverFox (low, rank 2), harlequin (nobody, no assertion), thrianta (garbled, its rank tag "high")
 *   polish (the owner's), chinchilla (the assistant's): own
 *   englishLop (vinney's), flemishGiant (peer's): already adopted
 *   cavy, hamster, gerbil, ferret, petBreed, scrollItem   avi's, each tagged only with the header its name says
 *   note                    avi's kind 1: not an item
 * MISSING_ITEM is an address the relay doesn't hold. EXTRA holds review round 1's two items (bunny, quotedLop; see
 * its comment), on no relay unless a run puts them there.
 *
 * Rank fixtures (rankFixture(variant)): 'standard' is the owner's Map, kind 10040 in the local strfry, naming provider
 * for 30382:rank at SCORES (wss://scores.example.com, a public host), and provider's assertions in the local strfry: avi
 * 7, vinney 5, low 2, garbled "high", newest 2 then 8; faraway's (9) only on SCORES; nobody's nowhere. MAPS is the
 * current-Map relay, answering, empty. The variants change one thing each: 'no-owner-map', 'map-unreadable',
 * 'no-rank-provider' (the Map names only 30382:followers), 'assertion-scan-fails', 'assertion-relay-down',
 * 'private-relay' (the Map's relay is INTRANET, a host that isn't public, holding faraway's 9), 'broader-key' (the Map
 * names 30382).
 *
 * runAdopt({ file, items, rank, requests, cli, spy, ownRelay, timing, preload, env }) is one harness run with the cypher
 * engine, the relay fake and the rank fake → { req, cmd, spy, error, state(), relayLog(), rankLog() }. ownRelay is merged
 * into the instance's relay's fixture entry (relayFake.js: connect 'refuse', noEose [n], close, …) and timing is
 * relayFake's ({ CONNECT_MS, REQUEST_MS }), both for review round 1's relay failures (Amendment 3.6). preload is the
 * harness's spec.preload, and env is added to the child's environment (story graph-operations-first-slice #126: the
 * automatic adopt's program run through a preload, its switch in a folder of the run's own).
 */

const crypto = require('crypto');
const path = require('path');
const S = require('./graphOpsSuite');
const MG = require('./misfitsGraph');
const IF = require('./importFixtures');
const R = require('./relayFake');
const RF = require('./rankFake');
const CG = require('./cypherGraphFake');
const { todaysConcept, names } = require('./todaysCreateConcept');

const { ROOT, assert, show } = S;
const dtag = require(path.join(ROOT, 'src/lib/dtag.js'));

const ROUTE = '/api/tapestry/graph/adopt';
const OWN_RELAY = 'ws://127.0.0.1:7777';
const SCORES = 'wss://scores.example.com';
const MAPS = 'wss://maps.example.com';
const INTRANET = 'wss://intranet.example.com';
const T0 = 1765000000;
const RANK_CUTOFF = 5;

const KEYS = Object.freeze({
  ta: IF.KEYS.ta,
  owner: IF.KEYS.ownerSigner,
  peer: IF.keyFrom('adopt:peer'),
  avi: IF.keyFrom('adopt:avi'),
  vinney: IF.keyFrom('adopt:vinney'),
  low: IF.keyFrom('adopt:low'),
  nobody: IF.keyFrom('adopt:nobody'),
  garbled: IF.keyFrom('adopt:garbled'),
  faraway: IF.keyFrom('adopt:faraway'),
  newest: IF.keyFrom('adopt:newest'),
  provider: IF.keyFrom('adopt:provider'),
});
const TA = KEYS.ta.pubkey;
const OWNER = KEYS.owner.pubkey;
const OTHER = MG.OTHER;
const short = (pubkey) => pubkey.slice(0, 8);

const peerHeader = (d) => `39998:${KEYS.peer.pubkey}:${d}`;
const WATCHED = peerHeader('rabbit-breed');
const HEADERS = Object.freeze({
  unwatched: peerHeader('cavy-breed'),
  noConceptKey: peerHeader('hamster-breed'),
  notAHeader: peerHeader('gerbil-breed'),
  twice: peerHeader('ferret-breed'),
  strangers: peerHeader('pet-breed'),
  scroll: peerHeader('scroll-breed'),
  alsoWatched: peerHeader('lagomorph-breed'),
});

// ── the items ──
const LIONHEAD_DESC = 'A small rabbit with a woolly mane';
const sectionOf = (name, description) => (description === undefined ? { name, slug: dtag.slug(name) } : { name, slug: dtag.slug(name), description });
/** An item as a DList's author publishes one: d (kind 39999), name, z tags and json { word, beagle }. */
function itemEvent(key, { name, d = dtag.slug(name), description, z = [WATCHED], at, kind = 39999 }) {
  const section = sectionOf(name, description);
  const json = { word: { slug: `beagle--${section.slug}`, name: `beagle: ${name}`, wordTypes: ['word', 'beagle'] }, beagle: section };
  const tags = [...(kind === 39999 ? [['d', d]] : []), ['name', name], ...z.map((x) => ['z', x]), ['json', JSON.stringify(json)]];
  return IF.letter(key, { kind, at, tags });
}
const ITEMS = Object.freeze({
  lionheadOld: itemEvent(KEYS.avi, { name: 'Lionhead', description: 'An older description of the Lionhead', at: T0 + 1 }),
  lionhead: itemEvent(KEYS.avi, { name: 'Lionhead', description: LIONHEAD_DESC, at: T0 + 40 }),
  hollandLop: itemEvent(KEYS.avi, { name: 'Holland Lop', description: 'A dwarf lop', at: T0 + 39 }),
  miniRex: itemEvent(KEYS.avi, { name: 'Mini Rex', at: T0 + 38 }),
  luckyItem: itemEvent(KEYS.avi, { name: 'Lucky', description: 'A lucky rabbit', at: T0 + 37 }),
  jerseyWooly: itemEvent(KEYS.vinney, { name: 'Jersey Wooly', description: 'A wool breed', z: [`39998:${KEYS.vinney.pubkey}:rabbit-breed`, WATCHED], at: T0 + 36 }),
  satin: itemEvent(KEYS.faraway, { name: 'Satin', description: 'A breed with a sheen', at: T0 + 35 }),
  havana: itemEvent(KEYS.newest, { name: 'Havana', description: 'A dark brown breed', at: T0 + 34 }),
  rhinelander: itemEvent(KEYS.avi, { name: 'Rhinelander', description: 'A spotted breed', kind: 9999, at: T0 + 33 }),
  silverFox: itemEvent(KEYS.low, { name: 'Silver Fox', description: 'A silvered breed', at: T0 + 32 }),
  harlequin: itemEvent(KEYS.nobody, { name: 'Harlequin', description: 'A banded breed', at: T0 + 31 }),
  thrianta: itemEvent(KEYS.garbled, { name: 'Thrianta', description: 'A red breed', at: T0 + 30 }),
  polish: itemEvent(KEYS.owner, { name: 'Polish', description: "The owner's own item", at: T0 + 29 }),
  chinchilla: itemEvent(KEYS.ta, { name: 'Chinchilla', description: "The assistant's own item", at: T0 + 28 }),
  englishLop: itemEvent(KEYS.vinney, { name: 'English Lop', description: 'Long ears', at: T0 + 27 }),
  flemishGiant: itemEvent(KEYS.peer, { name: 'Flemish Giant', description: 'A giant', at: T0 + 26 }),
  lionheadTwo: itemEvent(KEYS.avi, { name: 'Lionhead', d: 'lionhead-two', description: 'Another Lionhead', at: T0 + 25 }),
  cavy: itemEvent(KEYS.avi, { name: 'Cavy', description: 'x', z: [HEADERS.unwatched], at: T0 + 24 }),
  hamster: itemEvent(KEYS.avi, { name: 'Hamster', description: 'x', z: [HEADERS.noConceptKey], at: T0 + 23 }),
  gerbil: itemEvent(KEYS.avi, { name: 'Gerbil', description: 'x', z: [HEADERS.notAHeader], at: T0 + 22 }),
  ferret: itemEvent(KEYS.avi, { name: 'Ferret', description: 'x', z: [HEADERS.twice], at: T0 + 21 }),
  petBreed: itemEvent(KEYS.avi, { name: 'Pet Breed', description: 'x', z: [HEADERS.strangers], at: T0 + 20 }),
  scrollItem: itemEvent(KEYS.avi, { name: 'Scroll Breed', description: 'x', z: [HEADERS.scroll], at: T0 + 19 }),
  note: IF.letter(KEYS.avi, { kind: 1, at: T0 + 18, tags: [['z', WATCHED]], content: 'a note, not an item' }),
});
/** An item's address, or its id for a kind 9999 item (ADR Decision 1). */
const refOf = (e) => IF.addressOf(e) || e.id;
const MISSING_ITEM = `39999:${KEYS.avi.pubkey}:not-on-the-relay`;
const ALL_ITEMS = Object.freeze(Object.values(ITEMS));
const LIST_ITEMS = Object.freeze(ALL_ITEMS.filter((e) => e !== ITEMS.lionheadTwo && e.tags.some((t) => t[0] === 'z' && t[1] === WATCHED) && (e.kind === 39999 || e.kind === 9999)));
/**
 * Review round 1's items (ADR dlist-watchlist/0004 Amendment 3), kept out of ITEMS, ALL_ITEMS and LIST_ITEMS so the
 * runs above read what they always read; a run that needs one puts it on its relay itself.
 *   bunny      avi's, fits; its z tags name WATCHED and HEADERS.alsoWatched, two headers the owner watches, each by
 *              one entry (Amendment 3.3: skipped not-watched, watched-twice, on both paths)
 *   quotedLop  avi's, fits; its d tag holds a double quote and a backslash, which the stored JSON escapes; an unlinked
 *              external source names its address (Amendment 3.4: the re-check under the lock still finds it)
 */
const EXTRA = Object.freeze({
  bunny: itemEvent(KEYS.avi, { name: 'Bunny', description: 'A breed two watched DLists hold', z: [WATCHED, HEADERS.alsoWatched], at: T0 + 17 }),
  quotedLop: itemEvent(KEYS.avi, { name: 'Quoted Lop', d: 'quoted-"lop"\\back', description: 'A lop whose d tag holds a quote and a backslash', at: T0 + 16 }),
});

// ── the rank fixtures ──
const assertion = (author, rank, at = T0 - 1000) => IF.letter(KEYS.provider, { kind: 30382, at, tags: [['d', author.pubkey], ['rank', String(rank)]] });
const ownerMap = (tags) => IF.letter(KEYS.owner, { kind: 10040, at: T0 - 2000, tags });
const RANK_TAG = (relay = SCORES) => ['30382:rank', KEYS.provider.pubkey, relay];
const STANDARD_ASSERTIONS = Object.freeze([
  assertion(KEYS.avi, 7), assertion(KEYS.vinney, 5), assertion(KEYS.low, 2), assertion(KEYS.garbled, 'high'),
  assertion(KEYS.newest, 2, T0 - 1500), assertion(KEYS.newest, 8, T0 - 500),
]);
const FARAWAY_ASSERTION = assertion(KEYS.faraway, 9);
function rankFixture(variant = 'standard', { caps = {} } = {}) {
  const map = ownerMap([RANK_TAG()]);
  const base = {
    local: [map, ...STANDARD_ASSERTIONS],
    localThrows: [],
    relays: { [SCORES]: { events: [FARAWAY_ASSERTION] }, [MAPS]: { events: [] } },
    publicHosts: ['scores.example.com', 'maps.example.com'],
    mapDefaultRelays: [MAPS],
    config: {},
    caps,
  };
  switch (variant) {
    case 'standard': return base;
    case 'no-owner-map': return { ...base, local: [...STANDARD_ASSERTIONS] };
    case 'map-unreadable': return { ...base, localThrows: [10040] };
    case 'no-rank-provider': return { ...base, local: [ownerMap([['30382:followers', KEYS.provider.pubkey, SCORES]]), ...STANDARD_ASSERTIONS] };
    case 'assertion-scan-fails': return { ...base, localThrows: [30382] };
    case 'assertion-relay-down': return { ...base, relays: { ...base.relays, [SCORES]: { events: [FARAWAY_ASSERTION], status: 'unreachable' } } };
    case 'private-relay': return { ...base, local: [ownerMap([RANK_TAG(INTRANET)]), ...STANDARD_ASSERTIONS], relays: { ...base.relays, [INTRANET]: { events: [FARAWAY_ASSERTION] } } };
    case 'broader-key': return { ...base, local: [ownerMap([['30382', KEYS.provider.pubkey, SCORES]]), ...STANDARD_ASSERTIONS] };
    default: throw new Error(`adoptGraph: no rank fixture ${variant}`);
  }
}

// ── the graph ──
/** misfitsGraph's seed with graphOpsSuite's TA and OWNER replaced by keys that sign. */
function swapKeys(x) {
  return JSON.parse(JSON.stringify(x).split(S.TA).join(TA).split(S.OWNER).join(OWNER));
}

let BASE = null;
/** The full seed, built once a process; seed() copies it. → { text, keys } */
function base() {
  if (BASE) return BASE;
  BASE = (async () => {
    const seed = await MG.seedMisfits();
    const s = swapKeys(seed.state);
    const keys = { ...seed.keys };
    const add = (labels, props) => { const n = { eid: s.nextEid++, labels: [...new Set(labels)], props: { ...props } }; if (!n.props.tapestryKey) n.props.tapestryKey = crypto.randomUUID(); s.nodes.push(n); return n; };
    const link = (a, type, b) => { s.rels.push({ eid: s.nextEid++, type, from: a.eid, to: b.eid, props: {} }); };
    const byUuid = (uuid) => s.nodes.find((n) => n.props.uuid === uuid) || null;
    const nodeOf = (key) => s.nodes.find((n) => n.props.tapestryKey === key) || null;
    const tag = (node, t, i) => link(node, 'HAS_TAG', add(['NostrEventTag', 'TapestryNode'], { uuid: crypto.createHash('sha256').update(`${node.props.uuid || node.props.tapestryKey}:${t.join(',')}:${i}`).digest('hex'), type: t[0], value: t[1] === undefined ? '' : t[1] }));
    const lettered = ({ uuid, kind, tags, roleLabels = [], author }) => {
      const nameTag = tags.find((t) => t[0] === 'name') || tags.find((t) => t[0] === 'names') || [];
      const n = add(['NostrEvent', kind === 39998 ? 'ListHeader' : 'ListItem', ...roleLabels, 'TapestryNode'], { uuid, kind, pubkey: author, name: nameTag[1] || '', created_at: 1763000000, id: crypto.createHash('sha256').update(`event ${uuid}`).digest('hex') });
      tags.forEach((t, i) => tag(n, t, i));
      return n;
    };
    /** A concept exactly as today's create-concept makes it, by the assistant; `edit(json, role)` may change a node's JSON. */
    async function todays(singular, plural, edit = null) {
      const made = await todaysConcept({ name: singular, plural, ta: TA });
      const d = made.events[0].uuid.split(':').slice(2).join(':');
      const SUFFIX = { superset: 'superset', schema: 'jsonSchema', 'primary-property': 'primaryProperty', properties: 'properties', 'property-tree-graph': 'propertyTreeGraph', 'concept-graph': 'conceptGraph', 'core-nodes-graph': 'coreNodesGraph' };
      const nodes = {};
      for (const e of made.events) {
        const role = e.kind === 39998 ? 'conceptHeader' : SUFFIX[e.uuid.split(':').slice(2).join(':').slice(d.length + 1)];
        const tags = e.tags.map((t) => {
          if (t[0] !== 'json' || !edit) return t;
          const json = JSON.parse(t[1]);
          edit(json, role);
          return ['json', JSON.stringify(json), ...t.slice(2)];
        });
        nodes[role] = lettered({ uuid: e.uuid, kind: e.kind, tags, roleLabels: (made.labels[e.uuid] || []).filter((l) => l !== 'ListHeader'), author: TA });
      }
      for (const w of made.wiring) { const [a, b] = [byUuid(w.from), byUuid(w.to)]; if (a && b) link(a, w.type, b); }
      for (const m of made.memberships) { const sup = byUuid(m.superset); if (sup) link(sup, 'HAS_ELEMENT', byUuid(m.node)); }
      const n = names(singular, plural);
      return { header: nodes.conceptHeader, superset: nodes.superset, key: n.oKeys.singular, singular, uuid: nodes.conceptHeader.props.uuid };
    }
    /** An element of `c` made here, as graph create-element makes one: no letter, word-wrapper JSON, its section. */
    function madeHere(c, name, section, { author = TA, holder = c.superset, uuidAuthor = author || TA } = {}) {
      const slug = dtag.slug(name);
      const d = dtag.childDTag(name, c.uuid);
      const props = { uuid: `39999:${uuidAuthor}:${d}`, kind: 39999, name, tapestryValue: name, created_at: 1764000000 };
      if (author) props.pubkey = author;
      const n = add(['ListItem', 'TapestryNode'], props);
      const json = { word: { slug: `${c.key}--${slug}`, name: `${c.singular}: ${name}`, wordTypes: ['word', c.key] }, [c.key]: { name, slug, ...section } };
      [['d', d], ['name', name], ['z', c.uuid], ['json', JSON.stringify(json)]].forEach((t, i) => tag(n, t, i));
      link(holder, 'HAS_ELEMENT', n);
      return n;
    }
    /** An event recorded as the import records one: its id, created_at, author and tags. */
    function recorded(e, extraProps = {}) {
      const uuid = IF.addressOf(e) || e.id;
      const nameTag = e.tags.find((t) => t[0] === 'name') || [];
      const n = add(['NostrEvent', 'ListItem', 'TapestryNode'], { uuid, kind: e.kind, pubkey: e.pubkey, name: nameTag[1] || '', created_at: e.created_at, id: e.id, ...extraProps });
      // The import's tag nodes: one for each tag, its uuid <event id>_<index>.
      e.tags.forEach((t, i) => link(n, 'HAS_TAG', add(['NostrEventTag', 'TapestryNode'], { uuid: `${e.id}_${i}`, type: t[0], value: t[1] === undefined ? '' : t[1] })));
      return n;
    }
    const named = (name, n) => { keys[name] = n.props.tapestryKey; return n; };

    // ── the four concepts the owner made (story, Background) ──
    const watchlist = await todays('watchlist for dlists', 'watchlists for dlists', (json, role) => {
      if (role !== 'jsonSchema') return;
      const sec = json.jsonSchema.properties.watchlistForDlists;
      sec.required = ['name', 'slug'];
      Object.assign(sec.properties, { zTag: { type: 'string' }, conceptTapestryKey: { type: 'string' } });
    });
    named('watchlist', watchlist.header); named('watchlistSuperset', watchlist.superset);
    const externalSource = await todays('external source', 'external sources', (json, role) => {
      if (role !== 'jsonSchema') return;
      const sec = json.jsonSchema.properties.externalSource;
      sec.required = ['name', 'slug', 'description', 'sourceType'];
      sec['x-tapestry'] = { unique: ['name', 'slug'] };
      Object.assign(sec.properties, { sourceType: { type: 'string' }, bTag: { type: 'string' }, bTagType: { type: 'string' } });
    });
    named('externalSource', externalSource.header); named('externalSourceSuperset', externalSource.superset);
    const sourceType = await todays('source type', 'source types');
    named('sourceType', sourceType.header);
    const nostr = named('nostr', madeHere(sourceType, 'nostr', { description: 'An event on nostr' }));
    const SOURCE_TYPE = `tapestry:${nostr.props.tapestryKey}`;

    // ── sourced from, declared ──
    const rtSup = nodeOf(keys.relationshipTypeSuperset);
    assert(rtSup, 'adoptGraph: the seed has the relationship type concept\'s superset (createElementGraph)');
    const rel = add(['ListItem', 'TapestryNode'], { uuid: `39999:${TA}:sourced-from`, kind: 39999, pubkey: TA, name: 'sourced from', tapestryValue: 'sourced from', created_at: 1764000000 });
    [['d', 'sourced-from'], ['name', 'sourced from'], ['z', `39998:${TA}:relationship-type`], ['json', JSON.stringify({
      word: { slug: 'relationship-type--sourced-from', name: 'relationship type: sourced from', wordTypes: ['word', 'relationshipType'] },
      relationshipType: { slug: 'sourced-from', name: 'sourced from', alias: 'SOURCED_FROM', category: 'custom', nodeFromType: 'node', nodeToType: 'externalSource' },
    })]].forEach((t, i) => tag(rel, t, i));
    link(rtSup, 'HAS_ELEMENT', rel);
    named('sourcedFrom', rel);

    // ── the Watchlist's entries ──
    const beagleKey = keys.beagle;
    const entry = (name, sec, opts) => madeHere(watchlist, name, sec, opts);
    named('entryBeagles', entry('beagles', { zTag: WATCHED, conceptTapestryKey: beagleKey }));
    named('entryHamsters', entry('hamsters', { zTag: HEADERS.noConceptKey }, { author: null }));
    named('entryGerbils', entry('gerbils', { zTag: HEADERS.notAHeader, conceptTapestryKey: keys.lucky }));
    named('entryFerrets', entry('ferrets', { zTag: HEADERS.twice, conceptTapestryKey: beagleKey }));
    named('entryFerretsAgain', entry('ferrets again', { zTag: HEADERS.twice, conceptTapestryKey: keys.pet }));
    named('entryPetBreeds', entry('pet breeds', { zTag: HEADERS.strangers, conceptTapestryKey: keys.pet }, { author: OTHER }));
    named('entryScrolls', entry('scrolls', { zTag: HEADERS.scroll, conceptTapestryKey: keys.scroll }));
    named('entryLagomorphs', entry('lagomorphs', { zTag: HEADERS.alsoWatched, conceptTapestryKey: keys.pet }));

    // ── what is already in: English Lop (item path) and Flemish Giant (own element) ──
    const beagleHeader = nodeOf(beagleKey);
    const beagleSup = nodeOf(keys.beagleSuperset);
    const beagle = { header: beagleHeader, superset: beagleSup, key: 'beagle', singular: 'beagle', uuid: beagleHeader.props.uuid };
    const source = (name, author, bTag, bTagType, own) => madeHere(externalSource, `${name}, from ${short(author)}`, {
      description: own ? `The ${name} in our beagles is our own element, adopted from this author's item on a watched DList.` : `The ${name} in our beagles is this author's item, adopted from a watched DList.`,
      sourceType: SOURCE_TYPE, bTag, bTagType,
    });
    const el = ITEMS.englishLop;
    const elNode = named('englishLopNode', recorded(el, { tapestryOwnSections: JSON.stringify({ beagle: sectionOf('English Lop', 'Long ears') }) }));
    link(beagleSup, 'HAS_ELEMENT', elNode);
    const elSource = named('englishLopSource', source('English Lop', KEYS.vinney.pubkey, refOf(el), 'inherit', false));
    link(elNode, 'SOURCED_FROM', elSource);
    const fg = named('flemishGiant', madeHere(beagle, 'Flemish Giant', { description: 'A giant' }));
    const fgSource = named('flemishGiantSource', source('Flemish Giant', KEYS.peer.pubkey, refOf(ITEMS.flemishGiant), 'pointer', true));
    link(fg, 'SOURCED_FROM', fgSource);
    named('hollandLopSource', source('Holland Lop', KEYS.avi.pubkey, refOf(ITEMS.hollandLop), 'pointer', true));
    named('quotedLopSource', source('Quoted Lop', KEYS.avi.pubkey, refOf(EXTRA.quotedLop), 'pointer', true));
    named('unrelatedSource', madeHere(externalSource, 'word, from Vinney (45c3d038)', { description: "Vinney's word concept", sourceType: SOURCE_TYPE, bTag: `39998:${'45c3d038'.padEnd(64, '0')}:word`, bTagType: 'pointer' }));

    keys.SOURCE_TYPE = SOURCE_TYPE;
    return { text: JSON.stringify(s), keys };
  })();
  return BASE;
}

/** Remove a node, its tag nodes and every relationship that touches them. */
function drop(s, key) {
  const n = s.nodes.find((x) => x.props.tapestryKey === key);
  if (!n) return;
  const gone = new Set([n.eid, ...s.rels.filter((r) => r.type === 'HAS_TAG' && r.from === n.eid).map((r) => r.to)]);
  s.rels = s.rels.filter((r) => !gone.has(r.from) && !gone.has(r.to));
  s.nodes = s.nodes.filter((x) => !gone.has(x.eid));
}
const PIECES = Object.freeze({ watchlist: 'watchlist', externalSource: 'externalSource', sourceType: 'sourceType', nostr: 'nostr', sourcedFrom: 'sourcedFrom' });

/** A copy of the seed; opts.without drops set-up pieces (ADR Decision 2). → { state, keys } */
async function seed({ without = [] } = {}) {
  const b = await base();
  const state = JSON.parse(b.text);
  for (const w of without) {
    if (!PIECES[w]) throw new Error(`adoptGraph: no set-up piece ${w}`);
    drop(state, b.keys[PIECES[w]]);
  }
  return { state, keys: { ...b.keys } };
}
/** The seed written to a directory of its own. → { file, k } */
async function fresh(prefix, opts) {
  const { state, keys } = await seed(opts);
  const dir = S.tmp(`${prefix}-`);
  const file = path.join(dir, 'graph.json');
  CG.writeState(file, { ...state, failures: state.failures || {}, log: [] });
  return { file, k: keys };
}

// ── a run ──
/** One harness run: the cypher engine over `file`, the relay fake holding `items` at the instance's relay, the rank fake. */
function runAdopt({ file, items = ALL_ITEMS, rank = rankFixture('standard'), requests = [], cli = [], spy = false, ownRelay = {}, timing = {}, preload = null, env = {} }) {
  const dir = path.dirname(file);
  const id = crypto.randomUUID();
  const relayFile = R.writeFixture(path.join(dir, `relays-${id}.json`), { relays: { [OWN_RELAY]: { ...ownRelay, events: items } }, dns: {}, timing });
  const rankFile = RF.writeFixture(path.join(dir, `rank-${id}.json`), rank);
  const spec = { owner: OWNER, spy, scenarios: [{ graphFake: { stateFile: file, engine: 'cypher' }, relayFake: { file: relayFile }, rankFake: { file: rankFile }, requests, cli }] };
  if (preload) spec.preload = preload;
  const r = S.runHarness(spec, { dir, env: { ...IF.envFor(dir, { signing: true, ownerKey: OWNER }), ...env } });
  return { ...S.answered(r), file, state: () => CG.readState(file), relayLog: () => R.readLog(relayFile), rankLog: () => RF.readLog(rankFile), raw: r };
}
/** A POST of graph adopt. */
const adopt = (id, body, caller = 'owner') => ({ id, method: 'POST', url: ROUTE, caller, body });

// ── reading a state ──
const nodeByKey = (s, key) => s.nodes.find((n) => n.props.tapestryKey === key) || null;
const nodesAt = (s, uuid) => s.nodes.filter((n) => n.props.uuid === uuid && !n.labels.includes('GraphChange'));
/** A node's tag nodes, as { type, value }. */
const tagsOfNode = (s, node) => s.rels.filter((r) => r.type === 'HAS_TAG' && r.from === node.eid).map((r) => s.nodes.find((x) => x.eid === r.to)).filter(Boolean).map((t) => ({ type: t.props.type, value: t.props.value }));
/** A node's JSON: its json tag parsed, or null. */
function jsonOfNode(s, key) {
  const n = nodeByKey(s, key);
  if (!n) return null;
  const t = tagsOfNode(s, n).find((x) => x.type === 'json');
  try { return t ? JSON.parse(t.value) : null; } catch { return null; }
}
/** The tapestryKeys `type` relationships run to from the node keyed `key`, and from them into it. */
const outOf = (s, key, type) => { const n = nodeByKey(s, key); return n ? s.rels.filter((r) => r.type === type && r.from === n.eid).map((r) => (s.nodes.find((x) => x.eid === r.to) || { props: {} }).props.tapestryKey) : []; };
const into = (s, key, type) => { const n = nodeByKey(s, key); return n ? s.rels.filter((r) => r.type === type && r.to === n.eid).map((r) => (s.nodes.find((x) => x.eid === r.from) || { props: {} }).props.tapestryKey) : []; };
/** The elements of the external source concept (directly under its superset) whose externalSource section has bTag `ref`. */
function sourcesNaming(s, k, ref) {
  return outOf(s, k.externalSourceSuperset, 'HAS_ELEMENT').filter((key) => { const j = jsonOfNode(s, key); return j && j.externalSource && j.externalSource.bTag === ref; });
}
/** The whole graph, change entries included, for comparing before and after. */
const wholeGraph = (s) => show({ nodes: s.nodes.map((n) => ({ eid: n.eid, labels: [...n.labels].sort(), props: n.props })), rels: s.rels.map((r) => ({ type: r.type, from: r.from, to: r.to, props: r.props })) });
const entriesIn = (s) => S.entriesOf(s);

module.exports = {
  ROUTE, OWN_RELAY, SCORES, MAPS, INTRANET, T0, RANK_CUTOFF, KEYS, TA, OWNER, OTHER, WATCHED, HEADERS, LIONHEAD_DESC,
  ITEMS, ALL_ITEMS, LIST_ITEMS, EXTRA, MISSING_ITEM, refOf, short, itemEvent, assertion, ownerMap, rankFixture,
  seed, fresh, runAdopt, adopt, swapKeys,
  nodeByKey, nodesAt, tagsOfNode, jsonOfNode, outOf, into, sourcesNaming, wholeGraph, entriesIn,
};
