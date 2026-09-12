import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  CreateCourierAccountDto,
  UpdateCourierAccountDto,
} from './dto/courier-account.dto';
import {
  CourierCredentialFieldDefinition,
  CourierProviderProfile,
  ShippingProviderContext,
} from './interfaces/shipping-provider.interface';
import { ShippingManager } from './shipping.manager';
import { ShippingProviderRegistry } from './shipping-provider.registry';

type PrismaClient = Prisma.TransactionClient | PrismaService;

@Injectable()
export class CourierAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly registry: ShippingProviderRegistry,
    private readonly manager: ShippingManager,
    private readonly encryption: EncryptionService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async listProviders(tenantId: string, storeId: string) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const [persistedProviders, storeProviders] = await Promise.all([
      this.prisma.shipmentProvider.findMany({
        where: { enabled: true },
        select: { id: true, code: true },
      }),
      this.prisma.storeShippingProvider.findMany({
        where: { tenantId, storeId, isActive: true },
        select: { shippingProvider: { select: { code: true } } },
      }),
    ]);
    const persistedByCode = new Map(
      persistedProviders.map((provider) => [provider.code.toUpperCase(), provider.id]),
    );
    const enabledForStore = new Set(
      storeProviders.map((provider) => provider.shippingProvider.code.toUpperCase()),
    );

    return this.registry.listProviderProfiles().map((profile) => ({
      ...profile,
      persistedProviderId: persistedByCode.get(profile.code) ?? null,
      enabledForStore: enabledForStore.has(profile.code),
      accountCreationAllowed: Boolean(
        profile.adapterAvailable
        && persistedByCode.has(profile.code)
        && enabledForStore.has(profile.code),
      ),
      handoffAvailable: this.providerCanCreateShipments(profile),
      locationMapping: {
        status: 'PRISMA_GATE_REQUIRED',
        mapped: 0,
        source: null,
      },
      deskMapping: {
        status: 'PRISMA_GATE_REQUIRED',
        mapped: 0,
        source: null,
      },
    }));
  }

  async enableProviderForStore(
    tenantId: string,
    storeId: string,
    userId: string,
    providerCode: string,
  ) {
    const profile = this.registry.getProviderProfile(providerCode);
    if (!this.providerCanCreateShipments(profile)) {
      throw new BadRequestException('OPERATION_NOT_SUPPORTED: Provider is not verified for Store enablement');
    }

    const storeProvider = await this.prisma.$transaction(async (tx) => {
      await this.assertStore(tx, tenantId, storeId);
      const shipmentProvider = await tx.shipmentProvider.findFirst({
        where: { code: profile.code, enabled: true },
        select: { id: true },
      });
      if (!shipmentProvider) throw new BadRequestException('PROVIDER_NOT_SUPPORTED');

      const pricingProvider = await tx.shippingProvider.upsert({
        where: { code: profile.code },
        update: { name: profile.displayName, isActive: true },
        create: {
          code: profile.code,
          name: profile.displayName,
          isActive: true,
        },
        select: { id: true, code: true, name: true },
      });
      return tx.storeShippingProvider.upsert({
        where: {
          storeId_shippingProviderId: {
            storeId,
            shippingProviderId: pricingProvider.id,
          },
        },
        update: { isActive: true },
        create: {
          tenantId,
          storeId,
          shippingProviderId: pricingProvider.id,
          displayName: profile.displayName,
          isActive: true,
          isDefault: false,
        },
        select: {
          id: true,
          storeId: true,
          isActive: true,
          isDefault: true,
          shippingProvider: { select: { id: true, code: true, name: true } },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const result = {
      id: storeProvider.id,
      storeId: storeProvider.storeId,
      code: storeProvider.shippingProvider.code,
      providerName: storeProvider.shippingProvider.name,
      isActive: storeProvider.isActive,
      isDefault: storeProvider.isDefault,
    };
    void this.audit.logAction({
      tenantId,
      userId,
      storeId,
      module: 'Shipping',
      action: 'courier-providers.enable',
      entityType: 'StoreShippingProvider',
      entityId: storeProvider.id,
      after: result,
    });
    return result;
  }

  async listAccounts(tenantId: string, storeId: string) {
    await this.assertStore(this.prisma, tenantId, storeId);
    const [accounts, enabledProviderCodes] = await Promise.all([
      this.prisma.courierAccount.findMany({
        where: {
          tenantId,
          warehouse: { is: { tenantId, storeId } },
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: this.accountSelect(),
      }),
      this.enabledStoreProviderCodes(this.prisma, tenantId, storeId),
    ]);
    return accounts.map((account) => this.publicAccount(account, storeId, enabledProviderCodes));
  }

  async getAccount(tenantId: string, storeId: string, accountId: string) {
    const account = await this.scopedAccount(this.prisma, tenantId, storeId, accountId);
    const enabledProviderCodes = await this.enabledStoreProviderCodes(this.prisma, tenantId, storeId);
    return this.publicAccount(account, storeId, enabledProviderCodes);
  }

  async createAccount(
    tenantId: string,
    storeId: string,
    userId: string,
    dto: CreateCourierAccountDto,
  ) {
    const profile = this.registry.getProviderProfile(dto.providerCode);
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('COURIER_ACCOUNT_NAME_REQUIRED');
    const credentials = this.mergeCredentials(profile, {}, dto.credentials ?? {}, true);
    const enabled = dto.enabled ?? false;

    const account = await this.prisma.$transaction(async (tx) => {
      await this.assertStore(tx, tenantId, storeId);
      const warehouse = await this.assertWarehouse(tx, tenantId, storeId, dto.warehouseId);
      const provider = await this.assertProviderForStore(tx, tenantId, storeId, profile);
      if (enabled) this.assertCanEnable(profile, credentials);

      return tx.courierAccount.create({
        data: {
          tenantId,
          providerId: provider.id,
          warehouseId: warehouse.id,
          name,
          apiCredentials: this.encryption.encrypt(JSON.stringify(credentials)),
          enabled,
        },
        select: this.accountSelect(),
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const providerCodes = await this.enabledStoreProviderCodes(this.prisma, tenantId, storeId);
    const result = this.publicAccount(account, storeId, providerCodes);
    void this.audit.logAction({
      tenantId,
      userId,
      storeId,
      module: 'Shipping',
      action: 'courier-accounts.create',
      entityType: 'CourierAccount',
      entityId: account.id,
      after: result,
    });
    return result;
  }

  async updateAccount(
    tenantId: string,
    storeId: string,
    userId: string,
    accountId: string,
    dto: UpdateCourierAccountDto,
  ) {
    if (dto.name !== undefined && !dto.name.trim()) {
      throw new BadRequestException('COURIER_ACCOUNT_NAME_REQUIRED');
    }
    const { before, updated } = await this.prisma.$transaction(async (tx) => {
      const current = await this.scopedAccount(tx, tenantId, storeId, accountId);
      const profile = this.registry.getProviderProfile(current.provider.code);
      const warehouseId = dto.warehouseId ?? current.warehouseId;
      if (!warehouseId) throw new BadRequestException('WAREHOUSE_ACCOUNT_MISMATCH');
      await this.assertWarehouse(tx, tenantId, storeId, warehouseId);
      await this.assertProviderForStore(tx, tenantId, storeId, profile);

      const existingCredentials = this.readCredentials(current.apiCredentials);
      const credentials = dto.credentials === undefined
        ? existingCredentials
        : this.mergeCredentials(profile, existingCredentials, dto.credentials, false);
      const enabled = dto.enabled ?? current.enabled;
      if (enabled) this.assertCanEnable(profile, credentials);

      const next = await tx.courierAccount.update({
        where: { id: current.id },
        data: {
          name: dto.name === undefined ? undefined : dto.name.trim(),
          warehouseId,
          enabled,
          apiCredentials: dto.credentials === undefined
            ? undefined
            : this.encryption.encrypt(JSON.stringify(credentials)),
        },
        select: this.accountSelect(),
      });
      return { before: current, updated: next };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const providerCodes = await this.enabledStoreProviderCodes(this.prisma, tenantId, storeId);
    const beforeProjection = this.publicAccount(before, storeId, providerCodes);
    const result = this.publicAccount(updated, storeId, providerCodes);
    void this.audit.logAction({
      tenantId,
      userId,
      storeId,
      module: 'Shipping',
      action: 'courier-accounts.update',
      entityType: 'CourierAccount',
      entityId: accountId,
      before: beforeProjection,
      after: result,
    });
    return result;
  }

  async disableAccount(
    tenantId: string,
    storeId: string,
    userId: string,
    accountId: string,
  ) {
    const current = await this.scopedAccount(this.prisma, tenantId, storeId, accountId);
    if (!current.enabled) {
      const providerCodes = await this.enabledStoreProviderCodes(this.prisma, tenantId, storeId);
      return this.publicAccount(current, storeId, providerCodes);
    }
    return this.updateAccount(tenantId, storeId, userId, accountId, { enabled: false });
  }

  async testCredentials(tenantId: string, storeId: string, accountId: string) {
    const account = await this.scopedAccount(this.prisma, tenantId, storeId, accountId);
    const profile = this.registry.getProviderProfile(account.provider.code);
    this.registry.assertCapability(profile.code, 'TEST_CREDENTIALS');
    const credentials = this.readCredentials(account.apiCredentials);
    if (!this.credentialsConfigured(profile, credentials)) {
      throw new BadRequestException('PROVIDER_CONFIGURATION_INCOMPLETE');
    }

    const context: ShippingProviderContext = {
      tenantId,
      environment: this.config.get<string>('NODE_ENV') === 'production' ? 'PRODUCTION' : 'SANDBOX',
      configuration: {
        isProduction: this.config.get<string>('NODE_ENV') === 'production',
        apiKey: '',
      },
      credentials,
    };
    try {
      await this.manager.validateConfiguration(profile.code, context);
      return {
        ok: true,
        providerCode: profile.code,
        status: 'CONFIGURED',
        checkedAt: new Date().toISOString(),
      };
    } catch {
      throw new BadRequestException('COURIER_CREDENTIAL_TEST_FAILED');
    } finally {
      for (const key of Object.keys(credentials)) credentials[key] = '';
    }
  }

  private async assertStore(client: PrismaClient, tenantId: string, storeId: string) {
    const store = await client.store.findFirst({
      where: { id: storeId, tenantId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (!store) throw new NotFoundException('STORE_NOT_FOUND');
    return store;
  }

  private async assertWarehouse(
    client: PrismaClient,
    tenantId: string,
    storeId: string,
    warehouseId: string,
  ) {
    const warehouse = await client.warehouse.findFirst({
      where: {
        id: warehouseId,
        tenantId,
        storeId,
        isActive: true,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!warehouse) throw new BadRequestException('WAREHOUSE_ACCOUNT_MISMATCH');
    return warehouse;
  }

  private async assertProviderForStore(
    client: PrismaClient,
    tenantId: string,
    storeId: string,
    profile: CourierProviderProfile,
  ) {
    if (!profile.adapterAvailable) {
      throw new BadRequestException('PROVIDER_NOT_SUPPORTED');
    }
    const provider = await client.shipmentProvider.findFirst({
      where: { code: profile.code, enabled: true },
      select: { id: true, code: true },
    });
    if (!provider) throw new BadRequestException('PROVIDER_NOT_SUPPORTED');
    const storeProvider = await client.storeShippingProvider.findFirst({
      where: {
        tenantId,
        storeId,
        isActive: true,
        shippingProvider: { is: { code: profile.code, isActive: true } },
      },
      select: { id: true },
    });
    if (!storeProvider) throw new BadRequestException('PROVIDER_NOT_ENABLED_FOR_STORE');
    return provider;
  }

  private async scopedAccount(
    client: PrismaClient,
    tenantId: string,
    storeId: string,
    accountId: string,
  ) {
    const account = await client.courierAccount.findFirst({
      where: {
        id: accountId,
        tenantId,
        warehouse: { is: { tenantId, storeId } },
      },
      select: this.accountSelect(),
    });
    if (!account) throw new NotFoundException('COURIER_ACCOUNT_NOT_FOUND');
    return account;
  }

  private async enabledStoreProviderCodes(
    client: PrismaClient,
    tenantId: string,
    storeId: string,
  ) {
    const providers = await client.storeShippingProvider.findMany({
      where: {
        tenantId,
        storeId,
        isActive: true,
        shippingProvider: { is: { isActive: true } },
      },
      select: { shippingProvider: { select: { code: true } } },
    });
    return new Set(providers.map((provider) => provider.shippingProvider.code.toUpperCase()));
  }

  private accountSelect() {
    return {
      id: true,
      tenantId: true,
      providerId: true,
      warehouseId: true,
      name: true,
      apiCredentials: true,
      enabled: true,
      createdAt: true,
      updatedAt: true,
      provider: {
        select: { id: true, code: true, name: true, enabled: true },
      },
      warehouse: {
        select: {
          id: true,
          tenantId: true,
          storeId: true,
          name: true,
          code: true,
          isActive: true,
          deletedAt: true,
        },
      },
    } as const;
  }

  private publicAccount(account: any, storeId: string, enabledProviderCodes: Set<string>) {
    const code = String(account.provider.code).toUpperCase();
    const profile = this.registry.findProviderProfile(code) ?? {
      code,
      displayName: account.provider.name,
      verificationStatus: 'UNVERIFIED_EXTERNAL' as const,
      adapterAvailable: false,
      capabilities: [],
      credentialFields: [],
    };
    const credentials = this.readCredentials(account.apiCredentials);
    const configured = this.credentialsConfigured(profile, credentials);
    for (const key of Object.keys(credentials)) credentials[key] = '';
    const providerEnabledForStore = enabledProviderCodes.has(code);
    const configurationStatus = !profile.adapterAvailable
      ? 'UNAVAILABLE_ADAPTER'
      : profile.verificationStatus === 'UNVERIFIED_EXTERNAL'
        ? 'UNVERIFIED_EXTERNAL'
        : configured
          ? 'CONFIGURED'
          : 'UNCONFIGURED';
    const warehouseEligible = Boolean(
      account.warehouse
      && account.warehouse.tenantId === account.tenantId
      && account.warehouse.storeId === storeId
      && account.warehouse.isActive
      && !account.warehouse.deletedAt,
    );

    return {
      id: account.id,
      storeId,
      name: account.name,
      enabled: account.enabled,
      configured,
      configurationStatus,
      providerEnabledForStore,
      handoffEligible: Boolean(
        account.enabled
        && account.provider.enabled
        && providerEnabledForStore
        && warehouseEligible
        && configured
        && this.providerCanCreateShipments(profile),
      ),
      provider: {
        id: account.provider.id,
        code,
        name: account.provider.name,
        displayName: profile.displayName,
        verificationStatus: profile.verificationStatus,
        adapterAvailable: profile.adapterAvailable,
        capabilities: profile.capabilities,
        credentialFields: profile.credentialFields,
      },
      warehouse: account.warehouse
        ? {
          id: account.warehouse.id,
          name: account.warehouse.name,
          code: account.warehouse.code,
          isActive: account.warehouse.isActive && !account.warehouse.deletedAt,
        }
        : null,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  private providerCanCreateShipments(profile: CourierProviderProfile) {
    return profile.adapterAvailable
      && profile.verificationStatus !== 'UNVERIFIED_EXTERNAL'
      && profile.capabilities.includes('CREATE_SHIPMENT');
  }

  private assertCanEnable(
    profile: CourierProviderProfile,
    credentials: Record<string, string>,
  ) {
    if (!this.providerCanCreateShipments(profile)) {
      throw new BadRequestException('OPERATION_NOT_SUPPORTED: Provider is not verified for handoff');
    }
    if (!this.credentialsConfigured(profile, credentials)) {
      throw new BadRequestException('PROVIDER_CONFIGURATION_INCOMPLETE');
    }
  }

  private mergeCredentials(
    profile: CourierProviderProfile,
    current: Record<string, string>,
    input: Record<string, unknown>,
    creating: boolean,
  ) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestException('PROVIDER_CONFIGURATION_INVALID');
    }
    if (profile.verificationStatus === 'UNVERIFIED_EXTERNAL') {
      if (Object.keys(input).length > 0) {
        throw new BadRequestException('PROVIDER_CONTRACT_UNVERIFIED');
      }
      return {};
    }
    const definitions = new Map(
      profile.credentialFields.map((field) => [field.key, field] as const),
    );
    const next = { ...current };
    for (const [key, value] of Object.entries(input)) {
      const definition = definitions.get(key);
      if (!definition || typeof value !== 'string' || value.length > 4096) {
        throw new BadRequestException('PROVIDER_CONFIGURATION_INVALID');
      }
      if (definition.secret && !value.trim() && !creating) continue;
      next[key] = value;
    }
    if (!this.credentialsConfigured(profile, next)) {
      throw new BadRequestException('PROVIDER_CONFIGURATION_INCOMPLETE');
    }
    return Object.fromEntries(
      [...definitions.keys()]
        .filter((key) => typeof next[key] === 'string')
        .map((key) => [key, next[key]]),
    );
  }

  private credentialsConfigured(
    profile: Pick<CourierProviderProfile, 'verificationStatus' | 'credentialFields'>,
    credentials: Record<string, string>,
  ) {
    if (profile.verificationStatus === 'UNVERIFIED_EXTERNAL') return false;
    return profile.credentialFields
      .filter((field: CourierCredentialFieldDefinition) => field.required)
      .every((field: CourierCredentialFieldDefinition) => Boolean(credentials[field.key]?.trim()));
  }

  private readCredentials(encrypted: string): Record<string, string> {
    try {
      const plaintext = this.encryption.decrypt(encrypted);
      if (!plaintext) return {};
      const value = JSON.parse(plaintext);
      if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
      return Object.fromEntries(
        Object.entries(value)
          .filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
      );
    } catch {
      return {};
    }
  }
}
