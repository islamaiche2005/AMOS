import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { IntegrationCredential } from '@prisma/client';

@Injectable()
export class CredentialManager {
  private readonly logger = new Logger(CredentialManager.name);

  constructor(private readonly prisma: PrismaService) {}

  async saveCredential(data: {
    tenantId: string;
    connectorId: string; // provider string
    accountId?: string | null;
    accountName?: string | null;
    accessToken: string;
    refreshToken?: string | null;
    expiresAt?: Date | null;
    scopes?: string | null;
    metadata?: any;
  }): Promise<IntegrationCredential> {
    this.logger.debug(`Saving credential for provider ${data.connectorId}, tenant ${data.tenantId}`);
    
    const connector = await this.prisma.integrationConnector.upsert({
      where: {
        tenantId_provider: {
          tenantId: data.tenantId,
          provider: data.connectorId,
        },
      },
      update: {},
      create: {
        tenantId: data.tenantId,
        provider: data.connectorId,
        status: 'HEALTHY',
      },
    });

    return this.prisma.integrationCredential.create({
      data: {
        tenantId: data.tenantId,
        connectorId: connector.id,
        accountId: data.accountId,
        accountName: data.accountName,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: data.expiresAt,
        scopes: data.scopes,
        metadata: data.metadata ?? {},
      },
    });
  }

  async getCredentialsForConnector(tenantId: string, connectorId: string): Promise<IntegrationCredential[]> {
    return this.prisma.integrationCredential.findMany({
      where: {
        tenantId,
        connector: { provider: connectorId },
      },
    });
  }

  async updateCredential(id: string, updates: Partial<IntegrationCredential>): Promise<IntegrationCredential> {
    return this.prisma.integrationCredential.update({
      where: { id },
      data: updates as any,
    });
  }

  async deleteCredential(id: string): Promise<void> {
    await this.prisma.integrationCredential.delete({
      where: { id },
    });
  }
}
