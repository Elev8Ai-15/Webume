// The same transport rules apply to all state-changing Webume routes.
export type Intent =
  | 'studio'
  | 'employer'
  | 'reader'
  | 'partners'
  | 'revenue'
  | 'access'
  | 'launch'
  | 'sales'
  | 'retention'
  | 'renewals'
  | 'executive'
  | 'beta'
  | 'call'
const limits: Record<Intent, number> = {
  studio: 1500000,
  employer: 24000,
  reader: 256,
  partners: 16000,
  revenue: 3000,
  access: 18000,
  launch: 1400,
  sales: 4500,
  retention: 3000,
  renewals: 1800,
  executive: 512,
  beta: 1800,
  call: 256,
}
export class RequestProblem extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export function send(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}
export async function readAction(req: Request, intent: Intent): Promise<unknown> {
  const h = req.headers,
    origin = h.get('origin')
  if (
    h.get('x-webume-action') !== intent ||
    h.get('sec-fetch-site') === 'cross-site' ||
    (origin !== null && origin !== new URL(req.url).origin) ||
    h.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json'
  )
    throw new RequestProblem(403, 'Open the private studio and try again.')
  const limit = limits[intent]
  const tooLarge = () => new RequestProblem(413, 'Request too large.')
  if (Number(h.get('content-length')) > limit) throw tooLarge()
  const reader = req.body?.getReader()
  if (!reader) throw new RequestProblem(400, 'Missing request body.')
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0,
    text = ''
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      bytes += chunk.value.byteLength
      if (bytes > limit) {
        void reader.cancel().catch(() => {})
        throw tooLarge()
      }
      text += decoder.decode(chunk.value, { stream: true })
    }
    return JSON.parse(text + decoder.decode())
  } catch (e) {
    if (e instanceof RequestProblem) throw e
    throw new RequestProblem(400, 'Invalid JSON request.')
  } finally {
    reader.releaseLock()
  }
}
