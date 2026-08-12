import cors from 'cors';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';

export function setupSecurityMiddleware() {
  return [
    helmet({
      contentSecurityPolicy: false, // UI served via static files
    }),
    cors({
      origin: '*', // For local dev & MVP proxy
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  ];
}

// Auth hook placeholder for future JWT / Session integration
export function authMiddleware(req: Request, res: Response, next: NextFunction) {
  // MVP: no-op, passes request through
  next();
}
