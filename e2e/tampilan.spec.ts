import AxeBuilder from '@axe-core/playwright'
import { enter, expect, switchTo, test } from './helpers'

const OWN = ['/beranda', '/jadwal', '/pengajuan', '/pengajuan/baru', '/pengajuan/baru?jenis=koreksi', '/pengajuan/baru?jenis=lembur', '/riwayat', '/notifikasi']
const HR = ['/pantau', '/persetujuan', '/jadwal-tim', '/laporan', '/libur', '/karyawan', '/pengaturan', '/audit', '/menu']

for (const scheme of ['light', 'dark'] as const) {
  test(`tidak meluber dan lolos aksesibilitas: ${scheme}`, async ({ page }) => {
    test.setTimeout(120_000)
    const errors: string[] = []
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    page.on('pageerror', (e) => errors.push(e.message))
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    const problems: string[] = []
    const check = async (path: string) => {
      await page.goto(path)
      for (const width of [375, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 })
        await expect.poll(() => page.evaluate(() => document.documentElement.clientWidth)).toBe(width)
        const measure = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        // Perubahan ukuran butuh waktu untuk tenang. Luberan yang nyata tidak akan hilang sendiri.
        let over = await measure()
        for (let i = 0; i < 10 && over > 0; i++) { await page.waitForTimeout(100); over = await measure() }
        if (over > 0) problems.push(`${path} @${width}: meluber ${over}px`)
      }
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      for (const v of axe.violations) problems.push(`${path}: ${v.id} ×${v.nodes.length} ${v.nodes[0]!.target} ${v.nodes[0]!.any[0]?.message ?? ''}`)
    }
    await check('/')
    await enter(page, 'Karyawan')
    for (const p of OWN) await check(p)
    await page.goto('/beranda')
    await switchTo(page, 'Ratna Kusuma')
    for (const p of HR) await check(p)
    expect(problems).toEqual([])
    expect(errors).toEqual([])
  })
}
