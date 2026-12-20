# Webume | Legacy Intelligence
## 01 / Product decision
# A career people can learn from
Webume gives a professional more room than a résumé. Legacy Intelligence gives that professional a second choice for each career chapter. They can document how they recognized a problem, submit the lesson for review and see each credited reuse. The owner chooses what appears in a portfolio. Private case evidence stays separate.
### First commercial question
Would two service managers pay for the same specialist's documented observation, without a second call to the specialist? Test a narrow answer before financing a broad marketplace. The initial customer is a packaging equipment service firm. The author may be a retired technician. The reader is a technician investigating a closed ticket, and a qualified reviewer is accountable for the decision.
### A human example
A team sees a crease on cartons from one supplier. A specialist remembers that the symptom followed a packaging batch across two lines. The valuable detail is the comparison across lines. The library can point to that observation and state its limits. It must decline a weak match. A search alone never earns a fee.
### What to keep and what to separate
Keep Webume's living timeline, measurable achievements, evidence, skills and employer-facing presentation. Keep ordinary portfolio use independent of expert participation. Place interviews, private records, agreements, reviewer notes and credits in a separate workspace. No social feed, employer ranking or automatic publication.
### Release sequence
Build a private working edition with a separate rehearsal space. Test historical tickets, recruit two paying design partners, verify independent review and attribution, then add financial settlement. Broader search, live support, voice and additional professions each need their own evaluation. No calendar date overrides a failed release check.

## 02 / Baseline audit
# Preserve the career record
The inspected Elev8Ai-15/Webume main tree was baf1c20002ec47e9f055cb14d1626c0eb9a1d4b7. The repository uses the name Careerory. This edition uses Webume as the umbrella and Legacy Intelligence as the private workspace. The concept and data contract are reused. The original application stays independently deployable.
### What the source establishes
README.md and package.json describe Next.js, React, Clerk, Prisma, Neon Postgres, Blob, Stripe and Anthropic. The Prisma schema separates User.profileData from Experience and ExperienceMetric. The profile service assembles ProfileData. The career service looks up documents, approved testimonials, media and milestones under an owner and experience.
### Integration hazard
The résumé import path deletes and recreates experience rows. A payout or review linked only by a cascading experience key could lose its history. Give each case and revision independent identifiers. Keep a frozen job label and an optional source reference. Require an explicit relink on ambiguity. Never merge people based on email or job text alone.
### First bridge
Support a consented ProfileData JSON import. Show the imported name, roles and selection before saving. Copy only approved career fields and map metrics to the right role. Exclude raw résumés, contact details, employer files, private references and testimonials. Preserve existing chapters and cases. Provide an export compatible with the assembled profile shape and a separate employer print view.
### Later integration in the original application
Add an authenticated export route behind a feature flag using getProfileByClerkId. Pair accounts through a short-lived verified exchange. Map the Clerk identity to an internal subject, never to an unverified browser field. Add a private Launch studio action to the chapter page. Keep the existing public URL and renderer. Run old-profile, re-import, deletion, cross-owner and rollback tests on staging before merging. The canonical product notes referenced on a local machine were outside the inspected tree.

## 03 / User experience
# A studio with two audiences
The personal side tells the story of a career. The operational side captures evidence and tracks reuse. A private owner can explore fictional sample data, switch to an empty personal workspace, or start a profile from a Webume export. Never show sample earnings as personal income.
### Career and interview
Show the current profile, skills, jobs, responsibilities and outcomes. Let the owner print a clean employer view. From a chapter start an interview about one incident. Ask for the observed symptom, the clue, the confirmed cause, the evidence and the exception. Let the author save incomplete work, return to it and inspect the proposed scope before submitting.
### Review and licensing
Keep a draft private. A submission requires an explicit right-to-share declaration. A second person can request a correction or approve the exact revision with a written rationale. Do not let an author approve personal work. Withdrawal stops new matches. Keep earned credits and historical references intact when a revised version replaces an older one.
### Reader and contributor
The reader records a redacted past ticket with an opaque buyer code. The system selects one supported case or declines. Lock the match before the known outcome is disclosed. The reviewer compares the evidence to the original result. Credit a qualifying case once. Give the contributor a statement without exposing ticket text.
### Design and acceptance
Use midnight ink, warm metal accents, a quiet serif headline and high-contrast controls. Anchor the overview in one primary capture action. Make tables readable on phones, give dialogs keyboard focus, respect reduced motion, explain errors in context and keep state visible. Test the complete path with keyboard and screen readers before release. Maintain plain language and explicit empty, offline, declined and stale-edit states.

## 04 / Platform architecture
# Keep decisions on the server
The private build uses React, TypeScript and a Vinext Worker with a D1 database. It can be exercised without connecting a live Webume tenant or installing a heavy local toolchain. The original Next.js and Neon combination remains the integration target. Isolate the domain rules from storage and transport so a migration can be checked against identical fixtures.
### Request path
The browser sends a typed intent and last seen version to a same-origin endpoint. The server derives identity, checks content type and payload limits, validates fields, loads the allowed workspace and checks its version. The domain applies the transition. Persist changed records and the revision in one database batch. Reject stale versions and reload instead of silently losing an edit.
### Records and boundaries
Store profile and chapter identities, case revisions with source snapshots, consent, review state and scope, redacted ticket matches, review outcomes and credit entries. Partition all access by owner and workspace. Keep sample activity separate. Issue narrowly scoped reviewer access that expires. Do not expose the rest of an author's workspace to a reviewer.
### Production evolution
On Neon, map owners, memberships, chapters, case versions, licenses, approvals, tickets, uses, accruals and transfers to relational tables. Index workspace and status, model and version, reviewer and expiry. Constrain one credit per qualifying customer incident. Add tenant policies, immutable financial events and a transactional outbox. Reconcile counts, owner links, foreign keys and total cents before any cutover.
### Operating envelope
Start with bounded pilot datasets and synchronous writes. Instrument median and p95 latency, declines, write conflicts, model costs and review age. Move document processing and notifications to workers with deduplication, bounded retries, dead-letter inspection and replay. Paginate before lifting the pilot cap. Cache only approved redacted material by tenant, version and permission scope. Invalidate on withdrawal.

## 05 / Knowledge and trust
# Distinguish a clue from a claim
A résumé metric is a claim. An interview is an account. A qualified review establishes whether an account is supported for a particular audience. Successful historical reuse is another separate event. Keep those labels distinct throughout the product.
### Interview design
Use a guided interview without external credentials. Offer an optional server-side model for a follow-up question with explicit consent. Send only the fields needed for the question. Never send the full profile or buyer ticket. No background training, automatic approval or machine control. Review generated content with the author before it becomes evidence.
### Search design
Begin with transparent model filtering and overlap of symptom and distinguishing details. Return the referenced version, clue and limitations. Decline missing evidence, conflicting candidates and unsupported equipment. Record the decision before a reviewer sees the answer. Measure false matches and missed matches separately. Avoid presenting similarity as probability.
### Evaluation before expanding
Freeze the original holdout set. Add unseen equipment, misleading terminology, wrong product revisions, malicious text, unsupported language and revoked licenses. Have two qualified reviewers adjudicate disagreements. Compare a hybrid keyword-plus-vector retriever against the simple baseline. Ship it only if grounded correctness improves without weakening refusals, increasing unacceptable risk or breaking latency and cost budgets.
### Protection and accountability
Obtain legal review of contribution rights, employer restrictions, confidentiality, correction, removal, payment disputes and beneficiary claims. Check licenses at ingestion and before each use. Separate identity verification from technical qualification. Restrict the pilot to closed incidents and non-sensitive records. Require a separate industrial safety review for any future live advice. Provide a complaint channel, a pause switch and an incident owner before customer use.

## 06 / Revenue operations
# Pay for confirmed reuse
Proposed pilot price is $500 per service company for five past incidents and a private handoff guide within 30 days. Collect a paid commitment before accepting customer material. Expert interview compensation is a separate negotiated expense. These are test assumptions. A simulated or estimated credit never moves money.
### Pilot economics
Two firms at $500 produce $1,000 in receipts if collected. Seven eligible matches at $25 cost $175. That leaves $825 for direct labor, processing and delivery before setup and overhead. At an illustrative $75 per delivery hour, eleven hours consumes that entire balance before other costs. Track time from the first call. Do not assume all correct answers qualify for payment.
### Attribution policy
Record buyer, stable ticket identifier, approved case version, contributor, agreed fee in integer cents, currency, evidence and decision. A decline, view, duplicate or unconfirmed match earns zero. Use one credited source per ticket in the pilot. Route multiple claimants and corrections to manual review. Pause disputed settlement, preserve the original and issue compensating entries.
### Payment integration
The existing Stripe subscription integration does not establish an expert payout system. Implement separate connected-account onboarding, commercial terms, verification, tax and compliance review, charge collection and transfer reconciliation. Require a settled invoice and authorized decision before release. Verify provider events, deduplicate replayed events, test refunds and partial reversals and reconcile statements daily. Start in test mode.
### Pricing after the pilot
Ask for a second paid review at the same price. Learn which work repeats, the cost of independent review and the customer's budget authority. Trial monthly access with a usage allowance only after a paid reorder. Keep one-time enterprise setup separate from recurring revenue. Introduce private company libraries before opening cross-company discovery.

## 07 / Pilot protocol
# Eight weeks to a decision
Use the six-page Legacy Intelligence Pilot Kit as the operating worksheet. The timeline starts with recruitment. Software can be exercised with synthetic records immediately. Rehearsal activity does not count as customer evidence.
### Weeks 1 and 2  /  Discovery
Founder interviews ten packaging service managers about repeat visits, cost and existing tools. Continue if three independent firms report the same costly pattern. Seek two written $500 commitments. If managers do not buy, change the problem or offer before adding features.
### Weeks 3 and 4  /  Library
Obtain agreements, ownership evidence, contributor terms and payment confirmations. Recruit three qualified specialists. Collect four permitted cases from each and independently review them. Keep buyer holdouts out of that library. Freeze the search configuration and evaluation protocol.
### Weeks 5 and 6  /  Blind comparison
Each buyer withholds five verified causes. Two comparable readers receive the same opening facts and time limit. Alternate roles. One uses ordinary tools and the other adds the library. Record both answers and times before disclosure. Include two unsupported examples outside the ten. Compare median time on pairs where both were correct.
### Weeks 7 and 8  /  Decision
Deliver each buyer's report and checklist privately. Verify attribution, pay contracted amounts through an approved process and request a reorder. Require at least seven of ten correct, both controls declined and no unsafe advice. Beat the baseline on accuracy or tie and reduce matched time. Require one approved case used at two paying firms, positive contribution before setup and a paid reorder.
### When results disagree
If customers value private handoffs but reject shared licensing, sell internal knowledge preservation. If live calls are doing the work, price expert consultations independently. Stop expansion after a safety failure or unresolved rights dispute. Ten tickets justify at most another controlled round.

## 08 / Delivery and release
# From private build to operations
The private edition is the first release. The engineering handoff lists what actually ran, which tests were performed and what remains. Later stages are gated by observed results, authorized access and independent review.
### Stage A  /  Private edition
Product owner tests a synthetic career, profile import, case, review, decline, double use and statement. Engineering checks account boundaries, revision races, duplicate tickets, invalid submissions, withdrawal, deletion and export. Verify desktop and phone layouts. Keep a clean zero-data path.
### Stage B  /  Controlled customer trial
Recruitment and agreements precede real records. Establish buyer organizations and independently verified reviewer membership. Validate redaction, deletion deadlines and recovery procedures. Obtain written review of trial rules. Enable separate reader accounts and locked answer custody. Rehearse using test organizations, including a revoked invitation and a customer data export.
### Stage C  /  Limited commercial release
Integrate Webume behind a flag in a non-production environment. Test subscription and payout lifecycles separately. Complete accessibility, privacy and security reviews. Operate a support queue with named responsibility. Set a recovery target of four hours and a data-loss target of one hour, then prove both in a restore drill. Budget model usage and cap exposure before enabling live transactions.
### Stage D  /  Scale by evidence
Use staged releases to one organization, then a cohort. On regression, turn off new matching or transfers, revert the application to a compatible version, preserve the ledger and replay only verified events. Review failures weekly, reconcile money daily and review access monthly. Add a new industry only after recruiting domain reviewers and repeating the benchmark.
### Longer horizon
Explore multilingual interviews, verified live consultations, licensed training and inheritance of contractual proceeds after the core service earns renewals. Each requires explicit rights, outcome measures, operating support and a separate launch decision.
