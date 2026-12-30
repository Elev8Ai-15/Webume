import { getChatGPTUser, chatGPTSignInPath, chatGPTSignOutPath } from '../../chatgpt-auth'
import { Invitation } from '../../employer/receiver'
import { routeName } from '@/domain/profile-links'
import '../../employer/profile.css'
export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Private invitation · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default async function Page({ params }: { params: Promise<{ handle: string }> }) {
  const route = routeName.safeParse((await params).handle)
  if (!route.success) return <Invitation />
  const target = '/p/' + route.data
  const user = await getChatGPTUser()
  return user ? (
    <Invitation path={route.data} switchAccount={chatGPTSignOutPath(target)} />
  ) : (
    <Invitation path={route.data} signIn={chatGPTSignInPath(target)} />
  )
}
