import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { ProcessManager } from '../services/process-manager.js';
import { UsageTracker } from '../services/usage-tracker.js';

export function createAdminRouter(prisma: PrismaClient): Router {
  const router = Router();
  const tracker = new UsageTracker(prisma);

  // GET /api/admin/overview — Platform KPIs
  router.get('/overview', async (req, res, next) => {
    try {
      const pm = ProcessManager.getInstance(prisma);
      const allTenants = await prisma.tenant.findMany();
      const allProcesses = pm.getAllStatuses();

      const totalTenants = allTenants.length;
      const activeTenants = allTenants.filter((t) => t.status === 'active').length;
      const stoppedTenants = allTenants.filter((t) => t.status === 'stopped').length;
      const errorTenants = allTenants.filter((t) => t.status === 'error').length;

      const health = await tracker.getSystemHealth();

      const overview = {
        totalTenants,
        activeTenants,
        stoppedTenants,
        errorTenants,
        systemCpu: health.cpuUsagePercent,
        systemMemoryUsedMb: health.memoryUsedMb,
        systemMemoryTotalMb: health.memoryTotalMb,
        activeProcessesCount: allProcesses.filter((p) => p.status === 'running').length,
      };

      res.json({ success: true, data: overview });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/admin/usage — Per-client usage breakdown
  router.get('/usage', async (req, res, next) => {
    try {
      const tenants = await prisma.tenant.findMany({
        include: {
          usageLogs: {
            take: 100,
            orderBy: { timestamp: 'desc' },
          },
        },
      });

      const usageData = tenants.map((t) => {
        const totalRequests = t.usageLogs.reduce((acc, log) => acc + log.requestCount, 0);
        const totalTokensUsed = t.usageLogs.reduce((acc, log) => acc + log.tokenCount, 0);
        const totalCost = t.usageLogs.reduce((acc, log) => acc + log.estimatedCostUsd, 0);

        return {
          tenantId: t.id,
          tenantName: t.name,
          status: t.status,
          llmProvider: t.llmProvider,
          llmModel: t.llmModel,
          totalRequests,
          totalTokensUsed,
          estimatedCostUsd: Number(totalCost.toFixed(4)),
        };
      });

      res.json({ success: true, data: usageData });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/admin/system — Real VPS hardware health
  router.get('/system', async (req, res, next) => {
    try {
      const health = await tracker.getSystemHealth();
      res.json({ success: true, data: health });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/admin/snapshots — Real hardware snapshots for charts
  router.get('/snapshots', async (req, res, next) => {
    try {
      const snapshots = await prisma.hostSnapshot.findMany({
        take: 30,
        orderBy: { timestamp: 'desc' },
      });
      res.json({ success: true, data: snapshots.reverse() });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
