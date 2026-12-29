import { AppError } from '../errors';
import { pool, withTransaction } from '../db/pool';
import { insertCompany, lockCompany, setCompanyPlan } from '../repositories/companies';
import { findPlanByCode } from '../repositories/plans';
import { insertUser } from '../repositories/users';
import { getUsage } from './usage';
import { isDuplicate } from './users';

export async function createCompany(input: { companyName: string; planCode: string; admin: { name: string; email: string } }) {
  const plan = await findPlanByCode(pool, input.planCode);
  if (!plan) throw new AppError(400, 'UNKNOWN_PLAN', `El plan '${input.planCode}' no existe.`);
  try {
    return await withTransaction(async (conn) => {
      const companyId = await insertCompany(conn, input.companyName, plan.id);
      const adminId = await insertUser(conn, companyId, input.admin.name, input.admin.email, 'admin');
      return {
        company: { id: companyId, name: input.companyName, plan },
        admin: { id: adminId, name: input.admin.name, email: input.admin.email, role: 'admin' as const },
      };
    });
  } catch (e) {
    if (isDuplicate(e)) throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Ya existe un usuario con ese email.');
    throw e;
  }
}

/**
 * Cambio de plan serializado con el resto de operaciones de la empresa (mismo lock de fila).
 * Politica de downgrade: se permite aunque el uso supere el nuevo plan; no se borra nada;
 * los limites excedidos bloquean nuevos incrementos (ver documents/users) y el uso informa 'exceeded'.
 */
export async function changePlan(companyId: number, planCode: string) {
  return withTransaction(async (conn) => {
    await lockCompany(conn, companyId);
    const plan = await findPlanByCode(conn, planCode);
    if (!plan) throw new AppError(400, 'UNKNOWN_PLAN', `El plan '${planCode}' no existe.`);
    await setCompanyPlan(conn, companyId, plan.id);
    return getUsage(conn, companyId);
  });
}

