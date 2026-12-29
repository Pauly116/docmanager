import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { pool, query } from '../src/db/pool';
import { provisionLastSlotCompany } from '../src/services/demo';
import { app, filesOnDisk, tmpFiles } from './helpers';

afterAll(() => pool.end());

describe('Concurrencia: un unico cupo mensual, dos subidas simultaneas', () => {
  it('acepta exactamente una, rechaza la otra y no deja archivos huerfanos', async () => {
    // 1-2. Empresa Basico (limite 20/mes) con 19 documentos en el mes actual.
    const { companyId, adminId, memberId } = await provisionLastSlotCompany('Test concurrencia');
    const period = new Date().toISOString().slice(0, 7) + '-01';
    const [before] = await query<{ n: number }>(pool,
      'SELECT documents_uploaded AS n FROM company_monthly_usage WHERE company_id = ? AND period_start = ?', [companyId, period]);
    expect(before.n).toBe(19);

    // 3. Dos solicitudes HTTP simultaneas (dos conexiones independientes del pool).
    const send = (userId: number, name: string) =>
      request(app).post('/api/documents').set('X-User-Id', String(userId)).attach('file', Buffer.from(`datos ${name}`), `${name}.txt`);
    const [r1, r2] = await Promise.all([send(adminId, 'A'), send(memberId, 'B')]);

    // 4-5. Exactamente una exitosa; la otra, rechazada por limite.
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
    const rejected = r1.status === 409 ? r1 : r2;
    expect(rejected.body.error.code).toBe('MONTHLY_DOCUMENT_LIMIT_EXCEEDED');
    expect(rejected.body.error.details).toMatchObject({ resource: 'documents', limit: 20, used: 20 });

    // 6. Exactamente 20 documentos para el periodo (en BD, no solo en el contador).
    const [{ n }] = await query<{ n: number }>(pool,
      'SELECT COUNT(*) AS n FROM documents WHERE company_id = ? AND created_at >= ?', [companyId, `${period} 00:00:00`]);
    expect(n).toBe(20);
    const [{ u }] = await query<{ u: number }>(pool,
      'SELECT documents_uploaded AS u FROM company_monthly_usage WHERE company_id = ? AND period_start = ?', [companyId, period]);
    expect(u).toBe(20);

    // 7. Sin huerfanos: solo existe el archivo de la solicitud aceptada y no quedan temporales.
    expect(await filesOnDisk(companyId)).toBe(1);
    expect(await tmpFiles()).toBe(0);
  });

  it('con 10 solicitudes simultaneas y 1 cupo, solo una es aceptada', async () => {
    const { companyId, adminId } = await provisionLastSlotCompany('Test concurrencia x10');
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        request(app).post('/api/documents').set('X-User-Id', String(adminId)).attach('file', Buffer.from(`x${i}`), `f${i}.txt`)),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(9);
    expect(await filesOnDisk(companyId)).toBe(1);
    expect(await tmpFiles()).toBe(0);
  });
});
