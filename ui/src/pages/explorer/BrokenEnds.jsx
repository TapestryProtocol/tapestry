import { Link } from 'react-router-dom';
import { nodePath } from '@tapestry/explorerAddress';
import { FINDINGS } from '@tapestry/explorerWords';

/**
 * Broken ends, grouped by the rule each breaks: the rule's number, its sentence, then each node by name, linked to its
 * page (ADR fibercode-v2/0001). A refused change (ChangeFailure) and the Findings page both draw it. A node a refused
 * write would have made isn't in the graph, so it has no link, and neither has a link type no node declares.
 */

function End({ end }) {
  const name = end.name || end.tapestryKey || FINDINGS.noName;
  if (end.tapestryKey && end.inGraph) return <Link className="explorer-link" to={nodePath(end.tapestryKey)}>{name}</Link>;
  if (!end.tapestryKey) return <>{FINDINGS.linkType} <code className="mono">{name}</code></>;
  return <><strong>{name}</strong> {FINDINGS.notSaved}</>;
}

export default function BrokenEnds({ ends }) {
  const rules = [...new Set(ends.map((e) => e.rule))].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  return (
    <ul className="explorer-broken-ends">
      {rules.map((rule) => {
        const of = ends.filter((e) => e.rule === rule);
        return (
          <li key={rule} className="body-small">
            <span className="mono explorer-broken-rule">{rule.toUpperCase()}</span>{' '}
            {of[0].says || FINDINGS.noSentence}
            <ul>
              {of.map((e) => <li key={`${e.tapestryKey}:${e.name}`}>{FINDINGS.brokenBy} <End end={e} /></li>)}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
