import BetaDesk from '../beta/desk'
import '../partners/partners.css'
import '../beta/beta.css'
export const metadata = {
  title: 'Customer rollout · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <BetaDesk rollout />
}
