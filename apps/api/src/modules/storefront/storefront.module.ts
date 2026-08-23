import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { AlgeriaCommercePackModule } from '../algeria-commerce-pack/algeria-commerce-pack.module';
import { CheckoutModule } from '../checkout/checkout.module';
import { StorageModule } from '../storage/storage.module';
import { StorefrontController } from './storefront.controller';
import { StorefrontService } from './storefront.service';
import { StorefrontThemeModule } from '../storefront-theme/storefront-theme.module';

@Module({
  imports: [ThrottlerModule, CheckoutModule, StorageModule, AlgeriaCommercePackModule, StorefrontThemeModule],
  controllers: [StorefrontController],
  providers: [StorefrontService],
})
export class StorefrontModule {}
