import { Link } from 'react-router-dom';
import { useTrailLinks } from './useTrail';

/**
 * A string's words as parts (src/lib/explorerWords.js's parts), each bold part in strong (ADR
 * tapestry-explorer-read/0002 Decision 7). A bold part with a key is a link to that concept's "Overview" (ADR
 * tapestry-explorer-read/0003 Decision 9 and Amendment 1). The choices of a table, the "Sits under" cells and the lines of
 * "Under which concepts" draw their words with it, so the two kinds of link stay in step (review round 2 of
 * tapestry-explorer-read #3, Note 2). Each link goes through the trail (ADR tapestry-explorer-connections/0001 Decision
 * 6): `table` names the table the parts stand in, and a card gives none.
 */
export default function Parts({ of, table }) {
  const { link } = useTrailLinks();
  return of.map((p, i) => {
    if (!p.bold) {
      return p.node
        ? <Link key={i} {...link({ node: p.node }, { table, name: p.text })} className="explorer-link">{p.text}</Link>
        : <span key={i}>{p.text}</span>;
    }
    if (!p.key) return <strong key={i}>{p.text}</strong>;
    return <Link key={i} {...link({ concept: p.key }, { table, name: p.text })} className="explorer-link"><strong>{p.text}</strong></Link>;
  });
}
