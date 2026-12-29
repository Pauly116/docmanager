import { Router } from 'express';
import { config } from '../config';
import * as c from '../controllers';
import { authenticate, requireRole } from '../middleware/auth';
import { uploadSingle } from '../middleware/upload';

export const api = Router();

// Publicas
api.get('/config', c.appConfig);
api.get('/plans', c.getPlans);
api.post('/companies', c.createCompany); // aprovisionamiento inicial (ver docs/architecture.md)

if (config.demoEnabled) {
  api.get('/demo/users', c.demoUsers);
  api.post('/demo/concurrency-test', c.demoConcurrency);
}

// A partir de aqui todo requiere X-User-Id
api.use(authenticate);
api.get('/me', c.me);
api.get('/usage', c.usage);
api.patch('/companies/me/plan', requireRole('admin'), c.changePlan);

api.get('/users', c.listUsers);
api.post('/users', requireRole('admin'), c.createUser);

api.post('/documents', uploadSingle, c.uploadDocument);
api.get('/documents', c.listDocuments);
api.get('/documents/:id/download', c.downloadDocument);
api.delete('/documents/:id', c.removeDocument);
