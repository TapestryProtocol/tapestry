import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useConfig } from '../../context/ConfigContext';
import { AssistantAttentionProvider } from '../../context/AssistantAttentionContext';
import { AssistantTargetProvider } from '../../context/AssistantTargetContext';
import AssistantProfileEditor from '../../components/AssistantProfileEditor';
import { ProfileChecklistPanel } from '../assistant/ProfileChecklist';
import { OutboxRelaysPanel } from '../assistant/OutboxRelays';
import { DutyMenuPanel } from '../assistant/DutyMenu';
import { TreasureMapPanel } from '../assistant/AssistantTreasureMap';

/**
 * Settings → Second Brain Assistant: the owner manages the instance's own assistant's events — its profile, relay
 * list, Duty Menu and self-Map — with My Assistant's own panels and editor (owner-assistant #4, ADR owner-assistant/0004
 * decisions 3 and 4). The Settings page mounts it only for the owner.
 *
 * Its assistant target is the SBA's: the owner-only /api/sba/ routes, which sign as the SBA whatever the request says,
 * and the SBA's pubkey, read at runtime from useConfig() (never typed in: it differs on every deployment). A second
 * attention provider asks /api/sba/attention, so inside this page the panels read the SBA's answer. Links that lead to
 * another My Assistant page lead to this page's own sections instead.
 */
const SBA_API = Object.freeze({
  status: '/api/sba/status',
  publishProfile: '/api/sba/publish-profile',
  outboxRelays: '/api/sba/outbox-relays/publish',
  dutyMenu: '/api/sba/duty-menu/publish',
  selfMap: '/api/sba/self-map',
});
const SECTION_IDS = Object.freeze({ editor: 'sba-profile-editor', dutyMenu: 'sba-duty-menu' });
const SBA_PATHS = Object.freeze({ dutyMenu: `#${SECTION_IDS.dutyMenu}`, editProfile: `#${SECTION_IDS.editor}` });

export default function SbaSettings() {
  const { user } = useAuth();
  const { taPubkey } = useConfig();
  const { hash } = useLocation();
  const target = useMemo(() => ({
    which: 'sba', api: SBA_API, assistantPubkey: taPubkey, hasAssistant: !!taPubkey, paths: SBA_PATHS,
  }), [taPubkey]);

  // A link to one of this page's sections scrolls to it.
  useEffect(() => {
    const el = hash ? document.getElementById(hash.slice(1)) : null;
    if (el) el.scrollIntoView();
  }, [hash]);

  return (
    <div className="settings-section">
      <h2>🧠 Second Brain Assistant</h2>
      <p className="settings-hint">
        This instance's own assistant, apart from any Tapestry Assistant of your own. What you publish here is signed
        by its key.
      </p>
      <p className="settings-hint">Pubkey: <code>{taPubkey || '…'}</code></p>

      <AssistantAttentionProvider endpoint="/api/sba/attention" assistantPubkey={taPubkey}>
        <AssistantTargetProvider value={target}>
          <h3>Profile</h3>
          <ProfileChecklistPanel />
          <div id={SECTION_IDS.editor}>
            <AssistantProfileEditor customerPubkey={user.pubkey} />
          </div>
          <h3>Outbox Relays</h3>
          <OutboxRelaysPanel />
          <h3 id={SECTION_IDS.dutyMenu}>Duty Menu</h3>
          <DutyMenuPanel />
          <h3>Self-Map</h3>
          <TreasureMapPanel />
        </AssistantTargetProvider>
      </AssistantAttentionProvider>
    </div>
  );
}
