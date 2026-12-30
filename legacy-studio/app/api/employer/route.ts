import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { getChatGPTUser } from '../../chatgpt-auth'
import { readAction, RequestProblem, send } from '../request'
import { employerRequest, manage, openProfile, conciergeActive } from '@/domain/employer-store'
import { Conflict, partition } from '@/domain/store'
import { insights } from '@/domain/activity-store'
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
    if (action.action === 'insights' || action.action === 'disableInsights') {
      if (action.action === 'disableInsights') {
        const change = await db
          .prepare(
            "UPDATE invites SET activity=NULL WHERE space=? AND profile_path=? AND target GLOB 'career:*' AND activity IS NOT NULL AND expires>?",
          )
          .bind(partition(user.userId, 'personal'), action.path, Date.now())
          .run()
        if (!change.meta.changes)
          return send({ message: 'This link changed. Refresh your insights.' }, 409)
      }
      return send(await insights(db, user))
    }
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
