import { check, sample, type Studio } from '@/domain/studio'
import { retentionRequest, updateRetention, retentionSnapshot } from '@/domain/retention'
export function preview(raw: unknown) {
  try {
    const { mode, cmd, version } = retentionRequest.parse(raw)
    check(mode === 'sample' && process.env.NODE_ENV === 'development', 'Sign in to continue.')
    const key = 'preview-sample'
    const state = JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? {
      data: sample(),
      version: 0,
    }
    const s: Studio = state.data
    const now = Date.now()
    if (cmd) {
      check(version === state.version, 'Refresh before continuing.')
      updateRetention(s, mode, cmd, now)
      state.version++
      sessionStorage.setItem(key, JSON.stringify(state))
    }
    return Response.json(retentionSnapshot(s, mode, state.version, now))
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 })
  }
}
