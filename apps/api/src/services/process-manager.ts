import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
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
  memoryMb: number | null;
  memoryMeasuredAt: number;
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

    let decryptedKey = '';
    try {
      decryptedKey = decrypt(tenant.llmApiKey, config.ENCRYPTION_KEY);
    } catch (e) {
      decryptedKey = tenant.llmApiKey;
    }

    await ConfigGenerator.generateConfig(tenant as any, decryptedKey);
    const workspaceDir = ConfigGenerator.getWorkspaceDir(tenantId);

    const resolvedBinary = config.AGENT_BINARY_PATH || config.PICOCLAW_BINARY_PATH;
    const binaryPath = path.resolve(resolvedBinary);
    const binaryExists = fs.existsSync(binaryPath);

    const managed: ManagedProcess = {
      tenantId,
      process: null,
      pid: null,
      status: 'running',
      uptimeSeconds: 0,
      memoryMb: null,
      memoryMeasuredAt: 0,
      restartCount: 0,
      lastStarted: new Date().toISOString(),
      lastError: null,
      logRingBuffer: [],
      startedAtTimestamp: Date.now(),
    };

    if (!binaryExists) {
      const errorMessage = `No se encontró el binario del agente en ${binaryPath}. Verifica AGENT_BINARY_PATH en el servidor.`;
      logger.error({ tenantId, binaryPath }, 'Agent binary not found');
      managed.status = 'crashed';
      managed.pid = null;
      managed.lastError = errorMessage;
      managed.lastStarted = null;
      this.appendLog(tenantId, `[ERROR] ${errorMessage}`);
      this.processes.set(tenantId, managed);
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { status: 'error' },
      });
      return this.toProcessInfo(managed);
    }

    try {
      const child = spawn(binaryPath, ['gateway', '-E'], {
        cwd: workspaceDir,
        env: {
          ...process.env,
          PICOCLAW_LLM_API_KEY: decryptedKey,
          ...(tenant.llmProvider === 'anthropic'
            ? { ANTHROPIC_API_KEY: decryptedKey }
            : { OPENAI_API_KEY: decryptedKey }),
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

    this.processes.set(tenantId, managed);

    if (managed.status === 'running') {
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { status: 'active' },
      });
    } else {
      await this.prisma.tenant.update({
        where: { id: tenantId },
        data: { status: 'error' },
      });
    }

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
      // Measure per-process RSS but throttle to avoid hammering ps/proc on
      // every status poll (cached for 2 seconds).
      const now = Date.now();
      if (managed.pid && now - managed.memoryMeasuredAt > 2000) {
        managed.memoryMb = this.measureProcessMemoryMb(managed.pid);
        managed.memoryMeasuredAt = now;
      }
    } else {
      managed.memoryMb = null;
    }
  }

  /**
   * Measures the resident set size (RSS) of the given PID plus all of its
   * descendant processes, returning the total in megabytes.
   * Cross-platform: /proc on Linux, `ps` on macOS/BSD. Returns null when the
   * platform does not expose the data or the process is gone.
   */
  private measureProcessMemoryMb(pid: number): number | null {
    try {
      const pids = this.collectProcessTree(pid);
      let totalKb = 0;
      let measured = false;

      for (const p of pids) {
        const rssKb = this.getProcessRssKb(p);
        if (rssKb != null) {
          totalKb += rssKb;
          measured = true;
        }
      }

      return measured ? Math.round(totalKb / 1024) : null;
    } catch {
      return null;
    }
  }

  private collectProcessTree(pid: number): number[] {
    const result = [pid];
    const queue = [pid];

    while (queue.length > 0) {
      const current = queue.shift()!;
      const children = this.getChildPids(current);
      for (const child of children) {
        if (!result.includes(child)) {
          result.push(child);
          queue.push(child);
        }
      }
    }

    return result;
  }

  private getChildPids(pid: number): number[] {
    try {
      if (os.platform() === 'linux') {
        const childrenPath = path.join('/proc', String(pid), 'children');
        if (!fs.existsSync(childrenPath)) return [];
        const raw = fs.readFileSync(childrenPath, 'utf8').trim();
        if (!raw) return [];
        return raw.split(/\s+/).map((v) => parseInt(v, 10)).filter((v) => !Number.isNaN(v));
      }

      const out = execFileSync('pgrep', ['-P', String(pid)], { encoding: 'utf8' }).trim();
      if (!out) return [];
      return out.split(/\s+/).map((v) => parseInt(v, 10)).filter((v) => !Number.isNaN(v));
    } catch {
      return [];
    }
  }

  private getProcessRssKb(pid: number): number | null {
    try {
      if (os.platform() === 'linux') {
        const statusPath = path.join('/proc', String(pid), 'status');
        const status = fs.readFileSync(statusPath, 'utf8');
        const match = status.match(/VmRSS:\s+(\d+)\s+kB/);
        return match ? parseInt(match[1], 10) : null;
      }

      const out = execFileSync('ps', ['-o', 'rss=', '-p', String(pid)], { encoding: 'utf8' }).trim();
      if (!out) return null;
      const kb = parseInt(out, 10);
      return Number.isNaN(kb) ? null : kb;
    } catch {
      return null;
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
