# Expertise marketplace

This is an invitation-based catalog for closed incidents. It connects an authorized reader to a specific, reviewed revision inside one organization. The hosted studio remains private to its owner. Live customer access, payment collection and bank payouts are disabled. All examples, prices, reviewers and payments in Sample are fictional.

## Try the buyer journey

1. Open /marketplace?mode=sample or choose **Marketplace** in the Sample studio. Northstar Supply opens in the buyer role. Search the issue, process or category. On a fresh sample, try **Retail** and open **Why store openings run late**.
2. Choose **Pilot**, acknowledge the simulation and select **Simulate Pilot checkout**. The package covers five matches for 30 days at a proposed $500. The alternative Team test package covers 12 matches for $900 per month. Each matching license has its own limit. A funded organization can go straight to its question.
3. Review the fictional closed incident and your initial assessment. Confirm permission and select **Lock and compare**. A supported match uses one package credit and one license use. A missed match uses neither. Test a miss with unrelated observations and a new reference.
4. Read the clue and its limits. Edit your answer, then select **Lock assisted answer**. Choose **Review sample answer**. Compare both answers with the fictional closed record. Record the decision, a reply for the reader and the internal reasoning separately. Check the declaration and select **Record outcome**.
5. Select **Return to buyer** and open **My questions** to read the reply. Refresh to check persistence. **Access** opens the package history and the sample Revenue desk. One confirmed comparison adds one $25 simulated royalty. With only that match, the $500 test collection leaves $475 before other expenses.
6. To try the approval path before buying, choose **Request owner approval instead**. In **View as owner**, open **Requests** and decline or create a test invoice. Creating an invoice leaves payment pending. Use the Revenue desk to simulate payment. The buyer may cancel a pending request before a decision.

Northstar Supply is generated from available original sample revisions when first opened. Browsing makes no database change. The first successful write persists the team. Existing withdrawals or a full sample workspace can limit the exercise. Resetting Sample in Studio clears all sample work, including other teams. Personal work is separate.

## Offer your own expertise

Capture a case from an interview and review its content and permission. Submit the case. In Organizations, assign a reviewer qualified for the exact scope. After approval, activate a license with the agreement reference. In **Manage marketplace**, use **Create listing** and write a summary and title that are safe for this organization's readers. Review the scope, confirm permission and choose **Publish to readers**. The underlying case title, evidence, interview, named reviewer and internal notes are excluded from the buyer catalog. The platform relies on the author and reviewer to redact their own text.

Only joined readers for the organization can request a package. The owner handles requests and invoices. Test checkout in Personal requires separate Stripe sandbox configuration in Revenue. See REVENUE.md. No email or automated notices are sent. Check the request list or refresh My questions for updates. Real multi-account use requires site access for the individual participants in addition to each membership. Invitations do not change site access.

## Enforcement and limits

- The existing same-origin POST /api/partners checks authenticated identity, current organization membership, commands and workspace revisions. Role selection and simulated settlement are available only in Sample. Orders and grants reside inside organization records in D1. There is no schema migration.
- A published grant requires a funded package for new uses. The marketplace searches only the selected active listing, using the existing symptom and clue matcher. Browsing and ordering disclose no clue. There is no generative diagnosis. The documented observation becomes available after a supported match. A reviewer writes the separate reply after seeing the locked comparison.
- Hiding a listing stops new matches on the grant in both search paths. Relisting gives it a fresh ID. An existing licensed ticket may finish. Revocation, withdrawal, membership removal, expiration of the license or reviewer qualification, and refund holds restrict subsequent access. A consumed final use can still be graded. Copies already seen cannot be recalled.
- One pending request per reader for an available listing, 80 historical requests and 60 invoices per organization. The studio storage and ticket limits in PARTNERS.md also apply. Organizations share package allowances across licenses. Monthly sample renewal is manual.
- A reviewer declaration records a human judgment. Webume does not verify external records or credentials. Keep live customer use disabled until cross-account hosted testing, sandbox reconciliation, permission review and real operational controls are complete.

## Checks

Use the app README commands. Domain and database tests cover three separate test identities, stricter billing checks, privacy, cancellation, stale changes, delisting, expiry and a mocked Stripe purchase through refund. The compiled Worker checks identity and request boundaries. The React journey covers buyer discovery, requests, simulated settlement, review, reload, a relisting and the corresponding revenue balance against disposable D1.
