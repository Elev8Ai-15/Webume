# Customer rollout · Phase 19

December 23, 2026 · Webume Legacy Studio

## Try it with fictional accounts

Open **Customer rollout** from Overview. Switch to Sample and select **Start rollout rehearsal**. This adds Meridian Packaging to the sample workspace. It uses an available organization slot and the approved Atlas 40 sample case. If the team exists, the page resumes the saved rehearsal.

1. Select **Release reader invitation**. This changes eligibility to join. No email goes out.
2. Select **Simulate reader failure**, then **Retry reader email**. An accepted message still needs delivery confirmation. Select **Simulate reader delivery** and refresh. The delivered state persists.
3. Release the reviewer invitation. Select **Hold reviewer invitation** and confirm. The reviewer can no longer accept. Release it again.
4. Click **Simulate payment checks**. All three results are fictional. They do not fund the team.
5. Use **View as reader** and **View as reviewer** to review and accept each invitation. **Return to beta owner** takes you to [Private beta](PRIVATE-BETA.md), where you can simulate case approval and a test payment. Matching opens only with the six existing checks and owner approval.

## How a controlled invitation works

The deployment remains owner-only. A future outside participant needs separate site permission, a signed-in account, a released invitation and explicit acceptance. Creating a controlled team grants no site permission. Keep the hosted audience private until a separate access decision has been made.

- **Save held invitations** creates a controlled organization, two held seats and an unpaid test invoice. It works without provider settings. Existing teams keep their current invitation behavior. Additional seats created in Organizations for controlled teams also start on hold.
- **Release** adds the pending seat to the invitation index in the same database transaction as the team update. **Hold** removes the outstanding invitation from that index. An invitation expires seven days after creation. Holding or releasing it does not extend the deadline.
- The sign-in link at `/welcome?org=…` contains a team ID. It carries no bearer token, email or role. It uses the platform’s sign-in and switch-account paths. Webume checks the invited address, binds an accepted seat to the signed-in user ID and rejects an account change. Readers and reviewers must use different accounts.
- Use **Private beta** to cancel an expired seat or remove an accepted member. Replace seats in **Manage members**. If the original buyer is removed, a joined replacement reader can be assigned before checkout begins. Pausing the organization stops new invitation operations.

## Operator setup and recovery

Use the blank [.env.example](../.env.example) as the configuration reference. Store real values only in the trusted hosting environment. The application has separate settings for approved email delivery, test checkout and live read-only checks. No database migration or new package is required.

| Area | Behavior |
| --- | --- |
| Invitation email | The operator identity, explicit enable switch, verified sender, trusted site origin, provider key and allowed recipient list must be configured. Only an active released invitation can be sent. Review and confirm one named recipient at a time. |
| Delivery monitoring | **Accepted** means a provider reference was recorded. Use **Check delivery** for a fresh status. A provider lookup failure leaves the previous result visible with a warning. No tracking pixels are added by Webume. |
| Ambiguous send | An attempt is reserved in storage before dispatch. Concurrent sends compete for one revision. After a timeout or interrupted save, check the provider, refresh and retry with the same sender and origin. Up to three attempts are permitted, at least one minute apart and within 23 hours of the first request. A provider reference prevents another send. |
| Reader test checkout | The assigned, accepted reader can prepare the first Stripe sandbox checkout in Private beta. Return to the team and choose **Verify test payment**. A return URL cannot establish payment. Existing Revenue and Renewals flows handle later checks and renewals. |
| Live payment checks | The server reads the expected merchant account and two prices using a restricted key. Checks cover account identity, charge and payout settings, submitted details, live USD pricing, a one-time $500 Pilot and a $900 monthly Team plan. A failed or changed check needs review. Results go stale after 24 hours. |
| Monitoring | The desk shows held, released and joined seats, current alerts, delivery outcomes and eight recent team actions. Refresh to inspect a change from another session. This release uses operator-triggered checks. It does not schedule delivery or provide background incident alerts. |

Provider references include [Resend email submission](https://resend.com/docs/api-reference/emails/send-email), [idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys), [email status](https://resend.com/docs/api-reference/emails/retrieve-email), [Stripe account retrieval](https://docs.stripe.com/api/accounts/retrieve) and [Stripe price retrieval](https://docs.stripe.com/api/prices/retrieve).

## Launch limits

Live checks cannot charge a customer, move funds or unlock a test entitlement. The site still needs separate hosted-account testing, approved provider settings, sender verification and a controlled delivery test. Live checkout, event reconciliation, production refunds and payouts remain separate launch work. Do not accept money on the strength of these checks.

## Verification

The December 23 run of `npm run verify` passed lint with zero warnings allowed, strict TypeScript including unused code, a production build and 120 tests with no skips.

| Coverage | Result |
| --- | --- |
| Domain and disposable storage | 105 passed |
| Compiled Worker | 2 passed, including 16 page routes in both workspaces |
| Scripted interface and simulated voice | 13 passed |
| Scripted journey | 287 distinct control labels and 168 successful writes across 92 command names |

The new tests covered held and withdrawn seats in both desks, direct acceptance attempts, replacement invitations, competing send requests, a timeout and bounded retries, a mismatched delivery receipt, stale settings, invalid prices and a designated test buyer. Two competing send requests resulted in a single simulated provider request. The hosted checkout return alone left the test invoice open.

A separate desktop Chrome development preview started with two held seats. A simulated failure raised one alert. Retry, provider acceptance and simulated delivery cleared it. The reader then accepted and returned to the owner dashboard. One seat showed joined, one was still released, and matching stayed locked.

These checks used synthetic identities and simulated provider responses. No email was sent to an outside participant. No payment, payout or paid call was executed. Physical phone behavior and external provider connectivity remain unverified. The build retains a size warning for the existing voice client loaded on demand.
