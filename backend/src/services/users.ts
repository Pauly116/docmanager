import { AppError, limitExceeded } from '../errors';
import { pool, withTransaction } from '../db/pool';
import { lockCompany } from '../repositories/companies';
import { findPlanById } from '../repositories/plans';
import { countUsers, insertUser, listUsers } from '../repositories/users';
import { AuthUser, Role } from '../types';
import { getUsage } from './usage';

export const isDuplicate = (e: any) => e?.code === 'ER_DUP_ENTRY';

export async function listCompanyUsers(user: AuthUser) {
  const [users, usage] = await Promise.all([listUsers(pool, user.companyId), getUsage(pool, user.companyId)]);
  return { data: users, users: usage.users };
}

export async function addUser(actor: AuthUser, input: { name: string; email: string; role: Role }) {
  try {
    return await withTransaction(async (conn) => {
      const company = await lockCompany(conn, actor.companyId); // 1) lock de empresa
      const plan = (await findPlanById(conn, company.planId))!;
      const count = await countUsers(conn, actor.companyId);
      if (plan.userLimit !== null && count + 1 > plan.userLimit) {
        throw limitExceeded('users',
          `El plan ${plan.name} permite ${plan.userLimit} usuarios y la empresa ya tiene ${count}.`,
          { limit: plan.userLimit, used: count, plan: plan.code });
      }
      const id = await insertUser(conn, actor.companyId, input.name, input.email, input.role);
      return { id, ...input, companyId: actor.companyId };
    });
  } catch (e) {
    if (isDuplicate(e)) throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Ya existe un usuario con ese email.');
    throw e;
  }
}
