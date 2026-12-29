import { salesRequest, salesChange, salesView, sampleBuyer } from '@/domain/sales'
import { sample, check, type Studio } from '@/domain/studio'
import type { SalesSnapshot } from '@/domain/sales-store'
export function preview(raw: unknown) {
  try {
    const { mode, buyer, code, request, cmd, version } = salesRequest.parse(raw)
    check(
      process.env.NODE_ENV === 'development' && mode === 'sample' && !code && !request,
      'Sign in to continue.',
    )
    const key = 'preview-sample',
      now = Date.now()
    const state = JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? {
      data: sample(),
      version: 0,
    }
    const s: Studio = state.data
    const v = buyer ? sampleBuyer(buyer) : undefined
    if (cmd) {
      check(version === state.version, 'Refresh to see saved changes.')
      salesChange(
        s,
        mode,
        { userId: 'sample-owner', email: 'owner@example.org', fullName: null },
        v,
        cmd,
        now,
      )
      state.version++
      sessionStorage.setItem(key, JSON.stringify(state))
    }
    return Response.json({
      version: state.version,
      sandbox: false,
      readiness: undefined,
      checkout: undefined,
      mine: [],
      view: salesView(s, mode, v, now),
    } satisfies SalesSnapshot)
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 })
  }
}
