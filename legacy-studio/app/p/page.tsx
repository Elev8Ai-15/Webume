import { Invitation } from '../employer/receiver'
import '../employer/profile.css'
export const metadata = {
  title: 'Employer access · Webume',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default function Page() {
  return <Invitation />
}
