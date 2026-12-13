# Careerory

**Never rebuild your resume again.** Careerory turns a resume into a living career profile: build it once, update it forever, share it as a link in any job application.

[Product and engineering review, December 2026](docs/CAREERORY-REVIEW-2026-12-13.md) · [Deployment](DEPLOY.md)

Try `/example` and `/example/career/bayline` for a fictional walkthrough. Open `/career-tree` when signed in to build your own chapters. Public portfolios require no signup. The free portfolio and share link stay available without Pro. Each owner decides what to publish.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind v4 + shadcn/ui · Prisma 7 + Neon Postgres · Clerk (auth) · Vercel Blob (uploads) · Stripe (subscriptions) · AI SDK 7 with Anthropic or OpenAI (resume import, interviewer and application drafting)

## Architecture notes

- **Experiences are relational rows** (`Experience`, `ExperienceMetric`, `Document`, `MediaAsset.experienceId`), not JSON — so media/metrics/testimonials attach per-job and future employer search can query them. Header data (basics, skills, education, achievements, certifications) stays in `User.profileData` JSON. `src/lib/profile/profile.service.ts` assembles the combined `ProfileData` shape all renderers consume.
- **Testimonial model is W3C Verifiable-Credential-shaped** (issuer / subject / claims / `vcJwt` signature slot) per PDR amendment A7. Invitations are single use and require owner approval for publication. Signatures and independent identity verification are not implemented.
- Server actions follow the `ActionState` pattern: Clerk `auth()` check first, zod validation, `revalidatePath` after writes.

## Setup

```bash
npm ci
# Supply local-only development variables using DEPLOY.md
npx prisma generate
npx prisma migrate deploy    # use an isolated local database
npm run dev
```

If the database predates `prisma/migrations/0001_init` (it was managed with `db push`), baseline it once instead of running deploy blindly:

```bash
npx prisma migrate resolve --applied 0001_init
```

## Verify

```bash
npx tsc --noEmit
npm run lint
npm test        # includes provider adapter tests with mocked HTTP
# Optional, with a migrated local test database only
CAREERORY_TEST_DATABASE_URL="$DATABASE_URL" npm test
npm run build   # applies migrations to the configured database
```

For a read-only walkthrough without an account or database, run `VERCEL_ENV=preview npm run build` and then `VERCEL_ENV=preview npm start` with `PREVIEW_DATABASE_URL` unset. Browse to `/example`. The same preview setting must be present at build and runtime.

## Webhooks (production)

- Clerk → `/api/webhooks/clerk` (svix-signed, `CLERK_WEBHOOK_SECRET`)
- Stripe → `/api/stripe/webhook` (`STRIPE_WEBHOOK_SECRET`)
