import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { getChatGPTUser } from '../../chatgpt-auth'
import { readAction, RequestProblem, send } from '../request'
import { employerRequest, manage, openProfile, conciergeActive } from '@/domain/employer-store'
import { Conflict } from '@/domain/store'
import { Problem } from '@/domain/studio'
export const dynamic = 'force-dynamic'
export async function POST(req: Request) {
  try {
    const user = await getChatGPTUser()
    if (!user)
      return send({ message: 'Sign in with the account this profile was shared with.' }, 401)
    const db = env.DB
    if (!db) return send({ message: 'Profile storage is unavailable.' }, 503)
    const action = employerRequest.parse(await readAction(req, 'employer'))
    if (action.action === 'check') {
      return (await conciergeActive(db, user, action.token))
        ? send({ active: true })
        : send({ message: 'This link is unavailable.' }, 404)
    }
    if (action.action === 'open') {
      const shared = await openProfile(db, user, action.token)
      return shared
        ? send(shared)
        : send(
            {
              message: 'This link is unavailable. Check the invited account or ask for a new link.',
            },
            404,
          )
    }
    return send(await manage(db, user, action))
  } catch (e) {
    if (e instanceof RequestProblem) return send({ message: e.message }, e.status)
    if (e instanceof Conflict)
      return send(
        { message: 'Your Webume changed. Reload and review the profile before sharing.' },
        409,
      )
    if (e instanceof Problem) return send({ message: e.message }, 400)
    if (e instanceof z.ZodError)
      return send({ message: 'Check your profile link or sharing choices.' }, 400)
    return send(
      { message: 'Could not verify this profile. Reload to check its current status.' },
      500,
    )
  }
}
