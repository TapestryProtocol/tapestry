import { Link } from 'react-router-dom';
import { WORDS } from '@tapestry/brainHomeWords';
import { barUsesReversedLogo } from '@tapestry/look';
import { useAuth } from '../context/AuthContext';
import { useAdvancedTools } from '../context/AdvancedToolsContext';
import { useAppearance } from '../context/AppearanceContext';
import { useLook } from '../context/LookContext';
import BrainstormUserMenu from './BrainstormUserMenu';
import '../pages/brain-home/brain.css';
import '../skins/linen-brain.css';
import '../skins/kilim-brain.css';

function currentHost() {
  try {
    return typeof window !== 'undefined' && window.location ? window.location.host : '';
  } catch {
    return '';
  }
}

/**
 * The one top bar of a brain: the logo that goes home, the brain's address, its pages, and the account menu. Home,
 * Connect, Advanced and Settings mount it with `current`. The Explorer adds its own two things (ADR brain-home/0001):
 *   note  a line before the account button;
 *   menu  the account menu's props, laid over the ones below, or null for no account button.
 * The Tapestry logo is in ui/public/brand, the same drawing the launch page shows. The bar draws the mark at 32 px, so it
 * takes the small one, which is heavier so that its weave stays open.
 *
 * linen-brain.css reads the values linen.css declares. linen.css has to come after the Explorer's stylesheets in the
 * app's one bundle, so the Explorer brings it and this file doesn't.
 */
export default function BrainTopBar({ current = 'home', note = null, menu }) {
  const { user, loading: authLoading, login, logout } = useAuth() || {};
  const { showAdvanced, loading: advancedLoading } = useAdvancedTools();
  const { resolved } = useAppearance();
  const { look } = useLook();
  const reversed = barUsesReversedLogo(look, resolved) ? '-reversed' : '';
  const host = currentHost();
  const currentKey = current === 'home' ? 'brain-home'
    : current === 'settings' ? 'brain-settings'
      : current === 'advanced' ? 'brain-advanced'
        : null;

  return (
    <header className="brain-top-bar">
      <div className="brain-top-bar-inner">
        <Link to="/" className="brain-top-bar-logo" aria-label={WORDS.nav.home}>
          <picture>
            <source media="(max-width: 699px)" srcSet={`/brand/tapestry-mark-small${reversed}.svg`} width="111" height="111" />
            <img src={`/brand/tapestry-logo${reversed}.svg`} width="359" height="95" alt="" draggable="false" />
          </picture>
        </Link>
        <span className="brain-top-bar-host" title={host}>{host}</span>
        <nav className="brain-top-bar-nav" aria-label="Primary">
          <Link
            to="/"
            className={`brain-top-bar-link${current === 'home' ? ' is-current' : ''}`}
            aria-current={current === 'home' ? 'page' : undefined}
          >
            {WORDS.nav.home}
          </Link>
          <Link
            to="/explorer"
            className={`brain-top-bar-link${current === 'explorer' ? ' is-current' : ''}`}
            aria-current={current === 'explorer' ? 'page' : undefined}
          >
            {WORDS.nav.explorer}
          </Link>
          <Link
            to="/settings"
            className={`brain-top-bar-link${current === 'settings' ? ' is-current' : ''}`}
            aria-current={current === 'settings' ? 'page' : undefined}
          >
            {WORDS.nav.settings}
          </Link>
          {!advancedLoading && showAdvanced && (
            <Link
              to="/advanced"
              className={`brain-top-bar-link${current === 'advanced' ? ' is-current' : ''}`}
              aria-current={current === 'advanced' ? 'page' : undefined}
            >
              {WORDS.nav.advanced}
            </Link>
          )}
        </nav>
        {note && <span className="brain-top-bar-note">{note}</span>}
        <div className="brain-top-bar-account">
          {(menu === undefined ? !authLoading : menu) && (
            <BrainstormUserMenu
              user={user}
              login={login}
              logout={logout}
              showAlerts={false}
              showIcons={false}
              buttonLabel={WORDS.nav.accountMenu}
              currentKey={currentKey}
              {...menu}
            />
          )}
        </div>
      </div>
    </header>
  );
}
