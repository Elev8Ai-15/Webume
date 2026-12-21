# Customer setup and billing checks

This owner-only pilot brings customer setup, subscription controls and contributor checks into the Revenue desk. Sample mode uses fictional records. Personal mode can store a test invoice without any payment integration. Live keys are rejected.

## Rehearse a customer

1. Open `/revenue?mode=sample&setup=1` inside the running app, or choose **Sample → Revenue → New customer**. Keep Atlas 40 so the existing sample case matches the reviewer’s qualification.
2. Select **Team**, confirm the fictional setup and choose **Create customer and invoice**. The organization, reader, reviewer and invoice save together. The first two checks are complete because Lee has joined and Nia is qualified. The open invoice grants no matches.
3. Choose **Review package → Simulate payment**. Return to **Overview** to see three of five checks complete. The dates on the invoice use UTC. A paid package still needs an active license.
4. Open **Invoices**. Stop renewal and confirm. The unused allowance stays available through the paid term. Resume before the term ends. Simulate a dispute, check the hold and resolve the dispute. Sample renewals require an explicit action after expiry. No charge occurs.
5. Under **Checks**, enable automatic checks. Review the latest result, simulate a destination check and reload the desk. The setting and results persist for this customer. Turn automatic checks off there at any time.
6. Under **Overview**, use **Manage team and licenses** to request an expert review of the Atlas 40 case. Follow the [organization walkthrough](PARTNERS.md) to approve the revision, issue a license and grade a funded ticket. The checklist reflects current access and the first funded review. For a prefilled example with two earned royalties, use **Run sample pilot** or select Coastline Cartons.

## Personal workspaces

The owner supplies a customer name, a process or model, two distinct authorized email addresses and a test package. The server derives the price and allowance. It rejects duplicate names within the workspace, the owner’s own address, invalid roles and stale edits. Each workspace holds up to 12 organizations.

The two seven-day invitations are internal records. The app sends no email and changes no site permissions. A separate person needs site access and a matching authenticated identity to join. The existing owner-only deployment cannot admit that second user. A reviewer also needs an independent qualification for the exact model. Payment never replaces the license or review.

## What gets checked

- **Check payments now** reviews up to three eligible Stripe test invoices per request, starting with the oldest check. An unpaid invoice needs a Checkout session first. The server reads provider records and verifies amounts, identities and paid periods. A return URL alone cannot activate a package.
- **Enable automatic checks** opts in one organization. With that customer's Revenue desk visible, pending sessions and failed checks become due after 15 minutes. Paid invoices become due after six hours or at an earlier Team term boundary. The page refreshes the queue on return and at intervals. Closing the page stops these foreground checks.
- A failed batch item preserves the last verified amounts, suspends the affected uses and transfers and leaves other invoices eligible for checking. Recheck after the provider issue is resolved. The last batch result and per-invoice exceptions are visible in **Checks**. A payment dispute or refund holds unpaid royalties and flags affected past transfers for manual recovery.
- **Contributor readiness** compares funded runs, accepted reviews, credits and transfers. Resolve discrepancies before distributing. The configured test destination must pass checks for submitted details, transfers, payouts and outstanding requirements. Only the result flags and time are saved from this inspection. Every new Stripe test transfer needs a fresh check and explicit confirmation. A retry first looks for a matching transfer. Owner cases use the configured destination. [Contributor cases](CONTRIBUTIONS.md) use the verified test account linked to each application. There is no automatic transfer, reversal or bank payout.

## Optional scheduled worker

The hosted pilot has no scheduled trigger, webhook or connected Stripe credentials. For a separately managed private Worker, configure the [Stripe test settings](REVENUE.md), a D1 binding named DB, a scheduled trigger such as `*/15 * * * *` and `WEBUME_TEST_RECONCILE=enabled`. Only the configured test owner's personal workspace and opted-in organizations are eligible. Each invocation checks at most three due invoices or previous distributions overall, prioritizing the earliest due records. The [Launch desk](LAUNCH.md) shows the latest completed background batch separately from manual and foreground checks. It sends read requests only, then saves the results with the existing workspace version check. If a concurrent save wins, the next invocation can retry.

## Verification

Run `npm run verify` in the app directory. Coverage includes setup and membership isolation, renewal changes and retries, holds, refunds, ledger mismatches, destination checks, automatic check preferences across reloads, scheduled checks against temporary D1 and an unconfigured event in the compiled Worker. Payment tests use local provider fixtures. An authenticated provider sandbox run and an actual scheduled deployment remain separate release checks.
