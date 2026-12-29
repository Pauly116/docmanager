import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Todo corre contra una BD MySQL REAL y AISLADA (docmanager_test), distinta de la de la app.
const dbName = process.env.TEST_DB_NAME ?? 'docmanager_test';
export default defineConfig({
  test: {
    globalSetup: ['tests/globalSetup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      ENABLE_DEMO: 'true',
      DB_NAME: dbName,
      DB_USER: 'root',
      DB_PASSWORD: process.env.DB_ROOT_PASSWORD ?? process.env.MYSQL_ROOT_PASSWORD ?? 'change_me_root',
      DB_HOST: process.env.DB_HOST ?? '127.0.0.1',
      DB_PORT: process.env.DB_PORT ?? '3306',
      STORAGE_DIR: path.join(os.tmpdir(), 'docmanager-test-storage'),
      MAX_FILE_SIZE_MB: '5',
    },
  },
});
