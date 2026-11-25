import { getEnv } from './config/env.js';
import { connectMvDatabase, disconnectMvDatabase } from './config/db.js';
import { createMvApp } from './app.js';

async function startServer() {
  const env = getEnv();
  await connectMvDatabase();

  const app = createMvApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[MV Portal Backend] Listening on port ${env.PORT} (${env.APP_ENV}) -> ${env.MV_PORTAL_URL}`);
  });

  const shutdown = async () => {
    console.log('[MV Portal Backend] Shutting down gracefully...');
    server.close(async () => {
      await disconnectMvDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch(err => {
  console.error('[MV Portal Startup Fatal]:', err.message);
  process.exit(1);
});
