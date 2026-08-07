import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { MarketingService } from './marketing.service';
import { CreatePixelDto, UpdatePixelDto, GetMarketingAnalyticsDto } from './dto/marketing.dto';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';

@Controller('marketing')
@UseGuards(AuthGuard, TenantGuard)
export class MarketingController {
  constructor(private readonly marketingService: MarketingService) {}

  // ============================================
  // ANALYTICS
  // ============================================

  @Get('analytics')
  async getAnalytics(
    @CurrentUser() user: any,
    @Query() dto: GetMarketingAnalyticsDto,
    @Query('storeId') storeId?: string,
  ) {
    const tenantId = user.tenantId;
    return this.marketingService.getAnalytics(tenantId, storeId, dto);
  }

  // ============================================
  // PIXELS CRUD
  // ============================================

  @Get('pixels')
  async getPixels(@CurrentUser() user: any, @Query('storeId') storeId?: string) {
    const tenantId = user.tenantId;
    return this.marketingService.getPixels(tenantId, storeId);
  }

  @Get('pixels/:id')
  async getPixel(@CurrentUser() user: any, @Param('id') id: string) {
    const tenantId = user.tenantId;
    return this.marketingService.getPixelById(tenantId, id);
  }

  @Post('pixels')
  async createPixel(
    @CurrentUser() user: any,
    @Body() dto: CreatePixelDto,
    @Query('storeId') storeId?: string,
  ) {
    const tenantId = user.tenantId;
    return this.marketingService.createPixel(tenantId, storeId, dto);
  }

  @Patch('pixels/:id')
  async updatePixel(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: UpdatePixelDto,
  ) {
    const tenantId = user.tenantId;
    return this.marketingService.updatePixel(tenantId, id, dto);
  }

  @Delete('pixels/:id')
  async deletePixel(
    @CurrentUser() user: any,
    @Param('id') id: string,
  ) {
    const tenantId = user.tenantId;
    return this.marketingService.deletePixel(tenantId, id);
  }
}

