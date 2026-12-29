import { Link } from 'react-router-dom';
import { WORDS } from '@tapestry/brainHomeWords';
import { useAuth } from '../context/AuthContext';
import { useAdvancedTools } from '../context/AdvancedToolsContext';
import BrainstormUserMenu from './BrainstormUserMenu';
import '../pages/brain-home/brain.css';

function currentHost() {
  try {
    return typeof window !== 'undefined' && window.location ? window.location.host : '';
  } catch {
    return '';
  }
}

export default function BrainTopBar({ current = 'home' }) {
  const { user, loading: authLoading, login, logout } = useAuth() || {};
  const { showAdvanced, loading: advancedLoading } = useAdvancedTools();
  const host = currentHost();
  const currentKey = current === 'home' ? 'brain-home'
    : current === 'settings' ? 'brain-settings'
      : current === 'advanced' ? 'brain-advanced'
        : null;

  return (
    <header className="brain-top-bar">
      <div className="brain-top-bar-inner">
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
        <div className="brain-top-bar-account">
          {!authLoading && (
            <BrainstormUserMenu
              user={user}
              login={login}
              logout={logout}
              showAlerts={false}
              showIcons={false}
              buttonLabel={WORDS.nav.accountMenu}
              currentKey={currentKey}
            />
          )}
        </div>
      </div>
    </header>
  );
}
