import { auth } from '@clerk/nextjs/server'
import { getProfileByClerkId } from '@/lib/profile/profile.service'
import { projectCareer } from './projection'

export const dynamic = 'force-dynamic'
export async function GET() {
  if (process.env.ENABLE_LEGACY_EXPORT !== 'true') return new Response(null, { status: 404 })
  const { userId } = await auth()
  if (!userId) return new Response(null, { status: 401 })
  const result = await getProfileByClerkId(userId)
  if (!result?.profileData) return new Response(null, { status: 404 })
  return Response.json(projectCareer(result.profileData), {
    headers: {
      'Content-Disposition': 'attachment; filename="Webume-career.json"',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
