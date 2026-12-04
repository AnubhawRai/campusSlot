const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/db');

if (require.main === module) {
  const server = app.listen(env.PORT, () => {
    console.log(`CampusSlot Pro API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  async function shutdown(signal) {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = app;
