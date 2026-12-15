import { heldConcept } from '@tapestry/explorerChange';
import { readPage } from './readAll';

/**
 * What a relationship's failure panel shows for a refused change (story tapestry-explorer-change #8; ADR
 * tapestry-explorer-change/0008 Decisions 6 to 9), from explorerChange.relationshipOutcome's reading. A held change
 * names its concept: one the page knows (`known`, { tapestryKey, name }), else the name one lookup-nodes read gives;
 * when neither names it, the panel reads CH54 with the refusal's code. Resolves to { answer, concept }.
 */

const LOOKUP = '/api/tapestry/graph/lookup-nodes';

export default async function failureOf(outcome, known) {
  if (!outcome || outcome.kind !== 'held') return { answer: outcome, concept: null };
  const named = heldConcept(outcome, known);
  if (named) return { answer: outcome, concept: named };
  const keys = Array.isArray(outcome.concepts) ? outcome.concepts : [];
  if (keys.length) {
    const query = new URLSearchParams();
    for (const k of keys) query.append('nodes', k);
    query.set('pov', 'everyone');
    const data = await readPage(LOOKUP, query, null);
    const found = data && Array.isArray(data.nodes) ? data.nodes.filter((n) => n && n.exists !== false) : [];
    const name = heldConcept(outcome, found);
    if (name) return { answer: outcome, concept: name };
  }
  return { answer: { kind: 'refused', code: 'protected-concept' }, concept: null };
}
