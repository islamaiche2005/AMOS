import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AppHealthStatus,
  AppInstallationStatus,
  Prisma,
} from '@prisma/client';
import { AmosEventEnvelope } from '../outbox/outbox.types';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { containsSensitiveKey } from '../../common/security/sensitive-data-sanitizer';
import { PrismaService } from '../../prisma/prisma.service';

export type AppScope = { tenantId: string; storeId?: string | null };

type DefinitionInput = {
  key: string;
  name: string;
  version: string;
  manifest: Record<string, unknown>;
  isActive?: boolean;
};

type InstallationResult = {
  id: string;
  tenantId: string;
  storeId: string | null;
  appDefinitionId: string;
  version: string;
  status: AppInstallationStatus;
  health: AppHealthStatus;
  configuration: unknown;
  installedAt: Date;
  uninstalledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class AppRuntimeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  validateDefinition(input: DefinitionInput): void {
    if (!input.key?.trim() || !/^[a-z0-9][a-z0-9._-]*$/.test(input.key)) {
      throw new BadRequestException('Invalid app definition key');
    }
    if (!input.name?.trim() || !input.version?.trim()) {
      throw new BadRequestException('App definition name and version are required');
    }
    if (!input.manifest || typeof input.manifest !== 'object' || Array.isArray(input.manifest)) {
      throw new BadRequestException('App manifest must be a JSON object');
    }
    const manifestText = JSON.stringify(input.manifest);
    if (containsSensitiveKey(input.manifest) || /accessToken|refreshToken|password|secret|apiKey|privateKey|signingKey/i.test(manifestText)) {
      throw new BadRequestException('App manifest must not contain secrets');
    }
  }

  private assertSafeConfiguration(configuration?: Record<string, unknown>): void {
    if (configuration && containsSensitiveKey(configuration)) {
      throw new BadRequestException(
        'Secret-like app configuration must be stored through AppSecretReference',
      );
    }
  }

  async createDefinition(input: DefinitionInput) {
    this.validateDefinition(input);
    return this.prisma.appDefinition.create({
      data: {
        key: input.key,
        name: input.name,
        version: input.version,
        manifest: input.manifest as any,
        isActive: input.isActive ?? true,
      },
    });
  }

  private async assertStore(tx: any, scope: AppScope): Promise<void> {
    if (!scope.storeId) return;
    const store = await tx.store.findFirst({
      where: { id: scope.storeId, tenantId: scope.tenantId, deletedAt: null },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('Store not found in tenant scope');
  }

  private activeWhere(scope: AppScope, appDefinitionId: string) {
    return {
      tenantId: scope.tenantId,
      appDefinitionId,
      storeId: scope.storeId ?? null,
      status: { not: AppInstallationStatus.UNINSTALLED },
    };
  }

  private async scopedInstallation(tx: any, scope: AppScope, installationId: string) {
    const installation = await tx.appInstallation.findFirst({
      where: {
        id: installationId,
        tenantId: scope.tenantId,
        storeId: scope.storeId ?? null,
      },
    });
    if (!installation) {
      throw new NotFoundException('App installation not found in tenant/store scope');
    }
    return installation;
  }

  private publicInstallation(installation: any): InstallationResult {
    return {
      id: installation.id,
      tenantId: installation.tenantId,
      storeId: installation.storeId ?? null,
      appDefinitionId: installation.appDefinitionId,
      version: installation.version,
      status: installation.status,
      health: installation.health,
      configuration: installation.configuration ?? null,
      installedAt: installation.installedAt,
      uninstalledAt: installation.uninstalledAt ?? null,
      createdAt: installation.createdAt,
      updatedAt: installation.updatedAt,
    };
  }

  async install(
    scope: AppScope,
    appDefinitionId: string,
    version: string,
    configuration?: Record<string, unknown>,
  ): Promise<InstallationResult> {
    this.assertSafeConfiguration(configuration);
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.assertStore(tx, scope);
        const definition = await tx.appDefinition.findFirst({
          where: { id: appDefinitionId, isActive: true },
        });
        if (!definition) throw new NotFoundException('Active app definition not found');
        const existing = await tx.appInstallation.findFirst({
          where: this.activeWhere(scope, appDefinitionId),
          select: { id: true },
        });
        if (existing) {
          throw new ConflictException('An active app installation already exists for this scope');
        }
        const installation = await tx.appInstallation.create({
          data: {
            tenantId: scope.tenantId,
            storeId: scope.storeId ?? null,
            appDefinitionId,
            version,
            configuration: configuration as any,
          },
        });
        return this.publicInstallation(installation);
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error: any) {
      if (error?.code === 'P2034') {
        throw new ConflictException('An active app installation already exists for this scope');
      }
      throw error;
    }
  }

  async configure(scope: AppScope, installationId: string, configuration: Record<string, unknown>) {
    this.assertSafeConfiguration(configuration);
    return this.prisma.$transaction(async (tx) => {
      const current = await this.scopedInstallation(tx, scope, installationId);
      if (current.status === AppInstallationStatus.UNINSTALLED) {
        throw new BadRequestException('Uninstalled installations cannot be configured');
      }
      const updated = await tx.appInstallation.update({
        where: { id: installationId },
        data: { configuration: configuration as any },
      });
      return this.publicInstallation(updated);
    });
  }

  async enable(scope: AppScope, installationId: string) {
    return this.setStatus(scope, installationId, AppInstallationStatus.ENABLED);
  }

  async suspend(scope: AppScope, installationId: string) {
    return this.setStatus(scope, installationId, AppInstallationStatus.SUSPENDED);
  }

  private async setStatus(scope: AppScope, installationId: string, status: AppInstallationStatus) {
    return this.prisma.$transaction(async (tx) => {
      const current = await this.scopedInstallation(tx, scope, installationId);
      if (current.status === AppInstallationStatus.UNINSTALLED) {
        throw new BadRequestException('Uninstalled installations cannot change lifecycle state');
      }
      const updated = await tx.appInstallation.update({ where: { id: installationId }, data: { status } });
      return this.publicInstallation(updated);
    });
  }

  async uninstall(scope: AppScope, installationId: string) {
    return this.prisma.$transaction(async (tx) => {
      const current = await this.scopedInstallation(tx, scope, installationId);
      if (current.status === AppInstallationStatus.UNINSTALLED) return this.publicInstallation(current);
      const updated = await tx.appInstallation.update({
        where: { id: installationId },
        data: { status: AppInstallationStatus.UNINSTALLED, uninstalledAt: new Date() },
      });
      return this.publicInstallation(updated);
    });
  }

  async updateHealth(scope: AppScope, installationId: string, health: AppHealthStatus) {
    return this.prisma.$transaction(async (tx) => {
      const current = await this.scopedInstallation(tx, scope, installationId);
      if (current.status === AppInstallationStatus.UNINSTALLED) {
        throw new BadRequestException('Uninstalled installations cannot update health');
      }
      const updated = await tx.appInstallation.update({ where: { id: installationId }, data: { health } });
      return this.publicInstallation(updated);
    });
  }

  async grantPermission(scope: AppScope, installationId: string, permission: string) {
    if (!permission?.trim() || permission === '*') {
      throw new BadRequestException('Explicit least-privilege permission is required');
    }
    return this.prisma.$transaction(async (tx) => {
      const installation = await this.scopedInstallation(tx, scope, installationId);
      if (installation.status === AppInstallationStatus.UNINSTALLED) {
        throw new BadRequestException('Cannot grant permission to an uninstalled app');
      }
      return tx.appPermissionGrant.upsert({
        where: { installationId_permission: { installationId, permission } },
        create: { installationId, permission },
        update: { revokedAt: null, grantedAt: new Date() },
      });
    });
  }

  async revokePermission(scope: AppScope, installationId: string, permission: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.scopedInstallation(tx, scope, installationId);
      return tx.appPermissionGrant.update({
        where: { installationId_permission: { installationId, permission } },
        data: { revokedAt: new Date() },
      });
    });
  }

  async setSubscription(scope: AppScope, installationId: string, eventType: string, enabled = true) {
    if (!eventType?.trim()) throw new BadRequestException('Event type is required');
    return this.prisma.$transaction(async (tx) => {
      const installation = await this.scopedInstallation(tx, scope, installationId);
      if (installation.status === AppInstallationStatus.UNINSTALLED) {
        throw new BadRequestException('Cannot subscribe an uninstalled app');
      }
      return tx.appEventSubscription.upsert({
        where: { installationId_eventType: { installationId, eventType } },
        create: { installationId, eventType, enabled },
        update: { enabled },
      });
    });
  }

  async deleteSubscription(scope: AppScope, installationId: string, eventType: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.scopedInstallation(tx, scope, installationId);
      await tx.appEventSubscription.delete({
        where: { installationId_eventType: { installationId, eventType } },
      });
    });
  }

  async setSecret(scope: AppScope, installationId: string, key: string, plaintext: string) {
    if (!key?.trim() || !plaintext) throw new BadRequestException('Secret key and value are required');
    const ciphertext = this.encryption.encrypt(plaintext);
    return this.prisma.$transaction(async (tx) => {
      const installation = await this.scopedInstallation(tx, scope, installationId);
      if (installation.status === AppInstallationStatus.UNINSTALLED) {
        throw new BadRequestException('Cannot set a secret on an uninstalled app');
      }
      const saved = await tx.appSecretReference.upsert({
        where: { installationId_key: { installationId, key } },
        create: { installationId, key, encryptedValue: ciphertext },
        update: { encryptedValue: ciphertext, rotatedAt: new Date() },
      });
      return { id: saved.id, installationId: saved.installationId, key: saved.key, rotatedAt: saved.rotatedAt };
    });
  }

  async getSecret(scope: AppScope, installationId: string, key: string): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const installation = await this.scopedInstallation(tx, scope, installationId);
      const secret = await tx.appSecretReference.findUnique({ where: { installationId_key: { installationId, key } } });
      if (!secret) throw new NotFoundException('App secret not found');
      if (installation.status === AppInstallationStatus.UNINSTALLED) {
        throw new BadRequestException('Cannot read a secret from an uninstalled app');
      }
      return this.encryption.decrypt(secret.encryptedValue);
    });
  }

  async deleteSecret(scope: AppScope, installationId: string, key: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.scopedInstallation(tx, scope, installationId);
      await tx.appSecretReference.delete({ where: { installationId_key: { installationId, key } } });
    });
  }

  async resolveEligibleInstallations(event: AmosEventEnvelope) {
    const installations = await this.prisma.appInstallation.findMany({
      where: {
        tenantId: event.tenantId,
        status: AppInstallationStatus.ENABLED,
        eventSubscriptions: {
          some: { eventType: event.eventType, enabled: true },
        },
        OR: [
          { storeId: null },
          ...(event.storeId ? [{ storeId: event.storeId }] : []),
        ],
      },
      select: {
        id: true,
        tenantId: true,
        storeId: true,
        appDefinitionId: true,
        version: true,
        status: true,
        health: true,
        eventSubscriptions: { where: { eventType: event.eventType, enabled: true }, select: { eventType: true } },
      },
    });
    return installations;
  }
}
