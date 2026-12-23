import BetaDesk from './desk'
import '../partners/partners.css'
import './beta.css'
export const metadata = {
  title: 'Private beta · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <BetaDesk />
}
