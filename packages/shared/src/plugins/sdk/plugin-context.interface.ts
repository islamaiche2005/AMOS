import { ILogger } from '../../observability';

export interface PluginContext {
  pluginId: string;
  logger: ILogger;
  tenantId?: string;
  config: Record<string, any>;
}
