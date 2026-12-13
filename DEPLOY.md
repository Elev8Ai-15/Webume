# Careerory — DEPLOY

Vercel project `webume` (team `bradgpowell1123-2659s-projects`), GitHub-linked to `Elev8Ai-15/Webume` `main`. Push to `main` = production deploy. Manual: `vercel --prod --cwd C:/Users/bradg/dev/Webume`.

## Career Tree release • December 2026

Treat the September inventory below as historical. Confirm current values in the target environment. No keys belong in source control.

### Runtime configuration

| Variable | Behavior |
|---|---|
| `DATABASE_URL` | Local or production PostgreSQL. The normal build runs migrations. |
| `PREVIEW_DATABASE_URL` | Only for an isolated Vercel preview database. Without this value, `VERCEL_ENV=preview` skips migrations and exposes only the public sample and landing page. Never use a production URL here. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Required for account-enabled instances. Use an isolated Clerk app for previews. |
| `CLERK_WEBHOOK_SECRET` | Signed user creation, updates and deletion. The first-visit account fallback covers creation only. |
| `CAREERORY_AI_PROVIDER` | Defaults to `anthropic` with `ANTHROPIC_API_KEY`. Choose `openai` explicitly with `OPENAI_API_KEY` to use the Responses API. No automatic processor changes. |
| `CAREERORY_AI_MODEL` | Optional model ID for the selected provider. Defaults to `claude-sonnet-5-5` or `gpt-6.2-sol`. Confirm account access, PDF support and structured responses. Unset when changing providers unless the new ID matches. |
| `BLOB_READ_WRITE_TOKEN` | Required for the gallery. Give previews their own store. Files are public by URL. |
| `NEXT_PUBLIC_APP_URL` | The origin of the application used for billing redirects. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRO_PRICE_ID` | Needed for Pro checkout and signed subscription synchronization. Keep preview keys and prices in test mode. |

Use Node 24 and `npm ci`. The build generates the Prisma client and runs `scripts/migrate.mjs` before compiling Next.js. The preview database rule applies to the build script and runtime. A direct Prisma CLI migration uses `DATABASE_URL`. Inspect the target before running manual commands.

Migration `0004_career_tree` adds nullable JSONB project and challenge fields to Experience and a per-owner AiUsage table. Existing jobs require no backfill. Verify previous migrations, snapshot the target, run the build, and check migration status. A rollback to the preceding application may leave these additive changes in place. Do not drop populated columns during rollback.

### Release verification

1. Open `/example` on a phone and follow the job link. Confirm the eight destinations and the sample label. In a sample-only preview, private routes redirect to the example and API requests are unavailable.
2. In an account-enabled preview create a disposable profile, add a project, challenge and sample link. Reimport the same document and confirm the original chapter address and link survive. Verify that discarding an import leaves the portfolio unchanged.
3. Publish and open the link and QR code from a separate browser. Submit a one-time recommendation. Verify the owner approval boundary, remove approval, then unpublish. Recheck both the profile and its direct chapter link.
4. With an approved test budget, run one provider request for each workflow. Check a DOCX resume, a PDF with missing dates, dictation in a supported browser and a posting containing unsupported qualifications. Review the draft against the source. A checklist of factual checks is in the review.
5. Use Stripe test mode to verify checkout, signed webhook delivery, portal, cancellation, free access denial and PDF download for a paid account. Test image upload and removal against a disposable Blob store. Export and clear only the disposable profile.
6. Keep secrets scoped to their environment. A preview without an isolated database has no migration path to production through the build script. Hosting policy and provider credentials remain separate operational controls.

## Historical production inventory • September 2026

| Key | Source | Status |
|---|---|---|
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store `webume` (store_X1RD8tnhvUaKNEth), auto-injected | set 2026-09-05 |
| `DATABASE_URL` | Neon via Vercel Marketplace, resource `webume`, auto-injected | set 2026-09-05 |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk app "Careerory", dashboard.clerk.com → API Keys | set 2026-09-05 |
| `CLERK_WEBHOOK_SECRET` | Clerk → Webhooks → endpoint `https://<prod-url>/api/webhooks/clerk`, event `user.created`/`user.updated`/`user.deleted` | after first deploy |
| `ANTHROPIC_API_KEY` | shared Anthropic org | set 2026-09-05 |
| `NEXT_PUBLIC_APP_URL` | https://webume-bradgpowell1123-2659s-projects.vercel.app | set 2026-09-05 |
| `STRIPE_*` | not needed until Pro checkout ships | skip |

Add with `vercel env add <KEY> production --cwd C:/Users/bradg/dev/Webume` (value from stdin, never on the command line).

## L4 check (real request, after deploy)

1. Open `https://<prod-url>/` — landing page renders.
2. Sign up → dashboard loads (proves Clerk + DB).
3. Publish profile → open `https://<prod-url>/p/<slug>` logged out on a phone.
4. `vercel logs <deployment-url>` shows the `/p/<slug>` request.

## Access

Vercel Authentication is OFF for this project (free plan has no preview-only mode; Standard blocks every *.vercel.app URL). Production URL: https://webume-bradgpowell1123-2659s-projects.vercel.app

## Rollback

Vercel dashboard → Deployments → previous → Promote to Production.
