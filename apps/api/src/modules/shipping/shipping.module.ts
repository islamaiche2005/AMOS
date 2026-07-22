import { Module } from '@nestjs/common';
import { FlatRateCalculator } from './calculators/flat-rate.calculator';
import { WilayaCalculator } from './calculators/wilaya.calculator';
import { ShippingEngine } from './shipping.engine';

// Delivery Engine
import { MockShippingProvider } from './providers/mock-shipping.provider';
import { ShippingProviderRegistry } from './shipping-provider.registry';
import { ShippingManager } from './shipping.manager';
import { ShipmentsService } from './shipments.service';
import { ShipmentsController } from './shipments.controller';

@Module({
  imports: [],
  controllers: [ShipmentsController],
  providers: [
    FlatRateCalculator, 
    WilayaCalculator, 
    ShippingEngine,
    
    // Delivery Engine
    MockShippingProvider,
    ShippingProviderRegistry,
    ShippingManager,
    ShipmentsService,
  ],
  exports: [ShippingEngine, ShipmentsService, ShippingManager],
})
export class ShippingModule {}
