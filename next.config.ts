import type { NextConfig } from 'next'

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=()' },
]

const production = process.env.NODE_ENV === 'production'
if (production) {
  securityHeaders.push({
    key: 'Content-Security-Policy',
    value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  })
}

const config: NextConfig = {
  // Dipakai service worker untuk mengenali rilis baru.
  env: { NEXT_PUBLIC_BUILD: Date.now().toString(36) },
  // Berkas migrasi dibaca saat aplikasi mulai, jadi harus ikut ke hasil build.
  outputFileTracingIncludes: { '/*': ['./drizzle/**/*'] },
  poweredByHeader: false,
  serverExternalPackages: ['mysql2'],
  experimental: {
    serverActions: { bodySizeLimit: '2mb' },
    // Server build Hostinger memblokir koneksi loopback yang dipakai Turbopack untuk PostCSS.
    turbopackPluginRuntimeStrategy: 'workerThreads',
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ]
  },
}

export default config
