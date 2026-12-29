import { config } from './config';
import { runMigrations } from './db/migrate';
import { createApp } from './app';

async function main() {
  const result = await runMigrations({ seedDemo: config.seedDemo });
  console.log('Migraciones aplicadas:', result.migrations, 'Semillas:', result.seeds);
  createApp().listen(config.port, () => console.log(`Backend escuchando en :${config.port} (demo=${config.demoEnabled})`));
}

main().catch((e) => { console.error(e); process.exit(1); });
