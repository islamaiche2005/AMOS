import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FlatRateCalculator } from './calculators/flat-rate.calculator';
import { WilayaCalculator } from './calculators/wilaya.calculator';
import { ShippingEngine } from './shipping.engine';

// Delivery Engine
import { MockShippingProvider } from './providers/mock-shipping.provider';
import { ShippingProviderRegistry } from './shipping-provider.registry';
import { ProviderConfigurationResolver } from './provider-configuration.resolver';
import { ShippingManager } from './shipping.manager';
import { ShipmentsService } from './shipments.service';
import { ShipmentsController } from './shipments.controller';

@Module({
  imports: [ConfigModule],
  controllers: [ShipmentsController],
  providers: [
    FlatRateCalculator, 
    WilayaCalculator, 
    ShippingEngine,
    
    // Delivery Engine
    MockShippingProvider,
    ShippingProviderRegistry,
    ProviderConfigurationResolver,
    ShippingManager,
    ShipmentsService,
  ],
  exports: [ShippingEngine, ShipmentsService, ShippingManager],
})
export class ShippingModule {}
