import { useState } from 'react';
import { useConfig } from '../context/ConfigContext';
import { useAssistantRoster } from '../context/AssistantRosterContext';
import { assistantPubkeys } from '../utils/authorScope';
import { avatarLabel } from '../utils/whichAssistant';

/**
 * A user's avatar, with the assistants this instance holds badged.
 *
 * The instance's Second Brain Assistant (SBA) is a real nostr user that signs the
 * instance's own events. Its avatar is badged and labelled "Second Brain
 * Assistant", and shows its own picture; it borrows the owner's picture, and the
 * owner's letter, only when it has none of its own or its own fails to load (ADR
 * ta-avatar/0001, as ADR owner-assistant/0005 decision 1 reorders it). The
 * owner's own Tapestry Assistant, once they have asked for one, is badged and
 * labelled "Tapestry Assistant of <owner>", with its own picture only.
 *
 * Pictures are tried in order and each one that fails to load is dropped, so a
 * dead URL falls through to the lettered tier instead of leaving the browser's
 * broken-image glyph — the behavior every avatar site in this app is missing.
 * The badge is attached to the wrapper, not the image, so it survives that fall.
 *
 * @param {string}  pubkey   whose avatar this is
 * @param {object=} profile  that pubkey's kind-0, if the caller already has it
 * @param {number=} size     pixel diameter
 */
export default function Avatar({ pubkey, profile, size = 40, className }) {
  // The assistant pubkey is created per deployment and is recreated whenever the
  // identity is — it is never a literal (CLAUDE.md § "Per-deployment TA pubkey").
  const { taPubkey, ownerProfile, ownerOwnAssistantPubkey } = useConfig();
  const { assistants } = useAssistantRoster();
  const [dead, setDead] = useState({});

  // Widened from "is the owner's assistant" to "is an assistant this instance controls"
  // (ADR author-scoped-inspection/0002). With several assistants in one column, badging only the
  // owner's reads as a distinction that is not there. The taPubkey test stays as a fast path so
  // the owner's assistant is still badged before the roster resolves.
  const isOwnerTA = !!pubkey && !!taPubkey && pubkey === taPubkey;
  // The owner's own Tapestry Assistant, from the owner's public answer: null before the ask (ADR owner-assistant/0005).
  const isOwnersOwnTA = !isOwnerTA && !!pubkey && !!ownerOwnAssistantPubkey && pubkey === ownerOwnAssistantPubkey;
  const isTA = isOwnerTA || isOwnersOwnTA || (!!pubkey && assistantPubkeys(assistants).has(pubkey));

  const ownerName = ownerProfile?.display_name || ownerProfile?.name || '';
  const subjectName = profile?.display_name || profile?.name || '';

  // The SBA shows its own picture first and borrows the owner's face when it has none. Everyone
  // else — the owner's own Tapestry Assistant and another account's assistant too — has only their
  // own, and falls through to the lettered tier when they have none. Generalising the borrowing would
  // need a profile fetch per controller; deliberately not built (ADR author-scoped-inspection/0002).
  const candidates = (isOwnerTA ? [profile?.picture, ownerProfile?.picture] : [profile?.picture])
    .filter(Boolean);
  const src = candidates.find((url) => !dead[url]);

  // The letter names whoever the picture would have shown — the owner for the
  // assistant, so even a pictureless instance still says whose assistant it is.
  const letterFrom = isOwnerTA ? ownerName : subjectName;
  const letter = (letterFrom || '?').trim().charAt(0).toUpperCase() || '?';

  const label = avatarLabel({ isSba: isOwnerTA, isOwnersOwn: isOwnersOwnTA, isAssistant: isTA, ownerName });

  return (
    <span
      className={`avatar-wrap${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size }}
      title={label}
      aria-label={label}
      role={label ? 'img' : undefined}
    >
      {src ? (
        <img
          className="avatar-img"
          src={src}
          alt=""
          onError={() => setDead((d) => (d[src] ? d : { ...d, [src]: true }))}
        />
      ) : (
        <span className="avatar-initial" style={{ fontSize: Math.round(size * 0.42) }}>{letter}</span>
      )}
      {isTA && <img className="avatar-ta-badge" src="/ta-badge.svg" alt="" />}
    </span>
  );
}
