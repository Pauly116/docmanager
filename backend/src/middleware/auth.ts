import { NextFunction, Request, Response } from 'express';
import { pool } from '../db/pool';
import { AppError, forbidden } from '../errors';
import { findAuthUser } from '../repositories/users';
import { Role } from '../types';

/**
 * Autenticacion SIMULADA por X-User-Id (solo evaluacion, NO apta para produccion: cualquiera
 * puede suplantar a cualquiera). Empresa y rol salen SIEMPRE de la BD, nunca del cliente.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const raw = req.header('X-User-Id');
  if (!raw || !/^\d+$/.test(raw)) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Falta la cabecera X-User-Id o no es un identificador valido.');
  }
  const user = await findAuthUser(pool, Number(raw));
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Usuario no encontrado.');
  req.user = user;
  next();
}

export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user || !roles.includes(req.user.role)) {
    throw forbidden('Esta accion requiere rol de administrador.');
  }
  next();
};
