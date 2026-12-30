# Phase 22 · Employer experience

See the [Phase 24 access guide and audit](EMPLOYER-GATEWAY-AUDIT.md) for personalized URLs, account requirements and rollout checks. New links support the [Phase 23 career concierge](CAREER-CONCIERGE.md). Links issued before this option was available keep the original profile search described below.

## Explore a career

From Overview or My Webume, open **Employer profile**. The Employer view print dialog also links to this page. The original print and HTML exports keep their own preview and include the full employer copy. Customizing a private link does not redact those separate exports.

In Sample mode, open `/employer?mode=sample`. Try the following with the original fictional data.

1. Select **Team development** and open **Service Lead**. A role from 1996 describes teaching new technicians to document repeat service calls.
2. Ask “Who did they coach?” and follow **View Service Lead** to the source. Ask about Kubernetes to see how the guide handles missing evidence.
3. Choose **Customize**, remove a role and preview the result. The skill filters and answers use only the remaining material. Sample cannot issue links.

## Share a selection

1. Add a display name and one or more chapters in My Webume. In Career stories, review the wording of any interview you want to use and explicitly include it in employer view.
2. In the private Employer profile, choose **Customize**. Location starts hidden. Review each selected role’s employer, dates, full description, responsibilities and figures. Check the summary and skill list separately for references to omitted roles. Each selected story includes all four parts and its skill tags.
3. Choose **Preview selection**. Expand roles to check all text before sending. Changing this selection affects the next link only. Reloading restores the initial selections.
4. Try **Preview entrance → Open profile**. Close the profile and select **Back to preview → Share profile**. Enter the email of the recipient’s signed-in account, review the URL name, choose 7, 14 or 30 days, and approve the preview. The URL name can appear in browser history or server logs. Pick a neutral name if that matters. Creating a private link saves the permission. It sends no email. Open the link yourself to verify the read-only result. Copy it for the intended recipient only.
5. Use **Share profile → Revoke → Confirm revoke** to end access. Changing any shared content also ends access to affected links, even if the edit is later undone. Hidden fields and unselected roles can be edited independently. A new story requires a new selection to appear.

The hosting audience is a separate prerequisite. In an owner-only deployment, only the owner can test the hosted view. A link cannot invite someone to the site or grant them membership. Do not broaden access to the full studio just to test a link. The automated journey uses isolated identities and disposable storage.

## Optional activity sharing

For a new Personal link, **Offer optional activity sharing** makes the choice available to its named reader. The option starts unchecked. Opening the link, browsing privately or using an older link creates no activity report for that visit. See [Employer insights](EMPLOYER-INSIGHTS.md) for the invitation filter, counting rules and erasure controls.

## How it works

- `POST /api/employer` requires the signed-in identity, a JSON request and the employer action header. Sample and Personal use separate partitions. Only the caller can issue or revoke links from their own Personal workspace. The server constructs the view from stored records. A client cannot supply a different owner or replacement content.
- A grant uses the existing D1 invites table with a distinct career prefix, named recipient, expiry, field choices and selected record IDs. It stores no duplicate story or profile text. Issuance uses the studio revision, so an old tab cannot approve new content. The limit is 25 active links per owner with up to 100 roles and 100 stories per link. Expired grants stop working immediately and are cleaned on the next issuance or workspace clear.
- New links use `/p/<name>-<unique suffix>`. The entrance loads without personal content. Choosing **Open profile** checks the signed-in account through `POST /api/reader`. Older links use `/employer?view=shared#<id>`. The client submits the fragment in a POST body to the same reader endpoint. A missing fragment in shared mode fails closed. The viewer sees the selected copy and expiry only. The route checks the owner or the invited account before and after loading the data. The response uses private, no-store caching. The viewer clears on tab hiding and checks again on return. Visible pages recheck every 30 seconds. Previously seen text or copies cannot be recalled.
- Skill names come from the selected profile and stories. The interface distinguishes candidate-tagged stories from related wording in descriptions and responsibilities. It never assigns a proficiency score.
- With basic profile search, the browser searches exact approved passages using BM25, a small vocabulary of related terms and a few structured question patterns. It shows quotations with links to the supporting material. This is a local search feature. It does not call a generative model, save questions, verify claims, or make hiring recommendations. Wording and common terms can produce imperfect matches. Check each source in context.

## Verification

Run `npm run verify` from this application directory. The profile tests in `tests/studio.test.mjs` cover selective disclosure, story withdrawal, simultaneous writes, grant boundaries and grounded answers. The compiled Worker suite checks authenticated requests and the production router. The React journey exercises filters, questions, source jumps, preview, issue, recipient access, unrelated-account denial and revocation using a disposable D1 database. No external recipient, microphone, paid model or live database is needed.
