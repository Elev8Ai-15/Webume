import type { Snapshot } from '@/domain/partner-store'
import type { Action } from '@/domain/partners'
import type { Mode } from '@/domain/studio'
export type Options = { mode: Mode; orgId?: string; as?: string }

export async function readDesk(opts: Options, cmd?: Action, version?: number) {
  const input = { ...opts, cmd, version }
  let res = await fetch('/api/partners', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Webume-Action': 'partners' },
    body: JSON.stringify(input),
    cache: 'no-store',
  })
  if (process.env.NODE_ENV === 'development' && res.status === 401 && opts.mode === 'sample') {
    const { preview } = await import('./preview')
    res = preview(input)
  }
  const data = (await res.json()) as Snapshot & { message: string }
  return { res, data }
}
