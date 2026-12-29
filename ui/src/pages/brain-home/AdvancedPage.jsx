import { Link } from 'react-router-dom';
import { WORDS } from '@tapestry/brainHomeWords';
import { advancedGroupsFor } from '@tapestry/brainAdvancedLinks';
import { useAuth } from '../../context/AuthContext';
import { useBrainMode } from '../../context/BrainModeContext';
import { useAdvancedTools } from '../../context/AdvancedToolsContext';
import { ASSISTANT_MANAGEMENT_PATH } from '../../config/avatarMenuLinks';
import BrainTopBar from '../../components/BrainTopBar';
import './brain.css';

export default function AdvancedPage() {
  const { user } = useAuth() || {};
  const { onBrain } = useBrainMode();
  const { showAdvanced } = useAdvancedTools();
  const groups = advancedGroupsFor({
    pubkey: user && user.pubkey,
    words: WORDS.advancedPage,
    assistantManagementPath: ASSISTANT_MANAGEMENT_PATH,
  });

  return (
    <div className="bsp-page brain-page">
      {onBrain && <BrainTopBar current="advanced" />}
      <main className="brain-main">
        <h1 className="brain-heading">{WORDS.advancedPage.heading}</h1>
        {!showAdvanced ? (
          <section className="brain-advanced-locked">
            <p className="brain-advanced-off">{WORDS.advancedPage.offNotice}</p>
            <p><Link to="/settings" className="brain-advanced-link">{WORDS.nav.settings}</Link></p>
          </section>
        ) : (
          groups.map((group) => (
            <section key={group.key} className="brain-advanced-group">
              <h2 className="brain-advanced-group-heading">{group.heading}</h2>
              {group.items.length === 0 ? (
                <p className="brain-advanced-empty">{WORDS.advancedPage.emptyGroup}</p>
              ) : (
                <ul className="brain-advanced-list">
                  {group.items.map((item) => (
                    <li key={`${group.key}-${item.to}`} className="brain-advanced-item">
                      {item.external ? (
                        <a href={item.to} className="brain-advanced-link">{item.label}</a>
                      ) : (
                        <Link to={item.to} className="brain-advanced-link">{item.label}</Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))
        )}
      </main>
    </div>
  );
}
