# Revenue desk

The Revenue desk at /revenue is an owner-only test workspace. The original Webume application and the hosted studio remain independently deployable. No real billing, payouts or subscription sales are enabled.

For buyer-initiated onboarding, see [Customer plans and the Sales desk](CUSTOMER-PLANS.md). A joined buyer can use their approved request to open the assigned test checkout when the owner’s sandbox is configured. Revenue reports and billing administration stay with the owner.

## Rehearse a package

1. Open /revenue?mode=sample. Choose **Run sample pilot** once. This creates Coastline Cartons in your sample workspace, approves the original fictional carton revision through the sample reviewer, settles a simulated invoice and grades three historical tickets.
2. Inspect the $500 test collection. Two confirmed uses produce $50 in author royalties. The third use consumed a match but earned no royalty. The $450 balance is before all other expenses. The starting records in the studio remain outside these totals.
3. Open **Royalties**. Simulate one $25 distribution and confirm it. Reopen the page to check persistence. Export the royalty list.
4. Open **Invoices**. Print the test invoice, then simulate a full refund. Review the $25 already distributed and the $25 now on hold. The negative $25 balance shows the unrecovered distribution. No reversal happens automatically.
5. Create a Team invoice, simulate payment and stop renewal. The package stays valid for the paid term. Check **Reports** for all owned organizations, the invoice register and CSV exports. Use **Organization desk** to review individual tickets.

Resetting Sample from the studio deletes all sample edits, including the rehearsal. Personal data remains separate.

## Commercial assumptions

| Package | Test price | Matched uses | Term |
| --- | ---: | ---: | --- |
| Pilot | $500 | 5 | 30 days |
| Team | $900 | 12 | Monthly |

Both are unvalidated proposals. Each confirmed matched ticket funds a $25 test royalty for the case author. Owner cases and [organization contributions](CONTRIBUTIONS.md) have separate credit records and test recipients. An approved license and current reviewer qualification remain necessary. Each organization has its own allowance across licenses. Opening the first invoice pauses new comparisons until payment or void. Without a package, existing organizations can rehearse as before. No past uses are billed retroactively. A rejected answer still consumes the matched clue. No match consumes zero. Expired packages cannot start new uses. A final previously authorized ticket can finish if the license is still valid and the payment is in good standing.

All amounts use integer USD cents. Gross is the original sum collected. Balance subtracts refunds, distributed royalties and ready royalties. Holds and prior distributions requiring review are shown separately. The displayed balance is a test cash calculation, not profit or recognized revenue. Monthly recurring counts only the latest non-void Team term when paid, unexpired, renewing and free of holds. Stripe test terms also require an active subscription status and a successful payment check within the last 24 hours. Stale checks leave historical collections intact. See the [Executive Command Center](EXECUTIVE-AUDIT.md) for the portfolio summary. Sample renewals are manual once the term expires. This build has no automatic invoice delivery.

## Stripe test adapter

See [Pilot access](PILOT-ACCESS.md) for connection checks and optional US Express test onboarding. Each contributor’s test account is assigned to their own application and needs verification before distribution.

The owner’s personal mode supports server-created Stripe Checkout sessions and separate test transfers for owner and contributor cases. Configure the following only through trusted server-side settings.

- STRIPE_TEST_SECRET_KEY must be a Stripe sandbox secret key. Live key prefixes are rejected.
- STRIPE_TEST_OWNER_ID is the hosted, authenticated subject allowed to operate the sandbox.
- WEBUME_BILLING_ORIGIN is the exact HTTPS application origin, without a path or trailing slash.
- STRIPE_TEST_DESTINATION is optional. It enables test transfers for the owner’s cases only. A contributor requires WEBUME_TEST_CONNECT=enabled and their own verified test destination. The owner’s account cannot be substituted.

Never commit values. Use fictional customer details and Stripe test data only. Set up and verify the test destination separately. Creating a local test invoice does not call Stripe. Use **Open Stripe test checkout** to initiate a hosted payment. After return, choose **Refresh Stripe status**. An arbitrary success URL cannot grant access. The server checks the stored session, invoice, reference, payment status, currency, amount and charge. It refreshes refunds and disputes on demand. New uses require the last test verification within 24 hours. Recheck before each distribution. A source charge and per-ticket transfer group support retry checks. Stripe test transfers move simulated balances between Stripe accounts. There is no bank payout.

See [Customer operations](CUSTOMER-OPERATIONS.md) for setup, renewal controls, payment holds and contributor checks. Use **Check payments now** or opt in to periodic checks while the selected Revenue desk is visible. The [Launch desk](LAUNCH.md) extends the same opt-in to due invoices and distribution checks across organizations. The private hosted pilot has no unattended trigger or webhook. A single consecutive paid renewal can be imported at a time. Nonconsecutive periods, prorations, multiple payment methods, exceptions and reversals require separate reconciliation. Local workspace erasure does not cancel a sandbox subscription or remove external records. Stop renewal and reconcile the sandbox before erasing local test data. The test environment uses the same studio limits and a maximum of 60 invoice records per organization.

## Verification boundaries

Run the checks in the root README of this app. The suite uses temporary D1, a simulated browser DOM, fixed test identities and locally mocked Stripe responses. No external balance or API key is required. Before a live release, complete sandbox testing with authorized accounts, an authenticated webhook service, recovery for network interruptions, unattended reconciliation and reversals, recipient onboarding, operational access controls, and review of contracts, tax treatment, retention and pricing. The current source deliberately rejects live keys and provides no live switch.

Reference endpoints include [Checkout Sessions](https://docs.stripe.com/api/checkout/sessions/create), [invoice payments](https://docs.stripe.com/api/invoice-payment/list), [subscription updates](https://docs.stripe.com/api/subscriptions/update), [transfer creation](https://docs.stripe.com/api/transfers/create) and [idempotent requests](https://docs.stripe.com/api/idempotent_requests).
