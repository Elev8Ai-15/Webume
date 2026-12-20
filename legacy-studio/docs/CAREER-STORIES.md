# Career stories

This private release connects a saved interview to an employer portfolio. A story is the author's account. Adding it never claims third-party verification, enrolls the author in licensing, earns a credit or publishes a link.

## Try the flow

- Open /stories?mode=sample#c1 for the fictional retail example. Choose a saved source to edit its story. New drafts start from the case title, first observation and clue. The author supplies the action and outcome. The studio offers up to six skills at a time from keyword matches and the existing profile. Authors pick or type the skills to keep.
- At /interview an optional checkbox adds two follow-up fields during review. The same transaction saves a new chapter if necessary, the case and an optional private story. New career roles and companies appear in the profile. An interview can still be saved without creating a story. No service receives the conversation for this feature.
- In /stories, review the exact wording. Complete each of the four passages, save the story privately, then explicitly select the permission box and Include in employer view. Use Employer view to inspect the current profile, print or save a portable HTML page. Never share a private workspace download. An already downloaded file cannot be recalled.
- Remove from employer view leaves a private copy. Delete story leaves the source in the vault. The author can open the source case directly to complete missing fields for a separate expert review.

## Data boundaries

The existing records table has a new stories kind. One story is keyed to the source case in the owner's workspace. No schema migration or backfill is needed. Old sessions have no stories. The private archive includes stories, while the original profile JSON format stays unchanged. The initial sample story is available on fresh or reset sample workspaces. Older samples can use their existing cases.

saveStory strips unrecognized fields and resets visibility. includeStory requires an explicit true permission, four passages and a current source in the same chapter. It operates on the saved version. hideStory and deleteStory affect only the story. Editing the source resets inclusion. Revising a returned source moves its private story to the new case ID. Withdrawing a case archives its story privately. Discarding an interview draft also deletes the attached story. Workspace erasure covers both. Story operations do not invalidate reviewer links. Reviewers never receive the story record.

GET /api/studio?mode=personal&view=employer requires the owner's authenticated session. The response is a projection of profile fields, roles and included narratives. Source IDs, evidence, case status, reviews, buyer records and credits stay outside that response. User-entered story text is included verbatim, so authors must remove sensitive details. Both employer dialogs check the projection again before their own print and download actions. If it differs, the action stops for review. This cannot prevent manual copying or external sharing of information already visible.

## Checks

Run npm run typecheck, npm run build, npm test, npm run test:worker and npm run test:journey. Fixtures cover first save, a simulated second reviewer, a stale editor, conflicts before export, escaping, revocation, chapter changes and isolation from other workspaces. No customer records, real calls, or external deliveries are needed.

