import { Request, Response } from 'express';
import { config } from '../config';
import { pool } from '../db/pool';
import { AppError, badRequest } from '../errors';
import { listPlans } from '../repositories/plans';
import { listDemoUsers } from '../repositories/users';
import * as companies from '../services/companies';
import * as demo from '../services/demo';
import * as documents from '../services/documents';
import { getUsage } from '../services/usage';
import * as users from '../services/users';
import {
  changePlanSchema, createCompanySchema, createUserSchema, idParam, listDocumentsSchema, parseRange,
} from '../validation/schemas';

export const health = async (_req: Request, res: Response) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch {
    res.status(503).json({ status: 'error', database: 'down' });
  }
};

export const appConfig = (_req: Request, res: Response) => res.json({ demoEnabled: config.demoEnabled });

export const getPlans = async (_req: Request, res: Response) => res.json({ data: await listPlans(pool) });

export const createCompany = async (req: Request, res: Response) => {
  if (config.provisioningToken && req.header('X-Provisioning-Token') !== config.provisioningToken) {
    throw new AppError(403, 'PROVISIONING_FORBIDDEN', 'Token de aprovisionamiento invalido.');
  }
  res.status(201).json(await companies.createCompany(createCompanySchema.parse(req.body)));
};

export const me = async (req: Request, res: Response) => {
  const usage = await getUsage(pool, req.user!.companyId);
  res.json({ user: req.user, plan: usage.plan, company: usage.company });
};

export const changePlan = async (req: Request, res: Response) => {
  const { planCode } = changePlanSchema.parse(req.body);
  res.json(await companies.changePlan(req.user!.companyId, planCode));
};

export const usage = async (req: Request, res: Response) => res.json(await getUsage(pool, req.user!.companyId));

export const listUsers = async (req: Request, res: Response) => res.json(await users.listCompanyUsers(req.user!));

export const createUser = async (req: Request, res: Response) => {
  res.status(201).json(await users.addUser(req.user!, createUserSchema.parse(req.body)));
};

export const uploadDocument = async (req: Request, res: Response) => {
  const f = req.file;
  if (!f) throw badRequest('FILE_REQUIRED', "Se requiere un archivo en el campo multipart 'file'.");
  // multer (busboy) decodifica el nombre como latin1: se recupera el UTF-8 original.
  const originalName = Buffer.from(f.originalname, 'latin1').toString('utf8');
  const doc = await documents.uploadDocument(req.user!, { path: f.path, originalName, mimeType: f.mimetype });
  res.status(201).json(doc);
};

export const listDocuments = async (req: Request, res: Response) => {
  const q = listDocumentsSchema.parse(req.query);
  const { from, to } = parseRange(q.from, q.to);
  res.json(await documents.listCompanyDocuments(req.user!, { ...q, from, to }));
};

export const downloadDocument = async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params);
  const { doc, file } = await documents.getDocumentForDownload(req.user!, id);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.type(doc.mimeType);
  res.download(file, doc.originalName);
};

export const removeDocument = async (req: Request, res: Response) => {
  const { id } = idParam.parse(req.params);
  await documents.deleteDocument(req.user!, id);
  res.status(204).end();
};

// --- Solo demo/desarrollo ---
export const demoUsers = async (_req: Request, res: Response) => res.json({ data: await listDemoUsers(pool) });
export const demoConcurrency = async (_req: Request, res: Response) => res.json(await demo.runConcurrencyDemo());
