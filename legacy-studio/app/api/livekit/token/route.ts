import { readAction, RequestProblem, send as reply } from '../../request'
import { env } from 'cloudflare:workers'
import { getChatGPTUser } from '../../../chatgpt-auth'
import { available, issue, reserve, type Settings } from '@/domain/voice'
export const dynamic = 'force-dynamic'
export async function POST(req: Request) {
  const user = await getChatGPTUser()
  if (!user) return reply({ error: 'Sign in to call Ellis.' }, 401)
  try {
    const body = (await readAction(req, 'call')) as { consent?: boolean } | null
    if (body?.consent !== true || Object.keys(body).length !== 1)
      return reply({ error: 'Confirm voice processing before calling.' }, 400)
    const c = env as Cloudflare.Env & Settings
    if (!env.DB || (await available(c, env.DB)) === 'offline')
      return reply({ error: 'The live agent is offline. You can use guided mode.' }, 503)
    if (!(await reserve(env.DB, c, user.userId)))
      return reply(
        { error: 'No more live sessions available. Continue with guided questions.' },
        429,
      )
    return reply(await issue(c))
  } catch (e) {
    if (e instanceof RequestProblem) return reply({ error: e.message }, e.status)
    return reply({ error: 'Could not start a secure call. Please try guided mode.' }, 503)
  }
}
