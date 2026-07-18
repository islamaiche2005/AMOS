
import { Controller, Get, Post, Body, Patch, Param, Delete, Query, UseGuards } from '@nestjs/common';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { ListCustomersDto } from './dto/list-customers.dto';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';

@Controller('customers')
@UseGuards(TenantGuard)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Post()
  @RequirePermissions('customer:create')
  create(@CurrentTenant() tenantId: string, @Body() createCustomerDto: CreateCustomerDto) {
    return this.customersService.createCustomer(tenantId, createCustomerDto);
  }

  @Get()
  @RequirePermissions('customer:read')
  findAll(@CurrentTenant() tenantId: string, @Query() query: ListCustomersDto) {
    return this.customersService.listCustomers(tenantId, query);
  }

  @Get(':id')
  @RequirePermissions('customer:read')
  findOne(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.customersService.getCustomer(tenantId, id);
  }

  @Patch(':id')
  @RequirePermissions('customer:update')
  update(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
    @Body() updateCustomerDto: UpdateCustomerDto
  ) {
    return this.customersService.updateCustomer(tenantId, id, updateCustomerDto);
  }

  @Delete(':id')
  @RequirePermissions('customer:delete')
  remove(@CurrentTenant() tenantId: string, @Param('id') id: string) {
    return this.customersService.softDeleteCustomer(tenantId, id);
  }
}
