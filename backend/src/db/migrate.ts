import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { config } from '../config';

async function connect(): Promise<mysql.Connection> {
  let lastErr: unknown;
  for (let i = 0; i < 30; i++) {
    try {
      return await mysql.createConnection({
        host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password,
        database: config.db.database, multipleStatements: true, timezone: 'Z',
        allowPublicKeyRetrieval: config.db.allowPublicKeyRetrieval,
      });
    } catch (err) {
      lastErr = err;
      console.warn('Esperando a la base de datos...', (err as Error).message);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw lastErr;
}

async function applyDir(conn: mysql.Connection, dir: string, table: string) {
  await conn.query(
    `CREATE TABLE IF NOT EXISTS ${table} (name VARCHAR(190) PRIMARY KEY, applied_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)))`,
  );
  const [rows] = await conn.query(`SELECT name FROM ${table}`);
  const done = new Set((rows as any[]).map((r) => r.name));
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const applied: string[] = [];
  for (const file of files) {
    if (done.has(file)) continue;
    await conn.query(await fs.readFile(path.join(dir, file), 'utf8'));
    await conn.query(`INSERT INTO ${table} (name) VALUES (?)`, [file]);
    applied.push(file);
  }
  return applied;
}

/** Crea archivos marcador para los documentos demo sembrados, para que la descarga funcione. */
async function materializeDemoFiles(conn: mysql.Connection) {
  const [rows] = await conn.query("SELECT original_name, storage_key FROM documents WHERE storage_key LIKE 'demo/c%'");
  for (const r of rows as any[]) {
    const full = path.join(config.storageDir, r.storage_key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    try {
      await fs.writeFile(full, `Documento de demostracion: ${r.original_name}\n`, { flag: 'wx' });
    } catch (e: any) {
      if (e.code !== 'EEXIST') throw e;
    }
  }
}

/**
 * Aplica migraciones (y semillas demo si SEED_DEMO=true). Un GET_LOCK de MySQL evita que
 * varias instancias del backend migren a la vez.
 */
export async function runMigrations(opts: { seedDemo?: boolean } = {}) {
  const conn = await connect();
  try {
    await conn.query("SELECT GET_LOCK('docmanager_migrations', 120)");
    const migrations = await applyDir(conn, config.migrationsDir, 'schema_migrations');
    let seeds: string[] = [];
    if (opts.seedDemo) {
      seeds = await applyDir(conn, config.seedsDir, 'schema_seeds');
      await materializeDemoFiles(conn);
    }
    return { migrations, seeds };
  } finally {
    await conn.query("SELECT RELEASE_LOCK('docmanager_migrations')").catch(() => undefined);
    await conn.end();
  }
}
