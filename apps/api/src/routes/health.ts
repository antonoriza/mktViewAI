import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { ProcessManager } from '../services/process-manager.js';

export function createHealthRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get('/health', async (req, res, next) => {
    try {
      const pm = ProcessManager.getInstance(prisma);
      const totalTenants = await prisma.tenant.count();
      const activeProcesses = pm.getAllStatuses().filter((p) => p.status === 'running').length;

      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        tenants: {
          total: totalTenants,
          activeProcesses,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
