import { Injectable, NotFoundException } from '@nestjs/common';
import { IntegrationCredential } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  ConnectorAuthenticationResult,
  ConnectorCredential,
  ConnectorTokenRefreshResult,
  IConnector,
  SafeCredentialView,
} from '../interfaces/connector.interface';
import { CredentialCryptoService } from './credential-crypto.service';
import { sanitizeSensitiveData } from '../../../common/security/sensitive-data-sanitizer';

@Injectable()
export class CredentialManager {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credentialCrypto: CredentialCryptoService,
  ) {}

  async saveCredential(data: ConnectorAuthenticationResult & {
    tenantId: string;
    connectorId: string;
  }): Promise<SafeCredentialView> {
    const encryptedAccessToken = this.credentialCrypto.protect(data.accessToken);
    const encryptedRefreshToken = data.refreshToken
      ? this.credentialCrypto.protect(data.refreshToken)
      : null;

    const connector = await this.prisma.integrationConnector.upsert({
      where: { tenantId_provider: { tenantId: data.tenantId, provider: data.connectorId } },
      update: {},
      create: { tenantId: data.tenantId, provider: data.connectorId, status: 'HEALTHY' },
    });

    const credential = await this.prisma.integrationCredential.create({
      data: {
        tenantId: data.tenantId,
        connectorId: connector.id,
        accountId: data.accountId,
        accountName: data.accountName,
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        expiresAt: data.expiresAt,
        scopes: data.scopes,
        metadata: sanitizeSensitiveData(data.metadata ?? {}) as any,
      },
    });
    return this.toSafeView(credential);
  }

  async getCredentialsForConnectorUse(tenantId: string, provider: string): Promise<ConnectorCredential[]> {
    const credentials = await this.prisma.integrationCredential.findMany({
      where: { tenantId, connector: { tenantId, provider } },
    });
    return credentials.map((credential) => this.toConnectorCredential(credential));
  }

  async getCredentialForUse(tenantId: string, credentialId: string): Promise<ConnectorCredential> {
    const credential = await this.findOwnedCredential(tenantId, credentialId);
    return this.toConnectorCredential(credential);
  }

  async updateCredential(
    tenantId: string,
    credentialId: string,
    updates: ConnectorTokenRefreshResult & Partial<Pick<IntegrationCredential, 'accountId' | 'accountName' | 'metadata'>>,
  ): Promise<SafeCredentialView> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.integrationCredential.findFirst({
        where: { id: credentialId, tenantId, connector: { tenantId } },
      });
      if (!existing) throw new NotFoundException('Integration credential not found');

      const updated = await tx.integrationCredential.update({
        where: { id: existing.id },
        data: {
          accountId: updates.accountId,
          accountName: updates.accountName,
          metadata: updates.metadata === undefined ? undefined : sanitizeSensitiveData(updates.metadata) as any,
          accessToken: updates.accessToken
            ? this.credentialCrypto.protect(updates.accessToken)
            : undefined,
          refreshToken: updates.refreshToken
            ? this.credentialCrypto.protect(updates.refreshToken)
            : updates.refreshToken === null ? null : undefined,
          expiresAt: updates.expiresAt,
          scopes: updates.scopes,
        },
      });
      return this.toSafeView(updated);
    });
  }

  async refreshCredential(tenantId: string, credentialId: string, connector: IConnector): Promise<SafeCredentialView> {
    const credential = await this.getCredentialForUse(tenantId, credentialId);
    const refreshed = await connector.refreshToken(credential);
    return this.updateCredential(tenantId, credentialId, refreshed);
  }

  async deleteCredential(tenantId: string, credentialId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.integrationCredential.findFirst({
        where: { id: credentialId, tenantId, connector: { tenantId } },
        select: { id: true },
      });
      if (!existing) throw new NotFoundException('Integration credential not found');
      await tx.integrationCredential.delete({ where: { id: existing.id } });
    });
  }

  private async findOwnedCredential(tenantId: string, credentialId: string): Promise<IntegrationCredential> {
    const credential = await this.prisma.integrationCredential.findFirst({
      where: { id: credentialId, tenantId, connector: { tenantId } },
    });
    if (!credential) throw new NotFoundException('Integration credential not found');
    return credential;
  }

  private toConnectorCredential(credential: IntegrationCredential): ConnectorCredential {
    return {
      id: credential.id,
      tenantId: credential.tenantId,
      connectorId: credential.connectorId,
      accountId: credential.accountId,
      accountName: credential.accountName,
      accessToken: this.credentialCrypto.revealForConnectorUse(credential.accessToken),
      refreshToken: credential.refreshToken
        ? this.credentialCrypto.revealForConnectorUse(credential.refreshToken)
        : null,
      expiresAt: credential.expiresAt,
      scopes: credential.scopes,
      metadata: sanitizeSensitiveData(credential.metadata),
    };
  }

  private toSafeView(credential: IntegrationCredential): SafeCredentialView {
    return {
      id: credential.id,
      tenantId: credential.tenantId,
      connectorId: credential.connectorId,
      accountId: credential.accountId,
      accountName: credential.accountName,
      expiresAt: credential.expiresAt,
      scopes: credential.scopes,
      createdAt: credential.createdAt,
      updatedAt: credential.updatedAt,
    };
  }
}
