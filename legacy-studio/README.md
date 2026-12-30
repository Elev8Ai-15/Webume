# Webume | Legacy Intelligence

Private pilot studio for preserving the expertise behind a career. Read docs/PLAN.md for the design, docs/OPERATIONS.md for the architecture and integration/webume/README.md for the optional source-side export route. This standalone v25 app has its own dependency lock, build and test commands. Run them inside the legacy-studio directory. The original Webume application remains at the repository root.

## Try it

- Open **Employer profile → Employer insights** to explore the sample dashboard or visit `/employer?mode=sample&insights=1`. In Personal, offer optional activity sharing when creating a new link. Readers can decline and still see the entire selected profile. See [Phase 25 employer insights](docs/EMPLOYER-INSIGHTS.md).

- Open **Employer profile → Preview entrance → Open profile** to try a private invitation without issuing one. In Personal, use **Customize → Preview selection → Share profile** to create an expiring link for one account. The site must separately admit the visitor. See the [Phase 24 access and stabilization audit](docs/EMPLOYER-GATEWAY-AUDIT.md).

- Open **Employer profile → Career concierge** in Sample. Ask “Who did they coach?”, “When was that?” and “What came next?” Follow each answer back to the role. See [Career concierge](docs/CAREER-CONCIERGE.md) for per-link controls and on-device voice.

- Open **Employer profile** from Overview or My Webume. In Sample mode (`/employer?mode=sample`), choose Team development and ask “Who did they coach?” In Private, use **Customize** and review the preview before creating an account-specific link. See the [employer experience guide](docs/EMPLOYER-EXPERIENCE.md).

- Choose **Sample → Webume for teams** or open `/discover?mode=sample`. Try a retail or packaging case, save a plan and submit a fictional request. The owner can approve the same team and open Payments. See the [customer onboarding guide](docs/CUSTOMER-ONBOARDING.md).

- Choose **Sample → Payments → Start payment rehearsal**. Follow a fictional Pilot or Team order through approval, a failed check, recovery and a refund. The [commercial activation guide](docs/COMMERCIAL-ACTIVATION.md) explains the separate controls for paid accounts. Live billing, scheduled monitoring and invitation delivery require operator setup.

- Choose **Sample → Customer rollout → Start rollout rehearsal**. Release a seat, recover a simulated email failure, check the two plan prices and open the customer journey. See [Customer rollout](docs/CUSTOMER-ROLLOUT.md).

- Choose **Sample → Private beta → Start beta walkthrough**. Accept both fictional invitations, simulate case approval and payment, then enable or suspend matching. See [Private beta](docs/PRIVATE-BETA.md) for the access rules and verification results.

- Open **Executive Command Center** from Overview. In Sample choose **Add sample customers** if available. Inspect the chart, follow an alert and export aggregate results. See [Executive guide and cleanup audit](docs/EXECUTIVE-AUDIT.md).

- Choose **Sample → Renewals → Start renewal walkthrough**. Offer a second Pilot or a monthly Team plan, switch to the customer and follow approval through payment and access. See [Renewals](docs/RENEWALS.md).
- Choose **Sample → Customer retention → Start retention sample**. Plan a reader follow-up, review the evidence and check what qualifies as a repeat payment. See [Customer retention](docs/RETENTION.md).
- Choose **Sample → First match guide → Start retail walkthrough**. License a case, check a closing discrepancy and hand the reader a private report. See the [First match guide](docs/ACTIVATION.md).
- Choose **Sample → Customer plans**. Submit a fictional request, review it as the owner and simulate the first payment. See [Customer plans and the Sales desk](docs/CUSTOMER-PLANS.md).
- Choose **Sample → Launch desk → Start pilot drill**. Reconcile a fictional $25 transfer and follow the seven [pilot checks](docs/LAUNCH.md).
- Choose **Sample → Pilot access → Run contribution demo → Contributor** to see a fictional case earn one $25 test credit. See [Contributions and royalties](docs/CONTRIBUTIONS.md).
- Choose **Sample → Pilot access → Open registration** to rehearse customer enrollment, owner decisions and contributor feedback. See [Pilot access](docs/PILOT-ACCESS.md).
- Choose **Sample → Revenue → New customer** to rehearse setup, payment checks and renewal changes. See [Customer operations](docs/CUSTOMER-OPERATIONS.md).
- In Sample, choose Revenue and run the sample pilot or select Coastline Cartons. Choose **Prepare a private pilot report** to preview the reader’s results, share the snapshot and try a follow-up request. See [Private pilot reports](docs/PILOT-REPORTS.md).
- Open Marketplace in Sample, choose a reviewed case and simulate a Pilot checkout. Compare a closed incident and switch to the sample reviewer for a buyer reply. See docs/MARKETPLACE.md for publishing, access and test boundaries.
- Open Revenue in Sample and choose Run sample pilot for the fictional package, payment, royalty and refund flow. See docs/REVENUE.md for the test-only Stripe configuration and limits.
- Open Organizations in Sample, then follow the role prompts through independent review, license activation and a locked ticket comparison. See docs/PARTNERS.md for the complete rehearsal and operating limits.
- Open Career stories in the overview, or follow the link after saving an interview. The private editor lets the author decide which stories appear in the employer view. See docs/CAREER-STORIES.md for the workflow and privacy checks.
- Start in Sample. In Review desk select Test a match, then Fill a sample ticket and Lock and compare. Compare the returned clue with the fictional ground truth. Enter a rationale and minutes, select the correct-and-material option and record the outcome. The ledger adds one $25 test entry.
- Try a different ticket with an unsupported model. The system declines. A repeated ticket under the same buyer is blocked. Select one buyer to export a private CSV.
- In Knowledge vault open the draft and resume it. Add a specific confirmation source and exception. Review the disclosure, submit, then simulate a peer decision in Sample.
- Switch via the Sample button or initials. Personal starts empty. In My Webume edit your profile or import a ProfileData JSON file. Add a chapter, then capture an incident. A personal case may be saved, submitted or withdrawn. Only the separate named reviewer can approve it. The current owner-private deployment cannot admit another person. No invitation sends an email or grants site access.
- Employer view prints a profile and can save a portable web page. Inspect it before sharing. Private data export contains sensitive notes and is intended only for the owner. Archive export is one-way. Import accepts a career profile, not a full workspace backup.

## Stability checks

Run `npm run verify` after installing dependencies for the complete automated check. See [Phase 21 verification](docs/CUSTOMER-ONBOARDING.md), [Phase 20 verification](docs/COMMERCIAL-ACTIVATION.md), [Phase 19 verification](docs/CUSTOMER-ROLLOUT.md), [Phase 18 verification](docs/PRIVATE-BETA.md), [Phase 17 verification](docs/EXECUTIVE-AUDIT.md) and the [earlier calibration audit](docs/STABILITY-AUDIT.md) for coverage and limits.

## Portable development setup

Use Node.js 24, npm and a modern browser. Unzip first. In the directory containing package.json run the following commands in order. Apply the migrations in order to a fresh local database. For an existing database, run only the missing migrations.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:worker
npm run test:journey
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_slow_spiral.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_profile_gateway.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_profile_activity.sql
npm run dev
```

Open the loopback address printed by the last command. The optional development sign-in path is /signin-with-chatgpt?return_to=/ on that local address. The portable starter can simulate one test user there. A development session without an identity uses temporary tab storage for interaction testing. It cannot issue invitations. Hosted requests require platform identity. Never expose development mode or trust identity headers on an open origin.

Before deploying the compiled Worker, set the server-only secret `WEBUME_STUDIO_ACCOUNTS` to the comma-separated signed-in emails of authorized studio members, including the owner. A missing or empty setting blocks the studio. Exclude employer viewers. They use the separate, read-only `/p/` entrance with an active invitation and site access. This setting does not grant site access or replace the host’s verified identity.

This distribution excludes the hosted project identifier, runtime data and deployment credentials. No keys are needed for guided questions, D1 emulation, matching or simulations. The optional external question requires server-side ANTHROPIC_API_KEY and INTERVIEW_MODEL. See docs/OPERATIONS.md. No live billing gateway is connected. Stripe test mode requires server configuration.

## Project layout
- app contains the responsive studio, profile, vault, interview, review desk, ledger and same-origin API.
- domain contains validation, state transitions, projections, matching and D1 repositories.
- db and drizzle contain the schema and ordered migrations. Do not edit a migration already applied.
- tests contains the domain, D1 and compiled Worker checks.
- integration/webume contains an optional Clerk-protected route for staging in the original app.
- docs/RUNTIME.md documents the underlying framework starter. Where its initial defaults differ, this readme and the actual manifest take precedence.
- public holds original artwork and local font subsets with their licenses.

## Release limits
The private edition is for educational, historical rehearsal with non-sensitive data. Sample career details and companies are fictional. A credited use is a test event, never proof of payment or an enforceable contract. The app has no live equipment interface. Do not enable production advice, paid operations or shared customer data until the gates in the plan have been cleared.
