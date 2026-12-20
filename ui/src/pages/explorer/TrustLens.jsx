import { useMemo, useState } from 'react';
import {
  BANDS, TRUST_WORDS, trustVerdicts, canShowOnlyTrusted, withoutUntrusted, fillTrust,
} from '@tapestry/explorerTrust';
import { FAILED, IN, READING, useReadOne } from './readAll';
import './explorer-trust.css';

/**
 * The trust lens on a graph picture (story explorer-trust-lens/1; ADR explorer-trust-lens/0001).
 *
 * Off on every visit, and off it reads nothing and changes nothing (PRD 7.2, D57 stand). On, it reads the same picture
 * from the instance owner's point of view once (GET /api/tapestry/graph/picture?pov=owner) and gives each concept card
 * a band by whether that point of view keeps its header (src/lib/explorerTrust.js). "Only concepts by trusted authors"
 * is the reader's choice for this picture, offered only once scores exist, and cleared whenever the lens turns off.
 */

const PICTURE_API = '/api/tapestry/graph/picture';
const OWNER_QUERY = { pov: 'owner' };
const pickPicture = (data) => (data && Array.isArray(data.pairs) ? data : null);
// A refused owner read (401/403) is the lens's failure, not the page's: the picture itself was already allowed.
const quiet = () => {};

/**
 * The lens's state for one picture answer (everyone's). → { on, toggle, only, toggleOnly, verdicts, owner, shown }, where
 * `shown` is the picture to lay out: the answer itself, or without the concepts below the cutoff.
 */
export function useTrustLens(picture) {
  const [on, setOn] = useState(false);
  const [only, setOnly] = useState(false);
  const owner = useReadOne(on ? PICTURE_API : null, OWNER_QUERY, pickPicture, quiet);
  const ownerPicture = on && owner.state === IN ? owner.value : null;
  const verdicts = useMemo(() => trustVerdicts(picture, ownerPicture), [picture, ownerPicture]);
  const narrowed = on && only && canShowOnlyTrusted(verdicts);
  const shown = useMemo(() => (narrowed ? withoutUntrusted(picture, verdicts) : picture), [narrowed, picture, verdicts]);
  return {
    on,
    only: narrowed,
    toggle: () => { setOn((v) => !v); setOnly(false); },
    toggleOnly: () => setOnly((v) => !v),
    verdicts,
    owner: on ? owner : null,
    shown,
  };
}

/** The lens's controls and legend, drawn above the picture. */
export default function TrustLensBar({ lens }) {
  const { on, only, verdicts, owner } = lens;
  const offered = canShowOnlyTrusted(verdicts);
  const reading = on && owner && owner.state === READING;
  const failed = on && owner && owner.state === FAILED;
  const shownCount = lens.shown && Array.isArray(lens.shown.pairs) ? lens.shown.pairs.length : 0;

  return (
    <div className="explorer-trust-lens" data-trust-lens={on ? 'on' : 'off'}>
      <div className="explorer-trust-controls">
        <button type="button" className="explorer-choice" aria-pressed={on} onClick={lens.toggle}>
          {TRUST_WORDS.toggle}
        </button>
        {on && (
          <button
            type="button"
            className="explorer-choice"
            aria-pressed={only}
            disabled={!offered}
            title={offered ? undefined : TRUST_WORDS.notScored}
            onClick={lens.toggleOnly}
          >
            {TRUST_WORDS.onlyTrusted}
          </button>
        )}
      </div>
      {on && (
        <div className="explorer-trust-legend body-small">
          <p className="explorer-trust-caption">{TRUST_WORDS.caption}</p>
          {reading && <p role="status" className="explorer-trust-note">{TRUST_WORDS.reading}</p>}
          {failed && <p role="alert" className="explorer-trust-note">{TRUST_WORDS.failed}</p>}
          {!reading && !failed && !verdicts.scored && verdicts.counts.unknown > 0 && (
            <p className="explorer-trust-note">{TRUST_WORDS.notScored}</p>
          )}
          <ul className="explorer-trust-bands" aria-label={TRUST_WORDS.legend}>
            {BANDS.filter((b) => verdicts.counts[b] > 0).map((b) => (
              <li key={b} className={`explorer-trust-band explorer-trust-${b}`}>
                <span className="explorer-trust-swatch" aria-hidden="true" />
                <span>{TRUST_WORDS.band[b]}</span>
                {' '}
                <span className="explorer-trust-count">{verdicts.counts[b]}</span>
              </li>
            ))}
          </ul>
          {only && (
            <p className="explorer-trust-note">{fillTrust(TRUST_WORDS.showing, { n: shownCount, total: verdicts.total })}</p>
          )}
        </div>
      )}
    </div>
  );
}
