import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import { encrypt } from '../src/utils/crypto.js';
import { logger } from '../src/utils/logger.js';

const prisma = new PrismaClient();

async function main() {
  logger.info('Seeding database with environment-driven accounts...');

  // Skip destructive reseed when data already exists unless explicitly forced.
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0 && process.env.SEED_FORCE !== 'true') {
    logger.info('Database already has accounts. Use SEED_FORCE=true to reseed from scratch.');
    return;
  }

  await prisma.usageLog.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();
  await prisma.hostSnapshot.deleteMany();

  // ── Accounts come from environment (see .env.example) ─────────────────────
  const owner = await prisma.user.create({
    data: {
      email: config.SEED_OWNER_EMAIL,
      name: config.SEED_OWNER_NAME,
      passwordHash: await bcrypt.hash(config.SEED_OWNER_PASSWORD, 12),
      role: 'ADMIN',
    },
  });

  // The demo client is created WITHOUT a provider key on purpose: in a real
  // deployment the owner enters the provider API key from the Admin Console
  // ("Gestión de Clientes" → provision/edit). Until then the platform shows
  // the honest "API Key no configurada" state instead of faking data.
  const client = await prisma.tenant.create({
    data: {
      name: config.SEED_CLIENT_NAME,
      status: 'stopped',
      llmProvider: config.SEED_CLIENT_PROVIDER,
      llmModel: config.SEED_CLIENT_MODEL,
      llmApiKey: encrypt('', config.ENCRYPTION_KEY),
    },
  });

  await prisma.user.create({
    data: {
      email: config.SEED_CLIENT_EMAIL,
      name: config.SEED_CLIENT_NAME,
      passwordHash: await bcrypt.hash(config.SEED_CLIENT_PASSWORD, 12),
      role: 'CLIENT',
      tenantId: client.id,
    },
  });

  logger.info({
    owner: owner.email,
    client: config.SEED_CLIENT_EMAIL,
    note: 'Las claves de proveedor se configuran desde la consola de administración.',
  }, 'Seed completed');
}

main()
  .catch((e) => {
    logger.error({ error: e.message }, 'Seeding failed');
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });