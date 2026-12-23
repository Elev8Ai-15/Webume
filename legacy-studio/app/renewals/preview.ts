import { check, sample, type Studio } from '@/domain/studio'
import {
  createRenewalDemo,
  renewalRequest,
  renewalChange,
  renewalView,
  denied,
} from '@/domain/renewals'
export function preview(raw: unknown) {
  try {
    const { mode, org, cmd, as, version } = renewalRequest.parse(raw)
    check(mode === 'sample' && process.env.NODE_ENV === 'development', 'Sign in to continue.')
    const key = 'preview-sample',
      now = Date.now()
    const state = JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? {
      data: sample(),
      version: 0,
    }
    const s: Studio = state.data
    let o = s.organizations.find((t) => t.id === org)
    check(!org || o, denied)
    const m = as ? o?.members.find((x) => x.id === o?.renewals?.[0]?.reader) : undefined
    check(!as || (m && !m.removed && m.joined && m.role === 'reader' && !o?.paused), denied)
    if (cmd) {
      check(state.version === version, 'Refresh before continuing.')
      if (cmd.type === 'demo') {
        check(!org && !as, denied)
        o = createRenewalDemo(s, mode, now)
      } else {
        check(o, denied)
        renewalChange(s, o, m, mode, cmd, now)
      }
      state.version++
      sessionStorage.setItem(key, JSON.stringify(state))
    }
    return Response.json({
      ...renewalView(s, o, m, mode, now),
      version: state.version,
      sandbox: false,
    })
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 })
  }
}
