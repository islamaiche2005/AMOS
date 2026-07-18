# Feature Flag System

This package implements the core logic for the feature flag system.

## Design

The `FeatureFlagService` depends on an `IFeatureFlagProvider` interface, avoiding direct ties to the environment or a specific database. 
This allows testing (`MemoryProvider`) and future scale (`DatabaseProvider`) without modifying the application code that evaluates flags.

## Usage

Inject the `FeatureFlagService` and call `isEnabled('FLAG_NAME')` or `isTenantEnabled('FLAG_NAME', tenantId)`.
