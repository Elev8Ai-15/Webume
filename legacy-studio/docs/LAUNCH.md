# Pilot launch desk

Use **Launch desk** from the studio, Pilot access or Revenue. Pick an organization to see seven current checks. A passing score covers a test pilot only. Hosting access, verified human identities and authorization for live billing remain separate.

## Rehearse a failed transfer check

1. Open `/launch?mode=sample` and select **Start pilot drill**. If the drill already exists, choose **Cedar Supply**. This exercise uses one organization slot and creates no external records.
2. The fictional contributor has one $25 test distribution. A simulated check failed after it was recorded. Six checks pass and $25 appears under review. The saved distribution blocks a second transfer for that comparison.
3. Choose **Run reconciliation**. Webume checks the invoice and the recorded distribution. In a fresh exercise the result is two checked, zero failed and seven of seven checks passed. Reopen the page to confirm the saved result.
4. Choose **Simulate a failed check** to repeat. **Open revenue desk** shows the same royalty under **Royalties**. **Manage registration links** opens the same organization in Pilot access.

Changes to this organization, a refund or expired credentials can change the score. Use the checklist to resolve remaining items. The exercise leaves other organizations and the personal workspace alone.

## Prepare a controlled test

| Check | Evidence and next action |
| --- | --- |
| Controlled access | Resume the organization, close general registration and review pending requests. Named links may remain outstanding. |
| Reader and reviewer | Confirm an active reader and a qualified reviewer for the relevant process. See [Organizations](PARTNERS.md). |
| Licensed expertise | A qualified reviewer has approved a case, the owner has issued a license and at least one use remains. |
| Sandbox connection | Check the test connection in the last 24 hours. An unsuccessful check in Launch clears its earlier success. |
| Funded package | The latest non-void invoice must support a current funded use. Confirm sandbox payment on the server. |
| Royalty destination | Verify recipients for active licenses. In Personal, refresh recipient checks within 24 hours. Contributor routing needs its own verified test account. |
| Reconciliation | Verify eligible payment and transfer records within 24 hours. Review holds, disputes and any disagreement between credits and distributions. |

In Personal, follow [Pilot access](PILOT-ACCESS.md) for named links, [Revenue](REVENUE.md) for server settings and [Contributions](CONTRIBUTIONS.md) for author controls. The active hosted deployment is owner-only. It has no Stripe test credentials or unattended trigger. The app never sends an email or grants site access.

## Reconciliation behavior

**Run reconciliation** checks up to three records for the selected organization, starting with the oldest verification attempts. Run again for larger queues. **Automatic checks for this team** shares its opt-in with Revenue. While the Launch desk is visible, it checks due records across all opted-in organizations on return and at 15-minute intervals. It drains a backlog in batches of three. Pending checkouts and failed records become eligible after 15 minutes. Paid charges and previously checked distributions normally become eligible after six hours. Turning checks off preserves past results.

A manual check may run before the automatic retry time. Each provider operation during reconciliation is a read. The server verifies the test transfer ID, USD amount, recipient, source charge, comparison group and absence of partial or full reversal. It never initiates or repeats a transfer. A failed check preserves the last successful record, flags recovery for both owner and contributor, and blocks more distributions for the affected organization until reconciled. Do not replace a missing provider record with a new transfer.

The signed-in route derives the workspace from the site identity. Its response contains a checklist, counts and timestamps. It excludes ticket content, account emails, access codes, provider references, balances and credentials. Updates use the shared version guard. Refresh on a conflict. The optional scheduled Worker uses the same queue and records a separate timestamp only after processing work. Enabling a setting does not install a scheduler.

## Release checks

Run `npm run verify` inside the app. The suite uses temporary D1, separate test identities and local Stripe fixtures. It covers simultaneous applications, cancelled and expired links, role mismatches, stale writes, transfers, reversals, recovery and batch limits.

Before admitting other users, test the deployment with specifically authorized accounts. Use an owner, reader, independent reviewer and contributor. Confirm the wrong signed-in address cannot open a reserved link, then submit with the intended account. Exercise Checkout and the test recipient flow using a configured Stripe sandbox. Confirm the transfer against its source and test a reversal. Recheck the ledger from both sides. Verify an unattended run separately on an environment with a configured trigger. These external checks remain outstanding.
