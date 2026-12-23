import { check, sample, type Studio } from '@/domain/studio'
import { executiveRequest, executiveSnapshot } from '@/domain/executive'
import { walkthrough } from '@/domain/executive-demo'
export async function preview(raw: unknown) {
  try {
    const { mode, cmd, version } = executiveRequest.parse(raw)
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
      await walkthrough(s, mode, now)
      state.version++
      sessionStorage.setItem(key, JSON.stringify(state))
    }
    return Response.json(executiveSnapshot(s, mode, state.version, now))
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 })
  }
}
