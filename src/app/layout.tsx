import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_ORIGIN ?? 'http://localhost:3000'),
  title: { default: 'Absensi IqbalLabs', template: '%s · Absensi IqbalLabs' },
  description: 'Demo aplikasi absensi karyawan: absen dengan lokasi dan selfie, jadwal shift, hari libur, cuti berjenjang, dan laporan.',
  applicationName: 'Absensi',
  appleWebApp: { capable: true, title: 'Absensi', statusBarStyle: 'default' },
  icons: { icon: '/icons/icon.svg', apple: '/icons/apple-touch-icon.png' },
}
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f8fafc' }, { media: '(prefers-color-scheme: dark)', color: '#0b1220' }],
}

// Dijalankan sebelum tampilan pertama agar tema tidak berkedip.
const THEME = `(()=>{const m=matchMedia('(prefers-color-scheme: dark)');const f=()=>{let t=null;try{t=localStorage.getItem('tema')}catch{}document.documentElement.dataset.theme=t||(m.matches?'dark':'light')};f();m.addEventListener('change',f);addEventListener('tema',f)})()`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME }} /></head>
      <body>{children}</body>
    </html>
  )
}
