import { Router } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import { config } from '../config.js';
import { ConfigGenerator } from '../services/config-generator.js';
import { ProcessManager } from '../services/process-manager.js';
import { encrypt } from '../utils/crypto.js';

const createTenantSchema = z.object({
  name: z.string().min(2).max(50),
  llmProvider: z.enum(['openrouter', 'opencode', 'openai', 'anthropic']),
  llmModel: z.string().min(1),
  llmApiKey: z.string().min(1),
});

const updateTenantSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  llmProvider: z.enum(['openrouter', 'opencode', 'openai', 'anthropic']).optional(),
  llmModel: z.string().min(1).optional(),
  llmApiKey: z.string().min(1).optional(),
  maxMemoryMb: z.number().min(32).max(512).optional(),
});

const chatSchema = z.object({
  message: z.string().min(1),
});

export function createTenantsRouter(prisma: PrismaClient): Router {
  const router = Router();
  const pm = ProcessManager.getInstance(prisma);

  // POST /api/tenants — Create new tenant & spawn PicoClaw
  router.post('/', async (req, res, next) => {
    try {
      const body = createTenantSchema.parse(req.body);
      const slug = body.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
      const { name, llmProvider, llmModel, llmApiKey } = createTenantSchema.parse(req.body);

      const encryptedKey = encrypt(llmApiKey, config.ENCRYPTION_KEY);

      const tenant = await prisma.tenant.create({
        data: {
          name,
          llmProvider,
          llmModel,
          llmApiKey: encryptedKey,
          status: 'starting',
        },
      });

      // Spawn PicoClaw process
      const processInfo = await pm.spawn(tenant.id);

      // Never return encryptedKey or API key
      const safeTenant = { ...tenant, llmApiKey: '••••••••' };

      res.status(201).json({
        success: true,
        data: {
          ...safeTenant,
          process: processInfo,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/tenants — List all tenants
  router.get('/', async (req, res, next) => {
    try {
      const tenants = await prisma.tenant.findMany({
        orderBy: { createdAt: 'desc' },
      });

      const data = tenants.map((t) => {
        const proc = pm.getStatus(t.id);
        return {
          ...t,
          llmApiKey: '••••••••',
          process: proc || {
            tenantId: t.id,
            pid: null,
            status: t.status === 'active' ? 'running' : 'stopped',
            uptimeSeconds: 0,
            memoryMb: 0,
            restartCount: 0,
            lastStarted: null,
            lastError: null,
          },
        };
      });

      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/tenants/:id — Get tenant detail
  router.get('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      const tenant = await prisma.tenant.findUnique({ where: { id } });

      if (!tenant) {
        res.status(404).json({ success: false, error: 'Tenant not found' });
        return;
      }

      const proc = pm.getStatus(tenant.id);
      const safeTenant = { ...tenant, llmApiKey: '••••••••' };

      res.json({
        success: true,
        data: {
          ...safeTenant,
          process: proc,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // PUT /api/tenants/:id — Update tenant config
  router.put('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      const body = updateTenantSchema.parse(req.body);

      const existing = await prisma.tenant.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ success: false, error: 'Tenant not found' });
        return;
      }

      const updateData: any = {};
      if (body.name) updateData.name = body.name;
      if (body.llmProvider) updateData.llmProvider = body.llmProvider;
      if (body.llmModel) updateData.llmModel = body.llmModel;
      if (body.maxMemoryMb) updateData.maxMemoryMb = body.maxMemoryMb;
      if (body.llmApiKey) {
        updateData.llmApiKey = encrypt(body.llmApiKey, config.ENCRYPTION_KEY);
      }

      const updated = await prisma.tenant.update({
        where: { id },
        data: updateData,
      });

      // Restart process to apply new config
      let proc = null;
      if (updated.status === 'active') {
        proc = await pm.restart(updated.id);
      } else {
        proc = pm.getStatus(updated.id);
      }

      res.json({
        success: true,
        data: {
          ...updated,
          llmApiKey: '••••••••',
          process: proc,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  // DELETE /api/tenants/:id — Delete tenant & files
  router.delete('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      await pm.kill(id);
      await ConfigGenerator.cleanupTenantDirs(id);
      await prisma.tenant.delete({ where: { id } });

      res.json({ success: true, message: 'Tenant deleted successfully' });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/tenants/:id/start
  router.post('/:id/start', async (req, res, next) => {
    try {
      const { id } = req.params;
      const proc = await pm.spawn(id);
      res.json({ success: true, data: proc });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/tenants/:id/stop
  router.post('/:id/stop', async (req, res, next) => {
    try {
      const { id } = req.params;
      await pm.kill(id);
      res.json({ success: true, message: 'Tenant process stopped' });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/tenants/:id/restart
  router.post('/:id/restart', async (req, res, next) => {
    try {
      const { id } = req.params;
      const proc = await pm.restart(id);
      res.json({ success: true, data: proc });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/tenants/:id/logs
  router.get('/:id/logs', async (req, res, next) => {
    try {
      const { id } = req.params;
      const lines = parseInt((req.query.lines as string) || '100', 10);
      const logs = pm.getLogs(id, lines);
      res.json({ success: true, data: logs });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/tenants/:id/chat — Interact with tenant's PicoClaw instance
  router.post('/:id/chat', async (req, res, next) => {
    try {
      const { id } = req.params;
      const { message } = chatSchema.parse(req.body);

      const tenant = await prisma.tenant.findUnique({ where: { id } });
      if (!tenant) {
        res.status(404).json({ success: false, error: 'Tenant not found' });
        return;
      }

      // Check if active, spawn if stopped
      let proc = pm.getStatus(id);
      if (!proc || proc.status !== 'running') {
        proc = await pm.spawn(id);
      }

      // Simulated agent response (in production, proxies to Unix socket or gateway API)
      const simulatedReply = `¡Hola! Soy tu asistente de Inteligencia Artificial mktView Engine (conectado con ${tenant.llmProvider}/${tenant.llmModel}). Procesé tu solicitud correctamente: "${message}".`;

      // Log usage token
      await prisma.usageLog.create({
        data: {
          tenantId: tenant.id,
          requestCount: 1,
          tokenCount: 85,
          estimatedCostUsd: 0.0002,
        },
      });

      res.json({
        success: true,
        data: {
          reply: simulatedReply,
          tokensUsed: Math.floor(message.length * 1.5 + simulatedReply.length * 1.2),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
