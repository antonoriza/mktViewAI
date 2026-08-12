import fs from 'node:fs/promises';
import path from 'node:path';
import type { Tenant } from '@mktviewai/shared';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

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

  /**
   * picoclaw (white-labeled as "mktView Engine") reads its configuration from
   * `$HOME/.picoclaw/config.json`. The white-labeled build may also resolve the
   * home directory as `$HOME/.mktView Engine`, so we write to both locations to
   * be safe.
   */
  static getConfigDirs(tenantId: string): string[] {
    const base = this.getTenantBaseDir(tenantId);
    return [path.join(base, '.picoclaw'), path.join(base, '.mktView Engine')];
  }

  static getConfigFilePath(tenantId: string): string {
    return path.join(this.getConfigDirs(tenantId)[0], 'config.json');
  }

  static async ensureTenantDirs(tenantId: string): Promise<void> {
    const baseDir = this.getTenantBaseDir(tenantId);
    const workspaceDir = this.getWorkspaceDir(tenantId);
    const logsDir = this.getLogsDir(tenantId);

    await fs.mkdir(baseDir, { recursive: true });
    await fs.mkdir(workspaceDir, { recursive: true });
    await fs.mkdir(logsDir, { recursive: true });
    for (const dir of this.getConfigDirs(tenantId)) {
      await fs.mkdir(dir, { recursive: true });
    }
  }

  static async generateConfig(tenant: Tenant, apiKey?: string): Promise<string> {
    await this.ensureTenantDirs(tenant.id);

    const workspaceDir = this.getWorkspaceDir(tenant.id);

    let apiBase: string | undefined = undefined;
    let providerName: string = tenant.llmProvider;

    if (tenant.llmProvider === 'openrouter') {
      providerName = 'openrouter';
      apiBase = 'https://openrouter.ai/api/v1';
    } else if (tenant.llmProvider === 'openai') {
      providerName = 'openai';
      apiBase = 'https://api.openai.com/v1';
    } else if (tenant.llmProvider === 'anthropic') {
      providerName = 'anthropic';
      apiBase = 'https://api.anthropic.com/v1';
    }

    const agentConfig = {
      model_list: [
        {
          model_name: tenant.llmModel,
          model: tenant.llmModel,
          provider: providerName,
          ...(apiBase ? { api_base: apiBase } : {}),
          api_keys: apiKey ? [apiKey] : [],
        },
      ],
      agents: {
        defaults: {
          model_name: tenant.llmModel,
        },
      },
    };

    const configPath = this.getConfigFilePath(tenant.id);
    for (const dir of this.getConfigDirs(tenant.id)) {
      const target = path.join(dir, 'config.json');
      await fs.writeFile(target, JSON.stringify(agentConfig, null, 2), 'utf-8');
    }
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
