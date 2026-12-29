import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app';
import { config } from '../src/config';
import { pool, exec } from '../src/db/pool';

export const app = createApp();
export const uid = () => randomUUID().slice(0, 8);

export async function createCompany(planCode = 'basic') {
  const s = uid();
  const res = await request(app).post('/api/companies').send({
    companyName: `Empresa ${s}`, planCode, admin: { name: 'Admin', email: `admin-${s}@t.test` },
  });
  if (res.status !== 201) throw new Error(`createCompany: ${res.status} ${JSON.stringify(res.body)}`);
  return { companyId: res.body.company.id as number, adminId: res.body.admin.id as number };
}

export async function addUser(actorId: number, role: 'admin' | 'member' = 'member') {
  const s = uid();
  return request(app).post('/api/users').set('X-User-Id', String(actorId)).send({ name: `U ${s}`, email: `u-${s}@t.test`, role });
}

export const upload = (userId: number, content: string | Buffer = 'hola', filename = 'a.txt') =>
  request(app).post('/api/documents').set('X-User-Id', String(userId)).attach('file', Buffer.from(content), filename);

/** Crea un plan de pruebas con limites pequenos (los limites viven en la BD, no en el codigo). */
export async function createPlan(code: string, docs: number | null, storage: number | null, users: number | null) {
  await exec(pool, 'INSERT INTO plans (code, name, monthly_document_limit, storage_limit_bytes, user_limit) VALUES (?,?,?,?,?)',
    [code, code, docs, storage, users]);
}

export const planCode = (p: string) => `${p}_${uid()}`;

export async function filesOnDisk(companyId: number) {
  try { return (await fs.readdir(path.join(config.storageDir, String(companyId)))).length; } catch { return 0; }
}
export async function tmpFiles() {
  try { return (await fs.readdir(path.join(config.storageDir, '.tmp'))).length; } catch { return 0; }
}
