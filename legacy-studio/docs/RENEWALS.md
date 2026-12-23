# Renewals

Open **Renewals** in the overview, or use **Review next term** for a customer in [Retention](RETENTION.md). The current site is owner-only. This release uses fictional sample payments or the existing owner-configured Stripe test connection. No screen sends email, grants site access or enables live charges.

## Walk through a completed Pilot

1. Open `/renewals?mode=sample` and select **Start renewal walkthrough**. This creates Juniper Cartons, a completed fictional $500 Pilot with three reviews and two useful clues. The existing case license has its own remaining uses and expiry. This sample needs the original approved carton case and one available organization slot.
2. As the owner, select the joined customer and choose another Pilot ($500 once, five matches over 30 days) or Team ($900 monthly, twelve matches per month). All prices are test amounts in USD. Confirm the selection and choose **Save proposal**.
3. Select **Review as customer**. Review the terms and choose **Approve proposal**, or decline. Approval records an intention to proceed. The customer must separately choose **Create test invoice**.
4. Check the amount and renewal terms. Confirm and choose **Simulate renewal payment**. The ledger updates and access is checked again. **Continue to reader desk** opens the same organization. On Team, try **Stop monthly renewal**. This preserves the funded term. Further monthly cycles in Sample have to be simulated manually in Revenue.
5. Select **Return to owner**. Check proposal history, the invoice reference and **Paid terms**. Reload and open **Retention desk** to check Repeat customers. A later refund, dispute or failed check removes the invoice from qualifying totals.

## Term and authorization rules

- The owner selects an existing, joined reader authorized to make the decision. The organization and reader account determine who can act. The URL carries an organization reference. It grants no access on its own. A Personal customer needs their own account and authorized site access. A customer can open an assigned proposal through the organization desk or the associated plan request. Only Sample allows role switching.
- An offer can follow a paid Pilot during its last seven days, after expiry or when all matches are used. The latest term must be free of holds. A recorded decision against another term blocks new proposals. Existing Team subscriptions stay in [Revenue](REVENUE.md).
- Only one offer can reserve a term. The server fixes the price and allowance and checks both again before checkout. The offer reserves the next invoice for 14 days. Approval and invoice creation both have to occur within this window. The current entitlement continues unchanged until it expires or is used up. No automatic invoice or charge starts when time passes.
- The owner can withdraw and the customer can decline or cancel before checkout begins. This also voids any linked unpaid invoice without a checkout session. Once a test session exists, return to it or refresh its status. A provider-confirmed expired session voids the invoice. A new offer needs a new approval.
- The customer must hold an active reader seat. Opening an invoice or checkout also requires a current case license. If the original Pilot verification reaches 24 hours before the customer opens or returns to test checkout, the owner must refresh that Pilot in Revenue. A started session can still be checked for a provider result. Each test checkout session must be unique within its organization. Payment never renews a license, expands its use limit, assigns a reviewer or restores a revoked permission. Access requires a funded current term and an active license. Every ticket still passes the existing matching and licensing checks.
- The desk keeps up to 60 proposals per organization and shares the 60-invoice limit. Owner history and private follow-up notes stay out of the customer response. Submitted actions persist in the existing organization record with a version check. Stale tabs must reload. The development fallback for unsigned Sample uses tab storage.

## Testing with a provider

Personal checkout uses the owning workspace’s existing test settings. The assigned customer opens the Stripe test page. On returning, select **Refresh test payment**. A browser redirect cannot unlock a match. The existing verification path checks the provider session, amount, charge and any subscription invoice before recording payment. Payment and refund states can also be reconciled through Revenue. A failed check suspends clearance until a successful retry. The customer can stop renewal on their linked Team subscription, including a later cycle. A different subscription remains separate.

Run `npm run verify` in the studio directory. The suite uses temporary D1 databases, signed-in test identities, simulated provider responses and a compiled Worker. Separate live-account testing would require authorized customer access and configured test credentials.
