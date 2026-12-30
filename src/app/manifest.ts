import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/', name: 'Absensi IqbalLabs', short_name: 'Absensi', lang: 'id', dir: 'ltr',
    description: 'Absen, jadwal shift, hari libur, dan cuti dalam satu aplikasi.',
    start_url: '/beranda', scope: '/', display: 'standalone', background_color: '#f8fafc', theme_color: '#0f172a', categories: ['business', 'productivity'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Absen sekarang', url: '/beranda' },
      { name: 'Ajukan cuti', url: '/pengajuan/baru' },
    ],
  }
}
