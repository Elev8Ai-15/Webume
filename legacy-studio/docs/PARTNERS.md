# Organization desk

## Try a complete comparison

Open /partners?mode=sample. Harbor Packaging is a fictional organization in the current account’s sample workspace. The first reviewer and reader are simulated. The desktop and mobile layouts share the same forms.

1. Review the selected carton seal revision. Confirm the fictional sharing permission and choose **Request expert review**.
2. Switch to reviewer. Read the evidence, choose a decision, check the declaration and record the review.
3. Return to owner and activate a license. The suggested sample term is five uses in 30 days.
4. Switch to reader. Check the redacted past incident, ordinary answer and time. Lock the baseline and match. Review the clue and its limits, then lock the second answer and time.
5. Switch to reviewer. Compare both locked answers to the known outcome, make both decisions and record your reasoning. A confirmed correct and material use creates one $25 simulated credit.
6. Return to owner. Tickets shows the comparison and exports a CSV summary. Activity contains a separate export and the pause control. Licenses shows usage and revocation. Repeat in a second sample organization to rehearse reuse by another team.

The first rehearsal assumes the original sample carton case is still available. Sample and personal records are stored separately. Reset sample data in Studio clears all sample edits including the sample teams.

## Operating boundaries

Each signed-in owner controls organizations within their own Webume workspace. Owner access includes redacted reader submissions, member email addresses, results and activity. These records are part of the owner's private export. Erasing this workspace deletes the owner's organizations, associated access and stored records. It does not erase submissions held in other owners’ organizations.

Personal mode uses named seven-day invitations. A recipient who already has site access visits /partners, chooses the invitation and accepts. The server binds the membership to the authenticated site account and rechecks identity and current membership for each request. An account may hold one role per organization. Membership does not grant site access. The current release remains owner-private. No outbound mail or site access changes occur.

Reviewers need a manual owner check for a specific model or process, with a reference and 90-day renewal. This records the check and the reviewer's declaration. It does not establish professional credentials, contractual rights or actual independence. Only an assigned reviewer may decide an organization review. Approval of a previously submitted case also closes its outstanding individual review. A returned decision on an already approved source is local to that organization.

An agreement reference records authorization obtained elsewhere. Use 1–365 days and 1–120 uses. A lock that reveals a clue consumes one use, including when the reader refreshes after a lost response. Reloading that same open ticket consumes no extra use. A tie or unsupported match consumes zero. The final permitted ticket can finish after the allowance is exhausted. Revocation, source withdrawal, expired terms, removal and pauses prevent further protected activity. Previously displayed material or copies cannot be recalled. Refresh to obtain current status after a change in another session.

Only the assigned reader sees the clue and limits for an open match. A separate reviewer grades a locked submission. The reviewer must compare against an external redacted closed record. The platform cannot verify that record. The owner sees confirmed and declined scores in the studio under an opaque organization code. The original individual Review desk remains a separate one-off test workflow. All amounts are test entries. No contracts are executed, invoices sent, money collected or funds released.

## Implementation and tests

The signed-in /api/partners POST endpoint checks the request origin, intent header, body limit, mode, role and workspace version. Existing D1 records hold organizations. Invite rows point to their membership entries. Version changes, grant changes, reviewed cases, scores and credits share a single batch. A stale change returns 409. No migration is needed for existing installations.

The pilot limits each workspace to 12 owned organizations and 120 scored or legacy tickets, with a 600,000-character workspace budget. Each organization permits 15 current memberships, 40 historical membership records, 100 review records, 120 reader tickets and 800 ordinary activity records. Revoking, removing a member and pausing remain possible at the limit. Use smaller fixtures for rehearsal. A production rollout needs scalable storage, retention and recovery, credential validation, contract controls and a multi-account test on the authorized host.

Run the README checks using disposable local D1. Domain tests use distinct synthetic site IDs and control the clock. Worker tests verify request boundaries. The React journey uses a simulated DOM and the compiled Worker. The browser development preview supports sample rehearsal within the tab when no identity is available. Hosted requests require sign-in.
