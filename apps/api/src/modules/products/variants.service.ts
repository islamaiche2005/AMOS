import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateProductVariantDto } from './dto/create-product-variant.dto';
import { UpdateProductVariantDto } from './dto/update-product-variant.dto';

@Injectable()
export class VariantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async create(
    tenantId: string,
    storeId: string,
    userId: string,
    productId: string,
    dto: CreateProductVariantDto,
  ) {
    this.assertInventoryProjection(dto);
    const variant = await this.serializable(async (tx) => {
      const product = await this.assertProduct(tx, tenantId, storeId, productId);
      await this.assertIdentifiersAvailable(tx, tenantId, dto.sku, dto.barcode);
      await this.assertCombinationAvailable(tx, tenantId, productId, dto);
      const created = await tx.productVariant.create({
        data: {
          tenantId,
          productId,
          name: this.clean(dto.name),
          sku: this.clean(dto.sku),
          barcode: this.clean(dto.barcode),
          color: this.clean(dto.color),
          size: this.clean(dto.size),
          price: dto.priceOverride ?? 0,
          weight: dto.weight,
          isActive: dto.isActive ?? true,
        },
      });
      return { product, value: await this.findOne(tenantId, storeId, productId, created.id, tx) };
    });
    await this.auditService.logAction({
      tenantId, userId, storeId: variant.product.storeId, module: 'Variants',
      action: 'variants.create', entityType: 'ProductVariant',
      entityId: variant.value.id, after: variant.value,
    });
    return variant.value;
  }

  async findAll(tenantId: string, storeId: string, productId: string) {
    await this.assertProduct(this.prisma, tenantId, storeId, productId);
    const variants = await this.prisma.productVariant.findMany({
      where: { productId, tenantId, product: { storeId, tenantId, deletedAt: null } },
      include: {
        inventory: {
          where: { tenantId, warehouse: { tenantId, storeId, deletedAt: null } },
          include: { warehouse: { select: { id: true, name: true, code: true } } },
        },
      },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    });
    return variants.map((variant) => this.mapVariant(variant));
  }

  async findOne(
    tenantId: string,
    storeId: string,
    productId: string,
    variantId: string,
    client: any = this.prisma,
  ) {
    const variant = await client.productVariant.findFirst({
      where: {
        id: variantId,
        productId,
        tenantId,
        product: { storeId, tenantId, deletedAt: null },
      },
      include: {
        inventory: {
          where: { tenantId, warehouse: { tenantId, storeId, deletedAt: null } },
          include: { warehouse: { select: { id: true, name: true, code: true } } },
        },
      },
    });
    if (!variant) throw new NotFoundException('Variant not found in product and store scope');
    return this.mapVariant(variant);
  }

  async update(
    tenantId: string,
    storeId: string,
    userId: string,
    productId: string,
    variantId: string,
    dto: UpdateProductVariantDto,
  ) {
    const result = await this.serializable(async (tx) => {
      const product = await this.assertProduct(tx, tenantId, storeId, productId);
      const current = await tx.productVariant.findFirst({
        where: { id: variantId, productId, tenantId, product: { tenantId, storeId, deletedAt: null } },
        include: {
          inventory: {
            where: { tenantId, warehouse: { tenantId, storeId, deletedAt: null } },
            include: { warehouse: { select: { id: true, name: true, code: true } } },
          },
        },
      });
      if (!current) throw new NotFoundException('Variant not found in product and store scope');
      this.assertInventoryProjection(dto, current.inventory);
      await this.assertIdentifiersAvailable(tx, tenantId, dto.sku, dto.barcode, variantId);
      await this.assertCombinationAvailable(tx, tenantId, productId, {
        name: dto.name === undefined ? current.name ?? undefined : dto.name,
        color: dto.color === undefined ? current.color ?? undefined : dto.color,
        size: dto.size === undefined ? current.size ?? undefined : dto.size,
      }, variantId);
      await tx.productVariant.update({
        where: { id: variantId },
        data: {
          name: this.clean(dto.name),
          sku: this.clean(dto.sku),
          barcode: this.clean(dto.barcode),
          color: this.clean(dto.color),
          size: this.clean(dto.size),
          price: dto.priceOverride,
          weight: dto.weight,
          isActive: dto.isActive,
        },
      });
      return {
        product,
        before: this.mapVariant(current),
        value: await this.findOne(tenantId, storeId, productId, variantId, tx),
      };
    });
    await this.auditService.logAction({
      tenantId, userId, storeId: result.product.storeId, module: 'Variants',
      action: 'variants.update', entityType: 'ProductVariant', entityId: variantId,
      before: result.before, after: result.value,
    });
    return result.value;
  }

  async remove(tenantId: string, storeId: string, userId: string, productId: string, variantId: string) {
    const product = await this.assertProduct(this.prisma, tenantId, storeId, productId);
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId, tenantId, product: { tenantId, storeId, deletedAt: null } },
    });
    if (!variant) throw new NotFoundException('Variant not found in product and store scope');
    const count = await this.prisma.productVariant.count({ where: { productId, tenantId } });
    if (count <= 1) throw new BadRequestException('A product must retain at least one variant');
    await this.prisma.productVariant.update({ where: { id: variantId }, data: { isActive: false } });
    await this.auditService.logAction({
      tenantId, userId, storeId: product.storeId, module: 'Variants',
      action: 'variants.deactivate', entityType: 'ProductVariant', entityId: variantId, before: variant,
    });
    return { success: true };
  }

  private async assertProduct(client: any, tenantId: string, storeId: string, productId: string) {
    const product = await client.product.findFirst({
      where: { id: productId, tenantId, storeId, deletedAt: null },
      select: { id: true, storeId: true },
    });
    if (!product) throw new NotFoundException('Product not found in store scope');
    return product;
  }

  private assertInventoryProjection(dto: Partial<CreateProductVariantDto>, inventory: any[] = []) {
    const stock = inventory.reduce((sum, item) => sum + item.onHand, 0);
    const reserved = inventory.reduce((sum, item) => sum + item.reserved, 0);
    if (dto.stockQuantity !== undefined && (!Number.isSafeInteger(dto.stockQuantity) || dto.stockQuantity < 0)) {
      throw new BadRequestException('Stock quantity must be a non-negative integer');
    }
    if (dto.reservedQuantity !== undefined && (!Number.isSafeInteger(dto.reservedQuantity) || dto.reservedQuantity < 0)) {
      throw new BadRequestException('Reserved quantity must be a non-negative integer');
    }
    if (
      (dto.stockQuantity !== undefined && dto.stockQuantity !== stock)
      || (dto.reservedQuantity !== undefined && dto.reservedQuantity !== reserved)
    ) {
      throw new BadRequestException('Inventory balances must use an explicit store warehouse inventory operation');
    }
  }

  private async assertIdentifiersAvailable(
    client: any,
    tenantId: string,
    sku?: string | null,
    barcode?: string | null,
    excludeId?: string,
  ) {
    const normalizedSku = this.clean(sku);
    const normalizedBarcode = this.clean(barcode);
    if (normalizedSku && await client.productVariant.findFirst({
      where: { tenantId, sku: normalizedSku, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    })) throw new ConflictException('SKU already exists for this tenant');
    if (normalizedBarcode && await client.productVariant.findFirst({
      where: { tenantId, barcode: normalizedBarcode, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    })) throw new ConflictException('Barcode already exists for this tenant');
  }

  private async assertCombinationAvailable(
    client: any,
    tenantId: string,
    productId: string,
    dto: Pick<CreateProductVariantDto, 'name' | 'color' | 'size'>,
    excludeId?: string,
  ) {
    const identity = this.combination(dto);
    const existing = await client.productVariant.findMany({
      where: { tenantId, productId, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true, name: true, color: true, size: true },
    });
    if (existing.some((variant: any) => this.combination(variant) === identity)) {
      throw new ConflictException('An identical variant combination already exists');
    }
  }

  private combination(value: { name?: string | null; color?: string | null; size?: string | null }) {
    return [value.name, value.color, value.size]
      .map((part) => this.clean(part)?.normalize('NFKC').toLocaleLowerCase() ?? '')
      .join('|');
  }

  private clean(value?: string | null): string | null | undefined {
    if (value === undefined) return undefined;
    const normalized = value?.trim();
    return normalized ? normalized : null;
  }

  private mapVariant(variant: any) {
    const inventory = variant.inventory ?? [];
    return {
      id: variant.id,
      name: variant.name,
      sku: variant.sku,
      barcode: variant.barcode,
      color: variant.color,
      size: variant.size,
      price: variant.price?.toString?.() ?? String(variant.price ?? 0),
      weight: variant.weight?.toString?.() ?? null,
      isActive: variant.isActive,
      position: variant.position,
      inventory: inventory.map((item: any) => ({
        id: item.id,
        warehouse: item.warehouse,
        onHand: item.onHand,
        available: item.available,
        reserved: item.reserved,
        allocated: item.allocated,
        damaged: item.damaged,
        status: item.status,
      })),
      stockQuantity: inventory.reduce((total: number, item: any) => total + item.onHand, 0),
      reservedQuantity: inventory.reduce((total: number, item: any) => total + item.reserved, 0),
    };
  }

  private async serializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(operation, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
      } catch (error: any) {
        if (!['P2002', 'P2034'].includes(error?.code)) throw error;
        if (attempt === 3) throw new ConflictException('Variant changed concurrently; retry the operation');
      }
    }
    throw new ConflictException('Variant operation could not be completed');
  }
}
