# First match guide

The guide at `/activate` follows an approved sales request from its original test invoice to the assigned buyer’s first in-scope match, an independent decision and an optional reader report. The [Sales desk](CUSTOMER-PLANS.md), approved customer view and [Organization desk](PARTNERS.md) link to the same saved work.

## Run the sample

1. Open `/activate?mode=sample` and choose **Start retail walkthrough**. This creates a fictional Willow Retail request, two sample seats and one simulated $500 Pilot payment in Sample. No provider is called. The request counts in the sample Sales desk. An existing Alex request resumes at its current stage. If Alex already has an unpaid order, open Alex’s plans and simulate payment there.
2. As owner, inspect the inventory revision and confirm the sharing permission. Choose **Request expert review**. The original retail case must still be eligible. Another approved team, including Morgan’s Atlas 40 request, can use the same guide.
3. Switch to reviewer. Check the evidence, decide whether the case is suitable and choose **Record review**. A returned case needs owner attention. For an approval, switch back to the owner, check the fictional terms and choose **Activate license**.
4. Switch to reader. Check the historical observations and the usual answer. Choose **Lock baseline and match**. An unmatched attempt uses no allowance and can be retried with a new reference. A successful match consumes one use. Reloading the open ticket does not use another. Read the clue and its limits before choosing **Lock assisted answer**.
5. Switch to reviewer. Compare the two answers against the fictional closed record. Record both judgments and the reasoning. The prefilled entries illustrate one possible review. Revise them when you change an answer.
6. Switch to owner. Check the result, preview the broader report and choose **Share pilot report** only if authorized. Switch to reader and open the report. The reader can save a copy or acknowledge receipt and request a follow-up. The owner can withdraw it. No email is sent.

The guide saves each submitted step. Unsubmitted text is local to the form. Sample role switching represents multiple fictional participants played by one person. Reopening the guide restores the next task. Clearing Sample in the studio clears all sample edits.

## Read the result

The owner sees the first matching ticket for the request’s original reader, process and first invoice. A confirmed clue means the reviewer judged the assisted answer correct and the clue material. A declined grade still counts as reviewed. Time is compared only when the usual answer was correct and the assisted answer passed both checks. Positive differences mean fewer self-reported minutes. A single sequential exercise cannot establish financial savings or general accuracy.

The [private report](PILOT-REPORTS.md) covers that reader’s entire history on the team, including other package terms. The owner must authorize the snapshot. An earlier report does not silently change when another ticket is graded. Withdraw it before sharing a new report. A saved copy cannot be recalled. Sales metrics count each funded request once per stage across the entire first invoice and exclude voids, refunds, disputes and failed checks.

## After the report

When a reader requests another review, the owner can use **Manage follow-ups** to schedule a private task. [Customer retention](RETENTION.md) shows outcomes for the latest invoice and the history of paid terms.

## Personal mode and verification

The host remains owner-only. A real group would need separately authorized site access. Personal mode uses distinct signed-in accounts. The owner checks reviewer qualifications and the agreement. A reader and reviewer see only their authorized actions. Start the guide from the approved organization. Use **Refresh guide** after another person makes a change.

The server derives progress from the current request, original invoice, memberships, source revision, license, ticket, score and report. The guide uses the existing versioned D1 transactions. It cannot create a Personal purchase or change site permissions. New guided matches require a current funded first invoice, an eligible license and the assigned reader. A locked ticket can finish after consuming the last allowed use, subject to continued access. A pause, refund, lost qualification, revoked license or withdrawn source blocks unfinished work. Use the regular organization tools for another ticket or a later package.

Run `npm run verify` in the studio directory. Checks include concurrent submissions, a reload during an open ticket, no-match retries, report withdrawal, negative and withheld timing results, role isolation, payment freshness and refund exclusions. Personal tests use separate synthetic identities and mock provider responses. The current release has no live billing or automatic payouts.
