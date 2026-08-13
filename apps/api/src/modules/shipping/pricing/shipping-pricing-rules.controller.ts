import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Permissions } from '@amos/shared';
import { AuthGuard } from '../../../common/guards/auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { PermissionGuard } from '../../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../../common/guards/store-access.guard';
import { CurrentTenant } from '../../../common/decorators/tenant.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import {
  CreateShippingPricingRuleDto,
  SetShippingPricingRuleEnabledDto,
  UpdateShippingPricingRuleDto,
} from './dto/shipping-pricing-rule.dto';
import { ShippingPricingRulesService } from './shipping-pricing-rules.service';

@ApiTags('Shipping Pricing Rules')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
@Controller({ version: '1', path: 'stores/:storeId/shipping-pricing-rules' })
export class ShippingPricingRulesController {
  constructor(private readonly rulesService: ShippingPricingRulesService) {}

  @Get()
  @RequirePermissions(Permissions.SHIPPING_READ)
  list(@CurrentTenant() tenantId: string, @Param('storeId') storeId: string) {
    return this.rulesService.listRules(tenantId, storeId);
  }

  @Get(':ruleId')
  @RequirePermissions(Permissions.SHIPPING_READ)
  get(
    @CurrentTenant() tenantId: string,
    @Param('storeId') storeId: string,
    @Param('ruleId') ruleId: string,
  ) {
    return this.rulesService.getRule(tenantId, storeId, ruleId);
  }

  @Post()
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  create(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') actorId: string,
    @Param('storeId') storeId: string,
    @Body() dto: CreateShippingPricingRuleDto,
  ) {
    return this.rulesService.createRule(tenantId, storeId, actorId, dto);
  }

  @Patch(':ruleId')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  update(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') actorId: string,
    @Param('storeId') storeId: string,
    @Param('ruleId') ruleId: string,
    @Body() dto: UpdateShippingPricingRuleDto,
  ) {
    return this.rulesService.updateRule(tenantId, storeId, actorId, ruleId, dto);
  }

  @Patch(':ruleId/enabled')
  @RequirePermissions(Permissions.SHIPPING_MANAGE)
  setEnabled(
    @CurrentTenant() tenantId: string,
    @CurrentUser('userId') actorId: string,
    @Param('storeId') storeId: string,
    @Param('ruleId') ruleId: string,
    @Body() dto: SetShippingPricingRuleEnabledDto,
  ) {
    return this.rulesService.setEnabled(tenantId, storeId, actorId, ruleId, dto.enabled);
  }
}
