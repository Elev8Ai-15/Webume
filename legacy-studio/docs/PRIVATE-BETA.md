# Private beta · Phase 18

December 23, 2026 · Webume Legacy Studio · Owner-only deployment

## Rehearse a team

Open **Overview → Private beta** in Sample or visit `/beta?mode=sample`. Use an available organization slot with the original approved Atlas 40 case. The example is Magnolia Packaging. If it already exists, resume from the saved step. Creating the team saves one unpaid test invoice. Sample uses fictional identities and local payment decisions.

1. Choose **Pilot** ($500 for five matches in 30 days) or **Team** ($900 for twelve matches per month), then **Start beta walkthrough**. The amounts are pricing hypotheses.
2. Choose **Open reader invitation**. Read the role description and confirm the redaction requirement. Accept, return to the beta owner, then repeat for the reviewer. **Named seats** lets you revisit either role.
3. Choose **Simulate case approval**. This qualifies the fictional reviewer, records a review and issues a 60-day, 18-use license. Billing and case allowances are separate.
4. Choose **Simulate test payment**. Check that all six conditions pass. Choose **Enable matching**. Through **View as reader → Open reader desk**, enter a fictional closed incident and record the first answer before looking at the clue. See [Organizations](PARTNERS.md) for the grading steps.
5. Mark notices as read and refresh to check persistence. Choose **Suspend matching** and confirm. The reader can no longer start a new comparison. Suspension leaves recorded results and billing in place. Use [Revenue](REVENUE.md) to manage the subscription itself.

## Named accounts

Personal mode creates a new beta organization with a specific process or model and two distinct email addresses. This release leaves existing organizations and their workflows unchanged. There is no database migration.

The owner can copy a team link. The link identifies the team. It contains no access credential. Each recipient would need separate permission to open the hosted site. The current deployment admits only the owner. No email or text message is sent, and creating an invitation makes no payment.

- An invitation lasts seven days. Each person must accept the assigned role with the invited account. Acceptance binds that seat to the account ID. One account cannot take both roles. Beta teams use the Private beta acceptance screen, with general registration disabled.
- To replace an expired invitation, cancel it under **Named seats** and invite the replacement in **Manage members**. Removal revokes access to the team. It cannot recall a copy someone previously saved.
- Record the reviewer’s qualifications in **Organizations**. The assigned reviewer must make the case decision. The owner then issues the license against an agreement obtained separately. The software records these decisions. Actual expertise, independence and authorization require human verification.
- Owner checkout, transfer destination and scheduled reconciliation settings are shown in **Test billing**. Use **Launch checks** to review provider status. An indicator that a setting exists does not establish that a payment or transfer succeeded.

## When matching is available

Every new beta ticket requires owner enablement and the following six current checks. The server rechecks them on submission, including submissions made directly through the organization API.

| Check | Requirement |
| --- | --- |
| Named reader | An invited reader accepted and remains active. |
| Independent reviewer | A separate reviewer accepted and remains active. |
| Reviewer qualification | A reviewer holds an unexpired qualification for the agreed process or model. |
| Case license | An approved, available case covers that scope with a current license and uses left. |
| Test package | The current invoice matches the plan and provider, with valid payment, dates and remaining allowance. Stripe test payments need a recent verification. A monthly Stripe test term also needs an active subscription. |
| Payment exceptions | Flagged billing, unsettled royalty holds, reconciliation issues or disputes can block new matches. |

A paused organization cannot start a match. The submitted model must match the agreed scope. A refund, expired license or stale payment check can relock matching after activation. If the owner leaves matching enabled, restoring all conditions reopens access. An explicit suspension requires the owner to enable it again. Stopping renewal preserves the rest of an otherwise valid paid term. An existing ticket can finish only while its own case, member and payment permissions still allow it.

Team notices reflect current state on load or refresh. They cover invitations, matching, review assignments, answers ready for grading, results, applicable payment or renewal changes, expiring coverage and available reports. Read markers belong to the individual seat or owner. These are in-app notices and do not provide a permanent delivery history.

## Verification and release limits

The automated checks use local storage, synthetic identities and simulated provider responses. The three-account scenario covers creation, acceptance, reviewer qualification, a case decision, license issuance, checkout, payment verification, access control, one matched ticket, grading and a refund. The next ticket is rejected and the original record remains. Other tests cover duplicate acceptance, expiry, revocation, stale saves, role isolation, expired or exhausted coverage, subscription status, suspension and reopening.

Before opening the beta to other people, validate the full flow with separately authorized accounts on the host. Before charging anyone, complete payment-provider verification, production settlement and refund handling, financial controls and operational monitoring. Outbound notification delivery and real-money transactions remain disabled.

### December 23 verification

Run `npm run verify` inside the studio directory. The final run completed lint with zero warnings allowed, strict TypeScript checks including unused code, a production build and 115 passing tests with zero skipped.

| Check | Observed |
| --- | --- |
| Domain and data | 100 passed with local and disposable data |
| Compiled Worker | 2 passed, including rendering 14 pages in both workspaces |
| Scripted interface and simulated voice | 13 passed |
| User journey | 276 distinct control labels, 155 successful writes across 86 command names |
| Package consistency | All 49 direct dependency versions matched the lockfile and `npm ls --depth=0` succeeded |

In a desktop Chrome development preview, the Pilot rehearsal advanced from one passing check to six. Matching stayed locked until owner approval. The open state and zero unread notices survived a reload. Confirmed suspension locked matching again, generated a new unread notice and left all five funded uses available. A second preview check confirmed that the team selector showed the correct role for all three views.

These checks used fictional data. The simulated browser journey also exercised the monthly Team plan and the named-account form. No physical phone, live voice connection, external mail delivery, real checkout or outside hosted user was tested. The build still warns about the on-demand LiveKit client chunk, approximately 614 kB before compression.
