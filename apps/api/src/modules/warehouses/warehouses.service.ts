import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateWarehouseDto } from './dto/create-warehouse.dto';
import { UpdateWarehouseDto } from './dto/update-warehouse.dto';

@Injectable()
export class WarehousesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(tenantId: string, storeId: string, createWarehouseDto: CreateWarehouseDto) {
    // Verify uniqueness of code within store
    const existing = await this.prisma.warehouse.findUnique({
      where: {
        tenantId_code: {
          tenantId,
          code: createWarehouseDto.code,
        },
      },
    });

    if (existing) {
      throw new ConflictException('Warehouse code already exists in this store');
    }

    return this.prisma.warehouse.create({
      data: {
        ...createWarehouseDto,
        address: createWarehouseDto.address ?? undefined,
        tenantId,
        storeId,
      },
    });
  }

  async findAll(tenantId: string, storeId: string) {
    return this.prisma.warehouse.findMany({
      where: { tenantId, storeId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(tenantId: string, storeId: string, id: string) {
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id, tenantId, storeId },
    });

    if (!warehouse) {
      throw new NotFoundException(`Warehouse with ID ${id} not found`);
    }

    return warehouse;
  }

  async update(tenantId: string, storeId: string, id: string, updateWarehouseDto: UpdateWarehouseDto) {
    // Verify it exists in this tenant/store
    await this.findOne(tenantId, storeId, id);

    if (updateWarehouseDto.code) {
      const existing = await this.prisma.warehouse.findFirst({
        where: {
          tenantId,
          code: updateWarehouseDto.code,
          id: { not: id },
        },
      });

      if (existing) {
        throw new ConflictException('Warehouse code already exists in this store');
      }
    }

    return this.prisma.warehouse.update({
      where: { id },
      data: {
        ...updateWarehouseDto,
        address: updateWarehouseDto.address ?? undefined,
      },
    });
  }
}
