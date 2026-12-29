import express from 'express';
import { health } from './controllers';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { api } from './routes';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  app.get('/health', health);
  app.use('/api', api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
