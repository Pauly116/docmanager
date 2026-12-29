import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool';
import { addUser, app, createCompany, createPlan, filesOnDisk, planCode, tmpFiles, upload } from './helpers';

afterAll(() => pool.end());

describe('Limites del plan (leidos de la BD)', () => {
  it('rechaza por limite mensual de documentos y limpia el archivo', async () => {
    const code = planCode('docs2');
    await createPlan(code, 2, null, null);
    const c = await createCompany(code);
    expect((await upload(c.adminId)).status).toBe(201);
    expect((await upload(c.adminId)).status).toBe(201);
    const res = await upload(c.adminId);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MONTHLY_DOCUMENT_LIMIT_EXCEEDED');
    expect(await filesOnDisk(c.companyId)).toBe(2);
    expect(await tmpFiles()).toBe(0);
  });

  it('rechaza por limite de almacenamiento usando el tamano real del archivo', async () => {
    const code = planCode('storage100');
    await createPlan(code, null, 100, null);
    const c = await createCompany(code);
    expect((await upload(c.adminId, 'x'.repeat(60))).status).toBe(201);
    const res = await upload(c.adminId, 'x'.repeat(50)); // 60 + 50 > 100
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('STORAGE_LIMIT_EXCEEDED');
    expect(res.body.error.details).toMatchObject({ limitBytes: 100, usedBytes: 60, requestedBytes: 50 });
    expect((await upload(c.adminId, 'x'.repeat(40))).status).toBe(201); // 60 + 40 = 100 cabe
    expect(await filesOnDisk(c.companyId)).toBe(2);
    expect(await tmpFiles()).toBe(0);
  });

  it('rechaza por limite de usuarios', async () => {
    const code = planCode('users2');
    await createPlan(code, null, null, 2);
    const c = await createCompany(code); // 1 admin
    expect((await addUser(c.adminId)).status).toBe(201); // 2
    const res = await addUser(c.adminId);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('USER_LIMIT_EXCEEDED');
  });

  it('rechaza archivos vacios y ejecutables', async () => {
    const c = await createCompany();
    expect((await upload(c.adminId, '')).body.error.code).toBe('EMPTY_FILE');
    expect((await upload(c.adminId, 'MZ', 'virus.exe')).body.error.code).toBe('INVALID_FILE');
    const none = await request(app).post('/api/documents').set('X-User-Id', String(c.adminId));
    expect(none.status).toBe(400);
    expect(await tmpFiles()).toBe(0);
  });

  it('el plan Corporativo no tiene limite mensual ni de usuarios (NULL)', async () => {
    const c = await createCompany('enterprise');
    const usage = await request(app).get('/api/usage').set('X-User-Id', String(c.adminId));
    expect(usage.body.documents.limit).toBeNull();
    expect(usage.body.users.limit).toBeNull();
    expect(usage.body.storage.limitBytes).toBe(214748364800);
  });
});

describe('Cambio de plan / downgrade', () => {
  it('permite bajar de plan con uso excedido, conserva datos y bloquea nuevos incrementos', async () => {
    const big = planCode('big');
    const tiny = planCode('tiny');
    await createPlan(big, 50, 10_000, 10);
    await createPlan(tiny, 1, 5, 1);
    const c = await createCompany(big);
    const hdr = String(c.adminId);
    await upload(c.adminId, 'aaaa', 'a.txt');
    const second = await upload(c.adminId, 'bbbb', 'b.txt');
    await addUser(c.adminId);

    const patch = await request(app).patch('/api/companies/me/plan').set('X-User-Id', hdr).send({ planCode: tiny });
    expect(patch.status).toBe(200);
    expect(patch.body.exceeded).toBe(true);
    expect(patch.body.exceededResources.sort()).toEqual(['documents', 'storage', 'users']);

    // nada se borro y se puede consultar / descargar
    const list = await request(app).get('/api/documents').set('X-User-Id', hdr);
    expect(list.body.pagination.total).toBe(2);
    expect((await request(app).get(`/api/documents/${second.body.id}/download`).set('X-User-Id', hdr)).status).toBe(200);

    // nuevas subidas y usuarios bloqueados
    expect((await upload(c.adminId, 'z')).status).toBe(409);
    expect((await addUser(c.adminId)).status).toBe(409);

    // borrar esta permitido y reduce el almacenamiento
    expect((await request(app).delete(`/api/documents/${second.body.id}`).set('X-User-Id', hdr)).status).toBe(204);
    const usage = await request(app).get('/api/usage').set('X-User-Id', hdr);
    expect(usage.body.storage.usedBytes).toBe(4);
    expect(usage.body.storage.exceeded).toBe(false);
    expect(usage.body.documents.exceeded).toBe(true); // la cuota mensual cuenta subidas: se libera al cambiar de mes
  });

  it('rechaza un plan inexistente', async () => {
    const c = await createCompany();
    const res = await request(app).patch('/api/companies/me/plan').set('X-User-Id', String(c.adminId)).send({ planCode: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('UNKNOWN_PLAN');
  });
});
