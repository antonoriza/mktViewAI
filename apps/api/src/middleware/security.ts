import cors from 'cors';
import helmet from 'helmet';
import { config } from '../config.js';

const allowedOrigins = config.CORS_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export function setupSecurityMiddleware() {
  return [
    helmet({
      contentSecurityPolicy: false, // UI served via static files
    }),
    cors({
      origin(origin, callback) {
        // Allow same-origin requests (no Origin header) and allowlisted origins
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origen no permitido por CORS: ${origin}`));
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  ];
}
