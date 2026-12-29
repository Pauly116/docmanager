import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool';
import { addUser, app, createCompany, upload } from './helpers';

afterAll(() => pool.end());
const get = (path: string, userId?: number) => {
  const r = request(app).get(path);
  return userId ? r.set('X-User-Id', String(userId)) : r;
};

describe('Aislamiento multi-tenant', () => {
  it('una empresa no ve, descarga ni borra documentos de otra', async () => {
    const a = await createCompany();
    const b = await createCompany();
    const up = await upload(a.adminId, 'secreto', 'secreto.txt');
    expect(up.status).toBe(201);
    const docId = up.body.id;

    expect((await get(`/api/documents/${docId}/download`, a.adminId)).status).toBe(200);
    expect((await get(`/api/documents/${docId}/download`, b.adminId)).status).toBe(404);
    expect((await request(app).delete(`/api/documents/${docId}`).set('X-User-Id', String(b.adminId))).status).toBe(404);

    const listB = await get('/api/documents', b.adminId);
    expect(listB.body.pagination.total).toBe(0);
    const listA = await get('/api/documents', a.adminId);
    expect(listA.body.pagination.total).toBe(1);

    const usersB = await get('/api/users', b.adminId);
    expect(usersB.body.data).toHaveLength(1);
  });

  it('ignora un companyId enviado por el cliente', async () => {
    const a = await createCompany();
    const b = await createCompany();
    const res = await request(app).get(`/api/documents?companyId=${a.companyId}`).set('X-Company-Id', String(a.companyId)).set('X-User-Id', String(b.adminId));
    expect(res.status).toBe(200);
    expect(res.body.pagination.total).toBe(0);
  });

  it('exige X-User-Id valido', async () => {
    expect((await get('/api/usage')).status).toBe(401);
    expect((await get('/api/usage', 99999999)).status).toBe(401);
    const bad = await request(app).get('/api/usage').set('X-User-Id', 'abc');
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('UNAUTHENTICATED');
  });
});

describe('Restricciones por rol', () => {
  it('un miembro no puede crear usuarios ni cambiar de plan', async () => {
    const c = await createCompany('pro');
    const member = await addUser(c.adminId, 'member');
    expect(member.status).toBe(201);
    const memberId = member.body.id;

    expect((await addUser(memberId)).status).toBe(403);
    const plan = await request(app).patch('/api/companies/me/plan').set('X-User-Id', String(memberId)).send({ planCode: 'basic' });
    expect(plan.status).toBe(403);
    expect(plan.body.error.code).toBe('FORBIDDEN');
    // pero si puede subir, listar usuarios y consultar uso
    expect((await upload(memberId)).status).toBe(201);
    expect((await get('/api/users', memberId)).status).toBe(200);
    expect((await get('/api/usage', memberId)).status).toBe(200);
  });

  it('un miembro solo borra sus documentos; el admin borra cualquiera', async () => {
    const c = await createCompany('pro');
    const memberId = (await addUser(c.adminId, 'member')).body.id;
    const adminDoc = (await upload(c.adminId)).body.id;
    const memberDoc = (await upload(memberId)).body.id;
    const del = (id: number, u: number) => request(app).delete(`/api/documents/${id}`).set('X-User-Id', String(u));
    expect((await del(adminDoc, memberId)).status).toBe(403);
    expect((await del(memberDoc, memberId)).status).toBe(204);
    expect((await del(adminDoc, c.adminId)).status).toBe(204);
  });

  it('valida entradas con error estructurado', async () => {
    const c = await createCompany();
    const res = await request(app).post('/api/users').set('X-User-Id', String(c.adminId)).send({ name: '', email: 'no-es-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });
});
