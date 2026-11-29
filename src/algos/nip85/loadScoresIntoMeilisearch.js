#!/usr/bin/env node

/**
 * Load WoT Scores into Meilisearch
 *
 * Reads kind 30382 events from local strfry (authored by an observer's
 * Tapestry Assistant), parses all metric tags, and POSTs them to the
 * Meilisearch load-scores endpoint.
 *
 * Defaults to the Owner perspective (BRAINSTORM_OWNER_PUBKEY), loading each of the
 * owner's delegates in turn (ownerDelegates; owner-assistant #3, ADR owner-assistant/0006
 * decision 5): their own Tapestry Assistant once they have asked, then the SBA
 * (getOwnerAssistantPubkey()) until it has handed over. Pass `--povPubkey <hex>
 * --delegatedPubkey <hex>` to load scores for a different observer (e.g. House PoV —
 * story #4 / ADR 0003); that loads the one given, as before.
 */

const { execSync } = require('child_process');
const { getConfigFromFile } = require('../../utils/config');
const { getOwnerAssistantPubkey } = require('../../utils/assistantKeys');

const SKIP_TAGS = new Set(['d']); // d-tag is the subject pubkey, not a metric

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--povPubkey' && argv[i + 1]) {
      out.povPubkey = argv[i + 1];
      i++;
    } else if (argv[i] === '--delegatedPubkey' && argv[i + 1]) {
      out.delegatedPubkey = argv[i + 1];
      i++;
    }
  }
  return out;
}

/**
 * The owner's delegates, in load order, for the no-argument case: their own Tapestry Assistant once the owner has
 * asked, then the SBA unless it has handed over. A state that didn't finish keeps the SBA. Nothing is dropped: an SBA
 * that has handed over just isn't loaded again, and its columns stay where they are (story AC-5).
 * @param {{ readOwnerScoresState?: Function, getOwnerAssistantPubkey?: Function }} [deps]
 * @returns {Promise<string[]>}
 */
async function ownerDelegates(deps = {}) {
  const d = {
    readOwnerScoresState: () => require('../../api/owner-scores').readOwnerScoresState(),
    getOwnerAssistantPubkey,
    ...deps,
  };
  const sba = d.getOwnerAssistantPubkey();
  let state = null;
  try { state = await d.readOwnerScoresState(); } catch { state = null; }
  const out = [];
  if (state && state.asked && state.ownPubkey && state.ownPubkey !== sba) out.push(state.ownPubkey);
  if (!(state && state.finished && state.asked && state.handedOver)) out.push(sba);
  return out.filter(Boolean);
}

async function main(overrides = {}) {
  if (overrides.delegatedPubkey) {
    try { await loadOne(overrides); } catch { process.exit(1); }
    return;
  }
  const delegates = await ownerDelegates();
  if (delegates.length === 0) {
    console.error('No owner delegate to load: getOwnerAssistantPubkey() returned nothing');
    process.exit(1);
  }
  let failed = false;
  for (const delegatedPubkey of delegates) {
    try { await loadOne({ ...overrides, delegatedPubkey }); } catch { failed = true; }
  }
  if (failed) process.exit(1);
}

/** Load one delegate's 30382s. Throws, having logged why, where it once exited 1; returns where it once exited 0. */
async function loadOne(overrides = {}) {
  // 1. Determine pubkeys (overrides win; otherwise fall back to Owner)
  const povPubkey = overrides.povPubkey || getConfigFromFile('BRAINSTORM_OWNER_PUBKEY');
  const delegatedPubkey = overrides.delegatedPubkey || getOwnerAssistantPubkey();

  if (!povPubkey) {
    console.error('povPubkey not provided and BRAINSTORM_OWNER_PUBKEY not configured');
    throw new Error('no povPubkey');
  }
  if (!delegatedPubkey) {
    console.error('delegatedPubkey not provided and getOwnerAssistantPubkey() returned nothing');
    throw new Error('no delegatedPubkey');
  }

  const povSuffix = delegatedPubkey.slice(0, 8);
  console.log(`PoV pubkey: ${povPubkey.slice(0, 8)}...`);
  console.log(`Delegated pubkey (TA): ${delegatedPubkey.slice(0, 8)}...`);
  console.log(`POV suffix: ${povSuffix}`);

  // 2. Scan local strfry for kind 30382 events by this delegated pubkey
  const filter = JSON.stringify({ kinds: [30382], authors: [delegatedPubkey] });
  console.log(`Scanning strfry for kind 30382 events...`);

  let rawOutput;
  try {
    rawOutput = execSync(`strfry scan '${filter.replace(/'/g, "'\\''")}'`, {
      encoding: 'utf8',
      maxBuffer: 500 * 1024 * 1024, // 500MB — could be 100K+ events
      timeout: 300000, // 5 min
    }).trim();
  } catch (err) {
    console.error('strfry scan failed:', err.message);
    throw new Error('the strfry scan failed');
  }

  if (!rawOutput) {
    console.log('No kind 30382 events found in local strfry. Nothing to load.');
    return { loaded: 0 };
  }

  const lines = rawOutput.split('\n').filter(Boolean);
  console.log(`Found ${lines.length} kind 30382 events`);

  // 3. Parse events into scores array
  const scores = [];
  const metricSet = new Set();

  for (const line of lines) {
    try {
      const event = JSON.parse(line);
      const dTag = event.tags?.find(t => t[0] === 'd')?.[1];
      if (!dTag) continue;

      const scoreObj = { pubkey: dTag };

      for (const tag of event.tags) {
        const [tagName, tagValue] = tag;
        if (!SKIP_TAGS.has(tagName) && tagValue !== undefined) {
          const fieldName = `wot_${tagName}_${povSuffix}`;
          scoreObj[fieldName] = parseFloat(tagValue) || 0;
          metricSet.add(tagName);
        }
      }

      scores.push(scoreObj);
    } catch {
      // skip malformed lines
    }
  }

  const metrics = [...metricSet];
  console.log(`Parsed ${scores.length} scores with ${metrics.length} metrics: ${metrics.join(', ')}`);

  if (scores.length === 0) {
    console.log('No valid scores parsed. Nothing to load.');
    return { loaded: 0 };
  }

  // 4. POST to Meilisearch load-scores endpoint
  console.log(`Sending ${scores.length} scores to Meilisearch...`);

  const startTime = Date.now();
  let data;
  try {
    const resp = await fetch('http://127.0.0.1:7778/api/search/profiles/meili/load-scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        povPubkey,
        delegatedPubkey,
        metrics,
        scores,
      }),
    });

    data = await resp.json();
  } catch (err) {
    console.error('Error calling load-scores endpoint:', err.message);
    throw new Error(`the load-scores endpoint did not answer for ${povSuffix}`);
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  if (!data.success) {
    console.error(`Meilisearch load failed after ${elapsed}s:`, data.error || data);
    throw new Error(`the Meilisearch load failed for ${povSuffix}`);
  }
  console.log(`Meilisearch load complete in ${elapsed}s: ${JSON.stringify(data)}`);
  return { loaded: scores.length };
}

module.exports = { parseArgs, main, ownerDelegates, loadOne };

if (require.main === module) {
  const overrides = parseArgs(process.argv.slice(2));
  main(overrides).catch(err => {
    console.error('Unhandled error:', err);
    process.exit(1);
  });
}
