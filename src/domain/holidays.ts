export type HolidayKind = 'nasional' | 'cuti_bersama' | 'perusahaan'
export const HOLIDAY_KIND_LABEL: Record<HolidayKind, string> = {
  nasional: 'Libur nasional', cuti_bersama: 'Cuti bersama', perusahaan: 'Libur perusahaan',
}
export type Holiday = { date: string; name: string; kind: HolidayKind }

/**
 * Sumber: SKB Menteri Agama, Menteri Ketenagakerjaan, dan Menteri PANRB, dimuat Sekretariat Negara:
 * https://www.setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2026
 * https://setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2027
 */
const n = (date: string, name: string): Holiday => ({ date, name, kind: 'nasional' })
const c = (date: string, name: string): Holiday => ({ date, name: `Cuti bersama ${name}`, kind: 'cuti_bersama' })

export const HOLIDAYS: Holiday[] = [
  n('2026-01-01', 'Tahun Baru 2026 Masehi'),
  n('2026-01-16', 'Isra Mikraj Nabi Muhammad saw.'),
  c('2026-02-16', 'Tahun Baru Imlek'),
  n('2026-02-17', 'Tahun Baru Imlek 2577 Kongzili'),
  c('2026-03-18', 'Hari Suci Nyepi'),
  n('2026-03-19', 'Hari Suci Nyepi (Tahun Baru Saka 1948)'),
  c('2026-03-20', 'Idulfitri'),
  n('2026-03-21', 'Idulfitri 1447 Hijriah'),
  n('2026-03-22', 'Idulfitri 1447 Hijriah'),
  c('2026-03-23', 'Idulfitri'),
  c('2026-03-24', 'Idulfitri'),
  n('2026-04-03', 'Wafat Yesus Kristus'),
  n('2026-04-05', 'Kebangkitan Yesus Kristus (Paskah)'),
  n('2026-05-01', 'Hari Buruh Internasional'),
  n('2026-05-14', 'Kenaikan Yesus Kristus'),
  c('2026-05-15', 'Kenaikan Yesus Kristus'),
  n('2026-05-27', 'Iduladha 1447 Hijriah'),
  c('2026-05-28', 'Iduladha'),
  n('2026-05-31', 'Hari Raya Waisak 2570 BE'),
  n('2026-06-01', 'Hari Lahir Pancasila'),
  n('2026-06-16', 'Tahun Baru Islam 1448 Hijriah'),
  n('2026-08-17', 'Proklamasi Kemerdekaan'),
  n('2026-08-25', 'Maulid Nabi Muhammad saw.'),
  c('2026-12-24', 'Natal'),
  n('2026-12-25', 'Kelahiran Yesus Kristus (Natal)'),

  n('2027-01-01', 'Tahun Baru 2027 Masehi'),
  n('2027-01-05', 'Isra Mikraj Nabi Muhammad saw.'),
  c('2027-02-05', 'Tahun Baru Imlek'),
  n('2027-02-06', 'Tahun Baru Imlek 2578 Kongzili'),
  n('2027-03-08', 'Hari Suci Nyepi (Tahun Baru Saka 1949)'),
  c('2027-03-09', 'Idulfitri'),
  n('2027-03-10', 'Idulfitri 1448 Hijriah'),
  n('2027-03-11', 'Idulfitri 1448 Hijriah'),
  c('2027-03-12', 'Idulfitri'),
  c('2027-03-15', 'Idulfitri'),
  c('2027-03-25', 'Wafat Yesus Kristus'),
  n('2027-03-26', 'Wafat Yesus Kristus'),
  n('2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)'),
  n('2027-05-01', 'Hari Buruh Internasional'),
  n('2027-05-06', 'Kenaikan Yesus Kristus'),
  n('2027-05-17', 'Iduladha 1448 Hijriah'),
  c('2027-05-18', 'Iduladha'),
  c('2027-05-19', 'Hari Raya Waisak'),
  n('2027-05-20', 'Hari Raya Waisak 2571 BE'),
  n('2027-06-01', 'Hari Lahir Pancasila'),
  n('2027-06-06', 'Tahun Baru Islam 1449 Hijriah'),
  n('2027-08-15', 'Maulid Nabi Muhammad saw.'),
  n('2027-08-17', 'Proklamasi Kemerdekaan'),
  c('2027-12-24', 'Natal'),
  n('2027-12-25', 'Kelahiran Yesus Kristus (Natal)'),
  n('2027-12-26', 'Isra Mikraj Nabi Muhammad saw.'),
]
