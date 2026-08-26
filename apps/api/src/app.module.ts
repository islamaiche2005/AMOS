import { CategoriesModule } from './modules/catalog/categories/categories.module';
import { BrandsModule } from './modules/catalog/brands/brands.module';
import { CollectionsModule } from './modules/catalog/collections/collections.module';
import { TagsModule } from './modules/catalog/tags/tags.module';
import { AttributesModule } from './modules/attributes/attributes.module';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { 
  appConfig, 
  databaseConfig, 
  redisConfig, 
  authConfig, 
  storageConfig, 
  aiConfig, 
  deliveryConfig, 
  notificationsConfig, 
  validate 
} from './config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { UsersModule } from './modules/users/users.module';
import { StoresModule } from './modules/stores/stores.module';
import { SettingsModule } from './modules/settings/settings.module';
import { CommunicationModule } from './modules/communication/communication.module';
import { ProductsModule } from './modules/products/products.module';
import { OrdersModule } from './modules/orders/orders.module';
import { DeliveryModule } from './modules/delivery/delivery.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { PrismaModule } from './prisma/prisma.module';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './common/guards/auth.guard';
import { TenantGuard } from './common/guards/tenant.guard';
import { RoleGuard } from './common/guards/role.guard';
import { PermissionGuard } from './common/guards/permission.guard';
import { StoreAccessGuard } from './common/guards/store-access.guard';
import { CsrfGuard } from './common/guards/csrf.guard';
import { WarehousesModule } from './modules/warehouses/warehouses.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ShippingModule } from './modules/shipping/shipping.module';
import { CheckoutModule } from './modules/checkout/checkout.module';
import { RedisModule } from './common/redis/redis.module';
import { QueueModule } from './common/queue/queue.module';
import { ContextModule } from './common/context/context.module';
import { IamModule } from './modules/iam/iam.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { CustomersModule } from './modules/customers/customers.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { MediaModule } from './modules/media/media.module';
import { PricingModule } from './modules/pricing/pricing.module';
import { AuditModule } from './modules/audit/audit.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { WorkflowsModule } from './modules/workflows/workflows.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
import { FinanceModule } from './modules/finance/finance.module';
import { BillingModule } from './modules/billing/billing.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { MarketingModule } from './modules/marketing/marketing.module';
import { OperationalStatesModule } from './modules/operational-states/operational-states.module';
import { OutboxModule } from './modules/outbox/outbox.module';
import { AppRuntimeModule } from './modules/app-runtime/app-runtime.module';
import { AlgeriaCommercePackModule } from './modules/algeria-commerce-pack/algeria-commerce-pack.module';
import { ConfirmationCenterModule } from './modules/confirmation-center/confirmation-center.module';
import { FulfillmentCenterModule } from './modules/fulfillment-center/fulfillment-center.module';
import { StorefrontModule } from './modules/storefront/storefront.module';
import { StorefrontThemeModule } from './modules/storefront-theme/storefront-theme.module';
import { ReturnsModule } from './modules/returns/returns.module';

@Module({
  imports: [
    CategoriesModule,
    BrandsModule,
    CollectionsModule,
    TagsModule,
    AttributesModule,
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '../../.env',
      validate,
      load: [
        appConfig,
        databaseConfig,
        redisConfig,
        authConfig,
        storageConfig,
        aiConfig,
        deliveryConfig,
        notificationsConfig,
      ],
    }),
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),
    EventEmitterModule.forRoot(),
    AuthModule,
    TenantsModule,
    UsersModule,
    StoresModule,
    ProductsModule,
    OrdersModule,
    DeliveryModule,
    AnalyticsModule,
    PrismaModule,
    WarehousesModule,
    InventoryModule,
    ShippingModule,
    CheckoutModule,
    ContextModule,
    RedisModule,
    QueueModule,
    IamModule,
    CustomersModule,
    PaymentsModule,
    MediaModule,
    PricingModule,
    AuditModule,
    NotificationsModule,
    WorkflowsModule,
    IntegrationsModule,
    FinanceModule,
    BillingModule,
    DashboardModule,
    MarketingModule,
    OperationalStatesModule,
    OutboxModule,
    AppRuntimeModule,
    AlgeriaCommercePackModule,
    ConfirmationCenterModule,
    FulfillmentCenterModule,
    StorefrontModule,
    StorefrontThemeModule,
    ReturnsModule,
    StoresModule,
    SettingsModule,
    CommunicationModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_GUARD, useClass: RoleGuard },
    { provide: APP_GUARD, useClass: PermissionGuard },
    { provide: APP_GUARD, useClass: StoreAccessGuard },
  ],
})
export class AppModule {}
