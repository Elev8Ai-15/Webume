import RetentionDesk from './desk'
import '../partners/partners.css'
import './retention.css'
export const metadata = {
  title: 'Customer retention · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <RetentionDesk />
}
