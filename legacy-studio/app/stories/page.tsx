import StoryStudio from './studio'
import './stories.css'
export const metadata = {
  title: 'Career stories · Webume',
  robots: { index: false, follow: false },
}
export default function Page() {
  return <StoryStudio />
}
