'use strict';
/**
 * What always stops a membership's take-out, its move and a concept's adds, read for a whole page at once (story
 * concept-sets-workspace #2; ADR concept-sets-workspace/0002 Decisions 2–7 and Amendment 1). graph list-elements gives
 * each set an element is in its `removeRefused` and `moveRefused`, and a concept's listing its `addRefused`, from here.
 *
 * Each check is one of the operations' own, in the operation's order, run by the same functions: graph
 * remove-from-concept, graph move-element and graph add-to-concept stay the authority, and each points here from the
 * checks this follows. A later change to one of their checks changes this too, or the suite
 * test/operations/graph/list-elements-lock-reasons.test.js, which compares the two on every code, fails.
 *
 *   nodeRefusals(facts, hit)              what the node alone gets: { remove, move }; tag-node, then made-elsewhere (a
 *                                         concept header's hit only for a move: a take-out takes a header)
 *   conceptRemoveRefusal({ oKey, uuid, nodeIsHeader })  what a take-out from the concept gets: reserved-key, then
 *                                         made-elsewhere for a header taken out of a concept another operation makes
 *   claimRefusal({ facts, tags, ways, left, locked })  firmware-membership while safety is on, then author-claim →
 *                                         { code, author } or null; graph list-element-moves' row reads it too
 *   removeRefusal({ facts, tags, setNode, isSuperset, ways, stays, left, locked })  the set, the rule
 *                                         node-has-a-concept, then the claims: not-a-set, last-concept, claimRefusal's
 *   moveRefusal({ facts, tags, setNode, propertiesSet, ways, locked })  the set as from, then its own links' claims
 *                                         with no concept left: not-a-set, properties-set, claimRefusal's
 *   lockReasons(read, { concept, set, held })  a page's reasons, from statements whose number doesn't depend on the
 *                                         page → { reasons, addRefused }; for the installed-firmware record, uses
 *                                         FS.installedRecordCode(..., { locked }) and lets node-has-a-concept's
 *                                         last-concept fire first on removeRefused when the guard runs, which for a
 *                                         set's listing is when it runs for one of the concepts reaching the set
 *
 * Loading it opens nothing.
 */

const K = require('./_concepts');
const F = require('./_fields');
const S = require('./_sets');
const X = require('./_elements');
const M = require('./_memberships');
const FS = require('./_firmwareSafety');
const { types } = require('./_walk');

const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (x) => (typeof x === 'string' && x ? x : null);

// ── the checks, each the operations' own (Decisions 2–4) ──

/** remove-from-concept's step 3 and move-element's step 4, the node: { remove, move }. */
function nodeRefusals(facts, hit) {
  const remove = M.memberRefusal(facts, hit);
  const move = facts && Array.isArray(facts.labels) && facts.labels.includes('NostrEventTag') ? M.TAG_NODE.code : (hit ? M.MADE_ELSEWHERE_REMOVE.code : null);
  return { remove, move };
}

/** remove-from-concept's step 3, the concept, as M.theConcept judges it without add. */
function conceptRemoveRefusal({ oKey, uuid, nodeIsHeader }) {
  if (X.addRefusalOf({ oKey, uuid, hasSuperset: true }) === X.RESERVED_KEY.code) return X.RESERVED_KEY.code;
  if ((nodeIsHeader || K.holdsNoWords(uuid)) && X.madeElsewhere(uuid)) return M.MADE_ELSEWHERE_FROM_CONCEPT.code;
  return null;
}

/**
 * Whose claim the links are: firmware's while safety is on, then another author's letter's → { code, author } or null.
 * M.firmwareMembership reads nothing (its answer comes from the installed-firmware list), so this takes no reader.
 */
async function claimRefusal({ facts, tags, ways, left, locked }) {
  if (locked && await M.firmwareMembership(null, { facts, ways, left })) return { code: M.FIRMWARE_MEMBERSHIP.code, author: null };
  const claim = M.authorClaim({ facts, tags, ways, left });
  return claim ? { code: M.AUTHOR_CLAIM.code, author: text(claim.author) } : null;
}

/** remove-from-concept's set (step 3), its guard (the rule node-has-a-concept) and its claims (step 6). */
async function removeRefusal({ facts, tags, setNode, isSuperset, ways, stays, left, locked }) {
  if (!isSuperset && S.kindOf(setNode) === 'other') return X.NOT_A_SET.code;
  if (!stays.length) return 'last-concept';
  const claim = await claimRefusal({ facts, tags, ways, left, locked });
  return claim ? claim.code : null;
}

/** move-element's from (step 5) and its claims (step 9), over from's own links, for a `to` that keeps the concepts. */
async function moveRefusal({ facts, tags, setNode, propertiesSet, ways, locked }) {
  if (S.kindOf(setNode) === 'other') return X.NOT_A_SET.code;
  if (propertiesSet) return S.PROPERTIES_SET.code;
  const claim = await claimRefusal({ facts, tags, ways, left: [], locked });
  return claim ? claim.code : null;
}

// ── the bulk reads (Decision 6) ──

/** L2: every concept reaching each node, with the last link through which it does. conceptsOfNodes' statement, with rel. */
const conceptLinksOf = (T) => `MATCH (e:TapestryNode)
     WHERE e.tapestryKey IN $keys AND NOT e:GraphChange
     MATCH (e)<-[r:${T.TERM}]-()<-[:${T.PROP}*0..]-(:Superset)<-[:${T.INIT}]-(h)
     WHERE h:ConceptHeader OR h:ListHeader
     RETURN DISTINCT h.tapestryKey AS concept, e.tapestryKey AS key, elementId(r) AS rel`;

/** L4: every link into each node from each of the page's sets or a node below it, as M.waysIn reads one pair. */
const waysOf = (T) => `MATCH (e:TapestryNode)
     WHERE e.tapestryKey IN $keys AND NOT e:GraphChange
     MATCH (e)<-[r:${T.TERM}]-(x:TapestryNode)<-[:${T.PROP}*0..]-(s:TapestryNode)
     WHERE s.tapestryKey IN $sets AND NOT x:GraphChange
     RETURN DISTINCT e.tapestryKey AS element, s.tapestryKey AS anchor, x.tapestryKey AS from, x.uuid AS uuid, labels(x) AS labels, elementId(r) AS rel`;

/** L5: the page's sets read whole, in S.nodeOf's shape. */
const SETS_READ = `MATCH (n:TapestryNode)
     WHERE n.tapestryKey IN $sets AND NOT n:GraphChange
     RETURN n.tapestryKey AS key, n`;

/** L6: which of the page's sets are a concept's Properties Set, as K.isPropertiesSet reads one. */
const propertiesSetsOf = () => `MATCH (h:TapestryNode)<-[:${K.rel().PROPERTIES}]-(ps:TapestryNode)
     WHERE ps.tapestryKey IN $sets
     RETURN DISTINCT ps.tapestryKey AS key`;

/** The listed concept, or each concept reaching the listed set → [{ concept, superset }], F.conceptOf's and S.supersetOf's. */
async function listedConcepts(read, { concept, set }) {
  const keys = concept ? [concept] : (await X.conceptsReaching(read, set)).map((c) => c.concept);
  const out = [];
  for (const k of keys) {
    const c = await F.conceptOf(read, k);
    if (!c) continue;
    out.push({ concept: { ...c, key: c.key || k }, superset: await S.supersetOf(read, k) });
  }
  return out;
}

/**
 * A page's reasons (Decisions 2–6) → { reasons, addRefused }. `held` is setsByElement's map of the page: element →
 * [{ tapestryKey, name }]. `reasons` is Map(element → Map(setKey → { removeRefused, moveRefused })); a set with no
 * tapestryKey gets none, and both its reasons are null. `addRefused` is the concept's, for a concept's listing, and
 * undefined for a set's. The safety switch is read once.
 */
async function lockReasons(read, { concept = null, set = null, held = new Map() } = {}) {
  const locked = FS.firmwareLocked();
  const T = types();
  const listed = await listedConcepts(read, { concept, set });
  const elements = [...held.keys()].filter((k) => typeof k === 'string' && k);
  const setKeys = [...new Set([...held.values()].flat().map((s) => s.tapestryKey).filter((k) => typeof k === 'string' && k))];

  // L2, then L3: the concepts reaching each node, and the headers of those and of the listed ones.
  const linksOf = new Map(elements.map((e) => [e, []]));
  if (elements.length) {
    for (const r of await read(conceptLinksOf(T), { keys: elements })) {
      if (typeof r.concept === 'string' && typeof r.key === 'string' && linksOf.has(r.key)) linksOf.get(r.key).push({ concept: r.concept, rel: typeof r.rel === 'string' ? r.rel : null });
    }
  }
  const conceptKeys = [...new Set([...listed.map((l) => l.concept.key), ...[...linksOf.values()].flat().map((l) => l.concept)])];
  const headerOf = new Map((conceptKeys.length ? await K.headersByKey(read, conceptKeys) : []).map((h) => [h.key, h]));
  const reserved = (c) => { const h = headerOf.get(c); return X.uncounted(h); };
  const keyOfListed = (l) => M.keyOf(headerOf.get(l.concept.key), l.concept);

  const addRefused = concept
    ? (listed.length ? X.addRefusalOf({ oKey: keyOfListed(listed[0]), uuid: listed[0].concept.uuid, hasSuperset: !!listed[0].superset }) : null)
    : undefined;
  const reasons = new Map();
  if (!elements.length) return { reasons, addRefused };

  // L1, L4, L5, L6: the nodes with their tags, the ways into them from each set, the sets, and the Properties Sets.
  const nodes = await M.nodesWithJson(read, elements);
  const waysByPair = new Map();
  const setNodes = new Map();
  const propertiesSets = new Set();
  if (setKeys.length) {
    const seen = new Set();
    for (const r of await read(waysOf(T), { keys: elements, sets: setKeys })) {
      if (typeof r.element !== 'string' || typeof r.anchor !== 'string' || typeof r.from !== 'string' || typeof r.rel !== 'string') continue;
      const pair = `${r.element}\n${r.anchor}`;
      if (seen.has(`${pair}\n${r.rel}`)) continue;
      seen.add(`${pair}\n${r.rel}`);
      if (!waysByPair.has(pair)) waysByPair.set(pair, []);
      waysByPair.get(pair).push({ from: r.from, uuid: text(r.uuid), labels: Array.isArray(r.labels) ? r.labels : [], rel: r.rel });
    }
    for (const r of await read(SETS_READ, { sets: setKeys })) {
      if (typeof r.key !== 'string' || !isObject(r.n)) continue;
      setNodes.set(r.key, { key: r.key, uuid: text(r.n.uuid), name: text(r.n.name), labels: Array.isArray(r.n._labels) ? [...r.n._labels] : [] });
    }
    for (const r of await read(propertiesSetsOf(), { sets: setKeys })) if (typeof r.key === 'string') propertiesSets.add(r.key);
  }

  for (const e of elements) {
    const out = new Map();
    reasons.set(e, out);
    const node = nodes.get(e);
    const sets = (held.get(e) || []).filter((s) => typeof s.tapestryKey === 'string' && s.tapestryKey);
    if (!node) {
      for (const s of sets) out.set(s.tapestryKey, { removeRefused: null, moveRefused: null });
      continue;
    }
    const { facts, tags } = node;
    const links = linksOf.get(e) || [];
    const before = [...new Set(links.map((l) => l.concept))].sort();
    // M.lookedAfterElsewhere's hit, from the headers already read.
    const hit = X.changedElsewhere({ conceptUuids: before.map((c) => headerOf.get(c)).filter(Boolean).map((h) => h.uuid), labels: facts.labels, uuid: facts.uuid });
    const isHeader = M.isHeaderHit(hit);
    const atNode = nodeRefusals(facts, hit);
    const recCode = FS.installedRecordCode(facts.uuid, M.FIRMWARE_MEMBERSHIP.code, { locked });

    for (const s of sets) {
      const setNode = setNodes.get(s.tapestryKey) || null;
      const ways = waysByPair.get(`${e}\n${s.tapestryKey}`) || [];
      // The links a take-out with this set takes out, and the concepts still reaching the node without them.
      const gone = new Set(ways.map((w) => w.rel));
      const after = new Set(links.filter((l) => !gone.has(l.rel)).map((l) => l.concept));
      const stays = [...after].filter((c) => !reserved(c));
      const left = before.filter((c) => !after.has(c) && !reserved(c)).map((c) => ({ concept: c, key: (headerOf.get(c) && headerOf.get(c).oKey) || null, uuid: (headerOf.get(c) && headerOf.get(c).uuid) || null }));

      // removeRefused: the node (tag-node / made-elsewhere from M.theNode), then node-has-a-concept's last-concept
      // when that guard runs ahead of apply(), then the installed-firmware record (before concept/set refusals, matching
      // remove-from-concept.js), then the concept and the set, then the guard and claims.
      let removeRefused = atNode.remove;
      if (!removeRefused) {
        const perConcept = listed.map((l) => conceptRemoveRefusal({ oKey: keyOfListed(l), uuid: l.concept.uuid, nodeIsHeader: isHeader })
          || (s.tapestryKey !== l.superset && S.kindOf(setNode) === 'other' ? X.NOT_A_SET.code : null));
        if (recCode) {
          // The guard judges a take-out from a concept that doesn't refuse the call itself. A set's listing names no
          // concept, so one such concept is enough: a concept's own refusal counts only when each concept gives it.
          const guardRuns = !stays.length && perConcept.some((c) => !c);
          removeRefused = guardRuns ? 'last-concept' : recCode;
        } else {
          const one = perConcept.length && perConcept.every((c) => c && c === perConcept[0]) ? perConcept[0] : null;
          removeRefused = one || await removeRefusal({ facts, tags, setNode, isSuperset: listed.some((l) => l.superset === s.tapestryKey), ways, stays, left, locked });
        }
      }

      // moveRefused: the installed-firmware record first (matching move-element.js), then the node, then from, then
      // from's own links with no concept left. From a set of atom or tapestry value nothing is moved.
      const aside = listed.some((l) => K.holdsNoWords(l.concept.uuid)) ? M.MADE_ELSEWHERE_REMOVE.code : null;
      const moveRefused = recCode || atNode.move || aside || await moveRefusal({ facts, tags, setNode, propertiesSet: propertiesSets.has(s.tapestryKey), ways: ways.filter((w) => w.from === s.tapestryKey), locked });

      out.set(s.tapestryKey, { removeRefused, moveRefused });
    }
  }
  return { reasons, addRefused };
}

module.exports = { nodeRefusals, conceptRemoveRefusal, claimRefusal, removeRefusal, moveRefusal, lockReasons };
