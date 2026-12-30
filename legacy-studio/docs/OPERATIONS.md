# Implementation and release notes

## Test billing
See docs/REVENUE.md for account scope, the optional Stripe sandbox, reconciliation and the simulated royalty workflow. Billing is stored under the organization record and shares the existing revision check and database transaction. No additional migration is needed.

## Organization workflow
See docs/PARTNERS.md for organization accounts, named membership, reviewer checks, license controls, historical ticket comparisons and access tests. The original individual command guide below describes the separate studio workflow.

## Boundary

The [employer gateway](EMPLOYER-GATEWAY-AUDIT.md) separates site visitors from studio members. Set the server-side `WEBUME_STUDIO_ACCOUNTS` list before deploying. Include the owner and any approved studio users who need team, invitation or review tools. Keep employer-only accounts out of this list. A blank list closes the studio. Host admission and the app’s record-level permissions remain separate checks.

The hosted app expects the private platform to supply authenticated user ID and email. In development only, an anonymous preview uses session storage after the API returns 401. No browser fallback may post to a different owner's store. Never self-host the Worker on an origin where the public can supply those headers. Replace the trust adapter with a server-verified session first.

## Wire contract
GET /api/studio?mode=personal or mode=sample returns data, version and coach availability. POST requires application/json, the X-Webume-Action header set to studio and a same-origin client. Send mode, current version and cmd. Zod parses a closed set of operations. No caller-controlled account identifier is accepted. A 409 means reload before retrying. A 400 means validation or business rules failed. Signed-out calls receive 401. Cross-site or missing intent headers return 403. The private browser uses no query-string access tokens.

The four D1 tables hold independently addressable records, per-workspace commit versions, invitation grants and model-use counters. The primary key on space and version rejects competing mutations. The revision insertion and all row deltas share one transactional batch. The database returns a consistent read of head and records. A credit's primary key is the locked ticket ID. Amounts are calculated server-side. The revision log stores event type and timestamp, not copies of sensitive content. Clearing removes records and outstanding grants, preserving revision metadata and rate-limit counters. This is not a regulated financial ledger. Data erasure requirements for processors, logs and backups remain a production workstream.

## Command guide
- profile, import and chapter capture the portfolio. Repeated role, company and start date tuples are skipped on import. Existing case labels stay fixed. A chapter with current cases cannot be removed.
- save accepts draft or submission. Submitted content locks. A return can produce a new version with the original series ID. Withdrawal blocks new matching and unsettled scoring. An approved case needing correction must be withdrawn and recaptured in this edition.
- invite creates a single-resource random code valid for 24 hours and a named email. A new grant invalidates the old one. No delivery service runs. The receiver also needs separately authorized site access. A fragment is passed by the app to POST. The server checks email, distinct identity, resource and action. Do not forward links. No server response to the reviewer includes the workspace.
- review and score require a valid grant in personal mode. Only sample mode permits role simulation. The reviewer confirms an historical result. Technical qualification, license validity, invoice settlement and proof of a second reader require independent operational verification outside this pilot.
- match requires a buyer and ticket ID, ordinary answer, timing, model and redacted description. Exact normalized model, two shared symptom words and one distinct clue word are required. A tied best score declines. English terms are normalized to ASCII. False positives are possible. Buyer codes are filters owned by a single studio account, not separate buyer accounts.
- credits are $25 test accruals in USD. No financial accounts, webhooks or transfers are enabled. No model can post an approval.

## Optional interview coach
Only enable the two server variables in a protected staging environment after consent review. The interface then exposes one explicit button on the observation step. The endpoint sends only the observation and clue plus a fixed system prompt to the Anthropic Messages API. It caps calls at ten per account per UTC day and limits response length and duration. A failure consumes quota and leaves manual prompts available. Model availability, vendor terms, costs and live inference require separate verification. No external model powers search.

## Runbook
1. Run the type check and the isolated domain suite. Build the Worker and run its contract test. Tests use a fresh ephemeral Miniflare D1 instance. They do not contact a customer database.
2. In a staging copy, verify that two different authorized accounts can receive a scoped review and that a third cannot. Keep the public audience disabled. Compare a portable profile export to its employer view. Check keyboard navigation, mobile text sizes and local-language fields.
3. Before real pilots independently verify credentials and agreements, exercise isolation with authorized hosted accounts, and implement audit retention, signed payment events, monitoring and backup/restore. The present limit per workspace is 40 chapters, 100 cases, 120 tickets and 600,000 serialized characters. These bounds are for interaction testing. Stress-test before using real volume.
4. Roll back with the last compatible code build. Preserve the database. Do not replay the initial migration on a populated environment. If incorrect matches occur, withdraw affected cases, pause new usage, review exported evidence under authorized procedures and re-evaluate the holdout set. Never treat a sample credit as a payable.

## Evidence inspected
Repository main tree baf1c20002ec47e9f055cb14d1626c0eb9a1d4b7, including README.md, DESIGN.md, HANDOFF.md, package.json, prisma/schema.prisma, src/proxy.ts, src/lib/types/profile.ts, src/lib/profile/profile.service.ts, src/lib/profile/career.service.ts and src/app/api/export/ats/route.ts. Source https://github.com/Elev8Ai-15/Webume
Pilot rules follow the six-page Legacy Intelligence Pilot Kit. The optional request shape follows https://platform.claude.com/docs/en/get-started
