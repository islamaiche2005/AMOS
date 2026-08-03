import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateProductVariantDto } from './dto/create-product-variant.dto';
import { UpdateProductVariantDto } from './dto/update-product-variant.dto';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class VariantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService
  ) {}

  private async getDefaultWarehouse(tenantId: string) {
    let warehouse = await this.prisma.warehouse.findFirst({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
    });

    if (!warehouse) {
      warehouse = await this.prisma.warehouse.create({
        data: {
          tenantId,
          name: 'Default Warehouse',
          code: 'DEFAULT',
          isActive: true,
        }
      });
    }

    return warehouse.id;
  }

  async create(tenantId: string, userId: string, productId: string, dto: CreateProductVariantDto) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, tenantId, deletedAt: null }
    });
    if (!product) throw new NotFoundException('Product not found');

    if (dto.stockQuantity < 0 || dto.reservedQuantity < 0) {
      throw new BadRequestException('Stock quantities cannot be negative');
    }
    if (dto.stockQuantity < dto.reservedQuantity) {
      throw new BadRequestException('Reserved stock cannot exceed total physical stock');
    }

    if (dto.sku) {
      const existingSku = await this.prisma.productVariant.findFirst({
        where: { tenantId, sku: dto.sku }
      });
      if (existingSku) throw new ConflictException('SKU already exists for this tenant');
    }

    if (dto.barcode) {
      const existingBarcode = await this.prisma.productVariant.findFirst({
        where: { tenantId, barcode: dto.barcode }
      });
      if (existingBarcode) throw new ConflictException('Barcode already exists for this tenant');
    }

    return this.prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.create({
        data: {
          tenantId,
          productId,
          name: dto.name,
          sku: dto.sku,
          barcode: dto.barcode,
          color: dto.color,
          size: dto.size,
          price: dto.priceOverride !== undefined ? dto.priceOverride : 0,
          weight: dto.weight,
          isActive: dto.isActive !== undefined ? dto.isActive : true,
        }
      });

      const warehouseId = await this.getDefaultWarehouse(tenantId);
      
      const availableStock = dto.stockQuantity - dto.reservedQuantity;
      const status = availableStock <= 0 ? 'OUT_OF_STOCK' : 'HEALTHY';

      await tx.inventory.create({
        data: {
          tenantId,
          warehouseId,
          productVariantId: variant.id,
          onHand: dto.stockQuantity,
          reserved: dto.reservedQuantity,
          available: availableStock,
          status,
        }
      });

      const mappedVariant = await this.findOne(tenantId, productId, variant.id, tx);

      this.auditService.logAction({
        tenantId,
        userId,
        storeId: product.storeId,
        module: 'Variants',
        action: 'variants.create',
        entityType: 'ProductVariant',
        entityId: variant.id,
        after: mappedVariant,
      });

      return mappedVariant;
    });
  }

  async findAll(tenantId: string, productId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, tenantId, deletedAt: null }
    });
    if (!product) throw new NotFoundException('Product not found');

    const variants = await this.prisma.productVariant.findMany({
      where: { productId, tenantId },
      include: {
        inventory: true,
      },
      orderBy: { position: 'asc' }
    });

    return variants.map(v => this.mapVariant(v));
  }

  async findOne(tenantId: string, productId: string, variantId: string, tx: any = this.prisma) {
    const variant = await tx.productVariant.findFirst({
      where: { id: variantId, productId, tenantId },
      include: {
        inventory: true,
      }
    });

    if (!variant) throw new NotFoundException('Variant not found');
    return this.mapVariant(variant);
  }

  async update(tenantId: string, userId: string, productId: string, variantId: string, dto: UpdateProductVariantDto) {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId, tenantId },
      include: { inventory: true }
    });
    if (!variant) throw new NotFoundException('Variant not found');

    if (dto.stockQuantity !== undefined && dto.stockQuantity < 0) {
      throw new BadRequestException('Stock quantity cannot be negative');
    }
    if (dto.reservedQuantity !== undefined && dto.reservedQuantity < 0) {
      throw new BadRequestException('Reserved quantity cannot be negative');
    }

    const targetStock = dto.stockQuantity !== undefined ? dto.stockQuantity : variant.inventory[0]?.onHand || 0;
    const targetReserved = dto.reservedQuantity !== undefined ? dto.reservedQuantity : variant.inventory[0]?.reserved || 0;

    if (targetStock < targetReserved) {
      throw new BadRequestException('Reserved stock cannot exceed total physical stock');
    }

    if (dto.sku && dto.sku !== variant.sku) {
      const existingSku = await this.prisma.productVariant.findFirst({
        where: { tenantId, sku: dto.sku }
      });
      if (existingSku) throw new ConflictException('SKU already exists for this tenant');
    }

    if (dto.barcode && dto.barcode !== variant.barcode) {
      const existingBarcode = await this.prisma.productVariant.findFirst({
        where: { tenantId, barcode: dto.barcode }
      });
      if (existingBarcode) throw new ConflictException('Barcode already exists for this tenant');
    }

    return this.prisma.$transaction(async (tx) => {
      const dataToUpdate: any = {};
      if (dto.name !== undefined) dataToUpdate.name = dto.name;
      if (dto.sku !== undefined) dataToUpdate.sku = dto.sku;
      if (dto.barcode !== undefined) dataToUpdate.barcode = dto.barcode;
      if (dto.color !== undefined) dataToUpdate.color = dto.color;
      if (dto.size !== undefined) dataToUpdate.size = dto.size;
      if (dto.priceOverride !== undefined) dataToUpdate.price = dto.priceOverride;
      if (dto.weight !== undefined) dataToUpdate.weight = dto.weight;
      if (dto.isActive !== undefined) dataToUpdate.isActive = dto.isActive;

      if (Object.keys(dataToUpdate).length > 0) {
        await tx.productVariant.update({
          where: { id: variantId },
          data: dataToUpdate,
        });
      }

      if (dto.stockQuantity !== undefined || dto.reservedQuantity !== undefined) {
        const warehouseId = await this.getDefaultWarehouse(tenantId);
        
        const availableStock = targetStock - targetReserved;

        const inventory = await tx.inventory.findFirst({
          where: { productVariantId: variantId, warehouseId }
        });

        const reorderPoint = inventory?.reorderPoint || 0;
        const minStockLevel = inventory?.minStockLevel || 0;
        const threshold = Math.max(reorderPoint, minStockLevel);

        let status: 'HEALTHY' | 'LOW_STOCK' | 'OUT_OF_STOCK' = 'HEALTHY';
        if (availableStock <= 0) {
          status = 'OUT_OF_STOCK';
        } else if (availableStock <= threshold) {
          status = 'LOW_STOCK';
        }

        if (inventory) {
          await tx.inventory.update({
            where: { id: inventory.id },
            data: {
              onHand: targetStock,
              reserved: targetReserved,
              available: availableStock,
              status,
            }
          });
        } else {
          await tx.inventory.create({
            data: {
              tenantId,
              warehouseId,
              productVariantId: variantId,
              onHand: targetStock,
              reserved: targetReserved,
              available: availableStock,
              status,
            }
          });
        }
      }

      const mappedVariant = await this.findOne(tenantId, productId, variantId, tx);

      this.auditService.logAction({
        tenantId,
        userId,
        module: 'Variants',
        action: 'variants.update',
        entityType: 'ProductVariant',
        entityId: variantId,
        before: this.mapVariant(variant),
        after: mappedVariant,
      });

      return mappedVariant;
    });
  }

  async remove(tenantId: string, userId: string, productId: string, variantId: string) {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: variantId, productId, tenantId }
    });
    if (!variant) throw new NotFoundException('Variant not found');

    await this.prisma.productVariant.delete({
      where: { id: variantId }
    });

    this.auditService.logAction({
      tenantId,
      userId,
      module: 'Variants',
      action: 'variants.delete',
      entityType: 'ProductVariant',
      entityId: variantId,
      before: variant,
    });

    return { success: true };
  }

  private mapVariant(variant: any) {
    const { inventory, price, ...rest } = variant;
    let stockQuantity = 0;
    let reservedQuantity = 0;

    if (inventory && inventory.length > 0) {
      stockQuantity = inventory.reduce((acc: number, inv: any) => acc + inv.physicalStock, 0);
      reservedQuantity = inventory.reduce((acc: number, inv: any) => acc + inv.reservedStock, 0);
    }

    return {
      ...rest,
      priceOverride: price,
      stockQuantity,
      reservedQuantity,
    };
  }
}
