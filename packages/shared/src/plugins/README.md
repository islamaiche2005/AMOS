# Plugin SDK & Contracts

This package contains the foundational abstractions for the AMOS Plugin System.

## SDK
Provides `Plugin`, `PluginContext`, `PluginManifest`, and `PluginLifecycle` to standardize how plugins are loaded, configured, and instantiated.

## Contracts
Defines interfaces for:
- Delivery Providers (`IDeliveryProvider`)
- AI Providers (`IAIProvider`)
- Notification Providers (`INotificationProvider`)
- Payment Providers (`IPaymentProvider`)

By relying on these contracts, domain logic remains isolated from external provider implementations.
