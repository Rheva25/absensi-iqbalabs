import type { Metadata } from 'next'
import { GarisHari } from '@/components/garis-hari'
import { Mark } from '@/components/nav'
import { LinkButton, Notice } from '@/components/ui'
import { ROLE_LABEL } from '@/domain/approval'
import { atWib } from '@/domain/time'
import { RoleButtons } from '@/features/role-buttons'
import { readSession } from '@/server/session'

export const metadata: Metadata = { title: { absolute: 'Absensi IqbalLabs: demo aplikasi absensi karyawan' } }

const D = '2027-01-04'
const at = (h: number, m = 0) => atWib(D, h * 60 + m)

export default async function Landing({ searchParams }: { searchParams: Promise<{ berakhir?: string }> }) {
  const [session, query] = await Promise.all([readSession(), searchParams])
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 py-6 sm:px-8 lg:py-10">
      <p className="flex items-center gap-2.5 font-bold"><Mark />Absensi IqbalLabs</p>
      <div className="grid flex-1 content-center gap-x-16 gap-y-10 py-10 lg:grid-cols-[1.1fr_1fr]">
        <div className="self-center">
          <h1 className="max-w-xl text-4xl font-extrabold leading-[1.12] sm:text-5xl">Absen, jadwal shift, dan cuti dalam satu garis hari.</h1>
          <p className="mt-5 max-w-lg text-lg text-muted">Demo aplikasi absensi karyawan yang bisa dipasang di HP dan tetap menerima absen saat offline. Pilih peran, lalu langsung coba.</p>
          <figure className="mt-10 max-w-lg">
            <GarisHari size="penuh" date={D} plan={{ kind: 'work', shift: 'reguler', onHoliday: false }} now={at(20)}
              record={{ checkIn: at(8, 24), breakStart: at(12), breakEnd: at(13), checkOut: at(17, 6) }} result={{ status: 'terlambat', lateMin: 24, earlyMin: 0 }} />
            <figcaption className="mt-2 text-sm text-muted">Satu hari kerja: masuk terlambat 24 menit, istirahat pukul 12.00, pulang pukul 17.06.</figcaption>
          </figure>
        </div>
        <section aria-labelledby="pilih" className="self-center">
          {query.berakhir && session.state !== 'ok' && <div className="mb-4"><Notice tone="warn">Ruang demo Anda sudah berakhir karena 24 jam tanpa aktivitas. Pilih peran untuk membuat yang baru.</Notice></div>}
          <h2 id="pilih" className="mb-3 text-lg font-bold">Coba sebagai</h2>
          <RoleButtons />
          {session.state === 'ok' && <LinkButton href="/beranda" variant="secondary" className="mt-3 w-full">Lanjutkan sebagai {session.ctx.me.name} ({ROLE_LABEL[session.ctx.me.role]})</LinkButton>}
          <p className="mt-4 text-sm text-muted">Tanpa mendaftar. Anda mendapat ruang demo sendiri dengan data fiktif, yang dihapus setelah 24 jam tanpa aktivitas.</p>
        </section>
      </div>
      <footer className="text-sm text-muted">Dibuat oleh IqbalLabs. <a className="font-semibold text-accent underline underline-offset-2" href="https://github.com/Rheva25/absensi-iqbalabs">Kode sumber di GitHub</a></footer>
    </main>
  )
}
