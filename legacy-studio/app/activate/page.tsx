import Activation from './studio'
import '../partners/partners.css'
import './guide.css'
export const metadata = {
  title: 'First match · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <Activation />
}
