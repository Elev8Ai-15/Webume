import { sample, check, type Studio } from '@/domain/studio'
import { launchRequest, launchSnapshot, changeLaunch } from '@/domain/launch'
export async function preview(raw: unknown) {
  try {
    const { mode, cmd, version } = launchRequest.parse(raw)
    check(process.env.NODE_ENV === 'development' && mode === 'sample', 'Sign in to continue.')
    const key = 'preview-sample'
    const state = JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? {
      data: sample(),
      version: 0,
    }
    const data: Studio = state.data
    const now = Date.now()
    check(!cmd || version === state.version, 'Refresh to try again.')
    const batch = cmd ? await changeLaunch(data, mode, cmd, now) : undefined
    if (cmd && batch?.processed !== 0) {
      state.version++
      sessionStorage.setItem(key, JSON.stringify(state))
    }
    return Response.json(launchSnapshot(data, mode, state.version, now, undefined, batch))
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 })
  }
}
