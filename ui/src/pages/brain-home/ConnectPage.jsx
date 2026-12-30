import { useEffect, useState } from 'react';
import { WORDS } from '@tapestry/brainHomeWords';
import { useAuth } from '../../context/AuthContext';
import { useBrainMode } from '../../context/BrainModeContext';
import { usePageSkin } from '../../skins/skin';
import BrainTopBar from '../../components/BrainTopBar';
import BrainAdmins from '../../components/BrainAdmins';
import './brain.css';

function currentHost() {
  try {
    return typeof window !== 'undefined' && window.location ? window.location.host : '';
  } catch {
    return '';
  }
}

export default function ConnectPage({ notFound = null }) {
  const { user, loading: authLoading } = useAuth() || {};
  const { onBrain, cachedYes, settled } = useBrainMode();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const host = currentHost();
  const isOwner = Boolean(user && user.classification === 'owner');
  const waiting = authLoading || !settled;
  const showTitle = (waiting && cachedYes) || (!waiting && onBrain);

  usePageSkin(showTitle);

  useEffect(() => {
    if (!showTitle || typeof document === 'undefined') return undefined;
    const prev = document.title;
    document.title = WORDS.connect.heading;
    return () => { document.title = prev; };
  }, [showTitle]);

  async function onCopy() {
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
      setCopied(false);
      setCopyFailed(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(host);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopied(false);
      setCopyFailed(true);
    }
  }

  if (waiting) {
    if (cachedYes) {
      return (
        <div className="bsp-page brain-page">
          <BrainTopBar current="connect" />
          <main className="brain-main">
            <h1 className="brain-heading">{WORDS.connect.heading}</h1>
            <p className="brain-status" role="status">{WORDS.loading}</p>
          </main>
        </div>
      );
    }
    return <div className="bsp-page brain-page" />;
  }

  if (!onBrain) return notFound;

  return (
    <div className="bsp-page brain-page">
      <BrainTopBar current="connect" />
      <main className="brain-main">
        <h1 className="brain-heading">{WORDS.connect.heading}</h1>
        <p className="brain-connect-body">{WORDS.connect.kitIntro}</p>
        <p className="brain-connect-body">{WORDS.connect.twoThings}</p>
        <div className="brain-connect-steps">
          <p className="brain-connect-step">
            <span>{WORDS.connect.step1Label}</span>
            {' '}
            <code className="brain-connect-address">{host}</code>
            {' '}
            <button type="button" className="brain-connect-copy" onClick={onCopy}>
              {copied ? WORDS.connect.copied : WORDS.connect.copy}
            </button>
            {copyFailed && (
              <>
                {' '}
                <span className="brain-inline-error" role="alert">{WORDS.connect.copyFailed}</span>
              </>
            )}
          </p>
          <p className="brain-connect-step">
            <span>{WORDS.connect.step2Label}</span>
            {!isOwner && (
              <>
                {' '}
                <span className="brain-connect-note">{WORDS.connect.ownerOnly}</span>
              </>
            )}
          </p>
          {isOwner && <BrainAdmins onConnect />}
        </div>
        <p className="brain-connect-note">{WORDS.connect.notBuiltYet}</p>
      </main>
    </div>
  );
}
