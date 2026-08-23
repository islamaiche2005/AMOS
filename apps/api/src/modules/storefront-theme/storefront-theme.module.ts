import { Module } from '@nestjs/common';
import { StorefrontThemeController } from './storefront-theme.controller';
import { StorefrontThemeService } from './storefront-theme.service';

@Module({
  controllers: [StorefrontThemeController],
  providers: [StorefrontThemeService],
  exports: [StorefrontThemeService],
})
export class StorefrontThemeModule {}
