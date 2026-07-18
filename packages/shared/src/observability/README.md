# Observability Foundation

This package provides implementation-agnostic interfaces for:
- Logging (`ILogger`)
- Metrics (`IMetrics`)
- Tracing (`ITracing`)
- Health (`IHealthIndicator`)
- Audit (`IAuditLogger`)

These contracts ensure that the core domain and application services remain decoupled from specific observability tools like Datadog, Prometheus, or OpenTelemetry.
