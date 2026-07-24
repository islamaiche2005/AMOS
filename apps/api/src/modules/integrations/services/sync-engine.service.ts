import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { ConnectorRegistry } from '../registries/connector.registry';
import { IntegrationSyncJob } from '@prisma/client';

@Injectable()
export class SyncEngineService {
  private readonly logger = new Logger(SyncEngineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly connectorRegistry: ConnectorRegistry,
  ) {}

  async triggerSyncForTenant(tenantId: string, connectorId: string): Promise<IntegrationSyncJob> {
    this.logger.log(`Triggering manual sync for tenant ${tenantId}, connector ${connectorId}`);
    
    const connector = await this.prisma.integrationConnector.findUnique({
      where: {
        tenantId_provider: {
          tenantId,
          provider: connectorId,
        },
      },
    });

    if (!connector) {
      throw new Error(`Connector ${connectorId} not found or not connected for tenant`);
    }

    // 1. Create a Sync Job
    const job = await this.prisma.integrationSyncJob.create({
      data: {
        connectorId: connector.id,
        type: 'INCREMENTAL',
        status: 'PENDING',
      },
    });

    // 2. Queue it (For simplicity in this foundation, we process immediately. In prod -> BullMQ)
    setImmediate(() => this.processSyncJob(job.id));

    return job;
  }

  async processSyncJob(jobId: string): Promise<void> {
    const job = await this.prisma.integrationSyncJob.findUnique({
      where: { id: jobId },
      include: { connector: true },
    });

    if (!job) return;

    try {
      await this.prisma.integrationSyncJob.update({
        where: { id: jobId },
        data: { status: 'RUNNING', startedAt: new Date() },
      });

      const connector = this.connectorRegistry.get(job.connector.provider);
      
      const credentials = await this.prisma.integrationCredential.findMany({
        where: { connectorId: job.connectorId },
      });

      if (credentials.length === 0) {
        throw new Error('No credentials found for connector.');
      }

      const result = await connector.sync({
        tenantId: job.connector.tenantId,
        connectorId: job.connector.id,
        credentials,
        jobId: job.id,
      });

      await this.prisma.integrationSyncJob.update({
        where: { id: jobId },
        data: { 
          status: result.success ? 'COMPLETED' : 'FAILED',
          completedAt: new Date(),
          metadata: { syncedRecords: result.syncedRecords, nextCursor: result.nextCursor },
          error: result.error ? JSON.stringify(result.error) : null,
        },
      });

      this.logger.log(`Sync Job ${jobId} completed. Synced ${result.syncedRecords} records.`);

    } catch (err: any) {
      this.logger.error(`Sync Job ${jobId} failed: ${err.message}`);
      await this.prisma.integrationSyncJob.update({
        where: { id: jobId },
        data: { 
          status: 'FAILED',
          completedAt: new Date(),
          error: err.message,
        },
      });
    }
  }
}
