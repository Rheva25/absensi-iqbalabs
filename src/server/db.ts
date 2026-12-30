import path from 'node:path'
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2'
import { migrate } from 'drizzle-orm/mysql2/migrator'
import mysql from 'mysql2/promise'
import * as schema from './schema'

export type Db = MySql2Database<typeof schema>
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]
export type Conn = Db | Tx

const shared = globalThis as unknown as { __absensiPool?: mysql.Pool; __absensiDb?: Db }

export function getPool(): mysql.Pool {
  const uri = process.env.DATABASE_URL
  if (!uri) throw new Error('DATABASE_URL belum diatur')
  return (shared.__absensiPool ??= mysql.createPool({ uri, connectionLimit: 8, maxIdle: 2, idleTimeout: 60_000 }))
}

export function getDb(): Db {
  return (shared.__absensiDb ??= drizzle(getPool(), { schema, mode: 'default' }) as unknown as Db)
}

/** Kunci bernama mencegah dua proses menjalankan migrasi bersamaan. */
export async function runMigrations(): Promise<void> {
  const lock = await getPool().getConnection()
  try {
    await lock.query("SELECT GET_LOCK('absensi_migrasi', 60)")
    await migrate(getDb(), { migrationsFolder: path.join(process.cwd(), 'drizzle') })
  } finally {
    await lock.query("SELECT RELEASE_LOCK('absensi_migrasi')").catch(() => {})
    lock.release()
  }
}

/** Baris terpengaruh dari hasil UPDATE/DELETE mysql2. */
export const affected = (result: unknown): number => (result as [{ affectedRows: number }])[0].affectedRows

export async function insertChunked<T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>, size = 400): Promise<void> {
  for (let i = 0; i < rows.length; i += size) await insert(rows.slice(i, i + size))
}

const isLockConflict = (error: unknown): boolean => {
  for (let e = error as { code?: string; cause?: unknown } | undefined; e; e = e.cause as typeof e) {
    if (e.code === 'ER_LOCK_DEADLOCK' || e.code === 'ER_LOCK_WAIT_TIMEOUT') return true
  }
  return false
}

/** Transaksi dengan percobaan ulang bila database membatalkannya karena berebut kunci. */
export async function transact<T>(db: Db, work: (tx: Tx) => Promise<T>, attempts = 4): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction(work, { isolationLevel: 'read committed' })
    } catch (error) {
      if (attempt >= attempts || !isLockConflict(error)) throw error
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt + Math.random() * 40))
    }
  }
}
