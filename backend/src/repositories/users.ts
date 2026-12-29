import { exec, query, Queryable } from '../db/pool';
import { AuthUser, Role } from '../types';

export const findAuthUser = async (q: Queryable, id: number) =>
  (await query<AuthUser>(q,
    `SELECT u.id, u.name, u.email, u.role, u.company_id AS companyId, c.name AS companyName
       FROM users u JOIN companies c ON c.id = u.company_id WHERE u.id = ?`, [id]))[0];

export const listUsers = (q: Queryable, companyId: number) =>
  query<{ id: number; name: string; email: string; role: Role; createdAt: Date }>(q,
    `SELECT id, name, email, role, created_at AS createdAt FROM users
      WHERE company_id = ? ORDER BY created_at, id`, [companyId]);

export const countUsers = async (q: Queryable, companyId: number) =>
  Number((await query<{ n: number }>(q, 'SELECT COUNT(*) AS n FROM users WHERE company_id = ?', [companyId]))[0].n);

export const insertUser = async (q: Queryable, companyId: number, name: string, email: string, role: Role) =>
  (await exec(q, 'INSERT INTO users (company_id, name, email, role) VALUES (?, ?, ?, ?)', [companyId, name, email, role])).insertId;

export const listDemoUsers = (q: Queryable) =>
  query(q,
    `SELECT u.id, u.name, u.email, u.role, u.company_id AS companyId, c.name AS companyName, p.name AS planName
       FROM users u JOIN companies c ON c.id = u.company_id JOIN plans p ON p.id = c.plan_id
      ORDER BY u.company_id, u.id`);
