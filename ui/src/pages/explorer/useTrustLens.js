import { useCallback, useMemo, useState } from 'react';
import { trustVerdicts, canShowOnlyTrusted, withoutUntrusted } from '@tapestry/explorerTrust';
import { FAILED, IN, useReadOne } from './readAll';

/*
 * The trust lens's state for one graph picture (story explorer-trust-lens/1; ADR explorer-trust-lens/0001). The owner's
 * read is made only while the lens is on: useReadOne reads nothing for a null path.
 */

const PICTURE_API = '/api/tapestry/graph/picture';
const OWNER_QUERY = { pov: 'owner' };
const pickPicture = (data) => (data && Array.isArray(data.pairs) ? data : null);

/**
 * The lens's state for one picture answer (everyone's).
 * → { on, ready, reading, failed, toggle, only, toggleOnly, verdicts, shown }
 * `ready` is true once the owner's read is in: only then are there bands to show, since before it (or after it fails)
 * every other author would read as not scored. `shown` is the picture to lay out: the answer itself, or without the
 * concepts that aren't trusted.
 */
export default function useTrustLens(picture) {
  const [on, setOn] = useState(false);
  const [only, setOnly] = useState(false);
  // A refused owner read (401/403) is the lens's failure, not the page's: the picture itself was already allowed.
  const [refused, setRefused] = useState(false);
  const onRefused = useCallback(() => setRefused(true), []);
  const owner = useReadOne(on ? PICTURE_API : null, OWNER_QUERY, pickPicture, onRefused);
  const ready = on && !refused && owner.state === IN;
  const failed = on && (refused || owner.state === FAILED);
  const ownerPicture = ready ? owner.value : null;
  const verdicts = useMemo(() => trustVerdicts(picture, ownerPicture), [picture, ownerPicture]);
  const narrowed = ready && only && canShowOnlyTrusted(verdicts);
  const shown = useMemo(() => (narrowed ? withoutUntrusted(picture, verdicts) : picture), [narrowed, picture, verdicts]);
  return {
    on,
    ready,
    reading: on && !ready && !failed,
    failed,
    only: narrowed,
    // Turning on reads trust afresh, so nothing from the last read (or its failure) shows while the new one runs.
    toggle: () => {
      if (!on) owner.retry();
      setOn(!on);
      setOnly(false);
      setRefused(false);
    },
    toggleOnly: () => setOnly((v) => !v),
    verdicts,
    shown,
  };
}

