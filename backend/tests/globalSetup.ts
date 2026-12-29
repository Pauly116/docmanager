import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mysql from 'mysql2/promise';

/** Recrea la BD de pruebas desde cero y aplica las migraciones reales (sin semillas demo). */
export default async function setup() {
  const dbName = process.env.TEST_DB_NAME ?? 'docmanager_test';
  const password = process.env.DB_ROOT_PASSWORD ?? process.env.MYSQL_ROOT_PASSWORD ?? 'change_me_root';
  const admin = await mysql.createConnection({
    host: process.env.DB_HOST ?? '127.0.0.1', port: Number(process.env.DB_PORT ?? 3306), user: 'root', password,
  });
  await admin.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
  await admin.query(`CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
  await admin.end();
  await fs.rm(path.join(os.tmpdir(), 'docmanager-test-storage'), { recursive: true, force: true });

  // Las variables de test.env ya aplican en workers; aqui se fijan para este proceso.
  process.env.DB_NAME = dbName; process.env.DB_USER = 'root'; process.env.DB_PASSWORD = password;
  const { runMigrations } = await import('../src/db/migrate');
  await runMigrations({ seedDemo: false });
}
