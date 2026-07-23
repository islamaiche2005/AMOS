import { Controller, Get, Version, UseGuards } from '@nestjs/common';
import { DeliveryService } from './delivery.service';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Permissions } from '@amos/shared';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Delivery')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard)
@Controller('delivery')
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  @Version('1') 
  @Get('companies')
  @RequirePermissions(Permissions.SHIPPING_READ)
  async findAllCompanies() { return { message: 'Delivery companies — Phase 3' }; }
  
  @Version('1') 
  @Get('pricing')
  @RequirePermissions(Permissions.SHIPPING_READ)
  async getPricing() { return { message: 'Delivery pricing — Phase 3' }; }
  
  @Version('1') 
  @Get('wilayas')
  @RequirePermissions(Permissions.SHIPPING_READ)
  async getWilayas() { return { message: 'Wilayas list — Phase 3' }; }
}
