# Customer plans and the Sales desk

This guide covers the original test offer. For the demo link, controlled invitations, commercial payment path and separate reporting, follow [Customer onboarding](CUSTOMER-ONBOARDING.md).

## Rehearse both sides

1. Choose **Sample → Customer plans** or open `/plans?mode=sample`. Morgan represents a service team referred by a partner. Select **Reveal the specialist’s clue** to explore the fictional carton case.
2. Compare Pilot ($500 once for five matched tickets over 30 days) and Team ($900 monthly for twelve matched tickets per month). Both are test prices. Check the consent box and save one plan.
3. Review the organization, process, goal and selected plan. Confirm and choose **Submit request → Review as owner**.
4. Ask for a revision and return as Morgan to resubmit, or approve the request with **Approve and create invoice**. Approval saves a team and its first invoice together. No charge occurs.
5. Choose **Return as customer**. Confirm and choose **Simulate payment**. For Team, try **Stop test renewal**. Stopping renewal keeps the paid term. Sample renewals are manual.
6. Switch to **Owner**. Check the first test payment in the Sales desk. Open the [First match guide](ACTIVATION.md) for the approved request to check the reviewer, license a case and compare a closed ticket. Return to the Sales desk to see matched, reviewed and confirmed teams. A payment alone cannot release a clue.
7. Try Alex for a second request from an event. Review the breakdown by channel and plan, then choose **Export summary**. The sample records persist until Sample is cleared. Clearing Sample removes all sample edits.

## Personal mode

A studio owner opens `/plans` and enters the studio name customers will see. Each channel (Direct, Referral, Event or Partner) has one active link for up to 14 days. Replacing or closing a link stops new requests through that link. Existing requests remain accessible. The offer code is in the URL fragment.

A prospective buyer must already have access to the site and be signed in to a different account. The hosted studio is owner-only. No action here changes site permissions or sends email. Use Sample to rehearse with fictional identities.

Saving shares the account email, channel and chosen plan with the owner. Page views are not counted. The buyer can return to **My requests** at `/plans`. Each saved request is bound to the account and email. One current selection per buyer per studio is allowed. The buyer can change the plan before submitting or while making requested revisions. Keep third-party and confidential information out of descriptions.

The owner can request changes or decline with feedback. Before approval, a buyer can withdraw. This removes the request’s contact information, description, feedback and account link from the active sales records. The anonymous event history remains in totals. Existing exports are unaffected. The pilot allows 80 sales records, including withdrawals, and up to 12 organizations per workspace.

Approval requires a separate reviewer address and creates two internal invitations valid for seven days. The assigned buyer must accept the reader invitation. [Organization roles and licenses](PARTNERS.md) govern actual use. The owner manages the team and invoices in [Revenue](REVENUE.md).

If Stripe test mode is configured for the owner, an approved and joined buyer can open the assigned test checkout and refresh its status after returning. The server selects the invoice and checks the price and allowance. Returning from checkout does not confirm payment. Renewals can be stopped on an eligible subscription. A removed reader or paused organization cannot initiate these operations. This flow does not support live payments.

## After the first Pilot

An owner can propose another Pilot or Team from [Renewals](RENEWALS.md). The assigned reader can review it from their approved request or the organization desk. The initial request keeps its original invoice for conversion reporting. The second term appears separately in Retention.

## How to interpret conversion

- **Saved** counts selections. **Requested** counts first submissions, including later withdrawals and declines. Revisions stay on the same record. Attribution uses the original channel and latest selected plan.
- **Approved** counts requests that created an organization. **Funded** counts the first paid invoice once. Voids, failed checks, refunds (including partial refunds) and disputes exclude that invoice from funded totals and first uses. Renewal charges and unrelated orders do not raise conversion.
- **First use** counts a funded request with at least one matched ticket against its first invoice. Additional matches do not increase this number. An unmatched ticket, reviewer decision or royalty is a different event.
- **Reviewed** counts funded requests with a graded match against that invoice. **Confirmed** requires at least one match where the reviewer judged the assisted answer correct and the clue material. Additional grades never increase the count for that customer request. These are team totals. A later confirmation may differ from the first reader’s result.
- The percentage is funded requests divided by submitted requests, rounded to a whole percent. No submissions means no rate. The amount is the sum of qualifying first test invoices in USD. It does not measure recurring revenue.
- The CSV contains aggregates only. Channel rows and plan rows describe the same population. Use the total row instead of adding those two groups together.

Run `npm run verify` for the D1, HTTP, component and regression checks. Provider tests use simulated Stripe responses. Real multi-account access and provider-side sandbox verification remain separate release checks.
