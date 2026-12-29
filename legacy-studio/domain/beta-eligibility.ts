import type { Mode, Studio } from './studio.ts'
import type { Organization } from './partners.ts'
import { freshPayment, plans, report } from './billing.ts'

// Always evaluate from the current revision, including on a direct ticket submission.
export function betaEligibility(s: Studio, o: Organization, mode: Mode, now: number) {
  const account = o.commerce ? { bills: o.commerce.terms, distributions: [] } : o.billing
  const r = report(s, o.commerce ? { ...o, billing: account } : o, now)
  const b = account?.bills.find((v) => !v.voided)
  const bill = r.bills.find((v) => v.id === b?.id)
  const configured =
    (!o.rollout?.intake || !!o.commerce) &&
    b &&
    b.provider === (mode === 'sample' ? 'sample' : o.commerce ? 'live' : 'stripe') &&
    b.cents === plans[b.plan].cents &&
    b.uses === plans[b.plan].uses
  const subscriptionOk =
    !b ||
    b.provider === 'sample' ||
    b.plan === 'pilot' ||
    (!!b.subscription && b.subscriptionState === 'active')
  const paymentState =
    o.rollout?.intake && !o.commerce
      ? 'Awaiting authorization'
      : !b || !bill
        ? 'No invoice'
        : !configured
          ? 'Check plan'
          : bill.state !== 'Active'
            ? bill.state
            : !b.paid || b.paid > now || !freshPayment(b, now)
              ? 'Verification due'
              : !subscriptionOk
                ? 'Check subscription'
                : bill.remaining <= 0
                  ? 'Used up'
                  : 'Funded'
  const clear =
    !o.commerce?.terms.some((t) => t.refundPending || t.disputed || t.failedAt) &&
    !r.operations.failed &&
    !r.operations.issues.length &&
    !r.metrics.flagged &&
    !r.metrics.heldAmount &&
    !r.bills.some((x) => x.disputed)
  const accepted = (role: 'reader' | 'reviewer') =>
    o.members.some((m) => m.role === role && m.joined && m.account && m.betaAccepted && !m.removed)
  const checks = [
    {
      name: 'Named reader',
      ok: accepted('reader'),
      detail: 'The invited reader must accept the role.',
    },
    {
      name: 'Independent reviewer',
      ok: accepted('reviewer'),
      detail: 'A separate account must accept the reviewer role.',
    },
    {
      name: 'Reviewer qualification',
      ok: r.setup.reviewers > 0,
      detail: 'Verify the reviewer for the agreed scope.',
    },
    {
      name: 'Case license',
      ok: r.setup.licensed,
      detail: 'Approve and license a case with uses remaining.',
    },
    {
      name: o.commerce || o.rollout?.intake ? 'Commercial package' : 'Test package',
      ok: paymentState === 'Funded',
      detail: paymentState,
    },
    {
      name: 'Payment exceptions',
      ok: clear,
      detail: o.rollout?.intake
        ? 'Review outstanding checks in Payments.'
        : 'Resolve billing and royalty exceptions in Launch.',
    },
  ]
  const ready = !o.paused && checks.every((c) => c.ok)
  return {
    checks,
    ready,
    allowed: !!o.beta?.enabled && ready,
    paymentState,
    bill,
    licenseEnd: r.setup.licenseEnd,
  }
}
