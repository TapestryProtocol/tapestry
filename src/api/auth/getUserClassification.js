const { getConfigFromFile, getAdminPubkeys } = require('../../utils/config');
const CustomerManager = require('../../utils/customerManager');
// One main->delegate mapping for the whole instance (ADR author-scoped-inspection/0001).
// This file used to carry its own narrowed copy of getAssistantKeys; it now calls the shared one.
const { getAssistantPubkeyFor, getOwnAssistantPubkeyFor, isOwnKeySlotUnreadable } = require('../../utils/assistantKeys');

/**
 * Get user classification (owner/customer/regular user)
 * Returns the classification of the authenticated user, plus the caller's
 * server-side Assistant pubkey if one is provisioned.
 * to call: api/auth/user-classification
 */
async function handleGetUserClassification(req, res) {
    try {
        // Check if user is authenticated
        if (!req.session || !req.session.pubkey) {
            return res.json({
                success: true,
                classification: 'unauthenticated',
                pubkey: null,
                assistantPubkey: null,
                ownAssistantPubkey: null,
            });
        }

        const userPubkey = req.session.pubkey;
        const assistantPubkey = await getAssistantPubkeyFor(userPubkey);
        // The person's own Tapestry Assistant: the owner's own once they have asked, else the same key (ADR
        // owner-assistant/0003). assistantPubkey stays the key that does their work and duties, the SBA's for the owner.
        // A failure to read the owner's slot never fails the classification: the answer then names the work key twice.
        // The work key's pubkey is handed on, so for anyone but an owner who has asked no private key is read again.
        let ownAssistantPubkey = assistantPubkey;
        try {
            ownAssistantPubkey = (await getOwnAssistantPubkeyFor(userPubkey, { getAssistantPubkeyFor: async () => assistantPubkey || null })) || assistantPubkey;
        } catch {
            ownAssistantPubkey = assistantPubkey;
        }

        // Get owner pubkey from brainstorm.conf
        let ownerPubkey = getConfigFromFile('BRAINSTORM_OWNER_PUBKEY');

        // Check if user is the owner
        if (ownerPubkey && userPubkey === ownerPubkey) {
            // Before the ask only: whether the owner's key slot holds a file this instance can't read, so the screens
            // say so before the press (ADR owner-assistant/0005 decision 2). A failed check never fails the answer.
            let ownKeyUnreadable = false;
            if (ownAssistantPubkey === assistantPubkey) {
                try {
                    ownKeyUnreadable = (await isOwnKeySlotUnreadable(userPubkey)) === true;
                } catch {
                    ownKeyUnreadable = false;
                }
            }
            return res.json({
                success: true,
                classification: 'owner',
                pubkey: userPubkey,
                assistantPubkey,
                ownAssistantPubkey,
                ownKeyUnreadable,
            });
        }

        // Check if user is an admin
        const adminPubkeys = getAdminPubkeys();
        if (adminPubkeys.includes(userPubkey)) {
            return res.json({
                success: true,
                classification: 'admin',
                pubkey: userPubkey,
                assistantPubkey,
                ownAssistantPubkey,
            });
        }

        // Check if user is a customer using CustomerManager
        let customerStatus = null;
        try {
            const customerManager = new CustomerManager();
            await customerManager.initialize();

            // Get customer by pubkey
            const customer = await customerManager.getCustomer(userPubkey);

            if (customer && customer.status === 'active') {
                return res.json({
                    success: true,
                    classification: 'customer',
                    pubkey: userPubkey,
                    customerName: customer.name,
                    customerId: customer.id,
                    assistantPubkey,
                    ownAssistantPubkey,
                });
            }
            // A record that isn't active: a deactivated customer, told to ask the owner (ADR setup-create-account/0002 § 2).
            if (customer && typeof customer.status === 'string') customerStatus = customer.status;
        } catch (error) {
            console.error('Error checking customer status:', error);
        }

        // User is authenticated but not owner or customer. A guest also learns whether open sign-up is on,
        // so the Create your account page knows its state at sign-in (ADR setup-create-account/0002 § 2).
        return res.json({
            success: true,
            classification: 'guest',
            pubkey: userPubkey,
            assistantPubkey,
            ownAssistantPubkey,
            customerStatus,
            signUpOpen: isSignUpOpen(),
        });

    } catch (error) {
        console.error('Error in getUserClassification:', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to determine user classification'
        });
    }
}

/** Open only when the owner saved exactly true; a missing or malformed value is closed (ADR setup-create-account/0002 § 1). */
function isSignUpOpen() {
    try {
        const { getSettings } = require('../../config/settings');
        const settings = getSettings() || {};
        return !!(settings.signUp && settings.signUp.open === true);
    } catch (error) {
        console.error('Error reading the open sign-up setting:', error);
        return false;
    }
}

module.exports = { handleGetUserClassification };
