import 'dotenv/config';
import { createApp } from './src/server/app';
import { closeDbPool } from './src/server/db';

const PORT = parseInt(process.env.PORT || '3000', 10);

async function startServer() {
  const app = await createApp({ attachVite: true });

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Al-Millah Academy] Server is actively listening on port ${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Al-Millah Academy] Received ${signal}. Closing HTTP server and PostgreSQL pool...`);

    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    await closeDbPool();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

startServer().catch(async (err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  await closeDbPool();
  process.exit(1);
});
