# Webume Legacy Studio · Calibration and stability audit

**December 20, 2026** · V7 maintenance release · baseline ac61a72

## Decision

Keep the current private pilot and simulated billing. This maintenance release addresses reproducible issues in the interview, matching, review permissions and app lifecycle. It adds no new product phase. The audit covers the independently deployed Legacy Studio on the Webume development branch. The original application at the repository root, third-party services and production account records are outside this verification.

## Calibration

The same synthetic inputs were replayed against the baseline and revised code. The examples were chosen to expose specific failure modes. They do not measure field accuracy.

| Fixed test set | Baseline | Revised |
| --- | ---: | ---: |
| Supported Atlas 40 comparisons matched correctly | 4 of 4 | 4 of 4 |
| Unsupported Atlas 40 comparisons incorrectly matched | 8 of 10 | 0 of 10 |
| Standard untagged questions mapped to the right field | 6 of 7 | 7 of 7 |
| Direct or polite stop commands recognized | 3 of 7 | 7 of 7 |
| Lint errors | 13 | 0 |
| Lint warnings | 13 | 0 |
| Unused parameters reported by the additional TypeScript check | 1 | 0 |

### Why this matters

The former matcher treated “Carton seams split but we saw no creases” as a positive clue. An accepted match can consume a paid allowance. The revised comparison filters generic language and declines a leading result whose matching terms occur in an explicitly negative clause. A disposable database test verifies unchanged package balance, license allowance, credit count and scored ledger for a contradicted observation. A missed attempt remains in the organization’s own history.

The comparison still uses English word overlap. It needs two symptom terms and a separate clue term in a consented, approved case. It can miss synonyms and reject valid statements that combine a denial with supporting details. It cannot understand every negation or establish causation. When wording is ambiguous, a human should compare the underlying records. Before commercial use, measure errors on a separate set of authorized closed incidents that did not inform these rules.

## Findings and repairs

| Area | Observed condition | Change and evidence |
| --- | --- | --- |
| Workspace selection | Both studio interview links omitted the mode. Sample could open a Personal interview. | Carry the mode on entry and return. The simulated DOM journey checks both links. Chrome confirmed Sample survived the round trip. |
| Voice control | Polite stop requests could be treated as content. The title prompt failed to map in an untagged transcript. | Recognize explicit stop requests, end on a final caller command, map the standard and adaptive prompts, and keep stop commands out of notes. Tested five ordinary phrases that must continue the call. |
| Draft fidelity | Additional final fragments could disappear and a tagged correction could leave an obsolete suggestion. | Merge committed fragments in order, retain the next sentence of a split correction in the correct field, replace the prior answer on explicit correction, and retain oversized answers for manual review. Recheck spoken web-oo-may and displayed Webume. |
| Call stability | Duplicate subscription events could attach another player. A delayed unsubscribe could remove the new player. A spent daily quota could still advertise live availability. | Track each audio object and retire replaced tracks. Recheck the caller’s daily budget on studio load. Simulated duplicate, replacement, late unsubscribe, denial, reconnect, interruption and quota tests pass. |
| Review access | Withdrawing a case could leave a separate open ticket invitation readable. | Invalidate related ticket permissions in the same database transaction, reject older links on read and prevent a new assignment on the withdrawn source. Historical earned credits remain intact. |
| Request handling | The four write endpoints applied inconsistent origin and size checks. | Share intent, origin, media type and streamed byte checks. Reject an oversize body even without a declared length. Preserve private uncached responses. |
| UI lifecycle | Effects, render-time refs, unused arguments and duplicate handling produced static check failures. | Clean up event listeners and pending loads, derive the prompt counter from state, reuse the brand mark and remove the unused bindings. No new lint exceptions. |

## Regression evidence

**56 tests passed** with no skips or failures. The suite covered 41 domain and database tests, two compiled Worker tests and 13 UI and voice tests. The walkthrough exercised 160 distinct control labels and recorded 65 successful writes across 40 action types.

Run `npm run verify` from this application’s directory with the locked dependencies and Node.js 24. The command runs lint with zero warnings allowed, type checking with unused symbols checked, domain tests, the production build, compiled Worker tests and the simulated UI journey. The Worker tests require the build output. All database tests use disposable local D1 instances.

- The domain and database checks cover profile import, saved chapters, interview drafts, story visibility, reviewer assignments, membership separation, licensing, expiry, stale writes, matching, duplicate credit prevention, invoices, cancellation, refunds, transfer retries and marketplace access.
- The compiled Worker checks cover private endpoints and voice token behavior with test identities. The UI walkthrough covers the Studio, interview, stories, employer export, organizations, marketplace, revenue and persistence after reload.
- A separate simulated voice exercise checked fallback, mute, resume, a spoken correction, an explicit stop, microphone cleanup, a competing save and preserving draft text during recovery.
- A Chrome development preview checked the workspace round trip and employer preview controls. The browser exercise used local sample data. It did not access private user records.
- The installed dependency tree and an offline clean-install dry run agreed with the lockfile. No dependency versions changed. The starter component collection remains separate from the application and was retained to avoid changing the build toolchain during a stability pass.

## Build and performance

Lint completed without warnings. The production build still reports a bundle-size warning. The LiveKit client is about 614 kB minified and 160 kB gzipped. It is already loaded on demand when starting a live call. The shared mountain background is 2.3 MB. Measure first load and time to first audio on a slow mobile connection before choosing an image variant or changing voice delivery. These are file sizes, not measured download times.

The framework also reports that static analysis could not classify some routes. Compiled Worker tests exercised the API paths directly. The local toolchain reported environment proxy notices. This pass leaves the build warning threshold and environment settings intact.

## Release boundaries and follow-up

1. LiveKit and Stripe behavior here used local fixtures. No external call, payment, payout, production database edit, new audience or third-party configuration change was needed. Verify a real authorized multi-account pilot and check actual device audio before expanding access.
2. Test physical mobile browsers, backgrounding, Bluetooth audio and screen readers. The simulated DOM and desktop Chrome checks do not certify mobile or assistive technology behavior.
3. Stripe remains test-only with manual status refresh. Billing readiness still requires sandbox integration testing, automated reconciliation, recipient onboarding and a recovery process. See [Revenue](REVENUE.md).
4. This is a functional and maintainability audit. It includes no external dependency advisory scan, independent penetration test, production load test or compliance certification.
5. The maintenance release does not change the D1 schema. To roll back, redeploy the last known good private build and verify access. Existing invalidated review invitations should stay closed. Reissue a review only for a currently eligible source.
