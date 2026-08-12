import fs from 'node:fs/promises';
import path from 'node:path';
import type { Tenant } from '@mktviewai/shared';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

export interface AgentEngineConfig {
  llm: {
    provider: string;
    model: string;
    api_base?: string;
  };
  security: {
    sandbox: boolean;
    workspace: string;
    blocked_commands: string[];
  };
  logging: {
    level: string;
    file: string;
  };
}

export class ConfigGenerator {
  static getTenantBaseDir(tenantId: string): string {
    return path.resolve(config.TENANT_DATA_DIR, tenantId);
  }

  static getWorkspaceDir(tenantId: string): string {
    return path.join(this.getTenantBaseDir(tenantId), 'workspace');
  }

  static getLogsDir(tenantId: string): string {
    return path.join(this.getTenantBaseDir(tenantId), 'logs');
  }

  static getConfigFilePath(tenantId: string): string {
    return path.join(this.getTenantBaseDir(tenantId), 'config.json');
  }

  static async ensureTenantDirs(tenantId: string): Promise<void> {
    const baseDir = this.getTenantBaseDir(tenantId);
    const workspaceDir = this.getWorkspaceDir(tenantId);
    const logsDir = this.getLogsDir(tenantId);

    await fs.mkdir(baseDir, { recursive: true });
    await fs.mkdir(workspaceDir, { recursive: true });
    await fs.mkdir(logsDir, { recursive: true });
  }

  static async generateConfig(tenant: Tenant): Promise<string> {
    await this.ensureTenantDirs(tenant.id);

    const workspaceDir = this.getWorkspaceDir(tenant.id);
    const logFilePath = path.join(this.getLogsDir(tenant.id), 'agent.log');

    let apiBase: string | undefined = undefined;
    let providerName: string = tenant.llmProvider;

    if (tenant.llmProvider === 'openrouter') {
      providerName = 'openai';
      apiBase = 'https://openrouter.ai/api/v1';
    } else if (tenant.llmProvider === 'opencode') {
      providerName = 'openai';
      apiBase = 'https://api.opencode.ai/v1';
    }

    const agentConfig: AgentEngineConfig = {
      llm: {
        provider: providerName,
        model: tenant.llmModel,
        ...(apiBase ? { api_base: apiBase } : {}),
      },
      security: {
        sandbox: true,
        workspace: workspaceDir,
        blocked_commands: ['rm -rf', 'dd', 'mkfs', 'shutdown', 'reboot', 'chmod -R 777'],
      },
      logging: {
        level: 'info',
        file: logFilePath,
      },
    };

    const configPath = this.getConfigFilePath(tenant.id);
    await fs.writeFile(configPath, JSON.stringify(agentConfig, null, 2), 'utf-8');
    logger.info({ tenantId: tenant.id, provider: tenant.llmProvider, configPath }, 'Generated mktView Agent config file');

    return configPath;
  }

  static async cleanupTenantDirs(tenantId: string): Promise<void> {
    const baseDir = this.getTenantBaseDir(tenantId);
    try {
      await fs.rm(baseDir, { recursive: true, force: true });
      logger.info({ tenantId }, 'Cleaned up client workspace directory');
    } catch (err) {
      logger.error({ tenantId, error: err }, 'Failed to cleanup client data directory');
    }
  }
}
