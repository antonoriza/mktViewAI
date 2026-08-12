import { Router, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import type { AuthResponse } from '@mktviewai/shared';
import { authMiddleware, signSession } from '../middleware/auth.js';

const router = Router();
const prisma = new PrismaClient();

const loginSchema = z.object({
  email: z.string().email('Correo electrónico inválido'),
  password: z.string().min(1, 'La contraseña es requerida'),
});

function toAuthResponse(user: any): AuthResponse {
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tenantId: user.tenantId ?? null,
      createdAt: user.createdAt.toISOString(),
    },
    token: signSession({
      sub: user.id,
      role: user.role,
      tenantId: user.tenantId ?? null,
      email: user.email,
      name: user.name,
    }),
    ...(user.tenant
      ? {
          client: {
            id: user.tenant.id,
            name: user.tenant.name,
            status: user.tenant.status,
            llmProvider: user.tenant.llmProvider,
            llmModel: user.tenant.llmModel,
            llmApiKey: '••••••••',
            createdAt: user.tenant.createdAt.toISOString(),
            updatedAt: user.tenant.updatedAt.toISOString(),
          },
        }
      : {}),
  };
}

/**
 * POST /api/auth/login
 * Email + password authentication shared by both portals.
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { tenant: true },
    });

    if (!user) {
      return res.status(401).json({ success: false, error: 'Credenciales inválidas.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: 'Credenciales inválidas.' });
    }

    res.json({ success: true, data: toAuthResponse(user) });
  } catch (err: any) {
    if (err?.name === 'ZodError') {
      return res.status(400).json({ success: false, error: err.issues?.[0]?.message || 'Datos de inicio de sesión inválidos.' });
    }
    res.status(500).json({ success: false, error: 'Error al iniciar sesión. Intenta nuevamente.' });
  }
});

/**
 * GET /api/auth/me
 * Validates the session token and returns fresh user data from the database.
 */
router.get('/me', authMiddleware, async (req: Request, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      include: { tenant: true },
    });

    if (!user) {
      return res.status(401).json({ success: false, error: 'La cuenta ya no existe o fue desactivada.' });
    }

    res.json({ success: true, data: toAuthResponse(user) });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Error al validar la sesión.' });
  }
});

/**
 * POST /api/auth/logout
 * Sessions are stateless; the client clears its stored token.
 */
router.post('/logout', (req: Request, res: Response) => {
  res.json({ success: true, data: { message: 'Sesión cerrada correctamente' } });
});

export default router;