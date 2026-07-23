import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { CapturePaymentDto } from './dto/capture-payment.dto';
import { RefundPaymentDto } from './dto/refund-payment.dto';
import { AdjustPaymentDto } from './dto/adjust-payment.dto';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions } from '@amos/shared';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('orders/:orderId/payments')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  @RequirePermissions(Permissions.PAYMENTS_READ)
  getPayment(@CurrentTenant() tenantId: string, @Param('orderId') orderId: string) {
    return this.paymentsService.getPaymentByOrder(tenantId, orderId);
  }

  @Post('capture')
  @RequirePermissions(Permissions.PAYMENTS_CAPTURE)
  capture(
    @CurrentTenant() tenantId: string,
    @Param('orderId') orderId: string,
    @CurrentUser() user: Record<string, any>,
    @Body() dto: CapturePaymentDto
  ) {
    return this.paymentsService.capture(tenantId, orderId, user.membershipId, dto);
  }

  @Post('refund')
  @RequirePermissions(Permissions.PAYMENTS_REFUND)
  refund(
    @CurrentTenant() tenantId: string,
    @Param('orderId') orderId: string,
    @CurrentUser() user: Record<string, any>,
    @Body() dto: RefundPaymentDto
  ) {
    return this.paymentsService.refund(tenantId, orderId, user.membershipId, dto);
  }

  @Post('adjust')
  @RequirePermissions(Permissions.PAYMENTS_REFUND) // usually admins can adjust
  adjust(
    @CurrentTenant() tenantId: string,
    @Param('orderId') orderId: string,
    @CurrentUser() user: Record<string, any>,
    @Body() dto: AdjustPaymentDto
  ) {
    return this.paymentsService.adjust(tenantId, orderId, user.membershipId, dto);
  }
}