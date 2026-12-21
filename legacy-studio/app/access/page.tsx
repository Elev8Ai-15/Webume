import Desk from './desk'
import '../partners/partners.css'
import './access.css'
export const metadata = {
  title: 'Pilot access · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <Desk />
}
