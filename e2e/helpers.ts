import { expect, test as base, type Page } from '@playwright/test'

/** Tiap tes datang dari alamat berbeda agar pembatasan ruang per jaringan tidak ikut teruji. */
export const test = base.extend({
  context: async ({ context }, use, info) => {
    const n = Math.floor(Math.random() * 60000) + info.workerIndex
    await context.setExtraHTTPHeaders({ 'x-forwarded-for': `10.${info.workerIndex % 250}.${n % 250}.${Math.floor(n / 250)}` })
    await use(context)
  },
})
export { expect }

export async function enter(page: Page, role: 'Karyawan' | 'Atasan' | 'HR') {
  await page.goto('/')
  await page.getByRole('button', { name: new RegExp(`^${role}`) }).click()
  await page.waitForURL(role === 'Karyawan' ? '**/beranda' : '**/pantau')
}
export async function switchTo(page: Page, name: string) {
  await page.getByRole('button', { name: /^Akun:/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: new RegExp(name) }).click()
  await expect(page.getByRole('button', { name: new RegExp(`^Akun: ${name}`) })).toBeVisible()
  await expect(page.getByRole('dialog')).toBeHidden()
}
/** Senin yang cukup jauh agar tidak bertabrakan dengan data contoh, dan bukan hari libur 2027. */
export function futureMonday(weeks = 3): string {
  const d = new Date(Date.now() + 7 * 3600_000 + weeks * 7 * 86400_000)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}
export async function requestLeave(page: Page, start: string, end = start, reason = 'Acara keluarga') {
  await page.goto('/pengajuan/baru')
  await page.getByLabel('Mulai').fill(start)
  await page.getByLabel('Selesai').fill(end)
  await page.getByLabel('Alasan').fill(reason)
  await page.getByRole('button', { name: 'Kirim pengajuan' }).click()
}
export async function checkIn(page: Page) {
  await page.getByRole('button', { name: 'Absen masuk', exact: true }).click()
  await page.getByRole('button', { name: 'Catat absen masuk' }).click()
}
export const remaining = async (page: Page) => {
  await page.goto('/pengajuan')
  return Number(/(\d+) hari tersisa/.exec(await page.getByText(/hari tersisa/).last().innerText())![1])
}
