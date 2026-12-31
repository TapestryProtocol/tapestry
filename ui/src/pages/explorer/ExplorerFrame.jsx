import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useBrainMode } from '../../context/BrainModeContext';
import BrainstormUserMenu from '../../components/BrainstormUserMenu';
import BrainTopBar from '../../components/BrainTopBar';
import { announceFloatingOpen, onOtherFloatingOpen } from '@tapestry/explorerFloating';
import { menuUser } from '@tapestry/explorerGate';
import { WORDS } from '@tapestry/explorerWords';
import { useFirmwareSafety } from './FirmwareSafetyContext';
import FirmwareSafetyGroup from './FirmwareSafetyGroup';
import './explorer-tokens.css';
import './explorer-own-tokens.css';
import './explorer.css';
import '../../skins/linen.css';
import '../../skins/kilim.css';

/**
 * The Explorer's frame: the top bar and the one main region (tapestry-explorer-read #1, ADR
 * tapestry-explorer-read/0001 Decision 4).
 *
 * The top bar reads, left to right: the design shell's home link, which holds the product's wordmark and opens the
 * landing page (ADR tapestry-explorer-read/0009 Decision 1), "Explorer", the web address as plain text, the role line
 * while the gate stands on owner or admin, and the product's own account menu. The menu stands only while the gate
 * holds a pubkey, so no account control shows during the check, on its failure, or while the reader is signed out. Its
 * user follows the gate's own answer, and changes only when AuthContext's user or the gate's pubkey or classification
 * does, since the menu reads three addresses for each new user. Below 1024 px the web address leaves the bar for the
 * open menu's first line, and only while the menu stands.
 *
 * The bar takes the design shell's look (ADR 0009 Decision 3): explorer.css draws it, and an inner column holds its
 * items, as wide as the Explorer's own content.
 *
 * On a brain the bar is the brain's own, BrainTopBar, with this page's menu and an admin's role line in it (ADR
 * brain-home/0001). The brain's logo and links say whose it is, so the owner's line and the wordmark stay off it. While
 * the install's answer is on its way, the one this browser kept decides; with none kept, the bar below stands.
 *
 * `contextRow`, when given, stands between the top bar and main: the trail and "Copy link" (tapestry-explorer-connections
 * #1; ADR tapestry-explorer-connections/0001 Decision 5). ExplorerPage gives it only while the gate is open.
 *
 * While the gate holds owner or admin, the menu holds the group "Firmware safety" after "Searching as" (story
 * firmware-safety-switch #3; ADR firmware-safety-switch/0003 § 2). The menu opens when the safety context's openRequest
 * rises, as LockLine's "Open firmware safety" asks. openSignal is passed in every state: openRequest rises only from an
 * open gate's pages, and a value swapped for the default would itself open the menu.
 */

// The design shell's name for the same link (ui/src/components/BrainstormDesignShell.jsx), not an Explorer word, so it
// stays out of explorerWords.js (ADR 0009 Decision 1).
const HOME_LINK_NAME = 'Brainstorm home';
const ROLE_LINE = { owner: WORDS.X2, admin: WORDS.X3 };

export default function ExplorerFrame({ gate, onSignedOut, contextRow = null, wide = false, leftPanel = null, rightPanel = null, children }) {
  const { user: authUser, login, logout } = useAuth();
  const { state, pubkey, classification } = gate;
  const { openRequest } = useFirmwareSafety();
  const { onBrain, checking } = useBrainMode();
  const user = useMemo(() => menuUser({ pubkey, classification }, authUser), [authUser, pubkey, classification]);

  const [menuCloseSignal, setMenuCloseSignal] = useState(0);
  const onMenuOpen = useCallback(() => announceFloatingOpen('account-menu'), []);
  useEffect(() => onOtherFloatingOpen('account-menu', () => setMenuCloseSignal((n) => n + 1)), []);

  // The menu's "Sign out". logout() loads the page again when it worked, and settles only when it isn't known to have:
  // the role check then asks whether the reader is still signed in. logout() never throws.
  const signOut = useCallback(async () => {
    await logout();
    onSignedOut();
  }, [logout, onSignedOut]);

  const host = window.location.host;
  const roleLine = ROLE_LINE[state];
  const safetyGroup = state === 'owner' || state === 'admin' ? <FirmwareSafetyGroup /> : null;

  const menu = {
    user,
    login,
    logout: signOut,
    showAlerts: false,
    buttonLabel: WORDS.X5,
    searchingAsNote: WORDS.X6,
    currentKey: 'explorer',
    headNote: host,
    showIcons: false,
    onMenuOpen,
    closeSignal: menuCloseSignal,
    extraSection: safetyGroup,
    openSignal: openRequest,
  };

  const bar = checking || onBrain
    ? <BrainTopBar current="explorer" note={state === 'admin' ? WORDS.X3 : null} menu={user ? menu : null} />
    : (
      <header className="explorer-top-bar">
        <div className="explorer-top-bar-inner">
          <div className="explorer-brand">
            <Link to="/" className="explorer-home" aria-label={HOME_LINK_NAME}>
              <img src="/brainstorm-wordmark.svg" alt="" draggable="false" aria-hidden="true" />
            </Link>
            <span className="explorer-name body">{WORDS.X1}</span>
          </div>
          <span className={user ? 'explorer-host explorer-host-moves mono' : 'explorer-host mono'}>{host}</span>
          {roleLine && <span className="explorer-role body-small">{roleLine}</span>}
          <div className="explorer-account">
            {user && (
              <BrainstormUserMenu {...menu} />
            )}
          </div>
        </div>
      </header>
    );

  return (
    <div className={wide ? 'explorer explorer-wide' : 'explorer'}>
      {bar}
      {contextRow && <div className="explorer-context-row">{contextRow}</div>}
      <div className="explorer-body">
        {leftPanel}
        <main className="explorer-main">{children}</main>
        {rightPanel}
      </div>
    </div>
  );
}
