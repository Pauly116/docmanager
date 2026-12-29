import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { exec, pool } from '../src/db/pool';
import { app, createCompany, upload } from './helpers';

afterAll(() => pool.end());

describe('Listado de documentos: paginacion, filtros y orden', () => {
  it('pagina, filtra por nombre y rango de fechas y ordena por fecha', async () => {
    const c = await createCompany('enterprise');
    const names = ['informe-a.txt', 'informe-b.txt', 'contrato-c.txt', 'contrato-d.txt', 'otro_100%.txt'];
    const ids: number[] = [];
    for (const n of names) ids.push((await upload(c.adminId, 'datos', n)).body.id);
    // fechas controladas: un dia distinto por documento
    for (let i = 0; i < ids.length; i++) {
      await exec(pool, 'UPDATE documents SET created_at = ? WHERE id = ?', [`2025-01-0${i + 1} 12:00:00`, ids[i]]);
    }
    const list = (qs: string) => request(app).get(`/api/documents?${qs}`).set('X-User-Id', String(c.adminId));

    const p1 = await list('pageSize=2&page=1');
    expect(p1.body.data.map((d: any) => d.originalName)).toEqual(['otro_100%.txt', 'contrato-d.txt']); // desc por defecto
    expect(p1.body.pagination).toEqual({ page: 1, pageSize: 2, total: 5, totalPages: 3 });
    const p3 = await list('pageSize=2&page=3');
    expect(p3.body.data).toHaveLength(1);

    const asc = await list('order=asc&pageSize=2');
    expect(asc.body.data.map((d: any) => d.originalName)).toEqual(['informe-a.txt', 'informe-b.txt']);

    const byName = await list('search=contrato');
    expect(byName.body.pagination.total).toBe(2);
    expect((await list('search=100%25')).body.pagination.total).toBe(1); // % literal, no comodin
    expect((await list('search=_')).body.pagination.total).toBe(1);      // _ literal

    const range = await list('from=2025-01-02&to=2025-01-03&order=asc'); // 'to' inclusivo
    expect(range.body.data.map((d: any) => d.originalName)).toEqual(['informe-b.txt', 'contrato-c.txt']);
    const combo = await list('search=contrato&from=2025-01-04');
    expect(combo.body.data.map((d: any) => d.originalName)).toEqual(['contrato-d.txt']);
  });

  it('valida parametros', async () => {
    const c = await createCompany();
    const res = await request(app).get('/api/documents?page=0&pageSize=1000').set('X-User-Id', String(c.adminId));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Utilizacion', () => {
  it('reporta uso, cupos y reinicio mensual UTC', async () => {
    const c = await createCompany('basic');
    await upload(c.adminId, '12345');
    const u = (await request(app).get('/api/usage').set('X-User-Id', String(c.adminId))).body;
    expect(u.plan.code).toBe('basic');
    expect(u.documents).toMatchObject({ used: 1, limit: 20, remaining: 19, exceeded: false });
    expect(u.storage).toMatchObject({ usedBytes: 5, limitBytes: 1073741824 });
    expect(u.users).toMatchObject({ used: 1, limit: 3, remaining: 2 });
    expect(u.period.timezone).toBe('UTC');
    expect(new Date(u.period.resetsAt).getUTCDate()).toBe(1);
  });
});
