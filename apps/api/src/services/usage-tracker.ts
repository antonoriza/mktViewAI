import os from 'node:os';
import { PROCESS_LIMITS } from '@mktviewai/shared';
import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger.js';
import { ProcessManager } from './process-manager.js';

export class UsageTracker {
  private prisma: PrismaClient;
  private timer: NodeJS.Timeout | null = null;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  public start() {
    if (this.timer) return;
    this.timer = setInterval(
      () => this.recordSnapshot(),
      PROCESS_LIMITS.usageSnapshotIntervalMs
    );
    logger.info('Started UsageTracker periodic snapshots');
  }

  public stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public async recordSnapshot() {
    try {
      const pm = ProcessManager.getInstance(this.prisma);
      const activeProcesses = pm.getAllStatuses();

      const cpus = os.cpus();
      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;

      let cpuAvg = 0;
      for (const cpu of cpus) {
        const total = Object.values(cpu.times).reduce((acc, t) => acc + t, 0);
        const idle = cpu.times.idle;
        cpuAvg += ((total - idle) / total) * 100;
      }
      cpuAvg = Math.round((cpuAvg / cpus.length) * 100) / 100;

      await this.prisma.hostSnapshot.create({
        data: {
          cpuPercent: cpuAvg,
          memoryMb: Math.round(usedMem / (1024 * 1024)),
          activeProcesses: activeProcesses.filter((p) => p.status === 'running').length,
        },
      });
    } catch (err) {
      logger.error({ error: err }, 'Error recording system usage snapshot');
    }
  }

  public async getSystemHealth() {
    const pm = ProcessManager.getInstance(this.prisma);
    const active = pm.getAllStatuses().filter((p) => p.status === 'running').length;

    const cpus = os.cpus();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;

    let cpuAvg = 0;
    for (const cpu of cpus) {
      const total = Object.values(cpu.times).reduce((acc, t) => acc + t, 0);
      const idle = cpu.times.idle;
      cpuAvg += ((total - idle) / total) * 100;
    }
    cpuAvg = Math.round((cpuAvg / cpus.length) * 100) / 100;

    return {
      hostname: os.hostname(),
      platform: `${os.platform()} ${os.arch()}`,
      uptimeSeconds: Math.floor(os.uptime()),
      cpuCount: cpus.length,
      cpuUsagePercent: cpuAvg,
      memoryUsedMb: Math.round(usedMem / (1024 * 1024)),
      memoryTotalMb: Math.round(totalMem / (1024 * 1024)),
      freeMemoryMb: Math.round(freeMem / (1024 * 1024)),
      activeProcesses: active,
      agentEngineVersion: 'mktview-v1.0.0',
    };
  }
}
