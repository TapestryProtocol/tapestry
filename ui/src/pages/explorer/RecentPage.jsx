import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import {
  count, drawable, effectsOf, findActivity, kindsOf, namesOf, readActivities, sayLine, sayProperties, summaryOf, titleParts, typeWords, valueText, whenOf, whoOf,
} from '@tapestry/explorerRecent';
import { CONCEPTS_PATH, conceptPath, nodePath, recentPath } from '@tapestry/explorerAddress';
import { RECENT, fill } from '@tapestry/explorerWords';
import { useAuth } from '../../context/AuthContext';
import { useConfig } from '../../context/ConfigContext';
import useProfiles from '../../hooks/useProfiles';
import FailurePanel from './FailurePanel';
import GraphTabs from './GraphTabs';
import RecentPicture from './RecentPicture';
import { Button } from './ds/Button';
import { Card } from './ds/Card';
import { readActivity, readHistory, readTypes, titlesOf } from './recentData';
import './explorer-recent.css';

/**
 * /explorer/recent: what changed in the graph, one activity at a time, and the list of them. The change entries are grouped
 * here, as they are read (src/lib/explorerRecent.js); nothing is grouped or summed up where they are written, and every word
 * on the page is a recorded fact.
 *
 * ?change={change id} opens the whole activity that holds that change. Without it, or with one this graph lacks, the newest
 * that changed what the graph says is open; if none did, the newest.
 */

const SHOWN = 10;

/** `run()` again whenever `deps` change; a refused read goes to the gate. */
function useRead(run, deps, onReadStatus) {
  const [at, setAt] = useState({ value: null, failure: null });
  const [again, setAgain] = useState(0);
  useEffect(() => {
    let live = true;
    setAt({ value: null, failure: null });
    run().then(
      (value) => { if (live) setAt({ value, failure: null }); },
      (e) => {
        if (!live) return;
        if (e && e.refused) onReadStatus(e.refused);
        else setAt({ value: null, failure: (e && e.failure) || { detail: e && e.message ? e.message : null } });
      },
    );
    return () => { live = false; };
    // `run` is new on each render; what it reads is named in `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, again, onReadStatus]);
  return { ...at, retry: useCallback(() => setAgain((n) => n + 1), []) };
}

/** The list: { list, types, titles }, and more of it on request. */
function useActivities(onReadStatus) {
  const first = useRead(async () => {
    const [types, list] = await Promise.all([readTypes(), readActivities(readHistory, null, SHOWN)]);
    return { types, list, titles: await titlesOf(list.activities, types) };
  }, [], onReadStatus);
  const [next, setNext] = useState(null);
  const [more, setMore] = useState({ busy: false, failure: null });
  const value = next || first.value;
  const loadMore = async () => {
    setMore({ busy: true, failure: null });
    try {
      const list = await readActivities(readHistory, value.list, SHOWN);
      const added = await titlesOf(list.activities.slice(value.list.activities.length), value.types);
      setNext({ ...value, list, titles: new Map([...value.titles, ...added]) });
      setMore({ busy: false, failure: null });
    } catch (e) {
      if (e && e.refused) onReadStatus(e.refused);
      setMore({ busy: false, failure: true });
    }
  };
  return { value, failure: first.failure, retry: first.retry, loadMore, more };
}

const newest = (activities) => activities.find((a) => drawable(titleParts(a, effectsOf(a), null))) || activities[0] || null;

function Facts({ activity, who }) {
  return `${whenOf(activity)} · ${who(activity.by)} · ${count(activity.entries.length, RECENT.changes)}`;
}

function Name({ data, name, hrefOf }) {
  return data.exists(name) ? <Link to={hrefOf(name)} className="explorer-link">{data.nameOf(name)}</Link> : data.nameOf(name);
}

function Row({ row, data, typeNames, hrefOf }) {
  const said = [
    ...(row.links || []),
    ...(row.members || []).map((m) => ({ from: m.concept, to: m.node, member: true, status: m.status })),
  ];
  const gone = row.what === 'deleted' ? RECENT.isDeleted : data.exists(row.key) ? null : RECENT.gone;
  return (
    <li>
      <p className="body-small explorer-recent-row-head">
        <span className="explorer-recent-strong"><Name data={data} name={row.key} hrefOf={hrefOf} /></span>
        {gone || row.elements ? <span className="caption explorer-recent-quiet">{gone || count(row.elements, RECENT.elements)}</span> : null}
      </p>
      {row.description ? <p className="body-small">{valueText(row.description, 240)}</p> : null}
      {(row.edits || []).slice(0, 4).map((e) => (
        <dl key={e.field} className="body-small explorer-recent-edit">
          <dt className="caption">{e.field}</dt>
          {e.was === undefined ? null : <dd><span className="caption">{RECENT.was}</span> {valueText(e.was)}</dd>}
          <dd><span className="caption">{RECENT.now}</span> {valueText(e.now)}</dd>
        </dl>
      ))}
      {sayProperties(row.props || []).map((line) => <p key={line} className="body-small">{line}</p>)}
      {said.slice(0, 4).map((l) => <p key={`${l.from} ${l.type} ${l.to}`} className="body-small">{sayLine(l, data.nameOf, typeNames)}</p>)}
    </li>
  );
}

function Summary({ activity, data, types, hrefOf }) {
  const { heading, sentence } = summaryOf(activity, data.effects, types.concept);
  const { records } = data.effects;
  return (
    <Card padding="var(--space-6)" className="explorer-recent-summary">
      <h2 className="h4">{data.draws ? heading : RECENT.summary}</h2>
      <p className="body-small">{data.draws || !(records.sent.length + records.exported.length + records.repaired.length) ? sentence : records.sent.length ? RECENT.records.sent : RECENT.records.other}</p>
      {data.draws ? ['added', 'removed'].map((status) => {
        const kinds = kindsOf(data.effects.links, status, types.names);
        return kinds ? <p key={status} className="body-small">{kinds}</p> : null;
      }) : null}
      {data.rows.length ? <ul>{data.rows.map((row) => <Row key={row.key} row={row} data={data} typeNames={types.names} hrefOf={hrefOf} />)}</ul> : null}
      {data.moreRows ? <p className="caption explorer-recent-quiet">{fill(RECENT.moreRows, { n: data.moreRows.toLocaleString('en-US') })}</p> : null}
      {data.types.length ? (
        <p className="body-small"><span className="explorer-recent-strong">{RECENT.typesRow}:</span> {namesOf(data.types.map(data.nameOf))}</p>
      ) : null}
      {data.old.count ? (
        <p className="body-small">{fill(RECENT.toOld[data.old.count === 1 ? 0 : 1], { n: data.old.count, names: namesOf(data.old.keys.map(data.nameOf)) })}</p>
      ) : null}
      {activity.open ? <p className="caption explorer-recent-quiet">{RECENT.cut}</p> : null}
    </Card>
  );
}

function Chains({ data, types, hrefOf }) {
  if (!data.chains.length) return null;
  return (
    <section className="explorer-recent-section" aria-label={data.held ? RECENT.chainsHeld : RECENT.chains}>
      <h2 className="h4">{data.held ? RECENT.chainsHeld : RECENT.chains}</h2>
      <ul className="explorer-recent-chains">
        {data.chains.map((chain) => (
          <li key={`${chain[0].from} ${chain[0].type} ${chain[0].to}`} className="body-small">
            <span className="explorer-recent-link-node"><Name data={data} name={chain[0].from} hrefOf={hrefOf} /></span>
            {chain.map((l) => (
              <span key={l.to} className="explorer-recent-link">
                <span className="explorer-recent-quiet">{typeWords(l.type, types.names)}</span>
                <span className="explorer-recent-link-node"><Name data={data} name={l.to} hrefOf={hrefOf} /></span>
              </span>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Activity({ activity, types, title, who, headRef, onReadStatus }) {
  const { value: data, failure, retry } = useRead(() => readActivity(activity, types), [activity, types], onReadStatus);
  const hrefOf = (key) => (data.isConcept(key) ? conceptPath(key) : nodePath(key));
  const shown = data ? data.title : title;
  return (
    <>
      <header className="explorer-recent-head">
        <p className="body-small explorer-recent-quiet"><Facts activity={activity} who={who} /></p>
        <h1 className="h1" ref={headRef} tabIndex={-1}>{shown || RECENT.loading}</h1>
      </header>
      {failure ? <FailurePanel title={RECENT.failedOne} detail={failure.detail} onTryAgain={retry} /> : null}
      {!data && !failure ? <p role="status" className="body-small">{RECENT.loading}</p> : null}
      {data ? (
        <>
          <div className={data.draws ? 'explorer-recent-columns' : undefined}>
            {data.draws ? <Card className="explorer-recent-picture"><RecentPicture data={data} typeNames={types.names} hrefOf={hrefOf} /></Card> : null}
            <Summary activity={activity} data={data} types={types} hrefOf={hrefOf} />
          </div>
          <Chains data={data} types={types} hrefOf={hrefOf} />
        </>
      ) : null}
    </>
  );
}

function Page({ all, onReadStatus }) {
  const { value: { list, types, titles }, loadMore, more } = all;
  const [params] = useSearchParams();
  const asked = params.get('change');
  const { activities } = list;
  const listed = asked ? activities.find((a) => a.entries.some((e) => e.id === asked)) : null;
  // Only a change the list doesn't hold is looked for, and `false` says there is none.
  const wanted = asked && !listed ? asked : null;
  const found = useRead(async () => (wanted ? { id: wanted, activity: await findActivity(readHistory, wanted) } : null), [wanted], onReadStatus);
  const looking = !!wanted && !found.failure && (!found.value || found.value.id !== wanted);
  const unknown = !!wanted && !looking && !found.failure && !found.value.activity;
  const open = listed || (wanted && !looking && !found.failure && found.value.activity) || (unknown || !asked ? newest(activities) : null);

  const { user } = useAuth();
  const { ownerPubkey } = useConfig();
  const pubkeys = useMemo(() => [...activities, open].map((a) => a && a.by && a.by.pubkey).filter(Boolean), [activities, open]);
  const profiles = useProfiles(pubkeys);
  const who = (by) => whoOf(by, {
    me: user ? user.pubkey : null,
    owner: ownerPubkey,
    nameOf: (pubkey) => { const p = profiles[pubkey]; return (p && (p.display_name || p.name)) || null; },
  });

  // Picked in the list, which stands under the view it changes: the reader is taken to its title.
  const head = useRef(null);
  const picked = useRef(false);
  useEffect(() => {
    if (picked.current && head.current) { picked.current = false; head.current.focus(); }
  }, [open]);

  if (!activities.length) {
    return (
      <Card padding="var(--space-8)">
        <h1 className="h2">{RECENT.empty[0]}</h1>
        <p className="body">{RECENT.empty[1]}</p>
        <Link to={CONCEPTS_PATH} className="explorer-link body-small">{RECENT.toConcepts}</Link>
      </Card>
    );
  }
  return (
    <>
      <div role="status">
        {looking ? <p className="body-small">{RECENT.loading}</p> : null}
        {unknown ? <p className="body-small explorer-recent-notice">{fill(RECENT.unknown, { id: asked })}</p> : null}
      </div>
      {found.failure ? <FailurePanel title={RECENT.failedOne} detail={found.failure.detail} onTryAgain={found.retry} /> : null}
      {open ? <Activity key={open.id} activity={open} types={types} title={titles.get(open.id)} who={who} headRef={head} onReadStatus={onReadStatus} /> : null}
      <section className="explorer-recent-section" aria-label={RECENT.activity}>
        <h2 className="h4">{RECENT.activity}</h2>
        <p className="caption explorer-recent-quiet">{RECENT.caption}</p>
        <ul className="explorer-recent-list">
          {activities.map((a) => (
            <li key={a.id}>
              <Link to={recentPath(a.id)} aria-current={open && open.id === a.id ? 'true' : undefined} onClick={() => { picked.current = !open || open.id !== a.id; }}>
                <span className="body-small explorer-recent-strong">{titles.get(a.id)}</span>
                <span className="caption explorer-recent-quiet"><Facts activity={a} who={who} /></span>
              </Link>
            </li>
          ))}
        </ul>
        {more.failure ? <FailurePanel strip title={RECENT.failed} onTryAgain={loadMore} /> : null}
        {list.end || more.failure ? null : <Button variant="secondary" disabled={more.busy} onClick={loadMore}>{more.busy ? RECENT.loadingMore : RECENT.loadMore}</Button>}
      </section>
    </>
  );
}

export default function RecentPage() {
  const { onReadStatus } = useOutletContext();
  const all = useActivities(onReadStatus);
  return (
    <div className="explorer-recent">
      <GraphTabs />
      {all.failure ? <FailurePanel pageTitle title={RECENT.failed} detail={all.failure.detail} onTryAgain={all.retry} /> : null}
      {!all.value && !all.failure ? (
        <>
          <h1 className="explorer-sr-only">{RECENT.tab}</h1>
          <p role="status" className="body-small">{RECENT.loading}</p>
        </>
      ) : null}
      {all.value ? <Page all={all} onReadStatus={onReadStatus} /> : null}
    </div>
  );
}
