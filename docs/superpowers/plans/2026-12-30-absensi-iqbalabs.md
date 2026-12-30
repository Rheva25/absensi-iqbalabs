# Absensi IqbalLabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PWA absensi portofolio dengan ruang demo per pengunjung, berjalan di `absensi.iqbalabs.id`.

**Architecture:** Aturan bisnis berupa fungsi murni di `src/domain`. `src/server` memegang sesi, hak akses, transaksi, dan audit di atas MySQL. Halaman adalah Server Component, perubahan data lewat Server Action, dan absen lewat route handler JSON agar bisa diantre saat offline.

**Tech Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Drizzle ORM + mysql2, zod, idb, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-absensi-iqbalabs-design.md`

## Global Constraints

- Seluruh teks antarmuka berbahasa Indonesia. Tanpa emoji, ikon Lucide.
- Zona waktu perusahaan Asia/Jakarta (UTC+7 tetap). Waktu disimpan sebagai epoch ms, tanggal kerja sebagai `YYYY-MM-DD`.
- Setiap tabel data memuat `room_id` dan setiap query menyaringnya.
- Setiap perubahan data dan catatan auditnya berada dalam satu transaksi.
- Harus berjalan di MySQL dan MariaDB: JSON disimpan sebagai TEXT.
- Tidak ada rahasia di repo. Hanya `.env.example`.
- Kontras teks minimal 4,5:1, area sentuh minimal 44 px, gerak 150–200 ms dan menghormati `prefers-reduced-motion`.
- Warna: navy `#0F172A`, biru `#0369A1`, latar `#F8FAFC`, garis `#E2E8F0`. Huruf Plus Jakarta Sans, disimpan bersama aplikasi.

## Review Focus

1. Pengunjung datang malam hari, akhir pekan, atau hari libur: karyawan demo tetap harus bisa absen. (Task 3)
2. Ganti peran saat antrean offline belum terkirim: absen tidak boleh tercatat atas nama orang lain. (Task 7)
3. Respons server hilang setelah absen tersimpan: pengiriman ulang tidak membuat catatan ganda. (Task 4)
4. Ruang kedaluwarsa saat halaman masih terbuka: pengunjung diarahkan membuat ruang baru, bukan melihat error. (Task 3)
5. Nama atau alasan berawalan `=` atau `+` di CSV: tidak boleh dijalankan sebagai rumus. (Task 2)

## Keputusan yang melengkapi rancangan

- **Jadwal:** tiap karyawan punya shift bawaan dan hari kerja. Jadwal khusus disimpan sebagai pengganti per tanggal. Hari libur mengalahkan jadwal, kecuali pengganti yang bertanda `onHoliday` (piket libur).
- **Saldo cuti diturunkan, bukan disimpan:** `leave_days` menyimpan satu baris per hari kerja. Saldo = jatah − hari terpotong pada pengajuan aktif. Menolak, membatalkan, atau menambah libur otomatis mengoreksi saldo.
- **Karyawan demo:** shift hari pertama dipilih menurut jam kedatangan agar absen selalu bisa dicoba.
- **Rekan kerja disimulasikan:** absensi 24 karyawan fiktif dihitung deterministik dari seed dan hanya sampai jam sekarang.
- **Semua pengajuan** (cuti, koreksi, lembur) memakai satu tabel `requests` dan satu alur keputusan.

## Tasks

### Task 1: Aplikasi minimal di hosting

**Files:** `package.json`, `next.config.ts`, `src/app/layout.tsx`, `src/app/api/health/route.ts`, `src/server/db.ts`
**Produces:** `getDb()`; `GET /api/health` → `{ ok: true, db: true }`

- [ ] Buat subdomain, database, dan variabel lingkungan di Hostinger
- [ ] Pasang aplikasi, lalu `curl https://absensi.iqbalabs.id/api/health` → `{"ok":true,"db":true}`. Bila gagal, berhenti dan laporkan
- [ ] Commit

### Task 2: Aturan bisnis

**Files:** `src/domain/{time,shifts,schedule,attendance,leave,approval,geo,report}.ts`, `tests/domain/*.test.ts`
**Produces:**
- `wibDate(ms)`, `atWib(date, minutes)`, `addDays(date, n)`, `eachDate(start, end)`
- `shiftWindow(date, code): { start, end }`
- `resolveDay(input): DayPlan` dengan `kind: 'work' | 'holiday' | 'off'`
- `dayStatus(input): DayResult`, `activeWorkDate(input)`, `checkEvent(input): { ok } | { ok: false, message }`
- `chargeableDays(...)`, `balance(...)`, `validateLeave(...)`
- `initialStage(role, kind)`, `canDecide(...)`, `nextStatus(...)`
- `distanceMeters(a, b)`, `csvCell(value)`

- [ ] Tulis tes yang gagal: 08.10 Hadir dan 08.11 Terlambat 11 menit; shift Malam 22.00–06.00 tercatat pada tanggal mulai; absen ganda ditolak; cuti melewati libur dan akhir pekan; cuti lintas tahun terbagi per tahun; penyetuju bukan pengaju; offline lebih dari 24 jam ditolak; `csvCell('=1+1')` diawali `'`
- [ ] Implementasi sampai `npm test` lulus, lalu commit

### Task 3: Database, ruang demo, sesi

**Files:** `src/server/{schema,db,room,seed,simulate,session,cleanup}.ts`, `drizzle/`, `src/instrumentation.ts`, `tests/server/room.test.ts`
**Produces:** `createRoom(ipHash)`, `resetRoom(roomId)`, `requireSession(roles?)`, `syncSimulation(room, now)`, `deleteExpiredRooms(now)`

- [ ] Tulis tes yang gagal: karyawan demo punya shift aktif pada 02.00, 13.00, 19.00, dan pada 1 Januari; ruang yang 24 jam tidak aktif tidak bisa dipakai; hapus ruang menghapus semua barisnya
- [ ] Implementasi, migrasi berjalan saat aplikasi mulai dengan `GET_LOCK`, tes lulus, commit

### Task 4: Layanan absen, pengajuan, dan kelola

**Files:** `src/server/services/{attendance,requests,admin,reports}.ts`, `src/app/api/absen/route.ts`, `src/app/api/file/[id]/route.ts`, `tests/server/*.test.ts`
**Produces:** `recordEvent(ctx, input)`, `submitRequest(ctx, input)`, `decideRequest(ctx, id, decision)`, `cancelRequest(ctx, id)`, `saveHoliday(ctx, input)`, `saveShifts(ctx, input)`

- [ ] Tulis tes yang gagal: ID sama dikirim dua kali menghasilkan satu catatan; ruang A tidak bisa membaca atau memutuskan data ruang B; karyawan ditolak saat memanggil fungsi HR; dua persetujuan bersamaan hanya satu yang berhasil; dua cuti bersamaan tidak melebihi saldo; libur baru mengembalikan saldo; koreksi menyimpan jam asli
- [ ] Implementasi, tes lulus, commit

### Task 5: Tampilan karyawan

**Files:** `src/app/page.tsx`, `src/app/(app)/{beranda,jadwal,pengajuan,riwayat,notifikasi}/`, `src/components/{garis-hari,app-shell,status-badge}.tsx`

- [ ] Beranda dengan Garis Hari dan absen, jadwal bulanan, pengajuan, riwayat, notifikasi
- [ ] Periksa di browser pada 375 dan 1440 px, commit

### Task 6: Tampilan atasan dan HR

**Files:** `src/app/(app)/{pantau,persetujuan,laporan,audit,kelola}/`

- [ ] Dasbor, persetujuan massal, jadwal tim, libur, karyawan, pengaturan, laporan CSV/cetak, audit
- [ ] Periksa di browser, commit

### Task 7: PWA dan antrean offline

**Files:** `public/sw.js`, `src/app/manifest.ts`, `src/features/offline/`, `public/icons/`
**Consumes:** `POST /api/absen` dari Task 4

- [ ] Antrean menyimpan `roomId` dan `employeeId`, hanya mengirim untuk identitas yang sedang aktif
- [ ] Cache halaman dibersihkan saat ganti peran atau atur ulang, commit

### Task 8: Uji ujung ke ujung dan penerbitan

**Files:** `e2e/*.spec.ts`, `.github/workflows/ci.yml`, `README.md`

- [ ] Playwright: absen masuk–pulang, cuti disetujui dua tahap, cuti ditolak, koreksi, libur baru, absen offline lalu terkirim
- [ ] Periksa tampilan 375/768/1440 px, terang dan gelap
- [ ] Push, pasang di hosting, buat tugas terjadwal pembersihan, ulangi alur utama di alamat publik
