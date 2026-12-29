import { Queryable } from '../db/pool';
import { notFound } from '../errors';
import { findCompany } from '../repositories/companies';
import { monthlyUploaded } from '../repositories/documents';
import { findPlanById } from '../repositories/plans';
import { countUsers } from '../repositories/users';
import { periodBounds, periodStart } from './period';

function resource(used: number, limit: number | null) {
  return {
    used,
    limit, // null = ilimitado
    remaining: limit === null ? null : Math.max(limit - used, 0),
    percent: limit === null ? null : Math.min(Math.round((used / limit) * 100), 100),
    reached: limit !== null && used >= limit, // sin cupo para incrementar
    exceeded: limit !== null && used > limit, // consumo por encima del plan (tras un downgrade)
  };
}

export async function getUsage(q: Queryable, companyId: number, now = new Date()) {
  const company = await findCompany(q, companyId);
  if (!company) throw notFound('Empresa no encontrada.');
  const plan = (await findPlanById(q, company.planId))!;
  const [docsUsed, usersUsed] = await Promise.all([
    monthlyUploaded(q, companyId, periodStart(now)),
    countUsers(q, companyId),
  ]);
  const documents = resource(docsUsed, plan.monthlyDocumentLimit);
  const storage = { ...resource(company.storageBytesUsed, plan.storageLimitBytes) };
  const users = resource(usersUsed, plan.userLimit);
  const exceededResources = (['documents', 'storage', 'users'] as const).filter(
    (k) => ({ documents, storage, users })[k].exceeded,
  );
  const { start, resetsAt } = periodBounds(now);
  return {
    company: { id: company.id, name: company.name },
    plan,
    period: { start, resetsAt, timezone: 'UTC' },
    documents,
    storage: { ...storage, usedBytes: storage.used, limitBytes: storage.limit, remainingBytes: storage.remaining },
    users,
    exceeded: exceededResources.length > 0,
    exceededResources,
  };
}
