import { exec, query, Queryable } from '../db/pool';

export interface CompanyRow { id: number; name: string; planId: number; storageBytesUsed: number }
const COLS = 'id, name, plan_id AS planId, storage_bytes_used AS storageBytesUsed';

export const findCompany = async (q: Queryable, id: number) =>
  (await query<CompanyRow>(q, `SELECT ${COLS} FROM companies WHERE id = ?`, [id]))[0];

/**
 * PUNTO UNICO DE SERIALIZACION: bloquea la fila de la empresa (X lock). Toda operacion que
 * pueda alterar limites o consumo (subir, borrar, alta de usuario, cambio de plan) debe
 * llamar a esto PRIMERO dentro de su transaccion. Orden de bloqueo: companies -> (resto).
 */
export const lockCompany = async (q: Queryable, id: number) =>
  (await query<CompanyRow>(q, `SELECT ${COLS} FROM companies WHERE id = ? FOR UPDATE`, [id]))[0];

export const insertCompany = async (q: Queryable, name: string, planId: number) =>
  (await exec(q, 'INSERT INTO companies (name, plan_id) VALUES (?, ?)', [name, planId])).insertId;

export const setCompanyPlan = (q: Queryable, id: number, planId: number) =>
  exec(q, 'UPDATE companies SET plan_id = ? WHERE id = ?', [planId, id]);

export const addStorage = (q: Queryable, id: number, deltaBytes: number) =>
  exec(q, 'UPDATE companies SET storage_bytes_used = storage_bytes_used + ? WHERE id = ?', [deltaBytes, id]);
