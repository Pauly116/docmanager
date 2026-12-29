import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config';
import { exec, pool, query, withTransaction } from '../db/pool';
import { findPlanByCode } from '../repositories/plans';
import { periodStart } from './period';
import { uploadDocument } from './documents';
import { AuthUser } from '../types';

/**
 * Crea (con SQL directo) una empresa Basico con 19 de 20 documentos del mes UTC actual:
 * queda EXACTAMENTE un cupo. Compartido por la prueba de integracion y la demo en la UI.
 */
export async function provisionLastSlotCompany(label = 'Cupo') {
  const plan = (await findPlanByCode(pool, 'basic'))!;
  const suffix = randomUUID().slice(0, 8);
  return withTransaction(async (conn) => {
    const companyId = (await exec(conn, 'INSERT INTO companies (name, plan_id) VALUES (?, ?)', [`${label} ${suffix}`, plan.id])).insertId;
    const adminId = (await exec(conn,
      "INSERT INTO users (company_id, name, email, role) VALUES (?, ?, ?, 'admin')",
      [companyId, 'Admin Concurrencia', `admin-${suffix}@concurrency.test`])).insertId;
    const memberId = (await exec(conn,
      "INSERT INTO users (company_id, name, email, role) VALUES (?, ?, ?, 'member')",
      [companyId, 'Miembro Concurrencia', `member-${suffix}@concurrency.test`])).insertId;
    await exec(conn,
      `INSERT INTO documents (company_id, user_id, original_name, size_bytes, mime_type, storage_key)
       WITH RECURSIVE n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 19)
       SELECT ?, ?, CONCAT('previo-', i, '.txt'), 100, 'text/plain', CONCAT('seed/', ?, '/', i) FROM n`,
      [companyId, adminId, `${companyId}-${suffix}`]);
    await exec(conn, 'UPDATE companies SET storage_bytes_used = 1900 WHERE id = ?', [companyId]);
    await exec(conn,
      'INSERT INTO company_monthly_usage (company_id, period_start, documents_uploaded) VALUES (?, ?, 19)',
      [companyId, periodStart()]);
    return { companyId, adminId, memberId };
  });
}

export async function countDocuments(companyId: number) {
  return Number((await query<{ n: number }>(pool, 'SELECT COUNT(*) AS n FROM documents WHERE company_id = ?', [companyId]))[0].n);
}

export async function countFilesOnDisk(companyId: number) {
  try { return (await fs.readdir(path.join(config.storageDir, String(companyId)))).length; } catch { return 0; }
}

/** Demo en vivo: dos subidas simultaneas (dos conexiones del pool) con un unico cupo. */
export async function runConcurrencyDemo() {
  const { companyId, adminId, memberId } = await provisionLastSlotCompany('Demo concurrencia');
  const tmpDir = path.join(config.storageDir, '.tmp');
  await fs.mkdir(tmpDir, { recursive: true });
  const mk = async (name: string, userId: number) => {
    const p = path.join(tmpDir, randomUUID());
    await fs.writeFile(p, `contenido de ${name}`);
    const user: AuthUser = { id: userId, name: name, email: '', role: 'admin', companyId, companyName: '' };
    return () => uploadDocument(user, { path: p, originalName: `${name}.txt`, mimeType: 'text/plain' });
  };
  const [a, b] = await Promise.all([mk('solicitud-A', adminId), mk('solicitud-B', memberId)]);
  const settled = await Promise.allSettled([a(), b()]);
  const results = settled.map((r, i) =>
    r.status === 'fulfilled'
      ? { request: i === 0 ? 'A' : 'B', outcome: 'accepted', documentId: r.value.id }
      : { request: i === 0 ? 'A' : 'B', outcome: 'rejected', status: (r.reason as any).status, code: (r.reason as any).code, message: (r.reason as any).message },
  );
  const documentsInDb = await countDocuments(companyId);
  const filesOnDisk = await countFilesOnDisk(companyId);
  const accepted = results.filter((r) => r.outcome === 'accepted').length;
  return {
    companyId, results, documentsInDb, filesOnDisk,
    passed: accepted === 1 && documentsInDb === 20 && filesOnDisk === 1,
    expectation: '1 aceptada, 1 rechazada, 20 documentos en BD, 1 archivo en disco (sin huerfanos)',
  };
}
