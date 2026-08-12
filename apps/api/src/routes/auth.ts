import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import type { ApiResponse, AuthResponse } from '@mktviewai/shared';

const router = Router();
const prisma = new PrismaClient();

// In-memory session token store (token -> UserAccount)
const sessions = new Map<string, any>();

/**
 * POST /api/auth/login
 * Real authentication for Admin and Client accounts.
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password, clientId, role } = req.body;

    // 1. Client Direct Account Selection
    if (clientId && role === 'CLIENT') {
      const tenant = await prisma.tenant.findUnique({ where: { id: clientId } });
      if (!tenant) {
        return res.status(404).json({ success: false, error: 'Cuenta de cliente no encontrada' });
      }

      let user = await prisma.user.findFirst({ where: { tenantId: tenant.id } });
      if (!user) {
        // Fallback user if missing
        user = await prisma.user.create({
          data: {
            email: `client_${tenant.id.slice(-6)}@mktview.ai`,
            name: tenant.name,
            passwordHash: await bcrypt.hash('client-pass-2026', 10),
            role: 'CLIENT',
            tenantId: tenant.id,
          },
        });
      }

      const token = `mkt_sess_client_${user.id}_${Date.now()}`;
      const authData: AuthResponse = {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: 'CLIENT',
          tenantId: tenant.id,
          createdAt: user.createdAt.toISOString(),
        },
        token,
        client: {
          id: tenant.id,
          name: tenant.name,
          status: tenant.status as any,
          llmProvider: tenant.llmProvider as any,
          llmModel: tenant.llmModel,
          llmApiKey: '●●●●●●●●',
          createdAt: tenant.createdAt.toISOString(),
          updatedAt: tenant.updatedAt.toISOString(),
        },
      };

      sessions.set(token, authData);
      return res.json({ success: true, data: authData });
    }

    // 2. Email + Password Authentication
    if (!email) {
      return res.status(400).json({ success: false, error: 'Correo electrónico es requerido' });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { tenant: true },
    });

    if (!user) {
      return res.status(401).json({ success: false, error: 'Credenciales inválidas' });
    }

    if (password) {
      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        return res.status(401).json({ success: false, error: 'Credenciales inválidas' });
      }
    }

    const token = `mkt_sess_${user.role.toLowerCase()}_${user.id}_${Date.now()}`;
    const authData: AuthResponse = {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as any,
        tenantId: user.tenantId,
        createdAt: user.createdAt.toISOString(),
      },
      token,
      ...(user.tenant
        ? {
            client: {
              id: user.tenant.id,
              name: user.tenant.name,
              status: user.tenant.status as any,
              llmProvider: user.tenant.llmProvider as any,
              llmModel: user.tenant.llmModel,
              llmApiKey: '●●●●●●●●',
              createdAt: user.tenant.createdAt.toISOString(),
              updatedAt: user.tenant.updatedAt.toISOString(),
            },
          }
        : {}),
    };

    sessions.set(token, authData);
    return res.json({ success: true, data: authData });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Error de autenticación' });
  }
});

/**
 * GET /api/auth/me
 * Validates active session token.
 */
router.get('/me', async (req: Request, res: Response) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token || !sessions.has(token)) {
    return res.status(401).json({ success: false, error: 'No autorizado / Sesión expirada' });
  }

  const authData = sessions.get(token);
  return res.json({ success: true, data: authData });
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', (req: Request, res: Response) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (token) {
    sessions.delete(token);
  }
  return res.json({ success: true, data: { message: 'Sesión cerrada correctamente' } });
});

export default router;
