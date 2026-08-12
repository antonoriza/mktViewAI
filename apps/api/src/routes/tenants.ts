import { Router } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import type { LLMProvider } from '@mktviewai/shared';
import { config } from '../config.js';
import { requireRole } from '../middleware/auth.js';
import { ConfigGenerator } from '../services/config-generator.js';
import { chatWithLLM, LLMConnectivityChecker } from '../services/llm-client.js';
import { ProcessManager } from '../services/process-manager.js';
import { decrypt, encrypt } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';

const LLM_PROVIDERS = ['openrouter', 'openai', 'anthropic'] as const;

const createTenantSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(50),
  llmProvider: z.enum(LLM_PROVIDERS),
  llmModel: z.string().min(1),
  llmApiKey: z.string().min(1, 'La API Key es requerida'),
});

const updateTenantSchema = z.object({
  name: z.string().min(2).max(50).optional(),
  llmProvider: z.enum(LLM_PROVIDERS).optional(),
  llmModel: z.string().min(1).optional(),
  llmApiKey: z.string().min(1).optional(),
  maxMemoryMb: z.number().min(32).max(512).optional(),
});

const chatSchema = z.object({
  message: z.string().min(1, 'El mensaje no puede estar vacío').max(4000),
});

const adminOnly = requireRole('ADMIN');

function safeTenant(t: any, process: any, connectivity?: any) {
  return {
    ...t,
    llmApiKey: '••••••••',
    process: process ?? null,
    ...(connectivity ? { connectivity } : {}),
  };
}

export function createTenantsRouter(prisma: PrismaClient): Router {
  const router = Router();
  const pm = ProcessManager.getInstance(prisma);
  const connectivity = new LLMConnectivityChecker();

  // POST /api/tenants — Create new tenant (admin only)
  router.post('/', adminOnly, async (req, res, next) => {
    try {
      const body = createTenantSchema.parse(req.body);

      const encryptedKey = encrypt(body.llmApiKey, config.ENCRYPTION_KEY);

      const tenant = await prisma.tenant.create({
        data: {
          name: body.name,
          llmProvider: body.llmProvider,
          llmModel: body.llmModel,
          llmApiKey: encryptedKey,
          status: 'stopped',
        },
      });

      const processInfo = await pm.spawn(tenant.id);

      res.status(201).json({
        success: true,
        data: safeTenant(tenant, processInfo),
      });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/tenants — List tenants. ADMIN: all. CLIENT: own account only.
  router.get('/', async (req, res, next) => {
    try {
      const isAdmin = req.auth?.role === 'ADMIN';
      const tenants = await prisma.tenant.findMany({
        where: isAdmin ? undefined : { id: req.auth!.tenantId ?? undefined },
        orderBy: { createdAt: 'desc' },
      });

      const data: any[] = [];
      for (const t of tenants) {
        const proc = pm.getStatus(t.id);

        // Clients get a real LLM connectivity check instead of process internals;
        // admins manage the process supervisor directly.
        if (isAdmin) {
          data.push(safeTenant(t, proc));
        } else {
          const conn = await connectivity.check(t as any);
          data.push(safeTenant(t, proc, conn));
        }
      }

      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/tenants/:id — Tenant detail (admin only)
  router.get('/:id', adminOnly, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const tenant = await prisma.tenant.findUnique({ where: { id } });

      if (!tenant) {
        res.status(404).json({ success: false, error: 'Cliente no encontrado' });
        return;
      }

      const proc = pm.getStatus(tenant.id);
      res.json({ success: true, data: safeTenant(tenant, proc) });
    } catch (err) {
      next(err);
    }
  });

  // PUT /api/tenants/:id — Update tenant config (admin only)
  router.put('/:id', adminOnly, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const body = updateTenantSchema.parse(req.body);

      const existing = await prisma.tenant.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ success: false, error: 'Cliente no encontrado' });
        return;
      }

      const updateData: any = {};
      if (body.name !== undefined) updateData.name = body.name;
      if (body.llmProvider !== undefined) updateData.llmProvider = body.llmProvider;
      if (body.llmModel !== undefined) updateData.llmModel = body.llmModel;
      if (body.maxMemoryMb !== undefined) updateData.maxMemoryMb = body.maxMemoryMb;
      if (body.llmApiKey !== undefined) {
        updateData.llmApiKey = encrypt(body.llmApiKey, config.ENCRYPTION_KEY);
      }

      const updated = await prisma.tenant.update({ where: { id }, data: updateData });

      // Restart process to apply the new config
      const proc = updated.status === 'active'
        ? await pm.restart(updated.id)
        : pm.getStatus(updated.id);

      res.json({ success: true, data: safeTenant(updated, proc) });
    } catch (err) {
      next(err);
    }
  });

  // DELETE /api/tenants/:id — Delete tenant (admin only)
  router.delete('/:id', adminOnly, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      await pm.kill(id);
      await ConfigGenerator.cleanupTenantDirs(id);
      await prisma.tenant.delete({ where: { id } });

      res.json({ success: true, message: 'Cliente eliminado correctamente' });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/tenants/:id/start (admin only)
  router.post('/:id/start', adminOnly, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const proc = await pm.spawn(id);
      res.json({ success: true, data: proc });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/tenants/:id/stop (admin only)
  router.post('/:id/stop', adminOnly, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      await pm.kill(id);
      res.json({ success: true, message: 'Proceso del cliente detenido' });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/tenants/:id/restart (admin only)
  router.post('/:id/restart', adminOnly, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const proc = await pm.restart(id);
      res.json({ success: true, data: proc });
    } catch (err) {
      next(err);
    }
  });

  // GET /api/tenants/:id/logs (admin only)
  router.get('/:id/logs', adminOnly, async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const lines = Math.min(parseInt((req.query.lines as string) || '100', 10), 500);
      const logs = pm.getLogs(id, lines);
      res.json({ success: true, data: logs });
    } catch (err) {
      next(err);
    }
  });

  // POST /api/tenants/:id/chat — Real LLM interaction.
  // Allowed for the tenant's own client user and for admins (test mode).
  router.post('/:id/chat', async (req, res, next) => {
    try {
      const id = String(req.params.id);

      const isAdmin = req.auth?.role === 'ADMIN';
      if (!isAdmin && req.auth?.tenantId !== id) {
        res.status(403).json({ success: false, error: 'No tienes permisos sobre este cliente.' });
        return;
      }

      const { message } = chatSchema.parse(req.body);
      const tenant = await prisma.tenant.findUnique({ where: { id } });
      if (!tenant) {
        res.status(404).json({ success: false, error: 'Cliente no encontrado' });
        return;
      }

      let apiKey = '';
      try {
        apiKey = decrypt(tenant.llmApiKey, config.ENCRYPTION_KEY);
      } catch (e) {
        logger.error({ tenantId: id }, 'Failed to decrypt tenant API key');
        res.status(500).json({ success: false, error: 'La API Key almacenada está corrupta. El administrador debe reingresarla.' });
        return;
      }

      const result = await chatWithLLM({
        provider: tenant.llmProvider as LLMProvider,
        model: tenant.llmModel,
        apiKey,
        message,
      });

      await prisma.usageLog.create({
        data: {
          tenantId: tenant.id,
          requestCount: 1,
          tokenCount: result.usage.totalTokens,
          estimatedCostUsd: result.usage.costUsd,
        },
      });

      res.json({
        success: true,
        data: {
          reply: result.reply,
          tokensUsed: result.usage.totalTokens,
          promptTokens: result.usage.promptTokens,
          completionTokens: result.usage.completionTokens,
          provider: tenant.llmProvider,
          model: tenant.llmModel,
        },
      });
    } catch (err: any) {
      if (err?.name === 'ZodError') {
        res.status(400).json({ success: false, error: err.issues?.[0]?.message || 'Mensaje inválido.' });
        return;
      }
      if (err?.message?.includes('No se pudo conectar')) {
        res.status(502).json({ success: false, error: err.message });
        return;
      }
      res.status(502).json({ success: false, error: err?.message || 'Error al comunicarse con el proveedor de IA.' });
    }
  });

  return router;
}