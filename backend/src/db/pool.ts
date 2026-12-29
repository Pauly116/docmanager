import mysql from 'mysql2/promise';
import { config } from '../config';

export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  allowPublicKeyRetrieval: config.db.allowPublicKeyRetrieval,
  waitForConnections: true,
  connectionLimit: config.db.poolSize,
  timezone: 'Z',
  supportBigNumbers: true,
  bigNumberStrings: false,
  decimalNumbers: true,
});

export type Queryable = mysql.Pool | mysql.PoolConnection;

export async function query<T = any>(q: Queryable, sql: string, params: unknown[] = []): Promise<T[]> {
  const [rows] = await q.query(sql, params);
  return rows as T[];
}

export async function exec(q: Queryable, sql: string, params: unknown[] = []): Promise<mysql.ResultSetHeader> {
  const [res] = await q.query(sql, params);
  return res as mysql.ResultSetHeader;
}

const RETRYABLE = new Set(['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT']);

/**
 * Ejecuta fn dentro de UNA transaccion (conexion propia del pool). Commit si fn resuelve,
 * rollback si lanza. Reintenta ante deadlock (el orden de bloqueo es consistente, pero InnoDB
 * puede abortar por gap locks de FK).
 */
export async function withTransaction<T>(fn: (conn: mysql.PoolConnection) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await fn(conn);
      await conn.commit();
      return result;
    } catch (err: any) {
      await conn.rollback().catch(() => undefined);
      if (RETRYABLE.has(err?.code) && attempt < 3) continue;
      throw err;
    } finally {
      conn.release();
    }
  }
}
