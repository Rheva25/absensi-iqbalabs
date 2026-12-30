# Rancangan: Absensi IqbalLabs

Tanggal: 30 Desember 2026
Status: disetujui pemilik proyek, 30 Desember 2026

Tanda **[usulan]** berarti keputusan perancang, bukan permintaan pemilik proyek.

## 1. Tujuan

PWA absensi untuk **portofolio**. Pengunjung (perekrut, calon klien, sesama developer) harus bisa membuka satu tautan, langsung mencoba, dan melihat bahwa pembuatnya paham masalah nyata di balik absensi dan cuti, bukan hanya membuat tampilan.

Permintaan pemilik proyek:

- Repo GitHub publik bernama `absensi-iqbalabs`
- PWA dengan absensi, manajemen jadwal libur, dan cuti
- Fitur tambahan sekelas enterprise bila memungkinkan
- UI diserahkan ke perancang
- Pendekatan A (Next.js + MySQL) di hosting milik sendiri

### Berhasil jika [usulan]

- Dalam satu menit, tanpa mendaftar, pengunjung bisa absen, mengajukan cuti, lalu menyetujuinya sebagai atasan.
- Aplikasi bisa dipasang di HP. Absen tetap bisa dilakukan saat offline dan terkirim ketika koneksi kembali.
- Aturan bisnis terpisah dari tampilan dan punya tes otomatis yang bisa dibaca di repo.

### Gagal jika [usulan]

- Pengunjung tertahan di halaman login atau melihat halaman kosong.
- Aplikasi mengaku punya kemampuan yang sebenarnya tidak ada, misalnya menampilkan "tersinkron" padahal belum terkirim.
- Fiturnya banyak, tetapi angkanya salah.
- Satu pengunjung bisa melihat atau merusak data pengunjung lain.

## 2. Pendekatan

| | Pendekatan | Kelebihan | Kekurangan |
|---|---|---|---|
| **A** | **Next.js + MySQL di hosting sendiri** | **Paling mirip sistem produksi. Aturan, saldo, dan hak akses diperiksa di server** | **Perlu dirawat, dan demo publik harus dilindungi dari penyalahgunaan** |
| B | Aplikasi web + Supabase | Login dan database tersedia | Bergantung pada layanan pihak ketiga |
| C | Tanpa server, data di browser | Gratis dan sederhana | Data tidak berpindah antarperangkat, dan tidak menunjukkan kemampuan backend |

**Dipilih: A**, oleh pemilik proyek, karena sudah punya hosting sendiri. Untuk portofolio, A juga memperlihatkan kemampuan backend: transaksi, hak akses, dan antrean offline.

Kelemahan A sebagai demo publik diatasi dengan **ruang demo** (bagian 3).

## 3. Pengguna dan peran

### Ruang demo [usulan]

- Halaman pertama menawarkan tiga peran sekali klik, tanpa mendaftar. Peran bisa diganti kapan saja lewat menu akun.
- Saat masuk, server membuat ruang demo baru berisi salinan data contoh. Setiap baris data terikat pada satu ruang, jadi pengunjung tidak bisa melihat atau mengubah ruang orang lain.
- Ruang tidak bisa diakses lagi 24 jam setelah aktivitas terakhir, lalu datanya dihapus oleh tugas terjadwal.
- Pembuatan ruang dibatasi per alamat IP dan ada batas jumlah ruang aktif, supaya database tidak dibanjiri.
- Sesi memakai cookie HttpOnly. Peran diperiksa di server pada setiap permintaan, bukan hanya disembunyikan di tampilan.

### Peran

| Peran | Bisa melakukan |
|---|---|
| Karyawan | Absen, melihat jadwal dan riwayat sendiri, mengajukan cuti, koreksi, dan lembur |
| Atasan | Semua hak karyawan, melihat timnya, memutuskan pengajuan tim |
| HR | Semua data, persetujuan akhir cuti, jadwal, hari libur, karyawan, pengaturan, laporan, log audit |

Data contoh [usulan]: perusahaan fiktif, sekitar 24 karyawan fiktif, 4 departemen, dan riwayat sekitar 90 hari yang dibuat relatif terhadap tanggal hari ini. Hasilnya tetap (seed yang sama menghasilkan data yang sama). Avatar memakai inisial, bukan foto orang.

## 4. Fitur

### 4.1 Absensi

- Absen masuk dan pulang dengan lokasi dan selfie. Istirahat mulai dan selesai dicatat tanpa selfie.
- Lokasi dibandingkan dengan titik dan radius kantor. Di luar radius tetap bisa absen, tetapi wajib memberi alasan dan ditandai untuk ditinjau atasan.
- Selfie bisa dilewati bila kamera tidak ada atau ditolak. Catatannya ditandai "tanpa foto".
- **Mode simulasi lokasi**: pengunjung memilih "Di kantor", "Di luar kantor", atau "GPS asli". Bawaannya "Di kantor", dan statusnya selalu terlihat.
- Status harian: Hadir, Terlambat, Pulang cepat, Tidak lengkap, Cuti, Sakit, Izin, Libur, Alpa.

### 4.2 Jadwal dan hari libur

- Shift: Reguler 08.00–17.00, Pagi 06.00–14.00, Siang 14.00–22.00, Malam 22.00–06.00.
- Kalender jadwal tim per minggu. HR mengatur shift per orang atau menyalin minggu sebelumnya.
- Hari libur nasional, cuti bersama, dan libur khusus perusahaan. HR bisa menambah, mengubah, dan menghapusnya.
- Data libur 2026 dan 2027 diambil dari keputusan resmi pemerintah dan sumbernya dicantumkan. Tanggal yang tidak bisa diverifikasi tidak dimasukkan.

### 4.3 Cuti dan izin

- Jenis: cuti tahunan, sakit, izin, melahirkan, dan cuti tanpa upah.
- Hanya cuti tahunan yang memotong saldo. Jatah bawaan 12 hari per tahun dan bisa diubah HR.
- Lampiran opsional, wajib untuk sakit lebih dari 1 hari.
- Alur: Diajukan → disetujui atasan → disetujui HR. Penolakan wajib disertai alasan.
- Sebelum mengirim, pengaju melihat jumlah hari terpotong, sisa saldo, dan rekan setim yang juga cuti.

### 4.4 Pengajuan lain

- **Koreksi absen**: untuk lupa absen atau jam keliru. Diputuskan atasan. Catatan asli tetap disimpan.
- **Lembur**: rencana jam dan alasan. Diputuskan atasan.
- **Kotak persetujuan**: semua pengajuan dalam satu daftar, dengan persetujuan massal untuk yang tidak bermasalah.

### 4.5 Pemantauan dan laporan

- Dasbor HR/atasan: hadir, terlambat, cuti, dan belum absen hari ini, tren 30 hari, dan daftar yang perlu ditindaklanjuti.
- Rekap bulanan per karyawan dan departemen, ekspor CSV, dan tampilan siap cetak (bisa disimpan sebagai PDF).
- Log audit: siapa mengubah apa, kapan, nilai sebelum dan sesudah. Tidak bisa diubah dari aplikasi.
- Notifikasi di dalam aplikasi untuk pengajuan baru dan hasil keputusan.

### 4.6 PWA dan offline

- Bisa dipasang dan memberi tahu bila ada versi baru.
- **Absen saat offline:** catatan disimpan di antrean perangkat dengan status "Menunggu dikirim", lalu dikirim saat koneksi kembali. Pengiriman ulang tidak membuat catatan ganda.
- Halaman yang sudah pernah dibuka tetap bisa dibaca saat offline, disertai waktu pembaruan terakhir.
- Pengajuan dan persetujuan memerlukan koneksi, karena saldo harus diperiksa server.
- "Atur ulang data demo" mengembalikan ruang ke kondisi awal.

## 5. Aturan bisnis

1. Zona waktu perusahaan Asia/Jakarta. Absen shift malam dihitung pada tanggal mulai shift.
2. Toleransi terlambat 10 menit. Masuk 08.10 masih Hadir, 08.11 menjadi Terlambat 11 menit.
3. Tidak bisa absen masuk dua kali atau absen pulang sebelum masuk.
4. Durasi cuti hanya menghitung hari kerja menurut jadwal orang itu. Hari libur dan hari tanpa shift tidak memotong saldo.
5. Saldo langsung dicadangkan saat cuti diajukan, lalu dikembalikan bila ditolak atau dibatalkan.
6. Cuti yang bertumpuk dengan cuti lain yang masih aktif ditolak saat pengajuan, begitu pula bila saldo kurang.
7. Cuti lintas tahun memotong saldo masing-masing tahun.
8. Pengajuan yang belum dimulai bisa dibatalkan pengaju. Setelah dimulai, hanya HR.
9. Tidak ada yang bisa menyetujui pengajuannya sendiri. Pengajuan atasan langsung ke HR, pengajuan HR diputuskan HR lain.
10. Bila libur baru ditambahkan pada tanggal cuti yang sudah disetujui, hari itu dikembalikan ke saldo dan dicatat di log audit.
11. Alpa baru ditetapkan setelah shift berakhir tanpa absen, cuti, atau libur.
12. Jam absen online memakai jam server. Absen offline memakai jam perangkat, menyimpan juga waktu diterima server, dan ditandai "offline" untuk ditinjau atasan.
13. Absen offline yang diterima lebih dari 24 jam setelah kejadian ditolak dan diarahkan ke koreksi absen.
14. Satu pengajuan hanya bisa diputuskan sekali per tahap, walaupun dua orang menekan tombol bersamaan.

## 6. Tampilan

**Arah: tenang, rapi, dan mudah dibaca sekilas.** Bukan dasbor penuh kartu statistik.

- **Ciri khas: Garis Hari.** Hari kerja digambar sebagai satu garis waktu: rentang shift, titik masuk, istirahat, titik pulang, dan bagian terlambat. Bentuk yang sama dipakai di beranda karyawan, baris tim, riwayat, dan rekap.
- **Warna:** navy `#0F172A`, biru aksi `#0369A1`, latar `#F8FAFC`, garis `#E2E8F0`. Warna status selalu disertai ikon atau teks. Mode terang dan gelap.
- **Huruf:** Plus Jakarta Sans, disimpan bersama aplikasi agar tersedia offline. Angka jam memakai lebar tetap.
- **Ikon:** Lucide. Tanpa emoji.
- **Gerak:** 150–200 ms, dan mengikuti pengaturan kurangi gerakan.
- **Aksesibilitas:** kontras teks minimal 4,5:1, area sentuh minimal 44 px, bisa dipakai penuh dengan keyboard.

Beranda karyawan di HP:

```
┌──────────────────────────────┐
│ Selamat pagi, Dimas      (D) │
│ Rabu, 30 Desember            │
│                              │
│  07.54                       │
│  Shift Reguler 08.00–17.00   │
│                              │
│  08 ○┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ 17   │
│     belum absen masuk        │
│                              │
│  Di kantor · simulasi        │
│ ┌──────────────────────────┐ │
│ │       Absen masuk        │ │
│ └──────────────────────────┘ │
│                              │
│ Sisa cuti 9 hari     Ajukan  │
│ Libur berikutnya     1 Jan   │
├──────────────────────────────┤
│ Beranda Jadwal Ajukan Riwayat│
└──────────────────────────────┘
```

Di layar lebar, navigasi pindah ke sisi kiri. Dasbor HR menempatkan daftar yang perlu ditindaklanjuti lebih dulu, lalu Garis Hari seluruh tim, kemudian tren.

## 7. Teknis [usulan]

- Next.js (App Router), TypeScript, dan Tailwind CSS
- MySQL lewat Drizzle ORM, dengan migrasi tersimpan di repo
- Service worker dan IndexedDB untuk cache halaman dan antrean absen
- Vitest untuk aturan bisnis dan akses data, Playwright untuk alur utama
- GitHub Actions menjalankan tes pada setiap push
- Dipasang sebagai aplikasi Node.js di Hostinger, usulan alamat `absensi.iqbalabs.id`

Tiga lapisan:

- `domain/`: aturan pada bagian 5, berupa fungsi murni tanpa akses ke browser atau database
- `server/`: sesi, hak akses, database, dan log audit. Setiap perubahan dan catatan auditnya disimpan dalam satu transaksi. Pemotongan saldo mengunci barisnya
- `features/`: tampilan per fitur, tidak menyentuh database secara langsung

Dukungan Node.js pada paket hosting baru diketahui dari dokumentasi. Karena itu, langkah pertama pembangunan adalah memasang aplikasi minimal yang terhubung ke database. Bila gagal, pekerjaan berhenti dan dibicarakan dulu.

## 8. Keamanan, privasi, dan batasan

- Kata sandi database dan kunci sesi hanya ada di variabel lingkungan hosting. Repo hanya berisi `.env.example`.
- Semua masukan divalidasi di server. Permintaan yang mengubah data diperiksa asalnya dan dibatasi jumlahnya.
- Selfie dikecilkan di perangkat, lalu disimpan di database, bukan di folder publik. Selfie, lokasi, dan lampiran hanya bisa dibuka dari ruang yang sama dan ikut terhapus bersama ruangnya.
- Aplikasi menjelaskan hal itu sebelum meminta izin kamera atau lokasi. Pengunjung juga bisa memakai mode simulasi tanpa mengirim foto atau lokasi asli.
- Lampiran hanya menerima JPG, PNG, atau PDF, maksimal 1 MB.
- Tidak ada analitik atau data orang sungguhan di repo.
- README menyatakan terus terang: ini demo, dan GPS di aplikasi web bisa dipalsukan.

## 9. Tidak termasuk

Penggajian, pengenalan wajah, login dengan email dan kata sandi, push notification, banyak perusahaan, dan bahasa selain Indonesia.

## 10. Pengujian

- Setiap aturan pada bagian 5 punya tes, termasuk batas toleransi, shift malam, dan pergantian tahun.
- Tes keamanan: ruang lain tidak bisa dibaca atau diubah, karyawan tidak bisa memanggil fungsi HR, dan dua persetujuan bersamaan hanya tercatat satu.
- Alur ujung ke ujung: absen masuk sampai pulang, cuti diajukan sampai disetujui, cuti ditolak, koreksi absen, tambah hari libur, serta absen saat offline lalu terkirim setelah online.
- Tampilan diperiksa pada lebar 375, 768, dan 1440 px dalam mode terang dan gelap.

## 11. Diserahkan ke pembuat

Susunan komponen, nama tabel, pustaka grafik, isi data contoh, dan detail tata letak halaman yang tidak digambar di sini.
