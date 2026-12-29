# Customer onboarding · Phase 21

Webume for teams starts with a closed incident. A visitor picks a possible cause, sees a fictional professional’s recollection and decides again. The original record then explains the outcome and the limits of that comparison. The retail example uses a duplicate transfer during shift change. The packaging example follows a defect across lines.

## Try the full experience

1. Open **Sample → Webume for teams** or `/discover?mode=sample`. Try either example, then select **Compare plans**. The customer can skip the examples.
2. Choose Pilot or Team. Confirm the fictional selection, save and submit the request. **Replay demo** leaves the current form intact. Reloading restores saved records only.
3. Choose **Review as owner**. Review the request and confirm **Approve and prepare team**. The rehearsal uses a fictional buyer, an independent reviewer and the approved Atlas 40 case, whichever example the visitor tried. It requires that case and space for a new organization in Sample.
4. Choose **Open payment rehearsal** on this request. Open sample checkout, simulate a confirmed payment and enable matching. Return to the saved request to see the current access state. A refund or failed verification locks new matching.
5. In **Sales desk**, check **Customer onboarding** and choose **Export onboarding** to compare channels. Sample never initiates a provider transaction or email.

## Invite a customer after launch approval

The site retains its existing audience. The general `/discover` page explains the offer. Saving a Personal request requires a valid campaign, a separate signed-in buyer and site access. A campaign link grants no site permission, role or billing authority.

1. Open **Personal → Customer plans → Create a demo link**. Enter the studio name and select Direct, Referral, Event or Partner. Create the private link. Each active campaign provides two paths.
   - **Copy demo link** uses `/discover#offer=…` for the new controlled workflow.
   - **Original test offer** uses `/plans#offer=…` for the existing [sandbox workflow](CUSTOMER-PLANS.md). The links share a campaign and both stop accepting new selections when it closes, is replaced or expires after 14 days.
2. After receiving the appropriate link, the buyer reviews the disclosure, saves a plan and submits a redacted goal. No card is requested here. The original account and email are required to resume from **My requests**. An existing request remains available after the campaign closes. A previous test request cannot be converted into a paid order from a demo link.
3. The owner can ask for changes, decline or approve the controlled request. The buyer may withdraw before approval. Withdrawal removes contact and free-text details from the request and deletes the return link. Anonymous counts remain.
4. Approval needs a separate reviewer address. It creates a single controlled team and holds both invitations. In **Customer rollout**, release only the intended seats. Each person signs in with the invited account and accepts the role in **Private beta**. The reader is bound to the original buyer. Invitations expire after seven days.
5. Qualify the reviewer and license approved cases for the requested scope. Follow the [commercial activation guide](COMMERCIAL-ACTIVATION.md) for account checks, monitoring, sender verification and the owner’s authorization. Checkout is reserved for this buyer. A separate owner action opens matching once all checks pass. The original test checkout cannot collect this order.

**Launch settings** reports which server settings are present. Before admitting customers, verify the actual merchant account, prices, email domain, scheduled handler and externally authorized access separately. Settings alone cannot certify any of those services.

## Read the totals

| Measure | Meaning |
| --- | --- |
| Saved | A buyer confirmed a plan. No visit counter or tracking cookie is used. |
| Demo finished | The browser reported a completed retail or packaging example when the plan was saved. Individual answers stay on the page. This is an attribution signal only. |
| Requested and approved | The first submission and successful team creation each count once. Revisions do not create another lead. |
| Joined and checkout opened | The assigned reader has active membership and the team has a recorded checkout session, respectively. A redirect cannot prove payment. |
| First payment | The first paid term counts once. A hold, failed check, dispute or refund on it removes the conversion. Later renewals add no new sale. |
| First match | A funded first term has at least one match for that reader. It measures use, independently of the reviewer’s verdict. |
| Matching open | The current count of teams meeting the membership, payment, license and owner approval checks. |
| Funded percentage | First payments divided by submitted requests. No denominator displays a dash. |

The two breakdowns in the CSV describe the same population. Do not add the channel totals to the demo totals. The export omits names, emails, goals, account identifiers and provider references. **Test offer conversion** remains a separate report.

## Verification

Run `npm run verify` inside the studio project. Coverage includes a compiled Worker, identity-scoped D1 records, duplicate saves, invalid links and attribution, campaign closure, withdrawal, invitation release, separate reader and reviewer accounts, a licensed match, refund holds and the aggregate CSV. Provider responses are simulated. No new packages, schema changes, public permissions or outbound sends are required for rehearsal.
