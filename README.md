# Absensi IqbalLabs

[![CI](https://github.com/Rheva25/absensi-iqbalabs/actions/workflows/ci.yml/badge.svg)](https://github.com/Rheva25/absensi-iqbalabs/actions/workflows/ci.yml)

PWA absensi karyawan: absen dengan lokasi dan selfie, jadwal shift, hari libur, cuti berjenjang, dan laporan. Tetap menerima absen saat offline.

**Coba langsung: <https://absensi.iqbalabs.id>**. Pilih peran Karyawan, Atasan, atau HR, tanpa mendaftar.

> Ini demo portofolio dengan data fiktif. Setiap pengunjung mendapat ruang data sendiri yang ditutup setelah 24 jam tanpa aktivitas, lalu dihapus.

## Fitur

| Bagian | Isi |
|---|---|
| Absensi | Masuk, istirahat, pulang. Radius kantor, selfie, dan alasan wajib bila di luar area |
| Offline | Absen diantre di perangkat, lalu dikirim saat koneksi kembali tanpa tercatat ganda |
| Jadwal | Empat shift termasuk malam, jadwal mingguan tim, piket pada hari libur |
| Hari libur | Libur nasional dan cuti bersama 2026–2027 sesuai SKB 3 Menteri, ditambah libur perusahaan |
| Cuti | Lima jenis, saldo per tahun, persetujuan atasan lalu HR, peringatan rekan yang juga cuti |
| Pengajuan lain | Koreksi absen dengan jam asli tetap tersimpan, dan lembur |
| Pemantauan | Garis hari seluruh tim, tren 30 hari, rekap bulanan, CSV, cetak, dan log audit |

## Yang menarik di balik layar

- **Saldo cuti dihitung dari hari cuti yang aktif**, bukan disimpan sebagai angka. Menolak, membatalkan, atau menambah hari libur otomatis mengoreksi saldo. Lihat [`requests.ts`](src/server/services/requests.ts).
- **Aman terhadap tindakan bersamaan.** Dua pengajuan tidak bisa menghabiskan saldo yang sama, dan dua HR tidak bisa memutuskan pengajuan yang sama. Keduanya punya tes.
- **Aturan bisnis berupa fungsi murni** di [`src/domain`](src/domain), tanpa akses ke database atau peramban.
- **Riwayat tidak ikut berubah.** Shift dan toleransi disimpan bersama catatan absen.
- **Hak akses diperiksa di server**, dan setiap query dibatasi pada ruang demo pengunjung.

## Batasan

- GPS di aplikasi web bisa dipalsukan. Aplikasi menandai absen yang janggal, tetapi tidak bisa menjamin keasliannya.
- Absen offline memakai jam perangkat, jadi selalu ditandai untuk ditinjau.
- Belum ada login dengan kata sandi, penggajian, atau pengenalan wajah.

## Menjalankan di komputer sendiri

Perlu Node.js 22 dan MySQL 8 atau MariaDB 10.6 ke atas.

```bash
npm install
cp .env.example .env.local   # isi DATABASE_URL dan SESSION_SECRET
npm run dev
```

Tabel dibuat otomatis saat aplikasi pertama kali berjalan.

| Perintah | Kegunaan |
|---|---|
| `npm test` | Tes aturan bisnis dan layanan server. Perlu `DATABASE_URL` ke database khusus tes |
| `npm run e2e` | Tes alur di peramban |
| `npm run db:generate` | Membuat migrasi setelah `schema.ts` berubah |

## Teknologi

Next.js, React, TypeScript, Tailwind CSS, Drizzle ORM, MySQL, Vitest, dan Playwright.

Rancangan dan rencana kerjanya ada di [`docs/superpowers`](docs/superpowers).
