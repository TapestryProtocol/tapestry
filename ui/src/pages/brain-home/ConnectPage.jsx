import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WORDS, connectLine } from '@tapestry/brainHomeWords';
import { SETUP_PATH } from '@tapestry/explorerAddress';
import { useAuth } from '../../context/AuthContext';
import { useBrainMode } from '../../context/BrainModeContext';
import { usePageSkin } from '../../skins/skin';
import BrainTopBar from '../../components/BrainTopBar';
import BrainAdmins from '../../components/BrainAdmins';
import './brain.css';

const C = WORDS.connect;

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
  const line = connectLine(currentHost());
  const isOwner = Boolean(user && user.classification === 'owner');
  const waiting = authLoading || !settled;
  const showTitle = (waiting && cachedYes) || (!waiting && onBrain);

  usePageSkin(showTitle);

  useEffect(() => {
    if (!showTitle || typeof document === 'undefined') return undefined;
    const prev = document.title;
    document.title = C.heading;
    return () => { document.title = prev; };
  }, [showTitle]);

  async function onCopy() {
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
      setCopied(false);
      setCopyFailed(true);
      return;
    }
    try {
      await navigator.clipboard.writeText(line);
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
            <h1 className="brain-heading">{C.heading}</h1>
            <p className="brain-status" role="status">{WORDS.loading}</p>
          </main>
        </div>
      );
    }
    return <div className="bsp-page brain-page" />;
  }

  if (!onBrain) return notFound;

  const lastSteps = (
    <>
      <p className="brain-connect-step">{C.goBack}</p>
      <p className="brain-connect-note">{isOwner ? C.stoppedBefore : C.stoppedBeforeAdmin}<span className="brain-connect-option">{C.stoppedOption}</span>{C.stoppedAfter}</p>
    </>
  );

  return (
    <div className="bsp-page brain-page">
      <BrainTopBar current="connect" />
      <main className="brain-main">
        <h1 className="brain-heading">{C.heading}</h1>
        <p className="brain-connect-body">{C.intro}</p>
        <p className="brain-connect-body">
          {C.setupBefore}<Link to={SETUP_PATH} className="brain-check-link">{C.setupLink}</Link>{C.setupAfter}
        </p>
        {line ? (
          <>
            <div className="brain-connect-steps">
              <p className="brain-connect-step">{C.pasteLine}</p>
              <p className="brain-connect-line"><code className="brain-connect-address">{line}</code></p>
              <div className="brain-admin-choices brain-connect-choices">
                <button type="button" className="brain-connect-copy" onClick={onCopy}>
                  {copied ? C.copied : C.copy}
                </button>
                {copyFailed && <span className="brain-inline-error" role="alert">{C.copyFailed}</span>}
              </div>
              <p className="brain-connect-step">{C.addKeyHere}</p>
              <p className="brain-connect-body">{C.whereItGoes}</p>
              {isOwner ? <BrainAdmins onConnect>{lastSteps}</BrainAdmins> : (
                <>
                  <p className="brain-connect-step">{C.ownerOnly}</p>
                  {lastSteps}
                </>
              )}
            </div>
            <h2 className="brain-connect-about-heading">{C.lineHeading}</h2>
            <p className="brain-connect-about">{C.lineDoes}</p>
            <h2 className="brain-connect-about-heading">{C.needsHeading}</h2>
            <p className="brain-connect-about">{C.needs}</p>
          </>
        ) : (
          <>
            <p className="brain-connect-body">{C.noLine}</p>
            {isOwner && <BrainAdmins onConnect />}
          </>
        )}
      </main>
    </div>
  );
}
