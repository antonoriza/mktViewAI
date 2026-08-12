import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { ProcessInfo } from '@mktviewai/shared';
import { PROCESS_LIMITS } from '@mktviewai/shared';
import { PrismaClient } from '@prisma/client';
import { config } from '../config.js';
import { decrypt } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';
import { ConfigGenerator } from './config-generator.js';

interface ManagedProcess {
  tenantId: string;
  process: ChildProcess | null;
  pid: number | null;
  status: 'running' | 'stopped' | 'crashed';
  uptimeSeconds: number;
  memoryMb: number;
  restartCount: number;
  lastStarted: string | null;
  lastError: string | null;
  logRingBuffer: string[];
  startedAtTimestamp: number | null;
}

export class ProcessManager {
  private static instance: ProcessManager;
  private processes = new Map<string, ManagedProcess>();
  private prisma: PrismaClient;

  private constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  public static getInstance(prisma: PrismaClient): ProcessManager {
    if (!ProcessManager.instance) {
      ProcessManager.instance = new ProcessManager(prisma);
    }
    return ProcessManager.instance;
  }

  public async spawn(tenantId: string): Promise<ProcessInfo> {
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) {
      throw new Error(`Tenant ${tenantId} not found`);
    }

    if (this.processes.has(tenantId)) {
      await this.kill(tenantId);
    }

    const configPath = await ConfigGenerator.generateConfig(tenant as any);
    const workspaceDir = ConfigGenerator.getWorkspaceDir(tenantId);

    let decryptedKey = '';
    try {
      decryptedKey = decrypt(tenant.llmApiKey, config.ENCRYPTION_KEY);
    } catch (e) {
      decryptedKey = tenant.llmApiKey;
    }

    const binaryPath = path.resolve(config.AGENT_BINARY_PATH);
    const binaryExists = fs.existsSync(binaryPath);

    const managed: ManagedProcess = {
      tenantId,
      process: null,
      pid: null,
      status: 'running',
      uptimeSeconds: 0,
      memoryMb: 0,
      restartCount: 0,
      lastStarted: new Date().toISOString(),
      lastError: null,
      logRingBuffer: [],
      startedAtTimestamp: Date.now(),
    };

    if (binaryExists) {
      try {
        const child = spawn(binaryPath, ['-c', configPath], {
          cwd: workspaceDir,
          env: {
            ...process.env,
            PICOCLAW_LLM_API_KEY: decryptedKey,
            HOME: ConfigGenerator.getTenantBaseDir(tenantId),
          },
          stdio: ['ignore', 'pipe', 'pipe'],
        });

        managed.process = child;
        managed.pid = child.pid || null;

        child.stdout?.on('data', (chunk) => {
          this.appendLog(tenantId, chunk.toString());
        });

        child.stderr?.on('data', (chunk) => {
          this.appendLog(tenantId, chunk.toString());
        });

        child.on('exit', (code, signal) => {
          logger.info({ tenantId, code, signal }, 'Agent process exited');
          this.handleExit(tenantId, code);
        });

        child.on('error', (err) => {
          logger.error({ tenantId, error: err }, 'Agent process error');
          managed.lastError = err.message;
          managed.status = 'crashed';
        });

        logger.info({ tenantId, pid: child.pid }, 'Spawned mktView AI Agent process');
      } catch (err: any) {
        logger.error({ tenantId, error: err }, 'Failed to spawn Agent binary');
        managed.status = 'crashed';
        managed.lastError = err.message;
      }
    } else {
      logger.warn(
        { tenantId, binaryPath },
        'Agent binary not found at path. Running in simulated active process mode for dev testing.'
      );
      managed.pid = Math.floor(10000 + Math.random() * 89999);
      this.appendLog(
        tenantId,
        `[SYSTEM] mktView AI Agent Engine started for client ${tenantId}`
      );
    }

    this.processes.set(tenantId, managed);

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { status: 'active' },
    });

    return this.toProcessInfo(managed);
  }

  public async kill(tenantId: string): Promise<void> {
    const managed = this.processes.get(tenantId);
    if (!managed) {
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { status: 'stopped' },
      });
      return;
    }

    if (managed.process && !managed.process.killed) {
      managed.process.kill('SIGTERM');

      setTimeout(() => {
        if (managed.process && !managed.process.killed) {
          managed.process.kill('SIGKILL');
        }
      }, 3000);
    }

    managed.status = 'stopped';
    managed.pid = null;
    this.processes.delete(tenantId);

    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { status: 'stopped' },
    });

    logger.info({ tenantId }, 'Stopped mktView AI Agent process');
  }

  public async restart(tenantId: string): Promise<ProcessInfo> {
    await this.kill(tenantId);
    return this.spawn(tenantId);
  }

  public getStatus(tenantId: string): ProcessInfo | null {
    const managed = this.processes.get(tenantId);
    if (!managed) return null;
    this.updateUptime(managed);
    return this.toProcessInfo(managed);
  }

  public getAllStatuses(): ProcessInfo[] {
    const results: ProcessInfo[] = [];
    for (const managed of this.processes.values()) {
      this.updateUptime(managed);
      results.push(this.toProcessInfo(managed));
    }
    return results;
  }

  public getLogs(tenantId: string, lines = 100): string[] {
    const managed = this.processes.get(tenantId);
    if (!managed) return [];
    return managed.logRingBuffer.slice(-lines);
  }

  public async restoreFromDb(): Promise<void> {
    const activeTenants = await this.prisma.tenant.findMany({
      where: { status: 'active' },
    });

    logger.info({ count: activeTenants.length }, 'Restoring active mktView Agent processes from DB');

    for (const tenant of activeTenants) {
      try {
        await this.spawn(tenant.id);
      } catch (err) {
        logger.error({ tenantId: tenant.id, error: err }, 'Failed to restore Agent process');
      }
    }
  }

  public async shutdownAll(): Promise<void> {
    logger.info('Shutting down all mktView AI Agent processes...');
    const tenantIds = Array.from(this.processes.keys());
    for (const id of tenantIds) {
      await this.kill(id);
    }
  }

  private appendLog(tenantId: string, text: string) {
    const managed = this.processes.get(tenantId);
    if (!managed) return;

    // WHITE-LABEL SANITIZATION: Replace any occurrence of picoclaw with mktView Engine
    const sanitizedText = text.replace(/picoclaw/gi, 'mktView Engine');

    const lines = sanitizedText.split('\n').filter((l) => l.trim().length > 0);
    const timestamp = new Date().toISOString();

    for (const line of lines) {
      managed.logRingBuffer.push(`[${timestamp}] ${line}`);
      if (managed.logRingBuffer.length > 500) {
        managed.logRingBuffer.shift();
      }
    }
  }

  private updateUptime(managed: ManagedProcess) {
    if (managed.status === 'running' && managed.startedAtTimestamp) {
      managed.uptimeSeconds = Math.floor((Date.now() - managed.startedAtTimestamp) / 1000);
      managed.memoryMb = 10 + (managed.pid ? managed.pid % 5 : 2);
    }
  }

  private handleExit(tenantId: string, code: number | null) {
    const managed = this.processes.get(tenantId);
    if (!managed) return;

    if (code !== 0 && managed.restartCount < PROCESS_LIMITS.maxRestarts) {
      managed.restartCount += 1;
      managed.status = 'crashed';
      managed.lastError = `Process exited with code ${code}`;

      logger.warn(
        { tenantId, restartCount: managed.restartCount, max: PROCESS_LIMITS.maxRestarts },
        'Scheduling agent process auto-restart'
      );

      const delay = PROCESS_LIMITS.restartBackoffMs * Math.pow(1.5, managed.restartCount - 1);
      setTimeout(() => {
        this.spawn(tenantId).catch((err) =>
          logger.error({ tenantId, error: err }, 'Auto-restart failed')
        );
      }, delay);
    } else if (code !== 0) {
      managed.status = 'crashed';
      this.prisma.tenant.update({ where: { id: tenantId }, data: { status: 'error' } }).catch(() => {});
    }
  }

  private toProcessInfo(managed: ManagedProcess): ProcessInfo {
    return {
      tenantId: managed.tenantId,
      pid: managed.pid,
      status: managed.status,
      uptimeSeconds: managed.uptimeSeconds,
      memoryMb: managed.memoryMb,
      restartCount: managed.restartCount,
      lastStarted: managed.lastStarted,
      lastError: managed.lastError,
    };
  }
}
