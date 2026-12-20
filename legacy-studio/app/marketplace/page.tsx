import Storefront from './storefront'
import '../partners/partners.css'
import './market.css'
export const metadata = {
  title: 'Expertise marketplace · Webume',
  robots: { index: false, follow: false },
}
export default function Page() {
  return <Storefront />
}
