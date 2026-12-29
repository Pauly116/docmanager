export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (code: string, msg: string, details?: unknown) => new AppError(400, code, msg, details);
export const notFound = (msg = 'Recurso no encontrado.') => new AppError(404, 'NOT_FOUND', msg);
export const forbidden = (msg: string) => new AppError(403, 'FORBIDDEN', msg);

export type LimitResource = 'documents' | 'storage' | 'users';
const LIMIT_CODES: Record<LimitResource, string> = {
  documents: 'MONTHLY_DOCUMENT_LIMIT_EXCEEDED',
  storage: 'STORAGE_LIMIT_EXCEEDED',
  users: 'USER_LIMIT_EXCEEDED',
};

/** Limite del plan superado -> 409 con detalle estructurado. */
export function limitExceeded(resource: LimitResource, message: string, details: Record<string, unknown>) {
  return new AppError(409, LIMIT_CODES[resource], message, { resource, ...details });
}
