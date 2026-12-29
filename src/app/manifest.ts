import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Sòng Phẳng',
    short_name: 'Sòng Phẳng',
    description: 'Chia tiền nhóm, không lệch một đồng',
    lang: 'vi',
    start_url: '/',
    display: 'standalone',
    background_color: '#f3eef2',
    theme_color: '#8c2f5d',
    icons: [
      { src: '/icon/192', sizes: '192x192', type: 'image/png' },
      { src: '/icon/512', sizes: '512x512', type: 'image/png' },
      { src: '/icon/512', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
