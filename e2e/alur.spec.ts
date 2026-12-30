import { checkIn, enter, expect, futureMonday, remaining, requestLeave, switchTo, test } from './helpers'

// Rute diganti untuk meniru gangguan jaringan, jadi service worker dimatikan di berkas ini.
test.use({ serviceWorkers: 'block' })

test('absen masuk, istirahat, dan pulang', async ({ page }) => {
  await enter(page, 'Karyawan')
  await checkIn(page)
  await expect(page.getByText(/Absen masuk tercatat/)).toBeVisible()
  await page.getByRole('button', { name: 'Mulai istirahat' }).click()
  await page.getByRole('button', { name: 'Selesai istirahat' }).click()
  await page.getByRole('button', { name: 'Absen pulang', exact: true }).click()
  await page.getByRole('button', { name: 'Catat absen pulang' }).click()
  await expect(page.getByText(/Absen hari ini selesai/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/Absen hari ini selesai/)).toBeVisible()
})

test('di luar kantor: alasan wajib, lalu atasan meninjau', async ({ page }) => {
  await enter(page, 'Karyawan')
  await page.getByRole('button', { name: 'Absen masuk', exact: true }).click()
  await page.getByText('Di luar', { exact: true }).click()
  await page.getByRole('button', { name: 'Catat absen masuk' }).click()
  await expect(page.getByText('Isi alasannya terlebih dahulu.')).toBeVisible()
  await page.getByLabel('Alasan absen di luar kantor').fill('Kunjungan pelanggan')
  await page.getByRole('button', { name: 'Catat absen masuk' }).click()
  await expect(page.getByText(/Absen masuk tercatat/)).toBeVisible()
  await switchTo(page, 'Sari Wulandari')
  await page.goto('/persetujuan')
  const item = page.getByRole('listitem').filter({ hasText: 'Kunjungan pelanggan' })
  await item.getByRole('button', { name: 'Nyatakan sah' }).click()
  await expect(item).toHaveCount(0)
})

test('cuti disetujui atasan lalu HR, libur baru mengembalikan saldo', async ({ page }) => {
  const monday = futureMonday(6)
  await enter(page, 'Karyawan')
  const before = await remaining(page)
  await requestLeave(page, monday)
  await page.waitForURL('**/pengajuan')
  await expect(page.getByText('Menunggu atasan')).toBeVisible()
  expect(await remaining(page)).toBe(before - 1)

  await switchTo(page, 'Sari Wulandari')
  await page.goto('/persetujuan')
  await page.getByRole('button', { name: 'Setujui cuti tahunan Dimas Pratama' }).click()
  await expect(page.getByRole('button', { name: 'Setujui cuti tahunan Dimas Pratama' })).toHaveCount(0)

  await switchTo(page, 'Ratna Kusuma')
  await page.goto('/persetujuan')
  await page.getByRole('button', { name: 'Setujui cuti tahunan Dimas Pratama' }).click()
  await expect(page.getByRole('button', { name: 'Setujui cuti tahunan Dimas Pratama' })).toHaveCount(0)

  await page.goto('/libur')
  await page.getByRole('button', { name: 'Tambah libur' }).click()
  await page.getByLabel('Nama').fill('Hari jadi perusahaan')
  await page.getByLabel('Tanggal').fill(monday)
  await page.getByRole('button', { name: 'Simpan' }).click()
  await expect(page.getByText(/Hari libur tersimpan\. \d+ cuti disesuaikan\./)).toBeVisible()

  await expect(page.getByText('Hari jadi perusahaan')).toBeVisible()

  await switchTo(page, 'Dimas Pratama')
  expect(await remaining(page)).toBe(before)
  await expect(page.getByText('Disetujui').first()).toBeVisible()
})

test('cuti ditolak dengan alasan', async ({ page }) => {
  await enter(page, 'Karyawan')
  await requestLeave(page, futureMonday(6))
  await page.waitForURL('**/pengajuan')
  await switchTo(page, 'Sari Wulandari')
  await page.goto('/persetujuan')
  await page.getByRole('button', { name: 'Tolak cuti tahunan Dimas Pratama' }).click()
  await page.getByRole('button', { name: 'Tolak pengajuan' }).click()
  await expect(page.getByText('Isi alasan penolakan.')).toBeVisible()
  await page.getByLabel('Alasan penolakan').fill('Tim sedang stok opname')
  await page.getByRole('button', { name: 'Tolak pengajuan' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await switchTo(page, 'Dimas Pratama')
  await page.goto('/pengajuan')
  await expect(page.getByText('Ditolak')).toBeVisible()
  await expect(page.getByText('Tim sedang stok opname')).toBeVisible()
})

test('koreksi absen disetujui dan jam asli tetap terlihat', async ({ page }) => {
  await enter(page, 'Karyawan')
  // Hari kerja terakhir Dimas yang lengkap, diambil dari riwayat.
  await page.goto('/riwayat')
  const link = page.locator('main a[href^="/riwayat/k01/"]').filter({ hasText: /\d{2}\.\d{2}–\d{2}\.\d{2}/ }).first()
  if (!(await link.count())) await page.getByRole('link', { name: 'Bulan sebelumnya' }).click()
  const date = (await link.getAttribute('href'))!.split('/').at(-1)!
  await page.goto(`/pengajuan/baru?jenis=koreksi&tanggal=${date}`)
  await page.getByLabel('Jam pulang sebenarnya').fill('18:45')
  await page.getByLabel('Alasan').fill('Mesin absen bermasalah')
  await page.getByRole('button', { name: 'Kirim koreksi' }).click()
  await page.waitForURL('**/pengajuan')
  await switchTo(page, 'Sari Wulandari')
  await page.goto('/persetujuan')
  await page.getByRole('button', { name: 'Setujui koreksi absen Dimas Pratama' }).click()
  await expect(page.getByRole('button', { name: 'Setujui koreksi absen Dimas Pratama' })).toHaveCount(0)
  await switchTo(page, 'Dimas Pratama')
  await page.goto(`/riwayat/k01/${date}`)
  await expect(page.getByText(/Catatan asli: masuk/)).toBeVisible()
  await expect(page.getByText('18.45', { exact: true })).toBeVisible()
})

test('respons server hilang: pengiriman ulang tidak mencatat dua kali', async ({ page }) => {
  await enter(page, 'Karyawan')
  let lost = 0
  await page.route('**/api/absen', async (route) => { if (lost++ === 0) { await route.fetch(); await route.abort() } else await route.continue() })
  await checkIn(page)
  await expect(page.getByText(/menunggu dikirim/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/1 absen offline terkirim/)).toBeVisible()
  await expect(page.getByText(/ditolak/)).toHaveCount(0)
  const href = await page.evaluate(() => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10))
  await page.goto(`/riwayat/k01/${href}`)
  await expect(page.getByRole('listitem').filter({ hasText: 'Absen masuk' })).toHaveCount(1)
})

test('dicegat penyaring hosting: absen tetap di antrean, bukan dianggap ditolak', async ({ page }) => {
  await enter(page, 'Karyawan')
  let first = true
  await page.route('**/api/absen', async (route) => {
    if (!first) return route.continue()
    first = false
    await route.fulfill({ status: 403, contentType: 'text/html', body: '<html>Memeriksa peramban</html>' })
  })
  await checkIn(page)
  await expect(page.getByText(/menunggu dikirim/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/1 absen offline terkirim/)).toBeVisible()
})

test('ganti peran saat antrean belum terkirim: absen tidak pindah orang', async ({ page }) => {
  await enter(page, 'Karyawan')
  let blocked = true
  const sent: string[] = []
  await page.route('**/api/absen', async (route) => { if (blocked) return route.abort(); sent.push(route.request().postDataJSON().employeeId); await route.continue() })
  await checkIn(page)
  await expect(page.getByText(/menunggu dikirim/)).toBeVisible()
  blocked = false
  await switchTo(page, 'Sari Wulandari')
  await page.waitForTimeout(1500)
  expect(sent).toEqual([])
  await switchTo(page, 'Dimas Pratama')
  await expect(page.getByText(/1 absen offline terkirim/)).toBeVisible()
  expect(sent).toEqual(['k01'])
})

test('sesi berakhir mengarahkan ke halaman awal', async ({ page, context }) => {
  await enter(page, 'Karyawan')
  await context.clearCookies()
  await context.addCookies([{ name: 'sesi', value: 'tidak-berlaku', url: page.url() }])
  await page.goto('/riwayat')
  await expect(page).toHaveURL(/berakhir=1/)
  await expect(page.getByText(/Ruang demo Anda sudah berakhir/)).toBeVisible()
})

test('karyawan tidak bisa membuka halaman HR atau laporan', async ({ page }) => {
  await enter(page, 'Karyawan')
  for (const path of ['/pantau', '/persetujuan', '/laporan', '/audit', '/karyawan', '/pengaturan', '/libur', '/jadwal-tim']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/beranda$/)
  }
  expect((await page.request.get('/api/laporan')).status()).toBe(403)
  expect((await page.request.post('/api/absen', { data: {}, headers: { origin: 'https://situs-lain.example' } })).status()).toBe(403)
})

test('pembatasan ruang tidak bisa diakali dengan alamat palsu', async ({ browser }) => {
  test.skip(!!process.env.E2E_URL, 'Menghabiskan kuota jaringan penguji di situs publik')
  const real = `192.0.2.${Math.floor(Math.random() * 250)}`
  let made = 0
  for (let i = 0; i < 11; i++) {
    const context = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': `172.20.${i}.7, ${real}` } })
    const page = await context.newPage()
    await page.goto('/')
    await page.getByRole('button', { name: /^Karyawan/ }).click()
    const blocked = page.getByText(/Terlalu banyak ruang demo/)
    await Promise.race([page.waitForURL('**/beranda'), blocked.waitFor()])
    if (page.url().endsWith('/beranda')) made++
    await context.close()
  }
  expect(made).toBe(10)
})
