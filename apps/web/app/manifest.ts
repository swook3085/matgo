import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '맞고 · 고스톱',
    short_name: '맞고',
    description: '컴퓨터·친구와 치는 2인 맞고, 3인 고스톱',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#140d0c',
    theme_color: '#6e1c24',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
