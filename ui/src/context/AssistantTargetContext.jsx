import { createContext, useContext } from 'react';
import { useAuth } from './AuthContext';
import { ASSISTANT_MANAGEMENT_PATH, MY_ASSISTANT_PATH } from '../config/avatarMenuLinks';

/**
 * Which assistant the My Assistant panels and the profile editor act on (owner-assistant #4, ADR owner-assistant/0004
 * decision 3): its endpoints, its pubkey, whether there is one, and where links to its other sections lead.
 *
 * With no provider it is the person's own — today's /api/assistant/ endpoints, user.ownAssistantPubkey (falling back
 * to user.assistantPubkey, ADR owner-assistant/0003) and the My Assistant pages' paths. The SBA's Settings page
 * (ui/src/pages/settings/SbaSettings.jsx) provides the SBA's instead: its /api/sba/ endpoints and its own sections.
 *
 *   { which: 'own' | 'sba', api: { status, publishProfile, outboxRelays, dutyMenu, selfMap }, assistantPubkey,
 *     hasAssistant, paths: { dutyMenu, editProfile } }
 */
const AssistantTargetContext = createContext(null);

const OWN_API = Object.freeze({
  status: '/api/assistant/status',
  publishProfile: '/api/assistant/publish-profile',
  outboxRelays: '/api/assistant/outbox-relays/publish',
  dutyMenu: '/api/assistant/duty-menu/publish',
  selfMap: '/api/assistant/self-map',
});
const OWN_PATHS = Object.freeze({ dutyMenu: `${ASSISTANT_MANAGEMENT_PATH}/duty-menu`, editProfile: MY_ASSISTANT_PATH });

export function AssistantTargetProvider({ value, children }) {
  return <AssistantTargetContext.Provider value={value}>{children}</AssistantTargetContext.Provider>;
}

/** The provided target, else the person's own. */
export function useAssistantTarget() {
  const provided = useContext(AssistantTargetContext);
  const { user } = useAuth();
  if (provided) return provided;
  const assistantPubkey = (user?.ownAssistantPubkey || user?.assistantPubkey) || null;
  return { which: 'own', api: OWN_API, assistantPubkey, hasAssistant: !!assistantPubkey, paths: OWN_PATHS };
}
