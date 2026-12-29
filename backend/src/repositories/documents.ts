import { exec, query, Queryable } from '../db/pool';

export interface DocumentDto {
  id: number; originalName: string; sizeBytes: number; mimeType: string;
  createdAt: Date; uploadedById: number; uploadedByName: string;
}
export interface DocumentFile extends DocumentDto { storageKey: string; companyId: number }

export interface ListFilters {
  search?: string; from?: Date; to?: Date; order: 'asc' | 'desc'; limit: number; offset: number;
}

export const insertDocument = async (
  q: Queryable,
  d: { companyId: number; userId: number; originalName: string; sizeBytes: number; mimeType: string; storageKey: string },
) =>
  (await exec(q,
    `INSERT INTO documents (company_id, user_id, original_name, size_bytes, mime_type, storage_key)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [d.companyId, d.userId, d.originalName, d.sizeBytes, d.mimeType, d.storageKey])).insertId;

/** Cuota mensual: lectura con FOR UPDATE (la fila de la empresa ya esta bloqueada). */
export const monthlyUploaded = async (q: Queryable, companyId: number, period: string, lock = false) =>
  Number((await query<{ n: number }>(q,
    `SELECT documents_uploaded AS n FROM company_monthly_usage WHERE company_id = ? AND period_start = ?${lock ? ' FOR UPDATE' : ''}`,
    [companyId, period]))[0]?.n ?? 0);

export const incrementMonthly = (q: Queryable, companyId: number, period: string) =>
  exec(q,
    `INSERT INTO company_monthly_usage (company_id, period_start, documents_uploaded) VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE documents_uploaded = documents_uploaded + 1`, [companyId, period]);

const SELECT_DTO = `d.id, d.original_name AS originalName, d.size_bytes AS sizeBytes, d.mime_type AS mimeType,
  d.created_at AS createdAt, d.user_id AS uploadedById, u.name AS uploadedByName`;

export async function listDocuments(q: Queryable, companyId: number, f: ListFilters) {
  const where = ['d.company_id = ?'];
  const params: unknown[] = [companyId];
  if (f.search) {
    where.push("d.original_name LIKE ? ESCAPE '\\\\'");
    params.push(`%${f.search.replace(/[\\%_]/g, (c) => '\\' + c)}%`);
  }
  if (f.from) { where.push('d.created_at >= ?'); params.push(f.from); }
  if (f.to) { where.push('d.created_at < ?'); params.push(f.to); }
  const w = where.join(' AND ');
  const dir = f.order === 'asc' ? 'ASC' : 'DESC';
  const rows = await query<DocumentDto>(q,
    `SELECT ${SELECT_DTO} FROM documents d JOIN users u ON u.id = d.user_id
      WHERE ${w} ORDER BY d.created_at ${dir}, d.id ${dir} LIMIT ? OFFSET ?`,
    [...params, f.limit, f.offset]);
  const total = Number((await query<{ n: number }>(q, `SELECT COUNT(*) AS n FROM documents d WHERE ${w}`, params))[0].n);
  return { rows, total };
}

/** Siempre filtrado por empresa: un id de otra empresa se comporta como inexistente. */
export const findDocument = async (q: Queryable, companyId: number, id: number, lock = false) =>
  (await query<DocumentFile>(q,
    `SELECT ${SELECT_DTO}, d.storage_key AS storageKey, d.company_id AS companyId
       FROM documents d JOIN users u ON u.id = d.user_id
      WHERE d.id = ? AND d.company_id = ?${lock ? ' FOR UPDATE OF d' : ''}`, [id, companyId]))[0];

export const deleteDocument = (q: Queryable, companyId: number, id: number) =>
  exec(q, 'DELETE FROM documents WHERE id = ? AND company_id = ?', [id, companyId]);
