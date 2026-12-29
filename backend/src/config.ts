import path from 'node:path';

const env = process.env;
const nodeEnv = env.NODE_ENV ?? 'development';

export const config = {
  port: Number(env.PORT ?? 3000),
  nodeEnv,
  db: {
    host: env.DB_HOST ?? 'localhost',
    port: Number(env.DB_PORT ?? 3306),
    user: env.DB_USER ?? 'app',
    password: env.DB_PASSWORD ?? '',
    database: env.DB_NAME ?? 'docmanager',
    poolSize: Number(env.DB_POOL_SIZE ?? 10),
    // MySQL 8 usa caching_sha2_password; sin TLS mysql2 exige aceptar la recuperacion de la clave
    // publica. Aceptable solo porque db_net es una red interna aislada (ver docs/deployment.md).
    allowPublicKeyRetrieval: env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL !== 'false',
  },
  storageDir: path.resolve(env.STORAGE_DIR ?? './storage'),
  maxFileSizeBytes: Number(env.MAX_FILE_SIZE_MB ?? 50) * 1024 * 1024,
  migrationsDir: env.MIGRATIONS_DIR ?? path.resolve(__dirname, '../../database/migrations'),
  seedsDir: env.SEEDS_DIR ?? path.resolve(__dirname, '../../database/seeds'),
  seedDemo: env.SEED_DEMO === 'true',
  // Las funciones de demo jamas se habilitan en produccion.
  demoEnabled: env.ENABLE_DEMO === 'true' && nodeEnv !== 'production',
  provisioningToken: env.PROVISIONING_TOKEN ?? '',
};
