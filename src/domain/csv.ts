/** Teks berawalan karakter rumus diberi tanda petik agar tidak dijalankan oleh Excel. */
export function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[;"\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** Titik koma dan BOM: Excel berbahasa Indonesia langsung membukanya sebagai tabel. */
export const toCsv = (rows: (string | number)[][]): string => '\uFEFF' + rows.map((r) => r.map(csvCell).join(';') + '\r\n').join('')
