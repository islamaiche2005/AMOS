import { Module } from '@nestjs/common';
import { AlgeriaCommercePackService } from './algeria-commerce-pack.service';

@Module({
  providers: [AlgeriaCommercePackService],
  exports: [AlgeriaCommercePackService],
})
export class AlgeriaCommercePackModule {}
