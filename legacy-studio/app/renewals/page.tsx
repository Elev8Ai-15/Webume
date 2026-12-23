import Renewals from './desk'
import '../partners/partners.css'
import './renewals.css'
export const metadata = {
  title: 'Renewals · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <Renewals />
}
