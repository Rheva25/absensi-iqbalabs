import { LinkButton } from '@/components/ui'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
      <p className="text-muted">Alamatnya keliru, atau data ini tidak bisa dibuka oleh peran Anda saat ini.</p>
      <LinkButton href="/beranda">Kembali ke beranda</LinkButton>
    </main>
  )
}
