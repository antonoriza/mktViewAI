import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@mktviewai/shared';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

export interface SessionPayload {
  sub: string;
  role: UserRole;
  tenantId: string | null;
  email: string;
  name: string;
  iat: number;
  exp: number;
}

const secret = crypto.createHash('sha256').update(config.ENCRYPTION_KEY).digest();

export function signSession(input: Omit<SessionPayload, 'iat' | 'exp'>): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    ...input,
    iat: now,
    exp: now + config.TOKEN_TTL_DAYS * 24 * 60 * 60,
  };

  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return `${body}.${signature}`;
}

export function verifySession(token: string): SessionPayload | null {
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;

  const expected = crypto.createHmac('sha256', secret).update(body).digest('hex');
  const sigBuf = Buffer.from(signature, 'hex');
  const expBuf = Buffer.from(expected, 'hex');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    res.status(401).json({ success: false, error: 'Sesión no iniciada. Inicia sesión para continuar.' });
    return;
  }

  const session = verifySession(token);
  if (!session) {
    res.status(401).json({ success: false, error: 'Sesión inválida o expirada. Inicia sesión nuevamente.' });
    return;
  }

  req.auth = {
    userId: session.sub,
    role: session.role,
    tenantId: session.tenantId,
    email: session.email,
    name: session.name,
  };

  next();
}

export function requireRole(role: UserRole) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.auth?.role !== role) {
      logger.warn({ path: req.path, role: req.auth?.role }, 'Forbidden: role mismatch');
      res.status(403).json({ success: false, error: 'No tienes permisos para realizar esta acción.' });
      return;
    }
    next();
  };
}