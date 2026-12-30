import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { nip19 } from 'nostr-tools';
import { WORDS } from '@tapestry/brainHomeWords';
import {
  allHistoryLookupKeys,
  isOwnerOrAdmin,
  needsSetup,
  ownCountFromWefts,
  recentAddedFromHistory,
} from '@tapestry/brainHome';
import { threadsByYouOrAnother } from '@tapestry/threads';
import { FINDINGS_PATH, SETUP_PATH, searchPath } from '@tapestry/explorerAddress';
import { useAuth } from '../../context/AuthContext';
import { useBrainMode } from '../../context/BrainModeContext';
import BrainTopBar from '../../components/BrainTopBar';
import Loom from '../../skins/Loom';
import './brain.css';

const LIST_WEFTS_URL = '/api/tapestry/lifecycle/list-wefts';
const HISTORY_URL = '/api/tapestry/graph/history?limit=50';
const LOOKUP_URL = '/api/tapestry/graph/lookup-nodes';
const CHECK_WIRE_URL = '/api/tapestry/rules/check-wire';
const STARTING_POLL_MS = 3000;

async function readJson(url) {
  try {
    const res = await fetch(url, { credentials: 'same-origin' });
    const body = await res.json().catch(() => null);
    if (res.ok && body && body.success === true && body.data) return { data: body.data };
    return { error: (body && body.error) || `HTTP ${res.status}` };
  } catch (err) {
    return { error: String((err && err.message) || err) };
  }
}

export default function BrainHome() {
  const { user, loading: authLoading } = useAuth() || {};
  const { setupData, setupError, refreshSetup } = useBrainMode();
  const navigate = useNavigate();
  const roleAllowed = isOwnerOrAdmin(user);

  const [query, setQuery] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [setupChecked, setSetupChecked] = useState(false);
  const [content, setContent] = useState({ status: 'idle', ownCount: null, recent: [], error: null });
  const [check, setCheck] = useState({ status: 'idle', tight: null });
  const hasDrawnRef = useRef(false);
  const contentRef = useRef(content);
  contentRef.current = content;
  const retrySetupInFlightRef = useRef(false);
  const contentInFlightRef = useRef(false);

  const isStarting = Boolean(setupChecked && setupData && setupData.graph === 'starting');
  const isNew = Boolean(setupChecked && setupData && needsSetup(setupData) && !isStarting);
  const isSetUp = Boolean(setupChecked && setupData && !needsSetup(setupData) && !setupError);
  const isSetUpRef = useRef(isSetUp);
  isSetUpRef.current = isSetUp;

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const prev = document.title;
    document.title = WORDS.homeHeading;
    return () => { document.title = prev; };
  }, []);

  // Re-read setup status every time Home opens (sharing only within the same tick).
  // Once Home has drawn a state, keep it on screen while a later read is pending.
  useEffect(() => {
    if (authLoading || !roleAllowed) return undefined;
    let alive = true;
    if (!hasDrawnRef.current) setSetupChecked(false);
    Promise.resolve(refreshSetup ? refreshSetup() : undefined).finally(() => {
      if (alive) setSetupChecked(true);
    });
    return () => { alive = false; };
  }, [authLoading, roleAllowed, refreshSetup]);

  // Poll every few seconds while the graph database is starting, without depending on
  // the state object changing when consecutive starting answers are identical.
  useEffect(() => {
    if (!isStarting) return undefined;
    let alive = true;
    let timer = null;
    const pollCtrl = typeof AbortController === 'function' ? new AbortController() : null;

    const scheduleNext = () => {
      timer = setTimeout(async () => {
        timer = null;
        if (!alive) return;
        const got = await Promise.resolve(refreshSetup ? refreshSetup(pollCtrl ? { signal: pollCtrl.signal } : undefined) : undefined);
        if (!alive) return;
        if (got && got.data && got.data.graph === 'starting') {
          scheduleNext();
        } else if (!got || (!got.data && !got.error)) {
          scheduleNext();
        }
      }, STARTING_POLL_MS);
    };

    scheduleNext();
    return () => {
      alive = false;
      if (timer !== null) clearTimeout(timer);
      if (pollCtrl) pollCtrl.abort();
    };
  }, [isStarting, refreshSetup]);

  // Read own count, history, and lookup-nodes once setup is complete.
  useEffect(() => {
    if (!isSetUp) {
      contentInFlightRef.current = false;
      return undefined;
    }
    let alive = true;
    contentInFlightRef.current = true;
    const cur = contentRef.current;
    if (!hasDrawnRef.current || cur.status === 'idle' || cur.status === 'error') {
      setContent({ status: 'loading', ownCount: null, recent: [], error: null });
      setCheck({ status: 'idle', tight: null });
    }

    (async () => {
      try {
        const wefts = await readJson(LIST_WEFTS_URL);
        if (!alive) return;
        if (wefts.error) {
          setContent({ status: 'error', ownCount: null, recent: [], error: wefts.error });
          return;
        }
        const ownCount = ownCountFromWefts(wefts.data);
        if (ownCount === null) {
          setContent({ status: 'error', ownCount: null, recent: [], error: 'invalid' });
          return;
        }
        if (ownCount === 0) {
          setContent((prev) => (prev.status === 'empty' && prev.ownCount === 0 ? prev : { status: 'empty', ownCount: 0, recent: [], error: null }));
          return;
        }

        const hist = await readJson(HISTORY_URL);
        if (!alive) return;
        if (hist.error || !Array.isArray(hist.data.entries)) {
          setContent({ status: 'error', ownCount: null, recent: [], error: hist.error || 'invalid' });
          return;
        }
        const entries = hist.data.entries;
        const keys = allHistoryLookupKeys(entries, 100);
        let resolvedNodes = [];
        if (keys.length > 0) {
          const params = new URLSearchParams();
          for (const k of keys) params.append('nodes', k);
          params.set('pov', 'everyone');
          const lookup = await readJson(`${LOOKUP_URL}?${params.toString()}`);
          if (!alive) return;
          if (lookup.error || !Array.isArray(lookup.data.nodes)) {
            setContent({ status: 'error', ownCount: null, recent: [], error: lookup.error || 'invalid' });
            return;
          }
          resolvedNodes = lookup.data.nodes;
        }

        const recent = recentAddedFromHistory(entries, resolvedNodes, {
          viewerPubkey: user && user.pubkey,
          words: WORDS.inUse,
          encodeNpub: (pk) => nip19.npubEncode(pk),
          limit: 5,
        });
        setContent((prev) => {
          if (
            prev.status === 'in-use' &&
            prev.ownCount === ownCount &&
            JSON.stringify(prev.recent) === JSON.stringify(recent)
          ) {
            return prev;
          }
          return { status: 'in-use', ownCount, recent, error: null };
        });
      } finally {
        if (alive) contentInFlightRef.current = false;
      }
    })();

    return () => {
      alive = false;
      contentInFlightRef.current = false;
    };
  }, [isSetUp, reloadTick, user?.pubkey]);

  // Start the brain check strictly last so the rest of Home never waits for it.
  useEffect(() => {
    if (content.status !== 'in-use') return undefined;
    let alive = true;
    setCheck({ status: 'loading', tight: null });
    (async () => {
      const wire = await readJson(CHECK_WIRE_URL);
      if (!alive) return;
      if (wire.error || typeof wire.data.tight !== 'boolean') {
        setCheck({ status: 'error', tight: null });
        return;
      }
      setCheck({ status: 'done', tight: wire.data.tight });
    })();
    return () => { alive = false; };
  }, [content.status, reloadTick]);

  const retryAll = useCallback(() => {
    if (retrySetupInFlightRef.current || contentInFlightRef.current) return;
    if (refreshSetup) {
      retrySetupInFlightRef.current = true;
      Promise.resolve(refreshSetup()).finally(() => {
        retrySetupInFlightRef.current = false;
      });
    }
    if (isSetUpRef.current) {
      contentInFlightRef.current = true;
    }
    setReloadTick((n) => n + 1);
  }, [refreshSetup]);

  const onSearchSubmit = useCallback((e) => {
    if (e && e.preventDefault) e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    navigate(searchPath(trimmed));
  }, [query, navigate]);

  let body;
  if (setupChecked && setupError) {
    hasDrawnRef.current = false;
    body = (
      <section className="brain-read-error">
        <h1 className="brain-heading">{WORDS.homeHeading}</h1>
        <p className="brain-status" role="alert">{WORDS.readError}</p>
        <button type="button" className="brain-action" onClick={retryAll}>{WORDS.lookAgain}</button>
      </section>
    );
  } else if (!setupChecked || !setupData) {
    body = (
      <>
        <h1 className="brain-heading">{WORDS.homeHeading}</h1>
        <p className="brain-status" role="status">{WORDS.loading}</p>
      </>
    );
  } else if (isStarting) {
    hasDrawnRef.current = true;
    body = (
      <>
        <h1 className="brain-heading">{WORDS.homeHeading}</h1>
        <p className="brain-status" role="status">{WORDS.starting}</p>
      </>
    );
  } else if (isNew) {
    hasDrawnRef.current = true;
    body = (
      <section className="brain-state brain-state-new">
        <h1 className="brain-heading">{WORDS.newBrain.heading}</h1>
        {setupData.mayInstall ? (
          <>
            <p className="brain-lead">{WORDS.newBrain.ownerSentence}</p>
            <Link to={SETUP_PATH} className="brain-action">{WORDS.newBrain.button}</Link>
          </>
        ) : (
          <p className="brain-lead">{WORDS.newBrain.adminSentence}</p>
        )}
      </section>
    );
  } else if (content.status === 'idle' || content.status === 'loading') {
    body = (
      <>
        <h1 className="brain-heading">{WORDS.homeHeading}</h1>
        <p className="brain-status" role="status">{WORDS.loading}</p>
      </>
    );
  } else if (content.status === 'error') {
    hasDrawnRef.current = false;
    body = (
      <section className="brain-read-error">
        <h1 className="brain-heading">{WORDS.homeHeading}</h1>
        <p className="brain-status" role="alert">{WORDS.readError}</p>
        <button type="button" className="brain-action" onClick={retryAll}>{WORDS.lookAgain}</button>
      </section>
    );
  } else if (content.status === 'empty') {
    hasDrawnRef.current = true;
    body = (
      <section className="brain-state brain-state-empty">
        <h1 className="brain-heading">{WORDS.empty.heading}</h1>
        <p className="brain-lead">{WORDS.empty.sentence}</p>
        <Link to="/connect" className="brain-action">{WORDS.empty.button}</Link>
      </section>
    );
  } else {
    hasDrawnRef.current = true;
    body = (
      <div className="brain-state brain-state-in-use">
        <h1 className="brain-heading">{WORDS.homeHeading}</h1>
        <form className="brain-search-form" onSubmit={onSearchSubmit}>
          <label htmlFor="brain-home-search" className="brain-search-label">{WORDS.inUse.searchLabel}</label>
          <div className="brain-search-row">
            <input
              id="brain-home-search"
              type="search"
              className="brain-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="brain-search-submit">{WORDS.inUse.searchButton}</button>
          </div>
        </form>

        <section className="brain-figure">
          <p className="brain-figure-label">{WORDS.inUse.figureLabel}</p>
          <p className="brain-figure-value">{content.ownCount.toLocaleString('en-US')}</p>
        </section>

        {content.recent.length > 0 && (
          <section className="brain-lately">
            <h2 className="brain-lately-heading">{WORDS.inUse.addedLately}</h2>
            <div className="brain-lately-woven">
              <Loom rows=".brain-lately-item" {...threadsByYouOrAnother(content.recent)} />
              <ul className="brain-lately-list">
                {content.recent.map((item) => (
                  <li key={item.id} className="brain-lately-item">
                    <span className="brain-lately-name">{item.name}</span>
                    <span className="brain-lately-who">{item.who}</span>
                    <time className="brain-lately-when" dateTime={item.at} title={item.title}>{item.when}</time>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section className="brain-check" role="status">
          {check.status === 'done' && check.tight === true && (
            <p className="brain-check-text">{WORDS.inUse.checkOk}</p>
          )}
          {check.status === 'done' && check.tight === false && (
            <Link to={FINDINGS_PATH} className="brain-check-link">{WORDS.inUse.checkLook}</Link>
          )}
          {check.status === 'error' && (
            <p className="brain-check-text">{WORDS.inUse.checkError}</p>
          )}
          {(check.status === 'idle' || check.status === 'loading') && (
            <p className="brain-check-text">{WORDS.inUse.checkRunning}</p>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="bsp-page brain-page">
      <BrainTopBar current="home" />
      <main className="brain-main">{body}</main>
    </div>
  );
}
