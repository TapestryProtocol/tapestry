import { Link } from 'react-router-dom';
import { WORDS } from '@tapestry/explorerWords';
import { CONCEPTS_PATH } from '@tapestry/explorerAddress';

/**
 * A concept page whose key names no concept with a superset (ADR tapestry-explorer-read/0003 Decision 7): the page's
 * one heading, its lines, and the link "Go to Concepts" (X51's third string). The pages draw it for a concept header
 * with no superset (its name, X100), a node of another kind (its name alone) and a node no concept reaches. A key that
 * names no node shows the not-found card of P14 instead, NoNode.jsx (ADR tapestry-explorer-connections/0004 Decision 3).
 */
export default function NotFound({ title, lines = [] }) {
  return (
    <section className="explorer-refusal">
      <h1 className="h2">{title}</h1>
      {lines.map((line) => <p key={line} className="body-small">{line}</p>)}
      <p className="body-small">
        <Link to={CONCEPTS_PATH} className="explorer-link">{WORDS.X51[2]}</Link>
      </p>
    </section>
  );
}
