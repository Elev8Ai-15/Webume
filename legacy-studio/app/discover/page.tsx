import Discover from './discover'
import '../partners/partners.css'
import '../plans/plans.css'
import './discover.css'
export const metadata = {
  title: 'Webume for teams · Explore a case',
  description:
    'Compare a closed incident with a clue from an experienced colleague. Explore a private Webume pilot for your team.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <Discover />
}
