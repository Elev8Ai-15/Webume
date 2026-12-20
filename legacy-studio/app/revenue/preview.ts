import { billingRequest, portfolio } from '@/domain/billing'
import { prepare, offlineAction } from '@/domain/revenue'
import { sample, check, type Studio } from '@/domain/studio'
export function preview(raw: unknown) {
  try {
    const { mode, orgId, cmd, version } = billingRequest.parse(raw)
    check(mode === 'sample' && process.env.NODE_ENV === 'development', 'Sign in to continue.')
    const now = Date.now()
    const state = JSON.parse(sessionStorage.getItem('preview-sample') ?? 'null') ?? {
      data: sample(),
      version: 0,
    }
    const data: Studio = state.data
    const team = prepare(data, mode, orgId, cmd, now)
    if (cmd) {
      check(team && version === state.version, 'Refresh the workspace.')
      offlineAction(team, cmd, mode, now)
      state.version++
      sessionStorage.setItem('preview-sample', JSON.stringify(state))
    }
    return Response.json({
      reports: portfolio(data, now),
      selected: team?.id,
      version: state.version,
      provider: { checkout: false, connect: false },
    })
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 })
  }
}
