import express from 'express';
import { PrismaClient } from '@prisma/client';
import { config } from './config.js';
import { errorHandler } from './middleware/error-handler.js';
import { rateLimiter } from './middleware/rate-limiter.js';
import { authMiddleware, requireRole } from './middleware/auth.js';
import { setupSecurityMiddleware } from './middleware/security.js';
import { createAdminRouter } from './routes/admin.js';
import authRouter from './routes/auth.js';
import { createHealthRouter } from './routes/health.js';
import { createTenantsRouter } from './routes/tenants.js';
import { ProcessManager } from './services/process-manager.js';
import { UsageTracker } from './services/usage-tracker.js';
import { logger } from './utils/logger.js';

const app = express();
const prisma = new PrismaClient();

async function bootstrap() {
  logger.info({ env: config.NODE_ENV }, 'Initializing mktViewAI Control Plane API...');

  // Setup security headers & CORS
  app.use(setupSecurityMiddleware());
  app.use(express.json({ limit: '1mb' }));
  app.use(rateLimiter);

  // Initialize services
  const processManager = ProcessManager.getInstance(prisma);
  const usageTracker = new UsageTracker(prisma);

  // Start periodic usage & system health tracking
  usageTracker.start();

  // Restore active tenant processes on startup
  await processManager.restoreFromDb();

  // Mount routes
  app.use('/api', createHealthRouter(prisma));
  app.use('/api/auth', authRouter);
  app.use('/api/tenants', authMiddleware, createTenantsRouter(prisma));
  app.use('/api/admin', authMiddleware, requireRole('ADMIN'), createAdminRouter(prisma));

  // Global error handling
  app.use(errorHandler);

  // Start HTTP server
  const server = app.listen(config.API_PORT, config.API_HOST, () => {
    logger.info(`🚀 API server running at http://${config.API_HOST}:${config.API_PORT}`);
  });

  // Graceful shutdown handling
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Received shutdown signal. Cleaning up...');
    usageTracker.stop();
    await processManager.shutdownAll();
    await prisma.$disconnect();
    server.close(() => {
      logger.info('API server closed successfully.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error({ error: err }, 'Failed to start API server');
  process.exit(1);
});
