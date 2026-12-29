import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { config } from '../config';

// Los archivos entrantes se escriben en <storage>/.tmp (mismo volumen => rename atomico).
const tmpDir = path.join(config.storageDir, '.tmp');
fs.mkdirSync(tmpDir, { recursive: true });

export const uploadSingle = multer({
  storage: multer.diskStorage({ destination: tmpDir, filename: (_r, _f, cb) => cb(null, randomUUID()) }),
  limits: { fileSize: config.maxFileSizeBytes, files: 1 },
}).single('file');
