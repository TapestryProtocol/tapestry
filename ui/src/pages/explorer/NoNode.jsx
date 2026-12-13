import { Link } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';
import { CONCEPTS_PATH } from '@tapestry/explorerAddress';
import { Card } from './ds/Card';

/**
 * The not-found page of P14, as R3-NotFound draws it (ADR tapestry-explorer-connections/0004 Decision 3): one card of
 * Nothing to show, holding the page's one heading X49, X50 with the key in mono, X51's first string and the link "Go to
 * Concepts" (X51's third string) to the plain Concepts path. A word page and a concept page draw it for a key that
 * names no node, and the word page for a node's address that holds no key or two (`tapestryKey` is then what the
 * address held). Story 19 adds "Search the whole graph" (X51's second string) between X51's first string and "Go to
 * Concepts"; until then it is not drawn (the story's Q2).
 */
export default function NoNode({ tapestryKey }) {
  const [before, after] = WORDS.X50.split('{tapestryKey}');
  return (
    <Card className="explorer-mounted-card">
      <div className="explorer-nothing explorer-no-node">
        <h1 className="body explorer-nothing-title">{WORDS.X49}</h1>
        <p className="body-small">{before}<span className="mono explorer-no-node-key">{tapestryKey}</span>{after}</p>
        <p className="body-small">{WORDS.X51[0]}</p>
        <Link to={CONCEPTS_PATH} className="body-small explorer-no-node-link">{WORDS.X51[2]}</Link>
      </div>
    </Card>
  );
}
