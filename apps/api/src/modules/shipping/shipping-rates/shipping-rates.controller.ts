import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards, Put, NotFoundException } from '@nestjs/common';
import { ShippingRatesService } from './shipping-rates.service';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { StoreAccessGuard } from '../../../common/guards/store-access.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Permission } from '@amos/shared';
import { CreateShippingRateDto } from '../dto/create-shipping-rate.dto';
import { UpdateShippingRateDto } from '../dto/update-shipping-rate.dto';
import { ListShippingDto } from '../dto/list-shipping.dto';

@Controller('stores/:storeId/shipping/providers/:providerId/rates')
@UseGuards(TenantGuard, StoreAccessGuard)
export class ShippingRatesController {
  constructor(private readonly service: ShippingRatesService) {}

  @Get()
  @RequirePermissions(Permission.SHIPPING_VIEW)
  findAll(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('providerId') providerId: string,
    @Query() query: ListShippingDto
  ) {
    return this.service.findAll(tenantId, storeId, providerId, query);
  }

  @Put(':wilayaId')
  @RequirePermissions(Permission.SHIPPING_RATES_MANAGE)
  async upsert(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('providerId') providerId: string,
    @Param('wilayaId') wilayaId: string,
    @Body() dto: CreateShippingRateDto
  ) {
    const all = await this.service.findAll(tenantId, storeId, providerId, {} as any);
    const existing = all.items.find(r => r.wilayaId === wilayaId);
    if (existing) {
      return this.service.update(tenantId, storeId, providerId, existing.id, dto as any);
    }
    return this.service.create(tenantId, storeId, providerId, { ...dto, wilayaId: wilayaId });
  }

  @Get(':wilayaId')
  @RequirePermissions(Permission.SHIPPING_VIEW)
  async getOne(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('providerId') providerId: string,
    @Param('wilayaId') wilayaId: string
  ) {
    const all = await this.service.findAll(tenantId, storeId, providerId, {} as any);
    const existing = all.items.find(r => r.wilayaId === wilayaId);
    if (!existing) throw new NotFoundException('Rate not found');
    return { data: existing };
  }

  }
