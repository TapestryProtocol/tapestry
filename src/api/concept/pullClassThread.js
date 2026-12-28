/**
 * Story #14 / ADR 0010 (mechanism amended by ADR 0011) — Community class-thread pull (Phase B).
 *
 *   POST /api/concept/:handle/pull-community-class-thread  (owner-only via requireOwner)
 *
 * Walks the curator's class-thread closure into the local Neo4j as a foreign
 * sub-graph reachable from the local concept only via the #11 anchor.
 *
 * The anchor step (ADR graph-operations-first-slice/0098), before the walk. The anchor is the community Superset at
 * 39999:<curator>:<d-tag>-superset. One read asks the graph for the node there:
 *   1. labelled Superset: it is used, and nothing is fetched (anchor.source 'graph');
 *   2. holding the curator's letter (a 64-hex id, the curator's pubkey, kind 39999) with no label: it is labelled
 *      Superset (anchor.source 'labelled');
 *   3. anything else: GET /api/relay/external with strict=1 asks the community relay (COMMUNITY_RELAY, ADR graph-operations-first-slice/0112
 *      Decision 9) for the curator's kind-39999
 *      letter at the Superset's d tag. A letter is kept only when its kind, pubkey and first d tag are those and
 *      nostr-tools' verifyEvent answers true for a JSON copy of it; of those, the newest, and the lower id at the same
 *      second. Its buildImportCypher and buildPruneCypher(…, { derivedEdges: true }) statements and the Superset label
 *      run through the bolt driver (writeCypher), so neither cypher-shell nor strfry is needed; then a best-effort
 *      POST /api/strfry/publish (anchor.source 'relay', anchor.id, anchor.published). With no relay read it answers 409
 *      anchor-unread; with relays read and no letter kept, 409 anchor-not-found. Neither writes anything.
 * Then the link: (local superset)-[:IS_A_SUPERSET_OF]->(community Superset), MERGEd with no properties, from the one
 * superset the header 39998:<assistant>:<slug> IS_THE_CONCEPT_FOR. None (anchor.link 'none') with no assistant key, a
 * curator who is the assistant, or not exactly one such superset; the walk still runs. The link is firmware's
 * (community-reference ADR 0008); the install makes it too.
 *
 * Mechanism (ADR 0011 §"Phase B walk mechanism"): BFS over kind-39999 events
 *   - `#n` walk (HAS_ELEMENT-inverse, child-claims-parent): events claiming the
 *     current parent uuid via single-char tag `n` become direct elements.
 *   - `#s` walk (IS_A_SUPERSET_OF-inverse): events claiming the parent via `s`
 *     become sub-Sets / sub-Supersets; recurse.
 *   - Back-compat `#z` walk at root iteration only: events z-tagged at the
 *     curator's concept Header. Covers curator's pre-amendment events on
 *     relays without forcing curator-side migration. Wires flat HAS_ELEMENT
 *     from the community Superset (no hierarchy reconstructable from the
 *     descriptor-less event corpus per ADR 0011 §"Context").
 *
 * Edge direction (install.js Pass-1d byte-equivalent):
 *   - HAS_ELEMENT: (parent)-[:HAS_ELEMENT]->(child)         (per install.js:627)
 *   - IS_A_SUPERSET_OF: (parent)-[:IS_A_SUPERSET_OF]->(child) (per install.js:476/569)
 *
 * Trust constraints (ADR 0011 §"Trust constraints", binding):
 *   1. Authorship gate: events whose `pubkey !== curatorPk` are skipped + logged.
 *      Prevents cross-instance election (someone publishing an event with
 *      `['n', '<localTA-Superset-uuid>']` cannot trick Phase B into MERGEing
 *      edges that elect their content into the local class thread).
 *   2. Local-graph isolation: by construction, the walk's queue starts at
 *      the curator's Superset and only recurses on curator-authored Sets
 *      (passing the trust gate). The parent endpoint of every MERGEd edge
 *      is therefore curator-pubkey; no local-TA-pubkey parents ever enter.
 *      The one edge from a local node, the link above, is written by the
 *      anchor step before the walk, with both ends from the firmware's own
 *      reference (ADR graph-operations-first-slice/0098 Decision 7).
 *   3. No editorial relationships: only HAS_ELEMENT and IS_A_SUPERSET_OF
 *      edges are MERGEd (canonical class-thread; no `source` property, no
 *      RECOMMENDED_BY / ENDORSES / DEPENDS_ON or similar).
 *
 * Termination guards (ADR 0011 §"Phase B walk mechanism"):
 *   - Visited-set on uuid (cycles / re-processing).
 *   - Max-depth (env BRAINSTORM_COMMUNITY_PULL_MAX_DEPTH; default 16).
 *   - Max-fetch budget (env BRAINSTORM_COMMUNITY_PULL_MAX_FETCH; default 2000).
 *   - Per-event try/catch — errors logged + counted; never thrown.
 *
 * Response shape (ADR 0011 §"Decision"; anchor from ADR graph-operations-first-slice/0098 Decision 6):
 *   { success, supersetUuid, fetched, materialized, edgesMerged, skipped,
 *     errors[], truncated, depth, anchor: { source, id, published, link, linkFrom } }
 *   Refusals of the anchor step, 409:
 *   { success: false, code: 'anchor-unread' | 'anchor-not-found', error, supersetUuid, relays, unreachable[,
 *     setAside] }
 */

const { runCypher, writeCypher } = require('../../lib/neo4j-driver');
const { buildImportCypher, buildPruneCypher, executeCypher } = require('../neo4j/eventSync');
const routeFirmware = require('../../lib/routeFirmware');
const installedFirmware = require('../../lib/installedFirmware');
const { answerFailure } = require('../../lib/answer-failure');

// The community relay the class thread is walked on: a property of this route, not of a concept (story
// graph-operations-first-slice #112, ADR graph-operations-first-slice/0112 Decision 9). The anchor step reads its
// letter from the same relay.
const COMMUNITY_RELAY = 'wss://dcosl.brainstorm.world';

// Where this route asks the app's own API: the app's own port on this machine, so its requests are a local caller's on a
// private brain too (ADR security-auth-exposure/0012). TAPESTRY_API_BASE names another address.
const API_BASE = process.env.TAPESTRY_API_BASE || `http://127.0.0.1:${process.env.CONTROL_PANEL_PORT || 7778}`;

async function apiGet(endpoint, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const url = qs ? `${API_BASE}${endpoint}?${qs}` : `${API_BASE}${endpoint}`;
  const resp = await fetch(url);
  return resp.json();
}

async function apiPost(endpoint, body) {
  const url = `${API_BASE}${endpoint}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return resp.json();
}

// Lazy-load nostr-tools by name, as publishEvent.js does (ADR graph-operations-first-slice/0068 Decision 1).
let _nt = null;
function nostrTools() {
  if (!_nt) _nt = require('nostr-tools');
  return _nt;
}

const HEX64 = /^[0-9a-f]{64}$/;

/** The two refusals of the anchor step (ADR graph-operations-first-slice/0098 Decision 6): 409, nothing written. */
function anchorUnread(address, hints) {
  return `The community Superset ${address} isn't in this instance's graph, and the community relay could not be read (${hints.join(', ')}). Nothing changed. Pull again when it answers, or record the letter with import nostr from a relay that holds it (addresses: ${address}) and pull again.`;
}
function anchorNotFound(address, hints) {
  return `The community Superset ${address} isn't in this instance's graph, and the community relay (${hints.join(', ')}) holds no letter at that address that its curator signed. Nothing changed. If another relay holds it, record the letter with import nostr from that relay (addresses: ${address}) and pull again.`;
}

/**
 * Whether a letter is the community Superset's (ADR graph-operations-first-slice/0098 Decision 3): kind 39999, signed
 * by the curator, its first d tag the Superset's d tag, and its id and signature verified on a JSON copy, as
 * POST /api/strfry/publish verifies one.
 */
function isAnchorLetter(ev, curatorPk, dTag) {
  if (!ev || typeof ev !== 'object' || ev.kind !== 39999 || ev.pubkey !== curatorPk || !Array.isArray(ev.tags)) return false;
  const d = ev.tags.find(t => Array.isArray(t) && t[0] === 'd');
  if (!d || d[1] !== dTag) return false;
  try { return nostrTools().verifyEvent(JSON.parse(JSON.stringify(ev))) === true; } catch { return false; }
}

/** Of the letters that pass, the newest; between two of the same second, the lower id (NIP-01). */
function newestOf(letters) {
  return letters.reduce((best, ev) => {
    if (!best) return ev;
    if (ev.created_at !== best.created_at) return ev.created_at > best.created_at ? ev : best;
    return ev.id < best.id ? ev : best;
  }, null);
}

/**
 * The anchor step (ADR graph-operations-first-slice/0098 Decisions 2 to 4). → { ok: true, anchor } with anchor's
 * source, id and published, or { ok: false, status, body } for a refusal, when nothing was written.
 */
async function makeAnchor({ address, curatorPk, dTag, hints, relays }) {
  const rows = await runCypher(
    `MATCH (s:NostrEvent|TapestryNode {uuid:$u})
     RETURN labels(s) AS labels, s.id AS id, s.pubkey AS pubkey, s.kind AS kind
     ORDER BY CASE WHEN s:Superset THEN 0 ELSE 1 END LIMIT 1`,
    { u: address }
  );
  const node = rows[0] || null;
  const labelIt = () => writeCypher('MATCH (n:NostrEvent|TapestryNode {uuid: $uuid}) SET n:Superset', { uuid: address });

  // 1. The anchor is there.
  if (node && Array.isArray(node.labels) && node.labels.includes('Superset')) {
    return { ok: true, anchor: { source: 'graph', id: null, published: null } };
  }
  // 2. A node that holds the curator's letter and lacks the label.
  if (node && typeof node.id === 'string' && HEX64.test(node.id) && node.pubkey === curatorPk && Number(node.kind) === 39999) {
    await labelIt();
    return { ok: true, anchor: { source: 'labelled', id: null, published: null } };
  }

  // 3. Anything else: fetch, check, write.
  const refuse = (code, error, extra) => ({
    ok: false,
    status: 409,
    body: { success: false, code, error, supersetUuid: address, relays: hints, ...extra },
  });
  let answer = null;
  try {
    answer = await apiGet('/api/relay/external', {
      filter: JSON.stringify({ kinds: [39999], authors: [curatorPk], '#d': [dTag] }),
      relays,
      strict: '1',
    });
  } catch {
    answer = null;
  }
  if (!answer || typeof answer !== 'object' || answer.success !== true) {
    const unreachable = answer && Array.isArray(answer.unreachable) && answer.unreachable.length ? answer.unreachable : hints;
    return refuse('anchor-unread', anchorUnread(address, hints), { unreachable });
  }
  const unreachable = Array.isArray(answer.unreachable) ? answer.unreachable : [];
  const events = Array.isArray(answer.events) ? answer.events : [];
  const passed = events.filter(ev => isAnchorLetter(ev, curatorPk, dTag));
  const letter = newestOf(passed);
  if (!letter) {
    return refuse('anchor-not-found', anchorNotFound(address, hints), { unreachable, setAside: events.length - passed.length });
  }

  // The install's builders and label statement (install.js's community-reference pass), each statement through the
  // bolt driver, so neither cypher-shell nor strfry is needed.
  for (const statement of buildImportCypher(letter)) await writeCypher(statement);
  for (const statement of buildPruneCypher(letter, { derivedEdges: true })) await writeCypher(statement);
  await labelIt();

  // Best effort: a run from a checkout has no strfry.
  let published = false;
  try {
    const stored = await apiPost('/api/strfry/publish', { event: letter });
    published = !!(stored && stored.success === true);
  } catch {
    published = false;
  }
  return { ok: true, anchor: { source: 'relay', id: letter.id, published } };
}

/**
 * The link from the concept's own superset to the community Superset (ADR graph-operations-first-slice/0098
 * Decision 5): the superset is the one the header at 39998:<assistant>:<slug> IS_THE_CONCEPT_FOR, never an address
 * built from the slug. None with no assistant key, a curator who is the assistant, or not exactly one superset.
 * → { link: 'made' | 'present' | 'none', linkFrom }
 */
async function placeLink({ slug, address, curatorPk }) {
  const none = { link: 'none', linkFrom: null };
  const { getOwnerAssistantPubkey } = require('../../utils/assistantKeys');
  const assistant = getOwnerAssistantPubkey();
  if (!assistant || assistant === curatorPk) return none;
  const supersets = await runCypher(
    `MATCH (h:NostrEvent|TapestryNode {uuid:$h})-[:IS_THE_CONCEPT_FOR]->(s)
     RETURN DISTINCT s.uuid AS uuid`,
    { h: `39998:${assistant}:${slug}` }
  );
  if (supersets.length !== 1 || typeof supersets[0].uuid !== 'string' || !supersets[0].uuid) return none;
  const from = supersets[0].uuid;
  if (from === address) return none;
  const rows = await writeCypher(
    `MATCH (a:NostrEvent|TapestryNode {uuid:$from}), (b:NostrEvent|TapestryNode {uuid:$to})
     WITH a, b, EXISTS { (a)-[:IS_A_SUPERSET_OF]->(b) } AS had
     MERGE (a)-[:IS_A_SUPERSET_OF]->(b)
     RETURN had`,
    { from, to: address }
  );
  if (!rows.length) return none;
  return { link: rows[0].had ? 'present' : 'made', linkFrom: from };
}

function uuidOf(ev) {
  if (!ev || !Array.isArray(ev.tags)) return null;
  const dTag = (ev.tags.find(t => t[0] === 'd') || [])[1];
  if (!dTag || typeof ev.pubkey !== 'string' || typeof ev.kind !== 'number') return null;
  return `${ev.kind}:${ev.pubkey}:${dTag}`;
}

async function handlePullCommunityClassThread(req, res) {
  try {
    const handle = decodeURIComponent(req.params.handle || '');
    if (!handle) {
      return res.status(400).json({ success: false, error: 'handle is required' });
    }

    // Accept handle as either slug (`nostr-relay`) OR a-tag form
    // (`39998:<localTA>:nostr-relay`). Story #9's export-set endpoint accepts
    // a-tag form; this endpoint accepts both so the UI can call either with
    // the same URL shape it already uses (decodedUuid).
    let slug = handle;
    if (handle.startsWith('39998:')) {
      const parts = handle.split(':');
      if (parts.length >= 3) slug = parts.slice(2).join(':');
    }

    // ── Lookup communityReference from the installed firmware ───────
    // The concept is the one the installed firmware names whose slug, or whose header's whole address, is the handle:
    // another author's address is not cut down to a slug (ADR graph-operations-first-slice/0112 Decision 9). Its
    // community references are the addresses its header's pointer b tags name, read from the graph. With several, the
    // first, in address order, whose community superset is in the graph.
    await routeFirmware.load();
    const entry = installedFirmware.concepts().find(c => c.address && (c.slug === handle || c.address === handle));
    const refs = entry
      ? ((await routeFirmware.communityReferences([entry.address])).get(entry.address) || []).filter(r => r.startsWith('39998:'))
      : [];
    if (!refs.length) {
      return res.status(400).json({
        success: false,
        error: `no communityReference for handle "${handle}" — Phase B pull is only available for concepts of the installed firmware whose header points at a community concept`,
      });
    }
    const supersetOf = (ref) => { const p = ref.split(':'); return `39999:${p[1]}:${p.slice(2).join(':')}-superset`; };
    let headerATag = refs[0];
    if (refs.length > 1) {
      const wired = await runCypher(
        `MATCH (s:Superset) WHERE s.uuid IN $u RETURN s.uuid AS uuid`,
        { u: refs.map(supersetOf) }
      );
      const present = new Set(wired.map(r => r.uuid));
      headerATag = refs.find(r => present.has(supersetOf(r))) || refs[0];
    }

    const parts = headerATag.split(':');
    const curatorPk = parts[1];
    const conceptDTag = parts.slice(2).join(':');
    const curatorHeaderUuid = `39998:${curatorPk}:${conceptDTag}`;
    const communitySupersetUuid = `39999:${curatorPk}:${conceptDTag}-superset`;
    const curatorSetConceptUuid = `39998:${curatorPk}:set`;
    const relays = COMMUNITY_RELAY;

    // ── The anchor step (ADR graph-operations-first-slice/0098) ───────
    // The community Superset is used when the graph holds it, labelled when the graph holds its letter, and else
    // fetched from the community relay, checked and written. Then the link from the concept's own superset.
    const anchorStep = await makeAnchor({
      address: communitySupersetUuid,
      curatorPk,
      dTag: `${conceptDTag}-superset`,
      hints: [COMMUNITY_RELAY],
      relays,
    });
    if (!anchorStep.ok) return res.status(anchorStep.status).json(anchorStep.body);
    const anchor = { ...anchorStep.anchor, ...(await placeLink({ slug, address: communitySupersetUuid, curatorPk })) };

    // ── Termination guards ──────────────────────────────────────────
    const maxDepth = parseInt(process.env.BRAINSTORM_COMMUNITY_PULL_MAX_DEPTH, 10) || 16;
    const maxFetch = parseInt(process.env.BRAINSTORM_COMMUNITY_PULL_MAX_FETCH, 10) || 2000;

    // ── BFS walk state ──────────────────────────────────────────────
    const visited = new Set([communitySupersetUuid]);
    let queue = [communitySupersetUuid];
    let depth = 0;
    const stats = {
      fetched: 0,
      materialized: 0,
      edgesMerged: 0,
      skipped: 0,
      errors: [],
    };

    while (queue.length > 0 && depth < maxDepth && stats.fetched < maxFetch) {
      const nextQueue = [];

      for (const parentUuid of queue) {
        if (stats.fetched >= maxFetch) break;

        // (a) #n walk: direct elements claiming this parent via n-tag
        let nMembers = [];
        try {
          const r = await apiGet('/api/relay/external', {
            filter: JSON.stringify({ kinds: [39999], '#n': [parentUuid] }),
            relays,
          });
          nMembers = (r && Array.isArray(r.events)) ? r.events : [];
        } catch (err) {
          stats.errors.push({ step: 'fetch-n', parent: parentUuid, message: err.message });
        }

        // (b) #s walk: direct sub-Sets/Supersets claiming this parent via s-tag
        let sMembers = [];
        try {
          const r = await apiGet('/api/relay/external', {
            filter: JSON.stringify({ kinds: [39999], '#s': [parentUuid] }),
            relays,
          });
          sMembers = (r && Array.isArray(r.events)) ? r.events : [];
        } catch (err) {
          stats.errors.push({ step: 'fetch-s', parent: parentUuid, message: err.message });
        }

        // (c) Back-compat #z walk (root iteration only): events z-tagged at
        // the curator's concept Header. Covers pre-amendment curator events
        // without forcing curator-side migration. Wires flat HAS_ELEMENT.
        let zMembers = [];
        if (depth === 0) {
          try {
            const r = await apiGet('/api/relay/external', {
              filter: JSON.stringify({
                kinds: [39999],
                authors: [curatorPk],
                '#z': [curatorHeaderUuid],
              }),
              relays,
            });
            zMembers = (r && Array.isArray(r.events)) ? r.events : [];
          } catch (err) {
            stats.errors.push({ step: 'fetch-z-backcompat', parent: parentUuid, message: err.message });
          }
        }

        // Process in order: s (hierarchy claims) → n (element claims) → z (back-compat flat).
        // visited-set locks in the first-claim per event; ordering ensures hierarchy
        // wins where the curator has migrated to emit s tags.
        const batches = [
          { origin: 's', events: sMembers },
          { origin: 'n', events: nMembers },
          { origin: 'z', events: zMembers },
        ];

        for (const { origin, events } of batches) {
          for (const ev of events) {
            if (stats.fetched >= maxFetch) break;
            const memberUuid = uuidOf(ev);
            if (!memberUuid) continue;
            if (visited.has(memberUuid)) continue;
            visited.add(memberUuid);
            stats.fetched++;

            // ── Trust gate (ADR 0011 §"Trust constraints" §1, binding) ──
            // Refuse to materialize events whose pubkey !== curatorPk.
            // Prevents cross-instance election.
            if (ev.pubkey !== curatorPk) {
              stats.skipped++;
              stats.errors.push({
                step: 'trust-gate',
                uuid: memberUuid,
                reason: 'non-curator author',
              });
              continue;
            }

            // ── Publish + materialize (per-event graceful) ──
            try {
              await apiPost('/api/strfry/publish', { event: ev });
              await executeCypher(buildImportCypher(ev));
              stats.materialized++;
            } catch (err) {
              stats.errors.push({ step: 'materialize', uuid: memberUuid, message: err.message });
              continue;
            }

            // ── Classify (z-tag = curator's :set concept Header → Set) ──
            // ADR 0011 classification rule: `isSet ⇔ event has z-tag = 39998:<curatorPk>:set`.
            const isSet = (ev.tags || []).some(
              t => t[0] === 'z' && t[1] === curatorSetConceptUuid
            );

            // ── Canonical edge MERGE (parent → child per pass-1d) ──
            // Direction:
            //   n / z origin → (parent)-[:HAS_ELEMENT]->(child)
            //   s origin     → (parent)-[:IS_A_SUPERSET_OF]->(child)
            // For z origin, parent is the community Superset (flat root membership).
            try {
              if (origin === 'n' || origin === 'z') {
                const parentForEdge = origin === 'z' ? communitySupersetUuid : parentUuid;
                await writeCypher(
                  `MATCH (p {uuid:$p}),(c {uuid:$c})
                   WHERE p:Superset OR p:Set
                   MERGE (p)-[:HAS_ELEMENT]->(c)`,
                  { p: parentForEdge, c: memberUuid }
                );
              } else if (origin === 's') {
                await writeCypher(
                  `MATCH (p {uuid:$p}),(c {uuid:$c})
                   WHERE p:Superset OR p:Set
                   MERGE (p)-[:IS_A_SUPERSET_OF]->(c)`,
                  { p: parentUuid, c: memberUuid }
                );
              }
              stats.edgesMerged++;
            } catch (err) {
              stats.errors.push({ step: 'edge', uuid: memberUuid, message: err.message });
            }

            // ── If Set: SET :Set label + enqueue for recursion ──
            // Sets may have further #n/#s children at the next depth.
            if (isSet) {
              try {
                await writeCypher(
                  `MATCH (n:NostrEvent|TapestryNode {uuid:$u}) SET n:Set`,
                  { u: memberUuid }
                );
              } catch (err) {
                stats.errors.push({ step: 'set-label', uuid: memberUuid, message: err.message });
              }
              nextQueue.push(memberUuid);
            }
          }
          if (stats.fetched >= maxFetch) break;
        }
      }

      queue = nextQueue;
      depth++;
    }

    const truncated = stats.fetched >= maxFetch;
    return res.json({
      success: true,
      supersetUuid: communitySupersetUuid,
      fetched: stats.fetched,
      materialized: stats.materialized,
      edgesMerged: stats.edgesMerged,
      skipped: stats.skipped,
      errors: stats.errors,
      truncated,
      depth,
      anchor,
    });
  } catch (err) {
    return answerFailure(res, err, { label: 'pull community class thread', body: { success: false, error: 'Could not pull the community class thread.' } });
  }
}

module.exports = { handlePullCommunityClassThread };
