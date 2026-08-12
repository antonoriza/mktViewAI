import type { UserRole } from '@mktviewai/shared';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        role: UserRole;
        tenantId: string | null;
        email: string;
        name: string;
      };
    }
  }
}

export {};