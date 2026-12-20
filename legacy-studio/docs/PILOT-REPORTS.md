# Private pilot reports

The organization owner can give a single reader a dated summary of their past comparisons, with a checklist based on the results. No one receives a report automatically. The hosted studio remains owner-only. To see both sides, use Sample.

## Rehearse the handoff

1. Open **Revenue** in Sample. Choose **Run sample pilot** once, or select **Coastline Cartons** if the rehearsal already exists. The sample requires its original approved carton case.
2. From Overview, choose **Prepare a private pilot report**. You can also open **Organizations**, select the team and choose **Pilot reports**. The Marketplace links to the same desk.
3. Check the reader and preview. In a fresh Coastline sample, three tickets were reviewed. The usual answer was correct on zero of three. The assisted answer was correct and the clue made a difference on two of three. None passed both review standards, so the report shows no time comparison.
4. Check the authorization box and choose **Share pilot report**. Select **Switch to reader** or choose that reader under Sample role. Open the report and try **Save offline report** or **Print or save PDF**. Use the browser’s print settings to omit browser headers and footers if you need to exclude the page address.
5. Optionally select the follow-up checkbox and choose **Acknowledge report**. Return to the owner and open **Pilot reports**. The acknowledgment and any follow-up request appear here. In Activity the owner can see when the response was recorded. A follow-up is an expression of interest. It creates no order, payment or email.
6. Choose **Withdraw report** and confirm. Returning to the reader and refreshing should remove access. You can share a new snapshot later. A downloaded copy cannot be withdrawn.

## How to read a report

The scope is the reader’s complete history in one organization at sharing time. It can span multiple package terms. The owner sees the recipient address in the controls. The report itself contains counts, timing summaries, the date, a sample designation when applicable, and guidance based on those results. It excludes email, customer and organization names, ticket references, narratives, interviews, license terms, billing and reviewer notes. The owner’s ordinary ticket and activity exports have different privacy boundaries.

- Submitted equals reviewed plus no match plus ungraded. A match lacking a final decision is ungraded, including when its license or access has ended. No match means no clue was given. It is not a grade.
- Both review counts use all graded matches as their denominator. Reviewers assess the original answer for correctness. For the assisted answer they must also find the clue material. A negative decision does not distinguish an incorrect answer from an unhelpful clue. Subtracting the counts cannot establish an accuracy improvement.
- Only tickets that passed both checks contribute to timing. Each time column is its own median. For each pair the server also subtracts assisted minutes from usual minutes, then takes the median of those differences. These two calculations can yield different numbers. A negative difference means the assisted review took longer. Without qualifying pairs the report withholds the time comparison.
- One reader supplies both answers in sequence. The exercise does not meet the independent two-reader protocol in [the pilot plan](PLAN.md). Times are self-reported. The checklist is a prompt for a human review of past work. No savings, field accuracy, new sale or live operational advice can be inferred from this rehearsal.

## Controls and storage

Reports use the existing authenticated organization endpoint and D1 transaction. The server computes the totals from stored runs. All writes carry the workspace revision. Sharing requires an active organization, a joined reader, explicit owner confirmation and at least one graded or unmatched ticket. Stale writes fail. The report is a snapshot. Later decisions update the owner’s preview without rewriting the reader’s copy.

There is one report slot per joined reader. Readers have 30 days to view or acknowledge their own copy and can acknowledge only once. Pausing suspends access. Removal clears the reader’s copy. The owner may withdraw even during a pause. After expiry, the previous snapshot remains in owner storage until replaced, removed or erased. The activity record survives withdrawal. No new database tables, credentials, notifications or permissions are needed. Real collaboration would require separately authorized site access in addition to membership.

The in-app open, print and save actions recheck access with the server. A failed check blocks that action. Revoking access cannot take back information already displayed, printed or downloaded. The portable HTML file is self-contained and has no script, tracking or external assets. Protect the downloaded file as a private document.

## Verification

Run `npm run verify` in this app. Tests cover medians with faster, unchanged and slower pairs, no-match and ungraded isolation, stale revisions, second readers, reviewers, removal, pauses, expiry, one-time acknowledgments and report replacement. The simulated browser journey uses a compiled Worker and temporary D1, checks the portable HTML, and tries to save an open report after another request withdraws it. The print test checks the dialog position and print invocation. Actual PDF pagination, device rendering and hosted multi-account delivery need live verification.
