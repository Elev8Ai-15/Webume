import { contributionDemo } from '@/domain/contribution-demo'
import { accessChange, accessView, enrollmentRequest, sampleApplicant } from '@/domain/access'
import { newOrg } from '@/domain/partners'
import { sample, check, type Studio } from '@/domain/studio'
import type { AccessSnapshot } from '@/domain/access-store'

export function preview(raw: unknown) {
  try {
    const { mode, orgId, as, cmd, version, entry, code } = enrollmentRequest.parse(raw)
    check(
      mode === 'sample' && process.env.NODE_ENV === 'development' && !entry && !code,
      'Sign in to continue.',
    )
    const key = 'preview-sample',
      now = Date.now()
    const state = JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? {
      data: sample(),
      version: 0,
    }
    const s: Studio = state.data
    if (!s.organizations?.length) s.organizations = [newOrg('Harbor Packaging', true, now, true)]
    let o = orgId ? s.organizations.find((x) => x.id === orgId) : s.organizations[0]
    check(o, 'Select a sample organization.')
    const visitor = as ? sampleApplicant(as) : undefined
    if (cmd) {
      check(state.version === version, 'Refresh to try again.')
      if (cmd.type === 'showcase' && !visitor) o = contributionDemo(s, now)
      else accessChange(s, o, visitor, cmd, now, true)
      state.version++
      sessionStorage.setItem(key, JSON.stringify(state))
    }
    return Response.json({
      version: state.version,
      organizations: visitor ? [] : s.organizations.map(({ id, name }) => ({ id, name })),
      applications: [],
      sandbox: false,
      connect: false,
      redirect: undefined,
      view: accessView(o, visitor, now),
    } satisfies AccessSnapshot)
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 })
  }
}
