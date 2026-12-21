# Pilot access

The access desk manages applications per organization. Webume uses the existing site sign-in. The hosted pilot remains owner-only. A registration link works only for a person who already has site access. The application sends no invitations, changes no hosting permissions and collects no passwords.

## Reserve a named link

For a controlled pilot, keep general registration closed. Under **Named registration links**, choose a role, enter the participant’s sign-in email and select **Create named link**. A named link works for one application, one email and one role for seven days. The applicant must already have site access. Share the link only with its intended recipient. In Sample the address is fictional and the matching role switch opens the form.

The server checks email and role, consumes the link when the application saves and leaves the request pending for approval. The participant can return through **My requests**. Cancel individual unused links at any time. General registration and named links cannot be active together. A reservation uses one of the 40 application places, with no membership until approval and activation. The [Launch desk](LAUNCH.md) reports pending requests and general registration status.

## Try both sides in Sample

1. Open `/access?mode=sample` from **Pilot access** on the home page. Select a sample organization, then choose **Open registration**.
2. Choose **Customer**. Review the fictional fields, check the sharing box and submit. Return to **Owner**. Enter a decision note and choose **Approve request**. The active reader count stays at zero for this registration until the customer acts.
3. Switch to **Customer**, choose **Activate reader access**, then **Open reader desk**. Existing rules still require an approved license and any applicable package allowance to compare incidents.
4. Switch to **Contributor** in the access desk. Submit a request, approve it as owner and return as contributor. Review the example, confirm sharing and choose **Submit outline**. Try **Simulate account check**.
5. As owner, use **To review** and request a change. As contributor, revise the text and resubmit. Accept it as owner. Acceptance opens the [separate case submission form](CONTRIBUTIONS.md). The outline itself earns no royalty and stays off the marketplace.
6. Close registration and verify that the existing participants can still see their results. Use **Revoke access** to remove a participant. Use another sample organization to repeat a completed application without resetting your sample workspace.

## Operator guide

- **Owner** opens a seven-day window under **Pilot access** or from an organization's **Revenue** desk. Copy the link only for approved site visitors. Closing it stops new applications immediately. Reopening generates a new link. While paused, the team cannot approve, activate or submit. Revocation, closure and withdrawal remain available.
- **Applicant** signs in with their own account and selects one role. The owner receives a display name, the signed-in email and an area of interest. Decisions and notes remain inside the app. **My requests** provides a return path even after registration closes. Refresh to see updates.
- **Customer** activates a reader seat after approval. Only that signed-in account can activate it. Reader removal in Organizations also updates the access desk. Reviewers follow the separate [qualification workflow](PARTNERS.md).
- **Contributor** can submit a short, redacted outline for private feedback. Use a closed incident with permission. The outline form never reads private interviews or the knowledge vault. After acceptance, a contributor can separately select, redact and submit a case for that organization. Each copy requires permission. A contributor receives no membership, case library, reviewer privileges or billing controls.
- **Withdrawal** removes the outline, display name, interest, decision note and test verification flags and ends any linked seat. The application ID, account identifiers, email, activity records and any existing test account reference remain for the organization. Revocation also removes the outline. Both actions retire contributed cases and hold any undistributed test credits. Neither operation deletes records held by an external provider. The owner's workspace reset removes its local applications and lookup links. A participant resetting their own studio does not erase another organization's records.

One application is supported per account or email for each organization, including closed requests. There is a limit of 40 applications per organization, subject to workspace storage and the existing 15-seat team limit. An existing team member should use Organizations. The participation counts cover applications in this desk. Directly invited members are shown in Organizations.

## Stripe test mode

Use the trusted server-side owner ID, sandbox secret and HTTPS origin described in [Revenue](REVENUE.md). The owner can run **Check sandbox connection** to verify a test-mode response. Only the check time is saved. Contributor setup additionally requires `WEBUME_TEST_CONNECT=enabled` and a Stripe sandbox that supports US Express accounts and transfers.

1. An approved contributor confirms the creation of a US Express **test** account. The server uses the application ID as the retry key. It sends no Webume profile, email, interview or outline to Stripe.
2. **Continue on Stripe** requests a short-lived hosted onboarding link. Use fictional test details on Stripe. The app does not store the link, bank data or identity documents. If the link expires, request another one.
3. After returning, choose **Check test account**. Webume re-reads the assigned account and checks submitted details, transfer capability, payout availability and remaining verification requirements. A return URL cannot set those flags. Results describe the last check only.
4. A verified account is the only eligible test destination for that contributor’s funded cases. A new test transfer also requires owner confirmation and a fresh recipient check. Owner royalties use a separate configured destination. Live billing and bank payouts remain disabled.

If an external request was interrupted, check the provider and current application before retrying. A local version conflict cannot undo a provider operation. Do not create replacement accounts to resolve an ambiguous result.

## Verification

Run `npm run verify` inside the studio. The suite exercises separate identities, stale writes, link rotation and expiry, customer activation and removal, private feedback, withdrawal, provider rejection and the compiled Worker. Disposable D1 and simulated provider responses keep tests separate from hosted records. A test with two authorized people on the hosted site and an actual Stripe sandbox onboarding remain launch checks.
