import { chatGPTSignInPath, chatGPTSignOutPath, getChatGPTUser } from '../chatgpt-auth'
import Link from 'next/link'
import { ShieldCheck } from 'lucide-react'
import '../partners/partners.css'
import '../beta/beta.css'
export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'Your invitation · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ org?: string | string[] }>
}) {
  const { org } = await searchParams
  const id =
    typeof org === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(org)
      ? org
      : undefined
  const back = '/welcome' + (id ? '?org=' + id : '')
  const signed = !!(await getChatGPTUser())
  return (
    <div className="partner bt">
      <header>
        <div className="wrap top">
          <Link className="brand" href="/?mode=personal">
            <span className="p-logo" aria-hidden />
            Webume
          </Link>
        </div>
      </header>
      <main className="wrap p-main">
        <section className="bt-card ro-welcome">
          <div className="bt-kicker">
            <ShieldCheck />
            Private invitation
          </div>
          <h1>
            Welcome to <em>Webume</em>
          </h1>
          <p>
            {signed
              ? 'You’re signed in. Only invitations released to this account will appear.'
              : 'Sign in with the account that received the invitation. You’ll review the team and your role before joining.'}
          </p>
          <div className="actions">
            {signed ? (
              <>
                <a className="btn" href={'/beta?mode=personal' + (id ? '&org=' + id : '')}>
                  Review my invitation
                </a>
                <a className="link" target="_top" href={chatGPTSignOutPath(back)}>
                  Switch account
                </a>
              </>
            ) : (
              <a className="btn" target="_top" href={chatGPTSignInPath(back)}>
                Sign in with ChatGPT
              </a>
            )}
          </div>
          <small>
            This link alone gives no access. Invitations expire after seven days. Contact your team
            owner if your site access or invitation is missing.
          </small>
        </section>
      </main>
    </div>
  )
}
