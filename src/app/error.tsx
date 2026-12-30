'use client'
import { Button } from '@/components/ui'

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col items-start justify-center gap-4 px-6">
      <h1 className="text-2xl font-bold">Halaman belum bisa dimuat</h1>
      <p className="text-muted">Ada gangguan saat mengambil data. Data Anda yang sudah tersimpan tidak hilang.</p>
      <Button onClick={() => { reset(); location.reload() }}>Muat ulang</Button>
    </main>
  )
}
