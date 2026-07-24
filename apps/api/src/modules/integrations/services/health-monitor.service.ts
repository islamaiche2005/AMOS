import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { ConnectorRegistry } from '../registries/connector.registry';

@Injectable()
export class HealthMonitorService {
  private readonly logger = new Logger(HealthMonitorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly connectorRegistry: ConnectorRegistry,
  ) {}

  async checkAllConnectors(): Promise<void> {
    this.logger.log('Running health check for all active connectors');
    const connectors = await this.prisma.integrationConnector.findMany({
      where: {
        status: { not: 'DISCONNECTED' },
      },
    });

    for (const record of connectors) {
      try {
        const connector = this.connectorRegistry.get(record.provider);
        const health = await connector.checkHealth();
        
        await this.prisma.integrationConnector.update({
          where: { id: record.id },
          data: { status: health.status },
        });

      } catch (err: any) {
        this.logger.error(`Health check failed for connector ${record.id}: ${err.message}`);
        await this.prisma.integrationConnector.update({
          where: { id: record.id },
          data: { status: 'ERROR' },
        });
      }
    }
  }
}
