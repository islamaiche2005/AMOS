import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Permissions } from '@amos/shared';
import { MarketingService } from './marketing.service';
import { CreatePixelDto, UpdatePixelDto, GetMarketingAnalyticsDto } from './dto/marketing.dto';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { AuthGuard } from '../../common/guards/auth.guard';
import { PermissionGuard } from '../../common/guards/permission.guard';
import { StoreAccessGuard } from '../../common/guards/store-access.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@Controller('stores/:storeId/marketing')
@UseGuards(AuthGuard, TenantGuard, PermissionGuard, StoreAccessGuard)
export class MarketingController {
  constructor(private readonly marketingService: MarketingService) {}

  // ============================================
  // ANALYTICS
  // ============================================

  @Get('analytics')
  @RequirePermissions(Permissions.ANALYTICS_READ)
  async getAnalytics(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Query() dto: GetMarketingAnalyticsDto,
  ) {
    return this.marketingService.getAnalytics(tenantId, storeId, dto);
  }

  // ============================================
  // PIXELS CRUD
  // ============================================

  @Get('pixels')
  @RequirePermissions(Permissions.SETTINGS_READ)
  async getPixels(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
  ) {
    return this.marketingService.getPixels(tenantId, storeId);
  }

  @Get('pixels/:id')
  @RequirePermissions(Permissions.SETTINGS_READ)
  async getPixel(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.marketingService.getPixelById(tenantId, storeId, id);
  }

  @Post('pixels')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async createPixel(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Body() dto: CreatePixelDto,
  ) {
    return this.marketingService.createPixel(tenantId, storeId, dto);
  }

  @Patch('pixels/:id')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async updatePixel(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePixelDto,
  ) {
    return this.marketingService.updatePixel(tenantId, storeId, id, dto);
  }

  @Delete('pixels/:id')
  @RequirePermissions(Permissions.SETTINGS_MANAGE)
  async deletePixel(
    @CurrentTenant() tenantId: string,
    @Param('storeId', new ParseUUIDPipe()) storeId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.marketingService.deletePixel(tenantId, storeId, id);
  }
}
