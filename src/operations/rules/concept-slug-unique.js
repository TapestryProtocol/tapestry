'use strict';
/**
 * The rule concept-slug-unique: no two of this instance's own concepts share a slug or a key (BIBLE §10, rule 10, as
 * its full text gives it: within one author's graph, since the key is what elements' JSON is filed under). Story
 * graph-operations-first-slice #16, ADR graph-operations-first-slice/0016 Decision 5 and Amendment 1.2; its entry is
 * §4 of docs/GRAPH_RULES.md.
 *
 * An item is one of three:
 *   { slug, key, repeat: true }  a create's: an own concept with the slug is the repeat, so nothing is violated;
 *                                otherwise an own concept with the key is key-in-use
 *   { concept, slug }            an update's: another own concept with the slug is slug-in-use
 *   { concept }                  a check's: the concept's own slug and key, against every other own concept
 * An item whose concept isn't one of this instance's own concept headers has no violations: the operation that wrote
 * it refuses it itself. Another author's slug or key never counts (D4).
 *
 * The check (story graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 7). Its scan lists
 * the instance's own concepts, { concept } for each, and it is whole: a concept is judged against every other. Over a
 * concept or a node, that header when it is the instance's own. Judged, a check's item gives slug-in-use and key-in-use,
 * each naming every other holder in `concepts`, by tapestryKey, with no fix and the way on. Past 20,000 own concepts
 * the scan lists one, counted in notJudged as too-many-to-compare (Decision 9).
 */

const NAME = 'concept-slug-unique';
const WHY = "Which concept keeps a slug or a key is the owner's choice, so rules repair plans nothing for it";

/** The items a check over `scope` judges: { concept } for each of the instance's own concepts there. */
async function scan(read, scope) {
  const K = require('../catalog/graph/_concepts');
  const { WHOLE_LIMIT, ceilingOf } = require('./index');
  const ta = K.assistant();
  if (!ta) return [];
  const items = (rows) => rows.map((r) => r.key).filter((k) => typeof k === 'string' && k).map((concept) => ({ concept }));
  if (!scope || scope.kind === 'graph') {
    return ceilingOf(await read(
      `MATCH (h:TapestryNode)
       WHERE (h:ConceptHeader OR h:ListHeader) AND h.pubkey = $ta
       RETURN h.tapestryKey AS key ORDER BY key LIMIT ${WHOLE_LIMIT + 1}`,
      { ta },
    ), items);
  }
  if (typeof scope.key !== 'string' || !scope.key) return [];
  // A concept or a node: that header alone, so one item at most, and no ceiling to reach.
  return items(await read(
    `MATCH (h:TapestryNode {tapestryKey: $key})
     WHERE (h:ConceptHeader OR h:ListHeader) AND h.pubkey = $ta
     RETURN h.tapestryKey AS key`,
    { key: scope.key, ta },
  ));
}

module.exports = {
  name: NAME,
  summary: "No two of this instance's own concepts share a slug or a key (BIBLE §10, rule 10)",
  refuses: true,
  refusals: [
    { code: 'slug-in-use', status: 409, when: "A slug another of this instance's own concepts has; the refusal names it" },
    { code: 'key-in-use', status: 409, when: "A name whose key another of this instance's own concepts has under another slug; the refusal names it" },
  ],

  scan,
  whole: true,
  subjectOf: (item) => ({ kind: 'node', key: item.concept }),

  async violations(items, read) {
    const { isPastCeiling, pastCeiling } = require('./index');
    const all = Array.isArray(items) ? items.filter((i) => i && typeof i === 'object') : [];
    const out = all.filter(isPastCeiling).map((item) => pastCeiling(NAME, item));
    const list = all.filter((i) => !isPastCeiling(i));
    if (!list.length) return out;
    // Required here, not at load: the rules' loader opens nothing (ADR graph-operations-foundation/0004 Decision 4).
    const K = require('../catalog/graph/_concepts');
    const own = await K.ownConcepts(read);
    const named = (c) => `${c.names.singular || c.name || 'a concept'} (${c.uuid})`;
    const slugTaken = (item, slug, holder) => ({ item, code: 'slug-in-use', message: `The slug ${slug} belongs to ${named(holder)}: two of this instance's concepts can't share a slug (BIBLE §10, rule 10). Choose another slug.` });
    const keyTaken = (item, key, holder) => ({ item, code: 'key-in-use', message: `The key ${key}, which elements' JSON is filed under, belongs to ${named(holder)}, whose slug is ${holder.slug}: two of this instance's concepts can't share a key (BIBLE §10, rule 10), and a concept's key never changes. Give the new concept another name.` });
    const ta = K.assistant();
    const ref = (c) => ({ tapestryKey: c.key, name: c.names.singular || c.name || null, address: c.uuid || null, own: !!ta && c.author === ta, firmware: K.isFirmware(c.uuid) });
    const many = (cs) => cs.map(named).join(', ');
    // Built once, so a check judges every own concept against every other in one pass (story
    // graph-operations-first-slice #54, ADR graph-operations-first-slice/0054 Decision 7): each concept by its
    // tapestryKey, and the holders of each slug and of each key, by tapestryKey, whatever order the read gave them in.
    const byTapestryKey = new Map();
    const holders = { slug: new Map(), oKey: new Map() };
    for (const c of own) {
      if (!byTapestryKey.has(c.key)) byTapestryKey.set(c.key, c);
      for (const field of ['slug', 'oKey']) {
        if (typeof c[field] !== 'string') continue;
        if (!holders[field].has(c[field])) holders[field].set(c[field], []);
        holders[field].get(c[field]).push(c);
      }
    }
    const byKey = (a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
    for (const field of ['slug', 'oKey']) for (const list of holders[field].values()) list.sort(byKey);
    const others = (field, self) => (typeof self[field] === 'string' ? holders[field].get(self[field]).filter((c) => c !== self) : []);
    for (const item of list) {
      if (item.repeat === true) {
        if (own.some((c) => c.slug === item.slug)) continue;
        const holder = own.find((c) => c.oKey === item.key);
        if (holder) out.push(keyTaken(item, item.key, holder));
        continue;
      }
      const self = typeof item.concept === 'string' ? byTapestryKey.get(item.concept) || null : null;
      if (!self) continue;
      const check = item.slug === undefined && item.key === undefined;
      if (check) {
        // A check's item (story graph-operations-first-slice #54): every other holder is named. No closing full stop,
        // as rule 11's: rules repair goes on after a finding's message.
        const bySlug = others('slug', self);
        const byOKey = others('oKey', self);
        if (bySlug.length) {
          out.push({
            item, code: 'slug-in-use', concepts: bySlug.map(ref), fix: null,
            message: `${named(self)} has the slug ${self.slug}, as ${many(bySlug)} ${bySlug.length === 1 ? 'does' : 'do'}: two of this instance's concepts can't share a slug (BIBLE §10, rule 10)`,
            choice: { why: WHY, wayOn: 'Give all but one of them another slug with graph update-concept (--slug).' },
          });
        }
        if (byOKey.length) {
          out.push({
            item, code: 'key-in-use', concepts: byOKey.map(ref), fix: null,
            message: `${named(self)} has the key ${self.oKey}, which elements' JSON is filed under, as ${many(byOKey)} ${byOKey.length === 1 ? 'does' : 'do'}: two of this instance's concepts can't share a key (BIBLE §10, rule 10)`,
            choice: { why: WHY, wayOn: "A concept's key never changes, and no operation gives a concept another one yet. To end the clash, delete all but one of them with graph delete-concept once nothing depends on it, and make it again under another name." },
          });
        }
        continue;
      }
      const { slug, key } = item;
      if (typeof slug === 'string') {
        const holder = own.find((c) => c !== self && c.slug === slug);
        if (holder) out.push(slugTaken(item, slug, holder));
      }
      if (typeof key === 'string') {
        const holder = own.find((c) => c !== self && c.oKey === key);
        if (holder) out.push(keyTaken(item, key, holder));
      }
    }
    return out;
  },
};
