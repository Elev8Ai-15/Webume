import './globals.css'
export const metadata = {
  title: 'Webume · Legacy Intelligence',
  description: 'Your private career portfolio and knowledge studio.',
  icons: { icon: '/favicon.svg' },
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
