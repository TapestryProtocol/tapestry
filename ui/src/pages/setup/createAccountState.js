import { mayCreateAssistant } from '../../config/avatarMenuLinks.js';

/**
 * Which state the Create your account page is in (setup-create-account #1, ADR setup-create-account/0001
 * § Decision 1). Pure: it reads only what sign-in already knows, so the page never waits on
 * /api/setup/status for step 1.
 *
 * The order is the decision:
 *   - holding an Assistant wins over the role, so a guest who kept one (an inactive customer) is done;
 *   - the owner is checked before mayCreateAssistant, so an owner whose Assistant key is missing is never
 *     offered provisioning (ADR assistant-profile/0004 sub-decision 4).
 * Who may create one is mayCreateAssistant's to say, not this file's.
 *
 * Story 2 (ADR setup-create-account/0002 § 4) adds two guest rows before the last:
 *   - a guest whose customer record isn't active is "deactivated", whatever the switch says, so a
 *     deactivated customer is never offered sign-up;
 *   - a guest may sign up only when the sign-in answer says signUpOpen exactly true.
 *
 * Owner-assistant #5 (ADR owner-assistant/0005 decision 6) adds 'owner-before-ask' right after 'signed-out': the
 * owner before the ask (or with a key slot that can't be read), whom the instance's Second Brain Assistant acts for,
 * is offered a Tapestry Assistant of their own. After the ask mayCreateAssistant is false, so the owner is 'done'.
 *
 * @param {?{ classification?: string, assistantPubkey?: ?string, ownAssistantPubkey?: ?string, customerStatus?: ?string, signUpOpen?: boolean }} user
 *   AuthContext's user, or null
 * @param {boolean} authLoading  AuthContext's `loading`
 * @returns {'checking'|'signed-out'|'owner-before-ask'|'done'|'owner-key-missing'|'may-create'|'deactivated'|'may-sign-up'|'guest'}
 */
export function createAccountState(user, authLoading) {
  if (authLoading) return 'checking';
  if (!user) return 'signed-out';
  if (user.classification === 'owner' && mayCreateAssistant(user)) return 'owner-before-ask';
  if ((user.ownAssistantPubkey || user.assistantPubkey)) return 'done';
  if (user.classification === 'owner') return 'owner-key-missing';
  if (mayCreateAssistant(user)) return 'may-create';
  if (typeof user.customerStatus === 'string' && user.customerStatus !== 'active') return 'deactivated';
  if (user.signUpOpen === true) return 'may-sign-up';
  return 'guest';
}
