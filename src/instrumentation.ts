export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NEXT_PHASE === 'phase-production-build') return
  const { runMigrations, getDb } = await import('./server/db')
  const { deleteExpiredRooms } = await import('./server/room')
  try {
    await runMigrations()
  } catch (error) {
    console.error('Migrasi gagal', error)
    return
  }
  // Cadangan bila tugas terjadwal di hosting tidak berjalan.
  setInterval(() => void deleteExpiredRooms(getDb(), Date.now()).catch((e) => console.error('Pembersihan gagal', e)), 30 * 60_000).unref()
}
