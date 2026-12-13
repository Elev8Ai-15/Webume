# Careerory • Product and engineering review

**December 13, 2026** · Repository `Elev8Ai-15/Webume` · Starting point `main` at `baf1c20`

## Product judgment

The strongest reason to share Careerory is the extra context a hiring manager can get from one job. A ten-year role can include promotions, projects, challenges, measurable results and firsthand recommendations. A single resume paragraph rarely conveys those connections. The implementation now lets a visitor scan the portfolio, open a particular chapter, inspect its supporting work and move to the next role without a login.

The biggest risk was losing that work on the next resume upload. The previous importer deleted every job before recreating it. Even a near-identical resume could break the connection between the role and its photos, milestones, documents and recommendations. Protecting that connection was the first priority.

## Basis and boundaries

I compared the [March blueprint](../notes/webume-comprehensive-analysis-2026-03-24.md), [September review](WEBUME-REVIEW-2026-09-06.md), [handoff](../HANDOFF.md), [design guide](../DESIGN.md), deployment notes, history, current application and saved September project summary. The full canonical product document and Vision Plan v2 referenced on a separate machine were unavailable. The specific later decisions in the handoff and project summary guided the work.

- Keep Careerory as the product name. Webume remains the repository and infrastructure name.
- Keep one executive design, the maroon accent, a free profile and public link, and the existing $9.99 monthly Pro plan. No public signup gate, feed, likes, comments or blockchain.
- I chose the eight-section option recommended in the handoff. The notes left four versus eight open. Each section appears only when it has material. The owner can use a short profile without filling eight forms.
- This is an implementation for review. The handoff's ten-founding-profile milestone remains unverified. A sample profile does not count toward that milestone.

## What changed and why

| Area | Finding on main | Implementation |
|---|---|---|
| Career Tree | Relational jobs and approved evidence existed. The detail page repeated a single-item timeline. | A dedicated workspace at `/career-tree`, chapter navigation, project and challenge narratives, editable routines and employer information, plus next and previous chapter links. |
| Import | PDF or TXT uploads wrote immediately. Replacement detached work history from proof. | PDF, DOCX body or TXT becomes a private preview. Select additions and separately opt into replacing the header and qualifications. A live profile requires confirmation before changes become visible. |
| Interview | Owners had to translate their story into fields themselves. | Five prompts accept typed or dictated answers. Owners can keep their own wording or ask for a structured draft and follow-up. Inserting a draft changes the form only. |
| Public presentation | Owner preview omitted evidence from the main public page. Gallery images could not be selected as portraits. | Preview shows approved recommendations, milestones and gallery. A gallery photo can become the portrait. Public links have downloadable QR codes generated in the browser. |
| Credibility | A successful recommendation submission could immediately display an expired request. | The contributor sees a receipt. One-use checks and owner approval remain. The inviter still shares the link manually. Names and relationships are self-reported. |
| Applications | A generic keyword list was the entire free assessment. Tailored drafts were stored but hard to retrieve. | A browser-only posting comparison accompanies the general heuristic. Pro generates a tailored resume, cover letter and practice questions. The ten latest drafts can be reopened. Owners can download the master resume or the selected draft as a PDF. |
| Ownership | The landing page promised export and deletion. The settings page offered only visibility and URL controls. | Free JSON download and typed confirmation for clearing portfolio content. Separate gallery deletion now requests removal of owned Blob files. Login and subscription remain. |
| AI operations | A fixed model, helper functions marked as server actions, a non-atomic import cap and no application cap. | Server-only processors, explicit provider choice, structured output checks, bounded attempts, no automatic retries, per-owner counters and generic errors. |
| Delivery | Every build invoked migrations. Fonts required a separate remote build step. | Production and explicitly configured previews use different connection settings. Unconfigured Vercel previews expose a fictional example only. Fonts ship with the app. |

## What a visitor can see

| Chapter section | Source |
|---|---|
| Overview | Company, title, dates, role description, industry, location and company context |
| Responsibilities | Owner-reviewed scope and duties |
| Projects | Named work, personal contribution and optional outcome |
| Achievements | Metrics and dated milestones including promotions and awards |
| Challenges | A specific obstacle, how the owner responded and the result |
| Media and evidence | Job-linked photos and external work samples, awards or letters |
| Recommendations | Approved statements attached to this job |
| A day in the role | Times and activities in the owner's chosen order |

The public page is an application link. There is no people directory or employer ranking. Testimonials establish what a contributor wrote. They do not independently establish identity, dates of employment or credential validity. The credential signature field remains unused.

## System and data flow

Next.js App Router serves public, authenticated, invitation and webhook routes. Clerk identifies the account. A server-side lookup maps it to the local owner. Prisma reads and writes PostgreSQL. The existing Experience row owns the new project and challenge arrays. Keeping each story inside its job avoids a second set of identities for entries that have no independent permissions. Metrics, documents, recommendations, activities and images still retain their own records.

The import parser reads the source in memory. Careerory does not save new raw resume files or source text. The reviewed import locks the owner's user row and appends selected jobs in one transaction. The duplicate key uses normalized employer, role and start date. A changed date format may still create a duplicate. A repeat with a changed end date is skipped, so update that chapter manually. Replacing header data replaces skills, education, certifications and achievements together. Select only the roles if those details should stay unchanged.

The app sends a whole PDF or extracted document text to a single configured processor. The interviewer sends the chosen topic and answer. The application writer sends professional details and job text, excluding separate email, phone, website, location and database ID fields. Free text may contain personal data. The code requests non-stored OpenAI responses and never switches providers after a failure. Provider retention and contractual terms remain deployment decisions. The browser may send speech to its own recognition service. An answer can always be typed.

I retained the existing five import attempts and selected five interviewer drafts and ten Pro application attempts per owner per 24-hour window. These are provisional cost controls. Failed provider requests use an attempt. A single application attempt covers the resume, letter and questions. The database stores counters without prompts. These controls do not impose an overall dollar ceiling. Set a provider budget before increasing public traffic.

## Reliability, trust and remaining work

| Priority | Decision or risk | How to close it |
|---|---|---|
| Before production | Live provider access, webhooks, account configuration and billing were outside this local verification. | Use isolated preview credentials. Check real sign-in, a consented test document, both publication states, Blob removal and Stripe test checkout through cancellation. Confirm the actual monthly price in Stripe. |
| Before sharing personal information | Public contact fields are visible. A private portfolio does not revoke already shared files. | Preview as a visitor. Remove unwanted gallery files before clearing content. Review permissions on externally hosted links. Inventory historical public resume uploads separately. |
| Before relying on AI | Checks catch unsupported numbers and several changed facts. They cannot prove meaning or identify every exaggeration. | Compare output with its source. Try a sparse resume, missing dates, multi-role tenure and a posting containing unsupported requirements. Verify browser speech on a physical phone. |
| Before measuring growth | The total view count excludes the signed-in owner but may include reloads and automated traffic. | Treat it as page views. Measure real shares and feedback from the founding group before treating it as recruiter demand. |
| Before expanding scope | Employer messaging, verified identities, directories, job-board transfers, voice cloning and team administration require additional product or service decisions. | Keep the current candidate-led flow. Assess these separately after the founding-profile trial. |

Older documents refer to past environments and other ventures. Nothing in this change migrates their data, sends invitations, creates billing products, upgrades an account, removes historical blobs or publishes a real person's profile. The legacy repository notes warrant a privacy review before making the repository public.

## Verification record

- The starting branch passed 46 tests. The expanded suite passed 67 tests across 14 files with an isolated local PostgreSQL instance. Two integration cases are opt-in. One sent twelve simultaneous requests to each of two five-attempt limits. The other reimported a profile and checked that its job ID, linked evidence and stories survived.
- A fresh local PostgreSQL database accepted migrations 0001 through 0004. Prisma reported an empty schema diff. PDF rendering, DOCX extraction, request validation, billing logic, recommendation replay, scoped exports and both AI adapters have automated coverage. The adapter tests simulate transport responses and make no paid calls.
- An isolated Chromium run used a simulated Clerk identity, actual Next.js pages and server actions, a local database, and a separate visitor session. It covered manual entry, interview text insertion, challenge and routine editing, document links, anonymous access before and after publication, QR download, invitation submission and moderation, reviewer email omission, free export, Pro gating, unpublishing and clearing the test portfolio. The sample chapter also fit 320, 375, 390, 768 and 1440 pixel viewports.
- Clean installation, TypeScript, lint, build and package audit are release checks. The dependency audit returned zero reported vulnerabilities for this lockfile during the review. It cannot establish that the application is free of defects. Local checks do not certify the production service.

## Technical references

[AI SDK structured data](https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data) · [Anthropic model catalog](https://platform.claude.com/docs/en/models/overview) · [OpenAI model catalog](https://developers.openai.com/api/docs/models) · [OpenAI file inputs](https://developers.openai.com/api/docs/guides/file-inputs) · [OpenAI structured output](https://developers.openai.com/api/docs/guides/structured-outputs) · [Browser speech recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)
