import Desk from './desk'
import '../partners/partners.css'
import './launch.css'
export const metadata = {
  title: 'Launch desk · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <Desk />
}
