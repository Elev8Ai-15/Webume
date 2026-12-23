# Webume Legacy Studio · Phase 17

**Executive Command Center and end-to-end cleanup audit**
December 23, 2026 · Private pilot · Test payments only

## Open the dashboard

Choose **Executive Command Center** in the studio overview. The dashboard reads the signed-in owner's selected workspace. Personal is read-only here. An organization link opens the corresponding desk with the same workspace selected. Access and edit checks still run in the destination desk.

In Sample, **Add sample customers** saves the listed examples together. It reuses the existing walkthroughs and skips organizations and requests already present. The original approved examples, remaining storage and the 12-organization limit determine which additions are available. No sample action calls a payment provider, invites a person or sends a message.

1. Inspect **Collections**. Change the range and select a bar to see the amount and count for the interval. Seven days uses daily bars, 30 days uses three-day bars and 90 days uses ten-day bars. The last bar includes today through the snapshot time. The comparison ends at the same UTC time in the prior period.
2. Open **Reconcile royalty transfer** in the action queue for Cedar Supply. Select **Run reconciliation** in Launch. Return to the dashboard and refresh. In a fresh walkthrough the transfer alert clears without a second distribution. Other readiness checks can remain open.
3. Filter **Organizations** by repeat customers and open Orchard Paper in Renewals. Search for Bayline Packaging and open Retention to review the outstanding reader request. Account filters affect only the organization list.
4. Choose **Export summary** for a CSV of the portfolio and selected chart. The export excludes organization names, case material, notes, contact details, member and invoice identifiers, provider references and interview text. It still contains business figures. Treat it as private.

## How to read the numbers

Each refresh loads a single owner revision. The dashboard calculates its results from the saved organizations, invoices, sales requests, follow-ups and credited reviews. There is no separate analytics database or background polling. The chart covers gross payments only. Other figures show lifetime activity or status at the displayed time.

| Measure | Definition |
| --- | --- |
| Collections | Original paid invoice amounts in USD. Refunds are separate because historical invoice records lack a reliable refund date. |
| Monthly recurring | Latest non-void, paid Team term still within its dates and renewing. Excludes stops, disputes, refund holds and failed checks. Stripe test records require active status and verification less than 24 hours old. A paused workspace does not itself cancel a subscription. |
| Acquisition | Sales desk requests by source. Conversion uses first orders funded without holds divided by submitted requests. Directly onboarded accounts and renewals do not add sales leads. |
| Repeat customers | Organizations with two or more qualifying paid terms. This count describes purchase history. There is no estimate of cohort churn. |
| Performance | Billed matches, grades and confirmed credits across organizations. Unbilled practice in the owner's personal knowledge vault stays separate. |
| Royalties | Owner and contributor awards by payee. Recovery review is a subset of amounts already distributed. A held, unpaid credit stays separate from ready credits. |
| Before other costs | Gross collections less refunds, distributed royalties and ready credits. The result excludes other expenses and cannot establish profit. |
| Queue | Resolve payment, transfer or access blocks first, then review pending requests and plan follow-ups. The count is actions. A customer can have several actions. |

## Reconciliation on a fresh fictional workspace

| Check | Expected and observed |
| --- | ---: |
| Organizations with qualifying payments | 4 |
| Gross collections over 7 / 30 / 90 days | $900 / $2,400 / $2,900 |
| Lifetime collections | $2,900 |
| Monthly recurring | $900 |
| First orders from Sales | 1 for $500 |
| Repeat customers | 1 |
| Graded / confirmed uses | 7 / 5 |
| Owner / contributor credits | $100 / $25 |
| Distributed / ready | $25 / $100 |
| Before other costs, before and after reconciliation | $2,775 |

## Audit findings and corrections

| Reproduced issue | Correction and regression coverage |
| --- | --- |
| A stale Team payment still counted for $900 monthly. | A single freshness rule now covers billing, customer plans, activation, the marketplace and renewals. A test on the 24-hour boundary drops the monthly figure to zero and retains the payment history. Future-dated verification also fails. |
| The original Pilot could go stale between invoicing and opening renewal checkout. | The current proposal reports a hold and explains the owner's next action. The server blocks checkout and preserves the ability to check a session already in progress. |
| The provider fixture reused the same session identifier on a second invoice. | Reject a duplicate checkout session within the organization before accepting it. A separate fixture verifies that a distinct session settles normally. The existing charge duplication check remains in place. |
| Revenue counted a reader request after the report expired. | Revenue and Retention share the live request list. Assigning a request removes it from the waiting count. Its scheduled task stays visible when due. Paused and expired reports no longer appear as live. |
| A test had the buyer acting twelve hours before provider confirmation. Another placed a prior Team term behind an older Pilot. | Use the same test clock for the three-account purchase and preserve newest-first invoice order. Keep the strict payment and term checks. |

## Verification

The audit covers Legacy Studio, its Worker, its database operations and its integration boundaries. It excludes the separate original application at the repository root.

The final `npm run verify` completed on Node 24.24.0. All 108 tests passed with zero failures, cancellations or skips.

| Check | Result |
| --- | --- |
| ESLint and strict TypeScript, including unused symbols | Passed with zero lint warnings |
| Domain, authorization, lifecycle and temporary D1 tests | 93 passed |
| Production build and compiled Worker integration | Build succeeded and 2 tests passed |
| Rendered route coverage | 13 pages in Sample and Personal, 26 successful HTML responses with a main region |
| React journey and simulated voice lifecycle | 13 tests passed, including 12 voice and transcript tests |
| Scripted user actions | 259 distinct control labels, 144 successful writes across 78 command names |
| Dependency consistency | All 49 direct packages matched the lockfile, and npm ls completed successfully |

The scripted journey used a simulated DOM backed by the compiled Worker and disposable D1. It covered profile and employer view, interview capture, career stories, vault review, matching, organizations, marketplace, access, pilot reports, sales, activation, billing, retention, renewals and the executive dashboard. The counts are observed interactions. They do not prove exhaustive coverage of every control combination. Checks include stale versions, concurrent requests, denied role changes, cross-account isolation, privacy of exports and reloading after writes.

A separate desktop Chrome preview check opened the dashboard from Overview, added fictional customers, selected a seven-day bar and searched for Bayline. It then followed Cedar Supply to Launch, checked two records with zero failures, returned and confirmed the alert was gone while collections and balance stayed unchanged.

## Remaining limits

- Access remains owner-only. Multiple roles used synthetic identities in temporary storage. No hosted customer data was changed during the audit.
- Stripe responses, checkout, transfers, microphone behavior and voice calls used simulations or local fixtures. No live charges, payouts, paid calls or invitations occurred. The pronunciation test checks the Webume / web-oo-may wording and captions. Listening quality still requires a real call.
- The build warns that the on-demand LiveKit client is approximately 614 kB minified before compression. It remains dynamically imported for voice use. Browser QA was on desktop. Physical phones and real network latency remain unverified.
- Lockfile agreement checks installed versions. It does not assess newly published dependency advisories. This review did not include a penetration test, production load testing or a third-party accessibility certification.

For a repeat run, execute `npm run verify` inside the studio package with its locked dependencies installed. The test harness provisions temporary databases. No production credentials are necessary.
