import Employer from './profile'
import './profile.css'
export const metadata = {
  title: 'Career profile · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <Employer />
}
