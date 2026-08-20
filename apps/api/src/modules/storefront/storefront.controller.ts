import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { CsrfExempt } from '../../common/decorators/csrf.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { StorefrontCatalogQueryDto, StorefrontCheckoutDto } from './dto/storefront.dto';
import { StorefrontService } from './storefront.service';

@ApiTags('Public Storefront')
@Public()
@CsrfExempt()
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 60, ttl: 60000 } })
@Controller({ version: '1', path: 'public/storefront/:publicStoreId' })
export class StorefrontController {
  constructor(private readonly storefront: StorefrontService) {}

  @Get()
  @ApiOperation({ summary: 'Resolve one active public storefront' })
  getStore(@Param('publicStoreId', ParseUUIDPipe) storeId: string) {
    return this.storefront.getStore(storeId);
  }

  @Get('catalog')
  listProducts(
    @Param('publicStoreId', ParseUUIDPipe) storeId: string,
    @Query() query: StorefrontCatalogQueryDto,
  ) {
    return this.storefront.listProducts(storeId, query);
  }

  @Get('products/:slug')
  getProduct(@Param('publicStoreId', ParseUUIDPipe) storeId: string, @Param('slug') slug: string) {
    return this.storefront.getProduct(storeId, slug);
  }

  @Get('wilayas')
  listWilayas() {
    return this.storefront.listWilayas();
  }

  @Get('sitemap')
  sitemap(@Param('publicStoreId', ParseUUIDPipe) storeId: string) {
    return this.storefront.getSitemap(storeId);
  }

  @Post('checkout')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  checkout(
    @Param('publicStoreId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @Body() dto: StorefrontCheckoutDto,
  ) {
    return this.storefront.checkoutOrder(storeId, idempotencyKey, dto);
  }
}
