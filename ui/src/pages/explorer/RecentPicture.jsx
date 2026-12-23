import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { count, sayLine } from '@tapestry/explorerRecent';
import { labelsOf, relatedTo } from '@tapestry/explorerRecentPicture';
import { RECENT, fill } from '@tapestry/explorerWords';
import { Button } from './ds/Button';

/**
 * The picture of one activity (src/lib/explorerRecentPicture.js places it). Where the roomy one
 * is too wide for the card and the snug one is not, the snug one is drawn. With no words on its lines it is drawn as small as three quarters of its
 * size to fit a wide window; otherwise it keeps its size, so the words stay readable, and scrolls in its own box. A node is a toggle button: pressed, everything it has no
 * line to is dimmed, and its connections stand in words beneath. The lines and the words on them are hidden from
 * assistive technology, which has whole sentences there.
 */

const LEAST = 0.75;
const NARROW = 600;

/** The first of `pictures` that fits its box, or the first of all, and the scale to draw it at. */
function useFit(pictures, least) {
  const box = useRef(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver !== 'function') return undefined;
    const seen = new ResizeObserver(() => setRoom(el.clientWidth));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const picture = pictures.find((p) => !room || p.width <= room) || pictures[0];
  const { width } = picture;
  const scale = !room || !width || room < NARROW ? 1 : Math.min(1, Math.max(least, room / width));
  return [box, picture, scale];
}

function Legend({ nodes, lines }) {
  const has = {
    newConcept: nodes.some((n) => n.concept && n.look === 'new'),
    changed: nodes.some((n) => (!n.concept && n.look === 'new') || n.look === 'changed'),
    there: nodes.some((n) => n.look === 'there'),
    member: lines.some((l) => l.member && l.status !== 'removed'),
    link: lines.some((l) => !l.member && l.status !== 'removed'),
    gone: lines.some((l) => l.status === 'removed') || nodes.some((n) => n.look === 'deleted'),
  };
  return (
    <ul className="explorer-recent-legend caption">
      {Object.keys(has).filter((k) => has[k]).map((k) => (
        <li key={k}><span className={`explorer-recent-key is-${k}`} aria-hidden="true" />{RECENT.legend[k]}</li>
      ))}
    </ul>
  );
}

export default function RecentPicture({ data, typeNames, hrefOf }) {
  const { nameOf, exists } = data;
  const [picked, setPicked] = useState(null);
  const [box, picture, scale] = useFit([data.picture, data.snug], data.picture.lines.some((l) => l.text) ? 1 : LEAST);
  const { nodes, lines, width, height, hidden } = picture;
  const { labels, unnamed } = useMemo(() => labelsOf(picture, picked), [picture, picked]);
  const id = useId().replace(/[^A-Za-z0-9]/g, '');
  if (!nodes.length) return <p className="body-small explorer-recent-none">{RECENT.noPicture}</p>;

  const lit = picked ? relatedTo(lines, picked) : null;
  const mine = picked ? lines.filter((l) => l.from === picked || l.to === picked) : [];
  const name = picked ? nameOf(picked) : '';
  const lineClass = (l) => [
    'explorer-recent-line', l.member ? 'is-member' : 'is-link', l.status === 'removed' ? 'is-gone' : '',
    picked && !mine.includes(l) ? 'is-dim' : '',
  ].join(' ');

  return (
    <>
      <div className="explorer-recent-box" ref={box} tabIndex={0} role="group" aria-label={RECENT.picture}>
        <div className="explorer-recent-sizer" style={{ width: width * scale, height: height * scale }}>
          <div className="explorer-recent-canvas" style={{ width, height, transform: `scale(${scale})` }}>
            <svg width={width} height={height} aria-hidden="true">
              <defs>
                {['link', 'gone'].map((k) => (
                  <marker key={k} id={`${id}${k}`} viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto">
                    <path d="M0 0L8 4L0 8Z" className={`explorer-recent-arrow is-${k}`} />
                  </marker>
                ))}
              </defs>
              {lines.map((l) => (
                <path
                  key={`${l.from} ${l.type} ${l.to}`}
                  d={l.d}
                  className={lineClass(l)}
                  markerEnd={l.member ? undefined : `url(#${id}${l.status === 'removed' ? 'gone' : 'link'})`}
                />
              ))}
            </svg>
            {labels.map((l) => (
              <span key={`${l.x} ${l.y}`} aria-hidden="true" className={`explorer-recent-label${l.line.status === 'removed' ? ' is-gone' : ''}`} style={{ left: l.x, top: l.y, width: l.w, height: l.h }}>{l.text}</span>
            ))}
            {nodes.map((n) => (
              <button
                key={n.key}
                type="button"
                title={n.name}
                aria-pressed={picked === n.key}
                onClick={() => setPicked(picked === n.key ? null : n.key)}
                className={`explorer-recent-node body-small is-${n.look}${n.concept ? ' is-concept' : ''}${lit && !lit.has(n.key) ? ' is-dim' : ''}`}
                style={{ left: n.x, top: n.y, width: n.w, height: n.h }}
              >
                <span>{n.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="explorer-recent-under">
        <Legend nodes={nodes} lines={lines} />
        {hidden ? <p className="caption explorer-recent-quiet">{count(hidden, RECENT.hidden)}</p> : null}
        {unnamed && !picked ? <p className="caption explorer-recent-quiet">{count(unnamed, RECENT.unnamed)}</p> : null}
        <div role="status" className="explorer-recent-picked">
          {picked ? (
            <>
              <p className="body-small explorer-recent-strong">{fill(RECENT.connectionsOf, { name })}</p>
              {mine.length ? (
                <ul className="body-small">
                  {mine.map((l) => <li key={`${l.from} ${l.type} ${l.to}`}>{sayLine(l, nameOf, typeNames)}</li>)}
                </ul>
              ) : <p className="body-small">{RECENT.noConnections}</p>}
              <p className="body-small explorer-recent-actions">
                {exists(picked) ? <Link to={hrefOf(picked)} className="explorer-link">{fill(RECENT.openNode, { name })}</Link> : <span>{RECENT.gone}</span>}
                <Button variant="link" onClick={() => setPicked(null)}>{RECENT.clear}</Button>
              </p>
            </>
          ) : <p className="body-small explorer-recent-quiet">{RECENT.pick}</p>}
        </div>
      </div>
    </>
  );
}
