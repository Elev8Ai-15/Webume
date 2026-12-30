# Phase 25 · Employer insights

December 30, 2026 · Webume Legacy Studio

A candidate can see which parts of their career an invited reader chose to explore. The feature is optional for both people. Existing invitations stay private.

## Try the sample

Open **Employer profile → Employer insights** or go to `/employer?mode=sample&insights=1`. The report shows three fictional invitations and 12 illustrative visits. Choose the second invitation to see four visits, then return to all invitations. The examples use the sample career and stay separate from Personal records.

## Use a private link

1. Review your selected profile in Personal. In **Share profile**, enter the invited account, check the URL name and lifetime, then choose **Offer optional activity sharing**. Changing this choice clears the approval checkbox. Review the selection before creating the link.
2. An authorized reader can open the full selected profile, ignore the prompt or select **Keep private**. None of these actions contributes to the report. **Share this visit** starts counting from that point. The reader knows the candidate can associate the link with its named recipient.
3. Return to **Employer insights**. Use **Refresh insights** for recent activity. Select an invitation to see its counts. An empty report can mean the reader chose privacy. Avoid assuming the employer never opened the profile.
4. The reader can choose **Stop and erase** or **Erase past activity**, then confirm. This clears all visits for that invitation. They can continue to read privately. To stop sharing for this visit without deleting earlier counts, close the profile. Hiding the tab also ends sharing. Returning requires a fresh choice.
5. The candidate can select an invitation and confirm **Turn off and erase activity**. This permanently disables the feature for that link and keeps the profile accessible. To end access to the profile, revoke the invitation in **Share profile**.

Host admission is still required. The pilot retains its owner-only audience. Issuing a profile link does not grant site access or email the recipient.

## What the dashboard measures

| Metric | Counting rule |
| --- | --- |
| Shared visits | One per explicit opt-in. A retry with the same visit ID counts once. A person can share several visits. |
| Visits with a selection | Visits with at least one deliberate role opening or skill selection. |
| Links with visits | Active invitations with shared visits out of the invitations offering activity sharing in the current filter. |
| Last 7 days | Visit start dates in UTC, including today. Totals above the chart cover each active invitation’s lifetime. |
| Roles opened | The number of shared visits that expanded a role or navigated to it from an answer. The initially expanded role, a collapse and a sort change add nothing. Identical role and company labels are combined. |
| Skills selected | Shared visits in which a reader deliberately chose the skill filter. Clearing the filter adds nothing. |

The report counts each role or skill once per visit. An interaction cannot establish how long someone read, who else saw the page or whether they intend to hire. Counts reflect successfully delivered interactions. A failed activity request leaves profile access independent.

## Implementation and data lifetime

- Apply `drizzle/0002_profile_activity.sql` once after the gateway migration. The nullable column on the existing invitation defaults to empty. No historical backfill, third-party analytics, new hosting credentials or scheduled service is required.
- The studio endpoint issues the offer, returns summaries to the owner and handles owner opt-out. The reader endpoint accepts only the named recipient’s limited actions for a current, eligible path. The candidate, other accounts, old fragment links and disabled links cannot submit activity. Viewing and periodic access checks do not count.
- The additional invitation field contains a random value that changes on erasure, random visit IDs, UTC calendar days and numeric role and skill positions. The profile already holds the corresponding labels. The activity data contains no questions, answers, audio, contact details, IP addresses, device identifiers or exact visit times. This describes Webume’s activity storage and does not address hosting logs.
- The server resolves positions against the approved profile. Revision checks prevent relabeling counts across a concurrent edit. Simultaneous interactions use conditional updates. Erasure prevents delayed writes and older tabs from restoring deleted visits. Activity writes do not advance the candidate’s workspace revision.
- The pilot limits each invitation to 100 shared visits and each visit to 100 distinct roles and 100 distinct skills. Limits stop further recording beyond the cap. Profile reading remains available. No visits are created by an owner preview.
- Revocation, a change to shared content or clearing the workspace removes the invitation and its activity. Expired links stop contributing immediately on the server. The next report request clears expired activity and issuing a new link removes expired career invitations. Previously viewed information cannot be recalled. No claim is made about infrastructure backups.

## Validation

Run `npm run verify` from the application directory. The phase passed 153 tests across 138 domain and persistence checks, two compiled Worker suites and 13 journey and voice checks. The suites exercise 21 page routes and all 12 private APIs. Coverage includes concurrent selections, retries, deletion races, invalid requests, inaccessible skills, exclusion of owner views, consent withdrawal, invitation expiry, profile changes and workspace erasure. The simulated journey used separate identities and disposable D1 storage. The sample filter and charts were also checked in Chrome.

Testing did not involve real employers, visitor invitations, paid calls or live payments. The existing lazy-loaded LiveKit client remains above the build tool’s chunk-size warning threshold.
