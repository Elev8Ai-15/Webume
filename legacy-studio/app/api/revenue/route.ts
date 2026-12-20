import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { getChatGPTUser } from '../../chatgpt-auth'
import { Conflict } from '@/domain/store'
import { Problem } from '@/domain/studio'
import { revenue } from '@/domain/revenue-store'
import type { TestSettings } from '@/domain/stripe-test'
export const dynamic = 'force-dynamic'
function send(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}
export async function POST(req: Request) {
  try {
    const actor = await getChatGPTUser()
    if (!actor) return send({ message: 'Sign in to access your revenue dashboard.' }, 401)
    const origin = req.headers.get('origin')
    if (
      req.headers.get('x-webume-action') !== 'revenue' ||
      req.headers.get('sec-fetch-site') === 'cross-site' ||
      (origin && origin !== new URL(req.url).origin) ||
      !req.headers.get('content-type')?.startsWith('application/json')
    )
      return send({ message: 'Request blocked.' }, 403)
    if (!env.DB) return send({ message: 'Storage unavailable.' }, 503)
    if (Number(req.headers.get('content-length')) > 3000)
      return send({ message: 'Request too large.' }, 413)
    const text = await req.text()
    if (text.length > 3000) return send({ message: 'Request too large.' }, 413)
    return send(
      await revenue(env.DB, actor, JSON.parse(text), env as Cloudflare.Env & TestSettings),
    )
  } catch (e) {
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
    if (e instanceof SyntaxError) return send({ message: 'Invalid request.' }, 400)
    return send(
      { message: 'Could not confirm the update. Refresh to check the latest records.' },
      500,
    )
  }
}
