import { useMemo, useState } from 'react';
import { trustVerdicts, canShowOnlyTrusted, withoutUntrusted } from '@tapestry/explorerTrust';
import { IN, useReadOne } from './readAll';

/*
 * The trust lens's state for one graph picture (story explorer-trust-lens/1; ADR explorer-trust-lens/0001). The owner's
 * read is made only while the lens is on: useReadOne reads nothing for a null path.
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
export default function useTrustLens(picture) {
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

