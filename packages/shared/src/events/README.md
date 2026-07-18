# Event Bus Foundation

This package provides the core event classes used throughout the application to enforce context propagation and structured event formats.

- `DomainEvent`: For intra-aggregate or domain-level communication.
- `ApplicationEvent`: For application-wide events that may span multiple modules.
- `IntegrationEvent`: For external message brokers or third-party webhooks.

All events inherit from `BaseEvent`, which automatically handles generating unique event IDs, timestamps, and requires the injection of a `correlationId` and `tenantId`.
