import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { FlatRateCalculator } from "./calculators/flat-rate.calculator";
import { WilayaCalculator } from "./calculators/wilaya.calculator";
import { ShippingRateEngine } from "./shipping-rate.engine";

// Delivery Engine
import { MockShippingProvider } from "./providers/mock-shipping.provider";
import { EcotrackProvider } from "./providers/ecotrack.provider";
import { YalidineProvider } from "./providers/yalidine.provider";
import { ZRExpressProvider } from "./providers/zr-express.provider";
import { NoestProvider } from "./providers/noest.provider";
import { MaystroProvider } from "./providers/maystro.provider";
import { DhdProvider } from "./providers/dhd.provider";
import { EmsProvider } from "./providers/ems.provider";
import {
  ShippingProviderRegistry,
  SHIPPING_PROVIDERS,
} from "./shipping-provider.registry";
import { WebhookController } from "./webhooks/webhook.controller";
import { WebhookService } from "./webhooks/webhook.service";
import { RetryEngineService } from "./retry-engine.service";
import { RetryEngineProcessor } from "./retry-engine.processor";
import { BullModule } from "@nestjs/bullmq";
import { ProviderConfigurationResolver } from "./provider-configuration.resolver";
import { ShippingManager } from "./shipping.manager";
import { ShipmentsService } from "./shipments.service";
import { ShipmentsController } from "./shipments.controller";
import { ShippingCompaniesService } from "./shipping-companies.service";
import { ShippingCompaniesController } from "./shipping-companies.controller";
import { ShippingRatesService } from "./shipping-rates.service";
import { ShippingRatesController } from "./shipping-rates.controller";
import { OperationalStatesModule } from "../operational-states/operational-states.module";
import { ShippingPricingEngine } from "./pricing/shipping-pricing.engine";
import { ShippingPricingRulesService } from "./pricing/shipping-pricing-rules.service";
import { ShippingPricingRulesController } from "./pricing/shipping-pricing-rules.controller";
import { ShipmentOperationsController } from "./shipment-operations.controller";
import { ShipmentHandoffService } from "./shipment-handoff.service";

@Module({
  imports: [
    ConfigModule,
    OperationalStatesModule,
    BullModule.registerQueue({
      name: "shipping-retries",
    }),
  ],
  controllers: [
    ShipmentsController, 
    ShipmentOperationsController,
    WebhookController,
    ShippingCompaniesController,
    ShippingRatesController,
    ShippingPricingRulesController,
  ],
  providers: [
    FlatRateCalculator,
    WilayaCalculator,
    ShippingRateEngine,

    // Delivery Engine
    MockShippingProvider,
    EcotrackProvider,
    YalidineProvider,
    ZRExpressProvider,
    NoestProvider,
    MaystroProvider,
    DhdProvider,
    EmsProvider,

    {
      provide: SHIPPING_PROVIDERS,
      useFactory: (...providers: any[]) => providers,
      inject: [
        MockShippingProvider,
        EcotrackProvider,
        YalidineProvider,
        ZRExpressProvider,
        NoestProvider,
        MaystroProvider,
        DhdProvider,
        EmsProvider,
      ],
    },
    ShippingProviderRegistry,
    ProviderConfigurationResolver,
    ShippingManager,
    ShipmentsService,
    ShipmentHandoffService,
    WebhookService,
    RetryEngineService,
    RetryEngineProcessor,
    ShippingCompaniesService,
    ShippingRatesService,
    ShippingPricingEngine,
    ShippingPricingRulesService,
  ],
  exports: [
    ShippingRateEngine,
    ShipmentsService,
    ShipmentHandoffService,
    ShippingManager,
    RetryEngineService,
    ShippingCompaniesService,
    ShippingRatesService,
    ShippingPricingEngine,
    ShippingPricingRulesService,
  ],
})
export class ShippingModule {}
