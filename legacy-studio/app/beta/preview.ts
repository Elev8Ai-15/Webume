import { check, sample, type Studio } from '@/domain/studio'
import { betaRequest, betaSession, ownTeams, creating, sampleOwner, offline } from '@/domain/beta'
import type { BetaSnapshot } from '@/domain/beta-store'
export function preview(raw: unknown) {
  try {
    const input = betaRequest.parse(raw)
    const { mode, as, cmd, org, version } = input
    check(mode === 'sample' && process.env.NODE_ENV === 'development', 'Sign in to continue.')
    const key = 'preview-sample'
    const state: { data: Studio; version: number } = JSON.parse(
      sessionStorage.getItem(key) ?? 'null',
    ) ?? { data: sample(), version: 0 }
    const at = Date.now()
    check(!cmd || version === state.version, 'Refresh before continuing.')
    check(!cmd || (creating(cmd) ? !org && !as : !!org), 'Select a team first.')
    const teams = () => ownTeams(state.data, input.rollout || input.commerce, input.commerce)
    const target = creating(cmd) ? undefined : (org ?? teams()[0]?.id)
    const team =
      cmd || target
        ? betaSession(state.data, sampleOwner, { ...input, org: target }, at, false, offline).team
        : undefined
    if (cmd) {
      state.version++
      sessionStorage.setItem(key, JSON.stringify(state))
    }
    return Response.json({
      team,
      version: state.version,
      homeVersion: state.version,
      list: teams(),
      mode,
      at,
    } satisfies BetaSnapshot)
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 })
  }
}
