import { useOutletContext } from 'react-router-dom';
import { brokenEndsOf } from '@tapestry/explorerChange';
import { FINDINGS, fill } from '@tapestry/explorerWords';
import BrokenEnds from './BrokenEnds';
import DemoPanel from './DemoPanel';
import FailurePanel from './FailurePanel';
import GraphHead from './GraphHead';
import PageColumns from './PageColumns';
import WeftPanel from './WeftPanel';
import { Button } from './ds/Button';
import { FAILED, READING, useReadOne } from './readAll';

/**
 * /explorer/findings: where the whole graph breaks the firmware's rules R1 to R11, from rules check-wire, the judge every
 * graph write meets (ADR fibercode-v2/0001). With none broken it says the graph is tight. The rules about values inside a
 * node aren't judged here.
 */

const CHECK = '/api/tapestry/rules/check-wire';
const read = (d) => (Array.isArray(d.brokenEnds) && Array.isArray(d.rules) ? d : null);
const count = (n, [one, many]) => fill(n === 1 ? one : many, { n: Number(n).toLocaleString('en-US') });
const over = (found) => ({ nodes: count(found.nodes, FINDINGS.nodes), links: count(found.triples, FINDINGS.links) });

function Verdict({ found }) {
  const ends = brokenEndsOf(found.brokenEnds);
  if (found.missing.length) {
    return (
      <div className="explorer-failure">
        <p className="explorer-failure-title body">{FINDINGS.unjudged[0]}</p>
        <p className="body-small">{fill(FINDINGS.unjudged[1], { names: found.missing.join(', ') })}</p>
      </div>
    );
  }
  if (!ends.length) {
    return (
      <div className="explorer-tight">
        <p className="explorer-tight-title body">{FINDINGS.tight[0]}</p>
        <p className="body-small">{fill(FINDINGS.tight[1], { rules: found.rules.length, ...over(found) })}</p>
      </div>
    );
  }
  return (
    <div className="explorer-failure">
      <p className="explorer-failure-title body">{count(ends.length, FINDINGS.broken)}</p>
      <p className="body-small">{fill(FINDINGS.broken[2], over(found))}</p>
      <BrokenEnds ends={ends} />
    </div>
  );
}

export default function FindingsPage() {
  const { onReadStatus } = useOutletContext();
  const { state, value, failure, retry, refresh } = useReadOne(CHECK, {}, read, onReadStatus);
  const broken = new Set(value ? value.brokenEnds.map((e) => e.rule) : []);
  return (
    <div className="explorer-phone-page" data-explorer-phone="">
      <PageColumns head={<GraphHead title={FINDINGS.tab} />}>
        <section className="explorer-findings" aria-label={FINDINGS.tab}>
          <div role="status">{state === READING ? <p className="body-small">{FINDINGS.checking}</p> : null}</div>
          {state === FAILED ? <FailurePanel title={FINDINGS.failed} detail={failure && failure.detail} onTryAgain={retry} /> : null}
          {value ? (
            <>
              <Verdict found={value} />
              <p className="body-small">{FINDINGS.modes[value.mode]}</p>
              <Button variant="secondary" type="button" onClick={retry}>{FINDINGS.again}</Button>
              <WeftPanel />
              <DemoPanel onChanged={refresh} />
              <h2 className="h4">{FINDINGS.rules}</h2>
              <ul className="explorer-rule-list">
                {value.rules.map(({ rule, says }) => (
                  <li key={rule} className="body-small">
                    <span className="mono explorer-broken-rule">{rule.toUpperCase()}</span> {says}{' '}
                    {value.missing.length ? null : <strong className={broken.has(rule) ? 'explorer-rule-broken' : 'explorer-rule-holds'}>{FINDINGS.verdict[broken.has(rule) ? 1 : 0]}</strong>}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>
      </PageColumns>
    </div>
  );
}
