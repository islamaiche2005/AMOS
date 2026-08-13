import { Controller, Post, Body, UseGuards, Headers } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CheckoutService } from './checkout.service';
import { CheckoutRequestDto } from './dto/checkout-request.dto';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Checkout')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard)
@Controller('checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post()
  @ApiOperation({ summary: 'Process a checkout and place an order' })
  @ApiHeader({
    name: 'Idempotency-Key',
    description: 'Unique key to prevent duplicate submissions',
    required: true,
  })
  @ApiResponse({ status: 201, description: 'Order successfully placed.' })
  @ApiResponse({ status: 400, description: 'Invalid payload or missing idempotency key.' })
  @ApiResponse({ status: 409, description: 'Idempotency key reused with different payload.' })
  processCheckout(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') userId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body() dto: CheckoutRequestDto,
  ) {
    return this.checkoutService.processCheckout(tenantId, userId, idempotencyKey, dto);
  }
}
