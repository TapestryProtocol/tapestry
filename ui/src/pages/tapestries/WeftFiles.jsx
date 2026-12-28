import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { brokenEndsOf } from '@tapestry/explorerChange';

/**
 * The .weft files of an instance that runs firmware v2, on the Tapestries page and the Explorer's Wefts tab
 * (explorer/WeftsPage.jsx; ADR fibercode-v2/0002): the tapestries made here and those loaded from a file, the strata they
 * sit on, and the warp, each with Export .weft (or .warp) for the owner, and Load .weft. A weft is a tapestry, and one made
 * here is written as a weft of its own (ADR fibercode-v2/0004). The strata, which ship with the app, are wefts too. Only
 * the warp is firmware, and only its nodes are locked.
 *
 * The page holds the list through useWefts, so it can put <LoadWeft> among its own buttons. Choosing a file sends it as a
 * preview: what it would add, and what the check wire finds over the whole graph with it. Nothing is written until the
 * owner presses Load. A refusal shows the operation's own sentence, which says which weft, version or line is wrong.
 */

const API = '/api/tapestry/lifecycle';
const NO_ANSWER = "The server didn't answer, or its answer couldn't be read. Look at the list before you try again.";
const SHOWN_ENDS = 50;
const SHOWN_NAMES = 5;
const INDENT = { paddingLeft: '1.5rem' };
const APART = { marginTop: '2rem' };
const num = (n) => Number(n).toLocaleString('en-US');
const count = (n, one) => `${num(n)} ${one}${n === 1 ? '' : 's'}`;
const sitsOn = (beneath) => (beneath.length ? beneath.map((b) => `${b.name} ${b.least}`).join(', ') : 'the warp alone');

/** → { data } or { error, brokenEnds, status }, status null when no answer came. */
async function ask(path, options) {
  try {
    const res = await fetch(`${API}/${path}`, { credentials: 'same-origin', ...options });
    const body = await res.json().catch(() => null);
    if (res.ok && body && body.success === true) return { data: body.data };
    return { error: (body && body.error) || NO_ANSWER, code: body && body.code, brokenEnds: brokenEndsOf(body && body.brokenEnds), status: res.status };
  } catch {
    return { error: NO_ANSWER, brokenEnds: [], status: null };
  }
}

/**
 * The wefts this instance holds, or null: on firmware v1, for a reader who may not see them, and until they are read.
 * Who may see and load them is the server's answer for the session, so they are read again when `pubkey`, the person
 * signed in, changes: signing in on the page shows them without a reload. An answer for the person before is dropped.
 * `answer` is what the last read gave, { data } or { error, status }, or null while the first one runs.
 */
export function useWefts(pubkey) {
  const [answer, setAnswer] = useState(null);
  const latest = useRef(0);
  const refresh = useCallback(() => {
    const mine = ++latest.current;
    return ask('list-wefts').then((got) => { if (mine === latest.current) setAnswer(got); });
  }, []);
  useEffect(() => { setAnswer(null); refresh(); }, [refresh, pubkey]);
  const data = answer && answer.data;
  return { wefts: data && data.on && data.warp ? data : null, answer, refresh };
}

function BrokenEnds({ ends }) {
  const rules = [...new Set(ends.map((e) => e.rule))];
  return (
      <ul style={INDENT}>
        {rules.map((rule) => {
          const of = ends.filter((e) => e.rule === rule);
          return (
            <li key={rule}>
              <strong>{rule.toUpperCase()}</strong> {of[0].says}
              <ul style={INDENT}>{of.slice(0, SHOWN_ENDS).map((e) => <li key={`${e.tapestryKey}:${e.name}`}>Broken by <strong>{e.name || e.tapestryKey}</strong>{e.tapestryKey ? <> (<code>{e.tapestryKey}</code>)</> : null}</li>)}</ul>
              {of.length > SHOWN_ENDS ? <p>And {num(of.length - SHOWN_ENDS)} more.</p> : null}
            </li>
          );
        })}
      </ul>
  );
}

function Preview({ of }) {
  return (
    <>
      <p><strong>{of.weft.name}</strong>, version {of.weft.version}{of.was ? `, after version ${of.was}` : ''}. It sits on {sitsOn(of.weft.beneath)}.</p>
      <p>It would add {count(of.nodes, 'node')} and {count(of.triples, 'link')}. Nothing has changed yet.</p>
      {of.tight
        ? <p className="tsm-status" role="status">✅ Tight: the whole graph with it has no new broken end.</p>
        : <><p className="tsm-status tsm-error" role="alert">⚠️ Not tight: it would add {count(of.brokenEnds.length, 'broken end')}.</p><BrokenEnds ends={brokenEndsOf(of.brokenEnds)} /></>}
      {of.existing ? <p>The graph has {count(of.existing, 'broken end')} already.</p> : null}
      {of.relabelled ? <p>This version changes the labels of {count(of.relabelled, 'node')} you have. They stay as they are.</p> : null}
    </>
  );
}

/** Load .weft: the button, and the dialog that previews the chosen file. For the owner only. */
export function LoadWeft({ wefts, onLoaded }) {
  const input = useRef(null);
  const [state, setState] = useState(null); // null | { file, busy, preview, error, brokenEnds, done }
  if (!wefts || !wefts.mayLoad) return null;

  const send = (file, query) => ask(`load-weft?${new URLSearchParams(query)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
  const choose = async (e) => {
    const [file] = e.target.files || [];
    e.target.value = ''; // so the same file, edited, can be chosen again
    if (!file) return;
    setState({ file, busy: 'Checking it against the whole graph…' });
    const got = await send(file, { dryRun: true });
    setState({ file, ...(got.data ? { preview: got.data } : got) });
  };
  const load = async () => {
    const { file, preview } = state;
    setState({ file, preview, busy: `Loading ${preview.weft.name}…` });
    const got = await send(file, preview.tight ? {} : { acceptBroken: true });
    if (!got.data) { setState({ file, ...got }); return; }
    setState({ file, done: got.data });
    onLoaded();
  };
  const { file, busy, preview, error, code, brokenEnds, done } = state || {};
  const here = code === 'already-loaded';
  const close = () => { if (!busy) setState(null); };
  const title = 'Load .weft';

  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={() => input.current.click()} disabled={!!busy} title="Choose a .weft file and see what it would add before anything is saved">{title}</button>
      <input ref={input} type="file" accept=".weft" aria-label="Choose a .weft file" style={{ display: 'none' }} onChange={choose} />
      {state && (
        <div className="tsm-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
          <div className="tsm-dialog" role="dialog" aria-label={title} onMouseDown={(e) => e.stopPropagation()}>
            <div className="tsm-head">
              <h3 className="tsm-title">{title}: {file.name}</h3>
              <button type="button" className="tsm-close" onClick={close} aria-label="Close" disabled={!!busy}>×</button>
            </div>
            <div className="tsm-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              {preview && <Preview of={preview} />}
              {busy && <p role="status">{busy}</p>}
              {error && here && <p className="tsm-status" role="status">Nothing to load. {error}</p>}
              {error && !here && <><p className="tsm-status tsm-error" role="alert">⚠️ It can&apos;t be loaded. {error}</p>{brokenEnds && brokenEnds.length ? <BrokenEnds ends={brokenEnds} /> : null}</>}
              {done && (
                <p role="status">
                  Loaded <strong>{done.weft.name}</strong> {done.weft.version}: {count(done.nodes, 'node')} and {count(done.triples, 'link')}.
                  {' '}Nothing was signed or sent to any relay. <Link to="/explorer/findings">See the check of the whole graph</Link>
                </p>
              )}
            </div>
            <div className="tsm-actions" style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', padding: '0.75rem 1rem' }}>
              {preview && <button type="button" className={`btn ${preview.tight ? 'btn-primary' : 'btn-secondary'}`} onClick={load} disabled={!!busy}>{preview.tight ? `Load ${preview.weft.name}` : 'Load it anyway'}</button>}
              <button type="button" className="btn btn-secondary" onClick={close} disabled={!!busy}>{preview ? 'Cancel' : 'Close'}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function save(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** What an export answers, in words. */
function told(d) {
  if (d.weft === 'local' || d.outside) {
    const shares = d.sharesBlock.map((s) => `${s.weft} numbers its nodes in the same block as ${s.with}, and one file can't sit on both.`).join(' ');
    const nodes = d.leftNodes.length ? ` Left out with it: ${d.leftNodes.map((n) => n.name).join(', ')}.` : '';
    const links = d.leftOut ? ` ${count(d.leftOut, 'link')} left out.${shares ? ` ${shares}` : ''}${nodes}` : '';
    const some = (list) => `${list.slice(0, SHOWN_NAMES).join(', ')}${list.length > SHOWN_NAMES ? ` and ${list.length - SHOWN_NAMES} more` : ''}`;
    const more = [
      d.outside && !d.nodes ? 'The tapestry holds nothing made here, so the file has no nodes.' : '',
      d.outside && d.outside.length ? `Its nodes link to ${some(d.outside.map((n) => n.name))}, made here too but not in this tapestry, so the file doesn't have those links.` : '',
      d.elsewhere && d.elsewhere.length ? `Not in the file, since another weft has it: ${some(d.elsewhere.map((c) => `${c.name} (${c.weft})`))}.` : '',
      d.missing && d.missing.length ? `It lists what the graph doesn't hold: ${some(d.missing)}.` : '',
    ].filter(Boolean).map((s) => ` ${s}`).join('');
    return `${d.changed ? `Exported ${d.file}, and kept as version ${d.version}.` : `Exported ${d.file}: nothing was made or changed since, so it is the same file.`}${links}${more}`;
  }
  const left = d.leftOut ? ` ${count(d.leftOut, 'link')} to nodes made in the app, or in wefts it doesn't sit on, ${d.leftOut === 1 ? 'was' : 'were'} left out.` : '';
  if (!d.changed) return `Exported ${d.file}: the same file that was loaded, byte for byte.${left}`;
  return `Exported ${d.file}. ${d.weft} was changed here since version ${d.loadedVersion}, so the file is version ${d.version}.${left}`;
}

function Group({ title, note, rows, button }) {
  return (
    <section aria-label={title} style={APART}>
      <h2>{title}</h2>
      <p className="text-muted">{note}</p>
      {rows.length > 0 && (
        <table className="data-table">
          <thead><tr><th>Name</th><th>Version</th><th>Nodes</th><th>Sits on</th>{button && <th>File</th>}</tr></thead>
          <tbody>
            {rows.map((w) => (
              <tr key={w.key || w.name}>
                <td>{w.title && w.title !== w.name ? `${w.title} (${w.name})` : w.name}</td>
                <td>{w.version || 'not exported yet'}</td>
                <td>{w.key ? (w.version ? num(w.nodes) : '') : w.inGraph === w.nodes ? num(w.nodes) : `${num(w.inGraph)} of ${num(w.nodes)}`}</td>
                <td>{w.version ? sitsOn(w.beneath) : ''}</td>
                {button && <td>{button(w.name, 'Export .weft', w.key)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/**
 * Exporting, for a page: { outcome, button }. button(name, label, tapestry) is the control for one file: the warp's for a
 * null name, or a tapestry made here by its key; null for a reader who may not export. outcome is what the last one gave,
 * which WeftFiles shows.
 */
export function useWeftExport(wefts, onExported) {
  const [outcome, setOutcome] = useState(null); // { busy } | { said } | { error, name }
  if (!wefts || !wefts.mayLoad) return { outcome: null, button: null };
  const run = async (name, tapestry) => {
    setOutcome({ busy: true });
    const post = (op, body) => ask(op, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const { data, error } = await (tapestry ? post('export-tapestry', { tapestry })
      : name === 'local' ? post('export-local', {})
        : ask(`export-weft${name ? `?${new URLSearchParams({ weft: name })}` : ''}`));
    if (!data) { setOutcome({ error, name: name || 'The warp' }); return; }
    save(data.file, data.text);
    setOutcome({ said: told(data) });
    if (tapestry || name === 'local') onExported();
  };
  const button = (name, label, tapestry) => (
    <button type="button" className="btn btn-secondary" aria-label={`${label}: ${name || 'the warp'}`} disabled={!!(outcome && outcome.busy)} onClick={(e) => { e.stopPropagation(); run(name, tapestry); }}>{label}</button>
  );
  return { outcome, button };
}

/** What the last export gave, in words. */
export function ExportOutcome({ outcome }) {
  return (
    <div aria-live="polite">
      {outcome && outcome.busy && <p>Writing the file…</p>}
      {outcome && outcome.said && <p>{outcome.said}</p>}
      {outcome && outcome.error && <p className="error" role="alert">{outcome.name} can&apos;t be exported. {outcome.error}</p>}
    </div>
  );
}

/**
 * The groups. `exporting` is the page's useWeftExport. A page that lists the tapestries made here in a table of its own,
 * each with its button, and shows the outcome there, says so with `tapestriesAbove`.
 */
export default function WeftFiles({ wefts, exporting, tapestriesAbove = false }) {
  if (!wefts) return null;
  const { outcome, button } = exporting;
  const own = wefts.wefts.filter((w) => !w.stratum && !w.own);
  const local = wefts.wefts.filter((w) => w.own);
  const made = (wefts.tapestries || []).map((m) => ({ ...m, name: m.weft }));
  return (
    <>
      {!tapestriesAbove && <ExportOutcome outcome={outcome} />}
      {!tapestriesAbove && <Group title="Your tapestries" note={made.length ? 'Each tapestry made here, as a weft of its own: its concepts, with the numbers they have in local.' : 'No tapestry has been made here yet.'} rows={made} button={button} />}
      <Group title="Made here" note={local.length ? 'Everything made in the app, as one weft named local.' : 'Nothing has been made in the app yet. What is made is numbered in one weft, local.'} rows={local} button={button} />
      <Group title="Tapestries from .weft files" note={own.length ? 'Each is one weft. Its nodes can be edited and deleted.' : 'None is loaded yet.'} rows={own} button={button} />
      <Group title="Strata" note="The wefts that ship with the app, for other tapestries to sit on. Their nodes can be edited and deleted too." rows={wefts.wefts.filter((w) => w.stratum)} button={button} />
      <section aria-label="Firmware (warp)" style={APART}>
        <h2>Firmware (warp)</h2>
        <p className="text-muted">The {num(wefts.warp.inGraph)} nodes every weft is woven onto, sha256 <code title={wefts.warp.sha256}>{wefts.warp.sha256.slice(0, 12)}</code>. These are the only locked nodes.</p>
        {button && button(null, 'Export .warp')}
      </section>
    </>
  );
}
