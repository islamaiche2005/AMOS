import { Controller, Get, Post, Patch, Param, Body, Query, UseGuards, NotFoundException } from '@nestjs/common';
import { ShippingProvidersService } from './shipping-providers.service';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { StoreAccessGuard } from '../../../common/guards/store-access.guard';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Permission } from '@amos/shared';
import { CreateStoreShippingProviderDto } from '../dto/create-store-shipping-provider.dto';
import { UpdateStoreShippingProviderDto } from '../dto/update-store-shipping-provider.dto';
import { ListShippingDto } from '../dto/list-shipping.dto';

@Controller()
@UseGuards(TenantGuard, StoreAccessGuard)
export class ShippingProvidersController {
  @Get('stores/:storeId/shipping/providers/:id')
  @RequirePermissions(Permission.SHIPPING_VIEW)
  getStoreProvider(@CurrentTenant() tenantId: string, @Param('storeId') storeId: string, @Param('id') id: string) {
    return this.service.findAllStoreProviders(tenantId, storeId, {} as any).then(res => {
      const match = res.items.find(x => x.id === id);
      if (!match) throw new NotFoundException('Provider not found');
      return { data: match };
    });
  }

  constructor(private readonly service: ShippingProvidersService) {}

  @Get('shipping/providers')
  @RequirePermissions(Permission.SHIPPING_VIEW)
  getGlobalProviders(@CurrentTenant() tenantId: string, @Query() query: ListShippingDto) {
    return this.service.findAllGlobalProviders(query);
  }

  @Get('stores/:storeId/shipping/providers')
  @RequirePermissions(Permission.SHIPPING_VIEW)
  getStoreProviders(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Query() query: ListShippingDto
  ) {
    return this.service.findAllStoreProviders(tenantId, storeId, query);
  }

  @Post('stores/:storeId/shipping/providers')
  @RequirePermissions(Permission.SHIPPING_MANAGE)
  createStoreProvider(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Body() dto: CreateStoreShippingProviderDto
  ) {
    return this.service.createStoreProvider(tenantId, storeId, dto);
  }

  @Patch('stores/:storeId/shipping/providers/:id')
  @RequirePermissions(Permission.SHIPPING_MANAGE)
  updateStoreProvider(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('id') id: string,
    @Body() dto: UpdateStoreShippingProviderDto
  ) {
    return this.service.updateStoreProvider(tenantId, storeId, id, dto);
  }
}
