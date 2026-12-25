import { useState } from 'react';
import { BREAK, REPAIR, TRIES } from '@tapestry/explorerDemo';
import { DEMO } from '@tapestry/explorerWords';
import ChangeFailure from './ChangeFailure';
import { Button } from './ds/Button';
import { useReadOne } from './readAll';
import useChange from './useChange';

/**
 * "Try a bad write", on the Findings page of a demo stand-up, for the owner alone (GET /api/fiber-demo says when;
 * docs/fibercode-v2/DEMO.md). Each try is a real change through the main path, and shows its refusal as any form does.
 * "Break it" sends raw Cypher, which the check wire doesn't judge; "Repair" takes out what that added. `onChanged` runs
 * after each, so the page checks the graph again.
 */

const noGate = () => {};

function Panel({ onChanged }) {
  const senders = {
    concept: useChange(TRIES.concept.path),
    sorts: useChange(TRIES.sorts.path),
    type: useChange(TRIES.type.path),
  };
  const batch = useChange('/api/tapestry/graph/batch');
  const unlink = useChange('/api/tapestry/graph/remove-relationship');
  const query = useChange('/api/neo4j/query');
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(null); // { id, answer } for a try, or { note }

  const run = async (work) => {
    if (busy) return;
    setBusy(true);
    setShown(null);
    setShown(await work());
    setBusy(false);
    onChanged();
  };

  const attempt = (id) => run(async () => {
    const { inputs, before, after } = TRIES[id];
    if (!before) return { id, answer: await senders[id].send(inputs) };
    const ready = await batch.send(before);
    const key = ready.kind === 'done' && ready.data.labels ? ready.data.labels.type : null;
    if (!key) return { id, answer: ready };
    const answer = await senders[id].send(inputs(key));
    const cleared = [await unlink.send(after), await senders[id].send({ node: key })];
    return cleared.every((c) => c.kind === 'done') ? { id, answer } : { id, answer, note: DEMO.leftover };
  });

  const cypher = (text, done, none) => run(async () => {
    const a = await query.send({ cypher: text });
    if (a.kind !== 'done') return { note: DEMO.failed };
    return { note: a.data.length && a.data[0].removed !== 0 ? done : none };
  });

  const { id, answer, note } = shown || {};
  return (
    <section className="explorer-demo" aria-label={DEMO.title}>
      <h2 className="h4">{DEMO.title}</h2>
      <p className="body-small">{DEMO.intro}</p>
      <ul className="explorer-demo-list">
        {Object.keys(TRIES).map((t) => (
          <li key={t}>
            <Button variant="secondary" type="button" aria-disabled={busy || undefined} onClick={() => attempt(t)}>{DEMO.tries[t][0]}</Button>
            <p className="body-small">{DEMO.tries[t][1]}</p>
            {id === t && answer ? (answer.kind === 'done' ? <p role="alert" className="body-small">{DEMO.saved}</p> : <ChangeFailure answer={answer} onTryAgain={() => attempt(t)} />) : null}
          </li>
        ))}
      </ul>
      <h3 className="h4">{DEMO.behind[0]}</h3>
      <p className="body-small">{DEMO.behind[1]}</p>
      <div className="explorer-failure-actions">
        <Button variant="destructive" type="button" aria-disabled={busy || undefined} onClick={() => cypher(BREAK, DEMO.broke, DEMO.failed)}>{DEMO.break}</Button>
        <Button variant="secondary" type="button" aria-disabled={busy || undefined} onClick={() => cypher(REPAIR, DEMO.repaired, DEMO.nothing)}>{DEMO.repair}</Button>
      </div>
      <p role="status" className="body-small">{busy ? DEMO.sending : note}</p>
    </section>
  );
}

export default function DemoPanel({ onChanged }) {
  const { value } = useReadOne('/api/fiber-demo', {}, (d) => d, noGate);
  return value && value.on === true ? <Panel onChanged={onChanged} /> : null;
}
