// The host authenticates visitors. A viewing invitation never makes the
// recipient a studio member. Studio resources still use the site-specific ID.
export function studioBoundary(req: Request, accounts?: string): Response | undefined {
  const url = new URL(req.url)
  const path = url.pathname
  const read = req.method === 'GET' || req.method === 'HEAD'
  if (
    read &&
    (path === '/p' ||
      path === '/p/' ||
      /^\/p\/[a-z0-9-]{1,53}\/?$/.test(path) ||
      (path === '/employer' && url.searchParams.get('view') === 'shared') ||
      path === '/favicon.svg' ||
      path === '/summit.png' ||
      /^\/fonts\/[\w.-]+\.woff$/.test(path) ||
      path.startsWith('/_next/static/'))
  )
    return
  if (path === '/api/reader' && req.method === 'POST') return
  const email = req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
  const signed = !!email && !!req.headers.get('oai-authenticated-user-id')
  if (signed && accounts?.split(',').some((v) => v.trim().toLowerCase() === email)) return
  // The established sign-in and marketing landing pages contain no workspace data.
  if (read && !signed && (path === '/welcome' || path === '/discover')) return
  const headers = {
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  }
  if (read && !path.startsWith('/api/'))
    return new Response(null, { status: 303, headers: { ...headers, Location: '/p' } })
  return Response.json(
    {
      message: signed ? 'Use the private profile link from the candidate.' : 'Sign in to continue.',
    },
    { status: signed ? 403 : 401, headers },
  )
}
