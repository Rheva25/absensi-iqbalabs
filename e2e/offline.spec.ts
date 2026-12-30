import { checkIn, enter, expect, switchTo, test } from './helpers'

test('absen offline tersimpan, bertahan setelah muat ulang, lalu terkirim', async ({ page, context }) => {
  await enter(page, 'Karyawan')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  // Tunggu sampai beranda beserta asetnya tersimpan.
  await expect.poll(() => page.evaluate(async () => {
    const key = (await caches.keys()).find((k) => k.startsWith('halaman-'))
    return key ? !!(await (await caches.open(key)).match('/beranda', { ignoreVary: true })) : false
  }), { timeout: 15_000 }).toBe(true)
  await page.waitForTimeout(500)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText(/Anda sedang offline/)).toBeVisible()
  await checkIn(page)
  await expect(page.getByText(/Absen masuk pukul .* menunggu dikirim/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/Absen masuk pukul .* menunggu dikirim/)).toBeVisible()
  await page.goto('/laporan')
  await expect(page.getByText('Halaman ini belum tersimpan')).toBeVisible()
  await page.getByRole('link', { name: 'Buka beranda' }).click()
  await expect(page.getByText(/menunggu dikirim/).first()).toBeVisible()

  await context.setOffline(false)
  await expect(page.getByText(/1 absen offline terkirim/)).toBeVisible({ timeout: 35_000 })
  await expect(page.getByText(/menunggu dikirim/)).toHaveCount(0)

  await switchTo(page, 'Sari Wulandari')
  await page.goto('/persetujuan')
  await expect(page.getByRole('listitem').filter({ hasText: 'Dimas Pratama' }).filter({ hasText: 'Absen offline' })).toBeVisible()
})

test('manifest lengkap untuk pemasangan', async ({ page }) => {
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/beranda' })
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true)
})
