import { useState } from 'react';
import { WORDS } from '@tapestry/brainHomeWords';
import { useAuth } from '../../context/AuthContext';
import { useBrainMode } from '../../context/BrainModeContext';
import BrainTopBar from '../../components/BrainTopBar';
import './brain.css';

function currentHost() {
  try {
    return typeof window !== 'undefined' && window.location ? window.location.host : '';
  } catch {
    return '';
  }
}

export default function ConnectPage() {
  const { user } = useAuth() || {};
  const { onBrain } = useBrainMode();
  const [copied, setCopied] = useState(false);
  const host = currentHost();
  const isOwner = Boolean(user && user.classification === 'owner');

  async function onCopy() {
    if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
      setCopied(false);
      return;
    }
    try {
      await navigator.clipboard.writeText(host);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="bsp-page brain-page">
      {onBrain && <BrainTopBar current="connect" />}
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
          </p>
          <p className="brain-connect-step">
            <span>{WORDS.connect.step2Label}</span>
            {' '}
            {isOwner ? (
              <a href="/legacy/manage-administrators.html" className="brain-connect-link">{WORDS.connect.addKey}</a>
            ) : (
              <span className="brain-connect-note">{WORDS.connect.ownerOnly}</span>
            )}
          </p>
        </div>
        <p className="brain-connect-note">{WORDS.connect.notBuiltYet}</p>
      </main>
    </div>
  );
}
