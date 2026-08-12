import rateLimit from 'express-rate-limit';
import { API_LIMITS } from '@mktviewai/shared';

export const rateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: API_LIMITS.rateLimitPerMinute,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests from this IP, please try again after a minute.',
  },
});
