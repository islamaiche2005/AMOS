import { Controller, Get, Post, Param, Body, UseGuards, Request, Logger } from '@nestjs/common';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { ConnectorRegistry } from '../registries/connector.registry';
import { CredentialManager } from '../services/credential-manager.service';
import { SyncEngineService } from '../services/sync-engine.service';
import { HealthMonitorService } from '../services/health-monitor.service';
import { ProfitEngineService } from '../services/profit-engine.service';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { Permissions } from '@amos/shared';

@Controller('integrations')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class IntegrationsController {
  private readonly logger = new Logger(IntegrationsController.name);

  constructor(
    private readonly connectorRegistry: ConnectorRegistry,
    private readonly credentialManager: CredentialManager,
    private readonly syncEngine: SyncEngineService,
    private readonly healthMonitor: HealthMonitorService,
    private readonly profitEngine: ProfitEngineService,
  ) {}

  @Get('connectors')
  @RequirePermissions(Permissions.SETTINGS_READ)
  getConnectors() {
    return this.connectorRegistry.getAll().map(c => c.getMetadata());
  }

  @Post(':connectorId/auth')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async authenticate(@Param('connectorId') connectorId: string, @Body() body: any, @Request() req: any) {
    const connector = this.connectorRegistry.get(connectorId);
    const credentialData = await connector.authenticate(body);
    
    const credential = await this.credentialManager.saveCredential({
      ...credentialData,
      tenantId: req.user.tenantId,
      connectorId
    });
    return credential;
  }

  @Post(':connectorId/sync')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async triggerSync(@Param('connectorId') connectorId: string, @Request() req: any) {
    return this.syncEngine.triggerSyncForTenant(req.user.tenantId, connectorId);
  }

  @Get('health')
  @RequirePermissions(Permissions.SETTINGS_READ)
  async checkHealth() {
    // In production, this would return cached health data or run synchronously for specific tenant
    return { status: 'HEALTHY' };
  }
}
