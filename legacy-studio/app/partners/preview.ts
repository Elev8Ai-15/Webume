import { sampleMarket, sampleShop } from '@/domain/market-fixture'
// UI rehearsal in unauthenticated development only. No server writes or personal mode.
import { requestSchema, change, newOrg, project } from '@/domain/partners'
import { sample, check, type Studio } from '@/domain/studio'
import type { Snapshot } from '@/domain/partner-store'
export function preview(raw: unknown) {
  try {
    const { mode, orgId, as, version, cmd } = requestSchema.parse(raw)
    check(process.env.NODE_ENV === 'development' && mode === 'sample', 'Sign in to continue.')
    const key = 'preview-sample',
      now = Date.now()
    const state = JSON.parse(sessionStorage.getItem(key) ?? 'null') ?? {
      data: sample(),
      version: 0,
    }
    const s: Studio = state.data
    if (!s.organizations?.length) s.organizations = [newOrg('Harbor Packaging', true, now, true)]
    if (orgId === sampleShop) sampleMarket(s, now)
    if (cmd?.type === 'create') s.organizations.unshift(newOrg(cmd.name, true, now))
    const o = s.organizations.find((o) => o.id === orgId) ?? s.organizations[0]
    check(!orgId || o.id === orgId, 'Organization unavailable.')
    const m = o.members.find((m) => m.id === as && !m.removed)
    check(!as || m, 'Role unavailable.')
    if (cmd) {
      check(state.version === version, 'Reload the demo.')
      if (cmd.type !== 'create')
        change(
          s,
          o,
          m,
          cmd,
          {
            userId: m?.account ?? 'preview-' + as,
            email: m?.email ?? 'owner@example.org',
            fullName: null,
          },
          now,
          mode,
        )
      state.version++
      sessionStorage.setItem(key, JSON.stringify(state))
    }
    return Response.json({
      version: state.version,
      ownerVersion: state.version,
      list: s.organizations.map((o) => ({ id: o.id, name: o.name, pending: false, role: 'owner' })),
      actors: o.members
        .filter((m) => !m.removed)
        .map((m) => ({ id: m.id, email: m.email, role: m.role })),
      view: project(s, o, m, now, true),
    } satisfies Snapshot)
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 })
  }
}
