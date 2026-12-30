/** Pembatas sederhana per proses. Cukup untuk satu instance aplikasi demo. */
const hits = new Map<string, { count: number; until: number }>()

export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until <= now) hits.delete(k)
  const entry = hits.get(key)
  if (!entry || entry.until <= now) {
    hits.set(key, { count: 1, until: now + windowMs })
    return true
  }
  return ++entry.count <= limit
}
