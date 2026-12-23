import ExecutiveDesk from './desk'
import '../partners/partners.css'
import './executive.css'
export const metadata = {
  title: 'Executive Command Center · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <ExecutiveDesk />
}
