import { env } from 'cloudflare:workers'
import { recordActivity } from '@/domain/activity-store'
import { getChatGPTUser } from '../../chatgpt-auth'
import { readAction, RequestProblem, send } from '../request'
import { conciergeActive, openProfile, readerRequest } from '@/domain/employer-store'

export const dynamic = 'force-dynamic'
// Readers can opt in to limited activity counts. No studio commands or caller-supplied identity.
export async function POST(req: Request) {
  try {
    const user = await getChatGPTUser()
    if (!user) return send({ message: 'Sign in with the invited account.' }, 401)
    if (!env.DB) return send({ message: 'Profile storage is unavailable.' }, 503)
    const result = readerRequest.safeParse(await readAction(req, 'reader'))
    if (!result.success) return send({ message: 'Use the complete link from the candidate.' }, 400)
    const r = result.data
    if ('epoch' in r) {
      return (await recordActivity(env.DB, user, r))
        ? send({ ok: true })
        : send({ message: 'Activity sharing is unavailable.' }, 404)
    }
    const locator = 'path' in r ? { path: r.path } : r.token
    const body =
      r.action === 'check'
        ? (await conciergeActive(env.DB, user, locator))
          ? { active: true }
          : null
        : await openProfile(env.DB, user, locator)
    return body
      ? send(body)
      : send(
          { message: 'This link is unavailable. Check the invited account or request a new link.' },
          404,
        )
  } catch (e) {
    if (e instanceof RequestProblem) return send({ message: e.message }, e.status)
    return send({ message: 'Could not verify access. Try again.' }, 503)
  }
}
