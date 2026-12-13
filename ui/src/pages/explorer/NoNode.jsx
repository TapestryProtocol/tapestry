import { Link } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';
import { CONCEPTS_PATH } from '@tapestry/explorerAddress';
import { Card } from './ds/Card';
import { useSearchFocus } from './SearchFocusContext';

/**
 * The not-found page of P14, as R3-NotFound draws it (ADR tapestry-explorer-connections/0005 Decision 3): one card of
 * Nothing to show, holding the page's one heading X49, X50 with the key in mono, X51's first string,
 * "Search the whole graph" (X51[1], focusing the context-row search box per D56), and the link "Go to Concepts"
 * (X51's third string) to the plain Concepts path.
 */
export default function NoNode({ tapestryKey, heading = true }) {
  const { focusSearch } = useSearchFocus();
  const [before, after] = WORDS.X50.split('{tapestryKey}');
  const Heading = heading ? 'h1' : 'h2';
  return (
    <Card className="explorer-mounted-card">
      <div className="explorer-nothing explorer-no-node">
        <Heading className="body explorer-nothing-title">{WORDS.X49}</Heading>
        <p className="body-small">{before}<span className="mono explorer-no-node-key">{tapestryKey}</span>{after}</p>
        <p className="body-small">{WORDS.X51[0]}</p>
        <button type="button" className="body-small explorer-text-control explorer-no-node-link" onClick={focusSearch}>
          {WORDS.X51[1]}
        </button>
        <Link to={CONCEPTS_PATH} className="body-small explorer-no-node-link">{WORDS.X51[2]}</Link>
      </div>
    </Card>
  );
}
