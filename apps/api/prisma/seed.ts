import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { encrypt } from '../src/utils/crypto.js';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database for mktViewAI with real authentication...');

  await prisma.usageLog.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();
  await prisma.hostSnapshot.deleteMany();

  const dummyKey = 'sk-or-v1-demo-key-encrypted-mktviewai-owner-2026';
  const defaultMasterKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const encryptedKey = encrypt(dummyKey, defaultMasterKey);

  // 1. Seed Tenants
  const tenant1 = await prisma.tenant.create({
    data: {
      name: 'Cliente Demo - Alpha',
      status: 'active',
      llmProvider: 'openrouter',
      llmModel: 'openai/gpt-4o-mini',
      llmApiKey: encryptedKey,
    },
  });

  const tenant2 = await prisma.tenant.create({
    data: {
      name: 'Acme Corp Support Bot',
      status: 'stopped',
      llmProvider: 'openrouter',
      llmModel: 'anthropic/claude-3.5-sonnet',
      llmApiKey: encryptedKey,
    },
  });

  const tenant3 = await prisma.tenant.create({
    data: {
      name: 'Research Assistant',
      status: 'active',
      llmProvider: 'opencode',
      llmModel: 'opencode-v1',
      llmApiKey: encryptedKey,
    },
  });

  console.log(`✅ Seeded 3 Client Accounts.`);

  // 2. Seed Real Users with hashed passwords
  const adminPasswordHash = await bcrypt.hash('mktview-owner-2026', 10);
  const clientPasswordHash = await bcrypt.hash('client-pass-2026', 10);

  // Admin User
  await prisma.user.create({
    data: {
      email: 'admin@mktview.ai',
      name: 'Platform Administrator',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    },
  });

  // Client Users linked to Tenants
  await prisma.user.create({
    data: {
      email: 'alpha@demo.com',
      name: 'Cliente Demo Alpha',
      passwordHash: clientPasswordHash,
      role: 'CLIENT',
      tenantId: tenant1.id,
    },
  });

  await prisma.user.create({
    data: {
      email: 'acme@acmecorp.com',
      name: 'Acme Support Manager',
      passwordHash: clientPasswordHash,
      role: 'CLIENT',
      tenantId: tenant2.id,
    },
  });

  await prisma.user.create({
    data: {
      email: 'researcher@lab.org',
      name: 'Lead Research Scientist',
      passwordHash: clientPasswordHash,
      role: 'CLIENT',
      tenantId: tenant3.id,
    },
  });

  console.log(`✅ Seeded Admin & Client User accounts with hashed passwords.`);

  // 3. Seed Usage Logs
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const day = new Date(now);
    day.setDate(day.getDate() - i);

    await prisma.usageLog.create({
      data: {
        tenantId: tenant1.id,
        timestamp: day,
        requestCount: Math.floor(150 + Math.random() * 200),
        tokenCount: Math.floor(45000 + Math.random() * 30000),
        estimatedCostUsd: Number((0.09 + Math.random() * 0.15).toFixed(4)),
      },
    });

    await prisma.usageLog.create({
      data: {
        tenantId: tenant3.id,
        timestamp: day,
        requestCount: Math.floor(80 + Math.random() * 120),
        tokenCount: Math.floor(25000 + Math.random() * 20000),
        estimatedCostUsd: Number((0.05 + Math.random() * 0.08).toFixed(4)),
      },
    });
  }

  console.log(`✅ Seeded historical usage metrics.`);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
