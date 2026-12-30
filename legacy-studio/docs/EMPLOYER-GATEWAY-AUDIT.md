# Phase 24 · Employer access and stabilization

December 30, 2026 | Webume Legacy Studio

Candidates can share a selected career history at a personalized URL. The entrance shows a generic invitation first. An authenticated reader must open it before the server returns the approved profile. A forwarded URL alone does not grant access. This release keeps the hosted pilot owner-only.

## Try it

1. In Sample, open **Employer profile → Customize**. Remove a role, review profile fields and choose whether to include the career concierge. Select **Preview selection**.
2. Choose **Preview entrance → Open profile**. Ask “Walk me through their career.” if the concierge is enabled. Follow a source to a role. **Close profile** clears the conversation. **Back to preview** returns to editing. Sample mode cannot issue links.
3. In Personal, review the selected roles and every approved story. Check the wording inside descriptions and summaries, which can mention other employers even when their roles are hidden. Open **Share profile**. Choose a URL name and a lifetime of 7, 14 or 30 days. Enter the recipient’s signed-in email and approve the selection. Creating a link sends no email.
4. Copy the link or open it as the candidate. Use **Refresh links** to check changes from other tabs. To end access, choose **Revoke → Confirm revoke**. An edit to shared content also invalidates affected links. Reverting the edit will not restore them.

## Findings and changes

| Area | Finding | Change and verification |
| --- | --- | --- |
| Visitor access | Host authentication was also the entrance to studio tools. | The production Worker checks an explicit studio membership list. A visitor with an active link was denied both GET and POST access to all 12 private API routes. Private pages sent the visitor to the invitation entrance. |
| Profile disclosure | The earlier viewer shared its endpoint with studio management. | A separate read-only endpoint accepts only open and check operations. It rejects client-supplied identity, changes, off-site requests and excess fields. The wrong user and a revoked link both see an unavailable response. |
| Old invitations | Adding named paths could disrupt existing links. | An additive nullable field and unique index preserve existing rows. The upgrade test started with the old schema and an active invitation. Old fragment links and new paths worked together after migration. |
| Multiple tabs | An open sharing panel could show stale permission data. | Opening or refreshing the panel updates permissions separately from the displayed profile. A changed revision prevents new approvals until reload and review. Inputs lock during requests. |
| Session cleanup | A hidden tab or delayed request could retain an outdated view. | The reader cancels pending work, clears content and questions on hide or close, and rechecks on return. A failed access check closes the view. The journey covered revocation while a conversation was open. |
| Regression fixtures | A new profile fixture changed a revision used by an unrelated scheduled billing check. | The candidate now has a separate test identity. The original check still requires an untouched billing workspace. Test databases use the ordered migration journal. |

## Verification

Run `npm run verify` from the app directory. The final run passed lint with zero warnings, strict unused-code checks, TypeScript compilation, production build and all 147 tests with none skipped.

| Suite | Observed result |
| --- | --- |
| Domain and persistence | 132 passed, including account isolation, disclosure, concurrent saves, legacy migration, expiration and revocation |
| Compiled Worker and D1 | 2 passed, including all 21 page routes in both workspaces, the visitor boundary, sign-in routing, interview permissions and saved data |
| React journey and call behavior | 13 passed, with 343 distinct button labels, 195 successful command writes and 93 distinct command types in the journey |
| Local Chrome preview | Opened the sample entrance, asked for a career tour, followed the earliest job reference, checked focus and closed the profile |
| Code and dependency checks | `git diff --check` passed and `npm ls --all` reported no dependency tree problems. These checks do not cover current registry advisories. |

The button count measures distinct labels exercised by a simulated DOM journey. It does not establish complete coverage of every control on every device. The journey used disposable D1 storage and test identities. Speech, payment and provider integrations used fixtures. No paid call, payment, real employer invitation or external account sign-in was part of this run.

The build reports a 614,273-byte minified LiveKit client chunk. The interview code imports it on demand. It remains a possible delay on a slow connection when starting a call. The size warning remains enabled.

## Operator notes

- Apply `drizzle/0001_profile_gateway.sql` once after the original migration. Fresh local setup is documented in the [README](../README.md). Retain the additive schema if reverting the UI. Older code will not recognize new paths.
- Set the private server setting `WEBUME_STUDIO_ACCOUNTS` before deploying. It lists verified studio emails separated by commas. Missing configuration denies studio access. Use only a host that authenticates the request and owns the identity headers. Local development mode is for isolated preview.
- For a future employer pilot, admit only the intended account at the hosting layer as a visitor. Leave that account out of the studio list. Create a separate named link for the same email. Verify the link in that account and check that the studio remains closed. A studio member who also receives a profile link retains their existing studio permissions.
- The URL name is visible in browser history and may appear in request logs. Choose a neutral alias if appropriate. The random suffix is independent of the permission record. The profile response is private and uncached. Visible pages check about every 30 seconds and the concierge rechecks before answering or reading aloud. Revocation cannot erase what someone has already seen or copied.
