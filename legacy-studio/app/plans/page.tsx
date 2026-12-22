import Plans from './desk'
import '../partners/partners.css'
import './plans.css'
export const metadata = {
  title: 'Webume for teams',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <Plans />
}
