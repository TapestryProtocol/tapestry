/**
 * What a firmware install's answer says didn't go through, in words for the Firmware page. The answer lists each step
 * that failed and each whose commit can't be confirmed, by the step's name in src/firmware/install.js.
 */

export const STEP_WORDS = {
  'remove-self-loop-references': 'Removing a concept\'s link to itself',
  'remove-self-loop-superset': 'Removing a superset\'s link to itself',
  '1c½-existing-set': 'Updating a set that was already there',
  '1c¾-manifest-relationships': 'Writing the links firmware lists by name',
  '1d-core-has-element': 'Adding nodes to the concepts they belong to',
  '1d½-concept-header-has-element': 'Adding concepts to the list of concepts',
  '1d¾-enumerates': 'Linking a concept to the schema whose values it lists',
  '1e-prune-has-element': 'Removing a direct link that a set already covers',
  '1e-prune-superset-of': 'Removing a direct link to a set that another set already covers',
  'community-superset-label': 'Labelling a superset\'s community version',
  'community-references-edge': 'Linking a concept to its community version',
  'community-superset-edge': 'Linking a superset to its community version',
};

const PASS1_WORDS = 'Creating or linking a concept\'s nodes';
const PASS2_WORDS = 'Updating a concept\'s JSON Schema';
const NAMES_SHOWN = 3;
/** What a step was for, without the kind and key of the addresses in it: dog:39999:<key>:rover is dog:rover. */
const nameOf = (slug) => String(slug).replace(/\d+:[0-9a-f]{64}:/g, '');

/** One line per step: its words, then the first few things it was for and how many more. */
function linesOf(entries) {
  const byWords = new Map();
  for (const { words, slug } of entries) {
    if (!byWords.has(words)) byWords.set(words, []);
    if (slug) byWords.get(words).push(nameOf(slug));
  }
  return [...byWords].map(([words, slugs]) => {
    const more = slugs.length - NAMES_SHOWN;
    const names = `${slugs.slice(0, NAMES_SHOWN).join(', ')}${more > 0 ? ` and ${more} more` : ''}`;
    return names ? `${words}: ${names}` : words;
  });
}

/** { failed, unconfirmed }, each a list of lines, or null when every step of the install went through. */
export function installProblems(install) {
  const { pass1, pass2, communityReferences } = install || {};
  const worded = (list, otherwise) => (list || []).map(({ step, slug }) => ({ words: STEP_WORDS[step] || step || otherwise, slug }));
  const refusedConcepts = Object.entries(pass1?.results || {}).filter(([, r]) => r?.error).map(([slug]) => ({ slug }));
  const failed = linesOf([
    ...worded(refusedConcepts, PASS1_WORDS),
    ...worded(pass1?.errors, PASS1_WORDS),
    ...worded(pass2?.errors, PASS2_WORDS),
    ...worded(communityReferences?.errors),
  ]);
  const unconfirmed = linesOf([...worded(pass1?.unconfirmed, PASS1_WORDS), ...worded(communityReferences?.unconfirmed)]);
  return failed.length || unconfirmed.length ? { failed, unconfirmed } : null;
}
