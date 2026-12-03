const fs = require('fs');
const path = require('path');

async function main() {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');

  const dataDir = path.resolve(__dirname, '../.postgres-data');
  const alreadyInitialized = fs.existsSync(path.join(dataDir, 'PG_VERSION'));

  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'campusslot',
    password: 'campusslot_dev_password',
    port: 5432,
    persistent: true,
    autoRehydrateSymlinks: true,
    onLog: (msg) => {
      if (String(msg).trim()) console.log(`[postgres] ${String(msg).trim()}`);
    },
    onError: (err) => {
      if (String(err).trim()) console.error(`[postgres] ${String(err).trim()}`);
    },
  });

  if (!alreadyInitialized) {
    console.log(`Initializing PostgreSQL 16 cluster in ${dataDir}...`);
    await pg.initialise();
  }

  console.log('Starting PostgreSQL 16 on localhost:5432...');
  await pg.start();

  try {
    await pg.createDatabase('campusslot_pro');
    console.log('Created database "campusslot_pro".');
  } catch (err) {
    if (!String(err?.message || '').includes('already exists')) {
      throw err;
    }
  }

  console.log('PostgreSQL 16 is ready at postgresql://campusslot:***@localhost:5432/campusslot_pro');

  const shutdown = async () => {
    console.log('\nStopping local PostgreSQL 16...');
    await pg.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  // Keep process alive so exit-hook does not shut down Postgres immediately
  setInterval(() => {}, 60 * 60 * 1000);
}

main().catch((err) => {
  console.error('Failed to start local PostgreSQL:', err);
  process.exit(1);
});
