import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config';
import { AppError, badRequest, forbidden, limitExceeded, notFound } from '../errors';
import { pool, withTransaction } from '../db/pool';
import { addStorage, lockCompany } from '../repositories/companies';
import * as docs from '../repositories/documents';
import { findPlanById } from '../repositories/plans';
import { AuthUser } from '../types';
import { periodStart } from './period';

const BLOCKED_EXT = new Set(['.exe', '.bat', '.cmd', '.com', '.msi', '.scr', '.sh', '.js', '.vbs', '.ps1', '.jar', '.dll']);

export interface IncomingFile { path: string; originalName: string; mimeType: string }

const rmQuiet = (p: string | null) => (p ? fs.rm(p, { force: true }).catch(() => undefined) : undefined);

export const storagePath = (key: string) => {
  const full = path.resolve(config.storageDir, key);
  if (!full.startsWith(config.storageDir + path.sep)) throw new AppError(400, 'INVALID_STORAGE_KEY', 'Referencia de archivo invalida.');
  return full;
};

export function sanitizeName(raw: string) {
  // eslint-disable-next-line no-control-regex
  const name = path.basename(raw.replace(/\\/g, '/')).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 255);
  return name;
}

/**
 * Subida atomica. Secuencia:
 *  1. Validar archivo (tamano REAL = stat del archivo recibido, nunca el del cliente).
 *  2. Mover el archivo a su ubicacion final (antes de la TX: la BD nunca referencia un archivo ausente).
 *  3. TX: lock de la fila de la empresa -> validar limites -> insertar documento -> actualizar contadores.
 *  4. Si cualquier paso falla (limite, error de BD, rollback), el archivo se elimina.
 * Un archivo huerfano solo puede quedar si el proceso muere entre 2 y 4 (ver docs/architecture.md).
 */
export async function uploadDocument(user: AuthUser, file: IncomingFile) {
  let finalPath: string | null = null;
  try {
    const originalName = sanitizeName(file.originalName);
    if (!originalName) throw badRequest('INVALID_FILE', 'El nombre del archivo no es valido.');
    if (BLOCKED_EXT.has(path.extname(originalName).toLowerCase())) {
      throw badRequest('INVALID_FILE', 'Este tipo de archivo (ejecutable/script) no esta permitido.');
    }
    const sizeBytes = (await fs.stat(file.path)).size;
    if (sizeBytes === 0) throw badRequest('EMPTY_FILE', 'El archivo esta vacio.');
    if (sizeBytes > config.maxFileSizeBytes) {
      throw new AppError(413, 'FILE_TOO_LARGE', `El archivo supera el maximo permitido por archivo (${config.maxFileSizeBytes} bytes).`);
    }

    const storageKey = `${user.companyId}/${randomUUID()}`;
    finalPath = storagePath(storageKey);
    await fs.mkdir(path.dirname(finalPath), { recursive: true });
    await fs.rename(file.path, finalPath);

    const mimeType = (file.mimeType || 'application/octet-stream').slice(0, 127);
    const period = periodStart();
    const id = await withTransaction(async (conn) => {
      const company = await lockCompany(conn, user.companyId); // lock raiz: serializa a toda la empresa
      const plan = (await findPlanById(conn, company.planId))!;
      const uploaded = await docs.monthlyUploaded(conn, user.companyId, period, true);

      if (plan.monthlyDocumentLimit !== null && uploaded + 1 > plan.monthlyDocumentLimit) {
        throw limitExceeded('documents',
          `Limite mensual alcanzado: el plan ${plan.name} permite ${plan.monthlyDocumentLimit} documentos por mes y ya se subieron ${uploaded}.`,
          { limit: plan.monthlyDocumentLimit, used: uploaded, plan: plan.code, resetsAt: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1)) });
      }
      if (plan.storageLimitBytes !== null && company.storageBytesUsed + sizeBytes > plan.storageLimitBytes) {
        throw limitExceeded('storage',
          `Almacenamiento insuficiente: el plan ${plan.name} permite ${plan.storageLimitBytes} bytes, hay ${company.storageBytesUsed} usados y el archivo ocupa ${sizeBytes}.`,
          { limitBytes: plan.storageLimitBytes, usedBytes: company.storageBytesUsed, requestedBytes: sizeBytes, plan: plan.code });
      }

      const docId = await docs.insertDocument(conn, {
        companyId: user.companyId, userId: user.id, originalName, sizeBytes, mimeType, storageKey,
      });
      await addStorage(conn, user.companyId, sizeBytes);
      await docs.incrementMonthly(conn, user.companyId, period);
      return docId;
    });

    return { id, originalName, sizeBytes, mimeType, companyId: user.companyId, uploadedById: user.id };
  } catch (err) {
    await rmQuiet(file.path);
    await rmQuiet(finalPath);
    throw err;
  }
}

export async function listCompanyDocuments(
  user: AuthUser,
  q: { page: number; pageSize: number; search?: string; from?: Date; to?: Date; order: 'asc' | 'desc' },
) {
  const { rows, total } = await docs.listDocuments(pool, user.companyId, {
    search: q.search, from: q.from, to: q.to, order: q.order, limit: q.pageSize, offset: (q.page - 1) * q.pageSize,
  });
  return { data: rows, pagination: { page: q.page, pageSize: q.pageSize, total, totalPages: Math.ceil(total / q.pageSize) } };
}

export async function getDocumentForDownload(user: AuthUser, id: number) {
  const doc = await docs.findDocument(pool, user.companyId, id);
  if (!doc) throw notFound('Documento no encontrado.');
  const file = storagePath(doc.storageKey);
  try { await fs.access(file); } catch { throw new AppError(404, 'FILE_MISSING', 'El archivo fisico no esta disponible (datos de demostracion sin contenido).'); }
  return { doc, file };
}

/** Siempre permitido (incluso con limites excedidos) para poder liberar espacio. */
export async function deleteDocument(user: AuthUser, id: number) {
  const storageKey = await withTransaction(async (conn) => {
    await lockCompany(conn, user.companyId);
    const doc = await docs.findDocument(conn, user.companyId, id, true);
    if (!doc) throw notFound('Documento no encontrado.');
    if (user.role !== 'admin' && doc.uploadedById !== user.id) {
      throw forbidden('Solo un administrador puede eliminar documentos subidos por otros usuarios.');
    }
    await docs.deleteDocument(conn, user.companyId, id);
    await addStorage(conn, user.companyId, -doc.sizeBytes);
    return doc.storageKey;
  });
  await rmQuiet(storagePath(storageKey)); // tras commit; si falla queda un archivo huerfano inofensivo
}
