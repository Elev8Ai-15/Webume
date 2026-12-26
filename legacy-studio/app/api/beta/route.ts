import type { RolloutSettings } from '@/domain/rollout-services'
import { readAction, RequestProblem, send } from '../request'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { getChatGPTUser } from '../../chatgpt-auth'
import { Conflict } from '@/domain/store'
import { Problem } from '@/domain/studio'
import { betaDesk } from '@/domain/beta-store'
export const dynamic = 'force-dynamic'
export async function POST(req: Request) {
  try {
    const actor = await getChatGPTUser()
    if (!actor) return send({ message: 'Sign in to access the private beta.' }, 401)
    const body = await readAction(req, 'beta')
    if (!env.DB) return send({ message: 'Storage unavailable.' }, 503)
    return send(await betaDesk(env.DB, actor, body, env as Cloudflare.Env & RolloutSettings))
  } catch (e) {
    if (e instanceof RequestProblem) return send({ message: e.message }, e.status)
    if (e instanceof Conflict)
      return send(
        {
          message:
            'This workspace changed. Refresh and verify the latest activity before continuing.',
        },
        409,
      )
    if (e instanceof Problem) return send({ message: e.message }, 400)
    if (e instanceof z.ZodError)
      return send(
        { message: 'Check ' + e.issues[0].path.at(-1) + ' — ' + e.issues[0].message },
        400,
      )
    return send(
      { message: 'Could not confirm the update. Refresh to check the latest records.' },
      500,
    )
  }
}
