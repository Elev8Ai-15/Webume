import { env } from 'cloudflare:workers'
import { getChatGPTUser } from '../../../chatgpt-auth'
import { available, issue, reserve, type Settings } from '@/domain/voice'
export const dynamic = 'force-dynamic'
const reply = (x: object, status = 200) =>
  Response.json(x, { status, headers: { 'Cache-Control': 'private, no-store' } })
export async function POST(req: Request) {
  const user = await getChatGPTUser()
  if (!user) return reply({ error: 'Sign in to call Ellis.' }, 401)
  if (
    req.headers.get('x-webume-action') !== 'call' ||
    !req.headers.get('content-type')?.startsWith('application/json') ||
    req.headers.get('sec-fetch-site') === 'cross-site' ||
    (req.headers.has('origin') && new URL(req.url).origin !== req.headers.get('origin'))
  )
    return reply({ error: 'Open your private interview page first.' }, 403)
  if (Number(req.headers.get('content-length')) > 256)
    return reply({ error: 'Unexpected request.' }, 413)
  const body = (await req.json().catch(() => null)) as { consent?: boolean } | null
  if (body?.consent !== true)
    return reply({ error: 'Confirm voice processing before calling.' }, 400)
  const c = env as Cloudflare.Env & Settings
  try {
    if (!env.DB || (await available(c, env.DB)) === 'offline')
      return reply({ error: 'The live agent is offline. You can use guided mode.' }, 503)
    if (!(await reserve(env.DB, c, user.userId)))
      return reply(
        { error: 'No more live sessions available. Continue with guided questions.' },
        429,
      )
    return reply(await issue(c))
  } catch {
    return reply({ error: 'Could not start a secure call. Please try guided mode.' }, 503)
  }
}
