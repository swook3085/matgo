import type { Metadata, Viewport } from 'next'
import { Black_Han_Sans, Gowun_Dodum } from 'next/font/google'
import { ReactNode } from 'react'
import { SwRegister } from '@/components/sw-register'
import './globals.css'

const display = Black_Han_Sans({ weight: '400', subsets: ['latin'], variable: '--font-display', preload: false })
const body = Gowun_Dodum({ weight: '400', subsets: ['latin'], variable: '--font-body', preload: false })

export const metadata: Metadata = {
  title: '맞고 · 고스톱',
  description: '컴퓨터·친구와 치는 2인 맞고, 3인 고스톱',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#6e1c24' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko" className={`${display.variable} ${body.variable}`}>
      <body>
        {children}
        <SwRegister />
      </body>
    </html>
  )
}
