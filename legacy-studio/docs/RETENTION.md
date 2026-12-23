# Customer retention

Use **Customer retention** in the overview, or open the same customer from Sales, Revenue, the first match guide or an active pilot report. The desk shows organizations you own that have an invoice, a follow-up or an active request. The existing site stays private. All payments are test transactions.

## Try a five-day countdown

1. In Sample open `/retention?mode=sample` and choose **Start retention sample**. This adds Bayline Packaging once to your sample workspace. It needs an available customer slot and the approved original carton case.
2. Inspect three matches against a five-use Pilot. Two clues were confirmed useful. The fictional reader asked for another review. Open **Outcomes** to see why none of the three examples supports a paired time comparison.
3. Choose **Follow-ups → Plan follow-up**. Choose a date, save the private note and refresh. The request moves into the task queue. Reschedule with **Edit date or note**.
4. Choose **Record outcome**. Record interest and check **Term history**. The customer still has one paid term. Open **Completed follow-ups** to see the decision. Reopening clears that task’s outcome.
5. Open Revenue to review the simulated invoice. A Pilot ends automatically. A Team renewal setting can be changed separately in Revenue. The retention desk sends no messages, creates no calendar events and never initiates a charge or a subscription change.

## Continue to a proposal

Select **Review next term** on an eligible Pilot to open [Renewals](RENEWALS.md). A follow-up note or expression of interest never authorizes payment. Existing proposals reopen through **Review renewal**. The repeat count updates from the invoice ledger after a verified payment.

## How to read the desk

- **Due or waiting** counts tasks due by today in UTC, unavailable linked tasks needing review and active requests with no task. A customer can contribute several items. Selecting the tile shows matching customers.
- **Ending in 7 days** counts unexpired paid terms on the latest non-void invoice with seven days or less remaining and no payment hold. The desk checks the exact time at refresh. Dates use UTC.
- **Repeat customers** have at least two eligible paid invoices in the same organization, including a second Pilot or a Team renewal. A refund of any size, dispute, void or failed check excludes that invoice. An unpaid invoice, renewal setting or stated intention contributes nothing. This is a customer count. It does not measure a cohort renewal rate.
- Billing problems and pauses come first, followed by tasks needing attention and approaching term ends. Guidance considers setup, open grades, license coverage, a week without a match, one remaining use and the most recent stated decision on that invoice. These are operating rules. They do not predict churn.
- Usage and outcomes cover matches on the latest non-void invoice. Unmatched attempts consume no use. An accepted review requires a correct assisted answer with a material clue. Paired time differences use only reviews where the usual answer was also correct. A negative median means the assisted reviews took longer. Timing is self-reported. Financial savings cannot be inferred. [Pilot reports](PILOT-REPORTS.md) cover each reader’s broader history.

## Storage and privacy

The server derives the owner from the signed-in account, keeps Sample and Personal separate and checks the workspace version on each change. An outdated tab must reload. Tasks live with the existing organization in D1. There is no new schema or background job. Refresh to get current status. A development preview without identity uses temporary tab storage for Sample only.

Each organization can hold 60 tasks including closed items. Use 3–300 characters per note and omit sensitive details. A date must be today or within the next 365 days. A reader request can generate only one task. Its date must fall within the remaining report access window. Check the exact UTC cutoff on the form. Closing it preserves its original report receipt. When report access expires, is withdrawn or is paused, the desk hides the linked reader address. An unavailable task can only be closed without contact. Access can also end when a member is removed.

**Export all customers** writes one row per listed customer, including accounts outside the active filter. Use the invoice reference to cross-check Revenue. The CSV excludes names, addresses, private notes and ticket text. Treat it as internal because invoice references can be linked to customer records. An owner’s full private backup can include notes.

Run `npm run verify` in the studio directory for domain, database, compiled route, UI and voice regression checks.
