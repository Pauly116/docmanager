import { z } from 'zod';

const name = z.string().trim().min(1).max(120);
const email = z.string().trim().toLowerCase().email().max(190);

export const createCompanySchema = z.object({
  companyName: z.string().trim().min(1).max(150),
  planCode: z.string().trim().min(1).max(30).default('basic'),
  admin: z.object({ name, email }),
});

export const createUserSchema = z.object({
  name, email, role: z.enum(['admin', 'member']).default('member'),
});

export const changePlanSchema = z.object({ planCode: z.string().trim().min(1).max(30) });

const dateParam = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'fecha invalida (use YYYY-MM-DD o ISO 8601)');

export const listDocumentsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).optional(),
  from: dateParam.optional(),
  to: dateParam.optional(),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export const idParam = z.object({ id: z.coerce.number().int().positive() });

/** 'to' solo con fecha (YYYY-MM-DD) es inclusivo: se convierte al inicio del dia siguiente (UTC). */
export function parseRange(from?: string, to?: string) {
  const f = from ? new Date(from) : undefined;
  let t = to ? new Date(to) : undefined;
  if (to && /^\d{4}-\d{2}-\d{2}$/.test(to) && t) t = new Date(t.getTime() + 86_400_000);
  return { from: f, to: t };
}
