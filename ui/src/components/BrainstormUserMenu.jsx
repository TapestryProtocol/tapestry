import { useState, useEffect, useRef } from 'react';
import { usePov } from '../context/PovContext';
import { useConfig } from '../context/ConfigContext';
import { useBrainMode } from '../context/BrainModeContext';
import { useAdvancedTools } from '../context/AdvancedToolsContext';
import { personalLinks, destinationLinksFor, accountLinks, accountMenuPlan } from '../config/avatarMenuLinks';
import AvatarMenuLink from './AvatarMenuLink';
import SetupAlert from './SetupAlert';
import TopBarAlert from './TopBarAlert';
import AppearanceControl from './AppearanceControl';

/**
 * Compact user avatar + dropdown menu for Brainstorm Search pages.
 * Shows avatar, welcome, a POV SWITCH (House ⇄ My WoT) writing through the shared
 * PovContext selection (pov-selectable-tag-surfaces Story 4), the shared personal,
 * destination and account link sections (navigation-scaffolding #2), settings link,
 * sign out.
 *
 * Six more props fit the menu to a host page. Each defaults to today's menu
 * (ADR tapestry-explorer-read/0001 Decision 5):
 *   showAlerts      false drops the Setup Alert and the Assistant Alert beside the button;
 *   buttonLabel     names the account button and hides its letter from assistive technology;
 *   searchingAsNote a line under "Searching as";
 *   currentKey      the key of the entry for the page in view, drawn as plain text;
 *   headNote        a line at the top of the open menu, in a window under 1024 px only;
 *   showIcons       false draws every entry and the Appearance choices as words alone.
 * On every page the button carries aria-expanded, and Esc closes the open menu. Esc puts
 * focus back on the button when focus was inside the menu or on nothing (ADR
 * tapestry-explorer-read/0001 Amendment 2).
 *
 * Three more let a host page add a group of its own. Each defaults to today's menu
 * (ADR firmware-safety-switch/0003 § 2):
 *   extraSection    a node drawn in a section of its own, directly after the section
 *                   holding "Searching as" and searchingAsNote;
 *   openSignal      a number: when it changes after mount, the menu opens (closeSignal's mirror);
 *   Esc             an Esc whose event a handler inside the menu called preventDefault() on is
 *                   left to that handler, so a host's group closes its own part first.
 */
export default function BrainstormUserMenu({
  user, login, logout,
  showAlerts = true, buttonLabel, searchingAsNote, currentKey, headNote, showIcons = true,
  onMenuOpen, closeSignal = 0, extraSection = null, openSignal = 0,
}) {
  const [open, setOpen] = useState(false);
  // The POV selection is the single shared PovContext value — not local state
  // (Story 4: one writer, so changing it here reflects everywhere).
  const { selectedPov, setSelectedPov } = usePov() || {};
  const pov = selectedPov || 'nosfabrica';
  const [hasDelegate, setHasDelegate] = useState(false); // "My WoT" offered only when a delegate is configured
  const [houseProfile, setHouseProfile] = useState(null); // { pubkey, name, picture }
  const [narrow, setNarrow] = useState(false); // a window under 1024 px, followed live while headNote is given
  const menuRef = useRef(null);
  const buttonRef = useRef(null);
  const closeSignalRef = useRef(closeSignal);
  const openSignalRef = useRef(openSignal);

  useEffect(() => {
    if (closeSignal !== closeSignalRef.current) {
      closeSignalRef.current = closeSignal;
      setOpen(false);
    }
  }, [closeSignal]);

  useEffect(() => {
    if (openSignal !== openSignalRef.current) {
      openSignalRef.current = openSignal;
      setOpen(true);
    }
  }, [openSignal]);

  useEffect(() => {
    if (open && typeof onMenuOpen === 'function') onMenuOpen();
  }, [open, onMenuOpen]);

  // Close on click outside
  useEffect(() => {
    function handleClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Esc closes the open menu (ADR tapestry-explorer-read/0001 Decision 5 and Amendment 2).
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      // A host's group that handled this Esc itself (closing its own confirm) called preventDefault().
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // Focus moves back to the account button only from inside the menu or from nowhere. A reader who tabbed past the
      // menu keeps their place, and an Esc meant for another dialog keeps its focus.
      const el = document.activeElement;
      const inside = !el || el === document.body || (menuRef.current && menuRef.current.contains(el));
      setOpen(false);
      if (inside && buttonRef.current) buttonRef.current.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // The head line shows in a window under 1024 px only, the product's own cut for a narrow window. Follow the window
  // live, as AppearanceContext follows its own query, so a resize with the menu open moves the line at once.
  useEffect(() => {
    if (!headNote || typeof window.matchMedia !== 'function') return undefined;
    let mql;
    try { mql = window.matchMedia('(max-width: 1023px)'); } catch { return undefined; }
    const onChange = (e) => setNarrow(e.matches);
    setNarrow(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [headNote]);

  // Load POV from user prefs + fetch house POV profile
  useEffect(() => {
    if (!user) return;
    (async () => {
      // "My WoT" is offered only when the viewer has a delegate configured
      // (rankAuthor). The selection itself comes from PovContext, not here.
      try {
        const resp = await fetch('/api/user-prefs');
        const data = await resp.json();
        if (data.success && data.preferences?.rankAuthor) setHasDelegate(true);
      } catch {}

      // Fetch house POV pubkey and profile
      try {
        const prefsResp = await fetch('/api/grapevine/preferences');
        const prefsData = await prefsResp.json();
        const povPubkey = prefsData?.preferences?.povPubkey;
        if (povPubkey) {
          const profResp = await fetch(`/api/profiles?pubkeys=${povPubkey}`);
          const profData = await profResp.json();
          const prof = profData?.profiles?.[povPubkey];
          setHouseProfile({
            pubkey: povPubkey,
            name: prof?.name || prof?.display_name || povPubkey.slice(0, 12) + '…',
            picture: prof?.picture || null,
          });
        }
      } catch {}
    })();
  }, [user]);

  // Also fetch house profile when not signed in (for the footer/indicator)
  useEffect(() => {
    if (user) return; // already handled above
    (async () => {
      try {
        const prefsResp = await fetch('/api/grapevine/preferences');
        const prefsData = await prefsResp.json();
        const povPubkey = prefsData?.preferences?.povPubkey;
        if (povPubkey) {
          const profResp = await fetch(`/api/profiles?pubkeys=${povPubkey}`);
          const profData = await profResp.json();
          const prof = profData?.profiles?.[povPubkey];
          setHouseProfile({
            pubkey: povPubkey,
            name: prof?.name || prof?.display_name || povPubkey.slice(0, 12) + '…',
            picture: prof?.picture || null,
          });
        }
      } catch {}
    })();
  }, [user]);

  // Signed out, the Appearance control sits beside Sign in: it's a per-browser choice, not an account setting
  // (appearance-setting #1, ADR 0001 sub-decision 8).
  if (!user) {
    return (
      <div className="bs-signin-group">
        <AppearanceControl variant="compact" />
        <button className="bs-link-btn" onClick={() => login().catch(() => {})}>Sign in with nostr</button>
      </div>
    );
  }

  const displayName = user.profile?.name || user.pubkey.slice(0, 8) + '…';
  const picture = user.profile?.picture;
  const isOwnerOrAdmin = user.classification === 'owner' || user.classification === 'admin';
  const { onBrain } = useBrainMode();
  const { firmware } = useConfig();
  const { showAdvanced } = useAdvancedTools();
  const plan = accountMenuPlan({ onBrain, showAdvanced });
  const effectiveShowIcons = plan.showIcons !== null ? plan.showIcons : showIcons;
  const destLinks = destinationLinksFor(user.classification, { onBrain, showAdvanced, firmware });

  const houseName = houseProfile?.name || 'House';

  const showHeadNote = Boolean(headNote) && narrow;

  // The Main menu points "My Profile" at /user/<pubkey> — the same profile page
  // search results link to (navigation-scaffolding #2). The classification decides
  // whether "My Assistant's Profile" has a page to open (assistant-profile #4).
  const myLinks = personalLinks({
    pubkey: user.pubkey,
    assistantPubkey: (user.ownAssistantPubkey || user.assistantPubkey),
    classification: user.classification,
    profileBase: '/user',
  });

  const menu = (
    <div className="bs-usermenu" ref={menuRef}>
      <button
        ref={buttonRef}
        className="bs-usermenu-avatar-btn"
        onClick={() => setOpen(!open)}
        title={displayName}
        aria-label={buttonLabel}
        aria-expanded={open}
      >
        {picture ? (
          <img src={picture} alt="" className="bs-usermenu-avatar" onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }} />
        ) : null}
        <div className="bs-usermenu-avatar bs-usermenu-avatar-placeholder" style={picture ? { display: 'none' } : {}} aria-hidden={buttonLabel ? 'true' : undefined}>
          {(displayName || '?')[0].toUpperCase()}
        </div>
      </button>

      {open && (
        <div className="bs-usermenu-dropdown">
          {!plan.trimmed && showHeadNote && <div className="bs-usermenu-head-note">{headNote}</div>}
          {!plan.trimmed && (
            <div className="bs-usermenu-welcome">
              {picture && <img src={picture} alt="" className="bs-usermenu-dropdown-pic" onError={e => { e.target.style.display = 'none'; }} />}
              <div>
                <div className="bs-usermenu-dropdown-name">
                  {displayName}
                  {/* The Owner/Admin indicator used to live on the admin panel at the
                      bottom, alongside the two dashboard links. Those links are now in
                      the destinations section for everyone, so the badge moves up here
                      rather than being lost with the panel. */}
                  {isOwnerOrAdmin && (
                    <span className="bs-usermenu-role-badge">
                      {user.classification === 'owner' ? 'Owner' : 'Admin'}
                    </span>
                  )}
                </div>
                <div className="bs-usermenu-dropdown-pubkey">{user.pubkey.slice(0, 12)}…{user.pubkey.slice(-6)}</div>
              </div>
            </div>
          )}

          {plan.brainLinks.length > 0 && (
            <div className="bs-usermenu-section bs-usermenu-links">
              {plan.brainLinks.map(link => (
                <AvatarMenuLink key={link.key} link={link} showIcon={false} current={link.key === currentKey} onNavigate={() => setOpen(false)} />
              ))}
            </div>
          )}

          {plan.showPov && (
            <div className="bs-usermenu-section">
              <div className="bs-usermenu-pov-switch" role="group" aria-label="Point of view">
                <span className="bs-usermenu-pov-switch-label">Searching as</span>
                <div className="bs-usermenu-pov-switch-btns">
                  <button
                    type="button"
                    className={`bs-usermenu-pov-btn${pov !== 'user' ? ' is-active' : ''}`}
                    onClick={() => setSelectedPov && setSelectedPov('nosfabrica')}
                  >
                    {houseProfile?.picture && (
                      <img src={houseProfile.picture} alt="" className="bs-usermenu-pov-avatar" onError={e => { e.target.style.display = 'none'; }} />
                    )}
                    {houseName}
                  </button>
                  <button
                    type="button"
                    className={`bs-usermenu-pov-btn${pov === 'user' ? ' is-active' : ''}`}
                    disabled={!hasDelegate}
                    title={hasDelegate ? 'Use your personal Web of Trust' : 'Set up your Web of Trust in Settings to use My WoT'}
                    onClick={() => hasDelegate && setSelectedPov && setSelectedPov('user')}
                  >
                    My WoT
                  </button>
                </div>
              </div>
              {searchingAsNote && <div className="bs-usermenu-pov-note">{searchingAsNote}</div>}
            </div>
          )}

          {plan.showExtra && extraSection && <div className="bs-usermenu-section">{extraSection}</div>}

          {plan.showPersonal && (
            <div className="bs-usermenu-section bs-usermenu-links">
              {myLinks.map(link => (
                <AvatarMenuLink key={link.key} link={link} showIcon={effectiveShowIcons} current={link.key === currentKey} onNavigate={() => setOpen(false)} />
              ))}
            </div>
          )}

          {plan.showDestinations && (
            <div className="bs-usermenu-section bs-usermenu-links">
              {destLinks.map(link => (
                <AvatarMenuLink key={link.key} link={link} showIcon={effectiveShowIcons} current={link.key === currentKey} onNavigate={() => setOpen(false)} />
              ))}
            </div>
          )}

          {plan.showAccount && (
            <div className="bs-usermenu-section bs-usermenu-links">
              {accountLinks.map(link => (
                <AvatarMenuLink key={link.key} link={link} showIcon={effectiveShowIcons} current={link.key === currentKey} onNavigate={() => setOpen(false)} />
              ))}
            </div>
          )}

          <div className="bs-usermenu-section bs-usermenu-appearance">
            <span className="bs-usermenu-pov-switch-label">Appearance</span>
            <AppearanceControl variant="menu" showIcons={effectiveShowIcons} />
          </div>

          <div className="bs-usermenu-footer">
            {plan.showPins && (
              <a
                href="/pins"
                className="bs-usermenu-pins-btn"
                onClick={() => setOpen(false)}
              >
                {effectiveShowIcons ? '📌 Your pins' : 'Your pins'}
              </a>
            )}
            {plan.showFooterSettings && (
              <a
                href="/settings"
                className="bs-usermenu-settings-btn"
                onClick={() => setOpen(false)}
              >
                {effectiveShowIcons ? '⚙️ Settings' : 'Settings'}
              </a>
            )}
            <button className="bs-usermenu-signout" onClick={() => { setOpen(false); logout(); }}>
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );

  // The top bar's alerts sit beside the avatar, in the host's flex row. At most one shows: the Setup Alert
  // while a setup step is left (setup-status-and-alert #2), else the Assistant Alert — both read the one
  // shared setup answer (ADR assistant-management/0002, Amendment 1).
  return (
    <>
      {showAlerts && plan.showAlerts && <SetupAlert />}
      {showAlerts && plan.showAlerts && <TopBarAlert />}
      {menu}
    </>
  );
}

/**
 * Hook to fetch the house POV profile. Usable by any component.
 */
export function useHouseProfile() {
  const [houseProfile, setHouseProfile] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const prefsResp = await fetch('/api/grapevine/preferences');
        const prefsData = await prefsResp.json();
        const povPubkey = prefsData?.preferences?.povPubkey;
        if (!povPubkey) return;
        const profResp = await fetch(`/api/profiles?pubkeys=${povPubkey}`);
        const profData = await profResp.json();
        const prof = profData?.profiles?.[povPubkey];
        setHouseProfile({
          pubkey: povPubkey,
          name: prof?.name || prof?.display_name || povPubkey.slice(0, 12) + '…',
          picture: prof?.picture || null,
        });
      } catch {}
    })();
  }, []);

  return houseProfile;
}
