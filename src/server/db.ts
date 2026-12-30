import mysql from 'mysql2/promise'

const globalPool = globalThis as unknown as { __pool?: mysql.Pool }

export function getPool(): mysql.Pool {
  const uri = process.env.DATABASE_URL
  if (!uri) throw new Error('DATABASE_URL belum diatur')
  return (globalPool.__pool ??= mysql.createPool({ uri, connectionLimit: 5, idleTimeout: 60_000, maxIdle: 2 }))
}
