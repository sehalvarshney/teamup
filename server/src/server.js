import http from 'http';
import app from './app.js';
import { connectDB, disconnectDB, maskMongoUri } from './config/db.js';
import { env } from './config/env.js';
import { initSocket } from './realtime/socket.js';
import { seedDummyData, seedEssentials } from './services/seed.service.js';

let httpServer = null;
let io = null;
let shuttingDown = false;

async function shutdown(signal, exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[TeamUp Server] ${signal} received. Shutting down gracefully...`);

  try {
    if (io) {
      io.close();
    }
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
    await disconnectDB();
  } catch (err) {
    console.error('[TeamUp Server] Error during shutdown:', err);
  } finally {
    process.exit(exitCode);
  }
}

process.on('SIGINT', () => shutdown('SIGINT', 0));
process.on('SIGTERM', () => shutdown('SIGTERM', 0));
process.on('unhandledRejection', (reason) => {
  console.error('[TeamUp Server] Unhandled rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('[TeamUp Server] Uncaught exception:', err);
  shutdown('uncaughtException', 1);
});

async function startServer() {
  try {
    await connectDB(env.mongoUri);
    console.log(`[MongoDB] Connected (${env.dataMode.toUpperCase()} mode): ${maskMongoUri(env.mongoUri)}`);

    if (env.useDummyData) {
      const result = await seedDummyData({ reset: false });
      if (!result.skipped) {
        console.log('[Seed] Dummy dataset auto-populated');
      }
    } else {
      await seedEssentials();
      console.log('[Seed] Real mode essentials verified (skills + admin)');
    }

    httpServer = http.createServer(app);
    io = initSocket(httpServer);

    httpServer.listen(env.port, () => {
      console.log(
        `[TeamUp Server] Running on http://localhost:${env.port} | Data Mode: ${env.dataMode.toUpperCase()}`
      );
    });
  } catch (err) {
    console.error('[TeamUp Server] Startup failed:', err);
    process.exit(1);
  }
}

startServer();
