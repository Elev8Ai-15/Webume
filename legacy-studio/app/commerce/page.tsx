import Payments from './payments'
import '../partners/partners.css'
import '../beta/beta.css'
import './payments.css'
export const metadata = {
  title: 'Payments · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <Payments />
}
