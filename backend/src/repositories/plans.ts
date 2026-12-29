import { query, Queryable } from '../db/pool';
import { Plan } from '../types';

const COLS = `id, code, name, monthly_document_limit AS monthlyDocumentLimit,
  storage_limit_bytes AS storageLimitBytes, user_limit AS userLimit`;

export const listPlans = (q: Queryable) => query<Plan>(q, `SELECT ${COLS} FROM plans ORDER BY id`);
export const findPlanById = async (q: Queryable, id: number) =>
  (await query<Plan>(q, `SELECT ${COLS} FROM plans WHERE id = ?`, [id]))[0];
export const findPlanByCode = async (q: Queryable, code: string) =>
  (await query<Plan>(q, `SELECT ${COLS} FROM plans WHERE code = ?`, [code]))[0];
