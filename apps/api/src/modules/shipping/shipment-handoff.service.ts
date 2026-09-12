import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import {
  DeliveryType,
  FulfillmentStatus,
  PaymentStatus,
  Prisma,
  ShipmentSource,
  ShipmentStatus,
  ShipmentSyncJobStatus,
  ShipmentSyncJobType,
} from '@prisma/client';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { safePersistedErrorMessage } from '../../common/security/safe-persisted-error';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OperationalStateTransitionsService } from '../operational-states/operational-state-transitions.service';
import {
  NormalizedCourierShipmentRequest,
  ShippingProviderContext,
} from './interfaces/shipping-provider.interface';
import { ShippingManager } from './shipping.manager';

export interface ShipmentHandoffScope {
  tenantId: string;
  storeId: string;
  actorId: string;
}

@Injectable()
export class ShipmentHandoffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly manager: ShippingManager,
    private readonly encryption: EncryptionService,
    private readonly config: ConfigService,
    private readonly transitions: OperationalStateTransitionsService,
    private readonly audit: AuditService,
  ) {}

  async listEligibleAccounts(
    tenantId: string,
    storeId: string,
    warehouseId: string,
  ) {
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, tenantId, storeId, isActive: true, deletedAt: null },
      select: { id: true },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found in store scope');

    const storeProviders = await this.prisma.storeShippingProvider.findMany({
      where: {
        tenantId,
        storeId,
        isActive: true,
        shippingProvider: { is: { isActive: true } },
      },
      select: { shippingProvider: { select: { code: true } } },
    });
    const enabledCodes = new Set(storeProviders.map((item) => item.shippingProvider.code));
    const accounts = await this.prisma.courierAccount.findMany({
      where: {
        tenantId,
        warehouseId,
        enabled: true,
        provider: { is: { enabled: true } },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        warehouseId: true,
        provider: { select: { id: true, code: true, name: true } },
      },
    });

    return accounts
      .filter((account) => enabledCodes.has(account.provider.code))
      .filter((account) => this.isAdapterAllowed(account.provider.code))
      .filter((account) => this.manager.supportsCapability(account.provider.code, 'CREATE_SHIPMENT'))
      .map((account) => ({
        id: account.id,
        name: account.name,
        warehouseId: account.warehouseId,
        provider: account.provider,
        capabilities: this.manager.getProviderProfile(account.provider.code).capabilities,
        deliveryModes: this.manager.getProviderProfile(account.provider.code).capabilities
          .filter((capability) => capability === 'HOME_DELIVERY' || capability === 'STOP_DESK')
          .map((capability) => capability === 'HOME_DELIVERY' ? 'HOME' : 'STOP_DESK'),
      }));
  }

  async handoff(
    scope: ShipmentHandoffScope,
    orderId: string,
    courierAccountId: string,
  ) {
    const prepared = await this.prepare(scope, orderId, courierAccountId);
    this.assertAdapterAllowed(prepared.providerCode);

    if (!prepared.shouldSubmit) {
      if (prepared.providerRawStatus) {
        await this.applyRawStatus(scope, prepared.shipmentId, prepared.providerCode, prepared.providerRawStatus);
      }
      return this.projection(scope, prepared.shipmentId, true);
    }

    const claimed = await this.prisma.shipmentSyncJob.updateMany({
      where: {
        id: prepared.jobId,
        status: {
          in: [
            ShipmentSyncJobStatus.PENDING,
            ShipmentSyncJobStatus.RETRYING,
            ShipmentSyncJobStatus.FAILED,
          ],
        },
        attempts: prepared.attempts,
      },
      data: {
        status: ShipmentSyncJobStatus.RUNNING,
        attempts: { increment: 1 },
        startedAt: new Date(),
        finishedAt: null,
        lastError: null,
        nextRetryAt: null,
      },
    });

    if (claimed.count !== 1) {
      return this.projection(scope, prepared.shipmentId, true);
    }

    let normalizedResult: {
      providerShipmentId: string;
      trackingNumber: string;
      rawStatus: string;
    };
    try {
      normalizedResult = await this.withAccountContext(
        scope,
        prepared.courierAccountId,
        prepared.providerCode,
        async (context) => {
          const response = await this.manager.createShipmentWithContext(
            prepared.providerCode,
            context,
            prepared.request,
          );
          return this.normalizeCreateResult(response);
        },
      );
      await this.persistSuccessfulSubmission(scope, prepared, normalizedResult);
    } catch (error) {
      await this.recordSubmissionFailure(prepared.jobId, prepared.attempts + 1, prepared.maxAttempts, error);
      throw new BadGatewayException('Courier shipment submission failed');
    }

    await this.applyRawStatus(
      scope,
      prepared.shipmentId,
      prepared.providerCode,
      normalizedResult.rawStatus,
    );
    void this.audit.logAction({
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      userId: scope.actorId,
      module: 'Shipping',
      action: 'shipping.handoff',
      entityType: 'Shipment',
      entityId: prepared.shipmentId,
      metadata: {
        orderId,
        courierAccountId: prepared.courierAccountId,
        providerCode: prepared.providerCode,
      },
    });
    return this.projection(scope, prepared.shipmentId, false);
  }

  async sync(scope: ShipmentHandoffScope, shipmentId: string) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { id: shipmentId, tenantId: scope.tenantId, order: { storeId: scope.storeId } },
      include: {
        order: { select: { storeId: true } },
        warehouse: { select: { id: true, tenantId: true, storeId: true } },
        courierAccount: { include: { provider: true, warehouse: true } },
        packages: { orderBy: { packageNumber: 'asc' }, take: 1 },
      },
    });
    if (!shipment) throw new NotFoundException('Shipment not found in store scope');
    if (!shipment.courierAccount || !shipment.providerId) {
      throw new BadRequestException('Shipment has no explicit courier account');
    }
    this.assertAccountScope(scope, shipment.courierAccount, shipment.warehouseId);
    await this.assertEnabledStoreProvider(scope, shipment.courierAccount.provider.code);
    this.assertAdapterAllowed(shipment.courierAccount.provider.code);
    const trackingNumber = shipment.packages[0]?.trackingNumber;
    if (!trackingNumber) throw new BadRequestException('Shipment has no tracking number');

    let rawStatus: string;
    try {
      rawStatus = await this.withAccountContext(
        scope,
        shipment.courierAccount.id,
        shipment.courierAccount.provider.code,
        async (context) => {
          const result = await this.manager.getShipmentStatusWithContext(
            shipment.courierAccount!.provider.code,
            context,
            trackingNumber,
          );
          return this.safeStatus(result.status);
        },
      );
    } catch {
      throw new BadGatewayException('Courier status synchronization failed');
    }
    await this.applyRawStatus(scope, shipment.id, shipment.courierAccount.provider.code, rawStatus);
    return this.projection(scope, shipment.id, false);
  }

  private async prepare(
    scope: ShipmentHandoffScope,
    orderId: string,
    courierAccountId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const account = await tx.courierAccount.findFirst({
        where: {
          id: courierAccountId,
          tenantId: scope.tenantId,
          enabled: true,
          provider: { is: { enabled: true } },
        },
        include: { provider: true, warehouse: true },
      });
      if (!account) throw new NotFoundException('Courier account not found in tenant scope');
      if (!account.warehouseId || !account.warehouse) {
        throw new BadRequestException('Courier account must be tied to an explicit warehouse');
      }
      this.assertAccountScope(scope, account, account.warehouseId);
      await this.assertEnabledStoreProvider(scope, account.provider.code, tx);

      const order = await tx.order.findFirst({
        where: { id: orderId, tenantId: scope.tenantId, storeId: scope.storeId, deletedAt: null },
        include: {
          address: true,
          items: true,
          fulfillment: true,
          warehouse: true,
        },
      });
      if (!order) throw new NotFoundException('Order not found in store scope');
      if (!order.fulfillment || order.fulfillment.status !== FulfillmentStatus.READY) {
        throw new BadRequestException('Order fulfillment must be READY before shipment handoff');
      }
      if (
        !order.warehouseId ||
        !order.warehouse ||
        order.warehouseId !== account.warehouseId ||
        order.fulfillment.warehouseId !== order.warehouseId ||
        order.fulfillment.tenantId !== scope.tenantId ||
        order.fulfillment.storeId !== scope.storeId ||
        order.warehouse.tenantId !== scope.tenantId ||
        order.warehouse.storeId !== scope.storeId ||
        !order.warehouse.isActive ||
        order.warehouse.deletedAt
      ) {
        throw new BadRequestException('Order, fulfillment, warehouse, and courier account scope must match');
      }
      if (!order.address || order.address.tenantId !== scope.tenantId) {
        throw new BadRequestException('Order has no valid tenant-scoped shipping address');
      }
      if (order.currency !== 'DZD') {
        throw new BadRequestException('Courier handoff currently requires DZD order currency');
      }
      const deliveryMode = order.deliveryType === DeliveryType.OFFICE ? 'STOP_DESK' : 'HOME';
      this.assertAdapterAllowed(account.provider.code);
      this.assertDeliveryModeSupported(account.provider.code, deliveryMode);

      let shipment = await tx.shipment.findFirst({
        where: {
          tenantId: scope.tenantId,
          orderId,
          canonicalStatus: { not: ShipmentStatus.CANCELLED },
        },
        include: {
          packages: { orderBy: { packageNumber: 'asc' } },
          syncJobs: { where: { jobType: ShipmentSyncJobType.CREATE }, orderBy: { createdAt: 'desc' } },
        },
      });
      if (shipment && shipment.courierAccountId !== account.id) {
        throw new ConflictException('Order already has a shipment for a different courier account');
      }
      if (!shipment) {
        shipment = await tx.shipment.create({
          data: {
            tenantId: scope.tenantId,
            orderId,
            warehouseId: order.warehouseId,
            providerId: account.providerId,
            courierAccountId: account.id,
            status: ShipmentStatus.CREATED,
            canonicalStatus: ShipmentStatus.CREATED,
            isCod: order.paymentStatus === PaymentStatus.UNPAID && Number(order.total) > 0,
            codAmount: order.paymentStatus === PaymentStatus.UNPAID ? order.total : new Prisma.Decimal(0),
            packages: { create: { packageNumber: 1 } },
            history: {
              create: {
                status: ShipmentStatus.CREATED,
                canonicalStatus: ShipmentStatus.CREATED,
                source: ShipmentSource.SYSTEM,
                reason: 'AMOS shipment created for explicit courier handoff',
              },
            },
          },
          include: { packages: true, syncJobs: true },
        });
      } else if (!shipment.packages.length) {
        await tx.shipmentPackage.create({ data: { shipmentId: shipment.id, packageNumber: 1 } });
      }

      let job = shipment.syncJobs[0];
      if (!job) {
        job = await tx.shipmentSyncJob.create({
          data: {
            shipmentId: shipment.id,
            providerId: account.providerId,
            accountId: account.id,
            jobType: ShipmentSyncJobType.CREATE,
          },
        });
      }
      if (job.accountId !== account.id || job.providerId !== account.providerId) {
        throw new ConflictException('Shipment CREATE job account/provider scope mismatch');
      }
      if (job.attempts >= job.maxAttempts && job.status !== ShipmentSyncJobStatus.SUCCESS) {
        throw new ConflictException('Courier submission reached its maximum attempts');
      }

      const shouldSubmit = !shipment.providerShipmentId
        && job.status !== ShipmentSyncJobStatus.SUCCESS
        && job.status !== ShipmentSyncJobStatus.RUNNING
        && !(job.nextRetryAt && job.nextRetryAt > new Date());
      return {
        shipmentId: shipment.id,
        courierAccountId: account.id,
        providerCode: account.provider.code,
        jobId: job.id,
        attempts: job.attempts,
        maxAttempts: job.maxAttempts,
        shouldSubmit,
        providerRawStatus: shipment.providerRawStatus,
        request: this.normalizedRequest(scope, order, shipment.id, account.id),
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  private normalizedRequest(
    scope: ShipmentHandoffScope,
    order: any,
    shipmentId: string,
    courierAccountId: string,
  ): NormalizedCourierShipmentRequest {
    return {
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      shipmentId,
      idempotencyKey: shipmentId,
      orderId: order.id,
      recipientName: order.address.customerName,
      phone: order.address.customerPhone,
      ...(order.address.customerPhone2 ? { secondaryPhone: order.address.customerPhone2 } : {}),
      address: order.address.address,
      wilaya: order.address.wilayaId,
      commune: order.address.communeId ?? '',
      deliveryMode: order.deliveryType === DeliveryType.OFFICE ? 'STOP_DESK' : 'HOME',
      isCod: order.paymentStatus === PaymentStatus.UNPAID && Number(order.total) > 0,
      codAmount: order.paymentStatus === PaymentStatus.UNPAID ? Number(order.total) : 0,
      currency: order.currency,
      warehouse: { id: order.warehouse.id, code: order.warehouse.code, name: order.warehouse.name },
      courierAccountId,
      packages: [{}],
      items: order.items.map((item: any) => ({
        ...(item.sku ? { sku: item.sku } : {}),
        name: item.productName,
        quantity: item.quantity,
      })),
    };
  }

  private async persistSuccessfulSubmission(
    scope: ShipmentHandoffScope,
    prepared: { shipmentId: string; courierAccountId: string; jobId: string },
    result: { providerShipmentId: string; trackingNumber: string; rawStatus: string },
  ) {
    await this.prisma.$transaction(async (tx) => {
      const duplicate = await tx.shipment.findFirst({
        where: {
          courierAccountId: prepared.courierAccountId,
          providerShipmentId: result.providerShipmentId,
          id: { not: prepared.shipmentId },
        },
        select: { id: true },
      });
      if (duplicate) throw new ConflictException('Provider shipment reference is already assigned');
      const updated = await tx.shipment.updateMany({
        where: {
          id: prepared.shipmentId,
          tenantId: scope.tenantId,
          order: { storeId: scope.storeId },
          courierAccountId: prepared.courierAccountId,
        },
        data: {
          providerShipmentId: result.providerShipmentId,
          providerRawStatus: result.rawStatus,
          providerRawStatusAt: new Date(),
        },
      });
      if (updated.count !== 1) throw new ConflictException('Shipment scope changed during submission');
      await tx.shipmentPackage.updateMany({
        where: { shipmentId: prepared.shipmentId, packageNumber: 1 },
        data: { trackingNumber: result.trackingNumber },
      });
      await tx.shipmentSyncJob.update({
        where: { id: prepared.jobId },
        data: {
          status: ShipmentSyncJobStatus.SUCCESS,
          finishedAt: new Date(),
          nextRetryAt: null,
          lastError: null,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  private async applyRawStatus(
    scope: ShipmentHandoffScope,
    shipmentId: string,
    providerCode: string,
    rawStatus: string,
  ) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { id: shipmentId, tenantId: scope.tenantId, order: { storeId: scope.storeId } },
      select: { canonicalStatus: true },
    });
    if (!shipment) throw new NotFoundException('Shipment not found in store scope');
    const mapped = this.manager.normalizeStatus(providerCode, rawStatus);
    const target = mapped && Object.values(ShipmentStatus).includes(mapped as ShipmentStatus)
      ? mapped as ShipmentStatus
      : shipment.canonicalStatus;
    await this.transitions.transitionShipment({
      tenantId: scope.tenantId,
      storeId: scope.storeId,
      actorId: scope.actorId,
      shipmentId,
      to: target,
      source: ShipmentSource.API,
      providerRawStatus: rawStatus,
      eventId: `courier:${providerCode}:${shipmentId}:${createHash('sha256').update(rawStatus).digest('hex').slice(0, 16)}`,
      reason: mapped ? `Normalized ${providerCode} courier status` : `Unmapped ${providerCode} courier status retained without transition`,
    });
  }

  private async projection(scope: ShipmentHandoffScope, shipmentId: string, reused: boolean) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { id: shipmentId, tenantId: scope.tenantId, order: { storeId: scope.storeId } },
      select: {
        id: true,
        providerShipmentId: true,
        canonicalStatus: true,
        provider: { select: { id: true, code: true, name: true } },
        courierAccount: { select: { id: true, name: true } },
        packages: { orderBy: { packageNumber: 'asc' }, take: 1, select: { trackingNumber: true } },
        syncJobs: {
          where: { jobType: ShipmentSyncJobType.CREATE },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { status: true, attempts: true, maxAttempts: true, nextRetryAt: true },
        },
        order: { select: { id: true, orderNumber: true } },
      },
    });
    if (!shipment) throw new NotFoundException('Shipment not found in store scope');
    return {
      id: shipment.id,
      order: { id: shipment.order.id, reference: shipment.order.orderNumber },
      provider: shipment.provider,
      courierAccount: shipment.courierAccount,
      providerShipmentId: shipment.providerShipmentId,
      trackingNumber: shipment.packages[0]?.trackingNumber ?? null,
      state: shipment.canonicalStatus,
      submission: shipment.syncJobs[0] ?? null,
      reused,
    };
  }

  private async withAccountContext<T>(
    scope: ShipmentHandoffScope,
    accountId: string,
    providerCode: string,
    operation: (context: ShippingProviderContext) => Promise<T>,
  ): Promise<T> {
    const account = await this.prisma.courierAccount.findFirst({
      where: {
        id: accountId,
        tenantId: scope.tenantId,
        enabled: true,
        provider: { is: { code: providerCode, enabled: true } },
      },
      include: { warehouse: true },
    });
    if (!account || !account.warehouseId || !account.warehouse) {
      throw new NotFoundException('Courier account not found in exact scope');
    }
    this.assertAccountScope(scope, account, account.warehouseId);
    const plaintext = this.encryption.decrypt(account.apiCredentials);
    const credentials = this.parseCredentials(plaintext);
    const context: ShippingProviderContext = {
      tenantId: scope.tenantId,
      environment: this.config.get<string>('NODE_ENV') === 'production' ? 'PRODUCTION' : 'SANDBOX',
      configuration: { isProduction: this.config.get<string>('NODE_ENV') === 'production', apiKey: '' },
      credentials,
    };
    try {
      return await operation(context);
    } finally {
      for (const key of Object.keys(credentials)) credentials[key] = '';
    }
  }

  private parseCredentials(plaintext: string): Record<string, string> {
    if (!plaintext) return {};
    try {
      const parsed = JSON.parse(plaintext);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { apiToken: plaintext };
      return Object.fromEntries(
        Object.entries(parsed)
          .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
          .map(([key, value]) => [key, value]),
      );
    } catch {
      return { apiToken: plaintext };
    }
  }

  private normalizeCreateResult(result: any) {
    const providerShipmentId = this.safeIdentifier(result?.providerShipmentId, 'provider shipment ID');
    const trackingNumber = this.safeIdentifier(result?.trackingNumber, 'tracking number');
    const rawStatus = this.safeStatus(result?.status);
    return { providerShipmentId, trackingNumber, rawStatus };
  }

  private safeIdentifier(value: unknown, label: string): string {
    if (typeof value !== 'string' || !value.trim() || value.length > 255) {
      throw new Error(`Courier returned an invalid ${label}`);
    }
    return value.trim();
  }

  private safeStatus(value: unknown): string {
    if (typeof value !== 'string' || !value.trim() || value.length > 100) {
      throw new Error('Courier returned an invalid status');
    }
    return value.trim();
  }

  private async recordSubmissionFailure(
    jobId: string,
    attempts: number,
    maxAttempts: number,
    error: unknown,
  ) {
    const exhausted = attempts >= maxAttempts;
    const delayMs = Math.min(60_000 * (2 ** Math.max(attempts - 1, 0)), 15 * 60_000);
    await this.prisma.shipmentSyncJob.updateMany({
      where: { id: jobId, status: ShipmentSyncJobStatus.RUNNING },
      data: {
        status: exhausted ? ShipmentSyncJobStatus.FAILED : ShipmentSyncJobStatus.RETRYING,
        lastError: safePersistedErrorMessage(error, 'Courier submission failed'),
        nextRetryAt: exhausted ? null : new Date(Date.now() + delayMs),
        finishedAt: exhausted ? new Date() : null,
      },
    });
  }

  private assertAccountScope(scope: ShipmentHandoffScope, account: any, warehouseId: string) {
    if (
      account.tenantId !== scope.tenantId ||
      account.warehouseId !== warehouseId ||
      !account.warehouse ||
      account.warehouse.tenantId !== scope.tenantId ||
      account.warehouse.storeId !== scope.storeId ||
      !account.warehouse.isActive ||
      account.warehouse.deletedAt
    ) {
      throw new BadRequestException('Courier account warehouse scope is invalid');
    }
  }

  private async assertEnabledStoreProvider(
    scope: Pick<ShipmentHandoffScope, 'tenantId' | 'storeId'>,
    providerCode: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const storeProvider = await client.storeShippingProvider.findFirst({
      where: {
        tenantId: scope.tenantId,
        storeId: scope.storeId,
        isActive: true,
        shippingProvider: { is: { code: providerCode, isActive: true } },
      },
      select: { id: true },
    });
    if (!storeProvider) throw new BadRequestException('Courier provider is not enabled for this store');
  }

  private isAdapterAllowed(providerCode: string): boolean {
    return providerCode === 'MOCK'
      && this.config.get<string>('NODE_ENV') !== 'production'
      && this.manager.isRegistered(providerCode)
      && this.manager.supportsCapability(providerCode, 'CREATE_SHIPMENT');
  }

  private assertAdapterAllowed(providerCode: string) {
    if (!this.isAdapterAllowed(providerCode)) {
      throw new BadRequestException('Courier adapter is not verified for shipment handoff');
    }
  }

  private assertDeliveryModeSupported(providerCode: string, deliveryMode: 'HOME' | 'STOP_DESK') {
    const capability = deliveryMode === 'HOME' ? 'HOME_DELIVERY' : 'STOP_DESK';
    if (!this.manager.supportsCapability(providerCode, capability)) {
      throw new BadRequestException('OPERATION_NOT_SUPPORTED: Courier delivery mode is unsupported');
    }
  }
}
