# Webume payment desk · Phase 20

The private edition opens in rehearsal until an operator configures commercial services and grants the intended accounts access. The Payment desk keeps commercial terms separate from the test invoices, charts and royalty simulations in Revenue and Executive. An owner can issue full refunds. There is no automated contributor payout or marketplace sale in this flow.

## Rehearse without credentials

1. Open **Sample → Payments**. Pick a plan and choose **Start payment rehearsal**. The fictional buyer and reviewer have already joined and licensed a case. Each plan has a separate sample team.
2. Choose **Open sample checkout**, then **Simulate confirmed payment**. The owner must still choose **Enable matching**.
3. Choose **Simulate failed check** and confirm that matching locks. Choose **Run sample reconciliation** to restore it. A dispute has its own resolution control.
4. For Team, choose **Stop renewal** and **Stop at term end**. The rest of the paid period stays available. Choose **Full refund**, confirm the amount and observe the hold. **Confirm sample refund** settles the simulation. Refresh to check that net receipts are zero.
5. Choose **Try another plan** to exercise the other package. The sample sender check makes no delivery request.

| Plan | Customer price in USD | Match allowance | Term |
| --- | ---: | ---: | --- |
| Pilot | $500 once | 5 | 30 days from payment |
| Team | $900 per month | 12 per paid period | Recurring until stopped |

## Before admitting a customer

Use the hosting service's server-side configuration. Keep all credentials out of source control, chat, URLs and browser settings. The variable names appear in [.env.example](../.env.example). Leave switches blank for rehearsal. Complete the operating and case-use reviews in [the plan](PLAN.md) before accepting payment.

| Control | Operator action | Confirmation |
| --- | --- | --- |
| Owner and origin | Set `WEBUME_RELEASE_OWNER` to the stable authenticated owner ID and `WEBUME_RELEASE_ORIGIN` to the exact HTTPS origin without a trailing slash. | Check the sign-in and return destinations. |
| Named access | Keep site access restricted. Separately admit only approved accounts. Create a fresh controlled team in **Personal → Customer rollout**. Release the intended reader and independent reviewer seats. | Both accept with their own accounts. The invitation link alone cannot grant access. |
| Invitation delivery | Configure `WEBUME_MAIL_FROM`, `WEBUME_MAIL_RECIPIENTS`, `RESEND_API_KEY` and `RESEND_DOMAIN_ID`. The key must allow domain and delivery reads and authorized sends. | Run **Check sender domain** in Payments. The exact sending domain must pass within 24 hours. Enable `WEBUME_MAIL_ENABLED` only for approved delivery. Review each recipient and confirm the send in Customer rollout. Check delivery there. |
| Account and prices | Set `WEBUME_STRIPE_ACCOUNT`, `WEBUME_PILOT_PRICE`, `WEBUME_TEAM_PRICE` and restricted `STRIPE_READ_KEY`. Use distinct live prices with one unit and no trial. | Choose **Verify live settings** in Customer rollout. The account and both prices must pass within 24 hours before checkout. |
| Billing | Supply a separate restricted live `STRIPE_COMMERCE_KEY` for the same account and an exact comma-separated list of approved email addresses in `WEBUME_LIVE_BUYERS`. | Permit reads of the account, sessions, subscriptions, invoices, invoice payments, payment intents, charges and refunds. Permit Checkout Session creation, subscription updates and refund creation. Confirm provider permissions on the intended account. |
| Monitoring | Configure the host to invoke the Worker's scheduled handler every five minutes. Enable `WEBUME_LIVE_RECONCILE`. Verify trigger invocations in host logs. | The switch alone installs no schedule. After the first approved checkout, verify a scheduled entry in Payments. If the host lacks scheduled triggers, keep checkout disabled until a compatible deployment is in place. |
| Activation | Set `WEBUME_LIVE_REFUNDS` and lastly `WEBUME_LIVE_CHECKOUT` only for an approved launch. Each enable switch takes the exact value `enabled`. | A missing permission, amount mismatch or stale verification requires operator review. Confirm the actual provider behavior with a separately approved customer before wider rollout. |

A domain ID enables the verification gate for invitation sends. Commercial teams require verification even if the setting is removed. Legacy noncommercial invitation settings still support the [Phase 19 workflow](CUSTOMER-ROLLOUT.md). The feature covers invitation emails and delivery status. Configure receipts separately with the payment provider.

## First paid term

When a team originates in [Customer onboarding](CUSTOMER-ONBOARDING.md), open that exact team in Customer rollout. The owner’s approval already created its two held seats and reserved its plan. Do not create a duplicate team or use the original test checkout.

1. Qualify the independent reviewer for the agreed scope. Review and license owner cases with enough matching uses. Check that license duration covers the proposed term. Renew case permissions separately from billing.
2. Open **Payments** for this team. Confirm the named buyer, amount and interval. Owner authorization permanently closes the single unused test invoice. Teams with earlier checkout sessions, paid invoices, match history or renewal proposals need a fresh team. No test payment is converted to cash.
3. The signed-in, approved buyer opens Payments from Private beta, reviews the price and continues to hosted Stripe checkout. The app sends the plan price, quantity, team return URL and an internal term reference. Card entry stays on Stripe.
4. On return, the server checks the actual provider records. **Reconcile payment** repeats that check. A success URL cannot grant access. For Team, the paid invoice must belong to the same subscription, use the expected price and have one verified payment. A later term must begin where its predecessor ended. A repeated read cannot add another allowance.
5. The owner enables matching after all access checks pass. Each new match checks the current payment, remaining uses, case permissions and team roles again. Suspending matching or removing a member does not cancel a subscription.

## Recovery and shutdown

- **Unclear checkout result** — Check Stripe and refresh before retrying. A reservation is saved before the first provider write. The same key and fields are used for an unconfirmed retry within 22 hours. A recorded expired and unpaid session can be replaced after reconciliation. An unresolved reservation beyond that window needs provider and database review. Do not create a second order to bypass the hold.
- **Provider unavailable or disputed** — New matching pauses. Resolve the exception in Stripe and reconcile again. A paid live term needs a successful check within the last 24 hours. A successful check cannot override a current dispute, refund hold, exhausted allowance or expired license.
- **Stop Team renewal** — The buyer or owner can stop renewal at period end. Confirm the provider status. Keeping the current payment preserves its remaining eligible uses. Stop renewal separately before removing the buyer, disabling integrations or issuing a Team refund.
- **Full refund** — The owner confirms the amount. The app saves a hold before contacting Stripe. Pending, ambiguous and failed results stay on hold. A failed or canceled refund needs manual review. Verify the charge and refund in Stripe before any retry. The app offers no partial-refund button. A partial refund detected on the current charge blocks matching.
- **Monitoring** — Scheduled reads check at most three due terms per invocation for the configured owner. Open or pending terms become due after five minutes, failed reads after 15 minutes, normal active payments after three hours and expired Pilot charges after 12 hours. A backlog can lengthen these intervals. Monitor the last successful check and resolve gaps manually. There is no inbound webhook. Review a team's history before its 60th term or expired session.
- **Shutdown** — Disable new checkout first. Review and expire open sessions in Stripe, stop renewals, confirm outstanding refunds and reconcile. Continue monitoring existing charges while they require support. Disabling a switch does not reverse a provider transaction. Clearing Personal is blocked while known checkouts, renewals or refund holds remain unresolved.

## Verification

Run `npm run verify` from the studio directory. It performs lint and strict TypeScript checks, domain and database tests, a production build, compiled Worker tests, the interactive screen journey and voice regressions. Payment and sender tests use local fixtures and a disposable D1 database. They do not certify live provider credentials, successful email delivery, a hosted scheduler or external sign-in permissions.

Provider references include [Stripe Checkout Sessions](https://docs.stripe.com/api/checkout/sessions/object), [invoice payments](https://docs.stripe.com/api/invoice-payment/list), [subscription changes](https://docs.stripe.com/api/subscriptions/update), [refunds](https://docs.stripe.com/api/refunds/create) and [Resend domain status](https://resend.com/docs/api-reference/domains/get-domain).
