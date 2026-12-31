import { useId } from 'react';
import { BANDS, TRUST_WORDS, canShowOnlyTrusted, fillTrust } from '@tapestry/explorerTrust';
import './explorer-trust.css';

/**
 * The trust lens on a graph picture (story explorer-trust-lens/1; ADR explorer-trust-lens/0001).
 *
 * Off on every visit, and off it reads nothing and changes nothing (PRD 7.2, D57 stand). On, it reads the same picture
 * from the instance owner's point of view once (GET /api/tapestry/graph/picture?pov=owner) and gives each concept card
 * a band by whether that point of view keeps its header (src/lib/explorerTrust.js). "Only concepts by trusted authors"
 * is the reader's choice for this picture, offered only once scores exist, and cleared whenever the lens turns off.
 * The lens's state is useTrustLens.js.
 */

/** The lens's controls and legend, drawn above the picture. */
export default function TrustLensBar({ lens }) {
  const { on, ready, reading, failed, only, verdicts } = lens;
  const offered = canShowOnlyTrusted(verdicts);
  const reasonId = useId();
  const shownCount = lens.shown && Array.isArray(lens.shown.pairs) ? lens.shown.pairs.length : 0;

  return (
    <div className="explorer-trust-lens" data-trust-lens={on ? 'on' : 'off'}>
      <div className="explorer-trust-controls explorer-several">
        <button type="button" className="explorer-choice" aria-pressed={on} onClick={lens.toggle}>
          {TRUST_WORDS.toggle}
        </button>
        {ready && (
          // Unavailable, it stays reachable (aria-disabled, the Explorer's X105 pattern) with its reason tied to it.
          <button
            type="button"
            className="explorer-choice"
            aria-pressed={only}
            aria-disabled={offered ? undefined : true}
            aria-describedby={offered ? undefined : reasonId}
            onClick={() => { if (offered) lens.toggleOnly(); }}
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
          {ready && !offered && (
            <p id={reasonId} className="explorer-trust-note">{TRUST_WORDS.notScored}</p>
          )}
          {ready && (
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
          )}
          {only && (
            <p className="explorer-trust-note">{fillTrust(TRUST_WORDS.showing, { n: shownCount, total: verdicts.total })}</p>
          )}
        </div>
      )}
    </div>
  );
}
