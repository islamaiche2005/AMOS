import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { ShippingRatesService, CreateRateDto, UpdateRateDto } from './shipping-rates.service';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';

@ApiTags('Shipping Rates')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller({ version: '1', path: 'stores/:storeId/shipping-companies/:companyId/rates' })
export class ShippingRatesController {
  constructor(private readonly ratesService: ShippingRatesService) {}

  @Get()
  @RequirePermissions(Permissions.SHIPPING_READ)
  list(@CurrentTenant() tenantId: string, @Param('storeId', new ParseUUIDPipe()) storeId: string, @Param('companyId', new ParseUUIDPipe()) companyId: string) {
    return this.ratesService.listRates(tenantId, storeId, companyId);
  }

  @Get(':id')
  @RequirePermissions(Permissions.SHIPPING_READ)
  get(@CurrentTenant() tenantId: string, @Param('storeId', new ParseUUIDPipe()) storeId: string, @Param('companyId', new ParseUUIDPipe()) companyId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.ratesService.getRate(tenantId, storeId, companyId, id);
  }

  @Post()
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
    @Body() dto: CreateRateDto
  ) {
    return this.ratesService.createRate(tenantId, storeId, userId, companyId, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateRateDto
  ) {
    return this.ratesService.updateRate(tenantId, storeId, userId, companyId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  delete(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('companyId', new ParseUUIDPipe()) companyId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ) {
    return this.ratesService.deleteRate(tenantId, storeId, userId, companyId, id);
  }
}
