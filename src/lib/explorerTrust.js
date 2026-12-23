/**
 * The trust lens on the Explorer's graph picture (story explorer-trust-lens/1; ADR explorer-trust-lens/0001).
 *
 * The verdict is the server's own, read off two answers of `graph picture`: everyone's, which the picture draws, and the
 * instance owner's, which keeps a concept header when it has no author, is the instance's own, or its author's GrapeRank
 * influence in the owner's web of trust is above the cutoff (src/operations/reads.js C2). Nothing here scores anyone or
 * stores a verdict: the lens re-reads the owner's picture each time it opens (CLAUDE.md, principles 1 to 3).
 *
 * Five bands, judged by each pair's concept header:
 *   own        the instance's own (its assistant's or its owner's), needing no score
 *   trusted    kept from the owner's point of view
 *   untrusted  in everyone's picture, left out of the owner's: below the trust cutoff, or no score of its own once the
 *              instance has scores ("Not trusted")
 *   unknown    the owner's read is missing or says no scores exist yet (`pov.scored` not true): never folded into untrusted
 *   noAuthor   the header records no author
 *
 * TRUST_WORDS holds the lens's proposed wording. Engineering does not write into product-team/, so these strings wait
 * for the design words file (ledger 2026-12-20-trust-lens-words-await-design); move them into explorerWords.js once the
 * product team gives them ids.
 *
 * Pure CJS, zero requires. Imported by the browser through the `@tapestry/explorerTrust` alias in ui/vite.config.js.
 */

'use strict';

const BANDS = Object.freeze(['own', 'trusted', 'untrusted', 'unknown', 'noAuthor']);

const TRUST_WORDS = Object.freeze({
  toggle: 'Shade by trust',
  onlyTrusted: 'Only concepts by trusted authors',
  caption: "Shaded by the instance owner's web of trust: whether it trusts the author of each concept.",
  showing: 'Showing {n} of {total} concepts: those by trusted authors. Lines to the hidden ones are hidden too.',
  reading: 'Reading trust from the owner\'s point of view…',
  failed: "The Explorer could not read trust from the owner's point of view, so nothing is shaded.",
  notScored: "Trust scores haven't been worked out on this instance yet, so other authors show as not scored, and the picture can't be narrowed to trusted authors.",
  legend: 'Trust',
  band: Object.freeze({
    own: "This instance's own",
    trusted: 'Trusted author',
    untrusted: 'Not trusted',
    unknown: 'Not scored yet',
    noAuthor: 'No author',
  }),
});

const keyOf = (pair) => (pair && pair.concept && typeof pair.concept.tapestryKey === 'string' ? pair.concept.tapestryKey : null);

/**
 * Each concept's band, by key, with counts. `picture` is everyone's answer; `ownerPicture` the owner's, or null while it
 * hasn't been read (or couldn't be).
 * → { byKey: { [conceptKey]: band }, counts: { [band]: n }, scored: boolean, cutoff: number|null, total: n }
 */
function trustVerdicts(picture, ownerPicture) {
  const pairs = (picture && Array.isArray(picture.pairs)) ? picture.pairs : [];
  const pov = ownerPicture && ownerPicture.pov ? ownerPicture.pov : null;
  const scored = Boolean(pov && pov.scored === true);
  const kept = new Set(scored && Array.isArray(ownerPicture.pairs) ? ownerPicture.pairs.map(keyOf).filter(Boolean) : []);
  const byKey = {};
  const counts = Object.fromEntries(BANDS.map((b) => [b, 0]));
  for (const pair of pairs) {
    const key = keyOf(pair);
    if (!key) continue;
    const c = pair.concept;
    let band;
    if (c.author === null || c.author === undefined || c.author === '') band = 'noAuthor';
    else if (c.own === true) band = 'own';
    else if (!scored) band = 'unknown';
    else band = kept.has(key) ? 'trusted' : 'untrusted';
    byKey[key] = band;
    counts[band] += 1;
  }
  return { byKey, counts, scored, cutoff: pov && typeof pov.cutoff === 'number' ? pov.cutoff : null, total: Object.keys(byKey).length };
}

/** Whether "only trusted" can be offered: only when scores exist, since otherwise it would hide every other author. */
function canShowOnlyTrusted(verdicts) {
  return Boolean(verdicts && verdicts.scored === true);
}

/**
 * The picture without the concepts that aren't trusted, and without every relationship and join that touches one. Unknown
 * and authorless concepts stay: what can't be judged is not hidden. An unscored verdict returns the picture as it is.
 */
function withoutUntrusted(picture, verdicts) {
  if (!picture || !canShowOnlyTrusted(verdicts)) return picture;
  const hidden = new Set(Object.entries(verdicts.byKey).filter(([, b]) => b === 'untrusted').map(([k]) => k));
  if (hidden.size === 0) return picture;
  const pairs = (picture.pairs || []).filter((p) => !hidden.has(keyOf(p)));
  const relationships = (picture.relationships || []).filter((r) => !hidden.has(r.fromConcept) && !hidden.has(r.toConcept));
  const joins = (picture.joins || []).filter((j) => !(Array.isArray(j.concepts) && j.concepts.some((k) => hidden.has(k))));
  return { ...picture, pairs, relationships, joins };
}

/** The words a card's button carries after its name, so the band is part of its accessible name; '' with no band. */
function cardTrustName(band) {
  return band && TRUST_WORDS.band[band] ? TRUST_WORDS.band[band] : '';
}

/** Put {slot} values into a template. */
function fillTrust(template, values) {
  return Object.entries(values || {}).reduce((t, [slot, v]) => t.split(`{${slot}}`).join(String(v)), String(template));
}

module.exports = {
  BANDS,
  TRUST_WORDS,
  trustVerdicts,
  canShowOnlyTrusted,
  withoutUntrusted,
  cardTrustName,
  fillTrust,
};
