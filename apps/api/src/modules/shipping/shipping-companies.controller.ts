import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { ShippingCompaniesService, CreateCompanyDto, UpdateCompanyDto } from './shipping-companies.service';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';

@ApiTags('Shipping Companies')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller({ version: '1', path: 'stores/:storeId/shipping-companies' })
export class ShippingCompaniesController {
  constructor(private readonly companiesService: ShippingCompaniesService) {}

  @Get()
  @RequirePermissions(Permissions.SHIPPING_READ)
  list(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
  ) {
    return this.companiesService.listCompanies(tenantId, storeId);
  }

  @Get(':id')
  @RequirePermissions(Permissions.SHIPPING_READ)
  get(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.companiesService.getCompany(tenantId, storeId, id);
  }

  @Post()
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: CreateCompanyDto
  ) {
    return this.companiesService.createCompany(tenantId, storeId, userId, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCompanyDto
  ) {
    return this.companiesService.updateCompany(tenantId, storeId, userId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  delete(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string
  ) {
    return this.companiesService.deleteCompany(tenantId, storeId, userId, id);
  }
}
